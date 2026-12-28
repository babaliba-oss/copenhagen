import * as THREE from 'three';
import {facadeGrain} from '../facade-grain.js';

// Shops in house fronts (public/cities/copenhagen/shops.json, scripts/shops.mjs): where a real shop is, under a
// made-up name. Daniel, 25 Dec 2026, at Nørreport: "also the shops there, like in real life... mcdonalds, 365. Just
// change the names. And we can have people going inside, eating, doing groceries".
//
// The houses' walls are the city model's and stay shut, so a shop is laid on its front: a band with its name, a
// doorway, and windows that show a lit room (a picture drawn here: shelves, a counter, tables, people). What is real
// geometry stands outside: a grocer's stands of fruit under an awning, café tables, baskets by a door, a sign on a
// bracket, and people at them. Walkers go in at the door and come out again (main.js shopSpurs; mobility.js lets a
// way marked `shop` pass the wall, which hides them while they are in).
// A front stands level on sloping ground: its base is the highest ground along it (nothing of the glass or the door
// under the pavement), and its plinth and doorway go down to the lowest (no daylight under it). Measured 25 Dec 2026
// with one height taken a metre in front of the middle: a front's end up to 37 cm in the ground, another 29 cm over it.
// here(t,o): the ground t metres along, o metres out. -> [base, how far below it the plinth goes]
export function baseOf(len,here,y=null){let hi=-Infinity,lo=Infinity;for(const o of [.3,1])for(let i=0;i<=8;i++){const h=here(len*i/8,o);if(h>hi)hi=h;if(h<lo)lo=h;}const base=y??hi;return [base,Math.max(.1,base-lo+.15)];}
export const SHOP={clear:1.7, /* a table's middle from a stair's outline: the table, its chair and room to walk by */stands:.2,low:1.2,out:.07,sill:.5,head:2.6,band:[2.72,3.38],door:{w:1.5,h:2.3},pane:2.4,inside:2.2,outside:1.4,
 looks:{grocer:{band:'#d96b1f',ink:'#fff7e8',awning:'#e2e0d8'},tea:{band:'#2c8f86',ink:'#fdf6e3',awning:'#2c8f86'},burger:{band:'#243b2e',ink:'#f2e9d0'},market:{band:'#b5262b',ink:'#fff4dc'},juice:{band:'#e7a3ba',ink:'#2a1c22'},gadgets:{band:'#e9e7e1',ink:'#2b2b2b'},cafe:{band:'#3b2a22',ink:'#f3e6c8',awning:'#efe7d2'},coffee:{band:'#2f2620',ink:'#efe6d2'},books:{band:'#1d2c4a',ink:'#e8d9b0'},bar:{band:'#26282b',ink:'#efe9da',awning:'#2b2d31'},gate:{band:'#2b2d30',ink:'#f4f1e6'},door:{band:'#2b2d30',ink:'#f4f1e6'}},
 gate:{h:2.7,bar:.14,post:.16,plate:[.9,.5]},housedoor:{w:1.4,h:2.35,frame:.2,light:.55},
 arcade:{column:.75,lamp:.22,lamps:3.2,floor:.02},
 // an arcade of brick (look 'brick': Regensen opposite the Round Tower): piers [along, deep] on granite feet [high, proud], round arches that spring no lower
 // than `spring` and leave `crown` of brick under the ceiling, a grey plinth along the wall set back
 brick:{pier:[1.05,.85],foot:[.55,.06],spring:1.7,crown:.35,seg:12,plinth:.5,wall:'#a8543f'}};
// seated on a café chair: the cycling pose with a chair for a saddle (as the café guests, main.js)
const SEAT={hipY:.5,hipZ:.04,crank:0,crankR:0,crankY:0,crankZ:-.4,barX:.2,barY:.79,barZ:-.34,seated:true,lean:.1};

// The lit room behind a shop window, drawn flat: by kind. Nothing here is any real shop's.
export function room(kind){
 if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d'),W=c.width,H=c.height;
 const grad=g.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#f6e7c4');grad.addColorStop(1,'#caa873');g.fillStyle=grad;g.fillRect(0,0,W,H);g.fillStyle='#8c7350';g.fillRect(0,H*.82,W,H*.18); // warm wall, floor
 for(let i=0;i<5;i++){g.fillStyle='#fffbe6';g.beginPath();g.arc(50+i*103,22,9,0,7);g.fill();g.fillStyle='rgba(255,246,200,.35)';g.beginPath();g.moveTo(50+i*103,24);g.lineTo(20+i*103,H*.5);g.lineTo(80+i*103,H*.5);g.fill();} // lamps
 const goods=['#c8402f','#e9b93a','#3f8f58','#4a78b5','#e07c3a','#f0ead6'],person=(x,y,h,col)=>{g.fillStyle=col;g.beginPath();g.arc(x,y-h,h*.14,0,7);g.fill();g.fillRect(x-h*.16,y-h*.84,h*.32,h*.5);g.fillRect(x-h*.13,y-h*.36,h*.11,h*.36);g.fillRect(x+h*.02,y-h*.36,h*.11,h*.36);};
 if(kind==='flowers'){for(let r=0;r<3;r++){const y=64+r*50;g.fillStyle='#6f5a3c';g.fillRect(24,y+36,W-48,6);for(let i=0;i<14;i++){const x=46+i*32,col=['#d94f7a','#e8b53a','#f1ede4','#c8402f','#8a5fb5','#e58a3a'][(i*5+r*2)%6];g.fillStyle='#4a4f52';g.fillRect(x-9,y+16,18,20);g.fillStyle='#3f7d4a';g.fillRect(x-7,y+2,14,16);g.fillStyle=col;for(const [dx,dy] of [[-7,0],[7,0],[0,-7],[0,3]]){g.beginPath();g.arc(x+dx,y-2+dy,7,0,7);g.fill();}}}person(330,H*.93,112,'#2f5d46');} // a florist's: tiers of buckets with bunches in them
 else if(kind==='grocer'||kind==='market'){for(let r=0;r<(kind==='market'?4:3);r++){const y=58+r*44;g.fillStyle='#6f5a3c';g.fillRect(24,y+30,W-48,6);for(let i=0;i<22;i++){g.fillStyle=goods[(i*7+r*3)%goods.length];g.fillRect(30+i*21,y+4+((i*5+r)%3)*3,17,26-((i*5+r)%3)*3);}}
  person(150,H*.93,118,'#3d4a5c');person(330,H*.93,110,'#7a3b38');if(kind==='market'){g.fillStyle='#d8d4c8';g.fillRect(400,H*.62,70,H*.22);person(440,H*.93,112,'#2f5d46');}}
 else if(kind==='gadgets'){g.fillStyle='#f3f1ec';g.fillRect(0,0,W,H*.82);for(let i=0;i<3;i++){const x=40+i*160;g.fillStyle='#d9c9a8';g.fillRect(x,H*.62,120,10);g.fillRect(x+8,H*.62,8,H*.22);g.fillRect(x+104,H*.62,8,H*.22);for(let k=0;k<4;k++){g.fillStyle='#22262b';g.fillRect(x+8+k*28,H*.62-22-(k%2)*8,20,22+(k%2)*8);g.fillStyle=['#6fb3e0','#e9b93a','#c8402f','#3f8f58'][(i+k)%4];g.fillRect(x+10+k*28,H*.62-20-(k%2)*8,16,14+(k%2)*8);}}
  for(let i=0;i<9;i++){g.fillStyle='#22262b';g.fillRect(30+i*52,46,34,22);}person(120,H*.93,104,'#2b2f36');person(400,H*.93,110,'#8a6a45');}
 else if(kind==='books'){const spine=['#7a2a20','#1d2c4a','#2f5d46','#c9a23f','#efe9da','#4a3a5c','#b5562b','#22262b'];for(let r=0;r<4;r++){const y=36+r*42;g.fillStyle='#5b4632';g.fillRect(16,y+36,W-32,6);let x=22;for(let i=0;x<W-34;i++){const w=6+(i*7+r*3)%8,h=24+(i*5+r*2)%11;g.fillStyle=spine[(i*3+r)%spine.length];g.fillRect(x,y+36-h,w,h);x+=w+1+((i+r)%9===0?7:0);}} // a bookshop: four shelves of spines, a table of stacks before them
  g.fillStyle='#6f5a3c';g.fillRect(150,H*.72,230,8);g.fillRect(160,H*.72,8,H*.14);g.fillRect(362,H*.72,8,H*.14);for(let i=0;i<8;i++){g.fillStyle=spine[(i*5+2)%spine.length];g.fillRect(158+i*27,H*.72-10-(i%3)*5,22,10+(i%3)*5);}person(90,H*.93,112,'#3d4a5c');person(440,H*.93,106,'#7a3b38');}
 else if(kind==='bar'){g.fillStyle='rgba(40,26,18,.55)';g.fillRect(0,0,W,H*.82);g.fillStyle='#2b2018';g.fillRect(0,34,W*.5,70);for(let r=0;r<2;r++)for(let i=0;i<14;i++){g.fillStyle=['#c9a23f','#3f8f58','#b5562b','#e8e2d4','#7a2a20'][(i*3+r)%5];g.fillRect(10+i*17,42+r*32,9,24);} // a bar: dim, bottles on two shelves behind a long counter, small lamps over high tables
  g.fillStyle='#4a3424';g.fillRect(0,H*.56,W*.5,H*.28);g.fillStyle='#6f5038';g.fillRect(0,H*.54,W*.52,7);person(80,H*.72,96,'#1f2b33');for(let i=0;i<3;i++){const x=300+i*78;g.fillStyle='#ffe2a0';g.beginPath();g.arc(x,70,7,0,7);g.fill();g.fillStyle='rgba(255,226,160,.25)';g.beginPath();g.moveTo(x,74);g.lineTo(x-34,H*.62);g.lineTo(x+34,H*.62);g.fill();g.fillStyle='#3a2a1e';g.fillRect(x-22,H*.6,44,6);g.fillRect(x-3,H*.6,6,H*.24);person(x-24,H*.92,92,goods[(i+2)%6]);person(x+24,H*.92,88,'#3d4a5c');}}
 else{g.fillStyle='#5b4632';g.fillRect(0,H*.56,W*.42,H*.28);g.fillStyle='#2b2520';g.fillRect(0,40,W*.42,62); // a counter, the menu over it
  for(let i=0;i<4;i++){g.fillStyle=goods[(i*2+1)%goods.length];g.fillRect(12+i*52,50,40,16);g.fillStyle='#f0ead6';g.fillRect(12+i*52,72,40,5);g.fillRect(12+i*52,82,28,5);}
  person(90,H*.72,96,'#1f2b33');for(let i=0;i<(kind==='burger'||kind==='cafe'||kind==='coffee'?3:2);i++){const x=270+i*82;g.fillStyle='#7b6248';g.fillRect(x-26,H*.7,52,6);g.fillRect(x-3,H*.7,6,H*.16);person(x-22,H*.9,82,goods[(i+3)%6]);person(x+22,H*.9,80,'#3d4a5c');}}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
export function board(text,bg,fg,wide=8){ // wide: the board's width over its height (a name band 8, a house number 2): the canvas in the board's own shape, or the figures are squeezed to a line
 if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=Math.max(64,Math.round(64*wide));c.height=64;const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);g.fillStyle=fg;g.textBaseline='middle';g.textAlign='center';g.font='700 44px Georgia,"Times New Roman",serif';g.fillText(text,c.width/2,c.height/2+2);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}
const flat=(color,roughness=.8)=>new THREE.MeshStandardMaterial({color,roughness,side:THREE.DoubleSide});
const brickOf=color=>{const m=flat(color,.9);facadeGrain(m);return m;};

// file: shops.json; groundAt(x,z). -> {group, people (records for createInstancedPeople), doors ({out,in,wall:true}), obstacles}
// clear: outlines a café's table keeps SHOP.clear metres from (a station's stair in the pavement before the front: the corner café's tables
// stood 26 cm from the metro stair's glass in the pedestrian Frederiksborggade, and the player who walked in between was held there, 27 Dec 2026).
export function nearRing(ring,x,z,reach){let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],q=ring[j];if((a[1]>z)!==(q[1]>z)&&x<a[0]+(q[0]-a[0])*(z-a[1])/(q[1]-a[1]))c=!c;const dx=q[0]-a[0],dz=q[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)<reach)return true;}return c;}
export function createShops(file,groundAt,{clear=[]}={}){
 const group=new THREE.Group();group.name='Shops in house fronts';const people=[],doors=[],obstacles=[],cameraSolids=[],lists=new Map(),get=k=>lists.get(k)||lists.set(k,[]).get(k),pictures=[];
 const quad=(k,a,b,c,d)=>get(k).push(...a,...b,...c,...a,...c,...d);
 for(const [n,s] of (file?.shops||[]).entries()){const L=SHOP,look={...(L.looks[s.kind]||L.looks.grocer),...(s.band?{band:s.band,ink:s.ink||'#f4f1e6'}:{}),...(s.awning?{awning:s.awning}:{}) /* and its own awning: a grocer's and a café's awnings kept their kind's pale cloth whatever the shop asked for (KURVEN's green, VOLDBAREN's dark, 26 Dec 2026) */}, /* a shop's own colours where its kind's would repeat a neighbour's (shops.json band, ink) */ [ax,az]=s.a,[bx,bz]=s.b,len=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/len,uz=(bz-az)/len,[ox,oz]=s.out,here=(t,o)=>groundAt(ax+ux*t+ox*o,az+uz*t+oz*o)||0,[g,skirt]=baseOf(len,here,s.y);
  const at=(t,o,y)=>[ax+ux*t+ox*o,(o>=L.stands&&y<L.low?here(t,o):g)+y,az+uz*t+oz*o], /* the front is level, at the highest ground along it; crates, tables and chairs stand on the ground where they are */ dt=Math.max(L.door.w/2+.3,Math.min(len-L.door.w/2-.3,len*s.door));
  const box=(k,t0,t1,o0,o1,y0,y1)=>{quad(k,at(t0,o0,y1),at(t1,o0,y1),at(t1,o1,y1),at(t0,o1,y1));for(const [[ta,oa],[tb,ob]] of [[[t0,o0],[t1,o0]],[[t1,o0],[t1,o1]],[[t1,o1],[t0,o1]],[[t0,o1],[t0,o0]]])quad(k,at(ta,oa,y0),at(tb,ob,y0),at(tb,ob,y1),at(ta,oa,y1));};
  const facing=(fx,fz)=>Math.atan2(-fx,-fz),person=(t,o,fx,fz,more)=>{const q=at(t,o,0);people.push({x:q[0],z:q[2],heading:facing(fx,fz),walking:false,...more});};
  const solid=(t0,t1,o0,o1,h,part)=>{const ring=[at(t0,o0,0),at(t1,o0,0),at(t1,o1,0),at(t0,o1,0)].map(q=>[q[0],q[2]]),xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);obstacles.push({id:`shop-${n}-${obstacles.length}`,kind:'shop',part,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:h});};
  // A front that is no shop (Nørreport's south-east side, 26 Dec 2026: between the shops stand a steel-barred gate with the house's number over it,
  // a carriage gate, a house door; left out, the house's wall stood blank there, which Daniel called a blank base). gate: the opening over the whole
  // front, dark behind upright steel bars between two posts. door: a timber door in a stone frame with a pane of glass over it, in the front's middle.
  // Nobody goes in: no way for the walkers. plate: the number, on a small board over it.
  if(s.kind==='gate'||s.kind==='door'){const G=L.gate,D=L.housedoor,yaw=Math.atan2(ox,oz),plate=(t,y,k=1)=>{if(s.plate)pictures.push({text:String(s.plate),bg:look.band,fg:look.ink,p:at(t,L.out+.03,y),w:G.plate[0]*k,h:G.plate[1]*k,wide:G.plate[0]/G.plate[1],yaw});};
   if(s.kind==='gate'){const t0=G.post,t1=len-G.post;quad('dark',at(t0,L.out*.4,-skirt),at(t1,L.out*.4,-skirt),at(t1,L.out*.4,G.h),at(t0,L.out*.4,G.h));
    for(const [p0,p1] of [[0,t0],[t1,len]])box('frame',p0,p1,0,L.out+.04,-skirt,G.h+.16);box('frame',0,len,0,L.out+.04,G.h,G.h+.16);
    const n=Math.max(2,Math.round((t1-t0)/G.bar));for(let i=1;i<n;i++){const t=t0+(t1-t0)*i/n;box('bars:#4a5056',t-.015,t+.015,L.out,L.out+.03,.06,G.h-.06);}
    for(const y of [.22,G.h-.3])box('bars:#4a5056',t0,t1,L.out-.005,L.out+.035,y,y+.05);plate(len/2,G.h+.16+G.plate[1]/2+.08);}
   else{const c=len/2,w=D.w/2;box('stone:#b7b1a3',c-w-D.frame,c-w,0,L.out+.05,-skirt,D.h+D.light+D.frame);box('stone:#b7b1a3',c+w,c+w+D.frame,0,L.out+.05,-skirt,D.h+D.light+D.frame);box('stone:#b7b1a3',c-w-D.frame,c+w+D.frame,0,L.out+.05,D.h+D.light,D.h+D.light+D.frame);
    quad('timber:#6a4428',at(c-w,L.out*.5,-skirt),at(c+w,L.out*.5,-skirt),at(c+w,L.out*.5,D.h),at(c-w,L.out*.5,D.h));box('timber:#4e3220',c-.02,c+.02,L.out*.5,L.out*.5+.03,0,D.h); // two leaves
    for(const e of [-1,1])for(const [y0,y1] of [[.25,1.05],[1.25,2.1]])box('timber:#4e3220',c+e*(w*.5)-w*.32,c+e*(w*.5)+w*.32,L.out*.5,L.out*.5+.02,y0,y1); // panels
    quad('dark',at(c-w,L.out*.5,D.h+.06),at(c+w,L.out*.5,D.h+.06),at(c+w,L.out*.5,D.h+D.light),at(c-w,L.out*.5,D.h+D.light));box('stone:#b7b1a3',c-w,c+w,0,L.out+.03,D.h,D.h+.06);plate(c+w+D.frame+.38,1.95,.5);} // the number on a small plate beside the door, as on the houses here
   continue;}
  // the band with the name, the plinth, the doorway, the windows either side of it
  quad('band:'+look.band,at(0,L.out,L.band[0]),at(len,L.out,L.band[0]),at(len,L.out,L.band[1]),at(0,L.out,L.band[1]));for(const [p0,p1] of [[0,dt-L.door.w/2],[dt+L.door.w/2,len]])if(p1-p0>.05)box('frame',p0,p1,0,L.out,-skirt,L.sill); /* the plinth stops at the doorway: it ran across it, and the door began half a metre up with its posts hanging in front (seen at KLARSYN in the sun, 25 Dec 2026) */
  const name={text:s.name,bg:look.band,fg:look.ink,p:at(len/2,L.out+.02,(L.band[0]+L.band[1])/2),w:Math.min(len*.8,s.name.length*.42+.6),h:(L.band[1]-L.band[0])*.72,yaw:Math.atan2(ox,oz)};pictures.push(name);
  quad('dark',at(dt-L.door.w/2,L.out*.5,-skirt),at(dt+L.door.w/2,L.out*.5,-skirt),at(dt+L.door.w/2,L.out*.5,L.door.h),at(dt-L.door.w/2,L.out*.5,L.door.h));quad('light',at(dt-L.door.w/2,L.out,L.door.h),at(dt+L.door.w/2,L.out,L.door.h),at(dt+L.door.w/2,L.out,L.head),at(dt-L.door.w/2,L.out,L.head));
  for(const e of [-1,1])box('frame',dt+e*L.door.w/2-.04,dt+e*L.door.w/2+.04,0,L.out+.03,-skirt,L.head);
  for(const [t0,t1] of [[.15,dt-L.door.w/2-.12],[dt+L.door.w/2+.12,len-.15]]){const span=t1-t0;if(span<.8)continue;const m=Math.max(1,Math.round(span/L.pane));for(let i=0;i<m;i++){const p0=t0+span*i/m+.05,p1=t0+span*(i+1)/m-.05;pictures.push({room:s.kind,quad:[at(p0,L.out,L.sill),at(p1,L.out,L.sill),at(p1,L.out,L.head),at(p0,L.out,L.head)],u:[i/m,(i+1)/m]});box('frame',p1,p1+.1,0,L.out+.02,L.sill,L.head);}box('frame',t0-.05,t0+.05,0,L.out+.02,L.sill,L.head);}
  box('frame',0,len,0,L.out+.02,L.head,L.band[0]);
  doors.push({out:[+(ax+ux*dt+ox*L.outside).toFixed(2),+(az+uz*dt+oz*L.outside).toFixed(2)],in:[+(ax+ux*dt-ox*L.inside).toFixed(2),+(az+uz*dt-oz*L.inside).toFixed(2)],wall:true});
  // what stands outside
  const free=dt>len/2?[.4,dt-L.door.w/2-.5]:[dt+L.door.w/2+.5,len-.4]; // the longer side of the door
  if(s.awning&&s.kind!=='grocer'&&s.kind!=='cafe'){const bays=Math.max(1,Math.round(len/3.3));for(let i=0;i<bays;i++){const t0=len*i/bays+.15,t1=len*(i+1)/bays-.15;quad('awning:'+s.awning,at(t0,L.out,2.7),at(t1,L.out,2.7),at(t1,1.3,2.28),at(t0,1.3,2.28));}} // a shop's own awning, whatever it sells (the chemist's long blue one on Frederiksborggade)
  if(s.kind==='grocer'){quad('awning:'+look.awning,at(free[0]-.2,L.out,2.68),at(free[1]+.2,L.out,2.68),at(free[1]+.2,1.75,2.28),at(free[0]-.2,1.75,2.28));
   const m=Math.max(1,Math.floor((free[1]-free[0])/1.45));for(let i=0;i<m;i++){const t0=free[0]+(free[1]-free[0])*i/m+.1,t1=t0+1.25;box('crate',t0,t1,.25,1.2,0,.72);for(let k=0;k<3;k++)quad(['goodsA','goodsB','goodsC','goodsD'][(i+k)%4],at(t0+.05+k*.4,.3,.74+k*.0),at(t0+.4+k*.4,.3,.74),at(t0+.4+k*.4,1.15,.86),at(t0+.05+k*.4,1.15,.86));solid(t0,t1,.25,1.2,.9,'stand');}
   person(free[0]+.9,1.75,-ox,-oz,{pose:'browse'});if(m>2)person(free[0]+(free[1]-free[0])*.62,1.8,-ox,-oz,{pose:'browse'});person(free[1]-.4,1.55,-ux,-uz,{pose:'chat',staff:true,talkable:true});}
  else if(s.kind==='tea'||s.kind==='burger'||s.kind==='cafe'||s.kind==='coffee'){const m=s.kind==='tea'?Math.min(2,Math.max(1,Math.floor((free[1]-free[0])/1.6))):Math.max(1,Math.min(s.kind==='cafe'||s.kind==='coffee'?4:3,Math.floor((free[1]-free[0])/2.2)));
   if(s.kind==='cafe'){const bays=Math.max(2,Math.round(len/4.2));for(let i=0;i<bays;i++){const t0=len*i/bays+.35,t1=len*(i+1)/bays-.35;quad('awning:'+look.awning,at(t0,L.out,2.7),at(t1,L.out,2.7),at(t1,1.35,2.3),at(t0,1.35,2.3));}}
   for(let i=0;i<m;i++){const t=free[0]+(free[1]-free[0])*(i+.5)/m,o=1.25,c=at(t,o,0);if(clear.some(r=>nearRing(r,c[0],c[2],L.clear)))continue;const ring=[];for(let k=0;k<10;k++){const a=k/10*Math.PI*2;ring.push([c[0]+Math.cos(a)*.34,c[2]+Math.sin(a)*.34]);}
    for(let k=0;k<10;k++){const p=ring[k],q=ring[(k+1)%10];get('wood').push(c[0],c[1]+.74,c[2],p[0],c[1]+.74,p[1],q[0],c[1]+.74,q[1]);}box('steel',t-.03,t+.03,o-.03,o+.03,0,.73);solid(t-.34,t+.34,o-.34,o+.34,.75,'table');
    for(const e of [-1,1]){box('frame',t+e*.62-.2,t+e*.62+.2,o-.2,o+.2,.42,.46);for(const [lt,lo] of [[-.17,-.17],[.17,-.17],[-.17,.17],[.17,.17]])box('frame',t+e*.62+lt-.015,t+e*.62+lt+.015,o+lo-.015,o+lo+.015,0,.42);box('frame',t+e*.815-.015,t+e*.815+.015,o-.2,o+.2,.46,.86); /* four legs and a back: the seat was a slab in the air */if((i+e)%2!==0||s.kind!=='tea'){const q=at(t+e*.62,o,0);people.push({x:q[0],z:q[2],heading:facing(-e*ux,-e*uz),pose:'cycle',bike:SEAT,seated:true,walking:false,talkable:true});}}}
   if(s.kind==='burger'){box('band:'+look.band,len-.55,len-.45,L.out,.85,3.5,4.2);pictures.push({text:s.name,bg:look.band,fg:look.ink,p:at(len-.44,.48,3.85),w:.72,h:.5,yaw:Math.atan2(ux,uz),both:at(len-.56,.48,3.85)});}}
  else if(s.kind==='juice'){const t=free[0]+1.1;box('wood',t-.8,t+.8,.25,.65,.4,.46);for(const e of [-.7,.7])box('frame',t+e-.04,t+e+.04,.3,.6,0,.4);solid(t-.8,t+.8,.25,.65,.46,'bench');const q=at(t+.3,.5,0);people.push({x:q[0],z:q[2],heading:facing(ox,oz),pose:'cycle',bike:SEAT,seated:true,walking:false,talkable:true});person(t-1.6,1.2,ux,uz,{pose:'phone'});}
  else if(s.kind==='books'){const m=Math.max(1,Math.min(3,Math.floor((free[1]-free[0])/2.1)));for(let i=0;i<m;i++){const t0=free[0]+(free[1]-free[0])*i/m+.3,t1=t0+1.5; // tables of books on the pavement
    box('wood',t0,t1,.35,1.05,.7,.76);for(const [lt,lo] of [[.06,.4],[1.44,.4],[.06,1],[1.44,1]])box('frame',t0+lt-.025,t0+lt+.025,lo-.025,lo+.025,0,.7);
    for(let k=0;k<5;k++)for(let r=0;r<2;r++)box(['goodsA','goodsB','goodsC','goodsD','paper'][(i+k+r*2)%5],t0+.06+k*.285,t0+.3+k*.285,.42+r*.3,.68+r*.3,.76,.8+((k+r+i)%3)*.03);solid(t0,t1,.35,1.05,.85,'stand');}
   person(free[0]+1,1.6,-ox,-oz,{pose:'browse'});if(m>1)person(free[0]+(free[1]-free[0])*.7,1.65,-ox,-oz,{pose:'browse'});}
  else if(s.kind==='bar'){const m=Math.max(1,Math.min(3,Math.floor((free[1]-free[0])/2.6)));for(let i=0;i<m;i++){const t=free[0]+(free[1]-free[0])*(i+.5)/m; // benches of pallet wood with dark cushions against the wall, a low table before each
    box('wood',t-.9,t+.9,.2,.85,0,.36);box('cushion',t-.88,t+.88,.22,.83,.36,.46);box('wood',t-.9,t+.9,.2,.3,.46,.95);box('wood',t-.4,t+.4,1.25,1.75,0,.38);solid(t-.9,t+.9,.2,.85,.9,'bench');solid(t-.4,t+.4,1.25,1.75,.4,'table');
    for(const e of i%2?[-.4]:[-.4,.45]){const q=at(t+e,.6,0);people.push({x:q[0],z:q[2],heading:facing(ox,oz),pose:'cycle',bike:SEAT,seated:true,walking:false,talkable:true});}}
   person(dt+L.door.w/2+.7,1.15,ux,uz,{pose:'phone'});}
  else if(s.kind==='market'){for(const e of [-1,1]){const t=dt+e*(L.door.w/2+.9);box('crate',t-.35,t+.35,.2,.75,0,.9);quad('goodsC',at(t-.3,.25,.92),at(t+.3,.25,.92),at(t+.3,.7,.92),at(t-.3,.7,.92));solid(t-.35,t+.35,.2,.75,.9,'stand');}person(dt+L.door.w/2+.9,1.3,-ox,-oz,{pose:'browse'});person(dt-2.4,1.5,ux,uz,{pose:'phone'});}
 }
 // Covered walks under a building's front (shops.json arcades; the model's ground storey is cut out where the houses are built, arcade-cut.js):
 // a floor of pale slabs under the building, square columns clad in stone at the building line, round lamps in the ceiling. Seen at
 // Frederiksborggade 15 (street view of Aug 2024, from inside the walk).
 for(const [n,a] of (file?.arcades||[]).entries()){const A=SHOP.arcade,[ax,az]=a.a,[bx,bz]=a.b,len=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/len,uz=(bz-az)/len,[ox,oz]=a.out,gAt=t=>groundAt(ax+ux*t+ox*.3,az+uz*t+oz*.3)||0,P=(t,o,y)=>[ax+ux*t+ox*o,y,az+uz*t+oz*o];
  const brick=a.look==='brick',B=SHOP.brick,stuff=brick?'brick:'+(a.wall||B.wall):'column',deep=brick?B.pier[1]:A.column;
  const m=Math.max(2,Math.round(len/(a.every||5.4))),w=(brick?B.pier[0]:A.column)/2,steps=Math.max(1,Math.ceil(len/3)),at=i=>Math.min(len-w,Math.max(w,len*i/m));
  for(let i=0;i<steps;i++){const t0=len*i/steps,t1=len*(i+1)/steps,y0=gAt(t0)+A.floor,y1=gAt(t1)+A.floor;quad(brick?'floorBrick':'floor',P(t0,.2,y0),P(t1,.2,y1),P(t1,-a.depth,y1),P(t0,-a.depth,y0));
   if(brick){const o=-a.depth+.04,g0=gAt(t0),g1=gAt(t1);quad('granite',P(t0,o,g0),P(t1,o,g1),P(t1,o,g1+B.plinth),P(t0,o,g0+B.plinth));}} // and the grey plinth along the wall set back
  if(brick){const ring=[[0,.04],[len,.04],[len,.04-deep],[0,.04-deep]].map(([s,o])=>{const q=P(s,o,0);return [q[0],q[2]];}),xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);cameraSolids.push({id:`arcade-${n}-front`,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]});} // the arches spring 1.7 m up and the walking camera rides at 2.5 m: on the piers' line it sat in the brick over the arches, and outside it looked at the walker through them (the helper, ships 214 and 216). The line is closed to that camera, not to feet
  for(const e of [0,1]){if(a.ends?.[e]>0)continue;const s0=e?len-.25:-.8,s1=e?len+.8:.25,ring=[[s0,.04],[s1,.04],[s1,-a.depth],[s0,-a.depth]].map(([s,o])=>{const q=P(s,o,0);return [q[0],q[2]];}),xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);cameraSolids.push({id:`arcade-${n}-end-${e}`,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]});} // a closed end: the wall across it is thinner than the walking camera's steps, and where the house's side wall leaves at a slant the camera backed out through it into the side street (the helper, ship 217)
  if(brick){ // round arches of brick from pier to pier, and across each open end: the wall from the arch up to the ceiling on both faces, the arch's underside
   const span=(Q,W,thick,g,top)=>{const yc=top-B.crown,ys=Math.max(g+B.spring,yc-W/2),y=u=>ys+(yc-ys)*Math.sqrt(Math.max(0,1-((u-W/2)/(W/2))**2));
    for(let k=0;k<B.seg;k++){const u0=W*k/B.seg,u1=W*(k+1)/B.seg,y0=y(u0),y1=y(u1);for(const v of [0,thick])quad(stuff,Q(u0,v,y0),Q(u1,v,y1),Q(u1,v,top),Q(u0,v,top));quad('soffit',Q(u0,0,y0),Q(u1,0,y1),Q(u1,thick,y1),Q(u0,thick,y0));}};
   for(let i=0;i<m;i++){const s0=at(i)+w,s1=at(i+1)-w,g=Math.max(gAt(s0),gAt(s1));if(s1-s0>1)span((u,v,y)=>P(s0+u,.04-v,y),s1-s0,deep,g,(a.top??g+a.h)+.05);}
   for(const e of [0,1]){const back=Math.min(a.depth,a.ends?.[e]||0),W=back-deep+.04,s=e?len:0,g=gAt(s);if(W>1)span((u,v,y)=>P(e?len-v:v,.04-deep-u,y),W,2*w,g,(a.top??g+a.h)+.05);}}
  for(let i=0;i<=m;i++){const t=at(i),g=gAt(t),top=(a.top??g+a.h)+.05,c=[[t-w,.04],[t+w,.04],[t+w,.04-deep],[t-w,.04-deep]];
   for(let k=0;k<4;k++){const p=c[k],q=c[(k+1)%4];quad(stuff,P(p[0],p[1],g),P(q[0],q[1],g),P(q[0],q[1],top),P(p[0],p[1],top));}
   if(brick){const [fh,fo]=B.foot,f=[[t-w-fo,.04+fo],[t+w+fo,.04+fo],[t+w+fo,.04-deep-fo],[t-w-fo,.04-deep-fo]];for(let k=0;k<4;k++){const p=f[k],q=f[(k+1)%4];quad('granite',P(p[0],p[1],g-.1),P(q[0],q[1],g-.1),P(q[0],q[1],g+fh),P(p[0],p[1],g+fh));}quad('granite',P(f[0][0],f[0][1],g+fh),P(f[1][0],f[1][1],g+fh),P(f[2][0],f[2][1],g+fh),P(f[3][0],f[3][1],g+fh));}
   const ring=c.map(([s,o])=>{const q=P(s,o,0);return [q[0],q[2]];}),xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);obstacles.push({id:`arcade-${n}-column-${i}`,kind:'shop',part:'column',rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:a.h});}
  {const y=(a.top??gAt(len/2)+a.h)-.02;quad(brick?'vault':'ceiling',P(0,0,y),P(len,0,y),P(len,-a.depth,y),P(0,-a.depth,y));} // a pale ceiling: the cut gives it the roof's dark colour
  if(!brick)for(let t=A.lamps/2;t<len-.5;t+=A.lamps){const y=(a.top??gAt(t)+a.h)-.04,c=P(t,-a.depth/2,y);for(let k=0;k<10;k++){const p=k/10*Math.PI*2,q=(k+1)/10*Math.PI*2;get('lamp').push(c[0],y,c[2],c[0]+Math.cos(p)*A.lamp,y,c[2]+Math.sin(p)*A.lamp,c[0]+Math.cos(q)*A.lamp,y,c[2]+Math.sin(q)*A.lamp);}}}
 const mats={floor:flat('#b7b4ab',.95),ceiling:new THREE.MeshBasicMaterial({color:'#cdc8bb',side:THREE.DoubleSide}), /* lit by its lamps: in the building's shadow a pale ceiling came out dark brown */ column:flat('#cbc6b9',.85),lamp:new THREE.MeshBasicMaterial({color:'#fff4cf',side:THREE.DoubleSide}),frame:flat('#2f3437',.6),dark:new THREE.MeshBasicMaterial({color:'#15110d',side:THREE.DoubleSide}),light:new THREE.MeshBasicMaterial({color:'#ffe9b0',side:THREE.DoubleSide}),floorBrick:flat('#b39a70',.95),vault:new THREE.MeshBasicMaterial({color:'#e4e0d4',side:THREE.DoubleSide}),granite:flat('#aaa69d',.9),soffit:new THREE.MeshBasicMaterial({color:'#4f2a20',side:THREE.DoubleSide}), /* an arch's underside, always in the house's shade: lit, it came out near black */crate:flat('#8a6a45'),wood:flat('#8a6a4a'),paper:flat('#efe9da'),cushion:flat('#2b2d31'),steel:flat('#b9bdc0',.5),goodsA:flat('#c8402f'),goodsB:flat('#e9b93a'),goodsC:flat('#3f8f58'),goodsD:flat('#e07c3a')};
 for(const [k,list] of lists){if(!list.length)continue;const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(list,3));geometry.computeVertexNormals();const colon=k.indexOf(':'),m=new THREE.Mesh(geometry,colon>0?(k.startsWith('brick:')?brickOf(k.slice(colon+1)) /* the house's own brick: the walls' grain on the house's colour (facade-grain.js) */:k.startsWith('band:')?new THREE.MeshBasicMaterial({color:k.slice(colon+1),side:THREE.DoubleSide}) /* the band is a lit sign: unlit in its own colour, so the name's board does not stand off it */:flat(k.slice(colon+1),.7)):mats[k]);m.name='Shop '+(colon>0?k.slice(0,colon):k);m.castShadow=k!=='dark'&&k!=='light';m.receiveShadow=true;group.add(m);}
 // the pictures: names on the bands, rooms in the windows (one texture a kind, a strip of it for each pane)
 const rooms=new Map(),boards=new Map();
 for(const p of pictures){if(p.text){const key=p.text+p.bg+(p.wide||''),map=boards.get(key)??boards.set(key,board(p.text,p.bg,p.fg,p.wide)).get(key);if(!map)continue;for(const [q,turn] of p.both?[[p.p,0],[p.both,Math.PI]]:[[p.p,0]]){const m=new THREE.Mesh(new THREE.PlaneGeometry(p.w,p.h),new THREE.MeshBasicMaterial({map}));m.position.set(...q);m.rotation.y=p.yaw+turn;m.name='Shop name';group.add(m);}continue;}
  const map=rooms.get(p.room)??rooms.set(p.room,room(p.room)).get(p.room);if(!map)continue;const [a,b,c,d]=p.quad,geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute([p.u[0],0,p.u[1],0,p.u[1],1,p.u[0],0,p.u[1],1,p.u[0],1],2));
  const m=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}));m.name='Shop window';group.add(m);}
 return {group,people,doors,obstacles,cameraSolids};
}
