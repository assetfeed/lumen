# Getting started

A source checkout needs Node.js 22 (22.4 or newer), npm, Python 3 and stable Rust with Cargo. From the project root run:

```sh
rustup target add wasm32-unknown-unknown
npm ci && npm run build && npm test
npm start
```

An AI assistant can check those prerequisites and run the same commands locally. Ask it to report the failing command if the build stops. Once built, the demo runs offline. Open [the standalone workspace](http://127.0.0.1:4173/dist/index.html) or explore the examples below.

Open [the recorded demo](http://127.0.0.1:4173/examples/demo/). Zoom the candles, then click a wallet marker to inspect the constituent trades. Reloading works without external market access. Stop the preview with Ctrl+C. To view the standalone workspace without running a local HTTP preview, open the bundled [index.html](../dist/index.html) directly. The ESM examples use HTTP to load their local modules and fixtures.

## Draw your first candles

In a page served from the package root, include this complete fragment. The timestamps are UTC milliseconds and the prices are a synthetic example.

```html
<div id="chart"></div>
<script type="module">
  import { Chart } from './lib/lumen.mjs';

  const chart = new Chart(document.querySelector('#chart'), {
    label: 'Sample / USD', height: 360, initialPanes: [], intervalMs: 60000
  });
  chart.setData([
    {time: 1704067200000, open: 100, high: 104, low: 99, close: 103, volume: 25},
    {time: 1704067260000, open: 103, high: 105, low: 101, close: 102, volume: 19}
  ]);
  await chart.ready;
</script>
```

Use the named `Chart` export from `lumen-ohlcv/chart` in a package-based host. Call `chart.destroy()` when the host removes the component. [API entries and lifecycle](api.md)

To load candles from your own API instead of passing them in, see [Use your own backend](own-backend.md).

## React and Vue

`lumen-ohlcv/react` and `lumen-ohlcv/vue` export a `LumenChart` component. React 18+ or Vue 3.3+ is an optional peer dependency; install the one your app uses.

```jsx
import {LumenChart} from 'lumen-ohlcv/react';

<LumenChart data={bars} title="ETH / USDC" theme="dark" height={360}
  options={{intervalMs: 60_000}} ref={chartRef} onReady={chart => chart.indicators.add('EMA')} />
```

```vue
<script setup>
import {LumenChart} from 'lumen-ohlcv/vue';
</script>
<template>
  <LumenChart :data="bars" title="ETH / USDC" theme="dark" :height="360"
    :options="{intervalMs: 60_000}" ref="chart" @ready="onReady" />
</template>
```

- Replacing `data` calls `setData`. The view is kept when only the bars change and reset when `title` changes. For live ticks, call `update(bar)` on the chart instance instead of rebuilding the array.
- `trades` and `theme` update in place. `options` and `height` are read at mount; change the component key to remount with new ones.
- The React ref is the `Chart` instance. The Vue component ref exposes `chart`, a shallow ref to the same instance.
- The chart is destroyed when the component unmounts.

## Example directory

Paths are relative to the extracted project. The chart needs no backend. Some examples explicitly use a provider or an example service.

| Example | Data and requirements |
| --- | --- |
| [Demo](../examples/demo/) · [Dense](../examples/demo/dense.html) | Offline. Recorded candles and synthetic wallets in the demo, deterministic synthetic stress data in Dense. |
| [Direct](../examples/direct.html) · [Indicators](../examples/indicators/) | Offline. Seeded bars or deterministic indicator input. |
| [Plugins](../examples/plugins/) · [Wallet flow](../examples/wallet-flow/) | Offline fixtures. Explore overlay placement and wallet markers. |
| [Layouts](../examples/layouts/) · [Backtest](../examples/backtest/) | Offline synthetic panes and bundled backtest datasets. |
| [Agent](../examples/agent/) | Page buttons work offline. External command clients require the optional local relay described in the [agent guide](../examples/agent/README.md). |
| [Market providers](../examples/market-providers/) | Recorded default and local CSV/JSON import work offline. Official services require a connection, a user-supplied key and suitable entitlements. |
| [Embed](../examples/embed/) | CSV card works offline. The second card attempts Hyperliquid or Binance and falls back to the labelled local CSV. |
| [Binance spot](../examples/binance-spot.html) | Requires network access to Binance public market data. |
| [Archived real markets](../examples/real-markets/) | Recorded DEX, CEX and paired JSON snapshots work offline. Refresh and external transaction links require a network connection. |
| [Live ETH workspace](../examples/live-markets/README.md) | Uses the example gateway and upstream ETH RPC / Hyperliquid. Serving its HTML alone cannot provide a live snapshot. |
| [Script collection](../examples/scripting/README.md) | Text fixtures for the demo editor. Paste or import a script there. |

[Provider credentials](market-providers.md) · [Pine subset](pine-compat.md) · [Benchmarks](performance.md) · [Contributing](../CONTRIBUTING.md)
