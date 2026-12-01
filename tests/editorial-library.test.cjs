'use strict';
const fs=require('node:fs'),path=require('node:path'),read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
new Function('return (async()=>{'+read('editorial-research.js')+'\n'+read('editorial-ui.js')+'\n'+`
const ok=(x,m)=>{if(!x)throw Error(m)};
let who={uid:'a',epoch:1},role='admin',calls=[],hold=false,release;
const candidate={id:'fixture',track:'ciencias',competency:'Ecologia',state:'pending',conflicts:0,existing_source:0,token:'a'.repeat(64),candidate:{title:'<script>fixture</script>',issuer:'fixture',edition:'2026',access:'pendente',normative:'pendente',url:'https://example.test',limitations:'fixture only'},review:null};
const data={catalog_revision:ACDocResearch.revision,items:[candidate],manifests:[],total:1};
const client={rpc:async(n,args)=>{calls.push([n,args]);if(n.includes('overview'))return {data:{role,batch_count:0,batches:[],events:[],tracks:['comum']}};if(hold)await new Promise(r=>release=r);return {data}}};
const u=ACEditorial.create({client,identity:()=>who});await u.load();ok((await u.libraryLoad()).ok&&u.render().includes('BIBLIOTECA EDITORIAL VIVA'),'admin library');
u.librarySelect('fixture');ok(u.render().includes('&lt;script&gt;')&&!u.render().includes('<script>'),'escaped candidate');
const before=calls.length;ok(!(await u.libraryReview({confirmed:false,decision:'recommend',notes:'Synthetic fixture only'})).ok,'human confirmation required');ok(!(await u.libraryReview({confirmed:true,decision:'recommend',notes:'Synthetic fixture only not a review',source_reopened:true,normative_rechecked:true})).ok,'unread source cannot recommend');ok(!(await u.libraryStage(['fixture'],true)).ok,'pending cannot stage');ok(!(await u.librarySave(true)).ok,'triage required');ok(calls.length===before,'no write RPC called');
role='reviewer';await u.load();ok(!(await u.libraryLoad()).ok&&!u.render().includes('edLibraryOpen'),'reviewer blocked');
role='admin';await u.load();hold=true;const pending=u.libraryLoad();who={uid:'b',epoch:2};u.reset();release();ok((await pending).stale&&!u.render().includes('fixture'),'account switch');
return 'PASS: library access, escaped render, missing confirmation, unread/pending blocks, no write RPC, session isolation';
`+'})()')().then(console.log,e=>{console.error(e);process.exitCode=1});
