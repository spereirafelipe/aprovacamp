'use strict';
const ACEditorial=(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const labels={comum:'Conhecimentos comuns',ciencias:'Ciências',portugues:'Português',ingles:'Inglês'};
 const events={role_granted:'Autorização concedida',role_changed:'Autorização modificada',role_removed:'Autorização removida',batch_created:'Lote de planejamento criado',batch_imported:'Lote importado como rascunho'};
 const states={planning:'Planejamento',imported:'Importado',reviewing:'Em revisão',closed:'Encerrado'};
 function create({client,identity}){
  let seq=0,state={role:'none'},ready=false,error=false,prepared=null,station=null,detail=null,desk=null,deskDetail=null,planner=null;
  function reset(){prepared=null;station=null;detail=null;desk=null;deskDetail=null;planner=null;seq++;state={role:'none'};ready=false;error=false}
  function same(t,id){const now=identity();return t===seq&&!!id.uid&&now.uid===id.uid&&now.epoch===id.epoch}
  async function load(){
   const id=identity(),t=++seq;prepared=null;station=null;detail=null;desk=null;deskDetail=null;planner=null;state={role:'none'};ready=false;error=false;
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

  function discard(){prepared=null;station=null;detail=null;desk=null;deskDetail=null;planner=null;seq++;}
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
  function stationBack(){station=null;detail=null;desk=null;deskDetail=null;planner=null;seq++}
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
  function deskBack(){desk=null;deskDetail=null;planner=null;seq++}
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


  async function plannerOpen(fetcher=fetch){
   if(!access()||state.role!=='admin')return {ok:false,note:'Acesso administrativo não confirmado.'};
   const who=identity(),t=++seq;prepared=null;station=null;detail=null;desk=null;deskDetail=null;planner=null;
   try{
    const paths=['content/matrix-v1.json','content/editorial/source-coverage-v2.json','content/editorial/source-register-v2.json','content/editorial/bibliography-backlog-v2.json'];
    const data=await Promise.all(paths.map(async p=>{const r=await fetcher(p+'?v=0134',{cache:'no-store',credentials:'same-origin'});if(!r.ok)throw Error('library');return r.json()}));
    if(!same(t,who))return {ok:false,stale:true};
    planner={rows:ACPlanner.model(...data),result:null,raw:'',batch:'',quota:{comum:8,ciencias:6,portugues:4,ingles:4}};return {ok:true,note:'Biblioteca carregada. Importe inventário mínimo para planejar.'};
   }catch{if(!same(t,who))return {ok:false,stale:true};return {ok:false,note:'Biblioteca indisponível ou inconsistente. Nenhuma encomenda criada.'}}
  }
  function plannerBack(){planner=null;seq++}
  function plannerGenerate({raw,batch,quota}={}){
   if(!planner||!access()||state.role!=='admin')return {ok:false,note:'Planejador indisponível.'};
   planner.result=null;
   try{
    if(!state.batches.some(b=>b.id===batch&&b.status==='planning'))throw Error('Selecione lote existente em planejamento.');
    const inv=ACPlanner.inventory(raw);planner.result=ACPlanner.plan(planner.rows,inv,batch,quota);planner.raw=raw;planner.batch=batch;planner.quota=quota;
    return {ok:true,note:'Encomendas locais geradas. Nenhuma questão criada ou publicada.'};
   }catch(e){return {ok:false,note:String(e.message||'Dados inválidos')}}
  }
  function plannerPanel(){
   const p=planner,r=p.result;const batches=state.batches.filter(b=>b.status==='planning');
   const top='<section class="card ed-review"><div class="eyebrow">PLANEJADOR INTELIGENTE</div><h2>Content Factory · planejamento privado</h2><button class="secondary" data-a="edPlannerBack">Voltar à Central</button><p>'+p.rows.length+' competências · '+p.rows.filter(x=>x.evidence.length).length+' com recorte utilizável · '+p.rows.filter(x=>!x.evidence.length).length+' lacunas operacionais.</p><p class="note">Metas pré-edital, não pesos oficiais. Fonte mapeada não significa cobertura integral. Inventário mínimo exportado pelo administrador; não são enviados dados a IA.</p><label for="edPlanBatch">Lote em planejamento</label><select id="edPlanBatch">'+batches.map(b=>'<option value="'+esc(b.id)+'"'+(b.id===p.batch?' selected':'')+'>'+esc(b.id)+' · '+esc(b.title)+'</option>').join('')+'</select><label for="edPlanRaw">Inventário mínimo JSON (as_of, items)</label><textarea id="edPlanRaw" rows="5" maxlength="1048576" placeholder="Cole o inventário de metadados, sem questões ou gabaritos">'+esc(p.raw)+'</textarea><fieldset><legend>Quantidade por trilha (total de 1 a 40)</legend>'+Object.keys(labels).map(k=>'<label for="edPlan-'+k+'">'+esc(labels[k])+'</label><input id="edPlan-'+k+'" type="number" min="0" max="40" step="1" value="'+esc(p.quota[k])+'">').join('')+'</fieldset><button class="primary" data-a="edPlannerGenerate"'+(!batches.length?' disabled':'')+'>Gerar encomendas de IA</button></section>';
   const gapRows=(r?r.gaps:p.rows.filter(x=>!x.evidence.length)).map(x=>'<div class="ed-review-record"><strong>'+esc(labels[x.track])+' · '+esc(x.competency)+'</strong><p>'+esc(x.axis)+' · prioridade '+esc(x.priority)+'</p><small>'+esc((x.bibliography||[]).flatMap(b=>b.authors||[]).join(', ')||'Localizar fonte primária e recorte específico.')+'</small></div>').join('');
   const gaps='<section class="card"><h2>Lacunas documentais</h2><details><summary>Ver competências bloqueadas para encomenda</summary>'+gapRows+'</details></section>';
   if(!r)return top+gaps;
   return top+'<section class="card"><h2>Distribuição e dificuldade</h2><p class="note">Inventário de '+esc(r.inventory_as_of)+' · '+r.unknown_inventory_ids.length+' registros não mapeados; confira antes da importação.</p>'+Object.entries(r.distribution).map(([k,d])=>'<article class="ed-review-record"><strong>'+esc(labels[k])+' · '+d.planned+'/'+d.requested+'</strong><p>Não preenchidas: '+d.unfilled+' · níveis 1–5: '+d.difficulty.join(' / ')+'</p></article>').join('')+'<details><summary>Metas e déficit por competência</summary>'+r.details.map(x=>'<div class="ed-review-record"><strong>'+esc(labels[x.track])+' · '+esc(x.competency)+'</strong><p>Meta '+x.target+' · publicados elegíveis '+x.active+' · privados '+x.draft+' · retidos '+x.retained+' · planejados '+x.planned+'</p></div>').join('')+'</details></section>'+gaps+'<section class="card ed-review"><h2>Encomendas para IA · '+r.orders.length+'</h2><p>Famílias de até três variantes cognitivas. Selecione e copie o texto para a IA de sua escolha. Nenhum serviço contratado.</p><label for="edPlanPrompt">Prompt de encomenda</label><textarea id="edPlanPrompt" readonly rows="16">'+esc(ACPlanner.prompt(r))+'</textarea><label for="edPlanJSON">Plano JSON (não é lote de questões)</label><textarea id="edPlanJSON" readonly rows="8">'+esc(JSON.stringify(r,null,2))+'</textarea></section>';
  }

  const access=()=>ready&&state.role!=='none';
  function entry(){return access()?'<section class="card ed-entry"><div class="eyebrow">CONTENT FACTORY</div><h2>Central Editorial</h2><p>Ambiente privado · '+(state.role==='admin'?'Administração':'Revisão')+'</p><button class="primary" data-a="edOpen">Abrir Central Editorial</button></section>':error?'<section class="card"><p>Não foi possível consultar a autorização editorial.</p><button class="secondary" data-a="edAccess">Verificar acesso editorial</button></section>':''}
  function render(){
   const head='<section class="card ed-hero"><div class="eyebrow">CONTENT FACTORY · 0.13.4</div><h1>Central Editorial</h1><p>Ambiente de produção separado da jornada de estudos.</p><button class="secondary" data-a="edRefresh">Atualizar autorização e dados</button><button class="secondary" data-a="tab" data-v="journey">Voltar à jornada</button></section>';
   if(!access())return head+'<section class="card"><h2>Acesso não confirmado</h2><p>Atualize ou retorne à jornada. Nenhum dado editorial é exibido.</p></section>';
   if(planner&&state.role==='admin')return head+plannerPanel();
   if(desk&&state.role==='admin')return head+deskPanel();
   if(station)return head+stationPanel();
   if(state.role==='reviewer')return head+'<section class="card"><div class="eyebrow">REVISÃO</div><h2>Meu escopo autorizado</h2><p>'+state.tracks.map(t=>esc(labels[t])).join(' · ')+'</p><p class="note">Abra sua fila para resolver as questões atribuídas.</p><button class="primary" data-a="edStation">Abrir estação de revisão</button></section>';
   return head+'<section class="card"><div class="eyebrow">ADMINISTRAÇÃO</div><h2>Planejamento de lotes</h2><button class="primary" data-a="edPlanner">Abrir planejador inteligente</button><button class="secondary" data-a="edDesk">Abrir mesa de publicação</button><button class="primary" data-a="edStation">Abrir estação de revisão</button><div class="ed-metric"><strong>'+state.batch_count+'</strong><span>lotes registrados</span></div><label for="edCode">Código do lote</label><input id="edCode" maxlength="9" placeholder="CF-001" autocomplete="off"><label for="edTitle">Título</label><input id="edTitle" maxlength="100" placeholder="Lote experimental" autocomplete="off"><button class="primary" data-a="edCreate">Criar lote vazio</button><p class="note">Crie um lote vazio para começar. A publicação exige pareceres válidos e autorização na mesa.</p></section>'+importPanel()+'<section class="card"><h2>Lotes recentes</h2>'+
   (state.batches.length?state.batches.map(b=>'<article class="ed-record"><strong>'+esc(b.id)+' · '+esc(b.title)+'</strong><small>'+esc(states[b.status]||b.status)+'</small></article>').join(''):'<p>Nenhum lote registrado.</p>')+
   '</section><section class="card"><h2>Auditoria recente</h2>'+(state.events.length?state.events.map(e=>'<article class="ed-record"><strong>'+esc(events[e.event_type]||e.event_type)+(e.batch_id?' · '+esc(e.batch_id):'')+(Number.isInteger(e.item_count)?' · '+e.item_count+' itens':'')+'</strong><small>'+esc(e.created_at)+'</small></article>').join(''):'<p>Nenhum evento registrado.</p>')+'</section><section class="card"><h2>Próximas etapas</h2><p>O planejador gera encomendas locais; a importação e a revisão humana continuam separadas.</p></section>';
  }
  return Object.freeze({load,reset,add,access,entry,render,preview,commitPreview,discard,hasPreview,stationList,stationOpen,stationAct,stationBack,deskList,deskOpen,deskAct,deskBack,plannerOpen,plannerBack,plannerGenerate});
 }
 return Object.freeze({create});
})();
