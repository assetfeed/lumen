# Candles from on-chain swaps

`lumen-ohlcv/dex` turns Uniswap V2 and V3 `Swap` event logs into Lumen candles and trade markers. It works with any pool that emits the same events, on any EVM chain. Use `evmPoolDatafeed` to chart a pool live from a JSON-RPC endpoint, or the lower-level functions when you already have the logs.

## Live datafeed

Try it in the [on-chain demo](https://levyflux.github.io/lumen/examples/onchain/): paste a pool address and an RPC endpoint. Its source is [`examples/onchain/`](../examples/onchain/page.mjs).

```js
import {Chart} from 'lumen-ohlcv';
import {evmPoolDatafeed} from 'lumen-ohlcv/dex';

const datafeed = await evmPoolDatafeed({
  rpc: 'https://your-ethereum-rpc.example',            // or (method, params) => result
  pool: '0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640',  // Uniswap V3 USDC/WETH 0.05%
  blockRange: 50,                                      // your provider's eth_getLogs block cap
  minAmount: 0.001                                     // ignore dust swaps in candles
});
const chart = new Chart(element, {datafeed, interval: '1m'});
```

It reads `token0`, `token1`, their `decimals` and `symbol`, and detects V3 (`slot0()`) or V2 (`getReserves()`). History walks `eth_getLogs` backwards from the head in `blockRange` chunks, `concurrency` at a time, until it covers the requested window or reaches `limit` candles or `maxRequests` requests. Live updates poll for new blocks every `pollMs` and continue the last history candle. Logs carry their block time when the provider includes `blockTimestamp`; otherwise the feed reads block headers.

| Option | Default | Meaning |
| --- | --- | --- |
| `rpc` | required | JSON-RPC URL, or a `(method, params) => result` function (wrap a viem or ethers provider this way) |
| `pool` | required | V2 pair or V3 pool address |
| `base` | `'auto'` | Token index to price. `'auto'` picks the token worth at least one unit of the other, so WETH/USDC charts WETH in USDC |
| `version` | `'auto'` | `'v2'` or `'v3'` to skip detection |
| `intervals` | `1m 5m 15m 1h 4h 1d` | Intervals offered to the chart |
| `priceScale`, `label` | from the pool | Display decimals and symbol |
| `minAmount` | `0` | Skip smaller swaps in candles |
| `maxPriceError` | none | Skip swaps whose price can be off by more than this fraction from integer rounding (`1 / smaller raw amount`). `0.001` removes dust prints such as 0.00000001 WETH for 0.000014 USDC |
| `confirmations` | `0` | Stay this many blocks behind the head. Raise it if your chain reorganizes; logs from blocks that are later dropped are not retracted |
| `blockRange` | `500` | Blocks per `eth_getLogs` request. Providers cap this differently; some allow only 100 |
| `maxRequests` | `40` | `eth_getLogs` requests per history load. Busy pools fill a window quickly; quiet pools or long intervals may return fewer candles |
| `concurrency` | `8` | History requests in flight at once |
| `pollMs` | `4000` | Live polling interval |
| `trades`, `txUrl` | `false` | Send live swaps to the chart's trade markers, labelled with the swap recipient, with an explorer link from `txUrl(hash)` |

The feed sends requests straight from the browser. Public endpoints rate-limit and may block cross-origin requests; for production use your own endpoint or a proxy. In a test against a public Ethereum endpoint, 300 one-minute candles for the USDC/WETH 0.05% pool took about 4 seconds (32 `eth_getLogs` calls of 50 blocks).

## Decoding logs yourself

```js
import {decodeSwapLog, jsonRpc, swapsToCandles, swapMarkers, SWAP_TOPICS} from 'lumen-ohlcv/dex';

const rpc = jsonRpc('https://your-ethereum-rpc.example');
// Uniswap V3 USDC/WETH 0.05% on Ethereum: token0 = USDC (6 decimals), token1 = WETH (18).
const logs = await rpc('eth_getLogs', [{address: pool, topics: [SWAP_TOPICS.v3], fromBlock, toBlock}]);
const swaps = logs.map(log => decodeSwapLog(log, {base: 1, decimals0: 6, decimals1: 18}));

const chart = new Chart(element, {interval: '1m'});
chart.setData(swapsToCandles(swaps, 60_000, {minAmount: 0.001}), 'WETH / USDC');
chart.plugins.use({id: 'large-swaps', setup(api) { api.addMarkers(swapMarkers(swaps, {minAmount: 10})); }});
```

## What the functions do

| Function | Result |
| --- | --- |
| `decodeSwapLog(log, {base, decimals0, decimals1})` | `{time, price, amount, side, blockNumber, logIndex, tx}` for one log. The event version comes from `topics[0]`. |
| `swapsToCandles(swaps, intervalMs, {minAmount})` | OHLCV candles in time, block and log order. Volume is the base amount. Intervals with no swaps are left out, not filled. `minAmount` (default 0) skips smaller swaps. |
| `swapMarkers(swaps, {minAmount})` | A plugin marker for each swap of at least `minAmount` base, green for buys and red for sells. |

- `base` is the token index whose price you chart; the other token is the quote. Read `token0()` and `token1()` and their `decimals()` from chain once; the library does not guess them.
- `price` is the swap's execution price, `|quote amount| / |base amount|`. In V3 that differs slightly from the pool price after the swap, because it includes the fee and price impact.
- Dust swaps have rounded prices: in the V2 fixture, a swap of 0.00000001 WETH for 0.000014 USDC prices WETH at 1,400 while the pool trades near 1,456. Choose a `minAmount` that suits your pool; the default keeps every swap.
- `side` is from the trader's view: `buy` when the pool paid out the base token.
- `time` comes from the log's `blockTimestamp` (hex seconds). Some providers include it in `eth_getLogs`; otherwise copy it from the block header. Candles need it.
- Logs from blocks that are not final can be removed by a reorg. Use finalized blocks, or drop logs that come back with `removed: true`.

## Fixtures

The tests use unmodified mainnet logs from the [Uniswap V3 USDC/WETH 0.05% pool](https://etherscan.io/address/0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640) and the [Uniswap V2 USDC/WETH pair](https://etherscan.io/address/0xb4e16d0168e52d35cacd2c6185b44281ec28c9dc), in `tests/fixtures/dex/`. Each file records its block range and RPC host. To capture a new window, run `node tools/capture-dex-logs.mjs v3` (or `v2`) from a checkout; set `ETH_RPC_URL` to use your own endpoint.
