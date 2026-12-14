import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {request} from 'node:http';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {createRelay, parseOrigin} from '../mcp/relay.mjs';
import {connectChartToMcp} from 'lumen-ohlcv/agent-connect';
import {commandSchemas} from '../src/agent-commands.mjs';

const server = fileURLToPath(new URL('../mcp/server.mjs', import.meta.url));
const APP = 'http://localhost:5173';
const text = result => JSON.parse(result.content[0].text);

async function listening(relay) {
  await new Promise(r => relay.server.listen(0, '127.0.0.1', r));
  return 'http://127.0.0.1:' + relay.server.address().port;
}

// Stands in for the user's page: an allowed origin that answers relay events.
async function fakePage(base, answer, origin = APP) {
  const {token} = await (await fetch(base + '/session', {headers: {Origin: origin}})).json();
  const controller = new AbortController();
  const response = await fetch(base + '/events?token=' + encodeURIComponent(token), {headers: {Origin: origin}, signal: controller.signal});
  assert.equal(response.headers.get('access-control-allow-origin'), origin);
  const seen = [];
  (async () => {
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      for await (const chunk of response.body) {
        buffer += decoder.decode(chunk, {stream: true});
        let end;
        while ((end = buffer.indexOf('\n\n')) >= 0) {
          const line = buffer.slice(0, end); buffer = buffer.slice(end + 2);
          if (!line.startsWith('data: ')) continue;
          const {id, command} = JSON.parse(line.slice(6));
          seen.push(command);
          await fetch(base + '/result', {method: 'POST', headers: {Origin: origin, 'Content-Type': 'application/json', 'X-Lumen-Session': token}, body: JSON.stringify({id, result: await answer(command)})});
        }
      }
    } catch (error) { if (error.name !== 'AbortError') throw error; }
  })();
  await new Promise(r => setTimeout(r, 50));
  return {seen, close: () => controller.abort()};
}
const pageAnswer = command => command.cmd === 'listCommands' ? {ok: true, data: JSON.parse(JSON.stringify(commandSchemas))}
  : command.cmd === 'getState' ? {ok: true, data: {symbol: 'ETH/USDC'}}
  : command.cmd === 'screenshot' ? {ok: true, data: 'data:image/png;base64,iVBORw0KGgo='} : {ok: true, data: {key: 'EMA-1'}};

test('origins must be exact scheme://host[:port]', () => {
  assert.equal(parseOrigin('http://localhost:5173/'), 'http://localhost:5173');
  for (const bad of ['*', 'localhost:5173', 'http://localhost:5173/app', 'ftp://x.test', 'https://u:p@x.test'])
    assert.throws(() => parseOrigin(bad), /origin/i, bad);
  assert.throws(() => createRelay({allowOrigins: []}), /origin/);
});

test('relay accepts only allowed origins on a loopback Host and answers preflights', async () => {
  const relay = createRelay({allowOrigins: [APP]}), base = await listening(relay);
  try {
    const status = async (headers, path = '/session', init = {}) => (await fetch(base + path, {...init, headers})).status;
    assert.equal(await status({}), 403, 'no Origin');
    assert.equal(await status({Origin: 'https://evil.test'}), 403);
    // fetch cannot set Host, so send a DNS-rebinding style request by hand.
    const rebound = await new Promise((done, failed) => request(base + '/session', {headers: {Origin: APP, Host: 'evil.test:' + new URL(base).port}}, res => { res.resume(); done(res.statusCode); }).on('error', failed).end());
    assert.equal(rebound, 403, 'rebinding Host');
    const ok = await fetch(base + '/session', {headers: {Origin: APP}});
    assert.equal(ok.headers.get('access-control-allow-origin'), APP);
    assert.deepEqual(Object.keys(await ok.json()).sort(), ['readOnly', 'token', 'writeTimeout']);
    const preflight = await fetch(base + '/result', {method: 'OPTIONS', headers: {Origin: APP, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Private-Network': 'true'}});
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-private-network'), 'true');
    assert.match(preflight.headers.get('access-control-allow-headers'), /X-Lumen-Session/);
    assert.equal(await status({Origin: APP}, '/events?token=wrong'), 403);
    assert.equal(await status({Origin: APP, 'Content-Type': 'application/json'}, '/result', {method: 'POST', body: '{}'}), 403, 'no session header');
    assert.equal(await status({Origin: APP}, '/command', {method: 'POST'}), 404, 'no HTTP command endpoint');
  } finally { await relay.close(); }
});

test('read-only relay asks the page for read-only flags and never forwards writes', async () => {
  const relay = createRelay({allowOrigins: [APP]}), base = await listening(relay);
  const page = await fakePage(base, pageAnswer);
  try {
    assert.equal((await relay.exec({cmd: 'addIndicator', id: 'EMA'})).error.code, 'READ_ONLY');
    assert.equal((await relay.exec({cmd: 'screenshot'})).ok, true);
    assert.equal((await relay.exec({cmd: 'nope'})).error.code, 'READ_ONLY');
    assert.deepEqual(page.seen.map(c => c.cmd), ['listCommands', 'screenshot']);
  } finally { page.close(); await relay.close(); }
});

async function connect(args) {
  const transport = new StdioClientTransport({command: process.execPath, args: [server, ...args], stderr: 'pipe'});
  const client = new Client({name: 'lumen-test', version: '0'});
  await client.connect(transport);
  return client;
}

test('stdio MCP server: tools, NO_PAGE hint, and writes only with --allow-writes', async () => {
  for (const allowWrites of [false, true]) {
    const client = await connect(['--allow-origin', APP, '--port', '0', ...(allowWrites ? ['--allow-writes'] : [])]);
    let page;
    try {
      const {tools} = await client.listTools();
      assert.deepEqual(tools.map(t => t.name).sort(), ['chart_exec', 'chart_get_state', 'chart_list_commands', 'chart_screenshot']);
      const missing = text(await client.callTool({name: 'chart_get_state', arguments: {}}));
      assert.equal(missing.error.code, 'NO_PAGE');
      assert.match(missing.error.message, /Open a page from http:\/\/localhost:5173 that calls connectChartToMcp/);
      const base = missing.error.message.match(/http:\/\/127\.0\.0\.1:\d+/)[0];
      page = await fakePage(base, pageAnswer);
      assert.deepEqual(text(await client.callTool({name: 'chart_get_state', arguments: {}})), {ok: true, data: {symbol: 'ETH/USDC'}});
      const shot = await client.callTool({name: 'chart_screenshot', arguments: {}});
      assert.deepEqual(shot.content[0], {type: 'image', mimeType: 'image/png', data: 'iVBORw0KGgo='});
      const write = text(await client.callTool({name: 'chart_exec', arguments: {command: {cmd: 'addIndicator', id: 'EMA', params: {period: 20}}}}));
      if (allowWrites) assert.deepEqual(write, {ok: true, data: {key: 'EMA-1'}});
      else assert.equal(write.error.code, 'READ_ONLY');
      assert.equal(page.seen.some(c => c.cmd === 'addIndicator'), allowWrites);
    } finally { page?.close(); await client.close(); }
  }
});

test('CLI refuses to start without an allowed origin or with a malformed one', async () => {
  const run = promisify(execFile);
  await assert.rejects(run(process.execPath, [server]), error => error.code === 2 && /--allow-origin is required/.test(error.stderr));
  await assert.rejects(run(process.execPath, [server, '--allow-origin', '*']), error => error.code === 1 && /Not an origin/.test(error.stderr));
  const {stderr} = await run(process.execPath, [server, '--version']);
  assert.equal(stderr.trim(), JSON.parse((await import('node:fs')).readFileSync(new URL('../mcp/package.json', import.meta.url), 'utf8')).version);
});

test('page connector only talks to a loopback server and needs a chart', () => {
  assert.throws(() => connectChartToMcp({}), /chart/);
  assert.throws(() => connectChartToMcp({exec() {}}, {url: 'http://example.com:4180'}), /this machine/);
  assert.throws(() => connectChartToMcp({exec() {}}, {url: 'https://127.0.0.1:4180'}), /http/);
});

test('writes get the longer writeTimeout; reads keep the short one', async () => {
  const relay = createRelay({allowOrigins: [APP], readOnly: false, timeout: 40, writeTimeout: 400}), base = await listening(relay);
  const slow = command => new Promise(r => setTimeout(() => r(pageAnswer(command)), 150));
  const page = await fakePage(base, command => command.cmd === 'listCommands' ? pageAnswer(command) : slow(command));
  try {
    assert.equal((await (await fetch(base + '/session', {headers: {Origin: APP}})).json()).writeTimeout, 400);
    assert.deepEqual(await relay.exec({cmd: 'addIndicator', id: 'EMA'}), {ok: true, data: {key: 'EMA-1'}});
    assert.equal((await relay.exec({cmd: 'screenshot'})).error.code, 'TIMEOUT');
    await new Promise(r => setTimeout(r, 200)); // let the slow page finish replying
  } finally { page.close(); await relay.close(); }
});

// The page connector, driven with stand-ins for fetch and EventSource.
function fakeBrowser({writeTimeout} = {}) {
  const posted = [], sources = [];
  const saved = {fetch: globalThis.fetch, EventSource: globalThis.EventSource};
  globalThis.fetch = async (url, init = {}) => {
    const path = new URL(url).pathname;
    if (path === '/session') return {ok: true, json: async () => ({token: 't', readOnly: false, ...(writeTimeout ? {writeTimeout} : {})})};
    if (path === '/result') { posted.push(JSON.parse(init.body)); return {ok: true}; }
    throw Error('unexpected ' + url);
  };
  globalThis.EventSource = class { constructor(url) { this.url = url; sources.push(this); queueMicrotask(() => this.onopen?.()); } close() { this.closed = true; } };
  const send = (id, command) => sources.at(-1).onmessage({data: JSON.stringify({id, command})});
  const restore = () => Object.assign(globalThis, saved);
  return {posted, sources, send, restore};
}
const settle = (ms = 20) => new Promise(r => setTimeout(r, ms));

test('confirmWrites: reads run directly, writes wait for the answer, denial is reported', async () => {
  const browser = fakeBrowser({writeTimeout: 60000}), ran = [], asked = [];
  const answers = [true, false];
  const chart = {exec: async command => { ran.push(command.cmd); return {ok: true, data: command.cmd}; }};
  const stop = connectChartToMcp(chart, {confirmWrites: async command => { asked.push(command.cmd); return answers.shift(); }});
  try {
    await settle();
    browser.send('1', {cmd: 'getState'});
    browser.send('2', {cmd: 'addIndicator', id: 'EMA'});
    browser.send('3', {cmd: 'addIndicator', id: 'RSI'});
    await settle();
    assert.deepEqual(asked, ['addIndicator', 'addIndicator']);
    assert.deepEqual(ran, ['getState', 'addIndicator']);
    const byId = Object.fromEntries(browser.posted.map(p => [p.id, p.result]));
    assert.equal(byId['1'].ok, true);
    assert.equal(byId['2'].ok, true);
    assert.equal(byId['3'].error.code, 'DENIED');
  } finally { stop(); browser.restore(); }
});

test('confirmWrites: an unanswered question times out before the server stops waiting', async () => {
  // An older server sends no writeTimeout: the page assumes 15 s; this one says 2.5 s.
  const browser = fakeBrowser({writeTimeout: 2600}), ran = [];
  let signal;
  const stop = connectChartToMcp({exec: async c => { ran.push(c.cmd); return {ok: true}; }}, {confirmWrites: (command, options) => { signal = options.signal; return new Promise(() => {}); }});
  try {
    await settle();
    const started = Date.now();
    browser.send('1', {cmd: 'addIndicator', id: 'EMA'});
    while (!browser.posted.length && Date.now() - started < 3000) await settle(20);
    assert.equal(browser.posted[0].result.error.code, 'NOT_APPROVED');
    assert.ok(Date.now() - started < 2600, 'answered before the server timeout');
    assert.equal(signal.aborted, true);
    assert.deepEqual(ran, []);
  } finally { stop(); browser.restore(); }
});

test('confirmWrites: false runs writes without asking; bad values are refused', async () => {
  const browser = fakeBrowser(), ran = [];
  const stop = connectChartToMcp({exec: async c => { ran.push(c.cmd); return {ok: true}; }}, {confirmWrites: false});
  try {
    await settle();
    browser.send('1', {cmd: 'addIndicator', id: 'EMA'});
    await settle();
    assert.deepEqual(ran, ['addIndicator']);
  } finally { stop(); browser.restore(); }
  assert.throws(() => connectChartToMcp({exec() {}}, {confirmWrites: 'yes'}), /confirmWrites/);
});
