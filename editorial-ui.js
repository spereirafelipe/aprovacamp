'use strict';
const ACEditorial=(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const labels={comum:'Conhecimentos comuns',ciencias:'Ciências',portugues:'Português',ingles:'Inglês'};
 const events={role_granted:'Autorização concedida',role_changed:'Autorização modificada',role_removed:'Autorização removida',batch_created:'Lote de planejamento criado'};
 const states={planning:'Planejamento',imported:'Importado',reviewing:'Em revisão',closed:'Encerrado'};
 function create({client,identity}){
  let seq=0,state={role:'none'},ready=false,error=false;
  function reset(){seq++;state={role:'none'};ready=false;error=false}
  function same(t,id){const now=identity();return t===seq&&!!id.uid&&now.uid===id.uid&&now.epoch===id.epoch}
  async function load(){
   const id=identity(),t=++seq;state={role:'none'};ready=false;error=false;
   if(!id.uid)return false;
   try{const r=await client.rpc('ac_editorial_overview_v130');if(!same(t,id))return false;
    if(r.error||!r.data||!['admin','reviewer','none'].includes(r.data.role))throw Error('overview');
    const d=r.data;state=d.role==='admin'?{role:'admin',batch_count:Number.isInteger(d.batch_count)&&d.batch_count>=0?d.batch_count:0,batches:Array.isArray(d.batches)?d.batches:[],events:Array.isArray(d.events)?d.events:[]}:d.role==='reviewer'?{role:'reviewer',tracks:Array.isArray(d.tracks)?d.tracks.filter(x=>Object.hasOwn(labels,x)):[]}:{role:'none'};
    ready=true;return true;
   }catch{if(same(t,id)){state={role:'none'};ready=false;error=true}return false}
  }
  async function add(id,title){
   id=String(id??'').trim().toUpperCase();title=String(title??'').trim();
   if(state.role!=='admin'||!ready)return {ok:false,note:'Acesso editorial não confirmado.'};
   if(!/^CF-[0-9]{3,6}$/.test(id)||title.length<3||title.length>100)return {ok:false,note:'Informe um código CF-001 e um título de 3 a 100 caracteres.'};
   const who=identity(),t=seq;
   try{const r=await client.rpc('ac_editorial_batch_create_v130',{batch_id:id,batch_title:title});
    if(!same(t,who))return {ok:false,stale:true};
    if(r.error||r.data!==id){const duplicate=r.error?.code==='23505';await load();return {ok:false,note:duplicate?'Este código já existe. Confira a lista.':'Criação não confirmada. Confira as permissões e atualize a lista.'}}
    const refreshed=await load();return {ok:true,note:refreshed?'Lote vazio criado. Nenhuma questão importada.':'Lote criado. Atualize para conferir a lista.'};
   }catch{if(!same(t,who))return {ok:false,stale:true};await load();return {ok:false,note:'Criação não confirmada. Atualize a lista antes de tentar novamente.'}}
  }
  const access=()=>ready&&state.role!=='none';
  function entry(){return access()?'<section class="card ed-entry"><div class="eyebrow">CONTENT FACTORY</div><h2>Central Editorial</h2><p>Ambiente privado · '+(state.role==='admin'?'Administração':'Revisão')+'</p><button class="primary" data-a="edOpen">Abrir Central Editorial</button></section>':error?'<section class="card"><p>Não foi possível consultar a autorização editorial.</p><button class="secondary" data-a="edAccess">Verificar acesso editorial</button></section>':''}
  function render(){
   const head='<section class="card ed-hero"><div class="eyebrow">CONTENT FACTORY · 0.13.0</div><h1>Central Editorial</h1><p>Ambiente de produção separado da jornada de estudos.</p><button class="secondary" data-a="edRefresh">Atualizar autorização e dados</button><button class="secondary" data-a="tab" data-v="journey">Voltar à jornada</button></section>';
   if(!access())return head+'<section class="card"><h2>Acesso não confirmado</h2><p>Atualize ou retorne à jornada. Nenhum dado editorial é exibido.</p></section>';
   if(state.role==='reviewer')return head+'<section class="card"><div class="eyebrow">REVISÃO</div><h2>Meu escopo autorizado</h2><p>'+state.tracks.map(t=>esc(labels[t])).join(' · ')+'</p><p class="note">A estação de resolução cega será disponibilizada em etapa posterior. Ainda não há atribuições nesta versão.</p></section>';
   return head+'<section class="card"><div class="eyebrow">ADMINISTRAÇÃO</div><h2>Planejamento de lotes</h2><div class="ed-metric"><strong>'+state.batch_count+'</strong><span>lotes registrados</span></div><label for="edCode">Código do lote</label><input id="edCode" maxlength="9" placeholder="CF-001" autocomplete="off"><label for="edTitle">Título</label><input id="edTitle" maxlength="100" placeholder="Lote experimental" autocomplete="off"><button class="primary" data-a="edCreate">Criar lote vazio</button><p class="note">Somente planejamento. A importação e a publicação continuam desativadas na Central.</p></section><section class="card"><h2>Lotes recentes</h2>'+
   (state.batches.length?state.batches.map(b=>'<article class="ed-record"><strong>'+esc(b.id)+' · '+esc(b.title)+'</strong><small>'+esc(states[b.status]||b.status)+'</small></article>').join(''):'<p>Nenhum lote registrado.</p>')+
   '</section><section class="card"><h2>Auditoria recente</h2>'+(state.events.length?state.events.map(e=>'<article class="ed-record"><strong>'+esc(events[e.event_type]||e.event_type)+(e.batch_id?' · '+esc(e.batch_id):'')+'</strong><small>'+esc(e.created_at)+'</small></article>').join(''):'<p>Nenhum evento registrado.</p>')+'</section><section class="card"><h2>Próximas etapas</h2><p>Importador v2, estação de revisão, publicação controlada, planejador e biblioteca. Nenhuma destas operações está habilitada nesta versão.</p></section>';
  }
  return Object.freeze({load,reset,add,access,entry,render});
 }
 return Object.freeze({create});
})();
