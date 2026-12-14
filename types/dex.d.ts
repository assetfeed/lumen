import type {Datafeed, PluginMarker} from './lumen.js';

/** topic0 of the Uniswap V2 and V3 Swap events. */
export declare const SWAP_TOPICS: Readonly<{v2:string;v3:string}>;
/** A log as returned by eth_getLogs. blockTimestamp (hex seconds) is needed for candles. */
export interface SwapLogLike {topics:string[];data:string;blockNumber?:string|number;logIndex?:string|number;transactionHash?:string;blockTimestamp?:string|number}
export interface DecodeSwapOptions {
 /** Token index whose price is charted (0 or 1). Default 0. */
 base?:0|1;
 decimals0:number;
 decimals1:number;
}
export interface DecodedSwap {
 /** Unix milliseconds, from blockTimestamp. */
 time:number|undefined;
 /** Quote per base: the swap's execution price. */
 price:number;
 /** Base amount, in token units. */
 amount:number;
 /** buy when the pool paid out base. */
 side:'buy'|'sell';
 /** Upper bound on price's relative rounding error: 1 / the smaller raw token amount. */
 priceError:number;
 blockNumber:number;
 logIndex:number;
 tx:string|undefined;
}
export declare function decodeSwapLog(log:SwapLogLike,options:DecodeSwapOptions):DecodedSwap;
/** OHLCV candles; volume is the base amount. Buckets with no swaps are omitted. */
export declare function swapsToCandles(swaps:DecodedSwap[],intervalMs:number,options?:{/** Skip swaps below this base amount. Default 0. */minAmount?:number;/** Skip swaps whose price rounding error can exceed this fraction, e.g. 0.001. Default Infinity. */maxPriceError?:number}):{time:number;open:number;high:number;low:number;close:number;volume:number}[];
export interface SwapMarkerOptions {minAmount:number;buyColor?:string;sellColor?:string;format?:(amount:number)=>string}
export declare function swapMarkers(swaps:DecodedSwap[],options:SwapMarkerOptions):PluginMarker[];

/** JSON-RPC call: (method, params) => result. Throws on RPC errors. */
export type JsonRpcCall=(method:string,params:unknown[])=>Promise<any>;
/** Wraps an http(s) JSON-RPC URL; a function is returned unchanged. */
export declare function jsonRpc(rpc:string|JsonRpcCall,options?:{fetch?:typeof fetch}):JsonRpcCall;
export interface EvmPoolDatafeedOptions {
 /** JSON-RPC URL or call function (wrap viem/ethers providers this way). */
 rpc:string|JsonRpcCall;
 /** Uniswap V2 pair or V3 pool address. */
 pool:string;
 /** Token index to price. 'auto' (default) picks the token worth at least one unit of the other. */
 base?:'auto'|0|1;
 /** 'auto' (default) probes slot0() for V3 and falls back to getReserves() for V2. */
 version?:'auto'|'v2'|'v3';
 /** Default ['1m','5m','15m','1h','4h','1d']. */
 intervals?:string[];
 /** Positive power of ten. Default: from the pool's spot price, between 100 and 1e12. */
 priceScale?:number;
 /** Default '<base symbol> / <quote symbol>'. */
 label?:string;
 /** Skip swaps smaller than this base amount in candles. Default 0. */
 minAmount?:number;
 /** Skip swaps whose price rounding error can exceed this fraction, e.g. 0.001. Default Infinity. */
 maxPriceError?:number;
 /** Stay this many blocks behind the head. Default 0. */
 confirmations?:number;
 /** Blocks per eth_getLogs request; match your provider's cap. Default 500. */
 blockRange?:number;
 /** eth_getLogs requests per history() call. Default 40. */
 maxRequests?:number;
 /** eth_getLogs requests in flight at once during history(). Default 4. */
 concurrency?:number;
 /** Live polling interval in ms. Default 4000. */
 pollMs?:number;
 /** Send each live swap to onTrade, labelled with the swap recipient. Default false. */
 trades?:boolean;
 /** Explorer link for a transaction hash, used as the trade source. */
 txUrl?:(tx:string)=>string;
}
export interface EvmPoolDatafeed extends Datafeed {
 readonly pool:{address:string;version:'v2'|'v3';base:0|1;tokens:{address:string;decimals:number;symbol:string}[]};
}
export declare function evmPoolDatafeed(options:EvmPoolDatafeedOptions):Promise<EvmPoolDatafeed>;
