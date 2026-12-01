'use strict';
const ACGroups=(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const code=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
 function model(groups,invites,owner,selected){
  const active=groups.filter(g=>!g.closed&&(g.owner_id===owner||invites.some(i=>i.group_id===g.id&&i.user_id===owner&&i.status==='active')));
  return {active,pending:invites.filter(i=>i.user_id===owner&&i.status==='pending'&&groups.some(g=>g.id===i.group_id&&!g.closed)),selected:active.find(g=>g.id===selected)||active[0]||null};
 }
 function challenge(mission,questions){if(!mission||!Array.isArray(mission.items)||mission.items.length!==5||new Set(mission.items.map(i=>i.id)).size!==5)return null;const seq=mission.items.map(i=>questions.find(q=>q.id===i.id&&q.version===i.version&&q.track_id==='comum'&&q.study_enabled!==false&&q.published&&['vigente','nao_aplicavel'].includes(q.normative_status)));return seq.every(Boolean)?seq:null}
 function panel(s,owner,questions){
  const btn=(a,v,t,c='secondary')=>'<button type="button" class="'+c+'" data-a="sg'+a+'" data-v="'+esc(v)+'">'+esc(t)+'</button>';
  const m=model(s.groups,s.invites,owner,s.selected),g=m.selected;
  let h='<section class="card sg-hero"><svg class="sg-art" viewBox="0 0 320 130" aria-hidden="true"><path d="M30 96L160 125 290 96 160 65Z" fill="#547966"/><path d="M65 88V32l95-26 95 26v56l-95 29z" fill="#254457" stroke="#82b1b1" stroke-width="2"/><path d="M65 32l95 29 95-29M160 61v56" stroke="#91bac7" fill="none"/><path d="M86 45l52 16v32L86 77zM181 61l52-16v32l-52 16z" fill="#d6c0ff" opacity=".34"/><ellipse cx="160" cy="93" rx="53" ry="17" fill="#bf9b72"/><g fill="#d5ad81" stroke="#805c43" stroke-width="2"><circle cx="121" cy="83" r="13"/><circle cx="160" cy="69" r="13"/><circle cx="199" cy="83" r="13"/></g><path d="M153 82h14v10h-14z" fill="#f6d397"/><path d="M160 10l5 11 12 2-9 8 2 12-10-6-10 6 2-12-9-8 12-2z" fill="#f6d397"/></svg><div class="eyebrow">COOPERATIVE EXPERIENCE</div><h2>Sala de estudos</h2><p>Um espaço para estudar em grupo. Seu desempenho continua privado; você escolhe quando compartilhar a conclusão do desafio.</p>'+btn('Refresh','','Atualizar grupos')+'</section>';
  if(!s.ready)return h+'<section class="card"><p>Não foi possível carregar os grupos. Tente atualizar.</p></section>';
  h+='<section class="card"><h3>Criar grupo</h3><label for="sgTitle">Nome do grupo</label><input id="sgTitle" maxlength="60" placeholder="Ex.: Preparação 2027"><label for="sgTarget">Meta de participantes por desafio</label><select id="sgTarget"><option value="3">3 participantes</option><option value="2">2 participantes</option></select>'+btn('Create','','Criar sala','primary')+'<p class="note">A meta é fixa para esta sala. Você pode convidar mais pessoas; não há ranking.</p><label for="sgCode">Meu código de convite</label><input id="sgCode" readonly value="'+esc(owner)+'">'+btn('Copy','','Copiar meu código')+'</section>';
  if(m.pending.length)h+='<section class="card"><h3>Convites recebidos</h3>'+m.pending.map(i=>'<article class="cp-invite"><strong>'+esc(s.groups.find(g=>g.id===i.group_id)?.title)+'</strong><p class="note">Origem: '+esc(i.owner_id)+'</p>'+btn('Accept',i.group_id,'Aceitar','primary')+btn('Decline',i.group_id,'Recusar')+'</article>').join('')+'</section>';
  if(!g)return h+'<section class="card"><h3>Seu primeiro grupo</h3><p>Crie uma sala ou aceite um convite para começar.</p></section>';
  h+='<section class="card"><h3>Meus grupos</h3>'+m.active.map(x=>btn('Select',x.id,(x.id===g.id?'Selecionado · ':'')+x.title)).join('')+'<div class="sg-room"><div class="eyebrow">SALA SELECIONADA</div><h2>'+esc(g.title)+'</h2><p>Meta semanal: '+g.target_members+' participantes.</p>'+(g.owner_id===owner?'<label for="sgInvite">Código de outra conta</label><input id="sgInvite" maxlength="36" autocomplete="off" placeholder="Cole o código recebido">'+btn('Invite','','Convidar participante','primary')+s.invites.filter(i=>i.group_id===g.id&&i.status!=='closed').map(i=>'<div class="sg-invite"><small>Conta '+esc(i.user_id.slice(0,8))+' · '+(i.status==='active'?'Aceitou':'Aguardando aceite')+'</small>'+(i.status==='pending'?btn('Cancel',i.user_id,'Cancelar convite'):'')+'</div>').join('')+btn('Close','','Encerrar sala'):btn('Leave','','Sair da sala'))+'</div></section>';
  if(!s.mission)h+='<section class="card"><h3>Desafio da semana</h3><p>Selecione cinco questões comuns para todos os participantes.</p>'+btn('Mission','','Criar desafio da semana','primary')+'</section>';
  else{
   const n=Math.min(5,Math.max(0,s.progress)),count=s.receipts.length,own=s.receipts.some(r=>r.user_id===owner),won=s.trophies.some(t=>t.week_start===s.mission.week_start);
   h+='<section class="card sg-mission"><div class="eyebrow">SEMANA DE '+esc(s.mission.week_start)+'</div><h2>Expedição coletiva</h2><p>Cinco questões comuns, independentemente da especialidade. O desafio conta a prática após sua criação, não a nota.</p><div class="sg-stats"><div><b>'+n+'/5</b><small>Minha prática · privada</small></div><div><b>'+count+'/'+g.target_members+'</b><small>Conclusões publicadas</small></div></div><div class="sg-tokens" aria-label="Progresso coletivo">'+Array.from({length:g.target_members},(_,i)=>'<span class="'+(i<count?'sg-lit':'')+'">'+(i<count?'✓':'◇')+'</span>').join('')+'</div>'+(challenge(s.mission,questions)?btn('Challenge','','Praticar desafio comum','primary'):'<p class="note">O desafio contém questão indisponível. Não haverá substituição silenciosa.</p>')+(own?'<p>Você compartilhou sua conclusão desta semana.</p>'+btn('Revoke','','Revogar minha conclusão'):n===5?btn('Publish','','Compartilhar minha conclusão','primary'):'<p class="note">Conclua as cinco questões para poder compartilhar.</p>')+(won?'<div class="sg-won">✦ Troféu coletivo conquistado!</div>':count>=g.target_members?btn('Claim','','Registrar troféu coletivo','primary'):'<p class="note">O troféu depende do compartilhamento voluntário de '+g.target_members+' participantes.</p>')+'<p class="note">Participantes ativos podem consultar quais contas publicaram a conclusão nesta semana. Não são publicados acertos, respostas, notas ou textos. Você pode revogar sua conclusão; troféus já registrados permanecem sem lista de contribuintes.</p></section>';
  }
  h+='<section class="card"><div class="eyebrow">MURAL DE CONQUISTAS</div><h2>Troféus da sala</h2>'+(s.trophies.length?'<div class="sg-trophies">'+s.trophies.map(t=>'<article><svg viewBox="0 0 60 60" aria-hidden="true"><path d="M15 8h30v16q0 14-15 18-15-4-15-18z" fill="#d6af65" stroke="#f6d397" stroke-width="2"/><path d="M15 13H6v7q0 10 12 11M45 13h9v7q0 10-12 11M30 42v8m-12 3h24" fill="none" stroke="#f6d397" stroke-width="3"/><path d="M30 15l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill="#fff1c7"/></svg><strong>Expedição concluída</strong><small>Semana de '+esc(t.week_start)+'</small></article>').join('')+'</div>':'<p>O primeiro troféu está esperando pelo grupo.</p>')+'<p class="note">Exibindo até os 24 troféus mais recentes. Conquistas da sala não alteram XP ou medalhas pessoais.</p></section>';
  return h;
 }
 return Object.freeze({model,challenge,panel,code});
})();
let sgState={groups:[],invites:[],selected:null,mission:null,receipts:[],trophies:[],progress:0,ready:false};
function sgReset(){sgState={groups:[],invites:[],selected:null,mission:null,receipts:[],trophies:[],progress:0,ready:false}}
async function sgLoad(){
 const owner=uid,e=epoch,selected=sgState.selected;sgReset();if(!owner)return;
 const val=r=>{if(r.error)throw Error(r.error.message);return r.data};
 try{
  const [gr,iv]=await Promise.all([sb.from('study_groups').select('*').eq('closed',false).order('created_at',{ascending:false}),sb.from('study_group_invites').select('*')]);
  if(e!==epoch||uid!==owner)return;
  const groups=val(gr)||[],invites=val(iv)||[],g=ACGroups.model(groups,invites,owner,selected).selected;
  let mission=null,receipts=[],trophies=[],progress=0;
  if(g){
   const w=cpWeek(),[m,r,t,pr]=await Promise.all([sb.from('study_group_weeks').select('*').eq('group_id',g.id).eq('week_start',w).maybeSingle(),sb.from('study_group_receipts').select('user_id').eq('group_id',g.id).eq('week_start',w),sb.from('study_group_trophies').select('week_start,earned_at').eq('group_id',g.id).order('week_start',{ascending:false}).limit(24),sb.rpc('ac_group_own_progress_v104',{gid:g.id})]);
   if(e!==epoch||uid!==owner)return;
   mission=val(m);receipts=val(r)||[];trophies=val(t)||[];progress=Number(val(pr))||0;
  }
  sgState={groups,invites,selected:g?.id||null,mission,receipts,trophies,progress,ready:true};
 }catch{if(e===epoch&&uid===owner)sgReset()}
}
function sgPanel(){return ACGroups.panel(sgState,uid,questions)}
async function sgHandle(a,v){
 if(!uid||!profile||tab!=='coop')return;
 const owner=uid,e=epoch,same=()=>uid===owner&&epoch===e;
 const g=ACGroups.model(sgState.groups,sgState.invites,owner,sgState.selected).selected,w=cpWeek();
 const checked=async(p,duplicate=false)=>{const r=await p;if(r.error&&!(duplicate&&r.error.code==='23505'))throw Error('Não foi possível confirmar a operação. Atualize e tente novamente.');return r.data};
 if(a==='sgCopy'){try{await navigator.clipboard.writeText(owner);msg('Código copiado.')}catch{$('sgCode')?.select();msg('Copie o código manualmente.')}return}
 if(a==='sgCreate'){
  const title=$('sgTitle')?.value.trim(),target=Number($('sgTarget')?.value);
  if(!title||title.length>60||![2,3].includes(target)){msg('Informe um nome e uma meta válida.');return}
  const row=await checked(sb.from('study_groups').insert({owner_id:owner,title,target_members:target}).select('id').single());if(!same())return;sgState.selected=row.id;
 }else if(a==='sgSelect'){if(ACGroups.model(sgState.groups,sgState.invites,owner,v).selected?.id===v)sgState.selected=v;}
 else if(a==='sgAccept'||a==='sgDecline'){
  if(!sgState.invites.some(i=>i.group_id===v&&i.user_id===owner&&i.status==='pending'))return;
  if(!window.confirm(a==='sgAccept'?'Aceitar convite? Nenhuma conclusão será compartilhada automaticamente.':'Recusar convite?'))return;
  await checked(sb.from('study_group_invites').update({status:a==='sgAccept'?'active':'closed'}).eq('group_id',v).eq('user_id',owner).select('group_id').single());if(!same())return;if(a==='sgAccept')sgState.selected=v;
 }else if(a==='sgRefresh'){}
 else if(!g)return;
 else if(a==='sgInvite'){
  if(g.owner_id!==owner)return;const user=$('sgInvite')?.value.trim().toLowerCase();if(!ACGroups.code(user)||user===owner){msg('Informe o código de outra conta autorizada.');return}
  if(!window.confirm('Enviar convite para esse código?'))return;
  await checked(sb.from('study_group_invites').insert({group_id:g.id,owner_id:owner,user_id:user}));
 }else if(a==='sgCancel'){
  if(g.owner_id!==owner||!sgState.invites.some(i=>i.group_id===g.id&&i.user_id===v&&i.status==='pending'))return;
  await checked(sb.from('study_group_invites').update({status:'closed'}).eq('group_id',g.id).eq('user_id',v).select('group_id').single());
 }else if(a==='sgClose'||a==='sgLeave'){
  if(!window.confirm(a==='sgClose'?'Encerrar esta sala para todos? O histórico individual permanece.':'Sair desta sala e revogar suas conclusões compartilhadas?'))return;
  if(a==='sgClose'&&g.owner_id===owner)await checked(sb.from('study_groups').update({closed:true}).eq('id',g.id).select('id').single());
  else if(a==='sgLeave'&&g.owner_id!==owner)await checked(sb.from('study_group_invites').update({status:'closed'}).eq('group_id',g.id).eq('user_id',owner).select('group_id').single());
 }else if(a==='sgMission'){
  await checked(sb.from('study_group_weeks').insert({group_id:g.id,week_start:w}),true);
 }else if(a==='sgChallenge'){
  await load();if(!same())return;await sgLoad();if(!same()||sgState.selected!==g.id)throw Error('Sala indisponível.');
  const next=ACGroups.challenge(sgState.mission,questions);if(!next)throw Error('Desafio indisponível.');
  seq=next;mode='track';pos=0;selected=null;pending=null;confidence=null;earned=0;started=Date.now();missionReasons=new Map(seq.map(q=>[q.id,'Desafio do grupo · prática individual.']));quiz();return;
 }else if(a==='sgPublish'){
  if(sgState.mission?.week_start!==w||sgState.progress!==5)return;
  if(!window.confirm('Compartilhar apenas a conclusão do desafio desta semana com participantes da sala? Nenhuma nota ou resposta será publicada.'))return;
  await checked(sb.from('study_group_receipts').insert({group_id:g.id,week_start:w,user_id:owner}),true);
  if(!same())return;await sgLoad();if(!same())return;
  if(sgState.selected===g.id&&sgState.receipts.length>=g.target_members&&!sgState.trophies.some(t=>t.week_start===w)){
   // A falha em registrar o troféu não desfaz o compartilhamento; o botão permite nova tentativa.
   try{await checked(sb.from('study_group_trophies').insert({group_id:g.id,week_start:w}),true)}catch{}
  }
 }else if(a==='sgRevoke'){
  if(!window.confirm('Revogar a conclusão compartilhada? Troféus já conquistados permanecem.'))return;
  await checked(sb.from('study_group_receipts').delete().eq('group_id',g.id).eq('week_start',w).eq('user_id',owner));
 }else if(a==='sgClaim'){
  await checked(sb.from('study_group_trophies').insert({group_id:g.id,week_start:w}),true);
 }
 if(!same())return;await sgLoad();if(same())home();
}