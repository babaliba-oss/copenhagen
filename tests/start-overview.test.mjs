import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {OVERVIEW,overviewPose,clampOverview,groundPoint,createStartOverview,groundView,detailServes} from '../src/start-overview.js';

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
function stage(extra={}){const on={},el={clientWidth:1000,clientHeight:500,addEventListener:(n,f)=>{on[n]=f;},removeEventListener(){},setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:1000,height:500})};
 const camera=new THREE.PerspectiveCamera(OVERVIEW.fov,2,1,9000),picks=[];
 const layer={children:[],hidden:true,replaceChildren(){this.children.length=0;},append(e){this.children.push(e);}},doc={createElement:()=>({style:{},classList:{toggle(){}},addEventListener(){},setAttribute(){},hidden:false,textContent:''})}; // a label layer with no page behind it
 const view=createStartOverview({element:el,camera,bounds:{cx:0,cz:0,half:2400},start:{x:0,z:0},onPick:(x,z)=>picks.push([x,z]),...(extra.covered?{labelLayer:layer,doc}:{}),...extra});
 const ev=(type,id,x,y,extra={})=>on[type]({pointerId:id,clientX:x,clientY:y,button:0,preventDefault(){},...extra});
 return {view,camera,picks,ev,layer};}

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
test('from above one look for the whole picture: the stand-in houses, the map and the sky, or the real houses when all of it is near',()=>{
 const src=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(src,/if\(overviewOn\)overviewUnder\(true\);if\(post\)post\.render\(scene,camera\);else renderer\.render\(scene,camera\);if\(overviewOn\)overviewUnder\(false\);/,'hidden for the draw alone: the frame shows and hides its own things as ever');
 assert.match(src,/if\(!up\.has\(top\)&&top!==overviewGround&&top!==overviewDetail\?\.mesh&&!top\.isLight&&top!==sun\.target&&top\.name!=='sky'&&top!==edgeHaze\)hide\(top\);/);
 assert.match(src,/const real=aboveReal\?\.shown\?new Set\(loadedTiles\.values\(\)\):null;/);
 assert.match(src,/if\(o!==farCity&&o\.name!=='Unmodelled houses'&&!real\?\.has\(o\)\)hide\(o\);/,'the tiles too, unless the whole view is real (below)');
 assert.match(src,/if\(ready&&!overviewOn&&!paused&&!mapOpen&&!reading&&!police\?\.busted\)\{/,'and the street does not move under it');
});

test('the map carries the houses\' shadows and the trees, and the picture is sharp',()=>{
 const src=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),map=src.slice(src.indexOf('function paintOverviewMap('),src.indexOf('function enterOverview(){'));
 assert.match(map,/const sx=sun\.position\.x-sun\.target\.position\.x/,'away from the sun the game starts under');
 assert.match(map,/ctx\.globalAlpha=\.34;ctx\.drawImage\(mask,0,0\);/,'laid on once: overlapping shadows are no darker');
 assert.match(map,/for\(const tr of crowns\)/);assert.match(map,/c\.width=c\.height=2048;const mask=/);
 assert.match(src,/if\(!FIXED\)renderer\.setPixelRatio\(Math\.min\(devicePixelRatio,2\)\);/,'twice the points a side from above');
 assert.match(src,/\$\('intro'\)\.classList\.remove\('choosing'\);if\(!FIXED\)renderer\.setPixelRatio\(resolution\.scale\);/,'and the street\'s own again at the start');
});

test('roofs are calmed from above, and the view from above teaches the quality steps nothing',()=>{
 const src=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(src,/const FROM_ABOVE='#include <emissivemap_fragment>\\ndiffuseColor\.rgb=mix\(diffuseColor\.rgb,vec3\(dot\(diffuseColor\.rgb,vec3\(\.3,\.59,\.11\)\)\),\.25\*uAbove\);totalEmissiveRadiance\+=diffuseColor\.rgb\*\(\.2\*uAbove\);'/);
 assert.equal(src.split(".replace('#include <emissivemap_fragment>',FROM_ABOVE)").length,2,'the stand-ins');
 const grain=readFileSync(new URL('../src/facade-grain.js',import.meta.url),'utf8'); // and every house the grain shader paints: the houses with no model, and the model's own from above (2026-12-23)
 assert.match(grain,/export const FROM_ABOVE=\{value:0\};/);assert.match(grain,/shader\.uniforms\.uAbove=FROM_ABOVE;/);
 assert.match(grain,/diffuseColor\.rgb=mix\(diffuseColor\.rgb,vec3\(dot\(diffuseColor\.rgb,vec3\(\.3,\.59,\.11\)\)\),\.25\*uAbove\);totalEmissiveRadiance\+=diffuseColor\.rgb\*\(\.2\*uAbove\);/,'the same calming');
 assert.match(src,/import \{facadeGrain,FROM_ABOVE as HOUSES_FROM_ABOVE\} from '\.\/facade-grain\.js';/);assert.match(src,/farAbove=HOUSES_FROM_ABOVE,/,'one switch for both');
 assert.match(src,/scene\.fog\.far=OVERVIEW_FOG\[1\]\+\(scene\.fog\.far-OVERVIEW_FOG\[1\]\)\*b;farAbove\.value=1-b;\}/,'eased out on the flight down, not switched off at its end');
 assert.match(src,/farStart\.value=FAR_START;farAbove\.value=0;/,'as they were once landed');
 assert.match(src,/const fromAbove=overviewOn\|\|overviewLanding;/);assert.match(src,/if\(ready&&!captureMode&&!FIXED&&!fromAbove&&counted&&governor\.update\(dt,resolution\)\)/);
 assert.match(src,/if\(started&&!FIXED&&!overviewLanding&&counted\)\{const was=pacer\.slow;/,'nor does the flight down');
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

// Daniel, of the start on a computer (2026-12-22): "Starting still looks cheap, very cheap". From near, the whole city's
// map (2.7 m a point) was a blur under the houses. The part in view is painted again, sharp, when the view comes near.
test('the square of ground a sharp map should cover: what the picture shows, a sixth more each way',()=>{
 const c=lens({x:300,z:-100,dist:600,turn:0}),v=groundView(c);
 assert.ok(v.box[0]<300&&v.box[2]>300&&v.box[1]<-100&&v.box[3]>-100,'round the place looked at');
 const foot=groundPoint(c,0,-1),side=groundPoint(c,1,-1),up=groundPoint(c,1,.6);
 assert.ok(Math.abs(v.box[3]-foot[1])<1e-6,'down to the picture\'s foot');assert.ok(Math.abs(v.box[2]-up[0])<1e-6&&up[0]>side[0],'as wide as the picture four fifths up');
 assert.ok(Math.abs(v.span-Math.max(v.box[2]-v.box[0],v.box[3]-v.box[1])*1.16)<1e-6);
 assert.ok(v.span>600&&v.span<1800,`${v.span.toFixed(0)} m for a lens 600 m off`);
 const far=groundView(lens({x:0,z:0,dist:2700,turn:0}));assert.ok(far.span>v.span*3.5,'the whole city is another matter');
 const level=new THREE.PerspectiveCamera(40,16/9,1,9000);level.position.set(0,50,0);level.lookAt(0,50,-100);level.updateMatrixWorld();assert.equal(groundView(level),null,'no ground to cover when the lens looks at the sky');
});

test('a sharp map serves until the view leaves it or comes much nearer',()=>{
 const at=o=>groundView(lens(o)),have=at({x:300,z:-100,dist:600,turn:0});
 assert.equal(detailServes(have,have),true);assert.equal(detailServes(null,have),false);
 assert.equal(detailServes(have,at({x:330,z:-90,dist:600,turn:0})),true,'a short drag stays inside the margin');
 assert.equal(detailServes(have,at({x:700,z:-100,dist:600,turn:0})),false,'a long one leaves it');
 assert.equal(detailServes(have,at({x:300,z:-100,dist:520,turn:0})),true,'a little nearer: still fine');
 assert.equal(detailServes(have,at({x:300,z:-100,dist:330,turn:0})),false,'much nearer: its points are too coarse');
 assert.equal(detailServes(have,at({x:300,z:-100,dist:800,turn:0})),false,'further out: the view is wider than it');
});

test('the game paints the part in view when it is near, and lets it go with the rest',()=>{
 const src=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(src,/\}else if\(overviewOn\)\{overview\.update\(dt,startPicker\?\.selected\|\|startPoint\);sharpenOverview\(now\);realFromAbove\(now\);\}/);
 assert.match(src,/if\(!want\|\|want\.span>mapView\.size\*\.62\)\{d\.mesh\.visible=false;d\.have=null;return;\}/,'from far the whole city\'s map is sharp enough');
 assert.match(src,/if\(detailServes\(d\.have,want\)\)return;/);assert.match(src,/if\(now-d\.still<120&&now-d\.painted<400\)return;/,'not on every frame of a drag');
 assert.match(src,/top!==overviewGround&&top!==overviewDetail\?\.mesh&&/,'drawn from above with the map');
 assert.match(src,/d\.texture\.dispose\(\);d\.mesh\.material\.dispose\(\);d\.mesh\.geometry\.dispose\(\);d\.canvas\.width=d\.canvas\.height=d\.mask\.width=d\.mask\.height=0;overviewDetail=null;/);
 const paint=src.slice(src.indexOf('function paintOverviewMap('),src.indexOf('let overviewGreens=null'));
 assert.match(paint,/const seen=all\?\(\)=>true:b=>!\(b\.bbox\[2\]<x0\|\|b\.bbox\[0\]>x1\|\|b\.bbox\[3\]<z0\|\|b\.bbox\[1\]>z1\);/,'only what lies in the square is drawn');
 assert.match(paint,/m\.fill\('nonzero'\);/,'a house\'s shadow: the strips its walls sweep, as one shape');
});

test('a label under the welcome card is not shown through it',()=>{
 const {view,layer}=stage({covered:(x,y)=>x<400});view.setLabels([{name:'West',x:-700,z:0},{name:'East',x:500,z:0}],()=>{});view.enter();view.state.x=0;view.state.z=0;view.state.dist=1500;view.update(0);
 const [west,east]=layer.children;assert.equal(west.hidden,true);assert.equal(east.hidden,false);
});

// Daniel, 2026-12-23, of his phone held sideways at 68%: "loading screen too big?". While it loaded the card was the
// two-column one, 600 px wide and half empty beside the progress line, then shrank when the city appeared.
test('while it loads on a phone held sideways the card is the narrow one already',()=>{
 const css=readFileSync(new URL('../src/loading-screen.css',import.meta.url),'utf8'),at=css.indexOf('/* While it loads, the same narrow card'),block=css.slice(at,css.indexOf('/* And a short one'));
 assert.ok(at>0&&block.length>300&&block.length<1700,'a block of its own');
 assert.match(block,/@media\(max-height:540px\) and \(min-width:560px\)\{/);
 assert.match(block,/#intro\.boot-screen:not\(\.ready\):not\(\.failed\)\{width:min\(300px,calc\(100% - 32px\)\);grid-template-columns:1fr;/,'one column, 300 px');
 assert.match(block,/#intro\.boot-screen:not\(\.ready\):not\(\.failed\) \.boot-links\{display:none\}/);
 assert.match(block,/#intro\.boot-screen:not\(\.ready\):not\(\.failed\) \.lang-toggle\{top:10px;right:12px\}/,'the language switch at the card\'s corner, off the logo');
});

// Daniel, 2026-12-23, of the view brought close on his phone: "it still looks cheap from above.. sorry" (big houses as flat
// slabs, every roof guessed from an outline). Near, the city model itself is drawn, as from the street.
test('near, the view from above is the real houses: only when all of it is, loaded round the point looked at',()=>{
 const src=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),fn=src.slice(src.indexOf('function realFromAbove(now){'),src.indexOf('function endOverviewScene(){'));
 assert.ok(fn.length>600&&fn.length<1700,'realFromAbove');
 assert.match(src,/const ABOVE_REAL=\{reach:PHONE\?560:700,enter:\.93,settle:25,every:350\};let aboveReal=null;/,'560 m round the point looked at on a phone, 700 m on a computer');
 assert.match(fn,/const v=roofIndex&&groundView\(camera,1\),need=v\?hypot\(Math\.max\(v\.cx-v\.box\[0\],v\.box\[2\]-v\.cx\),Math\.max\(v\.cz-v\.box\[1\],v\.box\[3\]-v\.cz\)\):Infinity;/,'the far corner of the view from its middle');
 assert.match(fn,/if\(!\(need<=ABOVE_REAL\.reach\*\(aboveReal\?1:ABOVE_REAL\.enter\)\)\)\{if\(aboveReal\)\{aboveReal=null;farStart\.value=0;\}return;\}/,'wider than the reach: the stand-ins, all of them, as before');
 assert.match(fn,/focus\.set\(v\.cx,0,v\.cz\);a\.at=now;updateTiles\(\)\.catch\(handleTileError\);/,'the tiles follow the view');
 assert.match(fn,/for\(const t of roofIndex\.tiles\)\{if\(loadedTiles\.has\(t\.file\)\)continue;const d=tileDistance\(t\);if\(d<r\)r=d;\}/,'how far round the focus every tile is in');
 assert.match(fn,/if\(!a\.shown&&r>=Math\.min\(need,ABOVE_REAL\.reach-ABOVE_REAL\.settle\)\)a\.shown=true;/,'shown once the whole view is real, not tile by tile');
 assert.match(fn,/farStart\.value=a\.shown\?Math\.max\(0,r-6\):0;farAt\.value\.set\(focus\.x,focus\.z\);/,'the stand-ins give way up to there, round the same point');
 // the stand-ins' hole has a centre of its own: the lens in play, the point looked at from above
 assert.match(src,/if\(distance\(aFar\.xy,uFarAt\)\+aFar\.z<uFarStart\)gl_Position=vec4\(0\.,0\.,2\.,1\.\);/);assert.match(src,/if\(distance\(vFarW\.xz,uFarAt\)<uFarStart\)discard;/);
 assert.doesNotMatch(src.slice(src.indexOf('function createFarCity('),src.indexOf('function createFarCity(')+2600),/cameraPosition/,'not the lens: from above it stands 250 m and more off the point looked at');
 assert.match(src,/if\(!overviewOn\)farAt\.value\.set\(camera\.position\.x,camera\.position\.z\);/);
 // the tile pass: round the point looked at, as far as the view is real, merged shells only
 assert.match(src,/const above=overviewOn&&aboveReal,range=above\?ABOVE_REAL\.reach\+10:430,ahead=above\?null:aheadPoint\(car\)/);
 assert.match(src,/applyTileLod\(m,above\?\(d>ABOVE_REAL\.reach\+40\?'hidden':'far'\):overviewOn&&want==='near'\?'far':want,focus\)/,'no fronts are built for a view that sees roofs');
 assert.match(src,/if\(aboveReal\)\{aboveReal=null;focus\.set\(car\.x,0,car\.z\);updateTiles\(\)\.catch\(handleTileError\);\}/,'and round the car again when the flight down begins');
});

// Daniel, 2026-12-23, of the start view brought to the west side: "cand we do something about the edges of the city? looks
// v bad". The point looked at could be the map's edge itself, so half the picture was the sky past the last houses, and
// the houses stopped at a cut through streets and blocks.
test('the picture stays on the map: its middle row, top and foot do not pass the houses\' edge',()=>{
 const b={cx:0,cz:0,half:2200,extent:2750,aspect:2.2},t=Math.tan(OVERVIEW.fov*Math.PI/360);
 const o=clampOverview({x:9000,z:0,dist:1650},b);
 assert.ok(Math.abs(o.x-(2750-t*2.2*1650))<.01,`the right end of the middle row on the edge (${o.x.toFixed(0)})`);
 assert.ok(o.x<1500&&o.x>1300);
 const n=clampOverview({x:0,z:-9000,dist:1650},b),s=clampOverview({x:0,z:9000,dist:1650},b);
 assert.ok(n.z>-1800&&n.z<-1650,`the top of the picture on the north edge (${n.z.toFixed(0)})`);
 assert.ok(s.z>2100&&s.z<=2200,`the foot on the south edge or the start limit (${s.z.toFixed(0)})`);
 // brought near, the old limit (where a start may lie) is what holds
 assert.equal(clampOverview({x:9000,z:0,dist:OVERVIEW.near},b).x,2200);
 // from far off the point looked at never crosses the middle
 const far=clampOverview({x:9000,z:-9000,dist:OVERVIEW.far},{...b,aspect:3});assert.ok(far.x>=0&&far.z<=0);
 // the part under the welcome card may pass the edge: a place at the west rim comes out from under it
 const card=clampOverview({x:-9000,z:0,dist:1650},{...b,card:[.2,0]}),bare=clampOverview({x:-9000,z:0,dist:1650},b);
 assert.equal(card.x,-2200);assert.ok(bare.x>-1500,'without a card the left end stays on the map too');
 // without the picture's shape: as before
 assert.deepEqual(clampOverview({x:9000,z:-9000,dist:1650},{cx:0,cz:0,half:2400}),{x:2400,z:-2400,dist:1650});
 const src=readFileSync(new URL('../src/start-overview.js',import.meta.url),'utf8'),main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.equal(src.split('clampOverview(o,lim())').length-1,4,'every gesture uses the picture\'s own limits');
 assert.match(src,/const lim=\(\)=>\(\{\.\.\.bounds,aspect:element\.clientWidth\/Math\.max\(1,element\.clientHeight\),card:card\?\.\(\)\|\|\[0,0\]\}\);/);
 assert.match(main,/half:Math\.min\(RADIUS,mapView\.size\/2\),extent:\(mapView\.size-200\)\/2\}/);
});

test('from above the last houses fade into the sky instead of ending at a cut',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(main,/const edgeHaze=\(\(\)=>\{const uniforms=\{\.\.\.sky\.uniforms,uEdge:/,'a second sky dome with the sky\'s own colours');
 assert.match(main,/smoothstep\(-380\.,20\.,max\(eq\.x,eq\.y\)-uEdge\.z\)\*uEdgeFade/,'there where the line of sight meets the ground within 380 m of the edge, or past it');
 assert.match(main,/if\(ed\.y>-\.002\)discard;/,'never above the horizon');
 assert.match(main,/const f=overviewOn\?1:overviewLanding\?Math\.max\(0,1-4\*\(cameraTransition\?\.blend\?\?1\)\):0;edgeHaze\.visible=f>0;/,'only from above, gone a quarter of the way down');
 assert.match(main,/top\.name!=='sky'&&top!==edgeHaze\)hide\(top\);/,'and it is not hidden with the street-level scene');
 const sky=readFileSync(new URL('../src/sky.js',import.meta.url),'utf8');
 assert.ok(sky.includes('varying vec3 vDir;')&&sky.includes('gl_FragColor=vec4(col,1.0);'),'the two places of the sky shader the haze is made from');
});
