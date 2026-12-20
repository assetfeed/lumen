import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createPluginHost} from '../src/plugins.mjs';
import {parseCSV} from '../examples/plugins/csv-feed.mjs';
import {DAY,findSpikes,mentionSpikes,spikeMarkers} from '../examples/plugins/mention-spikes.mjs';
const read=name=>readFile(new URL('../examples/plugins/'+name,import.meta.url),'utf8');
const days=(start,values)=>values.map((value,i)=>({date:new Date(Date.parse(start)+i*DAY).toISOString().slice(0,10),value}));
const quiet=Array.from({length:14},(_,i)=>40+i%3);
test('a day far above the recent median is a spike; ordinary and busy days are not',()=>{
 const series=days('2026-01-01',[...quiet,45,130,60,200]);
 const spikes=findSpikes(series);
 assert.deepEqual(spikes.map(s=>s.date),['2026-01-16','2026-01-18']);
 assert.equal(spikes[0].value,130);assert.equal(spikes[0].baseline,41);assert.ok(spikes[0].ratio>3);
});
test('missing and null days are unknown, not zero, and short history gives no spikes',()=>{
 assert.deepEqual(findSpikes(days('2026-01-01',[...quiet.slice(0,6),500])),[]);
 const gaps=days('2026-01-01',[...quiet.map((v,i)=>i%2?null:v),150]);
 assert.deepEqual(findSpikes(gaps).map(s=>s.value),[150]);
 assert.deepEqual(findSpikes(days('2026-01-01',[...quiet,null])),[]);
 assert.deepEqual(findSpikes([{date:'bad',value:1},{date:'2026-01-01',value:'x'}]),[]);
 const tiny=days('2026-01-01',[...Array(14).fill(3),12]);assert.deepEqual(findSpikes(tiny),[],'a small count never counts as a spike');assert.deepEqual(findSpikes(tiny,{minCount:10}).map(s=>s.value),[12]);
});
test('each spike is matched by UTC date to the 1D candle and placed at its high',()=>{
 const series=days('2026-01-01',[...quiet,130,41,45]);
 const candles=[{time:Date.UTC(2026,0,15),high:12.5},{time:Date.UTC(2026,0,16),high:13},{time:Date.UTC(2026,0,17),high:14}].map(c=>({...c,open:1,low:1,close:1,volume:1}));
 const markers=spikeMarkers(series,candles);
 assert.deepEqual(markers.map(m=>[m.time,m.price,m.label]),[[Date.UTC(2026,0,15),12.5,'130']]);
 const shifted=candles.map(c=>({...c,time:c.time+3600000}));
 assert.equal(spikeMarkers(series,shifted).length,1,'an offset inside the UTC day still maps to that day');
});
test('plugin draws dots on 1D only and removes them on intraday intervals and disposal',async()=>{
 const series=days('2026-01-01',[...quiet,130]),candles=[{time:Date.UTC(2026,0,15),open:1,high:13,low:1,close:1,volume:1}];
 let shown=0,layer;const calls=[];
 const host=createPluginHost({addOverlay:spec=>{if(spec.markers){shown++;calls.push(spec.markers.length);return ()=>{shown--;};}layer=spec;return ()=>{};},addToolbarButton:()=>()=>{},on:()=>()=>{}});
 const item=host.use(mentionSpikes({series,candles}));
 const paint=async ms=>{assert.deepEqual(layer.draw({},{intervalMs:ms}),[]);await Promise.resolve();};
 assert.equal(shown,0);
 await paint(DAY);assert.equal(shown,1);await paint(DAY);assert.equal(shown,1);
 await paint(3600000);assert.equal(shown,0);await paint(DAY);assert.equal(shown,1);assert.deepEqual(calls,[1,1]);
 layer.draw({},{intervalMs:DAY});item.dispose();await Promise.resolve();assert.equal(shown,0);
 host.destroy();
});
test('the offline fixture has an ordinary day and spike days that all match a candle',async()=>{
 const {synthetic,series}=JSON.parse(await read('mention-spikes-sample.json')),candles=parseCSV(await read('mention-spikes-1d.csv'));
 assert.equal(synthetic,true);assert.equal(series.length,candles.length);
 assert.ok(candles.every(c=>c.time%DAY===0));
 assert.deepEqual(series.map(s=>s.date),candles.map(c=>new Date(c.time).toISOString().slice(0,10)));
 const spikes=findSpikes(series);assert.equal(spikes.length,2);
 const markers=spikeMarkers(series,candles);assert.equal(markers.length,2);
 const busy=series.find(s=>s.date==='2026-10-20');assert.ok(busy.value>series[0].value&&!spikes.some(s=>s.date===busy.date),'a busy day below the threshold stays plain');
 assert.ok(parseCSV(await read('mention-spikes-1h.csv')).every(c=>c.time%3600000===0));
});
