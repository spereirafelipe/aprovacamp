'use strict';
const ACEditorial=(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const labels={comum:'Conhecimentos comuns',ciencias:'Ciências',portugues:'Português',ingles:'Inglês'};
 const events={role_granted:'Autorização concedida',role_changed:'Autorização modificada',role_removed:'Autorização removida',batch_created:'Lote de planejamento criado',batch_imported:'Lote importado como rascunho'};
 const states={planning:'Planejamento',imported:'Importado',reviewing:'Em revisão',closed:'Encerrado'};
 function create({client,identity}){
  let seq=0,state={role:'none'},ready=false,error=false,prepared=null;
  function reset(){prepared=null;seq++;state={role:'none'};ready=false;error=false}
  function same(t,id){const now=identity();return t===seq&&!!id.uid&&now.uid===id.uid&&now.epoch===id.epoch}
  async function load(){
   const id=identity(),t=++seq;prepared=null;state={role:'none'};ready=false;error=false;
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

  function discard(){prepared=null;seq++;}
  function hasPreview(){return !!prepared}
  async function preview(batch,raw){
   prepared=null;
   const who=identity(),t=++seq;
   if(state.role!=='admin'||!ready)return {ok:false,note:'Acesso editorial não confirmado.'};
   if(!state.batches.some(b=>b.id===batch&&b.status==='planning'))return {ok:false,note:'Selecione um lote em planejamento.'};
   let items;
   try{
    if(typeof raw!=='string'||raw.length>262144)throw Error('size');
    items=JSON.parse(raw);
    if(!Array.isArray(items)||items.length<1||items.length>40||items.some(q=>!q||typeof q!=='object'||Array.isArray(q)||q.published!==false||q.study_enabled!==true||q.reviewed_at!==null||q.content_meta?.batch!==batch))throw Error('shape');
   }catch{return {ok:false,note:'JSON inválido. Use um array de 1 a 40 rascunhos do lote selecionado, até 256 KiB.'}}
   try{
    const r=await client.rpc('ac_editorial_import_v131',{batch_code:batch,items,confirmed_hash:null});
    if(!same(t,who))return {ok:false,stale:true};
    if(r.error){await load();return {ok:false,note:'Prévia rejeitada pelo servidor: '+String(r.error.message||'verifique o lote').slice(0,240)}}
    const d=r.data;
    if(!d||d.batch!==batch||d.count!==items.length||d.imported!==false||!/^[a-f0-9]{64}$/.test(d.hash||''))return {ok:false,note:'Prévia não confirmada.'};
    prepared={batch,items,summary:{count:d.count,counts:d.counts||{},warnings:Array.isArray(d.warnings)?d.warnings:[],hash:d.hash}};
    return {ok:true,note:'Prévia validada. Nenhum rascunho persistido.'};
   }catch{if(!same(t,who))return {ok:false,stale:true};await load();return {ok:false,note:'Não foi possível validar. Nenhuma importação foi solicitada.'}}
  }
  async function commitPreview(confirmed){
   if(confirmed!==true||state.role!=='admin'||!ready||!prepared)return {ok:false,note:'Prévia válida e confirmação explícita são obrigatórias.'};
   const who=identity(),t=++seq,p=prepared;prepared=null;
   try{
    const r=await client.rpc('ac_editorial_import_v131',{batch_code:p.batch,items:p.items,confirmed_hash:p.summary.hash});
    if(!same(t,who))return {ok:false,stale:true};
    if(r.error||r.data?.imported!==true||r.data?.batch!==p.batch||r.data?.count!==p.summary.count||r.data?.hash!==p.summary.hash){const note=r.error?.message;await load();return {ok:false,note:'Importação não confirmada. Confira o estado do lote antes de repetir.'+(note?' '+String(note).slice(0,180):'')}}
    await load();
    return {ok:true,note:p.summary.count+' rascunhos importados. Nenhuma questão publicada.'};
   }catch{if(!same(t,who))return {ok:false,stale:true};await load();return {ok:false,note:'Resultado não confirmado. Confira a lista de lotes antes de repetir.'}}
  }
  function importPanel(){
   const options=state.batches.filter(b=>b.status==='planning');
   if(prepared){const s=prepared.summary;return '<section class="card ed-import"><div class="eyebrow">PRÉVIA VALIDADA</div><h2>'+esc(prepared.batch)+' · '+s.count+' rascunhos</h2><p>O servidor simulou a importação e reverteu os registros de teste.</p><div class="ed-metric"><strong>'+s.count+'</strong><span>itens privados</span></div>'+Object.keys(labels).map(k=>'<p>'+esc(labels[k])+': '+esc(Number(s.counts[k])||0)+'</p>').join('')+(s.warnings.length?'<h3>Avisos</h3>'+s.warnings.map(w=>'<p class="note">'+esc(w)+'</p>').join(''):'<p class="note">Nenhum aviso estrutural.</p>')+'<p class="note">A validação será repetida na transação definitiva. Não equivale a aprovação humana.</p><button class="primary" data-a="edCommit">Confirmar importação privada</button><button class="secondary" data-a="edDiscard">Descartar prévia</button></section>'}
   return '<section class="card ed-import"><div class="eyebrow">IMPORTADOR V2</div><h2>Importar lote JSON</h2>'+(options.length?'<label for="edBatch">Lote em planejamento</label><select id="edBatch">'+options.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.id)+' · '+esc(b.title)+'</option>').join('')+'</select><label for="edFile">Arquivo de rascunhos JSON (opcional)</label><input id="edFile" type="file" accept=".json,application/json"><label for="edJson">Ou cole o JSON</label><textarea id="edJson" rows="5" maxlength="262144" placeholder="Array de questões do lote"></textarea><button class="primary" data-a="edPreview">Validar e visualizar prévia</button>':'<p>Crie um lote vazio antes de importar.</p>')+'<p class="note">Até 40 questões e 256 KiB por lote. Nenhum gabarito é registrado no repositório público. Não use arquivos de parecer ou aprovação.</p></section>';
  }

  const access=()=>ready&&state.role!=='none';
  function entry(){return access()?'<section class="card ed-entry"><div class="eyebrow">CONTENT FACTORY</div><h2>Central Editorial</h2><p>Ambiente privado · '+(state.role==='admin'?'Administração':'Revisão')+'</p><button class="primary" data-a="edOpen">Abrir Central Editorial</button></section>':error?'<section class="card"><p>Não foi possível consultar a autorização editorial.</p><button class="secondary" data-a="edAccess">Verificar acesso editorial</button></section>':''}
  function render(){
   const head='<section class="card ed-hero"><div class="eyebrow">CONTENT FACTORY · 0.13.1</div><h1>Central Editorial</h1><p>Ambiente de produção separado da jornada de estudos.</p><button class="secondary" data-a="edRefresh">Atualizar autorização e dados</button><button class="secondary" data-a="tab" data-v="journey">Voltar à jornada</button></section>';
   if(!access())return head+'<section class="card"><h2>Acesso não confirmado</h2><p>Atualize ou retorne à jornada. Nenhum dado editorial é exibido.</p></section>';
   if(state.role==='reviewer')return head+'<section class="card"><div class="eyebrow">REVISÃO</div><h2>Meu escopo autorizado</h2><p>'+state.tracks.map(t=>esc(labels[t])).join(' · ')+'</p><p class="note">A estação de resolução cega será disponibilizada em etapa posterior. Ainda não há atribuições nesta versão.</p></section>';
   return head+'<section class="card"><div class="eyebrow">ADMINISTRAÇÃO</div><h2>Planejamento de lotes</h2><div class="ed-metric"><strong>'+state.batch_count+'</strong><span>lotes registrados</span></div><label for="edCode">Código do lote</label><input id="edCode" maxlength="9" placeholder="CF-001" autocomplete="off"><label for="edTitle">Título</label><input id="edTitle" maxlength="100" placeholder="Lote experimental" autocomplete="off"><button class="primary" data-a="edCreate">Criar lote vazio</button><p class="note">Crie um lote vazio para começar. A publicação continua desativada.</p></section>'+importPanel()+'<section class="card"><h2>Lotes recentes</h2>'+
   (state.batches.length?state.batches.map(b=>'<article class="ed-record"><strong>'+esc(b.id)+' · '+esc(b.title)+'</strong><small>'+esc(states[b.status]||b.status)+'</small></article>').join(''):'<p>Nenhum lote registrado.</p>')+
   '</section><section class="card"><h2>Auditoria recente</h2>'+(state.events.length?state.events.map(e=>'<article class="ed-record"><strong>'+esc(events[e.event_type]||e.event_type)+(e.batch_id?' · '+esc(e.batch_id):'')+(Number.isInteger(e.item_count)?' · '+e.item_count+' itens':'')+'</strong><small>'+esc(e.created_at)+'</small></article>').join(''):'<p>Nenhum evento registrado.</p>')+'</section><section class="card"><h2>Próximas etapas</h2><p>Estação de revisão, publicação controlada, planejador e biblioteca. Essas operações ainda não estão habilitadas.</p></section>';
  }
  return Object.freeze({load,reset,add,access,entry,render,preview,commitPreview,discard,hasPreview});
 }
 return Object.freeze({create});
})();
