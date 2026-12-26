// Kerb rows made whole: one continuous line of stones where the data has a row stop and the next begin.
//
// city.pack `kerbs` (scripts/kerb-rows.py) holds a row for every stretch of the city's kerb lines where the drawn ground
// changes across the line. The register's lines are many short features, each looked up on its own from its first
// sample to its last, so where one feature ends and the next begins the stones stop for a metre or two and start again:
// 8,610 pairs of row ends face each other within 3 m (6,387 of them 1 to 2 m apart; gtc-tools/kerbends.mjs, 25 Dec 2026).
// Daniel on the kerb by Marmorkirken (832,-594): "make it a continuous line, like what is that even? and the one on the
// left is shit, like it extends into what?".
//
// joinKerbRows, run where the rows are read (street-life.js lays the stones; scripts/kerb-pads.mjs paves what a closed row
// holds), does three things to the rows' ends that touch no other row (JOIN.touch):
//   a stub goes     a last piece of up to JOIN.stub after a turn of JOIN.sharp or more, ending in nothing: the row ends at
//                   the turn (the stub ran out into the asphalt)
//   ends meet       two loose ends within JOIN.gap of each other, neither turning more than JOIN.turn to reach the other,
//                   are one row (the nearest such pair first); a row's own two ends within JOIN.ring close it into a ring
//   an end reaches  a loose end with no such partner that points at another row's side within JOIN.gap runs on to it
// An end is tried with and without a hook (a last curl of up to JOIN.back[0] that turns JOIN.hook and more from the way
// the row came); the piece between two ends is straight where they line up and else a curve that leaves each end the way
// its row runs, so a corner is rounded and not cut across (Daniel's red line on the first version's picture, 25 Dec).
// No piece is laid where something passes through its line (`through`: a paved way across, a mouth), which only the
// ground can say: the search is made by scripts/kerb-join.mjs.
// A cycle track's mouth stays open: its two kerb ends lie side by side, each a quarter turn from the other.
export const JOIN={touch:.25,gap:2.6,turn:1.15,stub:2.5,sharp:1,ring:3,least:8,cell:4,hook:.6,hooked:1.5,back:[2.5,6],straight:.25,curve:6};

export const unpackRow=row=>{const o=[];let x=0,z=0;for(let i=0;i+1<row.length;i+=2){x+=row[i];z+=row[i+1];o.push([x/100,z/100]);}return o;}; // whole centimetres: the first point, then the step to each next one
export const packRow=pts=>{const o=[];let x=0,z=0;for(const p of pts){const cx=Math.round(p[0]*100),cz=Math.round(p[1]*100);o.push(cx-x,cz-z);x=cx;z=cz;}return o;};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),lengthOf=p=>{let l=0;for(let i=1;i<p.length;i++)l+=dist(p[i-1],p[i]);return l;};
const turnBetween=(ax,az,bx,bz)=>{const la=Math.hypot(ax,az),lb=Math.hypot(bx,bz);if(!la||!lb)return 0;return Math.acos(Math.max(-1,Math.min(1,(ax*bx+az*bz)/(la*lb))));};

// rows: lists of [x,z] points (metres). -> {rows, joined, closed, reached, trimmed}
export function joinKerbPoints(rows,J=JOIN,{through=null}={}){ // through(piece): true where something passes through the line of a piece (a paved link, a mouth): no stones there (scripts/kerb-join.mjs reads it off the ground)
 const origin=[];rows=rows.filter((r,i)=>r.length>1&&origin.push(i)).map(r=>r.map(p=>[p[0],p[1]]));const cut=[],add=[]; // cut: [row, 1 at its first end / 0 at its last, points dropped]; add: the pieces laid between ends
 const C=J.cell,key=(x,z)=>Math.floor(x/C)+','+Math.floor(z/C),isClosed=r=>dist(r[0],r[r.length-1])<.05;
 // every row's pieces by cell, to tell a loose end from one that meets another row, and to find the side an end points at
 const sides=list=>{const segs=new Map();list.forEach((r,i)=>{for(let k=0;k+1<r.length;k++){const a=r[k],b=r[k+1],n=Math.max(1,Math.ceil(dist(a,b)/(C/2))),seen=new Set();for(let t=0;t<=n;t++){const kk=key(a[0]+(b[0]-a[0])*t/n,a[1]+(b[1]-a[1])*t/n);if(seen.has(kk))continue;seen.add(kk);let l=segs.get(kk);if(!l)segs.set(kk,l=[]);l.push([i,k]);}}});
  return (p,own,reach)=>{let best=null,bd=reach;const kx=Math.floor(p[0]/C),kz=Math.floor(p[1]/C),n=Math.ceil(reach/C);for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(const [ri,k] of segs.get((kx+i)+','+(kz+j))||[]){if(ri===own)continue;const a=list[ri][k],b=list[ri][k+1],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l)),q=[a[0]+dx*t,a[1]+dz*t],d=dist(p,q);if(d<bd){bd=d;best={q,d,row:ri};}}return best;};};
 let nearSide=sides(rows);
 let trimmed=0;
 const loose=(i,first)=>{const r=rows[i];return !isClosed(r)&&!nearSide(first?r[0]:r[r.length-1],i,J.touch);};
 const endOf=(i,first)=>{const r=rows[i],p=first?r[0]:r[r.length-1],q=first?r[1]:r[r.length-2];return {i,first,p,d:[p[0]-q[0],p[1]-q[1]]};};
 // how well two ends meet: the gap, and the turns from each end's own direction onto the line between them
 const meet=(e,f,gap)=>{const v=[f.p[0]-e.p[0],f.p[1]-e.p[1]],g=Math.hypot(v[0],v[1]);if(g>gap)return null;if(g<.3)return g;const t1=turnBetween(e.d[0],e.d[1],v[0],v[1]),t2=turnBetween(f.d[0],f.d[1],-v[0],-v[1]);return t1<=J.turn&&t2<=J.turn?g*(1+t1+t2):null;};
 const collect=()=>{const ends=[],grid=new Map();rows.forEach((r,i)=>{if(r.length<2||isClosed(r))return;for(const first of [true,false])if(loose(i,first)){const e=endOf(i,first);ends.push(e);const k=key(e.p[0],e.p[1]);let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(e);}});return {ends,grid};};
 // An end that curls (a hook: its last piece turned J.hook and more from the way the row came, within J.back[0]) may be
 // cut back to where the row still ran true: an end is tried both ways, and the pair that meets with the least gap and
 // turning wins.
 const along=(r,first,back)=>{let run=0;const n=r.length;for(let s=0;s<n-1;s++){const a=first?r[s]:r[n-1-s],b=first?r[s+1]:r[n-2-s],l=dist(a,b);if(run+l>=back){const t=(back-run)/l;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];}run+=l;}return first?r[n-1]:r[0];};
 const unhook=e=>{const r=rows[e.i],n=r.length,len=lengthOf(r);if(n<4||len<J.back[0]+3)return 0;const p1=along(r,e.first,J.back[0]),p2=along(r,e.first,Math.min(J.back[1],len-.5)),tx=p1[0]-p2[0],tz=p1[1]-p2[1];let run=0,cut=0;
  for(let s=0;s<n-2;s++){const a=e.first?r[s]:r[n-1-s],b=e.first?r[s+1]:r[n-2-s];if(turnBetween(a[0]-b[0],a[1]-b[1],tx,tz)<J.hook)break;run+=dist(a,b);if(run>J.back[0])break;cut=s+1;}return cut;};
 const ways=e=>{if(e.ways)return e.ways;const n=unhook(e);e.ways=[e];if(n){const r=rows[e.i],kept=e.first?r.slice(n):r.slice(0,r.length-n),p=e.first?kept[0]:kept[kept.length-1],q=e.first?kept[1]:kept[kept.length-2];e.ways.push({i:e.i,first:e.first,p,d:[p[0]-q[0],p[1]-q[1]],drop:n});}return e.ways;};
 const meeting=(e,f,gap)=>{let best=null;for(const a of ways(e))for(const b of ways(f)){const s=meet(a,b,a.drop||b.drop?gap+J.hooked:gap);if(s!==null&&(!best||s<best[0]))best=[s,a,b];}return best;};
 const partners=(e,grid,gap)=>{const out=[],kx=Math.floor(e.p[0]/C),kz=Math.floor(e.p[1]/C),n=Math.ceil((gap+J.hooked)/C);for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(const f of grid.get((kx+i)+','+(kz+j))||[]){if(f===e||f.i===e.i)continue;const m=meeting(e,f,gap);if(m)out.push([m[0],f,m[1],m[2]]);}return out;};
 // 1. stubs: a short last piece after a sharp turn, its end meeting nothing
 {const {ends,grid}=collect(),cuts=[];for(const e of ends){if(partners(e,grid,J.gap).length)continue;const r=rows[e.i],n=r.length;if(n<3)continue;let run=0,cut=-1;
   for(let s=1;s<n-1;s++){const a=e.first?r[s-1]:r[n-s],b=e.first?r[s]:r[n-1-s],c=e.first?r[s+1]:r[n-2-s];run+=dist(a,b);if(run>J.stub)break;if(turnBetween(a[0]-b[0],a[1]-b[1],b[0]-c[0],b[1]-c[1])>=J.sharp){cut=s;break;}}
   if(cut<0||lengthOf(r)-run<J.least)continue;{const hit=nearSide(e.p,e.i,J.gap);if(hit&&turnBetween(e.d[0],e.d[1],hit.q[0]-e.p[0],hit.q[1]-e.p[1])<=J.turn)continue;} // it points at another row's side: an end that reaches (3.)
   cuts.push([e.i,e.first,cut]);}
  for(const [i,first,n] of cuts){const r=rows[i];if(r.length-n<2)continue;rows[i]=first?r.slice(n):r.slice(0,r.length-n);cut.push([origin[i],first?1:0,n]);trimmed++;}if(cuts.length)nearSide=sides(rows);}
 // 2. ends that meet, the best pair first
 const {ends,grid}=collect(),pairs=[];for(const e of ends)for(const [s,f,a,b] of partners(e,grid,J.gap))if(e.i<f.i)pairs.push([s,e,f,a,b]);pairs.sort((a,b)=>a[0]-b[0]);
 const used=new Set(),link=new Map(),id=e=>e.i+(e.first?'a':'b');let joined=0;
 // Between the ends: a straight piece where they nearly line up, else a curve that leaves each end the way its row
 // runs, so a corner is rounded and not cut across. (Aimed at the point where the two rows' lines cross it fell back
 // to a straight piece wherever they cross behind an end: a 48 degree corner in the test's bend.)
 const bridge=(e,f)=>{const g=dist(e.p,f.p),v=[f.p[0]-e.p[0],f.p[1]-e.p[1]],t1=turnBetween(e.d[0],e.d[1],v[0],v[1]),t2=turnBetween(f.d[0],f.d[1],-v[0],-v[1]);if(g<.6||t1+t2<J.straight)return [e.p,f.p];
  const d1=Math.hypot(e.d[0],e.d[1])||1,d2=Math.hypot(f.d[0],f.d[1])||1,k=g/3,p1=[e.p[0]+e.d[0]/d1*k,e.p[1]+e.d[1]/d1*k],p2=[f.p[0]+f.d[0]/d2*k,f.p[1]+f.d[1]/d2*k],out=[]; // a cubic: a third of the gap straight on from either end
  for(let n=0;n<=J.curve;n++){const u=n/J.curve,w=1-u,a=w*w*w,b=3*w*w*u,c=3*w*u*u,d=u*u*u;out.push([a*e.p[0]+b*p1[0]+c*p2[0]+d*f.p[0],a*e.p[1]+b*p1[1]+c*p2[1]+d*f.p[1]]);}return out;};
 let passed=0;for(const [,e,f,a,b] of pairs){if(used.has(id(e))||used.has(id(f)))continue;const via=bridge(a,b);if(through&&through(via)){passed++;continue;}used.add(id(e));used.add(id(f));
  for(const [x,w] of [[e,a],[f,b]]){if(!w.drop)continue;const r=rows[x.i];rows[x.i]=x.first?r.slice(w.drop):r.slice(0,r.length-w.drop);x.p=w.p;x.d=w.d;cut.push([origin[x.i],x.first?1:0,w.drop]);trimmed++;} // the hook goes
link.set(id(e),{end:f,via});link.set(id(f),{end:e,via:[...via].reverse()});add.push(via);joined++;}
 // chains of rows through their linked ends
 const done=new Set(),out=[];let closed=0;
 const walk=(i,fromFirst)=>{const pts=[];let cur=i,first=fromFirst;for(;;){done.add(cur);const r=rows[cur],seq=first?r:[...r].reverse();pts.push(...seq);const l=link.get(cur+(first?'b':'a'));if(!l)return {pts,ring:false};pts.push(...l.via.slice(1,-1));const next=l.end;if(next.i===i)return {pts,ring:true};cur=next.i;first=next.first;}};
 for(let i=0;i<rows.length;i++){if(done.has(i))continue;if(link.has(i+'a')){ // not a chain's beginning unless the chain is a ring: find the beginning
   let cur=i,first=true,start=null;const seen=new Set();for(;;){const prev=link.get(cur+(first?'a':'b'))?.end;if(!prev){start=[cur,first];break;}if(seen.has(prev.i)||prev.i===i){start=[i,true];break;}seen.add(prev.i);cur=prev.i;first=!prev.first;}
   const w=walk(start[0],start[1]);if(w.ring){w.pts.push([...w.pts[0]]);closed++;}out.push(w.pts);}
  else{const w=walk(i,true);out.push(w.pts);}}
 // a row's own ends close by: a ring
 for(const r of out){if(r.length<4||isClosed(r))continue;const g=dist(r[0],r[r.length-1]);if(g<=J.ring&&lengthOf(r)>=Math.max(J.least,4*g)){const a={p:r[0],d:[r[0][0]-r[1][0],r[0][1]-r[1][1]]},b={p:r[r.length-1],d:[r[r.length-1][0]-r[r.length-2][0],r[r.length-1][1]-r[r.length-2][1]]};if(meet(a,b,J.ring)!==null){if(through&&through([r[r.length-1],r[0]])){passed++;continue;}add.push([r[r.length-1],r[0]]);r.push([...r[0]]);closed++;}}}
 // 3. an end that points at another row's side runs on to it
 let reached=0;{const all=out,side=sides(all);
  all.forEach((r,i)=>{if(isClosed(r))return;for(const first of [true,false]){const p=first?r[0]:r[r.length-1],q=first?r[1]:r[r.length-2],hit=side(p,i,J.gap);if(!hit||hit.d<=J.touch)continue;if(turnBetween(p[0]-q[0],p[1]-q[1],hit.q[0]-p[0],hit.q[1]-p[1])>J.turn)continue;if(through&&through([p,hit.q])){passed++;continue;}add.push([p,hit.q]);if(first)r.unshift(hit.q);else r.push(hit.q);reached++;}});}
 return {rows:out,joined,closed,reached,trimmed,passed,patch:{cut,add:add.filter(([a,b])=>dist(a,b)>.02).map(packRow)}};
}
// The same result without the search, for the game's start (the search takes seconds over 19,400 rows): the rows as they
// are in the city pack with the stubs' points dropped and the joining pieces as short rows of their own. The stones are
// laid piece by piece and runs are told by shared ends (street-furniture.js keepLongKerbs), so a piece between two rows
// makes them one run. file: kerb-joins.json {cut,add} (scripts/kerb-join.mjs). A missing file changes nothing.
export function applyKerbJoins(packed,file){
 if(!file||!packed)return packed;const rows=packed.slice();
 for(const [i,first,n] of file.cut||[]){const r=rows[i];if(!r||r.length/2-n<2)continue;if(!first){rows[i]=r.slice(0,r.length-2*n);continue;}let x=0,z=0;for(let k=0;k<=n;k++){x+=r[2*k];z+=r[2*k+1];}rows[i]=[x,z,...r.slice(2*n+2)];}
 return rows.concat(file.add||[]);
}
// The rows without the given points: kerb that is not laid where a plaza is level over what the register still has
// as a kerb (stations.json `noKerb`, scripts/station-structures.mjs). packed rows in and out; points [[x,z],...] in
// metres, the rows' own to the centimetre. A row is parted where a point goes.
export function dropKerbPoints(packed,points){
 if(!packed||!points?.length)return packed;
 const gone=new Set(points.map(p=>Math.round(p[0]*100)+','+Math.round(p[1]*100))),out=[];
 for(const row of packed){let x=0,z=0,hit=false;for(let i=0;i+1<row.length;i+=2){x+=row[i];z+=row[i+1];if(gone.has(x+','+z)){hit=true;break;}}if(!hit){out.push(row);continue;}
  let run=[];x=0;z=0;for(let i=0;i+1<row.length;i+=2){x+=row[i];z+=row[i+1];if(gone.has(x+','+z)){if(run.length>1)out.push(packRow(run));run=[];}else run.push([x/100,z/100]);}if(run.length>1)out.push(packRow(run));}
 return out;
}
// Rows that are not laid whole (kerb-level.json, scripts/kerb-level.mjs: a stone only where the ground changes across the
// row). file.rows: [row in the city pack, from, to, from, to, ...], the stretches laid, in centimetres along the row; a
// row with none is not laid. packed rows in (the pack's own first, in the pack's order) and out.
export function applyKerbLevel(packed,file){
 if(!packed||!file?.rows?.length)return packed;const rows=packed.slice(),add=[];
 for(const [i,...spans] of file.rows){const r=rows[i];if(!r)continue;rows[i]=null;if(!spans.length)continue;
  const pts=unpackRow(r),at=[0];for(let k=1;k<pts.length;k++)at.push(at[k-1]+Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]));
  const point=d=>{let k=1;while(k<pts.length-1&&at[k]<d)k++;const l=at[k]-at[k-1]||1,t=Math.max(0,Math.min(1,(d-at[k-1])/l));return [pts[k-1][0]+(pts[k][0]-pts[k-1][0])*t,pts[k-1][1]+(pts[k][1]-pts[k-1][1])*t];};
  for(let s=0;s+1<spans.length;s+=2){const from=spans[s]/100,to=spans[s+1]/100,p=[point(from)];for(let k=1;k<pts.length-1;k++)if(at[k]>from+.005&&at[k]<to-.005)p.push(pts[k]);p.push(point(to));add.push(packRow(p));}}
 for(const c of file.chords||[])add.push(packRow([[c[0]/100,c[1]/100],[c[2]/100,c[3]/100]])); // straight across the gap of a tab that is not laid
 return rows.filter(Boolean).concat(add);
}
// The kerb rows as the game lays them, from the city pack's: the joins (their row numbers are the pack's), the rows cut to
// where the ground changes (the pack's numbers too), the points a station's plaza has no kerb at, a surveyed street's rows.
// One order for the game, scripts/kerb-pads.mjs and the tests.
// edges (kerb-edges.json, scripts/kerb-edges.mjs): the rows read off the ground itself, a row along every edge where the
// drawn ground changes level. Where that file is there its rows are the kerbs, and the pack's surveyed rows with their
// joins, cuts and dropped points are not used; a surveyed street's own rows (street-survey.json) are laid as before, and
// the file was made with those in place (no second row beside them).
export function laidKerbs(packed,{joins=null,level=null,noKerb=null,survey=null,edges=null}={}){
 if(edges?.rows?.length)return edges.rows.concat(survey?.kerbs||[]);
 return packed?applyStreetSurvey(dropKerbPoints(applyKerbLevel(applyKerbJoins(packed,joins),level),noKerb),survey):packed;
}
// A surveyed street's kerbs over the city's (street-survey.json, scripts/street-survey.mjs): the points the photograph
// has no kerb at are dropped first, then the rows laid instead are added, so a new row may start on a dropped point.
export function applyStreetSurvey(packed,file){
 if(!packed||!file)return packed;return dropKerbPoints(packed,file.noKerb).concat(file.kerbs||[]);
}
// Rows whose ends lie on the same point (to the centimetre), two at a point, strung into one row; a row that comes back
// to its beginning is a ring. For what needs whole rows from the short way's pieces (scripts/kerb-pads.mjs: a closed row
// holds an island). rows: lists of [x,z]. -> lists of [x,z]
export function chainRows(rows){
 const k=p=>Math.round(p[0]*100)+','+Math.round(p[1]*100),at=new Map();rows=rows.filter(r=>r.length>1);
 rows.forEach((r,i)=>{if(k(r[0])===k(r[r.length-1]))return;for(const first of [true,false]){const key=k(first?r[0]:r[r.length-1]);let l=at.get(key);if(!l)at.set(key,l=[]);l.push([i,first]);}});
 const next=(i,first)=>{const l=at.get(k(first?rows[i][0]:rows[i][rows[i].length-1]));if(!l||l.length!==2)return null;const o=l[0][0]===i&&l[0][1]===first?l[1]:l[0];return o[0]===i?null:o;},done=new Set(),out=[];
 for(let i=0;i<rows.length;i++){if(done.has(i))continue;if(k(rows[i][0])===k(rows[i][rows[i].length-1])){done.add(i);out.push(rows[i]);continue;}
  let cur=i,first=true;const seen=new Set([i]);for(;;){const o=next(cur,first);if(!o||seen.has(o[0]))break;seen.add(o[0]);cur=o[0];first=!o[1];} // back to the chain's beginning (or once round a ring)
  const pts=[];let c=cur,fwd=first;for(;;){done.add(c);const r=fwd?rows[c]:[...rows[c]].reverse();pts.push(...(pts.length?r.slice(1):r));const o=next(c,!fwd);if(!o||done.has(o[0])){if(o&&o[0]===cur&&pts.length>2)pts.push([...pts[0]]);break;}c=o[0];fwd=o[1];}
  out.push(pts);}
 return out;
}
// The city pack's rows (centimetres, packed) in and out.
export function joinKerbRows(packed,J=JOIN,opts={}){const r=joinKerbPoints(packed.map(unpackRow),J,opts);return {...r,rows:r.rows.map(packRow)};}
