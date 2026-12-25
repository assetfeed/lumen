# Browser plugin/datafeed examples

Run `npm start`, open http://127.0.0.1:4173/examples/plugins/ and http://127.0.0.1:4173/examples/embed/.

- `csv-feed.mjs`: static OHLCV arrays, CSV text or a browser File; fixture data is explicitly synthetic. No aggregation or gap filling. Use history.from=0 for old files. The page lets you load your own CSV.
- `hyperliquid.mjs`: default ETH perpetual embed; public candleSnapshot history + candle WS, mock-tested. No wallet identities are invented; explicit CSV fallback when offline.
- `binance-rest-ws.mjs`: public ETHUSDT REST/UTC kline WebSocket adapter; mocked in unit tests. No credentials, trading, wallet identities or automatic reconnect. Availability depends on the caller's network; the embed page labels its CSV fallback.
- `session-highlight.mjs`: UTC session shading and a generic event-marker plugin, with settings button and protection bounds.
- `mention-spikes.mjs`: daily mention counts as event dots on 1D candles, drawn with `api.addMarkers()`. Offline demo at http://127.0.0.1:4173/examples/plugins/mention-spikes.html; the fixtures `mention-spikes-*` are synthetic. See [Mention spikes](#mention-spikes).
- `mention-spikes-live.mjs`: optional live mode for the same plugin. Opt-in page at http://127.0.0.1:4173/examples/plugins/mention-spikes-live.html. See [Live mode](#live-mode-opt-in).

Each module has fewer than 80 lines and no npm dependency. See [plugins/datafeeds](../../docs/plugins.md) and [API](../../docs/api.md). These examples do not modify the live ETH gateway, checkpoints or receipt verification.

## Mention spikes

`mentionSpikes({series, candles})` puts a dot on each day with unusually many mentions. The rest of the chart stays plain.

- **Series:** `[{date:'YYYY-MM-DD', value}]`, one count per UTC day. A missing or `null` day is unknown, not zero.
- **Spike:** a day whose count is at least 3 times the median of the previous 14 days and at least 20. At least 7 of those 14 days must have data. `window`, `minHistory`, `factor` and `minCount` change these rules. A busy day below the factor gets no dot.
- **Candle match:** the date is read as UTC midnight and matched to the 1D candle that starts on the same UTC day. The dot sits at that candle's high, with the count as its label. A spike with no candle is skipped.
- **Intervals:** dots show on 1D only. On any other interval they are removed, and they return when 1D is selected again.
- **Data:** the fixtures `mention-spikes-sample.json` (counts), `mention-spikes-1d.csv` and `mention-spikes-1h.csv` (candles) are invented numbers, not market data. Real daily mention counts can be taken from the AssetFeed API: https://assetfeed.com/market-data/api

### Live mode (opt-in)

`mention-spikes-live.html` loads real daily counts. It does nothing until Load is pressed, and no key is stored in the repository.

- **Key:** typed into the page's password field. It is kept in memory only (not in storage or the URL) and sent as the `X-Api-Token` header to `api.assetfeed.com`, which allows browser requests from other origins.
- **Candles:** 1D candles come from the public Hyperliquid API through `hyperliquid.mjs`. Dots show on 1D and are removed on 1h, as in the fixture demo.
- **Days:** counts are UTC days. The current UTC day is still open, so it is dropped. The last day shown is the latest date the API returned, which can be earlier than yesterday because data arrives with a delay.
- **History:** how many days a key can request depends on the key; the page asks for 30 days by default. If the key refuses the chosen number of days, the page loads 7 days instead and says so. As in the fixture demo, a spike needs earlier counts for at least half of the window (7 days by default), whatever Days is set to. With 7 days loaded and the default window the page says there are too few days to compare and names a smaller window that works (12 when all 7 days have data).
- **Rules:** `Window` and `Factor` set the median window and the multiplier. The defaults (14 and 3) match the fixture demo.
