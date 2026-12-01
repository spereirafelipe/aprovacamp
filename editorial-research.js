'use strict';
const ACDocResearch=(()=>{
 const revision='e04e0d55298a8ad498a6231ba2592641ad1fe0de',tracks=['comum','ciencias','portugues','ingles'];
 const key=(t,c)=>JSON.stringify([t,c]),obj=x=>x&&typeof x==='object'&&!Array.isArray(x),str=(s,n,m)=>typeof s==='string'&&s.trim().length>=n&&s.length<=m;
 const hints={
 'Avaliação na rede':['SME-AVALIACAO-V1','SME-AVALIACAO-V2'],'Bases legais da SME':['SME-BASES-LEGAIS','SME-LEI-12501','SME-PME-15029'],'Cadernos temáticos':['SME-PESCO','SME-BIBLIOTECA'],'Diretrizes curriculares municipais':['SME-DIRETRIZES-AF-2015','SME-QUADROS-AF-2013'],'BNCC':['FED-BNCC'],'EJA':['FED-LDB','SME-BIBLIOTECA'],'LDB':['FED-LDB'],'ECA':['FED-ECA'],'Educação inclusiva':['FED-LBI','FED-DECRETO-12773','SME-EE-2025','SME-PPP-EE-2025'],'Direitos humanos e diversidade':['SME-ANTIRRACISTA','FED-LBI'],'Avaliação formativa':['SME-AVALIACAO-V1','SME-AVALIACAO-V2'],'Currículo e PPP':['SME-DIRETRIZES-AF-2015','SME-PPP-EE-2025','FED-LDB'],'Gestão democrática':['FED-LDB','SME-DIRETRIZES-AF-2015'],'Planejamento e trabalho docente':['SME-QUADROS-AF-2013','FED-LDB'],'Fisiologia humana':['SCI-OPENSTAX-FISIO'],'Evolução':['SCI-OPENSTAX-EVOL'],'Genética':['SCI-OPENSTAX-GEN','SCI-OPENSTAX-EVOL'],'Química':['SCI-OPENSTAX-QUIM'],'Investigação científica':['SCI-SASSERON-2015','SME-PESCO','SME-QUADROS-AF-2013'],'Didática de Ciências e BNCC':['FED-BNCC','SME-DIRETRIZES-AF-2015','SCI-SASSERON-2015'],'Variação linguística':['POR-LETRAMENTO-VARIACAO'],'Multiletramentos':['SME-DIRETRIZES-AF-2015'],'Gêneros discursivos':['SME-DIRETRIZES-AF-2015'],'Grammar in use':['ING-CAMBRIDGE-CONTRAST'],'Cohesion and discourse':['ING-CAMBRIDGE-CONTRAST'],'Assessment and literacy':['ING-BC-ASSESSMENT'],'Reading':['SME-DIRETRIZES-AF-2015'],'Interculturality and ELF':['SME-DIRETRIZES-AF-2015']};
 const policy={comum:'Documentos oficiais, legislação consolidada, pesquisas acadêmicas e referências de educação e língua portuguesa.',ciencias:'Livros-texto acadêmicos abertos, artigos revisados por pares, órgãos científicos e documentos curriculares.',portugues:'Produção acadêmica de linguística, literatura e ensino de língua; bibliografia histórica a confirmar.',ingles:'Linguística aplicada, gramáticas de referência e documentos curriculares; fontes em inglês quando pertinente.'};
 function queue(a,coverage,catalog,backlog){
  if(!a||a.mismatch||a.unmatched||!Array.isArray(a.entries)||!Array.isArray(coverage?.coverage)||!Array.isArray(catalog?.records)||!Array.isArray(backlog?.records))throw Error('Matriz ou biblioteca incompatível.');
  const cov=new Map(coverage.coverage.map(c=>[key(c.track,c.competency),c])),records=new Map(catalog.records.map(r=>[r.id,r]));
  if(cov.size!==coverage.coverage.length||cov.size!==a.entries.length||records.size!==catalog.records.length)throw Error('Biblioteca divergente.');
  return a.entries.map(e=>{
   const c=cov.get(key(e.track,e.competency)),known=[...new Set(e.sources.map(s=>s.ref))].sort();
   if(!c||c.axis!==e.axis||!Array.isArray(c.evidence)||JSON.stringify(known.filter(ref=>!/^DOC-[a-f0-9]{32}:E1$/.test(ref)))!==JSON.stringify([...new Set(c.evidence)].sort())||c.stage!==(c.evidence.length?'trecho_mapeado':'lacuna'))throw Error('Recortes divergentes: '+e.competency);
   const deficit=Math.max(0,e.target-e.active-e.draft),legal=e.axis==='Legislação e inclusão'||e.competency==='Bases legais da SME';
   const score=100*Number(!known.length)+25*Number(e.active+e.draft===0)+10*e.priority+Math.round(20*deficit/e.target)+5*Number(legal);
   const leads=[...new Set([...(hints[e.competency]||[]),...(e.track==='comum'?[]:['VUNESP-PCAM2203'])])].map(id=>records.get(id)).filter(Boolean).map(r=>({id:r.id,title:r.title,url:r.url,status:r.status,gap:r.gap||''}));
   const authors=backlog.records.filter(b=>b.track===e.track&&b.status==='pendente').flatMap(b=>b.authors||[]);
   return {id:key(e.track,e.competency),track:e.track,axis:e.axis,competency:e.competency,target:e.target,active:e.active,draft:e.draft,deficit,priority:e.priority,score,stage:known.length?'expansao':'lacuna',known,legal,leads,authors};
  }).sort((x,y)=>y.score-x.score||x.track.localeCompare(y.track)||x.competency.localeCompare(y.competency,'pt-BR'));
 }
 function select(rows,{track='all',stage='lacuna',limit=8}={}){
  if(!['all',...tracks].includes(track)||!['lacuna','expansao','all'].includes(stage)||!Number.isInteger(limit)||limit<1||limit>12)throw Error('Selecione trilha, escopo e 1–12 competências.');
  return rows.filter(r=>(track==='all'||r.track===track)&&(stage==='all'||r.stage===stage)).slice(0,limit);
 }
 function order(tasks,currentRevision=revision){
  if(!/^[a-f0-9]{40}$/.test(currentRevision))throw Error('Revisão inválida.');
  if(!tasks.length)return '';
  const jobs=tasks.map(t=>({task_id:t.id,track:t.track,axis:t.axis,competency:t.competency,deficit:t.deficit,existing_evidence:t.known,leads:t.leads,historical_authors_unconfirmed:t.authors,search_policy:policy[t.track],normative_check_required:t.legal}));
  return 'ENCOMENDA DE PESQUISA DOCUMENTAL — AprovaCamp\nNão produza questões, gabaritos, aprovações ou SQL. Localize 1–3 recortes distintos por tarefa; abra cada fonte e leia o trecho, não use apenas índice ou resumo de busca. Priorize acesso gratuito e lícito; não contrate serviços. Confirme título, autoria, edição, URL HTTPS direta, página impressa/PDF ou artigo/seção e data de acesso. Para normas, consulte texto consolidado, alterações e vigência. Diferencie bibliografia histórica do edital atual. Parafraseie a afirmação específica e delimite limites; não copie longos trechos. Não repita os recortes conhecidos. Se não puder abrir, marque acesso pendente; não invente localizador, data ou afirmação. Entregue JSON puro no esquema {"schema":"ac-document-candidates-v1","catalog_revision":"'+currentRevision+'","candidates":[{"task_id":"igual ao da tarefa","title":"título","issuer":"autor/instituição","edition":"edição/ano ou não identificado","url":"https://...","access":"lido|pendente","checked_at":"AAAA-MM-DD ou null","locator":"página/seção/artigo ou null","claim":"paráfrase específica ou null","limitations":"limites e pendências","normative":"nao_aplicavel|pendente|conferencia_reportada","status":"candidato"}]}. Se acesso pendente, checked_at, locator e claim devem ser null e normative não pode ser conferencia_reportada. Leitura reportada não equivale a aprovação humana ou evidência aceita. Sem campos extras. Tarefas:\n'+JSON.stringify(jobs,null,2);
 }
 const safeUrl=s=>typeof s==='string'&&s.length<=2048&&/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?::[0-9]{1,5})?(?:[/?#][^\s\\<>"]*)?$/i.test(s);
 const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s&&s<=new Date().toISOString().slice(0,10);
 function intake(raw,tasks,currentRevision=revision){
  if(!/^[a-f0-9]{40}$/.test(currentRevision))throw Error('Revisão inválida.');
  if(typeof raw!=='string'||raw.length>262144)throw Error('Limite de 256 KiB.');
  let d;try{d=JSON.parse(raw)}catch{throw Error('JSON inválido.')}
  if(!obj(d)||Object.keys(d).length!==3||d.schema!=='ac-document-candidates-v1'||d.catalog_revision!==currentRevision||!Array.isArray(d.candidates)||d.candidates.length>36)throw Error('Esquema ou revisão incompatível.');
  const allowed=new Map(tasks.map(t=>[t.id,t])),seen=new Set(),per=new Map(),keys=['task_id','title','issuer','edition','url','access','checked_at','locator','claim','limitations','normative','status'];
  for(const c of d.candidates){
   if(!obj(c)||Object.keys(c).length!==keys.length||keys.some(k=>!Object.hasOwn(c,k))||!allowed.has(c.task_id)||c.status!=='candidato'||!str(c.title,3,300)||!str(c.issuer,2,300)||!str(c.edition,2,100)||!safeUrl(c.url)||!str(c.limitations,5,1500)||!['lido','pendente'].includes(c.access)||!['nao_aplicavel','pendente','conferencia_reportada'].includes(c.normative))throw Error('Candidato inválido ou fora da encomenda.');
   if(c.access==='lido'&&(!validDate(c.checked_at)||!str(c.locator,3,300)||!str(c.claim,15,1500)))throw Error('Leitura reportada exige data, localizador e afirmação.');
   if(c.access==='pendente'&&(c.checked_at!==null||c.locator!==null||c.claim!==null||c.normative==='conferencia_reportada'))throw Error('Fonte não lida não pode conter evidência reportada.');
   if(allowed.get(c.task_id).legal&&c.normative==='nao_aplicavel')throw Error('Tarefa normativa exige pendência ou conferência reportada.');
   const k=JSON.stringify([c.task_id,c.url.replace(/#.*$/,'').replace(/\/$/,''),c.locator?.normalize('NFKC').trim().toLowerCase()??null]);if(seen.has(k))throw Error('Recorte duplicado.');seen.add(k);per.set(c.task_id,(per.get(c.task_id)||0)+1);if(per.get(c.task_id)>3)throw Error('Até três candidatos por tarefa.');
  }
  return {schema:d.schema,catalog_revision:currentRevision,status:'triagem_estrutural_apenas',candidates:d.candidates,unanswered:tasks.filter(t=>!per.has(t.id)).map(t=>t.id)};
 }
 return Object.freeze({revision,queue,select,order,intake});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=ACDocResearch;
