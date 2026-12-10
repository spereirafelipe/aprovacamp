/* Local companion runtime, no network or scoring dependency. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ACPombinho=api;})(globalThis,function(){
'use strict';
const KEY='aprovacamp.pombinho.v1',clips=new Set(['idle','blink','curious','coo','walk','flap','proud','celebrate','sleep','preen','peck','stretch']);
function preferences(raw={}){return {autonomy:raw.autonomy!==false,art:raw.art==='light'?'light':'detailed',voice:raw.voice===true,voiceVolume:typeof raw.voiceVolume==='number'&&Number.isFinite(raw.voiceVolume)?Math.max(0,Math.min(1,raw.voiceVolume)):.35}}
function create({behavior=rootBehavior(),motion=rootMotion(),rig=globalThis.PombinhoRig,lightRig=globalThis.PombinhoRigLight,storage,AudioClass=globalThis.Audio,raf=globalThis.requestAnimationFrame,caf=globalThis.cancelAnimationFrame,clock=()=>globalThis.performance.now(),reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true,hidden=()=>globalThis.document?.hidden===true}={}){
 if(storage===undefined){try{storage=globalThis.localStorage}catch{}}
 let prefs=preferences(),state=behavior.initial(),frame=null,sound=null,token=0,activeSvg=null,mountedHost=null,mountedMarkup=null;
 try{prefs=preferences(JSON.parse(storage?.getItem(KEY)||'{}')||{})}catch{}
 function stopVoice(){token++;if(sound){try{sound.pause();sound.currentTime=0}catch{}sound=null}}
 function stopMotion(){if(frame!==null&&caf)caf(frame);frame=null;activeSvg=null}
 function stop(){stopVoice();stopMotion()}
 function reset(){stop();mountedHost=null;mountedMarkup=null;state=behavior.initial()}
 function configure(next={}){prefs=preferences({...prefs,...next});if(!prefs.voice||!prefs.voiceVolume)stopVoice();try{storage?.setItem(KEY,JSON.stringify(prefs))}catch{}return {...prefs}}
 function event(type,values={},opts={}){
  const result=behavior.transition(state,{...values,type,now:Math.max(state.lastNow,clock())},{voice:opts.allowVoice===true&&prefs.voice,sfx:false,voiceVolume:prefs.voiceVolume,celebrations:opts.celebrations!==false,reduced:reduced()});state=result.state;return result.effect;
 }
 function playVoice(effect){const part=effect?.audio?.find(a=>a.channel==='voice');if(!part||!prefs.voice||!prefs.voiceVolume||hidden()||!AudioClass||!/^cozy_(confirm|curious|happy|surprise|cozy|celebrate)$/.test(part.key))return false;stopVoice();const id=token;
 try{sound=new AudioClass('assets/pombinho/'+part.key+'.mp3');sound.volume=prefs.voiceVolume;const current=sound;current.onended=()=>{if(id===token)sound=null};Promise.resolve(current.play()).catch(()=>{if(id===token)sound=null});return true}catch{return false}}
 function mount(container,clip='idle',{animate=true,visible=()=>true}={}){
  stopMotion();if(!container||!rig||!motion)return false;
  const host=container.querySelector?.('[data-pombinho-host]');if(!host)return false;const markup=prefs.art==='light'&&lightRig?lightRig:rig;let svg=host===mountedHost&&markup===mountedMarkup?host.querySelector?.('[data-pombinho-rig]'):null;if(!svg){host.innerHTML=markup;svg=host.querySelector?.('[data-pombinho-rig]');mountedHost=host;mountedMarkup=markup}if(!svg&&lightRig&&markup!==lightRig){host.innerHTML=lightRig;svg=host.querySelector?.('[data-pombinho-rig]')}if(!svg){host.innerHTML='<img src="icons/pombinho-light.svg" alt="">';return false}
  const name=clips.has(clip)?clip:'idle',def=motion.clips[name],staticMode=!animate||reduced()||hidden()||!visible()||!raf;
  if(staticMode){motion.apply(svg,motion.sample(name,.5,{reduced:true}));return true}
  activeSvg=svg;const started=clock();motion.apply(svg,motion.sample(name,0));
  const tick=()=>{if(activeSvg!==svg||svg.isConnected===false||hidden()||!visible()){if(svg.isConnected!==false)motion.apply(svg,motion.sample(name,.5,{reduced:true}));stopMotion();return}const elapsed=Math.max(0,(clock()-started)/1000);motion.apply(svg,motion.sample(name,Math.min(elapsed,def.duration),{reduced:reduced()}));if(elapsed<def.duration&&!reduced())frame=raf(tick);else{frame=null;activeSvg=null}};frame=raf(tick);return true
 }
 return {event,mount,stop,stopVoice,reset,configure,preferences:()=>({...prefs}),playVoice};
}
function rootBehavior(){return globalThis.PombinhoBehavior}
function rootMotion(){return globalThis.PombinhoMotion}
return {create,preferences};
});
