'use strict';
const ContentAudit=(()=>{
 const norm=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
 const nonempty=s=>typeof s==='string'&&s.trim().length>0;
 const list=(x,n)=>Array.isArray(x)&&x.length===n&&x.every(nonempty);
 function audit(items,matrix,existing=[]){
  const errors=[],warnings=[],ids=new Set(existing.map(q=>q.id)),prompts=new Set(existing.map(q=>norm(q.prompt))),keys=new Set(matrix.flatMap(m=>m.competencies.map(c=>JSON.stringify([m.track,c])))),counts={},difficulty=[0,0,0,0,0],answers=[0,0,0,0,0];
  if(!Array.isArray(items)||!items.length)return {errors:['Lote vazio ou inválido'],warnings,counts,difficulty,answers};
  items.forEach((q,i)=>{
   const id=q?.id||'linha '+(i+1),err=t=>errors.push(id+': '+t);
   if(!q||typeof q!=='object'||Array.isArray(q)){err('objeto inválido');return}
   if(typeof q.id!=='string'||!/^ac[0-9]{2}-[a-z0-9-]{4,40}$/.test(q.id)||ids.has(q.id))err('ID inválido ou duplicado');ids.add(q.id);
   if(!nonempty(q.prompt)||prompts.has(norm(q.prompt)))err('enunciado ausente ou duplicado');prompts.add(norm(q.prompt));
   if(!keys.has(JSON.stringify([q.track_id,q.competency]))||!nonempty(q.topic))err('competência fora da matriz ou tema ausente');
   if(!list(q.options,5)||new Set((Array.isArray(q.options)?q.options:[]).map(norm)).size!==5)err('cinco alternativas distintas exigidas');
   if(!list(q.feedback,5))err('cinco comentários exigidos');
   if(!Number.isInteger(q.correct_index)||q.correct_index<0||q.correct_index>4)err('gabarito inválido');else answers[q.correct_index]++;
   if(!Number.isInteger(q.difficulty)||q.difficulty<1||q.difficulty>5)err('dificuldade inválida');else difficulty[q.difficulty-1]++;
   if(q.version!==1||q.origin!=='autoral'||q.target_board!=='FCC')err('novo item deve ser autoral, FCC, versão 1');
   if(!nonempty(q.source_ref)||!/^https:\/\/[^/\s]+\S*$/.test(q.source_url||''))err('referência rastreável exigida');
   if(!['vigente','nao_aplicavel','revisar'].includes(q.normative_status))err('status normativo inválido');
   const m=q.content_meta||{};if(!nonempty(m.skill)||!nonempty(m.cognitive)||!nonempty(m.batch)||!['rascunho','revisao_ia','revisao_humana'].includes(m.review_status))err('metadados editoriais incompletos');
   if(m.review_status!=='rascunho'&&!/^\d{4}-\d{2}-\d{2}$/.test(m.review_date||''))err('data de revisão ausente');
   if(q.normative_status==='vigente'&&!/^\d{4}-\d{2}-\d{2}$/.test(m.normative_check||''))err('verificação normativa ausente');
   if(q.published&&(!['revisao_ia','revisao_humana'].includes(m.review_status)||q.normative_status==='revisar'))err('publicação não autorizada');
   if(m.review_status!=='revisao_humana')warnings.push(id+': revisão humana pendente');
   counts[q.track_id]=(counts[q.track_id]||0)+1;
  });return {items:items.length,errors,warnings,counts,difficulty,answers};
 }
 function draftSQL(items,matrix,existing=[]){
  const report=audit(items,matrix,existing);if(report.errors.length)throw Error(report.errors.join('\n'));
  const quote=s=>"'"+String(s).replace(/'/g,"''")+"'";
  const fields=['id','track_id','topic','competency','difficulty','prompt','options','correct_index','feedback','origin','target_board','source_ref','source_url','normative_status','version','published','content_meta'];
  const value=(q,k)=>['difficulty','correct_index','version'].includes(k)?String(q[k]):k==='published'?'false':['options','feedback','content_meta'].includes(k)?quote(JSON.stringify(q[k]))+'::jsonb':quote(q[k]);
  return 'begin;\nset local standard_conforming_strings = on;\ninsert into public.questions('+fields.join(',')+') values\n'+items.map(q=>'('+fields.map(k=>value(q,k)).join(',')+')').join(',\n')+';\ncommit;\n';
 }
 return Object.freeze({audit,draftSQL});
})();