'use strict';
let simDraft=null,simTarget=null,simPreset='quick',simSize=10,simPos=0,simHistory=[],simHistoryNote='',simConfirm=false,simTimer=null;
function simStop(){if(simTimer!==null){clearInterval(simTimer);simTimer=null}}
function simKey(){return 'aprovacamp-sim-v06:'+uid}
function simSave(){try{sessionStorage.setItem(simKey(),JSON.stringify(simDraft))}catch{msg('O rascunho não pôde ser salvo nesta aba.')}}
function simClear(){try{if(uid)sessionStorage.removeItem(simKey())}catch{}simDraft=null;simStop()}
function simReset(){simClear();simTarget=null;simPreset='quick';simSize=10;simPos=0;simHistory=[];simHistoryNote='';simConfirm=false}
function simRestore(){
 if(simDraft)return;
 try{const d=JSON.parse(sessionStorage.getItem(simKey()));if(d&&d.user_id===uid&&Sim.targets(profile).includes(d.target_track)&&Sim.presets[d.preset]&&Array.isArray(d.items)&&d.items.length>0&&d.items.length<=50&&Number.isFinite(d.deadline)&&Number.isFinite(d.start)&&d.items.every(x=>typeof x.id==='string'&&Number.isInteger(x.version)&&(x.choice===null||Number.isInteger(x.choice)&&x.choice>=0&&x.choice<=4)))simDraft=d;}catch{}
}
async function simLoad(){
 const owner=uid,e=epoch;
 try{const {data,error}=await sb.from('simulation_runs').select('*').eq('user_id',owner).order('created_at',{ascending:false}).limit(30);if(error)throw error;if(e===epoch&&owner===uid){simHistory=data||[];simHistoryNote=''}}
 catch{if(e===epoch)simHistoryNote='Não foi possível atualizar o histórico de simulados.'}
}
function simPanel(){
 simRestore();const targets=Sim.targets(profile);if(!targets.includes(simTarget))simTarget=targets[0];
 const cov=Sim.coverage(questions,simTarget,simPreset,simSize),ok=cov.every(x=>!x.missing);
 const n=simPreset==='quick'?simSize:50,minutes=simPreset==='quick'?n*2:Sim.presets[simPreset].minutes;
 const btn=(a,v,t,cls='')=>action(a,v,esc(t),cls);
 return '<section class="card"><div class="eyebrow">LABORATÓRIO DE PROVAS</div><h2>Simulados</h2><p>Resolva sem feedback imediato. Revise os resultados só após a entrega. Questões autorais; modelos históricos não são o novo edital.</p>'+
 (simDraft?'<div class="sim-resume"><strong>Simulado em andamento nesta aba</strong>'+btn('simResume','','Retomar simulado','primary')+btn('simDiscard','','Descartar rascunho','secondary')+'</div>':'')+
 '<h3>Especialidade</h3><div class="sim-pills">'+targets.map(t=>btn('simTarget',t,names[t],simTarget===t?'active':'')).join('')+'</div><h3>Modelo</h3>'+
 Object.entries(Sim.presets).map(([id,p])=>btn('simPreset',id,p.name,simPreset===id?'active':'')).join('')+
 (simPreset==='quick'?'<h3>Quantidade</h3><div class="sim-pills">'+[5,10,15].map(k=>btn('simSize',k,k+' questões',simSize===k?'active':'')).join('')+'</div>':'')+
 '<h3>Cobertura do banco</h3><div class="sim-coverage">'+cov.map(c=>'<div><span>'+esc(Sim.labels[c.key])+'</span><strong>'+c.available+' / '+c.required+'</strong><small>'+(c.missing?'Faltam '+c.missing:'Disponível')+'</small></div>').join('')+'</div><p class="note">'+n+' questões · '+minutes+' min de treino. '+(simPreset==='quick'?'Distribuição equilibrada entre núcleo comum e especialidade.':'Tempo de treino configurado pelo AprovaCamp, não duração oficial. Modelo baseado na distribuição histórica; redação e títulos não incluídos.')+'</p>'+
 (ok&&!simDraft?btn('simStart','','Iniciar simulado','primary'):'<p class="note">'+(simDraft?'Finalize ou descarte o rascunho antes de iniciar outro.':'Banco insuficiente: o modelo não será preenchido artificialmente. Use o mini-simulado.')+'</p>')+'</section>'+
 '<section class="card"><h2>Histórico individual</h2><p class="note">Resultados de prova separados das métricas de treino e XP.</p>'+btn('simRefresh','','Atualizar histórico','secondary')+(simHistoryNote?'<p>'+esc(simHistoryNote)+'</p>':'')+(simHistory.length?simHistory.map(r=>{const z=Sim.result(r);return btn('simOpen',r.id,Sim.presets[r.preset].name+' · '+names[r.target_track]+' · '+z.correct+'/'+z.total+' · '+day(r.created_at),'secondary')}).join(''):'<p>Nenhum simulado entregue.</p>')+'</section>';
}
function simQuestions(){
 const map=new Map(questions.map(q=>[q.id,q]));return simDraft.items.map(x=>{const q=map.get(x.id);return q&&q.version===x.version&&Sim.eligible(q,simDraft.target_track)?q:null});
}
async function simStart(){
 await load();if(simDraft){home();return}const items=Sim.build(questions,simTarget,simPreset,simSize);
 if(!items){home();msg('O banco não comporta esse modelo.');return}
 const start=Date.now(),minutes=simPreset==='quick'?items.length*2:Sim.presets[simPreset].minutes;
 simDraft={id:crypto.randomUUID(),user_id:uid,preset:simPreset,target_track:simTarget,start,deadline:start+minutes*60000,items,locked:false};simPos=0;simConfirm=false;simSave();simRender();
}
async function simResume(){
 await load();simRestore();if(!simDraft)return;
 if(simQuestions().some(q=>!q)){home();msg('Uma questão mudou de versão ou saiu do banco. Descarte o rascunho para montar outro simulado.');return}
 simPos=Math.min(simPos,simDraft.items.length-1);simConfirm=false;simRender();
}
function simClock(){if(screen!=='simquiz'||!simDraft){simStop();return}
 const left=Sim.secondsRemaining(simDraft),el=$('simClock');
 if(el)el.textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');
 if(!left&&!simDraft.locked){simDraft.locked=true;simDraft.elapsed=Math.min(86400,Math.round((simDraft.deadline-simDraft.start)/1000));simSave();simRender()}
}
function simRender(){
 screen='simquiz';simStop();const run=simDraft,qs=simQuestions(),q=qs[simPos],item=run.items[simPos];
 if(!q){home();msg('Questão indisponível. Descarte o rascunho.');return}
 const locked=run.locked||Sim.secondsRemaining(run)===0,n=run.items.length,answered=run.items.filter(x=>x.choice!==null).length;
 const btn=(a,v,t,cls='')=>action(a,v,esc(t),cls);
 app.innerHTML='<div class="sim-head"><div><div class="eyebrow">MODO PROVA · '+esc(Sim.presets[run.preset].name)+'</div><h2>Questão '+(simPos+1)+' / '+n+'</h2></div><div id="simClock" role="timer" class="sim-clock"></div></div>'+meter(100*answered/n,'Questões respondidas')+'<p>'+answered+' respondidas · '+(n-answered)+' em branco</p><div class="sim-nav">'+run.items.map((x,i)=>'<button data-a="simGoto" data-v="'+i+'" class="'+(x.choice!==null?'answered ':'')+(i===simPos?'current':'')+'" aria-current="'+(i===simPos?'step':'false')+'" aria-label="Questão '+(i+1)+(x.choice!==null?', respondida':', em branco')+'">'+(i+1)+'</button>').join('')+'</div><h2>'+esc(q.prompt)+'</h2>'+q.options.map((a,i)=>'<button class="option '+(item.choice===i?'active':'')+'" data-a="simChoice" data-v="'+i+'" aria-pressed="'+(item.choice===i)+'" '+(locked?'disabled':'')+'><span class="letter">'+String.fromCharCode(65+i)+'</span><span>'+esc(a)+'</span></button>').join('')+
 (!locked?btn('simBlank','','Deixar em branco','secondary'):'<p class="note">Respostas bloqueadas: tempo encerrado ou entrega em andamento.</p>')+
 '<div class="grid">'+btn('simGoto',Math.max(0,simPos-1),'← Anterior','secondary')+btn('simGoto',Math.min(n-1,simPos+1),'Próxima →','secondary')+'</div>'+
 (simConfirm||locked?'<div class="card"><strong>Entregar '+answered+' respostas e '+(n-answered)+' em branco?</strong><p>O resultado ficará salvo na nuvem e não poderá ser editado.</p>'+btn('simSubmit','','Confirmar entrega','primary')+(!locked?btn('simCancel','','Voltar à prova','secondary'):'')+'</div>':btn('simFinish','','Finalizar simulado','primary'))+
 btn('simExit','','Voltar ao menu (tempo continua)','secondary');
 simClock();if(screen==='simquiz'&&simTimer===null&&!run.locked)simTimer=setInterval(simClock,1000);
}
async function simSubmit(){
 const r=simDraft;if(!r)return;const owner=uid,e=epoch;
 if(!r.locked){r.locked=true;r.elapsed=Math.max(0,Math.min(86400,Math.round((Math.min(Date.now(),r.deadline)-r.start)/1000)));simSave()}
 simRender();msg('Registrando entrega na nuvem…');
 const payload={id:r.id,user_id:owner,preset:r.preset,target_track:r.target_track,started_at:new Date(r.start).toISOString(),duration_seconds:r.elapsed??0,items:r.items};
 const {data,error}=await sb.from('simulation_runs').insert(payload).select('*').single();let saved=data;
 if(error){if(error.code==='23505'||error.message?.includes('unavailable question')){const old=await sb.from('simulation_runs').select('*').eq('id',r.id).eq('user_id',owner).maybeSingle();if(epoch!==e||uid!==owner)return;saved=old.data;if(!saved){if(old.error)throw old.error;if(error.message?.includes('unavailable question')){await load();if(epoch!==e||uid!==owner)return;simStop();tab='simulations';home();msg('Uma questão deixou de estar elegível. A entrega não foi registrada. Seu rascunho permanece nesta aba; descarte-o para iniciar outro simulado.');return}throw error}}else throw error}
 if(epoch!==e||uid!==owner)return;
 if(!saved||saved.id!==r.id)throw Error('Entrega não confirmada');
 simClear();simHistory=[saved,...simHistory.filter(x=>x.id!==saved.id)].slice(0,30);simResult(saved);msg('Simulado entregue e salvo.');
}
function simResult(run){
 screen='simresult';simStop();const r=Sim.result(run);
 app.innerHTML='<button class="back" data-a="simMenu">← Simulados</button><div class="eyebrow">'+esc(Sim.presets[run.preset].name)+'</div><h1>'+r.correct+'/'+r.total+' acertos</h1><div class="scoreboard"><div><b>'+r.correct+'</b><small>Certas</small></div><div><b>'+r.wrong+'</b><small>Erradas</small></div><div><b>'+r.blank+'</b><small>Em branco</small></div></div><p>Tempo: '+Math.floor(run.duration_seconds/60)+' min '+(run.duration_seconds%60)+' s · '+Math.round(100*r.correct/r.total)+'% de acertos.</p>'+
 (['fcc2016','vunesp2022'].includes(run.preset)?'<p><strong>Pontuação histórica: '+r.weighted.toFixed(1)+' / '+r.max.toFixed(1)+'</strong></p>':'')+
 '<section class="card"><h2>Desempenho por bloco</h2>'+Object.entries(r.by).map(([k,v])=>'<div class="sim-block"><strong>'+esc(Sim.labels[k])+'</strong><small>'+v.correct+'/'+v.total+' · '+v.blank+' em branco</small>'+meter(100*v.correct/v.total,'Acertos no bloco')+'</div>').join('')+'</section><h2>Correção comentada</h2>'+
 run.items.map((x,i)=>'<details class="card sim-review"><summary>'+ (i+1)+'. '+esc(x.competency)+' · '+(x.choice===null?'Em branco':x.choice===x.correct?'Correta':'Incorreta')+'</summary><p>'+esc(x.prompt)+'</p>'+x.options.map((o,j)=>'<p class="'+(j===x.correct?'sim-right':'')+'">'+String.fromCharCode(65+j)+'. '+esc(o)+(j===x.correct?' ✓':'')+(j===x.choice?' (sua resposta)':'')+'<br><small>'+esc(x.feedback[j])+'</small></p>').join('')+'<small>'+esc(x.source)+'</small></details>').join('')+'<button class="primary" data-a="simMenu">Voltar aos simulados</button>';
}
async function simHandle(a,v){
 if(a==='simTarget'){if(Sim.targets(profile).includes(v))simTarget=v;home()}
 else if(a==='simPreset'){if(Sim.presets[v])simPreset=v;home()}
 else if(a==='simSize'){if([5,10,15].includes(Number(v)))simSize=Number(v);home()}
 else if(a==='simRefresh'||a==='simMenu'){await simLoad();tab='simulations';home()}
 else if(a==='simStart')await simStart();
 else if(a==='simResume')await simResume();
 else if(a==='simDiscard'){if(window.confirm('Descartar o simulado desta aba?')){simClear();home()}}
 else if(a==='simOpen'){const r=simHistory.find(x=>x.id===v);if(r)simResult(r)}
 else if(a==='simExit'){simStop();tab='simulations';home()}
 else if(simDraft&&screen==='simquiz'){
  if(a==='simGoto'){const i=Number(v);if(Number.isInteger(i)&&i>=0&&i<simDraft.items.length)simPos=i;simConfirm=false;simRender()}
  else if((a==='simChoice'||a==='simBlank')&&!simDraft.locked&&Sim.secondsRemaining(simDraft)>0){const i=Number(v);if(a==='simBlank'||Number.isInteger(i)&&i>=0&&i<=4){simDraft.items[simPos].choice=a==='simBlank'?null:i;simSave();simRender()}}
  else if(a==='simFinish'){simConfirm=true;simRender()}
  else if(a==='simCancel'){simConfirm=false;simRender()}
  else if(a==='simSubmit')await simSubmit();
 }
}