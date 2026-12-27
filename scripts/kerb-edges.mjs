#!/usr/bin/env node
// Kerbs read off the ground (public/cities/<city>/kerb-edges.json; src/kerb-join.js `laidKerbs` lays them in place of
// the pack's rows).
//
// Until 26 Dec 2026 the kerbstones followed the city's surveyed kerb lines (city.pack `kerbs`, 19,400 rows, 1,086 km),
// laid on ground that comes from another map. Where the two disagreed the rows were cut (kerb-level.mjs), joined
// (kerb-join.mjs) or had ground painted under them (kerb-pads.mjs), and what was left stood in pieces: a kerb that
// stopped and went on four metres later, a bar of stones alone in a junction, an island kerbed on two of its four
// sides, and no kerb at all along streets the survey has no line for (Meldahlsgade's pavements, most sett streets).
// Daniel at Nørreport: "kerb is not continuous", "again, kerbs. Can we find a much smarter system for these? So we
// avoid this fragmented shit?"
//
// Here a kerb is where the drawn ground itself changes level: carriageway (asphalt, setts) | cycle track | everything
// raised (paving, an island, a lawn, land nothing is drawn on). The line is the edge of the surface that shows, taken
// from the tiles' own triangles, so it is on the edge to the centimetre, it runs as far as the edge runs, and nothing
// stands where the ground does not change.
//
//   1. every edge of every triangle that shows on its own side and has other ground showing beyond it, sampled every
//      EDGE.step: the classes EDGE.look to each side (scripts/kerb-level.mjs `classAt`) must be a pair a kerb belongs
//      between (`worthy`). Looking 30 cm out, not at the edge, a sliver of paving between a carriageway and a track is
//      looked over: one kerb, not two; and the ground changes class at the edge itself (an edge between two polygons
//      of carriageway, one over the other, is no kerb even with a pavement 30 cm on);
//   2. not across a cycle track's end (kerb-level's rule: the track runs on square to the line, and is no wider than a
//      track along it), not between asphalt and stone that cars drive on (kerb-level's `settLanes`: parking bays in
//      sett streets are level with their lane), not against water (the quays have their coping) or a house wall;
//      and not inside a station's hall, stair well or box (stations.json `halls`, `wells`, each grown by EDGE.wall,
//      and `boxes`: the metro's island in Frederiksborggade has its walls standing on the ground's kerb line);
//   2b. only where it is a street's edge or the city has a kerb: from the edge across the driven ground (asphalt, setts,
//      track; a strip of anything else up to EDGE.strip is stepped over) a car lane is met within EDGE.street metres,
//      or one of the pack's surveyed kerb rows lies within EDGE.near of the edge. Without this every sett path in a
//      park, every asphalt yard and every scrap of setts in a lawn got stones round it (44 km);
//   3. the pieces strung into rows (ends that meet to EDGE.snap), wiggles under EDGE.simplify taken out;
//   4. of two rows side by side within EDGE.twin the longer stays (the two edges of a sliver; a row beside a surveyed
//      street's own kerb, street-survey.json, which the game lays as before);
//   5. a ring round less than EDGE.loop m2 of anything but a mapped island is a scrap of ground, not kerbed;
//   6. rows whose ends face each other within EDGE.join are one row: two pavement polygons that meet with a step of
//      20 or 30 cm between their edges left the kerb open there, 10,000 times;
//   7. where a car lane crosses a row the kerb is lowered: EDGE.lane metres of it to each side are not laid;
//   6b. fair lines: a point within EDGE.fair of the line through its neighbours goes (two ground polygons that meet along
//      a kerb with a step of 15 or 30 cm between their edges), and a last piece under EDGE.tip turned off the row's line;
//      a bigger step sideways, under EDGE.jog, is eased over EDGE.ease to either side; a break under EDGE.bridge between
//      two ends that face each other is closed, and a turned last piece under EDGE.tipLong that meets no other row goes;
//   8. what is left under EDGE.least metres goes;
//   9. which rows stand, and where they meet (`standRows`). The game laid only runs of 5 m and more, and told a run by
//      points shared to the decimetre (street-furniture.js keepLongKerbs). Rows read off the ground meet their neighbours
//      0.1 to 0.3 m apart at a corner, and a row cut by lanes or closed late shares no point with the next, so 4,024 of
//      22,569 rows (11.9 km) were in this file and never laid: corners stood bare (found by the robot's helper, 26 Dec 2026).
//      Now the file holds what is laid, and the game lays all of it. A row's end meets another row when it lies within
//      EDGE.meet of its line or within EDGE.meetEnd of one of its ends (a surveyed street's rows count as neighbours). Rows
//      that meet are a run; a run under EDGE.run metres in all goes (a piece between two lowered stretches with nothing
//      near: on the photograph about half of those are no kerb at all, the flush side of the track at the bus layover on
//      Nørre Voldgade is seven of them). Of the rows that meet, three shapes go as well, all under EDGE.spur metres: a spur
//      (one end against another row's side, turned more than EDGE.spurTurn off it, the other end free: a bar of stones
//      out into the roadway), a bump (both ends on the same row, not closing it) and a ring (its two ends together).
//      Then the ends are set on each other: an end on the neighbour's line, two ends at a corner on the point where
//      their lines cross when that is within EDGE.corner of both, so the stones meet.
//   8b. (before 9) a tail out in the roadway goes (`roadTails`): a row's last stretch that runs between asphalt and setts
//      (the two classes EDGE.look to its sides) while its end meets no other row, EDGE.tail to EDGE.tailMax metres of it,
//      the rest of the row a kerb with something raised beside it. Where a sett street or a sett quay meets an asphalt
//      street the border between the two grounds runs on past the pavement's tip; further on a lane makes the stone
//      "driven" and the kerb stops (rule 2), so the corner's kerb went on 1.5 to 5 m into the street's mouth and ended
//      there (the robot helper's pictures at (32,387) and (-38,466), 26 Dec 2026). Not a row that is such ground all
//      along (a sett square's edge), and not a tail with a track on one side (a track's kerb is real).
//
//   node scripts/kerb-edges.mjs copenhagen            # dry run: the numbers
//   node scripts/kerb-edges.mjs copenhagen --write    # needs --max-old-space-size=3200, and nothing else heavy beside it
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {groundReader,kind} from './ground-paint.mjs';
import {classAt,settLanes,LEVEL} from './kerb-level.mjs';
import {packRow,unpackRow} from '../src/kerb-join.js';

export const EDGE={step:.5,in:.02,look:.3,snap:.02,stub:.8,simplify:.1,twin:.35,join:.6,least:1.5,loop:3,end:3,wide:5,lane:1.6,off:1,street:14,strip:1.5,reach:1.8,near:1.2,through:25,thin:.06,hook:110,fair:.2,tip:.6,tipTurn:35,hair:.1,jog:.8,ease:1.5,par:20,bridge:2.5,bridgeTo:40,bridgeOpp:130,beside:.4,tipLong:1.5,tipLongTurn:50,meet:.5,meetEnd:1,run:5,spur:3,spurTurn:50,corner:1.5,wall:.3,tail:1,tailMax:6};
const DRIVEN={R:1,S:1,T:1};
// a kerb between these two? one side driven, the other not the same; W water, B a house: none against those
export const worthy=(a,b)=>a!==b&&!!(DRIVEN[a]||DRIVEN[b])&&a!=='W'&&b!=='W'&&a!=='B'&&b!=='B';
const lengthOf=r=>{let m=0;for(let i=0;i+1<r.length;i++)m+=Math.hypot(r[i+1][0]-r[i][0],r[i+1][1]-r[i][1]);return m;};

// The pieces of triangle edges a kerb runs along. tiles: the tiles' triangle arrays (18 floats a triangle); at(x,z) as
// groundReader gives it; none(x,z): 'W', 'B' or 'N' for a spot nothing is drawn on; settLane(x,z,r): a car lane on stone
// within r; skip(x,z): true where no kerb is wanted (a station's level plaza); lane(x,z,r): a car lane within r, and
// surveyed(x,z,r): one of the city's kerb rows within r (both or neither: with neither every worthy edge is taken).
// -> [[x1,z1,x2,z2],...]
export function edgeSegments(tiles,at,{none=()=>'N',settLane=null,skip=null,lane=null,surveyed=null}={},E=EDGE){
 const cls=(x,z)=>classAt(at,x,z)??none(x,z),segs=[],L=LEVEL.setts;
 const trackEnd=(x,z,ux,uz,nx,nz)=>{for(const side of [1,-1]){if(cls(x+nx*E.look*side,z+nz*E.look*side)!=='T')continue;let deep=true;for(let o=1;o<=E.end&&deep;o+=.5)deep=cls(x+nx*o*side,z+nz*o*side)==='T';if(!deep)continue;
   const bx=x+nx*side,bz=z+nz*side;let run=0;for(const d of [1,-1])for(let q=.5;q<=E.wide;q+=.5){if(cls(bx+ux*q*d,bz+uz*q*d)==='T')run+=.5;else break;}if(run<E.wide)return true;}return false;};
 // an edge two triangles of one surface share is inside that surface (a polygon's own triangulation): never a kerb. Told
 // by the edge itself, to the millimetre; the probe beside the edge cannot tell near a corner, where a long thin
 // triangle's inner edge has other ground 2 cm beside it for metres
 const edgeKey=(a,i,e)=>{const o=[0,6,12],p=i+o[e],q=i+o[(e+1)%3],ax=Math.round(a[p]*1000),az=Math.round(a[p+2]*1000),bx=Math.round(a[q]*1000),bz=Math.round(a[q+2]*1000),first=ax<bx||ax===bx&&az<=bz;return (first?ax+','+az+','+bx+','+bz:bx+','+bz+','+ax+','+az)+'|'+Math.round(a[i+1]*1e5)+kind(a[i+1],a[i+3]);};
 // a street's edge: a car lane met across the driven ground on either side of the edge (a track's kerb to its pavement
 // has the lane beyond the track; its kerb to a strip of paving between it and the roadway has it beyond the strip)
 const streetEdge=(x,z,nx,nz)=>{for(const side of [1,-1]){let off=0;for(let d=.5;d<=E.street;d+=.75){const px=x+nx*d*side,pz=z+nz*d*side;if(!DRIVEN[cls(px,pz)]){off+=.75;if(off>E.strip)break;continue;}off=0;if(lane(px,pz,E.reach))return true;}}return false;};
 for(const a of tiles){if(!a)continue;const shared=new Map();for(let i=0;i+17<a.length;i+=18){if(a[i+1]>.09)continue;for(let e=0;e<3;e++){const k=edgeKey(a,i,e);shared.set(k,(shared.get(k)||0)+1);}}
  for(let i=0;i+17<a.length;i+=18){const y=a[i+1];if(y>.09)continue;const P=[[a[i],a[i+2]],[a[i+6],a[i+8]],[a[i+12],a[i+14]]],cx=(P[0][0]+P[1][0]+P[2][0])/3,cz=(P[0][1]+P[1][1]+P[2][1])/3;
  for(let e=0;e<3;e++){if(shared.get(edgeKey(a,i,e))>1)continue;const p=P[e],q=P[(e+1)%3],len=Math.hypot(q[0]-p[0],q[1]-p[1]);if(len<.03)continue;const ux=(q[0]-p[0])/len,uz=(q[1]-p[1])/len;let nx=uz,nz=-ux;if((cx-p[0])*nx+(cz-p[1])*nz<0){nx=-nx;nz=-nz;} // (nx,nz) points into the triangle
   // A long straight edge of a polygon is often the base of a triangle a few millimetres high (a corner of the outline that lies almost on the line):
   // its middle is no guide to which side the surface is on, and 2 cm "into" it is out the other side. Frederiksborggade's roadway by the covered walk,
   // 60 m of edge on a triangle 4 mm high, read as track on its own side: no kerb between the roadway and the cycle track (26 Dec 2026). For such a
   // triangle the surface's side is the one it shows on.
   if(Math.abs((P[1][0]-P[0][0])*(P[2][1]-P[0][1])-(P[2][0]-P[0][0])*(P[1][1]-P[0][1]))/len<E.thin){const mx=(p[0]+q[0])/2,mz=(p[1]+q[1])/2,own=g=>g&&Math.abs(g[1]-y)<1e-6&&g[0]===kind(y,a[i+3]);if(!own(at(mx+nx*E.in,mz+nz*E.in))&&own(at(mx-nx*E.in,mz-nz*E.in))){nx=-nx;nz=-nz;}}
   const n=Math.max(1,Math.round(len/E.step));let from=null;const flush=to=>{if(from!==null&&to-from>.02)segs.push([p[0]+ux*from,p[1]+uz*from,p[0]+ux*to,p[1]+uz*to]);from=null;};
   for(let k=0;k<n;k++){const d=(k+.5)*len/n,x=p[0]+ux*d,z=p[1]+uz*d;let ok=false;const gi=at(x+nx*E.in,z+nz*E.in);
    if(gi&&Math.abs(gi[1]-y)<1e-6){const go=at(x-nx*E.in,z-nz*E.in); // this triangle is what shows on its own side
     if(!go||go[1]<y-1e-6||Math.abs(go[1]-y)<=1e-6&&gi[0]!==go[0]&&String(gi[0])<String(go[0])){ // and lower ground, or none, shows beyond its edge: an edge is read once, from the surface that lies on top (of two at one height, from one of them)
      const ci=cls(x+nx*E.look,z+nz*E.look),co=cls(x-nx*E.look,z-nz*E.look);ok=worthy(ci,co)&&!(skip&&skip(x,z));
      // the ground changes at the edge itself, not only 30 cm from it: where two polygons of carriageway overlap, the upper one's edge has
      // carriageway to both sides, and with a track or a pavement within the probe's reach it was read as that one's kerb, a second row
      // a hand's width beside the true one (the spur on Nørre Voldgade's track, 26 Dec 2026)
      // (A strip of the lower one under E.hair wide is the same edge: at 2 cm it reads as carriageway, and its own edge, under the upper
      // polygon, is never read.)
      if(ok){const c=cls(x+nx*E.in,z+nz*E.in);if(c===cls(x-nx*E.in,z-nz*E.in)&&c===cls(x-nx*E.hair,z-nz*E.hair))ok=false;}
      if(ok&&lane&&surveyed)ok=streetEdge(x,z,nx,nz)||surveyed(x,z,E.near);
      if(ok&&(ci==='T'||co==='T'))ok=!trackEnd(x,z,ux,uz,nx,nz);
      if(ok&&settLane&&(ci==='S'&&co==='R'||ci==='R'&&co==='S')){const side=ci==='S'?1:-1;let driven=false;for(let o=L.step;o<=L.reach&&!driven;o+=L.step){const px=x+nx*o*side,pz=z+nz*o*side;if(cls(px,pz)!=='S'){if(o>L.gap)break;continue;}driven=settLane(px,pz,L.near);}if(driven)ok=false;}}}
    if(ok){if(from===null)from=k*len/n;}else flush(k*len/n);}
   flush(len);}}}
 return segs;}

// Segments -> rows: the same piece found from two triangles once, ends that meet strung together (two at a point: at a
// point where three meet the rows end). First the stubs go: a triangle's inner edge runs into its polygon's corner at
// a flat angle, and its last half metre has other ground 6 cm beside it; read as an edge, that piece hung off the
// corner and parted the row there. A piece under EDGE.stub with one end free and the other where more pieces meet.
export function chainSegments(segs,E=EDGE){const key=(x,z)=>Math.round(x/E.snap)+','+Math.round(z/E.snap),seen=new Set(),list=[];
 for(const s of segs){const a=key(s[0],s[1]),b=key(s[2],s[3]);if(a===b)continue;const k=a<b?a+'|'+b:b+'|'+a;if(seen.has(k))continue;seen.add(k);list.push({a,b,p:[s[0],s[1]],q:[s[2],s[3]],used:false});}
 const ends=new Map(),add=(k,s)=>{let l=ends.get(k);if(!l)ends.set(k,l=[]);l.push(s);};for(const s of list){add(s.a,s);add(s.b,s);}
 for(let again=true;again;){again=false;for(const s of list){if(s.used||Math.hypot(s.q[0]-s.p[0],s.q[1]-s.p[1])>=E.stub)continue;const da=ends.get(s.a).length,db=ends.get(s.b).length;
   if(da===1&&db>=3||db===1&&da>=3){s.used=true;for(const k of [s.a,s.b])ends.set(k,ends.get(k).filter(t=>t!==s));again=true;}}}
 const next=k=>{const l=ends.get(k);if(l.length!==2)return null;const t=l[0].used?l[1]:l[0];return t.used?null:t;},rows=[];
 for(const s of list){if(s.used)continue;s.used=true;const row=[s.p,s.q];let tail=s.b,head=s.a,t;
  while((t=next(tail))){t.used=true;if(t.a===tail){row.push(t.q);tail=t.b;}else{row.push(t.p);tail=t.a;}}
  while((t=next(head))){t.used=true;if(t.b===head){row.unshift(t.p);head=t.a;}else{row.unshift(t.q);head=t.b;}}
  rows.push(row);}
 return rows;}
export const simplify=(pts,tol)=>{if(pts.length<3)return pts;const keep=new Uint8Array(pts.length);keep[0]=keep[pts.length-1]=1;const st=[[0,pts.length-1]];
 while(st.length){const [i,j]=st.pop();let best=0,bi=-1;const a=pts[i],b=pts[j],l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let k=i+1;k<j;k++){const t=l<1e-9?0:Math.max(0,Math.min(1,((pts[k][0]-a[0])*(b[0]-a[0])+(pts[k][1]-a[1])*(b[1]-a[1]))/(l*l))),d=Math.hypot(a[0]+(b[0]-a[0])*t-pts[k][0],a[1]+(b[1]-a[1])*t-pts[k][1]);if(d>best){best=d;bi=k;}} // to the piece, not its line: a row that turns back on itself keeps its turn
  if(best>tol){keep[bi]=1;st.push([i,bi],[bi,j]);}}return pts.filter((_,k)=>keep[k]);};
const ringArea=r=>{let a=0;for(let i=0;i+1<r.length;i++)a+=r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1];return Math.abs(a)/2;};

// Rows whose ends lie within E.join of each other, neither behind the other and not pointing the same way, strung into
// one (the nearest pair first, an end joined once); a row whose own two ends meet so is closed.
// E.joinOpp (0.5): the two ends' own directions may agree by no more than this (cosine); E.joinCos (-0.3): the way to the other end
// lies within this of each end's own direction (cosine); clear(e,o): the caller's own say on a pair of ends {ri,w,x,z,ux,uz}.
export function joinRows(rows,E=EDGE,clear=null){const C=Math.max(1,E.join),opp=E.joinOpp??.5,cosTo=E.joinCos??-.3,grid=new Map(),ends=[];
 rows.forEach((r,ri)=>{const n=r.length;if(n<2)return;for(const [w,p,q] of [[0,r[0],r[1]],[1,r[n-1],r[n-2]]]){const l=Math.hypot(p[0]-q[0],p[1]-q[1])||1,e={ri,w,x:p[0],z:p[1],ux:(p[0]-q[0])/l,uz:(p[1]-q[1])/l,to:null};ends.push(e);const k=Math.floor(e.x/C)+','+Math.floor(e.z/C);let g=grid.get(k);if(!g)grid.set(k,g=[]);g.push(e);}});
 const pairs=[];for(const e of ends){const gx=Math.floor(e.x/C),gz=Math.floor(e.z/C);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const o of grid.get((gx+i)+','+(gz+j))||[]){if(o===e||o.ri<e.ri||o.ri===e.ri&&o.w<=e.w)continue;const dx=o.x-e.x,dz=o.z-e.z,d=Math.hypot(dx,dz);if(d>E.join)continue;
   if(e.ux*o.ux+e.uz*o.uz>opp)continue; // both ends point the same way: two rows side by side that stop together, not one row with a break
   if(d>1e-6&&((dx*e.ux+dz*e.uz)/d<cosTo||(-dx*o.ux-dz*o.uz)/d<cosTo))continue;if(clear&&!clear(e,o))continue;pairs.push([d,e,o]);}}
 pairs.sort((a,b)=>a[0]-b[0]);for(const [,e,o] of pairs)if(!e.to&&!o.to){e.to=o;o.to=e;}
 const end=new Map();for(const e of ends)end.set(e.ri+':'+e.w,e);const used=new Set(),out=[];
 const run=(ri,w)=>{ // from row ri, entered at its end w: its points in that order, then on through the far end's link
  const pts=[];for(;;){used.add(ri);const r=w===0?rows[ri]:rows[ri].slice().reverse();for(const p of r){const l=pts[pts.length-1];if(!l||Math.hypot(l[0]-p[0],l[1]-p[1])>1e-6)pts.push(p);}const far=end.get(ri+':'+(1-w)),nx=far&&far.to;if(!nx)return pts;if(used.has(nx.ri)){if(nx.ri===startRow)pts.push(pts[0]);return pts;}ri=nx.ri;w=nx.w;}};
 let startRow=-1;
 rows.forEach((r,ri)=>{if(used.has(ri)||r.length<2)return;let s=ri,w=0;const seen=new Set([ri]);for(;;){const e=end.get(s+':'+w),p=e&&e.to;if(!p||seen.has(p.ri))break;seen.add(p.ri);s=p.ri;w=1-p.w;} // back to the chain's free end (or once round a ring)
  startRow=s;out.push(run(s,w));});
 return out;}

// The rows tidied: wiggles out, a ring round a scrap out (inside(x,z): the class in it; an island stays), of two rows side
// by side the longer stays (seed: rows that are laid anyway, a surveyed street's), then cut where a lane crosses (lanes:
// [[x,z],...] polylines), and what is left under E.least goes. -> {rows, stats}
// A station's halls, stair wells and boxes (stations.json: {at, yaw, half}) -> (x,z) => inside one, grown by `grow`
export function structureRects(stations,grow=EDGE.wall){
 // a box is a low walled enclosure standing on its island: the kerb passes along it, so only what is inside it goes
 const rects=[...(stations?.halls||[]).map(r=>[r,grow]),...(stations?.wells||[]).map(r=>[r,grow]),...(stations?.boxes||[]).map(r=>[r,0])].filter(([r])=>r?.at&&r.half).map(([r,g])=>({x:r.at[0],z:r.at[1],c:Math.cos(r.yaw||0),s:Math.sin(r.yaw||0),a:r.half[0]+g,b:r.half[1]+g}));
 return (x,z)=>{for(const r of rects){const dx=x-r.x,dz=z-r.z;if(Math.abs(dx*r.c+dz*r.s)<=r.a&&Math.abs(-dx*r.s+dz*r.c)<=r.b)return true;}return false;};
}
// Rule 9: rows and seed are lists of [x,z]. -> the rows that stand (new lists; seed rows are not returned), ends set on each other.
export function standRows(rows,seed=[],E=EDGE,stats={}){
 const all=rows.map(r=>r.map(q=>q.slice())).concat(seed),n=rows.length,S=4,segs=new Map(),len=all.map(lengthOf),gone=new Uint8Array(all.length);
 const index=()=>{segs.clear();all.forEach((r,ri)=>{if(gone[ri])return;for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1];for(let gx=Math.floor(Math.min(a[0],b[0])/S);gx<=Math.floor(Math.max(a[0],b[0])/S);gx++)for(let gz=Math.floor(Math.min(a[1],b[1])/S);gz<=Math.floor(Math.max(a[1],b[1])/S);gz++){const k=gx+','+gz;let l=segs.get(k);if(!l)segs.set(k,l=[]);l.push(ri,i);}}});};index();
 const endOf=(r,e)=>e?r[r.length-1]:r[0],into=(r,e)=>{const a=endOf(r,e),b=e?r[r.length-2]:r[1],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l];}; // from the end into the row
 // the nearest other row to this end: {k, d, pt, u (that row's direction there), end: which of its ends this is by, or -1 for its side}
 const meetOf=(ri,e)=>{const p=endOf(all[ri],e),gx=Math.floor(p[0]/S),gz=Math.floor(p[1]/S);let best=null;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const l=segs.get((gx+i)+','+(gz+j));if(!l)continue;
   for(let q=0;q<l.length;q+=2){const k=l[q],si=l[q+1];if(k===ri||gone[k])continue;const r=all[k],a=r[si],b=r[si+1],dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz;if(!L)continue;
    const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/L)),x=a[0]+dx*t,z=a[1]+dz*t,d=Math.hypot(p[0]-x,p[1]-z);
    const d0=si===0?Math.hypot(p[0]-r[0][0],p[1]-r[0][1]):Infinity,d1=si===r.length-2?Math.hypot(p[0]-r[r.length-1][0],p[1]-r[r.length-1][1]):Infinity,end=d0<=E.meetEnd&&d0<=d1?0:d1<=E.meetEnd?1:-1;
    if(d>E.meet&&end<0)continue;const dd=end<0?d:Math.min(d0,d1);if(best&&best.d<=dd)continue;const l1=Math.sqrt(L);best={k,d:dd,pt:end<0?[x,z]:endOf(r,end).slice(),u:[dx/l1,dz/l1],end};}}
  return best;};
 const meets=new Array(n);let changed=true,pass=0;stats.lone=0;stats.spurs=0;stats.bumps=0;stats.loops=0;
 const sift=shapes=>{changed=false;
  const parent=all.map((_,i)=>i),find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  for(let ri=0;ri<n;ri++){if(gone[ri])continue;meets[ri]=[meetOf(ri,0),meetOf(ri,1)];for(const m of meets[ri])if(m){const a=find(ri),b=find(m.k);if(a!==b)parent[a]=b;}}
  const total=new Map();for(let i=0;i<all.length;i++)if(!gone[i]){const f=find(i);total.set(f,(total.get(f)||0)+len[i]);}
  for(let ri=0;ri<n;ri++){if(gone[ri])continue;const r=all[ri],[m0,m1]=meets[ri],drop=why=>{gone[ri]=1;stats[why]++;changed=true;stats.where?.push([why,r[0][0],r[0][1],ri]);}; // stats.where: a list to note each place in, for a look
   if(len[ri]>=E.spur&&Math.hypot(r[0][0]-r[r.length-1][0],r[0][1]-r[r.length-1][1])<E.snap*2)continue; // a closed row: an island, kept or not by rule 5 (one under E.spur metres round is a post's plinth: a loop, below)
   if(len[ri]<E.spur&&Math.hypot(r[0][0]-r[r.length-1][0],r[0][1]-r[r.length-1][1])<=E.meet){drop('loops');continue;}
   if(total.get(find(ri))<E.run){drop('lone');continue;}
   if(!shapes||len[ri]>=E.spur)continue;
   if(m0&&m1&&m0.k===m1.k&&!(m0.end>=0&&m1.end>=0&&m0.end!==m1.end)){drop('bumps');continue;}
   const m=m0&&!m1?m0:m1&&!m0?m1:null;if(m&&m.end<0){const u=into(r,m===m0?0:1);if(Math.abs(u[0]*m.u[0]+u[1]*m.u[1])<Math.cos(E.spurTurn*Math.PI/180))drop('spurs');}}
 };
 while(changed&&pass++<6)sift(true);
 // the ends set on each other. On a row's side, on a surveyed row or end on end in one line: a last short piece to the
 // neighbour's point (the end itself stays: moving it would turn the whole last piece). Two ends at a corner: both go to
 // where their lines cross, along their own lines, if that is within E.corner of both and leaves no row under E.least.
 stats.set=0;stats.corners=0;const cos30=Math.cos(Math.PI/6),links=[];
 for(let ri=0;ri<n;ri++){if(gone[ri])continue;const r=all[ri];
  for(const e of [0,1]){const m=meetOf(ri,e);if(!m||m.d<.03)continue;const p=endOf(r,e),link=q=>{if(m.d>E.meet)return;links.push([ri,e,q.slice(),m.k,m.end]);}; // laid after the loop: a new first point would shift the pieces the grid knows
   const u=into(r,e);
   if(m.end<0||m.k>=n){if(Math.abs(u[0]*m.u[0]+u[1]*m.u[1])<=cos30||m.end>=0)link(m.pt);continue;} // not beside a row that runs the same way (a strip's two kerbs)
   const o=all[m.k],q=endOf(o,m.end),v=into(o,m.end),c=u[0]*v[0]+u[1]*v[1];
   if(c<-cos30){link(q);continue;} // the two rows go on from each other
   if(c>cos30)continue; // side by side, the same way: two kerbs, not one
   const den=u[0]*v[1]-u[1]*v[0],sr=((q[0]-p[0])*v[1]-(q[1]-p[1])*v[0])/den,so=((q[0]-p[0])*u[1]-(q[1]-p[1])*u[0])/den; // metres from each end along its own line (into the row: positive)
   const lr=Math.hypot(p[0]-(e?r[r.length-2]:r[1])[0],p[1]-(e?r[r.length-2]:r[1])[1]),lo=Math.hypot(q[0]-(m.end?o[o.length-2]:o[1])[0],q[1]-(m.end?o[o.length-2]:o[1])[1]);
   if(Math.abs(sr)<=E.corner&&Math.abs(so)<=E.corner&&sr<lr-.05&&so<lo-.05&&lengthOf(r)-sr>=E.least&&lengthOf(o)-so>=E.least){const X=[p[0]+u[0]*sr,p[1]+u[1]*sr];if(e)r[r.length-1]=X;else r[0]=X;if(m.end)o[o.length-1]=X.slice();else o[0]=X.slice();stats.corners++;stats.where?.push(['corner',X[0],X[1],ri]);}
   else link(q);}}
 for(const [ri,e,q,k,ke] of links){const r=all[ri],p=endOf(r,e);if(Math.hypot(p[0]-q[0],p[1]-q[1])<.03)continue;
  if(ke>=0){const t=endOf(all[k],ke);if(Math.hypot(p[0]-t[0],p[1]-t[1])<.03)continue;} // the other row has come to this end already
  if(e)r.push(q);else r.unshift(q);stats.set++;stats.where?.push(['set',q[0],q[1],ri]);}
 // a row whose only neighbour's end went to a corner with a third row may stand alone now
 for(let i=0;i<n;i++)len[i]=lengthOf(all[i]);index();changed=true;pass=0;while(changed&&pass++<6)sift(false);
 const out=[];for(let ri=0;ri<n;ri++)if(!gone[ri])out.push(all[ri]);return out;
}
// rows -> rows without their tails out in the roadway (rule 8b). cls(x,z): the ground's class; seed: surveyed rows (neighbours).
// fresh(): called between ground tiles, the rows taken tile by tile (the caller's ground reader keeps a grid for every tile it has looked
// into: read over the whole city in one go it went past 2.6 GB).
export function roadTails(rows,{cls,seed=[],fresh=null},E=EDGE,stats={}){
 stats.tails=0;stats.tailM=0;const C=4,grid=new Map(),car=c=>c==='R'||c==='S',S=[]; // S: every row's pieces, flat [x1,z1,x2,z2,row]; grid: 4 m cells -> pieces (points sampled along 1,200 km of rows took 300 MB)
 const put=(r,ri)=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],at=S.length;S.push(a[0],a[1],b[0],b[1],ri);for(let gx=Math.floor(Math.min(a[0],b[0])/C);gx<=Math.floor(Math.max(a[0],b[0])/C);gx++)for(let gz=Math.floor(Math.min(a[1],b[1])/C);gz<=Math.floor(Math.max(a[1],b[1])/C);gz++){const k=gx*200003+gz;let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(at);}}};
 rows.forEach(put);seed.forEach(r=>put(r,-1));
 const free=(ri,x,z)=>{const g0=Math.floor((x-E.meetEnd)/C),g1=Math.floor((x+E.meetEnd)/C),h0=Math.floor((z-E.meetEnd)/C),h1=Math.floor((z+E.meetEnd)/C);for(let gx=g0;gx<=g1;gx++)for(let gz=h0;gz<=h1;gz++){const l=grid.get(gx*200003+gz);if(!l)continue;
   for(const i of l){if(S[i+4]===ri)continue;const dx=S[i+2]-S[i],dz=S[i+3]-S[i+1],k=Math.max(0,Math.min(1,((x-S[i])*dx+(z-S[i+1])*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(S[i]+dx*k-x,S[i+1]+dz*k-z)<E.meetEnd)return false;}}return true;};
 // asphalt on one side and setts on the other
 const between=(x,z,nx,nz)=>{const l=cls(x+nx*E.look,z+nz*E.look),r=cls(x-nx*E.look,z-nz*E.look);return car(l)&&car(r)&&l!==r;};
 const out=rows.slice(),tile=r=>Math.floor(r[0][0]/300)+'_'+Math.floor(r[0][1]/300),order=rows.map((r,i)=>i).sort((a,b)=>{const ka=tile(rows[a]),kb=tile(rows[b]);return ka<kb?-1:ka>kb?1:a-b;});let last=null;
 for(const ri of order){let r=rows[ri];const total=lengthOf(r);
  if(r.length<2||Math.hypot(r[0][0]-r.at(-1)[0],r[0][1]-r.at(-1)[1])<.05||total<E.tail+E.least)continue;
  if(!free(ri,r[0][0],r[0][1])&&!free(ri,r.at(-1)[0],r.at(-1)[1]))continue;
  if(fresh&&tile(r)!==last){last=tile(r);fresh();}
  for(const end of [0,1]){const p=end?r.slice().reverse():r;if(!free(ri,p[0][0],p[0][1]))continue;
   // walk in from the end, a reading every 25 cm: how far both sides are cars' ground
   let run=0,cut=-1,stop=false;for(let i=0;i+1<p.length&&!stop;i++){const a=p[i],b=p[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-6)continue;const ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l,n=Math.max(1,Math.ceil(l/.25));
     for(let k=0;k<n;k++){const d=(k+.5)*l/n,x=a[0]+ux*d,z=a[1]+uz*d;if(between(x,z,-uz,ux)){if(run+(k+1)*l/n>E.tailMax){stop=true;cut=-1;break;}cut=run+(k+1)*l/n;}else{stop=true;break;}}
     run+=l;}
   if(!stop||cut<E.tail||lengthOf(p)-cut<Math.max(E.least,E.run||0))continue; // not stopped: the whole row is such ground (another matter); what is left must stand as a run of its own (rule 9), or a pavement's short kerb would go with its tail
   // the row from `cut` metres in
   const q=[];let acc=0;for(let i=0;i+1<p.length;i++){const a=p[i],b=p[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(acc+l<=cut+1e-9){acc+=l;continue;}if(!q.length){const t=Math.max(0,(cut-acc)/l);q.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}q.push(b);acc+=l;}
   if(q.length<2)continue;stats.tails++;stats.tailM+=cut;stats.where?.push(['tail',p[0][0],p[0][1],ri,+cut.toFixed(1)]);r=end?q.reverse():q;}
  out[ri]=r;}
 return out;
}
export function tidyRows(rows,{seed=[],lanes=[],inside=null,skip=null,fresh=null}={},E=EDGE){ // skip(x,z): no kerb is wanted there (edgeSegments' own): a break left for it is not closed
 const inRing=(r,x,z)=>{let c=false;for(let i=0,j=r.length-2;i<r.length-1;j=i++){const p=r[i],q=r[j];if((p[1]>z)!==(q[1]>z)&&x<p[0]+(q[0]-p[0])*(z-p[1])/(q[1]-p[1]))c=!c;}return c;};
 const laneIn=lanes.length?(()=>{const S=4,g=new Map();for(const lane of lanes)for(let i=0;i+1<lane.length;i++){const p=lane[i],q=lane[i+1],l=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.max(1,Math.ceil(l/.4));for(let k=0;k<=n;k++){const x=p[0]+(q[0]-p[0])*k/n,z=p[1]+(q[1]-p[1])*k/n,key=Math.floor(x/S)+','+Math.floor(z/S);let c=g.get(key);if(!c)g.set(key,c=[]);c.push(x,z);}}
  return r=>{let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;for(const [x,z] of r){if(x<x0)x0=x;if(x>x1)x1=x;if(z<z0)z0=z;if(z>z1)z1=z;}for(let gx=Math.floor(x0/S);gx<=Math.floor(x1/S);gx++)for(let gz=Math.floor(z0/S);gz<=Math.floor(z1/S);gz++){const c=g.get(gx+','+gz);if(!c)continue;for(let i=0;i<c.length;i+=2)if(c[i]>=x0&&c[i]<=x1&&c[i+1]>=z0&&c[i+1]<=z1&&inRing(r,c[i],c[i+1]))return true;}return false;};})():null;
 const stats={rings:0,driven:0,hooks:0,twins:0,lowered:0,short:0,faired:0,tips:0,eased:0,bridged:0,longTips:0},C=.5,grid=new Map(),put=m=>{const k=Math.floor(m[0]/C)+','+Math.floor(m[1]/C);let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(m);};
 const near=(x,z,ux,uz)=>{const gx=Math.floor(x/C),gz=Math.floor(z/C);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const q of grid.get((gx+i)+','+(gz+j))||[])if(Math.hypot(q[0]-x,q[1]-z)<E.twin&&Math.abs(q[2]*ux+q[3]*uz)>.8)return true;return false;};
 const walk=(r,f)=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-6)continue;const ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l,n=Math.max(1,Math.ceil(l/.25));for(let k=0;k<n;k++)f(a,b,k/n,(k+1)/n,ux,uz);}};
 for(const r of seed)walk(r,(a,b,t0,t1,ux,uz)=>put([a[0]+(b[0]-a[0])*(t0+t1)/2,a[1]+(b[1]-a[1])*(t0+t1)/2,ux,uz]));
 let out=[];
 for(const r of rows.map(r=>simplify(r,E.simplify)).sort((a,b)=>lengthOf(b)-lengthOf(a))){
  const closed=r.length>3&&Math.hypot(r[0][0]-r[r.length-1][0],r[0][1]-r[r.length-1][1])<E.snap*2;
  // a small ring with a car lane through it is no island: nothing a car drives over is kerbed all round (a pale scrap 2.4 m by 2 m ringed in the sett
  // lane over Israels Plads, the robot's picture on ship183; a real refuge has its lanes beside it)
  if(closed&&laneIn&&ringArea(r)<E.through&&laneIn(r)){stats.driven++;continue;}
  if(closed&&ringArea(r)<E.loop){let cx=0,cz=0;for(let i=0;i+1<r.length;i++){cx+=r[i][0];cz+=r[i][1];}cx/=r.length-1;cz/=r.length-1;if(!inside||inside(cx,cz)!=='I'){stats.rings++;continue;}}
  let cur=[];const mine=[];
  walk(r,(a,b,t0,t1,ux,uz)=>{const mx=a[0]+(b[0]-a[0])*(t0+t1)/2,mz=a[1]+(b[1]-a[1])*(t0+t1)/2;
   if(near(mx,mz,ux,uz)){stats.twins+=.25;if(cur.length>1)out.push(cur);cur=[];}else{if(!cur.length)cur.push([a[0]+(b[0]-a[0])*t0,a[1]+(b[1]-a[1])*t0]);cur.push([a[0]+(b[0]-a[0])*t1,a[1]+(b[1]-a[1])*t1]);mine.push([mx,mz,ux,uz]);}});
  if(cur.length>1)out.push(cur);for(const m of mine)put(m);}
 out=joinRows(out.map(r=>simplify(r,.005)),E).map(r=>simplify(r,.005));
 // A hook at a row's end: a last piece under E.stub that turns back on the row by more than E.hook degrees. The probe 30 cm beside an edge reaches
 // over the far side of an acute corner and reads half a metre of kerb along the wrong edge there; strung onto the row's end it left the row
 // pointing back the way it came, and the row that goes on from the corner was not joined (the square's corner at Nørregade's mouth; the "hooked
 // stubs" and "short spurs turned back" in the robot's pictures of 26 Dec 2026). The hook goes, and the ends are joined again.
 {const cosHook=Math.cos(E.hook*Math.PI/180),unhook=r=>{let p=r;if(p.length>2&&Math.hypot(p[0][0]-p[p.length-1][0],p[0][1]-p[p.length-1][1])<E.snap*2)return p; // a ring has no ends
   for(const end of [0,1]){if(p.length<3)break;const n=p.length,a=end?p[n-1]:p[0],b=end?p[n-2]:p[1],c=end?p[n-3]:p[2],l=Math.hypot(a[0]-b[0],a[1]-b[1]),m=Math.hypot(b[0]-c[0],b[1]-c[1]);if(l>=E.stub||l<1e-6||m<1e-6)continue;
    if(((b[0]-c[0])*(a[0]-b[0])+(b[1]-c[1])*(a[1]-b[1]))/(l*m)<cosHook){p=end?p.slice(0,-1):p.slice(1);stats.hooks++;}}return p;};
  const before=stats.hooks;out=out.map(unhook);if(stats.hooks>before)out=joinRows(out,E).map(r=>simplify(r,.005));}
 // Fair lines. The ground is polygons drawn one by one: where two of them meet along a kerb, one starts 15 or 30 cm beside where the other
 // stopped, and the kerb read off their edges stepped sideways there (15,400 such steps in the city), and 17,400 row ends had a last piece
 // of half a metre turned off the row's line, the corner of the next polygon. On foot each one is a kink or a spur in the stones: "random
 // curbs again" (Daniel, 26 Dec 2026). So a kerb is true to E.fair, not to the centimetre: a point nearer than that to the line through
 // the points beside it goes, and a last piece under E.tip that leaves the row's line by more than E.tipTurn degrees goes (three at most
 // at an end: a rounded corner is not eaten). Ends that face each other afterwards are joined.
 if(E.fair){const cosTip=Math.cos(E.tipTurn*Math.PI/180),ring=p=>p.length>2&&Math.hypot(p[0][0]-p[p.length-1][0],p[0][1]-p[p.length-1][1])<E.snap*2;
  const tip=r=>{let p=r;if(ring(p))return p;for(const end of [0,1])for(let k=0;k<3&&p.length>2;k++){const n=p.length,a=end?p[n-1]:p[0],b=end?p[n-2]:p[1],c=end?p[n-3]:p[2],l=Math.hypot(a[0]-b[0],a[1]-b[1]),m=Math.hypot(b[0]-c[0],b[1]-c[1]);
    if(l>=E.tip||m<1e-6||l>1e-6&&((b[0]-c[0])*(a[0]-b[0])+(b[1]-c[1])*(a[1]-b[1]))/(l*m)>=cosTip)break;p=end?p.slice(0,-1):p.slice(1);stats.tips++;}return p;};
  out=joinRows(out.map(r=>{const f=simplify(r,E.fair);stats.faired+=r.length-f.length;return tip(f);}),E).map(r=>simplify(r,.005));
  // A bigger step sideways (a piece under E.jog between two pieces that run on the same way, within E.par degrees) is where one polygon of
  // pavement is drawn half a metre in front of the next. The stones do not turn square for half a metre: the kerb leaves the first line
  // E.ease before the step and meets the second E.ease after it (a third of either piece at most, so two steps close together both fit).
  // A kerb that stops and goes on. After all of the above the robot's helper counted 6,612 places where a row ends and another row's end lies
  // 0.4 to 2.5 m on with no row passing between (ship188, 26 Dec 2026), and 6,465 ends whose last piece, under 1.5 m, is turned more than
  // 50 degrees off its row: where the ground's edge is torn for a metre or two (the island nose on Nørre Voldgade at (-449,-167): four
  // such ends and three such breaks in 10 m). A dropped kerb for cars is 3 m and more (and is cut again below, where a lane crosses); a
  // break under E.bridge between two ends that face each other is the ground's seam. So: ends up to E.bridge apart are one row when each
  // lies within E.bridgeTo degrees of the other's own direction, the two rows run on the same way (their ends' directions more than
  // E.bridgeOpp degrees apart: not round a corner, which a straight piece would cut), and no other row passes within E.beside of the
  // piece between them. Then a last piece under E.tipLong turned more than E.tipLongTurn degrees goes, unless another row is within
  // E.beside of its end (a kerb that meets another).
  if(E.bridge){const D=1,rad=Math.PI/180,points=rows=>{const g=new Map();rows.forEach((r,ri)=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(l/.3));for(let k=0;k<=n;k++){const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n,key=Math.floor(x/D)+','+Math.floor(z/D);let c=g.get(key);if(!c)g.set(key,c=[]);c.push(x,z,ri);}}});
    return (x,z,d,not1,not2)=>{const gx=Math.floor(x/D),gz=Math.floor(z/D);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const c=g.get((gx+i)+','+(gz+j));if(!c)continue;for(let k=0;k<c.length;k+=3)if(c[k+2]!==not1&&c[k+2]!==not2&&Math.hypot(c[k]-x,c[k+1]-z)<d)return true;}return false;};};
   let other=points(out);const n0=out.length;
   out=joinRows(out,{...E,join:E.bridge,joinCos:Math.cos(E.bridgeTo*rad),joinOpp:Math.cos(E.bridgeOpp*rad)},(e,o)=>{if(e.ri===o.ri)return false;for(const t of [.25,.5,.75]){const x=e.x+(o.x-e.x)*t,z=e.z+(o.z-e.z)*t;if(other(x,z,E.beside,e.ri,o.ri)||skip&&skip(x,z))return false;}return true;} /* not where a station or a surveyed street wants no kerb (a lift's wall on the island's edge at Nørreport) */).map(r=>simplify(r,.005));stats.bridged=n0-out.length;
   other=points(out);const cosLong=Math.cos(E.tipLongTurn*rad);
   out=out.map((r,ri)=>{let p=r;if(ring(p))return p;for(const end of [0,1]){if(p.length<3)break;const n=p.length,a=end?p[n-1]:p[0],b=end?p[n-2]:p[1],c=end?p[n-3]:p[2],l=Math.hypot(a[0]-b[0],a[1]-b[1]),m=Math.hypot(b[0]-c[0],b[1]-c[1]);
     if(l>=E.tipLong||l<1e-6||m<1e-6||((b[0]-c[0])*(a[0]-b[0])+(b[1]-c[1])*(a[1]-b[1]))/(l*m)>=cosLong||other(a[0],a[1],E.beside,ri))continue;p=end?p.slice(0,-1):p.slice(1);stats.longTips++;}return p;});
   out=joinRows(out,E).map(r=>simplify(r,.005));}
  const cosPar=Math.cos(E.par*Math.PI/180),ease=r=>{if(r.length<4||ring(r))return r;const p=r.map(q=>q.slice());
   for(let i=1;i+2<p.length;i++){const a=p[i-1],b=p[i],c=p[i+1],d=p[i+2],l=Math.hypot(c[0]-b[0],c[1]-b[1]),l0=Math.hypot(b[0]-a[0],b[1]-a[1]),l1=Math.hypot(d[0]-c[0],d[1]-c[1]);if(l>=E.jog||l<1e-6||l0<1||l1<1)continue;
    const u0=[(b[0]-a[0])/l0,(b[1]-a[1])/l0],u1=[(d[0]-c[0])/l1,(d[1]-c[1])/l1];if(u0[0]*u1[0]+u0[1]*u1[1]<cosPar||Math.abs((c[0]-b[0])*u0[1]-(c[1]-b[1])*u0[0])<.05)continue;
    const t=Math.min(E.ease,l0/3,l1/3);p[i]=[b[0]-u0[0]*t,b[1]-u0[1]*t];p[i+1]=[c[0]+u1[0]*t,c[1]+u1[1]*t];stats.eased++;i++;}return p;};
  out=out.map(ease);}
 // lowered where a lane crosses
 if(lanes.length){const S=4,seg=new Map();out.forEach((r,ri)=>{let s=0;for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let gx=Math.floor(Math.min(a[0],b[0])/S);gx<=Math.floor(Math.max(a[0],b[0])/S);gx++)for(let gz=Math.floor(Math.min(a[1],b[1])/S);gz<=Math.floor(Math.max(a[1],b[1])/S);gz++){const k=gx+','+gz;let q=seg.get(k);if(!q)seg.set(k,q=[]);q.push([ri,a,b,s,l]);}s+=l;}});
  const cuts=out.map(()=>[]);
  for(const lane of lanes)for(let i=0;i+1<lane.length;i++){const p=lane[i],q=lane[i+1],done=new Set();for(let gx=Math.floor(Math.min(p[0],q[0])/S);gx<=Math.floor(Math.max(p[0],q[0])/S);gx++)for(let gz=Math.floor(Math.min(p[1],q[1])/S);gz<=Math.floor(Math.max(p[1],q[1])/S);gz++)for(const [ri,a,b,s,l] of seg.get(gx+','+gz)||[]){
    const rx=q[0]-p[0],rz=q[1]-p[1],sx=b[0]-a[0],sz=b[1]-a[1],den=rx*sz-rz*sx;if(Math.abs(den)<1e-12)continue;const t=((a[0]-p[0])*sz-(a[1]-p[1])*sx)/den,u=((a[0]-p[0])*rz-(a[1]-p[1])*rx)/den;if(t<0||t>1||u<0||u>1)continue;
    const at=s+u*l,k=ri+':'+Math.round(at*20);if(done.has(k))continue;done.add(k);cuts[ri].push(at);}}
  const cut=[];out.forEach((r,ri)=>{if(!cuts[ri].length){cut.push(r);return;}const spans=cuts[ri].sort((a,b)=>a-b).map(c=>[c-E.lane,c+E.lane]),merged=[];for(const sp of spans){const m=merged[merged.length-1];if(m&&sp[0]<=m[1])m[1]=Math.max(m[1],sp[1]);else merged.push(sp.slice());}
   stats.lowered+=merged.length;const at=[0];for(let i=1;i<r.length;i++)at.push(at[i-1]+Math.hypot(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1]));const total=at[at.length-1],point=d=>{let k=1;while(k<r.length-1&&at[k]<d)k++;const l=at[k]-at[k-1]||1,t=Math.max(0,Math.min(1,(d-at[k-1])/l));return [r[k-1][0]+(r[k][0]-r[k-1][0])*t,r[k-1][1]+(r[k][1]-r[k-1][1])*t];};
   let from=0;for(const [c0,c1] of [...merged,[total,total]]){const to=Math.min(total,c0);if(to-from>.01){const piece=[point(from)];for(let k=1;k<r.length-1;k++)if(at[k]>from+.005&&at[k]<to-.005)piece.push(r[k]);piece.push(point(to));cut.push(piece);}from=Math.max(from,c1);if(from>=total)break;}});
  out=cut;}
 const kept=out.filter(r=>{if(lengthOf(r)>=E.least)return true;stats.short++;return false;});
 const tailed=E.tail&&inside?roadTails(kept,{cls:inside,seed,fresh},E,stats):kept;
 return {rows:E.run?standRows(tailed,seed,E,stats):tailed,stats};}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const city=process.argv.slice(2).find(a=>!a.startsWith('--'))||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`;
 const gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;},J=f=>fs.existsSync(`${root}/${f}`)?JSON.parse(fs.readFileSync(`${root}/${f}`,'utf8')):null;
 const {expandCity}=await import('../src/city-pack.js'),{SpatialIndex,inWaterPolygons}=await import('../src/geo.js'),{expandMobility}=await import('../src/mobility-pack.js'),{prepareGraph,routePoint}=await import('../src/mobility.js'),{laidKerbs}=await import('../src/kerb-join.js');
 const data=expandCity(JSON.parse(gz(`${root}/city.pack`))),index=J('surface-index.json'),keys=index.map(t=>t.file.replace(/^surfaces\//,'').replace(/\.bin$/,''));
 const cache=new Map(),get=k=>{if(!cache.has(k)){const f=`${root}/surfaces/${k}.bin.pack`;let a=null;if(fs.existsSync(f)){const b=gz(f);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);}return cache.get(k);};
 const houses=new SpatialIndex(data.buildings||[]),none=(x,z)=>inWaterPolygons(data.water||[],x,z)?'W':houses.at(x,z)?'B':'N';
 const edges=prepareGraph(expandMobility(J('mobility.json')).roads).edges.filter(e=>!e.crossing),lanePoints=[],lanes=[];
 for(const e of edges)for(const off of new Set([e.lane,...(e.laneOffsets||[])])){const l=[];for(let d=0;d<e.length;d+=1){const p=routePoint(e,d,off);l.push([p.x,p.z]);}const p=routePoint(e,e.length,off);l.push([p.x,p.z]);lanes.push(l);for(let d=.5;d<e.length;d+=1){const q=routePoint(e,d,off);lanePoints.push([q.x,q.z]);}}
 const stations=J('stations.json'),survey=J('street-survey.json'),off=[...(stations?.noKerb||[]),...(survey?.noKerb||[])],offGrid=new Map();for(const p of off){const k=Math.floor(p[0]/2)+','+Math.floor(p[1]/2);let l=offGrid.get(k);if(!l)offGrid.set(k,l=[]);l.push(p);}
 const walled=structureRects(stations),skip=(x,z)=>{if(walled(x,z))return true;const gx=Math.floor(x/2),gz=Math.floor(z/2);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const p of offGrid.get((gx+i)+','+(gz+j))||[])if(Math.hypot(p[0]-x,p[1]-z)<EDGE.off)return true;return false;};
 // Memory: a ground reader keeps a grid for every tile it has looked into, and one reader over the whole city with the
 // pieces on top went past 2.6 GB. The lanes on stone are found first with a reader of their own; then each tile is read
 // with a new one, which holds that tile's grid and its neighbours' only.
 const pointGrid=(pts,C=4)=>{const g=new Map();for(const [x,z] of pts){const k=Math.floor(x/C)+','+Math.floor(z/C);let l=g.get(k);if(!l)g.set(k,l=[]);l.push(x,z);}return (x,z,r)=>{const n=Math.ceil(r/C);for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++){const l=g.get((Math.floor(x/C)+a)+','+(Math.floor(z/C)+b));if(l)for(let i=0;i<l.length;i+=2)if(Math.hypot(l[i]-x,l[i+1]-z)<r)return true;}return false;};};
 const rowPoints=[];for(const row of (data.kerbs||[]).map(unpackRow))for(let i=0;i+1<row.length;i++){const a=row[i],b=row[i+1],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.6));for(let k=0;k<=n;k++)rowPoints.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}
 const lane=pointGrid(lanePoints),surveyed=pointGrid(rowPoints,2);
 const t0=Date.now();let settLane=settLanes(lanePoints,groundReader(get).at);const segs=[];
 for(const k of keys){const a=get(k);if(!a)continue;for(const s of edgeSegments([a],groundReader(get).at,{none,settLane,skip,lane,surveyed}))segs.push(s);}
 let reader=groundReader(get);const chained=chainSegments(segs),at=(x,z)=>reader.at(x,z),cls=(x,z)=>classAt(at,x,z);
 const {rows,stats}=tidyRows(chained,{seed:(survey?.kerbs||[]).map(unpackRow),lanes,inside:cls,skip,fresh:()=>{reader=groundReader(get);}}),km=r=>r.reduce((q,x)=>q+lengthOf(x),0)/1000;
 const old=laidKerbs(data.kerbs,{joins:J('kerb-joins.json'),level:J('kerb-level.json'),noKerb:stations?.noKerb,survey}).map(unpackRow);
 console.log(`${city}: ${segs.length} edge pieces -> ${chained.length} rows -> ${rows.length} rows, ${km(rows).toFixed(1)} km (the surveyed rows as laid until now: ${old.length}, ${km(old).toFixed(1)} km)`);
 console.log(`  ${stats.rings} rings round scraps left out, ${stats.driven} small rings with a car lane through them, ${stats.hooks} hooks at row ends, ${stats.faired} points off the line by less than ${EDGE.fair} m and ${stats.tips} turned end pieces taken out, ${stats.eased} steps sideways eased, ${stats.bridged} breaks under ${EDGE.bridge} m between facing ends closed, ${stats.longTips} turned end pieces under ${EDGE.tipLong} m taken out, ${stats.twins.toFixed(0)} m beside another row, lowered at ${stats.lowered} lane crossings, ${stats.short} pieces under ${EDGE.least} m; ${((Date.now()-t0)/1000).toFixed(0)} s`);
 console.log(`  tails out in the roadway (asphalt on one side, setts on the other, the end free): ${stats.tails} taken off, ${(stats.tailM||0).toFixed(0)} m`);
 console.log(`  which rows stand: ${stats.lone} in runs under ${EDGE.run} m, ${stats.spurs} spurs, ${stats.bumps} bumps and ${stats.loops} loops under ${EDGE.spur} m left out; ${stats.set} ends set on a neighbour, ${stats.corners} corners made`);
 const file={note:'Kerb rows read off the ground tiles (scripts/kerb-edges.mjs): whole centimetres, the first point, then the step to each next one. Made again after any step that changes the ground.',rows:rows.map(packRow)};
 if(WRITE){fs.writeFileSync(`${root}/kerb-edges.json`,JSON.stringify(file));console.log(`written ${root}/kerb-edges.json ${fs.statSync(`${root}/kerb-edges.json`).size} bytes`);}
 if(process.env.OUT)fs.writeFileSync(process.env.OUT,JSON.stringify(file));
}
