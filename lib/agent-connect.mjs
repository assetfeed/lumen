// Connects a chart in the browser to a local lumen-ohlcv-mcp server, so an MCP client
// (Claude Code, Claude Desktop, Cursor) can read and drive it. The server must list
// this page's origin with --allow-origin. Commands run through chart.exec().
import {commandIsReadOnly} from '../src/agent-commands.mjs';

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);

/**
 * Returns a function that disconnects. options: {url (default http://127.0.0.1:4180),
 * retryMs (default 3000), onStatus({connected, readOnly?, error?}), confirmWrites}.
 * confirmWrites: true (default) asks the user in the page before each command that
 * changes the chart; a function (command, {signal}) => boolean|Promise<boolean> asks
 * your own way; false runs them without asking.
 */
export function connectChartToMcp(chart, {url = 'http://127.0.0.1:4180', retryMs = 3000, onStatus = () => {}, confirmWrites = true} = {}) {
  if (typeof chart?.exec !== 'function') throw TypeError('connectChartToMcp needs a Lumen chart');
  if (confirmWrites !== true && confirmWrites !== false && typeof confirmWrites !== 'function') throw TypeError('confirmWrites must be true, false or a function');
  const base = new URL(url);
  if (base.protocol !== 'http:' || !LOOPBACK.has(base.hostname)) throw TypeError('The MCP server URL must be http on this machine (127.0.0.1 or localhost)');
  let closed = false, stream, timer, connected = false, allowAll = false, asking = Promise.resolve();
  const prompts = new Set();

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
        const writes = !commandIsReadOnly(command);
        let result;
        if (session.readOnly && writes) result = fail('READ_ONLY', 'This MCP server is read-only');
        else {
          // Answer before the server stops waiting (older servers wait 15 s).
          const decision = writes && confirmWrites !== false && !allowAll ? await approve(command, (session.writeTimeout ?? 15000) - 1500) : 'allow';
          if (closed) return;
          result = decision === 'deny' ? fail('DENIED', 'The user declined this change. Do not retry it unless the user asks.')
            : decision === 'timeout' ? fail('NOT_APPROVED', 'Nobody approved this change in time')
            : await chart.exec(command).catch(error => fail('EXEC', error.message));
        }
        await fetch(new URL('/result', base), {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Lumen-Session': session.token}, body: JSON.stringify({id, result})}).catch(() => {});
      };
    } catch (error) {
      retry(error);
    }
  }
  // One question at a time, in arrival order.
  function approve(command, waitMs) {
    const run = asking.then(async () => {
      if (closed) return 'deny';
      if (allowAll) return 'allow';
      const controller = new AbortController(), expire = setTimeout(() => controller.abort(), Math.max(1000, waitMs));
      prompts.add(controller);
      try {
        const answer = typeof confirmWrites === 'function'
          ? await Promise.race([Promise.resolve(confirmWrites(command, {signal: controller.signal})).then(ok => ok === true ? 'allow' : 'deny'), aborted(controller.signal)])
          : await askInPage(command, controller.signal);
        if (controller.signal.aborted) return 'timeout';
        if (answer === 'session') { allowAll = true; return 'allow'; }
        return answer;
      } catch {
        return controller.signal.aborted ? 'timeout' : 'deny';
      } finally {
        clearTimeout(expire); prompts.delete(controller);
      }
    });
    asking = run.catch(() => {});
    return run;
  }
  open();
  return () => {
    closed = true; clearTimeout(timer); stream?.close();
    for (const controller of prompts) controller.abort();
    if (connected) status({connected: false});
  };
}

const fail = (code, message) => ({ok: false, error: {code, message, path: '$'}});
const aborted = signal => new Promise(resolve => signal.addEventListener('abort', () => resolve('timeout'), {once: true}));

/** Describes a command in one line, for the approval card. */
export function describeCommand(command) {
  const {cmd, ...args} = command || {};
  const text = Object.keys(args).length ? JSON.stringify(args) : '';
  return String(cmd) + (text ? ' ' + (text.length > 160 ? text.slice(0, 157) + '…' : text) : '');
}

// The built-in approval card: fixed to the page corner, outside the chart, so it
// works with any layout. Resolves 'allow', 'session' or 'deny'; Escape denies.
function askInPage(command, signal) {
  const doc = globalThis.document;
  if (!doc?.body) return Promise.resolve('deny');
  return new Promise(resolve => {
    const card = doc.createElement('div');
    const titleId = 'lumen-agent-approval-' + Math.random().toString(36).slice(2);
    card.setAttribute('role', 'alertdialog');
    card.setAttribute('aria-labelledby', titleId);
    card.className = 'lumen-agent-approval';
    card.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;max-width:min(360px,calc(100vw - 32px));box-sizing:border-box;padding:14px 16px;border-radius:10px;font:13px/1.45 system-ui,sans-serif;background:#1d2128;color:#eef1f5;border:1px solid #3a414c;box-shadow:0 8px 28px rgba(0,0,0,.35)';
    const title = doc.createElement('div');
    title.id = titleId; title.textContent = 'An AI agent wants to change this chart';
    title.style.cssText = 'font-weight:600;margin-bottom:6px';
    const detail = doc.createElement('code');
    detail.textContent = describeCommand(command);
    detail.style.cssText = 'display:block;margin-bottom:12px;padding:6px 8px;border-radius:6px;background:#2a3039;font:12px/1.4 ui-monospace,monospace;overflow-wrap:anywhere;white-space:pre-wrap';
    const row = doc.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';
    const button = (label, value, primary) => {
      const b = doc.createElement('button');
      b.type = 'button'; b.textContent = label; b.dataset.answer = value;
      b.style.cssText = 'min-height:32px;padding:4px 12px;border-radius:6px;cursor:pointer;font:inherit;border:1px solid ' + (primary ? '#4c8dff;background:#2f6fe0;color:#fff' : '#4a525e;background:transparent;color:#eef1f5');
      b.addEventListener('click', () => done(value));
      return b;
    };
    const allow = button('Allow', 'allow', true), always = button('Allow for this session', 'session'), deny = button('Deny', 'deny');
    row.append(allow, always, deny);
    card.append(title, detail, row);
    const previous = doc.activeElement;
    const onKey = event => { if (event.key === 'Escape') { event.preventDefault(); done('deny'); } };
    card.addEventListener('keydown', onKey);
    const onAbort = () => done('deny');
    signal.addEventListener('abort', onAbort, {once: true});
    let finished = false;
    function done(answer) {
      if (finished) return;
      finished = true;
      signal.removeEventListener('abort', onAbort);
      card.remove();
      if (previous && typeof previous.focus === 'function' && previous.isConnected) previous.focus({preventScroll: true});
      resolve(answer);
    }
    doc.body.append(card);
    deny.focus({preventScroll: true});
  });
}
