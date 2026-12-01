'use strict';
const ACPlanner=(()=>{
 const REVISION='e04e0d55298a8ad498a6231ba2592641ad1fe0de';
 const tracks=['comum','ciencias','portugues','ingles'];
 const key=(t,c)=>t+'|'+c;
 const variants=['reconhecimento','aplicacao','transferencia'];
 const cognitive=['compreender','aplicar','analisar'];
 const levels=[2,3,4];
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
 function inventory(raw){
  if(typeof raw!=='string'||raw.length>1048576)throw Error('Inventário excede 1 MiB.');
  const d=JSON.parse(raw);
  if(!obj(d)||!Array.isArray(d.items)||d.items.length>10000||typeof d.as_of!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(d.as_of)||!Number.isFinite(Date.parse(d.as_of)))throw Error('Informe inventário com data ISO e array items.');
  const ids=new Set(),families=new Map();
  for(const q of d.items){
   if(!obj(q)||Object.keys(q).some(k=>!['id','track_id','competency','difficulty','family_id','published','study_enabled','normative_status'].includes(k))||typeof q.id!=='string'||!q.id||ids.has(q.id)||!tracks.includes(q.track_id)||typeof q.competency!=='string'||!Number.isInteger(q.difficulty)||q.difficulty<1||q.difficulty>5||!(q.family_id===null||typeof q.family_id==='string'&&/^[A-Z0-9][A-Z0-9_-]{3,59}$/.test(q.family_id))||typeof q.published!=='boolean'||typeof q.study_enabled!=='boolean'||!['vigente','nao_aplicavel','revisar','superada','historica'].includes(q.normative_status))throw Error('Inventário inválido: utilize exclusivamente os campos de planejamento.');
   if(q.family_id!==null){const k=key(q.track_id,q.competency);if(families.has(q.family_id)&&families.get(q.family_id)!==k)throw Error('Família conflitante no inventário.');families.set(q.family_id,k)}ids.add(q.id);
  }
  return d;
 }
 function model(matrix,coverage,catalog,backlog){
  if(!Array.isArray(matrix)||!Array.isArray(coverage?.coverage)||!Array.isArray(catalog?.records)||!Array.isArray(backlog?.records))throw Error('Biblioteca incompleta.');
  const verified=new Map();
  for(const r of catalog.records)if(r.status==='trecho_verificado')for(const e of r.evidence||[])if(e.use==='conteudo'&&!r.hold_evidence?.includes(e.id))verified.set(r.id+':'+e.id,{id:r.id+':'+e.id,url:r.url,citation:r.id+':'+e.id+' | '+e.locator,claim:e.claim,normative:r.normative===true,competencies:e.competencies});
  const rows=[],seen=new Set();
  for(const m of matrix){
   if(!tracks.includes(m.track)||!Number.isInteger(m.target)||m.target<1||!Array.isArray(m.competencies)||!m.competencies.length||!Number.isInteger(m.priority))throw Error('Matriz inválida.');
   m.competencies.forEach((c,i)=>{
    const k=key(m.track,c),match=coverage.coverage.filter(x=>x.track===m.track&&x.axis===m.axis&&x.competency===c);
    if(seen.has(k)||match.length!==1)throw Error('Matriz e cobertura divergentes: '+k);seen.add(k);
    const doc=match[0],evidence=[...new Set(doc.evidence||[])].map(id=>verified.get(id)).filter(e=>e&&e.competencies.some(x=>x.track===m.track&&x.competency===c));
    rows.push({track:m.track,axis:m.axis,competency:c,priority:m.priority,target:Math.floor(m.target/m.competencies.length)+(i<m.target%m.competencies.length?1:0),stage:doc.stage,evidence:doc.stage==='trecho_mapeado'?evidence:[],bibliography:backlog.records.filter(b=>b.track===m.track&&b.status==='pendente').map(b=>({authors:b.authors,basis:b.basis,source_id:b.source_id}))});
   });
  }
  if(rows.length!==coverage.coverage.length)throw Error('Cobertura não reconciliada.');
  return rows;
 }
 function plan(rows,inv,batch,quotas){
  if(!/^CF-[0-9]{3,6}$/.test(batch))throw Error('Código de lote inválido.');
  if(!inv||!Array.isArray(inv.items))throw Error('Importe inventário antes de gerar encomendas.');
  if(!obj(quotas)||Object.keys(quotas).length!==4||tracks.some(t=>!Number.isInteger(quotas[t])||quotas[t]<0||quotas[t]>40)||Object.values(quotas).reduce((a,b)=>a+b,0)<1||Object.values(quotas).reduce((a,b)=>a+b,0)>40)throw Error('Distribuição: 1–40 itens, inteiros por trilha.');
  const counts=new Map(),used=new Set(),unknown=[];
  const lookup=new Set(rows.map(r=>key(r.track,r.competency)));
  for(const q of inv.items){
   if(q.family_id)used.add(q.family_id);
   const k=key(q.track_id,q.competency);if(!lookup.has(k)){unknown.push(q.id);continue}
   const a=counts.get(k)||{active:0,draft:0,retained:0,levels:[0,0,0,0,0]};
   if(q.study_enabled&&['vigente','nao_aplicavel'].includes(q.normative_status)){if(q.published){a.active++;a.levels[q.difficulty-1]++}else{a.draft++;a.levels[q.difficulty-1]++}}else a.retained++;
   counts.set(k,a);
  }
  const distribution={},orders=[],gaps=[],details=[],byTrack={};
  for(const t of tracks){
   const candidates=rows.filter(r=>r.track===t).map(r=>{const a=counts.get(key(t,r.competency))||{active:0,draft:0,retained:0,levels:[0,0,0,0,0]};return {...r,...a,planned:0}});
   byTrack[t]=candidates;distribution[t]={requested:quotas[t],planned:0,unfilled:0,difficulty:[0,0,0,0,0]};
   for(const r of candidates)if(!r.evidence.length)gaps.push({track:t,axis:r.axis,competency:r.competency,target:r.target,priority:r.priority,reason:'Sem recorte utilizável no catálogo fixado',bibliography:r.bibliography});
   let serial=1,remaining=quotas[t],prefix='F-'+batch+'-'+t.toUpperCase()+'-';
   while(remaining>0){
    const eligible=candidates.filter(r=>r.evidence.length&&r.active+r.draft+r.planned<r.target).sort((a,b)=>((b.target-b.active-b.draft-b.planned)*b.priority/b.target)-((a.target-a.active-a.draft-a.planned)*a.priority/a.target)||b.priority-a.priority||a.planned-b.planned||a.competency.localeCompare(b.competency,'pt-BR'));
    if(!eligible.length)break;const r=eligible[0];let family;do{family=prefix+String(serial++).padStart(3,'0')}while(used.has(family));used.add(family);
    const n=Math.min(3,remaining,r.target-r.active-r.draft-r.planned);
    for(let i=0;i<n;i++){
     const difficulty=levels[i],e=r.evidence[0];orders.push({track_id:t,axis:r.axis,competency:r.competency,family_id:family,variant:variants[i],cognitive:cognitive[i],difficulty,evidence_ids:[e.id],source_ref:e.citation,source_url:e.url,source_claim:e.claim,normative_status:e.normative?'revisar':'nao_aplicavel',instruction:'Contexto novo, operação cognitiva distinta, cinco alternativas plausíveis e feedback individual. Não reproduzir questões existentes.'});
     distribution[t].difficulty[difficulty-1]++;r.planned++;remaining--;distribution[t].planned++;
    }
   }
   distribution[t].unfilled=remaining;
   for(const r of candidates)details.push({track:t,axis:r.axis,competency:r.competency,target:r.target,active:r.active,draft:r.draft,retained:r.retained,planned:r.planned,difficulty:r.levels,documented:r.evidence.length>0});
  }
  return {schema:'ac-planner-order-v1',catalog_revision:REVISION,batch,inventory_as_of:inv.as_of,distribution,orders,gaps,details,unknown_inventory_ids:unknown};
 }
 function prompt(p){
  if(!p.orders.length)return 'Nenhuma encomenda de questões: resolva as lacunas documentais e reveja a distribuição.';
  const envelope={schema:p.schema,batch:p.batch,catalog_revision:p.catalog_revision,orders:p.orders};
  return 'Você é um autor de rascunhos para a Content Factory do AprovaCamp, estilo FCC pré-edital. Produza exclusivamente o array JSON de questions compatível com Validador v2; não produza pareceres, aprovações, publicação ou SQL. Não invente fontes: consulte o recorte indicado; se insuficiente, informe a lacuna separadamente e não gere o item. Campos exatos: id (acNN-...), track_id, topic, competency, difficulty, prompt, options (5), correct_index (0–4), feedback (5), origin autoral, target_board FCC, source_ref, source_url, normative_status, version 1, reviewed_at null, published false, study_enabled true, content_meta. Metadados: editorial_schema 2, catalog_revision, batch, family_id, author_id pseudônimo estável, cognitive, variant, format (direta/caso/proposicoes/dados/texto), review_status rascunho, skill, context_signature (distinta e >=12 caracteres), solution, evidence_ids, distractor_tags (correta apenas no índice correto; demais: confusao_conceitual, leitura_parcial, inferencia_indevida, generalizacao, erro_procedimental, legislacao_desatualizada, confusao_metodologica ou outro_justificado). Preserve os campos da encomenda aplicáveis ao esquema. Não inclua campos extras. Não copie questões de prova. Distinga as variantes cognitivamente, não apenas trocando números ou nomes. Alterne posição do gabarito. Normas pendentes ficam em revisar. Não simule revisão humana. O retorno ainda exige importação privada, validação e revisão independente.\n\n'+JSON.stringify(envelope,null,2);
 }
 return Object.freeze({REVISION,tracks,inventory,model,plan,prompt});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=ACPlanner;
