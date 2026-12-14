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

### Approving changes

With `--allow-writes`, the page asks before running any command that changes the chart. A card in the page's corner shows the command, with **Allow**, **Allow for this session** (until the page disconnects) and **Deny**. Escape denies. Commands that only read the chart never ask.

- Deny: the agent gets `DENIED` and is told not to retry.
- No answer: the card closes before the server stops waiting (60 seconds for changes), and the agent gets `NOT_APPROVED`. A late click can never apply the change.

To ask your own way, pass a function. It gets the command and an `AbortSignal` that fires when time runs out, and returns `true` to allow:

```js
connectChartToMcp(chart, {confirmWrites: async (command, {signal}) => myDialog.ask(`Allow ${command.cmd}?`, {signal})});
```

`confirmWrites: false` runs changes without asking (the 0.1 behavior). Requires `lumen-ohlcv` 0.10 in the page; with `lumen-ohlcv-mcp` 0.1 the page assumes the server waits 15 seconds.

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
- With `--allow-writes`, the page still asks its user before each change unless it opts out with `confirmWrites: false`.
- The server listens on 127.0.0.1 only and accepts requests whose `Host` is `127.0.0.1:<port>` or `localhost:<port>`, which blocks DNS rebinding.
- Only pages from the exact origins you pass to `--allow-origin` can connect; there is no wildcard. A page gets a per-run session token from the server, so a page from another origin cannot receive commands or send results.
- One page is connected at a time; a newer connection replaces the older one.
- Commands are JSON objects checked against the chart's schemas, never code.

Pages served over HTTPS can reach the server too: browsers treat `http://127.0.0.1` as a secure context, and the server answers Private Network Access preflights for allowed origins.

## License

MIT
