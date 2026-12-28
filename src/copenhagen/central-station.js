import * as THREE from 'three';
import {facadeGrain} from '../facade-grain.js';
// The Central Station's north front (docs/places/hovedbanegaarden.md). The city model has the house and its roofs; its fronts are
// guessed (house-colours.json `front` gives them their two floors and round-headed windows). Seen in the street view from the
// forecourt's east end (Apr 2025) and a visitor's photo sphere (Oct 2018): over the porch the middle pavilion's wall holds one
// large half-round window with upright bars, in a pale stone arch, and under it a dark band (the station's display); on the
// forecourt's paved island a small dark green kiosk.
//
// Drawn here: that wall as a plate of the house's own brick over the guessed windows, the window, the band; the kiosk (solid).
// The plate's place is the model's own wall, found with rays in the dev build: heights are the model's (the world's).
export const STATION={
 id:'osm-way-91260821',
 pavilion:{at:[-733.94,771.21],along:[.853,-.521],out:[-.521,-.853],half:8.55,y:[9.5,19.25],proud:.3 /* over the guessed windows' sills and hoods (0.2 m left their ends showing beside the plate); the corner turrets stand 0.33 m out */,wall:'#94493a',
  course:[12.55,.26] /* a stone course: its foot, its height */,display:{half:4.3,y:[10.45,11.85]},
  lunette:{spring:13.3,r:4.45,ring:.5,foot:.75,bars:8}},
 kiosk:{at:[-716.2,738.6],yaw:.55,size:[2.4,2.4,2.55],eaves:.16},
 colour:{stone:'#d2c8b4',glass:'#1d2830',bar:'#cfc6b2',display:'#18191c',kiosk:'#36473f',roof:'#232a2d',panel:'#cbc5b4'}
};
export function createCentralStation(buildings,groundAt,S=STATION){
 if(!(buildings||[]).some(q=>q.id===S.id))return null;
 const group=new THREE.Group();group.name='Central Station';const lists=new Map(),get=k=>lists.get(k)||lists.set(k,[]).get(k),obstacles=[],count={windows:0,kiosks:0},C=S.colour;
 const tri=(k,a,b,c)=>get(k).push(...a,...b,...c),quad=(k,a,b,c,d)=>{tri(k,a,b,c);tri(k,a,c,d);};
 // the pavilion's wall: [along, up, out of the wall]
 {const V=S.pavilion,[ax,az]=V.at,[ux,uz]=V.along,[nx,nz]=V.out,P=(s,y,o)=>[ax+ux*s+nx*o,y,az+uz*s+nz*o],[y0,y1]=V.y,h=V.half,o=V.proud,box=(k,s0,ya,s1,yb,d)=>quad(k,P(s0,ya,d),P(s1,ya,d),P(s1,yb,d),P(s0,yb,d));
  box('brick',-h,y0,h,y1,o);for(const e of [-1,1])quad('brick',P(e*h,y0,o),P(e*h,y0,0),P(e*h,y1,0),P(e*h,y1,o));quad('brick',P(-h,y1,o),P(h,y1,o),P(h,y1,0),P(-h,y1,0));
  box('stone',-h,V.course[0],h,V.course[0]+V.course[1],o+.05);
  {const D=V.display;box('stone',-D.half-.14,D.y[0]-.14,D.half+.14,D.y[1]+.14,o+.03);box('display',-D.half,D.y[0],D.half,D.y[1],o+.06);}
  const L=V.lunette,arc=(r,seg=20)=>{const pts=[[-r,L.spring-L.foot],[r,L.spring-L.foot]];for(let j=0;j<=seg;j++){const t=j/seg*Math.PI;pts.push([r*Math.cos(t),L.spring+r*Math.sin(t)]);}return pts;},fan=(k,pts,d)=>{const c=P(0,L.spring,d);for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[(i+1)%pts.length];tri(k,c,P(p[0],p[1],d),P(q[0],q[1],d));}};
  fan('stone',arc(L.r+L.ring),o+.04);fan('glass',arc(L.r),o+.08);count.windows++;
  for(let i=1;i<L.bars;i++){const s=-L.r+2*L.r*i/L.bars,top=L.spring+Math.sqrt(Math.max(0,L.r*L.r-s*s));box('bar',s-.07,L.spring-L.foot,s+.07,top,o+.11);} // upright bars
  box('bar',-L.r,L.spring-.08,L.r,L.spring+.08,o+.11);box('stone',-L.r-L.ring,L.spring-L.foot-.22,L.r+L.ring,L.spring-L.foot,o+.1);} // a transom at the springing, a sill
 // the kiosk on the forecourt's island
 {const K=S.kiosk,[x,z]=K.at,[w,d,hh]=K.size,g=(groundAt(x,z)||0)-.05,ux=Math.cos(K.yaw),uz=Math.sin(K.yaw),vx=-uz,vz=ux,Q=(s,t,y)=>[x+ux*s+vx*t,g+y,z+uz*s+vz*t],c=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
  for(let i=0;i<4;i++){const p=c[i],q=c[(i+1)%4];quad('kiosk',Q(p[0],p[1],0),Q(q[0],q[1],0),Q(q[0],q[1],hh),Q(p[0],p[1],hh));
   const m=[(p[0]+q[0])/2,(p[1]+q[1])/2],l=Math.hypot(m[0],m[1])||1,out=[m[0]/l*.02,m[1]/l*.02],a=[p[0]+(q[0]-p[0])*.14+out[0],p[1]+(q[1]-p[1])*.14+out[1]],b=[p[0]+(q[0]-p[0])*.86+out[0],p[1]+(q[1]-p[1])*.86+out[1]];
   quad('panel',Q(a[0],a[1],hh-.5),Q(b[0],b[1],hh-.5),Q(b[0],b[1],hh-.12),Q(a[0],a[1],hh-.12)); // a plain pale band under the eaves (its name stands there; not lettered here)
   if(i%2===0)quad('panel',Q(a[0],a[1],.75),Q(b[0],b[1],.75),Q(b[0],b[1],1.9),Q(a[0],a[1],1.9));} // a poster board on two sides
  const e=K.eaves,r=[[-w/2-e,-d/2-e],[w/2+e,-d/2-e],[w/2+e,d/2+e],[-w/2-e,d/2+e]];quad('roof',Q(r[0][0],r[0][1],hh+.12),Q(r[1][0],r[1][1],hh+.12),Q(r[2][0],r[2][1],hh+.12),Q(r[3][0],r[3][1],hh+.12));
  for(let i=0;i<4;i++){const p=r[i],q=r[(i+1)%4];quad('roof',Q(p[0],p[1],hh),Q(q[0],q[1],hh),Q(q[0],q[1],hh+.12),Q(p[0],p[1],hh+.12));}
  const ring=c.map(([s,t])=>{const p=Q(s,t,0);return [p[0],p[2]];}),xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);obstacles.push({id:'central-station-kiosk',kind:'monument',name:'kiosk',rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:hh});count.kiosks++;}
 const flat=(color,rough=.9)=>new THREE.MeshStandardMaterial({color,roughness:rough,side:THREE.DoubleSide}),brick=flat(S.pavilion.wall);facadeGrain(brick);
 const mats={brick,stone:flat(C.stone),glass:new THREE.MeshStandardMaterial({color:C.glass,roughness:.25,metalness:.2,side:THREE.DoubleSide}),bar:flat(C.bar),display:new THREE.MeshBasicMaterial({color:C.display,side:THREE.DoubleSide}),kiosk:flat(C.kiosk,.8),roof:flat(C.roof,.8),panel:flat(C.panel)};
 for(const [k,list] of lists){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(list,3));geo.computeVertexNormals();const m=new THREE.Mesh(geo,mats[k]);m.name='Central Station '+k;m.receiveShadow=k!=='display';m.castShadow=k==='kiosk'||k==='roof';group.add(m);}
 return {group,obstacles,count};
}
