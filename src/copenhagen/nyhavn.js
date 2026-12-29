// Nyhavn (round 82, 30 Dec 2026; docs/places/nyhavn.md). "continue with the areas to make them more nice ... work from maps"
// (Daniel). The sunny quay is rounded cobbles with one smooth granite walking band, an unbroken row of café terraces under
// awnings from the head to the bridge, planters closing them towards the band, and old wooden ships against both quays,
// bow to stern. The game had the pale slabs of every pavement, tables on the last 95 m only, and small boats 3.4 m off.
//
// - NYHAVN_SQUARES: the two quays as rings for the ground tiles (surface-tiles.js settPaving, COBBLE_KEY): the tiles' own
//   paving is drawn as cobbles there.
// - nyhavnTables: the tables the quay lacked, as rows for cafes.json (appended there, so guests sit at them and the
//   seasons' decorations know them): the file's own two rows carried on from their first column back to the head.
// - nyhavnShips: the moorings between the head and the bridge are replaced by two rows of wooden ships against the quays.
// - createNyhavn: the smooth bands, an awning on the front behind each column of tables, a planter before each column.
// All places are the pack's own (the canal's polygon, the house fronts): nothing is measured off a picture.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {COBBLE_KEY} from '../surface-tiles.js';

export const NYHAVN={
 north:{a:[760.5,-67.3],b:[963,25.5]}, // the canal's north edge, head to bridge (the water polygon "Nyhavn"); 222.75 m
 south:{a:[748.6,-43.6],b:[965,58.4],line:[[748.6,-43.6],[831.1,-4.3],[867.2,12.9],[904.2,30.6],[930.8,43.5],[965,58.4]]}, // its south edge, which bows up to 1.1 m towards the houses: the polygon's own corners
 mouth:{street:[67.5,77.5],clear:[64,81]}, // metres from the head: the asphalt of the street that opens on the north quay, and what the terraces leave free
 floor:{deep:16.4,strip:3.6,from:-2,to:224}, // cobbles this far behind the north edge (the fronts stand 13 to 16 m back); the south strip to its kerb (3.25 m)
 band:{out:6.2,wide:1.3,slab:.9,lift:.058,tone:'#bcb8ad',from:1,to:222}, // the walking band: metres behind the edge, its slabs' length; over the paving (5 cm)
 southBands:{out:[.95,2.3],wide:.5,to:223},
 tables:{rows:[9.49,12.47],first:[124.6,123.7],step:4.32,from:5,yaw:1.433,colours:[0,0,1,0,2,0,0,0]}, // cafes.json's rows: metres behind the edge, their first columns, the columns' step; cafes.js COLS by terrace
 awning:{wide:4,deep:2.4,high:3.05,low:2.5,drop:.22,strips:8,arm:'#2a2c2e',gap:.12,reach:[11,19], // on the front behind a column: `high` at the wall, `low` at its edge; the front is looked for this far behind the edge
  canvas:[['#e6dfcc'],['#e6dfcc'],['#7b2a22'],['#e6dfcc','#b9433a'],['#22402f'],['#d8c9a3'],['#e6dfcc'],['#1f2c44']]}, // per terrace (two columns): plain, or striped with a second colour
 planter:{out:7.75,long:1.6,deep:.45,high:.5,box:'#3a3d40',soil:'#3b2f25',shrub:['#2f5529','#3a6331','#294b24']},
 beam:{in:.28,wide:.42,high:.24,piece:6,tone:'#3a2e25'}, // the dark timber along the quays' edges: its middle this far behind the edge, in pieces

 ships:{to:224,step:19.5,gap:.6,beam:3.7,scales:[1.2,1.1,1.25,1.15],north:[13,208],south:[22.75,160]} // boats.js: a wooden hull is 3.7 m wide, and one is kept per 1.4 lengths of 11 m (19.25 m at 1.25)
};
// A quay's line, piece by piece: for each where it starts, how far along the quay that is, the way along it from the head and
// the way from the edge to the houses. The quay itself carries its first piece's (the north edge is one straight piece).
export function quay(side,N=NYHAVN){const pts=N[side].line||[N[side].a,N[side].b],sg=side==='north'?1:-1,seg=[];let len=0;
 for(let i=0;i+1<pts.length;i++){const a=pts[i],b=pts[i+1],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);seg.push({a,from:len,len:l,ux:dx/l,uz:dz/l,nx:dz/l*sg,nz:-dx/l*sg});len+=l;}
 return {a:seg[0].a,len,ux:seg[0].ux,uz:seg[0].uz,nx:seg[0].nx,nz:seg[0].nz,seg};}
export const quayPiece=(q,t)=>{let s=q.seg[0];for(const k of q.seg)if(t>=k.from)s=k;return s;};
export const quayPoint=(q,t,out)=>{const s=quayPiece(q,t),d=t-s.from;return [s.a[0]+s.ux*d+s.nx*out,s.a[1]+s.uz*d+s.nz*out];}; // t metres from the head, `out` metres behind the edge (under 0: over the water)
export const quayCoords=(q,x,z)=>{let best=null;q.seg.forEach((s,i)=>{const dx=x-s.a[0],dz=z-s.a[1],d=dx*s.ux+dz*s.uz,o=dx*s.nx+dz*s.nz,open=(i===0&&d<0)||(i===q.seg.length-1&&d>s.len),c=open?d:Math.min(s.len,Math.max(0,d)),miss=Math.abs(d-c)+Math.abs(o)*1e-3;
  if(!best||miss<best.miss)best={miss,t:s.from+c,o};});return [best.t,best.o];}; // -> [metres from the head, metres behind the edge], by the piece the point lies beside
const square=(name,q,t0,t1,o0,o1,key)=>{const ts=[t0,...q.seg.slice(1).map(s=>s.from).filter(f=>f>t0&&f<t1),t1],ring=[...ts.map(t=>quayPoint(q,t,o0)),...ts.slice().reverse().map(t=>quayPoint(q,t,o1))],xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);return {name,ring,bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],key};};
export const NYHAVN_SQUARES=[square('Nyhavn, the sunny quay',quay('north'),NYHAVN.floor.from,NYHAVN.floor.to,-.6,NYHAVN.floor.deep,COBBLE_KEY),
 square('Nyhavn, the south quay\'s strip',quay('south'),0,NYHAVN.floor.to+2,-.6,NYHAVN.floor.strip,COBBLE_KEY)];

// The tables between the head and cafes.json's first column: [x, z, yaw, colour], two per column, none in the street's mouth.
export function nyhavnTables(N=NYHAVN){const q=quay('north',N),T=N.tables,out=[];
 for(let k=1;;k++){const t=T.first[0]-T.step*k;if(t<T.from)break;if(t>N.mouth.clear[0]&&t<N.mouth.clear[1])continue;const c=T.colours[Math.floor(k/2)%T.colours.length];
  T.rows.forEach((o,r)=>{const [x,z]=quayPoint(q,T.first[r]-T.step*k,o);out.push([+x.toFixed(2),+z.toFixed(2),T.yaw,c]);});}
 return out;}

// The moored boats with Nyhavn's own taken out between the head and the bridge and two rows of wooden ships put in, against
// the quays: [x, z, yaw, kind, scale] as boats.json has them. The rows come first: boats.js keeps the first of two that clash.
export function nyhavnShips(boats,N=NYHAVN){if(!Array.isArray(boats))return boats;
 const qn=quay('north',N),qs=quay('south',N),S=N.ships,inside=b=>{const [t,o]=quayCoords(qn,b[0],b[1]);return t>-3&&t<S.to&&o<0&&quayCoords(qs,b[0],b[1])[1]<0;},rows=[];
 const row=(q,[t0,t1],turn)=>{let i=0;for(let t=t0;t<=t1+1e-6;t+=S.step,i++){const k=S.scales[(i+turn)%S.scales.length],[x,z]=quayPoint(q,t,-(S.gap+S.beam*k/2));
   const p=quayPiece(q,t);rows.push([+x.toFixed(2),+z.toFixed(2),+(Math.atan2(p.ux,p.uz)+((i+turn)%3===1?Math.PI:0)).toFixed(3),'wooden',k]);}};
 row(qn,S.north,0);row(qs,S.south,1);
 return [...rows,...boats.filter(b=>!inside(b))];}

// The columns of tables on the north quay between head and bridge, from the tables as they stand (cafes.json after the
// lanes' check): tables within 1.6 m of each other along the quay are one column, placed by its table nearest the water
// (the file's last columns stand deeper than its first). -> [{t, k}] (k: the column's number counted from cafes.json's first, towards the head)
export function terraceColumns(tables,N=NYHAVN){const q=quay('north',N),T=N.tables,on=[],out=[];
 for(const tb of tables||[]){const [t,o]=quayCoords(q,tb[0],tb[1]);if(t>=0&&t<=q.len&&o>=T.rows[0]-2&&o<=T.rows[1]+2)on.push({t,o});}
 on.sort((a,b)=>a.t-b.t);for(const p of on){const last=out.at(-1);if(last&&p.t-last.from<1.6){if(p.o<last.o){last.o=p.o;last.t=p.t;}continue;}out.push({t:p.t,o:p.o,from:p.t});}
 return out.map(c=>({t:c.t,k:Math.round((T.first[0]-c.t)/T.step)}));}
// Metres behind the north edge to the house front at t (the nearest front across `wide` metres), or null where no house stands.
export function frontBehind(q,t,houseAt,N=NYHAVN,wide=N.awning.wide){const [o0,o1]=N.awning.reach;let best=null;
 for(let s=-wide/2;s<=wide/2+1e-6;s+=.5){let hit=null;for(let o=o0;o<=o1;o+=.05){const [x,z]=quayPoint(q,t+s,o);if(houseAt(x,z)){hit=o;break;}}if(hit===null)return null;best=best===null?hit:Math.min(best,hit);}
 return best;}

const paint=(g,hex)=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);const c=new THREE.Color(hex),a=new Float32Array(n.attributes.position.count*3);for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}n.setAttribute('color',new THREE.BufferAttribute(a,3));return n;};
const hash=i=>{const v=Math.sin(i*127.1+11.7)*43758.5453;return v-Math.floor(v);};
// groundAt(x,z); tables: cafes.json's as they stand; houseAt(x,z): a house there. -> {group, obstacles, count}
export function createNyhavn(groundAt,{tables=[],houseAt=null}={},N=NYHAVN){
 const group=new THREE.Group();group.name='Nyhavn';const g=(x,z)=>groundAt(x,z)||0,obstacles=[],count={slabs:0,awnings:0,planters:0,beams:0},qn=quay('north',N),qs=quay('south',N);
 // the smooth granite bands: slab by slab, each its own shade
 {const pos=[],col=[],c=new THREE.Color(),B=N.band,strip=(q,out,wide,t0,t1,skip,seed)=>{for(let t=t0,i=0;t+B.slab<=t1+1e-6;t+=B.slab,i++){if(skip&&t+B.slab>skip[0]&&t<skip[1])continue;
    const P=[quayPoint(q,t+.01,out-wide/2),quayPoint(q,t+B.slab-.01,out-wide/2),quayPoint(q,t+B.slab-.01,out+wide/2),quayPoint(q,t+.01,out+wide/2)];c.set(B.tone).multiplyScalar(.96+.08*hash(i+seed));
    for(const [A,Q,S] of [[P[0],P[2],P[1]],[P[0],P[3],P[2]]]){const up=(Q[1]-A[1])*(S[0]-A[0])-(Q[0]-A[0])*(S[1]-A[1])>0;for(const p of up?[A,Q,S]:[A,S,Q]){pos.push(p[0],g(p[0],p[1])+B.lift,p[1]);col.push(c.r,c.g,c.b);}}count.slabs++;}};
  strip(qn,B.out,B.wide,B.from,B.to,N.mouth.street,0);N.southBands.out.forEach((o,j)=>strip(qs,o,N.southBands.wide,B.from,N.southBands.to,null,1000*(j+1)));
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));mesh.name='Nyhavn: the smooth granite bands';mesh.receiveShadow=true;mesh.renderOrder=-1;group.add(mesh);}
 // the dark timber along the edges of both quays and the head's wall between them
 {const Bm=N.beam,parts=[],c=new THREE.Color(),line=(a,ux,uz,nx,nz,len,seed)=>{const n=Math.max(1,Math.round(len/Bm.piece)),L=len/n;for(let i=0;i<n;i++){const t=(i+.5)*L,x=a[0]+ux*t+nx*Bm.in,z=a[1]+uz*t+nz*Bm.in,b=new THREE.BoxGeometry(Bm.wide,Bm.high,L-.03);b.rotateY(Math.atan2(ux,uz));b.translate(x,g(x,z)+Bm.high/2,z);
    const p=paint(b,Bm.tone),cc=p.attributes.color,k=.9+.2*hash(i+seed);for(let v=0;v<cc.count;v++)cc.setXYZ(v,cc.getX(v)*k,cc.getY(v)*k,cc.getZ(v)*k);parts.push(p);count.beams++;}};
  for(const [q,seed] of [[qn,0],[qs,500]])q.seg.forEach((p,k)=>line(p.a,p.ux,p.uz,p.nx,p.nz,p.len,seed+k*40));
  {const a=qs.a,b=qn.a,dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);line(a,dx/len,dz/len,dz/len,-dx/len,len,900);} // the head: from the south corner to the north one, the land on the west
  const mesh=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95}));mesh.name='Nyhavn: the timber along the edges';mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);}
 // the terraces: an awning on the front behind each column of tables, a planter before it
 const cols=terraceColumns(tables,N),canvas=[],iron=[],boxes=[],A=N.awning,P=N.planter,mod=(v,n)=>((v%n)+n)%n;
 cols.forEach((cl,i)=>{const tc=cl.t-(N.tables.first[0]-N.tables.first[1])/2,front=houseAt?frontBehind(qn,tc,houseAt,N):null;
  if(front!==null){const [wx,wz]=quayPoint(qn,tc,front-A.gap),y=g(...quayPoint(qn,tc,front-1)),tone=A.canvas[mod(Math.floor(cl.k/2),A.canvas.length)],pos=[],col=[],c=new THREE.Color();
   const at=(s,d,h)=>[wx+qn.ux*s-qn.nx*d,y+h,wz+qn.uz*s-qn.nz*d],quad=(a,b,cc,d)=>{for(const p of [a,b,cc,a,cc,d]){pos.push(...p);col.push(c.r,c.g,c.b);}};
   for(let j=0;j<A.strips;j++){const s0=-A.wide/2+A.wide*j/A.strips,s1=s0+A.wide/A.strips;c.set(tone[j%tone.length]);
    quad(at(s0,0,A.high),at(s0,A.deep,A.low),at(s1,A.deep,A.low),at(s1,0,A.high)); // the cloth, sloping to the water
    quad(at(s0,A.deep,A.low),at(s0,A.deep,A.low-A.drop),at(s1,A.deep,A.low-A.drop),at(s1,A.deep,A.low));} // its hanging edge
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.computeVertexNormals();canvas.push(geo);
   const h=Math.atan2(-qn.nx,-qn.nz);for(const sd of [-1,1]){const b=new THREE.BoxGeometry(.04,.04,A.deep);b.translate(0,0,A.deep/2);b.rotateY(h);b.translate(wx+qn.ux*sd*(A.wide/2-.05),y+A.low-.04,wz+qn.uz*sd*(A.wide/2-.05));iron.push(paint(b,A.arm));} // the arms under its two ends
   count.awnings++;}
  // the planter: a dark box with three shrubs, between the walking band and the tables
  {const [px,pz]=quayPoint(qn,cl.t,P.out),y=g(px,pz),h=Math.atan2(qn.ux,qn.uz),put=(geo,hex)=>{geo.rotateY(h);geo.translate(px,y,pz);boxes.push(paint(geo,hex));};
   put(new THREE.BoxGeometry(P.deep,P.high,P.long).translate(0,P.high/2,0),P.box);put(new THREE.BoxGeometry(P.deep-.08,.02,P.long-.08).translate(0,P.high+.005,0),P.soil);
   for(let j=0;j<3;j++){const r=.27+.07*hash(i*3+j),sh=new THREE.IcosahedronGeometry(r,1).scale(1,.85,1).rotateY(hash(i*7+j)*6).translate(0,P.high+r*.62,(j-1)*.5),yy=sh.attributes.position,lo=P.high+r*.62-r*.85;put(sh,P.shrub[(i+j)%P.shrub.length]);
    const cc=boxes.at(-1).attributes.color;for(let v=0;v<cc.count;v++){const k=.62+.5*Math.min(1,Math.max(0,(yy.getY(v)-y-lo)/(r*1.7)));cc.setXYZ(v,cc.getX(v)*k,cc.getY(v)*k,cc.getZ(v)*k);}} // three round shrubs, darker below
   const hl=P.long/2,hd=P.deep/2,ring=[[-hl,-hd],[hl,-hd],[hl,hd],[-hl,hd]].map(([u,v])=>[px+qn.ux*u+qn.nx*v,pz+qn.uz*u+qn.nz*v]),xs=ring.map(v=>v[0]),zs=ring.map(v=>v[1]);
   obstacles.push({id:`nyhavn-planter-${i}`,kind:'planter',name:'a planter',rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:P.high+.5});count.planters++;}});
 if(canvas.length){const mesh=new THREE.Mesh(mergeGeometries(canvas),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide}));mesh.name='Nyhavn: the awnings';mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);}
 if(iron.length){const mesh=new THREE.Mesh(mergeGeometries(iron),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.4}));mesh.name='Nyhavn: the awnings\' arms';group.add(mesh);}
 if(boxes.length){const mesh=new THREE.Mesh(mergeGeometries(boxes),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9}));mesh.name='Nyhavn: the planters';mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);}
 return {group,obstacles,count};
}
