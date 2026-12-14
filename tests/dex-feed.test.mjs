import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {decodeSwapLog, evmPoolDatafeed, jsonRpc, swapsToCandles} from 'lumen-ohlcv/dex';

const load = name => JSON.parse(readFileSync(new URL('./fixtures/dex/' + name, import.meta.url), 'utf8'));
const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', WETH = '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2';
const word = n => BigInt(n).toString(16).padStart(64, '0');
const string = s => '0x' + word(32) + word(s.length) + Buffer.from(s).toString('hex').padEnd(64, '0');

// A JSON-RPC stand-in that serves a recorded fixture: real logs and timestamps,
// block times between recorded blocks interpolated, and a provider-style log range cap.
function fixtureRpc(fixture, {stripTimestamps = false, rangeCap = 100} = {}) {
  const {fromBlock, toBlock} = fixture.provenance;
  const known = new Map(fixture.logs.map(log => [parseInt(log.blockNumber, 16), parseInt(log.blockTimestamp, 16)]));
  const points = [...known].sort((a, b) => a[0] - b[0]);
  const timeOf = n => {
    const after = points.find(p => p[0] >= n), before = points.findLast(p => p[0] <= n);
    if (before && after && before[0] !== after[0]) return before[1] + Math.round((after[1] - before[1]) * (n - before[0]) / (after[0] - before[0]));
    const anchor = before || after;
    return anchor[1] + (n - anchor[0]) * 12;
  };
  const state = {head: toBlock, calls: []};
  const v3log = fixture.logs.findLast(l => l.data.length === 2 + 64 * 5), sqrt = v3log ? BigInt('0x' + v3log.data.slice(2 + 128, 2 + 192)) : 0n;
  state.rpc = async (method, params) => {
    state.calls.push(method);
    if (method === 'eth_blockNumber') return '0x' + state.head.toString(16);
    if (method === 'eth_getBlockByNumber') { const n = parseInt(params[0], 16); return n > state.head ? null : {number: params[0], timestamp: '0x' + timeOf(n).toString(16)}; }
    if (method === 'eth_call') {
      const {to, data} = params[0];
      if (to === fixture.provenance.pool) {
        if (data === '0x0dfe1681') return '0x' + word(USDC);
        if (data === '0xd21220a7') return '0x' + word(WETH);
        if (data === '0x3850c7bd') { if (fixture.provenance.version !== 'v3') throw Error('execution reverted'); return '0x' + word(sqrt) + word(0).repeat(6); }
        if (data === '0x0902f1ac') return '0x' + word(40_000_000n * 10n ** 6n) + word(27_500n * 10n ** 18n) + word(0);
      }
      if (to === USDC) return data === '0x313ce567' ? '0x' + word(6) : string('USDC');
      if (to === WETH) return data === '0x313ce567' ? '0x' + word(18) : string('WETH');
      throw Error('unexpected call ' + to + ' ' + data);
    }
    if (method === 'eth_getLogs') {
      const {address, topics, fromBlock: lo, toBlock: hi} = params[0], a = parseInt(lo, 16), b = parseInt(hi, 16);
      if (b - a + 1 > rangeCap) throw Error('block range greater than ' + rangeCap + ' max');
      return fixture.logs.filter(log => log.address === address && log.topics[0] === topics[0] && parseInt(log.blockNumber, 16) >= a && parseInt(log.blockNumber, 16) <= b && parseInt(log.blockNumber, 16) <= state.head)
        .map(log => stripTimestamps ? (({blockTimestamp, ...rest}) => rest)(log) : log);
    }
    throw Error('unexpected method ' + method);
  };
  state.fromBlock = fromBlock;
  return state;
}

test('reads pool metadata, detects V3 and V2, and quotes the larger-priced token by default', async () => {
  const v3 = await evmPoolDatafeed({rpc: fixtureRpc(load('v3-usdc-weth.json')).rpc, pool: load('v3-usdc-weth.json').provenance.pool, blockRange: 100});
  assert.equal(v3.pool.version, 'v3');
  assert.deepEqual(v3.info(), {name: 'Uniswap V3', source: load('v3-usdc-weth.json').provenance.pool, symbol: 'WETH / USDC', priceScale: 100, intervals: ['1m', '5m', '15m', '1h', '4h', '1d'], baseSymbol: 'WETH'});
  const v2 = await evmPoolDatafeed({rpc: fixtureRpc(load('v2-usdc-weth.json')).rpc, pool: load('v2-usdc-weth.json').provenance.pool});
  assert.equal(v2.pool.version, 'v2');
  assert.equal(v2.info().symbol, 'WETH / USDC');
  const flipped = await evmPoolDatafeed({rpc: fixtureRpc(load('v2-usdc-weth.json')).rpc, pool: load('v2-usdc-weth.json').provenance.pool, base: 0, label: 'USDC in WETH'});
  assert.equal(flipped.info().symbol, 'USDC in WETH');
  assert.ok(flipped.info().priceScale >= 1e8, 'small prices get more decimals');
});

test('history pages backwards under the provider range cap and matches direct decoding', async () => {
  for (const [name, stripTimestamps] of [['v3-usdc-weth.json', false], ['v2-usdc-weth.json', true]]) {
    const fixture = load(name), server = fixtureRpc(fixture, {stripTimestamps});
    const feed = await evmPoolDatafeed({rpc: server.rpc, pool: fixture.provenance.pool, blockRange: 100, maxRequests: 100, minAmount: 1e-6});
    const times = fixture.logs.map(l => parseInt(l.blockTimestamp, 16) * 1000);
    const from = Math.min(...times), to = Math.max(...times) + 1;
    const candles = await feed.history({interval: '1m', from, to, limit: 1000});
    const expected = swapsToCandles(fixture.logs.map(l => decodeSwapLog(l, {base: 1, decimals0: 6, decimals1: 18})), 60_000, {minAmount: 1e-6});
    assert.deepEqual(candles, expected, name);
    if (stripTimestamps) assert.ok(server.calls.includes('eth_getBlockByNumber'));
  }
});

test('history honours limit and the request budget', async () => {
  const fixture = load('v2-usdc-weth.json'), server = fixtureRpc(fixture);
  const feed = await evmPoolDatafeed({rpc: server.rpc, pool: fixture.provenance.pool, blockRange: 100, maxRequests: 3});
  const candles = await feed.history({interval: '1m', from: 0, to: Date.now(), limit: 1000});
  assert.equal(server.calls.filter(c => c === 'eth_getLogs').length, 3);
  const lastBlock = fixture.provenance.toBlock;
  const recent = fixture.logs.filter(l => parseInt(l.blockNumber, 16) > lastBlock - 300);
  assert.equal(candles.length, swapsToCandles(recent.map(l => decodeSwapLog(l, {base: 1, decimals0: 6, decimals1: 18})), 60_000).length);
  const limited = await (await evmPoolDatafeed({rpc: fixtureRpc(fixture).rpc, pool: fixture.provenance.pool, blockRange: 100, maxRequests: 100})).history({interval: '1m', from: 0, to: Date.now(), limit: 2});
  assert.equal(limited.length, 2);
});

test('subscribe continues the last history candle and emits new blocks only', async () => {
  const fixture = load('v2-usdc-weth.json'), server = fixtureRpc(fixture);
  const cut = parseInt(fixture.logs.at(-12).blockNumber, 16) - 1;
  server.head = cut;
  const feed = await evmPoolDatafeed({rpc: server.rpc, pool: fixture.provenance.pool, blockRange: 100, maxRequests: 100, pollMs: 5});
  const history = await feed.history({interval: '1h', from: 0, to: Date.now(), limit: 1000});
  const bars = [], trades = [];
  server.head = fixture.provenance.toBlock;
  const stop = feed.subscribe({interval: '1h'}, bar => bars.push(bar), trade => trades.push(trade));
  await new Promise(r => setTimeout(r, 80));
  stop(); stop();
  const all = swapsToCandles(fixture.logs.map(l => decodeSwapLog(l, {base: 1, decimals0: 6, decimals1: 18})), 3_600_000);
  const final = new Map([...history, ...bars].map(c => [c.time, c]));
  assert.deepEqual([...final.values()].sort((a, b) => a.time - b.time).map(c => ({...c, volume: +c.volume.toFixed(12)})), all.map(c => ({...c, volume: +c.volume.toFixed(12)})));
  assert.equal(trades.length, 0, 'trades are opt-in');
  const calls = server.calls.length;
  await new Promise(r => setTimeout(r, 30));
  assert.equal(server.calls.length, calls, 'no polling after unsubscribe');
});

test('opt-in trades carry the swap recipient and an explorer link', async () => {
  const fixture = load('v3-usdc-weth.json'), server = fixtureRpc(fixture);
  server.head = fixture.provenance.toBlock - 20;
  const feed = await evmPoolDatafeed({rpc: server.rpc, pool: fixture.provenance.pool, blockRange: 100, pollMs: 5, trades: true, txUrl: tx => 'https://etherscan.io/tx/' + tx});
  await feed.history({interval: '1m', from: 0, to: Date.now(), limit: 10});
  server.head = fixture.provenance.toBlock;
  const trades = [];
  const stop = feed.subscribe({interval: '1m'}, () => {}, trade => trades.push(trade));
  await new Promise(r => setTimeout(r, 60)); stop();
  const expected = fixture.logs.filter(l => parseInt(l.blockNumber, 16) > fixture.provenance.toBlock - 20);
  assert.equal(trades.length, expected.length);
  assert.equal(trades[0].walletId, 'evm:0x' + expected[0].topics[2].slice(-40));
  assert.equal(trades[0].source.url, 'https://etherscan.io/tx/' + expected[0].transactionHash);
});

test('input validation and JSON-RPC errors', async () => {
  await assert.rejects(evmPoolDatafeed({rpc: async () => '0x', pool: 'nope'}), /pool/);
  await assert.rejects(evmPoolDatafeed({rpc: async () => { throw Error('execution reverted'); }, pool: '0x' + '1'.repeat(40)}), /Not a Uniswap V2 pair or V3 pool.*execution reverted/);
  await assert.rejects(evmPoolDatafeed({rpc: async () => '0x', pool: '0x' + '1'.repeat(40), blockRange: 0}), /blockRange/);
  await assert.rejects(evmPoolDatafeed({rpc: async () => '0x', pool: '0x' + '1'.repeat(40), intervals: ['1M']}), /interval/);
  assert.throws(() => jsonRpc('ftp://example.com'), /http/);
  const failing = jsonRpc('https://rpc.invalid/', {fetch: async () => ({ok: true, json: async () => ({error: {message: 'rate limited'}})})});
  await assert.rejects(failing('eth_blockNumber', []), /eth_blockNumber: rate limited/);
});

test('a subscription opened while history is loading continues from that history', async () => {
  const fixture = load('v2-usdc-weth.json'), server = fixtureRpc(fixture);
  server.head = parseInt(fixture.logs.at(-12).blockNumber, 16) - 1;
  const feed = await evmPoolDatafeed({rpc: server.rpc, pool: fixture.provenance.pool, blockRange: 100, maxRequests: 100, pollMs: 5});
  const bars = [];
  const loading = feed.history({interval: '1h', from: 0, to: Date.now(), limit: 1000});
  const stop = feed.subscribe({interval: '1h'}, bar => bars.push(bar));
  const history = await loading;
  server.head = fixture.provenance.toBlock;
  await new Promise(r => setTimeout(r, 80)); stop();
  const all = swapsToCandles(fixture.logs.map(l => decodeSwapLog(l, {base: 1, decimals0: 6, decimals1: 18})), 3_600_000);
  const final = new Map([...history, ...bars].map(c => [c.time, c]));
  const round = c => ({...c, volume: +c.volume.toFixed(12)});
  assert.deepEqual([...final.values()].sort((a, b) => a.time - b.time).map(round), all.map(round));
});
