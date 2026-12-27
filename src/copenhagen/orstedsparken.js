// Ørstedsparken: its lake and its iron footbridge (docs/places/ørstedsparken.md).
//
// "fix the bridge in the park / water looks bad there" (Daniel, 27 Dec 2026). The lake is the old moat of the city's
// rampart; the bridge over its waist is a lattice girder bridge of wrought iron, built over the gap left by Nørreport's
// gate and moved here in 1873. In the game the bridge was a strip of dark paving with black handrails lying on a dam of
// lawn that cut the lake in two, and the water stopped metres short of its shore behind a saw-toothed band of bank.
// Both came from the elevation model, which holds the bridge as a ridge and the steep banks as a long slope.
//
//  - The lake: the ground inside its mapped outline goes down to a bed under the water (terrain.js sinkLakeBed), so the
//    water lies out to its shore and under the bridge.
//  - The bridge: the mapped strip (PARK.bridge) is taken as a raised deck (terrain.js): the player and the walkers cross
//    on its planks, 3 to 4 m over the water, and nobody steps off its sides. It is drawn as it was seen (a photograph
//    from the bank and a street view along it): a plank deck between two lattice girders that are its parapets, two
//    iron trestles standing in the water near the banks, a pale stone pier at each corner of its ends.
// Positions: the pack's own (the lake's outline, the bridge's strip). Heights: the ground at the bridge's two ends.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {pointInPolygon} from '../geo.js';

export const PARK={lake:'osm-way-4215466',bridge:'osm-way-26435304',
 bed:{shallow:.35,fall:.5,deep:1.2},
 deck:{lift:.2,lie:.24,toe:.11,clear:.3,walk:3.3,plank:[.28,.03,.05],beam:[.14,.3]},             // lift over the ground at its ends; planks [wide, gap, thick]
 sill:{out:.06,in:.22,down:.4,wider:.16},                                                  // stone under each end line: [out] before it, [in] under the planks
 abutment:{from:.4,past:.8,under:.42,down:1.4,wider:.1},                                  // stone under each end, from where the deck is `from` over the bank to `past` metres out over the water
 girder:{above:1.12,below:.3,solid:.3,chord:[.1,.09],post:[.07,1.9],bar:[.035,.012,.45]}, // top chord over the deck, bottom chord under it; a post every 1.9 m; lattice bars [wide, thick, apart]
 trestle:{from:4.5,least:14,spread:.95,leg:.11,foot:[1.5,.45,.25]},              // from each shore; legs spread along the bridge at the water
 pier:[.55,1.7,.66,.12],                                                         // the stone piers at the ends [side, height, cap side, cap height]
 bushes:{step:2.3,out:[.3,1.7],r:[.7,1.35],squash:.72,clearPath:1.1,clearBridge:5.5,clearLanding:5,colours:['#2f5a2a','#3a6a30','#2a5230','#456f2c']}, // along the shore: a bush every 2.3 m, 0.3 to 1.7 m back from the water
 colour:{iron:'#2c3833',wood:'#8c7e6c',stone:'#b9b3a4',foot:'#8f8b80'}};

const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r.slice();
export const parkLake=data=>(data?.water||[]).find(w=>w.id===PARK.lake)||null;
// The lake's level: the middle one of the water levels at its outline's points (the level layer reaches onto the banks).
export function lakeLevel(lake,waterAt){const v=(lake?.rings?.[0]||[]).map(([x,z])=>waterAt(x,z)).filter(Number.isFinite).sort((a,b)=>a-b);return v.length?v[v.length>>1]:null;}
// The bed: -> {level, moved (grid samples lowered)}. sink: terrain.js sinkLakeBed. The lake is marked `soft`.
export function sinkParkLake(data,{waterAt,sink},P=PARK){const lake=parkLake(data),level=lake?lakeLevel(lake,waterAt):null;if(lake&&level!==null)lake.soft=true; /* no quay wall and no bank of stones at its edge (quay.js extractQuayEdges): they stood in the sloping lawn as dark shards along the water (seen) */return {level,moved:lake&&level!==null?sink(lake.rings,level,{...P.bed,keep:lakeLandings(data,P).map(p=>p.rings[0])}):0};}
// Paving mapped out into the lake, the bridge's strip apart: the landing at its north end. The ground under it stays.
export function lakeLandings(data,P=PARK){const lake=parkLake(data);if(!lake)return [];const b=lake.rings[0].reduce((q,[x,z])=>[Math.min(q[0],x),Math.min(q[1],z),Math.max(q[2],x),Math.max(q[3],z)],[Infinity,Infinity,-Infinity,-Infinity]);
 return (data.pavement||[]).filter(p=>p.id!==P.bridge&&p.rings?.[0]?.length>2&&p.rings[0].some(([x,z])=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]&&pointInPolygon(x,z,lake.rings)));}
// A lake with banks of earth: the bare ground beside it follows the bank down (main.js gives the ground's builder this as
// "not water": by a quay it keeps the ground level to the water's edge, and here that stood out of the sloping lawn as a
// band of pale slabs along the shore: seen). -> (x,z) => inside the lake's outline
export function softShore(data){const lake=parkLake(data);if(!lake?.rings?.[0]?.length)return ()=>false;const r=lake.rings[0];let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;for(const [x,z] of r){x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);}
 return (x,z)=>x>=x0&&x<=x1&&z>=z0&&z<=z1&&pointInPolygon(x,z,lake.rings);}
// The bridge as a raised deck: {id, deck (the mapped strip: no paving at ground level, terrain.js isRaisedDeck), rings
// (what the player rides: the planks between the girders), foot (the strip: the city's walkers' ground, terrain.js footAt),
// heightAt, walk, ends (x,z)=>past one of its two end lines, a, b (its two ends), length, along, across, half (the
// strip's), inner (the ride's), levels [the ground at a, at b], shores [metres along it where the water begins and ends]}.
export function parkBridge(data,groundAt,P=PARK){
 const strip=(data?.pavement||[]).find(p=>p.id===P.bridge);if(!strip?.rings?.[0]?.length)return null;const r=open(strip.rings[0]);if(r.length<3)return null;
 // it runs the way of its longest side; its two ends are the middles of its width there (the strip is mapped with round ends)
 let L=0,along=[1,0];for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l>L){L=l;along=[(q[0]-p[0])/l,(q[1]-p[1])/l];}}
 if(along[0]<0)along=[-along[0],-along[1]]; // from its west end
 const across=[-along[1],along[0]];let s0=Infinity,s1=-Infinity,o0=Infinity,o1=-Infinity;for(const p of r){const s=p[0]*along[0]+p[1]*along[1],o=p[0]*across[0]+p[1]*across[1];s0=Math.min(s0,s);s1=Math.max(s1,s);o0=Math.min(o0,o);o1=Math.max(o1,o);}
 const om=(o0+o1)/2,a=[along[0]*s0+across[0]*om,along[1]*s0+across[1]*om],b=[along[0]*s1+across[0]*om,along[1]*s1+across[1]*om],length=s1-s0,half=(o1-o0)/2;
 const g=(x,z)=>{const v=groundAt(x,z);return Number.isFinite(v)?v:0;},ends=[g(a[0],a[1]),g(b[0],b[1])];
 // its top along the bridge, a height every metre: the straight line between the ground at its two ends, and over its banks
 // never less than `lie` over the ground under any of its width (the paving there is drawn up to 8.5 cm over the ground,
 // and came through the planks as a pale patch where the bank's top is a little higher than the line: seen)
 const n=Math.max(2,Math.ceil(length)),ds=length/n,tops=[];for(let i=0;i<=n;i++){const s=i*ds,x=a[0]+along[0]*s,z=a[1]+along[1]*s;let y=ends[0]+(ends[1]-ends[0])*i/n+P.deck.lift;
  let high=-Infinity;for(const o of [-half,-half/2,0,half/2,half])high=Math.max(high,g(x+across[0]*o,z+across[1]*o));
  // at its two end lines the planks come down to the path: a toe over its paving, not a step with daylight under it (seen from the path: the deck's end hung a hand over the gravel)
  tops.push(i===0||i===n?high+P.deck.toe:Math.max(y,high+P.deck.lie));}
 const line=s=>{const u=Math.max(0,Math.min(n,s/ds)),i=Math.min(n-1,Math.floor(u));return tops[i]+(tops[i+1]-tops[i])*(u-i);};
 const heightAt=(x,z)=>line((x-a[0])*along[0]+(z-a[1])*along[1]);
 const lake=parkLake(data),wet=s=>!!lake&&pointInPolygon(a[0]+along[0]*s,a[1]+along[1]*s,lake.rings);let w0=null,w1=null;
 for(let s=0;s<=length;s+=.1)if(wet(s)){if(w0===null)w0=s;w1=s;}
 // What the player rides is the planks between the two girders, not the mapped strip (4 m, wider than the bridge drawn:
 // he walked in the air half a metre outside a girder: seen), and he steps on and off past its two end lines only
 // (terrain.js deckBlocks): he walked through the lattice where the deck lies a step over its bank, and dropped off its
 // side there (seen). The city's walkers keep the strip as their ground (`foot`).
 const inner=Math.min(half,P.deck.walk/2-P.deck.clear),at=(s,o)=>[a[0]+along[0]*s+across[0]*o,a[1]+along[1]*s+across[1]*o],ride=[at(0,-inner),at(length,-inner),at(length,inner),at(0,inner)];
 const END=.1,atEnd=(x,z)=>{const t=(x-a[0])*along[0]+(z-a[1])*along[1];return t<END||t>length-END;};
 return {id:'orstedsparken-bridge',deck:strip,rings:[ride],foot:strip.rings,heightAt,walk:true,ends:atEnd,a,b,length,along,across,half,inner,levels:ends,shores:w0===null?null:[w0,w1],line};
}

// The bridge drawn, at its own heights (nothing draped). B: parkBridge(); water: the lake's level.
// -> {group, obstacles (four stone piers; on each bank the abutment under the deck and the two girders), count:{planks, bars, posts, trestles, piers, sills, abutments}}
export function createParkBridge(B,{water=null,groundAt=()=>0}={},P=PARK){
 const group=new THREE.Group();group.name='Ørstedsparken bridge';const count={planks:0,bars:0,posts:0,trestles:0,piers:0,sills:0},obstacles=[],parts={iron:[],wood:[],stone:[],foot:[]};
 if(!B)return {group,obstacles,count};
 const {a,along,across,length:L}=B,yaw=Math.atan2(along[0],along[1]),at=(s,o)=>[a[0]+along[0]*s+across[0]*o,a[1]+along[1]*s+across[1]*o],top=s=>B.line(s);
 // a box with its long side along the bridge: [across, up, along] sizes, at s metres along and o metres across, its middle at height y, tilted by `pitch` about the across axis
 const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3(),one=new THREE.Vector3(1,1,1);
 const box=(k,w,h,d,s,o,y,pitch=0,roll=0)=>{const g=new THREE.BoxGeometry(w,h,d),[x,z]=at(s,o);e.set(pitch,yaw,roll,'YXZ');g.applyMatrix4(m4.compose(v.set(x,y,z),q.setFromEuler(e),one));parts[k].push(g);return g;};
 // a bar from (s0,y0) to (s1,y1) in the plane o metres across
 const bar=(k,w,t,s0,y0,s1,y1,o)=>{const ds=s1-s0,dy=y1-y0,len=Math.hypot(ds,dy);return box(k,t,w,len,(s0+s1)/2,o,(y0+y1)/2,-Math.atan2(dy,ds));};
 const G=P.girder,D=P.deck,side=D.walk/2+G.chord[0]/2;
 // planks across the deck, each a touch lighter or darker than the next
 {const [pw,gap,th]=D.plank,n=Math.max(1,Math.floor(L/(pw+gap))),step=L/n,shade=new THREE.Color(),base=new THREE.Color(P.colour.wood);
  for(let i=0;i<n;i++){const s=(i+.5)*step,g=box('wood',D.walk,th,step-gap,s,0,top(s)-th/2),f=.9+.2*(((i*2654435761)>>>0)%97)/96;shade.copy(base).multiplyScalar(f);
   const c=new Float32Array(g.attributes.position.count*3);for(let k=0;k<c.length;k+=3){c[k]=shade.r;c[k+1]=shade.g;c[k+2]=shade.b;}g.setAttribute('color',new THREE.BufferAttribute(c,3));count.planks++;}}
 // a stone sill under each end line: the planks' end and the beams' ends rest on it (where the path falls away to a side
 // they hung over it with daylight under them: seen)
 {const S=P.sill;for(const end of [0,1]){const s=end?L:0,sa=end?L-S.in:-S.out,sb=end?L+S.out:S.in,yT=top(s)-D.plank[2];let low=Infinity;for(const o of [-side,0,side]){const [x,z]=at(s,o);low=Math.min(low,groundAt(x,z)||0);}
  box('foot',2*side+S.wider,yT-low+S.down,sb-sa,(sa+sb)/2,0,(yT+low-S.down)/2);count.sills++;}}
 // two beams under the planks, and the girders: chords, posts and a lattice of flat bars both ways
 const stations=Math.max(2,Math.round(L/G.post[1])),ds=L/stations,H=G.above+G.below-G.chord[1];
 for(const o of [-D.walk/4,D.walk/4])for(let i=0;i<stations;i++){const s0=i*ds,s1=s0+ds;bar('iron',D.beam[1],D.beam[0],s0,top(s0)-D.plank[2]-D.beam[1]/2,s1,top(s1)-D.plank[2]-D.beam[1]/2,o);}
 for(const sd of [-1,1]){const o=sd*side;
  for(let i=0;i<stations;i++){const s0=i*ds,s1=s0+ds;bar('iron',G.chord[1],G.chord[0],s0,top(s0)+G.above,s1,top(s1)+G.above,o);bar('iron',G.chord[1]*1.3,G.chord[0],s0,top(s0)-G.below,s1,top(s1)-G.below,o);}
  for(let i=0;i<=stations;i++){const s=i*ds;box('iron',G.post[0],G.above+G.below,G.post[0],s,o,top(s)+(G.above-G.below)/2);count.posts++;}
  const [bw,bt,gapS]=G.bar,lo=s=>top(s)-G.below+G.chord[1]/2,hi=s=>top(s)+G.above-G.chord[1]/2;
  for(const dir of [1,-1])for(let s=-H;s<L;s+=gapS){let s0=s,s1=s+H,t0=0,t1=1;if(s0<0){t0=-s0/H;s0=0;}if(s1>L){t1=1-(s1-L)/H;s1=L;}if(s1-s0<.08)continue;
   const ya=lo(s0)+(hi(s0)-lo(s0))*(dir>0?t0:1-t0),yb=lo(s1)+(hi(s1)-lo(s1))*(dir>0?t1:1-t1);bar('iron',bw,bt,s0,ya,s1,yb,o+sd*(dir>0?bt:-bt)*.6);count.bars++;}}
 // trestles in the water near each bank: four legs spread along the bridge, a tie and crosses between them, on a footing at the water
 if(B.shores&&Number.isFinite(water)&&B.shores[1]-B.shores[0]>=P.trestle.least){const T=P.trestle,[fl,fh,fa]=T.foot;
  for(const s of [B.shores[0]+T.from,B.shores[1]-T.from]){const y1=top(s)-G.below,y0=water+fa,mid=(y0+y1)/2;
   for(const sd of [-1,1]){const o=sd*side;bar('iron',T.leg,T.leg,s-T.spread,y0,s-.12,y1,o);bar('iron',T.leg,T.leg,s+T.spread,y0,s+.12,y1,o);bar('iron',.05,.05,s-T.spread*.55,mid,s+T.spread*.55,mid,o);}
   for(const k of [-1,1]){const ss=s+k*T.spread*.55;box('iron',2*side,.06,.06,ss,0,mid);const r=Math.atan2(mid-y0-.1,2*side);box('iron',Math.hypot(2*side,mid-y0-.1),.045,.045,s+k*T.spread*.78,0,(y0+mid)/2,0,r);box('iron',Math.hypot(2*side,mid-y0-.1),.045,.045,s+k*T.spread*.78,0,(y0+mid)/2,0,-r);}
   box('foot',2*side+.7,fh+1.6,2*T.spread+fl-1,s,0,water+fa-(fh+1.6)/2);count.trestles++;}}
 // an abutment of stone under each end, from where the deck leaves the bank to just out over the water, a little wider
 // than the mapped strip (whose paving the ground tiles draw down the bank: it showed as a pale band beside a narrower
 // one: seen), and solid: the
 // player walked in beside the girder at the east end, down the bank under the planks, and could not get out again
 // (between the water and the low deck: seen on ship 209). Nobody on the deck meets it (player-travel.js: one who rides a
 // deck is above the solid things), and the city's walkers do not ask the solid things at all.
 const solid=(id,kind,ring,height)=>{const xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);obstacles.push({id,kind,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height});};
 if(B.shores){const A=P.abutment,w=Math.max(side+G.chord[0]/2+.05,B.half+A.wider),gc=s=>{const [x,z]=at(s,0);return groundAt(x,z)||0;},reach=[null,null];
  for(const end of [0,1]){let sc=null;for(let k=0;k<=L/2;k+=.25){const s=end?L-k:k;if(top(s)-gc(s)>=A.from){sc=s;break;}}if(sc===null)continue;
   const sw=end?B.shores[1]-A.past:B.shores[0]+A.past,s0=Math.min(sc,sw),s1=Math.max(sc,sw);if(s1-s0<.3)continue;
   const yTop=Math.min(top(s0),top(s1))-A.under,yLow=Math.min(gc(s0),gc(s1),Number.isFinite(water)?water:Infinity)-A.down;box('foot',2*w,yTop-yLow,s1-s0,(s0+s1)/2,0,(yTop+yLow)/2);count.abutments=(count.abutments||0)+1;
   solid(`orstedsparken-bridge-abutment-${end}`,'abutment',[at(s0,-w),at(s1,-w),at(s1,w),at(s0,w)],Math.max(1,yTop-yLow));reach[end]=sc;}
  // and on each bank the two girders are solid from the end to there: at ground level nobody walks through the lattice
  for(const end of [0,1]){const to=reach[end]??(end?B.shores[1]:B.shores[0]),s0=end?to:0,s1=end?L:to;if(s1-s0<.3)continue;
   for(const sd of [-1,1]){const o=sd*side,t=P.girder.solid/2;solid(`orstedsparken-bridge-girder-${end}${sd>0?'s':'n'}`,'girder',[at(s0,o-t),at(s1,o-t),at(s1,o+t),at(s0,o+t)],P.girder.above+P.girder.below);}}}
 // a pale stone pier with a cap at each corner of the two ends, standing on the bank
 {const [w,h,cw,ch]=P.pier,o=B.half+w/2-.1;
  for(const s of [.35,L-.35])for(const sd of [-1,1]){const [x,z]=at(s,sd*o),y=groundAt(x,z)||0;box('stone',w,h+.4,w,s,sd*o,y+h/2-.2);box('stone',cw,ch,cw,s,sd*o,y+h+ch/2);count.piers++;
   const c=Math.cos(yaw),sn=Math.sin(yaw),ring=[[-w/2,-w/2],[w/2,-w/2],[w/2,w/2],[-w/2,w/2]].map(([px,pz])=>[x+px*c+pz*sn,z-px*sn+pz*c]),xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
   obstacles.push({id:`orstedsparken-bridge-pier-${count.piers-1}`,kind:'pier',rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:h+ch});}}
 const material={iron:new THREE.MeshStandardMaterial({color:P.colour.iron,roughness:.6,metalness:.35}),wood:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9}),stone:new THREE.MeshStandardMaterial({color:P.colour.stone,roughness:.9}),foot:new THREE.MeshStandardMaterial({color:P.colour.foot,roughness:.95})};
 for(const [k,list] of Object.entries(parts)){if(!list.length)continue;const m=new THREE.Mesh(mergeGeometries(list.map(g=>{const o=g.index?g.toNonIndexed():g;o.deleteAttribute('uv');return o;})),material[k]);list.forEach(g=>g.dispose());m.name=`Ørstedsparken bridge ${k}`;m.castShadow=k!=='foot';m.receiveShadow=true;group.add(m);}
 return {group,obstacles,count};
}

// Bushes along the lake's shore. Its banks are planted down to the water (the street views along the shore path and
// the photograph of the bridge); the game's were bare lawn with the bank's facets showing. Where each bush stands was
// not measured: one every PARK.bushes.step metres of the mapped outline, a little back from the water, none on or
// beside a path, none at the bridge's ends or the landing. One instanced mesh, no shadows cast, not solid.
// -> {group, count}
export function createLakeBushes(data,groundAt=()=>0,P=PARK){
 const group=new THREE.Group();group.name='Ørstedsparken bushes';const lake=parkLake(data),K=P.bushes;if(!lake?.rings?.[0]?.length)return {group,count:0};
 const ring=open(lake.rings[0]),bb=ring.reduce((q,[x,z])=>[Math.min(q[0],x),Math.min(q[1],z),Math.max(q[2],x),Math.max(q[3],z)],[Infinity,Infinity,-Infinity,-Infinity]),m=K.out[1]+K.r[1]+K.clearPath+2;
 const near=(data.pavement||[]).filter(p=>p.rings?.[0]?.length>2).map(p=>{const r=p.rings[0];let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;for(const [x,z] of r){x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);}return {p,r:open(r),b:[x0,z0,x1,z1]};}).filter(q=>q.b[2]>bb[0]-m&&q.b[0]<bb[2]+m&&q.b[3]>bb[1]-m&&q.b[1]<bb[3]+m);
 const toRing=(x,z,r)=>{let d=Infinity;for(let a=0,b=r.length-1;a<r.length;b=a++){const [xa,za]=r[a],[xb,zb]=r[b],dx=xb-xa,dz=zb-za,t=Math.max(0,Math.min(1,((x-xa)*dx+(z-za)*dz)/(dx*dx+dz*dz||1)));d=Math.min(d,Math.hypot(x-xa-dx*t,z-za-dz*t));}return d;};
 const landings=new Set(lakeLandings(data,P)),bridge=parkBridge(data,groundAt,P);
 const taken=(x,z,r)=>near.some(q=>{const c=q.p.id===P.bridge?K.clearBridge:landings.has(q.p)?K.clearLanding:K.clearPath+r*.6;if(x<q.b[0]-c||x>q.b[2]+c||z<q.b[1]-c||z>q.b[3]+c)return false;return pointInPolygon(x,z,q.p.rings)||toRing(x,z,q.r)<c;});
 const rnd=i=>{const v=Math.sin(i*127.1+311.7)*43758.5453;return v-Math.floor(v);},spots=[];let walked=0,next=K.step/2,i=0;
 for(let a=0;a<ring.length;a++){const p=ring[a],q=ring[(a+1)%ring.length],L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L<1e-6)continue;const u=[(q[0]-p[0])/L,(q[1]-p[1])/L];let n=[-u[1],u[0]];if(pointInPolygon(p[0]+u[0]*L/2+n[0]*.4,p[1]+u[1]*L/2+n[1]*.4,lake.rings))n=[-n[0],-n[1]]; // away from the water
  while(next<=walked+L){const s=next-walked;i++;next+=K.step*(.75+.5*rnd(i*3));const r=K.r[0]+(K.r[1]-K.r[0])*rnd(i*3+1),o=K.out[0]+(K.out[1]-K.out[0])*rnd(i*3+2)+r*.3,x=p[0]+u[0]*s+n[0]*o,z=p[1]+u[1]*s+n[1]*o;
   if(pointInPolygon(x,z,lake.rings)||taken(x,z,r))continue;spots.push({x,z,r,i});}
  walked+=L;}
 if(!spots.length)return {group,count:0,bridge:!!bridge};
 const geometry=new THREE.IcosahedronGeometry(1,1),mesh=new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({flatShading:true,roughness:.95}),spots.length),M=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),S=new THREE.Vector3(),c=new THREE.Color(),up=new THREE.Vector3(0,1,0);
 spots.forEach((b,k)=>{const y=groundAt(b.x,b.z)||0,w=.85+.3*rnd(b.i*7+5);M.compose(V.set(b.x,y+b.r*K.squash*.45,b.z),Q.setFromAxisAngle(up,rnd(b.i*7+6)*6.28),S.set(b.r*w,b.r*K.squash,b.r/w));mesh.setMatrixAt(k,M);mesh.setColorAt(k,c.set(K.colours[Math.floor(rnd(b.i*7+4)*K.colours.length)%K.colours.length]));});
 mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.name='Ørstedsparken bushes';mesh.castShadow=false;mesh.receiveShadow=true;mesh.computeBoundingSphere?.();group.add(mesh);
 return {group,count:spots.length,spots};
}
