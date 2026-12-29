import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameResilience} from '../src/game-resilience.js';
import {createLoadingScreen} from '../src/loading-screen.js';

class Element extends EventTarget{
 constructor(){super();this.classes=new Set();this.classList={add:(...names)=>names.forEach(n=>this.classes.add(n)),remove:(...names)=>names.forEach(n=>this.classes.delete(n)),contains:name=>this.classes.has(name)};this.attributes=new Map();this.style={};this.hidden=false;this.inert=false;this.disabled=true;}
 setAttribute(key,value){this.attributes.set(key,value);}
 removeAttribute(key){this.attributes.delete(key);}
 contains(target){return target===this;}
 focus(){this.focused=true;}
}
function setup(){
 const elements=new Map(['world','intro','start-btn','load-fill','load-percent','load-detail','boot-title','boot-loader','boot-launch','start-label'].map(id=>[id,new Element()]));
 const progress=new Element(),enter=new Element(),dialog={close(){this.closed=true;}},body=new Element();
 elements.get('intro').querySelector=selector=>selector==='[role="progressbar"]'?progress:enter;
 const doc={getElementById:id=>elements.get(id),body,querySelectorAll:()=>[dialog]},win=new EventTarget();let reloads=0;
 const screen=createLoadingScreen(doc),guard=createGameResilience({win,doc,screen,reload:()=>reloads++,log:()=>{}});
 const emit=(target,type,properties={})=>{const event=new Event(type,{cancelable:true});for(const [key,value] of Object.entries(properties))Object.defineProperty(event,key,{value});target.dispatchEvent(event);return event;};
 return {elements,progress,enter,dialog,body,doc,win,screen,guard,emit,reloads:()=>reloads};
}

test('graphics loss reveals an entered loading screen, stops once, and waits for a deliberate reload',()=>{
 const s=setup();let stops=0;s.guard.onStop(()=>stops++);s.screen.ready();s.screen.enter();
 const lost=s.emit(s.elements.get('world'),'webglcontextlost');
 assert.equal(lost.defaultPrevented,true);assert.equal(s.guard.stopped,true);assert.equal(stops,1);
 const intro=s.elements.get('intro');assert.equal(intro.inert,false);assert.equal(intro.classList.contains('gone'),false);assert.equal(intro.classList.contains('failed'),true);assert.equal(s.dialog.closed,true);
 assert.match(s.elements.get('load-detail').textContent,/graphics connection/);assert.equal(s.progress.hidden,true);assert.equal(s.reloads(),0);
 s.emit(s.elements.get('world'),'webglcontextrestored');assert.match(s.elements.get('load-detail').textContent,/available again/);assert.equal(s.guard.stopped,true);assert.equal(s.reloads(),0);
 // A late ready/progress callback from loading another asset must not conceal recovery.
 createLoadingScreen(s.doc).ready('Late successful tile');s.screen.progress(90,'Still loading');s.screen.enter();
 assert.equal(intro.classList.contains('gone'),false);assert.equal(s.elements.get('boot-title').textContent,'Ready to restart');
 s.emit(s.win,'click',{target:s.elements.get('start-btn')});assert.equal(s.reloads(),1);assert.equal(stops,1);s.guard.dispose();
});

test('unsupported WebGL has clear recovery and no automatic retry loop',()=>{
 const s=setup();assert.equal(s.guard.fail(new Error('Error creating WebGL context.'),'startup'),true);
 assert.match(s.elements.get('load-detail').textContent,/hardware acceleration/);assert.equal(s.elements.get('boot-title').textContent,'3D graphics unavailable');assert.equal(s.reloads(),0);
 assert.equal(s.guard.fail(new Error('Repeated renderer failure')),false);assert.equal(s.reloads(),0);
 s.emit(s.win,'keydown',{code:'Enter',repeat:true});assert.equal(s.reloads(),0);
 s.emit(s.win,'keydown',{code:'Enter',repeat:false});assert.equal(s.reloads(),1);s.guard.dispose();
});

test('uncaught errors stop gameplay, optional resource errors do not, and failure blocks input handlers',()=>{
 const s=setup();s.emit(s.win,'error');assert.equal(s.guard.stopped,false);
 let moves=0;s.win.addEventListener('keydown',()=>moves++);s.emit(s.win,'keydown',{code:'KeyW'});assert.equal(moves,1);
 s.emit(s.win,'unhandledrejection',{reason:new Error('Frame invariant failed')});assert.equal(s.guard.stopped,true);
 assert.deepEqual(s.win.worldhoodFailure,{kind:'runtime',message:'Frame invariant failed'});
 s.emit(s.win,'keydown',{code:'KeyW'});assert.equal(moves,1);assert.equal(s.reloads(),0);
 let lateStop=0;s.guard.onStop(()=>lateStop++);assert.equal(lateStop,1);s.guard.dispose();
});

test('leaving the page while it loads records no failure; one still here 5 s later shows',()=>{
 const s=setup();const timers=[];s.win.setTimeout=(fn,ms)=>{timers.push({fn,ms});return timers.length;};s.win.clearTimeout=id=>{if(timers[id-1])timers[id-1].fn=null;};
 s.emit(s.win,'beforeunload');
 s.emit(s.win,'unhandledrejection',{reason:new TypeError('Failed to fetch')}); // the navigation cancelled the downloads
 assert.equal(s.guard.fail(new TypeError('Failed to fetch'),'startup'),false);assert.equal(s.guard.stopped,false);assert.equal(s.win.worldhoodFailure,undefined);
 s.emit(s.win,'pageshow');timers.forEach(t=>t.fn?.());assert.equal(s.guard.stopped,false); // back from the back/forward cache: nothing to show
 s.emit(s.win,'beforeunload');s.guard.fail(new Error('Frame invariant failed'));assert.equal(s.guard.stopped,false);
 timers.at(-1).fn(); // the navigation never happened (a download link)
 assert.equal(s.guard.stopped,true);assert.deepEqual(s.win.worldhoodFailure,{kind:'runtime',message:'Frame invariant failed'});s.guard.dispose();
});

test('a lost graphics connection says what it looked like: the page\'s age, the tab in view or hidden, what the game held',()=>{
 // 29 Dec 2026: the game stopped twice on a desktop about 111 minutes after the load, and the card said "while playing"
 const real=Date.now;let now=1e12;Date.now=()=>now;
 try{
  const s=setup();s.doc.visibilityState='visible';const heard={};s.doc.addEventListener=(type,f)=>{heard[type]=f;};s.doc.removeEventListener=()=>{};s.guard.dispose();
  const guard=createGameResilience({win:Object.assign(s.win,{__gpu:'Test GPU',__gfx:()=>'level 2, 445 textures, 2947 geometries, 123 programs',performance:{memory:{usedJSHeapSize:1075*1048576}}}),doc:s.doc,screen:s.screen,reload:()=>{},log:()=>{}});
  assert.equal(typeof heard.visibilitychange,'function');now+=109*60000;s.doc.visibilityState='hidden';heard.visibilitychange();now+=3*60000;
  s.emit(s.elements.get('world'),'webglcontextlost');const text=s.elements.get('load-detail').textContent;
  assert.match(text,/112 min after the load/);assert.match(text,/tab hidden for 3 min/);assert.match(text,/level 2, 445 textures, 2947 geometries, 123 programs/);assert.match(text,/heap 1075 MB/);assert.match(text,/Test GPU/);guard.dispose();
  // in view, seconds after coming back; a page with none of this to give still shows its card
  const t=setup();t.doc.visibilityState='visible';t.guard.dispose();now+=1000;const g2=createGameResilience({win:t.win,doc:t.doc,screen:t.screen,reload:()=>{},log:()=>{}});now+=45000;t.emit(t.elements.get('world'),'webglcontextlost');
  assert.match(t.elements.get('load-detail').textContent,/1 min after the load · tab in view for 45 s/);g2.dispose();
  // any other failure keeps its own words
  const u=setup();u.guard.fail(new Error('boom'));assert.doesNotMatch(u.elements.get('load-detail').textContent,/min after the load/);u.guard.dispose();
 }finally{Date.now=real;}
});
