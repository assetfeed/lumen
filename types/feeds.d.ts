import type {Candle, Datafeed, DatafeedInfo, HistoryRequest} from './lumen.js';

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

/**
 * Reads one candle from common shapes: [time, open, high, low, close, volume?]
 * arrays, or objects with time/t/timestamp/openTime/date/ts, open/o, high/h,
 * low/l, close/c and volume/v/vol. Values may be numeric strings; time may be
 * seconds, milliseconds or an ISO date. Returns null for anything else.
 */
export declare function parseCandle(row:unknown):Candle|null;

export interface RestDatafeedOptions {
 symbol:string;
 /** Positive power of ten: 100 shows two decimals. */
 priceScale:number;
 /** Lumen intervals your API serves, such as ['1m', '1h', '1d']. */
 intervals:string[];
 /**
  * A template with {symbol}, {interval}, {from}, {to} and {limit} (values are
  * URL-encoded), or a function returning the URL. `name` is the interval as
  * your API spells it (see intervalName).
  */
 url:string|((request:HistoryRequest&{symbol:string;name:string|number})=>string);
 /** Unit of {from} and {to} in the URL. Candle times in the response are detected. Default 'ms'. */
 timeUnit?:'ms'|'s';
 /** How your API spells an interval: a map such as {'1h': '60'} or a function. */
 intervalName?:Record<string,string|number>|((interval:string)=>string|number);
 /** Picks the row array out of the JSON. Default: the JSON itself, or its data/candles/result/bars/klines array. */
 rows?:(json:any,request:HistoryRequest)=>unknown[];
 /** Turns one row into a candle (time in ms). Default parseCandle. */
 bar?:(row:any,request:HistoryRequest)=>Candle|null;
 /** Extra fetch options, such as headers. */
 init?:RequestInit|((request:HistoryRequest)=>RequestInit);
 fetch?:typeof fetch;
 /** Default 10000. */
 timeoutMs?:number;
 /** Poll the latest candles this often (ms) for live updates. 0 (default) means no polling. */
 pollMs?:number;
 /** A datafeed for live updates, such as websocketDatafeed(...). Takes precedence over pollMs. */
 live?:CombineDatafeedsOptions['live'];
 /** How live candles merge with history; see combineDatafeeds. Default 'replace'. */
 liveMerge?:'replace'|'extend';
 /** Extra info() fields. */
 info?:Partial<DatafeedInfo>;
}
/** A datafeed backed by your HTTP API. */
export declare function restDatafeed(options:RestDatafeedOptions):Datafeed;

export interface WebSocketDatafeedOptions {
 /** The stream URL, or a function of the subscription such as r => `wss://…/${r.interval}`. */
 url:string|((request:{interval:string})=>string);
 /** Sent after each (re)connect. Objects are JSON-encoded. */
 subscribe?:(request:{interval:string})=>unknown;
 /** Sent before closing on unsubscribe. */
 unsubscribe?:(request:{interval:string})=>unknown;
 /**
  * Turns a message into a candle, candles or null (ignored). Default: JSON-parse
  * and read with parseCandle; messages that are not candles are ignored.
  */
 parse?:(data:any,request:{interval:string})=>unknown;
 /** Intervals the stream serves; others fall back to the history feed when combined. */
 intervals?:string[];
 /** First reconnect delay in ms, doubled up to maxReconnectMs. Defaults 1000 and 30000. */
 reconnectMs?:number;
 maxReconnectMs?:number;
 WebSocket?:typeof WebSocket;
 onError?:(error:Error)=>void;
}
/** A live-only datafeed over WebSocket, with automatic reconnect. Pair it with history through restDatafeed({live}) or combineDatafeeds. */
export declare function websocketDatafeed(options:WebSocketDatafeedOptions):Pick<Datafeed,'history'|'subscribe'>&Partial<Pick<Datafeed,'info'>>;
