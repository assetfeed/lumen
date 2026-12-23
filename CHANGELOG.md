# Changelog

## lumen-ohlcv-mcp 0.2.1

Dependency update only. The server's tools and behavior are unchanged.

- Update `@modelcontextprotocol/sdk` to 1.32.3.

## 0.10.1

Docs and examples only. The runtime is byte-for-byte the same as 0.10.0.

- Add a [load race](https://levyflux.github.io/lumen/examples/race/) you can run in your own browser: the same 10k, 100k or 1M synthetic bars in Lumen and Lightweight Charts 5.3.0, each on a fresh page in alternating order, timed like the repository benchmark. The READMEs link to it and lead with the long-history result.
- Add the `mention-spikes` example plugin (`examples/plugins/`): dots on 1D candles for days with unusually many mentions, with an offline fixture. Thanks to @angelina-martynova.

## 0.10.0

Charts that load candles from your own backend, and agents that ask before they change a chart.

- Add `lumen-ohlcv/feeds` for candles from your own API:
  - `restDatafeed` builds a datafeed from a URL template and reads common candle shapes without mapping. Live updates come from `pollMs` or a `live` stream.
  - `websocketDatafeed` is a live-only stream with subscribe messages and reconnect.
  - `combineDatafeeds` takes history from one datafeed and live updates from another, including `evmPoolDatafeed` with `merge: 'extend'`.
  - `parseCandle` is the default row reader.

  [Guide](docs/own-backend.md)
- Add the [Use your own backend](docs/own-backend.md) walkthrough: endpoint contract, connecting, live updates, checks and common problems. Linked from the READMEs, getting started and the AI prompts.
- **Changed:** with `lumen-ohlcv-mcp --allow-writes`, `connectChartToMcp` now asks the page's user before each command that changes the chart: Allow, Allow for this session, or Deny.
  - Denials return `DENIED`; unanswered prompts return `NOT_APPROVED`.
  - Pass `confirmWrites` a function for your own UI, or `false` for the previous behavior.

  [Setup](mcp/README.md#approving-changes)
- `lumen-ohlcv-mcp` 0.2.0: waits 60 seconds for commands that change the chart (reads keep 15 seconds) and tells the page that limit, so a prompt never outlives the request. `chart_exec` tells agents not to retry a denial.
- Fix: on phones, the drawing tools no longer show as a block above the candles while the chart loads on a first visit.

## 0.9.0

The 0.8 features work without a checkout: live candles from any Uniswap pool, an on-chain demo on GitHub Pages, and an MCP server for charts in your own app.

- Add `lumen-ohlcv/agent-connect` and the `lumen-ohlcv-mcp` server package (`mcp/`): MCP clients can read and drive a chart in your own app. Pages connect only from origins passed with `--allow-origin`; read-only unless started with `--allow-writes`. [Setup](mcp/README.md)
- Add the on-chain demo (`examples/onchain/`, on GitHub Pages): paste any Uniswap V2/V3 pool and RPC endpoint to chart it live.
- `decodeSwapLog` reports `priceError`; `swapsToCandles` and `evmPoolDatafeed` accept `maxPriceError` to drop dust swaps with rounded prices. `evmPoolDatafeed` explains when an address is not a pool.
- Add `evmPoolDatafeed` to `lumen-ohlcv/dex`: a live datafeed for any Uniswap V2 pair or V3 pool from a JSON-RPC endpoint, with paged history, polling updates and optional trade markers. [Guide](docs/onchain-swaps.md#live-datafeed)

## 0.8.0

Adds framework components, a migration path for existing datafeeds, an MCP server for AI clients and on-chain swap candles.

- Add `lumen-ohlcv/dex`: decode Uniswap V2/V3 `Swap` logs into candles and large-trade markers, tested against recorded Ethereum mainnet logs. [Guide](docs/onchain-swaps.md)
- Add an MCP server for the agent example (`examples/agent/mcp.mjs`) with `chart_list_commands`, `chart_get_state`, `chart_exec` and `chart_screenshot`. Read-only by default. [Setup](examples/agent/README.md#mcp-server)
- Add `lumen-ohlcv/datafeed-compat`: `fromChartingLibraryDatafeed` wraps an existing Charting Library JS API datafeed as a Lumen datafeed. [Guide](docs/migrate-datafeed.md)
- Add `LumenChart` components for React (`lumen-ohlcv/react`) and Vue (`lumen-ohlcv/vue`) with optional peer dependencies. [React and Vue](docs/getting-started.md#react-and-vue)

## 0.7.1

- Export `./package.json` so tools can read `lumen-ohlcv/package.json` without `ERR_PACKAGE_PATH_NOT_EXPORTED`.
- README: add an AI-assistant prompt for adding Lumen to a project from npm, and limit the build prompt to building from source.

## 0.7.0

First stable release on npm as `lumen-ohlcv`.

- Add chart quick search (`⌘K` / `Ctrl+K`), price focus and a draggable history navigator to the standalone workspace.
- Name the scripting feature Lumen Script. It imports a subset of Pine Script® syntax; both READMEs and the compatibility page note that Lumen is independent of TradingView.
- Describe the Rust/WASM module accurately: it aggregates bars for the standalone page; the first-mount chart is plain JavaScript.
- Slim the npm package to runtime files, types and docs. Build-only files (`Cargo.*`, `build.py`, `scripts/`, `examples/`) are no longer published.
- Stop tracking generated dev captures (`docs/dev*.png`); the capture tools write them locally.
- Add guidelines for third-party data plugins to CONTRIBUTING.

## 0.6.2-rc.52

- Stabilize the compact drawing toolbar on touch screens. Place controls on whole CSS pixels and apply sheet height corrections only to the canvas size that produced the price measurement.
- Keep the default window at the latest candle when a history snapshot is replaced before the first paint.
- Check touch-specific overflow and the visible time axis in the standalone workspace. In the direct chart, return to the live edge at the pinch zoom level before tapping a wallet trade.

- Check embedded price updates through the quote field and the visible OHLC close. Exercise grouped drawing tools, touch controls, study selectors and wallet details through their current interfaces.
- Check the six default pane heights against the frozen allocation rules and distinguish the first painted canvas from the interactive workspace in direct-mount checks.

- Generate the runtime and standalone page from source in the ignored `dist/` directory with `npm run build`.
- Public verification and measurement scripts now live in `tools/`.

## 0.6.2-rc.51

- Show on-chart indicator parameters in input order with localized price sources in alert selectors.

- Check Chinese alert options against registered indicator line names and recognize technical abbreviations such as VI+ and VI−.

- Skip verified, zero-amount pool swaps when computing priced trades. The scanner still checks receipts and block headers before committing a range.
- Load marker portraits when placement shows the avatar. Live capture waits for a rendered spot portrait with decoded image data.
- Bind the base language before the first workspace draw and localize the standalone shell before WASM startup. Pin Chinese-language browser checks to their intended locale and recognize MACD signal-line abbreviations in the bilingual checks.

## 0.6.2-rc.50

- Show the price-alert Webhook and open-tab notices in the selected language. Export an ungrouped TXT watchlist starting with its first symbol and preserve changes of section.
- Add localized demo recordings, a 29-scene gallery and rc.48 benchmark figures to both READMEs. Document how to regenerate the media and remove personal paths from historical benchmark and verification records.

- Localized Pine editor feedback, paper trading tickets, history gap notices, watchlist transfers and market data settings. Expanded the bilingual checks to inspect open panels and painted chart labels.

- The recorded demo opens chart layouts in place. Gallery and recording checks verify plotted studies and light/dark canvas backgrounds. Chart-owned canvas messages and wallet legends follow the selected language.

- Added local gallery and interaction recording scripts, plus reproducible light and dark benchmark figures from 27 archived rc.48 desktop measurements.

- Added a persistent Chinese/English selector to Chart settings. The workspace updates toolbar labels, accessible names, settings, the indicator picker, drawing tools and layout presets in place. Built-in indicator metadata, wallet controls, alert controls and backtest summaries follow the selected language. Drawing keys remain portable across languages.

- Improved light-scheme study contrast, separated control borders from decorative dividers, and strengthened keyboard focus and mobile drawing targets. Reduced-motion alerts keep a steady tab title.

- Removed a dedicated datafeed adapter and its package entry point.

## 0.6.2-rc.49

- Refresh the English and Chinese guides with offline entry points and measured rc.48 performance. Align the public declarations and add package-content checks and a security reporting policy.

## 0.6.2-rc.48

- Place simulated trade handles using the current frame's price scale, active tool and control bounds when the mobile trading panel closes. Editable labels can use a narrower free space while keeping a 44-pixel touch target.

- Format ordinary price-axis labels with 0–8 decimal places in JavaScript, preserving en-US grouping, decimal rounding and negative zero without initializing Intl on first draw.

- Reuse canvas theme colors, study selections and pane sizes during pan and zoom. Theme controls, host styles and media changes refresh the palette. Standalone charts track wrapped legend height without measuring it after every draw.

## 0.6.2-rc.47

- Restore the active candle’s OHLC and timestamp when a hidden or narrow chart becomes drawable again.

- Fix stale price-pane geometry after resizing an embedded chart. The next draw measures the viewport and canvas at their current sizes, and ordinary pan and zoom reuse those measurements.
- Partition projected candle geometry by direction, reuse live readout animations and update history controls only when their displayed values change. Range and crosshair events compare their coordinates before allocating public event details.
- Parse workspace markup separately from its base stylesheet and adopt the painted canvas before attaching the workspace fragment. The first interactive measurement still requires the full plot and the configured layout controls.

- Reuse observed legend and toolbar bounds during embedded viewport changes. Live price tints share motion preferences and the frame palette. Default indicator and candle scales retain extrema across overlapping windows. Axis chips keep their placement order without per-label candidate arrays.
- Defer the closed study chooser, desktop-inactive mobile sheet, avatar preferences, drawing selection fields, alert rows, hidden history painter and optional widget styles. Native plot readiness still includes the first workspace draw.

- Speed up consecutive MA overlay projections on exact candle timestamps. Preserve interpolation over gaps and extrapolation outside the data. Materialize candle hit boxes on demand for charts without trade markers and keep retained frame diagnostics stable across tail updates.
- Update only changed legend rows and retain measured axis labels across cache evictions. Skip repeated range availability checks during pan and zoom and stop scanning bounded studies once a finite value establishes their fixed scale.
- Remove standalone demo aggregation and session rendering from the direct workspace. Load layout picker and transfer dialogs on first use. A queued update at the same size can hand off after a data-bearing paint without waiting another frame. The public ready path still waits for the native workspace draw.

## 0.6.2-rc.46

- B: batch foundation pane measurements, prepare the workspace template on asset arrival, reuse dense candle columns and simplify extrema sampling and axis-label collision checks. The dev33 EUR/USD fixture now follows a deterministic minute walk with session-dependent volatility.

- Start the workspace and asset imports together after the foundation draws. Concurrent panes share the import and a document template. The production plot adopts the foundation canvas and flushes its pending first draw as soon as workspace readiness allows.
- Measure visible layout cells together. Load trade marker rendering and its styles on demand. Defer empty alert list setup and saved script restoration to idle time. Explicit feature calls retain their existing readiness paths.
- Add desktop phase-by-phase response accounting and handoff, concurrency and idle scheduling regression tests.

## 0.6.2-rc.45

- C: split direct mounting at a first canvas paint boundary. Candle/volume/axes and headless state APIs precede workspace/assets/UI; a stable host, bitmap handoff and original markup preserve the full-workspace path. Adopt the same datafeed controller/models and queued script ids, without history reload, resubscription or duplicate trade events. getState no longer pulls in agent schemas.
- Add first-chart static import/phase byte accounting, UI/API handoff and cancellation tests. Keep the production pan/zoom renderer and its operation bounds; perf probes await full-workspace readiness separately from the initial canvas milestone. Static gzip estimates are documented separately from pending browser loadedAtPaint.

- B: expand82→90 distinct drawings with fixed/anchored OHLC-volume profiles, time-cycle arcs, triple-combo Elliott wave, double arrow, rectangle pattern, close drawdown and quantile bands. Reuse all anchor/handle/touch/style/undo/persistence paths; geometry remains lazy. Add legend asset/EOD-delay-realtime pills and mixed-direction deterministic dev33 OHLC fixtures.

- Add opt-in, browser-direct Twelve Data / Alpha Vantage / Massive / Finnhub providers via the existing datafeed API, with per-source quota queues, sanitized errors, local keys and IndexedDB history cache. All provider modules stay outside the default first-chart graph.
- Add chunked/worker CSV/JSON OHLCV import, cross-provider symbol search, exchange/UTC/local time display, compressed trading-session gaps, US extended-session filtering and an accessible source dock/mobile sheet. Futures remain file-import only; Finnhub free historical candles require a paid plan or explicit CSV-history overlay.
- Add offline mocked provider tests, public optional entry/types, documentation and dev33 external capture harness; no live ETH gateway/WS/recovery changes.

## 0.6.2-rc.44

- Fix first-hover preview loading flashes in narrow panes: wait for styled, complete content before placement. Keep unchanged local-library rows attached through late analysis/header refreshes so mobile scrolling and focus survive.

- Defer non-first-paint wallet/picker style payloads through their existing lazy owners; retain loading-card geometry, marker styles, and standalone inline styles. Default history-only charts no longer import effects until visible portraits, live price transitions, gestures, explicit ready/replay/freeze or menu use. Disabled configure does not import effects.
- Dormant effect canvases stay hidden/size0 without style reads or paint; cancel queued gestures on reset, preserve first-gesture timestamps and basic zoom on optional-load failure. Plain panning no longer restarts a canvas-opacity animation.
- Batch disjoint candle wicks, reuse projection buffers, and skip opaque DPR1 dense bodies already completely covered by wicks. Preserve ordered fractional/DPR/alpha paths and volume order; unchanged legends avoid JSON serialization.
- Name-based Used by buttons with id tooltips; keyboard/mobile jumps select exact saved source/version and diagnose missing targets without replacing the source with a template.
- Add mock-canvas/axial coverage/gesture/style/navigation regression checks, source-inferred size scenarios and dev32 captures. Real browser timing/transfer and the approximately85KB target remain external validation items; no speed claim.

## 0.6.2-rc.43

- Add local-only immutable library versions, exported functions/UDTs/methods, pinned lexical linking, missing/export/cycle diagnostics and shared Worker quotas. Editor versions/exports/Used by, dependent deletion warnings and optional local dependency bundles. No remote code resolution.
- Extend original corpus50 from45/2/3 to47/2/1; six original library fixtures yield4/0/2, total56 =51 pass/2 partial/3 fail. Existing VWAP/fill-model differences stay explicit.
- Spatial text lookup, offscreen culling and current-protection/scale-keyed immutable object layout reuse; add Node CPU proxy and external dev31 captures. Browser timing must be remeasured externally.

## 0.6.2-rc.42

- Fix narrow collapsed-table blank space: fixed44px dock inside the workspace track, no root-grid override; dev30 checks390/768/1024 geometry and restoration after table/report close.

- Current-frame script text reserves other script text by table/newest-label/box priority. Narrow tables dock outside the candle canvas, expand with a close control and persist per script.
- Lazy interpreter adds opaque UDTs/typed fields, reference copies, checked user/built-in methods, maps and bounded matrix operations. No JS property lookup, eval, new dependencies or server.
- Library/export/import remain explicitly unsupported with positioned no-remote-fetch/inline guidance.
- 50 self-written corpus fixtures:45 pass/2 partial/3 fail; saved original40 and new10 rc.41 baselines. New dev30 offline browser captures.

## 0.6.2-rc.41

- Fix script-object mobile occlusion: current-frame text protection, candle-under geometry, measured/nudged text tiles; dev29 separates text and geometry checks with detailed diagnostics.

- Lazy Pine COMPAT reference arrays/for-in, typed/generic constructors and bounded numeric/string operations.
- Canvas labels/lines/boxes with setters, deterministic IDs and per-kind FIFO limits; small protected tables and public cloned object records.
- Predicate/selector switch, passive-live varip snapshots, string/math/color helpers and additional TA; Pine EMA/MACD first-value seed, native math unchanged.
- 40 original corpus fixtures with preserved before results, Worker/fallback and sandbox tests, dev29 offline captures/perf probe. Still a compatible subset, not full Pine.

## 0.6.2-rc.40

- Fix the TP capture regression: ignore off-plot vertical legend-cache rectangles when deriving drag clearance, clamp every drag to price-pane bounds, eliminate blanket per-frame hiding, and preserve handle identity through row changes. Add exact probe-rectangle mouse/touch regressions; leave the owner probe untouched.

- Fix paper drag first-frame/pointerup confirmation: synchronous rounded readout/geometry and handle positioning, coalesced canvas updates with final flush, protected popup placement and mouse/touch DOM regressions. Broaden the bonding capture context and exercise keyboard/panel undo plus fresh-before-gap stale checks in dev28.

- Replace the centered paper modal with a width-reserving desktop dock and the shared mobile sheet. Add side/type segments, symbol precision/lot rounding, fee/slippage estimates and fee-inclusive risk sizing with localized statuses. No real funds or execution API.
- Add P&L/target labels,44px mouse/touch TP/SL and pending-order label handles, preview/confirm/cancel, price snapping and20-step modification-only undo; preserve account/fill semantics and existing paper APIs.
- Format actual stale elapsed time, keep a configurable10-minute default for>=1h, and sleep until the threshold rather than ticking while hidden. Add native/aggregated interval captions.
- Apply one scoped20px custom checkbox/radio style across light/shadow UI; document the static audit and add external dev28 geometry/checkbox/gesture captures plus unit regressions. Dev27 uses the new limit segment instead of its removed select.

## 0.6.2-rc.39

- Add pointer/touch/keyboard row/column splitters, quantized min-size track editing/reset, canonical layout schema3 with v1/v2 migration, and a52px compact phone layout menu.
- Add opt-in lazy Paper trading / 模拟交易 with no real funds: local market/limit/stop orders, conservative protection fills, net positions/partial close/reverse, fees/slippage/simplified margin, public/agent APIs, persisted accounts and safe CSV history. No wallet, RPC, signing or exchange order code.
- Add optional validated bonding-curve hook/badge, passive live-data-stale status and capability/provenance-labelled interval chips (1s disabled unless explicitly supported). The offline crypto demo is synthetic/recorded and suppresses stale-live status.
- Add unit/adapter regressions, dev27 external capture and docs. Level dragging and exchange-specific maintenance/funding models are not implemented. Existing live-market transport and recovery remain unchanged.

## 0.6.2-rc.38

- Extend the existing layout host to17 descriptor presets through16 panes, per-pane feeds/interval/groups, maximize and phone pane fallback; coalesce optional symbol/interval/range/crosshair/same-symbol drawing sync with origin tags. Dispose hidden/pending charts through public APIs and restore stable scopes on show.
- Add versioned4MiB layout/drawing and uncapped watchlist CSV/JSON/TV-style TXT import/export with validation, preview, merge/replace, unknown retention and CSV formula escaping; expose lazy public/agent APIs and existing watchlist entry points.
- Group Pine report severities with sticky counts and keyboard/tap-to-source navigation. Add offline layout example, lifecycle/leak/model/parser regressions, external dev26 capture/perf probes and documentation. No live transport, verification, dependency or server changes. Pointer splitters remain deferred; normalized track weights are supported.

## 0.6.2-rc.37

- Share a compact mobile-sheet grabber/checkbox/header style across dialogs and backtest/trades, retaining44px hit rows,55dvh cap,280px chart reservation and saved-source scrolling; compact the desktop alert form into columns/disclosures.
- Add lazy Pine paste COMPAT over the existing bounded parser/Worker, source maps, explicit ignored/approximation/dependency reports, safe isolated-statement skipping, read-only analyze API/agent command and20 original corpus fixtures. Keep numeric-policy differences explicit:7 pass/12 partial/1 refused.
- Remove textarea maxlength truncation; retain original pasted/file source (including CRLF) and reject over-limit compilation explicitly. Add dev25 external paste/sheet captures and shared-model/Worker/persistence regressions; no live transport, verification, dependency or server changes.

## 0.6.2-rc.36

- Extend the existing alert book/notification path with lazy price/MA/indicator/drawing conditions, live-only close/intrabar baselines, repeat cooldown, per-alert/global alarm defaults, Web Audio gesture unlock, vibration/title/notification banner, snooze and capped ringing.
- Add optional browser-direct JSON-safe webhooks with HTTPS/loopback validation, timeout/rate limits and redacted diagnostics; version2 import/export omits webhook details by default. Add public/agent APIs and local-only documentation.
- Give the mobile script source and saved list independent scrolling; retain keyed rows, legacy parent-sheet behavior and quantized280px chart reservation. Add external dev24 fake-audio/Notification/webhook capture and regression tests. No live transport or verification changes.

## 0.6.2-rc.35

- Fix y15d: preserve legacy settings when closing the indicator modal; close only thumb-owned parent sheets. Quantize sheet/price-space budgets to integer CSS pixels with a280px target and4px viewport clearance, preventing fractional resize feedback. Keep saved script/alert nodes keyed and update status in place; add fixed-point/no-idle-rAF/row-identity regressions and strengthen dev23 switch-back checks.

- Fix y15b regressions: keep the legacy mobile drawing entry and its one-drag touch semantics, cap sheet/backtest reservation against actual280px price space, retain sub-pane overflow, restore desktop styles, and explicitly supply the chart formatter to the loupe. Add real-view pointer/layout regression tests and stronger dev23 settled-layout checks.

- Add lazy coarse-pointer≤768px thumb controls: release-confirmed offset/magnet loupe,450ms inspection,44px selected-anchor targets, second-finger/cancel and persisted tools.
- Coalesce native touch moves per frame, preserving existing pan/inertia/pinch; add title swipes via public host/feed selection and per-symbol collection/script scopes/range state, no reload or live transport changes.
- Dock accessible resizable25–55dvh sheets (default45), reserve plot space, safe-area/last-row padding and compact indicator header; reuse backtest and virtual trade UI.
- Confirm all five requested drawing tools already exist; retain82 tools. Add local two-symbol demo, unit/DOM gesture tests, external dev23 screenshots and4×CPU gesture probe.


## 0.6.2-rc.34

- Add 11 distinct lazy drawings (71→82), including anchored VWAP, immutable local bars-pattern copies, Elliott triangle/combo, fixed-ratio Gann and regression confidence bands. No aliases to pad90.
- Add optional validated getSecurityBars feed history with per-version context caching, plain-array Worker transfer and the same completed-HTF no-lookahead mapping; local demo hook has no endpoints.
- Add bounded client-only script strategies with next-open market/resting stop-limit fills, shared legacy backtest statistics/panel/equity/markers, sortable virtual trades and local CSV. Keep the legacy JS close-fill model.
- Add strategy templates/API/agent/types, regression tests and deterministic external dev22 capture. Retain rc.33 live-tail/readiness harness fixes; no live transport/verification changes.


## 0.6.2-rc.33

- Add lazy Lumen Script request.security over local UTC-resampled HTF bars: conservative completed-bucket/bar-open mapping, explicit repaint opt-in, gaps, tuple values,2-context cap, cached resampling and shared interpreter quotas. No feed/transport changes or external-symbol fetching.
- Add 4-space multiline and brace-block functions with local per-call-site series/var state, tuple final returns and positioned indentation errors; direct/mutual recursion remains forbidden.
- Expand drawings53→71 with18 distinct forks/Fib/geometric/Cypher/forecast tools, existing anchor editing, snap, persistence, object tree and undo/redo; no alias padding.
- Add templates, causal/reference/worker/geometry tests and external dev21 capture; retain no-script draw path.

## 0.6.2-rc.32

- Extend Lumen Script with bounded inclusive for/by and while loops, lexical counters, break/continue and shared Worker/fallback budgets (1,000 per loop, 5,000 per bar, depth8).
- Add batched plotshape/plotchar, protected mark bounds and legend entries; 16 calls/2,000 marks. ta.stoch now accepts configurable length, preserving14 by default.
- Wire opt-in script alerts to the existing local alert list/Notification/toast UI: real live-bar authorization, close/default or intrabar/once modes, baseline and durable dedupe; no server/network delivery.
- Add editor bells, script-alert API/agent schemas/types, swing-shape template, regression tests and external dev20 capture. No script loaded adds no render work.

## 0.6.2-rc.31

- Add lazy Lumen Script: own lexer/parser/interpreter, explicit whitelists, no user eval/Function/property access, quotas and module Worker execution with bounded fallback. Pine-inspired subset, not Pine compatible.
- Series/history, var/reassignment, braces, expression functions, tuples, typed inputs and existing TA mappings; plot/hline/fill/bgcolor styles feed the existing registry/renderer.
- Local editor, templates, positioned errors, saved scripts/edit/duplicate/delete/copy/import/export; chart.scripts and validated read-only-aware agent commands.
- alertcondition declarations are evaluated only; notification triggering, loops and plotshape/plotchar are deliberately deferred. Existing data, verification and price alerts are unchanged.
- Add dev19 external capture for error/apply/restore/mobile flow and sandbox/worker/API regression tests.

## 0.6.2-rc.30

- 53 drawing tools (28 retained + 25 lazy additions): manual waves/harmonics, Gann, curves/paths, vector icons, regression trend and annotations. Extra anchors share selection, snapping, undo/redo, object tree and canonical persistence. Position labels include signed P&L %, points and price-precision ticks. Cypher is deferred rather than counted as an alias.
- Hide empty indicator categories; keep host-provided Wallet/on-chain definitions discoverable.
- Published-number audit (fix-up): owner-supplied ChartSchool cached worksheets validate9 definitions directly; BBMETRICS width is a documented absolute/percent unit difference; 90 remain internal-only. Full cached columns, Wilder sums/DX, warm-up and incremental rollback are checked without changing formulas.
- Add external dev18 drawing/position capture with input/edit/reload, mobile and occlusion assertions. Fix-up adds quadratic/cubic analytic bounds (the lower V was a separate polyline) and hardens live interaction tests with real-wallet window selection and evidence-gated one-bar rollover comparisons.

## 0.6.2-rc.29

- 100 distinct registered indicators: 45 additions in lazy category chunks, with worked formula references, warm-up/invalid-data, parameter and incremental tests. Existing 1m/live data and verification behavior are unchanged.
- Catalog: eight categories with counts, fuzzy English/Chinese aliases, favorites/recent selections per chart scope, keyboard navigation and 24-card progressive rendering.
- Added dev17 capture assertions for the catalog/search/five-study chart; browser screenshots and timing are verified externally.

## 0.6.2-rc.28

- VPVR now paints behind candles with 25%/35% alpha, left/right docking and protected bounds; Pivot paints period-separated horizontal levels/right labels with union-safe legend clipping and a title-only legend.
- Object tree uses directional chevrons/disabled endpoints. Shortcut help has searchable sections, key caps and a responsive two-column layout.
- Lazy bar-close replay on direct/facade/element APIs: frozen prefix-only history, controls, events, speed/pause/step, buffered live writes restored on exit, future drawing masking and readOnly-aware agent commands. Existing ETH transports/verifiers are untouched.
- Optional public-feed symbol search/factory, host catalog/callback fallback, keyboard native dialog, filters/recents; offline and cached/configured-only Hyperliquid examples. Existing W shortcut remains reserved.
- dev16 captures and isolated logic/component tests; no in-sandbox Chromium run or claimed new browser timing.

## 0.6.2-rc.27

- 55 distinct registered indicators: 19 lazy additions, including bar-estimated visible volume profile/70% value area, click-anchored VWAP, ZigZag, Vortex, Elder-Ray, Fisher, ALMA, KAMA and linear regression channel. Standard Pivot adds Traditional/Fibonacci/Camarilla and UTC daily/weekly periods.
- 28 drawing tools: 14 additions in existing flyouts; three-point pitchfork/extension/triangle, simplified freehand path, range and label tools. Canonical schema3 tuples and v2 migration remain compatible.
- Transient Shift-drag measure, double-click drawing settings (including Fib levels), object-tree visibility/locking/order/delete, shortcut help, and compact color swatches with alpha. New UI/math are deferred; unused render path retains Canvas call counts.
- dev15 VPVR/drawings/object-tree/help capture assertions, reference/warm-up/incremental and model/UI regression tests. Browser captures and GPU timing remain external.

## 0.6.2-rc.26

- Distinguish a deliberate accelerating mouse flick from a constant 16-step drag using a recent time window; keep brisk touch inertia, bounds, wheel anchoring and reduced-motion behavior.
- Lazy chart settings dialog with Symbol / Status line / Scales / Canvas / Trading-Wallet tabs, native modal focus containment and a mobile bottom sheet; live preview, Cancel rollback, defaults and per-chart v2 persistence/migration.
- Candles, hollow, OHLC bars, line, area and visual-only Heikin Ashi; separate body/border/wick colors and toggles. Cached HA buffers and the original optimized candle path for ordinary/log/percent candles.
- Scale/label/time/grid/crosshair/background/watermark/font and wallet size/amount/whale controls. Displayed/inverted candle geometry remains protected from wallet portraits; source trades, alerts and OHLC remain real data.
- Promise-based applyOptions({appearance}) on direct/facade/element, typed appearance options and readOnly-aware agent setAppearance; dev14 settings/hollow-light/log captures plus mobile/rollback checks.
- Existing every-visible-legend-row flyout checks retained. The additional reported overlap was not reproduced from the supplied local PNG; no new flyout placement change is claimed.

## 0.6.2-rc.25

- Expand actual-source draw counting to DOM attempts/redundant writes, real legends/OHLC/header updates, marker portraits, effect/background canvases, crosshair, drawings, frozen pulses and price flashes; compare rc.18/rc.24/current with identical fixtures.
- Avoid unchanged dense-marker DOM mutations, defer exact receipt point/member indexing until inspection, skip empty anchor canvases and redundant wide-view animation enumeration. No fill filtering or verification changes.
- Cache the physical-resolution vignette; unchanged effects frames submit no canvas work, while changed protected zones invalidate the mask and active pulses/price flashes continue.
- Reposition open rail flyouts around all visible legend rows on content/size changes; disconnect observers on close. Strengthen dev13-rail checks with dynamic indicator insertion/removal.
- The ≤8% external draw-time target remains pending reviewer Chromium perf2 measurements; local call counts do not establish elapsed-time improvement.

## 0.6.2-rc.24

- Route wheel gestures through the plot stack, including interactive marker/axis overlays; preserve exact zoom factors, cursor anchors, native menu scrolling and reduced-motion behavior. Record right-edge event diagnostics without relaxing the interaction assertion.
- Batch disjoint dense candle columns at DPR 1, horizontal grid strokes and axis chip state saves; group axis text by font and avoid redundant volume color writes. Other DPRs retain the previous candle painting order.
- Add an actual-source Node draw-call harness comparing rc.18/rc.23/rc.24 and canvas submission/geometry regression tests. Counts are not browser timing evidence; the ≤10% draw-time budget requires an external perf2 rerun.

## 0.6.2-rc.23

- Fix marker deactivation on empty/loading charts: cleanup no longer calls missing coordinate functions (`q is not a function` in minified builds).
- Canonicalize drawing tuples before model storage/export so sparse optional fields round-trip identically through JSON; retain v2 migration and v3 undo/redo semantics.
- Skip coordinate-map/drawing/selection work on empty drawing frames; cache registered indicator instance validation and numeric labels, compare axis layout inputs without per-frame JSON serialization. Add counter-based regression guards.
- Compact single-row icon toolbar above/below selection bounds, protected last-price area, and rail-anchored icon/name/shortcut flyouts that avoid the legend. Strengthen text-note and geometry capture assertions; record page-error stacks.


## 0.6.2-rc.22

- Remove repeated legend writes, cache axis layout/text metrics and UI protection rectangles, disable price flashes while browsing history; add a uiRects timing phase for external perf2 verification.
- Hide expired/future/offline countdowns, subdue and shrink the volume chip, use real datafeed names and remove axis-edge ticks without removing accessible wallet list/receipt targets.
- Lazy drawing toolbox: filled 7-level Fib, 3-click parallel channel, extended line, inline text editing, price/percent/bar/time measurement and a one-click arrow marker; 12px OHLC magnet and Shift angle constraint.
- Grouped remembered flyouts, floating style/width/lock/delete controls, undo/redo, protected drawing zones, v3 persistence with v2/v1 migration.


## 0.6.2-rc.21

- Accessible edge-marker counts preserve the quiet axis ticks; browser list regression reads count/aria/title metadata.
- Denser nice price ticks, bold round numbers, bounded UTC bar-close countdown, prioritized non-overlapping price/crosshair/alert/drawing/indicator chips, and bounded time labels.
- Floating title/OHLC and indicator rows with hover/focus actions and a collapse caret.
- Plot context menu (reset, alert, horizontal line, copy, settings); Alt+R resets, Alt+Shift+R selects ray, Alt+F selects the existing Fibonacci tool. Arrow keys pan while retaining keyboard inspection; undo/redo remains scoped to the chart.


## 0.6.2-rc.20

- Fix the agent relay token stylesheet allow-list without expanding static access.
- Keep wallet portraits and amount labels clear of visible candle bodies/wicks; mobile amounts are whale/interaction-only. Remove stray axis-edge count glyphs while retaining clickable receipt access.
- Deduplicate single-output indicator legends and tint values by series; make the desktop drawing rail flush and full height, add crisp price-axis/pane dividers.
- Keep whale column tint clipped to the price pane and fade over 1.2 seconds; extend capture collision assertions.


## 0.6.2-rc.19

- Canonical CSS/JS design tokens: 11/12/13/14px sans/tabular roles, 4px rhythm, quieter grid, TV-like candle palette, shared control states and 18px/1.5px stroke SVG set. Optional panels/modal/watchlist/layout consume the same tokens.
- HiDPI stroke snapping, physical-width alignment, bounded hour/day time labels, dark crosshair chips and solid price labels.
- Lazy bounded inertial pan and 150ms cursor-bar zoom; explicit range/sync/pinch/cancel semantics retained.
- Address-seeded three-stop circular gradients; avatarUrl/image aliases load lazily with anonymous CORS and fallback. Larger reserved whale pulse and protected <=600ms behind-candle highlight.
- Chart-first offline demo, Info provenance/actions, closed wallet sidebar, real aggregation intervals and local sample portrait; dev11 hero/mobile/whale/crosshair/avatar crop capture script. No browser/performance/overall TradingView-superiority claim.

## 0.6.2-rc.18

- Deferred chart effects: 800ms visible-arrival ripples, actual-USD threshold whale portraits (30/26px), reserved halo bounds and collision-tested singleton trails; no receipt/data/transport changes.
- Gentle vacant-area vignette, panel elevation, protected last-price glow and 500ms numeric crossfade/tint. Range/timeframe display fades keep logical coordinates/data unchanged; CSS discrete modal/panel transitions and backtest tab entry motion.
- Per-card persisted effects checkbox, effects/animations flags, reduced-motion handling, freeze/replay API and lifecycle cleanup. No effect paint/motion for wide (>500-bar) views, no idle RAF loop.
- Refined recorded/synthetic offline hero, compact two-layer price header and EMA; deterministic external wow captures including frozen ripple/price frames. Performance and browser acceptance remain external.

## 0.6.2-rc.17

- Actual sweep extrema, zero-centered loss/profit colors, explicit no-profitable/equal states; no-trade cells stay valid/clickable with a neutral dash, distinct from disabled invalid combinations.
- No wallet-flow pane without wallet history; visible-window, hovered-candle and full filtered candle-history totals are explicitly labeled, including mobile. Existing live ETH data/verification/recovery unchanged.
- Agent example stacks mobile header controls and uses a scrollable result area with a meaningful initial hint; separate backtest assumption/status text.
- dev10 fixture-only screenshots and assertions, including embed rail/canvas boundaries without changing embed layout. Browser verification remains external.

## 0.6.2-rc.16

- Follow-up: time-aligned range/scroll commands consume first-frame initialization before applying; stationary layout-enter events cannot steal the range-sync source. Pin four-cell pending-frame propagation.
- Follow-up: independent ETH/CSV 1m/5m offline grid defaults, flow panes off, explicit synthetic UTC alignment; dev9 retains the strict uniform 30-bar test before taking the distinct-grid shot.
- Follow-up: full historical/future Ichimoku up/down cloud polygons, warm-up gaps preserved, 240-bar synthetic capture; invalid EMA sweep combinations disabled with neutral dashes, zero-centered color key and separated header text.

- Lazy local backtest ledger: signal-bar close fills, per-side fees/adverse slippage, base-unit sizing, forced final liquidation, equity/trades/stats and guarded prefix indicator access. No broker/Pine/intrabar or buying-power model.
- Blob module Worker for bundled EMA-cross grid sweeps; cancellable cooperative fallback for closures/blocked workers, heatmap cell apply, keyboard tabs and transient equity pane. Simulated glyphs share chart protections and never become wallet receipts.
- Optional fixed 1/2/4 host layout with per-cell feeds/intervals, cached symbol instances, persisted settings and source-only time/range sync; original ETH data/transport/reconnect unchanged.
- Ichimoku +26 Senkou / −26 Chikou display transform, necessary future whitespace only; source calculation arrays and candle history stay intact.
- JSON backtest/sweep agent commands, public types/docs, offline example and dev9 screenshot/interaction script. Browser validation remains external.

## 0.6.2-rc.15

- Regression follow-up: restore the complete pre-g3c pane/price-reserve/overflow allocation for collected OI/FUNDING and compact cards; retain larger public panes on wide embedded demos. Pin the live viewport height matrix and 400px zero-overflow case.
- Regression follow-up: modal scrolling checks account for fitting/filter results while retaining overlap, clipping, fixed-header and scroll-capability assertions.

- Fix-up: auto-height indicator cards with isolated CSS, fixed modal controls and one scroll body; separate active/legacy sections and 390px layout checks.
- Fix-up: 96px+ non-compact registered technical panes without OI/FUNDING (64px+ data area), integer bounded-oscillator guides, bold up/down Supertrend step paths with shared LOD and thinner Ichimoku.
- Documentation: 36 agent indicator ids and owner-supplied rc.13/rc.15 headless-Mac performance results; no low-end or comparative-speed claim. Patched build sizes are reported separately from pre-fix browser measurements.

- 36 distinct public built-in indicators: original ten plus 26 deferred algorithms, five picker categories, parameter/default/reference catalog and explicit mathematical conventions. ADX/DMI and %B/Bandwidth each count once.
- Lazy extended definitions with synchronous add keys, queued edit/remove, per-chart ready(), reload persistence and load retry; original ten remain synchronous. Compatibility study calculators move off the direct first-paint path.
- Reference values and warm-ups for every output, seeded-random incremental/full equivalence for all 36, plus SAR reversal, Wilder RSI, UTC pivots, zero-volume and no-lookahead fixtures.
- Ichimoku raw spans/close are explicitly unshifted; no future bars fabricated. HV uses documented sample variance/annualization. Backtesting and parameter optimization remain unimplemented future gaps.
- dev8 capture checks for overlay/pane sets and the built-in category picker; no browser execution in the sandbox.

## 0.6.2-rc.14

- Local 1/2/5 axis ticks replace runtime d3-array use. Static shared workspace assets, lazy wallet detail UI, download compositor, indicator dialog, agent commands/bridge; synchronous data/geometry/alert/protection APIs retained. Size reports distinguish core, first-chart and complete optional feature payloads.
- Numeric font metrics/fallback, tabular DOM values, actual base-asset flow units and optional real-amount B/S labels with a second no-occlusion placement pass.
- Strict serial JSON exec API, opt-in exact-origin/read-only bridge and Node built-ins loopback HTTP/SSE example/CLI.
- Accessible indicator modal with built-in/custom tabs and preserved compatibility controls; collapsible real-quote watchlist in workspace examples/mobile settings. No account/registration/key for bundled examples.
- dev7 capture and agent browser scripts; backtesting/optimization and the 30+ indicator expansion remain future work.


## 0.6.2-rc.13

- Production source-map/metafile size attribution, explicit entry/initial/lazy/total byte and per-response gzip reports; no transfer-size claims based only on the entry file.
- Conservative compiled CSS/markup deduplication; public selectors/tokens remain compatible. One lazy sibling chunk for indicator and wallet-flow editors with loading/retry/disposal handling; synchronous models, drawing/position/alert/protection APIs stay in the core.
- Standalone stays single-file; actual runtime notices retain their licenses and the complete notices file is unchanged. Readable direct.dev.mjs build for contributors; serve production direct-*.mjs siblings with the entry.


## 0.6.2-rc.12

- Whole-series / 2k–100k view controls, pixel-column candle/volume LOD, extrema-preserving indicator paths, lazy diagnostic arrays, and bounded canvas wallet count ticks with original receipt/list behavior.
- Read-only cross-root perf2 benchmark: 120 actual redraws per case, actual visible spans (rc.11 retains its 500 cap), per-phase CPU durations, long tasks/heap/layout counts, optional Chrome trace/V8 leaf-self-time profile. Browser numbers remain pending reviewer execution.
- Shared full-address hash-seeded local identicons; Hyperliquid candleSnapshot + candle WS embed default, Binance alternative and explicit offline CSV fallback; mocked adapter tests.
- dev5 portrait/dense/Hyperliquid/mobile capture scripts; no publication or live transport changes.


## 0.6.2-rc.11

- Added cross-chain walletFlow inputs, transaction/log/id deduplication, host-label/watch grouping, persisted group/USD filters and per-candle net/cumulative flow. Unknown USD remains unknown. The ETH display adapter forwards the same verified fills; gateway, checkpoints and reconnect are unchanged.
- Added a static offline demo with recorded package candles and explicitly synthetic sample wallet events, SMA, drawing and simulated-alert controls. Quickstart and hero capture now use that page, with no external source request.
- Added read-only LUMEN_ROOT performance harness (10k/50k/100k candles × 2k/10k fills), node:zlib entry sizes, methodology and pending before/after table. Reused avatar/grouping work and deferred full-history diagnostic arrays; no unmeasured speed claim.
- Binance example defers WS until REST succeeds and reports failures once; the optional embed has one UI fallback notice. Browser CORS/451 diagnostics cannot be universally suppressed. Reviewer capture exception and .orig backup are preserved.

## 0.6.2-rc.10

- Added opt-in datafeed registration, validated history/live bars, explicit gap reports and subscription generation cleanup. New browser CSV and Binance REST/WS examples are independent of the existing ETH gateway and do not fabricate bars or wallet identities.
- Added resource-owned plugin overlays, time/price lines/zones/annotations, chart events and settings-toolbar actions. Protection rectangles keep wallet portraits away from plugin paint; failed setup/disposal releases resources.
- Added the EventTarget Chart facade and idempotent lumen-chart custom element, interval/theme controls, alert management, transactional drawing JSON import/export and canvas screenshots. The legacy iframe API and existing ETH verification/checkpoint/reconnect behavior remain intact.
- Added bilingual developer READMEs, complete API/plugin references, contributing/conduct files, issue/PR templates and two-embed example. No workflow files were added or changed; nothing was published or deployed. External dev-capture.mjs produces the live hero and plugin/embed screenshots; browser evidence must be run outside the sandbox.

## 0.6.2-rc.9

- Added a documented public indicator registry and direct-chart instance API, validated typed column accessors, optional last-bar updates, per-scope persistence, and TypeScript package exports.
- Reused the existing study engine for SMA, EMA, UTC-day VWAP, RSI, MACD, Bollinger band fill, Volume + MA, Stochastic, ATR and OBV. The searchable picker edits parameters and removes instances on desktop, live spot/perp cards and the mobile settings sheet; OI/funding remain independent. Existing compatibility studies are retained.
- Added a dependency-free custom Donchian module and runnable example; see [the indicator API](docs/indicators.md). Indicators only use provided history, including the bounded on-chain spot window.
- Fixed wallet previews intercepting marker clicks: descriptive previews are pointer-transparent and avoid the hovered portrait; pinned receipt details remain interactive. Added regression and external browser assertions.

## 0.6.2-rc.8

- Added real `1m 5m 15m 1h 4h 1D` timeframes on both live cards. Spot uses the existing verified on-chain window (rolling two hours; initial scan 120 blocks); empty buckets remain empty and periods with fewer than 30 bars show the available count/start time. Perpetual higher-timeframe history uses up to 300 real Hyperliquid candles; OI/funding remain limited to collected observations.
- Added select/pan, trendline (`Alt+T`), horizontal line (`Alt+H`), ray (`Alt+R`), rectangle (`Alt+B`), long (`Alt+L`) and short (`Alt+S`). `Esc` selects; `Delete`/`Backspace` deletes; hold Ctrl/Cmd to snap to OHLC. Drawings persist by symbol across timeframes. Account/risk sizing and TP/SL/R:R are chart measurements only; no orders are submitted.
- Added full-color 24px desktop / 22px mobile wallet portraits, B/S badges, same-wallet/candle merging, up to three stacked wallets plus a count, hover summaries, address hide/restore and buy/sell filters. `W` toggles the layer. Markers avoid chart text, prices, drawings, positions and alerts. A 36px desktop rail gutter stays outside the plot; mobile tools remain in the settings sheet.
- Added local price alerts: select a horizontal line and choose `设提醒`, or use the crosshair's `Alt+A` / `+🔔` action. Edit up/down/touch conditions in `⋯ → 提醒`; inspect creation/trigger times, delete or re-arm. Levels use the displayed chart precision. Each arm fires once from tagged live trades only. Notifications require browser permission; permission is requested only by the first user-created alert. Otherwise an in-page toast is used.
- Alerts operate while the page is open and its live connection remains continuous. Initial history, recovery/reconnect replay and long polling interruptions only re-establish the baseline; old crossings are not replayed. Spot alerts inherit on-chain confirmation latency. No background service or server-persisted alert scheduler is included. The existing journal, verification and reconnect rules are unchanged.
- Fixed suppressed marker nodes retaining stale avatar-placement metadata. The interaction runner verifies visible on-plot portrait dimensions and includes G1, F2 and F3 evidence. `?test=1` exposes a browser-only alert tick hook for deterministic tests; normal pages have no injection hook. No market bars, wallet fills or checkpoints are changed by it.
