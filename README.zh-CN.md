<h1 align="center">Lumen</h1>

<p align="center"><strong>在浏览器里，把 K 线、指标和钱包成交放在同一条时间轴上。</strong></p>

<div align="center">

[![CI][ci-badge]][ci-run] [![MIT](docs/badges/license.svg)](LICENSE) [![0.10.1](docs/badges/version.svg)](CHANGELOG.md) [![First mount ≈ 39.6 KB gzip](docs/badges/size.svg)](tools/first-chart-bytes.mjs) [![100 indicators](docs/badges/indicators.svg)](docs/chart-types.zh-CN.md) [![Zero server](docs/badges/server.svg)](docs/getting-started.md)

[English](README.md) | [简体中文](README.zh-CN.md)

</div>

<p align="center"><img src="docs/demo/workspace.zh.png" width="960" alt="BTC/USD 图表、钱包成交、24 小时行情列表和可拖动的历史缩略图"></p>

<p align="center"><a href="https://levyflux.github.io/lumen/"><strong>在线演示</strong></a> · <a href="https://levyflux.github.io/lumen/examples/onchain/"><strong>链上演示</strong></a> · <a href="#quick-start"><strong>快速开始</strong></a> · <a href="#docs"><strong>文档</strong></a> · <a href="#gallery"><strong>图集</strong></a> · <a href="#performance"><strong>性能实测</strong></a> · <a href="https://levyflux.github.io/lumen/examples/race/"><strong>在浏览器里亲自对比</strong></a></p>

独立工作区展示的是模拟行情和钱包成交。

<details>
<summary>查看 ETH/USDC 桌面和移动端演示</summary>

<p align="center"><img src="docs/demo/hero.zh.gif" width="800" alt="平移 ETH/USDC K 线、切换主图样式、画趋势线并打开四窗格布局"></p>

本机演示使用录制的 ETH/USDC 行情和合成的钱包成交样本。[桌面视频](docs/demo/hero.zh.mp4) · [移动端视频](docs/demo/mobile.zh.mp4)

</details>

## 为什么用 Lumen

- **专为长历史数据设计。** 在仓库自带的基准测试里，Lumen 加载 100 万根 K 线约 32 毫秒，额外占用内存约 48 MB；TradingView Lightweight Charts 5.3.0 约 1 秒、约 836 MB。[在你的浏览器里跑同样的测试](https://levyflux.github.io/lumen/examples/race/)，或查看[测试方法和局限](#performance)。
- **轻量启动。** 直接嵌入时，首张图表加载约 39.6 KB 的 JavaScript（gzip 压缩后），在浏览器内绘制 K 线，无需 iframe。独立页面另行内嵌一个小型 Rust/WASM 模块，用于将短周期 K 线聚合为长周期 K 线。
- **彻底开源，极致自定义。** MIT 协议全源码自主可控，没有闭源黑盒、强制 Logo 或接口限制。主题样式、多窗格布局、自定义 Canvas 叠加层、指标插件与 Lumen Script 脚本（可导入 Pine Script® 语法子集）都能按自己产品流深度定制。
- **原生覆盖交易与链上场景。** 接入任意自有 OHLCV 数据流，在同一条时间轴上结合 100 个内置指标、钱包逐笔成交标记、资金流副图、画线、K 线回放、本地回测与模拟下单。
- **AI 原生操控能力。** 内置有类型定义的 JSON 命令接口（`chart.exec()`）、跨窗口 `agentBridge`、本地 CLI 中继，以及供 Claude 等 MCP 客户端使用的 MCP server，让 AI Agent 开箱即能读取盘面状态、叠加指标、画线预警、跑回测并截图。

<a id="gallery"></a>

## 图表画廊

先看同一段行情的六种主图样式，再看三种指标叠加。[全部样式、指标与工具](docs/chart-types.zh-CN.md)

<table>
<tr>
<td><a href="docs/chart-types.zh-CN.md#style-candles"><img src="docs/gallery/gallery-style-candles.zh.png" width="240" alt=""><br>蜡烛</a></td>
<td><a href="docs/chart-types.zh-CN.md#style-hollow"><img src="docs/gallery/gallery-style-hollow.zh.png" width="240" alt=""><br>空心</a></td>
<td><a href="docs/chart-types.zh-CN.md#style-bars"><img src="docs/gallery/gallery-style-bars.zh.png" width="240" alt=""><br>OHLC</a></td>
</tr>
<tr>
<td><a href="docs/chart-types.zh-CN.md#style-line"><img src="docs/gallery/gallery-style-line.zh.png" width="240" alt=""><br>线</a></td>
<td><a href="docs/chart-types.zh-CN.md#style-area"><img src="docs/gallery/gallery-style-area.zh.png" width="240" alt=""><br>面积</a></td>
<td><a href="docs/chart-types.zh-CN.md#style-heikin-ashi"><img src="docs/gallery/gallery-style-heikin-ashi.zh.png" width="240" alt=""><br>Heikin Ashi</a></td>
</tr>
<tr>
<td><a href="docs/chart-types.zh-CN.md#indicator-sma"><img src="docs/gallery/gallery-indicator-sma.zh.png" width="240" alt=""><br>简单移动平均 SMA</a></td>
<td><a href="docs/chart-types.zh-CN.md#indicator-ema"><img src="docs/gallery/gallery-indicator-ema.zh.png" width="240" alt=""><br>指数移动平均 EMA</a></td>
<td><a href="docs/chart-types.zh-CN.md#indicator-boll"><img src="docs/gallery/gallery-indicator-boll.zh.png" width="240" alt=""><br>布林带 Bollinger Bands</a></td>
</tr>
</table>

<details>
<summary>展开其余 20 个场景 · RSI、MACD、布局、绘图、脚本与模拟交易</summary>

钱包成交为合成样本，DEX 与永续合约使用历史快照，外汇与股票设置面板使用离线样本。

<table>
<tr>
<td><a href="docs/chart-types.zh-CN.md#indicator-rsi"><img src="docs/gallery/gallery-indicator-rsi.zh.png" width="240" alt=""><br>相对强弱 RSI</a></td>
<td><a href="docs/chart-types.zh-CN.md#indicator-macd"><img src="docs/gallery/gallery-indicator-macd.zh.png" width="240" alt=""><br>MACD</a></td>
<td><a href="docs/chart-types.zh-CN.md#indicator-vol"><img src="docs/gallery/gallery-indicator-vol.zh.png" width="240" alt=""><br>成交量 Volume + MA</a></td>
</tr>
<tr>
<td><a href="docs/chart-types.zh-CN.md#layouts"><img src="docs/gallery/gallery-layout-4.zh.png" width="240" alt=""><br>四窗格工作区</a></td>
<td><a href="docs/chart-types.zh-CN.md#layouts"><img src="docs/gallery/gallery-layout-3-left.zh.png" width="240" alt=""><br>一大两小窗格</a></td>
<td><a href="docs/chart-types.zh-CN.md#themes"><img src="docs/gallery/gallery-theme-light.zh.png" width="240" alt=""><br>浅色模式</a></td>
</tr>
<tr>
<td><a href="docs/chart-types.zh-CN.md#themes"><img src="docs/gallery/gallery-theme-dark.zh.png" width="240" alt=""><br>深色模式</a></td>
<td><a href="docs/chart-types.zh-CN.md#drawings"><img src="docs/gallery/gallery-drawing-trend.zh.png" width="240" alt=""><br>趋势线</a></td>
<td><a href="docs/chart-types.zh-CN.md#drawings"><img src="docs/gallery/gallery-drawing-fibonacci.zh.png" width="240" alt=""><br>斐波那契</a></td>
</tr>
<tr>
<td><a href="docs/chart-types.zh-CN.md#drawings"><img src="docs/gallery/gallery-drawing-rectangle.zh.png" width="240" alt=""><br>矩形</a></td>
<td><a href="docs/chart-types.zh-CN.md#gallery-scenes"><img src="docs/gallery/gallery-perpetual.zh.png" width="240" alt=""><br>BTC 永续（归档快照）</a></td>
<td><a href="docs/chart-types.zh-CN.md#gallery-scenes"><img src="docs/gallery/gallery-pine.zh.png" width="240" alt=""><br>均线脚本（Lumen Script）</a></td>
</tr>
<tr>
<td><a href="docs/chart-types.zh-CN.md#gallery-scenes"><img src="docs/gallery/gallery-wallet.zh.png" width="240" alt=""><br>钱包标记（合成交易样本）</a></td>
<td><a href="docs/chart-types.zh-CN.md#gallery-scenes"><img src="docs/gallery/gallery-crypto.zh.png" width="240" alt=""><br>加密工作区（录制行情）</a></td>
<td><a href="docs/chart-types.zh-CN.md#gallery-scenes"><img src="docs/gallery/gallery-dex.zh.png" width="240" alt=""><br>DEX 池（归档快照）</a></td>
</tr>
<tr>
<td><a href="docs/chart-types.zh-CN.md#providers"><img src="docs/gallery/gallery-providers-forex.zh.png" width="240" alt=""><br>外汇行情源设置</a></td>
<td><a href="docs/chart-types.zh-CN.md#providers"><img src="docs/gallery/gallery-providers-stock.zh.png" width="240" alt=""><br>股票行情源设置</a></td>
<td><a href="docs/chart-types.zh-CN.md#gallery-scenes"><img src="docs/gallery/gallery-mobile.zh.png" width="240" alt=""><br>移动视图</a></td>
</tr>
<tr>
<td><a href="docs/chart-types.zh-CN.md#gallery-scenes"><img src="docs/gallery/gallery-alerts.zh.png" width="240" alt=""><br>本地提醒</a></td>
<td><a href="docs/chart-types.zh-CN.md#gallery-scenes"><img src="docs/gallery/gallery-paper.zh.png" width="240" alt=""><br>模拟交易面板</a></td>
</tr>
</table>

</details>

<a id="quick-start"></a>

## 30 秒快速开始

**安装。** 在使用 Vite、webpack 等打包器的项目中安装，然后按下方嵌入示例从 `lumen-ohlcv/chart` 引入图表。想先看看效果，可以直接打开[在线演示](https://levyflux.github.io/lumen/)。

```sh
npm i lumen-ohlcv
```

<details>
<summary>用 Cursor、Codex 或 Claude Code 接入 Lumen 的提示词</summary>

> 用本项目的包管理器安装 npm 包 `lumen-ohlcv`。在 React 或 Vue 中，于我指定的组件里渲染 `lumen-ohlcv/react` 或 `lumen-ohlcv/vue` 的 `LumenChart`，传入 `data`、`title` 和显式的 `height`，`intervalMs` 等图表设置放在 `options` 里；否则从 `lumen-ohlcv/chart` 引入 `{ Chart }` 挂载，显式设置 `height`，`intervalMs` 与我的 K 线周期一致。把我的 OHLCV 数据转换为 `{time, open, high, low, close, volume}`，`time` 为整数 Unix 毫秒（UTC），按时间升序且不重复，再传给 `chart.setData(bars, symbol)`。调用其他图表方法前先等待 `chart.ready`。实时数据用 `chart.update(bar)` 替换最后一根或追加更新的一根。组件卸载时调用 `chart.destroy()`（`LumenChart` 会自动处理）。如果数据来自 Uniswap V2/V3 池子，不要自己转换 K 线，改用 `lumen-ohlcv/dex` 的 `evmPoolDatafeed({rpc, pool})` 作为图表的 `datafeed`。如果 K 线来自 HTTP 接口，用 `lumen-ohlcv/feeds` 的 `restDatafeed({symbol, priceScale, intervals, url})` 作为图表的 `datafeed`，实时更新用 `live: websocketDatafeed(...)` 或 `pollMs`。如果已有 TradingView Charting Library 的 datafeed，用 `lumen-ohlcv/datafeed-compat` 的 `fromChartingLibraryDatafeed` 包一层。只使用 https://github.com/levyflux/lumen/blob/main/docs/api.md 中记载的接口。运行项目的构建和测试，列出改动的文件；如有失败，报告具体步骤与错误。

想在开发时让 Claude 等 MCP 客户端操作图表，调用 `lumen-ohlcv/agent-connect` 的 `connectChartToMcp(chart)`，并参考 [`lumen-ohlcv-mcp` 配置方法](mcp/README.md)（英文）。

</details>

**打开工作区。** 在已构建的项目目录运行 `npm start`，打开[独立图表](http://127.0.0.1:4173/dist/index.html)或[录制行情演示](http://127.0.0.1:4173/examples/demo/)。刚克隆的项目请先[从源码构建](#build)。

**试试快速搜索。** 点击工具栏的放大镜，或在图表获得焦点后按 `⌘K` 或 `Ctrl+K`，输入 `EMA 50` 并回车即可叠加均线。在独立图表中搜索 `Orbit` 可定位示例成交。按 `Alt+Enter` 暂时收起或恢复副图。拖动独立图表底部的缩略图，可保持当前缩放比例回看行情。

**嵌入两根 K 线。** 将下面的 HTML 存在 `package.json` 同级目录，用同一预览服务打开。import map 让浏览器直接解析公开入口 `lumen-ohlcv/chart`；已能解析该包的打包器可直接使用同一条 import。样本为合成行情，时间为 UTC 毫秒。

```html
<div id="chart"></div>
<script type="importmap">
  {"imports":{"lumen-ohlcv/chart":"./lib/lumen.mjs"}}
</script>
<script type="module">
  import { Chart } from 'lumen-ohlcv/chart';

  const chart = new Chart(document.querySelector('#chart'), {
    height: 360, intervalMs: 60_000, initialPanes: []
  });
  chart.setData([
    {time: 1704067200000, open: 100, high: 104, low: 99,  close: 103, volume: 25},
    {time: 1704067260000, open: 103, high: 105, low: 101, close: 102, volume: 19}
  ], 'Sample / USD');
  await chart.ready;
</script>
```

<a id="build"></a>

## 构建与运行

准备 Node.js 22（22.4 或更新版本）、npm、Python 3，以及带 Cargo 和 rustup 的稳定版 Rust。构建会编译一个小型 Rust/WASM K 线聚合模块，并将独立页面、模块和 Worker 写入已忽略的 `dist/` 目录。

```sh
git clone https://github.com/levyflux/lumen.git
cd lumen
rustup target add wasm32-unknown-unknown
npm ci && npm run build && npm test && npm start
```

### 给 Cursor、Codex 或 Claude Code 的构建提示词

> 在本地克隆 https://github.com/levyflux/lumen 。检查 Node、Python、Cargo 和 Rust target；缺少 wasm32-unknown-unknown 时先用 rustup 安装。按上面的命令安装锁定依赖、构建并测试。启动预览，给我工作区地址和测试结果。不要引入新依赖或提交 `dist/`；如有失败，报告具体命令与错误。

## AI 工具接入与用 AI 操作图表

图表接受 JSON 命令，返回 `{ok:true,data}` 或 `{ok:false,error:{code,message,path}}`。无需模型账号。根据谁持有图表实例，选择对应的入口。

| 调用方 | 如何访问图表 |
|---|---|
| 页面 JavaScript | 对直接挂载的图表、`Chart` 或已连接的 `<lumen-chart>` 调用 `chart.exec(command)`。旧版 iframe SDK 有独立的数据接口。 |
| 另一个窗口 | 挂载时启用 `agentBridge: {id: 'agent-chart', origin: [location.origin], readOnly: true}`。向图表窗口发送包含 `type: 'lumen:agent'`、`chart: 'agent-chart'`、请求 `id` 和 `command` 的消息，指定精确目标源。用消息来源、源地址、图表 ID 和请求 ID 匹配回复。 |
| 本机 CLI | 运行 `npm run example:agent`，打开并保持[示例页面](http://127.0.0.1:4180/)。本机 HTTP/SSE 中继把 CLI 命令转给该页面。 |
| MCP 客户端（Claude Code、Claude Desktop、Cursor） | 在你的应用里调用 `lumen-ohlcv/agent-connect` 的 `connectChartToMcp(chart)`，再把 `npx -y lumen-ohlcv-mcp --allow-origin <你的应用地址>` 注册为 stdio MCP server。工具：`chart_list_commands`、`chart_get_state`、`chart_exec`、`chart_screenshot`。默认只读，加 `--allow-writes` 才允许修改，且每次修改仍要页面里的用户点 Allow 同意。[配置方法](mcp/README.md)（英文） |
| Playwright | 在 [Agent 示例页](http://127.0.0.1:4173/examples/agent/)等到 `window.demoReady` 完成，再调用 `page.evaluate(() => window.chart.exec({cmd:'getState'}))`。该示例显式公开了图表实例。[浏览器夹具](tools/agent-browser.mjs) |

<details>
<summary>通过 postMessage 读取示例图表</summary>

在示例页控制台运行下面的同源请求。桥接已在该页挂载时启用。

```js
const id = crypto.randomUUID();
function receive(event) {
  const reply = event.data;
  if (event.origin !== location.origin || event.source !== window ||
      reply?.type !== 'lumen:agent:result' || reply.chart !== 'agent-chart' || reply.id !== id) return;
  window.removeEventListener('message', receive);
  console.log(reply.result);
}
window.addEventListener('message', receive);
window.postMessage({type:'lumen:agent', chart:'agent-chart', id, command:{cmd:'getState'}}, location.origin);
```

</details>

只读检查可用 `LUMEN_AGENT_READ_ONLY=1 npm run example:agent` 启动中继。打开示例页后，在另一个终端运行：

```sh
node examples/agent/cli.mjs '{"cmd":"listCommands"}'
node examples/agent/cli.mjs '{"cmd":"getState"}'
```

### 在录制行情上试三组命令

以默认可写模式打开 Agent 示例页。先在页面控制台运行下面的辅助函数，再任选一组命令。接入自己的 K 线时，使用前面嵌入示例里的 `setData`。

```js
await window.demoReady;
async function run(command) {
  const result = await window.chart.exec(command);
  if (!result.ok) throw Error([result.error.code, result.error.path, result.error.message].join(' '));
  return result.data;
}
```

**1. 添加 EMA，查看当前实例，再移除该实例。**

```js
const ema = await run({cmd:'addIndicator', id:'EMA', params:{period:20}});
console.table((await run({cmd:'getState'})).indicators);
await run({cmd:'removeIndicator', key:ema.key});
```

**2. 标出最新价，再在上方 1% 设置本地价格提醒。**

```js
const state = await run({cmd:'getState'});
if (state.lastPrice === null || state.range.to === null) throw Error('No bars');
await run({cmd:'drawLine', kind:'horizontal', points:[[state.range.to, state.lastPrice]]});
await run({cmd:'setAlert', price:state.lastPrice * 1.01, condition:'up'});
```

**3. 导出图表画布，并查看均线交叉策略的模拟结果。**

```js
const png = await run({cmd:'screenshot', type:'image/png'});
const result = await run({cmd:'backtest', strategy:'EMA_CROSS', params:{fast:3, slow:8}});
const link = document.createElement('a');
link.href = png;
link.download = 'chart.png';
link.click();
console.table(result.stats);
```

<details>
<summary>完整命令清单 · 46 个命令的参数和返回值</summary>

`?` 表示可选字段，时间为 UTC 毫秒。`data` 为成功结果中的载荷。布局命令需要挂载布局宿主。`setTimeframe` 的公开类型支持 1m、5m、15m、1h、4h、1d；运行时 schema 另接受 1s，实际可用周期由行情源或宿主决定。

| 命令 | 参数 | 返回 |
|---|---|---|
| `listCommands` | — | JSON Schema 映射，含只读标记 |
| `getState` | — | 品种、周期、最新价、范围、指标、绘图和提醒 |
| `setTimeframe` | `interval` | 行情源或宿主切换到支持周期后的状态 |
| `setRange` | `bars, end? / from, to` | 可见范围 |
| `scrollToTime` | `time` | 最接近给定时间的可见范围 |
| `addIndicator` | `id, params?` | {key} |
| `updateIndicator` | `key, params` | 指标实例列表 |
| `removeIndicator` | `key` | {removed} |
| `drawLine` | `kind, points, color?, style?` | {index, row} · 水平线一个锚点；趋势线、射线、矩形两个 |
| `removeDrawing` | `index` | {removed} |
| `placePosition` | `side, time, endTime, entry, tp, sl, account?, risk?` | 风险收益绘图的 {index, row} |
| `setAlert` | `price, condition?` | 价格提醒 |
| `removeAlert` | `id` | {removed} |
| `alerts.create` | `price, options, condition?` | 高级价格提醒 |
| `alerts.configure` | `id, options` | 提醒选项 |
| `alerts.export` | `includeSecrets?` | JSON 字符串；默认省略敏感信息 |
| `alerts.import` | `json, mode?` | 价格提醒列表 |
| `setAppearance` | `appearance` | 已应用的外观选项 |
| `setTheme` | `theme` | {theme} |
| `screenshot` | `type?, quality?` | 画布图像 data URL |
| `replayStart` | `time` | 回放状态 |
| `replayStep` | — | 前进一根后的回放状态 |
| `replayPlay` | `speed?` | 回放状态 |
| `replayPause` | — | 暂停后的回放状态 |
| `replayStop` | — | 停止后的回放状态 |
| `backtest` | `strategy?, params?, fees?, slippage?, initialCapital?, size?, periodsPerYear?` | 成交、权益、统计和模型假设 |
| `sweep` | `grid + backtest 的可选参数` | 参数组合与各组统计 |
| `script.analyze` | `source` | 分析结果与诊断 |
| `script.add` | `source, inputs?` | {key} |
| `script.list` | — | 已保存脚本与状态 |
| `script.remove` | `key` | {removed} |
| `script.backtest` | `key` | 已保存策略的回测结果 |
| `script.alerts.list` | — | 脚本提醒设置与状态 |
| `script.alerts.set` | `key, condition, enabled, mode?` | 更新后的条件设置 |
| `paper.state` | — | 模拟账户状态 |
| `paper.place` | `order` | 模拟单 |
| `paper.modify` | `id, price` | 修改后的模拟单 |
| `paper.cancel` | `id` | 已取消的模拟单 |
| `paper.close` | `quantity?` | 模拟平仓成交；无持仓且全部平仓时为 null |
| `paper.undo` | — | 撤销后的账户状态 |
| `paper.reset` | `initialBalance?` | 重置后的账户状态 |
| `watchlist.export` | `format?` | 自选列表文本（JSON、CSV 或 TXT） |
| `watchlist.import` | `source, format?, mode?` | 条目、重复数和未知品种 |
| `layout.export` | — | 布局 JSON 字符串 |
| `layout.import` | `source, mode?` | 导入后的布局状态 |
| `layout.set` | `preset` | 切换后的布局状态 |

[AgentCommand / AgentResult](types/lumen.d.ts) · [JSON Schema & dispatcher](src/agent-commands.mjs)

</details>

桥接只接受与发送方精确匹配的 HTTP(S) 源。只读模式同时约束本地 exec 与桥接请求；每条命令是否可读可查 schema 的 `x-lumen-readOnly`。可读内容包括图表数据和截图，导出提醒时保持 `includeSecrets` 关闭。中继信任本机进程。命令按数据校验；脚本由受限的 Lumen Script 解析器处理，模拟单只进入模拟账户。[桥接协议及限制](docs/agents.md) · [中继与 CLI 示例](examples/agent/README.md)

### 给图表 Agent 的系统提示词

> 只通过指定 Lumen 图表的 JSON 命令接口操作。先调用 listCommands 获取 schema 和只读标记，再用 getState 确认品种、时间范围和指标实例键。只使用该图表列出的命令；只读会话只调用标记为只读的命令。依次执行用户请求的更改，每次检查 ok，再次读取状态后报告结果。校验失败时返回具体路径。保护凭据，将回测和模拟成交明确标为模拟结果。

<a id="performance"></a>

## 性能对比

**整段历史放在浏览器里复盘，要等多久、占多少内存？** 在 Apple M4 Max 上用无头 Chromium 测试，图表尺寸为 1440 × 900。三款库各用 512 根 K 线预热，再整批载入同一组模拟分钟行情，初始显示 160 根 K 线和成交量。耗时与内存均取三轮中位数。

| 预热后实测 | Lumen rc.52¹ | TradingView Lightweight Charts 5.3.0 | TradingView Advanced Charts 33.1.0 |
|---|---:|---:|---:|
| 载入 1 万根（ms） | 22.0 | 30.4 | 33.3 |
| 载入 10 万根（ms） | 18.7 | 97.0 | 33.0 |
| 载入 100 万根（ms） | 32.3 | 1,028.1 | 57.7 |
| 100 万根，首次跳至起点（ms） | 33.1 | 33.6 | 3,099.6 |
| 100 万根，跳回最新（ms） | 33.4 | 33.7 | 33.3 |
| 100 万根，平移缩放单步 p95（ms） | 34.2 | 34.1 | 34.0 |
| 100 万根，额外保留内存（MB） | 48.2 | 835.9 | 1,052.9 |
| 预热后脚本体积（gzip 字节） | 112,809 | 62,491 | 1,126,233 |

**Lumen 在这次测试中载入最快，占用的额外内存最少。** 首次跳到历史起点时，Lumen 和 Lightweight Charts 都在 34 ms 内完成，Advanced Charts 用了约 3.1 秒。回到最新一段时三者都在 34 ms 内。局部平移和缩放的耗时接近，Lightweight Charts 加载的脚本体积最小。

¹ Lumen 测试使用本地 rc.52 开发构建。计时含两次动画帧回调，不含首次下载。内存为垃圾回收后 JS 堆及缓冲区的增量。Advanced Charts [通常按需取数](https://www.tradingview.com/charting-library-docs/latest/connecting_data/datafeed-api/required-methods/)，这里一次返回整段历史。结果仅适用于整批载入，不能推算 TradingView 官网或分页行情的速度。

[方法与限制](docs/performance.md#three-library-history-benchmark) · [27 次原始记录](docs/perf/history.json) · [复测命令](benchmarks/README.md#three-library-history-benchmark)

<details>
<summary>历史冷启动测试 · Lumen rc.48 与 TradingView Lightweight Charts 5.3.0</summary>

旧测试使用成交量和两条均线，测量从冷启动到首绘的耗时。载入 1 万、10 万、100 万根时，Lumen 默认配置分别为 11、12、16 ms，Lightweight Charts 分别为 59、238、2,528 ms。1 万根时 Lightweight Charts 平移缩放 p95 更低。两组测试的计时方式不同。[历史测试方法及完整结果](docs/performance.md#rc48-desktop-comparison)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/perf/perf-comparison.dark.svg">
  <img src="docs/perf/perf-comparison.light.svg" alt="rc.48 归档对比的首绘、内存、gzip 字节与平移缩放 p95">
</picture>

</details>

<a id="docs"></a>

## 文档导航

| 目标 | 文档 |
| --- | --- |
| 接入自己的 K 线或行情源 | [第一个图表](docs/getting-started.md) · [接入自己的后端](docs/own-backend.md) · [行情接口](docs/datafeed.md) · [复用已有的 Charting Library datafeed](docs/migrate-datafeed.md) · [用链上 Swap 生成 K 线](docs/onchain-swaps.md) |
| 添加指标、绘图工具和画布图层 | [指标目录](docs/indicators.md) · [绘图](docs/drawings.md) · [插件](docs/plugins.md) |
| 查看钱包事件与净流量 | [钱包流与样本来源](docs/wallet-flow.md) |
| 构建多窗格联动工作区 | [布局](docs/layouts.md) · [图表设置](docs/settings.md) |
| 回放、回测或模拟交易 | [回放](docs/replay.md) · [回测](docs/backtest.md) · [模拟交易](docs/paper-trading.md) |
| 导入脚本、行情文件或配置服务商 | [Pine Script® 语法兼容范围](docs/pine-compat.md) · [行情源配置](docs/market-providers.md) |

## 使用限制与语言

Lumen Script 对 Pine Script® 语法子集的 56 个原创样例中，51 个通过、2 个近似运行、3 个不支持。提醒依赖页面保持打开并收到行情，模拟交易不会向券商下单。实时覆盖取决于宿主行情源与用户权限。[脚本兼容范围](docs/pine-compat.md) · [提醒条件](docs/alerts.md)

图表设置支持即时切换中文和英文。品种名、用户注释与行情源的诊断信息保留原文。[工作区语言](docs/i18n.zh-CN.md)

[所有示例与联网条件](docs/getting-started.md#example-directory) · [API](docs/api.md) · [触屏操作](docs/mobile.md) · [贡献指南](CONTRIBUTING.md) · [安全报告](SECURITY.md) · [MIT 许可证](LICENSE)

<sub>TradingView、Lightweight Charts 与 Pine Script 是 TradingView, Inc. 的商标。Lumen 是独立项目，与 TradingView 无隶属或背书关系。</sub>

[ci-badge]: https://github.com/levyflux/lumen/actions/workflows/check.yml/badge.svg
[ci-run]: https://github.com/levyflux/lumen/actions/workflows/check.yml
