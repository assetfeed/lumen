// Connects a chart in the browser to a local lumen-ohlcv-mcp server, so an MCP client
// (Claude Code, Claude Desktop, Cursor) can read and drive it. The server must list
// this page's origin with --allow-origin. Commands run through chart.exec().
import {commandIsReadOnly} from '../src/agent-commands.mjs';

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);

/**
 * Returns a function that disconnects. options: {url (default http://127.0.0.1:4180),
 * retryMs (default 3000), onStatus({connected, readOnly?, error?})}.
 */
export function connectChartToMcp(chart, {url = 'http://127.0.0.1:4180', retryMs = 3000, onStatus = () => {}} = {}) {
  if (typeof chart?.exec !== 'function') throw TypeError('connectChartToMcp needs a Lumen chart');
  const base = new URL(url);
  if (base.protocol !== 'http:' || !LOOPBACK.has(base.hostname)) throw TypeError('The MCP server URL must be http on this machine (127.0.0.1 or localhost)');
  let closed = false, stream, timer, connected = false;

  const status = value => { connected = value.connected; onStatus(value); };
  const retry = error => {
    stream?.close(); stream = undefined;
    if (closed) return;
    if (connected || error) status({connected: false, ...(error ? {error: error.message || String(error)} : {})});
    timer = setTimeout(open, retryMs);
  };
  async function open() {
    if (closed) return;
    try {
      const response = await fetch(new URL('/session', base), {cache: 'no-store'});
      if (!response.ok) throw Error('MCP server refused this page (' + response.status + '). Start it with --allow-origin ' + location.origin);
      const session = await response.json();
      if (closed) return;
      stream = new EventSource(new URL('/events?token=' + encodeURIComponent(session.token), base));
      stream.onopen = () => status({connected: true, readOnly: session.readOnly});
      stream.onerror = () => retry();
      stream.onmessage = async event => {
        const {id, command} = JSON.parse(event.data);
        const result = session.readOnly && !commandIsReadOnly(command)
          ? {ok: false, error: {code: 'READ_ONLY', message: 'This MCP server is read-only', path: '$'}}
          : await chart.exec(command).catch(error => ({ok: false, error: {code: 'EXEC', message: error.message, path: '$'}}));
        await fetch(new URL('/result', base), {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Lumen-Session': session.token}, body: JSON.stringify({id, result})}).catch(() => {});
      };
    } catch (error) {
      retry(error);
    }
  }
  open();
  return () => { closed = true; clearTimeout(timer); stream?.close(); if (connected) status({connected: false}); };
}
