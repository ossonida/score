import {gameKey} from './records-core.js?v=309';

const DAY=86400000;
const pad=value=>String(value).padStart(2,'0');
const parse=date=>{const [year,month,day]=date.split('-').map(Number);return new Date(Date.UTC(year,month-1,day));};
const format=date=>`${date.getUTCFullYear()}-${pad(date.getUTCMonth()+1)}-${pad(date.getUTCDate())}`;
const shift=(date,days)=>{const value=parse(date);value.setUTCDate(value.getUTCDate()+days);return format(value);};
const monthEnd=(year,month)=>format(new Date(Date.UTC(year,month,0)));
const clampDay=(year,month,day)=>Math.min(day,Number(monthEnd(year,month).slice(8)));
const range=(start,end)=>({start,end});
const comparison=(label,current,previous)=>({label,current,previous});
// 이번 달·올해: 오늘보다 뒤 날짜로 저장된 기록이 그 달·해 안에 있으면 끝을 그 날까지 늘린다(기록이 통계에서 빠지지 않게).
const latestWithin=(records,start,end)=>records.reduce((latest,record)=>record?.date>=start&&record.date<=end&&record.date>latest?record.date:latest,'');
// 비교 끝 날짜: 끝 날짜가 그 달 말일이면 비교 쪽도 그 달 말일(짧은 달 말일에 지난달 끝 며칠이 빠지지 않게), 아니면 같은 날짜(짧으면 말일).
const sameDayIn=(year,month,end)=>{const [endYear,endMonth,endDay]=end.split('-').map(Number);return end===monthEnd(endYear,endMonth)?monthEnd(year,month):`${year}-${pad(month)}-${pad(clampDay(year,month,endDay))}`;};

export function periodForPreset(preset,today,records=[]){
 const now=parse(today),year=now.getUTCFullYear(),month=now.getUTCMonth()+1;
 if(preset==='this-month'){
  const previousMonth=month===1?12:month-1,previousYear=month===1?year-1:year,start=`${year}-${pad(month)}-01`,last=monthEnd(year,month),end=[today,latestWithin(records,start,last)].sort().at(-1);
  return comparison(end===last?'지난달':'지난달 같은 기간',range(start,end),range(`${previousYear}-${pad(previousMonth)}-01`,sameDayIn(previousYear,previousMonth,end)));
 }
 if(preset==='last-month'){
  const currentMonth=month===1?12:month-1,currentYear=month===1?year-1:year,previousMonth=currentMonth===1?12:currentMonth-1,previousYear=currentMonth===1?currentYear-1:currentYear;
  return comparison('전전달',range(`${currentYear}-${pad(currentMonth)}-01`,monthEnd(currentYear,currentMonth)),range(`${previousYear}-${pad(previousMonth)}-01`,monthEnd(previousYear,previousMonth)));
 }
 if(preset==='this-year'){const end=[today,latestWithin(records,`${year}-01-01`,`${year}-12-31`)].sort().at(-1);return comparison(end===`${year}-12-31`?'지난해':'지난해 같은 기간',range(`${year}-01-01`,end),range(`${year-1}-01-01`,sameDayIn(year-1,Number(end.slice(5,7)),end)));}
 if(preset==='last-year')return comparison('전년',range(`${year-1}-01-01`,`${year-1}-12-31`),range(`${year-2}-01-01`,`${year-2}-12-31`));
 const dates=records.map(record=>record.date).filter(Boolean).sort();
 return {label:'',current:range(dates[0]||today,dates.at(-1)||today),previous:null};
}

// offset 0은 오늘이 든 달·해(같은 기간 비교), 그 밖(앞·뒤)은 달·해 전체를 직전 달·해 전체와 비교한다.
export function periodForStep(unit,offset,today,records=[]){
 const now=parse(today),year=now.getUTCFullYear(),month=now.getUTCMonth()+1;
 if(unit==='year'){const target=year+offset,title=`${target}년`;if(!offset)return {...periodForPreset('this-year',today,records),title,isCurrent:true};return {...comparison('직전 해',range(`${target}-01-01`,`${target}-12-31`),range(`${target-1}-01-01`,`${target-1}-12-31`)),title};}
 const index=year*12+month-1+offset,targetYear=Math.floor(index/12),targetMonth=index%12+1,previousYear=Math.floor((index-1)/12),previousMonth=(index-1)%12+1,title=`${targetYear}년 ${targetMonth}월`;
 if(!offset)return {...periodForPreset('this-month',today,records),title,isCurrent:true};
 return {...comparison('직전 달',range(`${targetYear}-${pad(targetMonth)}-01`,monthEnd(targetYear,targetMonth)),range(`${previousYear}-${pad(previousMonth)}-01`,monthEnd(previousYear,previousMonth))),title};
}

export function customPeriod(start,end){
 const valid=date=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&format(parse(date))===date;
 if(!valid(start)||!valid(end)||start>end)return null;
 const days=Math.round((parse(end)-parse(start))/DAY)+1,previousEnd=shift(start,-1),[startYear,startMonth]=start.split('-').map(Number),[endYear,endMonth]=end.split('-').map(Number);
 // 달 단위(1일~말일)로 고르면 직전 같은 수의 달 전체와 비교한다(11월 전체 → 10월 전체).
 if(start.endsWith('-01')&&end===monthEnd(endYear,endMonth)){const months=(endYear-startYear)*12+endMonth-startMonth+1,index=startYear*12+startMonth-1-months;return comparison('직전 동일 기간',range(start,end),range(`${Math.floor(index/12)}-${pad(index%12+1)}-01`,previousEnd));}
 return comparison('직전 동일 기간',range(start,end),range(shift(previousEnd,1-days),previousEnd));
}

export const recordsInPeriod=(records,selected)=>records.filter(record=>record.date>=selected.start&&record.date<=selected.end);

export function summarizePeriod(records,selected){
 const subset=recordsInPeriod(records,selected);
 return {plays:subset.length,days:new Set(subset.map(record=>record.date)).size,games:new Set(subset.map(record=>gameKey(record.game))).size};
}

function bucketUnit(selected,all){const days=Math.round((parse(selected.end)-parse(selected.start))/DAY)+1;return all||days>366?'month':days>31?'week':'day';}
export function frequencyBuckets(records,selected,{all=false}={}){
 const unit=bucketUnit(selected,all),subset=recordsInPeriod(records,selected),counts=new Map();
 for(const record of subset)counts.set(record.date,(counts.get(record.date)||0)+1);
 const buckets=[];
 if(unit==='day')for(let date=selected.start;date<=selected.end;date=shift(date,1))buckets.push({start:date,end:date,label:`${Number(date.slice(5,7))}/${Number(date.slice(8))}`,count:counts.get(date)||0});
 else if(unit==='week')for(let start=selected.start,index=1;start<=selected.end;start=shift(start,7),index++){const end=[shift(start,6),selected.end].sort()[0];buckets.push({start,end,label:`${index}주`,count:subset.filter(record=>record.date>=start&&record.date<=end).length});}
 else {let cursor=selected.start.slice(0,7)+'-01';const final=selected.end.slice(0,7);for(;cursor.slice(0,7)<=final;){const key=cursor.slice(0,7),[year,month]=key.split('-').map(Number);buckets.push({start:key+'-01',end:monthEnd(year,month),label:`${year}.${month}`,count:subset.filter(record=>record.date.startsWith(key)).length});cursor=month===12?`${year+1}-01-01`:`${year}-${pad(month+1)}-01`;}}
 return {unit,buckets};
}

export function yearlyCounts(records){const counts=new Map();for(const record of records){const year=record.date.slice(0,4);counts.set(year,(counts.get(year)||0)+1);}return [...counts].sort(([a],[b])=>a.localeCompare(b)).map(([year,count])=>({year,count}));}
