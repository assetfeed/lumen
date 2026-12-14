// Turns raw Uniswap V2/V3-style Swap logs into Lumen candles and markers.
// Prices are per-swap execution prices: |quote amount| / |base amount|, with
// amounts from the pool's perspective. The pool paying out base is a buy.

export const SWAP_TOPICS = Object.freeze({
  v2: '0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822',
  v3: '0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67'
});

const words = data => {
  const hex = String(data).replace(/^0x/, '');
  if (hex.length % 64 || !/^[0-9a-f]*$/i.test(hex)) throw TypeError('Swap data must be whole 32-byte words');
  return Array.from({length: hex.length / 64}, (_, i) => BigInt('0x' + hex.slice(i * 64, i * 64 + 64)));
};
const signed = value => value >= 1n << 255n ? value - (1n << 256n) : value;
const abs = value => value < 0n ? -value : value;
const scaled = (value, decimals) => Number(value) / 10 ** decimals;
const hexNumber = value => typeof value === 'number' ? value : parseInt(value, 16);

/**
 * Decodes one Swap log. options: {base: 0|1 (token index priced), decimals0, decimals1}.
 * The version is read from topic0. Returns {time, price, amount, side, priceError, blockNumber, logIndex, tx}.
 */
export function decodeSwapLog(log, {base = 0, decimals0, decimals1} = {}) {
  if (base !== 0 && base !== 1) throw RangeError('base must be token index 0 or 1');
  if (!Number.isInteger(decimals0) || !Number.isInteger(decimals1)) throw TypeError('decimals0 and decimals1 are required');
  const topic = String(log.topics?.[0]).toLowerCase(), values = words(log.data);
  let amount0, amount1;
  if (topic === SWAP_TOPICS.v3) {
    if (values.length !== 5) throw TypeError('V3 Swap data has five words');
    amount0 = signed(values[0]); amount1 = signed(values[1]);
  } else if (topic === SWAP_TOPICS.v2) {
    if (values.length !== 4) throw TypeError('V2 Swap data has four words');
    const [in0, in1, out0, out1] = values;
    amount0 = in0 - out0; amount1 = in1 - out1;
  } else throw TypeError('Not a Uniswap V2 or V3 Swap log');
  const [baseRaw, quoteRaw] = base === 0 ? [amount0, amount1] : [amount1, amount0];
  const [baseDecimals, quoteDecimals] = base === 0 ? [decimals0, decimals1] : [decimals1, decimals0];
  if (!baseRaw || !quoteRaw || (baseRaw > 0n) === (quoteRaw > 0n)) throw RangeError('Swap has no two-sided execution price');
  const amount = scaled(abs(baseRaw), baseDecimals);
  return {
    time: log.blockTimestamp === undefined ? undefined : hexNumber(log.blockTimestamp) * 1000,
    price: scaled(abs(quoteRaw), quoteDecimals) / amount,
    amount,
    side: baseRaw < 0n ? 'buy' : 'sell',
    // Upper bound on the relative rounding error of price: one unit of the smaller raw amount.
    priceError: 1 / Number(abs(baseRaw) < abs(quoteRaw) ? abs(baseRaw) : abs(quoteRaw)),
    blockNumber: hexNumber(log.blockNumber),
    logIndex: hexNumber(log.logIndex),
    tx: log.transactionHash
  };
}

const order = (a, b) => a.time - b.time || a.blockNumber - b.blockNumber || a.logIndex - b.logIndex;

/**
 * Buckets decoded swaps into OHLCV candles. Volume is the base amount. Empty buckets stay empty.
 * minAmount (default 0) skips swaps smaller than that base amount. maxPriceError (default Infinity) skips
 * swaps whose price rounding error can exceed it, e.g. 0.001 for 0.1%: dust swaps carry rounded prices.
 */
export function swapsToCandles(swaps, intervalMs, {minAmount = 0, maxPriceError = Infinity} = {}) {
  if (!Number.isSafeInteger(intervalMs) || intervalMs <= 0) throw RangeError('intervalMs must be a positive integer');
  if (!(minAmount >= 0)) throw RangeError('minAmount must be zero or positive');
  if (!(maxPriceError > 0)) throw RangeError('maxPriceError must be positive');
  const candles = [];
  for (const swap of [...swaps].sort(order)) {
    if (swap.amount < minAmount || swap.priceError > maxPriceError) continue;
    if (!Number.isFinite(swap.time)) throw TypeError('Each swap needs a time (block timestamp)');
    const time = Math.floor(swap.time / intervalMs) * intervalMs, last = candles.at(-1);
    if (last?.time === time) {
      last.high = Math.max(last.high, swap.price); last.low = Math.min(last.low, swap.price);
      last.close = swap.price; last.volume += swap.amount;
    } else candles.push({time, open: swap.price, high: swap.price, low: swap.price, close: swap.price, volume: swap.amount});
  }
  return candles;
}

/** Plugin markers for swaps whose base amount is at least minAmount. */
export function swapMarkers(swaps, {minAmount, buyColor = '#22ab94', sellColor = '#f23645', format = n => n.toLocaleString('en-US', {maximumFractionDigits: 2})} = {}) {
  if (!(minAmount > 0)) throw RangeError('minAmount must be positive');
  return [...swaps].sort(order).filter(swap => swap.amount >= minAmount).map(swap => ({
    time: swap.time, price: swap.price, color: swap.side === 'buy' ? buyColor : sellColor,
    label: (swap.side === 'buy' ? 'B ' : 'S ') + format(swap.amount)
  }));
}

// ---------------------------------------------------------------------------
// Live datafeed for one pool over JSON-RPC.

const SELECTORS = {token0: '0x0dfe1681', token1: '0xd21220a7', decimals: '0x313ce567', symbol: '0x95d89b41', slot0: '0x3850c7bd', getReserves: '0x0902f1ac'};
const UNITS = {s: 1e3, m: 6e4, h: 36e5, d: 864e5, D: 864e5, w: 6048e5};
const intervalToMs = interval => {
  const match = /^([1-9]\d*)([smhdDw])$/.exec(interval);
  if (!match) throw RangeError('Unsupported interval ' + interval);
  return Number(match[1]) * UNITS[match[2]];
};
const toHex = n => '0x' + n.toString(16);

/** Wraps a JSON-RPC URL as (method, params) => result. A function is returned unchanged. */
export function jsonRpc(rpc, {fetch: fetchImpl = globalThis.fetch} = {}) {
  if (typeof rpc === 'function') return rpc;
  const url = new URL(rpc);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw TypeError('rpc must be an http(s) URL or a function');
  let id = 0;
  return async (method, params) => {
    const response = await fetchImpl(url, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: ++id, method, params})});
    if (!response.ok) throw Error(method + ': HTTP ' + response.status);
    const body = await response.json();
    if (body.error) throw Error(method + ': ' + (body.error.message || JSON.stringify(body.error)));
    return body.result;
  };
}

function decodeString(hex) {
  const raw = String(hex).replace(/^0x/, '');
  if (raw.length === 64) return new TextDecoder().decode(Uint8Array.from(raw.match(/../g).map(b => parseInt(b, 16)).filter(Boolean))).trim();
  if (raw.length < 128) return '';
  const length = Number(BigInt('0x' + raw.slice(64, 128)));
  const bytes = raw.slice(128, 128 + length * 2).match(/../g) || [];
  return new TextDecoder().decode(Uint8Array.from(bytes.map(b => parseInt(b, 16)))).trim();
}

/**
 * Creates a Lumen datafeed for one Uniswap V2 pair or V3 pool.
 * options: {rpc (URL or (method, params) => result), pool, base ('auto'|0|1), version ('auto'|'v2'|'v3'),
 *   intervals, priceScale, label, minAmount, maxPriceError, confirmations, blockRange, maxRequests, concurrency, pollMs, trades, txUrl}
 */
export async function evmPoolDatafeed({
  rpc, pool, base = 'auto', version = 'auto', intervals = ['1m', '5m', '15m', '1h', '4h', '1d'], priceScale, label,
  minAmount = 0, maxPriceError = Infinity, confirmations = 0, blockRange = 500, maxRequests = 40, concurrency = 8, pollMs = 4000, trades = false, txUrl
} = {}) {
  const call = jsonRpc(rpc);
  if (!/^0x[0-9a-fA-F]{40}$/.test(String(pool))) throw TypeError('pool must be a 0x-prefixed address');
  pool = pool.toLowerCase();
  for (const [name, value] of [['confirmations', confirmations], ['blockRange', blockRange], ['maxRequests', maxRequests], ['concurrency', concurrency], ['pollMs', pollMs]])
    if (!Number.isSafeInteger(value) || value < (name === 'confirmations' ? 0 : 1)) throw RangeError(name + ' must be a ' + (name === 'confirmations' ? 'non-negative' : 'positive') + ' integer');
  for (const interval of intervals) intervalToMs(interval);
  if (!(maxPriceError > 0)) throw RangeError('maxPriceError must be positive');
  const read = (to, data) => call('eth_call', [{to, data}, 'latest']);
  const address = async selector => '0x' + (await read(pool, selector)).slice(-40).toLowerCase();
  let token0, token1;
  try { [token0, token1] = [await address(SELECTORS.token0), await address(SELECTORS.token1)]; }
  catch (error) { throw Error('Not a Uniswap V2 pair or V3 pool: token0()/token1() failed (' + error.message + ')'); }
  const tokens = await Promise.all([token0, token1].map(async token => ({
    address: token,
    decimals: Number(BigInt(await read(token, SELECTORS.decimals))),
    symbol: await read(token, SELECTORS.symbol).then(decodeString, () => '') || token.slice(0, 6) + '…' + token.slice(-4)
  })));

  // Spot price of token0 in token1 units, from slot0 (V3) or reserves (V2); also identifies the version.
  let spot0;
  if (version !== 'v2') {
    const slot0 = await read(pool, SELECTORS.slot0).catch(() => '0x');
    if (slot0.length >= 2 + 64 * 2) { version = 'v3'; spot0 = (Number(BigInt(slot0.slice(0, 66))) / 2 ** 96) ** 2 * 10 ** (tokens[0].decimals - tokens[1].decimals); }
    else if (version === 'v3') throw Error('Pool has no slot0(); not a V3 pool');
  }
  if (version !== 'v3') {
    const reserves = await read(pool, SELECTORS.getReserves);
    const r0 = BigInt(reserves.slice(0, 66)), r1 = BigInt('0x' + reserves.slice(66, 130));
    version = 'v2'; spot0 = r0 ? scaled(r1, tokens[1].decimals) / scaled(r0, tokens[0].decimals) : 0;
  }
  if (base === 'auto') base = !spot0 || spot0 >= 1 ? 0 : 1;
  if (base !== 0 && base !== 1) throw RangeError("base must be 'auto', 0 or 1");
  const spot = base === 0 ? spot0 : 1 / spot0;
  if (priceScale === undefined) priceScale = 10 ** Math.min(12, Math.max(2, 5 - Math.floor(Math.log10(spot || 1))));
  const symbol = label ?? tokens[base].symbol + ' / ' + tokens[1 - base].symbol;
  const topic = SWAP_TOPICS[version], decode = {base, decimals0: tokens[0].decimals, decimals1: tokens[1].decimals};

  const headers = new Map();
  async function blockTime(number) {
    if (!headers.has(number)) {
      if (headers.size > 5000) headers.delete(headers.keys().next().value);
      const block = await call('eth_getBlockByNumber', [toHex(number), false]);
      if (!block) throw Error('Block ' + number + ' not found');
      headers.set(number, hexNumber(block.timestamp) * 1000);
    }
    return headers.get(number);
  }
  const head = async () => hexNumber(await call('eth_blockNumber', [])) - confirmations;
  async function logs(from, to) {
    const rows = await call('eth_getLogs', [{address: pool, topics: [topic], fromBlock: toHex(from), toBlock: toHex(to)}]);
    const swaps = [];
    await Promise.all([...new Set(rows.filter(log => log.blockTimestamp === undefined).map(log => hexNumber(log.blockNumber)))].map(blockTime));
    for (const log of rows) {
      if (log.removed) continue;
      const time = log.blockTimestamp === undefined ? await blockTime(hexNumber(log.blockNumber)) : hexNumber(log.blockTimestamp) * 1000;
      try { swaps.push({...decodeSwapLog(log, decode), time, recipient: log.topics[2] && '0x' + log.topics[2].slice(-40)}); } catch {}
    }
    return swaps;
  }
  // Last block whose time is <= ms, by binary search over block headers.
  async function blockAt(ms, latest) {
    if (await blockTime(latest) <= ms) return latest;
    let lo = 0, hi = latest;
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (await blockTime(mid) <= ms) lo = mid; else hi = mid - 1; }
    return lo;
  }

  const tails = new Map(), loading = new Map();
  const kept = swap => swap.amount >= minAmount && !(swap.priceError > maxPriceError);
  const tradeOf = swap => ({
    time: swap.time, side: swap.side, price: swap.price, amount: swap.amount,
    wallet: swap.recipient.slice(0, 6) + '…' + swap.recipient.slice(-4), walletId: 'evm:' + swap.recipient,
    ...(txUrl && swap.tx ? {source: {label: 'Transaction ↗', url: txUrl(swap.tx)}} : {})
  });
  return {
    info: () => ({name: 'Uniswap ' + version.toUpperCase(), source: pool, symbol, priceScale, intervals: [...intervals], baseSymbol: tokens[base].symbol}),
    pool: {address: pool, version, base, tokens},
    history(request) {
      const run = loadHistory(request);
      loading.set(request.interval, run);
      run.finally(() => { if (loading.get(request.interval) === run) loading.delete(request.interval); }).catch(() => {});
      return run;
    },
    subscribe({interval}, onBar, onTrade) {
      return live(interval, onBar, onTrade);
    }
  };

  async function loadHistory({interval, from, to, limit}) {
      const ms = intervalToMs(interval), latest = await head();
      const end = await blockAt(to, latest);
      const swaps = [];
      let hi = end, requests = 0;
      // Fetch `concurrency` ranges at a time, newest first, until the window, limit or budget is reached.
      while (hi >= 0 && requests < maxRequests) {
        const ranges = [];
        for (let top = hi; top >= 0 && ranges.length < Math.min(concurrency, maxRequests - requests); top -= blockRange) ranges.push([Math.max(0, top - blockRange + 1), top]);
        const batches = await Promise.all(ranges.map(([lo, top]) => logs(lo, top)));
        for (const batch of batches) swaps.push(...batch);
        requests += ranges.length;
        const lo = ranges.at(-1)[0];
        const buckets = new Set(swaps.filter(kept).map(s => Math.floor(s.time / ms)));
        const oldest = batches.at(-1).length ? Math.min(...batches.at(-1).map(s => s.time)) : undefined;
        if (lo === 0 || buckets.size > limit || (oldest ?? await blockTime(lo)) < from) break;
        hi = lo - 1;
      }
      const candles = swapsToCandles(swaps.filter(s => s.time >= from && s.time <= to), ms, {minAmount, maxPriceError}).slice(-limit);
      if (end === latest) tails.set(interval, {block: end, candle: candles.at(-1) && {...candles.at(-1)}});
      else tails.delete(interval);
      return candles;
  }

  function live(interval, onBar, onTrade) {
      const ms = intervalToMs(interval);
      let active = true, timer, last, candle, started = false;
      const poll = async () => {
        try {
          if (!started) {
            // Continue from the history load for this interval, even one still in flight.
            await loading.get(interval)?.catch(() => {});
            const tail = tails.get(interval);
            last = tail?.block; candle = tail?.candle && {...tail.candle}; started = true;
          }
          const latest = await head();
          if (last === undefined) last = latest;
          for (let lo = last + 1; active && lo <= latest; lo += blockRange) {
            const hi = Math.min(latest, lo + blockRange - 1), swaps = await logs(lo, hi);
            if (!active) return;
            const changed = [];
            for (const swap of swaps.sort((a, b) => a.time - b.time || a.blockNumber - b.blockNumber || a.logIndex - b.logIndex)) {
              if (trades && onTrade && swap.recipient) onTrade(tradeOf(swap));
              if (!kept(swap)) continue;
              const time = Math.floor(swap.time / ms) * ms;
              if (candle && time < candle.time) continue;
              if (candle?.time === time) { candle.high = Math.max(candle.high, swap.price); candle.low = Math.min(candle.low, swap.price); candle.close = swap.price; candle.volume += swap.amount; }
              else { if (candle && changed.at(-1) !== candle) changed.push(candle); candle = {time, open: swap.price, high: swap.price, low: swap.price, close: swap.price, volume: swap.amount}; }
              if (changed.at(-1) !== candle) changed.push(candle);
            }
            for (const bar of changed) onBar({...bar});
            last = hi;
          }
        } catch (error) {
          if (typeof console !== 'undefined') console.warn('evmPoolDatafeed poll failed:', error.message);
        }
        if (active) timer = setTimeout(poll, pollMs);
      };
      timer = setTimeout(poll, 0);
      return () => { active = false; clearTimeout(timer); };
  }
}
