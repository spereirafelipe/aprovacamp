/* AprovaCamp Soundscape — original selected recordings, no third-party service. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ACSoundscape=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const EVENTS=['correct','incorrect','xp','mission','level'],PRIORITY=['level','mission','incorrect','correct','xp'],KEY='aprovacamp.soundscape.v1';
 const clamp=n=>Math.max(0,Math.min(1,n));
 function choose(events){const list=Array.isArray(events)?events:[events];return PRIORITY.find(e=>list.includes(e))||null}
 function outcome(before,after,ok,xp,goal){
  const events=[ok?'correct':'incorrect'];if(xp>0)events.push('xp');
  if(before.done<goal&&after.done>=goal)events.push('mission');
  if(after.level>before.level)events.push('level');
  return events;
 }
 function create({base='assets/audio/',Context=globalThis.AudioContext||globalThis.webkitAudioContext,fetcher=typeof fetch==='function'?fetch.bind(globalThis):null,storage,now=()=>Date.now()}={}){
  if(storage===undefined){try{storage=globalThis.localStorage}catch{}}
  let config={enabled:false,volume:.55},ctx=null,gain=null,active=null,generation=0;
  const buffers=new Map(),loading=new Map(),seen=new Set();
  try{const v=JSON.parse(storage?.getItem(KEY)||'null');if(v&&typeof v.enabled==='boolean'&&typeof v.volume==='number'&&Number.isFinite(v.volume))config={enabled:v.enabled,volume:clamp(v.volume)}}catch{}
  function settings(){return {...config}}
  function stop(){generation++;if(active){try{active.node?.stop();active.node?.disconnect()}catch{}active=null}}
  function configure(next={}){if(typeof next.enabled==='boolean')config.enabled=next.enabled;if(typeof next.volume==='number'&&Number.isFinite(next.volume))config.volume=clamp(next.volume);if(!config.enabled||!config.volume)stop();if(gain)gain.gain.value=config.volume;try{storage?.setItem(KEY,JSON.stringify(config))}catch{}return settings()}
  function load(e){
   if(!ctx||!fetcher)return Promise.resolve(null);if(buffers.has(e))return Promise.resolve(buffers.get(e));if(loading.has(e))return loading.get(e);
   const p=Promise.resolve().then(()=>fetcher(base+e+'.mp3',{credentials:'omit'})).then(r=>{if(!r.ok)throw Error('audio unavailable');return r.arrayBuffer()}).then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{buffers.set(e,buffer);return buffer}).catch(()=>null).finally(()=>loading.delete(e));
   loading.set(e,p);return p;
  }
  function prime(){if(!config.enabled||!config.volume||!Context)return Promise.resolve(false);try{
   if(!ctx){ctx=new Context();gain=ctx.createGain();gain.gain.value=config.volume;gain.connect(ctx.destination)}
   const resume=ctx.state==='running'?Promise.resolve():Promise.resolve(ctx.resume());
   for(const e of EVENTS)void load(e);
   return resume.then(()=>ctx.state==='running').catch(()=>false);
  }catch{return Promise.resolve(false)}}
  async function play(events,{id}={}){
   if(!config.enabled||!config.volume||!ctx)return {played:false,reason:'disabled-or-locked'};
   const event=choose(events);if(!event)return {played:false,reason:'unknown-event'};
   const key=id==null?null:String(id);if(key&&seen.has(key))return {played:false,reason:'duplicate'};
   if(active&&PRIORITY.indexOf(active.event)<PRIORITY.indexOf(event))return {played:false,reason:'priority'};
   if(active&&active.key&&active.key===key)return {played:false,reason:'duplicate'};
   stop();const gen=generation,started=now();active={event,key,node:null};
   const buffer=await load(event);
   if(gen!==generation)return {played:false,reason:'superseded'};
   if(!buffer||ctx.state!=='running'||now()-started>1800||!config.enabled||!config.volume){active=null;return {played:false,reason:'blocked-or-unavailable'}}
   try{const node=ctx.createBufferSource();node.buffer=buffer;node.connect(gain);active.node=node;
    node.onended=()=>{try{node.disconnect()}catch{}if(generation===gen)active=null};
    node.start();if(key){seen.add(key);if(seen.size>500)seen.delete(seen.values().next().value)}return {played:true,event};
   }catch{active=null;return {played:false,reason:'blocked-or-unavailable'}}
  }
  return {settings,configure,prime,play,stop};
 }
 return {create,choose,outcome,EVENTS:[...EVENTS],PRIORITY:[...PRIORITY]};
});
