import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {combineDatafeeds} from '../lib/feeds.mjs';
import {decodeSwapLog, evmPoolDatafeed, swapsToCandles} from '../lib/dex.mjs';

const M = 60_000;
const bar = (time, o, h, l, c, v = 1) => ({time, open: o, high: h, low: l, close: c, volume: v});
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

function historyFeed(rows, {delay = 0, intervals = ['1m', '5m'], subscribe} = {}) {
  const calls = [];
  return {
    calls,
    info: () => ({symbol: 'ETH / USD', priceScale: 100, intervals}),
    async history(request) { calls.push(request); if (delay) await new Promise(r => setTimeout(r, delay)); return rows.map(r => ({...r})); },
    ...(subscribe ? {subscribe} : {})
  };
}
function liveFeed({intervals} = {}) {
  const subs = [];
  return {
    subs,
    ...(intervals ? {info: () => ({symbol: 'x', priceScale: 1, intervals})} : {}),
    history() { throw new Error('live history must not be called'); },
    subscribe(request, onBar, onTrade) {
      const sub = {request, onBar, onTrade, stopped: false};
      subs.push(sub);
      return () => { sub.stopped = true; };
    }
  };
}

test('info and history come from the history feed; info can be overridden', async () => {
  const history = historyFeed([bar(0, 1, 2, 1, 2)]);
  const feed = combineDatafeeds({history, live: liveFeed(), info: {intervals: ['1m']}});
  assert.deepEqual(feed.info(), {symbol: 'ETH / USD', priceScale: 100, intervals: ['1m']});
  assert.deepEqual(await feed.history({interval: '1m', from: 0, to: M, limit: 10}), [bar(0, 1, 2, 1, 2)]);
  assert.equal(history.calls.length, 1);
});

test('replace: complete live candles replace the last history candle', async () => {
  const live = liveFeed();
  const feed = combineDatafeeds({history: historyFeed([bar(0, 10, 12, 9, 11, 5), bar(M, 11, 13, 10, 12, 4)]), live});
  const seen = [];
  await feed.history({interval: '1m', from: 0, to: 2 * M, limit: 10});
  feed.subscribe({interval: '1m'}, b => seen.push(b));
  await tick();
  live.subs[0].onBar(bar(M, 11, 14, 10, 13, 6));
  live.subs[0].onBar(bar(2 * M, 13, 13, 13, 13, 1));
  assert.deepEqual(seen, [bar(M, 11, 14, 10, 13, 6), bar(2 * M, 13, 13, 13, 13, 1)]);
});

test('extend: a partial live candle is merged onto the history candle of the same bucket', async () => {
  const live = liveFeed();
  const feed = combineDatafeeds({history: historyFeed([bar(M, 100, 105, 99, 104, 7)]), live, merge: 'extend'});
  const seen = [];
  await feed.history({interval: '1m', from: 0, to: 2 * M, limit: 10});
  feed.subscribe({interval: '1m'}, b => seen.push(b));
  await tick();
  live.subs[0].onBar(bar(M, 106, 106, 106, 106, 2));     // first trade after subscribing
  live.subs[0].onBar(bar(M, 106, 106, 98, 98, 3));       // same bucket, running candle
  live.subs[0].onBar(bar(2 * M, 97, 97, 97, 97, 1));     // next bucket passes through
  assert.deepEqual(seen, [
    bar(M, 100, 106, 99, 106, 9),
    bar(M, 100, 106, 98, 98, 10),
    bar(2 * M, 97, 97, 97, 97, 1)
  ]);
});

test('subscribe during history: live bars wait for history, stale bars are dropped', async () => {
  const live = liveFeed();
  const feed = combineDatafeeds({history: historyFeed([bar(0, 1, 1, 1, 1), bar(M, 2, 3, 2, 3, 4)], {delay: 20}), live, merge: 'extend'});
  const seen = [];
  // The chart subscribes while history is still loading.
  const loaded = feed.history({interval: '1m', from: 0, to: 2 * M, limit: 10});
  feed.subscribe({interval: '1m'}, b => seen.push(b));
  await tick();
  live.subs[0].onBar(bar(0, 9, 9, 9, 9));          // older than history's last candle
  live.subs[0].onBar(bar(M, 4, 4, 4, 4, 1));
  assert.deepEqual(seen, []);
  await loaded; await tick();
  assert.deepEqual(seen, [bar(M, 2, 4, 2, 4, 5)]);
});

test('history called right after subscribe is still awaited', async () => {
  const live = liveFeed();
  const feed = combineDatafeeds({history: historyFeed([bar(M, 2, 3, 2, 3, 4)], {delay: 10}), live, merge: 'extend'});
  const seen = [];
  feed.subscribe({interval: '1m'}, b => seen.push(b));
  const loaded = feed.history({interval: '1m', from: 0, to: 2 * M, limit: 10});
  live.subs[0].onBar(bar(M, 5, 5, 5, 5, 1));
  await loaded; await tick();
  assert.deepEqual(seen, [bar(M, 2, 5, 2, 5, 5)]);
});

test('an older history window (scrolling back) does not move the live base', async () => {
  const rows = {recent: [bar(10 * M, 50, 51, 49, 50, 2)], old: [bar(M, 1, 1, 1, 1)]};
  let which = 'recent';
  const history = {info: () => ({symbol: 's', priceScale: 1, intervals: ['1m']}), history: async () => rows[which]};
  const live = liveFeed();
  const feed = combineDatafeeds({history, live, merge: 'extend'});
  await feed.history({interval: '1m', from: 0, to: 11 * M, limit: 1});
  which = 'old';
  await feed.history({interval: '1m', from: 0, to: 2 * M, limit: 1});
  const seen = [];
  feed.subscribe({interval: '1m'}, b => seen.push(b));
  await tick();
  live.subs[0].onBar(bar(10 * M, 52, 52, 52, 52, 1));
  assert.deepEqual(seen, [bar(10 * M, 50, 52, 49, 52, 3)]);
});

test('trades pass through; unsubscribe stops bars and the live subscription', async () => {
  const live = liveFeed();
  const feed = combineDatafeeds({history: historyFeed([]), live});
  const bars = [], trades = [];
  const stop = feed.subscribe({interval: '1m'}, b => bars.push(b), t => trades.push(t));
  await tick();
  live.subs[0].onTrade({time: 1, side: 'buy', wallet: 'a', price: 1});
  live.subs[0].onBar(bar(0, 1, 1, 1, 1));
  stop();
  live.subs[0].onBar(bar(M, 2, 2, 2, 2));
  live.subs[0].onTrade({time: 2, side: 'sell', wallet: 'b', price: 2});
  assert.equal(live.subs[0].stopped, true);
  assert.equal(bars.length, 1);
  assert.equal(trades.length, 1);
});

test('intervals the live feed does not list fall back to history.subscribe', async () => {
  const fromHistory = [];
  const history = historyFeed([], {subscribe: (request, onBar) => { fromHistory.push(request.interval); onBar(bar(0, 1, 1, 1, 1)); return () => {}; }});
  const live = liveFeed({intervals: ['1m']});
  const feed = combineDatafeeds({history, live});
  const seen = [];
  feed.subscribe({interval: '5m'}, b => seen.push(b));
  await tick();
  assert.deepEqual(fromHistory, ['5m']);
  assert.equal(live.subs.length, 0);
  assert.deepEqual(seen, [bar(0, 1, 1, 1, 1)]);
  // Without history.subscribe there is no live source for that interval.
  const quiet = combineDatafeeds({history: historyFeed([]), live});
  assert.equal(typeof quiet.subscribe({interval: '5m'}, () => assert.fail('no bars expected')), 'function');
});

test('invalid bars are ignored and volume defaults to 0', async () => {
  const live = liveFeed();
  const feed = combineDatafeeds({history: historyFeed([]), live});
  const seen = [];
  feed.subscribe({interval: '1m'}, b => seen.push(b));
  await tick();
  live.subs[0].onBar({time: 0, open: 1, high: NaN, low: 1, close: 1});
  live.subs[0].onBar({time: 0, open: 1, high: 1, low: 1, close: 1});
  assert.deepEqual(seen, [bar(0, 1, 1, 1, 1, 0)]);
});

test('rejects bad options', () => {
  const history = historyFeed([]), live = liveFeed();
  assert.throws(() => combineDatafeeds({live}), /history must be a datafeed/);
  assert.throws(() => combineDatafeeds({history}), /live must be a datafeed/);
  assert.throws(() => combineDatafeeds({history, live, merge: 'sum'}), /merge must be/);
  assert.throws(() => combineDatafeeds({history, live, info: 1}), /info must be an object/);
});

// Integration: your own history for the past, evmPoolDatafeed for live blocks only.

test('extend + evmPoolDatafeed: own history plus on-chain live equals the full on-chain candles', async () => {
  const fixture = JSON.parse(readFileSync(new URL('./fixtures/dex/v2-usdc-weth.json', import.meta.url), 'utf8'));
  const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', WETH = '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2';
  const word = n => BigInt(n).toString(16).padStart(64, '0');
  const text = s => '0x' + word(32) + word(s.length) + Buffer.from(s).toString('hex').padEnd(64, '0');
  const blockOf = log => parseInt(log.blockNumber, 16), times = new Map(fixture.logs.map(l => [blockOf(l), parseInt(l.blockTimestamp, 16)]));
  const cut = blockOf(fixture.logs.at(-12)) - 1;
  let head = cut;
  const rpc = async (method, params) => {
    if (method === 'eth_blockNumber') return '0x' + head.toString(16);
    if (method === 'eth_getBlockByNumber') { const n = parseInt(params[0], 16); const known = [...times].findLast(([b]) => b <= n) || [...times][0]; return {timestamp: '0x' + (known[1] + (n - known[0]) * 12).toString(16)}; }
    if (method === 'eth_call') {
      const {to, data} = params[0];
      if (to === fixture.provenance.pool) { if (data === '0x0dfe1681') return '0x' + word(USDC); if (data === '0xd21220a7') return '0x' + word(WETH); if (data === '0x0902f1ac') return '0x' + word(40_000_000n * 10n ** 6n) + word(27_500n * 10n ** 18n) + word(0); throw Error('execution reverted'); }
      return data === '0x313ce567' ? '0x' + word(to === USDC ? 6 : 18) : text(to === USDC ? 'USDC' : 'WETH');
    }
    if (method === 'eth_getLogs') { const {fromBlock, toBlock} = params[0], a = parseInt(fromBlock, 16), b = Math.min(parseInt(toBlock, 16), head); return fixture.logs.filter(l => blockOf(l) >= a && blockOf(l) <= b); }
    throw Error('unexpected ' + method);
  };
  const decoded = fixture.logs.map(l => ({...decodeSwapLog(l, {base: 1, decimals0: 6, decimals1: 18}), block: blockOf(l)}));
  const H = 3_600_000;
  // Your backend's candles up to the cut block.
  const backend = {info: () => ({symbol: 'WETH / USDC', priceScale: 100, intervals: ['1h']}), history: async () => swapsToCandles(decoded.filter(s => s.block <= cut), H)};
  const live = await evmPoolDatafeed({rpc, pool: fixture.provenance.pool, blockRange: 100, pollMs: 5});
  const feed = combineDatafeeds({history: backend, live, merge: 'extend'});
  const past = await feed.history({interval: '1h', from: 0, to: Date.now(), limit: 1000});
  const bars = [];
  const stop = feed.subscribe({interval: '1h'}, b => bars.push(b));
  await new Promise(r => setTimeout(r, 30));   // live starts at the cut block
  head = fixture.provenance.toBlock;
  await new Promise(r => setTimeout(r, 80));
  stop();
  const merged = new Map([...past, ...bars].map(c => [c.time, c]));
  const round = c => ({...c, volume: +c.volume.toFixed(12)});
  assert.deepEqual([...merged.values()].sort((a, b) => a.time - b.time).map(round), swapsToCandles(decoded, H).map(round));
  assert.ok(bars.length > 0);
});
