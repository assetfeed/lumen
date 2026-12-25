// Opt-in live daily mention counts from the AssetFeed API. The key is passed in by the caller and is never stored.
// Codes the API sends with HTTP 429 when the key has nothing left, as opposed to being asked too often.
const SPENT=['credits_exhausted','insufficient_credits','member_limit_reached'];
const text=(status,body)=>{
 const code=body?.error?.code,detail=typeof body?.error?.message==='string'?body.error.message:'';
 if(status===401)return 'The key was not accepted. Check it and press Load again.';
 if(code==='tier_restricted'){const limit=/\b(\d+) days\b/.exec(detail)?.[1];return limit?'This key allows up to '+limit+' days. Choose fewer days.':'This key does not allow that many days. Choose fewer days.';}
 if(status===403)return 'The API refused this key. Check your account.';
 if(status===422)return 'Unknown coin.';
 if(status===429)return SPENT.includes(code)?'This key has no requests left for now. Try again later or check your account.':'Too many requests. Wait a while and try again.';
 return 'Request failed (HTTP '+status+').';
};
// Empty when some day can have enough earlier counts. Otherwise says what to change: the largest window these days can fill.
export function compareHint(series,{minHistory},{more=true}={}){
 const known=series.filter(r=>Number.isFinite(r.value)).length;
 if(known>minHistory)return '';
 const window=2*(known-1);
 if(window<4)return 'Too few days to compare. '+(more?'Choose more days.':'Try another coin.');
 return 'Too few days to compare. Set Window to '+window+' or less'+(more?', or choose more days.':'.');
}
// The same rule as the fixture demo, whatever Days is: a day needs earlier counts for half of the window.
export const liveRules=({window,factor})=>({window,factor,minHistory:Math.ceil(window/2)});
// Returns complete UTC days only: the current UTC day is still open and is dropped. The last day is read from the dates, not from the row position.
export async function fetchMentions({key,coin='BTC',days=30,fetch:request=globalThis.fetch,now=Date.now(),base='https://api.assetfeed.com'}){
 if(typeof key!=='string'||!key.trim())throw TypeError('Enter a key.');
 const query=new URLSearchParams({class:'crypto',identifier:String(coin).trim(),kind:'mentions',days:String(days)});
 let response;
 try{response=await request(base+'/api/v2/get_chart_data?'+query,{headers:{'X-Api-Token':key.trim()}});}
 catch{throw Error('Could not reach the API.');}
 const body=await response.json().catch(()=>null);
 if(!response.ok||body?.success!==true||!Array.isArray(body.data?.series))throw Object.assign(Error(text(response.status,body)),{tooManyDays:body?.error?.code==='tier_restricted'});
 const today=new Date(now).toISOString().slice(0,10);
 const series=body.data.series.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r?.date)&&r.date<today).sort((a,b)=>a.date<b.date?-1:1);
 return {series,asset:body.data.asset,lastDay:series.at(-1)?.date??null,days:series.length};
}
// A key that refuses the number of days is asked once more, for 7. `steppedFrom` is the refused number, or null.
export async function loadMentions({days=30,...options}){
 try{return {...await fetchMentions({...options,days}),asked:days,steppedFrom:null};}
 catch(error){
  if(!error.tooManyDays||days<=7)throw error;
  return {...await fetchMentions({...options,days:7}),asked:7,steppedFrom:days};
 }
}
// After a step down, the hint does not suggest more days: the key has just refused them.
export function statusLine({asset,series,days,lastDay,steppedFrom},spikes,rules){
 const first=series[0]?.date,hint=compareHint(series,rules,{more:!steppedFrom});
 return (steppedFrom?'This key does not allow '+steppedFrom+' days, so 7 days were loaded. ':'')+asset.name+': '+days+' complete days'+(first?' ('+first+' to '+lastDay+' UTC)':'')+', '+spikes+' spike '+(spikes===1?'day':'days')+'.'+(hint&&' '+hint);
}
