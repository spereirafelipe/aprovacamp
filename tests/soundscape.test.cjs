const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),S=require('../soundscape.js');
const expected={correct:'76b681135442f08148e19557079823edd5f8c5ad',incorrect:'cb709e49a4bf4b1bbd9585cd8950ebbf41110126',xp:'db793be62c734677bdf6a5c591c0b4e213f8606b',mission:'05a6f699c931ca2bf63772f5b91dea3064c341d9',level:'f3301f78417c3ab2e10babf89f855acb62cdc9a1'};
for(const [event,sha] of Object.entries(expected)){const bytes=fs.readFileSync(path.join(__dirname,'../assets/audio',event+'.mp3'));assert.equal(crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha)}
let sources=[],requests=0;
class Context{constructor(){this.state='suspended';this.destination={}}async resume(){this.state='running'}createGain(){return {gain:{value:0},connect(){}}}async decodeAudioData(){return {duration:1}}createBufferSource(){const node={connect(){},disconnect(){},start(){sources.push(node)},stop(){this.stopped=true}};return node}}
(async()=>{const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)},fetcher=async()=>{requests++;return {ok:true,arrayBuffer:async()=>new ArrayBuffer(1)}};const s=S.create({Context,storage,fetcher});assert.equal(await s.prime(),false);assert.equal(requests,0);
s.configure({enabled:true,volume:.4});assert.equal(await s.prime(),true);
assert.equal((await s.play(['correct','xp'],{id:'a'})).event,'correct');
assert.equal((await s.play('xp')).reason,'priority');
assert.equal((await s.play(['mission','level'],{id:'b'})).event,'level');assert.equal(sources[0].stopped,true);
assert.equal((await s.play('level',{id:'b'})).reason,'duplicate');s.configure({enabled:false});assert.equal(sources[1].stopped,true);assert.deepEqual(S.create({Context,storage,fetcher}).settings(),{enabled:false,volume:.4});
assert.equal(S.choose(S.outcome({done:9,level:1},{done:10,level:2},true,10,10)),'level');assert.equal(S.choose(S.outcome({done:9,level:1},{done:10,level:1},false,0,10)),'mission');assert.equal(S.choose(S.outcome({done:10,level:2},{done:10,level:2},true,0,10)),'correct');assert.equal(S.choose(['xp']),'xp');assert.equal(S.choose([]),null);
const fail=S.create({Context,storage:{},fetcher:async()=>({ok:false})});fail.configure({enabled:true});await fail.prime();assert.equal((await fail.play('correct')).played,false);
console.log('PASS: exact selected audio blobs, opt-in, unlock, priority, deduplication, persistence, mute, event boundaries and failed assets')})().catch(e=>{console.error(e);process.exitCode=1});
