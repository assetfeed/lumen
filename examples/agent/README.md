# JSON Agent example

`npm start` → http://127.0.0.1:4173/examples/agent/ runs locally from recorded candles and explicitly synthetic wallets. It has no external data/LLM calls.

For Codex/Claude-style CLI control:

```sh
node examples/agent/relay.mjs
# Open http://127.0.0.1:4180/ first, then in another terminal:
node examples/agent/cli.mjs '{"cmd":"getState"}'
```

The Node built-ins-only HTTP/SSE relay binds 127.0.0.1, checks exact Host/Origin, uses a generated local-session capability, and never evaluates commands as code. LUMEN_AGENT_READ_ONLY=1 restricts both relay and page. Ctrl+C stops it. See [commands, schemas and security](../../docs/agents.md).

## MCP server

To connect a chart in your own app, use the [`lumen-ohlcv-mcp` package](../../mcp/README.md) instead. The server below drives only this example page.

`mcp.mjs` starts the same loopback relay inside an MCP server, so an MCP client can drive the chart. It needs a built checkout (`npm ci && npm run build`).

Register it with Claude Code (use the absolute path of your checkout):

```sh
claude mcp add lumen-chart -- node /path/to/lumen/examples/agent/mcp.mjs
```

Or add it to an MCP client's JSON configuration:

```json
{"mcpServers": {"lumen-chart": {"command": "node", "args": ["/path/to/lumen/examples/agent/mcp.mjs"]}}}
```

Then open http://127.0.0.1:4180/ and keep the page open. Tools:

| Tool | Does |
| --- | --- |
| `chart_list_commands` | Command schemas and read-only flags |
| `chart_get_state` | Symbol, interval, last price, range, indicators, drawings and alerts |
| `chart_exec` | One command object, for example `{"cmd":"addIndicator","id":"EMA","params":{"period":20}}` |
| `chart_screenshot` | The chart canvas as a PNG image |

The server is read-only by default: the relay and the page both reject commands that change the chart. Set `LUMEN_AGENT_ALLOW_WRITES=1` in the server's environment to allow them. `LUMEN_AGENT_PORT` changes the port (default 4180). When no page is connected, tools return `NO_PAGE` with the URL to open. The server speaks MCP on stdout and logs to stderr; start it with `node`, not `npm run`, so npm's banner does not reach stdout.
