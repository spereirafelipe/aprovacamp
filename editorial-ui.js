'use strict';
const ACEditorial=(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const labels={comum:'Conhecimentos comuns',ciencias:'Ciências',portugues:'Português',ingles:'Inglês'};
 const events={role_granted:'Autorização concedida',role_changed:'Autorização modificada',role_removed:'Autorização removida',batch_created:'Lote de planejamento criado',batch_imported:'Lote importado como rascunho'};
 const states={planning:'Planejamento',imported:'Importado',reviewing:'Em revisão',closed:'Encerrado'};
 function create({client,identity}){
  let seq=0,state={role:'none'},ready=false,error=false,prepared=null,station=null,detail=null,desk=null,deskDetail=null,plannerSnapshot=null,plannerPlan=null,plannerError='',research=null,researchError='',library=null,libraryError='',releases=null,releaseError='';
  function reset(){prepared=null;station=null;detail=null;desk=null;deskDetail=null;plannerSnapshot=null;plannerPlan=null;plannerError='';research=null;researchError='';library=null;libraryError='';releases=null;releaseError='';seq++;state={role:'none'};ready=false;error=false}
  function same(t,id){const now=identity();return t===seq&&!!id.uid&&now.uid===id.uid&&now.epoch===id.epoch}
  async function load(){
   const id=identity(),t=++seq;prepared=null;station=null;detail=null;desk=null;deskDetail=null;plannerSnapshot=null;plannerPlan=null;plannerError='';research=null;researchError='';library=null;libraryError='';releases=null;releaseError='';state={role:'none'};ready=false;error=false;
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

  function discard(){prepared=null;station=null;detail=null;desk=null;deskDetail=null;plannerSnapshot=null;plannerPlan=null;plannerError='';research=null;researchError='';library=null;libraryError='';releases=null;releaseError='';seq++;}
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


  const criteria={alignment:'Alinhamento',accuracy:'Correção',cognitive_demand:'Exigência cognitiva',distractors:'Distratores',feedback:'Feedback',traceability:'Rastreabilidade'};
  const phases={assigned:'Aguardando resolução',resolved:'Aguardando parecer',reviewed:'Parecer registrado',cancelled:'Cancelada'};
  const outcomes={recommend:'Recomendação editorial',corrections:'Correções solicitadas'};
  const keyLetter=n=>Number.isInteger(n)&&n>=0&&n<5?'ABCDE'[n]:'—';
  function stationBack(){station=null;detail=null;desk=null;deskDetail=null;plannerSnapshot=null;plannerPlan=null;plannerError='';research=null;researchError='';library=null;libraryError='';releases=null;releaseError='';seq++}
  async function stationRPC(op,payload={}){
   if(!access())return {ok:false,note:'Acesso editorial não confirmado.'};
   const who=identity(),t=++seq;
   try{
    const r=await client.rpc('ac_editorial_station_v132',{op,payload});
    if(!same(t,who))return {ok:false,stale:true};
    if(r.error){
     if(r.error.code==='42501'){stationBack();await load();return {ok:false,redraw:true,note:'Acesso ou atribuição indisponível. Atualize a fila.'}}
     return {ok:false,note:'Operação rejeitada: '+String(r.error.message||'verifique a atribuição').slice(0,220)};
    }
    if(!r.data||typeof r.data!=='object')throw Error('invalid response');
    return {ok:true,data:r.data};
   }catch{if(!same(t,who))return {ok:false,stale:true};stationBack();return {ok:false,redraw:true,note:'Resultado não confirmado. Reabra a estação para verificar o estado antes de repetir.'}}
  }
  async function stationList(){
   detail=null;const r=await stationRPC('list');
   if(!r.ok){station=null;return {...r,redraw:true}}
   if(r.data.role!==state.role||!Array.isArray(r.data.items)){stationBack();return {ok:false,redraw:true,note:'Fila não confirmada.'}}
   station={items:r.data.items};return {ok:true,note:'Fila atualizada.'}
  }
  async function stationOpen(id){
   if(state.role!=='reviewer'||!station?.items.some(x=>x.assignment_id===id&&x.current&&x.status!=='cancelled'))return {ok:false,note:'Atribuição indisponível.'};
   const r=await stationRPC('open',{assignment_id:id});if(!r.ok)return r;
   const d=r.data;
   if(d.assignment_id!==id||!['assigned','resolved','reviewed'].includes(d.status)||!Array.isArray(d.options)||d.options.length!==5||typeof d.prompt!=='string'||(d.status==='assigned'&&['correct_index','solution','feedback','evidence'].some(k=>Object.hasOwn(d,k)))){stationBack();return {ok:false,redraw:true,note:'Resposta da estação inválida.'}}
   detail=d;return {ok:true,note:'Questão aberta.'}
  }
  async function stationAct(op,payload){
   const allowed=state.role==='admin'?['assign','cancel']:['resolve','exposed','review'];
   if(!station||!allowed.includes(op))return {ok:false,note:'Operação indisponível.'};
   if(state.role==='reviewer'&&(!detail||payload.assignment_id!==detail.assignment_id))return {ok:false,note:'Selecione a atribuição.'};
   if(op==='resolve'&&(!Number.isInteger(payload.answer)||payload.answer<0||payload.answer>4||String(payload.reasoning||'').trim().length<10||payload.independent!==true))return {ok:false,note:'Escolha a resposta, justifique e confirme a independência.'};
   if(op==='review'&&(!['recommend','corrections'].includes(payload.outcome)||Object.keys(criteria).some(k=>![0,1,2].includes(payload.rubric?.[k]))||String(payload.notes||'').trim().length<20||payload.human_confirmed!==true))return {ok:false,note:'Preencha todos os critérios, o parecer e a declaração humana.'};
   const r=await stationRPC(op,payload);if(!r.ok)return r;
   if(r.data.ok!==true)return {ok:false,note:'Operação não confirmada. Atualize a fila.'};
   const refreshed=await stationList();if(refreshed.stale)return refreshed;
   if(refreshed.ok&&['resolve','review'].includes(op)){const opened=await stationOpen(payload.assignment_id);if(opened.stale)return opened}
   return {ok:true,note:op==='resolve'?'Resolução registrada e bloqueada para edição.':op==='review'?'Parecer registrado. Nenhuma publicação realizada.':op==='exposed'?'Exposição registrada; atribuição cancelada.':op==='assign'?'Questão atribuída.':'Atribuição cancelada.'};
  }
  function stationPanel(){
   const top='<section class="card"><div class="eyebrow">ESTAÇÃO DE REVISÃO</div><h2>'+ (state.role==='admin'?'Distribuição por especialidade':'Minha fila')+'</h2><button class="secondary" data-a="edStationBack">Voltar à Central</button><button class="secondary" data-a="edStation">Atualizar fila</button></section>';
   if(!station)return top;
   if(state.role==='admin')return top+'<section class="card"><p>Somente revisores previamente autorizados e sem exposição conhecida aparecem como candidatos. Nenhum gabarito é exibido nesta lista.</p>'+ (station.items.length?station.items.map(x=>'<article class="ed-record"><strong>'+esc(x.batch)+' · '+esc(x.question_id)+'</strong><small>'+esc(labels[x.track]||x.track)+' · '+esc(x.competency)+' · revisão '+esc(x.revision)+'</small>'+(!x.current?'<p>Snapshot desatualizado; atribuição bloqueada.</p>':Array.isArray(x.candidates)&&x.candidates.length?'<label for="edCandidate-'+esc(x.revision_id)+'">Revisor habilitado</label><select id="edCandidate-'+esc(x.revision_id)+'">'+x.candidates.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('')+'</select><button data-a="edAssign" data-v="'+esc(x.revision_id)+'" class="primary">Atribuir questão</button>':'<p class="note">Sem revisor elegível disponível.</p>')+(Array.isArray(x.assignments)?x.assignments.map(a=>'<div class="ed-review-record"><strong>'+esc(a.reviewer)+' · '+esc(phases[a.status]||a.status)+'</strong>'+(a.outcome?'<p>'+esc(outcomes[a.outcome]||a.outcome)+'</p>':'')+(a.notes?'<p class="ed-pre">'+esc(a.notes)+'</p>':'')+(a.status==='assigned'?'<button class="secondary" data-a="edCancel" data-v="'+esc(a.id)+'">Cancelar atribuição</button>':'')+'</div>').join(''):'')+'</article>').join(''):'<p>Nenhum rascunho disponível.</p>')+'</section>';
   if(!detail)return top+'<section class="card"><h2>Questões atribuídas</h2>'+(station.items.length?station.items.map(x=>'<article class="ed-record"><strong>'+esc(x.batch)+' · '+esc(x.question_id)+'</strong><small>'+esc(labels[x.track]||x.track)+' · '+esc(x.competency)+'</small><p>'+esc(phases[x.status]||x.status)+(x.outcome?' · '+esc(outcomes[x.outcome]||x.outcome):'')+'</p>'+(x.current&&x.status!=='cancelled'?'<button class="primary" data-a="edStationOpen" data-v="'+esc(x.assignment_id)+'">Abrir questão</button>':'<p class="note">Indisponível para nova revisão.</p>')+'</article>').join(''):'<p>Nenhuma atribuição no momento.</p>')+'</section>';
   const d=detail;
   const question='<section class="card ed-review"><div class="eyebrow">'+esc(d.batch)+' · '+esc(d.question_id)+' · revisão '+esc(d.revision)+'</div><h2>'+esc(d.competency)+'</h2><p class="ed-pre">'+esc(d.prompt)+'</p>';
   if(d.status==='assigned')return top+question+'<fieldset><legend>Resolução independente</legend>'+d.options.map((x,i)=>'<label class="ed-option"><input type="radio" name="edAnswer" value="'+i+'"><span>'+keyLetter(i)+'. '+esc(x)+'</span></label>').join('')+'</fieldset><label for="edReason">Justificativa (10–4000 caracteres)</label><textarea id="edReason" rows="5" maxlength="4000"></textarea><label class="ed-option"><input type="checkbox" id="edIndependent"><span>Não participei da autoria e não conheço o gabarito ou parecer deste item. Resolvi sem consultar a solução.</span></label><button data-a="edResolve" data-v="'+esc(d.assignment_id)+'" class="primary">Entregar resolução definitiva</button><button data-a="edDeclare" data-v="'+esc(d.assignment_id)+'" class="secondary">Já conheço o gabarito — declarar exposição</button><p class="note">Após a entrega não será possível modificar a resposta inicial.</p></section>';
   const evidence=Array.isArray(d.evidence)?d.evidence:[];
   const answerPanel=question+d.options.map((x,i)=>'<div class="ed-review-record"><strong>'+keyLetter(i)+'. '+esc(x)+(i===d.correct_index?' · Gabarito editorial':'')+(i===d.independent_answer?' · Sua resposta':'')+'</strong><p class="ed-pre">'+esc(d.feedback?.[i]||'')+'</p></div>').join('')+'<h3>Resolução registrada: '+keyLetter(d.independent_answer)+'</h3><p class="ed-pre">'+esc(d.reasoning)+'</p><h3>Solução editorial</h3><p class="ed-pre">'+esc(d.solution)+'</p></section>';
   if(d.status==='reviewed')return top+answerPanel+'<section class="card"><h2>'+esc(outcomes[d.outcome]||d.outcome)+'</h2><p class="ed-pre">'+esc(d.notes)+'</p>'+Object.entries(criteria).map(([k,t])=>'<p>'+esc(t)+': '+esc(d.rubric?.[k])+'/2</p>').join('')+'<p class="note">Parecer registrado e imutável; não equivale à publicação.</p></section>';
   return top+answerPanel+'<section class="card ed-review"><h2>Parecer editorial</h2>'+(d.correct_index!==d.independent_answer?'<p class="note">Divergência registrada. Solicite correções ou nova revisão; recomendação bloqueada.</p>':'')+'<fieldset><legend>Reconferência documental</legend>'+evidence.map((e,i)=>'<div class="ed-review-record"><strong>'+esc(e.citation)+'</strong>'+(typeof e.url==='string'&&/^https?:\/\/[^\s]+$/i.test(e.url)?'<a href="'+esc(e.url)+'" target="_blank" rel="noopener noreferrer">Abrir fonte</a>':'')+'<label class="ed-option"><input type="checkbox" data-ed-evidence value="'+esc(e.id)+'"><span>Conferi este recorte e sua pertinência ao item.</span></label></div>').join('')+'</fieldset>'+ (d.normative_status==='vigente'?'<label class="ed-option"><input type="checkbox" id="edNorm"><span>Reconferi a vigência normativa hoje.</span></label>':'')+'<label class="ed-option"><input type="checkbox" id="edDiverse"><span>Confirmei a diversidade cognitiva e ausência de isomorfismo.</span></label><fieldset><legend>Rubrica (0 = insuficiente, 1 = parcial, 2 = adequado)</legend>'+Object.entries(criteria).map(([k,t])=>'<label for="edRubric-'+k+'">'+esc(t)+'</label><select id="edRubric-'+k+'"><option value="">Selecione</option><option value="0">0</option><option value="1">1</option><option value="2">2</option></select>').join('')+'</fieldset><label for="edNotes">Parecer e correções necessárias (20–4000 caracteres)</label><textarea id="edNotes" rows="6" maxlength="4000"></textarea><label for="edOutcome">Encaminhamento</label><select id="edOutcome"><option value="">Selecione</option><option value="corrections">Solicitar correções</option>'+(d.correct_index===d.independent_answer&&d.normative_status!=='revisar'?'<option value="recommend">Recomendar para futura publicação</option>':'')+'</select><label class="ed-option"><input type="checkbox" id="edHuman"><span>Realizei pessoalmente a avaliação e confirmo o parecer.</span></label><button class="primary" data-a="edReview" data-v="'+esc(d.assignment_id)+'">Registrar parecer definitivo</button><p class="note">Recomendação exige mínimo 10/12, correção e rastreabilidade 2, nenhum zero, fontes completas, independência e vigência. Não publica questões.</p></section>';
  }


  const deskStates={awaiting:'Aguardando parecer',pending:'Revisão em andamento',corrections:'Correções necessárias',hold:'Retida para conferência',ready:'Apta à autorização',not_current:'Snapshot não vigente'};
  function deskBack(){desk=null;deskDetail=null;plannerSnapshot=null;plannerPlan=null;plannerError='';research=null;researchError='';library=null;libraryError='';releases=null;releaseError='';seq++}
  async function deskRPC(op,payload={}){
   if(!access()||state.role!=='admin')return {ok:false,note:'Acesso administrativo não confirmado.'};
   const who=identity(),t=++seq;
   try{
    const r=await client.rpc('ac_editorial_desk_v133',{op,payload});
    if(!same(t,who))return {ok:false,stale:true};
    if(r.error){deskBack();if(r.error.code==='42501')await load();return {ok:false,redraw:true,note:'Operação rejeitada. Reabra a mesa e confira o estado: '+String(r.error.message||'').slice(0,180)}}
    if(!r.data||typeof r.data!=='object')throw Error('invalid response');
    return {ok:true,data:r.data};
   }catch{if(!same(t,who))return {ok:false,stale:true};deskBack();return {ok:false,redraw:true,note:'Resultado não confirmado. Confira o estado antes de repetir.'}}
  }
  async function deskList(){
   station=null;detail=null;deskDetail=null;const r=await deskRPC('list');
   if(!r.ok)return r;
   if(!Array.isArray(r.data.items)){deskBack();return {ok:false,redraw:true,note:'Lista inválida.'}}
   desk={items:r.data.items};return {ok:true};
  }
  async function deskOpen(id){
   if(!desk?.items.some(x=>x.revision_id===id&&x.status!=='not_current'))return {ok:false,note:'Revisão indisponível.'};
   const r=await deskRPC('open',{revision_id:id});if(!r.ok)return r;
   if(r.data.revision_id!==id||!r.data.snapshot||!/^[a-f0-9]{64}$/.test(r.data.token||'')){deskBack();return {ok:false,redraw:true,note:'Snapshot inválido.'}}
   deskDetail=r.data;return {ok:true};
  }
  async function deskAct(op,{reason,confirmed,raw}={}){
   const d=deskDetail;
   if(!d||!['correct','publish'].includes(op)||d.status!==(op==='correct'?'corrections':'ready')||confirmed!==true||String(reason||'').trim().length<20)return {ok:false,note:'Estado, justificativa e confirmação obrigatórios.'};
   const payload={revision_id:d.revision_id,token:d.token,confirmed:true,reason:String(reason).trim()};
   if(op==='correct'){try{if(typeof raw!=='string'||raw.length>65536)throw Error();const draft=JSON.parse(raw);if(!draft||Array.isArray(draft)||draft.id!==d.snapshot.id||draft.published!==false||draft.reviewed_at!==null)throw Error();payload.draft=draft}catch{return {ok:false,note:'JSON de rascunho inválido; mantenha ID e estado privado.'}}}
   const r=await deskRPC(op,payload);if(!r.ok)return r;
   if(r.data.ok!==true){deskBack();return {ok:false,redraw:true,note:'Resultado não confirmado. Confira a mesa.'}}
   const refreshed=await deskList();if(refreshed.stale)return refreshed;
   return {ok:true,note:op==='correct'?'Nova revisão privada criada. Pareceres anteriores preservados, sem validade para a nova revisão.':'Publicação autorizada e registrada pelo servidor.'};
  }
  function deskPanel(){
   const top='<section class="card"><div class="eyebrow">MESA DE PUBLICAÇÃO</div><h2>Controle editorial</h2><button class="secondary" data-a="edDeskBack">Voltar à Central</button><button class="secondary" data-a="edDesk">Atualizar mesa</button><p>Recomendação não é publicação. A versão atual e todos os pareceres são conferidos pelo servidor.</p></section>';
   if(!deskDetail)return top+'<section class="card"><h2>Revisões atuais</h2>'+ (desk?.items.length?desk.items.map(x=>'<article class="ed-record"><strong>'+esc(x.batch)+' · '+esc(x.question_id)+'</strong><small>'+esc(labels[x.track]||x.track)+' · '+esc(x.competency)+' · revisão '+esc(x.revision)+'</small><p>'+esc(deskStates[x.status]||x.status)+' · '+esc(x.recommendations)+' recomendações · '+esc(x.corrections)+' correções · '+esc(x.pending)+' pendentes</p>'+(x.status!=='not_current'?'<button class="secondary" data-a="edDeskOpen" data-v="'+esc(x.revision_id)+'">Conferir revisão</button>':'')+'</article>').join(''):'<p>Nenhuma revisão disponível.</p>')+'</section>';
   const d=deskDetail;
   const reviews=xs=>Array.isArray(xs)&&xs.length?xs.map(x=>'<article class="ed-review-record"><strong>'+esc(phases[x.status]||x.status)+' · '+esc(outcomes[x.outcome]||'')+'</strong><p>'+esc(x.reviewed_at||'')+'</p><p class="ed-pre">'+esc(x.notes||'')+'</p>'+(x.rubric?Object.entries(criteria).map(([k,t])=>'<small>'+esc(t)+': '+esc(x.rubric[k])+'/2 · </small>').join(''):'')+'</article>').join(''):'<p>Nenhum parecer.</p>';
   return top+'<section class="card ed-review"><h2>'+esc(d.question_id)+' · revisão '+esc(d.revision)+'</h2><p>'+esc(deskStates[d.status]||d.status)+'</p><p class="ed-pre">'+esc(d.snapshot.prompt)+'</p>'+d.snapshot.options.map((x,i)=>'<p>'+keyLetter(i)+'. '+esc(x)+(i===d.snapshot.correct_index?' · Gabarito':'')+'</p>').join('')+'<h3>Pareceres desta revisão</h3>'+reviews(d.reviews)+'<h3>Histórico de revisões</h3>'+((d.history||[]).map(x=>'<details><summary>Revisão '+esc(x.revision)+' — histórica</summary>'+reviews(x.summary?.reviews)+'</details>').join('')||'<p>Nenhuma revisão anterior.</p>')+'</section>'+
   (['corrections','ready'].includes(d.status)?'<section class="card ed-review"><h2>'+(d.status==='corrections'?'Criar correção versionada':'Autorizar publicação')+'</h2>'+(d.status==='corrections'?'<label for="edDeskDraft">JSON integral do rascunho corrigido</label><textarea id="edDeskDraft" rows="16" maxlength="65536">'+esc(JSON.stringify(d.snapshot,null,2))+'</textarea><p>Preserve campos imutáveis. A nova revisão exigirá nova resolução independente.</p>':'<p>A autorização disponibiliza esta questão aos estudos. Não é uma operação de teste.</p>')+'<label for="edDeskReason">Justificativa administrativa (20–4000 caracteres)</label><textarea id="edDeskReason" rows="4" maxlength="4000"></textarea><label class="ed-option"><input type="checkbox" id="edDeskConfirm"><span>Conferi a revisão atual e assumo a decisão administrativa.</span></label><button class="primary" data-a="'+(d.status==='corrections'?'edDeskCorrect':'edDeskPublish')+'">'+(d.status==='corrections'?'Salvar nova revisão privada':'Autorizar publicação desta questão')+'</button></section>':'<section class="card"><p>Nenhuma operação de publicação ou correção disponível neste estado.</p></section>');
  }


  function plannerBack(){plannerSnapshot=null;plannerPlan=null;plannerError='';research=null;researchError='';library=null;libraryError='';releases=null;releaseError='';seq++}
  async function plannerLoad(){
   if(!access()||state.role!=='admin')return {ok:false,note:'Acesso administrativo não confirmado.'};
   const who=identity(),t=++seq;plannerBack();const token=seq;station=null;detail=null;desk=null;deskDetail=null;
   try{const r=await client.rpc('ac_editorial_planner_v137');if(!same(token,who))return {ok:false,stale:true};if(r.error){if(r.error.code==='42501')await load();throw Error(r.error.message||'consulta rejeitada')}
    const a=ACPlanner.analyze(r.data);if(a.mismatch||a.unmatched)throw Error('Catálogo ou matriz divergente; atualize antes de encomendar.');
    plannerSnapshot=r.data;plannerPlan=ACPlanner.plan(plannerSnapshot,{batch:ACPlanner.nextBatch(plannerSnapshot)});return {ok:true};
   }catch(e){if(!same(token,who))return {ok:false,stale:true};plannerError=String(e.message||e).slice(0,200);return {ok:false,redraw:true,note:'Não foi possível abrir o planejador.'}}
  }
  function plannerBuild(size,mode,batch){
   if(!access()||state.role!=='admin'||!plannerSnapshot)return {ok:false,note:'Consulta não confirmada.'};
   try{plannerPlan=ACPlanner.plan(plannerSnapshot,{size:Number(size),mode,batch:String(batch).trim().toUpperCase()});plannerError='';return {ok:true,note:'Encomenda gerada. Nenhuma questão criada.'}}catch(e){plannerPlan=null;plannerError=String(e.message||e).slice(0,200);return {ok:false,redraw:true,note:plannerError}}
  }
  function plannerPanel(){
   const p=plannerPlan;const top='<section class="card"><div class="eyebrow">PLANEJADOR INTELIGENTE</div><h2>Produção orientada por lacunas</h2><button class="secondary" data-a="edPlannerBack">Voltar à Central</button><button class="secondary" data-a="edPlanner">Reconsultar acervo</button><p>Somente planejamento. A IA externa recebe a encomenda; a importação continua sujeita ao Validador v2.</p></section>';
   if(!plannerSnapshot)return top+'<section class="card"><p>'+esc(plannerError||'Consulta indisponível.')+'</p></section>';
   const a=ACPlanner.analyze(plannerSnapshot);
   const opt=(v,t,cur)=>'<option value="'+esc(v)+'"'+(v===cur?' selected':'')+'>'+esc(t)+'</option>';
   const controls='<section class="card ed-review"><h2>Configurar encomenda</h2><label for="edPlanBatch">Código de lote</label><input id="edPlanBatch" value="'+esc(p?.batch||ACPlanner.nextBatch(plannerSnapshot))+'"><label for="edPlanSize">Quantidade (1–40)</label><input id="edPlanSize" type="number" min="1" max="40" value="'+esc(p?.size||12)+'"><label for="edPlanMode">Distribuição</label><select id="edPlanMode">'+[['balanced','Equilibrada (5:3:2:2)'],['common','Priorizar comuns'],['science','Priorizar Ciências'],['languages','Priorizar linguagens']].map(([v,t])=>opt(v,t,p?.mode||'balanced')).join('')+'</select><button class="primary" data-a="edPlannerBuild">Gerar encomenda</button><p class="note">Até dois itens por competência no lote; apenas recortes aceitos; vagas sem suporte ficam pendentes.</p>'+(plannerError?'<p class="note">'+esc(plannerError)+'</p>':'')+'</section>';
   const summary='<section class="card"><h2>Inventário editorial</h2><p>'+a.entries.filter(e=>e.active>0).length+'/'+a.entries.length+' competências com questão ativa · '+a.entries.filter(e=>e.sources.length).length+' com recorte aceito</p>'+a.totals.map(x=>'<article class="ed-record"><strong>'+esc(labels[x.track])+'</strong><p>'+x.active+' ativos · '+x.draft+' rascunhos · '+(x.inactive+x.held_draft)+' retidos · meta '+x.target+'</p><p>Recortes: '+x.documented+'/'+x.competencies+' competências</p></article>').join('')+'</section>';
   const result=p?'<section class="card ed-review"><h2>'+p.slots.length+'/'+p.size+' vagas com suporte documental</h2>'+ACPlanner.TRACKS.map(t=>'<p>'+esc(labels[t])+': '+p.allocated[t]+'/'+p.requested[t]+'</p>').join('')+(p.unfilled.length?'<p class="note">Vagas não preenchidas: '+p.unfilled.reduce((n,x)=>n+x.unfilled,0)+'. Não realocadas automaticamente.</p>':'')+'<details><summary>Slots e evidências selecionados</summary>'+p.slots.map(s=>'<article class="ed-record"><strong>'+esc(s.id)+' · '+esc(s.competency)+'</strong><small>Nível '+s.difficulty+' · '+esc(s.cognitive)+' · '+esc(s.variant)+'</small><p>'+esc(s.source.citation)+'</p><small>'+s.avoidFamilies.length+' famílias conhecidas ou propostas a distinguir</small></article>').join('')+'</details>'+(p.slots.length?'<label for="edPlanOrder">Encomenda pronta para IA externa</label><textarea id="edPlanOrder" readonly rows="12">'+esc(ACPlanner.order(p))+'</textarea><button class="primary" data-a="edPlannerCopy">Copiar encomenda</button><p class="note">Reabra fontes e valide o retorno antes de importar. A encomenda não reserva IDs e não constitui aprovação.</p>':'<p>Não há encomenda válida para este recorte.</p>')+'</section>':'';
   const gaps='<section class="card"><h2>Fila documental</h2><p>'+a.entries.filter(e=>!e.sources.length).length+' competências sem recorte utilizável no catálogo vigente.</p><details><summary>Ver todas as lacunas</summary>'+a.entries.filter(e=>!e.sources.length).map(e=>'<article class="ed-record"><strong>'+esc(e.competency)+'</strong><small>'+esc(labels[e.track])+' · '+e.active+' ativos · '+e.draft+' rascunhos · prioridade '+e.priority+'</small></article>').join('')+'</details><details><summary>Mapa completo de competências</summary>'+a.entries.map(e=>'<article class="ed-record"><strong>'+esc(e.competency)+'</strong><small>'+esc(labels[e.track])+' · '+e.active+' ativos · '+e.draft+' rascunhos · meta '+e.target+' · '+e.sources.length+' recortes · '+e.knownFamilies.length+' famílias conhecidas/propostas</small></article>').join('')+'</details></section>';
   return top+controls+summary+result+gaps;
  }


  function researchBack(){research=null;researchError='';library=null;libraryError='';releases=null;releaseError='';seq++}
  async function researchLoad(fetcher=fetch){
   if(!access()||state.role!=='admin')return {ok:false,note:'Acesso administrativo não confirmado.'};
   plannerBack();prepared=null;station=null;detail=null;desk=null;deskDetail=null;const who=identity(),t=++seq;
   try{
    const r=await client.rpc('ac_editorial_planner_v137');if(!same(t,who))return {ok:false,stale:true};
    if(r.error){if(r.error.code==='42501'){await load();return {ok:false,redraw:true,note:'Autorização revogada.'}}throw Error('Inventário indisponível.')}
    const a=ACPlanner.analyze(r.data),paths=['source-coverage-v2.json','source-register-v2.json','bibliography-backlog-v2.json'];
    const library=await Promise.all(paths.map(async p=>{const res=await fetcher('content/editorial/'+p+'?v=0137',{cache:'no-store',credentials:'same-origin'});if(!res.ok)throw Error('Biblioteca indisponível.');return res.json()}));
    if(!same(t,who))return {ok:false,stale:true};
    const rows=ACDocResearch.queue(a,...library);
    research={rows,revision:a.catalog_revision,asOf:a.as_of,track:'all',stage:'lacuna',limit:8,tasks:ACDocResearch.select(rows),triage:null,raw:''};return {ok:true,note:'Fila documental atualizada.'};
   }catch(e){if(!same(t,who))return {ok:false,stale:true};researchError=String(e.message||e).slice(0,200);return {ok:false,redraw:true,note:researchError}}
  }
  function researchBuild(track,stage,limit){
   if(!research||!access()||state.role!=='admin')return {ok:false,note:'Consulta não confirmada.'};
   try{const tasks=ACDocResearch.select(research.rows,{track,stage,limit:Number(limit)});Object.assign(research,{track,stage,limit:Number(limit),tasks,triage:null,raw:''});researchError='';return {ok:true,note:'Encomenda documental preparada; nenhuma fonte aceita.'}}catch(e){return {ok:false,note:String(e.message||e)}}
  }
  function researchIntake(raw){
   if(!research||!access()||state.role!=='admin')return {ok:false,note:'Consulta não confirmada.'};
   research.triage=null;research.raw=typeof raw==='string'&&raw.length<=262144?raw:'';
   try{research.triage=ACDocResearch.intake(raw,research.tasks,research.revision);researchError='';return {ok:true,note:'Triagem estrutural concluída. Candidatos ainda não verificados.'}}catch(e){researchError=String(e.message||e);return {ok:false,note:researchError}}
  }
  function researchPanel(){
   const r=research,top='<section class="card"><div class="eyebrow">EXPANSÃO DOCUMENTAL</div><h2>Central de pesquisa</h2><button class="secondary" data-a="edResearchBack">Voltar à Central</button><button class="secondary" data-a="edResearch">Reconsultar acervo</button><p>Pesquisa e triagem não liberam recortes para produção. Aceitação exige revisão documental e migração explícita do catálogo.</p></section>';
   if(!r)return top+'<section class="card"><p>'+esc(researchError||'Consulta indisponível.')+'</p></section>';
   const opt=(v,t,c)=>'<option value="'+esc(v)+'"'+(v===c?' selected':'')+'>'+esc(t)+'</option>',gap=r.rows.filter(x=>x.stage==='lacuna').length;
   const summary='<section class="card"><h2>Cobertura documental</h2><div class="ed-metric"><strong>'+gap+'/'+r.rows.length+'</strong><span>competências sem recorte</span></div><p class="note">Inventário '+esc(r.asOf)+' · prioridade heurística: fonte, itens, prioridade histórica, déficit e atenção normativa.</p>'+Object.entries(labels).map(([k,v])=>{const all=r.rows.filter(x=>x.track===k);return '<article class="ed-record"><strong>'+esc(v)+'</strong><p>'+all.filter(x=>x.stage==='lacuna').length+' lacunas / '+all.length+' competências</p></article>'}).join('')+'</section>';
   const controls='<section class="card ed-review"><h2>Configurar pesquisa</h2><label for="edResearchTrack">Trilha</label><select id="edResearchTrack">'+opt('all','Todas',r.track)+Object.entries(labels).map(([k,v])=>opt(k,v,r.track)).join('')+'</select><label for="edResearchStage">Escopo</label><select id="edResearchStage">'+[['lacuna','Sem recorte aceito'],['expansao','Ampliar recortes existentes'],['all','Todas as competências']].map(([k,v])=>opt(k,v,r.stage)).join('')+'</select><label for="edResearchLimit">Competências (1–12)</label><input id="edResearchLimit" type="number" min="1" max="12" step="1" value="'+r.limit+'"><button class="primary" data-a="edResearchBuild">Gerar pesquisa</button></section>';
   const tasks='<section class="card ed-review"><h2>Encomenda · '+r.tasks.length+' competências</h2>'+r.tasks.map(x=>'<article class="ed-record"><strong>'+esc(labels[x.track])+' · '+esc(x.competency)+'</strong><small>Prioridade '+x.score+' · déficit '+x.deficit+' · '+(x.legal?'atenção normativa':'pesquisa de conteúdo')+'</small><details><summary>Pistas bibliográficas (não validadas para este recorte)</summary>'+x.leads.map(l=>'<p><strong>'+esc(l.title)+'</strong> · '+esc(l.status)+' — '+esc(l.gap)+'</p>').join('')+(x.authors.length?'<p>Autores históricos a confirmar: '+esc(x.authors.join(', '))+'</p>':'')+(!x.leads.length&&!x.authors.length?'<p>Localizar fonte primária específica.</p>':'')+'</details></article>').join('')+(r.tasks.length?'<label for="edResearchOrder">Prompt de pesquisa documental</label><textarea id="edResearchOrder" readonly rows="14">'+esc(ACDocResearch.order(r.tasks,r.revision))+'</textarea><button class="primary" data-a="edResearchCopy">Copiar encomenda de pesquisa</button>':'<p>Nenhuma competência neste filtro.</p>')+'</section>';
   const triage='<section class="card ed-review"><h2>Triagem de retorno</h2><p>Importação local de candidatos; não altera biblioteca, banco ou aprovação.</p><label for="edResearchRaw">JSON retornado pela pesquisa</label><textarea id="edResearchRaw" rows="8" maxlength="262144">'+esc(r.raw)+'</textarea><button class="primary" data-a="edResearchIntake">Conferir estrutura</button>'+(researchError?'<p class="note">'+esc(researchError)+'</p>':'')+(r.triage?'<p>'+r.triage.candidates.length+' candidatos · '+r.triage.unanswered.length+' tarefas sem retorno · '+r.triage.candidates.filter(c=>c.access==='pendente').length+' acessos pendentes.</p>'+r.triage.candidates.map(c=>'<article class="ed-record"><strong>'+esc(c.title)+'</strong><p>'+esc(c.issuer)+' · '+esc(c.edition)+' · '+esc(c.access)+'</p><p>'+esc(c.url)+'</p><p>'+esc(c.locator||'Sem localizador')+' · '+esc(c.claim||'Sem afirmação')+'</p><small>'+esc(c.limitations)+'</small></article>').join('')+'<label for="edResearchExport">Retorno de triagem para revisão humana</label><textarea id="edResearchExport" readonly rows="10">'+esc(JSON.stringify(r.triage,null,2))+'</textarea><button class="secondary" data-a="edResearchExportCopy">Copiar candidatos para revisão</button><button class="primary" data-a="edLibrarySave">Salvar candidatos privados</button>':'')+'</section>';
   return top+summary+controls+tasks+triage;
  }


  function libraryBack(){library=null;libraryError='';releases=null;releaseError='';seq++}
  async function libraryLoad(){
   if(!access()||state.role!=='admin')return {ok:false,note:'Acesso administrativo não confirmado.'};
   const who=identity(),t=++seq;prepared=null;station=null;detail=null;desk=null;deskDetail=null;plannerSnapshot=null;plannerPlan=null;plannerError='';research=null;researchError='';library=null;libraryError='';releases=null;releaseError='';
   try{const r=await client.rpc('ac_editorial_library_v136',{op:'list',payload:{}});if(!same(t,who))return {ok:false,stale:true};
    if(r.error?.code==='42501'){await load();return {ok:false,note:'Autorização revogada.'}}
    if(r.error||!(/^[a-f0-9]{40}$/.test(r.data?.catalog_revision))||!Array.isArray(r.data.items)||!Array.isArray(r.data.manifests)||!Number.isInteger(r.data.total))throw Error('Biblioteca indisponível.');
    library={data:r.data,selected:null,manifest:null};return {ok:true,note:'Biblioteca atualizada.'};
   }catch(e){if(!same(t,who))return {ok:false,stale:true};libraryError=String(e.message||e).slice(0,200);return {ok:false,note:libraryError}}
  }
  async function librarySave(confirmed){
   if(!access()||state.role!=='admin'||confirmed!==true||!research?.triage?.candidates?.length)return {ok:false,note:'Triagem e confirmação explícita são obrigatórias.'};
   const who=identity(),t=++seq,candidates=research.triage.candidates;
   try{const r=await client.rpc('ac_editorial_library_v136',{op:'save',payload:{schema:'ac-document-candidates-v1',catalog_revision:research.revision,candidates}});if(!same(t,who))return {ok:false,stale:true};
    if(r.error?.code==='42501'){await load();return {ok:false,note:'Autorização revogada.'}}
    if(r.error||!Number.isInteger(r.data?.saved)||!Number.isInteger(r.data?.duplicates)||r.data.saved+r.data.duplicates!==candidates.length)throw Error('Gravação não confirmada. Consulte a biblioteca antes de repetir.');
    research.triage=null;research.raw='';return {ok:true,note:r.data.saved+' candidatos privados salvos · '+r.data.duplicates+' duplicados ignorados. Nenhuma fonte aceita.'};
   }catch(e){if(!same(t,who))return {ok:false,stale:true};return {ok:false,note:String(e.message||e).slice(0,200)}}
  }
  function librarySelect(id){
   if(!library||!access()||state.role!=='admin')return false;
   const item=library.data.items.find(i=>i.id===id);library.selected=item||null;library.manifest=null;return !!item;
  }
  async function libraryReview({confirmed,decision,notes,source_reopened,normative_rechecked,conflicts_checked}={}){
   const item=library?.selected;
   if(!access()||state.role!=='admin'||!item||confirmed!==true||!['recommend','hold','reject'].includes(decision)||typeof notes!=='string'||notes.trim().length<20||notes.length>2000)return {ok:false,note:'Selecione decisão, justificativa e confirmação humana explícita.'};
   if(decision==='recommend'&&(item.candidate.access!=='lido'||source_reopened!==true||(item.candidate.normative!=='nao_aplicavel'||item.track==='comum'&&['LDB','ECA','BNCC','Educação inclusiva','Direitos humanos e diversidade','EJA','Bases legais da SME'].includes(item.competency))&&normative_rechecked!==true||item.conflicts>0&&conflicts_checked!==true))return {ok:false,note:'Reabra a fonte, confira vigência e conflitos quando aplicável.'};
   const who=identity(),t=++seq;
   try{const r=await client.rpc('ac_editorial_library_v136',{op:'review',payload:{id:item.id,token:item.token,confirmed,decision,notes,source_reopened:source_reopened===true,normative_rechecked:normative_rechecked===true,conflicts_checked:conflicts_checked===true}});if(!same(t,who))return {ok:false,stale:true};
    if(r.error?.code==='42501'){await load();return {ok:false,note:'Autorização revogada.'}}
    if(r.error||r.data?.ok!==true)throw Error('Parecer não confirmado. Reconsulte antes de repetir.');
    await libraryLoad();return {ok:true,note:'Parecer registrado. Nenhum recorte liberado.'};
   }catch(e){if(!same(t,who))return {ok:false,stale:true};return {ok:false,note:String(e.message||e).slice(0,200)}}
  }
  async function libraryStage(ids,confirmed){
   if(!library||!access()||state.role!=='admin'||confirmed!==true||!Array.isArray(ids)||ids.length<1||ids.length>36||new Set(ids).size!==ids.length)return {ok:false,note:'Selecione 1–36 candidatos e confirme a proposta.'};
   const items=ids.map(id=>library.data.items.find(i=>i.id===id));
   if(items.some(i=>!i||i.state!=='recommend'||i.conflicts!==0))return {ok:false,note:'Somente recomendações atuais e sem conflitos podem compor a proposta.'};
   const who=identity(),t=++seq;
   try{const r=await client.rpc('ac_editorial_library_v136',{op:'stage',payload:{confirmed:true,items:items.map(i=>({id:i.id,token:i.token}))}});if(!same(t,who))return {ok:false,stale:true};
    if(r.error?.code==='42501'){await load();return {ok:false,note:'Autorização revogada.'}}
    if(r.error||r.data?.status!=='staged_not_active'||!r.data.id)throw Error('Proposta não confirmada. Reconsulte a biblioteca.');
    const id=r.data.id;const updated=await libraryLoad();if(!updated.ok)return updated;return await libraryManifest(id);
   }catch(e){if(!same(t,who))return {ok:false,stale:true};return {ok:false,note:String(e.message||e).slice(0,200)}}
  }
  async function libraryManifest(id){
   if(!library||!access()||state.role!=='admin'||!library.data.manifests.some(m=>m.id===id))return {ok:false,note:'Proposta indisponível.'};
   const who=identity(),t=++seq;library.manifest=null;
   try{const r=await client.rpc('ac_editorial_library_v136',{op:'manifest',payload:{id}});if(!same(t,who))return {ok:false,stale:true};
    if(r.error?.code==='42501'){await load();return {ok:false,note:'Autorização revogada.'}}
    if(r.error||r.data?.status!=='staged_not_active'||!Number.isInteger(r.data.stale_items)||!r.data.snapshot)throw Error('Proposta não confirmada.');
    library.manifest=r.data;library.selected=null;return {ok:true,note:'Proposta carregada; não está ativa.'};
   }catch(e){if(!same(t,who))return {ok:false,stale:true};return {ok:false,note:String(e.message||e).slice(0,200)}}
  }
  function libraryPanel(){
   const l=library,top='<section class="card"><div class="eyebrow">BIBLIOTECA EDITORIAL VIVA</div><h2>Candidatos, conferência e versões propostas</h2><button class="secondary" data-a="edLibraryBack">Voltar à Central</button><button class="secondary" data-a="edLibrary">Atualizar biblioteca</button><p>Somente administração. Nada desta área entra automaticamente no catálogo ativo.</p></section>';
   if(!l)return top+'<section class="card"><p>'+esc(libraryError||'Consulta indisponível.')+'</p></section>';
   const stateLabels={pending:'Aguardando conferência',recommend:'Recomendado para proposta',hold:'Em espera',reject:'Rejeitado',stale:'Revalidação necessária'};
   const items=l.data.items;const overview='<section class="card"><h2>Inventário de candidatos</h2><div class="ed-metric"><strong>'+l.data.total+'</strong><span>registros privados</span></div><p>'+Object.entries(stateLabels).map(([k,v])=>esc(v)+': '+items.filter(i=>i.state===k).length).join(' · ')+'</p>'+(l.data.total>items.length?'<p class="note">Exibindo os 200 mais recentes; contagens por estado referem-se à lista.</p>':'')+'</section>';
   const list='<section class="card ed-review"><h2>Fila de conferência</h2>'+items.map(i=>'<article class="ed-record"><strong>'+esc(i.candidate.title)+'</strong><small>'+esc(labels[i.track]||i.track)+' · '+esc(i.competency)+' · '+esc(stateLabels[i.state]||i.state)+'</small><p>'+i.conflicts+' possíveis conflitos · '+i.existing_source+' recortes já associados à mesma URL</p><button class="secondary" data-a="edLibraryOpen" data-v="'+esc(i.id)+'">Conferir candidato</button>'+(i.state==='recommend'&&i.conflicts===0?'<label><input type="checkbox" data-doc-stage value="'+esc(i.id)+'"> Incluir na proposta de versão</label>':'')+'</article>').join('')+(!items.length?'<p>Nenhum candidato salvo. Use a central de pesquisa documental.</p>':'')+'<button class="primary" data-a="edLibraryStage">Preparar versão proposta</button></section>';
   const i=l.selected,c=i?.candidate;
   const detail=i?'<section class="card ed-review"><h2>Conferência humana</h2><p><strong>'+esc(c.title)+'</strong> · '+esc(c.issuer)+' · '+esc(c.edition)+'</p><p>URL: '+esc(c.url)+'</p><p>Localizador: '+esc(c.locator||'Não informado')+'</p><p>Afirmação reportada: '+esc(c.claim||'Não informado')+'</p><p>Limites: '+esc(c.limitations)+'</p><p>Leitura reportada: '+esc(c.access)+' · '+esc(c.checked_at||'Sem data')+' · normativa: '+esc(c.normative)+'</p><p>Último parecer: '+esc(i.review?.decision||'Nenhum')+' · '+esc(i.review?.reviewed_at||'')+' · validade até '+esc(i.review?.valid_until||'—')+'</p><p>'+esc(i.review?.notes||'')+'</p><label for="edDocDecision">Decisão</label><select id="edDocDecision"><option value="">Selecione</option><option value="recommend">Recomendar para versão proposta</option><option value="hold">Manter em espera</option><option value="reject">Rejeitar</option></select><label for="edDocNotes">Justificativa (20–2000 caracteres)</label><textarea id="edDocNotes" rows="5" maxlength="2000"></textarea><label><input type="checkbox" id="edDocSource"> Reabri e conferi o recorte original</label><label><input type="checkbox" id="edDocNorm"> Conferi vigência e aplicabilidade normativa</label><label><input type="checkbox" id="edDocConflict"> Examinei possíveis conflitos e duplicidades</label><label><input type="checkbox" id="edDocHuman"> Confirmo que esta é minha decisão humana</label><button class="primary" data-a="edLibraryReview">Registrar parecer</button><p class="note">A recomendação expira em 30 dias para normas ou 180 dias para outras fontes. Acesso pendente não pode ser recomendado. Conflitos precisam ser resolvidos antes de preparar versão.</p></section>':'';
   const manifests='<section class="card"><h2>Versões propostas (não ativas)</h2>'+l.data.manifests.map(m=>'<article class="ed-record"><strong>'+esc(m.id)+'</strong><small>'+esc(m.created_at)+' · '+m.count+' candidatos</small><p>SHA-256: '+esc(m.digest)+'</p><button class="secondary" data-a="edLibraryManifest" data-v="'+esc(m.id)+'">Conferir proposta</button></article>').join('')+(!l.data.manifests.length?'<p>Nenhuma proposta preparada.</p>':'')+'</section>';
   const m=l.manifest;const export0=m?'<section class="card ed-review"><h2>Manifesto de revisão</h2><p>'+m.stale_items+' candidatos desatualizados ou divergentes. '+(m.stale_items?'Não utilizar para migração.':'Ainda requer migração coordenada e validação.')+'</p><label for="edDocManifest">Manifesto privado</label><textarea id="edDocManifest" readonly rows="14">'+esc(JSON.stringify(m.snapshot,null,2))+'</textarea><button class="secondary" data-a="edLibraryCopy">Copiar manifesto privado</button></section>':'';
   return top+overview+detail+list+manifests+export0;
  }


  function releaseBack(){releases=null;releaseError='';seq++}
  async function releaseLoad(){
   if(!access()||state.role!=='admin')return {ok:false,note:'Acesso administrativo não confirmado.'};
   const who=identity(),t=++seq;prepared=null;station=null;detail=null;desk=null;deskDetail=null;plannerSnapshot=null;plannerPlan=null;plannerError='';research=null;researchError='';library=null;libraryError='';releases=null;releaseError='';
   try{const r=await client.rpc('ac_editorial_release_v137',{op:'list',payload:{}});if(!same(t,who))return {ok:false,stale:true};
    if(r.error?.code==='42501'){await load();return {ok:false,note:'Autorização revogada.'}}
    if(r.error||r.data?.protocol!==1||!(/^[a-f0-9]{40}$/.test(r.data?.active_revision))||!Array.isArray(r.data.releases)||!Array.isArray(r.data.manifests)||!Number.isInteger(r.data.available_associations))throw Error('Gerenciador indisponível.');
    releases={data:r.data,preview:null};return {ok:true,note:'Histórico de releases carregado.'};
   }catch(e){if(!same(t,who))return {ok:false,stale:true};releaseError=String(e.message||e).slice(0,200);return {ok:false,note:releaseError}}
  }
  async function releasePreview(id){
   if(!releases||!access()||state.role!=='admin'||!releases.data.manifests.some(m=>m.id===id))return {ok:false,note:'Proposta indisponível.'};
   const who=identity(),t=++seq;releases.preview=null;
   try{const r=await client.rpc('ac_editorial_release_v137',{op:'preview',payload:{manifest_id:id}});if(!same(t,who))return {ok:false,stale:true};
    if(r.error?.code==='42501'){await load();return {ok:false,note:'Autorização revogada.'}}
    const p=r.data;if(r.error||p?.manifest_id!==id||p.parent_revision!==releases.data.active_revision||!(/^[a-f0-9]{64}$/.test(p.digest))||p.revision!==p.digest.slice(0,40)||!Array.isArray(p.additions)||!Array.isArray(p.blockers)||typeof p.ready!=='boolean'||p.ready!==(p.blockers.length===0&&p.additions.length>0))throw Error('Prévia incompatível. Reconsulte a revisão ativa.');
    releases.preview=p;releaseError='';return {ok:true,note:p.ready?'Prévia compatível; ainda não ativada.':'Prévia bloqueada; revise pendências.'};
   }catch(e){if(!same(t,who))return {ok:false,stale:true};releaseError=String(e.message||e).slice(0,200);return {ok:false,note:releaseError}}
  }
  async function releaseActivate(confirmed){
   const p=releases?.preview;
   if(!access()||state.role!=='admin'||confirmed!==true||!p?.ready||p.blockers.length||!p.additions.length||p.parent_revision!==releases.data.active_revision)return {ok:false,note:'Prévia válida e confirmação humana obrigatórias.'};
   const who=identity(),t=++seq;releases.preview=null;
   try{const r=await client.rpc('ac_editorial_release_v137',{op:'activate',payload:{manifest_id:p.manifest_id,parent_revision:p.parent_revision,digest:p.digest,protocol:1,confirmed:true}});if(!same(t,who))return {ok:false,stale:true};
    if(r.error?.code==='42501'){await load();return {ok:false,note:'Autorização revogada.'}}
    if(r.error||r.data?.activated!==true||r.data.revision!==p.revision)throw Error('Ativação não confirmada. Reconsulte o histórico antes de repetir.');
    const refreshed=await releaseLoad();if(!refreshed.ok)return refreshed;return {ok:true,note:'Nova revisão documental ativa. Questões anteriores preservadas.'};
   }catch(e){if(!same(t,who))return {ok:false,stale:true};releaseError=String(e.message||e).slice(0,200);return {ok:false,note:releaseError}}
  }
  function releasePanel(){
   const top='<section class="card"><div class="eyebrow">RELEASES DOCUMENTAIS</div><h2>Gerenciador de revisões</h2><button class="secondary" data-a="edReleaseBack">Voltar à Central</button><button class="secondary" data-a="edRelease">Atualizar histórico</button><p>Ativação aditiva, com nova revisão. Nenhuma questão é publicada ou alterada. A versão anterior permanece disponível para rastreabilidade.</p></section>';
   if(!releases)return top+'<section class="card"><p>'+esc(releaseError||'Consulta indisponível.')+'</p></section>';
   const d=releases.data,p=releases.preview;
   const hist='<section class="card"><h2>Revisão ativa</h2><p>'+esc(d.active_revision)+'</p><div class="ed-metric"><strong>'+d.available_associations+'</strong><span>associações disponíveis para novas encomendas</span></div><details><summary>Histórico de revisões</summary>'+d.releases.map(x=>'<article class="ed-record"><strong>'+esc(x.revision)+'</strong><p>'+esc(x.created_at)+' · '+(x.revision===d.active_revision?'Ativa':'Histórica')+'</p><small>Pai: '+esc(x.parent_revision||'Catálogo inicial')+'</small></article>').join('')+'</details></section>';
   const proposals='<section class="card"><h2>Manifestos documentais</h2>'+d.manifests.map(m=>'<article class="ed-record"><strong>'+esc(m.id)+'</strong><small>'+m.count+' candidatos · '+esc(m.created_at)+'</small><p>Revisão-pai: '+esc(m.parent_revision)+'</p><button class="secondary" data-a="edReleasePreview" data-v="'+esc(m.id)+'">Conferir prévia de release</button></article>').join('')+(!d.manifests.length?'<p>Nenhum manifesto disponível. Prepare uma versão na Biblioteca Editorial Viva.</p>':'')+'</section>';
   const preview=p?'<section class="card ed-review"><h2>'+(p.ready?'Prévia pronta para decisão humana':'Prévia bloqueada')+'</h2><p>Nova revisão: '+esc(p.revision)+'</p><p>'+p.retained_associations+' associações preservadas · '+p.additions.length+' novas associações</p>'+p.blockers.map(b=>'<p class="note">'+esc(b)+'</p>').join('')+p.additions.map(a=>'<article class="ed-record"><strong>'+esc(a.competency)+' · '+esc(a.ref)+'</strong><p>'+esc(a.citation)+'</p><p>'+esc(a.claim)+'</p><small>Recomendação válida até '+esc(a.valid_until)+'</small></article>').join('')+(p.ready?'<label><input type="checkbox" id="edReleaseConfirm"> Confirmo a ativação desta revisão documental, após conferência humana.</label><button class="primary" data-a="edReleaseActivate">Ativar revisão documental</button><p class="note">A ativação não aprova questões, não substitui pareceres e não publica conteúdo pedagógico.</p>':'')+'</section>':'';
   return top+hist+proposals+preview+(releaseError?'<section class="card"><p>'+esc(releaseError)+'</p></section>':'');
  }

  const access=()=>ready&&state.role!=='none';
  function entry(){return access()?'<section class="card ed-entry"><div class="eyebrow">CONTENT FACTORY</div><h2>Central Editorial</h2><p>Ambiente privado · '+(state.role==='admin'?'Administração':'Revisão')+'</p><button class="primary" data-a="edOpen">Abrir Central Editorial</button></section>':error?'<section class="card"><p>Não foi possível consultar a autorização editorial.</p><button class="secondary" data-a="edAccess">Verificar acesso editorial</button></section>':''}
  function render(){
   const head='<section class="card ed-hero"><div class="eyebrow">CONTENT FACTORY · 0.13.7</div><h1>Central Editorial</h1><p>Ambiente de produção separado da jornada de estudos.</p><button class="secondary" data-a="edRefresh">Atualizar autorização e dados</button><button class="secondary" data-a="tab" data-v="journey">Voltar à jornada</button></section>';
   if(!access())return head+'<section class="card"><h2>Acesso não confirmado</h2><p>Atualize ou retorne à jornada. Nenhum dado editorial é exibido.</p></section>';
   if((releases||releaseError)&&state.role==='admin')return head+releasePanel();
   if((library||libraryError)&&state.role==='admin')return head+libraryPanel();
   if((research||researchError)&&state.role==='admin')return head+researchPanel();
   if((plannerSnapshot||plannerError)&&state.role==='admin')return head+plannerPanel();
   if(desk&&state.role==='admin')return head+deskPanel();
   if(station)return head+stationPanel();
   if(state.role==='reviewer')return head+'<section class="card"><div class="eyebrow">REVISÃO</div><h2>Meu escopo autorizado</h2><p>'+state.tracks.map(t=>esc(labels[t])).join(' · ')+'</p><p class="note">Abra sua fila para resolver as questões atribuídas.</p><button class="primary" data-a="edStation">Abrir estação de revisão</button></section>';
   return head+'<section class="card"><div class="eyebrow">ADMINISTRAÇÃO</div><h2>Planejamento de lotes</h2><button class="secondary" data-a="edRelease">Abrir gerenciador de releases documentais</button><button class="secondary" data-a="edLibrary">Abrir biblioteca editorial viva</button><button class="secondary" data-a="edResearch">Abrir central de pesquisa documental</button><button class="primary" data-a="edPlanner">Abrir planejador inteligente</button><button class="secondary" data-a="edDesk">Abrir mesa de publicação</button><button class="primary" data-a="edStation">Abrir estação de revisão</button><div class="ed-metric"><strong>'+state.batch_count+'</strong><span>lotes registrados</span></div><label for="edCode">Código do lote</label><input id="edCode" maxlength="9" placeholder="CF-001" autocomplete="off"><label for="edTitle">Título</label><input id="edTitle" maxlength="100" placeholder="Lote experimental" autocomplete="off"><button class="primary" data-a="edCreate">Criar lote vazio</button><p class="note">Crie um lote vazio para começar. A publicação exige pareceres válidos e autorização na mesa.</p></section>'+importPanel()+'<section class="card"><h2>Lotes recentes</h2>'+
   (state.batches.length?state.batches.map(b=>'<article class="ed-record"><strong>'+esc(b.id)+' · '+esc(b.title)+'</strong><small>'+esc(states[b.status]||b.status)+'</small></article>').join(''):'<p>Nenhum lote registrado.</p>')+
   '</section><section class="card"><h2>Auditoria recente</h2>'+(state.events.length?state.events.map(e=>'<article class="ed-record"><strong>'+esc(events[e.event_type]||e.event_type)+(e.batch_id?' · '+esc(e.batch_id):'')+(Number.isInteger(e.item_count)?' · '+e.item_count+' itens':'')+'</strong><small>'+esc(e.created_at)+'</small></article>').join(''):'<p>Nenhum evento registrado.</p>')+'</section><section class="card"><h2>Próximas etapas</h2><p>A central documental organiza pesquisa e triagem; a biblioteca aceita permanece versionada.</p></section>';
  }
  return Object.freeze({load,reset,add,access,entry,render,preview,commitPreview,discard,hasPreview,stationList,stationOpen,stationAct,stationBack,deskList,deskOpen,deskAct,deskBack,plannerLoad,plannerBuild,plannerBack,researchLoad,researchBack,researchBuild,researchIntake,libraryLoad,libraryBack,librarySelect,librarySave,libraryReview,libraryStage,libraryManifest,releaseLoad,releaseBack,releasePreview,releaseActivate});
 }
 return Object.freeze({create});
})();
