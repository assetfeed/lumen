// Helpers for charts whose data comes from the host's own backend.
// Nothing here talks to a network by itself.

const finite = value => typeof value === 'number' && Number.isFinite(value);
const isCandle = bar => bar && finite(bar.time) && finite(bar.open) && finite(bar.high) && finite(bar.low) && finite(bar.close);
const copy = bar => ({time: bar.time, open: bar.open, high: bar.high, low: bar.low, close: bar.close, volume: finite(bar.volume) ? bar.volume : 0});

/**
 * Takes past candles from one datafeed and live updates from another.
 *
 * merge: 'replace' when the live feed sends complete candles (an exchange or
 * backend kline stream). 'extend' when it builds candles only from trades it
 * saw after subscribing (evmPoolDatafeed without its own history): its first
 * candle is then merged onto the last history candle of the same bucket.
 */
export function combineDatafeeds({history, live, merge = 'replace', info: overrides} = {}) {
  if (!history || typeof history.info !== 'function' || typeof history.history !== 'function') throw new TypeError('history must be a datafeed with info() and history()');
  if (!live || typeof live.subscribe !== 'function') throw new TypeError('live must be a datafeed with subscribe()');
  if (merge !== 'replace' && merge !== 'extend') throw new TypeError("merge must be 'replace' or 'extend'");
  if (overrides !== undefined && (typeof overrides !== 'object' || overrides === null)) throw new TypeError('info must be an object');

  // Newest history candle per interval, and the history request still in flight.
  const tails = new Map(), loading = new Map();
  const liveIntervals = () => {
    try { return typeof live.info === 'function' ? live.info()?.intervals : undefined; } catch { return undefined; }
  };

  const feed = {
    info: () => ({...history.info(), ...overrides}),
    history(request) {
      const run = Promise.resolve().then(() => history.history(request)).then(rows => {
        const last = Array.isArray(rows) ? rows.at(-1) : undefined;
        const tail = tails.get(request.interval);
        // Scrolling back loads older windows; only a newer candle moves the tail.
        if (isCandle(last) && (!tail || last.time >= tail.time)) tails.set(request.interval, copy(last));
        return rows;
      });
      loading.set(request.interval, run);
      run.finally(() => { if (loading.get(request.interval) === run) loading.delete(request.interval); }).catch(() => {});
      return run;
    },
    subscribe(request, onBar, onTrade) {
      const {interval} = request;
      const intervals = liveIntervals();
      const source = !Array.isArray(intervals) || intervals.includes(interval) ? live : typeof history.subscribe === 'function' ? history : null;
      if (!source) return () => {};
      let active = true, base, ready = false, last;
      const queue = [];
      const emit = bar => {
        if (!isCandle(bar)) return;
        let next = copy(bar);
        if (last && next.time < last.time) return;
        if (base && next.time < base.time) return;
        if (source === live && merge === 'extend' && base && next.time === base.time) {
          next = {time: next.time, open: base.open, high: Math.max(base.high, next.high), low: Math.min(base.low, next.low), close: next.close, volume: base.volume + next.volume};
        }
        last = next;
        onBar(next);
      };
      const handle = bar => { if (!active) return; if (ready) emit(bar); else queue.push(bar); };
      let stop;
      try { stop = source.subscribe(request, handle, onTrade && (trade => { if (active) onTrade(trade); })); }
      catch (error) { active = false; throw error; }
      // Wait one turn so a history() call made right after subscribe() is seen,
      // then for that history, so live candles continue from its last candle.
      Promise.resolve().then(() => loading.get(interval)?.catch(() => {})).then(() => {
        if (!active) return;
        const tail = tails.get(interval);
        base = tail && copy(tail);
        ready = true;
        for (const bar of queue.splice(0)) emit(bar);
      });
      return () => { active = false; queue.length = 0; if (typeof stop === 'function') stop(); };
    }
  };
  if (typeof history.getSecurityBars === 'function') feed.getSecurityBars = request => history.getSecurityBars(request);
  if (typeof history.searchSymbols === 'function') feed.searchSymbols = (query, options) => history.searchSymbols(query, options);
  return feed;
}
