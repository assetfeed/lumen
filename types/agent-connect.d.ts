import type {Chart} from './lumen.js';

export interface McpConnectionStatus {connected:boolean;readOnly?:boolean;error?:string}
export interface ConnectChartToMcpOptions {
 /** The lumen-ohlcv-mcp server on this machine. Default http://127.0.0.1:4180. */
 url?:string;
 /** Wait before reconnecting after the server stops or refuses. Default 3000 ms. */
 retryMs?:number;
 onStatus?:(status:McpConnectionStatus)=>void;
}
/** Lets a local lumen-ohlcv-mcp server drive this chart. Returns a function that disconnects. */
export declare function connectChartToMcp(chart:Pick<Chart,'exec'>,options?:ConnectChartToMcpOptions):()=>void;
