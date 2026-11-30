'use strict';
const Coop=(()=>{
 const goals=Object.freeze({days:3,practice:10,challenge:5});
 const week=date=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10)};
 const code=s=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
 function own(attempts,mission,day,now=Date.now()){
  const days=new Set(),practice=new Set(),challenge=new Set(),ids=new Map(mission.items.map(x=>[x.id,x.version]));
  for(const a of attempts){const at=Date.parse(a.created_at);if(!Number.isFinite(at)||at>now||a.mode==='simulation')continue;const d=day(at);if(week(d)!==mission.week_start)continue;
   days.add(d);practice.add(JSON.stringify([d,a.question_id]));if(at>=Date.parse(mission.created_at)&&ids.get(a.question_id)===a.question_version)challenge.add(a.question_id);}
  return {days:days.size,practice:practice.size,challenge:challenge.size};
 }
 function shared(row,key){const fields={days:['share_days','days_count'],practice:['share_practice','practice_count'],challenge:['share_challenge','challenge_count']};const [flag,value]=fields[key];return row?.[flag]===true&&Number.isInteger(row[value])?row[value]:null}
 function both(a,b,key){const x=shared(a,key),y=shared(b,key);return x===null||y===null?null:x>=goals[key]&&y>=goals[key]}
 return Object.freeze({goals,week,code,own,shared,both});
})();