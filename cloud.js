'use strict';
const app=document.querySelector('#app'), status=document.querySelector('#status');
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={comum:'Trilha compartilhada',ciencias:'Ciências',portugues:'Português específico',ingles:'Inglês específico'};
let sb,uid=null,profile=null,questions=[],attempts=[],seq=[],pos=0,selected=null,pending=null,busy=false,mode='',started=0,earned=0,screen='login',epoch=0;
const msg=s=>{status.textContent=s||''};
const day=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t));
const today=()=>day(Date.now());
const qmap=()=>new Map(questions.map(q=>[q.id,q]));
function derive(){
 const by=new Map(), all=[];const qm=qmap();
 for(const a of [...attempts].sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)||a.id.localeCompare(b.id))){
  const q=qm.get(a.question_id);if(!q||q.version!==a.question_version)continue;
  const at=Date.parse(a.created_at),d=day(at),prev=by.get(q.id)||{rows:[],stage:0};
  const ok=a.chosen_index===q.correct_index,prevRow=prev.rows.at(-1);
  const stage=ok?(prevRow?.ok?prev.stage+(prevRow.day!==d?1:0):1):0;
  const xp=ok&&!prev.rows.some(r=>r.day===d&&r.xp>0)?(prevRow&&!prevRow.ok?15:prevRow&&prevRow.due<=at?10:5):0;
  const row={...a,ok,day:d,stage,xp,due:ok&&prevRow?.ok&&prevRow.day===d?prevRow.due:at+86400000*(ok?[1,3,7,14][Math.min(stage-1,3)]:1)};
  by.set(q.id,{rows:[...prev.rows,row],stage,last:row});all.push(row)
 }
 return {by,all};
}
const stats=()=>derive();
const last=(d,q)=>d.by.get(q.id)?.last;
const due=(d,q)=>!!last(d,q)&&last(d,q).due<=Date.now();
const error=(d,q)=>!!last(d,q)&&!last(d,q).ok;
function reset(){epoch++;uid=null;profile=null;questions=[];attempts=[];seq=[];pending=null;selected=null;busy=false;}
function login(note=''){
 screen='login';app.innerHTML='<h1>Dois professores.<br><em>Uma missão.</em></h1><p>Entre na sua conta individual para sincronizar seus estudos.</p><form id="login" class="card"><label for="email">E-mail</label><input id="email" type="email" required autocomplete="username"><label for="pass">Senha</label><input id="pass" type="password" required autocomplete="current-password"><button class="primary" type="submit">Entrar</button></form><p>Contas liberadas pelo administrador do projeto. Não envie sua senha pelo chat.</p><a href="local.html">Abrir versão local 0.1 (sem sincronização)</a>';msg(note);
 $('login').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;busy=true;const button=e.target.querySelector('button');button.disabled=true;msg('Autenticando…');try{const {error}=await sb.auth.signInWithPassword({email:$('email').value.trim(),password:$('pass').value});$('pass').value='';if(error)throw error;await boot();}catch{if(screen==='login')msg('Não foi possível entrar. Confira o e-mail, a senha e a liberação da conta.');}finally{busy=false;button.disabled=false;}});
}
async function readAll(table,query){
 const items=[];for(let offset=0;;offset+=500){let request=query(sb.from(table).select('*')).range(offset,offset+499);const {data,error}=await request;if(error)throw error;items.push(...data);if(data.length<500)return items;}
}
async function load(){
 const current=uid,e=epoch;const [qs,as]=await Promise.all([readAll('questions',q=>q.eq('published',true).order('id')),readAll('attempts',q=>q.eq('user_id',current).order('created_at').order('id'))]);if(uid!==current||e!==epoch)throw Error('Sessão alterada');questions=qs;attempts=as;
}
async function boot(){
 const e=++epoch;msg('Carregando conta…');const {data,error}=await sb.auth.getUser();if(e!==epoch)return;if(error||!data.user){reset();login('Entre para continuar.');return}
 uid=data.user.id;
 const {data:pr,error:pe}=await sb.from('profiles').select('*').eq('user_id',uid).maybeSingle();
 if(e!==epoch)return;if(pe||!pr){reset();await sb.auth.signOut({scope:'local'});login('Conta ainda não autorizada no AprovaCamp.');return}
 profile=pr;try{await load();if(e===epoch)home()}catch{if(e===epoch){screen='blocked';app.innerHTML='<h2>Não foi possível carregar seus dados.</h2><button data-a="retry">Tentar novamente</button><button data-a="logout">Sair</button>';msg('Nenhuma resposta foi alterada.');}}
}
function home(){
 screen='home';pending=null;let d=stats(),r=d.all,goal=profile.daily_goal,n=new Set(r.filter(x=>x.day===today()).map(x=>x.question_id)).size,xp=r.reduce((s,x)=>s+x.xp,0);
 const tracks=profile.pathway==='ciencias'?['comum','ciencias']:['comum','portugues','ingles'];
 app.innerHTML='<h1>Olá, '+esc(profile.display_name)+'</h1><div class="grid"><button data-a="refresh">Atualizar da nuvem</button><button data-a="logout">Sair da conta</button></div><div class="stats"><span><b>'+xp+'</b>XP</span><span><b>'+(r.length?Math.round(100*r.filter(x=>x.ok).length/r.length)+'%':'—')+'</b>Acertos</span><span><b>'+Math.min(n,goal)+'/'+goal+'</b>Meta diária</span></div><div class="card"><h2>Missão diária</h2><div class="bar"><i style="width:'+Math.min(100,100*n/goal)+'%"></i></div><p>Revisões, erros e conteúdos novos.</p><button class="primary" data-a="start" data-v="daily">Começar missão</button></div><div class="grid"><button data-a="start" data-v="review">Revisões vencidas · '+questions.filter(q=>due(d,q)).length+'</button><button data-a="start" data-v="errors">Caderno de erros · '+questions.filter(q=>error(d,q)).length+'</button></div><h2>Suas trilhas</h2>'+tracks.map(t=>'<button data-a="start" data-v="'+t+'">'+names[t]+' · '+questions.filter(q=>q.track_id===t&&last(d,q)).length+'/'+questions.filter(q=>q.track_id===t).length+'</button>').join('')+'<button data-a="export">Exportar meu histórico JSON</button><p>O histórico na nuvem é independente do modo local 0.1.</p>';
 msg('Sincronizado · '+attempts.length+' respostas na conta');
}
async function start(v){
 await load();let d=stats();seq=questions.filter(q=>v==='review'?due(d,q):v==='errors'?error(d,q):v==='daily'?!last(d,q)||last(d,q).day!==today():q.track_id===v);
 const rank=q=>due(d,q)?0:error(d,q)?1:!last(d,q)?2:3;seq.sort((a,b)=>rank(a)-rank(b)||a.id.localeCompare(b.id));if(v==='daily')seq=seq.slice(0,profile.daily_goal);
 if(!seq.length){home();msg('Nenhuma questão disponível neste modo agora.');return}mode=['daily','review','errors'].includes(v)?v:'track';pos=0;selected=null;pending=null;earned=0;started=Date.now();quiz();
}
function quiz(){
 screen='quiz';const q=seq[pos];app.innerHTML='<button data-a="home" '+(pending?'disabled':'')+'>← Início</button><p>'+esc(names[q.track_id])+' · '+esc(q.topic)+' · '+(pos+1)+'/'+seq.length+'</p><div class="bar"><i style="width:'+((pos+(selected!==null?1:0))/seq.length*100)+'%"></i></div><h2>'+esc(q.prompt)+'</h2>'+q.options.map((a,i)=>'<button data-a="answer" data-v="'+i+'" '+(selected!==null?'disabled class="'+(i===q.correct_index?'good':i===selected?'bad':'')+'"':pending?'disabled':'')+'>'+String.fromCharCode(65+i)+'. '+esc(a)+'</button>').join('')+(selected===null?(pending?'<button class="primary" data-a="retryAnswer">Repetir salvamento</button><p>A resposta permanece pendente até confirmação do servidor.</p>':''):'<div class="card"><h2>'+(selected===q.correct_index?'Correto!':'Vamos entender o erro.')+'</h2>'+q.feedback.map((f,i)=>'<p>'+String.fromCharCode(65+i)+(i===q.correct_index?' ✓':'')+' — '+esc(f)+'</p>').join('')+'<small>'+esc(q.source_ref)+'</small></div><button class="primary" data-a="next">'+(pos===seq.length-1?'Concluir':'Próxima questão')+'</button>');
}
async function answer(i){
 if(selected!==null)return;const q=seq[pos];if(!pending){if(!Number.isInteger(i)||i<0||i>4)return;pending={id:crypto.randomUUID(),user_id:uid,question_id:q.id,question_version:q.version,chosen_index:i,duration_ms:Math.min(86400000,Math.max(0,Date.now()-started)),mode};}
 const record=pending,e=epoch;quiz();msg('Salvando resposta na nuvem…');
 const {data,error:failure}=await sb.from('attempts').insert(record).select('*').single();if(e!==epoch)return;let saved=data;
 if(failure){if(failure.code==='23505'){const result=await sb.from('attempts').select('*').eq('id',record.id).maybeSingle();if(e!==epoch)return;saved=result.data;if(!saved||saved.user_id!==uid||saved.question_id!==record.question_id||saved.question_version!==record.question_version||saved.chosen_index!==record.chosen_index)throw Error('Resposta não confirmada');}else throw failure;}
 if(!saved)throw Error('Resposta não confirmada');if(!attempts.some(a=>a.id===saved.id))attempts.push(saved);selected=record.chosen_index;pending=null;earned+=stats().all.find(r=>r.id===saved.id)?.xp||0;quiz();msg('Resposta salva na nuvem.');
}
async function logout(){try{await sb.auth.signOut({scope:'local'})}finally{reset();login('Sessão encerrada.');}}
function download(){const blob=new Blob([JSON.stringify({version:2,profile:{display_name:profile.display_name,pathway:profile.pathway},attempts},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='aprovacamp-historico.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
app.addEventListener('click',async e=>{const b=e.target.closest('button[data-a]');if(!b||busy)return;const a=b.dataset.a,v=b.dataset.v;busy=true;b.disabled=true;try{
 if(a==='logout')await logout();
 else if(a==='retry')await boot();
 else if(a==='refresh'||a==='home'){await load();home()}
 else if(a==='start')await start(v);
 else if(a==='answer')await answer(Number(v));
 else if(a==='retryAnswer')await answer();
 else if(a==='next'){if(++pos<seq.length){selected=null;pending=null;started=Date.now();quiz();msg('')}else{screen='result';app.innerHTML='<h1>Treino concluído!</h1><div class="card"><h2>'+seq.length+' questões · +'+earned+' XP</h2><p>Respostas salvas e revisões calculadas.</p></div><button class="primary" data-a="home">Voltar à jornada</button>';msg('')}}
 else if(a==='export')download();
 }catch{msg(pending?'Não foi possível confirmar o salvamento. Use Repetir salvamento quando a conexão voltar.':'Falha de conexão ou sessão. Tente novamente.');}finally{busy=false;b.disabled=false;}});
async function init(){
 if(!window.supabase){app.innerHTML='<h2>Não foi possível carregar a conexão.</h2><p>Recarregue a página ou use a versão local.</p><a href="local.html">Modo local 0.1</a>';return}
 sb=window.supabase.createClient('https://jkvfflrkbwgcckziyolf.supabase.co','sb_publishable_lddEMnrMvcqUdjhBDctytA_D49rkb_g',{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'aprovacamp-v02-auth',storage:sessionStorage}});
 sb.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'&&uid){reset();login('Sessão encerrada.');}});
 try{const {data}=await sb.auth.getSession();if(data.session)await boot();else login()}catch{login('Não foi possível restaurar a sessão. Entre novamente.')}
}
init();