import * as THREE from 'three';

// Shops in house fronts (public/cities/copenhagen/shops.json, scripts/shops.mjs): where a real shop is, under a
// made-up name. Daniel, 25 Dec 2026, at Nørreport: "also the shops there, like in real life... mcdonalds, 365. Just
// change the names. And we can have people going inside, eating, doing groceries".
//
// The houses' walls are the city model's and stay shut, so a shop is laid on its front: a band with its name, a
// doorway, and windows that show a lit room (a picture drawn here: shelves, a counter, tables, people). What is real
// geometry stands outside: a grocer's stands of fruit under an awning, café tables, baskets by a door, a sign on a
// bracket, and people at them. Walkers go in at the door and come out again (main.js shopSpurs; mobility.js lets a
// way marked `shop` pass the wall, which hides them while they are in).
export const SHOP={out:.07,sill:.5,head:2.6,band:[2.72,3.38],door:{w:1.5,h:2.3},pane:2.4,inside:2.2,outside:1.4,
 looks:{grocer:{band:'#d96b1f',ink:'#fff7e8',awning:'#e2e0d8'},tea:{band:'#2c8f86',ink:'#fdf6e3',awning:'#2c8f86'},burger:{band:'#243b2e',ink:'#f2e9d0'},market:{band:'#b5262b',ink:'#fff4dc'},juice:{band:'#e7a3ba',ink:'#2a1c22'},gadgets:{band:'#e9e7e1',ink:'#2b2b2b'},cafe:{band:'#3b2a22',ink:'#f3e6c8',awning:'#efe7d2'}}};
// seated on a café chair: the cycling pose with a chair for a saddle (as the café guests, main.js)
const SEAT={hipY:.5,hipZ:.04,crank:0,crankR:0,crankY:0,crankZ:-.4,barX:.2,barY:.79,barZ:-.34,seated:true,lean:.1};

// The lit room behind a shop window, drawn flat: by kind. Nothing here is any real shop's.
function room(kind){
 if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d'),W=c.width,H=c.height;
 const grad=g.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#f6e7c4');grad.addColorStop(1,'#caa873');g.fillStyle=grad;g.fillRect(0,0,W,H);g.fillStyle='#8c7350';g.fillRect(0,H*.82,W,H*.18); // warm wall, floor
 for(let i=0;i<5;i++){g.fillStyle='#fffbe6';g.beginPath();g.arc(50+i*103,22,9,0,7);g.fill();g.fillStyle='rgba(255,246,200,.35)';g.beginPath();g.moveTo(50+i*103,24);g.lineTo(20+i*103,H*.5);g.lineTo(80+i*103,H*.5);g.fill();} // lamps
 const goods=['#c8402f','#e9b93a','#3f8f58','#4a78b5','#e07c3a','#f0ead6'],person=(x,y,h,col)=>{g.fillStyle=col;g.beginPath();g.arc(x,y-h,h*.14,0,7);g.fill();g.fillRect(x-h*.16,y-h*.84,h*.32,h*.5);g.fillRect(x-h*.13,y-h*.36,h*.11,h*.36);g.fillRect(x+h*.02,y-h*.36,h*.11,h*.36);};
 if(kind==='grocer'||kind==='market'){for(let r=0;r<(kind==='market'?4:3);r++){const y=58+r*44;g.fillStyle='#6f5a3c';g.fillRect(24,y+30,W-48,6);for(let i=0;i<22;i++){g.fillStyle=goods[(i*7+r*3)%goods.length];g.fillRect(30+i*21,y+4+((i*5+r)%3)*3,17,26-((i*5+r)%3)*3);}}
  person(150,H*.93,118,'#3d4a5c');person(330,H*.93,110,'#7a3b38');if(kind==='market'){g.fillStyle='#d8d4c8';g.fillRect(400,H*.62,70,H*.22);person(440,H*.93,112,'#2f5d46');}}
 else if(kind==='gadgets'){g.fillStyle='#f3f1ec';g.fillRect(0,0,W,H*.82);for(let i=0;i<3;i++){const x=40+i*160;g.fillStyle='#d9c9a8';g.fillRect(x,H*.62,120,10);g.fillRect(x+8,H*.62,8,H*.22);g.fillRect(x+104,H*.62,8,H*.22);for(let k=0;k<4;k++){g.fillStyle='#22262b';g.fillRect(x+8+k*28,H*.62-22-(k%2)*8,20,22+(k%2)*8);g.fillStyle=['#6fb3e0','#e9b93a','#c8402f','#3f8f58'][(i+k)%4];g.fillRect(x+10+k*28,H*.62-20-(k%2)*8,16,14+(k%2)*8);}}
  for(let i=0;i<9;i++){g.fillStyle='#22262b';g.fillRect(30+i*52,46,34,22);}person(120,H*.93,104,'#2b2f36');person(400,H*.93,110,'#8a6a45');}
 else{g.fillStyle='#5b4632';g.fillRect(0,H*.56,W*.42,H*.28);g.fillStyle='#2b2520';g.fillRect(0,40,W*.42,62); // a counter, the menu over it
  for(let i=0;i<4;i++){g.fillStyle=goods[(i*2+1)%goods.length];g.fillRect(12+i*52,50,40,16);g.fillStyle='#f0ead6';g.fillRect(12+i*52,72,40,5);g.fillRect(12+i*52,82,28,5);}
  person(90,H*.72,96,'#1f2b33');for(let i=0;i<(kind==='burger'||kind==='cafe'?3:2);i++){const x=270+i*82;g.fillStyle='#7b6248';g.fillRect(x-26,H*.7,52,6);g.fillRect(x-3,H*.7,6,H*.16);person(x-22,H*.9,82,goods[(i+3)%6]);person(x+22,H*.9,80,'#3d4a5c');}}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function board(text,bg,fg){
 if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=512;c.height=64;const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);g.fillStyle=fg;g.textBaseline='middle';g.textAlign='center';g.font='700 44px Georgia,"Times New Roman",serif';g.fillText(text,c.width/2,c.height/2+2);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}
const flat=(color,roughness=.8)=>new THREE.MeshStandardMaterial({color,roughness,side:THREE.DoubleSide});

// file: shops.json; groundAt(x,z). -> {group, people (records for createInstancedPeople), doors ({out,in,wall:true}), obstacles}
export function createShops(file,groundAt){
 const group=new THREE.Group();group.name='Shops in house fronts';const people=[],doors=[],obstacles=[],lists=new Map(),get=k=>lists.get(k)||lists.set(k,[]).get(k),pictures=[];
 const quad=(k,a,b,c,d)=>get(k).push(...a,...b,...c,...a,...c,...d);
 for(const [n,s] of (file?.shops||[]).entries()){const L=SHOP,look=L.looks[s.kind]||L.looks.grocer,[ax,az]=s.a,[bx,bz]=s.b,len=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/len,uz=(bz-az)/len,[ox,oz]=s.out,g=groundAt((ax+bx)/2+ox,(az+bz)/2+oz)||0;
  const at=(t,o,y)=>[ax+ux*t+ox*o,g+y,az+uz*t+oz*o],dt=Math.max(L.door.w/2+.3,Math.min(len-L.door.w/2-.3,len*s.door));
  const box=(k,t0,t1,o0,o1,y0,y1)=>{quad(k,at(t0,o0,y1),at(t1,o0,y1),at(t1,o1,y1),at(t0,o1,y1));for(const [[ta,oa],[tb,ob]] of [[[t0,o0],[t1,o0]],[[t1,o0],[t1,o1]],[[t1,o1],[t0,o1]],[[t0,o1],[t0,o0]]])quad(k,at(ta,oa,y0),at(tb,ob,y0),at(tb,ob,y1),at(ta,oa,y1));};
  const facing=(fx,fz)=>Math.atan2(-fx,-fz),person=(t,o,fx,fz,more)=>{const q=at(t,o,0);people.push({x:q[0],z:q[2],heading:facing(fx,fz),walking:false,...more});};
  const solid=(t0,t1,o0,o1,h,part)=>{const ring=[at(t0,o0,0),at(t1,o0,0),at(t1,o1,0),at(t0,o1,0)].map(q=>[q[0],q[2]]),xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);obstacles.push({id:`shop-${n}-${obstacles.length}`,kind:'shop',part,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:h});};
  // the band with the name, the plinth, the doorway, the windows either side of it
  quad('band:'+look.band,at(0,L.out,L.band[0]),at(len,L.out,L.band[0]),at(len,L.out,L.band[1]),at(0,L.out,L.band[1]));box('frame',0,len,0,L.out,0,L.sill);
  const name={text:s.name,bg:look.band,fg:look.ink,p:at(len/2,L.out+.02,(L.band[0]+L.band[1])/2),w:Math.min(len*.8,s.name.length*.42+.6),h:(L.band[1]-L.band[0])*.72,yaw:Math.atan2(ox,oz)};pictures.push(name);
  quad('dark',at(dt-L.door.w/2,L.out*.5,0),at(dt+L.door.w/2,L.out*.5,0),at(dt+L.door.w/2,L.out*.5,L.door.h),at(dt-L.door.w/2,L.out*.5,L.door.h));quad('light',at(dt-L.door.w/2,L.out,L.door.h),at(dt+L.door.w/2,L.out,L.door.h),at(dt+L.door.w/2,L.out,L.head),at(dt-L.door.w/2,L.out,L.head));
  for(const e of [-1,1])box('frame',dt+e*L.door.w/2-.04,dt+e*L.door.w/2+.04,0,L.out+.03,0,L.head);
  for(const [t0,t1] of [[.15,dt-L.door.w/2-.12],[dt+L.door.w/2+.12,len-.15]]){const span=t1-t0;if(span<.8)continue;const m=Math.max(1,Math.round(span/L.pane));for(let i=0;i<m;i++){const p0=t0+span*i/m+.05,p1=t0+span*(i+1)/m-.05;pictures.push({room:s.kind,quad:[at(p0,L.out,L.sill),at(p1,L.out,L.sill),at(p1,L.out,L.head),at(p0,L.out,L.head)],u:[i/m,(i+1)/m]});box('frame',p1,p1+.1,0,L.out+.02,L.sill,L.head);}box('frame',t0-.05,t0+.05,0,L.out+.02,L.sill,L.head);}
  box('frame',0,len,0,L.out+.02,L.head,L.band[0]);
  doors.push({out:[+(ax+ux*dt+ox*L.outside).toFixed(2),+(az+uz*dt+oz*L.outside).toFixed(2)],in:[+(ax+ux*dt-ox*L.inside).toFixed(2),+(az+uz*dt-oz*L.inside).toFixed(2)],wall:true});
  // what stands outside
  const free=dt>len/2?[.4,dt-L.door.w/2-.5]:[dt+L.door.w/2+.5,len-.4]; // the longer side of the door
  if(s.kind==='grocer'){quad('awning:'+look.awning,at(free[0]-.2,L.out,2.68),at(free[1]+.2,L.out,2.68),at(free[1]+.2,1.75,2.28),at(free[0]-.2,1.75,2.28));
   const m=Math.max(1,Math.floor((free[1]-free[0])/1.45));for(let i=0;i<m;i++){const t0=free[0]+(free[1]-free[0])*i/m+.1,t1=t0+1.25;box('crate',t0,t1,.25,1.2,0,.72);for(let k=0;k<3;k++)quad(['goodsA','goodsB','goodsC','goodsD'][(i+k)%4],at(t0+.05+k*.4,.3,.74+k*.0),at(t0+.4+k*.4,.3,.74),at(t0+.4+k*.4,1.15,.86),at(t0+.05+k*.4,1.15,.86));solid(t0,t1,.25,1.2,.9,'stand');}
   person(free[0]+.9,1.75,-ox,-oz,{pose:'browse'});if(m>2)person(free[0]+(free[1]-free[0])*.62,1.8,-ox,-oz,{pose:'browse'});person(free[1]-.4,1.55,-ux,-uz,{pose:'chat',staff:true,talkable:true});}
  else if(s.kind==='tea'||s.kind==='burger'||s.kind==='cafe'){const m=s.kind==='tea'?Math.min(2,Math.max(1,Math.floor((free[1]-free[0])/1.6))):Math.max(1,Math.min(s.kind==='cafe'?4:3,Math.floor((free[1]-free[0])/2.2)));
   if(s.kind==='cafe'){const bays=Math.max(2,Math.round(len/4.2));for(let i=0;i<bays;i++){const t0=len*i/bays+.35,t1=len*(i+1)/bays-.35;quad('awning:'+look.awning,at(t0,L.out,2.7),at(t1,L.out,2.7),at(t1,1.35,2.3),at(t0,1.35,2.3));}}
   for(let i=0;i<m;i++){const t=free[0]+(free[1]-free[0])*(i+.5)/m,o=1.25,c=at(t,o,0);const ring=[];for(let k=0;k<10;k++){const a=k/10*Math.PI*2;ring.push([c[0]+Math.cos(a)*.34,c[2]+Math.sin(a)*.34]);}
    for(let k=0;k<10;k++){const p=ring[k],q=ring[(k+1)%10];get('wood').push(c[0],g+.74,c[2],p[0],g+.74,p[1],q[0],g+.74,q[1]);}box('steel',t-.03,t+.03,o-.03,o+.03,0,.73);solid(t-.34,t+.34,o-.34,o+.34,.75,'table');
    for(const e of [-1,1]){box('frame',t+e*.62-.2,t+e*.62+.2,o-.2,o+.2,.42,.46);if((i+e)%2!==0||s.kind!=='tea'){const q=at(t+e*.62,o,0);people.push({x:q[0],z:q[2],heading:facing(-e*ux,-e*uz),pose:'cycle',bike:SEAT,seated:true,walking:false,talkable:true});}}}
   if(s.kind==='burger'){box('band:'+look.band,len-.55,len-.45,L.out,.85,3.5,4.2);pictures.push({text:s.name,bg:look.band,fg:look.ink,p:at(len-.44,.48,3.85),w:.72,h:.5,yaw:Math.atan2(ux,uz),both:at(len-.56,.48,3.85)});}}
  else if(s.kind==='juice'){const t=free[0]+1.1;box('wood',t-.8,t+.8,.25,.65,.4,.46);for(const e of [-.7,.7])box('frame',t+e-.04,t+e+.04,.3,.6,0,.4);solid(t-.8,t+.8,.25,.65,.46,'bench');const q=at(t+.3,.5,0);people.push({x:q[0],z:q[2],heading:facing(ox,oz),pose:'cycle',bike:SEAT,seated:true,walking:false,talkable:true});person(t-1.6,1.2,ux,uz,{pose:'phone'});}
  else if(s.kind==='market'){for(const e of [-1,1]){const t=dt+e*(L.door.w/2+.9);box('crate',t-.35,t+.35,.2,.75,0,.9);quad('goodsC',at(t-.3,.25,.92),at(t+.3,.25,.92),at(t+.3,.7,.92),at(t-.3,.7,.92));solid(t-.35,t+.35,.2,.75,.9,'stand');}person(dt+L.door.w/2+.9,1.3,-ox,-oz,{pose:'browse'});person(dt-2.4,1.5,ux,uz,{pose:'phone'});}
 }
 const mats={frame:flat('#2f3437',.6),dark:new THREE.MeshBasicMaterial({color:'#15110d',side:THREE.DoubleSide}),light:new THREE.MeshBasicMaterial({color:'#ffe9b0',side:THREE.DoubleSide}),crate:flat('#8a6a45'),wood:flat('#8a6a4a'),steel:flat('#b9bdc0',.5),goodsA:flat('#c8402f'),goodsB:flat('#e9b93a'),goodsC:flat('#3f8f58'),goodsD:flat('#e07c3a')};
 for(const [k,list] of lists){if(!list.length)continue;const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(list,3));geometry.computeVertexNormals();const colon=k.indexOf(':'),m=new THREE.Mesh(geometry,colon>0?(k.startsWith('band:')?new THREE.MeshBasicMaterial({color:k.slice(colon+1),side:THREE.DoubleSide}) /* the band is a lit sign: unlit in its own colour, so the name's board does not stand off it */:flat(k.slice(colon+1),.7)):mats[k]);m.name='Shop '+(colon>0?k.slice(0,colon):k);m.castShadow=k!=='dark'&&k!=='light';m.receiveShadow=true;group.add(m);}
 // the pictures: names on the bands, rooms in the windows (one texture a kind, a strip of it for each pane)
 const rooms=new Map(),boards=new Map();
 for(const p of pictures){if(p.text){const key=p.text+p.bg,map=boards.get(key)??boards.set(key,board(p.text,p.bg,p.fg)).get(key);if(!map)continue;for(const [q,turn] of p.both?[[p.p,0],[p.both,Math.PI]]:[[p.p,0]]){const m=new THREE.Mesh(new THREE.PlaneGeometry(p.w,p.h),new THREE.MeshBasicMaterial({map}));m.position.set(...q);m.rotation.y=p.yaw+turn;m.name='Shop name';group.add(m);}continue;}
  const map=rooms.get(p.room)??rooms.set(p.room,room(p.room)).get(p.room);if(!map)continue;const [a,b,c,d]=p.quad,geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute([p.u[0],0,p.u[1],0,p.u[1],1,p.u[0],0,p.u[1],1,p.u[0],1],2));
  const m=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}));m.name='Shop window';group.add(m);}
 return {group,people,doors,obstacles};
}
