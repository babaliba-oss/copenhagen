// Every sentence a person in Copenhagen can say, for the recorded voices (public/voice/).
//
// People spoke with the browser's own voice, and on most computers that is a robot ("the voice is mega creepy
// robotic", Daniel, 25 Dec 2026). The lines are few and fixed, so they are spoken ahead of time by a better voice and
// played as small sound files: a line is cut into its sentences (conversation-voice.js speechParts), each sentence is
// one file named by its key (speechKey), and a line is played sentence by sentence. A line with a sentence that has no
// file is spoken by the browser as before.
//
//   node scripts/voice-lines.mjs                 what would be recorded (counts, by voice)
//   node scripts/voice-lines.mjs --list <file>   the list as JSON: {voice: [[key, sentence], ...]}
//   node scripts/voice-lines.mjs --index         write public/voice/index.json from the files that exist
//
// The recording itself is done outside the game's repo (the engine and its voices are not part of it): see
// docs/COPENHAGEN.md, "Recorded voices".
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {beginDialogue,nextDialogue,NAMES,NAMES_1760,DIRECTIONS,distanceWords} from '../src/conversation-dialogue.js';
import {speechParts,speechKey,VOICES,voiceFor} from '../src/conversation-voice.js';
import {CHARACTERS} from '../src/copenhagen/data.js';

// Everything a talk can come to from its first line, by trying every answer (not the ones that end it or open a saga or a shop).
export function linesOf(person,context,{depth=9}={}){
 const out=new Set(),seen=new Set(),canon=m=>JSON.stringify({...m,topics:[...(m.topics||[])].sort(),visits:Math.min(2,m.visits||0)});
 const visit=(turn,memory,d)=>{if(!turn||typeof turn.response!=='string')return;out.add(turn.response);const key=turn.response+canon(memory);if(d>=depth||seen.has(key))return;seen.add(key);
  for(const c of turn.choices||[]){if(c.id==='bye'||/^(saga:|accept:|shop$)/.test(c.id))continue;const m=structuredClone(memory);let next=null;try{next=nextDialogue(c.id,person,m,context);}catch{continue;}if(next&&!next.close)visit(next,m,d+1);}};
 for(const visits of [0,1]){const memory={visits};let first=null;try{first=beginDialogue(person,memory,context);}catch{continue;}visit(first,memory,0);}
 return out;
}
// A passer-by of each kind (conversation-dialogue.js PROFILES: the kind is the id's hash, modulo 4).
const hash=value=>{let n=2166136261;for(const c of String(value??''))n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return n;};
export function passersBy(){const out=[];for(let id=1;out.length<4&&id<400;id++)if(!out.some(p=>hash(p.id)%4===hash(id)%4))out.push({id,x:0,z:0});return out;}

// -> {common: Set of sentences any passer-by may say, places: Set (the sentences that name a place), own: Map(character id -> Set)}
export function sentences(landmarks){
 const common=new Set(),places=new Set(),own=new Map(),add=(set,text)=>{for(const s of speechParts(text))set.add(s);};
 // with no place on the map, and with two stand-ins (one near, one far): what is said round a place's name is recorded here,
 // the names themselves, the eight ways and the distances below
 const SOME='\u00a7\u00a7',some=[{name:SOME+'1',x:10,z:10},{name:SOME+'2',x:900,z:-900}];
 for(const [cityName,era] of [['Copenhagen',undefined],['Copenhagen 1760',1760]])for(const p of passersBy())for(const landmarks of [[],some])for(const line of linesOf(p,{cityName,era,landmarks}))
  for(const part of speechParts(line.replace(/I’m [A-ZÆØÅ][a-zæøå]+\./,'')))if(!part.includes(SOME))common.add(part);
 for(const n of [...NAMES,...NAMES_1760])common.add(`I’m ${n}.`);
 for(const d of DIRECTIONS)common.add(`It’s ${d} of us.`);
 for(let m=100;m<1000;m+=100)common.add(`${distanceWords(m)} in a straight line.`);for(let km=1;km<=12;km+=.5)common.add(`${distanceWords(km*1000)} in a straight line.`);
 for(const l of landmarks){places.add(`You’re already close to ${l}.`);places.add(`How about ${l}?`);}
 for(const c of CHARACTERS){const set=new Set();for(const line of linesOf({script:c.id,id:c.id,x:0,z:0},{cityName:'Copenhagen',landmarks:[]}))add(set,line);if(set.size)own.set(c.id,set);}
 return {common,places,own};
}
// What each voice records: [key, sentence] pairs.
export function recordings(landmarks){
 const {common,places,own}=sentences(landmarks),out={};for(const v of Object.keys(VOICES))out[v]=new Map();
 for(const v of Object.keys(VOICES))for(const s of [...common,...places])out[v].set(speechKey(s),s);
 for(const [id,set] of own){const v=voiceFor({script:id});if(v)for(const s of set)out[v].set(speechKey(s),s);}
 return out;
}
export function landmarkNames(root='public/cities'){
 const names=new Set();for(const city of ['copenhagen','copenhagen-1760']){const file=`${root}/${city}/city.pack`;if(!fs.existsSync(file))continue;let b=fs.readFileSync(file);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);
  for(const l of JSON.parse(b).landmarks||[])if(typeof l?.name==='string'&&l.name.trim())names.add(l.name);}
 return [...names];
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const rec=recordings(landmarkNames()),args=process.argv.slice(2);
 if(args[0]==='--list'){fs.writeFileSync(args[1],JSON.stringify(Object.fromEntries(Object.entries(rec).map(([v,m])=>[v,[...m]]))));console.log('written',args[1]);}
 else if(args[0]==='--index'){const root='public/voice',index={voices:{},lines:{}};
  for(const [v,m] of Object.entries(rec)){const have=[...m.keys()].filter(k=>fs.existsSync(`${root}/${v}/${k}.mp3`));index.voices[v]={figure:VOICES[v].figure};index.lines[v]=have.sort();console.log(v,have.length,'of',m.size,'sentences recorded');}
  fs.writeFileSync(`${root}/index.json`,JSON.stringify(index));console.log('written',`${root}/index.json`);}
 else for(const [v,m] of Object.entries(rec)){const chars=[...m.values()].reduce((t,s)=>t+s.length,0);console.log(v,m.size,'sentences,',chars,'characters, about',Math.round(chars/15/60),'minutes');}
}
