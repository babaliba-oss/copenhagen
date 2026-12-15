import test from 'node:test';import assert from 'node:assert/strict';
import {createFramePacer} from '../src/frame-pacer.js';
test('a phone stuck at ~40 fps is held at an even 30',()=>{
 const p=createFramePacer();for(let i=0;i<300;i++)p.record(25,.025);assert.equal(p.half,true);
 // at 30 fps every other vsync is skipped
 let drawn=0;for(let t=0;t<1000;t+=16.7)if(!p.skip(t))drawn++;assert.ok(drawn>=29&&drawn<=31,`drawn ${drawn}`);
});
test('a fast device stays at 60 and a held one retries',()=>{
 const p=createFramePacer();for(let i=0;i<600;i++)p.record(16.7,.0167);assert.equal(p.half,false);
 const q=createFramePacer({retryEvery:2});for(let i=0;i<300;i++)q.record(25,.025);assert.equal(q.half,true);
 let n=0;while(q.half&&n++<200)q.record(33.3,.0333);assert.equal(q.half,false,'retried 60');
 for(let i=0;i<400;i++)q.record(16.7,.0167);assert.equal(q.half,false,'kept 60 when it holds');
});
test('off when disabled',()=>{const p=createFramePacer({enabled:false});for(let i=0;i<300;i++)p.record(30,.03);assert.equal(p.half,false);});
test('120 Hz screens are held at an even 30 too',()=>{
 const p=createFramePacer();for(let i=0;i<300;i++)p.record(25,.025);
 const gaps=[];let last=null;for(let t=0;t<2000;t+=8.33)if(!p.skip(t)){if(last!==null)gaps.push(t-last);last=t;}
 const later=gaps.slice(10);assert.ok(later.every(g=>Math.abs(g-33.3)<1),'gaps '+[...new Set(later.map(Math.round))]);
});
test('a failed 60 fps trial doubles the wait before the next one',()=>{
 const p=createFramePacer({retryEvery:2});for(let i=0;i<300;i++)p.record(25,.025);assert.equal(p.half,true);
 const held=()=>{let t=0;while(p.half&&t<60){p.record(66,.033);t+=.033;}let n=0;while(!p.half&&n++<400)p.record(25,.025);return t;}; // 30 fps frames until the trial, which then fails (still 40 fps)
 held();const b=held(),c=held(),d=held();assert.ok(c>b*1.8&&c<b*2.2,`${c} s after ${b} s`);assert.ok(d>c*1.8&&d<c*2.2,`${d} s after ${c} s`);
});
// A display at `hz`; each drawn frame keeps the main thread for cost() ms (a callback is only run at a vsync after that).
// Returns the [time, ms since the frame before] of every frame drawn in `seconds`; a second call carries on in time.
function play(p,{hz,cost,seconds=12}){
 const v=1000/hz,gaps=[],s=p.clock??={t:0,busy:0,drawn:0,i:0},end=s.t+seconds*1000;
 while(s.t<end){s.t=Math.max(s.t+v,Math.ceil(s.busy/v-1e-9)*v);const t=s.t;if(p.skip(t)){s.busy=t+.2;continue;}
  const ms=s.drawn?t-s.drawn:0;if(s.drawn)gaps.push([t-(end-seconds*1000),ms]);s.drawn=t;s.busy=t+cost(s.i++);p.record(ms,ms/1000);}
 return gaps;
}
const after=(gaps,s)=>[...new Set(gaps.filter(g=>g[0]>s*1000).map(g=>Math.round(g[1])))].sort((a,b)=>a-b);
test('a 120 Hz screen the game cannot keep up with is held at an even 60',()=>{
 // 10-14 ms frames with one in eleven under 8 ms: 8 and 17 ms frames mixed, "63 fps"
 const cost=i=>i%11===0?7:10+(i*7%5);
 assert.deepEqual(after(play(createFramePacer({even:false}),{hz:120,cost}),6),[8,17],'unheld: mixed');
 const p=createFramePacer();assert.deepEqual(after(play(p,{hz:120,cost}),6),[17]);assert.ok(Math.abs(p.even-16.7)<.1,`held at ${p.even}`);assert.equal(p.half,false);
 assert.ok(Math.abs(p.effective(16.7)-16.7)<.1);
});
test('a fast screen the game keeps up with is left alone, and so is a 60 Hz one',()=>{
 let p=createFramePacer();assert.deepEqual(after(play(p,{hz:120,cost:()=>5}),6),[8]);assert.equal(p.even,0);
 p=createFramePacer();assert.deepEqual(after(play(p,{hz:60,cost:()=>10}),6),[17]);assert.equal(p.even,0);
 // 60 Hz with late callbacks (a short interval after each long one) is not a fast screen
 p=createFramePacer({enabled:false});let t=0;for(let i=0;i<4000;i++){t+=i%9===0?24:i%9===1?9.3+(i%7):16.7;p.skip(t);p.record(16.7,.0167);}assert.equal(p.even,0);
});
test('90 Hz is held at 45, which neither the 30 cap nor the resolution takes for a slow frame',()=>{
 const p=createFramePacer({slowMs:19});assert.deepEqual(after(play(p,{hz:90,cost:i=>9+(i*7%6),seconds:20}),8),[22]);
 assert.equal(p.half,false);assert.ok(Math.abs(p.effective(22.2)-16.7)<.2,`effective ${p.effective(22.2)}`);
});
test('held at 60 on a fast screen, a phone that cannot hold that still falls to an even 30 and comes back to 60',()=>{
 const p=createFramePacer({retryEvery:5}),cost=i=>i%11===0?7:10+(i*7%5);
 play(p,{hz:120,cost,seconds:8});assert.ok(p.even>16);
 const heavy=after(play(p,{hz:120,cost:()=>21,seconds:8}),5);assert.equal(p.half,true);assert.deepEqual(heavy,[33]);
 const light=after(play(p,{hz:120,cost,seconds:30}),20);assert.equal(p.half,false);assert.deepEqual(light,[17]);
});
