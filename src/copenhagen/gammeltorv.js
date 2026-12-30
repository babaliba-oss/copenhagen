// Gammeltorv's fountain (round 85, 30 Dec 2026; docs/places/gammeltorv-nytorv.md). The square had no fountain at all: the
// monument register's point (monuments.json "Caritasspringvandet") was bare paving. Seen on a visitor's photograph of Aug
// 2016 and the aerial view: a broad stepped stone base that people sit on, a stone basin on it, a pedestal carrying a
// wide dark bowl, a column with a group of figures on top, water falling from the bowl. Built as plain shapes at the
// register's point: no likeness of the figures, nothing copied.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const CARITAS={name:'Caritasspringvandet',at:[-229.8,214.4],sides:8,
 steps:[[5.6,.18],[5.0,.36],[4.4,.54]],          // the stepped base: radius and top, from the ground
 basin:{r:3.9,wall:.35,top:1.3,water:1.12},       // the stone basin standing on the base
 pedestal:{r:[.95,.7],top:2.9},bowl:{r:[.75,2.6],y:[2.9,3.35],wall:.12,water:3.27},
 column:{r:.32,top:4.9},figures:[[0,0,.3,1.75],[.42,.1,.17,.95],[-.4,.14,.17,.9]], // on the column: [x, z, radius, height]
 jets:6,clear:.4,colour:{stone:'#b5ad9f',dark:'#3d3a35',water:'#8fbfca',figure:'#4b5a52',gilt:'#c9a43a'}};
const paint=(g,hex)=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);const c=new THREE.Color(hex),a=new Float32Array(n.attributes.position.count*3);for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}n.setAttribute('color',new THREE.BufferAttribute(a,3));return n;};
// The base's outline: an octagon with a flat side to each of the eight ways. -> [[x,z], ...]
export function caritasRing(F=CARITAS,r=F.steps[0][0]){const out=[];for(let i=0;i<F.sides;i++){const a=(i+.5)/F.sides*Math.PI*2;out.push([F.at[0]+Math.cos(a)*r,F.at[1]+Math.sin(a)*r]);}return out;}
// The mapped furniture (main-furniture.js): a piece the registers put inside the base is left out. -> how many
export function gammeltorvFurniture(items,F=CARITAS){const [cx,cz]=F.at;let n=0;for(let i=items.length-1;i>=0;i--){const it=items[i];if(Number.isFinite(it?.x)&&Number.isFinite(it?.z)&&Math.hypot(it.x-cx,it.z-cz)<F.steps[0][0]+F.clear){items.splice(i,1);n++;}}return n;}
// groundAt(x,z) -> {group, obstacles, count}
export function createGammeltorv(groundAt,F=CARITAS){
 const group=new THREE.Group();group.name='Gammeltorv';const [cx,cz]=F.at,C=F.colour,turn=Math.PI/F.sides;let g=Infinity;for(const [x,z] of [[cx,cz],...caritasRing(F)])g=Math.min(g,groundAt(x,z)||0); // on the lowest ground under it: nothing of the base hangs in the air
 const parts=[],water=[],oct=(r0,r1,y0,y1,hex,open=false)=>parts.push(paint(new THREE.CylinderGeometry(r1,r0,y1-y0,F.sides,1,open).rotateY(turn).translate(0,(y0+y1)/2,0),hex));
 let low=-.3;for(const [r,top] of F.steps){oct(r,r,low,top,C.stone);low=top;} // the steps, each a slab down to the one below
 const B=F.basin,base=F.steps.at(-1)[1];oct(B.r,B.r,base,B.top,C.stone,true);oct(B.r-B.wall,B.r-B.wall,base,B.top,C.stone,true); // the basin's wall, outside and inside
 parts.push(paint(new THREE.RingGeometry(B.r-B.wall,B.r,F.sides).rotateZ(turn).rotateX(-Math.PI/2).translate(0,B.top,0),C.stone)); // its rim
 water.push(new THREE.CircleGeometry(B.r-B.wall,F.sides).rotateZ(turn).rotateX(-Math.PI/2).translate(0,B.water,0));
 oct(F.pedestal.r[0],F.pedestal.r[1],base,F.pedestal.top,C.stone);
 {const W=F.bowl,pts=[new THREE.Vector2(W.r[0],W.y[0]),new THREE.Vector2(W.r[1]*.75,W.y[0]+(W.y[1]-W.y[0])*.45),new THREE.Vector2(W.r[1],W.y[1]),new THREE.Vector2(W.r[1]-W.wall,W.y[1]),new THREE.Vector2(W.r[1]*.72,W.y[0]+(W.y[1]-W.y[0])*.6),new THREE.Vector2(W.r[0]*.6,W.y[0]+.12)];
  parts.push(paint(new THREE.LatheGeometry(pts,24),C.dark));water.push(new THREE.CircleGeometry(W.r[1]-W.wall-.03,24).rotateX(-Math.PI/2).translate(0,W.water,0));
  for(let i=0;i<F.jets;i++){const a=(i+.5)/F.jets*Math.PI*2,r=W.r[1]-.02,h=W.y[1]-B.water;water.push(new THREE.CylinderGeometry(.03,.05,h,5).translate(Math.cos(a)*(r+.12),B.water+h/2,Math.sin(a)*(r+.12)));}} // water over the bowl's edge, down into the basin
 parts.push(paint(new THREE.CylinderGeometry(F.column.r*.85,F.column.r,F.column.top-F.bowl.y[0],10).translate(0,(F.column.top+F.bowl.y[0])/2,0),C.stone),paint(new THREE.CylinderGeometry(F.column.r*1.6,F.column.r,.14,10).translate(0,F.column.top+.07,0),C.gilt));
 for(const [x,z,r,h] of F.figures)parts.push(paint(new THREE.CapsuleGeometry(r,h-2*r,3,8).translate(x,F.column.top+.14+h/2,z),C.figure),paint(new THREE.SphereGeometry(r*.62,8,6).translate(x,F.column.top+.14+h+r*.35,z),C.figure));
 const body=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,side:THREE.DoubleSide}));body.name='Gammeltorv: the fountain';body.castShadow=true;body.receiveShadow=true;body.position.set(cx,g,cz);group.add(body);
 const wet=new THREE.Mesh(mergeGeometries(water.map(w=>{const n=w.index?w.toNonIndexed():w;for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);return n;})),new THREE.MeshStandardMaterial({color:C.water,roughness:.15,metalness:.1,transparent:true,opacity:.82}));wet.name='Gammeltorv: the fountain\'s water';wet.position.set(cx,g,cz);group.add(wet);
 const ring=caritasRing(F),xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
 return {group,obstacles:[{id:'gammeltorv-fountain',kind:'fountain',name:F.name,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:F.column.top}],count:{steps:F.steps.length,jets:F.jets,figures:F.figures.length},ground:g};
}
