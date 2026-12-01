'use strict';
const ACRewards=(()=>{
 const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const rarities={base:['Inicial','#a1dff3'],uncommon:['Especial','#b7ef90'],rare:['Rara','#d6c0ff'],epic:['Épica','#f6d397'],legendary:['Lendária','#ffb8a1']};
 const glyphs={
 compass:'<circle cx="55" cy="51" r="17"/><path d="M64 42l-5 13-13 5 5-13z" fill="currentColor"/>',
 check:'<path d="M39 52l11 11 21-24"/>',
 shield:'<path d="M55 30l20 8v16q-2 14-20 22-18-8-20-22V38z"/><path d="M45 51l8 8 13-15"/>',
 flame:'<path d="M55 29c2 15 22 19 18 35-3 12-27 16-35-1-6-11 4-19 10-25 0 10 4 13 7 9z"/>',
 book:'<path d="M55 37q-11-10-24-4v35q14-4 24 5 10-9 24-5V33q-13-6-24 4v36"/>',
 science:'<path d="M49 29h12m-9 0v16L35 69q-2 5 4 5h32q6 0 4-5L58 45V29M42 60h26"/><circle cx="53" cy="66" r="2" fill="currentColor"/>',
 language:'<path d="M33 33h44v29H54L42 73V62h-9zM41 43h27M41 51h18"/>',
 globe:'<circle cx="55" cy="51" r="22"/><path d="M33 51h44M55 29c-16 12-16 32 0 44 16-12 16-32 0-44z"/>',
 crown:'<path d="M30 38l14 10 11-18 11 18 14-10-7 29H37zM39 73h32"/>',
 star:'<path d="M55 28l7 15 17 3-12 12 3 17-15-8-15 8 3-17-12-12 17-3z"/>'
 };
 const themes=['midnight','botanical','lavender'];
 function prefs(raw,theme='midnight'){return {theme:themes.includes(raw?.theme)?raw.theme:themes.includes(theme)?theme:'midnight',sound:raw?.sound===true,celebrations:raw?.celebrations!==false}}
 function model(catalog,progress,awards){
  const counts=new Map(progress.map(r=>[r.reward_id,Number(r.progress)])),earned=new Map(awards.map(r=>[r.reward_id,r.earned_at]));
  return catalog.filter(r=>counts.has(r.id)||earned.has(r.id)).sort((a,b)=>a.sort_order-b.sort_order).map(r=>({...r,progress:Math.max(0,Math.min(r.threshold,counts.get(r.id)||0)),earned:earned.has(r.id),earnedAt:earned.get(r.id)||null}));
 }
 function medal(r){const color=(rarities[r.rarity]||rarities.base)[1],glyph=glyphs[r.glyph]||glyphs.star;return '<svg class="rw-medal" viewBox="0 0 110 120" style="color:'+color+'" aria-hidden="true"><path d="M30 73l-7 41 32-14 32 14-7-41" fill="currentColor" opacity=".35"/><path d="M55 5l40 23v47L55 98 15 75V28z" fill="#16283c" stroke="currentColor" stroke-width="3"/><path d="M55 14l31 19v37L55 89 24 70V33z" fill="currentColor" opacity=".14"/><circle cx="55" cy="51" r="28" stroke="currentColor" stroke-width="1" stroke-dasharray="3 5" fill="none"/><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'+glyph+'</g><circle cx="55" cy="8" r="4" fill="currentColor"/></svg>'}
 function create({client,identity,localTheme=()=> 'midnight',audioFactory=()=>{const C=window.AudioContext||window.webkitAudioContext;return C?new C():null}}){
  let state={owner:null,items:[],prefs:null,ready:false,error:false,newIds:[]},audio=null,generation=0;
  const same=(owner,e,g)=>{const i=identity();return i.uid===owner&&i.epoch===e&&generation===g};
  function reset(){generation++;state={owner:null,items:[],prefs:null,ready:false,error:false,newIds:[]};if(audio){try{Promise.resolve(audio.close()).catch(()=>{})}catch{}audio=null}}
  const result=r=>{if(r.error)throw Error(r.error.message||'Falha de sincronização');return r.data};
  async function load({play=false}={}){
   const {uid:owner,epoch:e}=identity();if(!owner)return false;if(state.owner!==owner){reset();state.owner=owner}
   const g=++generation;
   try{
    let pr=result(await client.from('reward_preferences').select('theme,sound,celebrations').eq('user_id',owner).maybeSingle());
    if(!same(owner,e,g))return false;
    if(!pr){
     const seed=prefs(null,localTheme(owner));const ins=await client.from('reward_preferences').insert({user_id:owner,...seed});
     if(!same(owner,e,g))return false;
     if(ins.error&&ins.error.code!=='23505')throw Error(ins.error.message);
     pr=result(await client.from('reward_preferences').select('theme,sound,celebrations').eq('user_id',owner).single());
    }
    if(!same(owner,e,g))return false;
    state.prefs=prefs(pr);
    const catalog=result(await client.from('reward_catalog').select('*').order('sort_order'))||[];
    if(!same(owner,e,g))return false;
    const claimed=result(await client.rpc('ac_claim_rewards_v101'))||[];
    if(!same(owner,e,g))return false;
    const [progress,awards]=await Promise.all([client.rpc('ac_reward_progress_v101'),client.from('reward_awards').select('reward_id,earned_at').eq('user_id',owner)]);
    if(!same(owner,e,g))return false;
    state.items=model(catalog,result(progress)||[],result(awards)||[]);
    const ids=claimed.map(x=>x.reward_id).filter(id=>state.items.some(x=>x.id===id&&x.earned));
    if(state.prefs.celebrations)state.newIds=[...new Set([...state.newIds,...ids])];else state.newIds=[];
    state.ready=true;state.error=false;
    if(play&&ids.length&&state.prefs.sound&&state.prefs.celebrations)chime();
    return true;
   }catch{if(same(owner,e,g))state.error=true;return false}
  }
  async function set(key,value){
   const {uid:owner,epoch:e}=identity(),g=generation;
   if(!owner||state.owner!==owner||!state.prefs||!['theme','sound','celebrations'].includes(key))return false;
   if(key==='theme'?!themes.includes(value):typeof value!=='boolean')return false;
   try{const saved=result(await client.from('reward_preferences').update({[key]:value}).eq('user_id',owner).select('theme,sound,celebrations').single());if(!same(owner,e,g))return false;state.prefs=prefs(saved);if(!state.prefs.celebrations)state.newIds=[];return true}catch{return false}
  }
  function prime(){try{if(!audio)audio=audioFactory();if(audio?.state==='suspended')Promise.resolve(audio.resume()).catch(()=>{})}catch{}}
  function chime(){try{if(!state.prefs?.sound||!audio||audio.state!=='running')return false;const t=audio.currentTime;[523.25,659.25,783.99].forEach((hz,i)=>{const osc=audio.createOscillator(),gain=audio.createGain(),at=t+i*.11;osc.type='sine';osc.frequency.value=hz;gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(.055,at+.025);gain.gain.exponentialRampToValueAtTime(.0001,at+.28);osc.connect(gain);gain.connect(audio.destination);osc.start(at);osc.stop(at+.3)});return true}catch{return false}}
  function notice(){
   const list=state.items.filter(r=>r.earned&&state.newIds.includes(r.id));if(!state.prefs?.celebrations||!list.length)return '';
   return '<section class="card rw-celebrate" role="status"><div class="rw-sparks" aria-hidden="true">✦ · ✧ · ✦</div><div class="rw-celebrate-medal">'+medal(list[0])+'</div><div><div class="eyebrow">CONQUISTA REGISTRADA</div><h2>'+ (list.length===1?escape(list[0].title):list.length+' novas medalhas')+'</h2><p>'+list.map(r=>escape(r.title)).join(' · ')+'</p><small>Seu progresso foi registrado na nuvem.</small></div><button class="secondary" data-a="rewardDismiss">Continuar</button></section>';
  }
  function render(){
   if(!state.ready)return '<section class="card"><h2>Medalhas colecionáveis</h2><p>Não foi possível carregar a coleção da nuvem. Seu estudo continua disponível.</p><button data-a="rewardRefresh" class="secondary">Tentar sincronizar</button></section>';
   const n=state.items.filter(x=>x.earned).length;
   return '<section class="card rw-gallery"><div class="eyebrow">COLEÇÃO INDIVIDUAL</div><h2>Medalhas da jornada</h2><p><strong>'+n+' / '+state.items.length+'</strong> conquistadas · não expiram por inatividade.</p>'+(state.error?'<p class="note">A última sincronização falhou; exibindo a coleção anterior desta sessão.</p>':'')+'<div class="rw-grid">'+state.items.map(r=>'<article class="rw-item '+(r.earned?'rw-earned':'rw-locked')+'">'+medal(r)+'<div><small class="rw-rarity" style="color:'+(rarities[r.rarity]||rarities.base)[1]+'">'+(rarities[r.rarity]||rarities.base)[0]+'</small><h3>'+escape(r.title)+'</h3><p>'+escape(r.description)+'</p><small>'+(r.earned?'Conquistada':r.progress+' / '+r.threshold)+'</small><div class="bar" role="progressbar" aria-label="'+escape(r.title)+'" aria-valuemin="0" aria-valuemax="'+r.threshold+'" aria-valuenow="'+(r.earned?r.threshold:r.progress)+'"><i style="width:'+(r.earned?100:100*r.progress/r.threshold)+'%"></i></div></div></article>').join('')+'</div><p class="note">Marcos de participação e prática, não certificação de domínio. Medalhas não mudam XP, notas ou permissões.</p><button class="secondary" data-a="rewardRefresh">Sincronizar coleção</button></section>';
  }
  function settings({soundscape=false}={}){
   if(!state.prefs)return '<section class="card"><h2>Experiência de estudo</h2><p>Preferências indisponíveis.</p><button class="secondary" data-a="rewardRefresh">Tentar sincronizar</button></section>';
   const p=state.prefs;return '<section class="card"><h2>Experiência de estudo</h2><p>Preferências privadas, sincronizadas entre seus dispositivos.</p>'+(!soundscape?'<button class="secondary" data-a="rewardSound" aria-pressed="'+p.sound+'">Sons de celebração: '+(p.sound?'ligados':'desligados')+'</button>':'')+'<button class="secondary" data-a="rewardCelebrations" aria-pressed="'+p.celebrations+'">Celebrações visuais: '+(p.celebrations?'ligadas':'desligadas')+'</button>'+(!soundscape&&p.sound?'<button class="secondary" data-a="rewardPreview">Ouvir efeito sonoro</button>':'')+'<p class="note">Movimento reduzido do sistema é respeitado. Desligar celebrações não impede conquistar medalhas.</p></section>';
  }
  return {load,set,reset,prime,chime,render,settings,notice,dismiss:()=>{state.newIds=[]},preferences:()=>state.prefs?{...state.prefs}:null,inspect:()=>({...state,items:state.items.map(x=>({...x})),newIds:[...state.newIds]})};
 }
 return Object.freeze({create,model,prefs,medal});
})();