'use strict';
let cpPairs=[],cpSelected=null,cpMission=null,cpShares=[],cpNotice='',cpLoaded=false;
const cpBtn=(a,v,t,c='')=>action(a,v,esc(t),c);
function cpReset(){cpPairs=[];cpSelected=null;cpMission=null;cpShares=[];cpNotice='';cpLoaded=false}
const cpWeek=()=>Coop.week(today());
const cpPair=()=>cpPairs.find(p=>p.id===cpSelected&&p.status==='active');
const cpOwnShare=()=>cpShares.find(x=>x.user_id===uid);
const cpOtherShare=()=>cpShares.find(x=>x.user_id!==uid);
async function cpLoad(){
 const owner=uid,e=epoch;cpPairs=[];cpMission=null;cpShares=[];cpLoaded=false;
 try{
  const {data,error}=await sb.from('coop_pairs').select('*').neq('status','closed').order('created_at',{ascending:false});if(error)throw error;
  if(e!==epoch||uid!==owner)return;
  cpPairs=data||[];if(!cpPair())cpSelected=cpPairs.find(p=>p.status==='active')?.id||null;
  if(cpPair()){
   const w=cpWeek(),id=cpSelected;
   const [m,s]=await Promise.all([sb.from('coop_weeks').select('*').eq('pair_id',id).eq('week_start',w).maybeSingle(),sb.from('coop_shares').select('*').eq('pair_id',id).eq('week_start',w)]);
   if(m.error||s.error)throw Error('Falha ao carregar a missão');
   if(e!==epoch||uid!==owner)return;cpMission=m.data;cpShares=s.data||[];
  }
  cpNotice='';cpLoaded=true;
 }catch{if(e===epoch&&uid===owner){cpPairs=[];cpMission=null;cpShares=[];cpLoaded=false;cpNotice='Não foi possível consultar a parceria. Atualize para conferir os dados.'}}
}
function cpPanel(){
 const active=cpPairs.filter(p=>p.status==='active'),incoming=cpPairs.filter(p=>p.status==='pending'&&p.invitee===uid),outgoing=cpPairs.filter(p=>p.status==='pending'&&p.inviter===uid);
 let html='<section class="card duo-hero"><div class="duo-orbit" aria-hidden="true"><span>'+uiIcon('comum')+'</span><span>'+uiIcon('coop')+'</span><span>'+uiIcon('target')+'</span></div><div class="eyebrow">APRENDIZAGEM COOPERATIVA</div><h2>Estude em parceria.</h2><p>Crie desafios de estudo, acompanhe metas compartilhadas e mantenha seu progresso individual.</p>'+cpBtn('cpRefresh','','Atualizar parceria e indicadores','secondary')+(cpNotice?'<p>'+esc(cpNotice)+'</p>':'')+'</section>';
 if(!cpLoaded)return html;
 html+='<section class="card"><h3>Convidar participante</h3><p class="note">Compartilhe seu código apenas com a pessoa que deseja convidar. Ele não é senha nem dá acesso à sua conta.</p><label for="cpOwnCode">Meu código de convite</label><input id="cpOwnCode" readonly value="'+esc(uid)+'">'+cpBtn('cpCopy','','Copiar meu código','secondary')+'<label for="cpInviteCode">Código de convite do participante</label><input id="cpInviteCode" maxlength="36" autocomplete="off" placeholder="Cole o código recebido">'+cpBtn('cpInvite','','Enviar convite','primary')+
 incoming.map(p=>'<article class="cp-invite"><strong>Convite recebido</strong><p class="note">Código de origem: '+esc(p.inviter)+'</p><p>Confirme com a pessoa antes de aceitar.</p>'+cpBtn('cpAccept',p.id,'Aceitar parceria','primary')+cpBtn('cpClose',p.id,'Recusar','secondary')+'</article>').join('')+
 outgoing.map(p=>'<article class="cp-invite"><strong>Convite enviado</strong><p class="note">'+esc(p.invitee)+' · aguardando aceite</p>'+cpBtn('cpClose',p.id,'Cancelar convite','secondary')+'</article>').join('')+'</section>';
 if(!active.length)return html+'<section class="card"><h3>Missões cooperativas</h3><p>Disponíveis quando o convite for aceito. Seu estudo individual continua funcionando normalmente.</p></section>';
 const pair=cpPair();html+='<section class="card"><h3>Parcerias ativas</h3>'+active.map(p=>cpBtn('cpSelect',p.id,(p.id===cpSelected?'Selecionada · ':'Parceiro · ')+(p.inviter===uid?p.invitee:p.inviter).slice(0,8),'secondary')).join('')+cpBtn('cpClose',pair.id,'Encerrar parceria selecionada','secondary')+'</section>';
 if(!cpMission)return html+'<section class="card"><div class="eyebrow">SEMANA DE '+esc(cpWeek())+'</div><h2>Missão compartilhada</h2><p>Prepare cinco questões da trilha comum, iguais para os dois perfis, sem afetar as especialidades.</p>'+cpBtn('cpCreate','','Criar missão da semana','primary')+'</section>';
 const own=Coop.own(attempts,cpMission,day),mine=cpOwnShare(),other=cpOtherShare();
 const valid=cpMission.items.every(i=>questions.some(q=>q.id===i.id&&q.version===i.version&&q.study_enabled!==false&&q.published&&q.track_id==='comum'&&['vigente','nao_aplicavel'].includes(q.normative_status)));
 const metrics=[['days','Dias de prática'],['practice','Questões distintas por dia (soma semanal)'],['challenge','Questões do desafio comum']];
 html+='<section class="card"><div class="eyebrow">SEMANA DE '+esc(cpMission.week_start)+'</div><h2>Missão da parceria</h2><p>Meta de cada pessoa: três dias de prática, dez questões-dia e cinco questões comuns. A meta é conjunta quando ambos atingem a sua parte.</p>'+metrics.map(([k,label])=>{
  const target=Coop.goals[k],peer=Coop.shared(other,k),both=Coop.both(mine,other,k);
  return '<article class="cp-metric"><h3>'+esc(label)+'</h3><div class="cp-grid"><div><small>Você · histórico carregado</small><strong>'+own[k]+'/'+target+'</strong>'+meter(100*Math.min(1,own[k]/target),'Meu progresso')+'</div><div><small>Parceiro · último compartilhamento</small><strong>'+(peer===null?'Privado':peer+'/'+target)+'</strong>'+(peer===null?'':meter(100*Math.min(1,peer/target),'Progresso autorizado'))+'</div></div><small>'+(both===null?'Meta conjunta: depende de ambos compartilharem este indicador.':both?'Meta conjunta atingida nos últimos compartilhamentos.':'Meta conjunta em andamento nos últimos compartilhamentos.')+'</small></article>'
 }).join('')+(other?'<p class="note">Última atualização do parceiro: '+esc(new Date(other.updated_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}))+'</p>':'')+(valid?cpBtn('cpChallenge','','Praticar desafio comum','primary'):'<p class="note">Uma questão da missão mudou ou ficou indisponível; não será substituída silenciosamente.</p>')+'<p class="note">O desafio conta questões da missão respondidas após sua criação, independentemente do acerto. Não premia repetição. O treino usa feedback e XP habituais.</p></section>';
 html+='<section class="card"><h2>O que compartilhar?</h2><p>Por padrão, tudo fica privado. Escolha os indicadores desta semana. A publicação inclui o progresso semanal já registrado, não suas respostas, notas ou textos.</p>'+[['share_days','cpDays','Dias de prática'],['share_practice','cpPractice','Quantidade de questões-dia'],['share_challenge','cpChallengeFlag','Progresso no desafio comum']].map(([flag,id,label])=>'<label class="cp-check"><input type="checkbox" id="'+id+'" '+(mine?.[flag]?'checked':'')+'> '+esc(label)+'</label>').join('')+cpBtn('cpPublish','','Publicar / atualizar indicadores escolhidos','primary')+cpBtn('cpRevoke','','Revogar todos os indicadores desta semana','secondary')+'<p class="note">A publicação é manual e expira para o parceiro ao final da semana. Revogue a qualquer momento. Cópias já feitas por outra pessoa não podem ser apagadas pelo sistema.</p></section>';
 return html;
}
async function cpRefresh(){const e=epoch;await load();if(e!==epoch)return;await cpLoad();if(e===epoch&&uid){tab='coop';home()}}
async function cpHandle(a,v){
 if(!uid||!profile)return;
 if(a==='cpRefresh'){await cpRefresh();return}
 if(a==='cpCopy'){try{await navigator.clipboard.writeText(uid);msg('Código copiado.')}catch{$('cpOwnCode').select();msg('Copie o código manualmente.')}return}
 if(a==='cpInvite'){
  const code=$('cpInviteCode').value.trim().toLowerCase();if(!Coop.code(code)||code===uid){msg('Informe um código válido de outra conta.');return}
  if(!window.confirm('Enviar convite à conta com esse código?'))return;
  const {error}=await sb.from('coop_pairs').insert({inviter:uid,invitee:code});if(error)throw Error('Não foi possível enviar o convite. Confira o código e se a conta está autorizada.');
 }else if(a==='cpAccept'||a==='cpClose'){
  const p=cpPairs.find(x=>x.id===v);if(!p)return;
  if(!window.confirm(a==='cpAccept'?'Aceitar parceria? Nenhum indicador será publicado automaticamente.':'Encerrar ou recusar esta parceria? O acesso compartilhado será revogado.'))return;
  const {data,error}=await sb.from('coop_pairs').update({status:a==='cpAccept'?'active':'closed'}).eq('id',v).select('id,status').single();if(error||!data)throw Error('Não foi possível alterar a parceria.');
 }else if(a==='cpSelect'){if(cpPairs.some(x=>x.id===v&&x.status==='active'))cpSelected=v;
 }else if(a==='cpCreate'){
  if(!cpPair())return;const {error}=await sb.from('coop_weeks').insert({pair_id:cpSelected,week_start:cpWeek()});if(error&&error.code!=='23505')throw Error('Não foi possível criar a missão; são necessárias cinco questões comuns elegíveis.');
 }else if(a==='cpPublish'||a==='cpRevoke'){
  if(!cpPair()||!cpMission||cpMission.week_start!==cpWeek())throw Error('Atualize a missão primeiro.');
  const flags=a==='cpRevoke'?{share_days:false,share_practice:false,share_challenge:false}:{share_days:$('cpDays').checked,share_practice:$('cpPractice').checked,share_challenge:$('cpChallengeFlag').checked};
  if(!Object.values(flags).some(Boolean)){
   const {error}=await sb.from('coop_shares').delete().eq('pair_id',cpSelected).eq('week_start',cpWeek()).eq('user_id',uid);if(error)throw Error('Revogação não confirmada.');
  }else{
   if(!window.confirm('Publicar os indicadores selecionados do seu progresso nesta semana para o parceiro?'))return;
   let r;
   if(cpOwnShare())r=await sb.from('coop_shares').update(flags).eq('pair_id',cpSelected).eq('week_start',cpWeek()).eq('user_id',uid).select('user_id').single();
   else r=await sb.from('coop_shares').insert({pair_id:cpSelected,week_start:cpWeek(),user_id:uid,...flags}).select('user_id').single();
   if(r.error||!r.data)throw Error('Publicação não confirmada. Atualize e tente novamente.');
  }
 }else if(a==='cpChallenge'){
  await load();await cpLoad();if(!cpPair()||!cpMission)throw Error('Missão indisponível.');
  const next=cpMission.items.map(i=>questions.find(q=>q.id===i.id&&q.version===i.version&&q.study_enabled!==false&&q.published&&q.track_id==='comum'&&['vigente','nao_aplicavel'].includes(q.normative_status)));
  if(next.some(q=>!q))throw Error('Uma questão mudou ou ficou indisponível.');
  seq=next;mode='track';pos=0;selected=null;pending=null;confidence=null;earned=0;started=Date.now();missionReasons=new Map(seq.map(q=>[q.id,'Desafio comum da semana · prática individual.']));quiz();return;
 }
 await cpRefresh();
}