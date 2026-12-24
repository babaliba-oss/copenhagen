import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {kerbSegments} from '../src/crossing-markings.js';
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');

// Daniel, 2026-12-23: "when i switch screens and come back i get lag". His phone held 60 fps at q7 and x1.25, he switched
// apps, and came back to "29 FPS, 30 cap, x1.00, q8". The frames right after a return (and those drawn through the pause
// card's blur) were counted as the rate the streets run at: the pacer halved the rate, the resolution went, a quality
// step was taken and stored for a week.
test('back from another app, turned on its side or out of a menu: those frames are not counted and no step is taken',()=>{
 assert.match(main,/let settleUntil=0;const settle=\(ms=4000\)=>\{settleUntil=Math\.max\(settleUntil,performance\.now\(\)\+ms\);pacer\.forgive\(\);\};/);
 assert.match(main,/document\.addEventListener\('visibilitychange',\(\)=>\{if\(!document\.hidden\)settle\(\);\}\);addEventListener\('pageshow',\(\)=>settle\(\)\);addEventListener\('focus',\(\)=>settle\(2500\)\);addEventListener\('resize',\(\)=>settle\(2500\)\);addEventListener\('orientationchange',\(\)=>settle\(\)\);/);
 assert.match(main,/if\(paused&&!value\)settle\(1500\);paused=value;/,'closing the pause card too');
 assert.match(main,/const counted=now>=settleUntil&&!paused&&!mapOpen&&!bgCall;/,'nor under a menu, nor a step taken while the tab is hidden (bg in the address)');
 assert.match(main,/if\(started&&!FIXED&&!overviewLanding&&counted\)\{const was=pacer\.slow;pacer\.record\(frameMs,dt\);/,'the frame pacer');
 assert.match(main,/if\(ready&&!FIXED&&!fromAbove&&counted\)\{const was=resolution\.scale;if\(resolution\.update\(/,'the resolution');
 assert.match(main,/if\(ready&&!captureMode&&!FIXED&&!fromAbove&&counted&&governor\.update\(dt,resolution\)\)/,'the quality steps');
});

test('a level 8 stored in the eighth step\'s first hours is read as 7',()=>{
 const src=main.match(/const learntLevel=\(\)=>\{.*?\};/)[0],run=(stored,now)=>Function('localStorage','Date',`${src};return learntLevel();`)({getItem:()=>stored},{now:()=>now,UTC:Date.UTC});
 const noon=Date.UTC(2026,11,23,12,30),evening=Date.UTC(2026,11,23,19),next=Date.UTC(2026,11,24,9);
 assert.equal(run(`8|${noon}`,next),7,'taken for coming back from another app');
 assert.equal(run(`8|${evening}`,next),8,'learnt since: kept');
 assert.equal(run(`7|${noon}`,next),7);assert.equal(run(`5|${noon}`,next),5);
 assert.equal(run(`8|${evening}`,evening+8*864e5),0,'forgotten after a week, as before');
});

// Daniel, the same day: "when you open game portrait and switch to landscape, it takes awhile to stretch on the whole
// screen". The page is laid out again only when the loading code gives it a turn, and the longest stretch without one
// was seconds. More turns, the two slowest steps made quicker, and the page behind the picture is dark meanwhile.
test('loading gives the page a turn between its heavy steps',()=>{
 assert.ok(main.split('await breathe()').length-1>=24,'24 turns or more');
 const terrain=main.split('\n').find(l=>l.includes('if(setTerrain(await terrainData)){'));
 assert.ok(terrain.split('await breathe();').length-1>=3,'between the terrain\'s steps');
 assert.match(main,/tintSea\(sea\);await breathe\(\);if\(hasTerrain\(\)\)\{/);
 assert.match(main,/drawMapBase\(\);await breathe\(\);if\(city\.id\.startsWith\('copenhagen'\)&&!CINEMATIC/);
 assert.match(main,/await breathe\(\);streetLife=createStreetLife\(scene,mobility,/);
 for(const l of main.split('\n'))assert.ok(!/\/\/[^\n]*await breathe\(\);\s*$/.test(l)||/\*\//.test(l.slice(l.lastIndexOf('//'))),'no turn left inside a line comment: '+l.slice(-80));
 assert.match(readFileSync(new URL('../src/boot-art.css',import.meta.url),'utf8'),/html:has\(body\.booting\)\{background:#0d1420\}/,'the page is the picture\'s dark while it loads');
});

test('a kerb row with no crossing beside it is one piece, and the same piece as before',()=>{
 const a=[10,5],b=[73.3,41.7],far=[{bbox:[500,500,510,510],points:[[500,500],[510,510]]}];
 const one=kerbSegments(a,b,[]),two=kerbSegments(a,b,far);
 assert.equal(one.length,1);assert.deepEqual(one[0].a,a);assert.ok(Math.hypot(one[0].b[0]-b[0],one[0].b[1]-b[1])<1e-9);assert.equal(one[0].lowered,false);
 assert.deepEqual(two,one,'a crossing far away changes nothing');
 assert.deepEqual(kerbSegments([0,0],[0,0],[]),[],'no length, no piece');
});

// The coverage driver's eyes (a picture of the game every 35 m, looked through afterwards) saw nothing while the tab was
// behind another: a hidden step is not drawn.
test('a hidden tab stepped with ?bg draws one frame when a script asks for it',()=>{
 assert.match(main,/const bgDrawOnce=\(\)=>\{const h=window\.openCityDrive;if\(!h\?\.drawHidden\)return false;h\.drawHidden=false;return true;\};/);
 assert.match(main,/else if\(!skipRender&&\(!bgCall\|\|bgDrawOnce\(\)\)&&!\(covered&&now-coveredDrawAt<400\)\)\{/,'only then: a hidden step is otherwise not drawn');
});
