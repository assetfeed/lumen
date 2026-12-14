# lumen-ohlcv-mcp

An MCP server that lets Claude Code, Claude Desktop, Cursor and other MCP clients read and drive a [Lumen](https://github.com/levyflux/lumen) chart in your own web app.

```
MCP client ──stdio──> lumen-ohlcv-mcp ──127.0.0.1──> your page ──> chart.exec(command)
```

## 1. Connect the chart in your page

```js
import {Chart} from 'lumen-ohlcv';
import {connectChartToMcp} from 'lumen-ohlcv/agent-connect';

const chart = new Chart(element, {/* … */});
// In development only, for example behind import.meta.env.DEV.
const disconnect = connectChartToMcp(chart, {onStatus: s => console.log('MCP', s)});
```

The page keeps retrying every 3 seconds until the server is running, and reconnects after it restarts.

## 2. Register the server with your MCP client

Claude Code:

```sh
claude mcp add lumen-chart -- npx -y lumen-ohlcv-mcp --allow-origin http://localhost:5173
```

JSON configuration (Claude Desktop, Cursor and others):

```json
{"mcpServers": {"lumen-chart": {"command": "npx", "args": ["-y", "lumen-ohlcv-mcp", "--allow-origin", "http://localhost:5173"]}}}
```

Replace `http://localhost:5173` with the origin your app runs on.

## Tools

| Tool | Does |
| --- | --- |
| `chart_list_commands` | Command schemas; `x-lumen-readOnly` marks commands that do not change the chart |
| `chart_get_state` | Symbol, interval, last price, range, indicators, drawings and alerts |
| `chart_exec` | One command object, for example `{"cmd":"addIndicator","id":"EMA","params":{"period":20}}` |
| `chart_screenshot` | The chart as a PNG image |

## Options

| Flag | Environment | Default |
| --- | --- | --- |
| `--allow-origin <origin>` (repeatable, required) | `LUMEN_MCP_ALLOW_ORIGINS` (comma-separated) | none |
| `--allow-writes` | `LUMEN_MCP_ALLOW_WRITES=1` | read-only |
| `--port <n>` | `LUMEN_MCP_PORT` | 4180 |

## Security

- Read-only by default. The server and the page both reject commands that change the chart unless the server runs with `--allow-writes`.
- The server listens on 127.0.0.1 only and accepts requests whose `Host` is `127.0.0.1:<port>` or `localhost:<port>`, which blocks DNS rebinding.
- Only pages from the exact origins you pass to `--allow-origin` can connect; there is no wildcard. A page gets a per-run session token from the server, so a page from another origin cannot receive commands or send results.
- One page is connected at a time; a newer connection replaces the older one.
- Commands are JSON objects checked against the chart's schemas, never code.

Pages served over HTTPS can reach the server too: browsers treat `http://127.0.0.1` as a secure context, and the server answers Private Network Access preflights for allowed origins.

## License

MIT
