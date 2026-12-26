// Torvehallerne's two market halls and what stands round them (docs/places/torvehallerne.md).
//
// "Torvehallerne the same, inspect and build" (Daniel, 25 Dec 2026). The city model has each hall as a plain block
// 8.9 m high, which the game dressed as a two-storey office with chimneys, on slab paving with park trees. In
// reality (street views of Apr 2026 from all four streets, visitors' panoramas between the halls and inside one):
// two long sheds of dark steel and glass, glass to door height with the stalls lit behind it, a sign over each
// stall, dark grey panels above to the eaves, a row of glazed lanterns along the roof; pale square parasols with
// picnic tables in rows along every side, and a tall sign column at the mouth of the open market on Vendersgade.
//
// A hall is drawn from its mapped outline (the pack's building, by id): its long axis and its size are the
// outline's own. The model's part of the same id is not drawn (main.js placeHidden), the mapped footprint stays
// solid: the halls are not walked into yet. Names on the signs are made up; no real stall's name or mark.
import * as THREE from 'three';
import {board,room} from './shops.js';

export const MARKET_HALLS=['osm-way-129196987','osm-way-129196988'];
// The four small sales huts at the open market's Vendersgade end. The game drew each mapped 4 m square as a brick house
// with painted windows; they are market kiosks: a dark box with a counter open on each side under a green awning.
export const MARKET_HUTS=['osm-way-1172761541','osm-way-1173378434','osm-way-1173378435','osm-way-1173378436'];
// main.js, before the houses are built: the huts' mapped footprints are neither drawn nor solid as houses (b.gone); the
// kiosks drawn here are solid themselves.
export function hideMarketHuts(buildings,ids=MARKET_HUTS){let n=0;for(const b of buildings)if(ids.includes(b.id)){b.gone=true;n++;}return n;}
// The trees round the halls are pollarded planes, small and knobbly, not park trees 12 m high: the unnamed mapped trees
// within HALL.tree.reach of a hall get a plane's name and a pollard's height (the tree builder sizes a tree to its height).
export function hallTrees(trees,buildings,{ids=MARKET_HALLS,reach=HALL.tree.reach,height=HALL.tree.height}={}){
 const frames=ids.map(id=>buildings.find(b=>b.id===id)).filter(b=>b?.rings?.[0]?.length>3).map(b=>hallFrame(b.rings[0]));let n=0;
 for(const t of trees||[]){if(t.species||t.height||!t.p)continue;if(frames.some(F=>{const dx=t.p[0]-F.c[0],dz=t.p[1]-F.c[1];return Math.abs(dx*F.u[0]+dz*F.u[1])<F.L/2+reach&&Math.abs(dx*F.v[0]+dz*F.v[1])<F.W/2+reach;})){t.species='Platanus × hispanica';t.height=height;t.pollard=true;n++;}}
 return n;
}
export const HALL={eaves:5,glass:[.12,2.7],band:[2.7,3.2],bay:5.1,post:.2,over:.5,roof:.22,
 lantern:{n:3,w:4.6,h:2,in:2.2},door:{w:2.6,h:2.55},
 parasol:{every:6.4,out:3.4,size:3.3,pole:2.45,rise:.7,cloth:'#dcd8cc',end:4,near:2.2,street:7.5}, // near: metres out on a street side (a carriageway within `street` of the wall): the register's bicycle racks stand 4.5 to 5.1 m from Hal 2's wall on Linnésgade, and a table at 3.4 m had its bench in their wheels
table:{l:1.8,w:.72,h:.74,seat:.44,wood:'#9a7b55'},
 column:{w:.7,h:6.2,disc:.95,out:7},
 steel:'#2c3033',panel:'#5d646a',glassTint:'#9fbccb',
 hut:{h:2.7,over:.35,sill:.95,head:2.2,awning:.9,cloth:'#3f6b52'},tree:{reach:16,height:5.4},
 names:['OST & SMØR','HAVETS FISK','BRØDHULEN','KAFFEBAREN','VINKÆLDEREN','GRØNT & FRUGT','BLOMSTER','SMØRREBRØD','CHOKOLADE','KRYDDERIER','TE & URTER','PASTA','SLAGTEREN','SAFT & JUICE','TAPAS','OLIVEN & OLIE','SUPPEKØKKENET','NØDDER','KAGEBAGEREN','GRØD'],
 rooms:['market','cafe','grocer','coffee','market','juice','grocer','burger','market','tea']};

// The hall's own frame from its outline: its middle, its long axis u and the axis across v, its length and width.
// at(s,t): s along (-L/2..L/2), t across (-W/2..W/2).
export function hallFrame(ring){
 const pts=ring.length>1&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1]?ring.slice(0,-1):ring.slice();let best=0,ux=1,uz=0;
 for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l>best){best=l;ux=(b[0]-a[0])/l;uz=(b[1]-a[1])/l;}}
 let s0=Infinity,s1=-Infinity,t0=Infinity,t1=-Infinity;for(const [x,z] of pts){const s=x*ux+z*uz,t=-x*uz+z*ux;s0=Math.min(s0,s);s1=Math.max(s1,s);t0=Math.min(t0,t);t1=Math.max(t1,t);}
 if(t1-t0>s1-s0){[ux,uz]=[-uz,ux];[s0,s1,t0,t1]=[t0,t1,-s1,-s0];} // the long axis is the longer extent
 const cs=(s0+s1)/2,ct=(t0+t1)/2,c=[cs*ux-ct*uz,cs*uz+ct*ux],vx=-uz,vz=ux;
 return {c,u:[ux,uz],v:[vx,vz],L:s1-s0,W:t1-t0,at:(s,t)=>[c[0]+ux*s+vx*t,c[1]+uz*s+vz*t]};
}

// The open market between the two halls: "in the middle at torvehallerne there's a fruit and veggie market, a huge one
// between the two halls and at the israel plads end there's some flower shops" (Daniel, 26 Dec 2026). An island of
// stalls down the middle of the 22 m between the halls: two rows back to back, the sellers in the spine between them,
// each stall a sloping table of crates under an awning, more crates on the ground before it, facing a hall across an
// aisle; the stalls stand side by side, with one way across in the middle.
// The flower shops are the four kiosks at the Vendersgade end (the end towards Israels Plads), below.
export const MARKET={in:5,spine:1.3,depth:1.6,wide:3,pitch:3.14,cross:1,table:[1,.72],canopy:[3.05,2.55],over:.85,crates:[4,3],front:[.7,.42,3],
 cloths:['#e8e2d0','#3f6b52'],skirt:'#2f5a44',wood:'#8a6a45',
 produce:['#c8402f','#e9b93a','#3f8f58','#e07c3a','#7b3f7a','#a8c45a','#d9553a','#f0d24a','#5d8f3a','#b33a2b'],
 flowers:['#d94f7a','#e8b53a','#f1ede4','#c8402f','#8a5fb5','#e58a3a','#e06aa0','#f3d36b']};
// Where the stalls stand. trees: a stall with a mapped tree in it is left out. -> {stalls:[{i,side,s,ring,at,out}], centre, u, v, length}
export function marketPlan(buildings,{ids=MARKET_HALLS,trees=null}={},M=MARKET){
 const [A,B]=ids.map(id=>buildings.find(b=>b.id===id)).filter(b=>b?.rings?.[0]?.length>3).map(b=>hallFrame(b.rings[0]));if(!A||!B)return {stalls:[],length:0};
 const c=[(A.c[0]+B.c[0])/2,(A.c[1]+B.c[1])/2],[ux,uz]=A.u,[vx,vz]=A.v,at=(s,t)=>[c[0]+ux*s+vx*t,c[1]+uz*s+vz*t],length=Math.min(A.L,B.L)-2*M.in,n=Math.max(0,Math.floor(length/M.pitch)),stalls=[];
 for(let i=0;i<n;i++){if(M.cross&&Math.abs(i-(n-1)/2)<M.cross/2+(n%2?0:.5))continue;const s=(i-(n-1)/2)*M.pitch; // the way across in the middle: one stall's place (two where the count is even)
  for(const side of [-1,1]){const t0=side*M.spine,t1=side*(M.spine+M.depth+M.front[0]),mid=at(s,(t0+t1)/2);if(trees?.some(t=>t.p&&Math.hypot(t.p[0]-mid[0],t.p[1]-mid[1])<M.wide/2+1))continue;
   stalls.push({i,side,s,ring:[at(s-M.wide/2,t0),at(s+M.wide/2,t0),at(s+M.wide/2,t1),at(s-M.wide/2,t1)],at:(a,o)=>at(s+a,side*(M.spine+o)),out:[vx*side,vz*side]});}}
 return {stalls,centre:c,u:[ux,uz],v:[vx,vz],length};
}
// A point on the island of stalls (main-furniture.js: a mapped bench or bin there is left out).
export function inMarket(plan,x,z,pad=.6,M=MARKET){if(!plan?.stalls?.length)return false;const dx=x-plan.centre[0],dz=z-plan.centre[1],s=dx*plan.u[0]+dz*plan.u[1],t=dx*plan.v[0]+dz*plan.v[1];return Math.abs(s)<plan.length/2+pad&&Math.abs(t)<M.spine+M.depth+M.over+pad;}

// buildings: the pack's (or [{id,rings}]); groundAt(x,z); trees: the mapped trees (a stall keeps clear of one).
// -> {group, hidden (model part ids not to draw), halls, count, obstacles, people (records for createInstancedPeople)}
export function createMarketHalls(buildings,groundAt,{ids=MARKET_HALLS,huts=MARKET_HUTS,trees=null,road=null}={}){ // road(x,z): is this carriageway
 const group=new THREE.Group();group.name='Market halls';const lists=new Map(),get=k=>lists.get(k)||lists.set(k,[]).get(k),pictures=[],H=HALL,hidden=[],halls=[],count={bays:0,parasols:0,tables:0,lanterns:0,huts:0,stalls:0,crates:0},people=[],facing=(fx,fz)=>Math.atan2(-fx,-fz);
 const quad=(k,a,b,c,d)=>get(k).push(...a,...b,...c,...a,...c,...d),obstacles=[];
 const solid=(kind,ring,height)=>{const xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);obstacles.push({id:`hall-${kind}-${obstacles.length}`,kind,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height});}; // a table and the sign column are solid: the car does not drive through them
 const found=ids.map(id=>buildings.find(b=>b.id===id)).filter(b=>b?.rings?.[0]?.length>3);
 for(const [n,b] of found.entries()){const F=hallFrame(b.rings[0]),g=Math.max(...[[-1,-1],[1,-1],[1,1],[-1,1],[0,0]].map(([i,j])=>groundAt(...F.at(i*F.L/2,j*F.W/2))||0)),P=(s,t,y)=>{const [x,z]=F.at(s,t);return [x,g+y,z];};
  hidden.push('kk-'+b.id);halls.push({id:b.id,...F,y:g});
  // a box in the hall's frame
  const box=(k,sa,sb,ta,tb,y0,y1)=>{quad(k,P(sa,ta,y1),P(sb,ta,y1),P(sb,tb,y1),P(sa,tb,y1));for(const [[s0,t0],[s1,t1]] of [[[sa,ta],[sb,ta]],[[sb,ta],[sb,tb]],[[sb,tb],[sa,tb]],[[sa,tb],[sa,ta]]])quad(k,P(s0,t0,y0),P(s1,t1,y0),P(s1,t1,y1),P(s0,t0,y1));};
  // the four walls: each a run of bays between posts. side: along s at t=±W/2, or along t at s=±L/2
  const walls=[{len:F.L,p:(q,o,y)=>P(q-F.L/2,-F.W/2-o,y),yaw:Math.atan2(-F.v[0],-F.v[1]),out:[-F.v[0],-F.v[1]]},{len:F.L,p:(q,o,y)=>P(F.L/2-q,F.W/2+o,y),yaw:Math.atan2(F.v[0],F.v[1]),out:F.v},
   {len:F.W,p:(q,o,y)=>P(-F.L/2-o,F.W/2-q,y),yaw:Math.atan2(-F.u[0],-F.u[1]),out:[-F.u[0],-F.u[1]]},{len:F.W,p:(q,o,y)=>P(F.L/2+o,q-F.W/2,y),yaw:Math.atan2(F.u[0],F.u[1]),out:F.u}];
  let sign=n*7;
  for(const [w,wall] of walls.entries()){const bays=Math.max(1,Math.round(wall.len/H.bay)),bw=wall.len/bays,mid=Math.floor(bays/2);
   const strip=(k,q0,q1,o,y0,y1)=>quad(k,wall.p(q0,o,y0),wall.p(q1,o,y0),wall.p(q1,o,y1),wall.p(q0,o,y1));
   strip('panel',0,wall.len,0,H.band[1],H.eaves);strip('steel',0,wall.len,.02,H.band[0],H.band[1]);strip('steel',0,wall.len,.02,0,H.glass[0]); // the grey panels to the eaves, the sign band, the sill
   for(let i=0;i<=bays;i++){const q=bw*i,h=H.post/2;for(const [qa,qb,oa,ob] of [[q-h,q+h,.06,.06],[q-h,q-h,0,.06],[q+h,q+h,0,.06]])quad('steel',wall.p(qa,oa,0),wall.p(qb,ob,0),wall.p(qb,ob,H.eaves),wall.p(qa,oa,H.eaves));} // posts
   for(let i=1;i<bays;i++)strip('joint',bw*i-.03,bw*i+.03,.012,H.band[1],H.eaves); // the panels' joints
   for(let i=0;i<bays;i++){const q0=bw*i+H.post/2,q1=bw*(i+1)-H.post/2,door=i===mid;count.bays++;
    if(door){const c=(q0+q1)/2,d=H.door.w/2;strip('glassDark',q0,c-d,.01,H.glass[0],H.glass[1]);strip('glassDark',c+d,q1,.01,H.glass[0],H.glass[1]);strip('doorGlass',c-d,c+d,.03,.04,H.door.h);
     for(const [qa,qb,y0,y1] of [[c-d-.06,c-d,0,H.door.h+.06],[c+d,c+d+.06,0,H.door.h+.06],[c-.03,c+.03,0,H.door.h],[c-d,c+d,H.door.h,H.door.h+.06]])strip('steel',qa,qb,.045,y0,y1);
     pictures.push({text:'TORVEHAL '+(n+1),p:wall.p(c,.05,(H.band[0]+H.band[1])/2),w:Math.min(q1-q0-.4,3.6),h:(H.band[1]-H.band[0])*.7,yaw:wall.yaw});continue;}
    pictures.push({room:H.rooms[(sign+w)%H.rooms.length],quad:[wall.p(q0,.01,H.glass[0]),wall.p(q1,.01,H.glass[0]),wall.p(q1,.01,H.glass[1]),wall.p(q0,.01,H.glass[1])]});
    strip('steel',(q0+q1)/2-.025,(q0+q1)/2+.025,.03,H.glass[0],H.glass[1]); // one mullion a bay
    const name=H.names[sign++%H.names.length];pictures.push({text:name,p:wall.p((q0+q1)/2,.05,(H.band[0]+H.band[1])/2),w:Math.min(q1-q0-.5,name.length*.3+.5),h:(H.band[1]-H.band[0])*.7,yaw:wall.yaw});}
   // parasols with a picnic table under each, in a row along the wall (not before the door)
   const P_=H.parasol,m=Math.max(1,Math.floor((wall.len-2)/P_.every));
   // a street side: the tables stand nearer the wall, clear of the racks along the kerb
   let out=P_.out;if(road)for(const f of [.25,.5,.75])for(let d=3;d<=P_.street;d+=.5){const [x,,z]=wall.p(wall.len*f,d,0);if(road(x,z)){out=P_.near;break;}}if(out===P_.near)count.streetSides=(count.streetSides||0)+1;
   for(let i=0;i<m;i++){const q=wall.len/2+(i-(m-1)/2)*P_.every;if(Math.abs(q-(mid+.5)*bw)<H.door.w/2+1.2)continue;
    const [x,,z]=wall.p(q,out,0),gy=groundAt(x,z)||g,at=(a,o,y)=>{const p=wall.p(q+a,out+o,0);return [p[0],gy+y,p[2]];},h=P_.size/2,T=H.table;count.parasols++;count.tables++;
    const rod=(k,a,o,w2,y0,y1)=>{for(const [[a0,o0],[a1,o1]] of [[[a-w2,o-w2],[a+w2,o-w2]],[[a+w2,o-w2],[a+w2,o+w2]],[[a+w2,o+w2],[a-w2,o+w2]],[[a-w2,o+w2],[a-w2,o-w2]]])quad(k,at(a0,o0,y0),at(a1,o1,y0),at(a1,o1,y1),at(a0,o0,y1));};
    rod('steel',0,0,.035,0,P_.pole+P_.rise); // the pole through the table's middle
    const c0=at(-h,-h,P_.pole),c1=at(h,-h,P_.pole),c2=at(h,h,P_.pole),c3=at(-h,h,P_.pole),tc=at(0,0,P_.pole+P_.rise);
    for(const [a,b2] of [[c0,c1],[c1,c2],[c2,c3],[c3,c0]])get('cloth').push(...a,...b2,...tc);
    // the table: a top on two trestles, a bench on each long side
    const slab=(k,a0,a1,o0,o1,y0,y1)=>{quad(k,at(a0,o0,y1),at(a1,o0,y1),at(a1,o1,y1),at(a0,o1,y1));for(const [[p0,r0],[p1,r1]] of [[[a0,o0],[a1,o0]],[[a1,o0],[a1,o1]],[[a1,o1],[a0,o1]],[[a0,o1],[a0,o0]]])quad(k,at(p0,r0,y0),at(p1,r1,y0),at(p1,r1,y1),at(p0,r0,y1));};
    slab('wood',-T.l/2,T.l/2,-T.w/2,T.w/2,T.h-.05,T.h);for(const o of [-T.w/2-.42,T.w/2+.14])slab('wood',-T.l/2,T.l/2,o,o+.28,T.seat-.04,T.seat);
    for(const a of [-T.l/2+.2,T.l/2-.26])slab('wood',a,a+.06,-T.w/2-.42,T.w/2+.42,0,T.seat-.04),slab('wood',a,a+.06,-.2,.2,T.seat-.04,T.h-.05);
    solid('table',[at(-T.l/2,-T.w/2-.42,0),at(T.l/2,-T.w/2-.42,0),at(T.l/2,T.w/2+.42,0),at(-T.l/2,T.w/2+.42,0)].map(p=>[p[0],p[2]]),T.h);}}
  // the roof: a dark slab over the eaves, and the glazed lanterns along it
  box('steel',-F.L/2-H.over,F.L/2+H.over,-F.W/2-H.over,F.W/2+H.over,H.eaves,H.eaves+H.roof);
  const Ln=H.lantern,pitch=F.W/Ln.n,y0=H.eaves+H.roof,s0=-F.L/2+Ln.in,s1=F.L/2-Ln.in;
  for(let k=0;k<Ln.n;k++){const t=-F.W/2+pitch*(k+.5),a=t-Ln.w/2,b2=t+Ln.w/2;count.lanterns++;
   quad('lantern',P(s0,a,y0),P(s1,a,y0),P(s1,t,y0+Ln.h),P(s0,t,y0+Ln.h));quad('lantern',P(s1,b2,y0),P(s0,b2,y0),P(s0,t,y0+Ln.h),P(s1,t,y0+Ln.h)); // two glass slopes
   for(const s of [s0,s1])get('lanternEnd').push(...P(s,a,y0),...P(s,b2,y0),...P(s,t,y0+Ln.h)); // the gables
   const bars=Math.round((s1-s0)/2.5);for(let i=0;i<=bars;i++){const s=s0+(s1-s0)*i/bars;quad('steel',P(s-.04,a,y0+.02),P(s+.04,a,y0+.02),P(s+.04,t,y0+Ln.h+.02),P(s-.04,t,y0+Ln.h+.02));quad('steel',P(s-.04,b2,y0+.02),P(s+.04,b2,y0+.02),P(s+.04,t,y0+Ln.h+.02),P(s-.04,t,y0+Ln.h+.02));}
   quad('steel',P(s0,t-.06,y0+Ln.h),P(s1,t-.06,y0+Ln.h),P(s1,t+.06,y0+Ln.h+.04),P(s0,t+.06,y0+Ln.h+.04));}}
 // the sign column at the open market's mouth: between the two halls, off their south-west ends (the end nearer Vendersgade is the one further from the city's middle line here: the lower s end in both frames)
 if(halls.length===2){const [A,B]=halls,C=H.column,mx=(A.c[0]+B.c[0])/2,mz=(A.c[1]+B.c[1])/2,[ux,uz]=A.u,[vx,vz]=A.v,ends=[1,-1].map(k=>[mx+ux*k*(A.L/2+C.out),mz+uz*k*(A.L/2+C.out)]);
  const [x,z]=ends.sort((p,q)=>(q[1]-p[1]))[0],gy=groundAt(x,z)||0,h=C.w/2,K=(a,b2,y)=>[x+ux*a+vx*b2,gy+y,z+uz*a+vz*b2]; // the south-west mouth: the greater z. The column stands square to the halls
  for(const [[a0,b0],[a1,b1]] of [[[-h,-h],[h,-h]],[[h,-h],[h,h]],[[h,h],[-h,h]],[[-h,h],[-h,-h]]])quad('steel',K(a0,b0,0),K(a1,b1,0),K(a1,b1,C.h),K(a0,b0,C.h));
  quad('steel',K(-h,-h,C.h),K(h,-h,C.h),K(h,h,C.h),K(-h,h,C.h));
  for(const k of [1,-1]){const r=Math.min(C.disc,C.w-.08)/2,y=C.h-.75;for(let i=0;i<20;i++){const a0=i/20*Math.PI*2,a1=(i+1)/20*Math.PI*2;get('disc').push(...K(k*(h+.02),0,y),...K(k*(h+.02),Math.cos(a0)*r,y+Math.sin(a0)*r),...K(k*(h+.02),Math.cos(a1)*r,y+Math.sin(a1)*r));}} // the round red mark on the two faces along the market
  halls.column=[x,z];solid('column',[K(-h,-h,0),K(h,-h,0),K(h,h,0),K(-h,h,0)].map(p=>[p[0],p[2]]),C.h);}
 // the four kiosks
 for(const b of huts.map(id=>buildings.find(q=>q.id===id)).filter(q=>q?.rings?.[0]?.length>3)){const F=hallFrame(b.rings[0]),U=H.hut,g=groundAt(...F.c)||0,P=(s2,t,y)=>{const [x,z]=F.at(s2,t);return [x,g+y,z];},l=F.L/2,w=F.W/2;count.huts++;
  const sides=[[(q,o,y)=>P(q-l,-w-o,y),F.L],[(q,o,y)=>P(l-q,w+o,y),F.L],[(q,o,y)=>P(-l-o,w-q,y),F.W],[(q,o,y)=>P(l+o,q-w,y),F.W]];
  for(const [n,[p,len]] of sides.entries()){quad('steel',p(0,0,0),p(len,0,0),p(len,0,U.h),p(0,0,U.h)); // the wall
   quad('counter',p(.35,.012,U.sill),p(len-.35,.012,U.sill),p(len-.35,.012,U.head),p(.35,.012,U.head));pictures.push({room:'flowers',quad:[p(.45,.02,U.sill+.06),p(len-.45,.02,U.sill+.06),p(len-.45,.02,U.head-.06),p(.45,.02,U.head-.06)]}); // the open counter, lit
   quad('wood',p(.3,.02,U.sill-.06),p(len-.3,.02,U.sill-.06),p(len-.3,.3,U.sill),p(.3,.3,U.sill));quad('hutCloth',p(.1,.02,U.head+.35),p(len-.1,.02,U.head+.35),p(len-.1,U.awning,U.head+.02),p(.1,U.awning,U.head+.02)); // a shelf, an awning
   // a flower shop: buckets of cut flowers in two tiers before the counter, on the two long sides
   if(n<2){const out=n===0?[-F.v[0],-F.v[1]]:F.v;pictures.push({text:'BLOMSTER',p:p(len/2,U.over+.02,U.h-.02),w:Math.min(len-.6,1.9),h:.3,yaw:Math.atan2(out[0],out[1])});
    const cube=(k,q,o,w2,y0,y1)=>{quad(k,p(q-w2,o-w2,y1),p(q+w2,o-w2,y1),p(q+w2,o+w2,y1),p(q-w2,o+w2,y1));for(const [[qa,oa],[qb,ob]] of [[[q-w2,o-w2],[q+w2,o-w2]],[[q+w2,o-w2],[q+w2,o+w2]],[[q+w2,o+w2],[q-w2,o+w2]],[[q-w2,o+w2],[q-w2,o-w2]]])quad(k,p(qa,oa,y0),p(qb,ob,y0),p(qb,ob,y1),p(qa,oa,y1));};
    const bunch=(k,q,o,w0,w1,y0,y1)=>{quad(k,p(q-w1,o-w1,y1),p(q+w1,o-w1,y1),p(q+w1,o+w1,y1),p(q-w1,o+w1,y1));for(const [sa,sb] of [[[-1,-1],[1,-1]],[[1,-1],[1,1]],[[1,1],[-1,1]],[[-1,1],[-1,-1]]])quad(k,p(q+sa[0]*w0,o+sa[1]*w0,y0),p(q+sb[0]*w0,o+sb[1]*w0,y0),p(q+sb[0]*w1,o+sb[1]*w1,y1),p(q+sa[0]*w1,o+sa[1]*w1,y1));}; // a bunch: narrow at the stems, wide at the heads
    const m=Math.max(3,Math.floor((len-.4)/.42));for(const [tier,o,y] of [[0,.95,0],[1,.58,.32]]){if(tier)quad('wood',p(.2,.4,y),p(len-.2,.4,y),p(len-.2,.76,y),p(.2,.76,y)),quad('wood',p(.2,.76,0),p(len-.2,.76,0),p(len-.2,.76,y),p(.2,.76,y));
     for(let i=0;i<m;i++){const q=.2+(len-.4)*(i+.5)/m,c=MARKET.flowers[(i*3+tier*5+n*2+count.huts)%MARKET.flowers.length];cube('colour:#4a4f52',q,o,.13,y,y+.3);cube('colour:#3f7d4a',q,o,.1,y+.3,y+.44);bunch('colour:'+c,q,o,.1,.2,y+.44,y+.66);count.buckets=(count.buckets||0)+1;}}}}
  quad('steel',P(-l-U.over,-w-U.over,U.h),P(l+U.over,-w-U.over,U.h),P(l+U.over,w+U.over,U.h),P(-l-U.over,w+U.over,U.h));quad('steel',P(-l-U.over,-w-U.over,U.h+.12),P(l+U.over,-w-U.over,U.h+.12),P(l+U.over,w+U.over,U.h+.12),P(-l-U.over,w+U.over,U.h+.12));
  solid('hut',[F.at(-l,-w),F.at(l,-w),F.at(l,w),F.at(-l,w)],U.h);}
 // the fruit and vegetable market between the halls
 {const M=MARKET,plan=marketPlan(buildings,{ids,trees});
  for(const st of plan.stalls){const c=st.at(0,M.depth/2),gy=groundAt(c[0],c[1])||0,K=(a,o,y)=>{const q=st.at(a,o);return [q[0],gy+y,q[1]];},h=M.wide/2,top=o=>M.table[0]+(M.table[1]-M.table[0])*o/M.depth,cloth='colour:'+M.cloths[(st.i+(st.side>0?1:0))%2];count.stalls++;
   quad('colour:'+M.wood,K(-h,0,top(0)),K(h,0,top(0)),K(h,M.depth,top(M.depth)),K(-h,M.depth,top(M.depth))); // the sloping table
   quad('colour:'+M.skirt,K(-h,M.depth,0),K(h,M.depth,0),K(h,M.depth,top(M.depth)),K(-h,M.depth,top(M.depth)));for(const a of [-h,h])quad('colour:'+M.skirt,K(a,0,0),K(a,M.depth,0),K(a,M.depth,top(M.depth)),K(a,0,top(0))); // its cloth to the ground
   const [nx,nz]=M.crates,cw=(M.wide-.24)/nx,cd=(M.depth-.16)/nz;
   for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const a0=-h+.12+cw*i+.04,a1=-h+.12+cw*(i+1)-.04,o0=.08+cd*j+.03,o1=.08+cd*(j+1)-.03,col='colour:'+M.produce[(i*7+j*5+st.i*3+(st.side>0?4:0))%M.produce.length];count.crates++;
    quad(col,K(a0,o0,top(o0)+.2),K(a1,o0,top(o0)+.2),K(a1,o1,top(o1)+.2),K(a0,o1,top(o1)+.2)); // what is in the crate
    quad('colour:'+M.wood,K(a0,o1,top(o1)),K(a1,o1,top(o1)),K(a1,o1,top(o1)+.2),K(a0,o1,top(o1)+.2));for(const a of [a0,a1])quad('colour:'+M.wood,K(a,o0,top(o0)),K(a,o1,top(o1)),K(a,o1,top(o1)+.2),K(a,o0,top(o0)+.2));} // the crate's front and sides
   for(const [a,o,y] of [[-h,0,M.canopy[0]],[h,0,M.canopy[0]],[-h,M.depth,M.canopy[1]],[h,M.depth,M.canopy[1]]])for(const [da,dob] of [[.03,0],[0,.03]])quad('steel',K(a-da,o-dob,0),K(a+da,o+dob,0),K(a+da,o+dob,y),K(a-da,o-dob,y)); // four thin posts
   const f=M.depth+M.over,slope=(M.canopy[1]-M.canopy[0])/M.depth,cy=o=>M.canopy[0]+slope*o;
   quad(cloth,K(-h-.15,-.2,cy(-.2)),K(h+.15,-.2,cy(-.2)),K(h+.15,f,cy(f)),K(-h-.15,f,cy(f)));quad(cloth,K(-h-.15,f,cy(f)-.24),K(h+.15,f,cy(f)-.24),K(h+.15,f,cy(f)),K(-h-.15,f,cy(f))); // the awning and its valance
   {const [fd,fh,fn]=M.front,w=M.wide/fn;for(let i=0;i<fn;i++){const a0=-h+w*i+.07,a1=-h+w*(i+1)-.07,o0=M.depth+.06,o1=M.depth+fd,col='colour:'+M.produce[(i*3+st.i*5+(st.side>0?2:7))%M.produce.length];count.crates++;
     quad(col,K(a0,o0,fh),K(a1,o0,fh),K(a1,o1,fh-.1),K(a0,o1,fh-.1));quad('colour:'+M.wood,K(a0,o1,0),K(a1,o1,0),K(a1,o1,fh-.1),K(a0,o1,fh-.1));for(const a of [a0,a1])quad('colour:'+M.wood,K(a,o0,0),K(a,o1,0),K(a,o1,fh-.1),K(a,o0,fh));}} // crates on the ground before the table, tipped toward the buyer
   const sell=st.at(0,-.5),buy=st.at(.5,M.depth+M.front[0]+.55);people.push({x:sell[0],z:sell[1],heading:facing(st.out[0],st.out[1]),walking:false});if((st.i+(st.side>0?1:0))%2===0)people.push({x:buy[0],z:buy[1],heading:facing(-st.out[0],-st.out[1]),walking:false});
   solid('stall',st.ring,M.table[0]);}}
 const flat=(color,roughness=.8)=>new THREE.MeshStandardMaterial({color,roughness,side:THREE.DoubleSide}),lit=color=>new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide});
 const mats={counter:lit('#f2e2bd'),hutCloth:flat(H.hut.cloth,.95),steel:flat(H.steel,.6),panel:flat(H.panel,.85),joint:flat('#33383c',.8),glassDark:lit('#39464c'),doorGlass:lit('#6f8a96'),cloth:flat(H.parasol.cloth,.95),wood:flat(H.table.wood,.9),lantern:new THREE.MeshStandardMaterial({color:H.glassTint,roughness:.25,metalness:.1,side:THREE.DoubleSide}),lanternEnd:flat('#8aa7b5',.3),disc:lit('#c8312b')};
 for(const [k,list] of lists){if(!list.length)continue;const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(list,3));geometry.computeVertexNormals();const colon=k.indexOf(':'),m=new THREE.Mesh(geometry,colon>0?flat(k.slice(colon+1),.9):mats[k]);m.name='Hall '+(colon>0?'colour':k);m.castShadow=k!=='glassDark'&&k!=='doorGlass'&&k!=='disc';m.receiveShadow=true;group.add(m);}
 const rooms=new Map(),boards=new Map();
 for(const p of pictures){if(p.text){const wide=p.w/p.h,key=p.text,map=boards.get(key)??boards.set(key,board(p.text,H.steel,'#f1ece0',wide)).get(key);if(!map)continue;const m=new THREE.Mesh(new THREE.PlaneGeometry(p.w,p.h),new THREE.MeshBasicMaterial({map}));m.position.set(...p.p);m.rotation.y=p.yaw;m.name='Hall sign';group.add(m);continue;}
  const map=rooms.get(p.room)??rooms.set(p.room,room(p.room)).get(p.room);if(!map)continue;const [a,b,c,d]=p.quad,geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));
  const m=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}));m.name='Hall stall';group.add(m);}
 return {group,hidden,halls,count,obstacles,people,signs:pictures.filter(p=>p.text).map(p=>p.text)};
}
