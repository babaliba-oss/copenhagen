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
 // the rows of windows: the way each looks, as an angle from east toward south. The third is the porch's (it faces Købmagergade)
 columns:[33,78,123,168,213,264],levels:7,first:4.6,pitch:4.2,
 niche:[2.3,2.9,.16],pane:[.62,1.85,.4] /* width, height, from the niche's middle */,sill:.5,
 porch:{at:123,w:5.6,front:8.6 /* from the drum's middle */,eaves:6.2,top:8.1,arch:[3.5,5],door:[2.3,3.9],arms:[1.7,1.3],tablet:[1.05,1.5]},
 rebus:{level:6,w:2.1,h:2.7},
 deck:{y:37.7,r:[3.25,7.05]},rail:{y:38.79,r:7.5,h:.75,posts:36},
 colour:{niche:'#7d6247',glass:'#18232b',bar:'#d6cfbd',render:'#cdc8ba',stone:'#b9a98c',carved:'#8f8270',tablet:'#454b49',dark:'#17120f',rebus:'#5a3a2c',gilt:'#c9a23f',deck:'#b5ab97',iron:'#23262a',bronze:'#5b4636',granite:'#8a8580'},
 // the square: the bronze where the city's register has it, the blocks set round it by eye from the photo sphere
 sculpture:{at:[-27.1,-158.9],yaw:-1.45 /* its long side to the street */,slab:[2.6,1.2,.34],curl:[.86,.46] /* half its length, half its height */,thick:[.4,.12]},
 blocks:[[-29.4,-161.1,.35,1.7,.8,.44],[-25.3,-156.6,.3,1.3,.75,.4],[-23.6,-154.7,1.2,1.1,.7,.38]] // x, z, yaw, long, wide, high
};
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
 for(const deg of T.columns){const N=face(deg,R+no),B=face(deg,R-.25),G=face(deg,R+no+.03),S=face(deg,R+no+.06),own=deg===T.porch.at;
  for(let l=own?1:0;l<T.levels;l++){const y=base+T.first+l*T.pitch;
   if(own&&l===T.rebus.level){const {w,h}=T.rebus,pts=[[-w/2,y],[w/2,y],[w/2,y+h],[-w/2,y+h]];fan('rebus',N,pts,[0,y+h/2]);sides('rebus',N,B,pts); // the rebus: a dark panel with gilt figures, here plain bars
    for(const [s0,y0,s1,y1] of [[-.75,2.2,.75,2.32],[-.55,1.85,.55,1.97],[-.8,1.2,-.25,1.32],[.25,1.2,.8,1.32],[-.06,.75,.06,1.6],[-.6,.45,.6,.57]])box('gilt',G,s0,y+y0,s1,y+y1);continue;}
   const pts=arched(0,y,nw,nh,10);fan('niche',N,pts,[0,y+nh/2]);sides('niche',N,B,pts);
   for(const e of [-1,1])fan('glass',G,arched(e*px,y+T.sill,pw,ph),[e*px,y+T.sill+ph/2]);
   box('bar',S,-nw/2-.08,y-.14,nw/2+.08,y);quad('bar',S(-nw/2-.08,y),S(nw/2+.08,y),B(nw/2+.08,y),B(-nw/2-.08,y));count.windows+=2;}}
 // the porch on Købmagergade
 {const P=T.porch,F=face(P.at,P.front),K=face(P.at,R-.6),h=P.w/2,y0=base-.1,ye=base+P.eaves,yt=base+P.top,out=[[-h,y0],[h,y0],[h,ye]];
  for(let j=1;j<10;j++){const t=j/10*Math.PI;out.push([h*.82*Math.cos(t),ye+(yt-ye)*Math.sin(t)]);}out.push([-h,ye]); // a curved gable over square shoulders
  fan('render',F,out,[0,base+P.eaves/2]);sides('render',F,K,out);
  const A=face(P.at,P.front+.07),D=face(P.at,P.front+.12),E=face(P.at,P.front+.16);
  fan('stone',A,arched(0,y0,P.arch[0],P.arch[1]+.1,12),[0,base+P.arch[1]/2]);fan('dark',D,arched(0,y0,P.door[0],P.door[1]+.1,12),[0,base+P.door[1]/2]);
  for(let i=0;i<9;i++){const t=(i+.5)/9*Math.PI,r0=P.door[0]/2+.05,r1=P.arch[0]/2-.05,yc=base+P.door[1]-P.door[0]/2,w=.09,p=(r,dt)=>[r*Math.cos(t+dt),yc+r*Math.sin(t+dt)];fan('carved',E,[p(r0,-w),p(r1,-w),p(r1,w),p(r0,w)],p((r0+r1)/2,0));} // the arch's rusticated blocks, every other one
  for(let i=0;i<4;i++)for(const e of [-1,1]){const yb=base+.25+i*.62;box('carved',E,e*(P.door[0]/2+.08),yb,e*(P.arch[0]/2-.06),yb+.3);}
  {const [aw,ah]=P.arms,ya=base+P.arch[1]+.25,pts=[];for(let j=0;j<12;j++){const t=j/12*6.2832;pts.push([aw/2*Math.cos(t),ya+ah/2+ah/2*Math.sin(t)]);}fan('stone',D,pts,[0,ya+ah/2]);const inner=pts.map(([s,y])=>[s*.55,ya+ah/2+(y-ya-ah/2)*.6]);fan('carved',E,inner,[0,ya+ah/2]);}
  for(const e of [-1,1]){const [tw,th]=P.tablet,s=e*(h-.25-tw/2),yb=base+P.eaves-th-.3;box('stone',D,s-tw/2-.1,yb-.1,s+tw/2+.1,yb+th+.1);box('tablet',E,s-tw/2,yb,s+tw/2,yb+th);}
  const ring=[F(-h,0),F(h,0),K(h,0),K(-h,0)].map(p=>[p[0],p[2]]),xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);obstacles.push({id:'round-tower-porch',kind:'monument',name:'the Round Tower\'s porch',rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:P.top});count.porches++;}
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
 const flat=(color,rough=.9)=>new THREE.MeshStandardMaterial({color,roughness:rough,side:THREE.DoubleSide});
 const mats={niche:flat(C.niche),glass:new THREE.MeshStandardMaterial({color:C.glass,roughness:.25,metalness:.2,side:THREE.DoubleSide}),bar:flat(C.bar),render:flat(C.render),stone:flat(C.stone),carved:flat(C.carved),tablet:flat(C.tablet,.6),dark:new THREE.MeshBasicMaterial({color:C.dark,side:THREE.DoubleSide}),rebus:flat(C.rebus),gilt:new THREE.MeshStandardMaterial({color:C.gilt,roughness:.4,metalness:.6,side:THREE.DoubleSide}),deck:flat(C.deck,1),iron:flat(C.iron,.6),bronze:new THREE.MeshStandardMaterial({color:C.bronze,roughness:.55,metalness:.45,side:THREE.DoubleSide}),granite:flat(C.granite,1)};
 for(const [k,list] of lists){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(list,3));geo.computeVertexNormals();const m=new THREE.Mesh(geo,mats[k]);m.name='Round Tower '+k;m.receiveShadow=k!=='dark';m.castShadow=k==='bronze'||k==='granite'||k==='render';group.add(m);}
 return {group,obstacles,centre:[cx,cz],radius:R,count};
}
