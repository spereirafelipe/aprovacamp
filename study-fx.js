/* Visual feedback from confirmed attempts; no score mutations, no timers. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ACStudyFX=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const count=v=>Number.isFinite(v)?Math.max(0,Math.floor(v)):0;
const pct=v=>Math.min(100,count(v));
function model({before={},after={},ok,xp,goal,celebrations=true}={}){
 const a=count(before.xp),b=count(after.xp),delta=count(xp),l0=1+Math.floor(a/100),l1=1+Math.floor(b/100),target=count(goal),done0=count(before.done),done1=count(after.done);
 const milestones=[];if(target>0&&done0<target&&done1>=target)milestones.push('mission');if(l1>l0)milestones.push('level');
 return {ok:ok===true,xp:delta,total:b,level:l1,from:l1>l0?0:a%100,to:b%100,done:done1,goal:target,missionPct:target?pct(100*done1/target):0,milestones,celebrations:celebrations!==false};
}
const particles=()=>'<span class="ac-fx-sparks" aria-hidden="true">'+Array.from({length:8},(_,i)=>'<i class="ac-fx-spark ac-fx-spark-'+i+'"></i>').join('')+'</span>';
function render(m){
 if(!m)return '';const win=m.milestones.includes('level'),mission=m.milestones.includes('mission'),big=m.celebrations&&(win||mission);
 const message=m.ok?(m.xp?'Mais um passo na jornada.':'Você reforçou esse conhecimento.'):'Use a explicação para ajustar seu raciocínio.';
 const title=m.ok?'Boa, continue assim!':'Hora de revisar';
 const xp=m.xp>0?'<span class="ac-fx-xp" aria-label="'+m.xp+' XP conquistados">+'+m.xp+' XP</span>':'<span class="ac-fx-xp ac-fx-xp-neutral">+0 XP</span>';
 return '<section class="ac-fx '+(m.ok?'ac-fx-correct':'ac-fx-review')+(big?' ac-fx-milestone':'')+'" aria-label="Resultado e progresso da resposta">'+
 '<div class="ac-fx-head"><span class="ac-fx-capi" data-pombinho-host><img src="icons/pombinho.svg" alt="" width="64" height="54"></span><div class="ac-fx-copy"><strong>'+title+'</strong><span data-pombinho-message>'+message+'</span></div>'+xp+'</div>'+
 (big?'<div class="ac-fx-achieve"><span class="ac-fx-achieve-mark" aria-hidden="true">✦</span><div><strong>'+(win?'Nível '+m.level+' alcançado!':'Meta diária concluída!')+'</strong><span>'+(win&&mission?'E você também concluiu a meta de hoje.':win?'Um novo marco de dedicação.':'Seu esforço de hoje fez a diferença.')+'</span></div></div>':'')+
 '<div class="ac-fx-meter-label"><span>Nível '+m.level+'</span><span>'+m.to+' / 100 XP · '+m.total+' XP total</span></div><div class="ac-fx-meter" role="progressbar" aria-label="Progresso para o próximo nível" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+m.to+'"><i style="--ac-fx-from:'+m.from+'%;--ac-fx-to:'+m.to+'%;width:'+m.to+'%"></i></div>'+
 (m.goal?'<div class="ac-fx-daily"><span>Meta de hoje</span><span>'+Math.min(m.done,m.goal)+' / '+m.goal+' questões</span></div>':'')+
 (big?particles():'')+'</section>';
}
function animate(container,m){if(!m||!container)return false;const el=container.querySelector?.('.ac-fx');if(!el||el.classList.contains('ac-fx-played'))return false;el.classList.add('ac-fx-played');if(m.celebrations)el.classList.add('ac-fx-motion');if(m.celebrations&&m.ok)container.querySelector?.('.option.good')?.classList.add('ac-fx-confirmed');return true}
function enter(container){container?.querySelector?.('.question-title')?.classList.add('ac-fx-enter');}
return {model,render,animate,enter};
});
