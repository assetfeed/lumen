// Daily mention counts as event dots on 1D candles. Days are UTC; a spike is a day far above its recent median.
export const DAY=86400000;
const dayStart=time=>time-((time%DAY)+DAY)%DAY,dayOf=date=>/^\d{4}-\d{2}-\d{2}$/.test(date)?Date.parse(date+'T00:00:00Z'):NaN;
const median=values=>{const s=[...values].sort((a,b)=>a-b),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;};
// series: [{date:'YYYY-MM-DD',value:number|null}]. A null or missing day is unknown, never zero.
export function findSpikes(series,{window=14,minHistory=7,factor=3,minCount=20}={}){
 const byTime=new Map();
 for(const {date,value} of series){const time=dayOf(date);if(Number.isFinite(time)&&Number.isFinite(value))byTime.set(time,value);}
 const spikes=[];
 for(const [time,value] of [...byTime].sort((a,b)=>a[0]-b[0])){
  const before=[];for(let i=1;i<=window;i++){const v=byTime.get(time-i*DAY);if(v!==undefined)before.push(v);}
  if(before.length<minHistory)continue;
  const baseline=median(before);
  if(value>=minCount&&value>=factor*baseline)spikes.push({date:new Date(time).toISOString().slice(0,10),time,value,baseline,ratio:baseline?value/baseline:Infinity});
 }
 return spikes;
}
// Each spike goes on the candle with the same UTC date, at that candle's high. Spikes without a candle are skipped.
export function spikeMarkers(series,candles,rules){
 const high=new Map(candles.map(c=>[dayStart(c.time),c.high]));
 return findSpikes(series,rules).filter(s=>high.has(s.time)).map(s=>({time:s.time,price:high.get(s.time),label:String(s.value),color:'accent',size:9}));
}
export function mentionSpikes({series,candles,...rules}){
 const markers=spikeMarkers(series,candles,rules);
 return {id:'mention-spikes',setup(api){
  let release=null,live=true;
  // Dots only make sense on 1D candles. Every paint reports the interval, so this also covers the first paint.
  const apply=ms=>{if(!live)return;if(ms===DAY&&!release)release=api.addMarkers(markers);else if(ms!==DAY&&release){release();release=null;}};
  api.addOverlay({draw(ctx,view){const ms=view.intervalMs;queueMicrotask(()=>apply(ms));return [];}});
  return ()=>{live=false;release?.();};
 }};
}
