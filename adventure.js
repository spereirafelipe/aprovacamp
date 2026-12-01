'use strict';
const ACAdventure=(()=>{
 const MATRIX=[
 {
  "track": "comum",
  "axis": "Português geral",
  "competencies": [
   "Interpretação",
   "Coesão e coerência",
   "Semântica e argumentação",
   "Morfossintaxe e norma-padrão"
  ],
  "target": 60,
  "priority": 3,
  "history": "2022;2023;2016"
 },
 {
  "track": "comum",
  "axis": "Pedagogia",
  "competencies": [
   "Gestão democrática",
   "Avaliação formativa",
   "Currículo e PPP",
   "Tendências pedagógicas",
   "Aprendizagem e desenvolvimento",
   "Planejamento e trabalho docente",
   "Alfabetização e letramento"
  ],
  "target": 75,
  "priority": 3,
  "history": "2022;2023;2016"
 },
 {
  "track": "comum",
  "axis": "Legislação e inclusão",
  "competencies": [
   "LDB",
   "ECA",
   "BNCC",
   "Educação inclusiva",
   "Direitos humanos e diversidade",
   "EJA"
  ],
  "target": 45,
  "priority": 3,
  "history": "2022;2023"
 },
 {
  "track": "comum",
  "axis": "Campinas",
  "competencies": [
   "Diretrizes curriculares municipais",
   "Avaliação na rede",
   "Bases legais da SME",
   "Cadernos temáticos"
  ],
  "target": 35,
  "priority": 3,
  "history": "2022;2023"
 },
 {
  "track": "comum",
  "axis": "Blocos variáveis",
  "competencies": [
   "Matemática",
   "Raciocínio lógico",
   "Informática",
   "Atualidades"
  ],
  "target": 25,
  "priority": 1,
  "history": "2022;2023;2016 (atualidades)"
 },
 {
  "track": "ciencias",
  "axis": "Vida e evolução",
  "competencies": [
   "Evolução",
   "Ecologia",
   "Genética",
   "Fisiologia humana",
   "Saúde e microbiologia",
   "Reprodução e sexualidade",
   "Diversidade dos seres vivos"
  ],
  "target": 65,
  "priority": 3,
  "history": "2022;2023;2016"
 },
 {
  "track": "ciencias",
  "axis": "Matéria e energia",
  "competencies": [
   "Química",
   "Termologia",
   "Mecânica",
   "Eletricidade e óptica"
  ],
  "target": 45,
  "priority": 3,
  "history": "2022;2023;2016"
 },
 {
  "track": "ciencias",
  "axis": "Terra e Universo",
  "competencies": [
   "Astronomia",
   "Geociências e clima"
  ],
  "target": 20,
  "priority": 3,
  "history": "2022;2023;2016"
 },
 {
  "track": "ciencias",
  "axis": "Ensino de Ciências",
  "competencies": [
   "Investigação científica",
   "Ciência, tecnologia e sociedade",
   "Didática de Ciências e BNCC"
  ],
  "target": 30,
  "priority": 3,
  "history": "2022;2023;2016"
 },
 {
  "track": "portugues",
  "axis": "Texto e discurso",
  "competencies": [
   "Gêneros discursivos",
   "Coesão",
   "Semântica e argumentação",
   "Intertextualidade",
   "Leitura e produção textual"
  ],
  "target": 35,
  "priority": 3,
  "history": "2022"
 },
 {
  "track": "portugues",
  "axis": "Língua em uso",
  "competencies": [
   "Variação linguística",
   "Morfossintaxe",
   "Oralidade e escrita",
   "Norma-padrão e ortografia"
  ],
  "target": 30,
  "priority": 3,
  "history": "2022"
 },
 {
  "track": "portugues",
  "axis": "Literatura e didática",
  "competencies": [
   "Formação do leitor",
   "Literatura",
   "Ensino de Português",
   "Multiletramentos"
  ],
  "target": 35,
  "priority": 3,
  "history": "2022"
 },
 {
  "track": "ingles",
  "axis": "Language in use",
  "competencies": [
   "Reading",
   "Vocabulary in context",
   "Grammar in use",
   "Cohesion and discourse",
   "Phonology"
  ],
  "target": 40,
  "priority": 3,
  "history": "2022;2023;2016"
 },
 {
  "track": "ingles",
  "axis": "Language teaching",
  "competencies": [
   "Communicative approach",
   "Task-based learning",
   "Interculturality and ELF",
   "Teaching children and adolescents",
   "Assessment and literacy"
  ],
  "target": 60,
  "priority": 3,
  "history": "2022;2023;2016"
 }
];

 const TRACKS={
 comum:{name:'Conhecimentos comuns',region:'Vale dos saberes',tag:'Fundamentos para todas as trilhas',color:'#a1dff3',dark:'#254b58',land:'#436f78',peak:'#7db2b4',icon:'book'},
 ciencias:{name:'Ciências',region:'Reserva da descoberta',tag:'Vida, matéria, planeta e investigação',color:'#b7ef90',dark:'#29483d',land:'#4b7550',peak:'#98ba76',icon:'flask'},
 portugues:{name:'Português específico',region:'Cidade das palavras',tag:'Texto, língua, literatura e ensino',color:'#d6c0ff',dark:'#413651',land:'#65577a',peak:'#a392bc',icon:'book'},
 ingles:{name:'Inglês específico',region:'Arquipélago das linguagens',tag:'Language in use & language teaching',color:'#a7baff',dark:'#30425d',land:'#526f90',peak:'#9caec8',icon:'globe'}};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const key=q=>JSON.stringify([q.track_id,q.competency||q.topic]);
 const eligible=q=>q.study_enabled!==false&&q.published!==false&&['vigente','nao_aplicavel'].includes(q.normative_status||'nao_aplicavel');
 function selectQuestions(qs,tracks,id){const allowed=qs.filter(q=>tracks.includes(q.track_id)&&eligible(q)),anchor=allowed.find(q=>q.id===id);return anchor?allowed.filter(q=>key(q)===key(anchor)):[]}
 function model(qs,d,tracks,engine,now=Date.now()){
  const allowed=[...new Set(tracks)].filter(t=>Object.hasOwn(TRACKS,t));
  const active=qs.filter(q=>allowed.includes(q.track_id)&&eligible(q)),ev=engine.evidence(active,d,now),groups=new Map(ev.map(e=>[e.key,e]));
  const row=(name,e)=>({name,available:e?.available||0,seen:e?.distinct||0,overdue:e?.overdue||0,state:e?.state||'empty',label:e?engine.label(e.state):'Conteúdo em preparação',anchor:e?.qs[0]?.id||null});
  const axis=(id,name,rows,planned=true)=>({id,name,rows,planned,available:rows.reduce((n,r)=>n+r.available,0),seen:rows.reduce((n,r)=>n+r.seen,0),overdue:rows.reduce((n,r)=>n+r.overdue,0),stable:rows.filter(r=>r.state==='stable').length,open:rows.filter(r=>r.available>0).length});
  const regions=allowed.map(t=>{
   const mapped=new Set(),axes=MATRIX.filter(m=>m.track===t).map((m,i)=>axis(t+'-'+i,m.axis,m.competencies.map(name=>{const k=JSON.stringify([t,name]);mapped.add(k);return row(name,groups.get(k))})));
   const extra=ev.filter(e=>e.track===t&&!mapped.has(e.key)).map(e=>row(e.name,e));
   if(extra.length)axes.push(axis(t+'-extra','Outras competências',extra,false));
   return {track:t,...TRACKS[t],axes,available:axes.reduce((n,a)=>n+a.available,0),seen:axes.reduce((n,a)=>n+a.seen,0)};
  });
  return {regions,available:regions.reduce((n,r)=>n+r.available,0),seen:regions.reduce((n,r)=>n+r.seen,0),planned:regions.reduce((n,r)=>n+r.axes.filter(a=>a.planned).length,0),open:regions.reduce((n,r)=>n+r.axes.filter(a=>a.available>0).length,0)};
 }
 function selected(m,id){const axes=m.regions.flatMap(r=>r.axes);return axes.find(a=>a.id===id)||axes.find(a=>a.available>0)||axes[0]||null}
 function icon(type){const paths={book:'<path d="M4 5q4-2 8 1 4-3 8-1v14q-4-2-8 1-4-3-8-1zM12 6v14"/>',flask:'<path d="M9 3h6m-5 0v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3M7 16h10"/>',globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3q-9 9 0 18 9-9 0-18z"/>',flag:'<path d="M5 21V3l7 2 7-2v10l-7 2-7-2"/>',check:'<path d="M5 12l5 5 9-10"/>',compass:'<circle cx="12" cy="12" r="9"/><path d="M16 8l-3 5-5 3 3-5z"/>'};return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(paths[type]||paths.compass)+'</svg>'}
 function landscape(r){
  const c=r.color,l=r.land,p=r.peak;let art='';
  if(r.track==='comum')art='<g fill="'+p+'" opacity=".6"><path d="M40 182l110-100 104 100zM390 175l95-96 94 96z"/></g><g fill="'+l+'" stroke="'+c+'" stroke-opacity=".25"><path d="M60 198h94v-58l-47-30-47 30zM99 199v-37h18v37zM430 187h110v-64l-55-33-55 33zM467 187v-34h18v34z"/></g><path d="M260 220q80-50 45-100t55-80" fill="none" stroke="'+c+'" opacity=".26" stroke-width="28"/>';
  else if(r.track==='ciencias')art='<g fill="'+p+'" opacity=".45"><path d="M0 215l120-148 114 148zM170 210L315 40l144 170zM410 210L520 82l120 128z"/></g><path d="M315 40l-38 45 21-6 18 16 22-19 20 13z" fill="#e5edd5" opacity=".7"/><g fill="'+l+'" stroke="'+c+'" stroke-opacity=".4"><path d="M60 204l20-40 20 40zM105 218l24-48 24 48zM520 203l25-50 25 50zM555 220l21-43 21 43z"/></g><path d="M262 246q85-28 105-63t-46-65" fill="none" stroke="#a1dff3" opacity=".25" stroke-width="21"/>';
  else if(r.track==='portugues')art='<g fill="'+l+'" stroke="'+p+'" stroke-width="1.5"><path d="M26 210v-64h58v64M97 210v-92h65v92M182 210v-51h55v51M408 210v-78h56v78M480 210v-108h65v108M558 210v-56h50v56"/><path d="M96 118l34-25 33 25M479 102l33-36 34 36"/></g><g stroke="'+c+'" opacity=".38"><path d="M112 137h35m-35 15h35m-35 15h35m384-47h35m-35 15h35m-35 15h35"/></g>';
  else art='<g fill="'+l+'" stroke="'+p+'" stroke-opacity=".65"><path d="M30 180q-5-40 63-60t99 28q40 25-4 66t-132 1zM256 102q25-48 111-39t68 62q-21 47-108 34t-71-57zM439 192q-20-37 53-62t110 17q43 58-43 79t-120-34z"/></g><g fill="none" stroke="'+c+'" opacity=".24"><path d="M20 80q25-14 50 0t50 0m310 15q25-14 50 0t50 0M230 213q25-14 50 0t50 0"/></g>';
  return '<svg class="adv-landscape" viewBox="0 0 640 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="640" height="250" fill="'+r.dark+'"/><circle cx="520" cy="41" r="30" fill="'+c+'" opacity=".16"/><path d="M0 208Q105 145 222 199T440 187T640 195V250H0Z" fill="'+l+'" opacity=".7"/>'+art+'<g stroke="'+c+'" fill="none" opacity=".12"><path d="M0 65Q160 15 320 65T640 65M0 78Q160 28 320 78T640 78M0 91Q160 41 320 91T640 91"/></g></svg>';
 }
 function pathArt(n){const pts=Array.from({length:n},(_,i)=>{const row=Math.floor(i/3),col=i%3;return [((row%2===0?col:2-col)+.5)*200,50+row*100]});return '<svg class="adv-route" viewBox="0 0 600 '+(Math.ceil(n/3)*100)+'" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+pts.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="6 9" stroke-linecap="round" opacity=".65"/></svg>'}
 function territory(a,i,sel){const state=!a.available?'empty':!a.seen?'new':a.stable===a.rows.length?'stable':a.overdue?'review':'explored',label={empty:'Em preparação',new:'Disponível',stable:'Evidência consistente',review:'Revisão vencida',explored:'Explorado'}[state];return '<button type="button" class="adv-node adv-'+state+(sel?' adv-selected':'')+'" data-a="mapAxis" data-v="'+a.id+'" aria-pressed="'+sel+'"><span class="adv-marker">'+icon(state==='stable'?'check':state==='empty'?'flag':'compass')+'<small>'+String(i+1).padStart(2,'0')+'</small></span><strong>'+esc(a.name)+'</strong><span>'+label+(a.available?' · '+a.seen+'/'+a.available:'')+'</span></button>'}
 function detail(a,r){return '<section class="adv-detail" aria-labelledby="adv-detail-title"><div class="adv-detail-head"><div><div class="eyebrow">TERRITÓRIO · '+esc(r.name)+'</div><h3 id="adv-detail-title" tabindex="-1">'+esc(a.name)+'</h3></div><span class="adv-count">'+a.open+'/'+a.rows.length+' competências com questões</span></div><div class="adv-detail-stats"><span><b>'+a.seen+'/'+a.available+'</b> exploradas</span><span><b>'+a.stable+'</b> evidências consistentes</span><span><b>'+a.overdue+'</b> revisões vencidas</span></div><div class="adv-competencies">'+a.rows.map(c=>'<article class="adv-comp"><div><h4>'+esc(c.name)+'</h4><span class="adv-state state-'+c.state+'">'+esc(c.label)+'</span><small>'+ (c.available?c.seen+' de '+c.available+' questões exploradas'+(c.overdue?' · '+c.overdue+' revisões vencidas':''):'Banco ainda não preenchido')+'</small>'+(c.available?'<div class="bar" role="progressbar" aria-label="Cobertura da competência" aria-valuemin="0" aria-valuemax="'+c.available+'" aria-valuenow="'+c.seen+'"><i style="width:'+(100*c.seen/c.available)+'%"></i></div>':'')+'</div>'+(c.anchor?'<button type="button" class="secondary" data-a="start" data-v="competency:'+esc(c.anchor)+'">Praticar</button>':'<span class="adv-coming">Em preparação</span>')+'</article>').join('')+'</div></section>'}
 function render(m,id){const sel=selected(m,id);return '<section class="card adv-intro"><div class="eyebrow">ADVENTURE MAP · PRÉ-EDITAL</div><h2>Seu mapa de estudos</h2><p>Explore os territórios no seu ritmo. Todos os conteúdos disponíveis estão acessíveis desde o início.</p><div class="adv-summary"><span><b>'+m.seen+'/'+m.available+'</b> questões exploradas</span><span><b>'+m.open+'</b> territórios com questões</span><span><b>'+m.planned+'</b> eixos da matriz</span></div><p class="note">Matriz editorial pré-edital; não é o programa oficial do próximo concurso. Explorar não significa dominar.</p><div class="adv-legend"><span><i class="adv-dot dot-new"></i> Disponível</span><span><i class="adv-dot dot-explored"></i> Explorado</span><span><i class="adv-dot dot-review"></i> Revisão vencida</span><span><i class="adv-dot dot-stable"></i> Evidência consistente</span><span><i class="adv-dot dot-empty"></i> Em preparação</span></div></section>'+m.regions.map(r=>'<section class="card adv-region" style="--adv-accent:'+r.color+'"><div class="adv-head"><div class="adv-emblem">'+icon(r.icon)+'</div><div><div class="eyebrow">'+esc(r.name)+'</div><h3>'+esc(r.region)+'</h3><small>'+esc(r.tag)+'</small></div></div><div class="adv-board">'+landscape(r)+pathArt(r.axes.length)+'<div class="adv-nodes">'+r.axes.map((a,i)=>territory(a,i,sel?.id===a.id)).join('')+'</div></div><div class="adv-region-bottom"><small>'+r.seen+' de '+r.available+' questões exploradas nesta trilha</small>'+(r.available?'<button type="button" class="secondary" data-a="start" data-v="'+r.track+'">Praticar trilha</button>':'')+'</div>'+(r.axes.some(a=>a.id===sel?.id)?detail(sel,r):'')+'</section>').join('')}
 return Object.freeze({matrix:()=>JSON.parse(JSON.stringify(MATRIX)),model,selected,selectQuestions,render});
})();