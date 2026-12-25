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
// A cycle track's mouth stays open: its two kerb ends lie side by side, each a quarter turn from the other.
export const JOIN={touch:.25,gap:2.6,turn:1.15,stub:2.5,sharp:1,ring:3,least:8,cell:4};

export const unpackRow=row=>{const o=[];let x=0,z=0;for(let i=0;i+1<row.length;i+=2){x+=row[i];z+=row[i+1];o.push([x/100,z/100]);}return o;}; // whole centimetres: the first point, then the step to each next one
export const packRow=pts=>{const o=[];let x=0,z=0;for(const p of pts){const cx=Math.round(p[0]*100),cz=Math.round(p[1]*100);o.push(cx-x,cz-z);x=cx;z=cz;}return o;};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),lengthOf=p=>{let l=0;for(let i=1;i<p.length;i++)l+=dist(p[i-1],p[i]);return l;};
const turnBetween=(ax,az,bx,bz)=>{const la=Math.hypot(ax,az),lb=Math.hypot(bx,bz);if(!la||!lb)return 0;return Math.acos(Math.max(-1,Math.min(1,(ax*bx+az*bz)/(la*lb))));};

// rows: lists of [x,z] points (metres). -> {rows, joined, closed, reached, trimmed}
export function joinKerbPoints(rows,J=JOIN){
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
 const partners=(e,grid,gap)=>{const out=[],kx=Math.floor(e.p[0]/C),kz=Math.floor(e.p[1]/C),n=Math.ceil(gap/C);for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(const f of grid.get((kx+i)+','+(kz+j))||[]){if(f===e||f.i===e.i)continue;const s=meet(e,f,gap);if(s!==null)out.push([s,f]);}return out;};
 // 1. stubs: a short last piece after a sharp turn, its end meeting nothing
 {const {ends,grid}=collect(),cuts=[];for(const e of ends){if(partners(e,grid,J.gap).length)continue;const r=rows[e.i],n=r.length;if(n<3)continue;let run=0,cut=-1;
   for(let s=1;s<n-1;s++){const a=e.first?r[s-1]:r[n-s],b=e.first?r[s]:r[n-1-s],c=e.first?r[s+1]:r[n-2-s];run+=dist(a,b);if(run>J.stub)break;if(turnBetween(a[0]-b[0],a[1]-b[1],b[0]-c[0],b[1]-c[1])>=J.sharp){cut=s;break;}}
   if(cut<0||lengthOf(r)-run<J.least)continue;{const hit=nearSide(e.p,e.i,J.gap);if(hit&&turnBetween(e.d[0],e.d[1],hit.q[0]-e.p[0],hit.q[1]-e.p[1])<=J.turn)continue;} // it points at another row's side: an end that reaches (3.)
   cuts.push([e.i,e.first,cut]);}
  for(const [i,first,n] of cuts){const r=rows[i];if(r.length-n<2)continue;rows[i]=first?r.slice(n):r.slice(0,r.length-n);cut.push([origin[i],first?1:0,n]);trimmed++;}if(cuts.length)nearSide=sides(rows);}
 // 2. ends that meet, the best pair first
 const {ends,grid}=collect(),pairs=[];for(const e of ends)for(const [s,f] of partners(e,grid,J.gap))if(e.i<f.i)pairs.push([s,e,f]);pairs.sort((a,b)=>a[0]-b[0]);
 const used=new Set(),link=new Map(),id=e=>e.i+(e.first?'a':'b');let joined=0;
 for(const [,e,f] of pairs){if(used.has(id(e))||used.has(id(f)))continue;used.add(id(e));used.add(id(f));link.set(id(e),f);link.set(id(f),e);add.push([e.p,f.p]);joined++;}
 // chains of rows through their linked ends
 const done=new Set(),out=[];let closed=0;
 const walk=(i,fromFirst)=>{const pts=[];let cur=i,first=fromFirst;for(;;){done.add(cur);const r=rows[cur],seq=first?r:[...r].reverse();pts.push(...seq);const next=link.get(cur+(first?'b':'a'));if(!next)return {pts,ring:false};if(next.i===i)return {pts,ring:true};cur=next.i;first=next.first;}};
 for(let i=0;i<rows.length;i++){if(done.has(i))continue;if(link.has(i+'a')){ // not a chain's beginning unless the chain is a ring: find the beginning
   let cur=i,first=true,start=null;const seen=new Set();for(;;){const prev=link.get(cur+(first?'a':'b'));if(!prev){start=[cur,first];break;}if(seen.has(prev.i)||prev.i===i){start=[i,true];break;}seen.add(prev.i);cur=prev.i;first=!prev.first;}
   const w=walk(start[0],start[1]);if(w.ring){w.pts.push([...w.pts[0]]);closed++;}out.push(w.pts);}
  else{const w=walk(i,true);out.push(w.pts);}}
 // a row's own ends close by: a ring
 for(const r of out){if(r.length<4||isClosed(r))continue;const g=dist(r[0],r[r.length-1]);if(g<=J.ring&&lengthOf(r)>=Math.max(J.least,4*g)){const a={p:r[0],d:[r[0][0]-r[1][0],r[0][1]-r[1][1]]},b={p:r[r.length-1],d:[r[r.length-1][0]-r[r.length-2][0],r[r.length-1][1]-r[r.length-2][1]]};if(meet(a,b,J.ring)!==null){add.push([r[r.length-1],r[0]]);r.push([...r[0]]);closed++;}}}
 // 3. an end that points at another row's side runs on to it
 let reached=0;{const all=out,side=sides(all);
  all.forEach((r,i)=>{if(isClosed(r))return;for(const first of [true,false]){const p=first?r[0]:r[r.length-1],q=first?r[1]:r[r.length-2],hit=side(p,i,J.gap);if(!hit||hit.d<=J.touch)continue;if(turnBetween(p[0]-q[0],p[1]-q[1],hit.q[0]-p[0],hit.q[1]-p[1])>J.turn)continue;add.push([p,hit.q]);if(first)r.unshift(hit.q);else r.push(hit.q);reached++;}});}
 return {rows:out,joined,closed,reached,trimmed,patch:{cut,add:add.filter(([a,b])=>dist(a,b)>.02).map(packRow)}};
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
// The city pack's rows (centimetres, packed) in and out.
export function joinKerbRows(packed,J=JOIN){const r=joinKerbPoints(packed.map(unpackRow),J);return {...r,rows:r.rows.map(packRow)};}
