// Loopback relay between the MCP server (same process) and one browser page.
// The page is the user's own app; it connects from an origin listed in allowOrigins.
import {createServer} from 'node:http';
import {randomBytes, randomUUID} from 'node:crypto';

const fail = (code, message) => ({ok: false, error: {code, message, path: '$'}});

/** Checks and normalizes an origin such as http://localhost:5173. Throws on anything else. */
export function parseOrigin(value) {
  let url;
  try { url = new URL(value); } catch { throw TypeError('Not an origin: ' + value); }
  if (!['http:', 'https:'].includes(url.protocol) || url.origin !== String(value).replace(/\/$/, '') || url.username || url.password)
    throw TypeError('Not an origin (scheme://host[:port], no path or wildcard): ' + value);
  return url.origin;
}

// timeout: how long the page has to reply. writeTimeout: the same for commands that change
// the chart, which the page may first show to the user for approval.
export function createRelay({allowOrigins, readOnly = true, timeout = 15000, writeTimeout = 60000}) {
  const origins = new Set((allowOrigins || []).map(parseOrigin));
  if (!origins.size) throw TypeError('At least one allowed page origin is required');
  const token = randomBytes(24).toString('base64url'), pending = new Map();
  let page, readOnlyFlags;

  const cors = origin => ({'Access-Control-Allow-Origin': origin, 'Vary': 'Origin'});
  const send = (res, status, value, origin) => {
    res.writeHead(status, {'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...(origin ? cors(origin) : {})});
    res.end(JSON.stringify(value));
  };
  async function body(req) {
    let text = '';
    for await (const chunk of req) { text += chunk; if (text.length > 16 * 1024 * 1024) throw Error('Body too large'); }
    return JSON.parse(text);
  }

  const server = createServer(async (req, res) => {
    const port = server.address().port, origin = req.headers.origin;
    // Exact loopback Host blocks DNS rebinding; an allowed Origin is required for every request.
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host)) return send(res, 403, fail('HOST', 'Loopback host only'));
    if (!origin || !origins.has(origin)) return send(res, 403, fail('ORIGIN', 'Origin not allowed: ' + (origin || 'none')));
    const url = new URL(req.url, 'http://127.0.0.1');
    try {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, {...cors(origin), 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type, X-Lumen-Session',
          'Access-Control-Max-Age': '600', ...(req.headers['access-control-request-private-network'] === 'true' ? {'Access-Control-Allow-Private-Network': 'true'} : {})});
        return res.end();
      }
      if (req.method === 'GET' && url.pathname === '/session') return send(res, 200, {token, readOnly, writeTimeout}, origin);
      if (req.method === 'GET' && url.pathname === '/events') {
        if (url.searchParams.get('token') !== token) return send(res, 403, fail('TOKEN', 'Invalid session'), origin);
        page?.res.end();
        page = {res, origin};
        readOnlyFlags = undefined;
        res.writeHead(200, {'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'Connection': 'keep-alive', ...cors(origin)});
        res.write(': connected\n\n');
        res.on('close', () => { if (page?.res === res) page = undefined; });
        return;
      }
      if (req.method === 'POST' && url.pathname === '/result') {
        if (req.headers['x-lumen-session'] !== token || !req.headers['content-type']?.startsWith('application/json')) return send(res, 403, fail('TOKEN', 'JSON session header required'), origin);
        const input = await body(req), entry = pending.get(input.id);
        if (!entry) return send(res, 404, fail('NOT_FOUND', 'Unknown request'), origin);
        if (typeof input.result?.ok !== 'boolean') return send(res, 400, fail('RESULT', 'Invalid result'), origin);
        clearTimeout(entry.timer); pending.delete(input.id); entry.resolve(input.result);
        return send(res, 200, {ok: true}, origin);
      }
      send(res, 404, fail('NOT_FOUND', 'Unknown endpoint'), origin);
    } catch (error) { send(res, 400, fail('REQUEST', error.message), origin); }
  });

  function forward(command, wait = timeout) {
    if (!page) return Promise.resolve(fail('NO_PAGE', 'No page is connected'));
    if (pending.size >= 32) return Promise.resolve(fail('BUSY', 'Relay queue full'));
    return new Promise(resolve => {
      const id = randomUUID(), timer = setTimeout(() => { pending.delete(id); resolve(fail('TIMEOUT', 'Page did not reply')); }, wait);
      pending.set(id, {resolve, timer});
      page.res.write('data: ' + JSON.stringify({id, command}) + '\n\n');
    });
  }

  /** Sends one command object to the page. In read-only mode, only commands the page's schemas mark read-only go through. */
  async function exec(command) {
    if (!command || typeof command !== 'object' || typeof command.cmd !== 'string') return fail('COMMAND', 'Expected an object with a cmd string');
    if (['listCommands', 'getState'].includes(command.cmd)) return forward(command);
    if (!readOnlyFlags) {
      const list = await forward({cmd: 'listCommands'});
      if (!list.ok) return list;
      readOnlyFlags = Object.fromEntries(Object.entries(list.data).map(([cmd, schema]) => [cmd, schema?.['x-lumen-readOnly'] === true]));
    }
    if (readOnlyFlags[command.cmd]) return forward(command);
    if (readOnly) return fail('READ_ONLY', 'This MCP server is read-only; restart it with --allow-writes to change the chart');
    return forward(command, writeTimeout);
  }

  return {
    server, exec, origins: [...origins],
    connected: () => !!page,
    close() {
      page?.res.end();
      for (const entry of pending.values()) { clearTimeout(entry.timer); entry.resolve(fail('CLOSED', 'Relay closed')); }
      pending.clear();
      return new Promise(resolve => server.close(resolve));
    }
  };
}
