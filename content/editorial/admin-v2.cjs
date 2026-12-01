'use strict';
const fs=require('node:fs'),path=require('node:path'),V=require('./validator-v2.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const [mode,file,current,confirm]=process.argv.slice(2);
try{
 if(!['audit','draft','publish'].includes(mode)||!file||!current||mode==='publish'&&confirm!=='--confirm-human')throw Error('Uso: node content/editorial/admin-v2.cjs audit|draft lote.json catalogo-atual.json OU publish revisoes.json catalogo-atual.json --confirm-human');
 const matrix=read(path.join(__dirname,'../matrix-v1.json')),cat=read(path.join(__dirname,'source-register-v2.json')),data=read(file),existing=read(current);
 if(!Array.isArray(existing))throw Error('Catálogo atual deve conter todas as linhas de questions, incluindo rascunhos');
 if(mode==='audit'||mode==='draft'){
  const r=V.audit(data,matrix,cat,existing);console.log(JSON.stringify(r,null,2));if(r.errors.length)throw Error('Auditoria reprovada');if(mode==='draft')fs.writeFileSync(file+'.draft.sql',V.draftSQL(data,matrix,cat,existing),{flag:'wx'});
 }else{
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  fs.writeFileSync(file+'.publish.sql',V.publishSQL(data,matrix,cat,existing,today,true),{flag:'wx'});
 }
 console.log('Nenhuma operação executada no banco. SQL separado requer administrador.');
}catch(e){console.error(e.message);process.exitCode=1}
