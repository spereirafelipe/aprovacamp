'use strict';
const fs=require('node:fs'),path=require('node:path'),P=require('../planner.js');
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'));
const ok=(v,m)=>{if(!v)throw Error(m)},throws=(fn,m)=>{let failed=false;try{fn()}catch{failed=true}ok(failed,m)};
const rows=P.model(read('content/matrix-v1.json'),read('content/editorial/source-coverage-v2.json'),read('content/editorial/source-register-v2.json'),read('content/editorial/bibliography-backlog-v2.json'));
ok(rows.length===64,'full matrix');ok(rows.some(r=>!r.evidence.length)&&rows.some(r=>r.evidence.length),'document gaps');
const empty=P.inventory(JSON.stringify({as_of:'2026-12-01T00:00:00Z',items:[]})),quota={comum:8,ciencias:6,portugues:4,ingles:4};
const p=P.plan(rows,empty,'CF-999',quota);
ok(p.orders.length>0&&p.orders.length<=22,'bounded orders');ok(JSON.stringify(p)===JSON.stringify(P.plan(rows,empty,'CF-999',quota)),'deterministic');
for(const t of P.tracks)ok(p.distribution[t].planned+p.distribution[t].unfilled===quota[t],'quota conservation');
for(const o of p.orders){const r=rows.find(x=>x.track===o.track_id&&x.competency===o.competency);ok(r.evidence.some(e=>e.id===o.evidence_ids[0]),'valid evidence');ok(o.difficulty>=1&&o.difficulty<=5,'valid difficulty')}
for(const id of new Set(p.orders.map(o=>o.family_id))){const os=p.orders.filter(o=>o.family_id===id);ok(os.length<=3&&new Set(os.map(o=>o.variant)).size===os.length&&new Set(os.map(o=>o.competency)).size===1,'family diversity')}
ok(P.prompt(p).includes('published false')&&P.prompt(p).includes('reviewed_at null')&&!P.prompt(p).includes('human_confirmed: true'),'draft-only prompt');
throws(()=>P.plan(rows,empty,'CF-999',{...quota,comum:41}),'max batch');throws(()=>P.plan(rows,null,'CF-999',quota),'missing inventory');throws(()=>P.inventory(JSON.stringify({as_of:empty.as_of,items:[{prompt:'private'}]})),'private fields rejected');
const o=p.orders[0],inv=P.inventory(JSON.stringify({as_of:empty.as_of,items:[{id:'inventory-fixture',track_id:o.track_id,competency:o.competency,difficulty:2,family_id:o.family_id,published:false,study_enabled:true,normative_status:'nao_aplicavel'}]}));
const next=P.plan(rows,inv,'CF-999',quota);ok(!next.orders.some(x=>x.family_id===o.family_id),'existing family collision');ok(next.details.some(x=>x.competency===o.competency&&x.track===o.track_id&&x.draft===1),'counts draft');
console.log('PASS: actual matrix, verified evidence, gaps, quotas, difficulty, family uniqueness, inventory validation and draft-only orders');
