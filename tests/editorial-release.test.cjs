'use strict';
const fs=require('node:fs'),path=require('node:path'),read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
new Function('return (async()=>{'+read('editorial-ui.js')+'\n'+`
const ok=(v,m)=>{if(!v)throw Error(m)};
const rev='a'.repeat(40),proposal='fixture',digest='b'.repeat(64);let who={uid:'a',epoch:1},role='admin',calls=[],delay=false,unblock;
const listing={protocol:1,active_revision:rev,available_associations:26,releases:[{revision:rev,parent_revision:null,created_at:'fixture'}],manifests:[{id:proposal,parent_revision:rev,count:1,created_at:'fixture'}]};
const blocked={manifest_id:proposal,parent_revision:rev,revision:digest.slice(0,40),digest,ready:false,additions:[],blockers:['<script>blocked</script>'],retained_associations:26};
const client={rpc:async(n,args)=>{calls.push([n,args]);if(n.includes('overview'))return {data:{role,batch_count:0,batches:[],events:[],tracks:['comum']}};if(delay)await new Promise(r=>unblock=r);if(args.op==='preview')return {data:blocked};return {data:listing}}};
const u=ACEditorial.create({client,identity:()=>who});await u.load();ok((await u.releaseLoad()).ok&&u.render().includes('Revisão ativa'),'admin history');const n=calls.length;ok(!(await u.releaseActivate(false)).ok&&calls.length===n,'no activation without confirmation');ok((await u.releasePreview(proposal)).ok&&u.render().includes('Prévia bloqueada')&&!u.render().includes('<script>blocked'),'blocked escaped preview');const k=calls.length;ok(!(await u.releaseActivate(true)).ok&&calls.length===k,'blocked cannot activate');role='reviewer';await u.load();ok(!(await u.releaseLoad()).ok,'reviewer denied');role='admin';await u.load();delay=true;const pending=u.releaseLoad();who={uid:'b',epoch:2};u.reset();unblock();ok((await pending).stale&&!u.render().includes(rev),'late response isolated');
return 'PASS: release history, blocked preview, explicit confirmation, no activation RPC, access and session isolation';
`+'})()')().then(console.log,e=>{console.error(e);process.exitCode=1});
