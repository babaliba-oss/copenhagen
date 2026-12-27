// Fences along the edge of a park: railings, hedges and the gates in them, where they were seen in reality
// (public/cities/<city>/fences.json, drawn by src/copenhagen/fences.js).
//
// "there's like a fence there in reality, at the entrance to botanical garden. And fences in general do them more
// accurate where they should be" (Daniel, 26 Dec 2026). The pack has no fences at all: a park was open lawn to the
// kerb on every side. A fence is not guessed from the map. Each one is an entry of FENCES below, written after the
// place was looked at from every side (docs/places/<place>.md): which park, which stretch of its outline carries
// what, where the gates are. The positions are the pack's own: the park's outline, and the footways that cross it.
//
// A run follows the park's outline between two of its points, the shorter way round. It is left open
//   - at a gate (FENCES gates: a point on the outline and the gateway's width),
//   - where one of the game's footways crosses the outline (FENCE.gap wide: a walker does not go through bars; such
//     a crossing is listed in the output, so a way in that reality does not have can be seen and closed in the walks),
//   - where a house stands on the outline (FENCE.house: the wall is the edge there; a run's own `clear` where the houses
//     stand back a little and still have no fence before them, as the institutes on Øster Farimagsgade).
// What is left under FENCE.least is dropped.
//
// Kinds (src/copenhagen/fences.js FENCE_LOOK): railing (iron bars between posts, 1.5 m), low-railing (dark, 1.2 m),
// hedge (clipped, 1.3 m), pillar-railing (iron bars on a stone base between stone pillars), wall (brick under a
// coping of tiles), board-fence (upright boards). Gates: pillars (two tall stone pillars with urns, a lower pier
// `side` metres to either side with a way through for people on foot), piers (two short piers), arch (an arched
// doorway in a wall, the wall going on over it), gap (an opening, the fence's end posts).
// A `piers` gate may say its own stone (`stone`, a colour) and how high its piers are (`high`, metres), where they
// were seen to be other than the short dark ones, and a ball on each (`top:'ball'`). A run may say how it was seen
// to differ from its kind (ROW_LOOK: `high`, `colour`, `coping`, `stone`, `every`); an arch takes its wall's.
//
// An enclosure that is not a park's outline (a churchyard's wall between two houses) is an entry with a `line`
// instead of a `park`: its own points, each one a point of the pack (a footprint's corner), and `inside`, a point on
// the side its gates open to. Everything else is the same: runs between two points of the line, gates, the
// footways that cross it, the houses on it.
//
//   node scripts/fences.mjs copenhagen            what would be written
//   node scripts/fences.mjs copenhagen --write
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';

export const FENCE={gap:2.4,house:1,least:1.5,step:.5,snap:8,merge:3,fine:.1,touch:.06};
export const ROW_LOOK=['high','colour','coping','stone','every'],GATE_LOOK=['stone','high','colour','coping','top','clear'];

export const FENCES=[
 {place:'Botanisk Have',park:'osm-way-3098803',seen:'street views every 70 m round the garden, May 2026, Oct 2024, Apr 2026 (docs/places/botanisk-have.md)',
  runs:[
   {kind:'railing',from:[-160.9,-527.2],to:[-354.3,-613.5],what:'Gothersgade: an iron railing about 1.5 m, grey, a post every 2.5 m'},
   {kind:'railing',from:[-160.9,-527.2],to:[65.6,-782.7],what:'Øster Voldgade: the same railing all the way (on a fieldstone wall on the north-east half, not built)'},
   {kind:'hedge',from:[65.6,-782.7],to:[-96.3,-1018.4],what:'the Geological Museum\'s forecourt and Sølvgade: a clipped hedge about 1.3 m'},
   {kind:'low-railing',from:[-96.3,-1018.4],to:[-354.3,-613.5],clear:6,what:'Øster Farimagsgade: houses on the line, a dark railing about 1.2 m between them'}],
  gates:[
   {kind:'pillars',at:[-160.9,-527.2],width:4.2,side:2.1,what:'the corner of Gothersgade and Øster Voldgade: two stone pillars a good 3 m high with urns, 4 m apart, a lower pier 2 m to each side'},
   {kind:'piers',at:[-288.3,-792.5],width:3,what:'Øster Farimagsgade 2B: a gate between two short piers in the low railing'}]},
 {place:'Ørstedsparken',park:'osm-way-3098756',seen:'street views along Nørre Farimagsgade, Ahlefeldtsgade, the street Israels Plads and Nørre Voldgade and at the four corner gates, Apr and May 2026, Sep 2024, Jan 2021, Aug and Sep 2011 (docs/places/ørstedsparken.md)',
  runs:[
   {kind:'low-railing',from:[-746.3,11.8],to:[-598.5,-325.1],what:'Nørre Farimagsgade: a black iron railing about 1.3 m behind the slanted parking bays, from the west corner gate to the north corner gate (the gateways\' own stone walls, some 6 m to each side of a gate, are railing here)'},
   {kind:'low-railing',from:[-598.5,-325.1],to:[-558,-296.4],what:'Ahlefeldtsgade from the north corner gate to the way in at number 16: the same railing, bicycle racks before it'},
   {kind:'low-railing',from:[-552.6,-292.9],to:[-439.5,-215.3],what:'the north-east end along the street Israels Plads, from the way in at Ahlefeldtsgade 16 to the east corner gate: the same railing, round the three bays where the park reaches into the square, straight along the square (the aerial photograph shows its line), with bicycle racks and parked cars before it at the Linnésgade end (street views at 4 Israels Plads and 2 Linnésgade, Sep 2024)'},
   {kind:'low-railing',from:[-439.5,-215.3],to:[-649.9,76.9],what:'Nørre Voldgade from the east corner gate to the south corner gate: the same railing all the way'}],
  gates:[
   {kind:'piers',at:[-748.9,3.3],width:2.6,stone:'#b9b3a4',high:2.2,what:'the west corner, Nørre Farimagsgade by Jarmers Plads: an iron gate between two stone piers in a pale stone gateway (a low wall and a big end pier with a carved relief to each side, not built); set where the game\'s footway goes in'},
   {kind:'piers',at:[-606.3,-323.1],width:2.6,stone:'#b9b3a4',high:2.2,what:'the north corner, Nørre Farimagsgade and Ahlefeldtsgade: the same gateway'},
   {kind:'piers',at:[-438.1,-207.2],width:2.6,stone:'#b9b3a4',high:2.2,what:'the east corner, Ahlefeldtsgade and Nørre Voldgade: the same gateway'},
   {kind:'piers',at:[-642.6,75.5],width:2.6,stone:'#b9b3a4',high:2.2,what:'the south corner, Nørre Voldgade by Jarmers Plads: the same gateway'}]},
 {place:'Kongens Have',park:'osm-way-118353598',seen:'street views on Kronprinsessegade (Aug 2011), Gothersgade (Oct 2024, Aug 2011) and Sølvgade (Apr 2026, Aug 2011) (docs/places/kongens-have.md)',
  runs:[
   {kind:'pillar-railing',from:[286,-320.7],to:[28,-440.7],every:7,stone:'#9a6a52',abut:true,what:'Gothersgade: a dark iron railing about 1.5 m on a low stone base between red stone pillars some 7 m apart, trees and a hedge behind it'},
   {kind:'pillar-railing',from:[288,-324.6],to:[467.6,-663.9],abut:true,what:'Kronprinsessegade: an iron railing between pale sandstone pillars about 2 m high and 3.5 m apart, from pavilion to pavilion'},
   {kind:'wall',from:[176.2,-812.5],to:[463.9,-674.8],high:3,colour:'#c4a478',coping:'#a85a42',abut:true,what:'Sølvgade: a wall of yellow brick about 3 m high under a coping of red pantiles (some stretches still old dark brick in 2011)'}],
  gates:[
   {kind:'piers',at:[350.8,-423.6],width:3,stone:'#b0a28e',high:3.3,top:'urn',what:'Kronprinsessegade opposite Landemærket: a gateway between two tall pale stone pillars with an urn on each; set where the game\'s footway goes in'},
   {kind:'piers',at:[409.2,-544.1],width:3,stone:'#a48068',high:2.2,what:'Kronprinsessegade at Dronningens Tværgade: a way in between two of the railing\'s pillars, beside a pavilion'},
   {kind:'piers',at:[161.3,-377.7],width:3,stone:'#a48068',high:2.3,what:'Gothersgade: an iron gate between two red stone pillars with pointed caps, a pavilion beside it'}]},
 {place:'Sankt Petri',park:'osm-way-1556774805',seen:'street views at Sankt Peders Stræde 13 and 5 (Oct 2024), the corner of Nørregade (Sep 2011) and Nørregade 10 (Apr 2026) (docs/places/sankt-petri.md)',
  runs:[
   {kind:'wall',from:[-337.3,36.1],to:[-291.6,10.2],high:2.3,colour:'#8a5341',coping:'#9a4a32',abut:true,what:'Sankt Peders Stræde: the churchyard\'s wall of old red brick, a good 2 m high under a coping of red pantiles'},
   {kind:'wall',from:[-291.6,10.2],to:[-309.9,-35.5],high:2.8,colour:'#8a5341',coping:'#7a4636',abut:true,what:'Nørregade: the same wall, close on 3 m high, the church\'s roof over it'}],
  gates:[
   {kind:'piers',at:[-291.6,10.2],width:4,stone:'#8a5341',high:3.3,top:'ball',what:'the corner of Sankt Peders Stræde and Nørregade: a gateway across the corner between two brick pillars a good 3 m high, a stone ball on each'},
   {kind:'arch',at:[-308.6,-32.2],width:2.2,clear:3.3,high:4.6,side:1.8,colour:'#8a5341',coping:'#7a4636',what:'Nørregade at the churchyard\'s north end: a brick gateway with an arched way through and a pediment over it, a round grated window in the wall to either side (the windows and the pediment are not built)'}]},
 {place:'Sankt Petri',line:[[-386.9,33.5],[-398.5,-0.4]],inside:[-360,5],seen:'street views at Larslejsstræde 5 and 2 (Oct 2024) and from the chapel\'s corner (May 2021) (docs/places/sankt-petri.md)',
  runs:[
   {kind:'wall',from:[-386.9,33.5],to:[-398.5,-0.4],high:3.5,colour:'#7f4b3b',coping:'#9a4a32',abut:true,what:'Larslejsstræde: the churchyard\'s wall from the low house at number 2 to the burial chapel, old red-brown brick about 3.5 m high under a coping of red pantiles'}],
  gates:[
   {kind:'arch',at:[-392.9,18.6],width:1.5,high:3.5,colour:'#7f4b3b',coping:'#9a4a32',what:'an arched doorway in the wall with an iron gate, a notice board beside it; set where the game\'s footway goes in'}]},
];

// A closed outline by its length: at(s) the point s metres along (s wraps), project(p) the s nearest a point.
export function ringLine(ring){
 const pts=ring.length>1&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1]?ring.slice(0,-1):ring.slice(),n=pts.length,cum=[0];
 for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];cum.push(cum[i]+Math.hypot(b[0]-a[0],b[1]-a[1]));}
 const L=cum[n],wrap=s=>((s%L)+L)%L;
 const at=s=>{s=wrap(s);let i=0;while(i<n-1&&cum[i+1]<s)i++;const a=pts[i],b=pts[(i+1)%n],l=cum[i+1]-cum[i]||1,t=(s-cum[i])/l;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];};
 const project=p=>{let best=Infinity,s=0;for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l2)),d=Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);if(d<best){best=d;s=cum[i]+Math.sqrt(l2)*t;}}return {s,d:best};};
 // the outline's own corners between two lengths (s0<s1, s1 may run past L), end points included
 const between=(s0,s1)=>{const out=[at(s0)];for(let k=Math.floor(s0/L);k<=Math.floor(s1/L);k++)for(let i=0;i<n;i++){const s=cum[i]+k*L;if(s>s0+.01&&s<s1-.01)out.push(pts[i]);}out.push(at(s1));return out;};
 return {pts,cum,L,at,project,between,wrap};
}

// A line that is not closed, by its length: the same, with no way round (s is held to 0..L; wrap is the distance).
export function openLine(pts){
 const n=pts.length,cum=[0];for(let i=0;i+1<n;i++)cum.push(cum[i]+Math.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1]));
 const L=cum[n-1],hold=s=>Math.max(0,Math.min(L,s));
 const at=s=>{s=hold(s);let i=0;while(i<n-2&&cum[i+1]<s)i++;const a=pts[i],b=pts[i+1],l=cum[i+1]-cum[i]||1,t=(s-cum[i])/l;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];};
 const project=p=>{let best=Infinity,s=0;for(let i=0;i+1<n;i++){const a=pts[i],b=pts[i+1],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l2)),d=Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);if(d<best){best=d;s=cum[i]+Math.sqrt(l2)*t;}}return {s,d:best};};
 const between=(s0,s1)=>{s0=hold(s0);s1=hold(s1);const out=[at(s0)];for(let i=0;i<n;i++)if(cum[i]>s0+.01&&cum[i]<s1-.01)out.push(pts[i]);out.push(at(s1));return out;};
 return {pts,cum,L,at,project,between,wrap:Math.abs,open:true};
}

// The run between two points of the outline, the shorter way round: [s0,s1], s0<s1, s1 may run past L.
export function runSpan(line,from,to,snap=FENCE.snap){
 const a=line.project(from),b=line.project(to);if(a.d>snap||b.d>snap)return null;
 if(line.open)return a.s<b.s?[a.s,b.s]:[b.s,a.s];
 const fwd=line.wrap(b.s-a.s);return fwd<=line.L/2?[a.s,a.s+fwd]:[b.s,b.s+(line.L-fwd)];
}

// [s0,s1] less the openings [{s,half}] (each tried a turn round the outline either way): what is left, in order.
export function cutSpan([s0,s1],openings,L){
 let out=[[s0,s1]];
 for(const o of openings)for(const k of Number.isFinite(L)?[-1,0,1]:[0]){ // no way round a line that is not closed (L: Infinity)
  const turn=k?k*L:0,p=o.s+turn-o.half,q=o.s+turn+o.half;out=out.flatMap(([a,b])=>q<=a||p>=b?[[a,b]]:[[a,Math.min(b,p)],[Math.max(a,q),b]].filter(([u,v])=>v-u>1e-6));}
 return out;
}

// Where a line of points crosses the outline: its lengths along it.
export function crossings(line,paths){
 const out=[],{pts}=line,n=line.open?pts.length-1:pts.length,side=(o,p,q)=>(p[0]-o[0])*(q[1]-o[1])-(p[1]-o[1])*(q[0]-o[0]);
 for(const P of paths)for(let i=0;i+1<P.length;i++){const a=P[i],b=P[i+1];for(let j=0;j<n;j++){const c=pts[j],d=pts[(j+1)%pts.length],d1=side(c,d,a),d2=side(c,d,b),d3=side(a,b,c),d4=side(a,b,d);
  if((d1>0)!==(d2>0)&&(d3>0)!==(d4>0)){const t=d3/(d3-d4);out.push(line.cum[j]+(line.cum[j+1]-line.cum[j])*t);}}}
 return out.sort((p,q)=>p-q);
}

// Which way is in: the unit normal of a gate's line that points into the park (its leaves stand open that way).
export function inward([a,b],ring,reach=1.5){
 const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,n=[-(b[1]-a[1])/l,(b[0]-a[0])/l],m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
 const inside=(x,z)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,zi]=ring[i],[xj,zj]=ring[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c;}return c;};
 const k=inside(m[0]+n[0]*reach,m[1]+n[1]*reach)?1:-1;return [+(n[0]*k).toFixed(3),+(n[1]*k).toFixed(3)];
}

// The same for a line that is not closed: toward the entry's `inside` point.
export function inwardTo([a,b],inside){
 const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,n=[-(b[1]-a[1])/l,(b[0]-a[0])/l],m=[(a[0]+b[0])/2,(a[1]+b[1])/2],k=(inside[0]-m[0])*n[0]+(inside[1]-m[1])*n[1]>=0?1:-1;
 return [+(n[0]*k).toFixed(3),+(n[1]*k).toFixed(3)];
}

// One place's fences. parks: the pack's parks; paths: the footways' point lists; blocked(x,z): a house stands there.
export function placeFences(entry,{parks,paths=[],blocked=()=>false},F=FENCE){
 const park=entry.line?null:parks.find(p=>p.id===entry.park);if(!entry.line&&!park?.rings?.[0])return {rows:[],gates:[],ways:[],missing:entry.park};
 const line=entry.line?openLine(entry.line):ringLine(park.rings[0]),into=posts=>entry.line?inwardTo(posts,entry.inside):inward(posts,park.rings[0]),rows=[],gates=[],openings=[];
 const look=(o,keys)=>Object.fromEntries(keys.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]));
 for(const g of entry.gates||[]){const p=line.project(g.at);if(p.d>F.snap)continue;const half=g.width/2+(g.side||0);openings.push({s:p.s,half,gate:true});
  const posts=[line.at(p.s-g.width/2),line.at(p.s+g.width/2)];
  gates.push({place:entry.place,kind:g.kind,posts,in:into(posts),...(g.side?{piers:[line.at(p.s-half),line.at(p.s+half)]}:{}),...look(g,GATE_LOOK)});}
 // the footways across the outline: one opening for crossings close together (a footway and its twin), none where a gate is
 const ways=[];for(const s of crossings(line,paths)){if(openings.some(o=>o.gate&&Math.min(line.wrap(s-o.s),line.wrap(o.s-s))<o.half+F.merge))continue;if(ways.length&&s-ways.at(-1)<F.merge)continue;ways.push(s);}
 if(ways.length>1&&line.wrap(ways[0]-ways.at(-1))<F.merge)ways.pop();
 for(const s of ways){openings.push({s,half:F.gap/2});gates.push({place:entry.place,kind:'gap',posts:[line.at(s-F.gap/2),line.at(s+F.gap/2)]});}
 for(const r of entry.runs){const span=runSpan(line,r.from,r.to,F.snap);if(!span)continue;
  for(const [u,v] of cutSpan(span,openings,line.open?Infinity:line.L)){
   // clear of houses: walked in steps, the stretches where a house stands on the line left out
   let from=null;const close=to=>{if(from!==null&&to-from>=F.least)rows.push({place:entry.place,kind:r.kind,pts:line.between(from,to).map(q=>[+q[0].toFixed(2),+q[1].toFixed(2)]),...look(r,ROW_LOOK)});from=null;};
   // a run seen to meet the houses at its ends (`abut`, a wall between two houses) is walked in fine steps, right up to them
   const steps=Math.max(1,Math.ceil((v-u)/(r.abut?F.fine:F.step)));for(let i=0;i<=steps;i++){const s=u+(v-u)*i/steps,[x,z]=line.at(s);if(blocked(x,z,r.clear??(r.abut?F.touch:F.house))){close(s-(v-u)/steps);}else if(from===null)from=s;}
   close(v);}}
 const round=q=>[+q[0].toFixed(2),+q[1].toFixed(2)];
 return {rows,gates:gates.map(g=>({...g,posts:g.posts.map(round),...(g.piers?{piers:g.piers.map(round)}:{})})),ways:ways.map(s=>round(line.at(s)))};
}

export function fences(table,world,F=FENCE){const rows=[],gates=[],report=[];for(const e of table){const r=placeFences(e,world,F);rows.push(...r.rows);gates.push(...r.gates);report.push({place:e.place,...r});}return {rows,gates,report};}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const city=process.argv.slice(2).find(a=>!a.startsWith('--'))||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`;
 const {expandCity}=await import('../src/city-pack.js'),{SpatialIndex}=await import('../src/geo.js');let b=fs.readFileSync(`${root}/city.pack`);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const data=expandCity(JSON.parse(b));
 const houses=new SpatialIndex(data.buildings.filter(h=>!/^(roof|construction|carport|bridge)$/.test(h.kind||''))),near=[[0,0],...[0,1,2,3,4,5,6,7].flatMap(k=>[.5,1].map(f=>[Math.cos(k*Math.PI/4)*f,Math.sin(k*Math.PI/4)*f]))];
 const blocked=(x,z,reach=FENCE.house)=>near.some(([dx,dz])=>!!houses.at(x+dx*reach,z+dz*reach));
 const mob=JSON.parse(fs.readFileSync(`${root}/mobility.json`,'utf8')),paths=(mob.walks?.edges||[]).map(e=>e.points).filter(Boolean);
 const out=fences(FENCES,{parks:data.parks,paths,blocked});
 const len2=pts=>pts.slice(1).reduce((t,p,i)=>t+Math.hypot(p[0]-pts[i][0],p[1]-pts[i][1]),0);
 for(const r of out.report){if(r.missing){console.log(`${r.place}: no park ${r.missing} in the pack`);continue;}
  const len=k=>r.rows.filter(q=>q.kind===k).reduce((t,q)=>t+q.pts.slice(1).reduce((u,p,i)=>u+Math.hypot(p[0]-q.pts[i][0],p[1]-q.pts[i][1]),0),0),kinds=[...new Set(r.rows.map(q=>q.kind))];
  if(process.argv.includes('--rows'))for(const q of r.rows)console.log('  ',q.kind,JSON.stringify(q.pts[0]),'->',JSON.stringify(q.pts.at(-1)),len2(q.pts).toFixed(1));
  console.log(`${r.place}: ${r.rows.length} stretches (${kinds.map(k=>`${k} ${Math.round(len(k))} m`).join(', ')}), ${r.gates.filter(g=>g.kind!=='gap').length} gates, ${r.ways.length} openings where a footway of the game crosses the line: ${r.ways.map(w=>`(${w[0]},${w[1]})`).join(' ')}`);}
 const file={note:'Fences along the edges of parks, where they were seen in reality: rows {place, kind, pts}, gates {place, kind, posts, piers}. Written by scripts/fences.mjs from its FENCES table and the pack\'s park outlines; drawn by src/copenhagen/fences.js.',rows:out.rows,gates:out.gates};
 if(WRITE){fs.writeFileSync(`${root}/fences.json`,JSON.stringify(file));console.log('written',`${root}/fences.json`,fs.statSync(`${root}/fences.json`).size,'bytes');}
}
