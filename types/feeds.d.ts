import type {Datafeed, DatafeedInfo} from './lumen.js';

export interface CombineDatafeedsOptions {
 /** Supplies info() and past candles, usually your own backend. */
 history:Datafeed;
 /** Supplies live updates through subscribe(); its history() is never called. */
 live:Pick<Datafeed,'subscribe'>&Partial<Pick<Datafeed,'info'>>;
 /**
  * 'replace' (default): the live feed sends complete candles, which replace the
  * candle of the same time.
  * 'extend': the live feed builds candles only from trades it saw after
  * subscribing; its first candle is merged onto the last history candle
  * (open and volume from history, high/low widened, close from live).
  */
 merge?:'replace'|'extend';
 /** Fields that override history.info(), such as intervals or symbol. */
 info?:Partial<DatafeedInfo>;
}
/**
 * Past candles from one datafeed, live updates from another. Live candles older
 * than the last history candle are dropped. Intervals the live feed does not
 * list in info().intervals fall back to history.subscribe() when it exists.
 */
export declare function combineDatafeeds(options:CombineDatafeedsOptions):Datafeed;
