// Christiansborg (round 87, 30 Dec 2026; docs/places/christiansborg.md). "you need to make the castle in gammel strand
// look like a castle" (Daniel, 28 Dec). The palace's walls, floors and roof are data (house-colours.json
// kk-osm-way-25992657). Here is what stands round it, seen on the aerial view and three street views of 2024:
// Slotspladsen is setts with a row of big rounded granite boulders along its edge to the street; the riding ground is
// pale gravel, not lawn; the tower's spire is dark copper. Plain shapes at places read off the game's own data.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {pointInPolygon} from '../geo.js';
import {settleObject} from '../terrain-mesh.js';

export const SLOTSPLADS={name:'Christiansborg Slotsplads', // the square's paving in the pack, by its name
 boulders:{from:[371.6,406.6],to:[249.6,304.7],inset:1.6,pitch:3.2,clear:1.8,r:[.7,.92],high:.58,colour:['#8d877d','#9a9087','#857f78','#93897c']}}; // along the square's edge to the street, between these two corners of its outline
export const RIDEBANE={parks:['osm-way-313812028','osm-way-541676656','osm-way-541676657'],colour:'#b8aa8c',lift:.075}; // the riding ground and its two smaller grounds: mapped as fields, drawn as lawn (in the surface tiles, 5 cm up: the gravel lies over them)
// The tower's spire. The city's model has it as part of the palace, so it takes the wall's stone and the fronts'
// windows; in reality everything over the shaft is dark copper. A shell 0.4 m outside the model's own levels
// (gtc-tools/towerprofile.mjs: height in the model's metres, half width), square on the palace's axes.
export const TOWER={at:[276.84,420.69],axis:[.84,-.54],out:.4,
 levels:[[55,7.05],[59,5.99],[66.1,4.18],[73.3,4.18],[75.7,3.14],[77,3.14],[77.1,2.63],[81.7,2.63],[82.8,1.41],[94.4,0]],
 rings:[73.3,81.7],crowns:[86,88.6,91.2],colour:{copper:'#3d4a44',gilt:'#c9a43a'}};

// The square's paving polygons. -> sett squares (surface-tiles.js addSettSquares)
export function slotspladsSquares(pavement,S=SLOTSPLADS){const out=[];for(const p of pavement||[]){const ring=p.rings?.[0];if(p.name!==S.name||!(ring?.length>3))continue;
  out.push({name:S.name,ring,bbox:[Math.min(...ring.map(q=>q[0])),Math.min(...ring.map(q=>q[1])),Math.max(...ring.map(q=>q[0])),Math.max(...ring.map(q=>q[1]))]});}return out;}
// The boulders' places: along the outline from the corner nearest `from` to the one nearest `to` (the shorter way round),
// one every `pitch`, `inset` inside the square; none where a roadway crosses the edge (the way in for cars) or within `clear` of it. -> [[x, z], ...]
export function boulderPlaces(pavement,S=SLOTSPLADS,roads=null){const B=S.boulders,sq=slotspladsSquares(pavement,S).sort((a,b)=>(b.bbox[2]-b.bbox[0])*(b.bbox[3]-b.bbox[1])-(a.bbox[2]-a.bbox[0])*(a.bbox[3]-a.bbox[1]))[0];if(!sq)return [];
 const r=sq.ring.slice(0,sq.ring.at(-1)[0]===sq.ring[0][0]&&sq.ring.at(-1)[1]===sq.ring[0][1]?-1:undefined),n=r.length,near=p=>{let k=0,best=Infinity;r.forEach((q,i)=>{const d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<best){best=d;k=i;}});return k;};
 const a=near(B.from),b=near(B.to),walk=step=>{const l=[r[a]];for(let i=a;i!==b;){i=(i+step+n)%n;l.push(r[i]);}return l;},len=l=>l.reduce((s,p,i)=>i?s+Math.hypot(p[0]-l[i-1][0],p[1]-l[i-1][1]):0,0);
 const f=walk(1),g=walk(-1),line=len(f)<=len(g)?f:g,out=[];let carry=B.pitch/2;
 const ways=(roads||[]).filter(w=>/^Ajorata/.test(w.kind||'')&&w.rings?.[0]?.length>3).map(w=>{const q=w.rings[0];return {rings:w.rings,box:[Math.min(...q.map(v=>v[0])),Math.min(...q.map(v=>v[1])),Math.max(...q.map(v=>v[0])),Math.max(...q.map(v=>v[1]))]};}).filter(w=>w.box[2]>sq.bbox[0]&&w.box[0]<sq.bbox[2]&&w.box[3]>sq.bbox[1]&&w.box[1]<sq.bbox[3]),onWay=(x,z)=>ways.some(w=>x>=w.box[0]&&x<=w.box[2]&&z>=w.box[1]&&z<=w.box[3]&&pointInPolygon(x,z,w.rings));
 for(let i=1;i<line.length;i++){const p=line[i-1],q=line[i],L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L<1e-6)continue;const ux=(q[0]-p[0])/L,uz=(q[1]-p[1])/L;
  for(;carry<=L;carry+=B.pitch){const x=p[0]+ux*carry,z=p[1]+uz*carry;for(const s of [1,-1]){const c=[x-uz*s*B.inset,z+ux*s*B.inset];if(pointInPolygon(c[0],c[1],[sq.ring])){if(![0,-B.clear,B.clear].some(o=>onWay(c[0]+ux*o,c[1]+uz*o)))out.push([+c[0].toFixed(2),+c[1].toFixed(2)]);break;}}}carry-=L;}
 return out;}
// The riding ground's rings. -> [rings, ...]
export function ridingGround(parks,R=RIDEBANE){return (parks||[]).filter(p=>R.parks.includes(p.id)&&p.rings?.[0]?.length>3).map(p=>p.rings);}

const paint=(g,hex)=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);const c=new THREE.Color(hex),a=new Float32Array(n.attributes.position.count*3);for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}n.setAttribute('color',new THREE.BufferAttribute(a,3));return n;};
const hash=(x,z,k=0)=>{const s=Math.sin(x*12.9898+z*78.233+k*37.719)*43758.5453;return s-Math.floor(s);};

// The spire's shell: a square frustum between each two levels, gilt bands where a stage ends, three gilt crowns on the needle, a ball on its point. -> geometries
export function spireShell(T=TOWER){const [cx,cz]=T.at,[ux,uz]=T.axis,L=Math.hypot(ux,uz),a=[ux/L,uz/L],b=[-uz/L,ux/L],C=T.colour,out=[];
 const corner=(y,h,i)=>{const sa=[1,1,-1,-1][i],sb=[1,-1,-1,1][i];return [cx+(a[0]*sa+b[0]*sb)*h,y,cz+(a[1]*sa+b[1]*sb)*h];};
 const frustum=(y0,h0,y1,h1,hex)=>{const v=[];for(let i=0;i<4;i++){const p=corner(y0,h0,i),q=corner(y0,h0,(i+1)%4),r=corner(y1,h1,(i+1)%4),t=corner(y1,h1,i);v.push(...p,...q,...r,...p,...r,...t);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(v),3));g.computeVertexNormals();return paint(g,hex);};
 for(let i=1;i<T.levels.length;i++){const [y0,h0]=T.levels[i-1],[y1,h1]=T.levels[i];out.push(frustum(y0,h0+T.out,y1,Math.max(.1,h1+T.out*(h1>0?1:.3)),C.copper));}
 const half=y=>{for(let i=1;i<T.levels.length;i++){const [y0,h0]=T.levels[i-1],[y1,h1]=T.levels[i];if(y>=y0&&y<=y1)return h0+(h1-h0)*(y1>y0?(y-y0)/(y1-y0):0);}return 0;};
 for(const y of T.rings)out.push(frustum(y-.25,half(y-.01)+T.out+.18,y+.25,half(y-.01)+T.out+.18,C.gilt)); // a gilt band under each stage's top
 for(const y of T.crowns){const h=half(y)+T.out*.6;out.push(paint(new THREE.TorusGeometry(h+.22,.13,5,12).rotateX(Math.PI/2).translate(cx,y,cz),C.gilt));} // the three crowns
 const tip=T.levels.at(-1)[0];out.push(paint(new THREE.SphereGeometry(.3,8,6).translate(cx,tip+.35,cz),C.gilt));
 return out;}

// groundAt(x,z); pavement and parks: the pack's. -> {group, obstacles, count}
export function createChristiansborg(groundAt,{pavement=null,parks=null,roads=null,settle=true}={},S=SLOTSPLADS,R=RIDEBANE,T=TOWER){
 const group=new THREE.Group();group.name='Christiansborg';const obstacles=[],B=S.boulders,places=boulderPlaces(pavement,S,roads),stones=[];
 places.forEach(([x,z],i)=>{const g=groundAt(x,z)||0,r=B.r[0]+(B.r[1]-B.r[0])*hash(x,z),h=B.high*(.85+.3*hash(x,z,1)); // a big rounded boulder, longer than high, a third of it in the ground
  stones.push(paint(new THREE.SphereGeometry(1,9,6).scale(r*(1.05+.2*hash(x,z,2)),h,r*(.8+.14*hash(x,z,3))).rotateY(hash(x,z,4)*Math.PI).translate(x,g+h*.45,z),B.colour[i%B.colour.length]));
  obstacles.push({id:'slotsplads-boulder-'+i,kind:'boulder',name:'A boulder on Christiansborg Slotsplads',rings:[[[x-r*.8,z-r*.8],[x+r*.8,z-r*.8],[x+r*.8,z+r*.8],[x-r*.8,z+r*.8]]],bbox:[x-r*.8,z-r*.8,x+r*.8,z+r*.8],height:h});});
 if(stones.length){const m=new THREE.Mesh(mergeGeometries(stones),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95}));m.name='Christiansborg: the boulders on Slotspladsen';m.castShadow=true;m.receiveShadow=true;group.add(m);}
 const grounds=ridingGround(parks,R);
 if(grounds.length){const sheets=grounds.map(rings=>{const shape=new THREE.Shape(rings[0].map(([x,z])=>new THREE.Vector2(x,-z)));for(const ring of rings.slice(1))shape.holes.push(new THREE.Path(ring.map(([x,z])=>new THREE.Vector2(x,-z))));const p=new THREE.ShapeGeometry(shape).toNonIndexed();p.rotateX(-Math.PI/2);p.translate(0,R.lift,0);p.deleteAttribute('uv');return p;}); // flat sheets, then settled on the ground point by point
  const m=new THREE.Mesh(mergeGeometries(sheets),new THREE.MeshStandardMaterial({color:R.colour,roughness:1,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.name='Christiansborg: the riding ground\'s gravel';m.receiveShadow=true;
  const g=new THREE.Group();g.name='Christiansborg: the riding ground';g.add(m);if(settle)settleObject(g,{maxEdge:4,tolerance:.03});group.add(g);}
 {const m=new THREE.Mesh(mergeGeometries(spireShell(T)),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.35,side:THREE.DoubleSide}));m.name='Christiansborg: the spire\'s copper';m.castShadow=true;group.add(m);}
 return {group,obstacles,count:{boulders:places.length,grounds:grounds.length,spire:T.levels.length-1}};}
