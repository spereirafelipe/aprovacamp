'use strict';
const app=document.querySelector('#app'), status=document.querySelector('#status');
const $=id=>document.getElementById(id);
const sound=typeof ACSoundscape!=='undefined'?ACSoundscape.create():null;
const soundSnapshot=d=>{const m=metrics(d);return {done:new Set(d.all.filter(x=>x.day===today()).map(x=>x.question_id)).size,level:m.level,xp:m.xp}};
let soundCelebration=null,studyFX=null;
const pombinho=typeof ACPombinho!=='undefined'&&typeof PombinhoBehavior!=='undefined'&&typeof PombinhoMotion!=='undefined'?ACPombinho.create():null;
let pombinhoArea='',pombinhoEffect=null,pombinhoResting=false;
const pombinhoReduced=()=>typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
function pombinhoVisible(){const el=app.querySelector?.('[data-pombinho-host]');if(!el)return false;const r=el.getBoundingClientRect?.();return !r||(r.width>0&&r.height>0&&r.bottom>0&&r.right>0&&r.top<(window.innerHeight||document.documentElement.clientHeight)&&r.left<(window.innerWidth||document.documentElement.clientWidth))}
function livingEligible(area){return !!(pombinho?.preferences().autonomy&&uid&&profile&&screen==='home'&&pombinhoArea===area&&(area==='home'?tab==='journey':area==='nest'&&tab==='space')&&studyVisuals()&&!document.hidden&&!pombinhoReduced())}
const living=typeof ACPombinhoLiving!=='undefined'?ACPombinhoLiving.create({eligible:livingEligible,visible:()=>!busy&&pombinhoVisible(),play:clip=>{pombinhoResting=clip==='sleep';pombinho.mount(app,clip,{animate:true,visible:pombinhoVisible})}}):null;
function livingResume(){if(livingEligible(pombinhoArea))living?.start(pombinhoArea,{resting:pombinhoResting});else living?.stop()}
function livingStop(){living?.stop();pombinho?.stop();}

const pombinhoEvent=(type,values={},allowVoice=false)=>pombinho?.event(type,values,{celebrations:studyVisuals(),allowVoice});
function pombinhoShow(effect,clip){
 if(!pombinho)return;
 const out=app.querySelector?.('[data-pombinho-message]');if(out&&effect?.message)out.textContent=effect.message;
 pombinho.mount(app,clip||effect?.clip||'idle',{animate:studyVisuals(),visible:pombinhoVisible});
}
function pombinhoSettings(){
 if(!pombinho)return '';const p=pombinho.preferences(),vol=Math.round(p.voiceVolume*100);
 return '<section class="card pombinho-settings"><div class="eyebrow">COMPANHEIRO DE JORNADA</div><h2>O Pombinho</h2><button type="button" class="secondary" data-a="pombinhoAutonomy" aria-pressed="'+p.autonomy+'">Rotina espontânea: '+(p.autonomy?'ligada':'desligada')+'</button><p class="note">Movimentos silenciosos apenas na Jornada e no Ninho. Respeita movimento reduzido.</p><button type="button" class="secondary" data-a="pombinhoArt" aria-pressed="'+(p.art==='detailed')+'">Arte animada: '+(p.art==='detailed'?'detalhada':'leve')+'</button><p class="note">Alterna o modelo animado neste navegador; os objetos do Ninho permanecem iguais.</p><h3>Voz do Pombinho</h3><p>Arrulhos experimentais aconchegantes, somente ao interagir voluntariamente com ele no Ninho. Os efeitos de estudo permanecem no Soundscape.</p><button class="secondary" data-a="pombinhoVoice" aria-pressed="'+p.voice+'">Arrulhos: '+(p.voice?'ligados':'desligados')+'</button><label for="pombinhoVolume">Volume dos arrulhos · <output id="pombinhoVolumeValue">'+vol+'%</output></label><input id="pombinhoVolume" type="range" min="0" max="100" step="5" value="'+vol+'" '+(!p.voice?'disabled':'')+'><p class="note">Preferência local, desligada por padrão.</p></section>';
}
function pombinhoNest(){
 if(!pombinho)return '';return '<section class="card pombinho-nest"><div class="eyebrow">VIDA NO NINHO</div><h2>Um momento com o Pombinho</h2><div class="pombinho-nest-stage"><div class="pombinho-nest-perch" aria-hidden="true"></div><div data-pombinho-host class="pombinho-large"><img src="icons/pombinho.svg" alt=""></div></div><p data-pombinho-message aria-live="polite">Este cantinho está ficando bonito.</p><div class="pombinho-actions"><button type="button" class="secondary" data-a="pombinhoTap">Chamar Pombinho</button><button type="button" class="secondary" data-a="pombinhoWalk">Passear</button><button type="button" class="secondary" data-a="pombinhoRest">Descansar</button></div><p class="note">Sem fome, energia, penalidades ou tarefas de cuidado. Seu Ninho cresce com o estudo.</p></section>';
}
const studyVisuals=()=>rewardUI?.preferences()?.celebrations!==false;
function studyEnter(){livingStop();pombinhoResting=false;pombinhoArea='question';pombinhoEffect=pombinhoEvent('question');pombinho?.stop();if(studyVisuals()&&typeof ACStudyFX!=='undefined')ACStudyFX.enter(app)}
function soundSettings(){
 if(!sound)return '';const p=sound.settings(),volume=Math.round(p.volume*100);
 const effects=[['correct','Acerto'],['incorrect','Erro'],['xp','XP'],['mission','Meta diária'],['level','Novo nível']];
 return '<section class="card sound-panel"><div class="eyebrow">SOUNDSCAPE · IDENTIDADE SONORA</div><h2>Áudio e imersão</h2><p>Toques orgânicos no estudo, celebrações mágicas nas conquistas.</p><button class="secondary" data-a="soundToggle" aria-pressed="'+p.enabled+'">Efeitos sonoros: '+(p.enabled?'ligados':'desligados')+'</button><label for="acSoundVolume">Volume · <output id="acSoundValue">'+volume+'%</output></label><input id="acSoundVolume" type="range" min="0" max="100" step="5" value="'+volume+'" '+(!p.enabled?'disabled':'')+'><div class="sound-previews" aria-label="Ouvir exemplos">'+effects.map(([id,label])=>'<button type="button" class="secondary" data-a="soundPreview" data-v="'+id+'" '+(!p.enabled||volume===0?'disabled':'')+'>Ouvir '+label+'</button>').join('')+'</div><p class="note">Preferência deste navegador. O modo silencioso interrompe qualquer efeito. O estudo não depende do áudio.</p></section>';
}
function soundBanner(){if(studyFX&&typeof ACStudyFX!=='undefined')return ACStudyFX.render(studyFX);if(!soundCelebration||rewardUI?.preferences()?.celebrations===false)return '';return '<div class="sound-celebrate" role="status"><strong>'+ (soundCelebration==='level'?'Novo nível!':'Meta diária concluída!')+'</strong><span>'+ (soundCelebration==='level'?'Mais um marco na sua jornada.':'Seu esforço de hoje fez a diferença.')+'</span></div>'}

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uiIcon=k=>{const paths={space:'<path d="M3 11l9-8 9 8v10H3zM9 21v-7h6v7"/>',journey:'<path d="M3 19l5-14 8 3 5-3-5 14-8-3z"/><path d="M8 5v11m8-8v11"/>',progress:'<path d="M4 19h16M7 15V9m5 6V5m5 10v-4"/>',simulations:'<rect x="5" y="4" width="14" height="17" rx="3"/><path d="M9 4V2h6v2m-6 6h6m-6 4h6m-6 4h3"/>',writing:'<path d="M4 20l4-1 12-12-4-4L4 15zM14 5l4 4M4 20h16"/>',coop:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20v-2a6 6 0 0112 0v2M16 14a5 5 0 015 5v1"/>',settings:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0116 0v2"/>',spark:'<path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',flame:'<path d="M12 2c1 5-4 7-4 11 0 2 2 3 3 1 0-3 3-4 4-7 4 4 6 7 4 11-3 5-11 5-14 0C1 11 8 7 12 2z"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',comum:'<path d="M12 5C9 3 5 3 3 5v14c3-2 6-2 9 0 3-2 6-2 9 0V5c-2-2-6-2-9 0zM12 5v14"/>',ciencias:'<path d="M9 3h6m-5 0v7l-6 9a1 1 0 001 2h14a1 1 0 001-2l-6-9V3M7 15h10"/><circle cx="11" cy="17" r="1"/>',portugues:'<path d="M4 5h16v12H9l-5 4zM8 9h8m-8 4h5"/>',ingles:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 010 18 15 15 0 010-18z"/>',check:'<path d="M5 12l4 4L19 6"/>',review:'<path d="M20 8a9 9 0 10.3 8M20 3v5h-5"/>',error:'<path d="M6 3h13v18H6a3 3 0 01-3-3V6a3 3 0 013-3zM7 3v18m4-12h4m-4 4h4"/>'};return '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[k]||paths.spark)+'</svg>'};
const names={comum:'Conhecimentos comuns',ciencias:'Ciências',portugues:'Português específico',ingles:'Inglês específico'};
let authStore=null,spaceThemeOverride=null,rewardUI=null,mapSelection=null,studioUI=null,derivedCache=null,cpExpanded=false,edUI=null;
let sb,uid=null,profile=null,questions=[],allQuestions=[],attempts=[],seq=[],pos=0,selected=null,pending=null,busy=false,mode='',started=0,earned=0,screen='login',epoch=0;
const msg=s=>{status.textContent=s||''};
const dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
const day=t=>{const p=Object.fromEntries(dayFormat.formatToParts(new Date(t)).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day};
const today=()=>day(Date.now());
const eligibleQuestion=q=>q.study_enabled!==false&&q.published!==false&&['vigente','nao_aplicavel'].includes(q.normative_status||'nao_aplicavel');
const qmap=()=>new Map([...allQuestions,...questions].map(q=>[q.id,q]));
function derive(){
 const by=new Map(), all=[];const qm=qmap();
 for(const a of [...attempts].sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)||a.id.localeCompare(b.id))){
  const q=qm.get(a.question_id);if(!q||q.version!==a.question_version)continue;
  const at=Date.parse(a.created_at);if(!Number.isFinite(at)||a.mode==='simulation')continue;const d=day(at),prev=by.get(q.id)||{rows:[],stage:0,xpDays:new Set()};
  const ok=a.chosen_index===q.correct_index,prevRow=prev.rows.at(-1);
  const stage=ok?(prevRow?.ok?prev.stage+(prevRow.day!==d&&at>=prevRow.due?1:0):1):0;
  const xp=ok&&!prev.xpDays.has(d)?(prevRow&&!prevRow.ok?15:prevRow&&prevRow.due<=at?10:5):0;
  const row={...a,ok,day:d,stage,xp,due:ok&&prevRow?.ok&&at<prevRow.due?prevRow.due:at+86400000*(ok?[1,3,7,14][Math.min(stage-1,3)]:1)};
  if(xp>0)prev.xpDays.add(d);prev.rows.push(row);prev.stage=stage;prev.last=row;by.set(q.id,prev);all.push(row)
 }
 return {by,all};
}
function invalidateStats(){derivedCache=null}
function stats(){
 if(!derivedCache||derivedCache.attempts!==attempts||derivedCache.count!==attempts.length||derivedCache.questions!==questions||derivedCache.allQuestions!==allQuestions){
  derivedCache={attempts,count:attempts.length,questions,allQuestions,value:derive()};
 }
 return derivedCache.value;
}
const last=(d,q)=>d.by.get(q.id)?.last;
const due=(d,q)=>!!last(d,q)&&last(d,q).due<=Date.now();
const error=(d,q)=>!!last(d,q)&&!last(d,q).ok;
function reset(){livingStop();pombinhoResting=false;sound?.stop();soundCelebration=null;studyFX=null;pombinho?.reset();pombinhoArea='';pombinhoEffect=null;edUI?.reset();invalidateStats();cpExpanded=false;sgReset();mapSelection=null;studioUI?.reset();rewardUI?.reset();spaceThemeOverride=null;cpReset();wrReset();simReset();tab='journey';confidence=null;missionReasons=new Map();epoch++;uid=null;profile=null;questions=[];allQuestions=[];attempts=[];seq=[];pending=null;selected=null;busy=false;}
function login(note=''){livingStop();pombinhoResting=false;
 screen='login';app.innerHTML='<section class="login-hero"><div class="eyebrow">PREPARAÇÃO PARA CONCURSOS · CAMPINAS</div><img class="login-art" src="icons/journey.svg" alt=""><h1>Preparação inteligente.<br><em>Estudo com estratégia.</em></h1><p>Questões, revisões, simulados e produção escrita em um só lugar.</p></section><form id="login" class="card login-card"><div class="eyebrow">SEU ESPAÇO DE ESTUDO</div><h2>Boas-vindas!</h2><p>Entre na sua conta individual para sincronizar seus estudos.</p><label for="email">E-mail</label><input id="email" type="email" required autocomplete="username"><label for="pass">Senha</label><input id="pass" type="password" required autocomplete="current-password"><label class="remember-control"><input id="remember" type="checkbox"><span><strong>Manter conectado neste dispositivo</strong><small>Use apenas em dispositivos pessoais. A senha não será armazenada pelo app.</small></span></label><button class="primary" type="submit">Entrar</button></form><p>Contas liberadas pelo administrador do projeto. Não envie sua senha pelo chat.</p><a href="local.html">Abrir versão local 0.1 (sem sincronização)</a>';msg(note);
 $('login').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;busy=true;const button=e.target.querySelector('button');button.disabled=true;msg('Autenticando…');try{authStore.choose($('remember').checked);const {error}=await sb.auth.signInWithPassword({email:$('email').value.trim(),password:$('pass').value});$('pass').value='';if(error)throw error;await boot();}catch{if(screen==='login')msg('Não foi possível entrar. Confira o e-mail, a senha, a liberação da conta ou as permissões de armazenamento do navegador.');}finally{busy=false;button.disabled=false;}});
}
async function readAll(table,query){
 const items=[];for(let offset=0;;offset+=500){let request=query(sb.from(table).select('*')).range(offset,offset+499);const {data,error}=await request;if(error)throw error;items.push(...data);if(data.length<500)return items;}
}
async function load(){
 const current=uid,e=epoch;const [qs,as]=await Promise.all([readAll('questions',q=>q.eq('published',true).order('id')),readAll('attempts',q=>q.eq('user_id',current).order('created_at').order('id'))]);if(uid!==current||e!==epoch)throw Error('Sessão alterada');allQuestions=qs;questions=qs.filter(eligibleQuestion);attempts=as;invalidateStats();
}
async function boot(){
 const e=++epoch;msg('Carregando conta…');let auth;try{auth=await sb.auth.getUser()}catch{auth={error:true}}if(e!==epoch)return;if(auth.error){screen='blocked';app.innerHTML='<section class="card"><h2>Não foi possível validar sua sessão.</h2><p>Confira a conexão. Seus rascunhos não foram descartados.</p><button data-a="retry" class="primary">Tentar novamente</button><button data-a="logout" class="secondary">Sair</button></section>';msg('Sessão não confirmada.');return}const data=auth.data;if(!data?.user){reset();login('Entre para continuar.');return}
 uid=data.user.id;
 const {data:pr,error:pe}=await sb.from('profiles').select('*').eq('user_id',uid).maybeSingle();
 if(e!==epoch)return;if(pe){screen='blocked';app.innerHTML='<h2>Não foi possível consultar sua conta.</h2><button data-a="retry">Tentar novamente</button><button data-a="logout">Sair</button>';msg('Sua sessão não foi apagada.');return}if(!pr){await sb.auth.signOut({scope:'local'});authStore.clear();reset();login('Conta ainda não autorizada no AprovaCamp.');return}
 profile=pr;try{await load();if(e!==epoch)return;await rewardUI?.load();if(e!==epoch)return;await edUI?.load();if(e===epoch)home()}catch{if(e===epoch){screen='blocked';app.innerHTML='<h2>Não foi possível carregar seus dados.</h2><button data-a="retry">Tentar novamente</button><button data-a="logout">Sair</button>';msg('Nenhuma resposta foi alterada.');}}
}
let tab='journey',confidence=null,missionReasons=new Map();
function metrics(d,now=Date.now()){
 const days=new Set(d.all.map(r=>r.day)),xp=d.all.reduce((a,r)=>a+r.xp,0);
 let streak=0,offset=0;const dateAt=i=>day(now-i*86400000);
 if(!days.has(dateAt(0))&&days.has(dateAt(1)))offset=1;
 while(days.has(dateAt(offset+streak)))streak++;
 const recovered=d.all.filter(r=>r.xp===15).length;
 return {xp,streak,days:days.size,level:1+Math.floor(xp/100),levelProgress:xp%100,recovered,correct:d.all.filter(r=>r.ok).length};
}
const tracksFor=()=>profile.pathway==='ciencias'?['comum','ciencias']:['comum','portugues','ingles'];
const glyph={comum:'◎',ciencias:'✳',portugues:'Aa',ingles:'EN'};
const meter=(value,label)=>'<div class="bar" role="progressbar" aria-label="'+esc(label)+'" aria-valuenow="'+Math.round(value)+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+Math.min(100,Math.max(0,value))+'%"></i></div>';
const action=(a,v,t,cls='')=>'<button class="'+cls+'" data-a="'+a+'" data-v="'+esc(v)+'">'+t+'</button>';
function topics(d,t){
 const groups=new Map();
 questions.filter(q=>q.track_id===t).forEach(q=>{if(!groups.has(q.topic))groups.set(q.topic,[]);groups.get(q.topic).push(q)});
 return [...groups].map(([topic,qs],i)=>{
  const seen=qs.filter(q=>last(d,q)).length,correct=qs.filter(q=>last(d,q)?.ok).length;
  const ev=Adaptive.evidence(qs,d);const consistent=ev.length>0&&ev.every(x=>x.state==='stable');const state=ev.length===1?Adaptive.label(ev[0].state):consistent?'Evidência consistente':'Competências em avaliação';
  return '<div class="node"><span class="node-dot '+(consistent?'done':'')+'">'+(consistent?'✓':String(i+1).padStart(2,'0'))+'</span><button class="topic" data-a="start" data-v="topic:'+esc(qs[0].id)+'"><strong>'+esc(topic)+'</strong><small>'+state+' · '+seen+'/'+qs.length+' exploradas</small><span class="topic-arrow">→</span></button></div>';
 }).join('');
}
function badges(m,d){
 const rules=[['01','Primeiro passo','Responder à primeira questão',d.all.length>=1],['02','Missão iniciada','Acertar uma questão',m.correct>=1],['03','Virada de jogo','Recuperar um erro com XP de revisão',m.recovered>=1],['04','Ritmo de estudo','Estudar em 3 dias consecutivos',m.streak>=3],['05','Centenário','Conquistar 100 XP',m.xp>=100],['06','Explorador','Praticar todas as trilhas disponíveis',tracksFor().every(t=>questions.some(q=>q.track_id===t&&last(d,q)))]];
 return rules.map(([n,t,desc,ok])=>'<article class="achievement '+(ok?'unlocked':'')+'"><div class="medal">'+(ok?'✓':n)+'</div><div><strong>'+t+'</strong><small>'+desc+'</small><small class="state">'+(ok?'Conquistada':'Em construção')+'</small></div></article>').join('');
}
function adaptivePanel(d){
 const ev=Adaptive.evidence(questions,d),needs=ev.filter(x=>x.state==='attention').length,unknown=ev.filter(x=>x.state==='new').length;
 const fresh=questions.filter(q=>!last(d,q)).length,plan=Adaptive.build(questions,d,{limit:Math.max(0,profile.daily_goal-new Set(d.all.filter(a=>a.day===today()).map(a=>a.question_id)).size),today:today()});
 const counts={review:0,weak:0,new:0};plan.forEach(x=>counts[x.kind]++);
 return '<section class="card adaptive"><div class="eyebrow">PLANO PERSONALIZADO · PRÉ-EDITAL</div><h2>O que estudar agora?</h2><div class="plan-grid"><span><b>'+counts.review+'</b><small>Revisão</small></span><span><b>'+counts.weak+'</b><small>Retomada</small></span><span><b>'+counts.new+'</b><small>Novas</small></span></div><p>'+needs+' competências requerem atenção · '+unknown+' ainda não avaliadas.</p><p class="note">A missão mistura revisão, retomada e novas questões quando disponíveis. Não antecipa acertos ainda dentro do intervalo de revisão.</p>'+action('start','diagnostic',fresh?'Diagnóstico inicial · '+fresh+' questões disponíveis':'Diagnóstico inicial concluído','secondary')+'</section>';
}
function evidencePanel(d){
 const ev=Adaptive.evidence(questions,d);
 return '<section class="card"><div class="eyebrow">EVIDÊNCIAS DE APRENDIZAGEM</div><h2>Seu diagnóstico por competência</h2><p class="note">Acurácia recente e retenção observada não equivalem à probabilidade de passar. Uma questão isolada não demonstra domínio.</p><div class="evidence-grid">'+ev.map(e=>'<article class="evidence"><div class="eyebrow">'+esc(names[e.track])+'</div><h3>'+esc(e.name)+'</h3><span class="evidence-state '+e.state+'">'+Adaptive.label(e.state)+'</span><p>'+e.distinct+'/'+e.available+' questões distintas · '+e.days+' dias de prática</p><small>Acertos recentes: '+(e.recent===null?'sem dados':Math.round(100*e.recent)+'% ('+Math.min(e.observations,10)+' observações)')+'</small><small>Retenção em revisão: '+(e.retention===null?'sem dados':Math.round(100*e.retention)+'% ('+e.delayed+' revisões)')+'</small><small>'+e.overdue+' revisões vencidas'+(e.confidentErrors?' · '+e.confidentErrors+' erros com alta confiança':'')+'</small>'+(e.available<3?'<p class="note">Banco ainda insuficiente para evidência consistente.</p>':'')+'</article>').join('')+'</div></section>';
}

function spaceStore(){try{return window.localStorage}catch{return null}}
function currentSpaceTheme(){return rewardUI?.preferences()?.theme||spaceThemeOverride||ACExperience.getTheme(uid,spaceStore())}
function home(){
 livingStop();
 pombinho?.stop();studyFX=null;soundCelebration=null;
 const legacy=$('sgLegacy');if(legacy&&typeof legacy.open==='boolean')cpExpanded=legacy.open;
 screen='home';pending=null;const d=stats(),m=metrics(d),r=d.all,goal=profile.daily_goal,localDay=today(),n=new Set(r.filter(x=>x.day===localDay).map(x=>x.question_id)).size,percent=Math.min(100,100*n/goal),review=questions.filter(q=>due(d,q)).length,errors=questions.filter(q=>error(d,q)).length;
 let body='';
 if(tab==='journey'){
 body='<div class="mission"><div class="mission-art" aria-hidden="true"></div><div class="eyebrow">'+uiIcon('spark')+' MISSÃO DE HOJE</div><h2>'+(n>=goal?'Meta concluída!':'Um passo mais perto.')+'</h2><p>'+Math.min(n,goal)+' de '+goal+' questões praticadas hoje</p>'+meter(percent,'Meta diária')+action('start',n>=goal?'review':'daily',n>=goal?'Revisar conteúdos':'Continuar missão','primary')+'</div><section class="capi-callout pombinho-callout"><span data-pombinho-host class="pombinho-small"><img src="icons/pombinho.svg" alt=""></span><div><div class="eyebrow">O NINHO · POMBINHO</div><h3>'+ (n>=goal?'Meta diária alcançada.':'O seu refúgio está crescendo.')+'</h3><p data-pombinho-message>Que bom te ver por aqui.</p>'+action('tab','space','Visitar o Ninho','secondary')+'</div></section>'+adaptivePanel(d)+'<div class="quick-grid">'+action('start','review','<span class="quick-icon">'+uiIcon('review')+'</span><strong>'+review+'</strong><small>Revisões vencidas</small>','quick')+action('start','errors','<span class="quick-icon">'+uiIcon('error')+'</span><strong>'+errors+'</strong><small>Caderno de erros</small>','quick')+'</div>'+ACAdventure.render(ACAdventure.model(questions,d,tracksFor(),Adaptive),mapSelection);
 }else if(tab==='progress'){
 body='<section class="card"><div class="eyebrow">EVOLUÇÃO</div><h2>Nível '+m.level+'</h2><p>'+m.levelProgress+' / 100 XP para o próximo nível</p>'+meter(m.levelProgress,'Próximo nível')+'<div class="stats"><span><b>'+m.days+'</b>Dias ativos</span><span><b>'+r.length+'</b>Respostas</span><span><b>'+(r.length?Math.round(100*m.correct/r.length)+'%':'—')+'</b>Acertos</span></div></section>'+evidencePanel(d)+(rewardUI?rewardUI.render():'<h2>Conquistas</h2><div class="achievements">'+badges(m,d)+'</div>')+'<details class="card"><summary>Indicadores da versão anterior</summary><div class="achievements">'+badges(m,d)+'</div><p class="note">A sequência indica o ritmo atual, não uma medalha permanente.</p></details>';
 }else if(tab==='space'){
 body=pombinhoNest()+(studioUI?studioUI.render(profile.pathway,currentSpaceTheme()):ACExperience.render(m,d,questions,tracksFor(),profile.pathway,currentSpaceTheme()))+(rewardUI?rewardUI.render():'');
 }else if(tab==='coop'){
 body=sgPanel()+'<details id="sgLegacy" class="card sg-legacy" '+(cpExpanded?'open':'')+'><summary>Parcerias individuais</summary>'+cpPanel()+'</details>';
 }else if(tab==='writing'){
 body=wrPanel();
 }else if(tab==='simulations'){
 body=simPanel();
 }else if(tab==='editorial'){
 body=edUI?.render()||'<section class="card"><h2>Central indisponível</h2></section>';
 }else{
 body='<section class="card"><h2>Minha conta</h2><p class="note">'+(authStore?.isRemembered()?'Sessão persistente neste dispositivo. Saia da conta ao usar um equipamento compartilhado.':'Sessão temporária. Para manter conectado, saia e entre novamente marcando a opção.')+'</p><p>'+esc(profile.display_name)+' · '+(profile.pathway==='ciencias'?'Ciências':'Português e Inglês')+'</p>'+action('refresh','','Atualizar da nuvem','secondary')+action('export','','Exportar histórico e textos privados (JSON)','secondary')+action('logout','','Sair da conta','secondary')+'</section><section class="card"><h2>Instalar o AprovaCamp</h2><p>Use o menu do navegador e escolha Instalar aplicativo ou Adicionar à tela inicial, quando disponível. No iPhone, use Compartilhar → Adicionar à Tela de Início.</p><button data-a="install" class="primary">Instalar / ver instruções</button><p class="note">O modo nuvem exige internet. Dados pessoais e respostas não são armazenados no cache offline.</p><a href="local.html">Versão local 0.1 (histórico independente)</a></section>'+(rewardUI?rewardUI.settings({soundscape:true}):'')+soundSettings()+pombinhoSettings()+(edUI?.entry()||'');
 }
 app.innerHTML='<div class="welcome '+(tab==='journey'?'':'welcome-compact ') +(profile.pathway==='ciencias'?'welcome-science':'welcome-languages')+'"><div class="welcome-copy"><div class="eyebrow">JORNADA PRÉ-EDITAL · CAMPINAS</div><h1>Olá, '+esc(profile.display_name)+'.</h1><p>'+ (profile.pathway==='ciencias'?'Explorar. Investigar. Evoluir.':'Ler o mundo. Transformar pela linguagem.')+'</p><span class="level">'+uiIcon('spark')+' NÍVEL '+m.level+'</span></div><div class="profile-orbit" aria-hidden="true">'+uiIcon(profile.pathway==='ciencias'?'ciencias':'ingles')+'</div></div><div class="scoreboard"><div><span class="score-icon">'+uiIcon('spark')+'</span><b>'+m.xp+'</b><small>XP total</small></div><div><span class="score-icon warm">'+uiIcon('flame')+'</span><b>'+m.streak+'</b><small>Dias seguidos</small></div><div><span class="score-icon">'+uiIcon('target')+'</span><b>'+(r.length?Math.round(100*m.correct/r.length)+'%':'—')+'</b><small>Acertos</small></div></div><nav class="tabs" aria-label="Áreas do aplicativo">'+[['journey','Jornada'],['progress','Evolução'],['space','O Ninho'],['simulations','Simulados'],['writing','Escrita'],['coop','Parcerias'],['settings','Conta']].map(([id,label])=>'<button data-a="tab" data-v="'+id+'" aria-current="'+(tab===id?'page':'false')+'">'+uiIcon(id)+'<span>'+label+'</span></button>').join('')+'</nav><div id="acArea" class="ac-area" tabindex="-1" aria-label="Conteúdo da área selecionada">'+(rewardUI?.notice()||'')+body+'</div>';
 if(tab==='journey'||tab==='space'){const area=tab==='space'?'nest':'home';if(pombinhoArea!==area){pombinhoResting=false;pombinhoEffect=pombinhoEvent(area==='nest'?'nest':'arrival');pombinhoArea=area;}pombinhoShow(pombinhoEffect,pombinhoResting?'sleep':'idle');livingResume()}else{pombinhoArea=tab;pombinhoResting=false;pombinhoEffect=null;}
 msg('Histórico carregado · '+attempts.length+' respostas na conta');
}
async function start(v){
 const e=epoch;await load();if(e!==epoch)return;let d=stats();const topic=v.startsWith('topic:')?questions.find(q=>q.id===v.slice(6)):null;const competency=v.startsWith('competency:')?ACAdventure.selectQuestions(questions,tracksFor(),v.slice(11)):null;
 missionReasons=new Map();
 if(v==='daily'||v==='diagnostic'){
  const done=new Set(d.all.filter(x=>x.day===today()).map(x=>x.question_id)).size;
  const plan=Adaptive.build(questions,d,{limit:v==='diagnostic'?Adaptive.config.diagnosticLimit:Math.max(0,profile.daily_goal-done),today:today(),diagnostic:v==='diagnostic'});
  seq=plan.map(x=>x.q);plan.forEach(x=>missionReasons.set(x.q.id,x.reason));
 }else{
  seq=competency??questions.filter(q=>v==='review'?due(d,q):v==='errors'?error(d,q):topic?q.track_id===topic.track_id&&q.topic===topic.topic:q.track_id===v);
  const rank=q=>due(d,q)?0:error(d,q)?1:!last(d,q)?2:3;seq.sort((a,b)=>rank(a)-rank(b)||a.id.localeCompare(b.id));
 }
 if(!seq.length){home();msg('Nenhuma questão disponível neste modo agora.');return}
 mode=['daily','review','errors','diagnostic'].includes(v)?v:'track';soundCelebration=null;studyFX=null;pos=0;selected=null;pending=null;confidence=null;earned=0;started=Date.now();pombinhoEvent('study');quiz();studyEnter();
}
function quiz(){
 pombinho?.stop();screen='quiz';const q=seq[pos];app.innerHTML='<button class="back" data-a="home" '+(pending?'disabled':'')+'>← Jornada</button><p class="eyebrow">'+esc(names[q.track_id])+' · '+esc(q.topic)+' · '+(pos+1)+'/'+seq.length+'</p>'+(missionReasons.has(q.id)?'<p class="note">'+esc(missionReasons.get(q.id))+'</p>':'')+''+meter((pos+(selected!==null?1:0))/seq.length*100,'Progresso do treino')+'<h2 class="question-title" tabindex="-1">'+esc(q.prompt)+'</h2>'+(selected===null&&!pending?'<fieldset class="confidence"><legend>Qual sua confiança na resposta? (opcional)</legend><div class="confidence-options">'+[1,2,3,4,5].map(n=>'<button type="button" data-a="confidence" data-v="'+n+'" aria-pressed="'+(confidence===n)+'" class="'+(confidence===n?'active':'')+'">'+n+'</button>').join('')+'</div><small>1 = chute · 5 = muita certeza</small></fieldset>':'')+q.options.map((a,i)=>'<button data-a="answer" data-v="'+i+'" class="option '+(selected!==null?(i===q.correct_index?'good':i===selected?'bad':''):'')+'" '+(selected!==null||pending?'disabled':'')+'><span class="letter">'+String.fromCharCode(65+i)+'</span><span>'+esc(a)+(selected!==null?'<small class="option-state">'+(i===q.correct_index?'Gabarito':i===selected?'Sua resposta · incorreta':'')+'</small>':'')+'</span></button>').join('')+(selected===null?(pending?'<button class="primary" data-a="retryAnswer">Repetir salvamento</button><p>A resposta permanece pendente até confirmação do servidor.</p>':''):'<div class="card answer-feedback '+(selected===q.correct_index?'feedback-good':'feedback-review')+'"><div class="feedback-symbol">'+uiIcon(selected===q.correct_index?'check':'review')+'</div><h2 tabindex="-1" id="acFeedbackTitle">'+(selected===q.correct_index?'Correto!':'Vamos entender o erro.')+'</h2>'+q.feedback.map((f,i)=>'<p>'+String.fromCharCode(65+i)+(i===q.correct_index?' ✓':'')+' — '+esc(f)+'</p>').join('')+'<div class="eyebrow">REFERÊNCIA DE ESTUDO</div><small>'+esc(q.source_ref)+'</small><p class="note">'+(q.content_meta?.review_status==='revisao_ia'?'Autoral · estilo FCC · revisão editorial por IA; revisão humana pendente.':'Autoral · lote experimental anterior.')+' · Dificuldade estimada '+esc(q.difficulty)+'/5</p>'+(q.content_meta?.skill?'<p class="note">Competência: '+esc(q.content_meta.skill)+'</p>':'')+(q.source_url&&/^https:\/\//.test(q.source_url)?'<p><a href="'+esc(q.source_url)+'" target="_blank" rel="noopener noreferrer">Consultar referência</a></p>':'')+'</div>'+soundBanner()+'<button class="primary" data-a="next">'+(pos===seq.length-1?'Concluir':'Próxima questão')+'</button>');
}
async function answer(i){
 if(selected!==null)return;const q=seq[pos];if(!pending){if(!Number.isInteger(i)||i<0||i>4)return;pending={id:crypto.randomUUID(),user_id:uid,question_id:q.id,question_version:q.version,chosen_index:i,confidence,duration_ms:Math.min(86400000,Math.max(0,Date.now()-started)),mode};}
 const record=pending,e=epoch;quiz();msg('Salvando resposta na nuvem…');
 const {data,error:failure}=await sb.from('attempts').insert(record).select('*').single();if(e!==epoch)return;let saved=data;
 if(failure){if(failure.message?.includes('question not eligible')){pending=null;await load();if(e!==epoch)return;home();msg('Esta questão não está mais disponível para treino. Nenhuma resposta nova foi registrada.');return}if(failure.code==='23505'){const result=await sb.from('attempts').select('*').eq('id',record.id).maybeSingle();if(e!==epoch)return;saved=result.data;if(!saved||saved.user_id!==uid||saved.question_id!==record.question_id||saved.question_version!==record.question_version||saved.chosen_index!==record.chosen_index)throw Error('Resposta não confirmada');}else throw failure;}
 if(!saved)throw Error('Resposta não confirmada');
 const fresh=!attempts.some(a=>a.id===saved.id),before=soundSnapshot(stats());if(fresh){attempts.push(saved);invalidateStats()}
 selected=record.chosen_index;pending=null;const d=stats(),xp=d.all.find(r=>r.id===saved.id)?.xp||0;earned+=xp;
 soundCelebration=null;studyFX=null;
 const after=soundSnapshot(d),ok=selected===q.correct_index;
 if(fresh&&typeof ACSoundscape!=='undefined'){const events=ACSoundscape.outcome(before,after,ok,xp,profile.daily_goal);soundCelebration=events.includes('level')?'level':events.includes('mission')?'mission':null;void sound?.play(events,{id:'attempt:'+saved.id});}
 if(fresh&&typeof ACStudyFX!=='undefined')studyFX=ACStudyFX.model({before,after,ok,xp,goal:profile.daily_goal,celebrations:studyVisuals()});
 pombinhoEffect=fresh?pombinhoEvent('answer',{id:'attempt:'+saved.id,confirmed:true,ok,recovered:xp===15,mission:before.done<profile.daily_goal&&after.done>=profile.daily_goal,level:after.level>before.level}):null;
 quiz();if(studyFX&&typeof ACStudyFX!=='undefined')ACStudyFX.animate(app,studyFX);if(fresh){pombinhoArea='feedback';pombinhoShow(pombinhoEffect)}msg('Resposta salva na nuvem.');
}
async function logout(){if((pending||simDraft||wrDraft||wrPending||wrReviewPending||acUpdateState().storedSim||acUpdateState().storedWriting)&&!window.confirm('Há uma atividade ou rascunho não concluído nesta aba. Sair pode descartá-lo. Deseja sair mesmo assim?'))return;const {error}=await sb.auth.signOut({scope:'local'});if(error)throw error;authStore.clear();reset();login('Sessão encerrada neste dispositivo.');}
async function download(){const owner=uid,e=epoch;const own=q=>q.eq('user_id',owner).order('created_at').order('id');const [exportAttempts,exportSimulations,exportVersions,exportReviews,exportAwards,exportPreferences,exportStudio]=await Promise.all([...['attempts','simulation_runs','writing_versions','writing_reviews'].map(t=>readAll(t,own)),readAll('reward_awards',q=>q.eq('user_id',owner).order('reward_id')),readAll('reward_preferences',q=>q.eq('user_id',owner)),readAll('studio_inventory',q=>q.eq('user_id',owner).order('item_id'))]);if(e!==epoch||uid!==owner)return;const blob=new Blob([JSON.stringify({version:5,exported_at:new Date().toISOString(),profile:{display_name:profile.display_name,pathway:profile.pathway},attempts:exportAttempts,simulations:exportSimulations,writing_versions:exportVersions,writing_reviews:exportReviews,reward_awards:exportAwards,reward_preferences:exportPreferences,studio_inventory:exportStudio},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='aprovacamp-historico.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function restoreActionFocus(a,v,b,previousScreen,keyboard){
 if(a==='mapAxis')return;
 if(a==='answer'||a==='retryAnswer'){const feedback=$('acFeedbackTitle');if(feedback){feedback.focus?.();return}const retry=app.querySelector?.('[data-a="retryAnswer"]');if(retry){retry.focus?.();return}}
 if(a==='tab'){ $('acArea')?.focus?.();return }
 if(a==='next'||a==='start'||screen!==previousScreen){const h=app.querySelector?.('.question-title,h1,h2');if(h){h.setAttribute('tabindex','-1');h.focus();return}}
 if(!keyboard||b.isConnected)return;
 const replacement=Array.from(app.querySelectorAll?.('button[data-a]')||[]).find(x=>x.dataset.a===a&&x.dataset.v===v&&!x.disabled);
 if(replacement){replacement.focus();return}const h=$('acArea')||app.querySelector?.('h1,h2');if(h){h.setAttribute('tabindex','-1');h.focus?.()}
}
app.addEventListener('input',e=>{if(e.target.id==='pombinhoVolume'&&tab==='settings'&&pombinho){const p=pombinho.configure({voiceVolume:Number(e.target.value)/100});const out=$('pombinhoVolumeValue');if(out)out.textContent=Math.round(p.voiceVolume*100)+'%';return}if(e.target.id!=='acSoundVolume'||tab!=='settings'||!sound)return;const p=sound.configure({volume:Number(e.target.value)/100});const out=$('acSoundValue');if(out)out.textContent=Math.round(p.volume*100)+'%';for(const b of app.querySelectorAll('button[data-a="soundPreview"]'))b.disabled=!p.enabled||p.volume===0;});
app.addEventListener('click',async e=>{const b=e.target.closest('button[data-a]');if(!b||busy||b.disabled)return;const a=b.dataset.a,v=b.dataset.v,previousScreen=screen,actionEpoch=epoch,keyboard=e.detail===0;living?.stop();pombinho?.stopVoice();if(['answer','retryAnswer','soundPreview'].includes(a))void sound?.prime();busy=true;b.disabled=true;try{
 if(a.startsWith('sg'))await sgHandle(a,v);
 else if(a.startsWith('cp'))await cpHandle(a,v);
 else if(a.startsWith('wr'))await wrHandle(a,v);
 else if(a.startsWith('sim'))await simHandle(a,v);
 else if(a==='logout')await logout();
 else if(a==='retry')await boot();
 else if(a==='refresh'||a==='home'){const e=epoch;if(a==='refresh'){await load();if(e!==epoch)return;await rewardUI?.load();if(e!==epoch)return;await edUI?.load()}if(e!==epoch)return;if(a==='refresh')await studioUI?.load();if(e!==epoch)return;if(tab==='coop'){await cpLoad();if(e===epoch)await sgLoad()}if(e===epoch)home()}
 else if(a==='start')await start(v);
 else if(a==='edOpen'||a==='edAccess'||a==='edRefresh'){const e=epoch;const ok=await edUI?.load();if(e!==epoch)return;if(edUI?.access())tab='editorial';else tab='settings';home();if(!ok)msg('Não foi possível confirmar a autorização editorial.');else if(!edUI?.access())msg('Sua conta não possui autorização editorial.');}
 else if(a==='edReleaseBack'&&tab==='editorial'){edUI?.releaseBack();home()}
 else if(['edRelease','edReleasePreview','edReleaseActivate'].includes(a)&&tab==='editorial'){const e=epoch;let result;if(a==='edRelease')result=await edUI?.releaseLoad();else if(a==='edReleasePreview')result=await edUI?.releasePreview(v);else{if(!$('edReleaseConfirm')?.checked){msg('Confirme sua decisão humana.');return}if(!window.confirm('Ativar esta revisão documental? Nenhuma questão será publicada.'))return;result=await edUI?.releaseActivate(true)}if(e!==epoch||result?.stale)return;home();msg(result?.note||'Operação não confirmada.')}
 else if(a==='edLibraryBack'&&tab==='editorial'){edUI?.libraryBack();home()}
 else if(a==='edLibraryOpen'&&tab==='editorial'){edUI?.librarySelect(v);home()}
 else if(['edLibrary','edLibrarySave','edLibraryReview','edLibraryStage','edLibraryManifest'].includes(a)&&tab==='editorial'){const e=epoch;let result;
 if(a==='edLibrary')result=await edUI?.libraryLoad();
 else if(a==='edLibrarySave'){if(!window.confirm('Salvar candidatos privados sem aceitar fontes?'))return;result=await edUI?.librarySave(true)}
 else if(a==='edLibraryReview'){if(!$('edDocHuman')?.checked){msg('Confirme sua decisão humana.');return}if(!window.confirm('Registrar seu parecer documental? Ele não libera fontes para o planejador.'))return;result=await edUI?.libraryReview({confirmed:true,decision:$('edDocDecision')?.value,notes:$('edDocNotes')?.value,source_reopened:$('edDocSource')?.checked===true,normative_rechecked:$('edDocNorm')?.checked===true,conflicts_checked:$('edDocConflict')?.checked===true})}
 else if(a==='edLibraryStage'){const ids=Array.from(document.querySelectorAll('[data-doc-stage]:checked')).map(x=>x.value);if(!ids.length){msg('Selecione candidatos recomendados.');return}if(!window.confirm('Preparar proposta privada de revisão, sem ativar o catálogo?'))return;result=await edUI?.libraryStage(ids,true)}
 else result=await edUI?.libraryManifest(v);if(e!==epoch||result?.stale)return;home();msg(result?.note||'Operação não confirmada.')}
 else if(a==='edLibraryCopy'&&tab==='editorial'){const el=$('edDocManifest');if(!el)return;const e=epoch;try{await navigator.clipboard.writeText(el.value);if(e===epoch)msg('Manifesto privado copiado.')}catch{if(e===epoch){el.focus();el.select();msg('Seleção pronta. Copie com Ctrl+C.')}}}
 else if(a==='edResearchBack'&&tab==='editorial'){edUI?.researchBack();home()}
 else if(a==='edResearch'&&tab==='editorial'){const e=epoch,result=await edUI?.researchLoad();if(e!==epoch||result?.stale)return;home();msg(result?.note||'Pesquisa indisponível.')}
 else if(a==='edResearchBuild'&&tab==='editorial'){const result=edUI?.researchBuild($('edResearchTrack')?.value,$('edResearchStage')?.value,$('edResearchLimit')?.value);if(result?.ok)home();msg(result?.note||'Encomenda indisponível.')}
 else if(a==='edResearchIntake'&&tab==='editorial'){const result=edUI?.researchIntake($('edResearchRaw')?.value);home();msg(result?.note||'Triagem indisponível.')}
 else if(['edResearchCopy','edResearchExportCopy'].includes(a)&&tab==='editorial'){const el=$(a==='edResearchCopy'?'edResearchOrder':'edResearchExport');if(!el)return;const e=epoch;try{await navigator.clipboard.writeText(el.value);if(e===epoch)msg('Texto copiado.')}catch{if(e===epoch){el.focus();el.select();msg('Seleção pronta. Copie com Ctrl+C.')}}}
 else if(a==='edPlannerBack'&&tab==='editorial'){edUI?.plannerBack();home()}
 else if(a==='edPlanner'&&tab==='editorial'){const e=epoch,result=await edUI?.plannerLoad();if(e!==epoch||result?.stale)return;home();msg(result?.note||'Planejador atualizado.')}
 else if(a==='edPlannerBuild'&&tab==='editorial'){const result=edUI?.plannerBuild($('edPlanSize')?.value,$('edPlanMode')?.value,$('edPlanBatch')?.value);home();msg(result?.note||'Encomenda não gerada.')}
 else if(a==='edPlannerCopy'&&tab==='editorial'){const el=$('edPlanOrder');if(!el)return;try{await navigator.clipboard.writeText(el.value);msg('Encomenda copiada.')}catch{el.focus();el.select();msg('Seleção pronta. Copie com Ctrl+C.')}}
 else if(a==='edDeskBack'&&tab==='editorial'){edUI?.deskBack();home()}
 else if(['edDesk','edDeskOpen','edDeskCorrect','edDeskPublish'].includes(a)&&tab==='editorial'){
 const e=epoch;let result;
 if(a==='edDesk')result=await edUI?.deskList();
 else if(a==='edDeskOpen')result=await edUI?.deskOpen(v);
 else{const confirmed=$('edDeskConfirm')?.checked===true;if(!confirmed){msg('Confirme a decisão administrativa.');return}if(!window.confirm(a==='edDeskPublish'?'Publicar esta questão para os estudantes?':'Criar nova revisão privada e invalidar os pareceres anteriores para publicação?'))return;result=await edUI?.deskAct(a==='edDeskPublish'?'publish':'correct',{confirmed,reason:$('edDeskReason')?.value,raw:$('edDeskDraft')?.value})}
 if(e!==epoch||result?.stale)return;if(result?.ok||result?.redraw)home();msg(result?.note||'Mesa atualizada.');
 }
 else if(a==='edStationBack'&&tab==='editorial'){edUI?.stationBack();home()}
 else if(['edStation','edStationOpen','edAssign','edCancel','edDeclare','edResolve','edReview'].includes(a)&&tab==='editorial'){
 const e=epoch;let result;
 if(a==='edStation')result=await edUI?.stationList();
 else if(a==='edStationOpen')result=await edUI?.stationOpen(v);
 else if(a==='edAssign'){const reviewer=$('edCandidate-'+v)?.value;if(!reviewer){msg('Selecione um revisor.');return}if(!window.confirm('Atribuir esta questão ao revisor selecionado?'))return;result=await edUI?.stationAct('assign',{revision_id:v,reviewer_id:reviewer})}
 else if(a==='edCancel'){if(!window.confirm('Cancelar esta atribuição ainda não resolvida?'))return;result=await edUI?.stationAct('cancel',{assignment_id:v})}
 else if(a==='edDeclare'){if(!window.confirm('Registrar exposição prévia e cancelar esta atribuição?'))return;result=await edUI?.stationAct('exposed',{assignment_id:v})}
 else if(a==='edResolve'){const val=document.querySelector('input[name="edAnswer"]:checked')?.value;if(!window.confirm('Registrar sua resolução definitiva? Depois não será possível alterá-la.'))return;result=await edUI?.stationAct('resolve',{assignment_id:v,answer:val===undefined?null:Number(val),reasoning:$('edReason')?.value,independent:$('edIndependent')?.checked===true})}
 else {if(!window.confirm('Registrar parecer definitivo? Isso não publica a questão.'))return;const rubric=Object.fromEntries(['alignment','accuracy','cognitive_demand','distractors','feedback','traceability'].map(k=>{const x=$('edRubric-'+k)?.value;return [k,x===''||x===undefined?null:Number(x)]}));result=await edUI?.stationAct('review',{assignment_id:v,rubric,notes:$('edNotes')?.value,outcome:$('edOutcome')?.value,evidence_checked:Array.from(document.querySelectorAll('[data-ed-evidence]:checked')).map(x=>x.value),non_isomorphic:$('edDiverse')?.checked===true,normative_rechecked:$('edNorm')?.checked===true,human_confirmed:$('edHuman')?.checked===true})}
 if(e!==epoch||result?.stale)return;if(result?.ok||result?.redraw)home();msg(result?.note||'Operação não confirmada.');
 }
 else if(a==='edPreview'&&tab==='editorial'){const e=epoch,file=$('edFile')?.files?.[0],batch=$('edBatch')?.value;let raw=$('edJson')?.value||'';if(file){if(file.size>262144){msg('Arquivo excede 256 KiB.');return}raw=await file.text();if(e!==epoch)return}const result=await edUI?.preview(batch,raw);if(e!==epoch||result?.stale)return;home();msg(result?.note||'Prévia não confirmada.');}
 else if(a==='edCommit'&&tab==='editorial'){if(!window.confirm('Importar os itens desta prévia como rascunhos privados? Nenhum item será publicado.'))return;const e=epoch,result=await edUI?.commitPreview(true);if(e!==epoch||result?.stale)return;home();msg(result?.note||'Importação não confirmada.');}
 else if(a==='edDiscard'&&tab==='editorial'){edUI?.discard();home();msg('Prévia descartada. Nenhum rascunho importado.');}
 else if(a==='edCreate'&&tab==='editorial'){const e=epoch,result=await edUI?.add($('edCode')?.value,$('edTitle')?.value);if(e!==epoch||result?.stale)return;home();msg(result?.note||'Operação não confirmada.');}
 else if(a==='mapAxis'&&tab==='journey'){mapSelection=ACAdventure.selected(ACAdventure.model(questions,stats(),tracksFor(),Adaptive),v)?.id||null;home();$('adv-detail-title')?.focus();}
 else if(a==='tab'&&['journey','progress','space','simulations','writing','coop','settings'].includes(v)){if(tab==='editorial')edUI?.discard();tab=v;if(v==='simulations')await simLoad();if(v==='writing')await wrLoad();if(v==='coop'){const e=epoch;await load();if(e!==epoch)return;await cpLoad();if(e!==epoch)return;await sgLoad()}if(['progress','space','settings'].includes(v))await rewardUI?.load();if(v==='space'&&uid)await studioUI?.load();if(uid&&profile)home()}
 else if(a==='spaceTheme'&&['midnight','botanical','lavender'].includes(v)){if(!await rewardUI?.set('theme',v)){msg('Não foi possível salvar o tema na nuvem. Tente sincronizar.');return}ACExperience.setTheme(uid,v,spaceStore());home()}
 else if(a==='studioRefresh'&&tab==='space'){const e=epoch;await rewardUI?.load();if(e!==epoch)return;const ok=await studioUI?.load();if(e!==epoch)return;home();if(!ok)msg('Não foi possível sincronizar o inventário. Tente novamente.');}
 else if(a==='studioEquip'&&tab==='space'){const e=epoch,ok=await studioUI?.toggle(v);if(e!==epoch)return;home();if(!ok)msg('Não foi possível confirmar a alteração. Sincronize e tente novamente.');}
 else if(a==='rewardRefresh'){const e=epoch;await rewardUI?.load();if(e!==epoch)return;if(tab==='space')await studioUI?.load();if(e===epoch)home()}
 else if(a==='rewardDismiss'){rewardUI?.dismiss();if(screen==='result'){b.closest('.rw-celebrate')?.remove()}else home()}
 else if(a==='rewardCelebrations'){const p=rewardUI?.preferences();if(!p||!await rewardUI.set('celebrations',!p.celebrations)){msg('Não foi possível salvar a preferência.');return}home()}
 else if(a==='pombinhoAutonomy'&&tab==='settings'&&pombinho){pombinho.configure({autonomy:!pombinho.preferences().autonomy});home()}
 else if(a==='pombinhoArt'&&tab==='settings'&&pombinho){pombinho.configure({art:pombinho.preferences().art==='detailed'?'light':'detailed'});home()}
 else if(a==='pombinhoVoice'&&tab==='settings'&&pombinho){pombinho.configure({voice:!pombinho.preferences().voice});home()}
 else if(['pombinhoTap','pombinhoWalk','pombinhoRest'].includes(a)&&tab==='space'&&screen==='home'&&pombinho){const kind=a==='pombinhoRest'?'rest':a==='pombinhoTap'?'tap':'nest';const effect=pombinhoEvent(kind,{},a==='pombinhoTap');if(effect?.kind!=='quiet'&&effect?.kind!=='ignored'){pombinhoEffect=effect;pombinhoResting=a==='pombinhoRest';pombinhoShow(effect,a==='pombinhoWalk'?'walk':undefined);if(effect?.audio?.length){sound?.stop();pombinho.playVoice(effect)}}}
 else if(a==='soundToggle'&&tab==='settings'&&sound){const p=sound.configure({enabled:!sound.settings().enabled});if(p.enabled)void sound.prime();home()}
 else if(a==='soundPreview'&&tab==='settings'&&sound){const result=await sound.play(v);if(!result.played&&result.reason!=='priority'&&result.reason!=='superseded')msg('Som indisponível ou bloqueado. Confira o volume e tente novamente.');}
 else if(a==='install'){if(installPrompt){const prompt=installPrompt;installPrompt=null;await prompt.prompt();await prompt.userChoice;}else msg('No menu do navegador, procure Instalar aplicativo ou Adicionar à tela inicial.');}
 else if(a==='confidence'&&selected===null&&!pending){confidence=Number(v);quiz()}
 else if(a==='answer')await answer(Number(v));
 else if(a==='retryAnswer')await answer();
 else if(a==='next'){soundCelebration=null;studyFX=null;if(++pos<seq.length){selected=null;pending=null;confidence=null;started=Date.now();quiz();studyEnter();msg('')}else{const e=epoch;await rewardUI?.load();if(e!==epoch)return;await studioUI?.load();if(e!==epoch)return;screen='result';app.innerHTML='<section class="finish-hero"><div class="finish-capi pombinho-finish" data-pombinho-host><img src="icons/pombinho.svg" alt=""></div><div class="finish-symbol">'+uiIcon('check')+'</div><div class="eyebrow">MAIS UM PASSO</div><h1>Treino concluído!</h1><p data-pombinho-message>O progresso se constrói um dia de cada vez.</p></section><div class="card"><h2>'+seq.length+' questões · +'+earned+' XP</h2><p>Respostas salvas e revisões calculadas.</p></div><button class="primary" data-a="home">Voltar à jornada</button>'+(rewardUI?.notice()||'');pombinhoArea='result';pombinhoEffect=pombinhoEvent('finish');pombinhoShow(pombinhoEffect);msg('')}}
 else if(a==='export'){if(window.confirm('Exportar seu histórico, incluindo textos e correções privadas, para este dispositivo?'))await download();}
 }catch(err){msg((a.startsWith('cp')||a.startsWith('sg'))?(err instanceof Error?err.message:'Operação cooperativa não confirmada. Atualize e tente novamente.'):a.startsWith('wr')?(err instanceof Error?err.message:'Não foi possível concluir a operação de escrita.'):a.startsWith('sim')?'Não foi possível concluir a operação. Se houver entrega pendente, retome e tente novamente.':pending?'Não foi possível confirmar o salvamento. Use Repetir salvamento quando a conexão voltar.':'Falha de conexão ou sessão. Tente novamente.');}finally{if(actionEpoch===epoch){busy=false;b.disabled=false;restoreActionFocus(a,v,b,previousScreen,keyboard);livingResume()}else if(a==='retry'){busy=false;b.disabled=false;livingResume()}}});
async function init(){
 if(!window.supabase){app.innerHTML='<h2>Não foi possível carregar a conexão.</h2><p>Recarregue a página ou use a versão local.</p><a href="local.html">Modo local 0.1</a>';return}
 authStore=ACSession.browser();
 sb=window.supabase.createClient('https://jkvfflrkbwgcckziyolf.supabase.co','sb_publishable_lddEMnrMvcqUdjhBDctytA_D49rkb_g',{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:ACSession.KEY,storage:authStore.storage}});
 rewardUI=ACRewards.create({client:sb,identity:()=>({uid,epoch}),localTheme:id=>ACExperience.getTheme(id,spaceStore())});
 studioUI=ACStudio.create({client:sb,identity:()=>({uid,epoch}),scene:ACExperience.scene});
 edUI=ACEditorial.create({client:sb,identity:()=>({uid,epoch})});
 sb.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){try{authStore.clear()}catch{}if(uid){reset();login('Sessão encerrada.');}}});
 try{const {data,error}=await sb.auth.getSession();if(error)throw error;if(data.session)await boot();else login()}catch{screen='blocked';app.innerHTML='<section class="card"><h2>Não foi possível restaurar a sessão.</h2><p>Confira a conexão antes de tentar novamente.</p><button class="primary" data-a="retry">Tentar novamente</button><button class="secondary" data-a="logout">Sair</button></section>';msg('Nenhuma atividade foi descartada.')}
}
document.addEventListener?.('visibilitychange',()=>{if(document.hidden)livingStop();else livingResume()});
if(typeof window!=='undefined')window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change',()=>{livingStop();if(livingEligible(pombinhoArea))livingResume()});
let installPrompt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
window.addEventListener('appinstalled',()=>{installPrompt=null;});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{});
function acUpdateState(){
 let storedSim=false,storedWriting=false;
 if(uid){try{const s=sessionStorage.getItem(simKey()),w=sessionStorage.getItem(wrStorageKey());storedSim=!!s&&s!=='null';storedWriting=!!w&&w!=='null'}catch{/* memory state is still checked */}}
 return {screen,busy,pending:!!pending,wrPending:!!wrPending,wrReviewPending:!!wrReviewPending,simDraft:!!simDraft,wrDraft:!!wrDraft,storedSim,storedWriting,loginInput:screen==='login'&&!!($('email')?.value||$('pass')?.value)};
}
init().finally(()=>{if(typeof ACUpdates!=='undefined')ACUpdates.mount({getState:acUpdateState})});