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
import {produceBatch,fillColour} from './market-produce.js';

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
 lantern:{n:3,w:4.6,h:2,in:2.2},door:{w:2.6,h:2.55,out:1.1},
 parasol:{every:6.4,out:3.4,size:3.3,pole:2.45,rise:.7,cloth:'#dcd8cc',end:4,near:2.2,street:7.5}, // near: metres out on a street side (a carriageway within `street` of the wall): the register's bicycle racks stand 4.5 to 5.1 m from Hal 2's wall on Linnésgade, and a table at 3.4 m had its bench in their wheels
table:{l:1.8,w:.72,h:.74,seat:.44,wood:'#9a7b55'},
 column:{w:.7,h:6.2,disc:.95,out:7},
 steel:'#2c3033',panel:'#5d646a',glassTint:'#9fbccb',
 hut:{h:2.7,over:.35,sill:.95,head:2.2,awning:.9,cloth:'#3f6b52'},tree:{reach:16,height:5.4},glassClear:.2,
 names:['OST & SMØR','HAVETS FISK','BRØDHULEN','KAFFEBAREN','VINKÆLDEREN','GRØNT & FRUGT','BLOMSTER','SMØRREBRØD','CHOKOLADE','KRYDDERIER','TE & URTER','PASTA','SLAGTEREN','SAFT & JUICE','TAPAS','OLIVEN & OLIE','SUPPEKØKKENET','NØDDER','KAGEBAGEREN','GRØD'],
 };
// The doors of a wall, by bay: a long wall has two, a quarter of its bays in from each end (where the footways of the
// map end at the real halls' walls: 13.4 to 15.3 m from the middle, on all four long sides); an end wall one, in its middle.
export function hallDoors(bays,long){const k=Math.floor(bays/4);return long?[...new Set([k,bays-1-k])]:[Math.floor(bays/2)];}
// A door's middle along its wall: in a long wall it stands HALL.door.out towards the wall's nearer end within its bay,
// which is where the footways end (11.6 to 12.2 m and 40.4 to 40.9 m along the 51 m walls; the bays' middles are 12.8 and 38.4).
export function doorAt(i,bays,bw,long){return (i+.5)*bw+(long&&bays>2?(i<bays/2?-1:1)*HALL.door.out:0);}
// Inside a hall. "doors should be open to the halls and you should be able to see inside, but not enter. See the
// stalls" (Daniel, 27 Dec 2026). One aisle down the middle from end door to end door, a way across at each pair of side
// doors, and a stall behind every other bay of the long walls: a counter on the aisle with its goods on it and the
// stall's name on a beam over it, a table in the middle, a low counter against the glass, shelves on the wall to the
// next stall, lamps on cords, a seller, buyers in the aisle. Nothing in here is solid: the hall's footprint is.
export const INSIDE={floor:.11,aisle:3.2,counter:[.8,.95],back:[.25,.6,.9],island:[2.6,1.5,.8],wall:[2.3,.1,1.1,1.3],side:[.7,1.2],shelf:[.28,.85,.45,3],beam:[2.4,2.86,.12],
 lamp:[2.35,.17,.2],range:50,lit:.22,ground:'#b4afa3',top:'#d9d2c0',unit:'#3a3f43',partition:'#ddd6c6',glow:'#ffe7b0',cord:'#22262b',
 accents:['#2f5a44','#7a2f2a','#27405e','#8a6a45','#4a3f5a','#b98a2e']};
// What a stall shows, by its name: three displays (the counter's left, middle and right; the other counters repeat them).
// heap: a kind of market-produce.js. wheels: round things lying (cheeses, cakes, tins, pots), [colours, radius, height].
export const GOODS={
 'OST & SMØR':[['wheels',['#e9c45a','#f0d67a','#d9a441'],.13,.09],['wheels',['#f3e6b8','#e9c45a'],.09,.07],['boxes',['#f1e7c2','#e9d58f','#d9b65a']]],
 'HAVETS FISK':[['fish',['#b9c2c8','#9aa7b0','#e58f7a']],['fish',['#e58f7a','#f0a48e','#c9d0d4']],['wheels',['#d8dde0'],.1,.05]],
 'BRØDHULEN':[['loaves',['#b9853f','#a8742f','#c9964e']],['wheels',['#c9964e','#b9853f'],.1,.06],['loaves',['#d9a85e','#8a5a2a']]],
 'KAFFEBAREN':[['machine'],['wheels',['#f1ece0','#e8dcc8'],.035,.07],['wheels',['#c98a5a','#8a5a3a','#e9d2a8'],.09,.05]],
 'VINKÆLDEREN':[['bottles',['#2f4a32','#3b2a22','#5a2a2f']],['bottles',['#5a2a2f','#2f4a32','#c9b87a']],['boxes',['#8a6a45','#7a5a38']]],
 'GRØNT & FRUGT':[['heap','red apples'],['heap','oranges'],['heap','cucumbers']],
 'BLOMSTER':[['flowers'],['flowers'],['flowers']],
 'SMØRREBRØD':[['trays',['#c8402f','#e9b93a','#3f8f58','#f0ead6']],['trays',['#e58f7a','#a8c45a','#f0d24a']],['wheels',['#f1ece0'],.11,.02]],
 'CHOKOLADE':[['boxes',['#5a3a26','#3b2418','#8a5a3a','#c9a06a']],['trays',['#5a3a26','#3b2418','#e9d2a8']],['boxes',['#7a2f2a','#c9a06a','#3b2418']]],
 'KRYDDERIER':[['bowls',['#c8402f','#e9b93a','#e07c3a','#8a5a2a','#5d8f3a']],['bowls',['#b33a2b','#f0d24a','#6a4a2a','#d9702e']],['bottles',['#8a5a2a','#c8402f','#e9b93a']]],
 'TE & URTER':[['wheels',['#27405e','#2f5a44','#7a2f2a','#b98a2e'],.055,.13],['heap','herbs'],['bowls',['#5d8f3a','#8a6a45','#3f6b3a']]],
 'PASTA':[['bowls',['#f0dc9a','#e9cf7a','#d9b65a']],['boxes',['#f0dc9a','#c8402f','#3f8f58']],['heap','tomatoes']],
 'SLAGTEREN':[['trays',['#b33a3a','#c9565a','#8a2a2a']],['loaves',['#8a2a2a','#a83a34','#6a2424']],['trays',['#d98a86','#b33a3a']]],
 'SAFT & JUICE':[['bottles',['#e8892b','#c8402f','#8fb84a','#f0d24a']],['heap','oranges'],['heap','lemons']],
 'TAPAS':[['bowls',['#4a5a2a','#2a2a22','#c8402f','#e9d2a8']],['trays',['#b33a3a','#e9d2a8','#4a5a2a']],['bottles',['#2f4a32','#c9b87a']]],
 'OLIVEN & OLIE':[['bowls',['#4a5a2a','#2a2a22','#6a7a3a']],['bottles',['#c9b040','#8a9a3a','#2f4a32']],['bowls',['#6a7a3a','#4a5a2a']]],
 'SUPPEKØKKENET':[['wheels',['#3b3f42','#55595c'],.17,.24],['wheels',['#f1ece0'],.07,.05],['loaves',['#b9853f','#c9964e']]],
 'NØDDER':[['bowls',['#8a5a2a','#a8742f','#6a4a2a','#c9a06a']],['bowls',['#c9a06a','#7a4a22','#e9d2a8']],['boxes',['#8a6a45','#c9a06a']]],
 'KAGEBAGEREN':[['wheels',['#e9a0b0','#f1e7c2','#8a5a3a','#f0d67a'],.1,.07],['trays',['#e9a0b0','#f1e7c2','#c8402f']],['wheels',['#8a5a3a','#f1e7c2'],.1,.07]],
 'GRØD':[['wheels',['#3b3f42'],.16,.22],['bowls',['#e9dcc0','#c98a5a','#c23a5a']],['wheels',['#f1ece0'],.07,.05]]};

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
 // what the crates hold (market-produce.js): on the table, and the large things in the crates on the ground
 kinds:['red apples','oranges','cucumbers','tomatoes','lettuce','lemons','carrots','peppers','bananas','green apples','aubergines','clementines','potatoes','cauliflower','pears','leeks','strawberries','red onions','courgettes','broccoli','onions','blueberries','beetroot','herbs','raspberries'],
 big:['pumpkins','cabbage','melons','potatoes','red cabbage','cauliflower','onions','lettuce'],fill:.12,range:75,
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

// One display on a counter (GOODS): the rectangle a0..a1 by b0..b1 of the counter's top, K(a,b,dy) the world point over it.
// yaw: the turn that sets a lying piece along +b. -> the pieces put down.
function show(B,spec,K,a0,a1,b0,b1,yaw,seed,coarse=false){
 const [type,x,r=.1,h=.06]=spec,R=B.rnd(seed),pick=l=>l[Math.floor(R()*l.length)],before=B.count,wide=coarse?1.5:1,mid=[(a0+a1)/2,(b0+b1)/2];
 const cells=(da,db,fn)=>{const na=Math.max(1,Math.floor((a1-a0)/(da*wide))),nb=Math.max(1,Math.floor((b1-b0)/(db*wide)));for(let i=0;i<na;i++)for(let j=0;j<nb;j++)fn(a0+(a1-a0)*(i+.5)/na,b0+(b1-b0)*(j+.5)/nb);};
 if(type==='heap'){B.piece('box',K(mid[0],mid[1],.035),yaw,[a1-a0,.07,b1-b0],MARKET.wood);B.heap(x,{K:(a,o,dy)=>K(a,o,.05+dy),a0:a0+.03,a1:a1-.03,o0:b0+.03,o1:b1-.03,yaw,seed,size:coarse?1.5:1.2,top:0,round:1});}
 else if(type==='wheels')cells(Math.max(2*r*1.15,.17),Math.max(2*r*1.15,.17),(a,b)=>{B.piece('wheel',K(a,b,h/2),0,[r,h,r],pick(x));if(R()<.3)B.piece('wheel',K(a,b,h*1.5),0,[r*.96,h,r*.96],pick(x));});
 else if(type==='bottles')cells(.15,.15,(a,b)=>B.piece('bottle',K(a,b,0),R()*6,[.036,.31,.036],pick(x)));
 else if(type==='loaves')cells(.14,.32,(a,b)=>B.piece('bead',K(a,b,.05),yaw+(R()-.5)*.3,[.058,.045,.14],pick(x),.9+R()*.2));
 else if(type==='fish'){B.piece('box',K(mid[0],mid[1],.03),yaw,[a1-a0,.06,b1-b0],'#eef2f4');cells(.3,.09,(a,b)=>B.piece('bead',K(a,b,.075),yaw+Math.PI/2+(R()-.5)*.25,[.034,.02,.13],pick(x)));}
 else if(type==='boxes')cells(.18,.18,(a,b)=>{const hh=.08+R()*.14;B.piece('box',K(a,b,hh/2),yaw,[.12,hh,.12],pick(x));});
 else if(type==='trays')cells(.36,.28,(a,b)=>{B.piece('box',K(a,b,.012),yaw,[.32,.024,.24],'#e8e2d2');for(let i=0;i<6;i++)B.piece('nub',K(a+(i%3-1)*.095,b+(i<3?-.055:.055),.04),R()*6,[.04,.022,.04],pick(x));});
 else if(type==='bowls')cells(.27,.27,(a,b)=>{B.piece('wheel',K(a,b,.03),0,[.105,.06,.105],'#e8e2d2');B.piece('bead',K(a,b,.062),R()*6,[.092,.036,.092],pick(x));});
 else if(type==='flowers')cells(.27,.27,(a,b)=>{B.piece('wheel',K(a,b,.12),0,[.09,.24,.09],'#4a4f52');B.piece('bead',K(a,b,.3),R()*6,[.1,.08,.1],'#3f7d4a');B.piece('head',K(a,b,.4),R()*6,[.13,.07,.13],pick(MARKET.flowers));});
 else if(type==='machine'){B.piece('box',K(mid[0],mid[1],.21),yaw,[Math.min(.7,a1-a0),.42,Math.min(.4,b1-b0)],'#8a8f93');cells(.14,9,(a)=>B.piece('wheel',K(a,b0+.07,.035),0,[.03,.07,.03],'#f1ece0'));}
 return B.count-before;
}
// buildings: the pack's (or [{id,rings}]); groundAt(x,z); trees: the mapped trees (a stall keeps clear of one).
// -> {group, hidden (model part ids not to draw), halls, count, obstacles, people (records for createInstancedPeople)}
export function createMarketHalls(buildings,groundAt,{ids=MARKET_HALLS,huts=MARKET_HUTS,trees=null,road=null,coarse=false}={}){ // road(x,z): is this carriageway. coarse: fewer, larger pieces of produce (a phone)
 const group=new THREE.Group();group.name='Market halls';const lists=new Map(),get=k=>lists.get(k)||lists.set(k,[]).get(k),pictures=[],H=HALL,hidden=[],halls=[],count={bays:0,doors:0,parasols:0,tables:0,lanterns:0,huts:0,stalls:0,crates:0,pieces:0,inside:0,goods:0},people=[],facing=(fx,fz)=>Math.atan2(-fx,-fz);
 const quad=(k,a,b,c,d)=>get(k).push(...a,...b,...c,...a,...c,...d),obstacles=[];
 const bins=new Map(),bin=key=>bins.get(key)||bins.set(key,produceBatch()).get(key); // the pieces of produce and goods, by the part of the market they lie in: each part is drawn only from near
 const solid=(kind,ring,height)=>{const xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);obstacles.push({id:`hall-${kind}-${obstacles.length}`,kind,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height});}; // a table and the sign column are solid: the car does not drive through them
 const found=ids.map(id=>buildings.find(b=>b.id===id)).filter(b=>b?.rings?.[0]?.length>3);
 for(const [n,b] of found.entries()){const F=hallFrame(b.rings[0]),g=Math.max(...[[-1,-1],[1,-1],[1,1],[-1,1],[0,0]].map(([i,j])=>groundAt(...F.at(i*F.L/2,j*F.W/2))||0)),P=(s,t,y)=>{const [x,z]=F.at(s,t);return [x,g+y,z];};
  hidden.push('kk-'+b.id);halls.push({id:b.id,...F,y:g});const inside=[]; // a stall's place behind each bay of the long walls that is not a door
  // a box in the hall's frame
  const box=(k,sa,sb,ta,tb,y0,y1)=>{quad(k,P(sa,ta,y1),P(sb,ta,y1),P(sb,tb,y1),P(sa,tb,y1));for(const [[s0,t0],[s1,t1]] of [[[sa,ta],[sb,ta]],[[sb,ta],[sb,tb]],[[sb,tb],[sa,tb]],[[sa,tb],[sa,ta]]])quad(k,P(s0,t0,y0),P(s1,t1,y0),P(s1,t1,y1),P(s0,t0,y1));};
  // the four walls: each a run of bays between posts. side: along s at t=±W/2, or along t at s=±L/2
  const walls=[{len:F.L,p:(q,o,y)=>P(q-F.L/2,-F.W/2-o,y),yaw:Math.atan2(-F.v[0],-F.v[1]),out:[-F.v[0],-F.v[1]]},{len:F.L,p:(q,o,y)=>P(F.L/2-q,F.W/2+o,y),yaw:Math.atan2(F.v[0],F.v[1]),out:F.v},
   {len:F.W,p:(q,o,y)=>P(-F.L/2-o,F.W/2-q,y),yaw:Math.atan2(-F.u[0],-F.u[1]),out:[-F.u[0],-F.u[1]]},{len:F.W,p:(q,o,y)=>P(F.L/2+o,q-F.W/2,y),yaw:Math.atan2(F.u[0],F.u[1]),out:F.u}];
  let sign=n*7;
  for(const [w,wall] of walls.entries()){const bays=Math.max(1,Math.round(wall.len/H.bay)),bw=wall.len/bays,doors=hallDoors(bays,w<2);
   const strip=(k,q0,q1,o,y0,y1)=>quad(k,wall.p(q0,o,y0),wall.p(q1,o,y0),wall.p(q1,o,y1),wall.p(q0,o,y1));
   strip('panel',0,wall.len,0,H.band[1],H.eaves);strip('steel',0,wall.len,.02,H.band[0],H.band[1]);strip('steel',0,wall.len,.02,0,H.glass[0]); // the grey panels to the eaves, the sign band, the sill
   for(let i=0;i<=bays;i++){const q=bw*i,h=H.post/2;for(const [qa,qb,oa,ob] of [[q-h,q+h,.06,.06],[q-h,q-h,0,.06],[q+h,q+h,0,.06]])quad('steel',wall.p(qa,oa,0),wall.p(qb,ob,0),wall.p(qb,ob,H.eaves),wall.p(qa,oa,H.eaves));} // posts
   for(let i=1;i<bays;i++)strip('joint',bw*i-.03,bw*i+.03,.012,H.band[1],H.eaves); // the panels' joints
   for(let i=0;i<bays;i++){const q0=bw*i+H.post/2,q1=bw*(i+1)-H.post/2,door=doors.includes(i);count.bays++;
    if(door){const c=doorAt(i,bays,bw,w<2),d=H.door.w/2,e=d-.012;count.doors++;strip('glass',q0,c-d,.01,H.glass[0],H.glass[1]);strip('glass',c+d,q1,.01,H.glass[0],H.glass[1]);
     // the door stands open: its two leaves folded back into the hall, the way in clear to look through
     for(const k of [-1,1]){quad('doorGlass',wall.p(c+k*d,-.02,.04),wall.p(c+k*d,-d,.04),wall.p(c+k*d,-d,H.door.h),wall.p(c+k*d,-.02,H.door.h));
      for(const [oa,ob,y0,y1] of [[-.02,-d,.04,.1],[-.02,-d,H.door.h-.06,H.door.h],[-d+.05,-d,.04,H.door.h],[-.02,-.07,.04,H.door.h]])quad('steel',wall.p(c+k*e,oa,y0),wall.p(c+k*e,ob,y0),wall.p(c+k*e,ob,y1),wall.p(c+k*e,oa,y1));}
     for(const [qa,qb,y0,y1] of [[c-d-.06,c-d,0,H.glass[1]],[c+d,c+d+.06,0,H.glass[1]],[c-d,c+d,H.door.h,H.glass[1]]])strip('steel',qa,qb,.045,y0,y1);
     pictures.push({text:'TORVEHAL '+(n+1),p:wall.p(c,.05,(H.band[0]+H.band[1])/2),w:Math.min(q1-q0-.4,3.6),h:(H.band[1]-H.band[0])*.7,yaw:wall.yaw});continue;}
    strip('glass',q0,q1,.01,H.glass[0],H.glass[1]); // clear glass: the stall behind it is built, not painted on the pane
    strip('steel',(q0+q1)/2-.025,(q0+q1)/2+.025,.03,H.glass[0],H.glass[1]); // one mullion a bay
    const name=H.names[sign++%H.names.length];pictures.push({text:name,p:wall.p((q0+q1)/2,.05,(H.band[0]+H.band[1])/2),w:Math.min(q1-q0-.5,name.length*.3+.5),h:(H.band[1]-H.band[0])*.7,yaw:wall.yaw});
    if(w<2)inside.push({w,i,name,q0:bw*i,q1:bw*(i+1),low:i===0?'end':doors.includes(i-1)?'way':null,high:i===bays-1?'end':doors.includes(i+1)?'way':null});}
   // parasols with a picnic table under each, in a row along the wall (not before the door)
   const P_=H.parasol,m=Math.max(1,Math.floor((wall.len-2)/P_.every));
   // a street side: the tables stand nearer the wall, clear of the racks along the kerb
   let out=P_.out;if(road)for(const f of [.25,.5,.75])for(let d=3;d<=P_.street;d+=.5){const [x,,z]=wall.p(wall.len*f,d,0);if(road(x,z)){out=P_.near;break;}}if(out===P_.near)count.streetSides=(count.streetSides||0)+1;
   for(let i=0;i<m;i++){const q=wall.len/2+(i-(m-1)/2)*P_.every;if(doors.some(d=>Math.abs(q-doorAt(d,bays,bw,w<2))<H.door.w/2+1.2))continue;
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
  // inside: the floor, and a stall behind each bay
  {const I=INSIDE,fl=I.floor,D=F.W/2-I.aisle/2,k=c=>'in:'+c;quad(k(I.ground),P(-F.L/2+.1,-F.W/2+.1,fl),P(F.L/2-.1,-F.W/2+.1,fl),P(F.L/2-.1,F.W/2-.1,fl),P(-F.L/2+.1,F.W/2-.1,fl));
   for(const st of inside){const wall=walls[st.w],at=(q,e,y)=>wall.p(q,-e,fl+y),inw=[-wall.out[0],-wall.out[1]],yaw=Math.atan2(inw[0],inw[1]),B=bin(`h${n}${st.w}${st.i<5?0:1}`),seed=n*1000+st.w*100+st.i*7+1,goods=GOODS[st.name]||GOODS['GRØNT & FRUGT'],accent=I.accents[(st.i*3+st.w*2+n)%I.accents.length];count.inside++;
    const slab=(c,qa,qb,ea,eb,y0,y1)=>{quad(k(c),at(qa,ea,y1),at(qb,ea,y1),at(qb,eb,y1),at(qa,eb,y1));for(const [[a0,b0],[a1,b1]] of [[[qa,ea],[qb,ea]],[[qb,ea],[qb,eb]],[[qb,eb],[qa,eb]],[[qa,eb],[qa,ea]]])quad(k(c),at(a0,b0,y0),at(a1,b1,y0),at(a1,b1,y1),at(a0,b0,y1));};
    const counter=(c,qa,qb,ea,eb,h)=>{slab(c,qa,qb,ea,eb,0,h);slab(I.top,qa-.03,qb+.03,ea-.03,eb+.03,h,h+.04);return h+.04;};
    const qa=st.q0+(st.low?.3:.12),qb=st.q1-(st.high?.3:.12),mid=(st.q0+st.q1)/2,[cd,ch]=I.counter,[bo,bd,bh]=I.back,[iw,idp,ih]=I.island;
    // the counter on the aisle, three displays on it; the beam over it with the stall's name, towards the aisle
    {const y=counter(accent,qa,qb,D-cd,D,ch),w=(qb-qa)/3;for(let j=0;j<3;j++)count.goods+=show(B,goods[j],(a,o,dy)=>at(a,o,y+dy),qa+w*j+.08,qa+w*(j+1)-.08,D-cd+.08,D-.08,yaw,seed+j,coarse);
     slab(I.unit,qa,qb,D-I.beam[2]-.02,D-.02,I.beam[0],I.beam[1]);pictures.push({text:st.name,p:at(mid,D-.012,(I.beam[0]+I.beam[1])/2),w:Math.min(qb-qa-.5,st.name.length*.3+.5),h:(I.beam[1]-I.beam[0])*.72,yaw});}
    // the low counter against the glass, seen from the street
    {const y=counter(I.unit,qa,qb,bo,bo+bd,bh),w=(qb-qa)/2;for(let j=0;j<2;j++)count.goods+=show(B,goods[2-j*2],(a,o,dy)=>at(a,o,y+dy),qa+w*j+.1,qa+w*(j+1)-.1,bo+.06,bo+bd-.06,yaw,seed+5+j,coarse);}
    // the table in the middle
    {const e0=D/2-idp/2,y=counter(MARKET.wood,mid-iw/2,mid+iw/2,e0,e0+idp,ih),w=iw/2;for(let j=0;j<2;j++)count.goods+=show(B,goods[1+j],(a,o,dy)=>at(a,o,y+dy),mid-iw/2+w*j+.08,mid-iw/2+w*(j+1)-.08,e0+.08,e0+idp-.08,yaw,seed+9+j,coarse);}
    // towards a way across or the end glass: a counter along that side. Towards the next stall: a wall with shelves
    for(const [side,what] of [[-1,st.low],[1,st.high]]){const edge=side<0?st.q0:st.q1;
     if(what){const [sw,sin]=I.side,q0=edge-side*(what==='end'?.25:.12),q1=q0-side*sw,y=counter(accent,Math.min(q0,q1),Math.max(q0,q1),bo+bd+sin,D-cd-sin,ch),ya=Math.atan2(wall.out[1]*side,-wall.out[0]*side);
      count.goods+=show(B,goods[1],(a,o,dy)=>at(o,a,y+dy),bo+bd+sin+.1,D-cd-sin-.1,Math.min(q0,q1)+.07,Math.max(q0,q1)-.07,ya,seed+13+side,coarse);continue;}
     if(side<0)continue; // the wall between two stalls is the lower one's high side
     const [wh,wt,w0,w1]=I.wall,[sd,sy,sgap,sn]=I.shelf;slab(I.partition,edge-wt/2,edge+wt/2,w0,D-w1,0,wh);
     for(const f of [-1,1])for(let j=0;j<sn;j++){const y=sy+sgap*j,q0=edge+f*wt/2,q1=q0+f*sd;slab(MARKET.wood,Math.min(q0,q1),Math.max(q0,q1),w0+.15,D-w1-.15,y-.03,y);
      const R=B.rnd(seed+31+j+(f>0?50:0)),own=f<0?goods:GOODS[inside.find(o=>o.w===st.w&&o.i===st.i+1)?.name]||goods,cols=own.flatMap(g=>Array.isArray(g[1])?g[1]:[]).concat(I.accents);
      for(let e=w0+.3;e<D-w1-.25;e+=coarse?.5:.3){const hh=.1+R()*.16;B.piece('box',at((q0+q1)/2,e,y+hh/2),yaw,[.13,hh,.12],cols[Math.floor(R()*cols.length)]);count.goods++;}}}
    // lamps on cords: over the counter, the table and the back
    for(const [q,e] of [[mid-1.4,D-cd/2],[mid,D-cd/2],[mid+1.4,D-cd/2],[mid-.7,D/2],[mid+.7,D/2],[mid,bo+bd/2]]){const [ly,lr,lh]=I.lamp,up=H.eaves-fl-ly-lh/2;B.piece('lamp',at(q,e,ly),0,[lr,lh,lr],I.glow);B.piece('wheel',at(q,e,ly+lh/2+up/2),0,[.008,up,.008],I.cord);}
    // a seller behind the counter, and at every other stall a buyer before it in the aisle
    const sell=at(mid+((st.i*5+st.w)%3-1)*.8,D-cd-.55,0),buy=at(mid+((st.i*3+n)%3-1)*.9,D+.6,0);people.push({x:sell[0],z:sell[2],heading:facing(inw[0],inw[1]),walking:false});
    if((st.i+st.w+n)%2===0)people.push({x:buy[0],z:buy[2],heading:facing(wall.out[0],wall.out[1]),walking:false});
    if(st.i%3===1){const back=at(mid+.9,bo+bd+.5,0);people.push({x:back[0],z:back[2],heading:facing(wall.out[0],wall.out[1]),walking:false});}}}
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
  for(const st of plan.stalls){const c=st.at(0,M.depth/2),gy=groundAt(c[0],c[1])||0,K=(a,o,y)=>{const q=st.at(a,o);return [q[0],gy+y,q[1]];},h=M.wide/2,top=o=>M.table[0]+(M.table[1]-M.table[0])*o/M.depth,cloth='colour:'+M.cloths[(st.i+(st.side>0?1:0))%2],yaw=Math.atan2(st.out[0],st.out[1]),B=bin(`m${st.side>0?1:0}${st.s<0?0:1}`),size=coarse?1.35:1;count.stalls++;
   quad('colour:'+M.wood,K(-h,0,top(0)),K(h,0,top(0)),K(h,M.depth,top(M.depth)),K(-h,M.depth,top(M.depth))); // the sloping table
   quad('colour:'+M.skirt,K(-h,M.depth,0),K(h,M.depth,0),K(h,M.depth,top(M.depth)),K(-h,M.depth,top(M.depth)));for(const a of [-h,h])quad('colour:'+M.skirt,K(a,0,0),K(a,M.depth,0),K(a,M.depth,top(M.depth)),K(a,0,top(0))); // its cloth to the ground
   const [nx,nz]=M.crates,cw=(M.wide-.24)/nx,cd=(M.depth-.16)/nz;
   for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const a0=-h+.12+cw*i+.04,a1=-h+.12+cw*(i+1)-.04,o0=.08+cd*j+.03,o1=.08+cd*(j+1)-.03,kind=M.kinds[(i*7+j*5+st.i*3+(st.side>0?4:0))%M.kinds.length],f=M.fill;count.crates++;
    quad('colour:'+fillColour(kind),K(a0,o0,top(o0)+f),K(a1,o0,top(o0)+f),K(a1,o1,top(o1)+f),K(a0,o1,top(o1)+f)); // the crate's floor, in the shade of what lies on it
    count.pieces+=B.heap(kind,{K:(a,o,dy)=>K(a,o,top(o)+f+dy),a0:a0+.015,a1:a1-.015,o0:o0+.015,o1:o1-.015,yaw,seed:st.i*97+i*13+j*5+(st.side>0?1000:1),size}); // what is in the crate, piece by piece
    quad('colour:'+M.wood,K(a0,o1,top(o1)),K(a1,o1,top(o1)),K(a1,o1,top(o1)+.2),K(a0,o1,top(o1)+.2));for(const a of [a0,a1])quad('colour:'+M.wood,K(a,o0,top(o0)),K(a,o1,top(o1)),K(a,o1,top(o1)+.2),K(a,o0,top(o0)+.2));} // the crate's front and sides
   for(const [a,o,y] of [[-h,0,M.canopy[0]],[h,0,M.canopy[0]],[-h,M.depth,M.canopy[1]],[h,M.depth,M.canopy[1]]])for(const [da,dob] of [[.03,0],[0,.03]])quad('steel',K(a-da,o-dob,0),K(a+da,o+dob,0),K(a+da,o+dob,y),K(a-da,o-dob,y)); // four thin posts
   const f=M.depth+M.over,slope=(M.canopy[1]-M.canopy[0])/M.depth,cy=o=>M.canopy[0]+slope*o;
   quad(cloth,K(-h-.15,-.2,cy(-.2)),K(h+.15,-.2,cy(-.2)),K(h+.15,f,cy(f)),K(-h-.15,f,cy(f)));quad(cloth,K(-h-.15,f,cy(f)-.24),K(h+.15,f,cy(f)-.24),K(h+.15,f,cy(f)),K(-h-.15,f,cy(f))); // the awning and its valance
   {const [fd,fh,fn]=M.front,w=M.wide/fn;for(let i=0;i<fn;i++){const a0=-h+w*i+.07,a1=-h+w*(i+1)-.07,o0=M.depth+.06,o1=M.depth+fd,kind=M.big[(i*3+st.i*5+(st.side>0?2:7))%M.big.length],lie=o=>fh-.09-.1*(o-o0)/(o1-o0);count.crates++;
     quad('colour:'+fillColour(kind),K(a0,o0,lie(o0)),K(a1,o0,lie(o0)),K(a1,o1,lie(o1)),K(a0,o1,lie(o1)));count.pieces+=B.heap(kind,{K:(a,o,dy)=>K(a,o,lie(o)+dy),a0:a0+.02,a1:a1-.02,o0:o0+.02,o1:o1-.02,yaw,seed:st.i*89+i*17+(st.side>0?2000:3),size,top:0});quad('colour:'+M.wood,K(a0,o1,0),K(a1,o1,0),K(a1,o1,fh-.1),K(a0,o1,fh-.1));for(const a of [a0,a1])quad('colour:'+M.wood,K(a,o0,0),K(a,o1,0),K(a,o1,fh-.1),K(a,o0,fh));}} // crates on the ground before the table, tipped toward the buyer
   const sell=st.at(0,-.5),buy=st.at(.5,M.depth+M.front[0]+.55);people.push({x:sell[0],z:sell[1],heading:facing(st.out[0],st.out[1]),walking:false});if((st.i+(st.side>0?1:0))%2===0)people.push({x:buy[0],z:buy[1],heading:facing(-st.out[0],-st.out[1]),walking:false});
   solid('stall',st.ring,M.table[0]);}}
 const flat=(color,roughness=.8)=>new THREE.MeshStandardMaterial({color,roughness,side:THREE.DoubleSide}),lit=color=>new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide});
 const glow=color=>new THREE.MeshStandardMaterial({color,roughness:.9,emissive:color,emissiveIntensity:INSIDE.lit,side:THREE.DoubleSide}); // inside a hall: lit by its lamps as well as by the day
 const mats={counter:lit('#f2e2bd'),hutCloth:flat(H.hut.cloth,.95),steel:flat(H.steel,.6),panel:flat(H.panel,.85),joint:flat('#33383c',.8),glass:new THREE.MeshStandardMaterial({color:H.glassTint,roughness:.08,metalness:.1,transparent:true,opacity:H.glassClear,depthWrite:false,side:THREE.DoubleSide}),doorGlass:new THREE.MeshStandardMaterial({color:H.glassTint,roughness:.08,metalness:.1,transparent:true,opacity:H.glassClear+.12,depthWrite:false,side:THREE.DoubleSide}),cloth:flat(H.parasol.cloth,.95),wood:flat(H.table.wood,.9),lantern:new THREE.MeshStandardMaterial({color:H.glassTint,roughness:.25,metalness:.1,side:THREE.DoubleSide}),lanternEnd:flat('#8aa7b5',.3),disc:lit('#c8312b')};
 for(const [k,list] of lists){if(!list.length)continue;const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(list,3));geometry.computeVertexNormals();const colon=k.indexOf(':'),within=k.startsWith('in:'),m=new THREE.Mesh(geometry,within?glow(k.slice(colon+1)):colon>0?flat(k.slice(colon+1),.9):mats[k]);m.name='Hall '+(within?'inside':colon>0?'colour':k);m.castShadow=!within&&k!=='glass'&&k!=='doorGlass'&&k!=='disc';m.receiveShadow=!within;if(k==='glass'||k==='doorGlass')m.renderOrder=2;group.add(m);} // inside: lit as by its lamps, not in the roof's shadow
 // the produce and the goods: each part of the market its own batch, gone beyond its range (THREE.LOD with an empty far level, as the railway's masts)
 for(const [key,B] of bins){const open=key[0]==='m',ms=B.meshes({name:open?'Market produce':'Hall goods',receive:open});if(!ms.length)continue;const c=new THREE.Vector3(),near=new THREE.Group(),lod=new THREE.LOD();
  for(const m of ms)c.add(m.boundingSphere.center);c.multiplyScalar(1/ms.length);for(const m of ms){m.position.set(-c.x,-c.y,-c.z);near.add(m);}
  lod.position.copy(c);lod.addLevel(near,0);lod.addLevel(new THREE.Object3D(),open?MARKET.range:INSIDE.range);lod.name=open?'Market produce':'Hall goods';group.add(lod);}
 const rooms=new Map(),boards=new Map();
 for(const p of pictures){if(p.text){const wide=p.w/p.h,key=p.text,map=boards.get(key)??boards.set(key,board(p.text,H.steel,'#f1ece0',wide)).get(key);if(!map)continue;const m=new THREE.Mesh(new THREE.PlaneGeometry(p.w,p.h),new THREE.MeshBasicMaterial({map}));m.position.set(...p.p);m.rotation.y=p.yaw;m.name='Hall sign';group.add(m);continue;}
  const map=rooms.get(p.room)??rooms.set(p.room,room(p.room)).get(p.room);if(!map)continue;const [a,b,c,d]=p.quad,geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));
  const m=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}));m.name='Hall stall';group.add(m);}
 return {group,hidden,halls,count,obstacles,people,signs:pictures.filter(p=>p.text).map(p=>p.text)};
}
