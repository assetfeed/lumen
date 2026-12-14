# Lumen API

The package uses ECMAScript modules. Times are integer Unix milliseconds. The default Lumen namespace exposes Chart, mountChart, mountLayout and both registries. The named exports depend on the entry point.

| Package subpath | Public values | Declarations |
| --- | --- | --- |
| Root (lumen-ohlcv) | Default Lumen, Chart, mountLayout, both registries, createChart (same-origin iframe), checkedCandle, checkedTrades, tradeSource, validateCandleValues | [SDK](../types/lumen.d.ts) |
| /chart | Default Lumen, Chart, mountChart, mountLayout and both registries | [Chart](../types/chart.d.ts) |
| /direct and /direct/dev | mountChart, both registries, formatVolume, flashNumberChange, identiconData, paintIdenticon | [Direct](../types/direct.d.ts) |
| /element and /lumen-element.mjs | LumenElement, defineLumenElement, createLumenElementClass. Importing this entry registers lumen-chart when a custom element registry is present. | [Element](../types/lumen-element.d.ts) |
| /market-providers | createMarketProviders, createProviderFeed, parseMarketImport, mountMarketProviders (async) | [Providers](../types/market-providers.d.ts) |
| /react and /vue | LumenChart component: props data, title, trades, theme, options (read at mount), height, onReady; the ref is the Chart. React and Vue are optional peer dependencies. [Guide](getting-started.md#react-and-vue) | [React](../types/react.d.ts) · [Vue](../types/vue.d.ts) |
| /datafeed-compat | fromChartingLibraryDatafeed (async), resolutionToInterval. [Guide](migrate-datafeed.md) | [Compat](../types/datafeed-compat.d.ts) |
| /dex | evmPoolDatafeed (async), jsonRpc, decodeSwapLog, swapsToCandles, swapMarkers, SWAP_TOPICS. [Guide](onchain-swaps.md) | [DEX](../types/dex.d.ts) |
| /feeds | restDatafeed (your HTTP API), websocketDatafeed (live stream), combineDatafeeds (history from one feed, live from another), parseCandle. [Guide](own-backend.md) | [Feeds](../types/feeds.d.ts) |
| /agent-connect | connectChartToMcp: lets a local lumen-ohlcv-mcp server drive a chart; changes need the user's approval in the page by default (confirmWrites). [Setup](../mcp/README.md) | [Connect](../types/agent-connect.d.ts) |
| /index.html | Standalone document asset; resolve its URL or open it as a page. | [Asset](../types/html-asset.d.ts) |

The indicator registry exports registerIndicator, unregisterIndicator, listIndicators and loadBuiltinIndicators. The datafeed registry exports registerDatafeed, unregisterDatafeed and listDatafeeds. [First chart](getting-started.md) · [Plugins](plugins.md)

## Chart facade and direct mount

```js
import Lumen from 'lumen-ohlcv/chart';
const chart = new Lumen.Chart(document.querySelector('#chart'), {
  label:'ETH', height:480, interval:'1m', theme:'dark',
  drawingScope:'my-eth-chart', initialPanes:[]
});
chart.setData([{time:1704067200000, open:100, high:104, low:99, close:103, volume:25}]);
await chart.ready;
chart.addEventListener('gap', event => console.log(event.detail.gaps));
```

The facade uses the existing direct renderer in an open shadow root. `mountChart(el, opts)` exposes that renderer directly, including lower-level marker/protection methods. `Chart` is an EventTarget facade over it; it does not create an iframe. Independent charts can share a feed definition but each owns its subscription and plugins.

Options: `label` (default OHLCV), `height` (640 or a CSS height), `volumeBasis:'base'|'quote'`, `intervalMs`, `interval`, `datafeed` (object or registered id), `history:{from,to,limit}`, `theme:'dark'|'light'|'default'`, `drawingScope`, `markerScope`, `initialPanes`, and direct-only `onCrosshairTime(time)`. The last callback retains the existing cross-chart host behavior. Prefer `interval` with a datafeed; `intervalMs` describes manually supplied bars. `initialPanes` uses existing keys such as RSI/MACD/OI/FUNDING; default historical demo panes are preserved when omitted. Use `[]` for a candle-only embed.

Assign a unique, stable scope per symbol/card for persisted drawings and preferences; do not reuse a scope for unrelated instruments. `ready` resolves after history has been validated and applied, while subsequent data or interaction updates are frame-batched. Use `error` events or catch `ready`; caller-owned subscriptions/HTTP calls must be cleaned by their adapter.

| Method / property | Behavior |
| --- | --- |
| `setData(bars, title?, {preserveView?,volumeBasis?,intervalMs?}?)` | Ordered unique OHLCV replacement. Default resets the view; does not trigger price alerts. |
| `update(bar)` | Replace the last timestamp or append a newer one. Older corrections require setData. Draws are frame-batched. |
| `setTrades(trades)` | Replace the wallet-fill snapshot. See the real-fill format below. |
| `setMetrics(metrics)` | OI/funding and existing host metrics; missing points remain missing. |
| `setInterval(interval)` | Promise: reload a connected feed using its supported interval. With no feed, clears old candles, starts the skeleton and emits `intervalrequest`; the host must provide real bars with setData. No synthetic resampling. |
| `setDatafeed(feedOrIdOrNull, history?)` | Promise: replace the host feed, retaining the selected interval when supported. Null disconnects and clears. Unsupported intervals reject. |
| `setTheme(theme)` | Use existing dark/light/default appearance controls and preference persistence. |
| `info`, `interval`, `gaps` | Feed metadata, selected interval and current adapter gap report. No feed: info undefined, gaps empty. |
| `indicators.add/remove/list/update` | [Indicator definitions, parameters and persistence](indicators.md). |
| `plugins.use/remove/list` | [Plugin setup, layers, events and cleanup](plugins.md). |
| `alerts.list/create/remove/rearm/setCondition` | Existing local live-only alert book; detailed below. |
| `drawings.export()/import(snapshot)` | Version 2 time/price drawings, validated transactionally; detailed below. |
| `screenshot(type='image/png',quality?)` | Render and call canvas.toDataURL. Includes canvas candles/studies/drawings/plugin paint; DOM avatars, toolbars and receipt cards are not part of this canvas export. |
| `setAlertBaseline(price)`, `pushAlertTick(event)` | Host-controlled live evidence route, unchanged from rc.8. |
| `destroy()` | Unsubscribe, release plugins and observers, remove the mounted renderer; repeat calls are safe. |

### Data formats

A bar is `{time,open,high,low,close,volume}`. All values must be finite, time a safe integer, volume nonnegative, low no greater than open/close, high no lower than open/close. Source bars are neither interpolated nor fabricated. `checkedCandle`, `validateCandleValues`, `checkedTrades` and `tradeSource` are also named SDK exports.

A wallet trade is `{time,side:'buy'|'sell',wallet,price,amount?,walletId?,avatar?,source?}`. Wallet is a real label/address; walletId is a stable identity. Source is `{url:'https://…',label:'…'}` and must be labelled HTTPS without embedded credentials. Supply trusted avatars (or use deterministic identicons). This generic API does not verify a receipt itself: the live ETH workspace retains its original tx/log-index verification flow.

`setMetrics` takes a partial record of `OI,FUNDING,TAKER_BUY,TAKER_SELL,LIQ_LONG,LIQ_SHORT,LIQUIDITY,LONG_SHORT`. Each is `{unit,points:[{time,value}]}` with unique times. FUNDING unit is `%` (not an unscaled fractional rate); other metric values are nonnegative. Missing candle points stay absent. Indicator/annotation plugins cannot overwrite the datafeed's candles implicitly.

### Alerts

`alerts.create(price, condition?)` returns an alert or null; condition is up/down/touch, inferred relative to the baseline when omitted. The level uses displayed precision. `list()` returns detached rows with id, price, condition, createdAt, armedAt, status, triggeredAt and triggeredPrice. `remove(id)`, `rearm(id)` and `setCondition(id, condition)` return booleans. Programmatic create does not request browser permission; the existing first user action in the chart owns that prompt. Re-arm requires a current baseline.

Only explicit `pushAlertTick({source:'live', time, price, receivedAt?})` events can trigger once per arm; establish/re-establish the baseline with `setAlertBaseline`. History, candle updates and snapshots are not a live price-alert channel. Hosts must exclude reconnect replay and restore their baseline. The built-in ETH gateway already does this. Alerts run only while the page and continuous live connection are present; no server scheduler/background delivery is included. Raw direct mount retains callable `chart.alerts()` for older hosts and also exposes the new namespace methods.

### Drawing import / export

After applying candles (or awaiting feed ready), `drawings.export()` returns `{version:2,drawings:[...]}`. A row is `[kind,[time,price],[time,price],payload?,style?]`. Kinds: 趋势线, 水平线, 垂直线, 射线, 矩形, 文字, 箭头, 测量, 斐波那契, 多头仓位, 空头仓位. Text payload is a string; position payload is `{tp,sl,account,risk}` and must satisfy the existing long/short rules. Optional style is `{color:'accent'|'up'|'down'|'ink'|'study-3',style:'solid'|'dashed'}`. Prefer exporting the UI's validated shapes rather than constructing raw rows.

`import(snapshot)` accepts only version 2, validates every row before changing anything, clones anchors, replaces that scope's drawings and clears its undo/redo history. Invalid input leaves existing drawings untouched. Drawing and TP/SL bounds continue to protect wallet portraits. Importing never places a trade or changes account balances.

### Direct renderer controls

Raw `mountChart` exposes `registerProtectedRect(key, rectOrProvider)` (returns unregister), `protectedRects()`, `fadeMarkers(boolean)`, `setVisibleRange('reset'|'all'|'30'|'60'|{bars,end?})`, `setPaneVisible(key,boolean)`, `setLoading(boolean)`, `setHistoryNote(text)`, `inspectTime(time)` and `element`. Rectangles use CSS pixels relative to the candle canvas: `{left,top,right,bottom,kind?}`. Use plugin overlays for automatic time/price projection and protection. `formatVolume` is the shared compact amount formatter; `flashNumberChange(node,previous,next)` is the reduced-motion-aware 120ms background tint.

## Wallet-flow

Chart/mount/custom element expose `walletFlow.addTrades`, replacement/clear, group filters and runtime options. See [cross-chain schema, identity, valuation and persistence](wallet-flow.md). Datafeed onTrade accepts the new `size` schema as well as legacy amount records. The ETH display adapter uses this path without changing gateway/verification/reconnect. Chart options accept `walletFlow`. `Chart.setVisibleRange` also forwards the existing reset/30/60 view control.

## Events

Chart facade and raw direct charts expose addEventListener/removeEventListener with `CustomEvent.detail`. Custom elements forward events, bubbling across their shadow boundary. Plugins subscribe via `api.on` to the four chart-data events and receive detail directly.

| Event | Detail |
| --- | --- |
| `crosshair` | `{time,price,x,y}` in UTC/ms and CSS pixels, or null when cleared; price/y may be null over a sub-pane. |
| `range` | `{from,to,count,intervalMs}` for the first/last visible bar times. |
| `bar` | `{bar,historical,count}`; initial/empty snapshots have the final bar or null and historical=true, tail updates historical=false. |
| `trade` | `{trade,historical}`; manual snapshots historical=true, connected feed callbacks false. |
| `gap` | `{symbol,interval,gaps:[{from,to,missing}]}`; emitted with [] when clear. |
| `ready` | `{info,interval,count}` on successful feed load. |
| `error` | `{source,message,plugin?,error?}` for adapter/plugin errors. Catch rejected ready/setInterval too. |
| `intervalrequest` | `{interval,intervalMs}` when the no-feed host must load real bars. |

## Custom element

Register feeds first, then import `lumen-ohlcv/element` (or `./lib/lumen-element.mjs`). It defines `<lumen-chart>` once; `defineLumenElement()` is safe to call again. Importing the module in an environment without customElements is harmless, but constructing charts still requires a browser DOM.

Attributes: `symbol`, `interval` (1m default for manual hosts; connected feed owns supported values), `theme` (dark/light/default), `height` (number means px; positive px/%/vh/dvh accepted), `datafeed` (registered id). A feed's info owns its actual symbol; the symbol attribute is the manual label/persistence identity, not an extra argument to feed.history. Changing symbol reconstructs the chart; changing interval reloads; changing theme/height updates in place; changing datafeed replaces the connection.

Properties: `chart` (Chart facade or null), `ready`, `datafeed` (object or id), optional `history` (set before connecting/upgrading). Methods: setData, update, setTrades, setMetrics, setInterval, setTheme, screenshot, destroy; indicators/plugins/alerts/drawings are the same namespaces as the facade. Call methods after connection. On disconnection the chart is destroyed; re-adding the element creates a fresh instance using its attributes/preferences. Programmatically assigned feeds are retained across that lifecycle.

See the [two-embed page](../examples/embed/index.html) and [plugin examples](plugins.md). The second embed tries Hyperliquid (with Binance available as an alternative) and visibly uses the local CSV fixture if history/stream is unavailable; a fallback is never labeled live ETH data.

## Legacy iframe SDK

`createChart(container,{url,label,height,volumeBasis,intervalMs,drawingScope})` remains the same-origin iframe wrapper. It returns `setData`, `update`, `setTrades`, `setMetrics`, `destroy`. It preserves packed snapshots, coalesced tails and reload synchronization. It does not expose the new facade namespaces, datafeed option, plugin layers or screenshot method; choose Chart/mountChart for those. Registered indicators still reach its picker through the existing same-origin definition bridge.

### Wide histories (rc.12)

Both `Chart` and direct mount expose `setVisibleRange({bars:5000,end:10000})` (end is an exclusive candle index, defaults to the latest bar) and `setVisibleRange('all')`. Clamp to 10–data length, or the whole short series when fewer than 10 bars exist. Wheel/pinch zoom share that bound. `reset` / double-click still returns the normal 90-bar default, unlike `all`. Dense view pixels summarize real candles (first open, high/low extrema, last close, summed volume); crosshair/alerts/drawings/receipts continue to use the original data. Wide-view wallet count targets preserve all real fills and open the existing grouped list. Default/normal portraits remain 24px/22px.

Direct exports `identiconData(identity)` (seed, hue, foreground/background, symmetric pixels) and `paintIdenticon(canvas, identity)`. Normalize address casing according to the chain before supplying an identity. These deterministic local helpers never contact an avatar service.

### rc.13 build files

Production direct requires its generated `direct-*.mjs` siblings in the same directory. Public methods stay synchronous; only hidden editor UI loads on menu opening. The readable `dist/direct.dev.mjs` / `lumen-ohlcv/direct/dev` entry has the same public API. Standalone index.html has no sibling-chunk requirement.

## Agent commands (rc.14)

`await chart.exec(command)` is available on direct mounts, `new Chart(...)` and connected `<lumen-chart>` elements. It returns a serializable `{ok:true,data}` or `{ok:false,error:{code,message,path}}`. `listCommands` returns strict JSON schemas. Commands cover state, supported timeframe/range navigation, indicators, drawings/positions, alerts, theme and canvas screenshots. No code strings or arbitrary URLs execute. See [the complete command and bridge reference](agents.md).

Mount options `agentBridge:{origin:['http://127.0.0.1:4180'],id:'eth',readOnly:true}` explicitly opt into same-target postMessage control; omit it for no message listener. Origins must be exact HTTP(S) origins, without wildcards. Read-only mode also applies to local `exec` mutations. A manual-data host may supply `onTimeframe(interval)` to load its real supported data; without a feed or that callback, agent timeframe changes return `UNSUPPORTED_INTERVAL`. The live workspace supplies a callback to its existing timeframe controls. The custom element accepts `agentBridge` as a property before connection.

The optional `lib/watchlist.mjs` host UI consumes existing chart prices; it does not fetch quotes. The indicator picker separates built-in and host-registered definitions, preserves parameter settings, and uses a keyboard-accessible modal. Simplified bar-close backtest/grid sweep and fixed layouts ship in rc.16; advanced research features remain gaps.


## Extended indicator catalog (rc.15)

There are 36 distinct built-in algorithms, counted by definition id. The original ten are synchronous. `loadBuiltinIndicators()` (SDK/direct/Chart entry export) loads the additional definitions; opening the picker does so automatically. `chart.indicators.add(id, params)` returns its key synchronously even while an extended id is queued. Pending edits/removal and persistence are supported; `await chart.indicators.ready()` reports import/parameter errors and returns the active list. Pending rows are not rendered until their real definition is ready. See [the complete category/default/reference table and math limits](indicators.md), including shifted Ichimoku display coordinates and explicit HV annualization. No live data transport or verification API changed.

## rc.16 optional research and shell APIs

`chart.backtest(options)` and `.sweep(options)` are lazy promises; `.cancel()`, `.clear()`, `.show()`, `.register(id,fn)`, `.strategies()` expose their lifecycle/catalog. Facade/element forward `backtest` and `sweep` completion events. `chart.indicators.add(id,params,{persist:false})` creates a transient pane selection for computed results without stale reload preferences. [Backtest reference and same-close assumptions](backtest.md).

`Lumen.mountLayout(container,options)` loads a separate 1/2/4-chart shell with existing chart/feed instances, crosshair and optional range sync, persistence and teardown. `inspectTime(time|null)` is also available on the Chart facade. The legacy iframe data-only API and original ETH live pair remain unchanged. [Layout reference](layout.md).

### rc.22 drawing snapshots and source names

Drawing exports use schema version 3; imports accept 2 or 3. See [drawing tools](drawings.md) for migration, supported kinds, 3-point channel anchors, width/lock style fields and interaction shortcuts. The optional datafeed `info().name` (or `source`) is display metadata for the legend. Unnamed host data has no invented source label. The bundled offline feed is named Demo and the public Hyperliquid example is named Hyperliquid.

## Appearance options (rc.26)

`mountChart(container, {appearance})`, `chart.applyOptions({appearance}) -> Promise<chart>` and `new Lumen.Chart(...).applyOptions(...)` configure the lazy renderer/settings dialog. A connected `<lumen-chart>` forwards applyOptions. Patches validate and merge; per-chart persistence, complete field/default table and visual-only HA limits are in [Chart settings](settings.md). The legacy iframe createChart data API is unchanged. Agent mutation: `{cmd:'setAppearance', appearance:{scales:{mode:'log'}}}`; readOnly bridges reject it.

## rc.28 sessions

`chart.replay.start(time) / step() / play(speed=1) / pause() / stop()` are lazy Promise APIs returning replay state and emitting `replay`. See [bar-close assumptions, buffered streams and future-data isolation](replay.md). `chart.searchSymbols(query?)` opens the lazy symbol dialog; optional datafeed `searchSymbols(query,{signal})` and `forSymbol(symbol)` are separate catalog/factory methods. Host `symbols` and `onSymbolChange` options use the existing setDatafeed selection path. See [contract and fallback](symbol-search.md). Both APIs are forwarded by Chart and the custom element; the legacy iframe API is unchanged.


## Lumen Script (rc.32)

`chart.scripts.add(source,{inputs})` returns a synchronous queued key. `await ready()` observes registration errors; `list()` gives source/inputs/error/computation-ready snapshots. `update(key,source,{inputs})`, `remove(key)`, `compile(source)`, `export(key)`, `open(key)` return Promises. `compile` has no registration/persistence effects. Editor and API use the same versioned local store and managed registry instances. [Complete language, limits, asynchronous Worker semantics and incompatibilities](scripting.md). Agent commands: script.add / script.list / script.remove; mutation commands honor readOnly.

`chart.scripts.alerts.list()` returns persisted per-condition settings/status. `await chart.scripts.alerts.set(key, conditionIndex, {enabled:true,mode:"once_per_bar_close"})` enables a signal. Trigger modes: close (default), once_per_bar (intrabar) and once (close then disarm). Explicit user controls may request Notification permission; agent commands do not. `script.alerts.list` / `script.alerts.set` extend exec with the same readOnly policy. No initial/backfill/replay fires; client only. See [notification semantics](scripting.md#script-notifications-rc32).

rc.34: `chart.scripts.backtest(key)` / `exec({cmd:"script.backtest",key})` returns the current bounded NEXT-open strategy result and presents the existing panel. This is distinct from legacy JS close-fill `chart.backtest`. [Fill assumptions and limits](scripting.md#rc34-script-strategies). Optional feed `getSecurityBars(request)` is documented in [datafeed.md](datafeed.md).
