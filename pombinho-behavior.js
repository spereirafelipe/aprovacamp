/* Pombinho Behavior Engine 0.4 — pure event policy, independent of scoring and UI. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PombinhoBehavior=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const lines={arrival:['Que bom te ver por aqui.','Café imaginário pronto. Vamos?','Pronto para mais um passo.'],return:['Que bom te ver de novo.','Retomamos de onde paramos.'],study:['Vamos investigar.','Um passo de cada vez.'],correct:['Boa. Essa foi sua.','Olha só quem estudou.','Muito bem.'],incorrect:['Vamos olhar com calma.','Essa merece uma revisão.','Uma pista para o próximo passo.'],recovered:['Esse conhecimento agora é seu.','Olha a revisão fazendo efeito.'],strategy:['Que tal rever a explicação antes de seguir?','Podemos tentar outra estratégia.'],mission:['Missão cumprida.','Descanso com dignidade.'],level:['Estamos ficando perigosamente competentes.','Olha onde já chegamos.'],both:['Novo nível e meta concluída. Belo trabalho.'],finish:['Bom trabalho por hoje.','O progresso ficou registrado.'],rest:['Hora de descansar.','Um cochilo estratégico.'],nest:['Este cantinho está ficando bonito.','Licença, estou organizando meus livros.'],item:['Um novo objeto para o Ninho!','Já estou escolhendo o lugar.'],tap:['Crru?','Fui convocado?','Estou observando.']};
const styles=['natural','cozy','magic'],intents=['confirm','curious','happy','surprise','cozy','celebrate'];
const initial=()=>({context:'home',streak:0,errors:0,lastVoice:-Infinity,lastSpeech:-Infinity,lastTap:-Infinity,lastNow:0,seen:[],cursors:{},lastKind:'idle'});
function settings(raw={}){const n=Number(raw.voiceVolume),s=Number(raw.sfxVolume);return {voice:raw.voice===true,sfx:raw.sfx===true,celebrations:raw.celebrations!==false,reduced:raw.reduced===true,voiceVolume:Number.isFinite(n)?Math.max(0,Math.min(1,n)):.45,sfxVolume:Number.isFinite(s)?Math.max(0,Math.min(1,s)):.55,choices:Object.fromEntries(intents.map(k=>[k,styles.includes(raw.choices?.[k])?raw.choices[k]:'cozy']))}}
function transition(previous,event={},raw={}){
 const s={...previous,seen:[...previous.seen],cursors:{...previous.cursors}},p=settings(raw),now=event.now;
 const result=(kind,clip='idle',message='',audio=[],reason='')=>({state:s,effect:{kind,clip:p.reduced?clip:clip,message,audio,reason,reduced:p.reduced,context:s.context}});
 if(!Number.isFinite(now)||now<s.lastNow)return result('ignored','idle','',[],'relógio inválido');s.lastNow=now;
 if(event.type==='answer'&&(!event.confirmed||typeof event.id!=='string'||!event.id))return result('ignored','idle','',[],'resposta não confirmada');
 if(event.id){if(s.seen.includes(event.id))return result('ignored','idle','',[],'evento duplicado');s.seen.push(event.id);if(s.seen.length>512)s.seen.shift()}
 if(event.type==='sync')return result('quiet','idle','',[],'sincronização silenciosa');
 let kind=event.type,clip='idle',intent=null,sfx=null,force=false;
 switch(kind){case'arrival':s.context='home';kind=event.returning?'return':'arrival';intent='cozy';break;
 case'study':s.context='study';s.streak=0;s.errors=0;clip='idle';break;
 case'question':s.context='question';return result('quiet','idle','',[],'leitura sem interrupção');
 case'answer':s.context='feedback';if(event.ok===true){s.streak++;s.errors=0;kind=event.recovered===true?'recovered':'correct';clip='proud';intent=event.recovered?'happy':'confirm';sfx='organic_correct'}else{s.errors++;s.streak=0;kind=s.errors===3?'strategy':'incorrect';clip='curious';sfx='organic_incorrect';intent=null}
 if(event.level===true||event.mission===true){kind=event.level?(event.mission?'both':'level'):'mission';clip=p.celebrations?'celebrate':'idle';sfx=event.level?'magic_level':'magic_mission';intent=p.celebrations?'celebrate':null;force=true}break;
 case'finish':s.context='home';clip='sleep';intent='cozy';break;
 case'rest':s.context='nest';clip='sleep';break;
 case'nest':s.context='nest';clip='idle';break;
 case'item':if(s.context!=='nest')return result('quiet','idle','',[],'objeto fora do Ninho');clip='proud';intent='surprise';break;
 case'tap':if(!['home','nest'].includes(s.context))return result('quiet','idle','',[],'não interromper estudo');if(now-s.lastTap<4000)return result('quiet','idle','',[],'intervalo entre interações');s.lastTap=now;clip='coo';intent='curious';break;
 default:return result('ignored','idle','',[],'evento desconhecido');}
 const speak=force||kind==='strategy'||kind==='tap'||now-s.lastSpeech>=7000;
 let message='';if(speak){const list=lines[kind]||[];const i=s.cursors[kind]||0;message=list[i%list.length]||'';s.cursors[kind]=i+1;if(message)s.lastSpeech=now}
 const audio=[];if(sfx&&p.sfx&&p.sfxVolume>0)audio.push({channel:'sfx',key:sfx,volume:p.sfxVolume});
 // Voice never follows an ordinary error. At most once per 24 seconds, even for milestones.
 if(intent&&p.voice&&p.voiceVolume>0&&now-s.lastVoice>=24000&&(speak||force)){audio.push({channel:'voice',key:p.choices[intent]+'_'+intent,volume:p.voiceVolume});s.lastVoice=now}
 s.lastKind=kind;return result(kind,clip,message,audio,message?'reação contextual':'fala omitida: intervalo de 7 s');
}
return {initial,settings,transition,lines,intents,styles};
});
