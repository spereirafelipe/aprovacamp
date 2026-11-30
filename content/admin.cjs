// node content/admin.cjs lote.json banco-atual.json
const fs=require('node:fs'),path=require('node:path');const root=__dirname;
if(!process.argv[2]||!process.argv[3]){console.error('Uso: node content/admin.cjs lote.json banco-atual.json');process.exit(2)}
const matrix=JSON.parse(fs.readFileSync(path.join(root,'matrix-v1.json'),'utf8')),existing=JSON.parse(fs.readFileSync(process.argv[3],'utf8')),items=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
if(!Array.isArray(existing))throw Error('O catálogo atual deve ser um array JSON');
const engine=fs.readFileSync(path.join(root,'audit.js'),'utf8');
const {report,sql}=new Function('items','matrix','existing',engine+'\nconst report=ContentAudit.audit(items,matrix,existing);return {report,sql:report.errors.length?null:ContentAudit.draftSQL(items,matrix,existing)}')(items,matrix,existing);
console.log(JSON.stringify(report,null,2));if(!sql)process.exit(1);fs.writeFileSync(process.argv[2]+'.draft.sql',sql,{flag:'wx'});console.log('SQL de rascunho criado; confira o banco e revise antes de executar. Nenhum item publicado.');