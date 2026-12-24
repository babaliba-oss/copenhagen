import test from 'node:test';import assert from 'node:assert/strict';
import {createFramePacer} from '../src/frame-pacer.js';
test('a phone stuck at ~40 fps on a 60 Hz screen is held at an even 30',()=>{
 const p=createFramePacer();for(let i=0;i<300;i++)p.record(25,.025);assert.equal(p.half,true);assert.equal(p.slow,1);
 // at 30 fps every other vsync is skipped
 let drawn=0;for(let t=0;t<1000;t+=16.7)if(!p.skip(t))drawn++;assert.ok(drawn>=29&&drawn<=31,`drawn ${drawn}`);
});
test('a fast device stays at 60 and a held one retries',()=>{
 const p=createFramePacer();for(let i=0;i<600;i++)p.record(16.7,.0167);assert.equal(p.half,false);assert.equal(p.cap,0);
 const q=createFramePacer({retryEvery:2});for(let i=0;i<300;i++)q.record(25,.025);assert.equal(q.half,true);
 let n=0;while(q.half&&n++<200)q.record(33.3,.0333);assert.equal(q.half,false,'retried 60');
 for(let i=0;i<400;i++)q.record(16.7,.0167);assert.equal(q.half,false,'kept 60 when it holds');
});
test('off when disabled',()=>{const p=createFramePacer({enabled:false});for(let i=0;i<300;i++)p.record(30,.03);assert.equal(p.half,false);assert.equal(p.skip(0),false);});
test('held at 30, the skipped refreshes of a 120 Hz screen still leave an even 33 ms',()=>{
 const p=createFramePacer();for(let i=0;i<300;i++)p.record(25,.025);
 const gaps=[];let last=null;for(let t=0;t<2000;t+=8.33)if(!p.skip(t)){if(last!==null)gaps.push(t-last);last=t;}
 const later=gaps.slice(10);assert.ok(later.every(g=>Math.abs(g-33.3)<1),'gaps '+[...new Set(later.map(Math.round))]);
});
test('a failed trial of the next rate up doubles the wait before the next one',()=>{
 const p=createFramePacer({retryEvery:2});for(let i=0;i<300;i++)p.record(25,.025);assert.equal(p.half,true);
 const held=()=>{let t=0;while(p.half&&t<60){p.record(33.3,.0333);t+=.0333;}let n=0;while(!p.half&&n++<400)p.record(25,.025);return t;}; // 30 fps frames until the trial, which then fails (still 40 fps)
 held();const b=held(),c=held(),d=held();assert.ok(c>b*1.8&&c<b*2.2,`${c} s after ${b} s`);assert.ok(d>c*1.8&&d<c*2.2,`${d} s after ${c} s`);
});
// A display at `hz`; each drawn frame keeps the main thread for cost() ms (a callback is only run at a refresh after that).
// Returns the [time, ms since the frame before] of every frame drawn in `seconds`; a second call carries on in time.
function play(p,{hz,cost,seconds=12}){
 const v=1000/hz,gaps=[],s=p.clock??={t:0,busy:0,drawn:0,i:0},end=s.t+seconds*1000;
 while(s.t<end){s.t=Math.max(s.t+v,Math.ceil(s.busy/v-1e-9)*v);const t=s.t;if(p.skip(t)){s.busy=t+.2;continue;}
  const ms=s.drawn?t-s.drawn:0;if(s.drawn)gaps.push([t-(end-seconds*1000),ms]);s.drawn=t;s.busy=t+cost(s.i++);p.record(ms,ms/1000);}
 return gaps;
}
const after=(gaps,s)=>[...new Set(gaps.filter(g=>g[0]>s*1000).map(g=>Math.round(g[1])))].sort((a,b)=>a-b);
const near=(a,b)=>Math.abs(a-b)<.2;
test('a 120 Hz screen the game cannot keep up with is held at an even 60',()=>{
 // 10-14 ms frames with one in eleven under 8 ms: 8 and 17 ms frames mixed, "63 fps"
 const cost=i=>i%11===0?7:10+(i*7%5);
 assert.deepEqual(after(play(createFramePacer({even:false}),{hz:120,cost}),8),[8,17],'taken for a 60 Hz screen: mixed');
 const p=createFramePacer();assert.deepEqual(after(play(p,{hz:120,cost}),8),[17]);assert.ok(near(p.cap,16.7),`held at ${p.cap}`);assert.equal(p.half,false);
 assert.ok(near(p.effective(16.7),16.7));
});
test('17-22 ms frames on a 120 Hz screen: an even 40, not 60 with every third frame late ("58 fps, worst 25")',()=>{
 const cost=i=>15+(i*7%8); // 15-22 ms: some fit the 60 fps slot, the others are shown a refresh later
 assert.deepEqual(after(play(createFramePacer({enabled:false}),{hz:120,cost}),8),[17,25],'unpaced: mixed');
 const p=createFramePacer();assert.deepEqual(after(play(p,{hz:120,cost}),8),[25]);assert.ok(near(p.cap,25),`held at ${p.cap}`);assert.equal(p.slow,1);
 assert.ok(near(p.effective(25),16.7),'a steady 40 is not a slow GPU to the resolution governor');
 // 60 is tried again after a while, given up in under a second, and the wait doubles
 const p2=createFramePacer({retryEvery:10}),g=play(p2,{hz:120,cost,seconds:50}),short=g.filter(x=>x[0]>9000&&Math.round(x[1])===17);
 assert.ok(short.length>5&&short.length<60,`${short.length} frames of trials`);
 const trials=short.map(x=>x[0]).filter((t,i,a)=>!i||t-a[i-1]>1000);assert.equal(trials.length,2,'trials at 10 s and 20 s after the hold: '+trials.map(t=>Math.round(t/1000)));
});
test('the same phone, heavier and lighter streets: 60, 30, 40 and 60 again, each an even rate',()=>{
 const p=createFramePacer({retryEvery:5}),light=i=>i%11===0?7:10+(i*7%5);
 assert.deepEqual(after(play(p,{hz:120,cost:light,seconds:10}),7),[17]);assert.equal(p.slow,0);
 assert.deepEqual(after(play(p,{hz:120,cost:i=>26+(i%5),seconds:10}),7),[33]);assert.equal(p.slow,2);
 assert.deepEqual(after(play(p,{hz:120,cost:i=>18+(i*7%5),seconds:20}),12),[25]);assert.equal(p.slow,1);
 assert.deepEqual(after(play(p,{hz:120,cost:light,seconds:30}),22),[17]);assert.equal(p.slow,0);
});
test('30 ms frames from the first second look like a 60 Hz screen at 30, and are held there; the real rate shows once the frames get shorter',()=>{
 const p=createFramePacer({retryEvery:5});assert.deepEqual(after(play(p,{hz:120,cost:i=>26+(i%5),seconds:10}),7),[33]);assert.equal(p.half,true);
 assert.deepEqual(after(play(p,{hz:120,cost:i=>i%11===0?7:10+(i*7%5),seconds:30}),22),[17]);assert.ok(near(p.cap,16.7));
});
test('a fast screen the game keeps up with is left alone, and so is a 60 Hz one',()=>{
 let p=createFramePacer();assert.deepEqual(after(play(p,{hz:120,cost:()=>5}),6),[8]);assert.equal(p.cap,0);
 p=createFramePacer();assert.deepEqual(after(play(p,{hz:60,cost:()=>10}),6),[17]);assert.equal(p.cap,0);
 // 60 Hz with late callbacks (a short interval after each long one) is not a fast screen: the intervals fit no refresh rate
 p=createFramePacer();let t=0;for(let i=0;i<4000;i++){t+=i%9===0?24:i%9===1?9.3+(i%7):16.7;p.skip(t);p.record(16.7,.0167);}assert.equal(p.cap,0);
 // nor is one whose callback times are rounded to the millisecond
 p=createFramePacer();const g=play({skip:x=>p.skip(Math.round(x)),record:(a,b)=>p.record(a,b)},{hz:60,cost:i=>i%6?10:20,seconds:20});assert.equal(p.cap,0);assert.deepEqual(after(g,10),[17,33]);
});
test('90 Hz is held at 45, which neither the pacer nor the resolution takes for a slow frame',()=>{
 const p=createFramePacer({slowMs:19});assert.deepEqual(after(play(p,{hz:90,cost:i=>9+(i*7%6),seconds:20}),8),[22]);
 assert.equal(p.half,false);assert.ok(near(p.effective(22.2),16.7),`effective ${p.effective(22.2)}`);
});
test('the pacer says how long its rate has been held and how late its frames are (for the sharpener)',()=>{
 const p=createFramePacer();let t=0;const feed=(ms,count)=>{for(let i=0;i<count;i++){t+=ms;p.skip(t);p.record(ms,ms/1000);}};
 feed(16.7,300);assert.ok(p.calm>4.9&&p.calm<5.1,`calm ${p.calm}`);assert.ok(p.late<.01);assert.equal(p.interval,16.7);
 feed(16.7,30);p.forgive();assert.equal(p.frames,0);
 for(let i=0;i<30;i++)p.record(33.4,.0334);assert.ok(p.late>.9&&p.late<1.1,`every frame a refresh late: ${p.late}`);assert.equal(p.frames,30);
 feed(33.4,200);assert.equal(p.slow,1,'held at 30');assert.ok(p.calm<5,'and the count starts again');
});
test('long one-off frames (a tile landing) do not cost the rate; frames that keep slipping a refresh do',()=>{
 // 12 ms frames on a 120 Hz screen (an even 60), and a 60 ms frame every second and a half: two in every 3 s window
 const jolts=i=>i%90===89?60:i%11===0?7:12,p=createFramePacer(); // (an odd 7 ms frame shows the screen is a 120 Hz one)
 play(p,{hz:120,cost:jolts,seconds:40});assert.ok(near(p.cap,16.7),`held at ${p.cap}`);assert.equal(p.slow,0,'still 60');
 // one frame in fourteen takes 18 ms and is shown a refresh late (7%): that is the rate, and it goes to an even 40
 const slips=i=>i%14===13?18:i%11===0?7:12,q=createFramePacer();
 play(q,{hz:120,cost:slips,seconds:12});assert.equal(q.slow,1,'40');assert.ok(near(q.cap,25)); // (60 is tried again 15 s after the step down)
 // but a tenth of the frames that long is the rate too (a device that only manages 15 fps is not "hitching")
 const crawl=createFramePacer();for(let i=0;i<400;i++)crawl.record(66,.066);assert.equal(crawl.half,true);
});
test('a trial of the next rate up survives a long frame, and the waits stop doubling at two minutes',()=>{
 // held at 40 by a heavy stretch, then light again with a 60 ms frame every second and a half
 const p=createFramePacer({retryEvery:5});play(p,{hz:120,cost:i=>18+(i*7%5),seconds:10});assert.equal(p.slow,1);
 play(p,{hz:120,cost:i=>i%90===89?60:12,seconds:12});assert.equal(p.slow,0,'60 again, the long frames notwithstanding');
 const q=createFramePacer(),heavy=i=>15+(i*7%8),g=play(q,{hz:120,cost:heavy,seconds:520}),short=g.filter(x=>x[0]>9000&&Math.round(x[1])===17).map(x=>x[0]);
 const trials=short.filter((t,i,a)=>!i||t-a[i-1]>1000).map(t=>Math.round(t/1000)),gaps=trials.slice(1).map((t,i)=>t-trials[i]);
 assert.ok(gaps.length>=4,`trials at ${trials}`);assert.ok(Math.max(...gaps)<=125,`never more than two minutes apart: ${gaps}`);assert.ok(gaps[0]<gaps[1],'the first waits double');
});

// A computer's frames are watched, not paced (measure): the sharpener needs to know whether the screen's rate is held.
test('watching only: no refresh skipped, calm while the rate holds, not after late frames',()=>{
 const p=createFramePacer({enabled:false,measure:true});let t=0,skipped=0;
 for(let i=0;i<700;i++){t+=16.7;if(p.skip(t))skipped++;p.record(16.7,.0167);}
 assert.equal(skipped,0);assert.equal(p.half,false);assert.equal(p.cap,0);assert.ok(p.calm>10,`calm for ${p.calm.toFixed(1)} s`);assert.equal(p.late,0);assert.ok(Math.abs(p.interval-16.7)<.1);
 for(let i=0;i<120;i++){t+=33.4;p.skip(t);p.record(33.4,.0334);} // the screen's rate is missed: every frame a refresh late
 assert.ok(p.calm<3.5,`calm starts again (${p.calm.toFixed(1)} s)`);assert.equal(p.half,false,'and no rate is stepped');assert.equal(p.cap,0);
 for(let i=0;i<100;i++)p.record(33.4,.0334);assert.ok(p.late>.9||p.frames<3,'the window says so');
 const off=createFramePacer({enabled:false});for(let i=0;i<300;i++)off.record(16.7,.0167);assert.equal(off.calm,0,'without measure nothing is watched');
});
