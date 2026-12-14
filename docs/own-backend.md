# Use your own backend

Most apps already have candles in their own database, indexer or API. Lumen has no server of its own: the chart calls a small **datafeed** object in the page, and the datafeed calls your backend. This guide goes from an existing candles endpoint to a live chart.

## Pick a starting point

| You have | Use |
| --- | --- |
| An HTTP endpoint that returns candles for a time range | [`restDatafeed`](#without-writing-a-datafeed-restdatafeed), steps 1–4 below |
| That, plus a WebSocket that pushes candles | `restDatafeed` with [`live: websocketDatafeed(...)`](#websocketdatafeed) |
| Candles in your backend, live trades only on-chain | [`combineDatafeeds`](#past-candles-from-one-source-live-updates-from-another) with `evmPoolDatafeed` and `merge: 'extend'` |
| A datafeed written for TradingView's Charting Library | [`fromChartingLibraryDatafeed`](migrate-datafeed.md) |
| Anything else | [Write the datafeed yourself](#write-the-datafeed-yourself) (three methods) |

## Step 1: what your endpoint should return

The chart asks for one interval and a time range at a time. By default the first load asks for the 300 most recent candles: `to` is now and `from` is 300 intervals earlier. Pass `history: {from, to, limit}` to the chart to change that window.

Your endpoint receives the interval, `from`, `to` (inclusive) and `limit`, and returns candles:

```json
[
  {"time": 1765000000000, "open": 2950.1, "high": 2955.0, "low": 2948.7, "close": 2953.2, "volume": 812.4},
  {"time": 1765000060000, "open": 2953.2, "high": 2954.1, "low": 2951.0, "close": 2951.9, "volume": 640.0}
]
```

- `time` is the **start** of the candle's bucket, in UTC. Milliseconds is best; seconds and ISO dates also work with `restDatafeed`.
- Oldest first, one candle per bucket. (`restDatafeed` sorts and removes duplicates for you; a hand-written datafeed must return them ordered and unique, or the chart rejects the load.)
- At most `limit` candles, the newest ones in the range.
- Include the current, still-open candle.
- Leave out buckets with no trades. The chart draws a gap and notes it; it never invents candles.

## Step 2: connect it

```js
import {Chart} from 'lumen-ohlcv/chart';
import {restDatafeed} from 'lumen-ohlcv/feeds';

const feed = restDatafeed({
  symbol: 'ETH / USD',            // shown on the chart
  priceScale: 100,                // 100 = two decimals, 10000 = four
  intervals: ['1m', '5m', '1h', '1d'],
  url: '/api/candles?symbol=ETH-USD&interval={interval}&from={from}&to={to}&limit={limit}'
});
const chart = new Chart(document.querySelector('#chart'), {datafeed: feed, interval: '1m', height: 480});
```

If your API takes seconds, names intervals differently or wraps the candles in another shape, see the [options](#without-writing-a-datafeed-restdatafeed).

## Step 3: add live updates

Pick one:

- **Your backend pushes complete candles over WebSocket:** add `live: websocketDatafeed({url, subscribe, parse})`. See [`websocketDatafeed`](#websocketdatafeed).
- **No stream:** add `pollMs: 5000` to re-read the latest candles every 5 seconds. Only candles that changed are passed to the chart.
- **Live trades come from the chain:** use [`combineDatafeeds`](#past-candles-from-one-source-live-updates-from-another) with `evmPoolDatafeed` and `merge: 'extend'`.

The chart starts listening for live updates before history has loaded. `restDatafeed` and `combineDatafeeds` hold those updates until history arrives, so nothing is lost or drawn twice.

## Step 4: check it

```js
chart.addEventListener('ready', e => console.log('loaded', e.detail.count, 'candles'));
chart.addEventListener('gap', e => console.log('buckets without candles', e.detail.gaps));
chart.addEventListener('error', e => console.error(e.detail.source, e.detail.message));
```

| You see | Likely cause |
| --- | --- |
| Empty chart and an `error` event about `fetch` or a network failure | The browser blocked the request: your API must send CORS headers for the page's origin, or be served from the same origin. |
| `History request failed: HTTP 4xx/5xx` | The URL or parameters don't match your API. To see the exact request, pass `url` as a function that logs the URL it returns. |
| `No candles could be read from the response` | The response shape isn't one `restDatafeed` knows. Pass `rows(json)` and/or `bar(row)`. |
| Prices with the wrong number of decimals | `priceScale`: 100 for two decimals, 10000 for four, 100000000 for eight. |
| Candles shifted by whole hours | `time` is a local-time bucket start. Send UTC. |
| Dates in 1970 or far in the future | Seconds and milliseconds mixed up in the URL: set `timeUnit: 's'` if your API takes seconds. |
| Live candle jumps back or the newest candle flickers | The stream sends partial candles. Send complete candles, or use `merge: 'extend'` when the live source only sees new trades. |

## Write the datafeed yourself

A datafeed is three methods. Write one when none of the helpers fit.

```js
const feed = {
  info: () => ({symbol: 'ETH / USD', priceScale: 100, intervals: ['1m', '5m', '1h', '1d']}),
  async history({interval, from, to, limit}) {
    // from and to are Unix milliseconds. Return ascending candles:
    // [{time, open, high, low, close, volume}], time = bucket start in ms.
    return (await fetch(`/api/candles?interval=${interval}&from=${from}&to=${to}&limit=${limit}`)).json();
  },
  subscribe({interval}, onBar) {
    // Call onBar with the full current candle whenever it changes. Return a stop function.
    return () => {};
  }
};
```


- `history` must return candles oldest first, with unique times.
- `subscribe` is called before `history`; buffer updates until your history is ready if your source needs that.
- `onBar` gets the whole current candle each time, not a delta. A candle with the same `time` replaces the previous one; an older `time` than the newest candle is rejected.
## Without writing a datafeed: `restDatafeed`

If your API returns candles for a time range, `restDatafeed` from `lumen-ohlcv/feeds` builds the datafeed from a URL template.

```js
import {Chart} from 'lumen-ohlcv/chart';
import {restDatafeed, websocketDatafeed} from 'lumen-ohlcv/feeds';

const feed = restDatafeed({
  symbol: 'ETH / USD',
  priceScale: 100,
  intervals: ['1m', '5m', '1h', '1d'],
  url: '/api/candles?symbol=ETH-USD&interval={interval}&from={from}&to={to}&limit={limit}',
  live: websocketDatafeed({url: 'wss://your-api.example/candles?symbol=ETH-USD'}) // optional
});
const chart = new Chart(document.querySelector('#chart'), {datafeed: feed, interval: '1m', height: 480});
```

These response shapes work without any mapping:

- a JSON array, or an object whose `data`, `candles`, `result`, `bars` or `klines` field is the array;
- rows as `[time, open, high, low, close, volume]` arrays, or objects with `time`/`t`/`timestamp`/`openTime`/`date`, `open`/`o`, `high`/`h`, `low`/`l`, `close`/`c` and `volume`/`v`/`vol`;
- numbers or numeric strings; times in seconds, milliseconds or ISO dates.

Rows are sorted, duplicates by time keep the last one, rows outside `from`–`to` are dropped, and at most `limit` are kept. If a non-empty response has no readable candle, the history call fails with a message asking for `bar`.

| Option | Use it for |
| --- | --- |
| `timeUnit: 's'` | APIs that take `{from}`/`{to}` in seconds (candle times in responses are detected either way) |
| `intervalName` | APIs that spell intervals differently: `{'1m': 1, '1h': 60}` or a function |
| `url` as a function | anything a template can't express, such as `r => '/api/' + r.symbol + '/' + r.name` |
| `rows(json)` / `bar(row)` | other response shapes |
| `init` | headers, such as an `authorization` header for your own API |
| `pollMs` | live updates by polling the latest candles, when there is no stream |
| `live` | live updates from another datafeed, usually `websocketDatafeed` (`liveMerge` as in `combineDatafeeds` below) |

### `websocketDatafeed`

A live-only datafeed over WebSocket. It sends `subscribe(request)` after every connect, reconnects after a drop (1 s, doubling up to 30 s), and sends `unsubscribe(request)` when the chart stops listening. By default each message is JSON-parsed and read with `parseCandle`; heartbeats and other messages that aren't candles are ignored. Pass `parse(data)` to pick candles out of an envelope, and `url` as a function for one stream per interval.

### Worked example: Kraken public market data

Kraken's columns are `[time, open, high, low, close, vwap, volume, count]` and its stream needs a subscribe message, so this uses `rows`, `bar` and `parse`. Public read-only data, no key.

```js
const feed = restDatafeed({
  symbol: 'ETH / USD', priceScale: 100, intervals: ['1m'], timeUnit: 's', intervalName: {'1m': 1},
  url: 'https://api.kraken.com/0/public/OHLC?pair=ETHUSD&interval={interval}&since={from}',
  rows: json => Object.values(json.result || {}).find(Array.isArray) || [],
  bar: r => ({time: r[0] * 1000, open: +r[1], high: +r[2], low: +r[3], close: +r[4], volume: +r[6]}),
  live: websocketDatafeed({
    url: 'wss://ws.kraken.com/v2',
    subscribe: () => ({method: 'subscribe', params: {channel: 'ohlc', symbol: ['ETH/USD'], interval: 1}}),
    parse: data => {
      const message = JSON.parse(data);
      return message.channel === 'ohlc' ? message.data.map(c => ({...c, time: c.interval_begin})) : null;
    }
  })
});
```

Kraken's stream also replays recent candles after subscribing. Those older than the last history candle are dropped, so the chart doesn't move back.

## Past candles from one source, live updates from another

`combineDatafeeds` from `lumen-ohlcv/feeds` takes `info()` and `history()` from one datafeed and `subscribe()` from another. Use it when your backend serves history well but the live part comes from somewhere else: an exchange WebSocket, or the chain itself.

```js
import {combineDatafeeds} from 'lumen-ohlcv/feeds';
import {evmPoolDatafeed} from 'lumen-ohlcv/dex';

const onchain = await evmPoolDatafeed({rpc: 'https://your-rpc.example', pool: '0x…'});
const feed = combineDatafeeds({
  history: myBackendFeed,     // months of candles, fast
  live: onchain,              // new blocks only; its history() is never called
  merge: 'extend'
});
```

### `merge`

| Value | Use when the live feed… | What happens to the candle that both sources have |
| --- | --- | --- |
| `'replace'` (default) | sends complete candles, such as an exchange or backend kline stream | The live candle replaces it. |
| `'extend'` | builds candles only from trades it saw after subscribing, such as `evmPoolDatafeed` without its own history | Open and volume come from history, high and low are widened, close comes from live. Later buckets come from live as they are. |

With `'extend'`, trades that land between your backend's last update and the moment the live feed subscribes are counted in neither source. Keep the backend's newest candle fresh, or use a live source that sends complete candles.

### Other rules

- Live candles older than the newest history candle are dropped, so a slow stream cannot rewind the chart.
- Lumen subscribes while history is still loading. Live updates are held until that history arrives, then continue from its last candle.
- A later history request for an older window does not change where live updates continue.
- If the live feed's `info().intervals` does not list an interval, that interval subscribes to `history.subscribe` when your history feed has one, and gets no live updates otherwise.
- `info` overrides fields of `history.info()`, for example `{intervals: ['1m', '1h']}`.
- Wallet trades from the live feed (`onTrade`) are passed through.
