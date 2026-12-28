import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Stalls under Regensen's arches, opposite the Round Tower. Daniel, 28 Dec 2026: "the hotdog stand was ok there. But there
// are other stands as well in the arches". Seen in a visitor's panorama of Nov 2023 from before the tower's door: a roasted-
// almonds cart with a parasol out before one arch, a table stall inside the next, strings of small lights. What each sells
// is made up, and nothing is lettered. A stall stands in the middle of a bay, between two piers; the bays between are left
// open to walk through. bay: counted from the walk's first pier; out: metres from the piers' line toward the street
// (minus: in under the building); kind: what stands there.
export const ARCADE_STALLS=[
 {bay:1,out:1.25,kind:'almonds'},
 {bay:3,out:-1.0,kind:'scarves'},
 {bay:5,out:-1.05,kind:'prints'},
 {bay:7,out:-.9,kind:'knits'}];
export const STALL={table:[2,.8,.84],lights:{every:.45,drop:.5,r:.045},seller:.85,buyer:1.15};

const paint=(g,hex)=>{const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);const c=new THREE.Color(hex),a=new Float32Array(n.attributes.position.count*3);for(let i=0;i<a.length;i+=3)a.set([c.r,c.g,c.b],i);n.setAttribute('color',new THREE.BufferAttribute(a,3));return n;};
const box=(w,h,d,x,y,z,hex,ry=0,rx=0)=>{const g=new THREE.BoxGeometry(w,h,d);if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);return paint(g.translate(x,y,z),hex);};
const cyl=(r0,r1,h,x,y,z,hex,seg=10,rz=0)=>{const g=new THREE.CylinderGeometry(r0,r1,h,seg);if(rz)g.rotateZ(rz);return paint(g.translate(x,y,z),hex);};
const GOODS=['#c8402f','#e9b93a','#3f8f58','#4a78b5','#e07c3a','#8a5fb5','#f0ead6','#2f6f73'];
// One stall about its own middle: x along the walk, the street toward -z, the seller's side toward +z. -> {parts, lights:[[x,y,z]...], half:[x,z]}
const table=(top,skirt)=>{const [w,d,h]=STALL.table;return [box(w,.05,d,0,h,0,top),box(w,.62,.02,0,h-.33,-d/2,skirt),...[-1,1].flatMap(e=>[box(.05,h,.05,e*(w/2-.08),h/2,d/2-.08,'#3a3d40'),box(.05,h,.05,e*(w/2-.08),h/2,-d/2+.08,'#3a3d40')])];};
const frame=(w,h,z,hex='#3a3d40')=>[box(.05,h,.05,-w/2,h/2,z,hex),box(.05,h,.05,w/2,h/2,z,hex),box(w+.05,.05,.05,0,h,z,hex)];
const string=(w,y,z,lights)=>{for(let x=-w/2;x<=w/2+1e-6;x+=STALL.lights.every)lights.push([x,y-.06-.05*Math.sin((x+w/2)/w*Math.PI),z]);};
export const STALL_KINDS={
 // a red cart on two wheels: a copper pan under a glass screen, paper cones in a rack, a striped parasol over it
 almonds(){const p=[box(1.5,.7,.8,0,.75,0,'#a8322a'),box(1.56,.06,.86,0,1.12,0,'#e9e3d4'),box(1.5,.08,.02,0,.75,-.41,'#e9e3d4'),box(1.5,.08,.02,0,.52,-.41,'#e9e3d4'),cyl(.3,.3,.12,-.32,1.2,0,'#b87333',14),cyl(.26,.26,.03,-.32,1.25,0,'#6b3f22',12),box(1.5,.42,.02,0,1.37,-.38,'#cfe0e2'),box(.5,.05,.3,.42,1.17,0,'#6f5a3c')];
  for(const e of [-1,1])p.push(cyl(.33,.33,.07,e*.82,.33,.05,'#2b2d2f',14,Math.PI/2),cyl(.07,.07,.09,e*.82,.33,.05,'#b9bdc0',8,Math.PI/2));
  for(let i=0;i<5;i++)p.push(paint(new THREE.ConeGeometry(.045,.2,6).rotateX(Math.PI).translate(.24+i*.09,1.29,(i%2?.06:-.06)),i%2?'#f0ead6':'#e0c9a0'));
  p.push(box(.06,.4,.06,.62,.2,.3,'#3a3d40'),cyl(.03,.03,2.5,.62,1.25,.3,'#d9d6cc',6));const cone=new THREE.ConeGeometry(1.35,.5,8,1,true).translate(.62,2.6,.3),n=cone.toNonIndexed();cone.dispose();for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);
  {const a=new Float32Array(n.attributes.position.count*3),red=new THREE.Color('#b8352b'),white=new THREE.Color('#efe9da');for(let i=0;i<n.attributes.position.count;i++){const c=Math.floor(i/6)%2?red:white;a.set([c.r,c.g,c.b],i*3);}n.setAttribute('color',new THREE.BufferAttribute(a,3));p.push(n);}
  return {parts:p,lights:[],half:[.95,.5]};},
 // a table under a dark cloth with trays of small bright things, and a rail of scarves behind it
 scarves(){const [w,d,h]=STALL.table,p=[...table('#2e3338','#262a2e'),...frame(w,2.05,d/2+.12)],lights=[];
  for(let i=0;i<3;i++){const x=-.62+i*.62;p.push(box(.5,.03,.5,x,h+.04,-.05,'#e8e2d2'));for(let k=0;k<12;k++)p.push(box(.05,.025,.05,x-.18+(k%4)*.12,h+.065,-.2+Math.floor(k/4)*.14,['#d9b44a','#3aa6a0','#c84a3a','#e8e2d2','#7a5fb0'][(k+i*2)%5]));}
  for(let i=0;i<8;i++)p.push(box(.2,1.05-(i%3)*.12,.03,-w/2+.18+i*.235,2.02-(1.05-(i%3)*.12)/2,d/2+.12+(i%2?.03:-.03),GOODS[(i*3+1)%GOODS.length]));string(w,2.12,d/2+.12,lights);
  return {parts:p,lights,half:[w/2+.05,d/2+.2]};},
 // two leaning boards of framed prints and a box of loose sheets on a low table
 prints(){const p=[],lights=[];for(const e of [-1,1]){const x=e*.62;p.push(box(1.1,1.5,.04,x,1.02,.34,'#d8d2c2',0,.2),box(.04,1.55,.04,x-.5,.78,.62,'#3a3d40',0,-.22),box(.04,1.55,.04,x+.5,.78,.62,'#3a3d40',0,-.22)); // the board leans back from the street on two props
   for(let r=0;r<3;r++)for(let c=0;c<3;c++){const fx=x-.34+c*.34,fy=.52+r*.46,fz=.34+(fy-1.02)*.203;p.push(box(.28,.36,.02,fx,fy,fz-.03,'#f2eee4',0,.2),box(.2,.26,.022,fx,fy,fz-.04,GOODS[(r*3+c+(e>0?4:0))%GOODS.length],0,.2));}}
  p.push(box(1,.05,.5,0,.5,-.25,'#8a6a4a'),...[-1,1].flatMap(e=>[box(.04,.5,.04,e*.44,.25,-.05,'#3a3d40'),box(.04,.5,.04,e*.44,.25,-.45,'#3a3d40')]),box(.7,.22,.36,0,.64,-.25,'#6f5a3c'));for(let i=0;i<7;i++)p.push(box(.6,.2,.012,0,.7,-.4+i*.045,i%2?'#f2eee4':GOODS[i%GOODS.length],0,-.12));
  string(2.3,1.95,.5,lights);p.push(...frame(2.3,1.98,.5));return {parts:p,lights,half:[1.2,.75]};},
 // a wooden table of caps, mittens and folded jumpers, a few more caps on pegs behind
 knits(){const [w,d,h]=STALL.table,p=[...table('#8a6a4a','#7a2a20'),...frame(w,2,d/2+.1)],lights=[];
  for(let i=0;i<10;i++){const g=new THREE.SphereGeometry(.1,7,4,0,6.2832,0,1.6).translate(-w/2+.2+(i%5)*.4,h+.03,-.2+Math.floor(i/5)*.22);p.push(paint(g,GOODS[(i*3)%GOODS.length]));}
  for(let i=0;i<4;i++)for(let k=0;k<3;k++)p.push(box(.32,.07,.26,-w/2+.3+i*.47,h+.06+k*.07,.22,GOODS[(i+k*2+2)%GOODS.length]));
  for(let i=0;i<6;i++){const g=new THREE.SphereGeometry(.1,7,4,0,6.2832,0,1.6).translate(-w/2+.25+i*.3,1.62,d/2+.06);p.push(paint(g,GOODS[(i*5+1)%GOODS.length]));p.push(box(.03,.03,.1,-w/2+.25+i*.3,1.6,d/2+.08,'#3a3d40'));}
  p.push(box(w,.04,.04,0,1.58,d/2+.1,'#3a3d40'));string(w,2.07,d/2+.1,lights);return {parts:p,lights,half:[w/2+.05,d/2+.18]};}};

// arcades: shops.json's (the walk in the house's own brick is Regensen's); groundAt(x,z).
// -> {group, obstacles, people (records for createInstancedPeople), count}
export function createArcadeStalls(arcades,groundAt,list=ARCADE_STALLS){
 const group=new THREE.Group();group.name='Stalls under the arches';const a=(arcades||[]).find(q=>q.look==='brick'),obstacles=[],people=[],count={stalls:0,lights:0};if(!a)return {group,obstacles,people,count};
 const [ax,az]=a.a,[bx,bz]=a.b,len=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/len,uz=(bz-az)/len,[ox,oz]=a.out,bays=Math.max(2,Math.round(len/(a.every||5.4))),g=(x,z)=>groundAt(x,z)||0;
 const solid=[],glow=[],X=new THREE.Vector3(ux,0,uz),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(-ox,0,-oz),facing=(fx,fz)=>Math.atan2(-fx,-fz);
 for(const [i,s] of list.entries()){const make=STALL_KINDS[s.kind];if(!make||s.bay<0||s.bay>=bays)continue;const t=len*(s.bay+.5)/bays,x=ax+ux*t+ox*s.out,z=az+uz*t+oz*s.out,y=g(x,z),m=new THREE.Matrix4().makeBasis(X,Y,Z).setPosition(x,y,z),k=make();
  for(const p of k.parts)solid.push(p.applyMatrix4(m));for(const [lx,ly,lz] of k.lights){glow.push(new THREE.OctahedronGeometry(STALL.lights.r).translate(lx,ly,lz).applyMatrix4(m));count.lights++;}
  const [hx,hz]=k.half,ring=[[-hx,-hz],[hx,-hz],[hx,hz],[-hx,hz]].map(([s2,o])=>[x+ux*s2-ox*o,z+uz*s2-oz*o]),xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);
  obstacles.push({id:`arcade-stall-${i}`,kind:'stand',name:'a stall under the arches',rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:1.1});
  people.push({x:x-ox*(hz+STALL.seller-.45),z:z-oz*(hz+STALL.seller-.45),heading:facing(ox,oz),walking:false,stall:s.kind}); // the seller behind it, looking out at the street
  if(i%2===0)people.push({x:x+ux*.45+ox*(hz+STALL.buyer-.5),z:z+uz*.45+oz*(hz+STALL.buyer-.5),heading:facing(-ox,-oz),walking:false,stall:s.kind}); // and at every other one somebody looking at the goods
  count.stalls++;}
 if(solid.length){const mesh=new THREE.Mesh(mergeGeometries(solid),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,side:THREE.DoubleSide}));mesh.name='Stalls under the arches: stalls';mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);solid.forEach(q=>q.dispose());}
 if(glow.length){const mesh=new THREE.Mesh(mergeGeometries(glow.map(q=>{const n=q.index?q.toNonIndexed():q;for(const k of Object.keys(n.attributes))if(k!=='position')n.deleteAttribute(k);return n;})),new THREE.MeshBasicMaterial({color:'#ffd98a'}));mesh.name='Stalls under the arches: lights';group.add(mesh);}
 return {group,obstacles,people,count};
}
