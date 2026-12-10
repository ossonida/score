import test from 'node:test';
import assert from 'node:assert/strict';
const {playToCloud,playFromCloud}=await import('../cloud-records.js');
const hasNestedArray=value=>Array.isArray(value)?value.some(Array.isArray)||value.some(hasNestedArray):value&&typeof value==='object'?Object.values(value).some(hasNestedArray):false;
test('Tichu teams are stored in Firestore without nested arrays and come back unchanged',()=>{
 const play={id:'t',rule:'highest',players:[{id:'a'}],tichuTeams:[['a','b'],['c','d']],tichuRounds:[{first:'a',oneTwo:false,cards:60,calls:{a:'tichu'},points:{a:160,b:160,c:40,d:40}}]};
 const cloud=playToCloud(play);
 assert.equal(hasNestedArray(cloud),false);
 assert.deepEqual(cloud.tichuTeams,[{ids:['a','b']},{ids:['c','d']}]);
 assert.deepEqual(play.tichuTeams,[['a','b'],['c','d']]);
 assert.deepEqual(playFromCloud({...cloud,updatedAt:1}),play);
 assert.deepEqual(playFromCloud({...play,updatedAt:1}),play);
 const plain={id:'p',rule:'highest',players:[{id:'a',score:3}],mightyRounds:[{points:{a:1}}]};
 assert.equal(playToCloud(plain),plain);
 assert.deepEqual(playFromCloud({...plain,updatedAt:1}),plain);
});
