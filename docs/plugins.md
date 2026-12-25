# Datafeeds and plugins

Use `import Lumen from 'lumen-ohlcv/chart'` in a bundler, or `import Lumen from './lib/lumen.mjs'` from the served package. `new Lumen.Chart(...)` and `mountChart(...)` share these APIs. The legacy same-origin iframe `createChart` keeps its existing data-only host API.

## Datafeed contract

```js
Lumen.registerDatafeed('my-feed', {
  info: () => ({symbol:'ETH / USD', priceScale:100, intervals:['1m','5m']}),
  async history({interval, from, to, limit}) {
    return await loadRealBars(interval, from, to, limit);
  },
  subscribe({interval}, onBar, onTrade) {
    const stream = openMyStream(interval);
    stream.bar = onBar; // full OHLCV replacement of current bucket, or next bar
    stream.walletFill = onTrade; // optional real watched-wallet event
    return () => stream.close();
  }
});
const chart = new Lumen.Chart(element, {datafeed:'my-feed', interval:'1m'});
await chart.ready;
await chart.setInterval('5m');
```

`registerDatafeed(id, feed)` rejects duplicate ids and invalid info; `unregisterDatafeed(id)` removes the lookup, not already connected instances. `listDatafeeds()` returns the registered ids. A chart can take a feed object directly instead of a registered id. The registry is shared by the SDK and direct entry in the same realm. Each `subscribe` call must own an independent subscription; return an idempotent unsubscribe function. Reuse a feed across charts only if it honors that ownership.

`priceScale` is a positive, safe-integer power of ten: 100 means two display decimals, 100000 means five. This changes formatting, not input values. Intervals are positive integer strings with `s`, `m`, `h`, `d` (`D` accepted), or `w`; variable-length calendar months are not supported. Only intervals listed by `info()` can be selected. Adapters load their own real history: Lumen does not resample a feed or promise intervals it cannot supply.

History receives UTC Unix milliseconds and a positive integer limit. Return ordered unique `{time,open,high,low,close,volume}` records with finite OHLCV, nonnegative volume and valid high/low bounds. Lumen reuses `checkedCandle` / `validateCandleValues`; malformed history rejects `ready`. Live callbacks are validated too; invalid or out-of-order older bars are ignored with an `error` event. Empty periods stay empty. `gap` reports missing intervals (`{from,to,missing}`, `to` exclusive), and the weak pane note identifies gaps. A gap means unavailable bars; it does not prove a transport failure or absent trades.

By default history is requested over the latest 300 intervals. Override `history:{from,to,limit}` for an older CSV or a particular range. A feed may return less data; Binance caps one REST request at 1000 candles. There is no implicit pagination. Stream updates arriving during history load are buffered and win at matching timestamps. Changing intervals unsubscribes the old stream; generation checks prevent a late old response or disposed stream from writing. An in-flight HTTP call may still finish; its result is ignored. Failed loads clear the previous series, end the skeleton and report an error instead of labeling old bars as a different interval.

Optional `onTrade(trade)` records use the existing wallet format: real `wallet`, optional stable `walletId`/avatar, `side:'buy'|'sell'`, time, price, amount and an optional labelled HTTPS source. Do not invent wallet identities from anonymous exchange prints. They feed the existing wallet-marker layer. These callbacks do **not** automatically fire price alerts: a host must explicitly supply tagged live ticks through `setAlertBaseline` / `pushAlertTick`, while excluding history and reconnect replay. The live ETH example already owns that filtering and is unchanged.

Already have a datafeed written for the Charting Library JS API? [Wrap it with `lumen-ohlcv/datafeed-compat`](migrate-datafeed.md).

Charting a DEX pool? [`evmPoolDatafeed` from `lumen-ohlcv/dex`](onchain-swaps.md#live-datafeed) charts any Uniswap V2/V3 pool live from a JSON-RPC endpoint.

## Plugin contract

```js
const installed = chart.plugins.use({
  id:'my-level',
  setup(api) {
    api.addOverlay({lines:[{
      from:[1760000000000,3200], to:[1760003600000,3200],
      color:'accent', width:1.5, dashed:true
    }]});
    api.addMarkers([{time:1760000000000,price:3200,label:'Event',color:'up'}]);
    api.on('crosshair', point => { /* point is null when cleared */ });
    api.addToolbarButton({label:'My action', onClick() { /* redraw follows */ }});
    return () => { /* release any resource not registered through api */ };
  }
});
installed.dispose(); // same as chart.plugins.remove('my-level')
```

`chart.plugins.list()` returns ids. Duplicate ids throw. `setup` is synchronous; it can return a cleanup function or `{dispose()}`. The host cleans registered resources in reverse order on disposal, failed setup or chart destruction. Each API resource also returns a one-shot cleanup function. `api.dispose()` disposes that plugin. A plugin cannot keep a usable resource handle after disposal. Toolbar buttons appear in the chart's settings toolbar (`⋯`, including the mobile sheet); their labels use text, never HTML.

`api.on` supports `crosshair`, `bar`, `trade`, `range` and passes event **detail**. `bar` identifies historical snapshots versus tail updates; `trade` identifies historical manual snapshots versus the connected feed's live callback. Do not trigger alerts from these events blindly. `range` and `crosshair` publish only changed values, preventing redraw/event loops. See [API event payloads](api.md#events).

### Coordinates and protection

Declarative `lines` and `zones` have `from`/`to` anchors `[UTC milliseconds, price]`. Lines accept color, positive width and dashed; zones accept color and opacity 0–1. Markers have time, price, label, color and positive size (default 8px). They are annotations, not fabricated wallet trades. All declarative marks calculate clipped protection rectangles automatically.

For custom paint, use `api.addOverlay({draw(ctx,view) { ...; return rects; }})`. `ctx` is the candle canvas in CSS pixels, clipped to the price pane. `view` includes `from,to,intervalMs,start,end,count,width,top,bottom,low,high,step,color(token),project([time,price]),unproject({x,y})`. Return finite ordered CSS-pixel rectangles `{left,top,right,bottom,kind?}` enclosing everything painted. Alternatively supply `protectedRects` as an array or `(view)=>rects`. Return `[]` only when nothing needs protection. A custom draw without bounds, or one that throws, protects the whole price pane, so wallet portraits collapse to safe edge markers instead of covering unknown pixels. An error event names the plugin.

Layers use the same protection registry as price tags, legends, drawings, positions and alerts. They remain aligned across zoom, pan, price scaling and selected feed intervals. Treat rendering functions as trusted application code: no plugin sandbox, HTML injection API, indicator DSL or network permission system is provided. Do not mutate chart data or retain the canvas context between draws.

## Browser-only examples

Run `npm start` and open `/examples/plugins/` or `/examples/embed/`. No new dependency is required. Each adapter/plugin module is under 80 lines:

- [`binance-rest-ws.mjs`](../examples/plugins/binance-rest-ws.mjs): public ETHUSDT REST klines and UTC kline WebSocket updates. No credentials, orders, fake wallets or automatic reconnection. Some regions return WebSocket HTTP 451 or REST CORS failures. The adapter waits for successful REST history before starting WS and reports a subscription failure once; the page uses a single in-UI notice and CSV fallback, without application console.error logging or retry spam. Browser-generated network/CORS diagnostics cannot be suppressed reliably. Based on Binance's [REST kline contract](https://developers.binance.com/docs/binance-spot-api-docs/rest-api/market-data-endpoints) and [UTC WebSocket kline stream](https://developers.binance.com/docs/binance-spot-api-docs/web-socket-streams).
- [`csv-feed.mjs`](../examples/plugins/csv-feed.mjs): header-based OHLCV CSV, browser File `.text()`, or static bars. Requires time/open/high/low/close/volume, supports simple quoted fields and ISO or millisecond timestamps; multiline CSV fields are not supported. It serves only the interval declared by the caller and never aggregates or fills gaps. `sample.csv` is explicitly synthetic demo data, not market history.
- [`session-highlight.mjs`](../examples/plugins/session-highlight.mjs): UTC session shading with exact protection bounds, a settings button, and an event-marker plugin. `hour:8,duration:2` are demonstration choices, not venue trading hours.
- [`mention-spikes.mjs`](../examples/plugins/mention-spikes.mjs): event dots for days with unusually many mentions, on 1D candles only. Synthetic fixtures, no network. Rules and candle matching are in the [plugin notes](../examples/plugins/README.md#mention-spikes).
- [`mention-spikes-live.mjs`](../examples/plugins/mention-spikes-live.mjs): opt-in live counts for the same plugin. The key is typed into the page, never stored, and the page requests nothing until Load is pressed. See [live mode](../examples/plugins/README.md#live-mode-opt-in).

Existing gateway, checkpoint persistence, wallet receipt verification and reconnect logic are separate from these opt-in host adapters. Tests mock fetch/WebSocket; they never contact Binance or Ethereum.

## Hyperliquid (default embed)

[`examples/plugins/hyperliquid.mjs`](../examples/plugins/hyperliquid.mjs) exports `createHyperliquidFeed({coin:'ETH', fetch, WebSocket, onError})`. Uses public POST `https://api.hyperliquid.xyz/info` with `type:'candleSnapshot'` and a `candle` subscription at `wss://api.hyperliquid.xyz/ws`. Supports 1m/5m/15m/1h/4h/1d, no key or dependency. WS starts after successful history, releases subscription/socket on disposal; it has no automatic reconnect. The chart's validator checks real OHLCV/gaps; nothing is interpolated. Anonymous market trades cannot supply wallet identities, so this adapter intentionally supplies no wallet markers.

See the official [snapshot API](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint) and [candle subscriptions](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/websocket/subscriptions). This adapter is independent of the live ETH gateway and its reconnect/verification paths.

The embed defaults to Hyperliquid. Binance remains selectable, but some regions produce HTTP/WS 451 or REST CORS failures. Failed history does not start a second WS connection; the page quietly switches once to the labelled synthetic CSV fixture. Neither adapter calls console.error. Browser-generated network diagnostics are outside application control and are not suppressed or misreported as application errors.
