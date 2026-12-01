'use strict';
const Adaptive=(()=>{
 const DAY=86400000;
 const config=Object.freeze({version:'0.9.1',diagnosticLimit:40,stableMinItems:3,stableMinDays:3,stableMinDelayedItems:2,stableMinRecent:.8,stableMinRetention:.75});
 const key=q=>JSON.stringify([q.track_id,q.competency||q.topic]);
 const eligible=q=>q.study_enabled!==false&&q.published!==false&&['vigente','nao_aplicavel'].includes(q.normative_status||'nao_aplicavel');
 function evidence(qs,d,now=Date.now()){
  qs=qs.filter(eligible);
  const groups=new Map();
  for(const q of qs){const k=key(q);if(!groups.has(k))groups.set(k,{key:k,track:q.track_id,name:q.competency||q.topic,qs:[]});groups.get(k).qs.push(q)}
  const out=[];
  for(const g of groups.values()){
   const events=[],delayed=[],days=new Set(),distinct=new Set(),delayedItems=new Set();let errors=0,overdue=0,confidentErrors=0;
   for(const q of g.qs){
    const h=d.by.get(q.id);if(!h)continue;
    const seenDays=new Set();let prev=null;
    for(const a of h.rows){
     const at=Date.parse(a.created_at);if(!Number.isFinite(at)||at>now)continue;
     if(!seenDays.has(a.day)){
      seenDays.add(a.day);days.add(a.day);distinct.add(q.id);events.push(a);
      if(prev&&at-Date.parse(prev.created_at)>=DAY&&at>=prev.due){delayed.push(a);delayedItems.add(q.id)}
      if(!a.ok&&a.confidence>=4)confidentErrors++;
     }
     prev=a;
    }
    if(prev&&!prev.ok)errors++;
    if(prev&&prev.due<=now)overdue++;
   }
   events.sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)||a.id.localeCompare(b.id));
   const recent=events.slice(-10),rate=recent.length?recent.filter(a=>a.ok).length/recent.length:null;
   const retention=delayed.length?delayed.filter(a=>a.ok).length/delayed.length:null;
   let state=events.length?'insufficient':'new';
   if(distinct.size>=2&&days.size>=2&&events.length>=3)state='learning';
   if(distinct.size>=config.stableMinItems&&days.size>=config.stableMinDays&&delayedItems.size>=config.stableMinDelayedItems&&rate>=config.stableMinRecent&&retention>=config.stableMinRetention&&!errors&&!overdue)state='stable';
   if(errors||rate!==null&&rate<.6)state='attention';
   out.push({...g,available:g.qs.length,distinct:distinct.size,days:days.size,observations:events.length,delayed:delayed.length,delayedItems:delayedItems.size,recent:rate,retention,errors,overdue,confidentErrors,state});
  }
  return out.sort((a,b)=>a.track.localeCompare(b.track)||a.name.localeCompare(b.name));
 }
 function build(qs,d,{limit=10,today,now=Date.now(),diagnostic=false}={}){
  qs=qs.filter(eligible);
  limit=Math.max(0,Math.floor(limit));if(!limit)return [];
  const e=new Map(evidence(qs,d,now).map(x=>[x.key,x]));
  const candidates=qs.filter(q=>{const l=d.by.get(q.id)?.last;return diagnostic?!l:!l||l.day!==today&&(l.due<=now||!l.ok)});
  const used=new Set(),out=[],tracks=new Map(),comps=new Map();let previous=null;
  const bucket=q=>{const l=d.by.get(q.id)?.last;if(!l)return diagnostic?'diagnostic':'new';if(l.due<=now)return 'review';return 'weak'};
  function choose(allowed){
   const avail=candidates.filter(q=>!used.has(q.id)&&allowed.includes(bucket(q)));
   if(!avail.length)return false;
   function score(q){
    const g=e.get(key(q)),l=d.by.get(q.id)?.last,kind=bucket(q);
    const target=g.state==='stable'?4:g.state==='attention'?2:2.5;
    return (kind==='review'?30:kind==='weak'?24:10)+(l&&!l.ok?12:0)+(l?.confidence>=4&&!l.ok?4:0)+(l&&l.due<=now?Math.min(12,(now-l.due)/DAY*2):0)+(g.state==='attention'?9:0)+(diagnostic&&g.distinct===0?8:0)-Math.abs((Number(q.difficulty)||2)-target)*1.5-(tracks.get(q.track_id)||0)*12-(comps.get(key(q))||0)*20-(previous?.track_id===q.track_id?7:0)-(previous&&key(previous)===key(q)?12:0);
   }
   let q=avail[0],best=score(q);for(let i=1;i<avail.length;i++){const candidate=avail[i],s=score(candidate);if(s>best||s===best&&candidate.id.localeCompare(q.id)<0){q=candidate;best=s}}const kind=bucket(q);used.add(q.id);tracks.set(q.track_id,(tracks.get(q.track_id)||0)+1);comps.set(key(q),(comps.get(key(q))||0)+1);previous=q;
   out.push({q,kind,reason:kind==='diagnostic'?'Primeiro contato: ampliar a amostra do diagnóstico.':kind==='review'?'Revisão agendada: testar a retenção.':kind==='weak'?'Retomar uma dificuldade recente.':'Novo conteúdo: ampliar a cobertura.'});return true;
  }
  if(diagnostic){while(out.length<limit&&choose(['diagnostic'])){}return out}
  const pattern=['review','new','review','weak','review','new','weak','review','weak','review'];
  for(let i=0;i<limit;i++)if(!choose([pattern[i%pattern.length]])&&!choose(['review','weak','new']))break;
  return out;
 }
 function label(state){return {new:'Não avaliada',insufficient:'Evidência insuficiente',learning:'Em desenvolvimento',attention:'Requer atenção',stable:'Evidência consistente'}[state]||'Não avaliada'}
 return Object.freeze({config,key,evidence,build,label});
})();