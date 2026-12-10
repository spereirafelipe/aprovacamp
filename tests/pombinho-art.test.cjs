const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const B=require('../pombinho-behavior.js'),M=require('../pombinho-motion.js'),P=require('../pombinho.js'),root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const env={};vm.createContext(env);vm.runInContext(read('pombinho-rig.js'),env);
const detailed=env.PombinhoRig,light=env.PombinhoRigLight,ids=s=>[...s.matchAll(/id="([^"]+)"/g)].map(m=>m[1]);
for(const s of [detailed,light]){const list=ids(s);assert.equal(new Set(list).size,list.length);assert(!/<(?:script|image|foreignObject|filter)\b/i.test(s));for(const m of s.matchAll(/url\(#([^)]*)\)/g))assert(list.includes(m[1]));}
assert.deepEqual(ids(detailed).filter(x=>x.startsWith('rig-')),ids(light).filter(x=>x.startsWith('rig-')));
assert(detailed.length>light.length&&detailed.includes('art-neck-light')&&detailed.includes('art-feather')&&detailed.includes('art-belly'));
const old=read('icons/pombinho-light.svg'),art=read('icons/pombinho.svg');assert(old.includes('viewBox="35 10 300 282"')&&art.includes('viewBox="35 10 300 282"'));
function fakeSvg(markup){const map=new Map(ids(markup).map(id=>[id,{setAttribute(k,v){assert(!/NaN|Infinity/.test(v));}}]));return {querySelector:s=>map.get(s.slice(1))};}
for(const s of [detailed,light])for(const [name,clip] of Object.entries(M.clips))for(const reduced of [true,false])for(let i=0;i<=24;i++)M.apply(fakeSvg(s),M.sample(name,clip.duration*i/24,{reduced}));
let markup='',map=new Map();const host={set innerHTML(v){markup=v},get innerHTML(){return markup},querySelector:()=>fakeSvg(markup)},container={querySelector:()=>host};
const p=P.create({behavior:B,motion:M,rig:detailed,lightRig:light,storage:{getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)},reduced:()=>true,hidden:()=>false});assert.equal(p.preferences().art,'detailed');assert(p.mount(container,'idle'));assert.equal(markup,detailed);p.configure({art:'light'});assert(p.mount(container,'celebrate'));assert.equal(markup,light);assert.equal(JSON.parse([...map.values()][0]).art,'light');assert.equal(P.preferences({art:'bad'}).art,'detailed');
assert(read('cloud.js').includes('data-a="pombinhoArt"'));
console.log('PASS: scalable art, preserved joints, references, 12 motion clips in both models, preference and room alignment viewBox');
