// The loading art (src/boot-art.js) on a stand-in page: which picture files it asks for as the screen turns.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {register} from 'node:module';
register('data:text/javascript,'+encodeURIComponent("export async function load(u,c,n){return u.endsWith('.css')?{format:'module',source:'',shortCircuit:true}:n(u,c);}"));
class El{constructor(){this.style={setProperty(){}};this.dataset={};this.classList={add(){},remove(){},contains:()=>true};}append(){}prepend(){}setAttribute(){}addEventListener(){}}
const asked=[];let tick=null;
globalThis.window=globalThis;globalThis.location={search:''};globalThis.sessionStorage={getItem:()=>null};
globalThis.document={body:new El(),createElement:()=>new El(),querySelector:()=>new El(),getElementById:()=>null};
globalThis.Image=class{set src(v){asked.push(v);const ok=fs.existsSync('public'+v);queueMicrotask(()=>ok?this.onload?.():this.onerror?.());}};
globalThis.setInterval=f=>{tick=f;return 1;};globalThis.requestAnimationFrame=()=>{};
const {installBootArt}=await import('../src/boot-art.js');

test('the slideshow leaves out the title logo and asks only for pictures that exist, upright or turned',async()=>{
 globalThis.innerWidth=400;globalThis.innerHeight=860;const random=Math.random;Math.random=()=>0;
 try{installBootArt();}finally{Math.random=random;}
 for(let i=0;i<12;i++){if(i===6){globalThis.innerWidth=860;globalThis.innerHeight=400;} /* turned on its side halfway */tick();await new Promise(r=>setTimeout(r,0));}
 assert.ok(asked.length>=12);
 assert.deepEqual(asked.filter(v=>/title-logo/.test(v)),[],'the welcome card already shows the logo');
 const missing=[...new Set(asked.filter(v=>!fs.existsSync('public'+v)))];
 assert.deepEqual(missing,[],'every picture asked for is in public/art');
 assert.deepEqual(asked.filter(v=>/-portrait/.test(v)),[],'upright or turned, the same wide picture: the tall ones are not asked for');
});

// Daniel, 2026-12-23, his phone held upright: "opening image looks cut off". The pictures drawn tall for phones were the
// wide ones with a painted reflection below, and the king ended at the seam, at his waist. The wide picture now stands
// at the top, six tenths of the screen high and cut to its subject, and fades into a blurred copy of itself.
test('on an upright phone the wide picture is cut to its subject, the same in the page and in the slideshow',()=>{
 const js=fs.readFileSync('src/boot-art.js','utf8'),html=fs.readFileSync('index.html','utf8'),css=fs.readFileSync('src/boot-art.css','utf8');
 const map=t=>t.match(/\{'title-1':\d+[^}]*\}/)?.[0];
 assert.ok(map(js)&&map(js)===map(html),'one table of where the subject is');
 const focus=Function('return '+map(js))(),sets=js.match(/const SETS=\{[^;]*\};/)[0].match(/'[a-z]+-\d'/g).map(v=>v.slice(1,-1));
 for(const id of new Set(sets)){assert.ok(focus[id]>=0&&focus[id]<=100,`${id} has a place`);assert.ok(fs.existsSync(`public/art/${id}.webp`));}
 assert.ok(!/-portrait/.test(html),'the page asks for the wide picture first as well');
 assert.match(js,/back\.style\.setProperty\('--focus',`\$\{FOCUS\[id\]\?\?50\}%`\);back\.dataset\.fit='wide';/);
 assert.match(html,/a\.style\.setProperty\('--focus',focus\+'%'\);a\.dataset\.fit='wide';/);
 const tall=css.slice(css.indexOf('@media (orientation:portrait)'));
 assert.match(tall,/\[data-fit=wide\]::after\{background-size:auto 60%;background-position:var\(--focus,50%\) top;/,'six tenths of the screen high, at its subject');
 assert.match(tall,/mask-image:linear-gradient\(180deg,#000 0,#000 42%,#0000 60%\)/,'and it fades out at its foot');
 assert.match(tall,/\[data-fit=wide\]::before\{background-size:cover;background-position:var\(--focus,50%\) center;filter:blur/,'over a blurred copy that fills the screen');
});
