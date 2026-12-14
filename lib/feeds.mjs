// Helpers for charts whose data comes from the host's own backend.
// Nothing here talks to a network by itself.

const finite = value => typeof value === 'number' && Number.isFinite(value);
const isCandle = bar => bar && finite(bar.time) && finite(bar.open) && finite(bar.high) && finite(bar.low) && finite(bar.close);
const copy = bar => ({time: bar.time, open: bar.open, high: bar.high, low: bar.low, close: bar.close, volume: finite(bar.volume) ? bar.volume : 0});

/**
 * Takes past candles from one datafeed and live updates from another.
 *
 * merge: 'replace' when the live feed sends complete candles (an exchange or
 * backend kline stream). 'extend' when it builds candles only from trades it
 * saw after subscribing (evmPoolDatafeed without its own history): its first
 * candle is then merged onto the last history candle of the same bucket.
 */
export function combineDatafeeds({history, live, merge = 'replace', info: overrides} = {}) {
  if (!history || typeof history.info !== 'function' || typeof history.history !== 'function') throw new TypeError('history must be a datafeed with info() and history()');
  if (!live || typeof live.subscribe !== 'function') throw new TypeError('live must be a datafeed with subscribe()');
  if (merge !== 'replace' && merge !== 'extend') throw new TypeError("merge must be 'replace' or 'extend'");
  if (overrides !== undefined && (typeof overrides !== 'object' || overrides === null)) throw new TypeError('info must be an object');

  // Newest history candle per interval, and the history request still in flight.
  const tails = new Map(), loading = new Map();
  const liveIntervals = () => {
    try { return typeof live.info === 'function' ? live.info()?.intervals : undefined; } catch { return undefined; }
  };

  const feed = {
    info: () => ({...history.info(), ...overrides}),
    history(request) {
      const run = Promise.resolve().then(() => history.history(request)).then(rows => {
        const last = Array.isArray(rows) ? rows.at(-1) : undefined;
        const tail = tails.get(request.interval);
        // Scrolling back loads older windows; only a newer candle moves the tail.
        if (isCandle(last) && (!tail || last.time >= tail.time)) tails.set(request.interval, copy(last));
        return rows;
      });
      loading.set(request.interval, run);
      run.finally(() => { if (loading.get(request.interval) === run) loading.delete(request.interval); }).catch(() => {});
      return run;
    },
    subscribe(request, onBar, onTrade) {
      const {interval} = request;
      const intervals = liveIntervals();
      const source = !Array.isArray(intervals) || intervals.includes(interval) ? live : typeof history.subscribe === 'function' ? history : null;
      if (!source) return () => {};
      let active = true, base, ready = false, last;
      const queue = [];
      const emit = bar => {
        if (!isCandle(bar)) return;
        let next = copy(bar);
        if (last && next.time < last.time) return;
        if (base && next.time < base.time) return;
        if (source === live && merge === 'extend' && base && next.time === base.time) {
          next = {time: next.time, open: base.open, high: Math.max(base.high, next.high), low: Math.min(base.low, next.low), close: next.close, volume: base.volume + next.volume};
        }
        last = next;
        onBar(next);
      };
      const handle = bar => { if (!active) return; if (ready) emit(bar); else queue.push(bar); };
      let stop;
      try { stop = source.subscribe(request, handle, onTrade && (trade => { if (active) onTrade(trade); })); }
      catch (error) { active = false; throw error; }
      // Wait one turn so a history() call made right after subscribe() is seen,
      // then for that history, so live candles continue from its last candle.
      Promise.resolve().then(() => loading.get(interval)?.catch(() => {})).then(() => {
        if (!active) return;
        const tail = tails.get(interval);
        base = tail && copy(tail);
        ready = true;
        for (const bar of queue.splice(0)) emit(bar);
      });
      return () => { active = false; queue.length = 0; if (typeof stop === 'function') stop(); };
    }
  };
  if (typeof history.getSecurityBars === 'function') feed.getSecurityBars = request => history.getSecurityBars(request);
  if (typeof history.searchSymbols === 'function') feed.searchSymbols = (query, options) => history.searchSymbols(query, options);
  return feed;
}

const INTERVAL_MS = {s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000, w: 604_800_000};
function intervalMs(interval) {
  const match = /^(\d+)([smhdw])$/.exec(String(interval));
  if (!match || Number(match[1]) <= 0) throw new RangeError('Unsupported interval ' + interval);
  return Number(match[1]) * INTERVAL_MS[match[2]];
}
const number = value => typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
// Seconds since 1973 stay below 1e11; milliseconds since 1973 are above it.
const toMs = time => { const t = number(time); return typeof t === 'number' && Number.isFinite(t) ? (Math.abs(t) < 1e11 ? t * 1000 : t) : NaN; };
const pick = (row, keys) => { for (const key of keys) if (row[key] !== undefined) return row[key]; };

/**
 * Reads one candle from common backend shapes: [time, open, high, low, close, volume?]
 * arrays, or objects with time/t/timestamp/openTime/date, open/o, high/h, low/l,
 * close/c and volume/v/vol. Numbers may be numeric strings; time may be seconds,
 * milliseconds or an ISO date string. Returns null when the row is not a candle.
 */
export function parseCandle(row) {
  if (!row || typeof row !== 'object') return null;
  let time, open, high, low, close, volume;
  if (Array.isArray(row)) [time, open, high, low, close, volume] = row;
  else {
    time = pick(row, ['time', 't', 'timestamp', 'openTime', 'date', 'ts']);
    open = pick(row, ['open', 'o']); high = pick(row, ['high', 'h']); low = pick(row, ['low', 'l']); close = pick(row, ['close', 'c']);
    volume = pick(row, ['volume', 'v', 'vol']);
  }
  const ms = typeof time === 'string' && !/^\s*-?\d+(\.\d+)?\s*$/.test(time) ? Date.parse(time) : toMs(time);
  const bar = {time: ms, open: number(open), high: number(high), low: number(low), close: number(close), volume: volume === undefined || volume === null ? 0 : number(volume)};
  return isCandle(bar) && finite(bar.volume) ? bar : null;
}

const defaultRows = json => Array.isArray(json) ? json : json && typeof json === 'object' ? (['data', 'candles', 'result', 'bars', 'klines'].map(k => json[k]).find(Array.isArray) ?? []) : [];

function fillTemplate(template, values) {
  return template.replace(/\{(\w+)\}/g, (all, key) => Object.hasOwn(values, key) ? encodeURIComponent(String(values[key])) : all);
}

/**
 * A datafeed that reads candles from your HTTP API. Live updates come from
 * `live` (another datafeed, for example websocketDatafeed), from polling when
 * `pollMs` is set, or not at all.
 */
export function restDatafeed(options = {}) {
  const {symbol, priceScale, intervals, url, rows = defaultRows, bar = parseCandle, timeUnit = 'ms', intervalName, fetch: request = globalThis.fetch, init, timeoutMs = 10_000, pollMs = 0, live, liveMerge = 'replace', info: extra} = options;
  if (typeof symbol !== 'string' || !symbol) throw new TypeError('symbol is required');
  if (!Number.isSafeInteger(priceScale) || priceScale < 1 || !Number.isInteger(Math.log10(priceScale))) throw new TypeError('priceScale must be 1, 10, 100, … (a power of ten): 100 shows two decimals');
  if (!Array.isArray(intervals) || !intervals.length) throw new TypeError('intervals must be a non-empty array, such as ["1m", "1h"]');
  for (const interval of intervals) intervalMs(interval);
  if (typeof url !== 'string' && typeof url !== 'function') throw new TypeError('url must be a template string or a function');
  if (timeUnit !== 'ms' && timeUnit !== 's') throw new TypeError("timeUnit must be 'ms' or 's'");
  if (typeof request !== 'function') throw new TypeError('fetch is not available; pass options.fetch');
  if (typeof rows !== 'function' || typeof bar !== 'function') throw new TypeError('rows and bar must be functions');
  if (!(pollMs >= 0)) throw new TypeError('pollMs must be 0 or more');

  const nameOf = interval => typeof intervalName === 'function' ? intervalName(interval) : intervalName && Object.hasOwn(intervalName, interval) ? intervalName[interval] : interval;
  const query = r => timeUnit === 's' ? {...r, from: Math.floor(r.from / 1000), to: Math.floor(r.to / 1000)} : r;

  async function load(req) {
    if (!intervals.includes(req.interval)) throw new RangeError('Unsupported interval ' + req.interval);
    const params = {...query(req), interval: nameOf(req.interval), symbol};
    const address = typeof url === 'function' ? url({...req, symbol, interval: req.interval, name: params.interval}) : fillTemplate(url, params);
    const extra = typeof init === 'function' ? init(req) : init;
    const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined;
    const response = await request(address, {...(signal ? {signal} : {}), ...extra});
    if (!response.ok) throw new Error('History request failed: HTTP ' + response.status);
    const list = rows(await response.json(), req);
    if (!Array.isArray(list)) throw new TypeError('rows() must return an array');
    const byTime = new Map();
    for (const row of list) { const candle = bar(row, req); if (candle && isCandle(candle)) byTime.set(candle.time, copy(candle)); }
    if (list.length && !byTime.size) throw new TypeError('No candles could be read from the response; pass a bar(row) function');
    return [...byTime.values()].filter(c => c.time >= req.from && c.time <= req.to).sort((a, b) => a.time - b.time).slice(-req.limit);
  }

  const feed = {
    info: () => ({symbol, priceScale, intervals: [...intervals], ...extra}),
    history: load,
    subscribe: () => () => {}
  };
  if (live) return combineDatafeeds({history: feed, live, merge: liveMerge});
  if (!(pollMs > 0)) return feed;
  // Polling re-reads the latest window. combineDatafeeds waits for the chart's
  // history and drops candles older than it, so a poll never rewinds the chart.
  const poller = {
    subscribe({interval}, onBar) {
      const ms = intervalMs(interval);
      let active = true, timer, last;
      const poll = async () => {
        try {
          const now = Date.now();
          const candles = await load({interval, from: last ? last.time : now - 2 * ms, to: now, limit: 1000});
          for (const candle of candles) {
            if (!active) return;
            if (last && (candle.time < last.time || (candle.time === last.time && candle.open === last.open && candle.high === last.high && candle.low === last.low && candle.close === last.close && candle.volume === last.volume))) continue;
            last = candle; onBar({...candle});
          }
        } catch (error) {
          if (typeof console !== 'undefined') console.warn('restDatafeed poll failed:', error.message);
        }
        if (active) timer = setTimeout(poll, pollMs);
      };
      timer = setTimeout(poll, pollMs);
      return () => { active = false; clearTimeout(timer); };
    }
  };
  return combineDatafeeds({history: feed, live: poller, merge: 'replace'});
}

/**
 * A live-only datafeed over WebSocket. Pair it with your history, for example
 * restDatafeed({..., live: websocketDatafeed({...})}).
 */
export function websocketDatafeed(options = {}) {
  const {url, subscribe: hello, unsubscribe: bye, parse, intervals, WebSocket: Socket = globalThis.WebSocket, reconnectMs = 1000, maxReconnectMs = 30_000, onError} = options;
  if (typeof url !== 'string' && typeof url !== 'function') throw new TypeError('url must be a string or a function');
  if (typeof Socket !== 'function') throw new TypeError('WebSocket is not available; pass options.WebSocket');
  if (parse !== undefined && typeof parse !== 'function') throw new TypeError('parse must be a function');
  if (intervals !== undefined && !Array.isArray(intervals)) throw new TypeError('intervals must be an array');
  const encode = message => typeof message === 'string' || message instanceof ArrayBuffer || ArrayBuffer.isView(message) ? message : JSON.stringify(message);
  const read = (data, request) => {
    if (parse) return parse(data, request);
    let value = data;
    if (typeof data === 'string') { try { value = JSON.parse(data); } catch { return null; } }
    return value;
  };
  const toBars = value => {
    if (value === null || value === undefined) return [];
    const list = Array.isArray(value) && (value.length === 0 || typeof value[0] === 'object') ? value : [value];
    return list.map(item => isCandle(item) ? copy(item) : parseCandle(item)).filter(Boolean);
  };

  return {
    ...(intervals ? {info: () => ({symbol: '', priceScale: 1, intervals: [...intervals]})} : {}),
    async history() { return []; },
    subscribe(request, onBar) {
      let active = true, socket, timer, delay = reconnectMs;
      const report = error => { if (active && onError) onError(error); };
      const connect = () => {
        if (!active) return;
        try { socket = new Socket(typeof url === 'function' ? url(request) : url); }
        catch (error) { report(error); schedule(); return; }
        socket.onopen = () => {
          delay = reconnectMs;
          if (hello) { try { const message = hello(request); if (message !== undefined && message !== null) socket.send(encode(message)); } catch (error) { report(error); } }
        };
        socket.onmessage = event => {
          if (!active) return;
          let bars;
          try { bars = toBars(read(event.data, request)); } catch (error) { report(error); return; }
          for (const candle of bars) onBar(candle);
        };
        socket.onerror = () => report(new Error('WebSocket error'));
        socket.onclose = () => { if (active) { report(new Error('WebSocket closed; reconnecting')); schedule(); } };
      };
      const schedule = () => {
        clearTimeout(timer);
        timer = setTimeout(connect, delay);
        delay = Math.min(maxReconnectMs, delay * 2);
      };
      connect();
      return () => {
        active = false; clearTimeout(timer);
        if (!socket) return;
        try { if (bye && socket.readyState === 1) { const message = bye(request); if (message !== undefined && message !== null) socket.send(encode(message)); } } catch {}
        socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
        try { socket.close(); } catch {}
      };
    }
  };
}
