'use strict';
const ACUpdates=(()=>{
 const VERSION='0.13.1',INTERVAL=300000,THROTTLE=20000;
 function parse(v){return typeof v==='string'&&/^(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})$/.test(v)?v.split('.').map(Number):null}
 function compare(a,b){const x=parse(a),y=parse(b);if(!x||!y)return null;for(let i=0;i<3;i++)if(x[i]!==y[i])return Math.sign(x[i]-y[i]);return 0}
 function release(raw){if(!raw||!parse(raw.version))throw Error('Versão inválida');return {version:raw.version,notes:typeof raw.notes==='string'?raw.notes.slice(0,240):''}}
 function blocker(s){
  if(s.busy)return 'Aguarde a operação em andamento.';
  if(s.pending||s.wrPending||s.wrReviewPending)return 'Confirme o salvamento pendente antes de atualizar.';
  if(s.simDraft||s.storedSim||s.screen==='simquiz')return 'Conclua e entregue o simulado antes de atualizar.';
  if(s.wrDraft||s.storedWriting)return 'Salve ou descarte conscientemente o rascunho na Oficina de Escrita antes de atualizar.';
  if(s.screen==='quiz')return 'Conclua o treino e volte à jornada antes de atualizar.';
  if(s.screen?.startsWith('writing-'))return 'Salve sua produção ou devolutiva e volte à oficina antes de atualizar.';
  if(s.loginInput)return 'Conclua o acesso antes de atualizar.';
  if(!['home','result','simresult','login','blocked'].includes(s.screen))return 'Volte à tela inicial antes de atualizar.';
  return '';
 }
 function mount({getState,doc=document,win=window,fetcher=fetch,now=()=>Date.now(),navigate=url=>win.location.replace(url),URLClass=URL,AbortClass=AbortController}={}){
  const $=id=>doc.getElementById(id),banner=$('acUpdate'),title=$('acUpdateTitle'),description=$('acUpdateDescription'),reason=$('acUpdateReason'),apply=$('acUpdateApply'),checkButton=$('acUpdateCheck'),status=$('acUpdateStatus');
  if(!banner||!title||!description||!reason||!apply||!checkButton||!status||typeof getState!=='function')return;
  const put=(el,value)=>{if(el.textContent!==value)el.textContent=value};
  if(doc.querySelector('meta[name="aprovacamp-version"]')?.content!==VERSION){put(status,'Versão local inconsistente. Reabra a página pelo Chrome.');return}
  let latest=null,lastCheck=-Infinity,checking=false,applying=false,message='';
  function urlFor(path,version){const u=new URLClass(path,doc.baseURI);u.searchParams.set('_ac_update',(version?version+'-':'')+now());return u.href}
  async function request(url){const controller=new AbortClass(),timer=win.setTimeout(()=>controller.abort(),10000);try{const r=await fetcher(url,{cache:'no-store',credentials:'omit',signal:controller.signal});if(!r.ok)throw Error('Resposta indisponível');return await r.text()}finally{win.clearTimeout(timer)}}
  function render(){
   banner.hidden=!latest;checkButton.disabled=checking||applying;if(!latest)return;
   const blocked=blocker(getState());put(title,'Atualização disponível · '+latest.version);put(description,latest.notes||'Uma nova versão do AprovaCamp está disponível.');
   put(reason,applying?'Conferindo os arquivos da nova versão…':blocked||message||'Seus dados salvos na nuvem serão mantidos.');
   apply.disabled=applying||!!blocked;put(apply,applying?'Verificando…':'Atualizar agora');
  }
  async function check(manual=false){
   if(checking||applying||(!manual&&now()-lastCheck<THROTTLE))return;
   checking=true;lastCheck=now();if(manual)put(status,'Verificando atualizações…');render();
   try{
    const candidate=release(JSON.parse(await request(urlFor('./version.json'))));
    if(compare(candidate.version,VERSION)>0){if(latest?.version!==candidate.version)message='';latest=candidate;put(status,'Nova versão disponível: '+candidate.version+'.')}
    else{latest=null;message='';put(status,compare(candidate.version,VERSION)===0?'Você está usando a versão '+VERSION+'.':'O servidor ainda não confirmou uma versão mais recente.')}
   }catch{if(manual)put(status,'Não foi possível verificar. Confira a conexão e tente novamente.')}
   finally{checking=false;render()}
  }
  async function update(){
   if(!latest||applying||blocker(getState())){render();return}
   applying=true;message='';render();
   try{
    const target=latest.version,url=urlFor('./index.html',target),html=await request(url),remote=html.match(/<meta name="aprovacamp-version" content="([0-9.]+)">/);
    if(!remote||remote[1]!==target)throw Error('Publicação ainda não confirmada');
    if(blocker(getState())){message='Finalize a atividade antes de atualizar.';return}
    navigate(url);
   }catch{message='Não foi possível confirmar a nova versão. Continue estudando e tente novamente mais tarde.'}
   finally{applying=false;render()}
  }
  checkButton.addEventListener('click',()=>check(true));apply.addEventListener('click',update);
  win.addEventListener('focus',()=>{render();check()});win.addEventListener('online',()=>check());
  doc.addEventListener('visibilitychange',()=>{if(!doc.hidden){render();check()}});
  win.setInterval(()=>{if(!doc.hidden)check()},INTERVAL);
  win.setInterval(()=>{if(latest&&!doc.hidden)render()},1000);
  const ready=check();return {check,update,render,ready};
 }
 return Object.freeze({VERSION,parse,compare,release,blocker,mount});
})();