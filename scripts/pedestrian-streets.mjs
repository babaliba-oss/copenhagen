#!/usr/bin/env node
// Car lanes that lie in a pedestrian street: traffic keeps off them.
// The lane graph comes from OpenStreetMap's car streets, and a few of them are pedestrian streets in the city: the
// coverage drive went 350 m down Blågårdsgade on its stone flags (2026-12-25), and the game's cars could too. Two things
// the city's own data says of such a street: its carriageway is paved for walking (stone flags, slabs, pavement or gravel
// on top in the surface tiles along PAVED of the lane), and a pedestrian-street sign post (E49 begins, E50 ends, the
// sign register in furniture.json) stands within POST m of it. The register does not say which way a post faces (the
// game turns it to the nearest lane), so a post alone does not tell which side of it the street lies on: the paving does.
// From those edges the street runs on through a paved link of up to LINK m, and through any edge both of whose ends
// already touch it (a square between two stretches).
// Writes public/cities/<city>/pedestrian-streets.json: {source, note, streets, spots}: one spot [x, z] on each such
// lane's own line, read like shut-lanes.json (road-safety.js markShutLanes: the edge is routed round by traffic and the
// police; the player drives where he likes).
//
//   node scripts/pedestrian-streets.mjs copenhagen [--write]     (after kk-signs.py and the surface steps)
import fs from 'node:fs';import zlib from 'node:zlib';
export const PAVED=.7,POST=30,LINK=20,MIN=8,TILE=300,CELL=.5,TAIL=8;
// edges: prepared road edges ({from,to,points,length,lane,crossing}); posts: [{x,z}]; paved(edge) -> share of its line on
// paving. Returns the indices of the edges in a pedestrian street.
export function pedestrianEdges(edges,posts,paved){
 const near=e=>{for(let i=1;i<e.points.length;i++){const a=e.points[i-1],b=e.points[i],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;for(const q of posts){const t=l?Math.max(0,Math.min(1,((q.x-a[0])*dx+(q.z-a[1])*dz)/l)):0;if(Math.hypot(q.x-a[0]-dx*t,q.z-a[1]-dz*t)<=POST)return true;}}return false;};
 const share=new Map(),pv=i=>{if(!share.has(i))share.set(i,paved(edges[i]));return share.get(i);},ok=i=>!edges[i].crossing&&edges[i].length>=MIN;
 const picked=new Set();edges.forEach((e,i)=>{if(ok(i)&&near(e)&&pv(i)>=PAVED)picked.add(i);});
 const at=new Map(),add=(n,i)=>{let l=at.get(n);if(!l)at.set(n,l=[]);l.push(i);};edges.forEach((e,i)=>{if(!e.crossing){add(e.from,i);add(e.to,i);}});
 for(let again=true;again;){again=false;const touched=new Set();for(const i of picked){touched.add(edges[i].from);touched.add(edges[i].to);}
  for(const n of touched)for(const i of at.get(n)||[]){if(picked.has(i))continue;const e=edges[i];if(touched.has(e.from)&&touched.has(e.to)||e.length<=LINK&&pv(i)>=PAVED){picked.add(i);again=true;}}}
 return [...picked].sort((a,b)=>a-b);
}
// A car street that ends in a pedestrian street: the lane graph runs it on to a turning place in the pedestrian street's
// paving, and the game's cars drove out among the walkers to turn (Rosenborggade at the pedestrian Frederiksborggade,
// once the city's tongue of asphalt across the walk was taken away: Daniel, 27 Dec 2026, "weird curb that should not
// exist there"). Such a lane is one whose far node no other street leaves (a dead end), whose last TAIL metres lie on
// paving, with a pedestrian-street post within POST of that end. paved(edge) as above. -> edge indices, both ways.
export function deadEndsInPaving(edges,posts,paved){
 const out=new Map(),nb=(n,m)=>{let s=out.get(n);if(!s)out.set(n,s=new Set());s.add(m);};for(const e of edges)if(!e.crossing){nb(e.from,e.to);nb(e.to,e.from);}
 const tail=e=>{const pts=[e.points.at(-1)];let left=TAIL;for(let i=e.points.length-1;i>0&&left>0;i--){const a=e.points[i],b=e.points[i-1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<=left){pts.push(b);left-=L;}else{pts.push([a[0]+(b[0]-a[0])*left/L,a[1]+(b[1]-a[1])*left/L]);left=0;}}return {points:pts};};
 const picked=new Set();edges.forEach((e,i)=>{if(e.crossing||e.length<TAIL||out.get(e.to)?.size!==1)return;const end=e.points.at(-1);if(!posts.some(q=>Math.hypot(q.x-end[0],q.z-end[1])<=POST)||paved(tail(e))<PAVED)return;
  picked.add(i);const back=edges.findIndex(o=>o.from===e.to&&o.to===e.from&&!o.crossing);if(back>=0)picked.add(back);});
 return [...picked].sort((a,b)=>a-b);
}
// the middle of an edge's lane line, offset as road-safety.js offsets it
export function laneSpot(e){
 let s=e.length/2;const lane=e.lane||0;for(let i=1;i<e.points.length;i++){const a=e.points[i-1],b=e.points[i],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;if(s<=L||i===e.points.length-1){const t=Math.min(1,s/L);return [+(a[0]+(b[0]-a[0])*t-(b[1]-a[1])/L*lane).toFixed(1),+(a[1]+(b[1]-a[1])*t+(b[0]-a[0])/L*lane).toFixed(1)];}s-=L;}
 return [e.points[0][0],e.points[0][1]];
}
// what lies on top along an edge's middle line, from the surface tiles: the share that is stone flags, slabs, pavement or gravel
export function pavedShare(load){
 const N=TILE/CELL,tiles=new Map();
 const raster=k=>{if(tiles.has(k))return tiles.get(k);const a=load(k);let r=null;if(a){const [kx,kz]=k.split('_').map(Number),x0=kx*TILE,z0=kz*TILE,top=new Float32Array(N*N).fill(-1);r=new Uint8Array(N*N);
   for(let i=0;i+17<a.length;i+=18){const y=a[i+1];if(y>.09)continue; /* paint */const road=y>=.0675&&y<=.0755&&Math.abs(y-.0709)>5e-5,c=road?(a[i+3]>=.5?1:0):y>=.04?1:0; // carriageway of stone flags (the lightest of its three colours), or any paving; asphalt, setts and green are not
    const ax=a[i],az=a[i+2],bx=a[i+6],bz=a[i+8],cx=a[i+12],cz=a[i+14],d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-12)continue;
    const x1=Math.max(0,Math.floor((Math.min(ax,bx,cx)-x0)/CELL)),x2=Math.min(N-1,Math.ceil((Math.max(ax,bx,cx)-x0)/CELL)),z1=Math.max(0,Math.floor((Math.min(az,bz,cz)-z0)/CELL)),z2=Math.min(N-1,Math.ceil((Math.max(az,bz,cz)-z0)/CELL));
    for(let gz=z1;gz<=z2;gz++)for(let gx=x1;gx<=x2;gx++){const px=x0+(gx+.5)*CELL,pz=z0+(gz+.5)*CELL,u=((bz-cz)*(px-cx)+(cx-bx)*(pz-cz))/d,v=((cz-az)*(px-cx)+(ax-cx)*(pz-cz))/d;if(u>=0&&v>=0&&u+v<=1&&y>top[gz*N+gx]){top[gz*N+gx]=y;r[gz*N+gx]=c;}}}}
  tiles.set(k,r);return r;};
 return e=>{let n=0,m=0;for(let i=1;i<e.points.length;i++){const a=e.points[i-1],b=e.points[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),steps=Math.max(1,Math.round(L));for(let s=0;s<steps;s++){const t=(s+.5)/steps,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,kx=Math.floor(x/TILE),kz=Math.floor(z/TILE),r=raster(kx+'_'+kz);m++;if(r&&r[Math.floor((z-kz*TILE)/CELL)*N+Math.floor((x-kx*TILE)/CELL)])n++;}}return m?n/m:0;};
}
if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].split('/').pop())){
 const city=process.argv.slice(2).find(a=>!a.startsWith('--'))||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`;
 const {expandCity}=await import('../src/city-pack.js'),{expandMobility}=await import('../src/mobility-pack.js'),{prepareGraph}=await import('../src/mobility.js');
 const gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
 const load=k=>{const f=`${root}/surfaces/${k}.bin.pack`;if(!fs.existsSync(f))return null;const b=gz(f);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
 const edges=prepareGraph(expandMobility(JSON.parse(fs.readFileSync(`${root}/mobility.json`,'utf8'))).roads).edges;
 const posts=JSON.parse(fs.readFileSync(`${root}/furniture.json`,'utf8')).items.filter(i=>i.k==='sign'&&(i.faces||[]).some(f=>f==='dk-e49'||f==='dk-e50'));
 const share=pavedShare(load),inStreet=pedestrianEdges(edges,posts,share),ends=deadEndsInPaving(edges,posts,share).filter(i=>!inStreet.includes(i)),picked=[...inStreet,...ends].sort((a,b)=>a-b);
 console.log(`${city}: ${ends.length} lanes of streets that end in a pedestrian street: ${ends.map(i=>`${i} to (${edges[i].points.at(-1).map(v=>v.toFixed(0)).join(',')}) ${edges[i].length.toFixed(0)} m`).join('; ')||'none'}`);
 const named=expandCity(JSON.parse(gz(`${root}/city.pack`))).roads.filter(r=>r.name&&r.rings?.[0]),nameAt=(x,z)=>{let b='',bd=15;for(const r of named){const g=r.rings[0];for(let i=0;i<g.length;i++){const p=g[i],q=g[(i+1)%g.length],dx=q[0]-p[0],dz=q[1]-p[1],l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((x-p[0])*dx+(z-p[1])*dz)/l)):0,d=Math.hypot(x-p[0]-dx*t,z-p[1]-dz*t);if(d<bd){bd=d;b=r.name;}}}return b;}; // the named carriageway whose edge is nearest, within 15 m
 const streets=new Map(),spots=picked.map(i=>{const e=edges[i],m=laneSpot({...e,lane:0}),n=nameAt(m[0],m[1])||'(no name)';streets.set(n,(streets.get(n)||0)+e.length);return laneSpot(e);}); // named by the street's middle line, both ways alike
 const list=[...streets].map(([n,m])=>`${n} ${Math.round(m/2)} m`).sort();
 console.log(`${city}: ${posts.length} pedestrian-street sign posts; ${picked.length} lanes in a pedestrian street: ${list.join(', ')}`);
 if(WRITE){fs.writeFileSync(`${root}/pedestrian-streets.json`,JSON.stringify({source:'Sign posts E49/E50: Københavns Kommune, skilte (CC BY 4.0, wfs-kbhkort.kk.dk), in furniture.json; paving: the surface tiles; lanes: OpenStreetMap contributors (ODbL)',note:"Car lanes that lie in a pedestrian street (scripts/pedestrian-streets.mjs): one spot on each lane's own line. Traffic keeps off these lanes.",streets:list,spots}));console.log(`${root}/pedestrian-streets.json: ${spots.length} spots written`);}
}
