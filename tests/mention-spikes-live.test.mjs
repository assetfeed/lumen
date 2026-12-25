import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchMentions,loadMentions,statusLine,liveRules,compareHint} from '../examples/plugins/mention-spikes-live.mjs';
import {findSpikes} from '../examples/plugins/mention-spikes.mjs';
const now=Date.UTC(2026,0,10,15,30),key='synthetic-test-key';
const reply=(status,body)=>({ok:status>=200&&status<300,status,json:async()=>body});
const ok=series=>reply(200,{success:true,data:{asset:{class:'crypto',identifier:'bitcoin',name:'Bitcoin'},kind:'mentions',unit:'mentions per day',days:7,series},meta:null});
function recorder(response){const calls=[];const fetch=async(url,init)=>{calls.push({url,init});return typeof response==='function'?response():response;};return {fetch,calls};}
test('request uses the crypto mentions endpoint and sends the key only as a header',async()=>{
 const {fetch,calls}=recorder(ok([{date:'2026-01-08',value:10}]));
 await fetchMentions({key:' '+key+' ',coin:' btc ',days:30,fetch,now});
 const url=new URL(calls[0].url);
 assert.equal(url.origin+url.pathname,'https://api.assetfeed.com/api/v2/get_chart_data');
 assert.deepEqual(Object.fromEntries(url.searchParams),{class:'crypto',identifier:'btc',kind:'mentions',days:'30'});
 assert.deepEqual(calls[0].init.headers,{'X-Api-Token':key});
 assert.ok(!calls[0].url.includes(key));
});
test('the open UTC day is dropped and the last day comes from the dates, not the row order',async()=>{
 const {fetch}=recorder(ok([{date:'2026-01-10',value:5},{date:'2026-01-07',value:70},{date:'2026-01-05',value:50},{date:'2026-01-06',value:60}]));
 const result=await fetchMentions({key,fetch,now});
 assert.deepEqual(result.series.map(r=>r.date),['2026-01-05','2026-01-06','2026-01-07']);
 assert.equal(result.lastDay,'2026-01-07');assert.equal(result.days,3);assert.equal(result.asset.name,'Bitcoin');
 const none=await fetchMentions({key,fetch:recorder(ok([{date:'2026-01-10',value:5}])).fetch,now});
 assert.deepEqual([none.series,none.lastDay],[[],null]);
});
test('null values are kept as unknown days',async()=>{
 const {fetch}=recorder(ok([{date:'2026-01-08',value:null},{date:'2026-01-09',value:12}]));
 assert.deepEqual((await fetchMentions({key,fetch,now})).series,[{date:'2026-01-08',value:null},{date:'2026-01-09',value:12}]);
});
test('errors give short plain messages that never include the key',async()=>{
 const messages={};
 for(const [status,body] of [[401,{success:false,error:{message:'bad '+key}}],[403,{success:false,error:{code:'tier_restricted',message:'This key includes up to 90 days of history; you asked for 365.'}}],[403,{success:false,error:{code:'tier_restricted',message:'No.'}}],[422,{success:false}],[429,{success:false}],[500,null]]){
  const {fetch}=recorder(reply(status,body));
  const error=await fetchMentions({key,fetch,now}).then(()=>null,e=>e);
  assert.ok(error,'status '+status);assert.ok(!error.message.includes(key));(messages[status]??=[]).push(error.message);
 }
 assert.equal(messages[401][0],'The key was not accepted. Check it and press Load again.');
 assert.deepEqual(messages[403],['This key allows up to 90 days. Choose fewer days.','This key does not allow that many days. Choose fewer days.']);
 assert.equal(messages[422][0],'Unknown coin.');assert.match(messages[429][0],/Too many requests/);assert.match(messages[500][0],/HTTP 500/);
 await assert.rejects(fetchMentions({key,fetch:async()=>{throw TypeError('network '+key);},now}),e=>e.message==='Could not reach the API.');
 await assert.rejects(fetchMentions({key:'  ',fetch:async()=>assert.fail('no request without a key'),now}),/Enter a key/);
 await assert.rejects(fetchMentions({key,fetch:recorder(reply(200,{success:true,data:{}})).fetch,now}),/HTTP 200/);
});
test('7 days ending the day before yesterday are too few for the default window, so nothing is marked',async()=>{
 const days=['2026-01-02','2026-01-03','2026-01-04','2026-01-05','2026-01-06','2026-01-07','2026-01-08'];
 const {fetch,calls}=recorder(ok(days.map((date,i)=>({date,value:i===6?120:30}))));
 const result=await fetchMentions({key,days:7,fetch,now});
 assert.equal(new URL(calls[0].url).searchParams.get('days'),'7');
 assert.equal(result.lastDay,'2026-01-08');
 const spikes=findSpikes(result.series,liveRules({window:14,factor:3}));
 assert.deepEqual(spikes,[]);
 assert.equal(compareHint(result.series,liveRules({window:14,factor:3})),'Too few days to compare. Set Window to 12 or less, or choose more days.');
 // With the window the hint names, the same 7 days give a result under the same rule.
 const smaller=liveRules({window:12,factor:3});
 assert.equal(compareHint(result.series,smaller),'');
 assert.deepEqual(findSpikes(result.series,smaller).map(s=>[s.date,s.value,s.baseline]),[['2026-01-08',120,30]]);
 assert.equal(compareHint(result.series.slice(0,2),smaller),'Too few days to compare. Choose more days.');
});
test('the rule is that of the fixture demo, however many days were loaded',async()=>{
 assert.equal(liveRules({window:14,factor:3}).minHistory,7);
 const series=Array.from({length:30},(_,i)=>({date:new Date(Date.UTC(2025,11,10+i)).toISOString().slice(0,10),value:i===4?120:30}));
 for(const loaded of [7,14,30])assert.deepEqual(findSpikes(series.slice(0,loaded),liveRules({window:14,factor:3})),[],loaded+' days');
 const {fetch,calls}=recorder(ok(series.map((r,i)=>({date:r.date,value:i===20?120:30}))));
 const result=await fetchMentions({key,fetch,now});
 assert.equal(new URL(calls[0].url).searchParams.get('days'),'30');
 assert.deepEqual(findSpikes(result.series,liveRules({window:14,factor:3})).map(s=>s.date),['2025-12-30']);
});

test('Days offers 30 and selects it by default',()=>{
 const html=readFileSync(new URL('../examples/plugins/mention-spikes-live.html',import.meta.url),'utf8');
 assert.match(html,/<option selected>30<\/option>/);
});

test('a key with nothing left, too many requests and a refused key each get their own message',async()=>{
 const message=async(status,body)=>fetchMentions({key,fetch:recorder(reply(status,body)).fetch,now}).then(()=>null,e=>e.message);
 const error=code=>({success:false,error:{code,message:'server text'}});
 for(const code of ['credits_exhausted','insufficient_credits','member_limit_reached'])
  assert.equal(await message(429,error(code)),'This key has no requests left for now. Try again later or check your account.',code);
 for(const code of ['rate_limited','too_many_invalid_keys'])
  assert.equal(await message(429,error(code)),'Too many requests. Wait a while and try again.',code);
 assert.equal(await message(401,error('invalid_api_key')),'The key was not accepted. Check it and press Load again.');
 assert.equal(await message(403,{error:'account_blocked'}),'The API refused this key. Check your account.');
});

const refused=()=>reply(403,{success:false,error:{code:'tier_restricted',message:'This key includes up to 7 days of history; you asked for 30.'}});
const week=()=>ok(['2026-01-02','2026-01-03','2026-01-04','2026-01-05','2026-01-06','2026-01-07','2026-01-08'].map((date,i)=>({date,value:i===6?120:30})));
const sequence=(...replies)=>{const calls=[];const fetch=async url=>{calls.push(new URL(url).searchParams.get('days'));return replies[calls.length-1]();};return {fetch,calls};};
test('a key that refuses 30 days is asked for 7, and the page says so and what helps',async()=>{
 const {fetch,calls}=sequence(refused,week);
 const result=await loadMentions({key,days:30,fetch,now});
 assert.deepEqual(calls,['30','7']);
 assert.deepEqual([result.asked,result.steppedFrom],[7,30]);
 const rules=liveRules({window:14,factor:3});
 assert.equal(statusLine(result,findSpikes(result.series,rules).length,rules),'This key does not allow 30 days, so 7 days were loaded. Bitcoin: 7 complete days (2026-01-02 to 2026-01-08 UTC), 0 spike days. Too few days to compare. Set Window to 12 or less.');
 const smaller=liveRules({window:12,factor:3});
 assert.match(statusLine(result,findSpikes(result.series,smaller).length,smaller),/1 spike day\.$/);
 assert.equal(compareHint(result.series.slice(0,2),rules,{more:false}),'Too few days to compare. Try another coin.');
});
test('there is no second request when the days are allowed, are already 7, or the refusal is about something else',async()=>{
 const allowed=sequence(week);
 const result=await loadMentions({key,days:30,fetch:allowed.fetch,now});
 assert.deepEqual([allowed.calls,result.asked,result.steppedFrom],[['30'],30,null]);
 const rules=liveRules({window:14,factor:3});
 assert.ok(statusLine(result,0,rules).startsWith('Bitcoin: 7 complete days'));
 for(const [days,response] of [[7,refused],[30,()=>reply(401,{success:false})],[30,()=>reply(429,{success:false,error:{code:'credits_exhausted'}})],[30,()=>reply(403,{error:'account_blocked'})]]){
  const once=sequence(response);
  await assert.rejects(loadMentions({key,days,fetch:once.fetch,now}));
  assert.equal(once.calls.length,1);
 }
 const twice=sequence(refused,()=>reply(429,{success:false,error:{code:'credits_exhausted'}}));
 await assert.rejects(loadMentions({key,days:30,fetch:twice.fetch,now}),/no requests left/);
});
