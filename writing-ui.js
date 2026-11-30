'use strict';
let wrTopics=[],wrVersions=[],wrReviews=[],wrDraft=null,wrCurrent=null,wrPending=null,wrNotice='',wrReviewPending=null,wrPreview=null;
const wrBtn=(a,v,t,c='')=>action(a,v,esc(t),c);
function wrStorageKey(){return 'aprovacamp-writing-draft-v09:'+uid}
function wrStore(){if(!uid)return;try{if(wrDraft)sessionStorage.setItem(wrStorageKey(),JSON.stringify({draft:wrDraft,pending:wrPending}));else sessionStorage.removeItem(wrStorageKey())}catch{msg('Não foi possível salvar o rascunho nesta aba. Salve na nuvem antes de fechar.')}}
function wrRestore(){if(wrDraft||!uid)return;try{const raw=JSON.parse(sessionStorage.getItem(wrStorageKey()));if(!raw?.draft)return;const d=raw.draft,t=d.parent?wrVersions.find(w=>w.id===d.parent)?.snapshot:wrTopics.find(t=>t.id===d.topic?.id&&t.version===d.topic?.version);if(!t||typeof d.body!=='string'||d.body.length>20000||typeof d.note!=='string'||d.note.length>2000)return;wrDraft={topic:t,parent:d.parent||null,body:d.body,note:d.note};const p=raw.pending;if(p&&p.user_id===uid&&p.topic_id===t.id&&p.topic_version===t.version&&p.body===d.body&&p.self_note===d.note&&p.parent_id===wrDraft.parent&&typeof p.id==='string')wrPending=p;}catch{}}
function wrReset(){try{if(uid)sessionStorage.removeItem(wrStorageKey())}catch{}wrTopics=[];wrVersions=[];wrReviews=[];wrDraft=null;wrCurrent=null;wrPending=null;wrNotice='';wrReviewPending=null;wrPreview=null}
async function wrLoad(){
 const owner=uid,e=epoch;
 try{
  const [t,v,r]=await Promise.all([readAll('writing_topics',q=>q.eq('published',true).order('id').order('version',{ascending:false})),readAll('writing_versions',q=>q.eq('user_id',owner).order('created_at',{ascending:false}).order('id')),readAll('writing_reviews',q=>q.eq('user_id',owner).order('created_at',{ascending:false}).order('id'))]);
  if(e===epoch&&owner===uid){wrTopics=t;wrVersions=v;wrReviews=r;wrNotice='';wrRestore()}
 }catch{if(e===epoch)wrNotice='Não foi possível carregar a oficina. Tente atualizar.'}
}
const wrTopicLabel=t=>t.kind==='essay'?'Redação':'Discursiva';
function wrPanel(){
 const seen=new Set(),topics=wrTopics.filter(t=>!seen.has(t.id)&&seen.add(t.id));
 return '<section class="card"><div class="eyebrow">OFICINA DE ESCRITA · PRÉ-EDITAL</div><h2>Produção escrita</h2><p>Escreva, revise e compare versões. As rubricas são formativas e experimentais, não critérios oficiais da FCC.</p>'+wrBtn('wrRefresh','','Atualizar da nuvem','secondary')+(wrNotice?'<p>'+esc(wrNotice)+'</p>':'')+(wrDraft?wrBtn('wrResume','','Retomar texto não salvo','primary'):'')+
 topics.map(t=>'<article class="wr-topic"><small>'+esc(wrTopicLabel(t))+' · '+esc(names[t.track_id])+'</small><h3>'+esc(t.title)+'</h3><p>'+t.min_words+'–'+t.max_words+' palavras (meta de treino)</p>'+wrBtn('wrStart',t.id+'@'+t.version,'Escrever','secondary')+'</article>').join('')+'</section><section class="card"><h2>Meu histórico de textos</h2><p class="note">Cada versão salva permanece disponível, sem sobrescrever as anteriores.</p>'+(wrVersions.length?wrVersions.map(w=>wrBtn('wrOpen',w.id,w.snapshot.title+' · '+(w.parent_id?'Reescrita':'Original')+' · '+day(w.created_at)+' · '+Writing.words(w.body)+' palavras · '+wrReviews.filter(r=>r.writing_id===w.id).length+' correções','secondary')).join(''):'<p>Nenhum texto salvo.</p>')+'</section>';
}
function wrRubric(t){return '<details class="card"><summary>Rubrica de treino · '+Writing.total(t.rubric)+' pontos</summary>'+t.rubric.map(c=>'<p><strong>'+esc(c.label)+' · '+c.max+' pontos</strong><br><small>'+esc(c.description)+'</small></p>').join('')+'</details>'}
function wrEdit(){
 screen='writing-edit';const d=wrDraft,t=d.topic;
 app.innerHTML='<button class="back" data-a="wrMenu">← Oficina</button><div class="eyebrow">'+esc(wrTopicLabel(t))+' · '+esc(names[t.track_id])+'</div><h1>'+esc(t.title)+'</h1><section class="card"><h3>Proposta</h3><p>'+esc(t.prompt)+'</p><small>'+esc(t.source)+'</small></section>'+wrRubric(t)+'<label for="wrBody">Seu texto</label><textarea id="wrBody" class="wr-editor" maxlength="20000" rows="15" '+(wrPending?'readonly':'')+'>'+esc(d.body)+'</textarea><p id="wrCount" role="status"></p><label for="wrNote">Autoavaliação / pontos a revisar (opcional)</label><textarea id="wrNote" class="wr-editor wr-short" rows="3" maxlength="2000" '+(wrPending?'readonly':'')+'>'+esc(d.note)+'</textarea><p class="note">Meta de palavras orientativa, não regra eliminatória. Salve uma versão para sincronizá-la. Rascunho recuperável ao recarregar esta aba, quando o navegador permite. Fechar a aba ou sair da conta pode apagá-lo.</p>'+wrBtn('wrSave','',wrPending?'Repetir salvamento':'Salvar nova versão','primary')+(!wrPending?wrBtn('wrDiscard','','Descartar rascunho','secondary'):'');
 const count=()=>{$('wrCount').textContent=Writing.words(d.body)+' palavras · meta '+t.min_words+'–'+t.max_words};
 $('wrBody').addEventListener('input',e=>{d.body=e.target.value;wrStore();count()});$('wrNote').addEventListener('input',e=>{d.note=e.target.value;wrStore()});wrStore();count();
}
async function wrSave(){
 if(!wrDraft||!wrDraft.body.trim())throw Error('Escreva algo antes de salvar.');
 const d=wrDraft;
 if(!wrPending)wrPending={id:crypto.randomUUID(),user_id:uid,topic_id:d.topic.id,topic_version:d.topic.version,parent_id:d.parent,body:d.body,self_note:d.note};
 const record=wrPending,e=epoch;wrStore();wrEdit();msg('Salvando versão na nuvem…');
 const {data,error}=await sb.from('writing_versions').insert(record).select('*').single();let saved=data;
 if(error){if(error.code!=='23505')throw Error('Não foi possível salvar. Confira a conexão; o texto permanece no editor.');const old=await sb.from('writing_versions').select('*').eq('id',record.id).maybeSingle();saved=old.data;}
 if(e!==epoch||uid!==record.user_id)return;
 if(!saved||saved.id!==record.id||saved.body!==record.body||saved.topic_id!==record.topic_id||saved.topic_version!==record.topic_version)throw Error('Salvamento não confirmado.');
 wrVersions=[saved,...wrVersions.filter(w=>w.id!==saved.id)];wrDraft=null;wrPending=null;wrStore();wrOpen(saved);msg('Versão salva na nuvem.');
}
function wrOpen(w){
 wrCurrent=w;wrPreview=null;wrReviewPending=null;screen='writing-detail';const t=w.snapshot;
 app.innerHTML='<button class="back" data-a="wrMenu">← Oficina</button><div class="eyebrow">'+esc(wrTopicLabel(t))+' · '+esc(day(w.created_at))+'</div><h1>'+esc(t.title)+'</h1><p>'+Writing.words(w.body)+' palavras · '+(w.parent_id?'Reescrita':'Texto original')+'</p><section class="card"><h3>Proposta</h3><p>'+esc(t.prompt)+'</p></section><section class="card"><h3>Seu texto salvo</h3><div class="wr-text">'+esc(w.body)+'</div>'+(w.self_note?'<h3>Autoavaliação</h3><p class="wr-text">'+esc(w.self_note)+'</p>':'')+'</section>'+wrRubric(t)+wrBtn('wrRewrite','','Criar nova versão','primary')+wrBtn('wrExport','','Exportar pacote para correção externa','secondary')+wrBtn('wrSelf','','Registrar autoavaliação pela rubrica','secondary')+'<section class="card"><h2>Importar devolutiva</h2><p>Cole o JSON retornado pela IA. O sistema valida a versão e os limites da rubrica. A nota importada é uma estimativa formativa, sem efeito no XP.</p><label for="wrJson">JSON da correção</label><textarea id="wrJson" class="wr-editor wr-short" rows="5" maxlength="80000"></textarea>'+wrBtn('wrPreview','','Conferir antes de salvar','secondary')+'</section><section class="card"><h2>Correções salvas</h2>'+wrReviews.filter(r=>r.writing_id===w.id).map(r=>'<details class="wr-review"><summary>'+esc(r.origin==='self'?'Autoavaliação':'IA externa (não verificada)')+' · '+r.payload.total+'/'+Writing.total(t.rubric)+' · '+esc(day(r.created_at))+'</summary>'+wrReviewHtml(r.payload,w)+'</details>').join('')+'</section>'+(w.parent_id?wrBtn('wrOpen',w.parent_id,'Consultar versão anterior','secondary'):'');
}
function wrReviewHtml(p,w){return '<p><strong>'+p.total+' / '+Writing.total(w.snapshot.rubric)+' pontos</strong></p>'+p.criteria.map(x=>{const c=w.snapshot.rubric.find(r=>r.id===x.id);return '<div class="wr-criterion"><strong>'+esc(c.label)+' · '+x.score+'/'+c.max+'</strong>'+meter(100*x.score/c.max,'Nota do critério')+'<p class="wr-text">'+esc(x.comment)+'</p></div>'}).join('')+'<h3>Síntese e próximos passos</h3><p class="wr-text">'+esc(p.summary)+'</p>'}
function wrSelf(){
 const w=wrCurrent;screen='writing-self';
 app.innerHTML='<button class="back" data-a="wrBack">← Texto</button><h1>Autoavaliação</h1><p>Use a rubrica como guia para revisar o próprio trabalho.</p>'+w.snapshot.rubric.map((c,i)=>'<section class="card"><h3>'+esc(c.label)+'</h3><p>'+esc(c.description)+'</p><label for="wrScore'+i+'">Nota de 0 a '+c.max+'</label><input id="wrScore'+i+'" type="number" min="0" max="'+c.max+'" step="0.1" required><label for="wrComment'+i+'">Evidência e ação de melhoria</label><textarea id="wrComment'+i+'" rows="3" class="wr-editor wr-short" maxlength="3000"></textarea></section>').join('')+'<label for="wrSummary">Síntese e próximos passos</label><textarea id="wrSummary" class="wr-editor wr-short" rows="3" maxlength="4000"></textarea>'+wrBtn('wrSelfPreview','','Conferir autoavaliação','primary');
}
function wrShowPreview(p,origin){
 wrPreview={p,origin};screen='writing-review-preview';const w=wrCurrent;
 app.innerHTML='<button class="back" data-a="wrBack" '+(wrReviewPending?'disabled':'')+'>← Texto</button><div class="eyebrow">'+esc(origin==='self'?'AUTOAVALIAÇÃO':'CORREÇÃO EXTERNA · NÃO VERIFICADA')+'</div><h1>Conferir devolutiva</h1><section class="card">'+wrReviewHtml(p,w)+'</section>'+wrBtn('wrCommit','',wrReviewPending?'Repetir salvamento':'Salvar devolutiva','primary');
}
async function wrCommit(){
 const w=wrCurrent;if(!wrPreview)return;
 if(!wrReviewPending)wrReviewPending={id:crypto.randomUUID(),user_id:uid,writing_id:w.id,origin:wrPreview.origin,payload:wrPreview.p};
 const rec=wrReviewPending,e=epoch;wrShowPreview(wrPreview.p,wrPreview.origin);msg('Salvando devolutiva…');
 const {data,error}=await sb.from('writing_reviews').insert(rec).select('*').single();let saved=data;
 if(error){if(error.code!=='23505')throw Error('Não foi possível salvar a devolutiva. Tente novamente.');const old=await sb.from('writing_reviews').select('*').eq('id',rec.id).maybeSingle();saved=old.data}
 if(e!==epoch||uid!==rec.user_id)return;
 if(!saved||saved.writing_id!==w.id||saved.origin!==rec.origin)throw Error('Salvamento não confirmado.');
 wrReviews=[saved,...wrReviews.filter(x=>x.id!==saved.id)];wrReviewPending=null;wrOpen(w);msg('Devolutiva salva.');
}
function wrDownload(w){
 const url=URL.createObjectURL(new Blob([JSON.stringify(Writing.packet(w),null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='aprovacamp-correcao-'+w.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 msg('Pacote exportado. Ele contém seu texto: compartilhe apenas se desejar. Não contém e-mail, senha ou ID da conta.');
}
async function wrHandle(a,v){
 if(a==='wrMenu'){tab='writing';home()}
 else if(a==='wrRefresh'){const e=epoch;await wrLoad();if(e===epoch&&uid)home()}
 else if(a==='wrResume'&&wrDraft)wrEdit();
 else if(a==='wrStart'){if(wrDraft){msg('Salve ou descarte o rascunho atual primeiro.');return}const t=wrTopics.find(t=>t.id+'@'+t.version===v);if(t){wrDraft={topic:t,parent:null,body:'',note:''};wrEdit()}}
 else if(a==='wrDiscard'&&!wrPending){if(window.confirm('Descartar o texto ainda não salvo?')){wrDraft=null;wrStore();home()}}
 else if(a==='wrSave')await wrSave();
 else if(a==='wrOpen'){const w=wrVersions.find(w=>w.id===v);if(w)wrOpen(w)}
 else if(a==='wrRewrite'&&wrCurrent){if(wrDraft){msg('Salve ou descarte o rascunho atual primeiro.');return}const w=wrCurrent;wrDraft={topic:w.snapshot,parent:w.id,body:w.body,note:''};wrEdit()}
 else if(a==='wrExport'&&wrCurrent)wrDownload(wrCurrent);
 else if(a==='wrSelf'&&wrCurrent)wrSelf();
 else if(a==='wrBack'&&wrCurrent&&!wrReviewPending)wrOpen(wrCurrent);
 else if(a==='wrPreview'&&wrCurrent){const p=Writing.parse($('wrJson').value,wrCurrent);wrShowPreview(p,'external_ai')}
 else if(a==='wrSelfPreview'&&wrCurrent){const p=Writing.template(wrCurrent);p.criteria.forEach((c,i)=>{const raw=$('wrScore'+i).value;c.score=raw.trim()===''?null:Number(raw);c.comment=$('wrComment'+i).value});p.summary=$('wrSummary').value;wrShowPreview(Writing.validate(p,wrCurrent),'self')}
 else if(a==='wrCommit')await wrCommit();
}