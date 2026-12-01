'use strict';
const fs=require('node:fs'),path=require('node:path');const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const data=['source-coverage-v2.json','source-register-v2.json','bibliography-backlog-v2.json'].map(p=>JSON.parse(read('content/editorial/'+p)));
const fixture={catalog_revision:'e04e0d55298a8ad498a6231ba2592641ad1fe0de',inventory:[],batches:[],as_of:'fixture',sources:data[1].records.filter(r=>r.status==='trecho_verificado').flatMap(r=>r.evidence.filter(e=>e.use==='conteudo'&&!r.hold_evidence?.includes(e.id)).flatMap(e=>e.competencies.map(c=>({ref:r.id+':'+e.id,track:c.track,competency:c.competency,citation:r.id+':'+e.id+' | '+e.locator,url:r.url,normative:r.normative===true}))))};
new Function('data','fixture','return (async()=>{'+read('editorial-planner.js')+'\n'+read('editorial-research.js')+'\n'+read('editorial-ui.js')+'\n'+
`
const ok=(x,m)=>{if(!x)throw Error(m)},reject=(fn,m)=>{let failed=false;try{fn()}catch{failed=true}ok(failed,m)};
const a=ACPlanner.analyze(fixture),rows=ACDocResearch.queue(a,...data);
ok(rows.length===64&&rows.filter(x=>x.stage==='lacuna').length===46&&rows.filter(x=>x.stage==='expansao').length===18,'matrix and coverage');
ok(rows.every((r,i)=>!i||rows[i-1].score>=r.score),'priority ordering');
ok(rows.find(r=>r.competency==='Avaliação na rede').leads.some(l=>l.id==='SME-AVALIACAO-V1'),'municipal backlog');
const tasks=ACDocResearch.select(rows,{track:'ciencias',limit:3});ok(tasks.length===3&&tasks.every(t=>t.track==='ciencias'&&t.stage==='lacuna'),'filter');
ok(ACDocResearch.order(tasks).includes('Não produza questões')&&ACDocResearch.order(tasks).includes('candidato'),'research-only order');
reject(()=>ACDocResearch.queue(a,{...data[0],coverage:data[0].coverage.slice(1)},data[1],data[2]),'incomplete catalog');
const cand={task_id:tasks[0].id,title:'Fixture bibliográfica',issuer:'Fixture',edition:'2026',url:'https://example.test/document',access:'pendente',checked_at:null,locator:null,claim:null,limitations:'Acesso não realizado; dado sintético.',normative:'pendente',status:'candidato'};
const pack=candidates=>JSON.stringify({schema:'ac-document-candidates-v1',catalog_revision:ACDocResearch.revision,candidates});
ok(ACDocResearch.intake(pack([cand]),tasks).unanswered.length===2,'unanswered');
reject(()=>ACDocResearch.intake(pack([{...cand,status:'trecho_verificado'}]),tasks),'cannot accept');reject(()=>ACDocResearch.intake(pack([{...cand,claim:'Invented claim for test'}]),tasks),'no fake claim');reject(()=>ACDocResearch.intake(pack([{...cand,url:'javascript:alert(1)'}]),tasks),'unsafe URL');reject(()=>ACDocResearch.intake(pack([cand,cand]),tasks),'duplicate');reject(()=>ACDocResearch.intake(pack([{...cand,task_id:'unknown'}]),tasks),'outside scope');reject(()=>ACDocResearch.intake(pack([{...cand,human_confirmed:true}]),tasks),'approval field forbidden');
let who={uid:'a',epoch:1},role='admin';
const client={rpc:async n=>{if(n.includes('overview'))return {data:{role,batch_count:0,batches:[],events:[],tracks:['comum']}};return {data:fixture}}};
const fetcher=async p=>({ok:true,json:async()=>data[['source-coverage-v2.json','source-register-v2.json','bibliography-backlog-v2.json'].indexOf(p.split('/').pop().split('?')[0])]});
const u=ACEditorial.create({client,identity:()=>who});await u.load();ok((await u.researchLoad(fetcher)).ok&&u.render().includes('46/64'),'admin panel');ok(u.researchBuild('ciencias','lacuna',3).ok,'build');ok(u.researchIntake(pack([cand])).ok&&u.render().includes('Fixture bibliográfica'),'triage');
ok(!u.researchIntake(pack([{...cand,status:'trecho_verificado'}])).ok&&!u.render().includes('edResearchExportCopy'),'invalid clears export');
role='reviewer';await u.load();ok(!(await u.researchLoad(fetcher)).ok&&!u.render().includes('edResearchOrder'),'reviewer blocked');
role='admin';await u.load();let unblock;const gate=new Promise(r=>unblock=r);const pending=u.researchLoad(async p=>{await gate;return fetcher(p)});await Promise.resolve();await Promise.resolve();who={uid:'b',epoch:2};u.reset();unblock();ok((await pending).stale&&!u.render().includes('edResearchOrder'),'late response isolation');
return 'PASS: matrix/coverage, priority, research orders, candidate rejection, role isolation and reset';
`+'})()')(data,fixture).then(console.log,e=>{console.error(e);process.exitCode=1});
