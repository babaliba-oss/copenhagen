// Rådhuspladsen (docs/places/raadhuspladsen.md), round 56: the Dragon Fountain (src/copenhagen/raadhuspladsen.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SQUARE,createRaadhuspladsen,raadhusFurniture,hideSquareHouses,squareWalkRings,lightCorners,floorStripes} from '../src/copenhagen/raadhuspladsen.js';
import {STREETS} from '../scripts/street-survey.mjs';
import {HOTDOG_STANDS} from '../src/copenhagen/street-food.js';
import {inTerrace} from '../src/copenhagen/city-hall.js';

const root='public/cities/copenhagen',F=SQUARE.fountain,[cx,cz]=F.at;
const mesh=(k,n)=>{const q=k.group.children.find(c=>c.name==='Rådhuspladsen '+n);assert.ok(q,n);const p=q.geometry.attributes.position;for(let i=0;i<p.count;i++)assert.ok(Number.isFinite(p.getX(i))&&Number.isFinite(p.getY(i))&&Number.isFinite(p.getZ(i)),n+' has no broken corner');q.geometry.computeBoundingBox();return q;};

test('the Dragon Fountain: where the register has it, a round pool in a granite rim, a bronze basin and a group on a stem',()=>{
 const reg=JSON.parse(fs.readFileSync(`${root}/monuments.json`,'utf8')).items.find(q=>q.name===F.name);assert.ok(reg&&!reg.kind,'in the register, and not drawn from it');assert.ok(Math.hypot(reg.x-cx,reg.z-cz)<1.5,'the pool\'s middle '+Math.hypot(reg.x-cx,reg.z-cz).toFixed(2)+' m from the register\'s point');
 assert.ok(F.pool>6&&F.pool<7.5&&F.rim[0]>.5&&F.rim[1]<.6,'a pool 13 m across in a low wide rim');
 const G=2,k=createRaadhuspladsen(()=>G);assert.equal(k.group.name,'Rådhuspladsen');assert.equal(k.count.fountains,1);assert.equal(k.count.spouts,F.spouts);assert.equal(k.count.lights,0);assert.equal(k.count.lifts,0);
 const near=n=>{const p=mesh(k,n).geometry.attributes.position,b={min:{x:1e9,y:1e9,z:1e9},max:{x:-1e9,y:-1e9,z:-1e9}};for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(Math.hypot(x-cx,z-cz)>F.pool+2)continue;for(const [c,v] of [['x',x],['y',y],['z',z]]){b.min[c]=Math.min(b.min[c],v);b.max[c]=Math.max(b.max[c],v);}}return b;}; // the fountain's own stone and bronze (the square has more: the column)
 const granite=near('granite'),water=mesh(k,'water'),bronze=near('bronze'),g=G-.05;
 assert.ok(Math.abs(granite.max.x-(cx+F.pool))<.05&&Math.abs(granite.min.z-(cz-F.pool))<.05,'the rim on the pool\'s edge');assert.ok(granite.min.y<g-.25,'into the ground');
 {const p=water.geometry.attributes.position;let low=Infinity,wide=0;for(let i=0;i<p.count;i++){low=Math.min(low,p.getY(i));wide=Math.max(wide,Math.hypot(p.getX(i)-cx,p.getZ(i)-cz));}assert.ok(Math.abs(low-(g+F.water))<1e-4&&F.water<F.rim[1],'the pool\'s water under the rim\'s top');assert.ok(wide<=F.pool-F.rim[0]+.03,'inside the rim');}
 assert.ok(bronze.max.y-g>5.5&&bronze.max.y-g<7,'the group\'s top '+(bronze.max.y-g).toFixed(1)+' m up');assert.ok(bronze.max.x-cx<F.pool-F.rim[0]/2+.5&&bronze.min.y>g+F.rim[1]-.01,'the bronze stands on the rim\'s blocks and in the pool\'s middle');
 assert.ok(F.basin.r[1]>2.5&&F.basin.r[1]<F.pool-F.rim[0]-1.5&&F.basin.y[1]>1.5,'a large basin with water round it');
 const o=k.obstacles.find(q=>q.id==='raadhuspladsen-fountain');assert.equal(k.obstacles.length,2,'the fountain and the column');assert.equal(o.name,F.name);for(const [x,z] of o.rings[0])assert.ok(Math.abs(Math.hypot(x-cx,z-cz)-F.pool)<1e-6);assert.ok(o.rings[0].length>=16,'solid all round');
 for(const n of ['granite','water','bronze'])assert.ok(!mesh(k,n).material.map,'plain colours');
 const src=fs.readFileSync('src/copenhagen/raadhuspladsen.js','utf8');assert.doesNotMatch(src,/CanvasTexture|fillText|TextGeometry|TextureLoader/,'plain shapes, nothing copied');
 assert.match(fs.readFileSync('src/main.js','utf8'),/const sq=createRaadhuspladsen\(groundAt,data\.buildings\);cityModel\.add\(sq\.group\);addSolids\(sq\.obstacles\);/);
});

test('round the pool: the piece the photo detections put in it is left out, the hot dog stand and the terrace stand clear',()=>{
 const furn=JSON.parse(fs.readFileSync(`${root}/furniture.json`,'utf8')).items,inPool=furn.filter(it=>Math.hypot(it.x-cx,it.z-cz)<F.pool+F.clear);assert.ok(inPool.length>=1&&inPool.length<=3,inPool.length+' mapped pieces in the pool');
 const items=furn.map(it=>({...it})),n=raadhusFurniture(items);assert.equal(n,inPool.length);assert.equal(items.length,furn.length-n);assert.ok(!items.some(it=>Math.hypot(it.x-cx,it.z-cz)<F.pool+F.clear));
 const stand=Math.min(...HOTDOG_STANDS.map(([x,z])=>Math.hypot(x-cx,z-cz)));assert.ok(stand>F.pool+2,'the nearest hot dog stand '+(stand-F.pool).toFixed(1)+' m off the rim');
 for(let a=0;a<6.28;a+=.4)assert.equal(inTerrace(cx+Math.cos(a)*F.pool,cz+Math.sin(a)*F.pool),false);
});

// The metro's corner: the map's five footprints (read from the pack, 28 Dec 2026) stood as pale huts with doors and windows.
const METRO=[{id:'osm-way-827602448',rings:[[[-485.3,387.5],[-480.2,381.7],[-480.9,389.2],[-483.0,391.5],[-485.3,387.5]]]},{id:'osm-way-827602449',rings:[[[-495.0,398.4],[-489.8,392.6],[-485.3,394.1],[-488.4,397.6],[-495.0,398.4]]]},{id:'osm-way-827602450',rings:[[[-502.4,406.7],[-497.1,400.8],[-492.8,402.5],[-496.0,406.1],[-502.4,406.7]]]},
 {id:'osm-way-827602443',rings:[[[-472.2,404.1],[-471.3,403.1],[-470.4,402.1],[-467.9,404.3],[-468.7,405.2],[-469.7,406.4],[-472.2,404.1]]]},{id:'osm-relation-21034838',rings:[[[-476.7,377.9],[-474.3,375.2],[-470.7,378.2],[-473.1,381.0],[-476.7,377.9]]]}];
test('the metro\'s roof lights are wedges of glass and its lift houses boxes of glass, on the map\'s outlines; the huts are left out',()=>{
 const M=SQUARE.metro,B=[...METRO.map(b=>({...b})),{id:'osm-way-1'}],ix=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),ids=new Set(ix.tiles.flatMap(t=>t.parts).map(p=>p.id));
 for(const id of [...M.lights,...M.lifts]){assert.ok(ids.has(id),id+' is a part of the city model under this name: hidden by it');assert.ok(METRO.some(b=>b.id===id));}
 assert.deepEqual(hideSquareHouses(B),[...M.lights,...M.lifts]);assert.ok(B.slice(0,5).every(b=>b.gone===true)&&B[5].gone===undefined,'neither drawn nor solid as houses');
 // a roof light: its pointed corner low, its broad end high, the top one plane
 for(const b of METRO.slice(0,3)){const c=lightCorners(b.rings[0].slice(0,-1)),ups=c.map(p=>p[2]);assert.ok(Math.abs(Math.min(...ups)-M.light.low)<1e-9&&Math.abs(Math.max(...ups)-M.light.high)<1e-9,b.id);const tip=c[ups.indexOf(Math.min(...ups))],far=c[ups.indexOf(Math.max(...ups))];assert.ok(Math.hypot(tip[0]-far[0],tip[1]-far[1])>6,'8 m from the point to the broad end');}
 const G=1,k=createRaadhuspladsen(()=>G,B);assert.equal(k.count.lights,3);assert.equal(k.count.lifts,2);const glass=mesh(k,'glass').geometry.boundingBox,frame=mesh(k,'frame').geometry.boundingBox;
 assert.ok(Math.abs(glass.max.y-(G+M.lift.h-M.lift.cap))<.01&&glass.min.y>=G+M.lift.kerb-.01,'glass from a low kerb up');assert.ok(Math.abs(frame.max.y-(G+M.lift.h))<.06&&M.light.high<M.lift.h&&M.light.high>1.8&&M.lift.h<3.6,'no hut 10 m high');
 assert.ok(glass.min.x>-503&&glass.max.x<-467&&glass.min.z>375&&glass.max.z<407,'where the map has them');
 {const glassy=k.obstacles.filter(o=>/^raadhuspladsen-(light|lift)-osm-/.test(o.id));assert.equal(glassy.length,5);assert.equal(k.obstacles.length,7,'with the fountain and the column');for(const o of glassy)assert.ok(o.rings[0].length>=4&&o.height>2);}
 const walk=squareWalkRings(B);assert.equal(walk.length,6,'five glass houses and the pool: no walker\'s footway through them');assert.equal(walk.at(-1).id,'raadhuspladsen-fountain');
 const main=fs.readFileSync('src/main.js','utf8');assert.match(main,/for\(const id of hideSquareHouses\(data\.buildings\)\)placeHidden\.add\(id\);/);{const a=main.indexOf('for(const id of hideSquareHouses(data.buildings))'),b=main.indexOf('for(const id of hidePladsHouses(data.buildings))');assert.ok(a>main.indexOf('await prepareParts(')&&a<b&&b-a<400,'hidden where Israels Plads hides its stair houses: before the city model\'s tiles are built');}
});

test('the floor: pale zigzag stripes a metre apart all over the square\'s grey, off the terrace and the pool',()=>{
 const Fl=SQUARE.floor,T=Fl.stripes,sq=STREETS.find(s=>/^Rådhuspladsen/.test(s.name));assert.deepEqual(Fl.ring,sq.plaza.rings[0],'the ring the ground script paints grey');
 assert.ok(T.gap>1&&T.gap<1.2&&Math.abs(Math.hypot(...T.along)-1)<.01,'the spacing measured on the orthophoto');const lean=Math.atan2(T.along[0],-T.along[1])*180/Math.PI;assert.ok(lean>9&&lean<15,'running '+lean.toFixed(0)+' degrees east of north');
 const st=floorStripes(),len=st.reduce((s,[a,b])=>s+Math.hypot(b[0]-a[0],b[1]-a[1]),0);assert.ok(st.length>2500&&st.length<4500&&len>4000,st.length+' straights, '+len.toFixed(0)+' m');
 const inR=(x,z)=>{let k=false;for(let i=0,j=Fl.ring.length-1;i<Fl.ring.length;j=i++){const [xa,za]=Fl.ring[i],[xb,zb]=Fl.ring[j];if((za>z)!==(zb>z)&&x<(xb-xa)*(z-za)/(zb-za)+xa)k=!k;}return k;};let left=0,right=0;
 for(const [a,b] of st){for(const p of [a,b]){assert.ok(inR(p[0],p[1]),'on the ring');assert.equal(inTerrace(p[0],p[1]),false,'off the terrace and its steps');assert.ok(Math.hypot(p[0]-cx,p[1]-cz)>F.pool,'off the pool');}
  const l=Math.hypot(b[0]-a[0],b[1]-a[1]),side=((b[0]-a[0])*T.along[1]-(b[1]-a[1])*T.along[0])/l;assert.ok(Math.abs(l-Math.hypot(T.half,2*T.swing))<.01,'every straight the same length');if(side>0)left++;else right++;}
 assert.ok(Math.abs(left-right)<st.length*.05,'a zigzag: as many straights to one side as to the other');
 const G=3,k=createRaadhuspladsen(()=>G),meshes=k.group.children.filter(q=>q.name==='Rådhuspladsen stripes');assert.equal(k.count.stripes,st.length);assert.ok(meshes.length>=2&&meshes.length<=9,'in cells: culled when out of view');let tris=0;
 for(const q of meshes){const p=q.geometry.attributes.position;tris+=p.count/3;for(let i=0;i<p.count;i+=11)assert.ok(Math.abs(p.getY(i)-(G+T.lift))<1e-5,'just over the paving');assert.ok(q.material.polygonOffset&&q.receiveShadow&&!q.castShadow);}
 assert.equal(tris,st.length*2);const [r,g,b]=[1,3,5].map(i=>parseInt(T.colour.slice(i,i+2),16)/255);assert.ok(r>sq.plaza.colour[0]+.2&&Math.abs(r-b)<.06,'paler than the slabs');
});

test('the Lur Blowers\' column: where the register has it, a tall brick shaft on a granite foot, two bronze figures on top, solid',()=>{
 const K=SQUARE.column,reg=JSON.parse(fs.readFileSync(`${root}/monuments.json`,'utf8')).items.find(q=>q.name===K.name);assert.ok(reg&&!reg.kind);assert.ok(Math.hypot(reg.x-K.at[0],reg.z-K.at[1])<.5);
 const G=1,k=createRaadhuspladsen(()=>G),brick=mesh(k,'brick').geometry.boundingBox,bronze=mesh(k,'bronze'),foot=K.steps.reduce((s,q)=>s+q[1],0)+K.plinth[1];assert.equal(k.count.columns,1);
 assert.ok(Math.abs(brick.min.y-(G-.05+foot))<.01&&Math.abs(brick.max.y-brick.min.y-K.shaft[2])<.01&&K.shaft[2]>11&&K.shaft[2]<16,'a shaft '+K.shaft[2]+' m high on its foot');assert.ok(brick.max.x-brick.min.x<2,'slim');
 let top=-Infinity;{const p=bronze.geometry.attributes.position;for(let i=0;i<p.count;i++)if(Math.hypot(p.getX(i)-K.at[0],p.getZ(i)-K.at[1])<2.5)top=Math.max(top,p.getY(i));}assert.ok(top-G>17&&top-G<22,'about 20 m to the lurs\' tops: '+(top-G).toFixed(1));
 const o=k.obstacles.find(q=>q.id==='raadhuspladsen-column');assert.ok(o&&o.name===K.name&&o.rings[0].length===4);for(const [x,z] of o.rings[0])assert.ok(Math.hypot(x-K.at[0],z-K.at[1])<K.steps[0][0]*.71+.01);
 assert.equal(inTerrace(...K.at),false);assert.ok(Math.hypot(K.at[0]-cx,K.at[1]-cz)>60,'across the square from the fountain');
});

// Round 83 (30 Dec 2026): "continue with the areas to make them more nice ... work from maps" (Daniel). On the square the
// grey granite slabs lie between the zigzag stripes and turn with them; the game drew the city's square concrete slabs
// under the stripes, cut across by every stripe. The Palace Hotel is red-brown brick; it stood pale with a green roof.
test('the square\'s slabs are drawn in the stripes\' own frame: every stripe runs along the edge between two rows of slabs',()=>{
 const T=SQUARE.floor.stripes,src=fs.readFileSync('src/main-ground.js','utf8'),n=v=>String(v).replace(/^(-?)\./,'$10.'),esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 assert.match(src,/bool plazaStone=abs\(diffuseColor\.r-0\.5\)<0\.006&&abs\(diffuseColor\.g-0\.495\)<0\.006&&abs\(diffuseColor\.b-0\.48\)<0\.006;/,'the colour scripts/street-survey.mjs paints the square in');
 const survey=fs.readFileSync('scripts/street-survey.mjs','utf8');assert.match(survey,/plaza:\{colour:\[\.5,\.495,\.48\],/);assert.equal(survey.match(/plaza:\{colour/g).length,1,'one square has a stone of its own: the shader\'s frame is this square\'s');
 const [ax,az]=T.along;assert.ok(src.includes(`vec2 pu=vec2(vGround.x*${n(ax)}-vGround.z*${n(-az)},vGround.x*${n(-az)}+vGround.z*${n(ax)})`),'along the stripes and across them, as floorStripes has it');
 assert.match(src,new RegExp(esc(`float pj=floor(pu.x/${n(T.half)}),pzig=mod(pj,2.0)<0.5?-${n(T.swing)}:${n(T.swing)},pv=(pu.y-mix(pzig,-pzig,fract(pu.x/${n(T.half)})))/${n(T.gap)},prow=floor(pv)`)),'the zigzag\'s half period, swing and the stripes\' gap');
 assert.ok(src.indexOf('if(plazaStone){')>src.indexOf('if(cobbleQuay){'),'after the slabs\' own drawing, in the pavement\'s branch');
 // the same sums in JS: a stripe's every corner and middle lies on a whole number of rows (the edge between two rows of slabs)
 const l=Math.hypot(ax,az),rowAt=(x,z)=>{const u=x*ax/l+z*az/l,v=-x*az/l+z*ax/l,j=Math.floor(u/T.half),zig=((j%2)+2)%2<.5?-T.swing:T.swing,f=u/T.half-j;return (v-(zig+(-zig-zig)*f))/T.gap;};
 const lines=floorStripes();assert.ok(lines.length>3000);let worst=0;for(const [a,b] of lines)for(const p of [a,b,[(a[0]+b[0])/2,(a[1]+b[1])/2],[a[0]*.8+b[0]*.2,a[1]*.8+b[1]*.2]]){const r=rowAt(p[0],p[1]);worst=Math.max(worst,Math.abs(r-Math.round(r)));}
 assert.ok(worst<.03,`a stripe is ${T.width} m wide and covers the edge: the edge is never more than 3 cm of a row off its middle (${worst.toFixed(4)})`);
 assert.ok(T.width/2/T.gap>.1,'the stripe hides the joint between the rows');
});
test('the Palace Hotel on the square\'s east side is seen in red-brown brick with a dark roof',()=>{
 const idx=JSON.parse(fs.readFileSync(root+'/buildings3d-index.json','utf8')),hc=JSON.parse(fs.readFileSync(root+'/house-colours.json','utf8')).houses,id='kk-osm-way-638965060',part=idx.tiles.flatMap(t=>t.parts).find(p=>p.id===id);
 assert.ok(part&&part.height>60,'the part with the tower');assert.ok(part.bbox[0]>-395&&part.bbox[2]<-330&&part.bbox[1]>380&&part.bbox[3]<440,'across the street from the square\'s east corner');
 const h=hc[id];assert.ok(h&&/^#[0-9a-f]{6}$/.test(h.wall)&&/^#[0-9a-f]{6}$/.test(h.roof)&&h.seen&&h.what);const [r,g,b]=[1,3,5].map(i=>parseInt(h.wall.slice(i,i+2),16)),[rr,rg,rb]=[1,3,5].map(i=>parseInt(h.roof.slice(i,i+2),16));
 assert.ok(r>g+40&&r>b+50,'brick, not the pale render it stood in');assert.ok(Math.max(rr,rg,rb)-Math.min(rr,rg,rb)<20&&rr<110,'a dark grey roof, not copper green');
 assert.ok(!hc['kk-osm-relation-1795947'],'the block behind it was not looked at');
});
