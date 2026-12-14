import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCandle, restDatafeed, websocketDatafeed} from '../lib/feeds.mjs';

const M = 60_000, T0 = 1_765_000_000_000; // a minute-aligned time in 2025
const bar = (time, o, h, l, c, v = 1) => ({time, open: o, high: h, low: l, close: c, volume: v});
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

function fakeFetch(respond) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({url, init});
    const {status = 200, body} = await respond(url, calls.length);
    return {ok: status >= 200 && status < 300, status, json: async () => body};
  };
  return {fetch, calls};
}

test('parseCandle reads arrays, short and long keys, numeric strings, seconds and ISO dates', () => {
  const expected = bar(T0, 1, 2, 0.5, 1.5, 10);
  assert.deepEqual(parseCandle([T0, 1, 2, 0.5, 1.5, 10]), expected);
  assert.deepEqual(parseCandle([String(T0 / 1000), '1', '2', '0.5', '1.5', '10']), expected);
  assert.deepEqual(parseCandle({t: T0 / 1000, o: 1, h: 2, l: 0.5, c: 1.5, v: 10}), expected);
  assert.deepEqual(parseCandle({timestamp: T0, open: '1', high: '2', low: '0.5', close: '1.5', volume: '10'}), expected);
  assert.deepEqual(parseCandle({date: new Date(T0).toISOString(), open: 1, high: 2, low: 0.5, close: 1.5}), {...expected, volume: 0});
  assert.equal(parseCandle({time: T0, open: 1}), null);
  assert.equal(parseCandle('nope'), null);
});

test('history fills the URL template, unwraps {data}, sorts, dedupes, clips and limits', async () => {
  const {fetch, calls} = fakeFetch(() => ({body: {data: [
    [T0 + 2 * M, 3, 3, 3, 3], [T0, 1, 1, 1, 1], [T0 + M, 2, 2, 2, 2], [T0 + M, 2, 4, 2, 4], [T0 + 9 * M, 9, 9, 9, 9]
  ]}}));
  const feed = restDatafeed({symbol: 'ETH / USD', priceScale: 100, intervals: ['1m', '1h'], url: 'https://api.example/candles?s={symbol}&i={interval}&from={from}&to={to}&n={limit}', fetch});
  assert.deepEqual(feed.info(), {symbol: 'ETH / USD', priceScale: 100, intervals: ['1m', '1h']});
  const rows = await feed.history({interval: '1m', from: T0, to: T0 + 5 * M, limit: 2});
  assert.equal(calls[0].url, `https://api.example/candles?s=ETH%20%2F%20USD&i=1m&from=${T0}&to=${T0 + 5 * M}&n=2`);
  assert.deepEqual(rows, [bar(T0 + M, 2, 4, 2, 4, 0), bar(T0 + 2 * M, 3, 3, 3, 3, 0)]);
});

test('seconds in the URL, interval names, a URL function, headers and a custom bar()', async () => {
  const {fetch, calls} = fakeFetch(() => ({body: [{start: T0 / 1000, px: [1, 2, 0, 1], qty: 5}]}));
  const custom = row => ({time: row.start * 1000, open: row.px[0], high: row.px[1], low: row.px[2], close: row.px[3], volume: row.qty});
  const feed = restDatafeed({
    symbol: 'X', priceScale: 10, intervals: ['1h'], timeUnit: 's', intervalName: {'1h': '60'},
    url: 'https://api.example/k?r={interval}&from={from}&to={to}', init: {headers: {authorization: 'Bearer test'}}, fetch, bar: custom
  });
  assert.deepEqual(await feed.history({interval: '1h', from: T0, to: T0 + 3_600_000, limit: 10}), [bar(T0, 1, 2, 0, 1, 5)]);
  assert.equal(calls[0].url, `https://api.example/k?r=60&from=${T0 / 1000}&to=${T0 / 1000 + 3600}`);
  assert.equal(calls[0].init.headers.authorization, 'Bearer test');
  const byFunction = restDatafeed({symbol: 'X', priceScale: 10, intervals: ['1h'], fetch, bar: custom, url: r => `https://api.example/${r.symbol}/${r.name}?limit=${r.limit}`, intervalName: () => 'H1'});
  await byFunction.history({interval: '1h', from: T0, to: T0, limit: 3});
  assert.equal(calls[1].url, 'https://api.example/X/H1?limit=3');
});

test('history errors are clear', async () => {
  const notFound = restDatafeed({symbol: 'X', priceScale: 1, intervals: ['1m'], url: 'https://api.example', fetch: fakeFetch(() => ({status: 404, body: {}})).fetch});
  await assert.rejects(notFound.history({interval: '1m', from: 0, to: T0, limit: 5}), /HTTP 404/);
  const unreadable = restDatafeed({symbol: 'X', priceScale: 1, intervals: ['1m'], url: 'https://api.example', fetch: fakeFetch(() => ({body: [{price: 1}]})).fetch});
  await assert.rejects(unreadable.history({interval: '1m', from: 0, to: T0, limit: 5}), /pass a bar\(row\) function/);
  await assert.rejects(unreadable.history({interval: '5m', from: 0, to: T0, limit: 5}), /Unsupported interval 5m/);
  const empty = restDatafeed({symbol: 'X', priceScale: 1, intervals: ['1m'], url: 'https://api.example', fetch: fakeFetch(() => ({body: {data: []}})).fetch});
  assert.deepEqual(await empty.history({interval: '1m', from: 0, to: T0, limit: 5}), []);
});

test('pollMs polls the latest window and emits only changed candles', async () => {
  const now = Date.now(), current = Math.floor(now / M) * M;
  const answers = [[[current - M, 1, 1, 1, 1], [current, 2, 2, 2, 2]], [[current, 2, 2, 2, 2]], [[current, 2, 3, 2, 3]], [[current, 2, 4, 2, 4], [current + M, 9, 9, 9, 9]]];  // a future candle is clipped
  const {fetch} = fakeFetch((url, n) => ({body: answers[Math.min(n, answers.length) - 1]}));
  const feed = restDatafeed({symbol: 'X', priceScale: 1, intervals: ['1m'], url: 'https://api.example?from={from}&to={to}', fetch, pollMs: 5});
  const seen = [];
  const stop = feed.subscribe({interval: '1m'}, b => seen.push(b));
  await wait(60);
  stop();
  assert.deepEqual(seen.map(b => [b.time - current, b.close]), [[-M, 1], [0, 2], [0, 3], [0, 4]]);
  const quiet = restDatafeed({symbol: 'X', priceScale: 1, intervals: ['1m'], url: 'https://api.example', fetch});
  assert.equal(typeof quiet.subscribe({interval: '1m'}, () => assert.fail('no polling without pollMs')), 'function');
});

test('options are validated', () => {
  const base = {symbol: 'X', priceScale: 100, intervals: ['1m'], url: 'https://api.example', fetch: async () => {}};
  assert.throws(() => restDatafeed({...base, symbol: ''}), /symbol is required/);
  assert.throws(() => restDatafeed({...base, priceScale: 3}), /power of ten/);
  assert.throws(() => restDatafeed({...base, intervals: []}), /intervals/);
  assert.throws(() => restDatafeed({...base, intervals: ['1x']}), /Unsupported interval/);
  assert.throws(() => restDatafeed({...base, url: 1}), /url must be/);
  assert.throws(() => restDatafeed({...base, timeUnit: 'us'}), /timeUnit/);
  assert.throws(() => restDatafeed({...base, priceScale: 0.01}), /power of ten/);
  assert.doesNotThrow(() => restDatafeed({...base, priceScale: 1}));
  assert.doesNotThrow(() => restDatafeed({...base, priceScale: 1e8}));
});

// A minimal WebSocket stand-in the tests drive by hand.
function fakeSockets() {
  const sockets = [];
  class FakeSocket {
    constructor(url) { this.url = url; this.sent = []; this.readyState = 0; this.closed = false; sockets.push(this); }
    send(data) { this.sent.push(data); }
    close() { this.closed = true; this.readyState = 3; }
    open() { this.readyState = 1; this.onopen?.(); }
    message(data) { this.onmessage?.({data: typeof data === 'string' ? data : JSON.stringify(data)}); }
    drop() { this.readyState = 3; this.onclose?.(); }
  }
  return {sockets, FakeSocket};
}

test('websocket: subscribe message, default parsing, custom parse and unsubscribe', () => {
  const {sockets, FakeSocket} = fakeSockets();
  const live = websocketDatafeed({
    url: r => 'wss://stream.example/' + r.interval, WebSocket: FakeSocket,
    subscribe: r => ({op: 'sub', channel: 'candles.' + r.interval}), unsubscribe: r => ({op: 'unsub', channel: 'candles.' + r.interval})
  });
  const seen = [];
  const stop = live.subscribe({interval: '1m'}, b => seen.push(b));
  const socket = sockets[0];
  assert.equal(socket.url, 'wss://stream.example/1m');
  socket.open();
  assert.deepEqual(socket.sent.map(s => JSON.parse(s)), [{op: 'sub', channel: 'candles.1m'}]);
  socket.message({t: T0, o: 1, h: 2, l: 1, c: 2, v: 3});
  socket.message([[T0 + M, 2, 2, 2, 2, 1], [T0 + 2 * M, 3, 3, 3, 3, 1]]);
  socket.message({type: 'heartbeat'});
  socket.message('not json');
  stop();
  assert.deepEqual(socket.sent.map(s => JSON.parse(s)).at(-1), {op: 'unsub', channel: 'candles.1m'});
  assert.equal(socket.closed, true);
  socket.message({t: T0 + 3 * M, o: 4, h: 4, l: 4, c: 4});
  assert.deepEqual(seen, [bar(T0, 1, 2, 1, 2, 3), bar(T0 + M, 2, 2, 2, 2, 1), bar(T0 + 2 * M, 3, 3, 3, 3, 1)]);

  const {sockets: s2, FakeSocket: F2} = fakeSockets();
  const envelope = websocketDatafeed({url: 'wss://x', WebSocket: F2, parse: data => JSON.parse(data).k});
  const got = [];
  envelope.subscribe({interval: '1m'}, b => got.push(b));
  s2[0].open();
  s2[0].message({e: 'kline', k: {t: T0, o: '1', h: '1', l: '1', c: '1', v: '2'}});
  assert.deepEqual(got, [bar(T0, 1, 1, 1, 1, 2)]);
});

test('websocket reconnects with backoff after a drop and stops after unsubscribe', async () => {
  const {sockets, FakeSocket} = fakeSockets();
  const errors = [];
  const live = websocketDatafeed({url: 'wss://x', WebSocket: FakeSocket, reconnectMs: 5, maxReconnectMs: 20, subscribe: () => 'hello', onError: e => errors.push(e.message)});
  const stop = live.subscribe({interval: '1m'}, () => {});
  sockets[0].open();
  sockets[0].drop();
  await wait(15);
  assert.equal(sockets.length, 2);
  sockets[1].open();
  assert.deepEqual(sockets[1].sent, ['hello']);
  stop();
  sockets[1].drop();
  await wait(30);
  assert.equal(sockets.length, 2);
  assert.ok(errors.some(m => /reconnecting/.test(m)));
});

test('restDatafeed with live: history over HTTP, live from a websocket', async () => {
  const {fetch} = fakeFetch(() => ({body: [[T0, 1, 2, 1, 2, 5], [T0 + M, 2, 3, 2, 3, 4]]}));
  const {sockets, FakeSocket} = fakeSockets();
  const feed = restDatafeed({symbol: 'X', priceScale: 100, intervals: ['1m'], url: 'https://api.example', fetch, live: websocketDatafeed({url: 'wss://x', WebSocket: FakeSocket})});
  const seen = [];
  const loaded = feed.history({interval: '1m', from: 0, to: T0 + 2 * M, limit: 10});
  feed.subscribe({interval: '1m'}, b => seen.push(b));
  sockets[0].open();
  sockets[0].message([T0, 0, 0, 0, 0, 0]);           // older than history: dropped
  sockets[0].message([T0 + M, 2, 5, 2, 5, 6]);
  assert.equal((await loaded).length, 2);
  await wait(0);
  assert.deepEqual(seen, [bar(T0 + M, 2, 5, 2, 5, 6)]);
  assert.deepEqual(feed.info().intervals, ['1m']);
});

test('pollMs never sends a candle older than the loaded history (chart order: subscribe, then history)', async () => {
  const now = Date.now(), current = Math.floor(now / M) * M;
  const window = [[current - 2 * M, 1, 1, 1, 1], [current - M, 2, 2, 2, 2], [current, 3, 3, 3, 3]];
  const {fetch} = fakeFetch(() => ({body: window}));
  const feed = restDatafeed({symbol: 'X', priceScale: 1, intervals: ['1m'], url: 'https://api.example?from={from}&to={to}', fetch, pollMs: 5});
  const seen = [];
  const stop = feed.subscribe({interval: '1m'}, b => seen.push(b));
  const history = await feed.history({interval: '1m', from: current - 10 * M, to: now, limit: 300});
  window[2] = [current, 3, 5, 3, 5];
  await wait(40);
  stop();
  assert.equal(history.at(-1).time, current);
  assert.ok(seen.length > 0);
  assert.ok(seen.every(b => b.time >= current), 'no candle older than the history tail');
  assert.equal(seen.at(-1).close, 5);
});
