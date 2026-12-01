'use strict';
const Sim=(()=>{
 const labels={language:'Português geral',pedagogy:'Pedagogia e legislação',pedcurrent:'Pedagogia / atualidades',math:'Matemática',info:'Informática',current:'Atualidades',specific:'Conhecimentos específicos',common:'Conhecimentos comuns'};
 const presets={
 quick:{name:'Mini-simulado autoral',minutesPerItem:2,history:false},
 fcc2016:{name:'FCC Campinas · 2016',history:true,minutes:180,counts:{language:10,pedcurrent:15,specific:25}},
 vunesp2022:{name:'Vunesp Campinas · 2022',history:true,minutes:180,counts:{language:10,math:5,pedagogy:10,specific:25}},
 vunesp2023:{name:'Vunesp Campinas · 2023',history:true,minutes:180,counts:{language:10,math:4,info:3,current:3,pedagogy:10,specific:20}}
 };
 const targets=p=>p.pathway==='ciencias'?['ciencias']:['portugues','ingles'];
 const eligible=(q,target)=>q.study_enabled!==false&&q.published&&['vigente','nao_aplicavel'].includes(q.normative_status)&&['comum',target].includes(q.track_id);
 function block(q,target,preset){
  if(q.track_id===target)return 'specific';
  if(preset==='quick')return 'common';
  const c=q.competency||q.topic;
  if(['Interpretação','Coesão e coerência','Semântica e argumentação','Morfossintaxe e norma-padrão'].includes(c))return 'language';
  if(['Matemática','Raciocínio lógico'].includes(c))return 'math';
  if(c==='Informática')return 'info';
  if(c==='Atualidades')return preset==='fcc2016'?'pedcurrent':'current';
  return preset==='fcc2016'?'pedcurrent':'pedagogy';
 }
 const counts=(id,n)=>id==='quick'?{common:Math.ceil(n/2),specific:Math.floor(n/2)}:presets[id].counts;
 function coverage(pool,target,id,n=10){
  const need=counts(id,n);
  return Object.entries(need).map(([key,required])=>{const available=new Set(pool.filter(q=>eligible(q,target)&&block(q,target,id)===key).map(q=>q.id)).size;return {key,required,available,missing:Math.max(0,required-available)}});
 }
 function shuffle(a,rand){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 function build(pool,target,id,n=10,rand=Math.random){
  if(!presets[id]||!['ciencias','portugues','ingles'].includes(target)||id==='quick'&&![5,10,15].includes(n))throw Error('Configuração inválida');
  const cov=coverage(pool,target,id,n);if(cov.some(x=>x.missing))return null;
  const out=[];
  for(const c of cov){
   const available=[...new Map(pool.filter(q=>eligible(q,target)&&block(q,target,id)===c.key).map(q=>[q.id,q])).values()];
   const groups=new Map();
   for(const q of shuffle(available,rand)){const key=q.competency||q.topic;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(q)}
   const round=shuffle([...groups.values()],rand);let selected=0;
   while(selected<c.required){for(const g of round){if(g.length&&selected<c.required){const q=g.pop();out.push({id:q.id,version:q.version,choice:null});selected++}}}
  }
  return out;
 }
 function result(run){
  const by={};let correct=0,wrong=0,blank=0,weighted=0,max=0;
  for(const x of run.items){
   let key=x.block;
   if(run.preset==='quick'&&key!=='specific')key='common';
   if(run.preset==='fcc2016'&&['pedagogy','current'].includes(key))key='pedcurrent';
   const b=by[key]??={total:0,correct:0,wrong:0,blank:0};b.total++;
   const ok=x.choice!==null&&x.choice===x.correct;
   if(x.choice===null){blank++;b.blank++}else if(ok){correct++;b.correct++}else{wrong++;b.wrong++}
   const w=run.preset==='fcc2016'?(key==='specific'?2:1):run.preset==='vunesp2022'?({language:20,math:run.target_track==='ciencias'?10:5,pedagogy:10,specific:run.target_track==='ciencias'?60:65}[key]/counts('vunesp2022')[key]):1;
   max+=w;if(ok)weighted+=w;
  }
  return {correct,wrong,blank,total:run.items.length,weighted,max,by};
 }
 function secondsRemaining(run,now=Date.now()){return Math.max(0,Math.ceil((run.deadline-now)/1000))}
 return Object.freeze({labels,presets,targets,eligible,block,counts,coverage,build,result,secondsRemaining});
})();