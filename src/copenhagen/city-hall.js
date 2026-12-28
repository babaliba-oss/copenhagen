import * as THREE from 'three';
import {facadeGrain} from '../facade-grain.js';
// The City Hall's front on Rådhuspladsen and the terrace before it (docs/places/raadhuspladsen.md).
//
// The city model has the house, its roofs and its tower; its fronts were guessed (the tower's 98 m made them 25 floors
// of small windows; house-colours.json `front` gives them the three floors that were seen). Seen in the street view
// from the steps (June 2017) and from the boulevard (Sep 2024) and in photo spheres from the square (Aug 2017, Oct 2026):
// battlements along the top of the wall, a bay window with a copper cap on the top floor near each end, the door under
// a round granite arch, a balcony over it, over that a gilt figure under a gilt canopy; before the whole front a terrace
// paved in red-brown brick behind a low granite balustrade on a shallow curve, open in the middle between two tall
// granite lamp columns with copper lanterns, and from the opening five broad granite steps fanned out to the square.
//
// Where it all lies: the front is the model's own wall (measured in the model's triangles: 0.25 to 0.5 m behind the
// mapped outline, 0.6 to 71.6 m along it, top at 23.5 m); the two lamp columns are the lighting register's two masts
// before the door (14.7 m out, 9.85 m either side of the door's axis); the balustrade's curve and the steps' foot are
// read off GeoDanmark's orthophoto. The gilt figure and its canopy are plain gilt shapes; nothing is lettered.
//
// The terrace is a raised deck (terrain.js): walked on foot, stepped onto at the steps' foot; a car meets it as a kerb.
// The elevation model holds it as a smooth rise of 1.2 m toward the door, which the deck's level top covers.
export const HALL={
 id:'osm-relation-52142',
 at:[-430.4,511.8],along:[.6634,-.7482],out:[-.7482,-.6634], // the mapped front: its west corner, along it to the north corner, out to the square
 span:[.6,71.6],wall:{d:[-.5,-.25],seam:38.8,top:23.5,foot:-.5}, // the model's front wall: metres along; behind the mapped line (west half, east half); the seam between the halves; its top and foot (world heights)
 terrace:{reach:15.1,r:110,over:.06,rail:[.85,.5],grid:2,under:1.7,course:.6}, // the balustrade's line: metres out on the door's axis, the curve's radius; the top over the highest ground under it; the balustrade [height, thickness]; under: how far its outer face goes down; course: the brick floor's bands
 opening:9.85, // half the gap between the lamp columns
 steps:{centre:-12.3,top:29,foot:31.9,n:5,rise:.2}, // arcs round a point behind the front (metres out of the mapped line): the top edge's radius, the foot's, how many, each one's rise
 lamp:{plinth:[1.3,1.15],column:[.3,3.3],lantern:[.42,1.15],cap:.6},
 plinth:{top:1.7,proud:.1},
 door:{w:3.4,spring:3.6,ring:.75,proud:.35},
 balcony:{y:[8.3,8.6,9.6],half:3.3,deep:1.3},
 figure:{y:[14.3,15,18.1,20.5],half:1.15,proud:.5},
 bays:{at:[5.4,66.8],half:1.9,deep:1.1,y:[12.8,14.6,20.3,23]},
 merlons:{w:1.15,pitch:2.3,h:.95,deep:.5},
 band:[21.6,.35],
 colour:{brick:'#9a4533',granite:'#a29e96',cap:'#8c8881',paving:'#8d5d4b',paving2:'#885949',stone:'#cfc6b4',copper:'#5f8f7a',gilt:'#c9a23c',glass:'#1f2a31',dark:'#2a2420',lit:'#e6dcb4'}
};
const frame=H=>{const [ax,az]=H.at,[ux,uz]=H.along,[nx,nz]=H.out;return {P:(s,d)=>[ax+ux*s+nx*d,az+uz*s+nz*d],S:(x,z)=>[(x-ax)*ux+(z-az)*uz,(x-ax)*nx+(z-az)*nz]};};
export const hallMiddle=(H=HALL)=>(H.span[0]+H.span[1])/2; // the door's axis: metres along the front
// The balustrade's line: metres out of the mapped front, `delta` metres along from the door's axis.
export const railOut=(delta,H=HALL)=>H.terrace.reach-(H.terrace.r-Math.sqrt(H.terrace.r**2-delta*delta));
// The steps' foot there (-Infinity beside the steps).
export const footOut=(delta,H=HALL)=>Math.abs(delta)<H.steps.foot?H.steps.centre+Math.sqrt(H.steps.foot**2-delta*delta):-Infinity;
// The terrace's outer edge: the balustrade's outer face, or the steps' foot where that lies further out.
export const edgeOut=(delta,H=HALL)=>Math.max(railOut(delta,H)+H.terrace.rail[1]/2,footOut(delta,H));
// The terrace and its steps as one outline, from the front's west end round the edge to its north end.
export function terraceRing(H=HALL,step=1.5){const {P}=frame(H),m=hallMiddle(H),half=(H.span[1]-H.span[0])/2,back=Math.min(...H.wall.d)-.15,n=Math.ceil(2*half/step),ring=[P(H.span[0],back)];
 for(let i=0;i<=n;i++){const dl=-half+2*half*i/n;ring.push(P(m+dl,edgeOut(dl,H)));}ring.push(P(H.span[1],back));return ring;}
export function inTerrace(x,z,H=HALL){const {S}=frame(H),[s,d]=S(x,z),dl=s-hallMiddle(H);return s>=H.span[0]&&s<=H.span[1]&&d>=Math.min(...H.wall.d)-.15&&d<=edgeOut(dl,H);}
// The terrace's level: just over the highest ground under it (the elevation model's rise toward the door).
export function terraceLevel(groundAt,H=HALL){const {P}=frame(H),m=hallMiddle(H),half=(H.span[1]-H.span[0])/2,g=H.terrace.grid;let top=-Infinity;
 for(let dl=-half;dl<=half;dl+=g)for(let d=0;d<=railOut(dl,H);d+=g){const [x,z]=P(m+dl,d),y=groundAt(x,z);if(Number.isFinite(y)&&y>top)top=y;}
 return (Number.isFinite(top)?top:0)+H.terrace.over;}
// Whether a point of the outline is on the steps (else on the terrace's floor), and which step from the foot (0 the lowest).
export function stepAt(x,z,H=HALL){const {S}=frame(H),[s,d]=S(x,z),dl=s-hallMiddle(H),T=H.steps,r=Math.hypot(dl,d-T.centre);
 if(!(r>T.top&&r<=T.foot+.02&&(Math.abs(dl)<H.opening||d>railOut(dl,H))))return -1; /* beyond the steps' foot the outline is the balustrade's own outer half: floor level, so the deck's edge there stands a metre over the square and is closed (a walker ran out over the balustrade: it counted as the lowest step) */return Math.max(0,Math.min(T.n-1,Math.floor((T.foot-r)/((T.foot-T.top)/T.n))));}
// The balustrade as the deck's own barrier (terrain.js deckBlocks `bars`): a step from the floor or the steps into the balustrade's
// line beside the opening, or into a lamp column, is refused. One who is up on a deck is not held by the street's solids.
export function terraceBars(x0,z0,x1,z1,H=HALL){const {S}=frame(H),m=hallMiddle(H),half=H.terrace.rail[1]/2+.3,p=H.lamp.plinth[0]/2+.25,
  band=(x,z)=>{const [s,d]=S(x,z),dl=s-m;if(Math.abs(Math.abs(dl)-H.opening)<p&&Math.abs(d-railOut(H.opening,H))<p)return true;return Math.abs(dl)>=H.opening&&Math.abs(d-railOut(dl,H))<half;};
 return band(x1,z1)&&!band(x0,z0);}
// The deck's height at a point of the outline: the floor's level, or the step's top.
export function terraceHeight(x,z,level,H=HALL){const k=stepAt(x,z,H);return k<0?level:level-(H.steps.n-k)*H.steps.rise;}
// The terrace as a raised deck for terrain.js (addRaisedDecks). A step never lies under the ground it dies into at the steps' ends.
export function hallDecks(groundAt,H=HALL){const level=terraceLevel(groundAt,H);return [{id:'city-hall-terrace',rings:[terraceRing(H)],heightAt:(x,z)=>Math.max(terraceHeight(x,z,level,H),(groundAt(x,z)||0)+.02),bars:(x0,z0,x1,z1)=>terraceBars(x0,z0,x1,z1,H),floor:true}];}
// The mapped furniture (main-furniture.js): what the registers have on the terrace is left out: the two masts are the
// lamp columns built here, and a bin there would stand in the deck. -> how many
export function hallFurniture(items,H=HALL){let n=0;for(let i=items.length-1;i>=0;i--){const it=items[i];if(Number.isFinite(it?.x)&&Number.isFinite(it?.z)&&inTerrace(it.x,it.z,H)){items.splice(i,1);n++;}}return n;}

// buildings: the pack's (the house must be there); groundAt(x,z). -> {group, obstacles, decks, level, count}
export function createCityHall(buildings,groundAt,H=HALL){
 if(!(buildings||[]).some(q=>q.id===H.id))return null;
 const group=new THREE.Group();group.name='City Hall';const lists=new Map(),get=k=>lists.get(k)||lists.set(k,[]).get(k),obstacles=[],count={merlons:0,steps:H.steps.n,lamps:0,bays:0,rails:0},C=H.colour;
 const {P}=frame(H),m=hallMiddle(H),half=(H.span[1]-H.span[0])/2,L=terraceLevel(groundAt,H),V=(s,y,d)=>{const [x,z]=P(s,d);return [x,y,z];},wallD=s=>s<H.wall.seam?H.wall.d[0]:H.wall.d[1];
 const tri=(k,a,b,c)=>get(k).push(...a,...b,...c),quad=(k,a,b,c,d)=>{tri(k,a,b,c);tri(k,a,c,d);};
 // a box in the front's own frame: along s0..s1, out d0..d1, up y0..y1 (four sides and the top; `under` adds the bottom)
 const block=(k,s0,s1,d0,d1,y0,y1,under=false)=>{quad(k,V(s0,y0,d1),V(s1,y0,d1),V(s1,y1,d1),V(s0,y1,d1));quad(k,V(s1,y0,d0),V(s0,y0,d0),V(s0,y1,d0),V(s1,y1,d0));quad(k,V(s0,y0,d0),V(s0,y0,d1),V(s0,y1,d1),V(s0,y1,d0));quad(k,V(s1,y0,d1),V(s1,y0,d0),V(s1,y1,d0),V(s1,y1,d1));quad(k,V(s0,y1,d1),V(s1,y1,d1),V(s1,y1,d0),V(s0,y1,d0));if(under)quad(k,V(s0,y0,d0),V(s1,y0,d0),V(s1,y0,d1),V(s0,y0,d1));};
 const solid=(id,name,pts,height)=>{const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);obstacles.push({id,kind:'monument',name,rings:[pts],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height});};

 // ---- the terrace's floor: from the wall out to the balustrade, and to the steps' top edge in the opening
 {const T=H.steps,inner=dl=>Math.abs(dl)<H.opening?T.centre+Math.sqrt(T.top**2-dl*dl):railOut(dl,H),back=Math.min(...H.wall.d)-.15,cuts=[];
  for(let dl=-half;dl<half-.01;dl+=1.5)cuts.push(dl);cuts.push(half,-H.opening,H.opening);cuts.sort((a,b)=>a-b);
  for(let i=0;i+1<cuts.length;i++){const a=cuts[i],b=cuts[i+1];if(b-a<.01)continue;const e=1e-4,ia=inner(a+e),ib=inner(b-e),far=Math.max(ia,ib),B=H.terrace.course;
   for(let j=0,d0=back;d0<far-1e-6;j++,d0+=B){const d1=d0+B,a0=Math.min(d0,ia),a1=Math.min(d1,ia),b0=Math.min(d0,ib),b1=Math.min(d1,ib);if(a1-a0<1e-6&&b1-b0<1e-6)continue;quad(j%2?'paving2':'paving',V(m+a,L,a0),V(m+b,L,b0),V(m+b,L,b1),V(m+a,L,a1));}}} // in bands along the front: brick laid in courses, two tones
 // ---- the steps: treads between arcs round one point, each dying into the balustrade at its ends
 {const T=H.steps,tread=(T.foot-T.top)/T.n,seg=28,on=(r,t)=>{const dl=r*Math.sin(t),d=T.centre+r*Math.cos(t);return Math.abs(dl)<=H.opening||d>=railOut(dl,H)+H.terrace.rail[1]/2;};
  const reach=r=>{let t=0;while(t<1.2&&on(r,t+.002))t+=.002;return t;},at=(r,t,y)=>V(m+r*Math.sin(t),y,T.centre+r*Math.cos(t));
  for(let k=0;k<T.n;k++){const ro=T.foot-k*tread,ri=ro-tread,y=L-(T.n-k)*T.rise,to=reach(ro),ti=reach(ri),yb=k?y-T.rise:y-T.rise-.9;
   for(let j=0;j<seg;j++){const a=j/seg*2-1,b=(j+1)/seg*2-1;quad('granite',at(ri,ti*a,y),at(ro,to*a,y),at(ro,to*b,y),at(ri,ti*b,y));quad('granite',at(ro,to*a,yb),at(ro,to*b,yb),at(ro,to*b,y),at(ro,to*a,y));}}
  // the top riser, from the highest tread to the floor
  {const r=T.top,t=reach(r);for(let j=0;j<seg;j++){const a=j/seg*2-1,b=(j+1)/seg*2-1;quad('granite',at(r,t*a,L-T.rise),at(r,t*b,L-T.rise),at(r,t*b,L),at(r,t*a,L));}}}
 // ---- the balustrade: from each lamp column round to the front's end, and back to the wall there
 {const [rh,rt]=H.terrace.rail,y0=L-H.terrace.under,y1=L+rh,start=H.opening+H.lamp.plinth[0]/2;
  for(const side of [-1,1]){const pts=[];for(let a=start;a<half-.01;a+=1.5)pts.push(a);pts.push(half);
   for(let i=0;i+1<pts.length;i++){const a=side*pts[i],b=side*pts[i+1],da=railOut(a,H),db=railOut(b,H);
    quad('granite',V(m+a,y0,da+rt/2),V(m+b,y0,db+rt/2),V(m+b,y1,db+rt/2),V(m+a,y1,da+rt/2));quad('granite',V(m+a,L,da-rt/2),V(m+b,L,db-rt/2),V(m+b,y1,db-rt/2),V(m+a,y1,da-rt/2));quad('cap',V(m+a,y1,da-rt/2),V(m+b,y1,db-rt/2),V(m+b,y1,db+rt/2),V(m+a,y1,da+rt/2));
    if(i%2===0){const c=side*pts[Math.min(pts.length-1,i+2)],dc=railOut(c,H);solid(`city-hall-rail-${side<0?'w':'n'}-${i/2}`,'the terrace\'s balustrade',[P(m+a,da-rt/2),P(m+c,dc-rt/2),P(m+c,dc+rt/2),P(m+a,da+rt/2)],rh);count.rails++;}}
   // the return to the wall at the front's end
   {const s=m+side*half,d1=railOut(side*half,H)+rt/2,d0=Math.min(...H.wall.d),s0=Math.min(s,s-side*rt),s1=Math.max(s,s-side*rt);block('granite',s0,s1,d0,d1,y0,y1);solid(`city-hall-rail-${side<0?'w':'n'}-end`,'the terrace\'s balustrade',[P(s0,d0),P(s1,d0),P(s1,d1),P(s0,d1)],rh);count.rails++;}
   // the lamp column at the opening: a granite plinth and column, a copper lantern
   {const A=H.lamp,s=m+side*H.opening,d=railOut(H.opening,H),p=A.plinth[0]/2,yp=L+A.plinth[1],yc=yp+A.column[1],r=A.column[0],l=A.lantern[0],yl=yc+A.lantern[1];
    block('granite',s-p,s+p,d-p,d+p,y0,yp);block('cap',s-p-.08,s+p+.08,d-p-.08,d+p+.08,yp-.14,yp,true);
    for(let j=0;j<8;j++){const a=j/8*Math.PI*2,b=(j+1)/8*Math.PI*2;quad('granite',V(s+r*Math.cos(a),yp,d+r*Math.sin(a)),V(s+r*Math.cos(b),yp,d+r*Math.sin(b)),V(s+r*.8*Math.cos(b),yc,d+r*.8*Math.sin(b)),V(s+r*.8*Math.cos(a),yc,d+r*.8*Math.sin(a)));}
    block('copper',s-l-.1,s+l+.1,d-l-.1,d+l+.1,yc,yc+.14,true);block('lit',s-l,s+l,d-l,d+l,yc+.14,yl);
    for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])block('copper',s+i*l-.05,s+i*l+.05,d+j*l-.05,d+j*l+.05,yc+.14,yl); // the lantern's corner bars
    {const e=l+.14,top=V(s,yl+A.cap,d),c=[V(s-e,yl,d-e),V(s+e,yl,d-e),V(s+e,yl,d+e),V(s-e,yl,d+e)];for(let j=0;j<4;j++)tri('copper',c[j],c[(j+1)%4],top);quad('copper',c[0],c[1],c[2],c[3]);}
    solid(`city-hall-lamp-${side<0?'w':'n'}`,'lamp column',[P(s-p,d-p),P(s+p,d-p),P(s+p,d+p),P(s-p,d+p)],A.plinth[1]+A.column[1]);count.lamps++;}}}

 // ---- on the front wall (world heights: the model's)
 const W=H.wall,D=H.door,dr=D.w/2+D.ring;
 // the granite plinth, either side of the door
 for(const [a,b] of [[H.span[0],W.seam],[W.seam,H.span[1]]]){const d=wallD((a+b)/2);for(const [s0,s1] of [[a,Math.min(b,m-dr)],[Math.max(a,m+dr),b]])if(s1-s0>.1)block('granite',s0,s1,d,d+H.plinth.proud,L-.3,H.plinth.top);}
 // the door: a granite surround with a round arch, a dark door in it
 {const d=wallD(m),o=d+D.proud,ys=L+D.spring,arc=(r,seg=18)=>{const pts=[];for(let j=0;j<=seg;j++){const t=j/seg*Math.PI;pts.push([m+r*Math.cos(t),ys+r*Math.sin(t)]);}return pts;};
  block('granite',m-dr,m+dr,d,o,L-.3,ys);const out=arc(dr),inn=arc(D.w/2);
  for(let j=0;j+1<out.length;j++){tri('granite',V(m,ys,o),V(out[j][0],out[j][1],o),V(out[j+1][0],out[j+1][1],o));quad('granite',V(out[j][0],out[j][1],d),V(out[j+1][0],out[j+1][1],d),V(out[j+1][0],out[j+1][1],o),V(out[j][0],out[j][1],o));}
  quad('dark',V(m-D.w/2,L,o+.03),V(m+D.w/2,L,o+.03),V(m+D.w/2,ys,o+.03),V(m-D.w/2,ys,o+.03));for(let j=0;j+1<inn.length;j++)tri('dark',V(m,ys,o+.03),V(inn[j][0],inn[j][1],o+.03),V(inn[j+1][0],inn[j+1][1],o+.03));}
 // the balcony over the door
 {const B=H.balcony,d=wallD(m),[y0,y1,y2]=B.y,e=d+B.deep;block('stone',m-B.half,m+B.half,d,e,y0,y1,true);block('cap',m-B.half,m+B.half,e-.18,e,y1,y2);for(const s of [-1,1])block('cap',m+s*B.half-(s>0?.18:0),m+s*B.half+(s<0?.18:0),d,e-.18,y1,y2);
  for(const s of [-1,1]){const c=m+s*(B.half-.5);quad('stone',V(c-.25,y0-1.1,d),V(c+.25,y0-1.1,d),V(c+.25,y0,e-.2),V(c-.25,y0,e-.2));}} // two corbels
 // the gilt figure under its gilt canopy: plain shapes
 {const F=H.figure,d=wallD(m),[y0,y1,y2,y3]=F.y,o=d+F.proud;block('stone',m-F.half,m+F.half,d,d+.18,y0,y2+.4);block('gilt',m-.55,m+.55,d+.18,o+.2,y0+.15,y1,true);
  block('gilt',m-.4,m+.4,d+.18,o,y1,y2-.55);block('gilt',m-.24,m+.24,d+.2,o-.05,y2-.55,y2); // the figure: a body and a head
  for(const s of [-1,1])block('gilt',m+s*(F.half-.1)-.09,m+s*(F.half-.1)+.09,d+.18,o+.2,y1,y2+.4); // the canopy's posts
  {const e=o+.3,a=V(m-F.half-.1,y2+.4,e),b=V(m+F.half+.1,y2+.4,e),t=V(m,y3,e),ab=V(m-F.half-.1,y2+.4,d),bb=V(m+F.half+.1,y2+.4,d),tb=V(m,y3,d);tri('gilt',a,b,t);quad('gilt',a,t,tb,ab);quad('gilt',t,b,bb,tb);quad('gilt',ab,bb,b,a);}}
 // a bay window with a copper cap on the top floor near each end
 for(const c of H.bays.at){const B=H.bays,d=wallD(c),e=d+B.deep,[y0,y1,y2,y3]=B.y,s0=c-B.half,s1=c+B.half;
  quad('stone',V(s0+.7,y0,d),V(s1-.7,y0,d),V(s1,y1,e),V(s0,y1,e));tri('stone',V(s0+.7,y0,d),V(s0,y1,e),V(s0,y1,d));tri('stone',V(s1-.7,y0,d),V(s1,y1,d),V(s1,y1,e)); // the corbel
  block('brick',s0,s1,d,e,y1,y2);block('stone',s0-.08,s1+.08,d,e+.08,y1-.16,y1,true);block('stone',s0-.08,s1+.08,d,e+.08,y2-.2,y2);
  for(let i=0;i<3;i++){const w=(2*B.half-.7)/3,a=s0+.35+i*w+.1,b=a+w-.2;quad('stone',V(a-.08,y1+.85,e+.02),V(b+.08,y1+.85,e+.02),V(b+.08,y2-.55,e+.02),V(a-.08,y2-.55,e+.02));quad('glass',V(a,y1+.95,e+.04),V(b,y1+.95,e+.04),V(b,y2-.65,e+.04),V(a,y2-.65,e+.04));}
  {const t=V(c,y3,d+B.deep/2),k=[V(s0-.12,y2,e+.12),V(s1+.12,y2,e+.12),V(s1+.12,y2,d),V(s0-.12,y2,d)];for(let j=0;j<4;j++)tri('copper',k[j],k[(j+1)%4],t);}count.bays++;}
 // the stone band under the battlements, and the battlements
 for(const [a,b] of [[H.span[0],W.seam],[W.seam,H.span[1]]]){const d=wallD((a+b)/2);block('stone',a,b,d,d+.1,H.band[0],H.band[0]+H.band[1],true);}
 {const M=H.merlons,n=Math.floor((H.span[1]-H.span[0]-M.w)/M.pitch),pad=(H.span[1]-H.span[0]-M.w-n*M.pitch)/2;for(let i=0;i<=n;i++){const s=H.span[0]+pad+i*M.pitch,d=wallD(s+M.w/2);block('brick',s,s+M.w,d-M.deep,d,W.top-.05,W.top+M.h);count.merlons++;}}

 const flat=(color,rough=.9)=>new THREE.MeshStandardMaterial({color,roughness:rough,side:THREE.DoubleSide}),brick=flat(C.brick);facadeGrain(brick);
 const mats={brick,granite:flat(C.granite),cap:flat(C.cap),paving:flat(C.paving,.95),paving2:flat(C.paving2,.95),stone:flat(C.stone),copper:flat(C.copper,.7),gilt:new THREE.MeshStandardMaterial({color:C.gilt,roughness:.35,metalness:.7,side:THREE.DoubleSide}),glass:new THREE.MeshStandardMaterial({color:C.glass,roughness:.25,metalness:.2,side:THREE.DoubleSide}),dark:flat(C.dark,.8),lit:new THREE.MeshStandardMaterial({color:C.lit,roughness:.5,emissive:C.lit,emissiveIntensity:.25,side:THREE.DoubleSide})};
 for(const [k,list] of lists){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(list,3));geo.computeVertexNormals();const mesh=new THREE.Mesh(geo,mats[k]);mesh.name='City Hall '+k;mesh.receiveShadow=true;mesh.castShadow=k==='granite'||k==='brick'||k==='copper';group.add(mesh);}
 return {group,obstacles,decks:hallDecks(groundAt,H),level:L,count};
}
