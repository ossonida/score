export const PLAYER_COUNT_BUCKETS=['1','2','3-4','5+'];

const allowed={
 setup_started:{entry_point:['game_setup','scoreless_setup']},
 player_added:{entry_point:['manual','random','bulk','saved','game_setup','scoreless_setup'],player_count:PLAYER_COUNT_BUCKETS},
 player_removed:{context:['scoreboard','record','result_board']},
 player_reordered:{context:['rank','team']},
 player_updated:{change_type:['name','color','team']},
 game_started:{mode:['score','win','team','rank','cooperative'],player_count:PLAYER_COUNT_BUCKETS},
 first_score_changed:{direction:['increase','decrease'],input_method:['step','direct']},
 score_changed:{direction:['increase','decrease'],input_method:['step','direct']},
 game_end_started:{mode:['score','win','team','rank','cooperative']},
 game_ended:{mode:['score','win','team','rank','cooperative'],outcome:['saved','discarded']},
 first_game_saved:{mode:['score','win','team','rank','cooperative']},
 statistics_viewed:{entry_point:['navigation','game_library','record']},
 history_viewed:{entry_point:['navigation','statistics']},
 screen_viewed:{screen:['home','games','settings']},
 record_changed:{change_type:['name','score','result','cooperative_result','shared_score','date','player_removed']},
 record_deleted:{},
 pro_sheet_viewed:{reason:['period','people','share_set','share_friends','share_full','other']},
 pro_interest:{reason:['period','people','share_set','share_friends','share_full','other']},
 pro_beta_used:{reason:['period','people','share_set','share_friends','share_full','other']},
 feature_used:{
  feature:['scoreboard','record_mode','statistics','history','game_library','data_transfer','account','cloud_sync','bgg','install','settings'],
  action:['scores_reset','players_reset','mode_selected','result_changed','filter_changed','game_opened','game_added','search_completed','import_previewed','import_completed','import_cancelled','export_completed','login_completed','logout_completed','sync_completed','recovery_completed','guest_records_merged','guest_records_deleted','link_completed','unlink_completed','share_completed','install_accepted','identity_changed']
 }
};
const required={setup_started:['entry_point'],player_added:['entry_point','player_count'],player_removed:['context'],player_reordered:['context'],player_updated:['change_type'],game_started:['mode','player_count'],first_score_changed:['direction','input_method'],score_changed:['direction','input_method'],game_end_started:['mode'],game_ended:['mode','outcome'],first_game_saved:['mode'],statistics_viewed:['entry_point'],history_viewed:['entry_point'],screen_viewed:['screen'],record_changed:['change_type'],feature_used:['feature','action']};
// Saved-record edit fields (records.js recordEditing.field) mapped to record_changed.change_type.
const recordFields={name:'name',score:'score',result:'result',cooperativeResult:'cooperative_result',sharedScore:'shared_score',date:'date'};
export const recordChangeType=field=>recordFields[field];
export const analyticsMode=mode=>mode==='coop'?'cooperative':mode;

export const ANALYTICS_EVENTS=Object.freeze(Object.fromEntries(Object.keys(allowed).map(name=>[name,name])));

export function playerCountBucket(value){
 const count=Number(value);if(!Number.isFinite(count)||count<1)return undefined;
 if(count===1)return '1';if(count===2)return '2';if(count<=4)return '3-4';return '5+';
}

function cleanParams(name,params){
 const schema=allowed[name];if(!schema)return null;const clean={};
 for(const [key,values] of Object.entries(schema))if(values.includes(params?.[key]))clean[key]=params[key];
 if(required[name]?.some(key=>!clean[key]))return null;
 return clean;
}

export function createFeatureAnalytics({send,storage}={}){
 const store=storage||{getItem:()=>null,setItem:()=>{}};let setupStarted=false,gameEnded=false;
 let firstScoreChanged=store.getItem('score.analytics.firstScore.v1')==='1';
 const track=(name,params={})=>{const clean=cleanParams(name,params);if(clean===null)return false;try{send?.(name,clean);return true;}catch{return false;}};
 const markFirstScore=value=>{firstScoreChanged=value;try{store.setItem('score.analytics.firstScore.v1',value?'1':'0');}catch{}};
 return {
  track,
  setup(entry_point){if(setupStarted)return false;setupStarted=true;return track('setup_started',{entry_point});},
  playerAdded(entry_point,count){return track('player_added',{entry_point,player_count:playerCountBucket(count)});},
  gameStarted(mode,count){gameEnded=false;markFirstScore(false);return track('game_started',{mode,player_count:playerCountBucket(count)});},
  scoreChanged(direction,input_method){if(!firstScoreChanged){markFirstScore(true);track('first_score_changed',{direction,input_method});}return track('score_changed',{direction,input_method});},
  gameEndStarted(mode){return track('game_end_started',{mode:analyticsMode(mode)});},
  gameEnded(mode,outcome){if(gameEnded)return false;gameEnded=true;return track('game_ended',{mode:analyticsMode(mode),outcome});},
  recordChanged(field){return track('record_changed',{change_type:recordChangeType(field)});},
  recordPlayerRemoved(){const changed=track('record_changed',{change_type:'player_removed'});track('player_removed',{context:'record'});return changed;},
  feature(feature,action){return track('feature_used',{feature,action});},
  resetGame(){gameEnded=false;markFirstScore(false);}
 };
}
// 실제 터치에선 캡처 리스너가 끝나자마자 마이크로태스크가 돌아 버튼 핸들러보다 먼저 실행된다. 대기 중인 동작은 현재 태스크가 끝날 때까지 유지한다.
export function armUntilTaskEnd(read,write,value,schedule=callback=>setTimeout(callback,0)){write(value);schedule(()=>{if(read()===value)write(null);});}

// 사용자 속성: 마케팅 비교용 구간·열거형만 만든다(이름·게임·점수·계정 식별자 없음). modeOf는 records-core.js의 recordMode.
export const RECORD_BUCKETS=['0','1','2-4','5-19','20+'];
export function recordBucket(count){return count<=0?'0':count===1?'1':count<5?'2-4':count<20?'5-19':'20+';}
const MAIN_MODE={highest:'score',lowest:'score',cooperative:'cooperative',team:'team',mystery:'team',rank:'rank',win:'win'};
export function analyticsUserProperties({records=[],signedIn=false,standalone=false,bggLinked=false,lang='ko',modeOf}={}){
 const counts=new Map();if(modeOf)for(const play of records){const mode=MAIN_MODE[modeOf(play)];if(mode)counts.set(mode,(counts.get(mode)||0)+1);}
 let main='none',best=0;for(const [mode,count] of counts)if(count>best){main=mode;best=count;}
 return {display_mode:standalone?'standalone':'browser',signed_in:signedIn?'yes':'no',record_bucket:recordBucket(records.length),main_mode:main,bgg_linked:bggLinked?'yes':'no',ui_lang:lang==='en'?'en':'ko'};
}
