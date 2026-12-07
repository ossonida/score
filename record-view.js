import {recordMode,modeLabels,modeStats,resultLabel,winnerIds,missionSummary,gameKey,coopKind,coopParts,coopDifficultyStats,coopCampaignStats} from './records-core.js?v=405';
import {missionName,missionRange} from './mission-names.js?v=5';
import {formatDuration} from './turn-timer-core.js?v=294';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const num=n=>n===null||n===undefined?'—':n.toLocaleString('ko-KR',{maximumFractionDigits:1});
const rate=n=>n===null?'—':num(n*100)+'%';
// 턴 타이머를 쓴 기록만: 플레이 시간과 플레이어별 소요 시간. 턴별 이력은 펼칠 때 그린다.
export function renderTurnTimerSummary(play){
 const t=play?.turnTimer;if(!t||typeof t!=='object'||!t.players)return null;
 const names=new Map(play.players.map(p=>[p.id,p.name])),nameOf=id=>names.get(id)||'삭제된 플레이어',box=el('section',undefined,'record-turn-timer');box.setAttribute('aria-label','턴 타이머 기록');
 const head=el('p',undefined,'record-turn-timer-head');head.append(el('span','플레이 시간'),el('strong',formatDuration(t.totalMs)));
 const meta=[`라운드 ${t.rounds}`,...(t.sharedMs?[`공용 ${formatDuration(t.sharedMs)}`]:[]),...(t.firstStarter&&names.has(t.firstStarter)?[`최초 선플레이어 ${nameOf(t.firstStarter)}`]:[])];head.append(el('small',meta.join(' · ')));box.append(head);
 const list=el('ul',undefined,'record-turn-timer-players');for(const p of play.players){if(!Number.isSafeInteger(t.players[p.id]))continue;const row=el('li');row.append(el('span',p.name),el('strong',formatDuration(t.players[p.id])));list.append(row);}box.append(list);
 if(Array.isArray(t.turns)&&t.turns.length){const details=el('details',undefined,'record-turn-timer-turns'),summary=el('summary',`턴별 기록 ${t.turns.length}턴`),turns=el('ol');details.append(summary,turns);details.addEventListener('toggle',()=>{if(!details.open||turns.childElementCount)return;for(const turn of t.turns){const row=el('li');row.append(el('small',`R${turn.round}`),el('span',nameOf(turn.player)),el('strong',formatDuration(turn.ms)));turns.append(row);}});box.append(details);}
 return box;
}
function action(text,label,callback,cls){const b=el('button',text,cls);b.type='button';b.setAttribute('aria-label',label);b.onclick=callback;return b;}
export function renderRecordParticipants(play,me,onEdit){
 const mode=recordMode(play),list=el('ul',undefined,'record-scores record-mode-'+mode);
 const name=p=>action(p.name+(p.id===me?.id?' · 나':''),p.name+' 이름 수정',()=>onEdit(play,p,'name'),'record-edit-name');
 if(mode==='team'){
  for(const id of new Set(play.players.map(p=>p.teamId))){
   const members=play.players.filter(p=>p.teamId===id),first=members[0],row=el('li',undefined,'record-team'),heading=el('div',undefined,'record-team-heading');
   heading.append(el('strong',first.teamName),action(resultLabel(play,first),first.teamName+' 결과 수정',()=>onEdit(play,first,'result'),'record-edit-result'));
   const people=el('div',undefined,'record-team-members');for(const p of members)people.append(name(p));row.append(heading,people);list.append(row);
  }
  return list;
 }
 if(mode==='cooperative'&&Array.isArray(play.missionAttempts)){
  const row=el('li',undefined,'record-cooperative-result record-mission-result');row.append(el('strong',resultLabel(play,play.players[0]),'record-mission-outcome'),el('span',(s=>s?`${missionRange(play.game,s.first,s.last)} · 클리어 ${s.cleared} · 시도 ${s.attempts}`:'')(missionSummary(play.missionAttempts)),'record-mission-summary'));list.append(row);
 }else if(mode==='cooperative'){
  const row=el('li',undefined,'record-cooperative-result'),first=play.players[0];
  const kind=coopKind(play),parts=coopParts(play);if(parts.includes('difficulty'))row.append(el('span',`${play.difficulty} 난이도`,'record-coop-detail'));if(parts.includes('scenario'))row.append(el('span',`시나리오 ${play.scenario}${Number.isInteger(play.scenarioLevel)?` · 레벨 ${play.scenarioLevel}`:''}`,'record-coop-detail'));if(parts.includes('ending'))row.append(el('span',play.ending+' 결말','record-coop-detail'));row.append(action(resultLabel(play,first),'협력 전체 결과 수정',()=>onEdit(play,first,'cooperativeResult'),'record-edit-result'));if(kind==='score'||parts.includes('score'))row.append(action(play.sharedScore===undefined?'공동 점수 추가':num(play.sharedScore)+'점 · 공동','공동 점수 수정',()=>onEdit(play,first,'sharedScore'),'record-edit-score'));list.append(row);
 }
 const sorted=[...play.players].sort((a,b)=>mode==='rank'?(a.rank??Infinity)-(b.rank??Infinity):['highest','lowest'].includes(mode)?a.score===null?(b.score===null?0:1):b.score===null?-1:mode==='lowest'?a.score-b.score:b.score-a.score:0);
 for(const p of sorted){
  const row=el('li');row.append(name(p));
  if(['highest','lowest','unknown'].includes(mode))row.append(action(p.score===null?'점수 없음':num(p.score)+'점',p.name+' 점수 수정',()=>onEdit(play,p,'score'),'record-edit-score'));
  if(['rank','win','unknown'].includes(mode))row.append(action(resultLabel(play,p),p.name+(mode==='rank'?' 순위 수정':' 결과 수정'),()=>onEdit(play,p,'result'),'record-edit-result'));
  else if(mode!=='cooperative')row.append(el('span',winnerIds(play).includes(p.id)?'우승':'','record-win'));
  list.append(row);
 }
 return list;
}
const byPlayedAt=(a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.createdAt||'').localeCompare(String(b.createdAt||''));
export function cooperativeStats(plays){
 const sorted=[...plays].sort(byPlayedAt),known=sorted.filter(p=>['success','failure'].includes(p.cooperativeResult)),successes=known.filter(p=>p.cooperativeResult==='success').length;
 const singleGame=new Set(sorted.map(p=>gameKey(p.game))).size===1,scores=sorted.map(p=>p.sharedScore).filter(Number.isFinite);
 const missionPlays=singleGame?sorted.filter(p=>Array.isArray(p.missionAttempts)&&p.missionAttempts.length):[];
 let missions=null;
 if(missionPlays.length){
  const attempts=missionPlays.flatMap(p=>p.missionAttempts),tries=new Map();
  for(const item of attempts)tries.set(item.mission,(tries.get(item.mission)||0)+1);
  const clearedMissions=attempts.filter(item=>item.result==='success').map(item=>item.mission);
  missions={next:missionSummary(missionPlays.at(-1).missionAttempts).next,best:clearedMissions.length?Math.max(...clearedMissions):null,cleared:new Set(clearedMissions).size,attempts:attempts.length,average:attempts.length/tries.size,hardest:[...tries].filter(([,count])=>count>1).sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,3).map(([mission,count])=>({mission,count}))};
 }
 const difficulty=singleGame&&sorted.some(p=>coopParts(p).includes('difficulty'))?coopDifficultyStats(sorted):null,campaign=singleGame&&sorted.some(p=>coopParts(p).includes('scenario'))?coopCampaignStats(sorted):null;
 return {difficulty,campaign,missionOnly:missionPlays.length===sorted.length,count:sorted.length,known:known.length,successes,failures:known.length-successes,rate:known.length?successes/known.length:null,recent:known.slice(-10).map(p=>p.cooperativeResult),scores:singleGame&&scores.length?{best:Math.max(...scores),average:scores.reduce((a,b)=>a+b,0)/scores.length,latest:scores.at(-1)}:null,missions};
}
function renderCooperativeSummary(section,group,plays){
 const s=cooperativeStats(plays),box=el('div',undefined,'coop-stats'),head=el('div',undefined,'coop-stats-rate'),bar=el('div',undefined,'coop-stats-bar'),fill=el('span');
 // A mission session counts as a success once any mission is cleared, so its success rate says nothing.
 if(!s.missionOnly){head.append(el('strong',rate(s.rate)),el('span','성공률'));fill.style.width=(s.rate===null?0:Math.round(s.rate*100))+'%';bar.append(fill);
 box.append(head,bar,el('p',`성공 ${s.successes}회 · 실패 ${s.failures}회${s.count>s.known?` · 결과 미입력 ${s.count-s.known}회`:''}`,'coop-stats-counts'));}
 if(!s.missionOnly&&s.recent.length){const recent=el('p',undefined,'coop-stats-recent');recent.append(el('span','최근'));for(const result of s.recent)recent.append(el('b',result==='success'?'✓':'✗',result==='success'?'is-success':'is-failure'));box.append(recent);}
 const facts=(title,items)=>{const wrap=el('div',undefined,'coop-stats-block');wrap.append(el('h4',title));const list=el('dl',undefined,'coop-stats-facts');for(const [label,value] of items){const item=el('div');item.append(el('dt',label),el('dd',value));list.append(item);}wrap.append(list);box.append(wrap);return wrap;};
 if(s.scores)facts('공동 점수',[['최고',num(s.scores.best)+'점'],['평균',num(s.scores.average)+'점'],['최근',num(s.scores.latest)+'점']]);
 if(s.difficulty){const d=s.difficulty,wrap=facts('난이도별 성적',d.rows.map(r=>[r.level,`${r.tries}전 ${r.wins}승 · ${rate(r.wins/r.tries)}`]));wrap.append(el('p','최고 성공 난이도 · '+(d.best||'—'),'coop-stats-hardest'));}
 if(s.campaign){const c=s.campaign,wrap=facts('캠페인 진행',[['마지막 시나리오',c.current?'시나리오 '+c.current+(c.currentLevel!==null?' · 레벨 '+c.currentLevel:''):'—'],['진행한 시나리오',c.rows.length+'개'],['클리어',c.cleared+'개'],['총 시도',c.attempts+'회']]);wrap.append(el('p',c.rows.map(r=>`시나리오 ${r.scenario} ${r.cleared?'성공':'진행 중'} (${r.tries}회)`).join(' · '),'coop-stats-hardest'));if(c.levels.length)wrap.append(el('p',c.levels.map(l=>`레벨 ${l.level} ${l.successes}/${l.tries} 성공`).join(' · '),'coop-stats-hardest'));}
 if(s.missions){const m=s.missions,game=plays[0]?.game,wrap=facts('미션 진행',[['다음',`${missionName(game,m.next)}부터`],['최고 클리어',m.best?missionName(game,m.best):'—'],['클리어',m.cleared+'개'],['시도',m.attempts+'회'],['미션당 평균',num(m.average)+'회']]);if(m.hardest.length)wrap.append(el('p','어려웠던 미션 · '+m.hardest.map(h=>`${missionName(game,h.mission)} (${h.count}회)`).join(' · '),'coop-stats-hardest'));}
 section.append(box);return s.missionOnly&&!!s.missions;
}
export function renderModeStats(container,records){
 for(const group of modeStats(records)){
  const section=el('section',undefined,'record-mode-stats');section.append(el('h3',modeLabels[group.mode]+' · '+group.count+'회'));
  const missionOnly=group.mode==='cooperative'&&renderCooperativeSummary(section,group,records.filter(play=>recordMode(play)==='cooperative'));
  const scored=['highest','lowest'].includes(group.mode),ranked=group.mode==='rank',coop=group.mode==='cooperative',unknown=group.mode==='unknown';
  const labels=ranked?['플레이어','횟수','1위 비율','인원별 평균 순위']:scored?['플레이어','횟수','승률','평균 점수',group.mode==='lowest'?'최저점':'최고점']:unknown?['플레이어','횟수']:coop?['플레이어','참여',...(missionOnly?[]:['함께한 성공률'])]:['플레이어','횟수','승리','무승부','패배','승률'];
  const wrap=el('div',undefined,'record-table-wrap'),table=el('table',undefined,'record-table'),head=el('thead'),hr=el('tr'),body=el('tbody');
  for(const label of labels)hr.append(el('th',label));head.append(hr);table.append(head);
  for(const p of coop?[...group.players].sort((a,b)=>b.count-a.count):group.players){
   const values=ranked?[p.name,p.count,rate(p.rate),p.sizes.map(s=>`${s.size}명 · ${num(s.average)}위 (${s.count}회)`).join(' / ')||'—']:scored?[p.name,p.count,rate(p.rate),num(p.average),num(p.best)]:unknown?[p.name,p.count]:coop?[p.name,p.count,...(missionOnly?[]:[rate(p.rate)])]:[p.name,p.count,p.wins,p.draws,p.losses,rate(p.rate)];
   const row=el('tr');for(const value of values)row.append(el('td',String(value)));body.append(row);
  }
  table.append(body);wrap.append(table);section.append(wrap);container.append(section);
 }
}
