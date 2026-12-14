#!/usr/bin/env node
// MCP server for Lumen charts. Speaks MCP over stdio and relays commands to one chart
// page that connects with connectChartToMcp() from lumen-ohlcv/agent-connect.
import {realpathSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {z} from 'zod';
import {createRelay} from './relay.mjs';

export const VERSION = '0.1.0';

export async function startLumenMcp({allowOrigins, port = 4180, readOnly = true, transport = new StdioServerTransport()}) {
  const relay = createRelay({allowOrigins, readOnly});
  await new Promise((done, failed) => relay.server.once('error', failed).listen(port, '127.0.0.1', done));
  const url = 'http://127.0.0.1:' + relay.server.address().port;
  const hint = 'Open a page from ' + relay.origins.join(' or ') + " that calls connectChartToMcp(chart, {url: '" + url + "'})";

  const exec = async command => {
    const result = await relay.exec(command);
    if (!result.ok && result.error?.code === 'NO_PAGE') result.error.message += '. ' + hint;
    return result;
  };
  const reply = result => ({content: [{type: 'text', text: JSON.stringify(result, null, 2)}], isError: !result.ok});

  const server = new McpServer({name: 'lumen-chart', version: VERSION});
  server.registerTool('chart_list_commands', {
    description: 'List the chart commands with their JSON Schemas; x-lumen-readOnly marks commands that do not change the chart. Call this first.',
    annotations: {readOnlyHint: true}
  }, async () => reply(await exec({cmd: 'listCommands'})));
  server.registerTool('chart_get_state', {
    description: 'Read the symbol, interval, last price, visible range, indicators, drawings and alerts of the connected chart.',
    annotations: {readOnlyHint: true}
  }, async () => reply(await exec({cmd: 'getState'})));
  server.registerTool('chart_exec', {
    description: 'Run one chart command, e.g. {"cmd":"addIndicator","id":"EMA","params":{"period":20}}. Use only commands from chart_list_commands. '
      + (readOnly ? 'This server is read-only: commands that change the chart are rejected.' : 'Commands that change the chart are allowed, but the page may ask its user first. DENIED means the user declined: do not retry it. NOT_APPROVED means nobody answered in time.'),
    inputSchema: {command: z.looseObject({cmd: z.string()}).describe('A chart command object with a cmd field')},
    annotations: {readOnlyHint: readOnly}
  }, async ({command}) => reply(await exec(command)));
  server.registerTool('chart_screenshot', {
    description: 'Capture the connected chart as a PNG image.',
    annotations: {readOnlyHint: true}
  }, async () => {
    const result = await exec({cmd: 'screenshot', type: 'image/png'});
    const match = result.ok && typeof result.data === 'string' && /^data:(image\/png);base64,(.+)$/.exec(result.data);
    return match ? {content: [{type: 'image', mimeType: match[1], data: match[2]}]} : reply(result.ok ? {ok: false, error: {code: 'SCREENSHOT', message: 'No PNG data', path: '$'}} : result);
  });

  await server.connect(transport);
  console.error('lumen-ohlcv-mcp ' + VERSION + ' on ' + url + ' (' + (readOnly ? 'read-only' : 'writes allowed') + '). ' + hint + '.');
  return {url, relay, async close() { await server.close(); await relay.close(); }};
}

const USAGE = `Usage: lumen-ohlcv-mcp --allow-origin <origin> [--allow-origin <origin>…] [--allow-writes] [--port 4180]

  --allow-origin  Origin of the page that shows your chart, e.g. http://localhost:5173. Repeat for more.
  --allow-writes  Allow commands that change the chart (default: read-only).
  --port          Loopback port for the page connection (default 4180).
Environment: LUMEN_MCP_ALLOW_ORIGINS (comma-separated), LUMEN_MCP_ALLOW_WRITES=1, LUMEN_MCP_PORT.`;

async function main() {
  const {values} = parseArgs({options: {'allow-origin': {type: 'string', multiple: true}, 'allow-writes': {type: 'boolean'}, port: {type: 'string'}, help: {type: 'boolean', short: 'h'}, version: {type: 'boolean'}}});
  if (values.help) { console.error(USAGE); return; }
  if (values.version) { console.error(VERSION); return; }
  const allowOrigins = values['allow-origin'] ?? (process.env.LUMEN_MCP_ALLOW_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const port = Number(values.port ?? process.env.LUMEN_MCP_PORT ?? 4180);
  if (!allowOrigins.length) { console.error('lumen-ohlcv-mcp: --allow-origin is required.\n\n' + USAGE); process.exitCode = 2; return; }
  if (!Number.isInteger(port) || port < 0 || port > 65535) { console.error('lumen-ohlcv-mcp: invalid --port'); process.exitCode = 2; return; }
  let mcp;
  try { mcp = await startLumenMcp({allowOrigins, port, readOnly: !(values['allow-writes'] || process.env.LUMEN_MCP_ALLOW_WRITES === '1')}); }
  catch (error) { console.error('lumen-ohlcv-mcp: ' + error.message); process.exitCode = 1; return; }
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { await mcp.close(); process.exit(0); });
}

// npm runs bins through a symlink, so compare real paths.
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) await main();
