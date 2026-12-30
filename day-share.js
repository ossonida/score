import {gameKey,winnerIds,coopKind,recordMode,scenarioAttempt,scoreSides} from './records-core.js?v=406';
import {meIn,nameKey} from './personal-stats.js?v=406';
import {milestones,MILESTONES} from './stats-extras.js?v=406';
import {stackText,shareLanguage,shareCopy,localizedGameName,shareCoverUrl,loadLargeCovers,formatShareDate,recentShareData,createRecentShareImage,missionDay,maskName,fillRound,roundRect,loadImage,coopOutcome,coopDaySummary} from './stats-share.js?v=406';
import {coverCrop} from './game-artwork.js?v=312';
import {openShareDialog,recapCopy,line,pill,cover,shade,frame,box,card} from './recap-share.js?v=406';

// 최근 기록 공유 캐러셀: 1장은 그날 전체(createRecentShareImage), 2장부터 그날 한 게임마다 한 장(표지 · 오늘/통산 판 수 · 방식별 차트 · 이야기 카드).
// 다른 사람은 칭찬 자리에만, 공개용은 이름을 가리고, 우승자 표시를 끄면 승부·점수·승리 이야기는 뺀다. 이미지 글은 모두 한 줄.
const W=1080,H=1350,X=72,CW=936,MAX_GAMES=9;
const plural=(n,one,many)=>`${n} ${n===1?one:many}`;
const COPY={
 ko:{me:'나',today:(n,total)=>`오늘 ${n}판 · 통산 ${total}판`,points:n=>`${n.toLocaleString('ko-KR')}점`,playsN:n=>`${n}판`,winsN:n=>`${n}승`,
  revenge:'지난 맞대결',revengeHead:'이번엔 승리',versus:who=>`vs ${who}`,h2h:'통산 전적',h2hHead:(a,x,y,b)=>`${a} ${x} : ${y} ${b}`,form:'최근 성적',formHead:(w,n)=>`최근 ${n}판 ${w}승`,goal:'다음 기록까지',goalHead:(g,n,left)=>`${g} ${n}판까지 ${left}판 남음`,totalGoal:(n,left)=>`통산 ${n}판까지 ${left}판 남음`,steady:'연속 기록',weeksHead:n=>`${n}주 연속 플레이`,weekHead:n=>`이번 주 ${n}번째 플레이한 날`,crew:'같은 멤버',crewHead:n=>`${n}번째 판`,month:'이번 달',monthHead:n=>`${n}번째 판`,players:'참여자',winner:'오늘의 우승자',soloScore:'오늘 점수',milestone:'달성 기록',gamePlay:(game,n)=>`${game} ${n}번째 플레이`,
  topScore:'오늘 최고점',personalBest:'개인 최고점 갱신',before:n=>`이전 ${n}`,tiedWith:names=>`공동 1위: ${names}`,blowout:'가장 큰 점수 차',wonBy:n=>`${n}점 차`,closest:'가장 적은 점수 차',gap:n=>`${n}점 차`,usual:'평균 우승 점수 대비',usualHead:d=>`${d>0?'+':''}${d}점`,usualDetail:(a,b)=>`평균 ${a}점 → 오늘 ${b}점`,
  streak:'연승',streakHead:(who,n)=>`${who} ${n}연승`,leader:'통산 최다 우승',winsChart:'오늘 우승',teamWins:'팀별 승리',teamWon:'승리',sidesChart:'진영별 승리',roleMost:side=>`${side} 역할 최다`,roleTimes:n=>`${n}번`,liar:'최고의 블러퍼',liarDetail:(side,n)=>`${side} ${n}승`,
  missionChart:'미션별 도전',missionTitle:'오늘의 미션',difficultyChart:'난이도별 결과',difficultyResult:(d,r)=>`${/^[0-9]/.test(d)?`난이도 ${d}`:d} ${r==='success'?'성공':r==='failure'?'실패':'결과 미입력'}`,bestDifficulty:n=>`최고 난이도 ${n} 클리어`,coopToday:'오늘 협력 결과',coopRate:(w,n)=>`${n}판 중 ${w}번 성공`,sharedBest:'최고 공동 점수',newBest:'최고 기록 갱신',scenario:'시나리오',endingToday:'오늘의 결말',endingsSeen:'지금까지 본 결말',endingsN:n=>`${n}개`,caseDay:(solved,escaped)=>[solved?`사건 해결 ${solved}`:'',escaped?`범인 도주 ${escaped}`:''].filter(Boolean).join(' · '),draws:'무승부',drawsHead:(n,total)=>total>1?`${total}판 중 ${n}판 무승부`:'무승부',scenarioToday:'오늘의 시나리오',campaign:'시나리오 진행',scenarioList:list=>`시나리오 ${list.join(' · ')}`,campaignHead:n=>`시나리오 ${n}개 클리어`,clearTry:n=>`${n}번째 시도에 클리어`,cleared:'클리어',notCleared:'실패',level:n=>`레벨 ${n}`,scenarioResults:list=>list.map(([n,ok])=>`${n} ${ok?'클리어':'실패'}`).join(' · '),nextScenario:n=>`다음 시나리오 ${n}`,retryScenario:n=>`시나리오 ${n} 재도전`,
  caseTitle:'사건 결과',solved:'사건 해결',escaped:'범인 도주',guessed:(n,total)=>`추리 성공 ${n}/${total}명`,chipsChart:'오늘 칩 합계',results:'오늘 결과',gameN:n=>`${n}판`,sideWon:side=>`${side} 승`,morePlays:n=>`외 ${n}판`,bigHand:'한 판 최대 획득',todayTitle:'오늘의 플레이',moreGames:n=>`외 ${n}게임은 첫 장에`,more:n=>`외 ${n}개`},
 en:{me:'Me',today:(n,total)=>`${plural(n,'play','plays')} today · ${total} all-time`,points:n=>`${n.toLocaleString('en-US')} pts`,playsN:n=>plural(n,'play','plays'),winsN:n=>plural(n,'win','wins'),
  revenge:'Last match-up',revengeHead:'Won this time',versus:who=>`vs ${who}`,h2h:'Head to head',h2hHead:(a,x,y,b)=>`${a} ${x} : ${y} ${b}`,form:'Recent results',formHead:(w,n)=>`${w} wins in last ${n}`,goal:'Next milestone',goalHead:(g,n,left)=>`${left} more to ${n} ${g} plays`,totalGoal:(n,left)=>`${left} more to ${n} total plays`,steady:'Streak',weeksHead:n=>`${n} weeks in a row`,weekHead:n=>`Play day #${n} this week`,crew:'Same players',crewHead:n=>`Game #${n}`,month:'This month',monthHead:n=>`Game #${n}`,players:'Players',winner:"Today's winner",soloScore:"Today's score",milestone:'Milestone',gamePlay:(game,n)=>`${game} play #${n}`,
  topScore:"Today's top score",personalBest:'New personal best',before:n=>`Before: ${n}`,tiedWith:names=>`Tied with ${names}`,blowout:'Biggest win',wonBy:n=>`Won by ${n}`,closest:'Smallest margin',gap:n=>plural(n,'point','points'),usual:'vs. average winning score',usualHead:d=>`Winning score ${d>0?'+':''}${d}`,usualDetail:(a,b)=>`Avg ${a} → ${b}`,
  streak:'Win streak',streakHead:(who,n)=>`${who} · ${n} in a row`,leader:'Most wins overall',winsChart:'Wins today',teamWins:'Team wins',teamWon:'Won',sidesChart:'Wins by side',roleMost:side=>`Most often ${side}`,roleTimes:n=>plural(n,'time','times'),liar:'Best bluffer',liarDetail:(side,n)=>`${plural(n,'win','wins')} as ${side}`,
  missionChart:'Missions today',missionTitle:"Today's missions",difficultyChart:'By difficulty',difficultyResult:(d,r)=>`${/^[0-9]/.test(d)?`Level ${d}`:d} · ${r==='success'?'Won':r==='failure'?'Lost':'No result'}`,bestDifficulty:n=>`Best: level ${n} cleared`,coopToday:'Co-op today',coopRate:(w,n)=>`${w} of ${n} won`,sharedBest:'Best team score',newBest:'New best',scenario:'Scenario',endingToday:"Today's ending",endingsSeen:'Endings seen',endingsN:n=>`${n} endings`,caseDay:(solved,escaped)=>[solved?`${solved} solved`:'',escaped?`${escaped} escaped`:''].filter(Boolean).join(' · '),draws:'Draws',drawsHead:(n,total)=>total>1?`${n} of ${total} drawn`:'Draw',scenarioToday:"Today's scenario",campaign:'Scenario progress',scenarioList:list=>`Scenario ${list.join(' · ')}`,campaignHead:n=>`${plural(n,'scenario','scenarios')} cleared`,clearTry:n=>`Cleared on try ${n}`,cleared:'Cleared',notCleared:'Lost',level:n=>`Lv ${n}`,scenarioResults:list=>list.map(([n,ok])=>`${n} ${ok?'cleared':'lost'}`).join(' · '),nextScenario:n=>`Next: Scenario ${n}`,retryScenario:n=>`Retry Scenario ${n}`,
  caseTitle:'The case',solved:'Case solved',escaped:'Culprit escaped',guessed:(n,total)=>`${n}/${total} guessed right`,chipsChart:'Chip totals today',results:"Today's results",gameN:n=>`Game ${n}`,sideWon:side=>`${side} won`,morePlays:n=>`+${n} more`,bigHand:'Biggest pot',todayTitle:"Today's play",moreGames:n=>`+${n} more on page 1`,more:n=>`+${n} more`},
};
const byTime=(a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||''));
const HIDDEN=/마피아|스파이|악|mafia|spy|evil|werewolf|늑대/i,HOLDEM=/홀덤|hold[’']?em/i;
const average=list=>list.length?Math.round(list.reduce((sum,value)=>sum+value,0)/list.length):0;

// 한 게임의 그날 이야기. raw: 원래 기록(홀덤·마피아도 판마다). 반환: 이름·표지·판 수·차트(bars | missions)·이야기 카드 목록.
// full: 순위·점수 전체 표시(친구 공유용·우승자 표시일 때만 의미). 경쟁 게임 차트를 결과표로 바꾼다.
export function gameStory(raw,date,key,profile,{locale,mask=true,winners=true,full=false}={}){
 const lang=shareLanguage(locale),words=COPY[lang],share=shareCopy(lang),all=raw.filter(play=>play.date&&play.date<=date&&gameKey(play.game)===key).sort((a,b)=>a.date.localeCompare(b.date)||byTime(a,b)),plays=all.filter(play=>play.date===date),before=all.filter(play=>play.date<date);
 if(!plays.length)return null;
 const game=plays[0].game,name=localizedGameName(game,lang),stories=[];let chart=null;
 // 사람 표시: 공개용이면 나를 포함해 모두 가림(친구 공유는 그대로). key는 나=self, 다른 사람=이름.
 const who=(play,person)=>{const self=meIn(play,profile)?.id===person.id||person.isSelf===true;return {key:self?'\u0000self':nameKey(person.name),name:!mask?String(person.name).trim():maskName(person.name)};};
 const named=person=>person.anonymous!==true&&String(person.name||'').trim();
 const winBars=list=>{const rows=new Map();for(const play of list)for(const id of winnerIds(play)){const person=play.players.find(item=>item.id===id);if(!person||!named(person))continue;const p=who(play,person),row=rows.get(p.key)||{label:p.name,value:0};row.value++;rows.set(p.key,row);}return [...rows.values()].sort((a,b)=>b.value-a.value).slice(0,3).map(row=>({...row,text:words.winsN(row.value)}));};
 // 나 기준 이야기(설욕전·통산 전적)는 맨 앞, 최근 흐름·다음 목표는 방식 이야기 뒤.
 stories.push(...personalStories(all,plays,words,who,named,profile,{mask,winners}));
 // 공통: 이 게임 달성 기록.
 const mark=milestones(raw,{start:date,end:date}).filter(item=>item.kind==='game'&&gameKey(item.play.game)===key).at(-1);if(mark)stories.push({title:words.milestone,headline:words.gamePlay(name,mark.count),detail:formatShareDate(date,lang)});
 // 같은 게임에 점수·승패 기록과 협력 기록이 섞인 날: 방식 이야기는 경쟁 판으로 정하고, 협력 판 이야기는 뒤에 따로 붙인다.
 let teamSwap=false;const allToday=plays,comp=plays.filter(play=>play.rule!=='cooperative'),coopPlays=plays.filter(play=>play.rule==='cooperative'),mixed=comp.length>0&&coopPlays.length>0;
 const coopBlock=plays=>{
  // 결과를 넣지 않은 판은 'N판 중 M번 성공'에 세지 않는다(실패로 읽히지 않게).
  const wins=plays.filter(play=>play.cooperativeResult==='success').length,decided=plays.filter(play=>['success','failure'].includes(play.cooperativeResult)).length,type=coopKind(plays.at(-1));
  if(type==='mission'){const attempts=plays.flatMap(play=>play.missionAttempts||[]),prior=before.flatMap(play=>play.missionAttempts||[]),best=before.some(play=>Array.isArray(play.missionAttempts))?Math.max(0,...prior.filter(item=>item.result==='success').map(item=>item.mission)):null,day=missionDay(attempts,best),rows=new Map();
   for(const attempt of attempts){const row=rows.get(attempt.mission)||{label:lang==='ko'?`미션 ${attempt.mission}`:`Mission ${attempt.mission}`,mission:attempt.mission,marks:[]};row.marks.push(attempt.result==='success');rows.set(attempt.mission,row);}
   chart={kind:'missions',title:words.missionChart,rows:[...rows.values()]};stories.push({title:words.missionTitle,headline:share.missionHeadline(day,game),detail:share.missionFacts(day,game)});}
  // 난이도형: 난이도마다 판별 실패 ✕·성공 ✓ 칸(시나리오·미션과 같은 표). 한 판이면 '난이도 3 실패', 여러 판이면 성공 수와 숫자 난이도의 최고 클리어.
  else if(type==='difficulty'){const rows=new Map();for(const play of plays){if(!['success','failure'].includes(play.cooperativeResult))continue;const row=rows.get(play.difficulty)||{label:play.difficulty,marks:[]};row.marks.push(play.cooperativeResult==='success');rows.set(play.difficulty,row);}if(rows.size&&plays.length>1)chart={kind:'missions',title:words.difficultyChart,rows:[...rows.values()]};
   const last=plays.at(-1),cleared=plays.filter(play=>play.cooperativeResult==='success'&&/^[0-9]+([.][0-9]+)?$/.test(String(play.difficulty).trim())).map(play=>Number(play.difficulty)),best=cleared.length?Math.max(...cleared):null;
   stories.push(plays.length===1?{title:words.coopToday,headline:words.difficultyResult(String(last.difficulty),last.cooperativeResult),detail:''}:{title:words.coopToday,headline:words.coopRate(wins,decided),detail:best!==null&&rows.size>1?words.bestDifficulty(best):''});}
  else if(type==='score'){const scores=plays.map(play=>play.sharedScore).filter(Number.isFinite),prior=before.map(play=>play.sharedScore).filter(Number.isFinite);if(scores.length){const top=Math.max(...scores);stories.push({title:words.sharedBest,headline:words.points(top),detail:prior.length&&top>Math.max(...prior)?words.newBest:''});}if(decided)stories.push({title:words.coopToday,headline:words.coopRate(wins,decided),detail:''});}
  // 시나리오형(레거시 등): 오늘 한 시나리오 + 시나리오 진행(오늘 한 판만 시나리오별로 실패 ✕·성공 ✓, 다음 시나리오).
  // 깼는지는 등록 순서와 무관하게 그 시나리오에 성공이 한 번이라도 있는지로 본다.
  else if(type==='campaign'){const camp=plays.filter(play=>coopKind(play)==='campaign'),last=camp.at(-1),groups=new Map(),played=[...new Set(camp.map(play=>play.scenario))];
   const won=n=>camp.find(play=>play.scenario===n&&play.cooperativeResult==='success'),tried=n=>camp.some(play=>play.scenario===n&&play.cooperativeResult==='failure');
   // 레벨: 오늘 레벨이 하나면 끝에 한 번, 시나리오마다 다르면 번호 옆에.
   const levelOf=n=>camp.filter(play=>play.scenario===n&&Number.isInteger(play.scenarioLevel)).at(-1)?.scenarioLevel,levels=new Set(played.map(levelOf).filter(value=>value!==undefined));
   const label=levels.size>1?played.map(n=>levelOf(n)===undefined?String(n):`${n}(${words.level(levelOf(n))})`):played.map(String),headline=words.scenarioList(label)+(levels.size===1?` · ${words.level([...levels][0])}`:'');
   let detail='';if(played.length>1)detail=words.scenarioResults(played.filter(n=>won(n)||tried(n)).map(n=>[n,!!won(n)]));else if(won(last.scenario)){const attempt=scenarioAttempt(raw,won(last.scenario));detail=attempt>1?words.clearTry(attempt):words.cleared;}else if(tried(last.scenario))detail=words.notCleared;
   stories.push({title:words.scenarioToday,headline,detail});
   // 칸은 오늘 한 판만 보인다(지난 날 기록은 빼고). 깬 시나리오 수·다음 번호는 통산으로 본다.
   const todayGroups=new Map();for(const play of all){if(coopKind(play)!=='campaign'||!['success','failure'].includes(play.cooperativeResult))continue;for(const [map,keep] of [[groups,true],[todayGroups,plays.includes(play)]]){if(!keep)continue;const group=map.get(play.scenario)||{label:String(play.scenario),marks:[]};group.marks.push(play.cooperativeResult==='success');map.set(play.scenario,group);}}
   // 다음 시나리오는 번호가 빈칸 없이 이어 온 캠페인에서만 번호+1로 안내한다(중간 시나리오부터 기록해도 된다. 분기형 캠페인은 깬 시나리오 수).
   const clearedAll=[...groups.values()].filter(group=>group.marks.includes(true)).length,numbers=[...groups.keys()].sort((a,b)=>a-b),straight=numbers.every((n,index)=>n===numbers[0]+index),cleared=all.some(play=>play.scenario===last.scenario&&coopKind(play)==='campaign'&&play.cooperativeResult==='success');
   if(todayGroups.size)stories.push({title:words.campaign,headline:words.campaignHead(clearedAll),marks:[...todayGroups.values()],detail:cleared?(straight&&last.scenario===numbers.at(-1)?words.nextScenario(last.scenario+1):words.campaignHead(clearedAll)):all.some(play=>play.scenario===last.scenario&&coopKind(play)==='campaign'&&play.cooperativeResult==='failure')?words.retryScenario(last.scenario):''});}
  // 스토리형: 결말 이름은 스포일러라 공유 이미지에 쓰지 않는다(첫 장과 같은 '성공·실패 결말'). 여러 판이면 성공 수, 지금까지 본 결말은 개수만.
  else if(type==='story'){const seen=new Set(all.filter(play=>coopKind(play)==='story').map(play=>play.ending.trim())).size;
   stories.push({title:words.endingToday,headline:plays.length===1?coopOutcome(plays[0],raw,lang):words.coopRate(wins,decided),detail:''});
   if(seen>=2)stories.push({title:words.endingsSeen,headline:words.endingsN(seen),detail:''});}
  else stories.push({title:words.scenario,headline:coopDaySummary(plays,plays.at(-1),raw,lang),detail:decided?words.coopRate(wins,decided):''});
 };
 const kind=!comp.length?'coop':comp.some(play=>play.players.some(person=>person.culprit===true))?'mystery':HOLDEM.test(String(game.name||''))?'holdem':comp.some(play=>play.players.some(person=>person.teamId))?(comp.some(play=>play.players.some(person=>HIDDEN.test(String(person.teamName||''))))?'role':'team'):['highest','lowest'].includes(recordMode(comp[0]))?'score':'win';
 {const plays=mixed?comp:allToday;
 // 추리: 판마다 해결·도주를 세고, 추리 성공은 모든 판 합계(마지막 판만 쓰지 않는다).
 if(kind==='mystery'){let solved=0,escaped=0,right=0,total=0;for(const play of plays){const culprits=play.players.filter(person=>person.culprit===true),others=play.players.filter(person=>person.culprit!==true&&named(person));if(culprits.length>0&&culprits.every(person=>person.winner===true))escaped++;else solved++;right+=others.filter(person=>person.guess==='right').length;total+=others.length;}stories.push({title:words.caseTitle,headline:plays.length===1?(escaped?words.escaped:words.solved):words.caseDay(solved,escaped),detail:words.guessed(right,total)});}
 else if(kind==='coop')coopBlock(plays);
 else if(kind==='holdem'&&winners){
  const sums=new Map();let pot=null;for(const play of plays)for(const person of play.players){if(!named(person)||typeof person.score!=='number')continue;const p=who(play,person),row=sums.get(p.key)||{label:p.name,value:0};row.value+=person.score;sums.set(p.key,row);if(!pot||person.score>pot.score)pot={score:person.score,name:p.name};}
  const rows=[...sums.values()].filter(row=>row.value>0).sort((a,b)=>b.value-a.value).slice(0,3);if(rows.length)chart={kind:'bars',title:words.chipsChart,rows:rows.map(row=>({...row,text:`+${row.value.toLocaleString(lang==='ko'?'ko-KR':'en-US')}`}))};
  if(pot&&pot.score>0&&!(plays.length===1&&chart))stories.push({title:words.bigHand,headline:`${pot.name} +${pot.score.toLocaleString(lang==='ko'?'ko-KR':'en-US')}`,detail:''});
 }else if(kind==='role'){
  const hidden=new Map(),liars=new Map(),sides=new Map();let side='';
  for(const play of plays){const wins=new Set(winnerIds(play));for(const person of play.players){const team=String(person.teamName||'').trim();if(!team)continue;if(HIDDEN.test(team)){side=team;if(named(person)){const p=who(play,person),row=hidden.get(p.key)||{name:p.name,count:0,wins:0};row.count++;if(wins.has(person.id))row.wins++;hidden.set(p.key,row);}}}
   const won=[...new Set(play.players.filter(person=>wins.has(person.id)).map(person=>String(person.teamName||'').trim()).filter(Boolean))];for(const team of won)sides.set(team,(sides.get(team)||0)+1);}
  const most=[...hidden.values()].sort((a,b)=>b.count-a.count)[0];if(most&&plays.length>=2)stories.push({title:words.roleMost(side),headline:most.name,detail:words.roleTimes(most.count)});
  if(winners){if(sides.size)chart={kind:'bars',title:words.sidesChart,rows:[...sides].map(([label,value])=>({label,value,text:words.winsN(value)}))};const liar=[...hidden.values()].filter(row=>row.wins>0).sort((a,b)=>b.wins-a.wins)[0];if(liar)stories.push({title:words.liar,headline:liar.name,detail:words.liarDetail(side,liar.wins)});}
 }else if(kind==='score'&&winners){
  const low=plays[0].rule==='lowest',better=(a,b)=>low?a<b:a>b;let top=null,blow=null,close=null;const todayBest=new Map();
  // 1등·2등은 익명까지 넣은 순위로 정한다(익명이 이긴 판을 다른 사람 승리로 쓰지 않게). 공동 1위는 함께, 동점 판은 점수 차 이야기에서 뺀다.
  let bestAll=null;
  for(const play of plays){const entries=play.players.filter(person=>typeof person.score==='number'&&Number.isFinite(person.score)),scored=entries.filter(named);if(!entries.length||entries.length>1&&entries.every(person=>person.score===0))continue;const sorted=[...entries].sort((a,b)=>low?a.score-b.score:b.score-a.score),best=sorted[0].score,leaders=sorted.filter(person=>person.score===best),runner=sorted.find(person=>person.score!==best),names=leaders.filter(named).map(person=>who(play,person).name);
   if(bestAll===null||better(best,bestAll))bestAll=best;
   if(names.length){if(!top||better(best,top.score))top={score:best,names};else if(best===top.score)top.names=[...new Set([...top.names,...names])];}
   if(scoreSides(play).filter(person=>person.score===best).length===1&&leaders.every(named)&&runner){const gap=Math.abs(best-runner.score);if(!blow||gap>blow.gap)blow={gap,name:names.join(', ')};if(gap<=3&&Math.max(Math.abs(best),Math.abs(runner.score))>=10&&(!close||gap<close.gap))close={gap,scores:[best,runner.score]};}
   for(const person of scored){const p=who(play,person),row=todayBest.get(p.key);if(!row||better(person.score,row.score))todayBest.set(p.key,{...p,score:person.score});}}
  const pb=[...todayBest.values()].map(row=>{const prior=before.flatMap(play=>play.players.filter(person=>typeof person.score==='number'&&named(person)&&who(play,person).key===row.key).map(person=>person.score));return prior.length&&better(row.score,low?Math.min(...prior):Math.max(...prior))?{...row,prior:low?Math.min(...prior):Math.max(...prior)}:null;}).filter(Boolean).sort((a,b)=>(b.key==='\u0000self')-(a.key==='\u0000self'))[0];
  // 익명이 더 높은 점수를 냈으면 오늘 최고점은 쓰지 않는다. 오늘 최고점이 곧 개인 최고점 갱신(같은 사람·같은 점수)이면 개인 최고점 한 줄만 남긴다.
  if(top&&bestAll!==null&&better(bestAll,top.score))top=null;
  const tiedPb=!!(pb&&top&&pb.score===top.score&&top.names.includes(pb.name)),others=tiedPb?top.names.filter(name=>name!==pb.name):[];
  if(top&&!tiedPb)stories.push({title:plays.length===1?(plays[0].players.length===1?words.soloScore:words.winner):words.topScore,headline:`${top.names.join(', ')} ${words.points(top.score)}`,detail:''});
  if(pb)stories.push({title:words.personalBest,headline:`${pb.name} ${words.points(pb.score)}`,detail:others.length?`${words.tiedWith(others.join(', '))} · ${words.before(pb.prior)}`:words.before(pb.prior)});
  if(blow&&blow.gap>=10)stories.push({title:words.blowout,headline:words.wonBy(blow.gap),detail:blow.name});
  const winning=list=>list.map(play=>{const scored=play.players.filter(person=>typeof person.score==='number');return scored.length?(low?Math.min:Math.max)(...scored.map(person=>person.score)):null;}).filter(value=>value!==null);
  const now=winning(plays),then=winning(before);if(then.length>=3&&now.length){const diff=average(now)-average(then);if(diff)stories.push({title:words.usual,headline:words.usualHead(diff),detail:words.usualDetail(average(then),average(now))});}
  if(plays.length>=2){const rows=winBars(plays);if(rows.length)chart={kind:'bars',title:words.winsChart,rows};}
 }else if(kind==='team'){
  // 팀전: 팀 이름별로 오늘의 팀원(합집합)과 이긴 판 수. 이긴 팀부터 카드 한 장씩, 여러 판이면 팀별 승리 막대.
  const teams=new Map();
  for(const play of plays){const wins=new Set(winnerIds(play)),won=new Set();for(const person of play.players){const label=String(person.teamName||'').trim();if(!label)continue;const row=teams.get(label)||{label,members:new Map(),wins:0};if(named(person)){const p=who(play,person);row.members.set(p.key,p.name);}if(wins.has(person.id))won.add(label);teams.set(label,row);}for(const label of won)teams.get(label).wins++;}
  const sorted=[...teams.values()].sort((a,b)=>winners?b.wins-a.wins:0),seenIn=new Map();for(const row of sorted)for(const key of row.members.keys())seenIn.set(key,(seenIn.get(key)||0)+1);
  // 판마다 팀 구성이 바뀌어 같은 사람이 여러 팀에 있으면 팀별 멤버를 합치지 않고 사람별 승리로 보여 준다.
  if([...seenIn.values()].some(count=>count>1)){if(winners){const rows=winBars(plays);if(rows.length)chart={kind:'bars',title:words.winsChart,rows};}teamSwap=true;}
  else{if(winners&&plays.length>=2&&sorted.some(row=>row.wins))chart={kind:'bars',title:words.teamWins,rows:sorted.map(row=>({label:row.label,value:row.wins,text:words.winsN(row.wins)}))};
  for(const row of sorted.slice(0,4))if(row.members.size)stories.push({kind:'team',title:winners&&row.wins?(plays.length===1?`${row.label} · ${words.teamWon}`:`${row.label} · ${words.winsN(row.wins)}`):row.label,headline:[...row.members.values()].join(', '),detail:''});}
 }else if(kind==='win'&&winners){
  if(plays.length>=2){const rows=winBars(plays);if(rows.length)chart={kind:'bars',title:words.winsChart,rows};}
  // 무승부: 모두 비긴 판(무승부 표시가 있고 승자가 없는 판).
  const draws=plays.filter(play=>play.players.some(person=>person.draw===true)&&!winnerIds(play).length).length;if(draws)stories.push({title:plays.length===1?words.results:words.draws,headline:words.drawsHead(draws,plays.length),detail:''});
  // 연승: 오늘 마지막 판 우승자가 이 게임에서 이어 간 연속 우승.
  const last=plays.at(-1),lastWinners=winnerIds(last).map(id=>last.players.find(person=>person.id===id)).filter(person=>person&&named(person));
  if(plays.length===1&&lastWinners.length)stories.push({title:words.winner,headline:lastWinners.map(person=>who(last,person).name).join(', '),detail:''});
  for(const person of lastWinners.slice(0,1)){const target=who(last,person).key;let run=0;for(let index=all.length-1;index>=0;index--){const play=all[index],won=winnerIds(play).some(id=>{const p=play.players.find(item=>item.id===id);return p&&named(p)&&who(play,p).key===target;});if(!won)break;run++;}if(run>=2)stories.push({title:words.streak,headline:words.streakHead(who(last,person).name,run),detail:''});}
  const leader=list=>{const rows=new Map();for(const play of list)for(const id of winnerIds(play)){const p=play.players.find(item=>item.id===id);if(!p||!named(p))continue;const k=who(play,p),row=rows.get(k.key)||{...k,wins:0};row.wins++;rows.set(k.key,row);}const sorted=[...rows.values()].sort((a,b)=>b.wins-a.wins);return sorted[0]&&(!sorted[1]||sorted[0].wins>sorted[1].wins)?sorted[0]:null;};
  const was=leader(before),now=leader(all);if(was&&now&&was.key!==now.key)stories.push({title:words.leader,headline:now.name,detail:words.winsN(now.wins)});
 }
 }
 if(mixed)coopBlock(coopPlays);
 stories.push(...progressStories(all,name,words,profile,winners),...contextStories(raw,all,before,plays,date,key,words,who,named,lang).filter(story=>!(kind==='team'&&!teamSwap&&story.kind==='players')));
 if(full&&winners&&!mask&&kind!=='coop'){const results=resultsChart(comp.length?comp:plays,kind,words,who,named,lang);if(results){chart=results;for(let index=stories.length-1;index>=0;index--)if(stories[index].kind==='players')stories.splice(index,1);}}
 if(!stories.length)stories.push({title:words.todayTitle,headline:words.playsN(plays.length),detail:formatShareDate(date,lang)});
 return {key,game,name,expansions:[...new Map(plays.flatMap(p=>p.expansions||[]).map(x=>[x.id,x])).values()].map(x=>localizedGameName({name:x.name,bggId:x.id},lang).replace(/^[^:]+:\s*(?=\S)/,'')),imageUrl:shareCoverUrl(game),isNew:!before.length,today:plays.length,total:all.length,todayLine:words.today(plays.length,all.length),chart,stories};
}

const selfIn=(play,profile)=>play.players.find(person=>person.isSelf===true)||meIn(play,profile);
// 설욕전: 오늘 이긴 판의 상대 중, 그 게임 바로 전 맞대결에서 나를 이긴 사람. 통산 전적: 오늘 마지막 판이 2인(이름 있음)일 때 이 게임 누적.
function personalStories(all,plays,words,who,named,profile,{mask,winners}){
 if(mask||!winners)return [];const out=[];
 for(const play of plays){const me=selfIn(play,profile),wins=new Set(winnerIds(play));if(!me||!wins.has(me.id))continue;
  const beaten=play.players.filter(person=>person.id!==me.id&&named(person)&&!wins.has(person.id));
  const hit=beaten.find(person=>{const target=who(play,person).key,prior=[...all.slice(0,all.indexOf(play))].reverse().find(item=>{const mine=selfIn(item,profile);return mine&&item.players.some(other=>named(other)&&who(item,other).key===target);});if(!prior)return false;const priorWins=new Set(winnerIds(prior)),mine=selfIn(prior,profile),them=prior.players.find(other=>named(other)&&who(prior,other).key===target);return them&&priorWins.has(them.id)&&!priorWins.has(mine.id);});
  if(hit){out.push({title:words.revenge,headline:words.revengeHead,detail:words.versus(who(play,hit).name)});break;}}
 const last=plays.at(-1),me=selfIn(last,profile),people=last.players.filter(named);
 if(me&&people.length===2){const other=people.find(person=>person.id!==me.id),target=who(last,other).key;let mine=0,theirs=0;
  for(const play of all){const self=selfIn(play,profile),them=play.players.find(person=>named(person)&&who(play,person).key===target);if(!self||!them)continue;const wins=new Set(winnerIds(play));if(wins.has(self.id)&&!wins.has(them.id))mine++;if(wins.has(them.id)&&!wins.has(self.id))theirs++;}
  if(mine+theirs>=2)out.push({title:words.h2h,headline:words.h2hHead(who(last,me).name,mine,theirs,who(last,other).name),detail:''});}
 return out;
}
// 최근 흐름: 이 게임에서 나의 최근 5판(5판 이상 기록, 승패가 나온 판). 다음 목표: 이 게임 다음 기준 판 수까지 3판 이내.
function progressStories(all,name,words,profile,winners){
 const out=[];
 if(winners){const results=all.map(play=>{const me=selfIn(play,profile),wins=winnerIds(play);return me&&wins.length?wins.includes(me.id):null;}).filter(value=>value!==null).slice(-5);if(results.length>=5){const won=results.filter(Boolean).length;out.push({title:words.form,headline:words.formHead(won,results.length),detail:results.map(win=>win?'●':'○').join('')});}}
 return out;
}
// 하루 이야기(가벼운 날 첫 게임 장): N주 연속 게임 나이트 또는 이번 주 N번째, 통산 N판까지 M판.
export function dayStories(raw,date,{locale}={}){
 const words=COPY[shareLanguage(locale)],out=[],DAY=86400000,week=value=>{const time=Date.parse(value+'T00:00:00Z'),day=(new Date(time).getUTCDay()+6)%7;return new Date(time-day*DAY).toISOString().slice(0,10);};
 const days=[...new Set(raw.map(play=>play.date).filter(value=>value&&value<=date))],weeks=new Set(days.map(week));
 let streak=0;for(let cursor=Date.parse(week(date)+'T00:00:00Z');weeks.has(new Date(cursor).toISOString().slice(0,10));cursor-=7*DAY)streak++;
 const thisWeek=days.filter(value=>week(value)===week(date)).length;
 if(streak>=2)out.push({title:words.steady,headline:words.weeksHead(streak),detail:''});else if(thisWeek>=2)out.push({title:words.steady,headline:words.weekHead(thisWeek),detail:''});
 const total=raw.filter(play=>play.date&&play.date<=date).length,next=[...MILESTONES.plays,...Array.from({length:20},(_,i)=>1500+i*500)].find(count=>count>total);if(next&&next-total<=5)out.push({title:words.goal,headline:words.totalGoal(next,next-total),detail:''});
 return out;
}
// 승부와 무관한 이야기: 참여자(먼저, 4줄 제한에 밀리지 않게) · 이 멤버로 N번째 · 이번 달 N번째. (많이 한 게임 순위는 사람 순위로 읽혀 넣지 않는다.) 통산 판 수와 같은 숫자는 표지 아래 '통산 N판'과 겹치므로 생략. ('N일 만에 플레이'는 두지 않는다.)
function contextStories(raw,all,before,plays,date,key,words,who,named,lang){
 const out=[];
 const crewKey=play=>play.players.filter(named).map(person=>who(play,person).key).sort().join('\u0001'),crew=crewKey(plays.at(-1));
 if(crew&&before.some(play=>crewKey(play)===crew)){const count=all.filter(play=>crewKey(play)===crew).length;if(count<all.length)out.push({title:words.crew,headline:words.crewHead(count),detail:''});}
 const month=date.slice(0,7);if(before.some(play=>play.date.startsWith(month))){const count=all.filter(play=>play.date.startsWith(month)).length;if(count>=3&&count<all.length)out.push({title:words.month,headline:words.monthHead(count),detail:''});}
 const people=new Map();for(const play of plays)for(const person of play.players.filter(named)){const p=who(play,person);if(!people.has(p.key))people.set(p.key,p.name);}if(people.size>=2)out.unshift({kind:'players',lang,title:words.players,headline:[...people.values()].join(', '),detail:''});
 return out;
}
// 결과표: 한 판이면 순위표(순위·이름·점수), 여러 판이면 판마다 한 줄(최근 4판). 팀·역할은 이긴 진영과 멤버.
function resultsChart(plays,kind,words,who,named,lang){
 const number=value=>(kind==='holdem'&&value>0?'+':'')+value.toLocaleString(lang==='ko'?'ko-KR':'en-US');
 const ranked=play=>{const people=play.players.filter(named),mode=recordMode(play);
  if(mode==='highest'||mode==='lowest'){const sorted=people.filter(person=>typeof person.score==='number').sort((a,b)=>mode==='lowest'?a.score-b.score:b.score-a.score);return sorted.map(person=>({rank:sorted.findIndex(other=>other.score===person.score)+1,name:who(play,person).name,text:number(person.score)}));}
  if(mode==='rank')return people.filter(person=>Number.isInteger(person.rank)).sort((a,b)=>a.rank-b.rank).map(person=>({rank:person.rank,name:who(play,person).name,text:''}));
  const wins=new Set(winnerIds(play));return [...people].sort((a,b)=>wins.has(b.id)-wins.has(a.id)).map(person=>({rank:wins.has(person.id)?1:2,name:who(play,person).name,text:wins.has(person.id)?'🏆':''}));};
 const teamLine=play=>{const wins=new Set(winnerIds(play)),winners=play.players.filter(person=>wins.has(person.id)),side=String(winners[0]?.teamName||'').trim(),members=winners.filter(named).map(person=>who(play,person).name).join(', ');return side?`${words.sideWon(side)} · ${members}`:members;};
 const team=kind==='role'||kind==='team';
 if(plays.length===1&&!team){const rows=ranked(plays[0]).slice(0,6);return rows.length?{kind:'table',title:words.results,rows}:null;}
 const shown=plays.slice(-4),offset=plays.length-shown.length,rows=shown.map((play,index)=>({label:words.gameN(offset+index+1),text:team?teamLine(play):ranked(play).map(row=>row.text&&row.text!=='🏆'?`${row.name} ${row.text}`:row.text?`${row.text} ${row.name}`:row.name).join(' · ')}));
 return {kind:'plays',title:words.results,rows,more:offset?words.morePlays(offset):''};
}
// 게임 장 한 장: 표지(이름·오늘/통산) → 차트(있으면) → 이야기 카드 2장, 차트가 없으면 이야기 카드를 세로로 최대 4장.
function drawChart(ctx,chart,x,y,w,h){
 box(ctx,x,y,w,h);line(ctx,chart.title,x+32,y+50,w-64,{size:26,weight:600,color:'#9fc8f7'});
 if(chart.kind==='table'){const rowH=(h-96)/chart.rows.length;chart.rows.forEach((row,index)=>{const cy=y+80+index*rowH+rowH/2+10;line(ctx,String(row.rank),x+52,cy,60,{size:30,weight:800,color:row.rank===1?'#5fe0d0':'#82bfff',align:'center'});line(ctx,row.name,x+100,cy,w-330,{size:30,min:22,weight:800});if(row.text)line(ctx,row.text,x+w-32,cy,190,{size:30,min:16,weight:800,align:'right'});});return;}
 if(chart.kind==='plays'){const rowH=(h-96)/(chart.rows.length+(chart.more?1:0));chart.rows.forEach((row,index)=>{const cy=y+80+index*rowH+rowH/2+10;line(ctx,row.label,x+32,cy,110,{size:24,weight:700,color:'#9fc8f7'});line(ctx,row.text,x+150,cy,w-182,{size:26,min:15,weight:700});});if(chart.more)line(ctx,chart.more,x+32,y+80+chart.rows.length*rowH+rowH/2+10,w-64,{size:22,weight:600,color:'#9fc8f7'});return;}
 // 최근 미션 8개까지. 5개 이상이면 두 열(왼쪽 열을 위에서부터 4줄 채운 뒤 오른쪽 열). 크기는 Figma 'Share/Mission Row'(줄 36·간격 12, 이름 110, 칸 36·간격 8) 기준.
 if(chart.kind==='missions'){const rows=chart.rows.slice(-MISSION_ROWS),cols=rows.length>4?2:1,colW=(w-68)/cols,labelW=126,size=36,fit=Math.max(1,Math.floor((colW-labelW+8)/(size+8)));rows.forEach((row,index)=>{const left=x+34+Math.floor(index/4)*colW,cy=y+MISSION_TOP+(index%4)*(size+12)+size/2;line(ctx,row.label,left,cy+7,labelW-16,{size:20,min:14,weight:600});row.marks.slice(-Math.min(10,fit)).forEach((ok,k)=>{const mx=left+labelW+k*(size+8);fillRound(ctx,mx,cy-size/2,size,size,8,ok?'#3fcf9a':'#d9566a');line(ctx,ok?'✓':'✕',mx+size/2,cy+9,size,{size:24,min:12,weight:800,align:'center'});});});return;}
 const rows=chart.rows.slice(0,4),max=Math.max(1,...rows.map(row=>row.value)),rowH=(h-96)/Math.max(rows.length,1),labelW=180,textW=150;
 rows.forEach((row,index)=>{const cy=y+80+index*rowH+rowH/2;line(ctx,row.label,x+32,cy+10,labelW-16,{size:28,min:22,weight:800});const barW=(w-64-labelW-textW)*row.value/max;fillRound(ctx,x+32+labelW,cy-12,Math.max(barW,8),24,12,index===0?'#5fe0d0':'#4fa3ff');line(ctx,row.text,x+w-32,cy+10,textW-12,{size:26,min:14,weight:700,align:'right'});});
}
// 미션 차트: 위 여백 28 + 제목 33 + 12, 아래 여백 30(Figma B-4).
const MISSION_ROWS=8,MISSION_TOP=73,missionChartH=n=>MISSION_TOP+Math.min(4,n)*48-12+30;
// 시나리오 진행 줄: 시나리오 번호 옆에 판마다 실패(✕)·성공(✓) 칸. 폭이 모자라면 최근 시나리오부터 남긴다.
function drawMarks(ctx,groups,x,base,w){const size=34,gap=6,space=18,cy=base-12,fit=[];let used=0;
 line(ctx,'',x,base,1,{size:22,min:16,weight:700});// 번호 글꼴로 폭을 잰다.
 for(const group of [...groups].reverse()){const marks=group.marks.slice(-6),width=ctx.measureText(group.label).width+10+marks.length*(size+gap)-gap;if(fit.length&&used+width+space>w)break;fit.unshift({...group,marks,width});used+=width+(fit.length>1?space:0);}
 let left=x;for(const group of fit){line(ctx,group.label,left,cy+8,group.width,{size:22,min:16,weight:700,color:'#cfe3ff'});let mx=left+ctx.measureText(group.label).width+10;for(const ok of group.marks){fillRound(ctx,mx,cy-size/2,size,size,8,ok?'#3fcf9a':'#d9566a');line(ctx,ok?'✓':'✕',mx+size/2,cy+9,size,{size:22,min:12,weight:800,align:'center'});mx+=size+gap;}left+=group.width+space;}
}
// 참여자 줄은 다른 줄 글씨 크기에 영향을 주지 않는다. 한 줄에 안 들어가면 28px로 이름 단위 두 줄, 그래도 넘치면 '외 N명'.
function playersRow(ctx,story,x,y,w,head){line(ctx,'',x,y,1,{size:head,weight:800});if(ctx.measureText(story.headline).width<=w-64)return false;
 line(ctx,story.title,x+32,y+40,w-64,{size:22,weight:600,color:'#9fc8f7'});line(ctx,'',x,y,1,{size:28,weight:800});
 const names=story.headline.split(', '),rows=[''];let used=0;for(const name of names){const next=rows.at(-1)?rows.at(-1)+', '+name:name;if(ctx.measureText(next).width<=w-64||!rows.at(-1)){rows[rows.length-1]=next;used++;}else if(rows.length<2){rows.push(name);used++;}else break;}
 if(used<names.length)rows[1]+=story.lang==='ko'?` 외 ${names.length-used}명`:` +${names.length-used} more`;
 rows.forEach((text,index)=>line(ctx,text,x+32,y+84+index*38,w-64,{size:28,min:20,weight:800}));return true;}
function storyRow(ctx,story,x,y,w,h,head=34){box(ctx,x,y,w,h);if(story.kind==='players'&&playersRow(ctx,story,x,y,w,head))return;const [,headY]=stackText(ctx,{x:x+32,y,w:story.detail?w*.62:w-64,h},[{text:story.title,size:22,min:15,weight:600,color:'#9fc8f7'},{text:story.marks?' ':story.headline,size:head,min:Math.min(head,20),weight:800,gap:16}]);if(story.marks)drawMarks(ctx,story.marks,x+32,headY,story.detail?w*.62:w-64);if(story.detail)line(ctx,story.detail,x+w-32,headY,w*.32,{size:22,min:14,weight:600,color:'#b8cde6',align:'right'});}
// 표지는 자르지 않고 글 위쪽 칸에 통째로 넣고, 남는 자리는 같은 표지를 흐리게 깐다(ctx.filter가 없는 Safari도 되게 축소 후 확대).
export function wholeCover(image,x,y,w,h){const [a,b]=coverCrop(image.src)||[0,1],sw=(b-a)*image.naturalWidth,sh=image.naturalHeight,scale=Math.min(w/sw,h/sh),dw=sw*scale,dh=sh*scale;return [a*image.naturalWidth,0,sw,sh,x+(w-dw)/2,y+(h-dh)/2,dw,dh];}
function gameCover(ctx,image,x,y,w,h,textH){
 const small=document.createElement('canvas');small.width=24;small.height=Math.round(24*h/w);const sc=small.getContext('2d');sc.imageSmoothingQuality=ctx.imageSmoothingQuality='high';cover(sc,image,'',0,0,small.width,small.height,0);
 ctx.save();roundRect(ctx,x,y,w,h,28);ctx.clip();ctx.drawImage(small,x,y,w,h);ctx.fillStyle='rgba(4,10,20,.45)';ctx.fillRect(x,y,w,h);ctx.restore();
 shade(ctx,x,y,w,h,28,.5);const art=wholeCover(image,x+20,y+20,w-40,h-textH-20);ctx.save();roundRect(ctx,...art.slice(4),12);ctx.clip();ctx.drawImage(image,...art);ctx.restore();
}
export async function createGameSlide(story,image,page,total){
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const ctx=canvas.getContext('2d');frame(ctx,page,total);
 // 차트·카드 높이를 먼저 정하고 남는 세로 공간은 표지가 채운다.
 const top=112,bottom=1290,chartH=!story.chart?0:story.chart.kind==='table'?96+story.chart.rows.length*56:story.chart.kind==='plays'?96+(story.chart.rows.length+(story.chart.more?1:0))*56:story.chart.kind==='missions'?missionChartH(Math.min(MISSION_ROWS,story.chart.rows.length)):Math.min(316,96+Math.min(4,story.chart.rows.length)*62),rows=story.chart?[]:story.stories.slice(0,4),rowH=150,content=story.chart?chartH+24+196:rows.length*rowH+14*(rows.length-1),coverH=Math.max(420,bottom-top-24-content);const ex=story.expansions?.length?'+ '+story.expansions.join(' · '):'';if(image)gameCover(ctx,image,X,top,CW,coverH,ex?174:132);else cover(ctx,image,story.name,X,top,CW,coverH,28);
 // 표지 왼쪽 위 배지: NEW, 가벼운 날의 하루 이야기(연속 플레이·통산 목표).
 let badgeX=X+20;const badge=(text,opts={})=>{pill(ctx,text,badgeX,top+20,{align:'left',size:24,...opts});badgeX+=ctx.measureText(text).width+24*1.1+10;};
 if(story.isNew)badge('NEW',{fill:'#ffcf5c',color:'#1a1300'});for(const text of story.badges||[])badge(text);
 line(ctx,story.name,X+32,top+coverH-(ex?112:70),CW-64,{size:46,min:26,weight:800});if(ex)line(ctx,ex,X+32,top+coverH-68,CW-64,{size:26,min:18,weight:700,color:'#ffd479'});line(ctx,story.todayLine,X+32,top+coverH-28,CW-64,{size:24,min:18,weight:600,color:'#cfe3ff'});
 let y=top+coverH+24;
 if(story.chart){drawChart(ctx,story.chart,X,y,CW,chartH);y+=chartH+24;const cards=story.stories.slice(0,2),h=Math.min(196,bottom-y),cw=(CW-24*(cards.length-1))/cards.length,head=36;cards.forEach((item,index)=>card(ctx,item,X+index*(cw+24),y,cw,h,head,cards.some(other=>other.detail)?3:2));}
 else{const head=34;rows.forEach((item,index)=>storyRow(ctx,item,X,y+index*(rowH+14),CW,rowH,head));}
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('image')),'image/jpeg',.9));
}

// records: 통계와 같은 기록(1장), raw: 원래 기록(게임 장). 둘 다 고른 날까지.
export function openDayShare(records,profile,{raw=records}={}){
 const words=recapCopy();
 return openShareDialog({heading:words.dayDialog,setHint:words.daySetHint,singleHint:words.daySingleHint,fileBase:`score-${records.map(play=>play.date).filter(Boolean).sort().at(-1)||'day'}`,winners:true,full:false,make:async state=>{
  const mask=state.scope!=='friends',data=recentShareData(records,profile,state.lang,{winners:state.winners,mask});await loadLargeCovers(data.games.map(game=>game.game));for(const game of data.games)game.imageUrl=shareCoverUrl(game.game);const first=await createRecentShareImage(data);
  if(state.format!=='set')return {blobs:[first],title:data.title};
  const light=data.games.length<=2,stories=data.games.slice(0,MAX_GAMES).map(game=>gameStory(raw,data.date,game.key,profile,{locale:state.lang,mask,winners:state.winners,full:state.full&&!mask&&state.winners})).filter(Boolean),images=await Promise.all(stories.map(story=>loadImage(story.imageUrl)));
  // 가벼운 날(1~2게임): 1장 요약 없이 게임 장만(이번 달 결산 장은 붙이지 않는다). 표지에 하루 이야기(N주 연속 등) 배지는 붙이지 않는다(그 게임 기록으로 읽힌다).
  if(light&&stories.length){const blobs=[];for(const [index,story]of stories.entries())blobs.push(await createGameSlide(story,images[index],index+1,stories.length));return {blobs,title:data.title};}
  // 게임 장은 첫 장 포함 10장까지(9게임). 넘친 게임은 마지막 게임 장 배지로 알린다.
  const extra=data.games.length-stories.length;if(extra>0&&stories.length)stories[stories.length-1]={...stories.at(-1),badges:[COPY[shareLanguage(state.lang)].moreGames(extra)]};
  const blobs=[first];for(const [index,story]of stories.entries())blobs.push(await createGameSlide(story,images[index],index+2,stories.length+1));
  return {blobs,title:data.title};}});
}
