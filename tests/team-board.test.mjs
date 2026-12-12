import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs/promises';
const html=await fs.readFile(new URL('../index.html',import.meta.url),'utf8');
const between=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));

class Element{
 constructor(className=''){
  this.className=className;this.children=[];this.parent=null;this.dataset={};this.attributes={};this.listeners={};this.textContent='';this.clientWidth=388;this.isConnected=true;
  this.style={setProperty(k,v){this[k]=v;},removeProperty(k){delete this[k];}};
  this.classList={contains:c=>this.className.split(' ').includes(c),add:c=>{if(!this.classList.contains(c))this.className+=' '+c;},remove:c=>{this.className=this.className.split(' ').filter(x=>x!==c).join(' ');},toggle:(c,on)=>on?this.classList.add(c):this.classList.remove(c)};
 }
 append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
 replaceChildren(...nodes){this.children=[];this.append(...nodes);}
 setAttribute(k,v){this.attributes[k]=v;}
 addEventListener(k,fn){(this.listeners[k]??=[]).push(fn);}
 closest(selector){return this.classList.contains(selector.slice(1))?this:this.parent?.closest(selector)||null;}
 contains(node){return node===this||this.children.some(child=>child.contains(node));}
 querySelectorAll(selector){return this.children.flatMap(child=>[...(child.classList.contains(selector.slice(1))?[child]:[]),...child.querySelectorAll(selector)]);}
 setPointerCapture(id){this.captured=id;}
 hasPointerCapture(id){return this.captured===id;}
 releasePointerCapture(){this.captured=null;}
 getBoundingClientRect(){return {left:24,top:100,width:70,height:36};}
 cloneNode(){const clone=new Element(this.className);clone.textContent=this.textContent;return clone;}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(child=>child!==this);this.isConnected=false;}
 emit(type,props={}){
  const event={type,target:this,pointerId:1,isPrimary:true,pointerType:'touch',button:0,clientX:200,clientY:110,cancelable:true,detail:1,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;},stopPropagation(){this.stopped=true;},...props};
  for(const fn of this.listeners[type]||[]){fn(event);if(event.stopped)break;}
  return event;
 }
}
function fixture(mode='team'){
 const players=[
  {id:'a1',name:'솔',color:'#ffcc00',score:null,teamId:'a',teamName:'A팀'},
  {id:'a2',name:'겨울',color:'#b44cdb',score:null,teamId:'a',teamName:'A팀'},
  {id:'b1',name:'누리',color:'#52c7ef',score:null,teamId:'b',teamName:'B팀'},
  {id:'c1',name:'퍼니',color:'#45d9a0',score:null,teamId:'c',teamName:'C팀'}
 ];
 const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);},body=new Element(),timers=new Map();
 let timerId=0,hit=null;
 const context={players,coopContext:{},resultEntry:{mode,previousPlayers:players.map(p=>({...p,score:12}))},swipedId:null,savedSignature:'',vibrations:[],navigator:{vibrate(duration){context.vibrations.push(duration);return true;}},
  $:get,document:{createElement:()=>new Element(),body,elementFromPoint:()=>hit},
  getComputedStyle:()=>({color:'#10131a',backgroundColor:'#ffcc00'}),
  setTimeout:fn=>{const id=++timerId;timers.set(id,fn);return id;},clearTimeout:id=>timers.delete(id),Date,
  saves:0,opened:[],deleted:[],openPlayer:id=>context.opened.push(id),deletePlayer:(id,options)=>context.deleted.push([id,options]),
  render:()=>context.renderResultBoard(get('cards')),save:()=>{context.saves++;context.snapshot=JSON.parse(JSON.stringify({players:context.players,previousPlayers:context.resultEntry.previousPlayers}));context.render();}
 };
 vm.createContext(context);
 vm.runInContext([
  between('function ink(','function normalizeResultRanks'),
  between('function resultTeamDefinitions','function syncResultRosterPlayer'),
  between('function moveTeamPlayer','function setupRankDrag'),
  between('function renderResultBoard','function render(){'),
  between('const COOP_PARTS','function missionNumber'),
  between('function setupSwipe','function animateRanking')
 ].join('\n'),context);
 context.render=()=>{get('cards').replaceChildren();context.renderResultBoard(get('cards'));};
 context.render();
 return {context,get,body,teams:()=>get('cards').children,hit:node=>{hit=node;},hold:()=>{const pending=[...timers.values()];timers.clear();pending.forEach(fn=>fn());}};
}
const content=team=>team.children[1],head=team=>content(team).children[0],chips=team=>content(team).children[1].children;

test('team and individual result buttons render 승 무 패 and update the selected result',()=>{
 for(const mode of ['team','win']){
  const a=fixture(mode),buttons=mode==='team'?head(a.teams()[0]).children[1].children:a.teams()[0].children[1].children[1].children;
  assert.deepEqual(buttons.map(b=>b.textContent),['승','무','패']);
  assert.equal(a.get('savePlay').disabled,true);
  buttons[0].onclick();
  assert.equal(a.context.players[0].winner,true);
  if(mode==='team'){
   assert.equal(a.context.players[1].winner,true);
   assert.equal(a.context.players[2].winner,false);
   assert.equal(head(a.teams()[0]).children[1].children[0].attributes['aria-pressed'],'true');
   assert.equal(a.get('savePlay').disabled,false);
   head(a.teams()[1]).children[1].children[2].onclick();
   assert.equal(a.get('savePlay').disabled,false);
   assert.deepEqual(a.context.players.map(player=>player.winner),[true,true,false,false]);
  }
 }
});

// 개인전: 한 사람의 승·무·패를 고르면 나머지 사람 결과도 채워져 바로 저장할 수 있다(실제 결과 보드로 확인).
test('an individual result choice fills every player result and enables SAVE',()=>{
 const label=player=>player.draw===true?'무':player.winner===true?'승':'패';
 const choices=(a,index)=>a.teams()[index].children[1].children[1].children;
 for(const [choice,expected] of [[0,['승','패','패','패']],[2,['패','승','승','승']],[1,['무','무','무','무']]]){
  const a=fixture('win');choices(a,0)[choice].onclick();
  assert.deepEqual(a.context.players.map(label),expected);
  assert.equal(a.get('scorelessBoardMode').textContent,'개인전 승패 기록 · 4/4');
  assert.equal(a.get('savePlay').disabled,false);
 }
 const changed=fixture('win');choices(changed,0)[0].onclick();
 const second=changed.teams().findIndex(card=>card.dataset.playerId==='a2');choices(changed,second)[0].onclick();
 assert.deepEqual(changed.context.players.map(label),['패','승','패','패']);
 assert.equal(changed.get('savePlay').disabled,false);
});

test('team colors use distinct existing random player colors and survive rendering and draft restoration',()=>{
 const a=fixture(),before=a.teams().map(team=>team.style['--team-color']);
 assert.deepEqual(before,['#ffcc00','#52c7ef','#45d9a0']);
 a.context.save();a.context.players=JSON.parse(JSON.stringify(a.context.snapshot.players));a.context.render();
 assert.deepEqual(a.teams().map(team=>team.style['--team-color']),before);
});

test('short taps keep name editing and chip deletion without activating drag',()=>{
 const a=fixture(),chip=chips(a.teams()[0])[0];
 chip.emit('pointerdown');chip.emit('pointerup');a.hold();
 assert.equal(chip.emit('click').prevented,undefined);
 chip.children[0].onclick();chip.children[1].onclick();
 assert.deepEqual(a.context.opened,['a1']);assert.equal(a.context.deleted[0][0],'a1');assert.equal(a.context.deleted[0][1].confirm,false);
 assert.equal(a.body.children.length,0);assert.equal(a.context.saves,0);assert.deepEqual(a.context.vibrations,[]);
});

test('long press shows a detached preview, highlights target, moves once and suppresses the tap',()=>{
 const a=fixture(),team=a.teams()[0],chip=chips(team)[0],target=a.teams()[1];
 // The same pointer bubbles to the card, but a chip must never start its deletion swipe.
 chip.emit('pointerdown');team.emit('pointerdown',{target:chip});a.hold();
 assert.equal(chip.attributes['aria-grabbed'],'true');assert.equal(a.body.children.length,1);assert.deepEqual(a.context.vibrations,[60]);
 chip.emit('lostpointercapture',{target:chip.children[0]});
 assert.equal(chip.attributes['aria-grabbed'],'true');
 a.hit(target);chip.emit('pointermove',{clientX:110,clientY:260});team.emit('pointermove',{clientX:110,clientY:260,target:chip});
 assert.equal(target.classList.contains('team-drop-target'),true);
 assert.equal(content(team).style.transform,'');
 chip.emit('pointerup',{clientX:110,clientY:260});team.emit('pointerup',{clientX:110,clientY:260,target:chip});
 assert.equal(a.context.players.find(p=>p.id==='a1').teamId,'b');assert.equal(a.context.players.length,4);
 assert.equal(a.context.saves,1);assert.equal(a.body.children.length,0);assert.equal(chip.emit('click').prevented,true);
 assert.equal(a.context.snapshot.players.find(p=>p.id==='a1').teamId,'b');
 a.context.players=JSON.parse(JSON.stringify(a.context.snapshot.players));a.context.render();
 assert.equal(chips(a.teams().find(t=>t.dataset.teamId==='b')).length,2);
});

test('first mobile touch defers haptics until release activates the page, without requiring another tap',()=>{
 const a=fixture(),chip=chips(a.teams()[0])[0];
 a.context.navigator.userActivation={hasBeenActive:false};
 chip.emit('pointerdown');a.hold();
 assert.equal(chip.attributes['aria-grabbed'],'true');assert.deepEqual(a.context.vibrations,[]);
 a.hit(a.teams()[1]);chip.emit('pointermove',{clientY:260});
 a.context.navigator.userActivation.hasBeenActive=true;chip.emit('pointerup',{clientY:260});
 assert.deepEqual(a.context.vibrations,[60]);assert.equal(a.context.players[0].teamId,'b');
});
test('rejected haptic call retries once on release; accepted haptics do not repeat',()=>{
 for(const rejected of [true,false]){
  const a=fixture(),chip=chips(a.teams()[0])[0];let attempts=0;
  a.context.navigator.vibrate=()=>{attempts++;return rejected?attempts>1:true;};
  chip.emit('pointerdown');a.hold();chip.emit('pointerup');
  assert.equal(attempts,rejected?2:1);
 }
});
test('unsupported or blocked haptics never interrupt visual selection or dropping',()=>{
 for(const vibrate of [undefined,()=>false,()=>{throw new Error('blocked');}]){
  const a=fixture(),chip=chips(a.teams()[0])[0];
  a.context.navigator.vibrate=vibrate;
  chip.emit('pointerdown');a.hold();
  assert.equal(chip.attributes['aria-grabbed'],'true');assert.equal(a.body.children.length,1);
  a.hit(a.teams()[1]);chip.emit('pointermove',{clientY:260});chip.emit('pointerup',{clientY:260});
  assert.equal(a.context.players.find(p=>p.id==='a1').teamId,'b');assert.equal(a.context.saves,1);assert.equal(a.body.children.length,0);
 }
});

test('cancelled, outside and last-member drops preserve membership',()=>{
 for(const kind of ['cancel','capture-loss','outside','last']){
  const a=fixture(),chip=chips(a.teams()[kind==='last'?1:0])[0];
  chip.emit('pointerdown');a.hold();a.hit(kind==='outside'?null:a.teams()[2]);chip.emit('pointermove',{clientY:400});
  chip.emit(kind==='cancel'?'pointercancel':kind==='capture-loss'?'lostpointercapture':'pointerup',{clientY:400});
  assert.equal(a.context.saves,0);assert.equal(a.context.players[0].teamId,'a');assert.equal(a.context.players[2].teamId,'b');assert.equal(a.body.children.length,0);
  if(kind==='last')assert.match(a.get('scorelessBoardError').textContent,/한 명 이상/);
 }
});

test('team swipe deletes its whole roster from live and base state and persists without touching other names or scores',()=>{
 const a=fixture(),team=a.teams()[0];
 team.emit('pointerdown',{target:head(team)});team.emit('pointermove',{clientX:60});
 assert.equal(content(team).style.transform,'translateX(-140px)');
 team.emit('pointerup',{clientX:60});
 assert.equal(a.context.saves,1);assert.deepEqual(Array.from(a.context.players,p=>p.id),['b1','c1']);
 assert.deepEqual(Array.from(a.context.resultEntry.previousPlayers,p=>[p.name,p.score]),[['누리',12],['퍼니',12]]);
 assert.deepEqual(a.context.snapshot.previousPlayers.map(p=>p.id),['b1','c1']);
 const last=a.teams()[0];last.emit('pointerdown');last.emit('pointermove',{clientX:60});last.emit('pointerup',{clientX:60});
 assert.equal(a.context.saves,1);assert.equal(a.context.players.length,2);assert.match(a.get('scorelessBoardError').textContent,/최소 2팀/);
});

test('short, vertical and cancelled team swipes never delete',()=>{
 for(const kind of ['short','vertical','cancel']){
  const a=fixture(),team=a.teams()[0];
  team.emit('pointerdown');const end=kind==='short'?{clientX:180}:kind==='vertical'?{clientX:190,clientY:250}:{clientX:80};
  team.emit('pointermove',end);team.emit(kind==='cancel'?'pointercancel':'pointerup',end);
  assert.equal(a.context.players.length,4);assert.equal(a.context.saves,0);
 }
});

test('mission board taps log failures and successes, advance missions, undo and update the save CTA',()=>{
 const a=fixture('coop');a.context.resultEntry.missionAttempts=[];a.context.resultEntry.missionCurrent=1;vm.runInContext(between('function missionNumber','window.ScoreCounter'),a.context);a.context.render();
 const find=label=>{let hit=null;const visit=n=>{if(hit)return;if(n.attributes?.['aria-label']===label)hit=n;for(const child of n.children||[])visit(child);};visit(a.get('cards'));return hit;};
 const entry=a.context.resultEntry;assert.equal(a.get('saveScorelessPlay').disabled,true);assert.equal(a.get('saveScorelessPlay').textContent,'미션 결과 선택');assert.equal(find('이전 미션').disabled,true);assert.equal(find('마지막 미션 결과 되돌리기').disabled,true);
 find('미션 1 실패').onclick();find('미션 1 성공').onclick();assert.equal(entry.missionCurrent,2);assert.equal(entry.cooperativeResult,'success');
 find('미션 2 실패').onclick();assert.equal(entry.missionCurrent,2);find('마지막 미션 결과 되돌리기').onclick();assert.equal(entry.missionAttempts.length,2);assert.equal(entry.missionCurrent,2);
 find('다음 미션').onclick();assert.equal(entry.missionCurrent,3);find('미션 3 실패').onclick();
 assert.deepEqual(JSON.parse(JSON.stringify(entry.missionAttempts)),[{mission:1,result:'failure'},{mission:1,result:'success'},{mission:3,result:'failure'}]);
 assert.equal(a.get('saveScorelessPlay').disabled,false);assert.equal(a.get('saveScorelessPlay').textContent,'끝내고 저장 · 시도 3 · 클리어 1');assert.equal(a.get('scorelessBoardMode').textContent,'협력 미션 기록 · 미션 3');
 const texts=[];const visit=n=>{if(String(n.className||'').split(' ').includes('mission-chip'))texts.push(n.textContent);for(const child of n.children||[])visit(child);};visit(a.get('cards'));assert.deepEqual(texts,['미션 1 · ✗ ✓','미션 3 · ✗']);
 for(let i=0;i<3;i++)find('마지막 미션 결과 되돌리기').onclick();assert.equal(entry.cooperativeResult,undefined);assert.equal(entry.missionCurrent,1);assert.equal(a.get('saveScorelessPlay').disabled,true);
});
test('co-op item chips turn on only the inputs a game needs, keep scenario and difficulty apart, and lock while missions are logged',()=>{
 const a=fixture('coop');vm.runInContext(between('function missionNumber','window.ScoreCounter'),a.context);const switched=[];a.context.coopContext={setMission:(on,parts)=>switched.push([on,parts])};a.context.scenarioLevelOpen=false;a.context.resultEntry.coopParts=[];a.context.render();
 const nodes=()=>{const list=[];const visit=n=>{list.push(n);for(const child of n.children||[])visit(child);};visit(a.get('cards'));return list;};
 const chip=label=>nodes().find(n=>n.className==='coop-part-chip'&&n.textContent===label),has=label=>nodes().some(n=>n.attributes?.['aria-label']===label),entry=()=>a.context.resultEntry;
 assert.deepEqual(['시나리오','난이도','결말','공동 점수','미션별'].map(label=>chip(label).attributes['aria-pressed']),['false','false','false','false','false']);
 assert.equal(has('공동 점수'),false);assert.equal(has('결말 이름'),false);assert.equal(has('이전 시나리오'),false);assert.ok(has('협력 전체 성공'));
 chip('난이도').onclick();chip('결말').onclick();chip('공동 점수').onclick();
 assert.equal(JSON.stringify(entry().coopParts),'["difficulty","ending","score"]');assert.ok(has('결말 이름'));assert.ok(has('공동 점수'));assert.ok(nodes().some(n=>n.attributes?.['aria-label']?.startsWith('난이도 ')));
 has('협력 전체 성공')&&nodes().find(n=>n.attributes?.['aria-label']==='협력 전체 성공').onclick();assert.equal(a.get('saveScorelessPlay').disabled,true);
 nodes().find(n=>n.attributes?.['aria-label']==='난이도 어려움').onclick();assert.equal(entry().difficulty,'어려움');assert.equal(a.get('saveScorelessPlay').disabled,false);
 chip('시나리오').onclick();assert.equal(JSON.stringify(entry().coopParts),'["scenario","ending","score"]');assert.equal('difficulty' in entry(),false);assert.equal(entry().scenario,1);assert.ok(has('다음 시나리오'));
 entry().sharedScore=5;chip('공동 점수').onclick();assert.equal('sharedScore' in entry(),false);assert.equal(has('공동 점수'),false);
 chip('미션별').onclick();assert.equal(JSON.stringify(switched.at(-1)),'[true,[]]');
 entry().missionAttempts=[{mission:1,result:'success'}];entry().missionCurrent=2;a.context.render();assert.equal(chip('미션별').attributes['aria-pressed'],'true');assert.equal(chip('미션별').disabled,true);assert.equal(chip('결말').disabled,true);
 entry().missionAttempts=[];a.context.render();assert.equal(chip('미션별').disabled,false);chip('결말').onclick();assert.equal(JSON.stringify(switched.at(-1)),'[false,["ending"]]');
});
test('role mode toggles the hidden side, opens the editor on long press, and keeps side names behind a rename link',()=>{
 const {context,get,hold}=fixture('team');
 context.players.splice(0,context.players.length,{id:'p1',name:'가',color:'#ffcc00',score:null,teamId:'team-2',teamName:'시민'},{id:'p2',name:'나',color:'#52c7ef',score:null,teamId:'team-2',teamName:'시민'},{id:'p3',name:'다',color:'#45d9a0',score:null,teamId:'team-2',teamName:'시민'});
 context.resultEntry.roleSides=[{id:'team-1',name:'스파이'},{id:'team-2',name:'시민'}];context.render();
 const board=()=>get('cards').children[0],wins=()=>board().querySelectorAll('.role-win'),people=()=>board().querySelectorAll('.role-player'),names=()=>board().querySelectorAll('.role-names')[0];
 assert.equal(board().className,'role-result');assert.equal(names(),undefined);assert.deepEqual(wins().map(b=>[b.textContent,b.disabled]),[['스파이 승',true],['시민 승',true]]);assert.equal(get('savePlay').disabled,true);
 people()[0].onclick();assert.deepEqual(context.players.map(p=>[p.teamId,p.teamName]),[['team-1','스파이'],['team-2','시민'],['team-2','시민']]);assert.deepEqual(wins().map(b=>b.disabled),[false,false]);
 wins()[0].onclick();assert.deepEqual(context.players.map(p=>p.winner),[true,false,false]);assert.equal(wins()[0].attributes['aria-pressed'],'true');assert.equal(get('savePlay').disabled,false);
 people()[1].onclick();assert.deepEqual(context.players.map(p=>p.winner),[undefined,undefined,undefined]);assert.equal(get('savePlay').disabled,true);
 const pressed=people()[2];pressed.emit('pointerdown');hold();assert.deepEqual(context.opened,['p3']);pressed.onclick();assert.equal(context.players[2].teamId,'team-2');
 board().querySelectorAll('.role-rename')[0].onclick();const hiddenName=names().children[0];hiddenName.value='첩자';hiddenName.onchange();assert.equal(context.resultEntry.roleSides[0].name,'첩자');assert.deepEqual(context.players.map(p=>p.teamName),['첩자','첩자','시민']);
 names().children[1].value='첩자';names().children[1].onchange();assert.equal(context.resultEntry.roleSides[1].name,"시민");
});
test('mighty board picks lead, bid, trump and friend, scores zero-sum rounds, undoes and updates the save CTA',()=>{
 const a=fixture('coop');a.context.players.push({id:'d1',name:'하늘',color:'#e86b70',score:null});vm.runInContext(between('// 마이티 기록(설명서','function renderResultBoard'),a.context);
 Object.assign(a.context.resultEntry,{mode:'mighty',mightyRounds:[],mightyPick:vm.runInContext('mightyBlankPick()',a.context)});a.context.render();
 const all=()=>{const list=[];const visit=n=>{list.push(n);for(const child of n.children||[])visit(child);};visit(a.get('cards'));return list;};
 const rows=()=>all().filter(n=>String(n.className).split(' ').includes('mighty-chips')),tap=(row,text)=>rows()[row].children.find(b=>b.textContent===text).onclick(),find=label=>all().find(n=>n.attributes?.['aria-label']===label);
 const totals=()=>all().filter(n=>n.className==='mighty-total').map(n=>n.textContent),deltas=()=>all().filter(n=>n.className==='mighty-delta').map(n=>n.textContent),entry=a.context.resultEntry;
 assert.equal(a.get('saveScorelessPlay').disabled,true);assert.equal(a.get('saveScorelessPlay').textContent,'판 결과 선택');assert.deepEqual(deltas(),[],'no change shown before the first round');
 const up=(label,times)=>{for(let i=0;i<times;i++)find(label).onclick();},win=()=>find('이번 판 성공'),lose=()=>find('이번 판 실패'),preview=(b=win())=>[b.children[0].textContent,b.children[1].textContent];
 assert.equal(win().disabled,true);assert.equal(lose().disabled,true);assert.deepEqual(preview(),['성공','고를 것 · 주공 · 기루다 · 프렌드'],'a closed button names what is still missing');
 // 설명서 예: 스페이드 15, 프렌드, 16점 → 주공 6×2, 프렌드 6, 야당 각 −6
 tap(0,'솔');up('공약 1 높이기',2);tap(1,'♠');assert.deepEqual(preview(lose()),['실패','고를 것 · 프렌드']);assert.deepEqual(rows()[2].children.map(b=>b.textContent),['겨울','누리','퍼니','하늘','노프렌드'],'friend excludes the lead');
 tap(2,'누리');assert.equal(win().disabled,false);assert.equal(lose().disabled,false,'both results are open once lead, trump and friend are picked');
 assert.deepEqual(preview(),['성공','15점 · 주공 +10 · 프렌드 +5'],'team points start at the bid');assert.deepEqual(preview(lose()),['실패','14점 · 주공 −2 · 프렌드 −1'],'fail without points falls one short of the bid');
 up('여당 득점 1 높이기',1);assert.deepEqual(preview(),['성공','16점 · 주공 +12 · 프렌드 +6']);assert.deepEqual(preview(lose()),['실패','14점 · 주공 −2 · 프렌드 −1']);win().onclick();
 assert.deepEqual(totals(),['52','34','46','34','34'],'everyone starts at 40');assert.deepEqual(deltas(),['+12','−6','+6','−6','−6'],'last round change sits next to each total');assert.deepEqual(JSON.parse(JSON.stringify(entry.mightyPick)),{lead:'',friend:null,bid:13,trump:'',taken:null,out:''},'picks reset after a round');
 // 설명서 예2: 클로버 14 노프렌드, 14점 → 4를 8배(32), 야당 각 −8
 tap(0,'퍼니');up('공약 1 높이기',1);tap(1,'♣');tap(2,'노프렌드');assert.deepEqual(preview(),['성공','14점 · 주공 +32']);win().onclick();
 assert.deepEqual(totals(),['44','26','38','66','26']);
 // 설명서 패배 예2: 다이아 17, 9점(백런) → 8의 2배 16, 주공 −32, 프렌드 −16
 tap(0,'하늘');up('공약 1 높이기',4);tap(1,'♦');tap(2,'겨울');up('여당 득점 1 낮추기',8);assert.deepEqual(preview(lose()),['실패 · 백런','9점 · 주공 −32 · 프렌드 −16']);assert.deepEqual(preview(),['성공','17점 · 주공 +14 · 프렌드 +7'],'success with low points counts as the bid');
 up('여당 득점 1 높이기',3);assert.deepEqual(preview(lose()),['실패','12점 · 주공 −10 · 프렌드 −5'],'no back run above 10');up('여당 득점 1 낮추기',3);lose().onclick();
 assert.deepEqual(totals(),['60','10','54','82','−6']);assert.deepEqual(deltas(),['+16','−16','+16','+16','−32']);
 // 런·노기루다·노프렌드 중복: 공약 20 노기루다 노프렌드 20점 → 10×2×2×2=80, 주공 4배
 tap(0,'솔');up('공약 1 높이기',7);find('공약 1 높이기').disabled||assert.fail('bid tops at 20');all().find(n=>n.textContent==='노기루다 ×2').onclick();tap(2,'노프렌드');assert.deepEqual(preview(),['성공 · 런','20점 · 주공 +320']);
 up('공약 1 낮추기',9);assert.equal(find('공약 1 낮추기').disabled,true,'bid floor is 11');
 for(const round of entry.mightyRounds)assert.equal(Object.values(round.points).reduce((x,y)=>x+y,0),0);
 const chips=all().filter(n=>String(n.className).split(' ').includes('mission-chip')).map(n=>n.textContent);assert.deepEqual(chips,['1판 · 솔+누리 15♠ ✓','2판 · 퍼니 노프렌드 14♣ ✓','3판 · 하늘+겨울 17♦ ✗']);
 assert.equal(a.get('saveScorelessPlay').disabled,false);assert.equal(a.get('saveScorelessPlay').textContent,'끝내고 저장 · 3판');assert.equal(a.get('scorelessBoardMode').textContent,'마이티 기록');
 find('마지막 판 되돌리기').onclick();assert.deepEqual(totals(),['44','26','38','66','26']);assert.deepEqual(deltas(),['−8','−8','−8','+32','−8'],'undo shows the round before');
 // 6인: 쉬는 사람은 점수 없음 · 4인: 가상 플레이어 자리
 const points=(round,ids)=>JSON.parse(JSON.stringify(a.context.mightyPoints(round,ids)));
 assert.deepEqual(points({lead:'a',friend:'b',bid:15,trump:'S',taken:16,out:'f'},['a','b','c','d','e','f']),{c:-6,d:-6,e:-6,b:6,a:12});
 assert.deepEqual(points({lead:'a',friend:'_virtual',bid:15,trump:'S',taken:16},['a','b','c','d']),{b:-6,c:-6,d:-6,a:12});
 assert.deepEqual(points({lead:'a',friend:'',bid:15,trump:'none',taken:13},['a','b','c','d']),{b:2,c:2,d:2,a:-8},'no-trump does not double a loss');
});
test('players added during a result entry land where the current mode shows them',()=>{
 const {context}=fixture('team');
 const added=context.placeResultPlayer({id:'n1',name:'새봄',score:null});
 assert.equal(added.teamId,'b','team mode puts a new player into the smallest team');
 context.resultEntry.roleSides=[{id:'team-1',name:'마피아'},{id:'team-2',name:'시민'}];
 assert.equal(context.placeResultPlayer({id:'n2',name:'나무',score:null}).teamName,'시민','role mode puts a new player on the open side');
 context.resultEntry={mode:'rank',previousPlayers:[]};
 const ranked=context.placeResultPlayer({id:'n3',name:'나비',score:null});
 assert.equal(ranked.rank,context.players.length+1);assert.equal(ranked.winner,false);
});

test('tichu board shows big team totals, one row per player for calls and first out, card slider, 1-2 finish, undo and substitutes',()=>{
 const a=fixture('coop');a.context.players.splice(3,1,{id:'d1',name:'하늘',color:'#e86b70',score:null});vm.runInContext(between('// 마이티 기록(설명서','function renderResultBoard'),a.context);
 Object.assign(a.context.resultEntry,{mode:'tichu',tichuRounds:[],tichuTeams:null,tichuPick:vm.runInContext('tichuBlankPick()',a.context)});a.context.render();
 const all=()=>{const list=[];const visit=n=>{list.push(n);for(const child of n.children||[])visit(child);};visit(a.get('cards'));return list;};
 const find=label=>all().find(n=>n.attributes?.['aria-label']===label),cls=c=>all().filter(n=>String(n.className).split(' ').includes(c));
 const teamTotals=()=>cls('tichu-team-total').map(n=>n.textContent),totals=()=>all().filter(n=>n.className==='mighty-total').map(n=>n.textContent),titles=()=>cls('tichu-team-title').map(n=>n.children.map(c=>c.textContent).join(' ')),cards=()=>all().filter(n=>String(n.className).includes('scoreless-result-card')),entry=a.context.resultEntry;
 assert.deepEqual(JSON.parse(JSON.stringify(entry.tichuTeams)),[['a1','b1'],['a2','d1']],'default seats 1·3 vs 2·4');assert.deepEqual(titles(),['A팀 솔 · 누리','B팀 겨울 · 하늘']);assert.deepEqual(teamTotals(),['0','0']);assert.equal(cards().length,0,'team scores live only in the top scoreboard, no duplicate cards');
 assert.equal(a.get('saveScorelessPlay').disabled,true);assert.equal(a.get('scorelessBoardMode').textContent,'티츄 기록');assert.equal(find('이번 판 기록').disabled,false,'a plain round needs no first out');
 cls('mighty-chips')[0].children.find(b=>b.textContent==='겨울').onclick();assert.deepEqual(JSON.parse(JSON.stringify(entry.tichuTeams)),[['a1','a2'],['b1','d1']],'partner pick before the first round');
 assert.deepEqual(cls('tichu-who').map(n=>n.children[0].textContent),['솔','겨울','누리','하늘'],'rows are grouped by team');
 find('솔 스몰 티츄').onclick();assert.equal(find('이번 판 기록').disabled,true,'a call needs first out');find('솔 1등').onclick();
 const slider=cls('tichu-slider')[0];slider.value='60';slider.onchange();assert.equal(find('이번 판 기록').children[1].textContent,'A팀 +160 · B팀 +40');find('이번 판 기록').onclick();
 assert.deepEqual(teamTotals(),['160','40']);assert.deepEqual(JSON.parse(JSON.stringify(entry.tichuPick)),{calls:{},first:'',oneTwo:false,cards:50},'picks reset after a round');
 assert.equal(cls('mighty-chips').length,0,'teams lock after the first round');assert.ok(cls('tichu-team-foot')[0].children[1].textContent.includes('+160'),'last round delta');
 find('하늘 스몰 티츄').onclick();find('하늘 라지 티츄').onclick();assert.deepEqual(JSON.parse(JSON.stringify(entry.tichuPick.calls)),{d1:'grand'},'one call per player');find('하늘 스몰 티츄').onclick();
 assert.equal(find('원투'),undefined,'1-2 finish appears only after first out');find('하늘 1등').onclick();find('원투').onclick();assert.equal(find('A팀 카드 점수 5 높이기').disabled,true);assert.equal(cls('tichu-slider')[0].disabled,true);find('이번 판 기록').onclick();
 assert.deepEqual(teamTotals(),['160','340']);
 const chips=cls('mission-chip').map(n=>n.children.map(c=>c.textContent).join(''));assert.deepEqual(chips,['1판 · A 160 : B 40 · 솔 스몰✓ +100','2판 · A 0 : B 300 · 원투 +200 · 하늘 스몰✓ +100'],'chips show what each call and 1-2 finish added');
 assert.equal(a.get('saveScorelessPlay').disabled,false);assert.equal(a.get('saveScorelessPlay').textContent,'끝내고 저장 · 2판');
 find('A팀 카드 점수 5 낮추기').onclick();assert.equal(entry.tichuPick.cards,45);
 find('마지막 판 되돌리기').onclick();assert.deepEqual(teamTotals(),['160','40']);
 a.context.players.splice(3,1);a.context.render();assert.equal(a.get('saveScorelessPlay').disabled,true,'saving needs four players');assert.equal(a.get('saveScorelessPlay').textContent,'4명이 필요합니다');assert.equal(find('이번 판 기록').disabled,true);
 a.context.players.push({id:'e1',name:'초롱',color:'#45d9a0',score:null});a.context.render();assert.deepEqual(teamTotals(),['160','40'],'a substitute takes over the team score');assert.deepEqual(titles(),['A팀 솔 · 겨울','B팀 누리 · 초롱']);find('초롱 수정 또는 삭제').onclick();assert.equal(a.context.opened.at(-1),'e1','tapping a member opens that player');assert.equal(a.get('saveScorelessPlay').disabled,false);
 const saved=JSON.parse(JSON.stringify(entry.tichuRounds));assert.ok(Object.keys(saved[0].points).includes('d1'));assert.equal(a.context.validTichuRounds(saved,['a1','a2','b1','e1']).length,1,'restoring keeps rounds that include a removed player');
 assert.equal(a.context.validMightyRounds([{lead:'gone',friend:'',bid:13,trump:'S',result:'success',points:{gone:4,a1:-1}}],['a1']).length,1,'mighty restore keeps them too');
 a.context.savedSignature=vm.runInContext('boardSignature()',a.context);a.context.render();assert.equal(a.get('saveScorelessPlay').disabled,true,'unchanged after saving: no duplicate save');assert.equal(a.get('savePlay').disabled,true);assert.equal(a.get('saveScorelessPlay').textContent,'저장됨 · 바꾸면 다시 저장');
 find('솔 스몰 티츄').onclick();find('솔 1등').onclick();assert.equal(a.get('saveScorelessPlay').disabled,true,'an unrecorded pick is not a change');
 find('이번 판 기록').onclick();assert.equal(a.get('saveScorelessPlay').disabled,false,'a new round allows saving again');assert.equal(a.get('saveScorelessPlay').textContent,'끝내고 저장 · 2판');
 const ids=['a1','a2','b1','e1'],pick=(fn,value)=>JSON.parse(JSON.stringify(a.context[fn](value,ids)));
 assert.deepEqual(pick('restoredTichuPick',{calls:{a1:'grand',gone:'tichu',a2:'big'},first:'a2',oneTwo:true,cards:65}),{calls:{a1:'grand'},first:'a2',oneTwo:true,cards:65},'an unrecorded pick survives a reload');
 assert.deepEqual(pick('restoredTichuPick',{calls:[],first:'gone',oneTwo:true,cards:72}),{calls:{},first:'',oneTwo:false,cards:50},'invalid parts fall back to blank');assert.deepEqual(pick('restoredTichuPick',null),{calls:{},first:'',oneTwo:false,cards:50});
 assert.deepEqual(pick('restoredMightyPick',{lead:'a1',friend:'a1',bid:15,trump:'H'}),{lead:'a1',friend:null,bid:15,trump:'H',taken:null,out:''});assert.deepEqual(pick('restoredMightyPick',{lead:'a1',friend:'_virtual',bid:11,trump:'S',taken:7,out:'b1'}),{lead:'a1',friend:'_virtual',bid:11,trump:'S',taken:7,out:''},'4 players keep the virtual friend, no sitter');assert.deepEqual(pick('restoredMightyPick',{lead:'b1',friend:'',bid:30,trump:'X'}),{lead:'b1',friend:'',bid:13,trump:'',taken:null,out:''});
});
