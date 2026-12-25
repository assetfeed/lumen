// Opt-in live daily mention counts from the AssetFeed API. The key is passed in by the caller and is never stored.
const text=(status,body)=>{
 const detail=typeof body?.error?.message==='string'?body.error.message:'';
 if(status===401)return 'The key was not accepted.';
 if(status===403){const limit=/\b(\d+) days\b/.exec(detail)?.[1];return limit?'This key allows up to '+limit+' days. Choose fewer days.':'This key does not allow that many days. Choose fewer days.';}
 if(status===422)return 'Unknown coin.';
 if(status===429)return 'Request limit reached. Try again later.';
 return 'Request failed (HTTP '+status+').';
};
// A short history (7 days by default, fewer once the open day is dropped) cannot fill half of the window,
// so a day then needs 3 earlier counts. With more days than the window it needs half of the window.
export const liveRules=({window,factor,days})=>({window,factor,minHistory:days<=window?Math.min(3,window):Math.ceil(window/2)});
// Returns complete UTC days only: the current UTC day is still open and is dropped. The last day is read from the dates, not from the row position.
export async function fetchMentions({key,coin='BTC',days=7,fetch:request=globalThis.fetch,now=Date.now(),base='https://api.assetfeed.com'}){
 if(typeof key!=='string'||!key.trim())throw TypeError('Enter a key.');
 const query=new URLSearchParams({class:'crypto',identifier:String(coin).trim(),kind:'mentions',days:String(days)});
 let response;
 try{response=await request(base+'/api/v2/get_chart_data?'+query,{headers:{'X-Api-Token':key.trim()}});}
 catch{throw Error('Could not reach the API.');}
 const body=await response.json().catch(()=>null);
 if(!response.ok||body?.success!==true||!Array.isArray(body.data?.series))throw Error(text(response.status,body));
 const today=new Date(now).toISOString().slice(0,10);
 const series=body.data.series.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r?.date)&&r.date<today).sort((a,b)=>a.date<b.date?-1:1);
 return {series,asset:body.data.asset,lastDay:series.at(-1)?.date??null,days:series.length};
}
