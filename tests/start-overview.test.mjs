import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {OVERVIEW,overviewPose,clampOverview,groundPoint,createStartOverview} from '../src/start-overview.js';

// The start from above (2026-12-22): the city seen from the air beside the welcome card; a click or tap on it picks the
// street to start in. These are the parts with no picture: the camera's pose, the point of the ground under a point of
// the screen, and the gestures.
const lens=(o,aspect=16/9)=>{const c=new THREE.PerspectiveCamera(OVERVIEW.fov,aspect,1,9000),p=overviewPose(o);c.position.set(...p.position);c.lookAt(...p.target);c.updateMatrixWorld();return c;};

test('the lens stands south of the place and looks north at it, 54 degrees down',()=>{
 const p=overviewPose({x:100,z:-200,dist:1000,turn:0});
 assert.deepEqual(p.target,[100,0,-200]);assert.equal(p.position[0],100);assert.ok(p.position[2]>-200,'south of it (z grows southward)');
 assert.ok(Math.abs(Math.hypot(p.position[1],p.position[2]+200)-1000)<1e-9,'1000 m from it');
 assert.ok(Math.abs(Math.atan2(p.position[1],p.position[2]+200)-OVERVIEW.tilt)<1e-9);
 assert.ok(OVERVIEW.tilt>.8&&OVERVIEW.tilt<1.1&&OVERVIEW.near<OVERVIEW.first&&OVERVIEW.first<OVERVIEW.far);
});

test('the view stays inside the map and between its nearest and its furthest',()=>{
 const b={cx:0,cz:0,half:2400};
 assert.deepEqual(clampOverview({x:9000,z:-9000,dist:1},b),{x:2400,z:-2400,dist:OVERVIEW.near});
 assert.equal(clampOverview({x:0,z:0,dist:1e6},b).dist,OVERVIEW.far);
});

test('a point of the screen meets the ground where the lens looks; the sky meets none',()=>{
 const o={x:300,z:-150,dist:1200,turn:0},c=lens(o),mid=groundPoint(c,0,0);
 assert.ok(Math.hypot(mid[0]-300,mid[1]+150)<1e-6,'the middle of the picture is the place looked at');
 const right=groundPoint(c,.5,0),up=groundPoint(c,0,.5);assert.ok(right[0]>mid[0]+100&&Math.abs(right[1]-mid[1])<1,'east is to the right');assert.ok(up[1]<mid[1]-100,'north is up');
 const level=new THREE.PerspectiveCamera(40,1.5,1,9000);level.position.set(0,50,0);level.lookAt(0,50,-10);level.updateMatrixWorld();assert.equal(groundPoint(level,0,.5),null,'above the horizon');
});

// a stand-in for the canvas: listeners by name, a 1000 x 500 picture
function stage(){const on={},el={clientWidth:1000,clientHeight:500,addEventListener:(n,f)=>{on[n]=f;},removeEventListener(){},setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:1000,height:500})};
 const camera=new THREE.PerspectiveCamera(OVERVIEW.fov,2,1,9000),picks=[];
 const view=createStartOverview({element:el,camera,bounds:{cx:0,cz:0,half:2400},start:{x:0,z:0},onPick:(x,z)=>picks.push([x,z])});
 const ev=(type,id,x,y,extra={})=>on[type]({pointerId:id,clientX:x,clientY:y,button:0,preventDefault(){},...extra});
 return {view,camera,picks,ev};}

test('a short press picks the ground under it; nothing is picked before the view is open',()=>{
 const {view,camera,picks,ev}=stage();
 ev('pointerdown',1,500,250);ev('pointerup',1,500,250);assert.equal(picks.length,0,'not open yet');
 view.enter();view.update(0);ev('pointerdown',1,700,200);ev('pointerup',1,702,201);
 assert.equal(picks.length,1);const want=groundPoint(camera,(700/1000)*2-1,-((200/500)*2-1));assert.ok(Math.hypot(picks[0][0]-want[0],picks[0][1]-want[1])<1e-6,'the point under the press');
 view.leave();ev('pointerdown',1,500,250);ev('pointerup',1,500,250);assert.equal(picks.length,1,'closed again');
});

test('a drag moves the city with the pointer and picks nothing; the wheel and a pinch change the distance',()=>{
 const {view,camera,picks,ev}=stage();view.enter();view.update(0);
 const before={...view.state},grabbed=groundPoint(camera,(600/1000)*2-1,-((300/500)*2-1));
 ev('pointerdown',1,600,300);ev('pointermove',1,400,340);ev('pointermove',1,380,350);
 view.update(0);const under=groundPoint(camera,(380/1000)*2-1,-((350/500)*2-1));
 assert.ok(Math.hypot(under[0]-grabbed[0],under[1]-grabbed[1])<.5,'the grabbed point of the ground is still under the pointer');
 assert.ok(view.state.x>before.x+50,'dragged left: the view moved east');ev('pointerup',1,380,350);assert.equal(picks.length,0,'a drag is not a pick');
 const d0=view.state.dist;ev('wheel',0,500,250,{deltaY:100});assert.ok(view.state.dist>d0*1.1,'wheel back: further out');ev('wheel',0,500,250,{deltaY:-100});assert.ok(Math.abs(view.state.dist-d0)<1e-6);
 ev('pointerdown',1,400,250);ev('pointerdown',2,600,250);ev('pointermove',2,800,250);assert.ok(view.state.dist<d0*.6,'fingers apart: nearer');
 ev('pointerup',1,400,250);ev('pointerup',2,800,250);assert.equal(picks.length,0,'a pinch is not a pick');
 for(let i=0;i<40;i++)ev('wheel',0,500,250,{deltaY:120});assert.equal(view.state.dist,OVERVIEW.far);
});

test('a place is framed beside the welcome card, and the view glides to it',()=>{
 const on={},el={clientWidth:1000,clientHeight:500,addEventListener:(n,f)=>{on[n]=f;},removeEventListener(){},setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:1000,height:500})};
 const camera=new THREE.PerspectiveCamera(OVERVIEW.fov,2,1,9000),view=createStartOverview({element:el,camera,bounds:{cx:0,cz:0,half:2400},start:{x:0,z:0},card:()=>[.15,0]}); // a card over the left 30% of the picture
 view.enter();view.update(0);const v=new THREE.Vector3(0,0,0).project(camera);
 assert.ok(Math.abs(v.x-.3)<.02&&Math.abs(v.y)<.02,`the start is in the middle of the free picture (${v.x.toFixed(2)} of the way right)`);
 view.lookAt(800,-600);for(let i=0;i<400;i++)view.update(1/60);const w=new THREE.Vector3(800,0,-600).project(camera);
 assert.ok(Math.abs(w.x-.3)<.03&&Math.abs(w.y)<.03,'after the glide the place asked for is there');assert.ok(view.state.dist<905,'and nearer, if the view was far out');
});

test('the game wires it: every stand-in house from above, the fog pushed out, the camera flown down at the start',()=>{
 const src=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(src,/sh\.uniforms\.uFarStart=farStart/);assert.match(src,/farStart\.value=0;farAbove\.value=1;farCityNow\?\.\(\)/,'none cut out round the camera, and all of them built');
 assert.match(src,/if\(overviewOn\|\|overviewLanding\)\{const b=overviewOn\?0:cameraTransition\?\.blend\?\?1;scene\.fog\.near=/,'after the look has set the fog, every frame');
 assert.match(src,/cameraTransition=\{elapsed:0,duration:2\.2,blend:0,position:camera\.position\.clone\(\)/);
 assert.match(src,/clearLaneSpot\(\{x,z\},mobility\.roads\.edges,160\)/,'a pick starts in a clear traffic lane within 160 m');
 assert.match(src,/else if\(city\.id\.startsWith\('copenhagen'\)&&!\/\[\?&\]nooverview\\b\/\.test\(location\.search\)\)enterOverview\(\)/,'not on an arrival from the other century, which starts by itself');
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');assert.match(html,/<div id="overview-labels" hidden><\/div>/);assert.match(html,/id="start-btn"/,'the start button is still the start');
});

// Daniel, of the first version on his phone (2026-12-22): "can we make the top view nicer? it looks unfinished, comic".
// It drew the street under the map as well: real tiles round the start in a field of plain boxes, 330 draws and
// 1.34 M triangles at 43 fps, at the street's low resolution.
test('from above one look for the whole city: only the stand-in houses, the map and the sky are drawn',()=>{
 const src=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(src,/if\(overviewOn\)overviewUnder\(true\);if\(post\)post\.render\(scene,camera\);else renderer\.render\(scene,camera\);if\(overviewOn\)overviewUnder\(false\);/,'hidden for the draw alone: the frame shows and hides its own things as ever');
 assert.match(src,/if\(!up\.has\(top\)&&top!==overviewGround&&!top\.isLight&&top!==sun\.target&&top\.name!=='sky'\)hide\(top\);/);
 assert.match(src,/if\(o!==farCity&&o\.name!=='Unmodelled houses'\)hide\(o\);/,'the tiles too');
 assert.match(src,/if\(ready&&!overviewOn&&!paused&&!mapOpen&&!reading&&!police\?\.busted\)\{/,'and the street does not move under it');
});

test('the map carries the houses\' shadows and the trees, and the picture is sharp',()=>{
 const src=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),map=src.slice(src.indexOf('function createOverviewGround(){'),src.indexOf('function enterOverview(){'));
 assert.match(map,/const sx=sun\.position\.x-sun\.target\.position\.x/,'away from the sun the game starts under');
 assert.match(map,/ctx\.globalAlpha=\.34;ctx\.drawImage\(mask,0,0\);/,'laid on once: overlapping shadows are no darker');
 assert.match(map,/for\(const tr of crowns\)/);assert.match(map,/c\.width=c\.height=2048;/);
 assert.match(src,/if\(!FIXED\)renderer\.setPixelRatio\(Math\.min\(devicePixelRatio,2\)\);/,'twice the points a side from above');
 assert.match(src,/\$\('intro'\)\.classList\.remove\('choosing'\);if\(!FIXED\)renderer\.setPixelRatio\(resolution\.scale\);/,'and the street\'s own again at the start');
});

test('roofs are calmed from above, and the view from above teaches the quality steps nothing',()=>{
 const src=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(src,/const FROM_ABOVE='#include <emissivemap_fragment>\\ndiffuseColor\.rgb=mix\(diffuseColor\.rgb,vec3\(dot\(diffuseColor\.rgb,vec3\(\.3,\.59,\.11\)\)\),\.28\*uAbove\);totalEmissiveRadiance\+=diffuseColor\.rgb\*\(\.32\*uAbove\);'/);
 assert.equal(src.split(".replace('#include <emissivemap_fragment>',FROM_ABOVE)").length,3,'the stand-ins and the houses with no model');
 assert.match(src,/farStart\.value=FAR_START;farAbove\.value=0;/,'as they were once landed');
 assert.match(src,/const fromAbove=overviewOn\|\|overviewLanding;/);assert.match(src,/if\(ready&&!captureMode&&!FIXED&&!fromAbove&&governor\.update\(dt,resolution\)\)/);
 assert.match(src,/if\(started&&!FIXED&&!overviewLanding\)\{const was=pacer\.slow;/,'nor does the flight down');
});

test('the card fits a phone held sideways in a browser that keeps its bars',()=>{
 const css=readFileSync(new URL('../src/loading-screen.css',import.meta.url),'utf8'),short=css.slice(css.indexOf('@media(max-height:400px) and (min-width:560px){'));
 assert.ok(short.length>100&&short.length<1200,'a block for short screens');
 assert.match(short,/#intro\.boot-screen\.choosing \.boot-place-label,#intro\.boot-screen\.choosing \.boot-links\{display:none\}/);
 assert.match(short,/max-height:calc\(100dvh - 16px\)/);assert.match(short,/#intro\.choosing \.lang-toggle\{top:4px\}/,'clear of the picker');
});

// Daniel, on a computer (2026-12-22): "the car is way too close to the screen". The wheel that zooms the view from above
// reached the chase camera's zoom as well (both listen on the same element), so zooming in on the city began the drive
// with the camera at its closest: the car a quarter of the screen wide, its tail under the bottom edge.
test('zooming the view from above leaves the chase camera\'s zoom alone',()=>{
 const src=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(src,/function zoom\(delta\)\{if\(overviewOn\)return;/);
 assert.match(src,/\$\('world'\)\.addEventListener\('wheel',e=>\{e\.preventDefault\(\);zoom\(Math\.sign\(e\.deltaY\)\*22\);\}/,'the one way the wheel reaches it');
});
