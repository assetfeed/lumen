# Use your own backend

Most apps already have candles in their own database, indexer or API. Lumen does not need a server of its own: you give the chart a datafeed with three methods, and it calls them.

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
- Scrolling back loads older history windows. They do not change where live updates continue.
- If the live feed's `info().intervals` does not list an interval, that interval subscribes to `history.subscribe` when your history feed has one, and gets no live updates otherwise.
- `info` overrides fields of `history.info()`, for example `{intervals: ['1m', '1h']}`.
- Wallet trades from the live feed (`onTrade`) are passed through.
