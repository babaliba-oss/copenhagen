import * as THREE from 'three';
// The Round Tower (Rundetårn) and the little square at its foot (docs/places/rundetaarn.md). The city model gives the tower as a
// plain drum: "in front of the roundtower ..." (Daniel, 27 Dec 2026) showed it blank and dark red. Seen in the street views at
// Købmagergade 52 and 49 (Sep 2024) and in a photo sphere from the square (Oct 2023): yellow-brown brick; six rows of windows
// one over another up its sides, each a pair of round-headed windows in an arched niche over a pale sill (the spiral ramp is
// behind them); on Købmagergade, facing Regensen's arches, a flat-fronted porch in pale render with a rusticated sandstone
// arch, a carved coat of arms over it and an inscription tablet at either shoulder under a curved gable; high over the porch
// the gilded rebus; on top a pale stone deck inside an iron railing; on the square north-west of it a curled bronze form on a
// granite slab (the register's "Vandkunst") with rough granite blocks lying round it.
//
// Drawn here on the model's drum: the niches, the porch, the rebus (plain gilt bars, no letters), the deck and its railing,
// the bronze and the blocks (solid). The drum's middle and radius are measured from the model's own walls: the mapped outline
// stands half a metre off them, and niches set by it floated off the wall on one side and were buried in it on the other.
export const TOWER={
 id:'osm-way-1011492033',
 drum:[-12.87,-152.13,7.82],
 // the rows of windows: the way each looks, as an angle from east toward south. The third is over the porch (porch.column)
 columns:[33,78,123,168,213,264],levels:7,first:4.6,pitch:4.2,
 niche:[2.3,2.9,.16],pane:[.62,1.85,.4] /* width, height, from the niche's middle */,sill:.5,
 // the porch: its width, its front (from the drum's middle), the gable's shoulders and peak, the arch's ring, the doorway (width, crown).
 // cut: the model's wall taken out behind the doorway (at: the wall's own distance from the middle). inside: the core's and the wall's
 // inner radius, how far the ramp is drawn to the right and to the left (degrees), where it starts to rise and by how much a radian,
 // the height under its ceiling, the lit panel [degrees from the door's axis, radius, width, height], the handrail, and how near the inside is drawn
 porch:{at:124.85,column:123,off:1.36 /* the doorway's middle, to the left of the drum's axis in that direction: the model's wall is flat there, flush with the drum on the right and 0.7 m proud of it on the left */,w:5,front:7.87,back:6.3,eaves:5.6,top:7.5,ring:.6,arch:[3.7,4.4],door:[2.5,3.8],cut:{at:7.67,w:2.9,depth:11,h:5.1} /* a hole in the model's wall and no more (door: true): the cut's own ceiling and back wall stood in the ramp's room, a strip of brick past the core */,
  inside:{r:[2.1,6.3],sweep:[30,165] /* to the left as far as the core lets one see from the door, and a little more */,flat:1,rise:.74,clear:3.95,panel:[16,2.75,.38,1.9],rail:.95,near:140}},
 // the drum's foot: its height, how far it stands out (under the model's lesenes, further), and the arcs it runs: [from, to, which]
 plinth:{h:2.3,proud:[.16,.32],arcs:[[28,57,0],[57,70,1],[70,116.2,0],[160.8,195,0],[195,208,1],[208,239,0],[239,244,1]]},
 rebus:{level:6,w:2.1,h:2.7},
 deck:{y:37.7,r:[3.25,7.05]},rail:{y:38.79,r:7.5,h:.75,posts:36},
 colour:{niche:'#7d6247',glass:'#18232b',bar:'#d6cfbd',render:'#cdc8ba',stone:'#b9a98c',carved:'#8f8270',tablet:'#a39c8d',dark:'#17120f',wash:'#e9e4d6',wash2:'#dcd1ba',lamp:'#e6c58f',setts:'#5b544b',glow:'#ffdc96',dim:'#39332b',leaf:'#2c3b33',leaf2:'#3a4d42',fanlight:'#3a444c',plinth:'#cbc2ad',rebus:'#5a3a2c',gilt:'#c9a23f',deck:'#b5ab97',iron:'#23262a',bronze:'#5b4636',granite:'#8a8580'},
 // the square: the bronze where the city's register has it, the blocks set round it by eye from the photo sphere
 sculpture:{at:[-27.1,-158.9],yaw:-1.45 /* its long side to the street */,slab:[2.6,1.2,.34],curl:[.86,.46] /* half its length, half its height */,thick:[.4,.12]},
 blocks:[[-29.4,-161.1,.35,1.7,.8,.44],[-25.3,-156.6,.3,1.3,.75,.4],[-23.6,-154.7,1.2,1.1,.7,.38]] // x, z, yaw, long, wide, high
};
// The model's wall behind the doorway, taken out where the houses are built in detail: an entry for the part's `arcades`
// (arcade-cut.js), as wide as the passage and a little more, open at both ends, its own back wall behind the tower's core.
export function towerDoorCut(T=TOWER){const P=T.porch,[cx,cz]=T.drum,a=P.at*Math.PI/180,n=[Math.cos(a),Math.sin(a)],w=P.cut.w/2,at=s=>[+(cx+n[0]*P.cut.at-n[1]*(s+P.off)).toFixed(2),+(cz+n[1]*P.cut.at+n[0]*(s+P.off)).toFixed(2)];
 return {part:'kk-'+T.id,cut:{a:at(-w),b:at(w),out:[+n[0].toFixed(4),+n[1].toFixed(4)],depth:P.cut.depth,h:P.cut.h,ends:[P.cut.depth,P.cut.depth],door:true}};}
export function createRoundTower(buildings,groundAt,T=TOWER){
 if(!(buildings||[]).some(q=>q.id===T.id))return null;
 const [cx,cz,R]=T.drum,group=new THREE.Group();group.name='Round Tower';const lists=new Map(),get=k=>lists.get(k)||lists.set(k,[]).get(k),obstacles=[],g=(x,z)=>groundAt(x,z)||0,base=g(cx,cz),count={windows:0,porches:0,blocks:0},C=T.colour;
 const tri=(k,a,b,c)=>get(k).push(...a,...b,...c),quad=(k,a,b,c,d)=>{tri(k,a,b,c);tri(k,a,c,d);};
 // a flat shape before the drum: points [across, up] from a middle at angle `deg`, `r` metres from the drum's middle
 const face=(deg,r)=>{const a=deg*Math.PI/180,nx=Math.cos(a),nz=Math.sin(a),tx=-nz,tz=nx;return (s,y)=>[cx+nx*r+tx*s,y,cz+nz*r+tz*s];};
 const fan=(k,P,pts,mid)=>{const c=P(...mid);for(let i=0;i<pts.length;i++)tri(k,c,P(...pts[i]),P(...pts[(i+1)%pts.length]));};
 const sides=(k,P,Q,pts)=>{for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];quad(k,P(...a),P(...b),Q(...b),Q(...a));}}; // the shape's edge, back to the wall
 const arched=(s0,y0,w,h,seg=8)=>{const r=w/2,pts=[[s0-r,y0],[s0+r,y0],[s0+r,y0+h-r]];for(let j=1;j<seg;j++){const t=j/seg*Math.PI;pts.push([s0+r*Math.cos(t),y0+h-r+r*Math.sin(t)]);}pts.push([s0-r,y0+h-r]);return pts;};
 const box=(k,P,s0,y0,s1,y1)=>fan(k,P,[[s0,y0],[s1,y0],[s1,y1],[s0,y1]],[(s0+s1)/2,(y0+y1)/2]);
 const [nw,nh,no]=T.niche,[pw,ph,px]=T.pane;
 for(const deg of T.columns){const N=face(deg,R+no),B=face(deg,R-.25),G=face(deg,R+no+.03),S=face(deg,R+no+.06),own=deg===T.porch.column;
  for(let l=own?1:0;l<T.levels;l++){const y=base+T.first+l*T.pitch;
   if(own&&l===T.rebus.level){const {w,h}=T.rebus,pts=[[-w/2,y],[w/2,y],[w/2,y+h],[-w/2,y+h]];fan('rebus',N,pts,[0,y+h/2]);sides('rebus',N,B,pts); // the rebus: a dark panel with gilt figures, here plain bars
    for(const [s0,y0,s1,y1] of [[-.75,2.2,.75,2.32],[-.55,1.85,.55,1.97],[-.8,1.2,-.25,1.32],[.25,1.2,.8,1.32],[-.06,.75,.06,1.6],[-.6,.45,.6,.57]])box('gilt',G,s0,y+y0,s1,y+y1);continue;}
   const pts=arched(0,y,nw,nh,10);fan('niche',N,pts,[0,y+nh/2]);sides('niche',N,B,pts);
   for(const e of [-1,1])fan('glass',G,arched(e*px,y+T.sill,pw,ph),[e*px,y+T.sill+ph/2]);
   box('bar',S,-nw/2-.08,y-.14,nw/2+.08,y);quad('bar',S(-nw/2-.08,y),S(nw/2+.08,y),B(nw/2+.08,y),B(-nw/2-.08,y));count.windows+=2;}}
 // The porch on Købmagergade (Daniel, 28 Dec 2026: "the gates to roundtower should be open and you shouuld see inside, how it
 // goes up", "can we replicate the details of the roundtower entrance?"; looked at in the photo sphere of Oct 2023 and in
 // the photograph he sent, nothing copied from either): a rendered front under a curved gable with obelisks; a round arch of
 // rusticated sandstone blocks on banded jambs, a herm at either side; over it a crowned cartouche between two busts, a
 // wreathed medallion and a tablet at either shoulder, an urn on either haunch, a curved band under the peak (all plain: no
 // letters, no arms). The doors stand open under a dark fanlight: a whitewashed passage through the wall, and behind it
 // the spiral ramp rising to the left round the tower's core, a lit panel standing on it. The model's wall is cut out
 // behind the doorway where the houses are built in detail (towerDoorCut, arcade-cut.js); from further off the doorway is dark.
 {const P=T.porch,I=P.inside,a0=P.at*Math.PI/180,nx=Math.cos(a0),nz=Math.sin(a0),tx=-nz,tz=nx,off=P.off,W=(s,o,y)=>[cx+nx*o+tx*(s+off),y,cz+nz*o+tz*(s+off)],pf=r=>{const f=face(P.at,r);return (s,y)=>f(s+off,y);}; // s: metres to the left of the doorway's middle as one stands before it; the front is the model's own flat wall, off the drum's axis
  const F=pf(P.front),K=pf(P.back),h=P.w/2,gd=g(W(0,P.front,0)[0],W(0,P.front,0)[2]),y0=gd-.1,Y=v=>gd+v,ye=Y(P.eaves),yt=Y(P.top),hw=P.door[0]/2,ys=Y(P.door[1])-hw; // ys: where the arch springs
  const out=[[-h,y0],[h,y0],[h,ye]],N=14,gw=h*.94,gable=s=>ye+(yt-ye)*(.5-.5*Math.cos(Math.PI*(1-Math.abs(s)/gw)))**.8;for(let j=0;j<=N;j++){const s=gw*(1-2*j/N);out.push([s,gable(s)]);}out.push([-h,ye]);
  const V=p=>new THREE.Vector2(p[0],p[1]),door=arched(0,y0+.02,P.door[0],Y(P.door[1])-y0-.02,14),all=[...out,...door];
  for(const [i,j,k] of THREE.ShapeUtils.triangulateShape(out.map(V),[door.map(V)]))tri('render',F(...all[i]),F(...all[j]),F(...all[k]));sides('render',F,K,out);
  // a shape standing proud of the front: its face `d` metres out, its edge back to `d0`
  const rel=(k,pts,d,d0=0)=>{const A=pf(P.front+d),B=pf(P.front+d0),m=[0,0];for(const p of pts){m[0]+=p[0]/pts.length;m[1]+=p[1]/pts.length;}fan(k,A,pts,m);sides(k,A,B,pts);};
  const rect=(s0,ya,s1,yb)=>[[s0,ya],[s1,ya],[s1,yb],[s0,yb]],oval=(s,y,rx,ry,n=10)=>Array.from({length:n},(_,j)=>[s+rx*Math.cos(j/n*6.2832),y+ry*Math.sin(j/n*6.2832)]);
  for(let i=2;i+1<out.length;i++){const p=out[i],q=out[i+1];rel('stone',[p,q,[q[0],q[1]-.17],[p[0],p[1]-.17]],.1,-.05);} // the gable's coping
  const r0=hw+.02,r1=hw+P.ring,ring=(r,t)=>[r*Math.cos(t),ys+r*Math.sin(t)];
  for(let i=0;i<13;i++){const t0=i/13*Math.PI,t1=(i+1)/13*Math.PI,proud=i%2===0,ro2=r1+(proud?.06:0);rel(proud?'stone':'carved',[ring(r0,t0),ring(ro2,t0),ring(ro2,t1),ring(r0,t1)],proud?.24:.13); // the arch: every other block proud, a raised panel on the ones between
   if(!proud){const tm=(t0+t1)/2,w=.05;rel('stone',[ring(r0+.14,tm-w),ring(r1-.12,tm-w),ring(r1-.12,tm+w),ring(r0+.14,tm+w)],.18,.13);}}
  rel('stone',[[-.2,ys+r1-.04],[.2,ys+r1-.04],[.27,ys+r1+.52],[-.27,ys+r1+.52]],.3);rel('carved',oval(0,ys+r1+.24,.15,.19,8),.38,.3); // the keystone and its head
  for(const e of [-1,1]){
   rel('granite',rect(e*hw,y0,e*(hw+.72),Y(.45)),.3);for(let i=0;i<7;i++){const yb=Y(.45)+i*(ys-Y(.45)-.07)/7,pr=i%2===0;rel(pr?'stone':'carved',rect(e*r0,yb,e*(hw+(pr?.66:.6)),yb+(ys-Y(.45)-.07)/7),pr?.24:.13);} // the jamb: a dark foot, banded blocks
   rel('stone',rect(e*(hw-.04),ys-.07,e*(hw+.74),ys+.09),.3); // the impost
   const sc=e*(hw+.9);rel('stone',rect(sc-.19,y0,sc+.19,Y(.9)),.2);rel('carved',[[sc-.1,Y(.9)],[sc+.1,Y(.9)],[sc+.17,Y(2.02)],[sc-.17,Y(2.02)]],.2);rel('stone',oval(sc,Y(1.45),.14,.2,8),.27,.2);rel('carved',oval(sc,Y(2.2),.13,.17,8),.3,.1);rel('stone',rect(sc-.2,Y(2.38),sc+.2,Y(2.5)),.27); // the herm: a head on a tapering scrolled body
   rel('stone',rect(e*1.6,Y(3.3),e*h,Y(3.44)),.2);const tc=e*1.98;rel('stone',rect(tc-.46,Y(3.5),tc+.46,Y(4.72)),.08);rel('tablet',rect(tc-.38,Y(3.6),tc+.38,Y(4.62)),.11,.08);for(let i=0;i<6;i++)rel('carved',rect(tc-.29,Y(3.74+i*.14),tc+.29,Y(3.775+i*.14)),.115,.11); // a shelf, and on it a tablet: plain lines, no letters
   const uc=e*1.34,ub=Y(3.97);rel('carved',rect(uc-.2,ub-.1,uc+.2,ub),.3,.1);rel('stone',[[-.07,0],[.07,0],[.09,.08],[.17,.2],[.17,.3],[.08,.4],[.1,.48],[-.1,.48],[-.08,.4],[-.17,.3],[-.17,.2],[-.09,.08]].map(([a,b])=>[uc+a,ub+b]),.32,.1); // an urn on the arch's haunch
   const wc=e*1.5;{const n=12,pts=(r)=>Array.from({length:n},(_,j)=>[wc+r*Math.cos(j/n*6.2832),Y(5.25)+r*Math.sin(j/n*6.2832)]),A=pf(P.front+.2),o2=pts(.32),i2=pts(.2);for(let j=0;j<n;j++)quad('carved',A(...o2[j]),A(...o2[(j+1)%n]),A(...i2[(j+1)%n]),A(...i2[j]));sides('carved',A,F,o2);rel('stone',oval(wc,Y(5.25),.12,.14,8),.16);rel('stone',[[wc-.13,Y(5.6)],[wc+.13,Y(5.6)],[wc+.17,Y(5.74)],[wc-.17,Y(5.74)]],.18);} // a wreath with a crown over it
   const bc=e*.95;rel('carved',[[bc-.28,Y(5.2)],[bc+.28,Y(5.2)],[bc+.16,Y(5.58)],[bc-.16,Y(5.58)]],.22);rel('carved',oval(bc,Y(5.76),.15,.18,8),.3,.1);rel('stone',oval(e*.62,Y(5.02),.2,.13,8),.2); // a bust, and a scroll under it
   rel('stone',rect(e*1.95,ye-.14,e*h,ye),.16);const oc=e*(h-.24);rel('stone',rect(oc-.2,ye,oc+.2,ye+.14),.12,-.1);rel('stone',[[oc-.13,ye+.14],[oc+.13,ye+.14],[oc+.03,ye+1],[oc-.03,ye+1]],.1,-.1);} // the shoulder's cornice and its obelisk
  rel('stone',oval(0,Y(5.55),.56,.66,14),.2);rel('carved',oval(0,Y(5.55),.42,.52,14),.26,.2);rel('stone',oval(0,Y(5.55),.2,.27,10),.31,.26); // the cartouche
  rel('stone',[[-.3,Y(6.2)],[.3,Y(6.2)],[.38,Y(6.44)],[-.38,Y(6.44)]],.24);for(const s of [-.27,0,.27])rel('stone',oval(s,Y(6.52+(s?0:.05)),.07,.07,6),.24); // and its crown
  {const bw=.85,yb=s=>Y(6.6)+.18*Math.cos(s/bw*Math.PI/2),n=8;for(let i=0;i<n;i++){const s0=-bw+2*bw*i/n,s1=-bw+2*bw*(i+1)/n;rel('stone',[[s0,yb(s0)],[s1,yb(s1)],[s1,yb(s1)+.2],[s0,yb(s0)+.2]],.1);rel('carved',[[s0,yb(s0)+.075],[s1,yb(s1)+.075],[s1,yb(s1)+.125],[s0,yb(s0)+.125]],.12,.1);}} // the band under the peak: plain
  rel('stone',[[-.12,yt-.06],[.12,yt-.06],[.03,yt+.75],[-.03,yt+.75]],.1,-.12);rel('stone',oval(0,yt+.82,.08,.08,6),.1,-.06);
  // in the doorway: the transom, the fanlight over it, the two leaves swung in against the passage's walls
  const cube=(k,s0,s1,o0,o1,ya,yb)=>{const c=[[s0,o0],[s1,o0],[s1,o1],[s0,o1]];for(let j=0;j<4;j++){const p=c[j],q=c[(j+1)%4];quad(k,W(p[0],p[1],ya),W(q[0],q[1],ya),W(q[0],q[1],yb),W(p[0],p[1],yb));}quad(k,W(s0,o0,yb),W(s1,o0,yb),W(s1,o1,yb),W(s0,o1,yb));quad(k,W(s0,o0,ya),W(s1,o0,ya),W(s1,o1,ya),W(s0,o1,ya));};
  const of=P.front,fl0=Math.max(gd,base,...[[0,5],[-2,3],[3,2],[4,-1]].map(([s,o])=>g(W(s,o,0)[0],W(s,o,0)[2])))+.12; // the floor: level, over the paving (which lies a little above the ground's own height) at the highest ground under the tower; the ground rises 0.1 m from the door to the drum's middle and showed through a floor laid at the door's heightcube('leaf',-hw,hw,of-.14,of-.02,ys-.12,ys+.03); // transom and fanlight stand before the model's wall (0.2 m behind the front): they show whether or not it is cut out behind them
  {const A=pf(of-.09),B=pf(of-.07),n=12,arc=(r,j)=>[r*Math.cos(j/n*Math.PI),ys+.03+r*Math.sin(j/n*Math.PI)];fan('fanlight',A,[[-hw,ys],[hw,ys],...Array.from({length:n+1},(_,j)=>arc(hw,j))],[0,ys+.3]);
   for(let j=0;j<n;j++){quad('leaf',B(...arc(.5,j)),B(...arc(.5,j+1)),B(...arc(.6,j+1)),B(...arc(.6,j)));if(j%2===0&&j)quad('leaf',B(...arc(.6,j-.12)),B(...arc(.6,j+.12)),B(...arc(hw,j+.05)),B(...arc(hw,j-.05)));}}
  for(const e of [-1,1]){cube('leaf',e*(hw-.08),e*(hw-.02),of-.45-P.door[0]/2,of-.45,gd+.05,ys-.12);for(const [ya,yb] of [[.25,1.05],[1.2,ys-gd-.35]])cube('leaf2',e*(hw-.1),e*(hw-.08),of-.6-P.door[0]/2+.25,of-.6,Y(ya),Y(yb));}
  // the passage through the wall, and the ramp behind it: floors of dark setts, whitewash on wall and vault
  const ro=I.r[1],rc=I.r[0],pol=(deg,r,y)=>{const a=deg*Math.PI/180;return [cx+Math.cos(a)*r,y,cz+Math.sin(a)*r];},fl=deg=>fl0+Math.max(0,deg-P.at-Math.asin((hw+off)/ro)*180/Math.PI-I.flat)*Math.PI/180*I.rise,top=deg=>fl(deg)+I.clear;
  const M=10,sj=j=>-hw+2*hw*j/M,oin=s=>Math.sqrt(ro*ro-(s+off)**2),yv=s=>ys+Math.sqrt(Math.max(0,hw*hw-s*s)),dg=s=>P.at+Math.asin((s+off)/ro)*180/Math.PI,m0=dg(-hw),m1=dg(hw),d1=P.at-I.sweep[0],d2=P.at+I.sweep[1]; // m0, m1: the passage's mouth on the wall's inner face, as angles
  const om=of-.34; // the first of the passage is drawn from far off too, the rest only close by
  for(const e of [-1,1])for(const [k,oa,ob] of [['wash',of,om],['in-wash',om,oin(hw)]])quad(k,W(e*hw,oa,y0),W(e*hw,ob,y0),W(e*hw,ob,ys),W(e*hw,oa,ys));
  for(let j=0;j<M;j++){const a=sj(j),b=sj(j+1);quad('wash',W(a,of,yv(a)),W(b,of,yv(b)),W(b,om,yv(b)),W(a,om,yv(a)));quad('in-wash',W(a,om,yv(a)),W(b,om,yv(b)),W(b,oin(b),yv(b)),W(a,oin(a),yv(a)));quad('in-setts',W(a,of+.45,gd+.03),W(b,of+.45,gd+.03),W(b,of,fl0),W(a,of,fl0));quad('in-setts',W(a,of,fl0),W(b,of,fl0),W(b,oin(b),fl0),W(a,oin(a),fl0)); // a threshold up from the paving, then the floor
   quad('in-wash2',pol(dg(a),ro,yv(a)),pol(dg(b),ro,yv(b)),pol(dg(b),ro,top(dg(b))),pol(dg(a),ro,top(dg(a))));} // the wall over the passage's mouth
  const spans=[];for(const [u,v,n,open] of [[d1,m0,4,false],[m0,m1,5,true],[m1,d2,Math.ceil((d2-m1)/8),false]])for(let i=0;i<n;i++)spans.push([u+(v-u)*i/n,u+(v-u)*(i+1)/n,open]);
  for(const [d,e,open] of spans){quad('in-setts',pol(d,rc,fl(d)),pol(e,rc,fl(e)),pol(e,ro,fl(e)),pol(d,ro,fl(d)));quad('in-wash2',pol(d,rc,top(d)),pol(e,rc,top(e)),pol(e,ro,top(e)),pol(d,ro,top(d)));
   quad('in-wash2',pol(d,rc,fl(d)-.1),pol(e,rc,fl(e)-.1),pol(e,rc,top(e)),pol(d,rc,top(d)));if(!open)quad('in-wash2',pol(d,ro,fl(d)-.1),pol(e,ro,fl(e)-.1),pol(e,ro,top(e)),pol(d,ro,top(d)));}
  quad('in-wash2',pol(d1,rc,fl0-.1),pol(d1,ro,fl0-.1),pol(d1,ro,top(d1)),pol(d1,rc,top(d1)));quad('in-dim',pol(d2,rc,fl(d2)-.1),pol(d2,ro,fl(d2)-.1),pol(d2,ro,top(d2)),pol(d2,rc,top(d2))); // to the right the ramp's foot ends at a wall; to the left it goes on up out of sight
  {const d=d1+.8,m=(rc+ro)/2;quad('in-iron',pol(d,m-.95,fl0+.85),pol(d,m+.95,fl0+.85),pol(d,m+.95,fl0+2.2),pol(d,m-.95,fl0+2.2));quad('in-glow',pol(d+.5,m-.8,fl0+1),pol(d+.5,m+.8,fl0+1),pol(d+.5,m+.8,fl0+2.05),pol(d+.5,m-.8,fl0+2.05));} // the ticket window in that wall, lit
  {const [ld,lr,lw,lh]=I.panel,c=pol(P.at+ld,lr,0),y=fl(P.at+ld),p=(s,o,yy)=>[c[0]+tx*s+nx*o,yy,c[2]+tz*s+nz*o];quad('in-glow',p(-lw/2,0,y+.3),p(lw/2,0,y+.3),p(lw/2,0,y+.3+lh),p(-lw/2,0,y+.3+lh));quad('in-iron',p(-lw/2-.03,-.06,y),p(lw/2+.03,-.06,y),p(lw/2+.03,-.06,y+.36+lh),p(-lw/2-.03,-.06,y+.36+lh));} // the lit panel standing on the ramp
  {const hr=I.rail,rib=(a,b)=>quad('in-iron',[a[0],a[1]-.025,a[2]],[b[0],b[1]-.025,b[2]],[b[0],b[1]+.025,b[2]],[a[0],a[1]+.025,a[2]]);rib(W(hw-.06,of-.5-P.door[0]/2,fl0+hr),W(hw-.06,oin(hw)+.05,fl0+hr));for(let d=m1+1;d<d2-4;d+=6)rib(pol(d,ro-.07,fl(d)+hr),pol(Math.min(d2-4,d+6),ro-.07,fl(Math.min(d2-4,d+6))+hr));} // a handrail on the left
  fan('dark',pf(of-.15),arched(0,y0,P.door[0],Y(P.door[1])-y0,12),[0,Y(P.door[1]/2)]); // where the wall is not cut out: the doorway dark, before that wall
  // the drum's foot: a pale rendered plinth with a sloped top, round the wall the street sees (the church stands against the rest)
  {const L=T.plinth,ph=L.h,gy=(x,r)=>g(pol(x,r,0)[0],pol(x,r,0)[2]);for(const [u,v,k] of L.arcs){const r=R+L.proud[k],n=Math.ceil((v-u)/5);for(let i=0;i<n;i++){const d=u+(v-u)*i/n,e=u+(v-u)*(i+1)/n;quad('plinth',pol(d,r,gy(d,r)-.15),pol(e,r,gy(e,r)-.15),pol(e,r,base+ph),pol(d,r,base+ph));quad('plinth',pol(d,r,base+ph),pol(e,r,base+ph),pol(e,R-.15,base+ph+.2),pol(d,R-.15,base+ph+.2));}
    for(const d of [u,v])quad('plinth',pol(d,r,base-.25),pol(d,R-.3,base-.25),pol(d,R-.3,base+ph+.1),pol(d,r,base+ph));}}
  const ring2=[F(-h,0),F(h,0),K(h,0),K(-h,0)].map(p=>[p[0],p[2]]),xs=ring2.map(p=>p[0]),zs=ring2.map(p=>p[1]);obstacles.push({id:'round-tower-porch',kind:'monument',name:'the Round Tower\'s porch',rings:[ring2],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:P.top});count.porches++;}
 // the deck on top (the model's is the roof's copper green) and the iron railing on its rim
 {const {y,r:[r0,r1]}=T.deck,n=40;for(let i=0;i<n;i++){const a=i/n*6.2832,b=(i+1)/n*6.2832,p=(r,t)=>[cx+Math.cos(t)*r,y,cz+Math.sin(t)*r];quad('deck',p(r0,a),p(r0,b),p(r1,b),p(r1,a));}
  const L=T.rail,m=L.posts;for(let i=0;i<m;i++){const a=i/m*6.2832,b=(i+1)/m*6.2832,p=(t,yy,r=L.r)=>[cx+Math.cos(t)*r,yy,cz+Math.sin(t)*r],w=.012;
   quad('iron',p(a-w,L.y),p(a+w,L.y),p(a+w,L.y+L.h),p(a-w,L.y+L.h));for(const f of [.5,1])quad('iron',p(a,L.y+L.h*f-.035),p(b,L.y+L.h*f-.035),p(b,L.y+L.h*f+.035),p(a,L.y+L.h*f+.035));
   quad('iron',p(a,L.y+.04),p((a+b)/2,L.y+L.h*.5),p((a+b)/2+w,L.y+L.h*.5),p(a+w,L.y+.04));quad('iron',p(b,L.y+.04),p((a+b)/2,L.y+L.h*.5),p((a+b)/2-w,L.y+L.h*.5),p(b-w,L.y+.04));}} // lattice: a leaning bar either way under the middle rail
 // the bronze: a long open curl, thick at its foot and drawn in to a tip, lying on a rough granite slab
 {const U=T.sculpture,[x,z]=U.at,y=g(x,z),ux=Math.cos(U.yaw),uz=Math.sin(U.yaw),vx=-uz,vz=ux,[sl,sw,sh]=U.slab,W=(s,o,hh)=>[x+ux*s+vx*o,y+hh,z+uz*s+vz*o];
  const c=[[-sl/2,-sw/2],[sl/2-.12,-sw/2+.06],[sl/2,sw/2-.1],[-sl/2+.1,sw/2]];for(let j=0;j<4;j++){const p=c[j],q=c[(j+1)%4];quad('granite',W(p[0],p[1],-.05),W(q[0],q[1],-.05),W(q[0],q[1],sh),W(p[0],p[1],sh));}quad('granite',W(...c[0],sh),W(...c[1],sh),W(...c[2],sh),W(...c[3],sh));
  const steps=18,seg=8,rings=[];for(let i=0;i<=steps;i++){const f=i/steps,t=(-55+f*290)*Math.PI/180,rad=U.thick[0]+(U.thick[1]-U.thick[0])*f**.8,grow=1-.2*f,ps=-Math.cos(t)*U.curl[0]*grow,ph2=sh+U.thick[0]*.75+U.curl[1]+Math.sin(t)*U.curl[1]*grow,ring=[];
   for(let j=0;j<seg;j++){const a=j/seg*6.2832,rr=Math.cos(a)*rad;ring.push(W(ps-Math.cos(t)*rr,Math.sin(a)*rad*1.25,ph2+Math.sin(t)*rr));}rings.push(ring);}
  for(let i=0;i<steps;i++)for(let j=0;j<seg;j++)quad('bronze',rings[i][j],rings[i][(j+1)%seg],rings[i+1][(j+1)%seg],rings[i+1][j]);
  for(const ring of [rings[0],rings.at(-1)]){const m=ring.reduce((s,p)=>s.map((v,k)=>v+p[k]/seg),[0,0,0]);for(let j=0;j<seg;j++)tri('bronze',m,ring[j],ring[(j+1)%seg]);}
  const o=c.map(([s,q])=>{const p=W(s,q,0);return [p[0],p[2]];}),xs=o.map(p=>p[0]),zs=o.map(p=>p[1]);obstacles.push({id:'round-tower-sculpture',kind:'monument',name:'Vandkunst',rings:[o],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:sh+U.curl[1]*2+U.thick[0]});}
 // the granite blocks: rough-hewn, a seat's height, each a little out of square
 for(const [i,[x,z,yaw,L,W2,H]] of T.blocks.entries()){const y=g(x,z)-.05,ux=Math.cos(yaw),uz=Math.sin(yaw),vx=-uz,vz=ux,k=.06+(i*37%10)/100,c=[[-L/2,-W2/2],[L/2-k,-W2/2+k],[L/2,W2/2-k/2],[-L/2+k,W2/2]].map(([s,o])=>[x+ux*s+vx*o,z+uz*s+vz*o]),top=y+.05+H;
  for(let j=0;j<4;j++){const p=c[j],q=c[(j+1)%4];quad('granite',[p[0],y,p[1]],[q[0],y,q[1]],[q[0],top-((j+1)%2)*.04,q[1]],[p[0],top-(j%2)*.04,p[1]]);}
  quad('granite',[c[0][0],top,c[0][1]],[c[1][0],top-.04,c[1][1]],[c[2][0],top,c[2][1]],[c[3][0],top-.04,c[3][1]]);
  const xs=c.map(p=>p[0]),zs=c.map(p=>p[1]);obstacles.push({id:`round-tower-block-${i}`,kind:'bench',name:'granite block',rings:[c],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:H});count.blocks++;}
 const flat=(color,rough=.9)=>new THREE.MeshStandardMaterial({color,roughness:rough,side:THREE.DoubleSide}),lit=(color,glow=color,k=.3)=>new THREE.MeshStandardMaterial({color,emissive:glow,emissiveIntensity:k,roughness:1,side:THREE.DoubleSide}); // lit: the inside has its own lamps, and stands in the tower's shadow all day
 const mats={niche:flat(C.niche),glass:new THREE.MeshStandardMaterial({color:C.glass,roughness:.25,metalness:.2,side:THREE.DoubleSide}),bar:flat(C.bar),render:flat(C.render),stone:flat(C.stone),carved:flat(C.carved),tablet:flat(C.tablet,.6),dark:new THREE.MeshBasicMaterial({color:C.dark,side:THREE.DoubleSide}),rebus:flat(C.rebus),gilt:new THREE.MeshStandardMaterial({color:C.gilt,roughness:.4,metalness:.6,side:THREE.DoubleSide}),deck:flat(C.deck,1),iron:flat(C.iron,.6),bronze:new THREE.MeshStandardMaterial({color:C.bronze,roughness:.55,metalness:.45,side:THREE.DoubleSide}),granite:flat(C.granite,1),
  wash:lit(C.wash),wash2:lit(C.wash2,C.lamp,.34),setts:lit(C.setts,C.setts,.22),glow:new THREE.MeshBasicMaterial({color:C.glow,side:THREE.DoubleSide}),dim:new THREE.MeshBasicMaterial({color:C.dim,side:THREE.DoubleSide}),leaf:flat(C.leaf,.7),leaf2:flat(C.leaf2,.7),fanlight:flat(C.fanlight,.6),plinth:flat(C.plinth)};
 // The inside is drawn close by only, where the model's wall is cut out behind the doorway; from further off a dark doorway stands in for it
 const door={part:'kk-'+T.id,state:null},inside=new THREE.Group(),far=new THREE.Group();inside.name='Round Tower inside';far.name='Round Tower doorway from afar';
 for(const [k,list] of lists){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(list,3));geo.computeVertexNormals();const m=new THREE.Mesh(geo,mats[k.replace(/^in-/,'')]);m.name='Round Tower '+k;m.receiveShadow=k!=='dark';m.castShadow=k==='bronze'||k==='granite'||k==='render'||k==='plinth';(k.startsWith('in-')?inside:k==='dark'?far:group).add(m);}
 {const P=T.porch,a=P.at*Math.PI/180,c=[cx+Math.cos(a)*P.front-Math.sin(a)*P.off,base+1.5,cz+Math.sin(a)*P.front+Math.cos(a)*P.off],lod=new THREE.LOD();lod.name='Round Tower doorway';lod.position.set(...c);for(const q of [inside,far])q.position.set(-c[0],-c[1],-c[2]);lod.addLevel(inside,0);lod.addLevel(far,P.inside.near);group.add(lod);
  // The wall behind the doorway is cut out only in the tower's detailed build (main.js tells this door when that part lands: `state` is its
  // shared state, `detailed` while it is the one drawn). Seen through the uncut wall of the plain shell the doorway was bricked up, so the
  // inside is drawn only then, and no further off than `near`; otherwise the doorway is dark.
  const at=new THREE.Vector3(...c);lod.update=camera=>{const open=door.state?.detailed===true&&camera.position.distanceTo(at)<P.inside.near;inside.visible=open;far.visible=!open;};inside.visible=false;}
 return {group,obstacles,centre:[cx,cz],radius:R,count,door};
}
