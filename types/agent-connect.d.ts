import type {Chart} from './lumen.js';

export interface McpConnectionStatus {connected:boolean;readOnly?:boolean;error?:string}
export interface ConnectChartToMcpOptions {
 /** The lumen-ohlcv-mcp server on this machine. Default http://127.0.0.1:4180. */
 url?:string;
 /** Wait before reconnecting after the server stops or refuses. Default 3000 ms. */
 retryMs?:number;
 onStatus?:(status:McpConnectionStatus)=>void;
 /**
  * Before a command that changes the chart: true (default) shows an Allow / Deny card
  * in the page; a function decides your own way (resolve true to allow; signal fires
  * when time runs out); false runs it without asking. Read-only commands never ask.
  */
 confirmWrites?:boolean|((command:{cmd:string;[key:string]:unknown},options:{signal:AbortSignal})=>boolean|Promise<boolean>);
}
/** One-line description of a command, as the approval card shows it. */
export declare function describeCommand(command:{cmd:string;[key:string]:unknown}):string;
/** Lets a local lumen-ohlcv-mcp server drive this chart. Returns a function that disconnects. */
export declare function connectChartToMcp(chart:Pick<Chart,'exec'>,options?:ConnectChartToMcpOptions):()=>void;
