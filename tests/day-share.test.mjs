import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.document={createElement:()=>({})};
const {gameStory,wholeCover,dayStories}=await import('../day-share.js');
const {gameKey}=await import('../records-core.js');
const K=name=>gameKey({name,bggId:''});
const profile={primary:'나',aliases:[]};
const at=(date,hour)=>`${date}T${String(hour).padStart(2,'0')}:00:00Z`;
const scored=(id,date,hour,scores,game='카탄',extra={})=>({id,date,createdAt:at(date,hour),game:{name:game,bggId:''},rule:'highest',players:Object.entries(scores).map(([name,score],i)=>({id:'p'+i,name,score})),...extra});
const won=(id,date,hour,names,winner,game='할리갈리')=>({id,date,createdAt:at(date,hour),game:{name:game,bggId:''},rule:'highest',players:names.map((name,i)=>({id:'p'+i,name,score:null,winner:name===winner}))});
const titles=story=>story.stories.map(item=>item.title);

test('score game: personal best, blowout, win chart and players, no smallest-margin card; names hidden in public',()=>{
 const raw=[scored('o1','2026-10-01',10,{나:40,김민수:30}),scored('o2','2026-10-02',10,{나:42,김민수:35}),scored('o3','2026-10-03',10,{나:41,김민수:20}),
  scored('t1','2026-10-10',10,{나:60,김민수:40}),scored('t2','2026-10-10',11,{나:30,김민수:31})];
 const story=gameStory(raw,'2026-10-10',K('카탄'),profile,{locale:'ko-KR'});
 assert.equal(story.todayLine,'오늘 2판 · 통산 5판');
 assert.deepEqual(titles(story),['개인 최고점 갱신','가장 큰 점수 차','평균 우승 점수 대비','최근 성적','참여자']);
 assert.deepEqual(story.stories[0],{title:'개인 최고점 갱신',headline:'나* 60점',detail:'이전 42'});
 assert.deepEqual(story.stories.find(item=>item.kind==='players'),{kind:'players',lang:'ko',title:'참여자',headline:'나*, 김**',detail:''});
 assert.deepEqual(story.chart.rows.map(row=>[row.label,row.value]),[['나*',1],['김**',1]]);
 assert.ok(!titles(gameStory(raw,'2026-10-10',K('카탄'),profile,{locale:'ko-KR',mask:false})).includes('가장 적은 점수 차'));
 const single=gameStory([scored('s1','2026-10-10',10,{나:40,김민수:52})],'2026-10-10',K('카탄'),profile,{locale:'ko-KR'});
 assert.deepEqual(single.stories[0],{title:'오늘의 우승자',headline:'김** 52점',detail:''});
 assert.deepEqual(titles(gameStory([scored('s1','2026-10-10',10,{나:40,김민수:52})],'2026-10-10',K('카탄'),profile,{locale:'ko-KR',mask:false,full:true})),['오늘의 우승자','가장 큰 점수 차'],'the ranking table already lists the players');
 const quiet=gameStory(raw,'2026-10-10',K('카탄'),profile,{locale:'ko-KR',winners:false});
 assert.equal(quiet.chart,null);assert.deepEqual(quiet.stories.map(item=>[item.title,item.headline]),[['참여자','나*, 김**']]);
});

test('first play and streak and new all-time leader for win/lose games',()=>{
 const first=gameStory([won('a','2026-10-10',10,['나','지영'],'지영')],'2026-10-10',K('할리갈리'),profile,{locale:'ko-KR'});
 assert.deepEqual(first.stories.map(item=>[item.title,item.headline]),[['오늘의 우승자','지*'],['참여자','나*, 지*']]);assert.ok(first.isNew);
 const raw=[won('o0','2026-09-30',10,['나','지영'],'지영'),won('o1','2026-10-01',10,['나','지영'],'지영'),won('o2','2026-10-02',10,['나','지영'],'나'),won('t1','2026-10-10',10,['나','지영'],'나'),won('t2','2026-10-10',11,['나','지영'],'나')];
 const story=gameStory(raw,'2026-10-10',K('할리갈리'),profile,{locale:'en-US'});
 assert.deepEqual(story.stories.slice(0,2).map(item=>[item.title,item.headline]),[['Win streak','나* · 3 in a row'],['Most wins overall','나*']]);
});

test('hidden-role games: most often mafia, wins by side and best liar',()=>{
 const night=(id,hour,mafia,mafiaWin)=>({id,date:'2026-10-10',createdAt:at('2026-10-10',hour),game:{name:'마피아',bggId:''},rule:'highest',players:['나','지영','민수','철수'].map((name,i)=>({id:'p'+i,name,score:null,teamId:name===mafia?'team-1':'team-2',teamName:name===mafia?'마피아':'시민',winner:(name===mafia)===mafiaWin}))});
 const raw=[night('a',10,'지영',true),night('b',11,'지영',false),night('c',12,'나',true)];
 const story=gameStory(raw,'2026-10-10',K('마피아'),profile,{locale:'ko-KR'});
 assert.equal(story.todayLine,'오늘 3판 · 통산 3판');
 assert.deepEqual(story.stories.map(item=>[item.title,item.headline,item.detail]),[['마피아 역할 최다','지*','2번'],['최고의 블러퍼','지*','마피아 1승'],['참여자','나*, 지*, 민*, 철*','']]);
 assert.deepEqual(story.chart.rows.map(row=>[row.label,row.value]).sort(),[['마피아',2],['시민',1]]);
 assert.deepEqual(gameStory(raw,'2026-10-10',K('마피아'),profile,{locale:'ko-KR',winners:false}).stories.map(item=>item.title),['마피아 역할 최다','참여자']);
});

test('co-op missions chart each attempt, hold\'em totals show only the leaders',()=>{
 const crew=(id,hour,attempts)=>({id,date:'2026-10-10',createdAt:at('2026-10-10',hour),game:{name:'더 크루',bggId:''},rule:'cooperative',cooperativeResult:'success',missionAttempts:attempts,players:[{id:'a',name:'나',score:null}]});
 const ok=m=>({mission:m,result:'success'}),fail=m=>({mission:m,result:'failure'});
 const story=gameStory([crew('a',10,[ok(5),fail(6),fail(6)]),crew('b',11,[ok(6),ok(7)])],'2026-10-10',K('더 크루'),profile,{locale:'ko-KR',winners:false});
 assert.deepEqual(story.chart.rows.map(row=>[row.label,row.marks.map(Number).join('')]),[['미션 5','1'],['미션 6','001'],['미션 7','1']]);
 assert.equal(story.stories.find(item=>item.title==='오늘의 미션').headline,'미션 3개 클리어');
 const hand=(id,hour,a,b)=>scored(id,'2026-10-10',hour,{나:a,김민수:b},'홀덤');
 const holdem=gameStory([hand('h1',10,30,-30),hand('h2',11,-10,10),hand('h3',12,5,-5)],'2026-10-10',K('홀덤'),profile,{locale:'ko-KR'});
 assert.deepEqual(holdem.chart.rows.map(row=>[row.label,row.text]),[['나*','+25']]);assert.equal(holdem.stories.find(item=>item.title==='한 판 최대 획득').headline,'나* +30');
});

test('campaign co-op: today names the scenario, progress shows only same-day plays per scenario and the next one',()=>{
 const play=(id,date,hour,scenario,result)=>({id,date,createdAt:at(date,hour),game:{name:'팬데믹 레거시',bggId:''},rule:'cooperative',scenario,cooperativeResult:result,players:[{id:'a',name:'나',score:null},{id:'b',name:'김민수',score:null}]});
 const raw=[play('p0','2026-10-01',10,1,'failure'),play('p1','2026-10-10',10,1,'failure'),play('p2','2026-10-10',11,1,'success')];
 const story=gameStory(raw,'2026-10-10',K('팬데믹 레거시'),profile,{locale:'ko-KR',winners:false});
 const today=story.stories.find(item=>item.title==='오늘의 시나리오'),camp=story.stories.find(item=>item.title==='시나리오 진행');
 assert.equal(today.headline,'시나리오 1');assert.equal(today.detail,'3번째 시도에 클리어');
 assert.deepEqual(camp.marks.map(group=>[group.label,group.marks.map(Number).join('')]),[['1','01']]);
 assert.equal(camp.headline,'시나리오 1개 클리어');assert.equal(camp.detail,'다음 시나리오 2');
 const failed=gameStory([...raw,play('p3','2026-10-12',10,2,'failure')],'2026-10-12',K('팬데믹 레거시'),profile,{locale:'ko-KR',winners:false});
 assert.equal(failed.stories.find(item=>item.title==='시나리오 진행').detail,'시나리오 2 재도전');assert.equal(failed.stories.find(item=>item.title==='오늘의 시나리오').detail,'실패');assert.deepEqual(failed.stories.find(item=>item.title==='시나리오 진행').marks.map(group=>[group.label,group.marks.map(Number).join('')]),[['2','0']]);
 // 성공을 먼저, 실패를 나중에 등록해도 깬 시나리오는 다음 시나리오로 안내하고 실패 칸도 보인다.
 const flipped=gameStory([play('q1','2026-10-10',10,1,'success'),play('q2','2026-10-10',11,1,'failure')],'2026-10-10',K('팬데믹 레거시'),profile,{locale:'ko-KR',winners:false}),progress=flipped.stories.find(item=>item.title==='시나리오 진행');
 assert.deepEqual(progress.marks.map(group=>[group.label,group.marks.map(Number).join('')]),[['1','10']]);assert.equal(progress.detail,'다음 시나리오 2');assert.equal(flipped.stories.find(item=>item.title==='오늘의 시나리오').detail,'클리어');
});

test('score game: an anonymous winner is never credited to someone else, joint leaders show together, ties have no margin',()=>{
 const anon=scored('n1','2026-10-10',10,{나:20,익명:60,이지연:30},'아줄',{});anon.players[1].anonymous=true;
 const story=gameStory([scored('n0','2026-10-10',9,{나:50,김민수:50,이지연:40},'아줄'),anon],'2026-10-10',K('아줄'),profile,{locale:'ko-KR',mask:false});
 assert.equal(story.stories.find(item=>item.title==='가장 큰 점수 차'),undefined);assert.equal(story.stories.find(item=>item.title==='오늘 최고점'),undefined);
 const tied=gameStory([scored('n2','2026-10-10',9,{나:50,김민수:50,이지연:20},'아줄')],'2026-10-10',K('아줄'),profile,{locale:'ko-KR',mask:false});
 assert.equal(tied.stories.find(item=>item.title==='오늘의 우승자').headline,'나, 김민수 50점');assert.equal(tied.stories.find(item=>item.title==='가장 큰 점수 차'),undefined);
});

test('campaign co-op: several scenarios in a day each get a result, levels show, branching campaigns do not guess the next number',()=>{
 const play=(id,date,hour,scenario,result,scenarioLevel)=>({id,date,createdAt:at(date,hour),game:{name:'글룸헤이븐',bggId:''},rule:'cooperative',scenario,scenarioLevel,cooperativeResult:result,players:[{id:'a',name:'나',score:null}]});
 const raw=[play('g0','2026-10-01',10,1,'success',1),play('g1','2026-10-10',10,3,'success',2),play('g2','2026-10-10',11,8,'failure',2)];
 const story=gameStory(raw,'2026-10-10',K('글룸헤이븐'),profile,{locale:'ko-KR',winners:false}),today=story.stories.find(item=>item.title==='오늘의 시나리오'),progress=story.stories.find(item=>item.title==='시나리오 진행');
 assert.deepEqual([today.headline,today.detail],['시나리오 3 · 8 · 레벨 2','3 클리어 · 8 실패']);assert.equal(progress.detail,'시나리오 8 재도전');
 const branch=gameStory([...raw,play('g3','2026-10-12',10,8,'success',3)],'2026-10-12',K('글룸헤이븐'),profile,{locale:'ko-KR',winners:false});
 assert.equal(branch.stories.find(item=>item.title==='시나리오 진행').detail,'시나리오 3개 클리어');assert.equal(branch.stories.find(item=>item.title==='오늘의 시나리오').headline,'시나리오 8 · 레벨 3');
 const mixed=gameStory([play('m1','2026-10-10',10,1,'success',1),play('m2','2026-10-10',11,2,'failure',2)],'2026-10-10',K('글룸헤이븐'),profile,{locale:'ko-KR',winners:false});
 assert.equal(mixed.stories.find(item=>item.title==='오늘의 시나리오').headline,'시나리오 1(레벨 1) · 2(레벨 2)');
});

test('difficulty co-op: each difficulty gets a mark per play, one play reads as level + result, several show the best numeric level cleared',()=>{
 const play=(id,hour,difficulty,result)=>({id,date:'2026-10-10',createdAt:at('2026-10-10',hour),game:{name:'스피릿 아일랜드',bggId:''},rule:'cooperative',difficulty,cooperativeResult:result,players:[{id:'a',name:'나',score:null}]});
 const one=gameStory([play('d1',10,'3','failure')],'2026-10-10',K('스피릿 아일랜드'),profile,{locale:'ko-KR',winners:false});
 assert.equal(one.chart,null);assert.equal(one.stories.find(item=>item.title==='오늘 협력 결과').headline,'난이도 3 실패');
 const many=gameStory([play('d1',10,'3','failure'),play('d2',11,'3','success'),play('d3',12,'4','failure')],'2026-10-10',K('스피릿 아일랜드'),profile,{locale:'ko-KR',winners:false}),today=many.stories.find(item=>item.title==='오늘 협력 결과');
 assert.deepEqual(many.chart.rows.map(row=>[row.label,row.marks.map(Number).join('')]),[['3','01'],['4','0']]);assert.deepEqual([today.headline,today.detail],['3판 중 1번 성공','최고 난이도 3 클리어']);
 assert.equal(gameStory([play('h1',10,'영웅','success')],'2026-10-10',K('스피릿 아일랜드'),profile,{locale:'ko-KR',winners:false}).stories.find(item=>item.title==='오늘 협력 결과').headline,'영웅 성공');
});

test('same game with score and co-op records on one day keeps both stories; crew and month counts equal to the total are left out',()=>{
 const coop={id:'c1',date:'2026-10-10',createdAt:at('2026-10-10',12),game:{name:'카탄',bggId:''},rule:'cooperative',scenario:2,cooperativeResult:'success',players:[{id:'a',name:'나',score:null},{id:'b',name:'김민수',score:null}]};
 const story=gameStory([scored('s1','2026-10-10',10,{나:60,김민수:40}),coop],'2026-10-10',K('카탄'),profile,{locale:'ko-KR',mask:false});
 assert.equal(story.stories.find(item=>item.title==='오늘의 우승자').headline,'나 60점');assert.equal(story.stories.find(item=>item.title==='오늘의 시나리오').headline,'시나리오 2');
 const crew=gameStory([scored('o1','2026-10-01',10,{나:40,김민수:30}),scored('o2','2026-10-02',10,{나:42,김민수:35,이지연:1}),scored('t1','2026-10-10',10,{나:60,김민수:40})],'2026-10-10',K('카탄'),profile,{locale:'ko-KR',mask:false});
 assert.deepEqual(crew.stories.filter(item=>['같은 멤버','이번 달'].includes(item.title)).map(item=>[item.title,item.headline]),[['같은 멤버','2번째 판']]);
});

test('story co-op keeps ending names hidden; mystery counts every case; unrecorded co-op results are not failures; swapped teams show per-person wins; draws are named',()=>{
 const base=(id,hour,extra)=>({id,date:'2026-10-10',createdAt:at('2026-10-10',hour),game:{name:'아컴 호러',bggId:''},rule:'cooperative',players:[{id:'a',name:'나',score:null}],...extra});
 const story=gameStory([base('e0',8,{ending:'진엔딩',cooperativeResult:'success',date:'2026-10-01',createdAt:at('2026-10-01',8)}),base('e1',10,{ending:'배드엔딩',cooperativeResult:'failure'})],'2026-10-10',K('아컴 호러'),profile,{locale:'ko-KR',winners:false});
 assert.deepEqual(story.stories.filter(item=>item.title!=='연속 기록').map(item=>[item.title,item.headline]).slice(0,2),[['오늘의 결말','실패 결말'],['지금까지 본 결말','2개']]);
 assert.ok(!JSON.stringify(story.stories).includes('배드엔딩'));
 const unrecorded=gameStory([{...base('u1',10,{}),game:{name:'하나비',bggId:''}}],'2026-10-10',K('하나비'),profile,{locale:'ko-KR',winners:false});
 assert.equal(unrecorded.stories.find(item=>item.title==='오늘 협력 결과'),undefined);
 const m=(id,hour,escaped,guesses)=>({id,date:'2026-10-10',createdAt:at('2026-10-10',hour),game:{name:'디텍티브 클럽',bggId:''},rule:'highest',players:[{id:'a',name:'나',score:null,guess:guesses[0],winner:!escaped},{id:'b',name:'김민수',score:null,culprit:true,winner:escaped},{id:'c',name:'이지연',score:null,guess:guesses[1],winner:!escaped}]});
 const mystery=gameStory([m('m1',10,false,['right','wrong']),m('m2',11,true,['wrong','wrong'])],'2026-10-10',K('디텍티브 클럽'),profile,{locale:'ko-KR',mask:false}).stories.find(item=>item.title==='사건 결과');
 assert.deepEqual([mystery.headline,mystery.detail],['사건 해결 1 · 범인 도주 1','추리 성공 1/4명']);
 const team=(id,hour,red,blue,winner)=>({id,date:'2026-10-10',createdAt:at('2026-10-10',hour),game:{name:'코드네임',bggId:''},rule:'highest',players:[...red.map((name,i)=>({id:'r'+i,name,teamId:'r',teamName:'레드',score:null,winner:winner==='레드'})),...blue.map((name,i)=>({id:'b'+i,name,teamId:'b',teamName:'블루',score:null,winner:winner==='블루'}))]});
 const swapped=gameStory([team('t1',10,['나','김민수'],['이지연','박서준'],'레드'),team('t2',11,['나','이지연'],['김민수','박서준'],'블루')],'2026-10-10',K('코드네임'),profile,{locale:'ko-KR',mask:false});
 assert.equal(swapped.chart.title,'오늘 우승');assert.equal(swapped.stories.some(item=>item.kind==='team'),false);assert.ok(swapped.stories.some(item=>item.kind==='players'));
 const fixed=gameStory([team('f1',10,['나','김민수'],['이지연','박서준'],'레드'),team('f2',11,['나','김민수'],['이지연','박서준'],'블루')],'2026-10-10',K('코드네임'),profile,{locale:'ko-KR',mask:false});
 assert.deepEqual(fixed.stories.filter(item=>item.kind==='team').map(item=>item.headline),['나, 김민수','이지연, 박서준']);
 const drawn={id:'d1',date:'2026-10-10',createdAt:at('2026-10-10',10),game:{name:'체스',bggId:''},rule:'highest',players:[{id:'a',name:'나',score:null,draw:true},{id:'b',name:'김민수',score:null,draw:true}]};
 const chess=gameStory([drawn,won('d2','2026-10-10',11,['나','김민수'],'나','체스')],'2026-10-10',K('체스'),profile,{locale:'ko-KR',mask:false});
 assert.equal(chess.stories.find(item=>item.title==='무승부').headline,'2판 중 1판 무승부');
});

test('a campaign recorded from a middle scenario still points to the next one; a joint top score that is a personal best becomes one line',()=>{
 const play=(id,date,hour,scenario,result)=>({id,date,createdAt:at(date,hour),game:{name:'팬데믹 레거시',bggId:''},rule:'cooperative',scenario,cooperativeResult:result,players:[{id:'a',name:'나',score:null}]});
 const mid=gameStory([play('a','2026-10-01',10,2,'success'),play('b','2026-10-10',10,3,'success')],'2026-10-10',K('팬데믹 레거시'),profile,{locale:'ko-KR',winners:false});
 assert.equal(mid.stories.find(item=>item.title==='시나리오 진행').detail,'다음 시나리오 4');
 const raw=[scored('p0','2026-10-01',10,{나:10,이지연:8}),scored('p1','2026-10-10',10,{나:12,이지연:12,김민수:5})];
 const story=gameStory(raw,'2026-10-10',K('카탄'),profile,{locale:'ko-KR',mask:false});
 assert.equal(story.stories.find(item=>item.title==='오늘의 우승자'),undefined);
 assert.deepEqual(story.stories.filter(item=>item.title==='개인 최고점 갱신').map(item=>[item.headline,item.detail]),[['나 12점','공동 1위: 이지연 · 이전 10']]);
});

test('blank and solo plays have no winner; one draw reads as a result; one holdem hand is not repeated',()=>{
 const zero=gameStory([scored('z','2026-10-10',10,{나:0,김민수:0})],'2026-10-10',K('카탄'),profile,{locale:'ko-KR',mask:false});
 assert.equal(zero.stories.some(item=>/우승자|최고점/.test(item.title)),false);
 const solo=gameStory([scored('s','2026-10-10',10,{나:132})],'2026-10-10',K('카탄'),profile,{locale:'ko-KR',mask:false});
 assert.deepEqual(solo.stories.map(item=>[item.title,item.headline]),[['오늘 점수','나 132점']]);
 const draw=gameStory([{id:'c',date:'2026-10-10',createdAt:at('2026-10-10',10),game:{name:'체스',bggId:''},rule:'highest',players:[{id:'a',name:'나',score:null,draw:true},{id:'b',name:'김민수',score:null,draw:true}]}],'2026-10-10',K('체스'),profile,{locale:'ko-KR',mask:false});
 assert.deepEqual(draw.stories.filter(item=>item.headline==='무승부').map(item=>item.title),['오늘 결과']);
 const hand=gameStory([{...scored('h','2026-10-10',10,{나:120,김민수:-120}),game:{name:'텍사스 홀덤',bggId:''}}],'2026-10-10',K('텍사스 홀덤'),profile,{locale:'ko-KR',mask:false});
 assert.equal(hand.chart?.kind,'bars');assert.equal(hand.stories.some(item=>item.title==='한 판 최대 획득'),false);
});

test('full rankings: one play shows the ranking table, several plays one line each, teams show the winning side',()=>{
 const one=gameStory([scored('a','2026-10-10',10,{나:61,Chris:40,민수:40})],'2026-10-10',K('카탄'),profile,{locale:'ko-KR',mask:false,full:true});
 assert.equal(one.chart.kind,'table');assert.deepEqual(one.chart.rows.map(row=>[row.rank,row.name,row.text]),[[1,'나','61'],[2,'Chris','40'],[2,'민수','40']]);
 const many=gameStory(Array.from({length:5},(_,i)=>scored('p'+i,'2026-10-10',10+i,{나:10+i,민수:12})),'2026-10-10',K('카탄'),profile,{locale:'ko-KR',mask:false,full:true});
 assert.deepEqual([many.chart.rows[0].label,many.chart.rows[0].text,many.chart.more],['2판','민수 12 · 나 11','외 1판']);
 const night={id:'n',date:'2026-10-10',createdAt:'2026-10-10T10:00:00Z',game:{name:'마피아',bggId:''},rule:'highest',players:['나','지영','민수'].map((name,i)=>({id:'p'+i,name,score:null,teamId:i?'team-2':'team-1',teamName:i?'시민':'마피아',winner:i>0}))};
 assert.equal(gameStory([night,{...night,id:'m',createdAt:'2026-10-10T11:00:00Z'}],'2026-10-10',K('마피아'),profile,{locale:'ko-KR',mask:false,full:true}).chart.rows[0].text,'시민 승 · 지영, 민수');
 assert.notEqual(gameStory([scored('a','2026-10-10',10,{나:61,Chris:40})],'2026-10-10',K('카탄'),profile,{locale:'ko-KR',mask:true,full:true}).chart?.kind,'table','public never shows the full table');
});

test('my nickname is shown instead of "Me", masked in public like everyone else',()=>{
 const play=(id,hour,winner)=>({id,date:'2026-10-10',createdAt:at('2026-10-10',hour),game:{name:'할리갈리',bggId:''},rule:'highest',players:[{id:'a',name:'Sky',isSelf:true,score:null,winner:winner==='Sky'},{id:'b',name:'Maple',score:null,winner:winner==='Maple'}]});
 const story=gameStory([play('1',10,'Sky'),play('2',11,'Sky')],'2026-10-10',K('할리갈리'),null,{locale:'en-US'});
 assert.deepEqual(story.chart.rows.map(row=>row.label),['S**']);assert.equal(story.stories.find(item=>item.title==='Win streak').headline,'S** · 2 in a row');
 assert.deepEqual(gameStory([play('1',10,'Sky'),play('2',11,'Sky')],'2026-10-10',K('할리갈리'),null,{locale:'en-US',mask:false}).chart.rows.map(row=>row.label),['Sky'],'friends share shows my nickname');
});

test('light-day stories: revenge, head to head, recent form, next goal, weekly streak',()=>{
 const duel=(id,date,hour,winner)=>({id,date,createdAt:at(date,hour),game:{name:'패치워크',bggId:''},rule:'highest',players:[{id:'a',name:'Sky',isSelf:true,score:null,winner:winner==='Sky'},{id:'b',name:'Maple',score:null,winner:winner==='Maple'}]});
 const raw=[duel('1','2026-09-29',20,'Sky'),duel('2','2026-10-01',20,'Maple'),duel('3','2026-10-02',20,'Sky'),duel('4','2026-10-06',20,'Maple'),duel('5','2026-10-07',20,'Maple'),duel('6','2026-10-08',20,'Sky')];
 const story=gameStory(raw,'2026-10-08',K('패치워크'),null,{locale:'ko-KR',mask:false});
 assert.deepEqual(story.stories.map(item=>[item.title,item.headline,item.detail]).slice(0,3),[['지난 맞대결','이번엔 승리','vs Maple'],['통산 전적','Sky 3 : 3 Maple',''],['오늘의 우승자','Sky','']]);
 assert.deepEqual(story.stories.filter(item=>['최근 성적','다음 기록까지'].includes(item.title)).map(item=>item.headline),['최근 5판 2승']);
 assert.ok(!gameStory([...raw,duel('9','2026-10-08',23,'Sky')],'2026-10-08',K('패치워크'),null,{locale:'ko-KR'}).stories.some(item=>item.title==='다음 기록까지'),'no per-game next-goal line');
 assert.ok(!gameStory(raw,'2026-10-08',K('패치워크'),null,{locale:'ko-KR'}).stories.some(item=>item.title==='지난 맞대결'),'public leaves out revenge');
 assert.deepEqual(dayStories(raw,'2026-10-08',{locale:'ko-KR'}).map(item=>item.headline),['2주 연속 플레이','통산 10판까지 4판 남음']);
});

test('recent share leaves out the "N days since last play" story',()=>{
 const story=gameStory([won('a','2026-08-21',10,['나','지영'],'지영'),won('b','2026-11-06',10,['나','지영'],'나')],'2026-11-06',K('할리갈리'),profile,{locale:'ko-KR'});
 assert.ok(!titles(story).includes('지난 플레이'));assert.ok(!story.stories.some(item=>/일 만에/.test(item.headline)));
});

test('team games show each team with its members and team wins',()=>{
 const match=(id,hour,winTeam)=>({id,date:'2026-10-10',createdAt:at('2026-10-10',hour),game:{name:'코드네임',bggId:''},rule:'team',players:['나','지영','민수','철수'].map((name,i)=>({id:'p'+i,name,score:null,teamId:i<2?'team-1':'team-2',teamName:i<2?'레드':'블루',winner:(i<2?'레드':'블루')===winTeam}))});
 const one=gameStory([match('1',10,'블루')],'2026-10-10',K('코드네임'),null,{mask:false,winners:true});
 assert.deepEqual(one.stories.filter(item=>item.kind==='team').map(item=>[item.title,item.headline]),[['블루 · 승리','민수, 철수'],['레드','나, 지영']]);
 assert.ok(!one.stories.some(item=>item.kind==='players'),'members replace the participants card');
 const two=gameStory([match('1',10,'블루'),match('2',11,'레드'),match('3',12,'레드')],'2026-10-10',K('코드네임'),null,{mask:true,winners:true});
 assert.deepEqual(two.chart.rows.map(row=>[row.label,row.text]),[['레드','2승'],['블루','1승']]);
 assert.deepEqual(two.stories.filter(item=>item.kind==='team').map(item=>[item.title,item.headline]),[['레드 · 2승','나*, 지*'],['블루 · 1승','민*, 철*']]);
});

test('game card lists the expansions used that day once each, and none when no expansion was recorded',()=>{
 const raw=[scored('a','2026-10-10',10,{나:5,민:3},'카탄',{expansions:[{id:'325',name:'Catan: Seafarers'},{id:'926',name:'Catan: Cities & Knights'}]}),scored('b','2026-10-10',11,{나:4,민:6},'카탄',{expansions:[{id:'325',name:'Seafarers'}]}),scored('c','2026-10-09',11,{나:4,민:6},'카탄',{expansions:[{id:'999',name:'Old One'}]})];
 assert.deepEqual(gameStory(raw,'2026-10-10',K('카탄'),profile,{locale:'en-US'}).expansions,['Seafarers','Cities & Knights']);
 assert.deepEqual(gameStory([scored('d','2026-10-10',10,{나:5,민:3})],'2026-10-10',K('카탄'),profile,{locale:'ko-KR'}).expansions,[]);
});
test('game slides show the whole box cover, title included, inside the space above the text',()=>{
 for(const [naturalWidth,naturalHeight]of [[700,1000],[900,900],[1200,500]]){
  const [sx,sy,sw,sh,x,y,w,h]=wholeCover({src:'pic1.jpg',naturalWidth,naturalHeight},92,132,896,400);
  assert.deepEqual([sx,sy,sw,sh],[0,0,naturalWidth,naturalHeight]);assert.ok(x>=92&&y>=132&&x+w<=988.01&&y+h<=532.01);assert.ok(Math.abs(w/h-naturalWidth/naturalHeight)<1e-9);}
 assert.equal(Math.round(wholeCover({src:'pic5835749.jpg',naturalWidth:1000,naturalHeight:600},0,0,900,400)[2]),390,'two-sided photos keep the front face');
});
