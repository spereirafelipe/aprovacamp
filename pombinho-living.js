/* Pombinho Living: bounded, silent, context-aware autonomous routine. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ACPombinhoLiving=api;})(globalThis,function(){
'use strict';
const allowed=new Set(['home','nest']);
const unit=n=>Number.isFinite(n)?Math.max(0,Math.min(.999999,n)):0;
const range=(a,b,r)=>Math.round(a+(b-a)*unit(r));
function period(hour){return hour<6||hour>=21?'night':hour<12?'morning':hour<18?'afternoon':'evening'}
function choose({area,previous='',hour=12,random=Math.random}={}){
 if(!allowed.has(area))return null;
 const time=period(hour);
 if(previous==='sleep')return {clip:'stretch',wait:range(19000,30000,random())};
 const rows=area==='home'?[['blink',5],['idle',2],['curious',1]]:[['blink',5],['idle',3],['curious',3],['walk',2],['preen',2],['peck',1],['sleep',time==='night'?5:time==='evening'?3:1]];
 const candidates=rows.filter(([clip])=>clip!==previous);let x=unit(random())*candidates.reduce((n,r)=>n+r[1],0),clip=candidates[0][0];for(const [k,w] of candidates){clip=k;x-=w;if(x<0)break}
 return {clip,wait:clip==='sleep'?range(22000,40000,random()):area==='home'?range(13000,23000,random()):range(7000,15000,random())};
}
function create({play,eligible=()=>true,visible=()=>true,random=Math.random,hour=()=>new Date().getHours(),schedule=(fn,ms)=>setTimeout(fn,ms),cancel=id=>clearTimeout(id)}={}){
 let timer=null,generation=0,area=null,previous='';
 function stop(){generation++;if(timer!==null)cancel(timer);timer=null;area=null;previous=''}
 function queue(ms){const gen=generation;timer=schedule(()=>{if(gen!==generation)return;timer=null;if(!area||!eligible(area)){stop();return}if(!visible()){queue(5000);return}const next=choose({area,previous,hour:hour(),random});if(!next){stop();return}previous=next.clip;try{play(next.clip)}catch{stop();return}if(gen===generation&&area)queue(next.wait)},ms)}
 function start(next,{resting=false}={}){if(!allowed.has(next)||!eligible(next)){stop();return false}if(area===next&&timer!==null)return true;stop();area=next;previous=resting?'sleep':'';queue(resting?25000:next==='home'?range(9000,15000,random()):range(5000,9000,random()));return true}
 return {start,stop,inspect:()=>({area,previous,pending:timer!==null})};
}
return {create,choose,period};
});
