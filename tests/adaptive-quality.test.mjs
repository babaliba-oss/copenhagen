import test from 'node:test';
import assert from 'node:assert/strict';
import {createAdaptiveResolution} from '../src/adaptive-quality.js';

const run=(q,ms,seconds)=>{for(let t=0;t<seconds;t+=ms/1000)q.update(ms,ms/1000);};

test('adaptive resolution lowers under sustained load and recovers when fast',()=>{
  const q=createAdaptiveResolution({max:1.5,min:.75});
  run(q,16.7,3);assert.equal(q.scale,1.5);
  run(q,33.3,8);assert.equal(q.scale,.75);
  run(q,8,120);assert.equal(q.scale,1.5);
});

test('adaptive resolution ignores isolated hitches and suspended tabs',()=>{
  const q=createAdaptiveResolution();
  run(q,16.7,2);q.update(120,.12);q.update(900,.9);run(q,16.7,1);
  assert.equal(q.scale,1.5);
});

test('adaptive resolution does not oscillate between a slow level and the one below it',()=>{
  const q=createAdaptiveResolution({max:1.5,min:.75});let changes=0;
  // Full resolution costs 20 ms; one step down costs 12 ms — the classic ping-pong case.
  for(let t=0;t<60;t+=1/60){const ms=q.scale>=1.5?20:12;if(q.update(ms,ms/1000))changes++;}
  assert.equal(q.scale,1.375);assert.ok(changes<=3,`changed ${changes} times in a minute`);
});
test('capture lock holds a fixed scale through slow frames and unlock resumes adapting',()=>{
 const r=createAdaptiveResolution({max:1.5,min:.75});
 assert.equal(r.lock(2),true);assert.equal(r.scale,2);assert.equal(r.locked,true);
 for(let i=0;i<600;i++)assert.equal(r.update(40,1/30),false,'no steps while locked');
 assert.equal(r.scale,2);
 assert.equal(r.unlock(),true);assert.equal(r.scale,1.5);assert.equal(r.locked,false);
 let changed=false;for(let i=0;i<600;i++)changed=r.update(40,1/30)||changed;
 assert.ok(changed&&r.scale<1.5,'adapts again after unlock');
});

test('a sustained run of very slow frames (8 fps) still lowers the resolution',()=>{
 const q=createAdaptiveResolution({max:1.5,min:.75});run(q,16.7,2);
 run(q,125,6);assert.ok(q.scale<1.5,`scale ${q.scale}`);
});
import {createQualityGovernor} from '../src/quality-governor.js';
test('quality governor drops extras one at a time only while the lowest resolution is still slow',()=>{
 const done=[];const g=createQualityGovernor([()=>done.push('ao'),()=>done.push('bloom'),()=>done.push('msaa')]);
 for(let i=0;i<600;i++)g.update(1/60,{atMin:false,smoothed:40});assert.deepEqual(done,[]);
 for(let i=0;i<600;i++)g.update(1/60,{atMin:true,smoothed:12});assert.deepEqual(done,[]);
 for(let i=0;i<300;i++)g.update(1/60,{atMin:true,smoothed:40});assert.deepEqual(done,['ao']);
 for(let i=0;i<3000;i++)g.update(1/60,{atMin:true,smoothed:40});assert.deepEqual(done,['ao','bloom','msaa']);assert.equal(g.level,3);
});

test('a CPU-bound frame rate keeps its resolution (fewer pixels would not help)',()=>{
 const q=createAdaptiveResolution({max:1.5,min:.75});
 for(let t=0;t<10;t+=1/30)q.update(33.3,1/30,31);
 assert.equal(q.scale,1.5,'33 ms frames that are 31 ms of CPU work do not shrink the canvas');assert.equal(q.cpuBound,true);
 for(let t=0;t<10;t+=1/30)q.update(33.3,1/30,8);
 assert.ok(q.scale<1.5,'the same frame time with the CPU mostly idle (GPU-bound) does');
});

test('quality governor steps down CPU-bound frames too, starting with the draw-call step',()=>{
 const done=[];const g=createQualityGovernor([()=>done.push('ao'),()=>done.push('bloom'),()=>done.push('msaa'),()=>done.push('lod')],{cpuStep:3});
 for(let i=0;i<300;i++)g.update(1/60,{atMin:false,smoothed:40,cpuBound:true});assert.deepEqual(done,['lod']);assert.equal(g.has(3),true);
 for(let i=0;i<3000;i++)g.update(1/60,{atMin:false,smoothed:40,cpuBound:true});assert.deepEqual(done,['lod'],'GPU extras stay while the CPU is the limit');
 for(let i=0;i<3000;i++)g.update(1/60,{atMin:true,smoothed:40});assert.deepEqual(done,['lod','ao','bloom','msaa']);assert.equal(g.level,4);
});

test('quality governor: a CPU-bound phone takes the shadow step after the draw-call step (cpuLast), never the GPU extras',()=>{
 const done=[];const g=createQualityGovernor([()=>done.push('ao'),()=>done.push('bloom'),()=>done.push('msaa'),()=>done.push('lod'),()=>done.push('shadows')],{cpuStep:3,cpuLast:4});
 for(let i=0;i<3000;i++)g.update(1/60,{atMin:false,smoothed:40,cpuBound:true});assert.deepEqual(done,['lod','shadows']);
 for(let i=0;i<3000;i++)g.update(1/60,{atMin:false,smoothed:40,cpuBound:true});assert.deepEqual(done,['lod','shadows'],'nothing left for the CPU');
});

test('a phone begins below its maximum resolution, and drop() goes straight to the lowest',()=>{
 const q=createAdaptiveResolution({max:1.5,min:1,start:1.25});assert.equal(q.scale,1.25);
 assert.equal(q.drop(),true);assert.equal(q.scale,1);assert.equal(q.atMin,true);assert.equal(q.drop(),false,'nothing left to drop');
 assert.equal(createAdaptiveResolution({max:1.5,min:.75}).scale,1.5,'elsewhere it still begins at the maximum');
});
test('quality governor: step() takes the next step at once, until none is left',()=>{
 const done=[];const g=createQualityGovernor([()=>done.push('a'),()=>done.push('b')]);
 assert.equal(g.step(),true);assert.equal(g.step(),true);assert.equal(g.step(),false);assert.deepEqual(done,['a','b']);assert.equal(g.level,2);
});

test('sharpener: a held frame rate with the processor to spare gets its resolution back a step at a time',async()=>{
 const {createSharpener}=await import('../src/adaptive-quality.js');
 const r=createAdaptiveResolution({max:2,min:1,start:1}),s=createSharpener(r);
 const tick=(seconds,pace,dt=1/60)=>{const seen=[];for(let t=0;t<seconds;t+=dt){const m=s.update(dt,pace);if(m)seen.push(m);}return seen;};
 assert.deepEqual(tick(5,{calm:5,late:0,frames:100,cpu:.5}),[],'not before the rate has been held for 10 s');
 assert.deepEqual(tick(5,{calm:12,late:0,frames:100,cpu:.9}),[],'nor with the processor short');
 assert.deepEqual(tick(.5,{calm:12,late:0,frames:100,cpu:.5}),['up']);assert.equal(r.scale,1.25);assert.equal(s.trying,true);
 {const seen=[];for(let t=0;t<.3;t+=1/60){const m=s.update(1/60,seen.length?{calm:12,late:0,frames:5,cpu:.5}:{calm:12,late:2,frames:30,cpu:.5});if(m)seen.push(m);} // main.js starts the pacer's window afresh on 'settled'
  assert.deepEqual(seen,['settled'],'the long frame of the resize itself does not count');}
 assert.deepEqual(tick(8,{calm:12,late:.02,frames:150,cpu:.5}),[],'an odd late frame is not a failure');assert.equal(s.trying,false);assert.equal(r.scale,1.25,'kept');
 let seen=tick(60,{calm:30,late:0,frames:150,cpu:.5});assert.deepEqual(seen.filter(m=>m==='up'),['up','up','up'],'on up to the maximum, a step every 17 s');assert.equal(r.scale,2);
 assert.deepEqual(tick(30,{calm:30,late:0,frames:150,cpu:.5}),[],'and no further');
});
test('sharpener: a step that makes frames late is taken back at once, and the next try waits twice as long',async()=>{
 const {createSharpener}=await import('../src/adaptive-quality.js');
 const r=createAdaptiveResolution({max:2,min:1,start:1}),s=createSharpener(r);
 const tick=(seconds,pace,dt=1/60)=>{const seen=[];for(let t=0;t<seconds;t+=dt){const m=s.update(dt,pace);if(m)seen.push(m);}return seen;};
 const good={calm:30,late:0,frames:150,cpu:.5};
 assert.deepEqual(tick(1,good),['up','settled']);assert.equal(r.scale,1.25);
 assert.deepEqual(tick(.1,{calm:0,late:.1,frames:60,cpu:.5}),[],'too few frames to tell');
 assert.deepEqual(tick(.1,{calm:0,late:.1,frames:95,cpu:.5}),['down']);assert.equal(r.scale,1,'back');assert.equal(s.trying,false);
 assert.deepEqual(tick(115,good),[],'two minutes before the next try');assert.deepEqual(tick(10,good).slice(0,1),['up']);
 tick(1,good);assert.deepEqual(tick(.1,{calm:0,late:.6,frames:22,cpu:.5}),['down'],'plainly too much shows in a third of a second');
 assert.deepEqual(tick(235,good),[],'four minutes now');
 assert.deepEqual(tick(700,good),[],'x1.25 was too much twice: not tried again this visit');
 const q=createAdaptiveResolution({max:2,min:1,start:1}),u=createSharpener(q);u.failed();assert.equal(u.update(1/60,good),'up','a rate lost before anything was gained (the first heavy seconds) costs no wait');
 for(let t=0;t<8;t+=1/60)u.update(1/60,good);u.failed();let ups=0;for(let t=0;t<110;t+=1/60)if(u.update(1/60,good)==='up')ups++;assert.equal(ups,0,'a frame-rate step down after a step up counts as a failed try');
 const l=createAdaptiveResolution({max:2,min:1,start:1});l.lock(1);const v=createSharpener(l);assert.equal(v.update(1,good),null,'not while a capture holds the scale');
});

test('downAfter: one long frame does not cost a step, a second and a half of slow frames does',()=>{
 const r=createAdaptiveResolution({max:2,min:1,start:1.5,downAfter:1.5,downCooldown:1});
 run(r,16.7,5);r.update(50,.05);run(r,16.7,3);assert.equal(r.scale,1.5,'a landing tile');
 run(r,22,1);assert.equal(r.scale,1.5,'not yet');run(r,22,1.5);assert.ok(r.scale<1.5,'sustained');
 const d=createAdaptiveResolution({max:2,min:1,start:1.5,downCooldown:1});run(d,16.7,5);d.update(50,.05);d.update(16.7,.0167);assert.ok(d.scale<1.5,'without it (desktop) the same frame steps down, as before');
});

// A phone remembers for a week how far it had to step and starts there. A start the link asked a level for (?quality=4,
// ?quality=low) is a test: 2026-12-22 one such visit left a phone that had learnt level 7 with 5, and its next visits
// began at a 40 cap.
test('a start with ?quality= does not change the level a phone remembers',async()=>{
 const {readFileSync}=await import('node:fs'),src=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.equal(src.split("localStorage.setItem('quality-level'").length-1,1,'one place stores the level');
 assert.match(src,/const rememberLevel=\(\)=>\{if\(!QUALITY_ASKED\)try\{localStorage\.setItem\('quality-level'/);
 const asked=new Function('q',`return (${/const QUALITY_ASKED=(\(q=>.*?\))\(new URLSearchParams/.exec(src)[1]})(q)`);
 for(const q of ['4','0','low','high','7'])assert.equal(asked(q),true,`?quality=${q}`);
 for(const q of [null,'','abc'])assert.equal(asked(q),false,`quality ${JSON.stringify(q)}: the phone's own start`);
});

// A computer (main.js): the governor's step, and a step down by the governor itself counts against the scale it left.
test('sharpener on a computer: an eighth at a time, and a governor step down makes the next try wait',async()=>{
 const {createSharpener}=await import('../src/adaptive-quality.js');
 const r=createAdaptiveResolution({max:1.5,min:.75,start:.75}),s=createSharpener(r,{step:.125,giveUpAfter:4});
 const hold=(sec,late=0)=>{let out=[];for(let t=0;t<sec;t+=.1){const m=s.update(.1,{calm:20,late,frames:120,cpu:.4});if(m)out.push(m);}return out;};
 assert.deepEqual(hold(1),['up','settled']);assert.equal(r.scale,.875);
 hold(18);assert.equal(r.scale,1,'the next eighth once the first has held (6 s) and stayed calm (10 s)');
 r.set(.875);s.failed(1); // the governor stepped down from x1.0 on a heavy street
 assert.deepEqual(hold(100),[],'no new try for two minutes');assert.equal(r.scale,.875);
 assert.ok(hold(30).includes('up'));assert.equal(r.scale,1,'then x1.0 again');
 for(let k=0;k<3;k++){r.set(.875);s.failed(1);hold(700);r.set(.875);} // too much four times in all
 s.failed(1);assert.deepEqual(hold(700),[],'left alone for the visit');assert.equal(r.scale,.875);
});
