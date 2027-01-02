import test from 'node:test';import assert from 'node:assert/strict';
import {BggSessions,sessionReady} from '../account-session.js';
import {playForm,playFingerprint} from '../play-upload.js';
const key=Buffer.alloc(32,7).toString('base64');
function setup(fetcher,owner='owner-one'){
 const data=new Map();let chain=Promise.resolve();const state={id:{toString:()=>owner},storage:{get:async k=>data.get(k),put:async(k,v)=>{data.set(k,v);},delete:async k=>data.delete(k),deleteAll:async()=>data.clear(),setAlarm:async()=>{},list:async({prefix})=>new Map([...data].filter(([k])=>k.startsWith(prefix)).sort())},blockConcurrencyWhile:fn=>{const task=chain.then(fn);chain=task.catch(()=>{});return task;}};
 const env={BGG_ACCOUNT_LINK_ENABLED:'true',BGG_SESSION_KEY:key,TEST_FETCH:fetcher};return {session:new BggSessions(state,env),data,state,env};
}
const req=(path,body)=>new Request('https://internal'+path,{method:body===undefined?'GET':'POST',...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(path==='/post'?{expectedUsername:'alice',...body}:body)})});
const credentials={username:'alice',password:'actual-password-never-store'};
const play={id:'score-one',game:{name:'CATAN',bggId:'13'},date:'2026-10-16',rule:'highest',players:[{name:'Me',score:10,color:'#52c7ef',isSelf:true},{name:'Other',score:5,color:'#ffcc00'}]};
const loginResponse=()=>new Response('{}',{headers:{'Set-Cookie':'bggpassword=opaque-auth-cookie; Path=/; Secure; HttpOnly; Max-Age=86400'}});
async function login(s){const r=await s.fetch(req('/login',credentials));assert.equal(r.status,200);return r.json();}
test('session readiness requires a separate 256-bit encryption key',()=>{assert.equal(sessionReady({BGG_ACCOUNT_LINK_ENABLED:'true',BGG_SESSION_KEY:key}),true);assert.equal(sessionReady({BGG_ACCOUNT_LINK_ENABLED:'true',BGG_SESSION_KEY:'bad'}),false);});
test('login stores encrypted cookie only and binds it to the durable owner',async()=>{
 const a=setup(async(url,init)=>{assert.equal(url,'https://boardgamegeek.com/login/api/v1');assert.deepEqual(JSON.parse(init.body),{credentials});return loginResponse();});const result=await login(a.session);
 assert.equal(result.connected,true);const disk=JSON.stringify([...a.data]);assert.ok(!disk.includes(credentials.password));assert.ok(!disk.includes('opaque-auth-cookie'));assert.ok(!JSON.stringify(result).includes('cookie'));
 const status=await(await a.session.fetch(req('/status'))).json();assert.equal(status.username,'alice');assert.equal(status.connected,true);assert.ok(!JSON.stringify(status).includes('cipher'));
 const stolen=setup(async()=>loginResponse(),'other-owner');stolen.data.set('session',a.data.get('session'));assert.equal((await(await stolen.session.fetch(req('/status'))).json()).connected,false);
});
test('blocked, failed and unconfirmed logins never claim a connection',async()=>{
 for(const [response,code]of [[new Response('',{status:403}),'BGG_LOGIN_BLOCKED'],[new Response('',{status:401}),'BGG_INVALID_CREDENTIALS'],[new Response('{}'),'BGG_LOGIN_UNCONFIRMED']]){const s=setup(async()=>response);const r=await s.session.fetch(req('/login',credentials));assert.equal((await r.json()).code,code);assert.equal(s.data.has('session'),false);}
});
test('missing sessions cannot post and expired/disconnected sessions are removed',async()=>{
 const s=setup(async()=>loginResponse());assert.equal((await s.session.fetch(req('/post',{play}))).status,401);await login(s.session);await s.session.fetch(req('/logout',{}));assert.equal((await(await s.session.fetch(req('/status'))).json()).connected,false);
 await login(s.session);s.data.get('session').expiresAt=Date.now()-1;assert.equal((await(await s.session.fetch(req('/status'))).json()).connected,false);
});
test('play encoding preserves null scores and only links the selected self player',()=>{
 const form=playForm(play,'alice');assert.equal(form.get('players[0][username]'),'alice');assert.equal(form.get('players[1][username]'),'');assert.equal(form.get('players[0][win]'),'1');
 const unknown=playForm({...play,players:play.players.map(p=>({...p,score:null}))},'alice');assert.equal(unknown.get('players[0][score]'),'');assert.equal(unknown.get('nowinstats'),'1');assert.equal(unknown.get('players[0][win]'),'0');
 assert.equal(playForm({...play,rule:'lowest'},'alice').get('players[1][win]'),'1');assert.equal(playForm({...play,rule:'cooperative'},'alice').get('nowinstats'),'1');
 assert.throws(()=>playForm({...play,game:{name:'bad',bggId:'https://evil'}},'alice'));assert.throws(()=>playForm({...play,date:'2026-02-31'},'alice'));
});
test('successful posts are idempotent across concurrent requests and explicit updates reuse the remote ID',async()=>{
 let posted=0;const s=setup(async(url,init)=>{if(url.includes('/login/'))return loginResponse();posted++;assert.equal(url,'https://boardgamegeek.com/geekplay.php');assert.equal(init.headers.Cookie,'bggusername=alice; bggpassword=opaque-auth-cookie');const form=new URLSearchParams(init.body);if(posted===2)assert.equal(form.get('playid'),'999');return Response.json({success:true,playid:999});});await login(s.session);
 const results=await Promise.all([s.session.fetch(req('/post',{play})),s.session.fetch(req('/post',{play}))]);assert.ok(results.every(r=>r.status===200));assert.equal(posted,1);
 const changed={...play,players:[{...play.players[0],score:20},play.players[1]]};assert.equal((await(await s.session.fetch(req('/post',{play:changed}))).json()).code,'BGG_UPDATE_REQUIRED');assert.equal(posted,1);
 assert.equal((await s.session.fetch(req('/post',{play:changed,update:true}))).status,200);assert.equal(posted,2);assert.notEqual(await playFingerprint(play,'alice'),await playFingerprint(changed,'alice'));
});
test('uncertain submissions are retained and cannot silently duplicate on retry',async()=>{
 let posts=0;const s=setup(async url=>{if(url.includes('/login/'))return loginResponse();posts++;throw Error('timeout after send');});await login(s.session);
 for(let i=0;i<2;i++){const r=await s.session.fetch(req('/post',{play}));assert.equal(r.status,409);assert.equal((await r.json()).code,'BGG_POST_UNCERTAIN');}assert.equal(posts,1);
 await s.session.fetch(req('/logout',{}));await login(s.session);assert.equal((await(await s.session.fetch(req('/status'))).json()).uploads[play.id].status,'unknown');
});
test('an uncertain new submission is recovered from BGG before any retry can duplicate it',async()=>{
 let posts=0,lookups=0;const s=setup(async url=>{url=String(url);if(url.includes('/login/'))return loginResponse();if(url.includes('/geekplay.php')){posts++;throw Error('timeout after send');}if(url.includes('xmlapi2/collection'))return new Response('<items></items>');lookups++;if(lookups===1)return new Response('',{status:202});return new Response(`<plays><play id="321"><item objecttype="thing" objectid="13"/><comments>Recorded with Score Counter [ScoreCounter:${play.id}]</comments></play></plays>`,{headers:{'Content-Type':'application/xml'}});});s.env.BGG_API_TOKEN='application-token';await login(s.session);
 const first=await s.session.fetch(req('/post',{play}));assert.equal(first.status,409);assert.equal((await first.json()).code,'BGG_POST_UNCERTAIN');
 const second=await s.session.fetch(req('/post',{play})),data=await second.json();assert.equal(second.status,200);assert.equal(data.recovered,true);assert.equal(data.bggPlayId,'321');assert.equal(posts,1);assert.equal(lookups,2);
});
test('a valid play ID is accepted as success even when BGG omits its success flag',async()=>{
 const s=setup(async url=>String(url).includes('/login/')?loginResponse():Response.json({playid:654}));await login(s.session);const response=await s.session.fetch(req('/post',{play})),data=await response.json();assert.equal(response.status,200);assert.equal(data.bggPlayId,'654');
});
test('upstream auth errors clear session, explicit rejects allow retry, response bodies never leak',async()=>{
 const s=setup(async url=>url.includes('/login/')?loginResponse():Response.json({success:false,error:'You must login to save plays. PRIVATE'}));await login(s.session);const r=await s.session.fetch(req('/post',{play}));const text=await r.text();assert.ok(text.includes('BGG_LOGIN_REQUIRED'));assert.ok(!text.includes('PRIVATE'));assert.equal(s.data.has('session'),false);
});
test('invalid and oversized credential bodies are rejected before upstream login',async()=>{
 let called=false;const s=setup(async()=>{called=true;return loginResponse();});const r=await s.session.fetch(req('/login',{username:'x',password:'x'.repeat(5000)}));assert.equal(r.status,400);assert.equal(called,false);
});

test('tampered session account metadata is rejected and scalar JSON cannot reach BGG login',async()=>{const s=setup(async()=>loginResponse());await login(s.session);s.data.get('session').username='other';assert.equal((await(await s.session.fetch(req('/status'))).json()).connected,false);assert.equal((await s.session.fetch(req('/login',null))).status,400);});

test('a stale expiration alarm cannot delete a newer valid session',async()=>{const s=setup(async()=>loginResponse());await login(s.session);await s.session.alarm();assert.equal((await(await s.session.fetch(req('/status'))).json()).connected,true);s.data.get('session').expiresAt=Date.now()-1;await s.session.alarm();assert.equal(s.data.has('session'),false);});

test('a stale device cannot post to a different linked BGG account',async()=>{
 let posts=0;const s=setup(async url=>{if(url.includes('/login/'))return loginResponse();posts++;return Response.json({success:true,playid:999});});await login(s.session);
 const response=await s.session.fetch(req('/post',{play,expectedUsername:'old-account'}));assert.equal(response.status,409);assert.equal((await response.json()).code,'BGG_ACCOUNT_CHANGED');assert.equal(posts,0);assert.equal([...s.data.keys()].some(k=>k.startsWith('post:')),false);
 const missing=await s.session.fetch(req('/post',{play,expectedUsername:null}));assert.equal((await missing.json()).code,'BGG_ACCOUNT_CHANGED');assert.equal(posts,0);
 assert.equal((await s.session.fetch(req('/post',{play,expectedUsername:'ALICE'}))).status,200);assert.equal(posts,1);
});
test('clear-want waits for the BGG collection and clears only want to play, keeping other statuses',async()=>{
 const calls=[];let lookups=0;const s=setup(async(url,init)=>{const u=String(url);calls.push([u,init]);if(u.includes('/login/'))return loginResponse();if(u.includes('xmlapi2/collection')){lookups++;assert.equal(new URL(u).searchParams.get('wanttoplay'),'1');if(lookups===1)return new Response('',{status:202});return new Response('<items><item objecttype="thing" objectid="13" collid="777"><name>CATAN</name><status own="1" wishlist="1" wishlistpriority="2" wanttoplay="1"/></item><item objectid="822" collid="778"><status wanttoplay="1"/></item></items>');}if(u.includes('geekcollection.php'))return new Response('ok');return new Response('',{status:404});});
 s.env.BGG_API_TOKEN='token';s.env.BGG_RETRY_DELAY_MS=0;await login(s.session);
 const result=await(await s.session.fetch(req('/clear-want',{expectedUsername:'alice',bggIds:['13','30549']}))).json();
 assert.deepEqual(result,{cleared:['13'],notMarked:['30549'],failed:[],unavailable:false});assert.equal(lookups,2);
 const saves=calls.filter(([u])=>u.includes('geekcollection.php'));assert.equal(saves.length,1);const form=new URLSearchParams(saves[0][1].body);assert.equal(form.get('collid'),'777');assert.equal(form.get('fieldname'),'status');assert.equal(form.get('own'),'1');assert.equal(form.get('wishlist'),'1');assert.equal(form.get('wishlistpriority'),'2');assert.equal(form.has('wanttoplay'),false);assert.equal(saves[0][1].headers.Cookie,'bggusername=alice; bggpassword=opaque-auth-cookie');
 assert.equal((await s.session.fetch(req('/clear-want',{expectedUsername:'bob',bggIds:['13']}))).status,409);assert.equal((await s.session.fetch(req('/clear-want',{expectedUsername:'alice',bggIds:Array(21).fill('13').map((x,i)=>String(i+1))}))).status,400);
 const busy=setup(async url=>{const u=String(url);if(u.includes('/login/'))return loginResponse();return new Response('',{status:202});});busy.env.BGG_API_TOKEN='token';busy.env.BGG_RETRY_DELAY_MS=0;await login(busy.session);
 assert.deepEqual(await(await busy.session.fetch(req('/clear-want',{expectedUsername:'alice',bggIds:['13']}))).json(),{cleared:[],notMarked:[],failed:[],unavailable:true});
});
test('worker and app compute the same export fingerprint for location, difficulty, scenario and missions',async()=>{
 const {bggPlayFingerprint}=await import('../../bgg-play-format.js');
 for(const extra of [{location:'집'},{rule:'cooperative',cooperativeResult:'success',difficulty:'영웅'},{rule:'cooperative',cooperativeResult:'failure',scenario:3},{rule:'cooperative',cooperativeResult:'success',missionAttempts:[{mission:1,result:'failure'},{mission:1,result:'success'}]}]){const p={...play,...extra};assert.equal(await playFingerprint(p,'alice'),await bggPlayFingerprint(p,'alice'));}
 for(const bad of [{location:'x'.repeat(121)},{difficulty:''},{scenario:0},{missionAttempts:[{mission:0,result:'success'}]}])await assert.rejects(async()=>playFingerprint({...play,...bad},'alice'));
});
test('collection status sets only the chosen flags, keeps other BGG statuses and adds a missing game once',async()=>{
 const calls=[];let inCollection=false;const s=setup(async(url,init)=>{const u=String(url);calls.push([u,init]);if(u.includes('/login/'))return loginResponse();if(u.includes('xmlapi2/collection')){assert.equal(new URL(u).searchParams.get('id'),'13');return new Response(inCollection?'<items><item objecttype="thing" objectid="13" collid="777"><status own="1" fortrade="1" wishlist="1" wishlistpriority="2"/></item></items>':'<items></items>');}if(u.includes('geekcollection.php')){if(new URLSearchParams(init.body).get('action')==='additem')inCollection=true;return new Response('ok');}return new Response('',{status:404});});
 s.env.BGG_API_TOKEN='token';s.env.BGG_RETRY_DELAY_MS=0;await login(s.session);
 const forms=()=>calls.filter(([u])=>u.includes('geekcollection.php')).map(([,init])=>new URLSearchParams(init.body));
 let r=await s.session.fetch(req('/collection',{expectedUsername:'alice',bggId:'13',status:{owned:false,wantToPlay:false,wishlist:false,preordered:true}}));assert.equal(r.status,200);
 let saved=forms();assert.equal(saved.length,2);assert.equal(saved[0].get('action'),'additem');assert.equal(saved[0].get('objectid'),'13');
 assert.equal(saved[1].get('action'),'savedata');assert.equal(saved[1].get('collid'),'777');assert.equal(saved[1].get('preordered'),'1');assert.equal(saved[1].get('own'),null,'unchecked own is cleared');assert.equal(saved[1].get('wishlist'),null);assert.equal(saved[1].get('fortrade'),'1','other statuses are kept');
 calls.length=0;r=await s.session.fetch(req('/collection',{expectedUsername:'alice',bggId:'13',status:{owned:true,wantToPlay:true,wishlist:true,preordered:false}}));assert.equal(r.status,200);
 saved=forms();assert.equal(saved.length,1,'an existing item is not added again');assert.equal(saved[0].get('own'),'1');assert.equal(saved[0].get('wanttoplay'),'1');assert.equal(saved[0].get('wishlistpriority'),'2');assert.equal(saved[0].get('preordered'),null);
 inCollection=false;calls.length=0;const pending=s;let add=0;s.env.TEST_FETCH=async(url,init)=>{const u=String(url);if(u.includes('xmlapi2/collection'))return new Response('<items></items>');if(u.includes('geekcollection.php')){add++;return new Response('ok');}return new Response('',{status:404});};
 r=await pending.session.fetch(req('/collection',{expectedUsername:'alice',bggId:'13',status:{owned:true}}));assert.equal(r.status,409);assert.equal((await r.json()).code,'BGG_COLLECTION_PENDING');
 r=await pending.session.fetch(req('/collection',{expectedUsername:'alice',bggId:'13',status:{owned:true}}));assert.equal(r.status,409);assert.equal(add,0,'a recently added game is not added twice while BGG catches up');
 assert.equal((await s.session.fetch(req('/collection',{expectedUsername:'bob',bggId:'13',status:{owned:true}}))).status,409);
 assert.equal((await s.session.fetch(req('/collection',{expectedUsername:'alice',bggId:'13',status:{own:true}}))).status,400);
 assert.equal((await s.session.fetch(req('/collection',{expectedUsername:'alice',bggId:'x',status:{owned:true}}))).status,400);
});

test('account deletion removes the session and every upload mapping',async()=>{const s=setup(async()=>loginResponse());await login(s.session);assert.ok(s.data.size>0);const r=await s.session.fetch(req('/delete',{}));assert.equal(r.status,200);assert.equal(s.data.size,0);assert.equal((await(await s.session.fetch(req('/status'))).json()).connected,false);});
test('duplicate cleanup deletes only plays this app uploaded and forgets the upload mapping',async()=>{let posted='';const s=setup(async(url,init)=>{if(String(url).includes('geekplay.php')&&String(init?.body||'').includes('action=delete')){posted=String(init.body);return new Response(JSON.stringify({success:true}));}return loginResponse();});await login(s.session);
 s.data.set('post:alice:bgstats:abc',{status:'sent',fingerprint:'x',bggPlayId:'555'});
 const other=await s.session.fetch(req('/delete-play',{playId:'777',recordId:'bgstats:abc',expectedUsername:'alice'}));assert.equal(other.status,409,'a play this app did not upload is refused');assert.equal(posted,'');
 const ok=await s.session.fetch(req('/delete-play',{playId:'555',recordId:'bgstats:abc',expectedUsername:'alice'}));assert.equal(ok.status,200);assert.match(posted,/action=delete/);assert.match(posted,/playid=555/);assert.match(posted,/finalize=1/);assert.equal(s.data.has('post:alice:bgstats:abc'),false);});

test('a rejected delete counts as done when the play is already gone from that day on BGG',async()=>{const s=setup(async(url,init)=>{if(String(url).includes('xmlapi2/plays'))return new Response('<plays><play id="111" date="2026-09-25"/></plays>');if(String(init?.body||'').includes('action=delete'))return new Response(JSON.stringify({error:'Unexpected message'}));return loginResponse();});s.env.BGG_API_TOKEN='token';await login(s.session);
 s.data.set('post:alice:bgstats:gone',{status:'sent',fingerprint:'x',bggPlayId:'555'});s.data.set('post:alice:bgstats:here',{status:'sent',fingerprint:'x',bggPlayId:'111'});
 const gone=await s.session.fetch(req('/delete-play',{playId:'555',recordId:'bgstats:gone',date:'2026-09-25',expectedUsername:'alice'}));assert.equal(gone.status,200);assert.equal(s.data.has('post:alice:bgstats:gone'),false);
 const here=await s.session.fetch(req('/delete-play',{playId:'111',recordId:'bgstats:here',date:'2026-09-25',expectedUsername:'alice'}));assert.equal(here.status,422);assert.equal(s.data.has('post:alice:bgstats:here'),true);});

test('updating a play already deleted on BGG keeps the login and clears the mapping',async()=>{const s=setup(async(url,init)=>{if(String(url).includes('xmlapi2/plays'))return new Response('<plays></plays>');if(String(url).includes('geekplay.php'))return new Response(JSON.stringify({error:'You cannot edit this play'}));return loginResponse();});s.env.BGG_API_TOKEN='token';await login(s.session);
 const key='post:alice:'+play.id;s.data.set(key,{status:'sent',fingerprint:'old',bggPlayId:'555'});
 const r=await s.session.fetch(req('/post',{play,expectedUsername:'alice',update:true}));assert.equal(r.status,410);assert.equal((await r.json()).code,'BGG_PLAY_GONE');assert.equal(s.data.get(key).bggPlayId,'');assert.equal((await(await s.session.fetch(req('/status'))).json()).connected,true,'login is kept');});

test('a BG Stats original is updated in place only when it is on that day of the user plays',async()=>{let body='';const s=setup(async(url,init)=>{if(String(url).includes('xmlapi2/plays'))return new Response('<plays><play id="700" date="'+play.date+'"/></plays>');if(String(url).includes('geekplay.php')){body=String(init.body);return new Response(JSON.stringify({playid:'700'}));}return loginResponse();});s.env.BGG_API_TOKEN='token';await login(s.session);
 const ok=await s.session.fetch(req('/post',{play,expectedUsername:'alice',update:true,adoptPlayId:'700'}));assert.equal(ok.status,200);assert.match(body,/playid=700/);assert.equal(s.data.get('post:alice:'+play.id).bggPlayId,'700');
 body='';const other={...play,id:'score-two'},missing=await s.session.fetch(req('/post',{play:other,expectedUsername:'alice',update:true,adoptPlayId:'701'}));assert.equal(missing.status,200,'a deleted original is replaced by a new play');assert.doesNotMatch(body,/playid=701/);});
test('verify re-posts an unchanged play only when it is really gone from that day on BGG',async()=>{let posts=0,day='<plays><play id="555"></play></plays>';const s=setup(async url=>{url=String(url);if(url.includes('/login/'))return loginResponse();if(url.includes('xmlapi2/plays'))return new Response(day);posts++;return Response.json({playid:777});});s.env.BGG_API_TOKEN='token';await login(s.session);
 const key='post:alice:'+play.id;s.data.set(key,{status:'sent',fingerprint:await playFingerprint(play,'alice'),bggPlayId:'555'});
 let data=await(await s.session.fetch(req('/post',{play,update:true,verify:true}))).json();assert.equal(data.unchanged,true,'still on BGG');assert.equal(posts,0);assert.ok(data.sentAt>0&&s.data.get(key).sentAt===data.sentAt,'a confirmed play is not re-checked until the next full import');
 day='<plays></plays>';data=await(await s.session.fetch(req('/post',{play,update:true}))).json();assert.equal(data.unchanged,true,'no check without verify');assert.equal(posts,0);
 const r=await s.session.fetch(req('/post',{play,update:true,verify:true}));data=await r.json();assert.equal(r.status,200);assert.equal(data.bggPlayId,'777');assert.equal(posts,1);assert.equal(s.data.get(key).bggPlayId,'777');assert.ok(s.data.get(key).sentAt>0);
 assert.equal((await(await s.session.fetch(req('/status'))).json()).uploads[play.id].sentAt,s.data.get(key).sentAt);});
test('a recent uncertain post that BGG does not show yet is not posted again',async()=>{let posts=0;const s=setup(async url=>{url=String(url);if(url.includes('/login/'))return loginResponse();if(url.includes('xmlapi2/plays'))return new Response('<plays></plays>');posts++;return Response.json({playid:778});});s.env.BGG_API_TOKEN='token';await login(s.session);
 const key='post:alice:'+play.id;s.data.set(key,{status:'unknown',at:Date.now(),fingerprint:'x',bggPlayId:''});
 const r=await s.session.fetch(req('/post',{play}));assert.equal(r.status,409);assert.equal((await r.json()).code,'BGG_POST_UNCERTAIN');assert.equal(posts,0);
 s.data.set(key,{status:'unknown',at:Date.now()-2*3600000,fingerprint:'x',bggPlayId:''});const old=await s.session.fetch(req('/post',{play}));assert.equal(old.status,200);assert.equal(posts,1);});

// 날짜별 BGG 플레이 목록을 흉내 낸다.
const byDay=(days,post)=>async(url,init)=>{url=String(url);if(url.includes('/login/'))return loginResponse();if(url.includes('xmlapi2/plays'))return new Response('<plays>'+(days[new URL(url).searchParams.get('mindate')]||'')+'</plays>');return post(String(init.body));};
const moved=async(days,post)=>{const s=setup(byDay(days,post));s.env.BGG_API_TOKEN='token';await login(s.session);return s;};
test('a date-edited BG Stats record updates its original on the old BGG date',async()=>{let body='';const s=await moved({'2026-01-05':'<play id="700"/>'},b=>{body=b;return Response.json({playid:'700'});});
 const r=await s.session.fetch(req('/post',{play,expectedUsername:'alice',update:true,adoptPlayId:'700',bggDate:'2026-01-05'}));assert.equal(r.status,200);assert.match(body,/playid=700/);assert.deepEqual(s.data.get('post:alice:'+play.id).dates,[play.date]);
 const bad=await s.session.fetch(req('/post',{play,expectedUsername:'alice',update:true,bggDate:'x'}));assert.equal(bad.status,400);});
test('a date-edited sent play is not mistaken for a deleted one when BGG rejects the login',async()=>{for(const known of ['stored','sent by app']){const s=await moved({'2026-01-05':'<play id="555"/>'},()=>Response.json({error:'You must login'}));const key='post:alice:'+play.id;s.data.set(key,{status:'sent',fingerprint:'old',bggPlayId:'555',...(known==='stored'?{dates:['2026-01-05']}:{})});
 const r=await s.session.fetch(req('/post',{play,expectedUsername:'alice',update:true,...(known==='stored'?{}:{bggDate:'2026-01-05'})}));assert.equal(r.status,401,known);assert.equal(s.data.get(key).bggPlayId,'555');assert.ok(s.data.get(key).dates.includes('2026-01-05'));}});
test('an unconfirmed upload found on its old date is updated instead of posted again',async()=>{let body='';const s=await moved({'2026-01-05':'<play id="600"><item objectid="'+play.game.bggId+'"/><comments>[ScoreCounter:'+play.id+']</comments></play>'},b=>{body=b;return Response.json({playid:'600'});});const key='post:alice:'+play.id;s.data.set(key,{status:'unknown',at:Date.now(),fingerprint:'old',bggPlayId:'',dates:['2026-01-05']});
 const r=await s.session.fetch(req('/post',{play,expectedUsername:'alice'}));assert.equal(r.status,200);assert.match(body,/playid=600/);assert.equal(s.data.get(key).bggPlayId,'600');});
