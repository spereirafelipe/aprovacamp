'use strict';
const fs=require('node:fs'),path=require('node:path'),read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const docs=['source-coverage-v2.json','source-register-v2.json','bibliography-backlog-v2.json'].map(p=>JSON.parse(read('content/editorial/'+p)));
const original='e04e0d55298a8ad498a6231ba2592641ad1fe0de';
const fixture={catalog_revision:original,release_protocol:1,inventory:[],batches:[],as_of:'test-fixture',sources:docs[1].records.filter(r=>r.status==='trecho_verificado').flatMap(r=>r.evidence.filter(e=>e.use==='conteudo'&&!r.hold_evidence?.includes(e.id)).flatMap(e=>e.competencies.map(c=>({ref:r.id+':'+e.id,track:c.track,competency:c.competency,citation:r.id+':'+e.id+' | '+e.locator,url:r.url,normative:r.normative===true}))))};
const run=new Function('docs','fixture',read('editorial-planner.js')+'\n'+read('editorial-research.js')+'\n'+`
const ok=(v,m)=>{if(!v)throw Error(m)},reject=(fn,m)=>{let bad=false;try{fn()}catch{bad=true}ok(bad,m)};
const base=ACPlanner.analyze(fixture);ok(!base.mismatch&&base.entries.filter(x=>x.sources.length).length===18,'original catalog unchanged');
const revision='a'.repeat(40),ref='DOC-'+'b'.repeat(32)+':E1';
// Synthetic transport metadata only: no candidate, approval, question or real activation.
const extra={ref,track:'ciencias',competency:'Ecologia',citation:ref+' | fixture section',url:'https://example.test/metadata-only',normative:false,claim:'Synthetic transport metadata, not a scientific claim.'};
const current={...fixture,catalog_revision:revision,sources:[...fixture.sources,extra]};
const a=ACPlanner.analyze(current);ok(!a.mismatch&&a.catalog_revision===revision&&a.entries.find(x=>x.competency==='Ecologia').sources.some(x=>x.ref===ref),'dynamic revision transport');
ok(a.entries.filter(x=>x.sources.length).length===19,'new coverage');
const p=ACPlanner.plan(current,{size:12,mode:'science',batch:'CF-999'});ok(p.catalog_revision===revision&&ACPlanner.order(p).includes(revision),'order uses active revision');
ok(ACDocResearch.queue(a,...docs).find(x=>x.competency==='Ecologia').stage==='expansao','research uses active coverage');
const filtered={...current,sources:fixture.sources};ok(!ACPlanner.analyze(filtered).mismatch&&ACDocResearch.queue(ACPlanner.analyze(filtered),...docs).find(x=>x.competency==='Ecologia').stage==='lacuna','unavailable extra omitted without baseline loss');
reject(()=>ACPlanner.analyze({...current,release_protocol:0}),'old transport cannot supply new revision');reject(()=>ACPlanner.plan({...current,sources:current.sources.slice(1)}),'missing baseline');reject(()=>ACPlanner.plan({...current,sources:[...current.sources,extra]}),'duplicate transport association');reject(()=>ACPlanner.plan({...current,sources:[...fixture.sources,{...extra,competency:'UNKNOWN'}]}),'unknown competency');
const tasks=ACDocResearch.select(ACDocResearch.queue(a,...docs),{limit:2});const raw=JSON.stringify({schema:'ac-document-candidates-v1',catalog_revision:revision,candidates:[]});
ok(ACDocResearch.intake(raw,tasks,revision).catalog_revision===revision&&ACDocResearch.order(tasks,revision).includes(revision),'research revision carried');reject(()=>ACDocResearch.intake(raw,tasks),'old research payload rejected');
return 'PASS: baseline preservation, revision-aware transport, dynamic coverage, unavailable sources, duplicate/mismatch rejection and research revision';
`);console.log(run(docs,fixture));
