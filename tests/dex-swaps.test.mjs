import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {SWAP_TOPICS, decodeSwapLog, swapMarkers, swapsToCandles} from 'lumen-ohlcv/dex';

const load = name => JSON.parse(readFileSync(new URL('./fixtures/dex/' + name, import.meta.url), 'utf8'));
const v3 = load('v3-usdc-weth.json'), v2 = load('v2-usdc-weth.json');
// token0 = USDC (6), token1 = WETH (18); price WETH in USDC.
const options = {base: 1, decimals0: 6, decimals1: 18};
const median = values => { const s = [...values].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

test('fixtures are unmodified finalized mainnet logs for the documented pools', () => {
  for (const [fixture, topic] of [[v3, SWAP_TOPICS.v3], [v2, SWAP_TOPICS.v2]]) {
    assert.equal(fixture.provenance.chainId, 1);
    assert.ok(fixture.logs.length > 10);
    for (const log of fixture.logs) {
      assert.equal(log.address, fixture.provenance.pool);
      assert.equal(log.topics[0], topic);
      const block = parseInt(log.blockNumber, 16);
      assert.ok(block >= fixture.provenance.fromBlock && block <= fixture.provenance.toBlock);
    }
  }
});

test('V3 execution prices sit next to the post-swap pool price in the same log', () => {
  for (const log of v3.logs) {
    const swap = decodeSwapLog(log, options);
    const sqrt = BigInt('0x' + log.data.slice(2 + 64 * 2, 2 + 64 * 3));
    const token1PerToken0 = (Number(sqrt) / 2 ** 96) ** 2 * 10 ** (6 - 18);
    const poolPrice = 1 / token1PerToken0;
    assert.ok(Math.abs(swap.price / poolPrice - 1) < 0.01, swap.tx + ' ' + swap.price + ' vs ' + poolPrice);
    assert.ok(swap.amount > 0 && ['buy', 'sell'].includes(swap.side));
    assert.equal(swap.time, parseInt(log.blockTimestamp, 16) * 1000);
  }
});

test('V2 and V3 agree on the pair price over the same window', () => {
  const a = median(v3.logs.map(log => decodeSwapLog(log, options).price));
  const b = median(v2.logs.map(log => decodeSwapLog(log, options).price));
  assert.ok(Math.abs(a / b - 1) < 0.02, a + ' vs ' + b);
});

test('side follows the pool perspective and base selection flips price and amount', () => {
  const word = n => (n < 0n ? (1n << 256n) + n : n).toString(16).padStart(64, '0');
  // Pool pays 2 WETH (token1 -2e18) and receives 6000 USDC (token0 +6000e6): a WETH buy at 3000.
  const log = {topics: [SWAP_TOPICS.v3], data: '0x' + [6000_000000n, -2n * 10n ** 18n, 0n, 0n, 0n].map(word).join(''), blockNumber: '0x10', logIndex: '0x1', blockTimestamp: '0x5'};
  assert.deepEqual(decodeSwapLog(log, options), {time: 5000, price: 3000, amount: 2, side: 'buy', priceError: 1 / 6e9, blockNumber: 16, logIndex: 1, tx: undefined});
  const usdc = decodeSwapLog(log, {base: 0, decimals0: 6, decimals1: 18});
  assert.deepEqual([usdc.price, usdc.amount, usdc.side], [2 / 6000, 6000, 'sell']);
  // The same trade through a V2 pair: amount0In = 6000 USDC, amount1Out = 2 WETH.
  const v2log = {topics: [SWAP_TOPICS.v2], data: '0x' + [6000_000000n, 0n, 0n, 2n * 10n ** 18n].map(word).join(''), blockNumber: '0x10', logIndex: '0x2', blockTimestamp: '0x5'};
  assert.deepEqual(decodeSwapLog(v2log, options), {time: 5000, price: 3000, amount: 2, side: 'buy', priceError: 1 / 6e9, blockNumber: 16, logIndex: 2, tx: undefined});
});

test('malformed or one-sided logs are rejected', () => {
  const zero = '0x' + '0'.repeat(64 * 5);
  assert.throws(() => decodeSwapLog({topics: ['0x01'], data: zero}, options), /Not a Uniswap/);
  assert.throws(() => decodeSwapLog({topics: [SWAP_TOPICS.v3], data: zero.slice(0, -64)}, options), /five words/);
  assert.throws(() => decodeSwapLog({topics: [SWAP_TOPICS.v3], data: zero}, options), /two-sided/);
  assert.throws(() => decodeSwapLog({topics: [SWAP_TOPICS.v3], data: zero}, {base: 2, decimals0: 6, decimals1: 18}), /base/);
  assert.throws(() => decodeSwapLog({topics: [SWAP_TOPICS.v3], data: zero}, {base: 1}), /decimals/);
});

test('candles bucket swaps in block and log order, sum base volume and skip empty buckets', () => {
  const swaps = v3.logs.map(log => decodeSwapLog(log, options));
  const candles = swapsToCandles(swaps, 60_000);
  const total = swaps.reduce((sum, s) => sum + s.amount, 0);
  assert.ok(Math.abs(candles.reduce((sum, c) => sum + c.volume, 0) - total) < 1e-9 * total);
  for (const [i, c] of candles.entries()) {
    assert.equal(c.time % 60_000, 0);
    if (i) assert.ok(c.time > candles[i - 1].time);
    assert.ok(c.low <= Math.min(c.open, c.close) && c.high >= Math.max(c.open, c.close));
  }
  const first = swaps.filter(s => Math.floor(s.time / 60_000) * 60_000 === candles[0].time)
    .sort((a, b) => a.blockNumber - b.blockNumber || a.logIndex - b.logIndex);
  assert.equal(candles[0].open, first[0].price);
  assert.equal(candles[0].close, first.at(-1).price);
  assert.throws(() => swapsToCandles([{price: 1, amount: 1}], 60_000), /time/);
  assert.throws(() => swapsToCandles([], 60_000, {minAmount: -1}), /minAmount/);
  assert.throws(() => swapsToCandles([], 0), /intervalMs/);
});

test('minAmount drops dust swaps whose rounded prices would distort candles', () => {
  const swaps = v2.logs.map(log => decodeSwapLog(log, options));
  const dust = swaps.filter(s => s.amount < 1e-6);
  assert.ok(dust.length > 0 && dust.every(s => Math.abs(s.price / median(swaps.map(x => x.price)) - 1) > 0.02), 'fixture has off-price dust');
  const all = swapsToCandles(swaps, 60_000), clean = swapsToCandles(swaps, 60_000, {minAmount: 1e-6});
  const lowest = candles => Math.min(...candles.map(c => c.low));
  assert.ok(lowest(all) < lowest(clean));
  const mid = median(swaps.map(s => s.price));
  for (const c of clean) assert.ok(c.low / mid > 0.98 && c.high / mid < 1.02);
});

test('maxPriceError drops swaps whose integer rounding can move the price', () => {
  const swaps = v2.logs.map(log => decodeSwapLog(log, options));
  const dust = swaps.filter(s => s.amount < 1e-6);
  assert.ok(dust.length && dust.every(s => s.priceError > 0.01), 'dust prices can be off by more than 1%');
  const clean = swapsToCandles(swaps, 60_000, {maxPriceError: 0.001}), mid = median(swaps.map(s => s.price));
  assert.equal(clean.reduce((n, c) => n + c.volume, 0).toFixed(9), swaps.filter(s => s.priceError <= 0.001).reduce((n, s) => n + s.amount, 0).toFixed(9));
  for (const c of clean) assert.ok(c.low / mid > 0.98 && c.high / mid < 1.02);
  assert.throws(() => swapsToCandles(swaps, 60_000, {maxPriceError: 0}), /maxPriceError/);
});

test('markers keep swaps at or above the threshold with side colors', () => {
  const swaps = v2.logs.map(log => decodeSwapLog(log, options));
  const min = median(swaps.map(s => s.amount));
  const markers = swapMarkers(swaps, {minAmount: min});
  assert.equal(markers.length, swaps.filter(s => s.amount >= min).length);
  for (const m of markers) {
    assert.match(m.label, /^[BS] /);
    assert.equal(m.color, m.label.startsWith('B') ? '#22ab94' : '#f23645');
  }
  assert.throws(() => swapMarkers(swaps, {minAmount: 0}), /minAmount/);
});
