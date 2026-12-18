import test from 'node:test';
import assert from 'node:assert/strict';
import {createTimer,startTurn,endTurn,selectPlayer,setNext,togglePass,nextRound,pauseTimer,resumeTimer,toggleShared,undoTurn,setStarter,reorder,setAutoStart,editTime,finishTimer,syncPlayers,timerRecord,validTurnTimerRecord,liveTime,gameTime,sharedTime,nextPlayer,canUndo,formatDuration,loadTimer,setLimit,remainingTime,advanceRound,resetTimer,voiceCue,limitOf} from '../turn-timer-core.js';

const base=(auto=false)=>setAutoStart(createTimer(['a','b','c']),auto);
const S=1000,T=ms=>1e9+ms;

test('manual start: end turn settles time and waits for the next player',()=>{
 let s=startTurn(base(),T(0));assert.equal(s.status,'running');assert.equal(s.current,'a');assert.equal(s.firstStarter,'a');
 assert.equal(liveTime(s,'a',T(5*S)),5*S);
 s=endTurn(s,T(7*S));assert.equal(s.status,'waiting');assert.equal(s.current,'b');assert.equal(s.times.a,7*S);
 assert.equal(liveTime(s,'b',T(20*S)),0,'waiting player is not measured');
 s=startTurn(s,T(20*S));s=endTurn(s,T(23*S));assert.equal(s.times.b,3*S);assert.equal(s.current,'c');
 assert.deepEqual(s.turns.map(t=>[t.player,t.ms]),[['a',7*S],['b',3*S]]);
});

test('double click on end turn never double counts',()=>{
 let s=startTurn(base(true),T(0));const index=s.turns.length-1;
 s=endTurn(s,T(4*S),index);const again=endTurn(s,T(4*S+50),index);
 assert.equal(again,s);assert.equal(s.current,'b');assert.equal(s.status,'running');assert.equal(s.times.a,4*S);
});

test('auto start runs the next player immediately and the same player resumes accumulation',()=>{
 let s=startTurn(base(true),T(0));s=endTurn(s,T(2*S));s=endTurn(s,T(5*S));s=endTurn(s,T(6*S));
 assert.equal(s.current,'a');s=endTurn(s,T(10*S));
 assert.equal(s.times.a,6*S);assert.equal(s.times.b,3*S);assert.equal(s.times.c,1*S);
});

test('only one personal timer runs and paused time is not counted',()=>{
 let s=startTurn(base(),T(0));s=pauseTimer(s,T(3*S));assert.equal(liveTime(s,'a',T(100*S)),3*S);
 s=resumeTimer(s,T(100*S));assert.equal(s.status,'running');assert.equal(liveTime(s,'a',T(102*S)),5*S);
 assert.equal(gameTime(s,T(102*S)),5*S,'pause excluded from game time');
 assert.equal(['a','b','c'].filter(id=>liveTime(s,id,T(110*S))!==liveTime(s,id,T(109*S))).length,1);
});

test('direct selection closes the running turn; selecting the running player again adds nothing',()=>{
 let s=startTurn(base(),T(0));assert.equal(selectPlayer(s,T(1*S),'a'),s);
 s=selectPlayer(s,T(4*S),'c');assert.equal(s.status,'waiting');assert.equal(s.current,'c');assert.equal(s.times.a,4*S);
 let auto=startTurn(base(true),T(0));auto=selectPlayer(auto,T(2*S),'c');assert.equal(auto.status,'running');assert.equal(auto.current,'c');
});

test('one-shot next player and consecutive turns',()=>{
 let s=startTurn(base(),T(0));s=setNext(s,'c');assert.equal(nextPlayer(s),'c');
 s=endTurn(s,T(S));assert.equal(s.current,'c');assert.equal(s.nextOverride,'');assert.equal(nextPlayer(s),'a','back to default order');
 s=startTurn(s,T(2*S));s=setNext(s,'c');s=endTurn(s,T(3*S));assert.equal(s.current,'c');s=startTurn(s,T(4*S));s=endTurn(s,T(6*S));
 assert.equal(s.times.c,3*S);assert.deepEqual(s.turns.map(t=>t.player),['a','c','c']);
});

test('pass skips players, all passed ends the round, next round never starts a timer',()=>{
 let s=startTurn(base(true),T(0));s=togglePass(s,T(S),'b');s=endTurn(s,T(2*S));assert.equal(s.current,'c');
 s=togglePass(s,T(3*S),'c');assert.equal(s.current,'a');assert.equal(s.status,'running');
 s=togglePass(s,T(4*S),'a');assert.equal(s.status,'roundEnd');assert.equal(s.run,0);
 const times={...s.times};s=nextRound(s,T(10*S));assert.equal(s.round,2);assert.deepEqual(s.passed,[]);assert.equal(s.status,'waiting');assert.deepEqual(s.times,times);
 s=togglePass(s,T(11*S),'b');s=togglePass(s,T(11*S),'b');assert.deepEqual(s.passed,[]);
});

test('next round starting player can be chosen while the round is over',()=>{
 let s=startTurn(base(),T(0));for(const id of ['b','c','a'])s=togglePass(s,T(S),id);assert.equal(s.status,'roundEnd');
 s=selectPlayer(s,T(2*S),'c');assert.equal(s.current,'c');assert.equal(s.status,'roundEnd');s=nextRound(s,T(3*S));assert.equal(s.current,'c');
});

test('starter flag: first starter is kept, order is not changed',()=>{
 let s=setStarter(base(),'b');assert.equal(s.current,'b');s=startTurn(s,T(0));assert.equal(s.firstStarter,'b');
 s=setStarter(s,'c');assert.equal(s.firstStarter,'b');assert.equal(s.starter,'c');assert.deepEqual(s.order,['a','b','c']);assert.equal(s.status,'running');assert.equal(s.current,'b');
});

test('reordering keeps running timer and applies from the next turn',()=>{
 let s=startTurn(base(),T(0));s=reorder(s,['a','c','b']);assert.equal(s.status,'running');assert.equal(liveTime(s,'a',T(3*S)),3*S);
 s=endTurn(s,T(3*S));assert.equal(s.current,'c');assert.equal(reorder(s,['a','b']),s);
});

test('undo restores the previous player and drops auto-started time',()=>{
 let s=startTurn(base(true),T(0));s=endTurn(s,T(5*S));assert.equal(canUndo(s),true);
 s=undoTurn(s,T(8*S));assert.equal(s.current,'a');assert.equal(s.status,'running');
 assert.equal(liveTime(s,'a',T(8*S)),8*S,'previous player continues from the original start');assert.equal(liveTime(s,'b',T(8*S)),0);
 assert.deepEqual(s.turns.map(t=>[t.player,t.open]),[['a',true]]);assert.equal(s.log.at(-1).type,'undo');
 s=endTurn(s,T(9*S));assert.equal(s.times.a,9*S);
});

test('undo after a pause excludes the paused interval',()=>{
 let s=startTurn(base(true),T(0));s=endTurn(s,T(5*S));s=pauseTimer(s,T(6*S));assert.equal(canUndo(s),false);s=resumeTimer(s,T(60*S));
 s=undoTurn(s,T(61*S));assert.equal(liveTime(s,'a',T(61*S)),7*S);assert.equal(gameTime(s,T(61*S)),7*S);
});

test('shared time is outside personal time but inside game time',()=>{
 let s=startTurn(base(),T(0));s=toggleShared(s,T(2*S));assert.equal(s.status,'shared');assert.equal(liveTime(s,'a',T(50*S)),2*S);
 s=toggleShared(s,T(12*S));assert.equal(s.status,'running');assert.equal(s.current,'a');
 assert.equal(sharedTime(s,T(20*S)),10*S);assert.equal(gameTime(s,T(20*S)),20*S);assert.equal(liveTime(s,'a',T(20*S)),10*S);
});

test('manual time edit settles first, blocks negatives and logs before and after',()=>{
 let s=startTurn(base(),T(0));s=editTime(s,T(10*S),'a',3*S);assert.equal(liveTime(s,'a',T(10*S)),3*S);assert.equal(liveTime(s,'a',T(12*S)),5*S);
 s=editTime(s,T(12*S),'b',-500);assert.equal(s.times.b||0,0);
 s=editTime(s,T(13*S),'c',61*S);assert.deepEqual(s.log.map(({type,player,before,after})=>[type,player,before,after]),[['edit','a',10*S,3*S],['edit','c',0,61*S]]);
});

test('clock going backwards never makes negative time',()=>{
 let s=startTurn(base(),T(10*S));assert.equal(liveTime(s,'a',T(5*S)),0);s=endTurn(s,T(5*S));assert.equal(s.times.a,0);
});

test('board player changes keep times by id and close a removed current turn',()=>{
 let s=startTurn(base(),T(0));s=syncPlayers(s,T(4*S),['b','c','d']);assert.deepEqual(s.order,['b','c','d']);assert.equal(s.status,'waiting');assert.equal(s.current,'b');assert.equal(s.times.a,4*S);
 assert.equal(syncPlayers(s,T(5*S),['b','c','d']),s);
 const empty=syncPlayers(s,T(5*S),[]);assert.equal(empty.used,false);assert.deepEqual(empty.order,[]);
});

test('record summary is stored by player id, validated and not reused for another record',()=>{
 let s=setStarter(base(true),'b');s=startTurn(s,T(0));s=endTurn(s,T(3*S));s=toggleShared(s,T(4*S));s=toggleShared(s,T(6*S));s=editTime(s,T(7*S),'a',0);
 const record=timerRecord(s,T(9*S),['a','b','c'],undefined);
 assert.ok(validTurnTimerRecord(record),JSON.stringify(record));
 assert.equal(record.totalMs,9*S);assert.equal(record.sharedMs,2*S);assert.equal(record.firstStarter,'b');assert.deepEqual(record.players,{a:0,b:3*S,c:4*S});
 assert.deepEqual(record.turns,[{player:'b',round:1,ms:3*S},{player:'c',round:1,ms:4*S}]);
 assert.equal(timerRecord(base(),T(0),['a'],undefined),undefined,'unused timer is not saved');
 const done=finishTimer(s,T(9*S),'play-1');assert.equal(done.status,'ended');assert.equal(liveTime(done,'c',T(99*S)),4*S);
 assert.ok(timerRecord(done,T(99*S),['a','b','c'],'play-1'));assert.equal(timerRecord(done,T(99*S),['a','b','c'],undefined),undefined);
 assert.equal(validTurnTimerRecord({...record,players:{'bad id':1}}),false);assert.equal(validTurnTimerRecord({...record,extra:1}),false);
 const restarted=syncPlayers(done,T(100*S),['x','y']);assert.equal(restarted.status,'idle');assert.equal(restarted.used,false);
});

test('broken storage falls back to a fresh timer and durations show seconds',()=>{
 assert.equal(loadTimer({v:2}).status,'idle');assert.equal(loadTimer(null).status,'idle');
 assert.equal(formatDuration(3723999),'01:02:03');assert.equal(formatDuration(-5),'00:00:00');
});

test('turn limit: warn keeps counting past zero, stop freezes the player at the limit and a new turn gets a fresh limit',()=>{
 const M=60*S;let s=setLimit(base(),T(0),{mode:'turn',minutes:1});assert.equal(remainingTime(s,T(0),'a'),M,'no turn yet shows the full limit');
 s=startTurn(s,T(0));assert.equal(remainingTime(s,T(70*S)),-10*S);assert.equal(liveTime(s,'a',T(70*S)),70*S,'warn keeps measuring');
 let stop=setLimit(s,T(30*S),{over:'stop'});assert.equal(liveTime(stop,'a',T(30*S)),30*S,'change settles first');
 assert.equal(liveTime(stop,'a',T(90*S)),M);assert.equal(remainingTime(stop,T(90*S)),0);assert.ok(gameTime(stop,T(90*S))>M,'game time keeps running');
 stop=endTurn(stop,T(100*S));assert.equal(stop.times.a,M);assert.equal(stop.turns[0].ms,M);
 stop=startTurn(stop,T(100*S));assert.equal(remainingTime(stop,T(110*S)),50*S,'next turn starts with a fresh limit');
});
test('game limit is shared across turns and survives reset; old saves load without a limit',()=>{
 let s=setLimit(base(true),T(0),{mode:'game',minutes:2,over:'stop'});s=startTurn(s,T(0));s=endTurn(s,T(90*S));
 s=endTurn(s,T(100*S));s=endTurn(s,T(110*S));assert.equal(s.current,'a');assert.equal(remainingTime(s,T(140*S)),0);assert.equal(liveTime(s,'a',T(200*S)),120*S);
 assert.deepEqual(resetTimer(s).limit,{mode:'game',minutes:2,over:'stop',voice:false});
 const old=createTimer(['a']);delete old.limit;assert.equal(loadTimer(old).limit.mode,'none');
 assert.equal(setLimit(s,T(0),{minutes:0}),s,'invalid minutes are ignored');
});
test('next round from settings closes the open turn without everyone passing and can be undone',()=>{
 let s=startTurn(base(),T(0));s=togglePass(s,T(S),'c');s=advanceRound(s,T(10*S));
 assert.equal(s.round,2);assert.deepEqual(s.passed,[]);assert.equal(s.status,'waiting');assert.equal(s.current,'a');assert.equal(s.times.a,10*S);assert.equal(s.turns.at(-1).open,undefined);
 s=undoTurn(s,T(12*S));assert.equal(s.round,1);assert.equal(s.status,'running');assert.deepEqual(s.passed,['c']);
 assert.equal(advanceRound(pauseTimer(s,T(13*S)),T(14*S)).round,1,'paused timer does not advance');
});

test('voice cues fire once per threshold, skip cues not shorter than the limit and stale ones, and the voice flag is a saved limit setting',()=>{
 const M=60*S;
 assert.equal(voiceCue(60.1*S,59.9*S,3*M),'1분 남았습니다');assert.equal(voiceCue(30.2*S,29.95*S,3*M),'30초 남았습니다');assert.equal(voiceCue(10.1*S,9.9*S,3*M),'10초 남았습니다');
 assert.deepEqual([5,4,3,2,1].map(n=>voiceCue(n*S+100,n*S-100,3*M)),['5','4','3','2','1']);assert.equal(voiceCue(100,-100,3*M),'시간이 종료되었습니다');
 assert.equal(voiceCue(59.9*S,59.7*S,3*M),null,'no threshold crossed');assert.equal(voiceCue(-100,-400,3*M),null,'over time stays quiet');assert.equal(voiceCue(0,0,3*M),null,'stopped clock stays quiet');
 assert.equal(voiceCue(60.1*S,59.9*S,M),null,'a 1 minute limit does not announce 1 minute left');assert.equal(voiceCue(30.1*S,29.9*S,M),'30초 남았습니다');
 assert.equal(voiceCue(12*S,7*S,3*M),null,'cues long past are skipped after a pause in timers');assert.equal(voiceCue(12*S,2.9*S,3*M),'3','only the latest crossed cue is read');assert.equal(voiceCue(5*S,-1*S,3*M),'시간이 종료되었습니다');assert.equal(voiceCue(5*S,-4*S,3*M),null);
 const s=setLimit(base(),T(0),{mode:'turn',minutes:1});assert.equal(limitOf(s).voice,false);const on=setLimit(s,T(0),{voice:true});assert.equal(limitOf(on).voice,true);assert.equal(setLimit(on,T(0),{voice:true}),on);
 assert.equal(limitOf(loadTimer(JSON.parse(JSON.stringify(on)))).voice,true);assert.equal(limitOf(loadTimer({...on,limit:{mode:'turn',minutes:1,over:'warn'}})).voice,undefined);assert.equal(limitOf(loadTimer({...on,limit:{...on.limit,voice:'yes'}})).mode,'none','invalid voice falls back to the default limit');
});

test('round advance: manual stays in the round, one lap moves on, passes reset, all pass still ends the round, undo and reset keep it',async()=>{
 const {setCycle,resetTimer}=await import('../turn-timer-core.js');
 const lap=(s,n,t=0)=>{for(let i=0;i<n;i++)s=endTurn(s,T(t+=S));return s;},rounds=s=>s.turns.map(x=>x.player+x.round).join(',');
 let s=lap(startTurn(base(true),T(0)),4);assert.equal(s.round,1,'manual default');assert.equal(s.cycle,false);
 const auto=setCycle(base(true),true);s=lap(startTurn(auto,T(0)),4);assert.equal(rounds(s),'a1,b1,c1,a2,b2');assert.equal(s.round,2);assert.equal(timerRecord(s,T(9*S),['a','b','c']).rounds,2);
 s=lap(startTurn(setStarter(auto,'b'),T(0)),3);assert.equal(rounds(s),'b1,c1,a1,b2');
 s=startTurn(setCycle(base(false),true),T(0));s=endTurn(s,T(S));s=startTurn(s,T(2*S));s=endTurn(s,T(3*S));s=startTurn(s,T(4*S));s=endTurn(s,T(5*S));assert.deepEqual([s.status,s.current,s.round],['waiting','a',2],'manual start waits in the next round');
 s=startTurn(auto,T(0));s=endTurn(s,T(S));s=togglePass(s,T(2*S),'b');assert.equal(s.current,'c');s=endTurn(s,T(3*S));assert.deepEqual([s.current,s.round,s.passed],['a',2,[]],'pass lasts one lap');s=lap(s,1,3*S);assert.equal(s.current,'b','b who passed last lap plays again');
 s=startTurn(auto,T(0));for(let i=0;i<3;i++)s=togglePass(s,T((i+1)*S),s.current);assert.deepEqual([s.status,s.round],['roundEnd',1],'everyone passing still ends the round');
 s=lap(startTurn(auto,T(0)),3);s=undoTurn(s,T(4*S));assert.deepEqual([s.current,s.round],['c',1]);
 s=startTurn(auto,T(0));s=selectPlayer(s,T(S),'c');s=endTurn(s,T(2*S));assert.deepEqual([s.current,s.round],['a',1],'b has not played yet');s=lap(s,2,2*S);assert.equal(rounds(s),'a1,c1,a1,b1,c2');
 s=startTurn(setCycle(setAutoStart(createTimer(['a','b']),true),true),T(0));s=syncPlayers(s,T(S),['a','b','c']);s=lap(s,2,S);assert.deepEqual([s.current,s.round],['c',1],'a new player extends the lap');
 assert.equal(resetTimer(s).cycle,true);assert.equal(syncPlayers(s,T(S),[]).cycle,true);assert.equal(loadTimer(JSON.parse(JSON.stringify(s))).cycle,true);
 assert.equal(loadTimer({...s,cycle:'yes'}).used,false,'invalid flag starts fresh');const old={...s};delete old.cycle;assert.equal(loadTimer(old).round,s.round,'saves before the option still load');
});
