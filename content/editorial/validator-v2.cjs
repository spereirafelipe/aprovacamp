'use strict';
const REVISION='e04e0d55298a8ad498a6231ba2592641ad1fe0de';
const FIELDS=['id','track_id','topic','competency','difficulty','prompt','options','correct_index','feedback','origin','target_board','source_ref','source_url','normative_status','version','reviewed_at','published','content_meta','study_enabled'];
const CRITERIA=['alignment','accuracy','cognitive_demand','distractors','feedback','traceability'];
const TAGS=['confusao_conceitual','leitura_parcial','inferencia_indevida','generalizacao','erro_procedimental','legislacao_desatualizada','confusao_metodologica','outro_justificado'];
const norm=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
const str=(s,n=1)=>typeof s==='string'&&s.trim().length>=n;
const isObj=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const list=(x,n)=>Array.isArray(x)&&x.length===n&&x.every(v=>str(v));
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const canon=x=>Array.isArray(x)?'['+x.map(canon).join(',')+']':isObj(x)?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}':JSON.stringify(x);
function evidence(catalog){return new Map(catalog.records.filter(r=>r.status==='trecho_verificado').flatMap(r=>r.evidence.filter(e=>e.use==='conteudo'&&!r.hold_evidence?.includes(e.id)).map(e=>[r.id+':'+e.id,{...e,ref:r.id+':'+e.id,url:r.url,citation:r.id+':'+e.id+' | '+e.locator,normative:r.normative===true}])));}
function audit(items,matrix,catalog,existing=[],revision=REVISION){
 if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Revisão inválida.');
 const errors=[],warnings=[],counts={},seenIds=new Set(),seenPrompts=new Set(),families=new Map(),known=new Map(),evid=evidence(catalog),skills=new Set(matrix.flatMap(m=>m.competencies.map(c=>m.track+'|'+c)));
 if(!Array.isArray(existing)||existing.some(q=>!isObj(q)||!str(q.id)||!str(q.prompt)))return {errors:['Catálogo atual inválido: exporte todas as questões com metadados.'],warnings,counts};
 function index(q){seenIds.add(q.id);seenPrompts.add(norm(q.prompt));known.set(q.id,q);const m=q.content_meta;if(m?.family_id){const a=families.get(m.family_id)||[];a.push(q);families.set(m.family_id,a)}}
 existing.forEach(index);
 if(!Array.isArray(items)||!items.length)return {errors:['Lote vazio ou inválido'],warnings,counts};
 for(const q of items){
  if(!isObj(q)){errors.push('Item inválido');continue}
  const err=t=>errors.push((q.id||'?')+': '+t),m=q.content_meta||{};
  if(!/^ac[0-9]{2}-[a-z0-9-]{4,40}$/.test(q.id||'')||seenIds.has(q.id))err('ID inválido ou duplicado');
  if(!str(q.prompt,10)||seenPrompts.has(norm(q.prompt)))err('Enunciado ausente ou duplicado');
  if(!skills.has(q.track_id+'|'+q.competency)||!str(q.topic))err('Competência ou tema inválido');
  if(!list(q.options,5)||new Set((Array.isArray(q.options)?q.options:[]).map(norm)).size!==5||!list(q.feedback,5))err('Cinco alternativas distintas e cinco feedbacks obrigatórios');
  if(!Number.isInteger(q.correct_index)||q.correct_index<0||q.correct_index>4||!Number.isInteger(q.difficulty)||q.difficulty<1||q.difficulty>5)err('Gabarito ou dificuldade inválido');
  if(q.origin!=='autoral'||q.target_board!=='FCC'||q.version!==1||q.published!==false||q.study_enabled!==true||q.reviewed_at!==null)err('Somente rascunho autoral FCC versão 1, reviewed_at nulo');
  if(!['vigente','nao_aplicavel','revisar'].includes(q.normative_status))err('Status normativo inválido');
  if(m.editorial_schema!==2||m.catalog_revision!==revision||!/^CF-[0-9]{3,6}$/.test(m.batch||'')||!/^([A-Z0-9][A-Z0-9_-]{3,59})$/.test(m.family_id||'')||!/^([a-z0-9][a-z0-9_-]{2,59})$/.test(m.author_id||''))err('Esquema, revisão do catálogo, lote, família ou autor inválido');
  if(!['recordar','compreender','aplicar','analisar','avaliar'].includes(m.cognitive)||!['reconhecimento','aplicacao','transferencia'].includes(m.variant)||!['direta','caso','proposicoes','dados','texto'].includes(m.format)||!['rascunho','revisao_ia'].includes(m.review_status)||!str(m.skill,5)||!str(m.context_signature,12)||!str(m.solution,10))err('Metadados pedagógicos incompletos');
  if(!Array.isArray(m.evidence_ids)||m.evidence_ids.length<1||m.evidence_ids.length>8||new Set(m.evidence_ids).size!==m.evidence_ids.length)err('Lista de evidências inválida');
  else m.evidence_ids.forEach((id,i)=>{const e=evid.get(id);if(!e||!e.competencies.some(c=>c.track===q.track_id&&c.competency===q.competency))err('Evidência indisponível ou fora da competência: '+id);else{if(i===0&&(q.source_url!==e.url||q.source_ref!==e.citation))err('Referência primária divergente');if(e.normative&&q.normative_status==='nao_aplicavel')err('Fonte normativa exige controle')}});
  if(!list(m.distractor_tags,5)||m.distractor_tags.some((tag,i)=>i===q.correct_index?tag!=='correta':!TAGS.includes(tag)))err('Etiquetas de distratores incompatíveis com o gabarito');
  for(const x of families.get(m.family_id)||[]){if(x.track_id!==q.track_id||x.competency!==q.competency||norm(x.content_meta.context_signature)===norm(m.context_signature))err('Família conflitante ou contexto repetido');else if(x.content_meta.variant===m.variant)warnings.push(q.id+': mesma variante da família; avaliar diversidade e isomorfismo')}
  if(Object.hasOwn(m,'supersedes')){const x=known.get(m.supersedes);if(!x||!x.published||x.track_id!==q.track_id||x.competency!==q.competency)err('Predecessor inválido')}
  if(q.normative_status==='revisar')warnings.push(q.id+': retida para publicação');
  if(FIELDS.some(k=>!Object.hasOwn(q,k))||Object.keys(q).some(k=>!FIELDS.includes(k)))err('Use exatamente os campos do banco');
  index(q);counts[q.track_id]=(counts[q.track_id]||0)+1;
 }
 return {errors,warnings,counts};
}
function reviewErrors(q,r,today){
 const errors=[];if(!isObj(q)||!isObj(r))return ['Rascunho/revisão inválidos'];
 if(q.published!==false||q.study_enabled!==true||q.reviewed_at!==null||q.content_meta?.editorial_schema!==2||q.normative_status==='revisar')errors.push('Rascunho indisponível para publicação');
 if(r.human_confirmed!==true||r.sources_rechecked!==true||r.non_isomorphic_confirmed!==true||!/^([a-z0-9][a-z0-9_-]{2,59})$/.test(r.reviewer_id||'')||r.reviewer_id===q.content_meta?.author_id||r.independent_answer!==q.correct_index||!str(r.notes,20))errors.push('Revisão humana independente incompleta');
 if(!date(r.review_date)||!date(today)||r.review_date>today||Date.parse(today)-Date.parse(r.review_date)>30*864e5)errors.push('Data de revisão inválida, futura ou vencida');
 if(q.normative_status==='vigente'&&r.normative_check!==r.review_date)errors.push('Revalidar norma na data da revisão');
 const v=CRITERIA.map(k=>r.rubric?.[k]);if(v.some(x=>x!==1&&x!==2)||v.reduce((n,x)=>n+(Number(x)||0),0)<10||r.rubric?.accuracy!==2||r.rubric?.traceability!==2)errors.push('Rubrica insuficiente');
 return errors;
}
const literal=s=>"'"+String(s).replace(/'/g,"''")+"'";
const json=x=>literal(JSON.stringify(x))+'::jsonb';
function draftSQL(items,matrix,catalog,existing){
 const r=audit(items,matrix,catalog,existing);if(r.errors.length)throw Error(r.errors.join('\n'));
 const value=(q,k)=>k==='published'?'false':k==='study_enabled'?'true':k==='reviewed_at'?'null':['difficulty','correct_index','version'].includes(k)?String(q[k]):['options','feedback','content_meta'].includes(k)?json(q[k]):literal(q[k]);
 return 'begin;\nset local standard_conforming_strings = on;\nlock table public.questions in share row exclusive mode;\ninsert into public.questions('+FIELDS.join(',')+') values\n'+items.map(q=>'('+FIELDS.map(k=>value(q,k)).join(',')+')').join(',\n')+';\ncommit;\n';
}
function publishSQL(envelopes,matrix,catalog,existing,today,confirmed){
 if(confirmed!==true||!Array.isArray(envelopes)||!envelopes.length)throw Error('Confirmação humana explícita e lote de revisões obrigatórios');
 const qs=envelopes.map(e=>e.draft),ids=new Set(qs.map(q=>q?.id));
 if(ids.size!==qs.length)throw Error('Revisão duplicada');
 const r=audit(qs,matrix,catalog,existing.filter(q=>!ids.has(q.id)));if(r.errors.length)throw Error(r.errors.join('\n'));
 for(const e of envelopes){
  const actual=existing.find(q=>q.id===e.draft.id);
  if(!actual||canon(actual)!==canon(e.draft))throw Error(e.draft.id+': snapshot atual não corresponde ao revisado');
  const err=reviewErrors(e.draft,e.review,today);if(err.length)throw Error(e.draft.id+': '+err.join('; '));
 }
 return 'begin;\nset local standard_conforming_strings = on;\n'+envelopes.map(e=>'select editorial_private.publish_reviewed('+literal(e.draft.id)+','+json(e.draft)+','+json(e.review)+');').join('\n')+'\ncommit;\n';
}
module.exports={REVISION,CRITERIA,evidence,audit,reviewErrors,draftSQL,publishSQL,canon};
