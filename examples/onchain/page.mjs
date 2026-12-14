import {Chart} from '../../lib/lumen.mjs';
import {evmPoolDatafeed, jsonRpc} from '../../lib/dex.mjs';

// Public Ethereum pools the repository already uses in its tests and examples.
const PRESETS = [
  {label: 'Uniswap V3 · USDC/WETH 0.05%', pool: '0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640', rpc: 'https://ethereum-rpc.publicnode.com'},
  {label: 'Uniswap V2 · USDC/WETH', pool: '0xb4e16d0168e52d35cacd2c6185b44281ec28c9dc', rpc: 'https://ethereum-rpc.publicnode.com'}
];
// Transaction links for chains whose explorer is known; other chains show trades without a link.
const EXPLORERS = {1: 'https://etherscan.io/tx/'};

const $ = id => document.getElementById(id);
const status = (text, error = false) => { $('status').textContent = text; $('status').classList.toggle('error', error); };
let chart, run = 0;

// Public endpoints drop the odd connection; retry a network failure once.
const retrying = url => {
  const call = jsonRpc(url);
  return (method, params) => call(method, params).catch(error => error instanceof TypeError ? call(method, params) : Promise.reject(error));
};

async function load(pool, rpc) {
  const mine = ++run, started = performance.now();
  $('pool').value = pool; $('rpc').value = rpc;
  history.replaceState(null, '', '?' + new URLSearchParams({pool, rpc}));
  chart?.destroy(); chart = undefined;
  $('form').querySelector('button').disabled = true;
  status('Reading the pool…');
  try {
    const call = retrying(rpc), chainId = parseInt(await call('eth_chainId', []), 16);
    const explorer = EXPLORERS[chainId];
    // Public endpoints commonly cap eth_getLogs at 50–100 blocks; 50 keeps the demo within that.
    // Dust swaps have rounded prices; skip those whose price can be more than 0.1% off.
    const datafeed = await evmPoolDatafeed({rpc: call, pool, blockRange: 50, maxPriceError: 0.001, trades: true, txUrl: explorer && (tx => explorer + tx)});
    if (mine !== run) return;
    const {version, tokens} = datafeed.pool;
    $('title').textContent = datafeed.info().symbol;
    $('venue').textContent = 'Uniswap ' + version.toUpperCase() + ' · chain ' + chainId + ' · ' + pool + ' · ' + tokens.map(t => t.symbol + ' (' + t.decimals + ' decimals)').join(', ');
    status('Loading swaps…');
    chart = new Chart($('chart'), {height: '100%', datafeed, interval: '1m', initialPanes: [], walletFlow: {enabled: true}});
    await chart.ready;
    if (mine !== run) return;
    const state = (await chart.exec({cmd: 'getState'})).data;
    status(state.range.count + ' one-minute candles from on-chain swaps in ' + ((performance.now() - started) / 1000).toFixed(1) + ' s. Live: new blocks are polled every 4 s.');
  } catch (error) {
    if (mine !== run) return;
    status('Could not load this pool: ' + error.message + '. Check the address, that the RPC serves this chain and allows browser requests, and its eth_getLogs limits.', true);
  } finally {
    if (mine === run) $('form').querySelector('button').disabled = false;
  }
}

for (const preset of PRESETS) {
  const button = document.createElement('button');
  button.type = 'button'; button.textContent = preset.label;
  button.onclick = () => load(preset.pool, preset.rpc);
  $('presets').append(button);
}
$('form').onsubmit = event => { event.preventDefault(); load($('pool').value.trim(), $('rpc').value.trim()); };
const params = new URLSearchParams(location.search);
const pool = params.get('pool'), rpc = params.get('rpc');
load(/^0x[0-9a-fA-F]{40}$/.test(pool) ? pool : PRESETS[0].pool, /^https:\/\//.test(rpc) ? rpc : PRESETS[0].rpc);
