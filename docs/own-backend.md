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
