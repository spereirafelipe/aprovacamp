(function(root,factory){const a=factory();if(typeof module==='object'&&module.exports)module.exports=a;else root.PombinhoMotion=a})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const clips={preen:{label:'Arrumar as penas',duration:2.6},peck:{label:'Investigar com o bico',duration:1.8},stretch:{label:'Espreguiçar',duration:2.2},idle:{label:'Respirar e observar',duration:4,loop:true,description:'Respiração suave, pequenos movimentos de cabeça.'},blink:{label:'Piscar',duration:1.1,description:'Pálpebra independente, sem movimentar o restante do corpo.'},curious:{label:'Inclinar a cabeça',duration:1.8,description:'Investiga com uma inclinação lateral e recuo sutil.'},coo:{label:'Arrulhar',duration:1.65,description:'Bico e pescoço se articulam; vocalização virá no Voice Lab.'},walk:{label:'Caminhar',duration:3.2,loop:true,description:'Passos alternados e avanço/recuo da cabeça típico dos pombos.'},flap:{label:'Bater as asas',duration:1.5,description:'Asas articuladas em torno dos ombros.'},proud:{label:'Estufar o peito',duration:1.65,description:'Pequena reação de orgulho sem interromper a leitura.'},celebrate:{label:'Comemorar',duration:2.15,description:'Elevação suave, asas abertas e brilho breve.'},sleep:{label:'Descansar',duration:4,loop:true,description:'Olhos fechados e postura recolhida.'}};
const neutral=()=>({x:0,y:0,body:0,bodyScale:1,head:0,hx:0,hy:0,wing:0,backWing:0,tail:0,footA:0,footB:0,eye:1,jaw:0,cheek:.17,spark:0,sleep:0});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),pulse=(x,c,w)=>Math.max(0,1-Math.abs(x-c)/w),sine=(x)=>Math.sin(Math.PI*2*x),arch=x=>Math.sin(Math.PI*clamp(x,0,1));
function sample(name,time,{reduced=false}={}){const c=clips[name]||clips.idle;name=clips[name]?name:'idle';let p=clamp(time/c.duration,0,1);if(c.loop)p=((time/c.duration)%1+1)%1;const a=neutral();
 if(reduced){if(name==='sleep')Object.assign(a,{eye:0,hy:6,head:8,sleep:1});else if(name==='curious')a.head=8;else if(name==='celebrate')Object.assign(a,{wing:-13,backWing:12,spark:.8,cheek:.4});else if(name==='proud')a.bodyScale=1.035;return a}
 switch(name){case'idle':a.bodyScale=1+.018*sine(p);a.hy=-1.4*sine(p);a.head=1.3*sine(p+.1);a.eye=1-pulse(p,.72,.035);break;
 case'blink':a.eye=1-pulse(p,.34,.15);break;
 case'preen':{const q=arch(p);a.head=28*q;a.hx=-27*q;a.hy=20*q;a.wing=-9*q;a.jaw=4*Math.abs(sine(p*3))*q;a.eye=1-.45*q;break}
 case'peck':{const q=Math.abs(sine(p*1.5))*arch(p);a.head=22*q;a.hx=9*q;a.hy=15*q;a.body=5*q;a.jaw=3*q;break}
 case'stretch':{const q=arch(p);a.wing=43*q;a.backWing=-34*q;a.head=-9*q;a.hy=-6*q;a.bodyScale=1+.035*q;break}
 case'curious':a.head=13*arch(p);a.hx=-3*arch(p);a.hy=-4*arch(p);a.eye=1-.85*pulse(p,.53,.07);break;
 case'coo':a.bodyScale=1+.045*arch(p);a.hy=-4*arch(p);a.jaw=10*Math.abs(sine(p*2))*arch(p);a.head=-3*arch(p);break;
 case'walk':{let step=sine(p*4),bob=Math.sin(Math.PI*2*p*4);a.x=18*sine(p);a.y=-2.7*Math.abs(step);a.hx=10*bob;a.hy=-2*Math.abs(step);a.footA=15*step;a.footB=-15*step;a.tail=2*step;break}
 case'flap':{const q=Math.abs(sine(p*2))*arch(p);a.wing=65*q;a.backWing=-55*q;a.body=-4*q;a.y=-7*q;a.tail=8*q;break}
 case'proud':a.bodyScale=1+.07*arch(p);a.head=-7*arch(p);a.hy=-4*arch(p);a.cheek=.17+.19*arch(p);break;
 case'celebrate':{const q=Math.abs(sine(p*1.5))*arch(p);a.y=-20*q;a.body=-4*q;a.wing=68*q;a.backWing=-50*q;a.tail=6*q;a.head=-8*arch(p);a.jaw=7*q;a.cheek=.17+.25*arch(p);a.spark=arch(p);break}
 case'sleep':a.eye=0;a.hy=8+1.5*sine(p);a.head=10;a.bodyScale=1+.016*sine(p);a.sleep=.7+.3*sine(p);a.y=3;break;
 }return a}
 const events={arrival:{clip:'idle',message:'Que bom te ver por aqui.'},correct:{clip:'proud',sound:'organic_correct',message:'Boa. Essa foi sua.'},incorrect:{clip:'curious',sound:'organic_incorrect',message:'Ok. Vamos olhar com calma.'},xp:{clip:'proud',sound:'organic_xp',message:'Mais um passo.'},mission:{clip:'celebrate',sound:'magic_mission',message:'Missão cumprida.'},level:{clip:'celebrate',sound:'magic_level',message:'Estamos ficando perigosamente competentes.'},study:{clip:'idle',message:'Vamos começar?'},rest:{clip:'sleep',message:'Hora de descansar.'}};
 function apply(svg,a){const g=id=>svg.querySelector('#rig-'+id),t=(id,v)=>g(id).setAttribute('transform',v),o=(id,v)=>g(id).setAttribute('opacity',String(v));
 t('root',`translate(${a.x} ${a.y}) rotate(${a.body} 190 245)`);t('body',`translate(190 245) scale(${a.bodyScale} ${a.bodyScale}) translate(-190 -245)`);
 t('head',`translate(${a.hx} ${a.hy}) rotate(${a.head} 216 112)`);t('wing',`rotate(${a.wing} 185 151)`);t('back-wing',`rotate(${a.backWing} 170 159)`);t('tail',`rotate(${a.tail} 141 207)`);t('foot-front',`rotate(${a.footA} 220 233)`);t('foot-back',`rotate(${a.footB} 174 233)`);
 t('eye',`translate(242 65) scale(1 ${Math.max(.02,a.eye)}) translate(-242 -65)`);o('eye',a.eye>.12?1:0);o('lid',a.eye<.55?1-a.eye:0);t('jaw',`rotate(${a.jaw} 265 87)`);o('cheek',a.cheek);o('sparks',a.spark);o('sleep',a.sleep);t('shadow',`translate(${a.x} 0) translate(207 274) scale(${1+a.y/110} 1) translate(-207 -274)`)}
 return {clips,events,sample,apply};
});
