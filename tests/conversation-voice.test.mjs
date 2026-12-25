import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {speechParts,speechKey,voiceFor,VOICES,VOICE_OF,SPEECH_GAP,createRecordedVoice,createConversationVoice} from '../src/conversation-voice.js';
import {beginDialogue,nextDialogue,DIRECTIONS,distanceWords,NAMES,NAMES_1760} from '../src/conversation-dialogue.js';
import {recordings,sentences,landmarkNames,linesOf,passersBy} from '../scripts/voice-lines.mjs';
import {CHARACTERS} from '../src/copenhagen/data.js';

// Recorded voices: people spoke with the browser's reading machine ("the voice is mega creepy robotic", then of four
// better machines "they are all too robotic", Daniel, 25 Dec 2026). Every sentence is spoken ahead of time and played
// as a small file.
test('a line is cut into its sentences, and a sentence has a key that names its file',()=>{
 assert.deepEqual(speechParts('Hi! I’m Robin. Taking a look around Copenhagen?'),['Hi!','I’m Robin.','Taking a look around Copenhagen?']);
 assert.deepEqual(speechParts('About 1.5 kilometres in a straight line. You can find it on the map; the streets may take you a longer way.'),['About 1.5 kilometres in a straight line.','You can find it on the map; the streets may take you a longer way.'],'a decimal point ends no sentence');
 assert.deepEqual(speechParts('  One.   Two…  Three  '),['One.','Two…','Three']);assert.deepEqual(speechParts(''),[]);assert.deepEqual(speechParts(null),[]);
 assert.match(speechKey('Hi!'),/^[0-9a-f]{8}$/);assert.equal(speechKey('Hi!'),speechKey('Hi!'));assert.notEqual(speechKey('Hi!'),speechKey('Hi?'));
});

test('a woman speaks with a woman\'s voice, a man with a man\'s, a named character with their own',()=>{
 const women=Object.keys(VOICES).filter(v=>VOICES[v].figure===1),men=Object.keys(VOICES).filter(v=>VOICES[v].figure===0);assert.ok(women.length>=1&&men.length>=1);
 for(let seed=0;seed<9;seed++){assert.ok(women.includes(voiceFor({figure:1},seed)));assert.ok(men.includes(voiceFor({figure:0},seed)));assert.ok(voiceFor({},seed) in VOICES,'someone whose figure is not known still has a voice');}
 assert.equal(voiceFor({figure:1},-7),voiceFor({figure:1},7));
 for(const c of CHARACTERS){assert.ok(VOICE_OF[c.id] in VOICES,c.id+' has a voice');assert.equal(voiceFor({script:c.id,figure:0},3),VOICE_OF[c.id]);}
 for(const id of ['karen','maren','astrid','mette'])assert.equal(VOICES[VOICE_OF[id]].figure,1,id);for(const id of ['ghost','hca','ole','bent','aksel'])assert.equal(VOICES[VOICE_OF[id]].figure,0,id);
});

function fakeAudio(){
 const made=[];class Audio{constructor(src){this.src=src;this.paused=false;made.push(this);}play(){this.playing=true;return {then:(ok)=>{ok();}};}pause(){this.paused=true;}}
 return {Audio,made};
}
test('a recorded line is played sentence by sentence, with a short quiet between, and can be stopped',async()=>{
 const {Audio,made}=fakeAudio(),waits=[],line='Hi! I’m Robin. Out exploring?',keys=speechParts(line).map(speechKey);
 const voice=createRecordedVoice({base:'/voice/',load:async()=>({voices:{heart:{figure:1}},lines:{heart:keys}}),Audio,wait:(f,ms)=>waits.push([f,ms])});
 assert.equal(voice.has(line,'heart'),false,'not before the list has come');await voice.ready;assert.equal(voice.loaded,true);
 assert.equal(voice.has(line,'heart'),true);assert.equal(voice.has(line,'michael'),false,'a voice that has not recorded it');assert.equal(voice.has(line+' And one more.','heart'),false,'one sentence without a file: not this line');assert.equal(voice.has('','heart'),false);
 const events=[];voice.play(line,'heart',{onStart:()=>events.push('start'),onEnd:r=>events.push(r)});
 assert.deepEqual(made.map(a=>a.src),[`/voice/heart/${keys[0]}.mp3`,`/voice/heart/${keys[1]}.mp3`],'the first is playing, the second being fetched');assert.equal(made[1].playing,undefined);assert.equal(made[1].preload,'auto');assert.deepEqual(events,['start']);
 made[0].onended();assert.equal(waits.length,1);assert.equal(waits[0][1],SPEECH_GAP);waits.shift()[0]();assert.equal(made[1].playing,true);assert.equal(made[2].src,`/voice/heart/${keys[2]}.mp3`);
 made[1].onended();waits.shift()[0]();made[2].onended();waits.shift()[0]();assert.deepEqual(events,['start','end'],'started once, ended once');assert.equal(made.length,3);
 // stopped in the middle: the sentence is paused and nothing follows
 events.length=0;voice.play(line,'heart',{onStart:()=>events.push('start'),onEnd:r=>events.push(r)});const playing=made.filter(a=>a.playing).at(-1),count=made.length;voice.stop();assert.equal(playing.paused,true);playing.onended?.();while(waits.length)waits.shift()[0]();assert.equal(made.length,count,'no further sentence');assert.equal(made.filter(a=>a.playing).at(-1),playing);assert.deepEqual(events,['start']);
 // a file that will not load ends the line as an error (the caption stays)
 events.length=0;voice.play(line,'heart',{onEnd:r=>events.push(r)});made.filter(a=>a.playing).at(-1).onerror();assert.deepEqual(events,['error']);
 // no list (offline, another site): nothing is recorded, nothing breaks
 const none=createRecordedVoice({load:async()=>{throw new Error('offline');},Audio});await none.ready;assert.equal(none.loaded,false);assert.equal(none.has(line,'heart'),false);
});

test('the talk uses the recorded voice where the whole line is recorded, the browser\'s where it is not',async()=>{
 const {Audio,made}=fakeAudio(),line='Hi! Out exploring?',recorded=createRecordedVoice({load:async()=>({lines:{heart:speechParts(line).map(speechKey)}}),Audio,wait:f=>f()});await recorded.ready;
 const spoken=[],synthesis={speak:u=>{spoken.push(u.text);u.onstart?.();},cancel(){},getVoices:()=>[{name:'Samantha',lang:'en-US',localService:true}]};class Utterance{constructor(text){this.text=text;}}
 const voice=createConversationVoice({synthesis,Utterance,recorded});const events=[];
 assert.equal(voice.speak(line,{seed:3,voice:'heart',onStart:()=>events.push('start'),onEnd:r=>events.push(r)}),true);assert.equal(made.filter(a=>a.playing).length,1);assert.equal(spoken.length,0,'not the browser\'s voice');assert.equal(voice.snapshot().status,'speaking');
 made[0].onended();made[1].onended();assert.deepEqual(events,['start','end']);assert.equal(voice.snapshot().status,'ready');
 assert.equal(voice.speak('A sentence nobody recorded.',{seed:3,voice:'heart'}),true);assert.deepEqual(spoken,['A sentence nobody recorded.']);
 voice.speak(line,{voice:'heart'});const a=made.filter(x=>x.playing).at(-1);voice.stop();assert.equal(a.paused,true,'stopping the talk stops the recording');
 // without any installed voice the recorded one still speaks
 const mute=createConversationVoice({synthesis:null,Utterance:null,recorded});assert.equal(mute.speak(line,{voice:'heart'}),true);assert.equal(mute.snapshot().status,'speaking');assert.equal(mute.speak('Not recorded.',{voice:'heart'}),false);
 const src=fs.readFileSync('src/people-interaction.js','utf8');assert.match(src,/voice:voiceFor\(\{script:session\.person\.script,figure:session\.person\.figure\?\?this\.figureOf\?\.\(session\.person\)\},session\.character\.voiceSeed\)/);
 assert.match(fs.readFileSync('src/main.js','utf8'),/figureOf:p=>streetLife\?\.figureOf\?\.\(p\)/);assert.match(fs.readFileSync('src/street-life.js','utf8'),/figureOf\(a\)\{const i=mobility\.people\.indexOf\(a\);return i<0\?undefined:looks\[i\]\?\.figure;\}/);
});

test('the place line is said in whole sentences from a short list',()=>{
 assert.equal(DIRECTIONS.length,8);assert.equal(distanceWords(70),'About 100 metres');assert.equal(distanceWords(449),'About 400 metres');assert.equal(distanceWords(940),'About 900 metres');assert.equal(distanceWords(960),'About 1 kilometre');assert.equal(distanceWords(1300),'About 1.5 kilometres');assert.equal(distanceWords(4100),'About 4 kilometres');
 const person={id:7,x:0,z:0},memory={},ctx={cityName:'Copenhagen',landmarks:[{name:'Rosenborg',x:300,z:-300},{name:'Nyhavn',x:5,z:5}]};beginDialogue(person,memory,ctx);
 assert.equal(nextDialogue('explore',person,memory,ctx).response,'You’re already close to Nyhavn. We could make that the starting point, then choose somewhere else on the map. Do you prefer walking or riding?');
 assert.equal(nextDialogue('another',person,memory,ctx).response,'How about Rosenborg? It’s northeast of us. About 400 metres in a straight line. You can find it on the map; the streets may take you a longer way. How would you like to get there?');
});

test('every sentence a person in Copenhagen can say is recorded, in each voice that may say it',()=>{
 const names=landmarkNames();assert.ok(names.length>=10,names.length+' places with a name');const rec=recordings(names),index=JSON.parse(fs.readFileSync('public/voice/index.json','utf8'));
 assert.deepEqual(Object.keys(index.voices).sort(),Object.keys(VOICES).sort());let bytes=0,files=0;
 for(const v of Object.keys(VOICES)){assert.equal(index.voices[v].figure,VOICES[v].figure);const have=new Set(index.lines[v]);
  for(const [key,sentence] of rec[v])assert.ok(have.has(key),v+' has not recorded: '+sentence);
  for(const key of have){const f=`public/voice/${v}/${key}.mp3`;assert.ok(fs.existsSync(f),f);const size=fs.statSync(f).size;assert.ok(size>1500&&size<90000,f+' '+size+' bytes');bytes+=size;files++;}
  assert.equal(fs.readdirSync(`public/voice/${v}`).length,have.size,'no file in '+v+' that the list does not name');}
 assert.ok(files>300&&bytes<9e6,files+' files, '+(bytes/1e6).toFixed(1)+' MB');
 // from the dialogue itself: whatever a passer-by answers, in either voice, and whatever a named character says in theirs
 const has=(text,v)=>speechParts(text).every(p=>index.lines[v].includes(speechKey(p)));const ctx={cityName:'Copenhagen',landmarks:names.slice(0,3).map((name,i)=>({name,x:400+i*700,z:-300}))};
 for(const p of passersBy())for(const line of linesOf(p,ctx,{depth:5}))for(const v of Object.keys(VOICES))assert.ok(has(line,v),v+': '+line);
 for(const p of passersBy())for(const line of linesOf(p,{...ctx,cityName:'Copenhagen 1760',era:1760},{depth:4}))for(const v of Object.keys(VOICES))assert.ok(has(line,v),v+' (1760): '+line);
 for(const c of CHARACTERS)for(const line of linesOf({script:c.id,id:c.id,x:0,z:0},ctx))assert.ok(has(line,VOICE_OF[c.id]),c.id+': '+line);
 const {common}=sentences(names);for(const n of [...NAMES,...NAMES_1760])assert.ok(common.has(`I’m ${n}.`));
 // and the credit
 const city=JSON.parse(fs.readFileSync('public/cities/index.json','utf8')).cities.find(c=>c.id==='copenhagen');assert.match(city.attribution,/Kokoro-82M.*Apache/);
});
