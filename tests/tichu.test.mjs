import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlay,validTichuRounds,validTichuTeams,tichuRoundPoints} from '../records-core.js';

const teams=[['a','c'],['b','d']];
const round=(first,oneTwo,cards,calls={})=>{const base={first,oneTwo,cards,calls};return {...base,points:tichuRoundPoints(base,teams)};};

test('tichu round points follow the official rules: card points sum to 100, 1-2 finish 200:0, Tichu ±100, Grand ±200',()=>{
 assert.deepEqual(round('a',false,70).points,{a:70,c:70,b:30,d:30},'plain round splits the 100 card points');
 assert.deepEqual(round('b',false,-25).points,{a:-25,c:-25,b:125,d:125},'phoenix can push a team below zero');
 assert.deepEqual(round('a',false,60,{a:'tichu'}).points,{a:160,c:160,b:40,d:40},'successful Tichu adds 100');
 assert.deepEqual(round('b',false,60,{a:'tichu'}).points,{a:-40,c:-40,b:40,d:40},'failed Tichu loses 100');
 assert.deepEqual(round('a',true,null,{a:'grand'}).points,{a:400,c:400,b:0,d:0},'1-2 finish with Grand Tichu');
 assert.deepEqual(round('c',true,null,{b:'tichu',c:'tichu'}).points,{a:300,c:300,b:-100,d:-100},'both teams call, partner of the caller goes out first');
 assert.deepEqual(round('d',false,50,{a:'grand',d:'tichu'}).points,{a:-150,c:-150,b:150,d:150});
});

test('tichu records keep teams and rounds on highest-score plays and reject malformed data',()=>{
 const rounds=[round('a',false,70,{a:'tichu'}),round('b',true,null)],totals={a:170,c:170,b:230,d:230};
 const players=['a','b','c','d'].map(id=>({id,name:id.toUpperCase(),color:'#ffcc00',score:totals[id]}));
 const play=createPlay({game:{name:'Tichu',bggId:'215'},date:'2026-12-04',rule:'highest',players,tichuRounds:rounds,tichuTeams:teams},'t1');
 assert.deepEqual(play.tichuTeams,teams);assert.deepEqual(play.tichuRounds,rounds);assert.notEqual(play.tichuRounds[0].calls,rounds[0].calls,'rounds are copied');
 assert.throws(()=>createPlay({game:{name:'Tichu'},date:'2026-12-04',rule:'highest',players,tichuRounds:rounds}),/티츄/,'teams are required with rounds');
 assert.throws(()=>createPlay({game:{name:'Tichu'},date:'2026-12-04',rule:'cooperative',players,tichuRounds:rounds,tichuTeams:teams}),/티츄/);
 assert.equal(validTichuTeams([['a','b'],['b','c']]),false);assert.equal(validTichuTeams([['a','b','c'],['d']]),false);
 assert.equal(validTichuRounds([]),false);
 assert.equal(validTichuRounds([{...rounds[0],cards:72}]),false,'card points move in fives');
 assert.equal(validTichuRounds([{...rounds[0],cards:130}]),false);
 assert.equal(validTichuRounds([{...rounds[1],cards:0}]),false,'1-2 finish has no card points');
 assert.equal(validTichuRounds([{...rounds[0],first:''}]),false,'a call needs a first-out player');
 assert.equal(validTichuRounds([{...rounds[0],calls:{a:'big'}}]),false);
 assert.equal(validTichuRounds([{...rounds[0],extra:1}]),false);
 assert.equal(validTichuRounds([{first:'',oneTwo:false,cards:50,calls:{},points:{a:50}}]),true,'first out is optional without calls');
});

test('tichu partners are one side: score gaps compare teams and rivals skip the partner',async()=>{
 const {sameSide,scoreSides}=await import('../records-core.js');const {recentHighlights,rivalStats}=await import('../social-insights.js');const {summarizeStats}=await import('../stats-insights.js');
 const players=[{id:'a',name:'나',score:320,isSelf:true},{id:'b',name:'하늘',score:300},{id:'c',name:'소담',score:320},{id:'d',name:'누리',score:300}];
 const play={id:'t1',date:'2026-12-04',createdAt:'2026-12-04T12:00:00Z',game:{name:'Tichu',bggId:'215'},rule:'highest',players,tichuTeams:teams,tichuRounds:[round('a',false,60,{})]};
 assert.equal(sameSide(play,players[0],players[2]),true);assert.equal(sameSide(play,players[0],players[1]),false);assert.equal(sameSide({players},players[0],players[2]),false,'plain score records have no sides');
 assert.deepEqual(scoreSides(play).map(p=>p.id),['a','b']);
 assert.deepEqual(recentHighlights([play],null).closest.map(x=>x.gap),[20],'gap is between teams, not 0 between partners');
 assert.equal(summarizeStats([play],'2026-12-04').closest.gap,20);
 assert.deepEqual(rivalStats([play],null).map(r=>r.name).sort(),['누리','하늘'],'the partner is not a rival');
});
