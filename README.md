<h1 align="center">Lumen</h1>

<p align="center"><strong>Put candles, indicators and wallet trades on the same timeline, in your browser.</strong></p>

<div align="center">

[![CI][ci-badge]][ci-run] [![MIT](docs/badges/license.svg)](LICENSE) [![0.10.0](docs/badges/version.svg)](CHANGELOG.md) [![First mount ≈ 39.6 KB gzip](docs/badges/size.svg)](tools/first-chart-bytes.mjs) [![100 indicators](docs/badges/indicators.svg)](docs/chart-types.md) [![Zero server](docs/badges/server.svg)](docs/getting-started.md)

[English](README.md) | [简体中文](README.zh-CN.md)

</div>

<p align="center"><img src="docs/demo/workspace.en.png" width="960" alt="BTC/USD with wallet trades, a 24-hour watchlist and a draggable history strip"></p>

<p align="center"><a href="https://levyflux.github.io/lumen/"><strong>Live demo</strong></a> · <a href="https://levyflux.github.io/lumen/examples/onchain/"><strong>On-chain demo</strong></a> · <a href="#quick-start"><strong>Quick start</strong></a> · <a href="#docs"><strong>Docs</strong></a> · <a href="#gallery"><strong>Gallery</strong></a> · <a href="#performance"><strong>Benchmarks</strong></a> · <a href="https://levyflux.github.io/lumen/examples/race/"><strong>Race it in your browser</strong></a></p>

The standalone workspace uses simulated prices and wallet trades.

<details>
<summary>Watch the ETH/USDC demo on desktop and mobile</summary>

<p align="center"><img src="docs/demo/hero.en.gif" width="800" alt="Pan across ETH/USDC candles, switch price styles, draw a trend line and open a four-pane layout"></p>

Recorded ETH/USDC bars and synthetic wallet fills in the local demo. [Desktop video](docs/demo/hero.en.mp4) · [Mobile video](docs/demo/mobile.en.mp4)

</details>

## Why Lumen

- **Built for long histories.** In the repository benchmark, Lumen loaded one million candles in about 32 ms and kept about 48 MB in memory. TradingView Lightweight Charts 5.3.0 took about 1 s and kept about 836 MB. [Run the same load in your browser](https://levyflux.github.io/lumen/examples/race/) or see [the method and its limits](#performance).
- **Fast, lightweight startup.** The direct embed loads about 39.6 KB of gzipped JavaScript for the first chart. It draws candles in the browser without an iframe. The standalone page embeds a small Rust/WASM module for aggregating bars.
- **100% customizable, zero vendor lock-in.** MIT-licensed full source code you actually own. Customize themes, multi-pane layouts, canvas overlays, custom indicators, plugins, and Lumen Script (which imports a subset of Pine Script® syntax) without fighting a closed-source iframe or watermark.
- **Built for real trading & on-chain workflows.** Stream your own OHLCV data, inspect wallet fills and wallet-flow panes alongside 100 built-in indicators, draw levels, replay bars, run local backtests, or place paper orders—all in one surface.
- **AI-native chart control.** Drive the chart programmatically with typed JSON commands (`chart.exec()`), cross-window `agentBridge`, a local CLI relay, or an MCP server for Claude and other MCP clients—so AI agents can read state, add indicators, draw levels, run backtests, and capture screenshots out of the box.

<a id="gallery"></a>

## Chart gallery

Six ways to read price, followed by three overlays on the same recorded market. [Full catalog of styles, indicators and tools](docs/chart-types.md)

<table>
<tr>
<td><a href="docs/chart-types.md#style-candles"><img src="docs/gallery/gallery-style-candles.en.png" width="240" alt=""><br>Candles</a></td>
<td><a href="docs/chart-types.md#style-hollow"><img src="docs/gallery/gallery-style-hollow.en.png" width="240" alt=""><br>Hollow candles</a></td>
<td><a href="docs/chart-types.md#style-bars"><img src="docs/gallery/gallery-style-bars.en.png" width="240" alt=""><br>Bars</a></td>
</tr>
<tr>
<td><a href="docs/chart-types.md#style-line"><img src="docs/gallery/gallery-style-line.en.png" width="240" alt=""><br>Line</a></td>
<td><a href="docs/chart-types.md#style-area"><img src="docs/gallery/gallery-style-area.en.png" width="240" alt=""><br>Area</a></td>
<td><a href="docs/chart-types.md#style-heikin-ashi"><img src="docs/gallery/gallery-style-heikin-ashi.en.png" width="240" alt=""><br>Heikin Ashi</a></td>
</tr>
<tr>
<td><a href="docs/chart-types.md#indicator-sma"><img src="docs/gallery/gallery-indicator-sma.en.png" width="240" alt=""><br>SMA</a></td>
<td><a href="docs/chart-types.md#indicator-ema"><img src="docs/gallery/gallery-indicator-ema.en.png" width="240" alt=""><br>EMA</a></td>
<td><a href="docs/chart-types.md#indicator-boll"><img src="docs/gallery/gallery-indicator-boll.en.png" width="240" alt=""><br>BOLL</a></td>
</tr>
</table>

<details>
<summary>20 more scenes · RSI, MACD, layouts, drawing tools, scripting and paper trading</summary>

Wallet trades are synthetic. DEX and perpetual charts use archived snapshots. The forex and stock tiles show provider settings with offline fixtures.

<table>
<tr>
<td><a href="docs/chart-types.md#indicator-rsi"><img src="docs/gallery/gallery-indicator-rsi.en.png" width="240" alt=""><br>RSI</a></td>
<td><a href="docs/chart-types.md#indicator-macd"><img src="docs/gallery/gallery-indicator-macd.en.png" width="240" alt=""><br>MACD</a></td>
<td><a href="docs/chart-types.md#indicator-vol"><img src="docs/gallery/gallery-indicator-vol.en.png" width="240" alt=""><br>VOL</a></td>
</tr>
<tr>
<td><a href="docs/chart-types.md#layouts"><img src="docs/gallery/gallery-layout-4.en.png" width="240" alt=""><br>Four-pane workspace</a></td>
<td><a href="docs/chart-types.md#layouts"><img src="docs/gallery/gallery-layout-3-left.en.png" width="240" alt=""><br>One plus two panes</a></td>
<td><a href="docs/chart-types.md#themes"><img src="docs/gallery/gallery-theme-light.en.png" width="240" alt=""><br>light mode</a></td>
</tr>
<tr>
<td><a href="docs/chart-types.md#themes"><img src="docs/gallery/gallery-theme-dark.en.png" width="240" alt=""><br>dark mode</a></td>
<td><a href="docs/chart-types.md#drawings"><img src="docs/gallery/gallery-drawing-trend.en.png" width="240" alt=""><br>Trend line</a></td>
<td><a href="docs/chart-types.md#drawings"><img src="docs/gallery/gallery-drawing-fibonacci.en.png" width="240" alt=""><br>Fibonacci retracement</a></td>
</tr>
<tr>
<td><a href="docs/chart-types.md#drawings"><img src="docs/gallery/gallery-drawing-rectangle.en.png" width="240" alt=""><br>Rectangle</a></td>
<td><a href="docs/chart-types.md#gallery-scenes"><img src="docs/gallery/gallery-perpetual.en.png" width="240" alt=""><br>BTC perpetual (archived snapshot)</a></td>
<td><a href="docs/chart-types.md#gallery-scenes"><img src="docs/gallery/gallery-pine.en.png" width="240" alt=""><br>Moving-average script (Lumen Script)</a></td>
</tr>
<tr>
<td><a href="docs/chart-types.md#gallery-scenes"><img src="docs/gallery/gallery-wallet.en.png" width="240" alt=""><br>Wallet markers (synthetic trades)</a></td>
<td><a href="docs/chart-types.md#gallery-scenes"><img src="docs/gallery/gallery-crypto.en.png" width="240" alt=""><br>Crypto workspace (recorded bars)</a></td>
<td><a href="docs/chart-types.md#gallery-scenes"><img src="docs/gallery/gallery-dex.en.png" width="240" alt=""><br>DEX pool (archived snapshot)</a></td>
</tr>
<tr>
<td><a href="docs/chart-types.md#providers"><img src="docs/gallery/gallery-providers-forex.en.png" width="240" alt=""><br>forex provider settings</a></td>
<td><a href="docs/chart-types.md#providers"><img src="docs/gallery/gallery-providers-stock.en.png" width="240" alt=""><br>stock provider settings</a></td>
<td><a href="docs/chart-types.md#gallery-scenes"><img src="docs/gallery/gallery-mobile.en.png" width="240" alt=""><br>Mobile chart</a></td>
</tr>
<tr>
<td><a href="docs/chart-types.md#gallery-scenes"><img src="docs/gallery/gallery-alerts.en.png" width="240" alt=""><br>Local alerts</a></td>
<td><a href="docs/chart-types.md#gallery-scenes"><img src="docs/gallery/gallery-paper.en.png" width="240" alt=""><br>Paper trading ticket</a></td>
</tr>
</table>

</details>

<a id="quick-start"></a>

## 30-second quick start

**Install.** Add the package to a project that uses a bundler such as Vite or webpack, then import the chart from `lumen-ohlcv/chart` as in the embed below. To look around first, open the [live demo](https://levyflux.github.io/lumen/).

```sh
npm i lumen-ohlcv
```

<details>
<summary>Prompt for adding Lumen with Cursor, Codex or Claude Code</summary>

> Add the npm package `lumen-ohlcv` to this project with its package manager. In React or Vue, render `LumenChart` from `lumen-ohlcv/react` or `lumen-ohlcv/vue` in the component I name with `data`, `title` and an explicit `height`, and pass chart settings such as `intervalMs` through `options`; otherwise import `{ Chart }` from `lumen-ohlcv/chart` and mount it with an explicit `height` and an `intervalMs` that matches my candle interval. Convert my OHLCV data to `{time, open, high, low, close, volume}` with `time` as integer Unix milliseconds (UTC), sorted ascending with unique timestamps, and pass it to `chart.setData(bars, symbol)`. Await `chart.ready` before calling other chart methods. For live data, call `chart.update(bar)` to replace the last bar or append a newer one. Call `chart.destroy()` when the component unmounts (`LumenChart` does this itself). If my data is a Uniswap V2/V3 pool, use `evmPoolDatafeed({rpc, pool})` from `lumen-ohlcv/dex` as the chart's `datafeed` instead of converting bars. If my candles come from an HTTP endpoint, use `restDatafeed({symbol, priceScale, intervals, url})` from `lumen-ohlcv/feeds` as the chart's `datafeed`, with `live: websocketDatafeed(...)` or `pollMs` for live updates. If I already have a TradingView Charting Library datafeed, wrap it with `fromChartingLibraryDatafeed` from `lumen-ohlcv/datafeed-compat`. Use only APIs documented in https://github.com/levyflux/lumen/blob/main/docs/api.md. Run the project's build and tests, then list the files you changed and any step that failed with its error.

To let Claude or another MCP client drive the chart during development, call `connectChartToMcp(chart)` from `lumen-ohlcv/agent-connect` and see the [`lumen-ohlcv-mcp` setup](mcp/README.md).

</details>

**Open the workspace.** From a built checkout, run `npm start` and open [the standalone chart](http://127.0.0.1:4173/dist/index.html) or [the recorded demo](http://127.0.0.1:4173/examples/demo/). On a fresh clone, follow [Build & run](#build) first.

**Try quick search.** Click the magnifying glass or press `⌘K` or `Ctrl+K` with the chart focused. Type `EMA 50` and press Enter to add the moving average. In the standalone chart, search for `Orbit` to jump to a sample trade. Use `Alt+Enter` to hide or restore the lower panes. Drag the standalone chart’s history strip to move through earlier bars without changing zoom.

**Embed two candles.** Save this HTML beside `package.json` and open it through the same preview. The import map resolves the public `lumen-ohlcv/chart` entry in a plain browser. A bundler that resolves the installed package can use the same import without the map. The bars are synthetic and times are UTC milliseconds.

```html
<div id="chart"></div>
<script type="importmap">
  {"imports":{"lumen-ohlcv/chart":"./lib/lumen.mjs"}}
</script>
<script type="module">
  import { Chart } from 'lumen-ohlcv/chart';

  const chart = new Chart(document.querySelector('#chart'), {
    height: 360, intervalMs: 60_000, initialPanes: []
  });
  chart.setData([
    {time: 1704067200000, open: 100, high: 104, low: 99,  close: 103, volume: 25},
    {time: 1704067260000, open: 103, high: 105, low: 101, close: 102, volume: 19}
  ], 'Sample / USD');
  await chart.ready;
</script>
```

<a id="build"></a>

## Build & run

Install Node.js 22 (22.4 or newer), npm, Python 3 and stable Rust with Cargo and rustup. The build compiles a small Rust/WASM bar-aggregation module and writes the standalone page, modules and workers to the ignored `dist/` directory.

```sh
git clone https://github.com/levyflux/lumen.git
cd lumen
rustup target add wasm32-unknown-unknown
npm ci && npm run build && npm test && npm start
```

### Build prompt for Cursor, Codex or Claude Code

> Clone https://github.com/levyflux/lumen locally. Check Node, Python, Cargo and the Rust target. If wasm32-unknown-unknown is missing, install it with rustup. Run the locked install, build and tests above. Start the preview and give me the workspace URL and test result. Do not add dependencies or commit `dist/`. If a step fails, report the command and its error.

## AI tool integration & controlling charts with AI

The chart accepts JSON commands and returns `{ok:true,data}` or `{ok:false,error:{code,message,path}}`. No model account is required. Choose the entry point that owns the chart.

| Caller | How it reaches the chart |
|---|---|
| Page JavaScript | Call `chart.exec(command)` on a direct mount, a `Chart` or a connected `<lumen-chart>`. The legacy iframe SDK exposes a separate data API. |
| Another window | Opt in at mount with `agentBridge: {id: 'agent-chart', origin: [location.origin], readOnly: true}`. Send the chart window a message with `type: 'lumen:agent'`, `chart: 'agent-chart'`, a request `id` and a `command`. Set the exact target origin. Match the reply by source, origin, chart and request ID. |
| Local CLI | Start `npm run example:agent` and leave [the example page](http://127.0.0.1:4180/) open. A loopback HTTP/SSE relay forwards CLI commands to that page. |
| MCP client (Claude Code, Claude Desktop, Cursor) | In your app, call `connectChartToMcp(chart)` from `lumen-ohlcv/agent-connect`. Register `npx -y lumen-ohlcv-mcp --allow-origin <your app's origin>` as a stdio MCP server. Tools: `chart_list_commands`, `chart_get_state`, `chart_exec`, `chart_screenshot`. Read-only unless started with `--allow-writes`; even then, the page asks its user to allow each change. [Setup](mcp/README.md) |
| Playwright | On the [agent example](http://127.0.0.1:4173/examples/agent/), wait for `window.demoReady`, then use `page.evaluate(() => window.chart.exec({cmd:'getState'}))`. The example exposes that instance explicitly. [Browser fixture](tools/agent-browser.mjs) |

<details>
<summary>Read the example chart through postMessage</summary>

Run this same-origin request in the example page console. That page enables its bridge when mounting the chart.

```js
const id = crypto.randomUUID();
function receive(event) {
  const reply = event.data;
  if (event.origin !== location.origin || event.source !== window ||
      reply?.type !== 'lumen:agent:result' || reply.chart !== 'agent-chart' || reply.id !== id) return;
  window.removeEventListener('message', receive);
  console.log(reply.result);
}
window.addEventListener('message', receive);
window.postMessage({type:'lumen:agent', chart:'agent-chart', id, command:{cmd:'getState'}}, location.origin);
```

</details>

For inspection only, start the relay with `LUMEN_AGENT_READ_ONLY=1 npm run example:agent`. From a second terminal:

```sh
node examples/agent/cli.mjs '{"cmd":"listCommands"}'
node examples/agent/cli.mjs '{"cmd":"getState"}'
```

### Three recipes on the recorded chart

Open the agent example in its normal writable mode. Run this helper once in the page console, then paste any recipe below. Use the embed above to supply your own candles through `setData`.

```js
await window.demoReady;
async function run(command) {
  const result = await window.chart.exec(command);
  if (!result.ok) throw Error([result.error.code, result.error.path, result.error.message].join(' '));
  return result.data;
}
```

**1. Add an EMA, inspect it, then remove that instance.**

```js
const ema = await run({cmd:'addIndicator', id:'EMA', params:{period:20}});
console.table((await run({cmd:'getState'})).indicators);
await run({cmd:'removeIndicator', key:ema.key});
```

**2. Mark the last price and set a local alert 1% above it.**

```js
const state = await run({cmd:'getState'});
if (state.lastPrice === null || state.range.to === null) throw Error('No bars');
await run({cmd:'drawLine', kind:'horizontal', points:[[state.range.to, state.lastPrice]]});
await run({cmd:'setAlert', price:state.lastPrice * 1.01, condition:'up'});
```

**3. Capture the chart canvas and inspect a simulated EMA crossover.**

```js
const png = await run({cmd:'screenshot', type:'image/png'});
const result = await run({cmd:'backtest', strategy:'EMA_CROSS', params:{fast:3, slow:8}});
const link = document.createElement('a');
link.href = png;
link.download = 'chart.png';
link.click();
console.table(result.stats);
```

<details>
<summary>Command reference · parameters and results for all 46 commands</summary>

A `?` marks optional fields. Times are UTC milliseconds. Results below describe the successful `data` payload. Layout commands need a layout host. The typed timeframe intervals are 1m, 5m, 15m, 1h, 4h and 1d. The runtime schema also accepts 1s. Availability depends on the feed or host.

| Command | Parameters | Result |
|---|---|---|
| `listCommands` | — | JSON Schema map, including read-only flags |
| `getState` | — | Symbol, interval, last price, range, indicators, drawings and alerts |
| `setTimeframe` | `interval` | State after a supported feed or host timeframe change |
| `setRange` | `bars, end? / from, to` | Visible range |
| `scrollToTime` | `time` | Visible range nearest the timestamp |
| `addIndicator` | `id, params?` | {key} |
| `updateIndicator` | `key, params` | Indicator instances |
| `removeIndicator` | `key` | {removed} |
| `drawLine` | `kind, points, color?, style?` | {index, row} · horizontal: one anchor; trendline, ray, rectangle: two |
| `removeDrawing` | `index` | {removed} |
| `placePosition` | `side, time, endTime, entry, tp, sl, account?, risk?` | {index, row} for the risk/reward drawing |
| `setAlert` | `price, condition?` | Price alert |
| `removeAlert` | `id` | {removed} |
| `alerts.create` | `price, options, condition?` | Advanced price alert |
| `alerts.configure` | `id, options` | Alert options |
| `alerts.export` | `includeSecrets?` | JSON string; secrets omitted by default |
| `alerts.import` | `json, mode?` | Price alerts |
| `setAppearance` | `appearance` | Accepted appearance patch |
| `setTheme` | `theme` | {theme} |
| `screenshot` | `type?, quality?` | Canvas image data URL |
| `replayStart` | `time` | Replay state |
| `replayStep` | — | Replay state after one bar |
| `replayPlay` | `speed?` | Replay state |
| `replayPause` | — | Paused replay state |
| `replayStop` | — | Replay state after stopping |
| `backtest` | `strategy?, params?, fees?, slippage?, initialCapital?, size?, periodsPerYear?` | Trades, equity, statistics and assumptions |
| `sweep` | `grid + backtest options` | Grid cells and statistics |
| `script.analyze` | `source` | Analysis and diagnostics |
| `script.add` | `source, inputs?` | {key} |
| `script.list` | — | Saved scripts and status |
| `script.remove` | `key` | {removed} |
| `script.backtest` | `key` | Backtest result for a saved strategy |
| `script.alerts.list` | — | Script alert settings and status |
| `script.alerts.set` | `key, condition, enabled, mode?` | Updated condition settings |
| `paper.state` | — | Simulated account state |
| `paper.place` | `order` | Simulated order |
| `paper.modify` | `id, price` | Modified simulated order |
| `paper.cancel` | `id` | Canceled simulated order |
| `paper.close` | `quantity?` | Simulated closing trade, or null when already flat |
| `paper.undo` | — | Account state after undo |
| `paper.reset` | `initialBalance?` | Reset account state |
| `watchlist.export` | `format?` | Watchlist text (JSON, CSV or TXT) |
| `watchlist.import` | `source, format?, mode?` | Entries, duplicates and unknown symbols |
| `layout.export` | — | Layout JSON string |
| `layout.import` | `source, mode?` | Imported layout state |
| `layout.set` | `preset` | Updated layout state |

[AgentCommand / AgentResult](types/lumen.d.ts) · [JSON Schema & dispatcher](src/agent-commands.mjs)

</details>

Bridge origins must match the sender exactly (HTTP or HTTPS). Read-only mode applies to local exec as well as bridged commands. Check `x-lumen-readOnly` in each schema. Read access includes chart data and snapshots; leave `includeSecrets` off for alert exports. The relay trusts local processes. Commands are validated data; scripts use the bounded Lumen Script parser and paper orders stay in the simulator. [Bridge protocol and limits](docs/agents.md) · [Working relay and CLI](examples/agent/README.md)

### System prompt for a chart agent

> Operate the designated Lumen chart through its JSON command interface. Call listCommands to discover schemas and read-only flags, then getState to identify the symbol, time range and indicator keys. Use only commands returned by this chart. In read-only sessions use read-only commands exclusively. Apply requested changes one at a time, check ok after every call, and re-read state before describing the result. Report validation errors with their paths. Keep credentials private and describe backtests and paper fills as simulations.

<a id="performance"></a>

## Performance comparison

**How long does it take to load a full history for local review, and how much memory stays in use?** Each library started with 512 bars, then received the same synthetic one-minute history and displayed 160 candles with volume. Apple M4 Max, headless Chromium, 1440 × 900. Times and memory are medians of three runs.

| Warm chart | Lumen rc.52¹ | TradingView Lightweight Charts 5.3.0 | TradingView Advanced Charts 33.1.0 |
|---|---:|---:|---:|
| Load 10k bars (ms) | 22.0 | 30.4 | 33.3 |
| Load 100k bars (ms) | 18.7 | 97.0 | 33.0 |
| Load 1M bars (ms) | 32.3 | 1,028.1 | 57.7 |
| 1M · first jump to oldest bars (ms) | 33.1 | 33.6 | 3,099.6 |
| 1M · return to latest bars (ms) | 33.4 | 33.7 | 33.3 |
| 1M · pan/zoom step p95 (ms) | 34.2 | 34.1 | 34.0 |
| 1M · additional retained memory (MB) | 48.2 | 835.9 | 1,052.9 |
| Scripts at warm-up (gzip bytes) | 112,809 | 62,491 | 1,126,233 |

**Lumen’s advantage here was loading a large history and keeping it in memory.** At 1M bars it retained about 48 MB beyond the input. Both Lumen and Lightweight Charts reached the oldest window in under 34 ms, while Advanced Charts took about 3.1 seconds. All three returned to the newest bars in under 34 ms. Ordinary pan/zoom times were close, and Lightweight Charts loaded the fewest script bytes.

¹ We tested a local rc.52 development build of Lumen. Timings include two animation-frame callbacks and exclude initial downloads. Memory is the increase in JS heap and backing storage after garbage collection. Advanced Charts [normally requests data on demand](https://www.tradingview.com/charting-library-docs/latest/connecting_data/datafeed-api/required-methods/). This stress test supplies all bars at once. Results apply to bulk imports only and cannot predict performance on TradingView.com or a paged feed.

[Method and limits](docs/performance.md#three-library-history-benchmark) · [27 raw samples](docs/perf/history.json) · [Reproduce](benchmarks/README.md#three-library-history-benchmark) · [Quick version in your browser](https://levyflux.github.io/lumen/examples/race/)

<details>
<summary>Archived cold start · Lumen rc.48 and TradingView Lightweight Charts 5.3.0</summary>

This earlier test timed cold first paint with volume and two moving averages. For 10k, 100k and 1M bars, Lumen default took 11, 12 and 16 ms. Lightweight Charts took 59, 238 and 2,528 ms and had lower pan/zoom p95 at 10k. The two experiments use different clocks. [Historical method and full results](docs/performance.md#rc48-desktop-comparison)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/perf/perf-comparison.dark.svg">
  <img src="docs/perf/perf-comparison.light.svg" alt="First paint, heap growth, gzip bytes and pan/zoom p95 for the archived rc.48 test">
</picture>

</details>

<a id="docs"></a>

## Documentation

| To… | Start here |
| --- | --- |
| Embed candles from your own bars or datafeed | [First chart](docs/getting-started.md) · [Use your own backend](docs/own-backend.md) · [Datafeed contract](docs/datafeed.md) · [Reuse a Charting Library datafeed](docs/migrate-datafeed.md) · [Candles from on-chain swaps](docs/onchain-swaps.md) |
| Add indicators, drawings and canvas overlays | [Indicator catalog](docs/indicators.md) · [Drawings](docs/drawings.md) · [Plugins](docs/plugins.md) |
| Inspect wallet events and net flow | [Wallet flow and sample provenance](docs/wallet-flow.md) |
| Build a synchronized multi-pane workspace | [Layouts](docs/layouts.md) · [Workspace settings](docs/settings.md) |
| Replay bars, backtest or paper trade | [Replay](docs/replay.md) · [Backtesting](docs/backtest.md) · [Paper trading](docs/paper-trading.md) |
| Import scripts, files or provider feeds | [Pine Script® syntax compatibility](docs/pine-compat.md) · [Market providers](docs/market-providers.md) |

## Limits and language

Lumen Script's Pine Script® syntax subset passes 51 of 56 original fixtures. Two run with approximations and three are unsupported. Alerts require an open page and incoming data. Paper trades do not place broker orders. Live market coverage depends on the host feed and provider permissions. [Script compatibility scope](docs/pine-compat.md) · [Alert delivery](docs/alerts.md)

Chart settings let you switch between English and Chinese without reloading. Symbols, user annotations and provider diagnostics retain their original text. [Workspace language](docs/i18n.md)

[Example directory and network requirements](docs/getting-started.md#example-directory) · [API](docs/api.md) · [Mobile controls](docs/mobile.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT license](LICENSE)

<sub>TradingView, Lightweight Charts and Pine Script are trademarks of TradingView, Inc. Lumen is an independent project and is not affiliated with or endorsed by TradingView.</sub>

[ci-badge]: https://github.com/levyflux/lumen/actions/workflows/check.yml/badge.svg
[ci-run]: https://github.com/levyflux/lumen/actions/workflows/check.yml
