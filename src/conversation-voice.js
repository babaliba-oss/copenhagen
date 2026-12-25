// Browser-provided, installed voices only. Captions remain the authoritative
// dialogue; an unavailable engine or voice never prevents an interaction.
// A Mac lists its novelty voices (Zarvox, Trinoids, Bad News, Whisper, Bells...) and its old robotic ones as installed
// English voices, and people spoke as one of them ("the voice is mega creepy robotic", Daniel, 25 Dec 2026). They are
// left out, and a voice marked as a natural one is taken first.
export const NOVELTY_VOICE=/^(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|junior|kathy|organ|pipe organ|princess|ralph|superstar|trinoids|whisper|wobble|zarvox|fred|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i,NATURAL_VOICE=/premium|enhanced|natural|neural|siri/i;
export function voicePool(list){const english=list.filter(v=>/^en(?:-|_)/i.test(v.lang)||v.lang==='en'),sane=english.filter(v=>!NOVELTY_VOICE.test(v.name||'')),best=sane.filter(v=>NATURAL_VOICE.test(v.name||''));return best.length?best:sane.length?sane:english.length?english:list;}
// Recorded voices (public/voice/, scripts/voice-lines.mjs). Even the best voice a browser has installed is a reading
// machine ("too robotic", Daniel, 25 Dec 2026, of four of them), and what people say here is a short fixed list. So
// every sentence is spoken ahead of time (Kokoro, Apache 2.0) and kept as a small sound file: a line is cut into its
// sentences (speechParts), each sentence's file is named by its key (speechKey), and the line is played sentence by
// sentence. A woman speaks with a woman's voice and a man with a man's; a named character has one of their own
// (VOICE_OF). A line with a sentence nobody recorded (another city's market seller) is spoken by the browser as before.
export const VOICES={heart:{figure:1},michael:{figure:0}};
export const VOICE_OF={ghost:'michael',watchman:'michael',maren:'heart',thurah:'michael',karen:'heart',aksel:'michael',nisse:'michael',ole:'michael',bent:'michael',astrid:'heart',hca:'michael',mette:'heart'};
export const SPEECH_GAP=180; // ms of quiet between two sentences
export const speechParts=text=>String(text??'').split(/(?<=[.!?\u2026]["\u2019\u201d)]?)\s+/).map(s=>s.trim()).filter(Boolean);
export const speechKey=sentence=>{let n=2166136261;for(const c of String(sentence))n=Math.imul(n^c.codePointAt(0),16777619)>>>0;return n.toString(16).padStart(8,'0');};
// person: who speaks ({script} for a named character, {figure} 1 for a woman, 0 for a man); seed picks among the voices that fit.
export function voiceFor(person,seed=0){
 if(person?.script&&VOICE_OF[person.script])return VOICE_OF[person.script];
 const names=Object.keys(VOICES),figure=person?.figure,fit=figure===0||figure===1?names.filter(n=>VOICES[n].figure===figure):names;
 return fit.length?fit[Math.abs(Math.trunc(seed)||0)%fit.length]:null;
}
export function createRecordedVoice({base='/voice/',load=()=>globalThis.fetch(base+'index.json').then(r=>r.ok?r.json():null),Audio=globalThis.Audio,wait=(f,ms)=>setTimeout(f,ms)}={}){
 let sets=null,current=null,token=0;const usable=typeof Audio==='function';
 const ready=usable?Promise.resolve().then(load).then(index=>{if(index?.lines)sets=Object.fromEntries(Object.entries(index.lines).map(([v,keys])=>[v,new Set(keys)]));}).catch(()=>{}):Promise.resolve();
 return {ready,get loaded(){return !!sets;},
  has(text,voice){const set=sets?.[voice],parts=speechParts(text);return !!set&&parts.length>0&&parts.every(p=>set.has(speechKey(p)));},
  play(text,voice,{onStart,onEnd}={}){const my=++token,files=speechParts(text).map(p=>`${base}${voice}/${speechKey(p)}.mp3`);let i=0,started=false,queued=null;try{current?.pause();}catch{/* gone already */}
   const fail=()=>{if(my===token){current=null;token++;onEnd?.('error');}},begun=()=>{if(!started&&my===token){started=true;onStart?.();}};
   const next=()=>{if(my!==token)return;if(i>=files.length){current=null;onEnd?.('end');return;}let a;try{a=queued||new Audio(files[i]);i++;queued=i<files.length?new Audio(files[i]):null;if(queued)queued.preload='auto';}catch{fail();return;} /* the next sentence is fetched while this one is said */current=a;a.onended=()=>wait(next,SPEECH_GAP);a.onerror=fail;
    try{const p=a.play();if(p?.then)p.then(begun,fail);else begun();}catch{fail();}};
   next();return true;},
  stop(){token++;try{current?.pause();}catch{/* gone already */}current=null;}};
}
export function createConversationVoice({synthesis=globalThis.speechSynthesis,Utterance=globalThis.SpeechSynthesisUtterance,enabled=true,recorded=typeof globalThis.Audio==='function'&&typeof globalThis.fetch==='function'?createRecordedVoice():null}={}){
 let active=null,pending=null,serial=0,disposed=false,speaking=false,failed=false;
 const supported=!!synthesis&&typeof synthesis.speak==='function'&&typeof Utterance==='function';
 const voices=()=>{try{return supported?(synthesis.getVoices?.()||[]).filter(v=>v.localService===true):[];}catch{return [];}};
 const selectVoice=seed=>{const pool=voicePool(voices());return pool.length?pool[Math.abs(seed||0)%pool.length]:null;};
 function stop(){
  serial++;const owned=!!active||!!pending;pending=null;active=null;speaking=false;recorded?.stop();
  if(owned&&supported)try{synthesis.cancel();}catch{/* Text still works. */}
 }
 function start(request){
  if(disposed||!enabled||request.token!==serial)return false;
  const voice=selectVoice(request.seed);if(!voice)return false;
  let u;try{u=new Utterance(request.text);}catch{failed=true;pending=null;request.onEnd?.('unavailable');return false;}
  pending=null;active=u;u.voice=voice;u.lang=voice.lang||'en';u.rate=.96+(request.seed%3)*.025;u.pitch=.96+(request.seed%4)*.025;u.volume=1;
  const valid=()=>!disposed&&request.token===serial&&active===u;
  const finish=reason=>{if(!valid())return;active=null;speaking=false;failed=reason==='error';request.onEnd?.(reason);};
  u.onstart=()=>{if(valid()){speaking=true;request.onStart?.();}};
  u.onend=()=>finish('end');u.onerror=()=>finish('error');
  try{synthesis.speak(u);return true;}catch{finish('error');return false;}
 }
 function onVoices(){if(pending)start(pending);}
 if(supported)synthesis.addEventListener?.('voiceschanged',onVoices);
 return {
  get enabled(){return enabled;},
  speak(text,{seed=0,voice=null,onStart,onEnd}={}){
   stop();failed=false;if(disposed||!enabled||typeof text!=='string'||!text.trim())return false;
   // a recorded voice where every sentence of the line has its file; the browser's own otherwise
   if(recorded&&voice&&recorded.has(text,voice)){const token=serial;return recorded.play(text,voice,{onStart:()=>{if(token===serial&&!disposed){speaking=true;onStart?.();}},onEnd:reason=>{if(token===serial&&!disposed){speaking=false;failed=reason==='error';onEnd?.(reason);}}});}
   if(!supported)return false;
   const request={text,seed:Math.abs(seed)||0,onStart,onEnd,token:serial};
   pending=request;return start(request);
  },
  stop,
  setEnabled(value){enabled=!!value;if(!enabled)stop();return enabled;},
  get recorded(){return recorded;},
  snapshot(){const available=voices().length>0||!!recorded?.loaded;return {enabled,supported,available,speaking,status:!enabled?'muted':(!supported&&!recorded?.loaded)||!available||failed?'text':speaking?'speaking':'ready'};},
  dispose(){if(disposed)return;stop();disposed=true;synthesis?.removeEventListener?.('voiceschanged',onVoices);},
 };
}
