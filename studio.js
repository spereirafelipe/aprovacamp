'use strict';
const ACStudio=(()=>{
 const ids=['lamp','plant','books','frame','specialty','trophy','window','star','scarf','glasses','backpack','hat'];
 const themes={midnight:['Midnight','#34465b','#b7ef90'],botanical:['Botânica','#34594f','#c0eca0'],lavender:['Lavanda','#565170','#d6c0ff']};
 const glyphs={lamp:'<path d="M6 13h12l-3-9H9zM12 13v7m-5 0h10"/>',plant:'<path d="M7 14h10l-2 7H9zM12 14V6M12 10q-7 0-7-6 7 0 7 6m0 1q7 0 7-6-7 0-7 6"/>',books:'<path d="M4 4h5v16H4zM10 7h5v13h-5zM17 4l4 2-4 14-3-2"/>',frame:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M5 17l6-6 4 4 4-5"/><circle cx="8" cy="8" r="1"/>',specialty:'<path d="M8 3l5 4-4 6-5-4zM11 12q8 0 6 7H5m3-4h6m-5 4v-4"/>',trophy:'<path d="M7 4h10v6q0 5-5 6-5-1-5-6zM7 6H3v3q0 4 5 4M17 6h4v3q0 4-5 4M12 16v4m-5 0h10"/>',window:'<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M12 3v18M4 12h16"/>',star:'<path d="M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z"/>',scarf:'<path d="M4 7q8 7 16 0l-2 6-14-1zM15 12l4 8-6 1-2-8"/>',glasses:'<circle cx="6" cy="12" r="4"/><circle cx="18" cy="12" r="4"/><path d="M10 12q2-3 4 0M2 10l1-4m19 4-1-4"/>',backpack:'<rect x="5" y="6" width="14" height="15" rx="4"/><path d="M9 6V4q3-3 6 0v2M8 15h8v3H8z"/>',hat:'<path d="M4 15h16M6 14l2-8q4-3 8 0l2 8M2 16q10 5 20 0"/>'};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function model(catalog,progress,inventory){
  const by=new Map(inventory.map(x=>[x.item_id,x])),pr=new Map(progress.map(x=>[x.item_id,x]));
  return catalog.filter(c=>ids.includes(c.item_id)).sort((a,b)=>a.sort_order-b.sort_order).map(c=>{
   const owned=by.get(c.item_id),p=pr.get(c.item_id),target=Math.max(1,Number(p?.target||c.threshold)||1);
   return {id:c.item_id,title:c.title,description:c.description,kind:c.kind,owned:!!owned,equipped:owned?.equipped===true,earnedAt:owned?.earned_at||null,target,progress:Math.max(0,Math.min(target,Number(p?.progress)||0))};
  });
 }
 function icon(id){return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(glyphs[id]||glyphs.star)+'</svg>'}
 function render(items,pathway,theme,scene,{ready=true,error=false}={}){
  if(!ready)return '<section class="card"><h2>Meu espaço</h2><p>Inventário indisponível. Nenhuma alteração na coleção foi feita.</p><button class="secondary" data-a="studioRefresh">Tentar sincronizar</button></section>';
  const t=Object.hasOwn(themes,theme)?theme:'midnight',owned=items.filter(i=>i.owned),equipped=owned.filter(i=>i.equipped).map(i=>i.id),count=owned.length;
  const list=kind=>items.filter(i=>i.kind===kind).map(i=>{
   const title=i.id==='specialty'?(pathway==='ciencias'?'Microscópio':'Coleção literária'):i.title;
   return '<article class="studio-item '+(i.owned?'studio-owned':'studio-locked')+'"><div class="studio-icon">'+icon(i.id)+'</div><div><h3>'+esc(title)+'</h3><p>'+esc(i.description)+'</p><small>'+(i.owned?(i.equipped?'Em uso':'Guardado no inventário'):i.progress+' / '+i.target+' · a conquistar')+'</small></div>'+(i.owned?'<button type="button" class="secondary" data-a="studioEquip" data-v="'+i.id+'" aria-pressed="'+i.equipped+'" aria-label="'+(i.equipped?'Retirar ':'Equipar ')+esc(title)+'">'+(i.equipped?'Retirar':'Equipar')+'</button>':'<span class="studio-locked-label">A conquistar</span>')+'</article>';
  }).join('');
  return '<section class="card studio-hero"><div class="eyebrow">PERSONAL STUDIO · SEU REFÚGIO</div><h2>Meu espaço</h2><p>Decore o escritório e escolha os acessórios da Capi. As peças guardadas permanecem suas.</p>'+scene({},pathway,t,equipped)+'<div class="studio-summary"><span><b>'+count+'/'+items.length+'</b> peças conquistadas</span><span><b>'+equipped.length+'</b> em uso</span></div><div class="bar" role="progressbar" aria-label="Inventário conquistado" aria-valuemin="0" aria-valuemax="'+items.length+'" aria-valuenow="'+count+'"><i style="width:'+(items.length?count/items.length*100:0)+'%"></i></div><h3>Estilo do ambiente</h3><div class="space-themes" aria-label="Tema do espaço">'+Object.entries(themes).map(([k,v])=>'<button data-a="spaceTheme" data-v="'+k+'" aria-pressed="'+(k===t)+'" class="'+(k===t?'active':'')+'"><span style="background:'+v[1]+';border-color:'+v[2]+'"></span>'+v[0]+'</button>').join('')+'</div><p class="note">'+(error?'Última sincronização indisponível. Exibindo a coleção confirmada nesta sessão.':'Inventário e equipamento sincronizados com sua conta.')+'</p><button class="secondary" data-a="studioRefresh">Sincronizar inventário</button></section><section class="card studio-section"><div class="eyebrow">DECORAÇÃO MODULAR</div><h2>Objetos do escritório</h2><p>Equipe ou guarde cada peça em posições predefinidas.</p><div class="studio-grid">'+list('decor')+'</div></section><section class="card studio-section"><div class="eyebrow">GUARDA-ROUPA</div><h2>Acessórios da Capi</h2><p>Combine os acessórios conquistados na coleção de medalhas.</p><div class="studio-grid">'+list('accessory')+'</div></section><p class="note">Recompensas cosméticas, sem efeito em XP, notas, revisão ou acesso a questões.</p>';
 }
 function create({client,identity,scene}){
  let state={owner:null,items:[],ready:false,error:false},generation=0;
  const check=(owner,e,g)=>{const i=identity();return i.uid===owner&&i.epoch===e&&generation===g};
  const result=r=>{if(r.error)throw Error(r.error.message||'Falha de sincronização');return r.data};
  function reset(){generation++;state={owner:null,items:[],ready:false,error:false}}
  async function load(){
   const {uid:owner,epoch:e}=identity();if(!owner)return false;if(state.owner!==owner){reset();state.owner=owner}const g=++generation;
   try{
    result(await client.rpc('ac_claim_studio_v103'));if(!check(owner,e,g))return false;
    const [cat,progress,inventory]=await Promise.all([client.from('studio_catalog').select('*').order('sort_order'),client.rpc('ac_studio_progress_v103'),client.from('studio_inventory').select('item_id,earned_at,equipped').eq('user_id',owner)]);
    if(!check(owner,e,g))return false;state.items=model(result(cat)||[],result(progress)||[],result(inventory)||[]);state.ready=true;state.error=false;return true;
   }catch{if(check(owner,e,g))state.error=true;return false}
  }
  async function toggle(id){
   const {uid:owner,epoch:e}=identity(),g=generation,item=state.items.find(x=>x.id===id&&x.owned);if(!owner||state.owner!==owner||!state.ready||!item||!ids.includes(id))return false;
   try{
    const row=result(await client.from('studio_inventory').update({equipped:!item.equipped}).eq('user_id',owner).eq('item_id',id).select('item_id,equipped,earned_at').single());
    if(!check(owner,e,g)||!row||row.item_id!==id||typeof row.equipped!=='boolean')return false;
    state.items=state.items.map(x=>x.id===id?{...x,equipped:row.equipped}:x);return true;
   }catch{if(check(owner,e,g))state.error=true;return false}
  }
  return {load,toggle,reset,render:(pathway,theme)=>render(state.items,pathway,theme,scene,state),inspect:()=>({...state,items:state.items.map(x=>({...x}))})};
 }
 return Object.freeze({create,model,render});
})();