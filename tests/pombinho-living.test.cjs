const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const L=require('../pombinho-living.js'),P=require('../pombinho.js'),M=require('../pombinho-motion.js');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
assert.equal(L.choose({area:'question'}),null);assert.equal(L.choose({area:'nest',previous:'sleep'}).clip,'stretch');
assert.equal(L.period(23),'night');assert.equal(L.period(8),'morning');
for(let i=0;i<100;i++){const random=()=>i/100;const h=L.choose({area:'home',previous:'blink',random});assert(['idle','curious'].includes(h.clip));assert(h.wait>=13000);const n=L.choose({area:'nest',random});assert(M.clips[n.clip]);assert(n.wait>=7000)}
let night=0,day=0;for(let i=0;i<100;i++){const random=()=>i/100;if(L.choose({area:'nest',hour:23,random}).clip==='sleep')night++;if(L.choose({area:'nest',hour:12,random}).clip==='sleep')day++}assert(night>day);
let serial=0,visible=true,allowed=true,played=[],jobs=new Map();
const l=L.create({eligible:()=>allowed,visible:()=>visible,random:()=>0,hour:()=>12,play:k=>played.push(k),schedule:(fn,ms)=>{const id=++serial;jobs.set(id,{fn,ms});return id},cancel:id=>jobs.delete(id)});
function tick(){const [id,j]=jobs.entries().next().value;jobs.delete(id);j.fn()}
assert(l.start('home'));assert(l.start('home'));assert.equal(jobs.size,1);visible=false;tick();assert.equal(played.length,0);assert.equal(jobs.size,1);visible=true;tick();assert.deepEqual(played,['blink']);assert.equal(jobs.size,1);
tick();assert.notEqual(played.at(-1),'blink');const old=jobs.values().next().value.fn;l.stop();old();assert.equal(jobs.size,0);assert(!l.start('question'));
assert(l.start('nest',{resting:true}));assert.equal(jobs.values().next().value.ms,25000);tick();assert.equal(played.at(-1),'stretch');allowed=false;tick();assert.equal(jobs.size,0);assert.equal(l.inspect().pending,false);
assert.equal(P.preferences({}).autonomy,true);assert.equal(P.preferences({autonomy:false}).autonomy,false);
const cloud=read('cloud.js'),html=read('index.html');new vm.Script(cloud);assert(html.indexOf('pombinho-living.js?v=0152')<html.indexOf('cloud.js?v=0152'));assert(cloud.includes('data-a="pombinhoAutonomy"')&&cloud.includes("screen==='home'")&&cloud.includes('living?.stop();pombinho?.stopVoice()')&&cloud.includes('if(document.hidden)livingStop()'));
assert(!read('pombinho-living.js').includes('Audio'));console.log('PASS: context gating, weighted time-of-day routine, sleep/wake, non-repeat, single timer, cancellation, offscreen pause and autonomy opt-out');
