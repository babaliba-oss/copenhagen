import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {castFigure,castHorse,saddleOf,patina} from '../statue-cast.js';
import {scanMaterial,uvMetres} from '../scan-materials.js';

// Højbro Plads and Amagertorv (docs/places/hojbro-plads.md). Daniel, 28 Dec 2026: "also the statue in gammel strand, cmon
// bro... looks like shit" (Absalon stood as a capsule horse on a grey box); "In there there's a big statue" (Amagertorv,
// where the Stork Fountain stands and the game had nothing). Looked at in street views of Oct 2024 and Apr 2026 and in
// visitors' photo spheres of Dec 2017 and Sep 2018; nothing is copied from them. Both stand where the city's register of
// monuments has them. Plain shapes in one bronze: a likeness of the form, not of the sculptors' work.
export const HOJBRO={
 // Absalon: a rider on a pacing horse, a foreleg lifted, the right arm out with an axe, cloak behind; he looks down the square to the palace.
 // The pedestal from the ground up: [width, length, height] of the two steps of rough granite, the granite block, the brick shaft, the patterned band, the cornice
 absalon:{at:[249.2,226.6],yaw:.06,courses:[[4.4,6.2,.4,'#8f8b83'],[3.5,5.3,.4,'#999489'],[2.45,4.25,.9,'#a39e92'],[1.9,3.7,2.7,'#6b352b'],[2.08,3.88,.32,'#a7a193'],[2.5,4.3,.26,'#b0aa9b']],plate:[.9,1.25],bronze:'#5a8f79',dark:'#3f6a58',scale:1.6 /* the stand-in of plain shapes */,cast:1.5 /* the cast horse and rider: a heavy horse, so a little less */},
 // Storkespringvandet: a low round basin of granite people sit on, a bronze stem, three storks taking wing round it, a wide bowl over them
 // basin: [outer radius, inner radius, height], nine-sided; foot/stem: [radius below, radius above, height]; bowl: [radius, height over the ground]
 fountain:{at:[223.9,129.7],sides:9,basin:[4.3,3.7,.5],step:[4.95,.1],water:.36,foot:[1.45,1.15,.62],stem:[.42,.3,2.25],bowl:[1.75,3.35],storks:3,stork:1.45,frogs:3,veil:.26,strands:.8,fallSpeed:.9 /* the streaks' picture runs down its own height in 1.1 s */,bronze:'#3f5f50',dark:'#34503f',stone:'#8e8a80',cope:'#9c988d',pool:'#4d7f92',fall:'#cfe3ea'},
 // the city's register has the square's public toilets here: they lie under the ground (stairs down beside the fountain), and stood as a cabin on the square
 toilets:{at:[210.9,131.7],reach:3},
};
// Falling water as a picture: some ninety thin streaks broken into drops along their fall, white on clear; it repeats round the veil and down it.
export function fallStrands(){
 if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=256;c.height=256;const k=c.getContext('2d');let r=7;const rnd=()=>(r=r*16807%2147483647)/2147483647;
 for(let i=0;i<90;i++){const x=rnd()*256,w=1+rnd()*2.4;for(let y=-rnd()*40;y<256;){const l=14+rnd()*58;k.fillStyle=`rgba(255,255,255,${(.3+rnd()*.6).toFixed(2)})`;k.fillRect(x,y,w,l);if(y+l>256)k.fillRect(x,y-256,w,l);y+=l+5+rnd()*28;}} // a streak cut by the picture's foot goes on at its head: no seam as it runs
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,1);t.colorSpace=THREE.SRGBColorSpace;return t;
}
const paint=(g,hex)=>{const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);const c=new THREE.Color(hex),a=new Float32Array(n.attributes.position.count*3);for(let i=0;i<a.length;i+=3)a.set([c.r,c.g,c.b],i);n.setAttribute('color',new THREE.BufferAttribute(a,3));return n;};
// a limb from one point to another
const limb=(a,b,r0,r1,hex,seg=7)=>{const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b),d=vb.clone().sub(va),l=d.length(),g=new THREE.CylinderGeometry(r1,r0,l,seg);g.translate(0,l/2,0);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));g.translate(a[0],a[1],a[2]);return paint(g,hex);};
const ball=(p,r,hex,sx=1,sy=1,sz=1)=>paint(new THREE.SphereGeometry(r,10,8).scale(sx,sy,sz).translate(p[0],p[1],p[2]),hex);
// The rider about the horse's feet (y 0), the horse along +z. A 1.0 scale is life size.
export function rider(hex=HOJBRO.absalon.bronze,dark=HOJBRO.absalon.dark){const p=[];
 // the horse: barrel, chest and quarters, neck up and forward, head, ears, mane, tail
 p.push(paint(new THREE.CapsuleGeometry(.36,1.05,5,10).rotateX(Math.PI/2).translate(0,1.42,0),hex),ball([0,1.5,.62],.39,hex,1,1.05,1),ball([0,1.48,-.62],.4,hex,1,1,1.05));
 p.push(limb([0,1.62,.72],[0,2.3,1.22],.3,.17,hex,9),limb([0,2.26,1.18],[0,2.08,1.62],.16,.1,hex,8),ball([0,2.3,1.2],.17,hex),limb([0,1.75,.7],[0,2.34,1.1],.06,.05,dark,5));
 for(const e of [-1,1])p.push(paint(new THREE.ConeGeometry(.045,.13,5).translate(e*.08,2.47,1.16),hex));
 p.push(limb([0,1.62,-.98],[0,1.25,-1.3],.1,.07,dark,6),limb([0,1.25,-1.3],[0,.62,-1.36],.08,.03,dark,6));
 // the legs: three stand, the near foreleg is lifted and bent
 for(const [x,z,knee,foot] of [[-.2,.62,[-.2,.74,.66],[-.2,0,.62]],[.2,.62,[.2,.95,.98],[.2,.62,.78]],[-.22,-.62,[-.22,.72,-.78],[-.22,0,-.66]],[.22,-.62,[.22,.72,-.5],[.22,0,-.54]]]){p.push(limb([x,1.3,z],knee,.13,.075,hex),limb(knee,foot,.07,.05,hex),ball([foot[0],foot[1]+.05,foot[2]+.03],.075,dark,1,.7,1.2));}
 // the rider: seat, body, head with a cap, legs down the flanks, the left hand at the reins, the right arm out with the axe, the cloak
 p.push(paint(new THREE.CapsuleGeometry(.2,.42,4,10).translate(0,2.2,-.02),hex),ball([0,2.72,.02],.14,hex),paint(new THREE.CylinderGeometry(.1,.15,.12,8).translate(0,2.84,.02),dark));
 for(const e of [-1,1])p.push(limb([e*.2,1.9,.02],[e*.4,1.48,.2],.11,.09,hex),limb([e*.4,1.48,.2],[e*.42,1.02,.12],.085,.06,hex),ball([e*.42,.98,.2],.07,dark,1,.7,1.5));
 p.push(limb([-.22,2.42,.02],[-.3,2.08,.3],.075,.06,hex),limb([-.3,2.08,.3],[-.1,2,.56],.06,.05,hex));
 p.push(limb([.22,2.44,.02],[.62,2.5,.2],.075,.065,hex),limb([.62,2.5,.2],[.95,2.72,.38],.06,.05,hex),limb([.95,2.3,.38],[.95,3.25,.38],.028,.028,dark,5),paint(new THREE.BoxGeometry(.03,.26,.3).translate(.95,3.1,.52),dark));
 p.push(paint(new THREE.CylinderGeometry(.24,.5,1.05,8,1,true,Math.PI*.5,Math.PI).rotateX(-.35).translate(0,2.0,-.38),dark)); // the cloak over the horse's quarters
 return mergeGeometries(p);}
// A rounded skin through sections [x, y, z, half-width, half-depth] strung along a path, closed at both ends: for a body, a neck, a leg.
export function skin(sections,seg=10){const P=[],I=[],n=sections.length;
 for(let i=0;i<n;i++){const [x,y,z,ra,rb]=sections[i],a=sections[Math.max(0,i-1)],b=sections[Math.min(n-1,i+1)];let tx=b[0]-a[0],ty=b[1]-a[1],tz=b[2]-a[2];const l=Math.hypot(tx,ty,tz)||1;tx/=l;ty/=l;tz/=l;
  let sx=1-tx*tx,sy=-tx*ty,sz=-tx*tz;const sl=Math.hypot(sx,sy,sz)||1;sx/=sl;sy/=sl;sz/=sl;const ux=ty*sz-tz*sy,uy=tz*sx-tx*sz,uz=tx*sy-ty*sx;
  for(let k=0;k<seg;k++){const an=k/seg*Math.PI*2,c=Math.cos(an)*ra,d=Math.sin(an)*rb;P.push(x+sx*c+ux*d,y+sy*c+uy*d,z+sz*c+uz*d);}}
 for(let i=0;i<n-1;i++)for(let k=0;k<seg;k++){const a=i*seg+k,b=i*seg+(k+1)%seg,c=(i+1)*seg+(k+1)%seg,d=(i+1)*seg+k;I.push(a,c,b,a,d,c);}
 for(const [i,flip] of [[0,false],[n-1,true]]){const c=P.length/3;P.push(sections[i][0],sections[i][1],sections[i][2]);for(let k=0;k<seg;k++){const a=i*seg+k,b=i*seg+(k+1)%seg;if(flip)I.push(c,b,a);else I.push(c,a,b);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();
 // outward: a vertex of the middle ring looks away from its section's middle
 {const m=Math.floor(n/2),k=m*seg,nx=g.attributes.normal.getX(k),ny=g.attributes.normal.getY(k),nz=g.attributes.normal.getZ(k);if(nx*(P[k*3]-sections[m][0])+ny*(P[k*3+1]-sections[m][1])+nz*(P[k*3+2]-sections[m][2])<0){const ix=g.index.array;for(let t=0;t<ix.length;t+=3){const q=ix[t+1];ix[t+1]=ix[t+2];ix[t+2]=q;}g.computeVertexNormals();}}
 const out=g.toNonIndexed();g.dispose();return out;}
// A stork taking wing, about its feet: the body tilted up, the neck drawn up in its bend, the long bill, both wings lifted and
// half open with the flight feathers spread, long legs. Looks along +Z. No colours: its caster paints it.
export const STORK={body:[[0,.60,-.5,.014,.012],[0,.63,-.36,.07,.045],[0,.69,-.18,.125,.105],[0,.76,0,.14,.13],[0,.83,.14,.115,.11],[0,.9,.22,.07,.07],[0,1.02,.25,.042,.042],[0,1.14,.23,.036,.036],[0,1.25,.25,.034,.034],[0,1.32,.3,.04,.04],[0,1.345,.36,.05,.046],[0,1.34,.42,.036,.032],[0,1.325,.47,.02,.018],[0,1.27,.72,.004,.004]],
 leg:[[.06,.7,-.02,.03,.03],[.06,.52,.03,.02,.02],[.06,.36,.06,.024,.024],[.06,.2,.02,.015,.015],[.06,.025,-.01,.017,.017]],wing:{span:.98,chord:.34,feathers:6,up:.75,back:.45,at:[.1,.86,.08]}};
export function stork(S=STORK){const p=[skin(S.body,10)],bare=g=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);return n;};
 for(const e of [-1,1]){p.push(skin(S.leg.map(([x,y,z,a,b])=>[e*x,y,z,a,b]),6));for(const t of [-.5,0,.5])p.push(skin([[e*.06,.03,-.01,.012,.01],[e*.06+Math.sin(t)*.1,.008,.01+Math.cos(t)*.1,.006,.005]],4)); // toes
  // a wing: the leading edge out to the tip, the trailing edge in spread feathers, a little hollow under it
  const W=S.wing,N=W.feathers*4,P=[],I=[],lead=t=>.1*Math.sin(Math.min(1,t*1.4)*Math.PI*.9)*(1-t*.6),trail=t=>-W.chord*(1-.45*t)*(1+.2*Math.abs(Math.sin(t*W.feathers*Math.PI)))*Math.min(1,(1.02-t)*9);
  for(let i=0;i<=N;i++){const t=i/N,x=t*W.span,z0=lead(t),z1=trail(t);for(const [z,y] of [[z0,0],[z0+(z1-z0)*.45,.035*(1-t)],[z1,0]])P.push(x,y,z);}
  for(let i=0;i<N;i++)for(let k=0;k<2;k++){const a=i*3+k,b=a+1,c=a+4,d=a+3;I.push(a,b,c,a,c,d);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();const w=g.toNonIndexed();g.dispose();
  w.rotateY(W.back).rotateZ(W.up);if(e<0)w.scale(-1,1,1);w.translate(e*W.at[0],W.at[1],W.at[2]);p.push(w);}
 const out=mergeGeometries(p.map(bare));p.forEach(g=>g.dispose());return out;}
// A frog on its haunches, about its seat. Looks along +z.
export function frog(hex){return mergeGeometries([ball([0,.1,0],.13,hex,1,.75,1.25),ball([0,.17,.13],.075,hex,1.1,.8,1),ball([-.11,.06,-.04],.06,hex,1,.8,1.4),ball([.11,.06,-.04],.06,hex,1,.8,1.4)]);}

// Absalon cast from the game's own models (statue-cast.js): the coach horse of 1760 stood with a foreleg lifted, the king of the
// crowd astride it without his crown, under a pointed helmet with a nose guard, the reins in his left hand, the axe held out
// in his right, a cloak from his shoulders over the horse's quarters. Life size about the horse's hooves, looking along +Z;
// the monument's own scale is put on by whoever stands it up. models: {king, horse} -> geometry with colours, or null
export const RIDER={swing:[1.05,-.06,.1,-.2],knee:[1.75,0,0,.2],saddle:[-.42,-.2],size:1.2,hip:.12,ankle:[.47,-.86,.22],rein:[.09,.3,.4],axe:[.47,.66,.2],crown:[1.7,.2,.12],helmet:[.15,.16,.25],cloak:[.24,.5,.95],shaft:[.5,1.0]};
export function castAbsalon(models,A=HOJBRO.absalon,R=RIDER){
 const horse=castHorse(models?.horse,{swing:R.swing,knee:R.knee});if(!horse)return null;
 const seat=saddleOf(horse,{from:R.saddle[0],to:R.saddle[1]}),K=R.size,up=v=>seat.y+v;
 // the rider a fifth over the model's size (the horse is a heavy one: at the model's own size a boy sat on it); posed in his own metres, then enlarged about the ground under his hips
 const fig=castFigure(models.king,{keep:(x,y,z,r,g,b)=>!(y>R.crown[0]&&r>R.crown[1]&&b<R.crown[2]&&r>g*1.3), // the crown's gold, above the brow
  spec:(stand,m,s)=>{const q=s*K;return {hipY:up(R.hip)/q,hipZ:0,lean:0,grip:false,feet:[0,1].map(()=>[R.ankle[0]/q,up(R.ankle[1])/q,R.ankle[2]/q]),hands:[[R.rein[0]/q,up(R.rein[1])/q,R.rein[2]/q],[R.axe[0]/q,up(R.axe[1])/q,R.axe[2]/q]]};}});
 if(!fig)return null;fig.geometry.scale(K,K,K).translate(0,0,seat.z);const M=fig.marks,mv=p=>[p.x*K,p.y*K,p.z*K+seat.z],bare=g=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);return n;};
 const parts=[horse,fig.geometry],head=mv(M.head),[hr,hy,hh]=R.helmet.map(v=>v*K);
 // the helmet: a dome drawn up to a point, a rim, the guard down the nose
 parts.push(bare(new THREE.SphereGeometry(hr,14,8,0,Math.PI*2,0,Math.PI/2).scale(1,hh/hr,1.1).translate(head[0],head[1]+hy,head[2])),bare(new THREE.CylinderGeometry(hr+.012,hr+.012,.03,14).scale(1,1,1.1).translate(head[0],head[1]+hy,head[2])),bare(new THREE.BoxGeometry(.03,.13,.022).translate(head[0],head[1]+hy-.06,head[2]+hr*1.1+.004)));
 // the axe in his right hand: the shaft through the fist, at its head a broad blade drawn down to a beard, the edge forward
 {const w=mv(M.wristR),[below,above]=R.shaft,tilt=new THREE.Matrix4().makeRotationX(.16),put=g=>bare(g).applyMatrix4(tilt).translate(w[0],w[1]-.02,w[2]+.05);
  const blade=new THREE.Shape();blade.moveTo(.015,above-.03);blade.lineTo(.2,above+.05);blade.quadraticCurveTo(.25,above-.12,.2,above-.3);blade.lineTo(.09,above-.17);blade.lineTo(.015,above-.15);blade.closePath();
  parts.push(put(new THREE.CylinderGeometry(.018,.021,below+above,7).translate(0,(above-below)/2,0)),put(new THREE.ExtrudeGeometry(blade,{depth:.016,bevelEnabled:false}).translate(0,0,-.008).rotateY(-Math.PI/2)),put(new THREE.BoxGeometry(.045,.14,.06).translate(0,above-.09,0)));}
 // the cloak: from the shoulders down his back onto the horse's quarters, its edges hanging down the flanks, in folds
 {const [w0,w1,len]=R.cloak,sy=(M.shoulderL.y+M.shoulderR.y)/2*K+.03,sz=seat.z+(M.shoulderL.z+M.shoulderR.z)/2*K-.15,U=12,V=10,sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);},P=[],I=[];
  for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){const u=i/U*2-1,v=j/V,w=w0+(w1-w0)*sm(0,.7,v),fold=Math.sin(u*10+v*2)*.035*sm(.15,.7,v);
   P.push(u*w,sy-(sy-up(.16))*sm(0,.5,v)-.2*sm(.45,1,v)-u*u*(.06+.6*sm(.25,1,v))+fold*.5,sz-len*v*(1-.1*u*u)-.06*Math.sin(v*Math.PI)+fold);}
  for(let j=0;j<V;j++)for(let i=0;i<U;i++){const a=j*(U+1)+i,b=a+1,c=a+U+2,d=a+U+1;I.push(a,c,b,a,d,c);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();parts.push(g.toNonIndexed());g.dispose();}
 for(const g of parts)if(!g.attributes.normal)g.computeVertexNormals();
 const flat=parts.map(g=>g.index?g.toNonIndexed():g),cast=mergeGeometries(flat);parts.forEach(g=>g.dispose());flat.forEach(g=>g.dispose());
 return patina(cast,{base:A.bronze,light:'#86b8a2',dark:A.dark,grain:.07});
}

// The mapped furniture (main-furniture.js): the toilets' cabin on Amagertorv is left out (they are under the ground), and
// whatever the registers have inside the fountain's basin or on Absalon's steps.
export function hojbroFurniture(items,H=HOJBRO){const F=H.fountain,A=H.absalon,T=H.toilets,far=Math.hypot(A.courses[0][0],A.courses[0][1])/2;let n=0;
 for(let i=items.length-1;i>=0;i--){const it=items[i];if(!Number.isFinite(it?.x)||!Number.isFinite(it?.z))continue;
  if(it.k==='toilet'&&Math.hypot(it.x-T.at[0],it.z-T.at[1])<T.reach||Math.hypot(it.x-F.at[0],it.z-F.at[1])<F.step[0]+.2||Math.hypot(it.x-A.at[0],it.z-A.at[1])<far*.75){items.splice(i,1);n++;}}return n;}

// groundAt(x,z). -> {group, obstacles, count}
export function createHojbroPlads(groundAt,H=HOJBRO){
 const group=new THREE.Group();group.name='Højbro Plads and Amagertorv';const g=(x,z)=>groundAt(x,z)||0,stone=[],brick=[],plain=[],bronze=[],obstacles=[],count={courses:0,storks:0}; // stone and brick get the scans (scan-materials.js); plain: water
 const metal=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.35,side:THREE.DoubleSide});let cast=()=>false;
 // Absalon
 {const A=H.absalon,[x,z]=A.at,y0=g(x,z)-.08,m=new THREE.Matrix4().makeRotationY(A.yaw).setPosition(x,y0,z);let y=0;
  for(const [w,l,h,hex] of A.courses){(count.courses===3?brick:stone).push(paint(new THREE.BoxGeometry(w,h,l).translate(0,y+h/2,0),hex).applyMatrix4(m));y+=h;count.courses++;} // the fourth course is the brick shaft
  const shaft=A.courses[3],base=A.courses.slice(0,3).reduce((s,c)=>s+c[2],0),[pw,ph]=A.plate;for(const e of [-1,1])bronze.push(paint(new THREE.BoxGeometry(pw,ph,.06).translate(0,base+shaft[2]*.55,e*(shaft[1]/2+.02)),A.dark).applyMatrix4(m)); // a bronze plate on the shaft's two ends
  for(const [ex,ez] of [[-1,-1],[1,-1],[1,1],[-1,1]])stone.push(paint(new THREE.BoxGeometry(.2,shaft[2],.2).translate(ex*(shaft[0]/2-.06),base+shaft[2]/2,ez*(shaft[1]/2-.06)),'#a39e92').applyMatrix4(m)); // granite at the shaft's corners
  bronze.push(paint(new THREE.BoxGeometry(1.5,.1,4.1).translate(0,y+.05,0),A.dark).applyMatrix4(m));
  // the horse and rider: plain shapes until the models are in, then cast from them (cast(models), main.js)
  const fig=new THREE.Mesh(rider(A.bronze,A.dark).scale(A.scale,A.scale,A.scale).translate(0,y+.1,0).applyMatrix4(m),metal);fig.name='Højbro Plads: Absalon';fig.castShadow=fig.receiveShadow=true;group.add(fig);
  cast=models=>{const c=castAbsalon(models,A);if(!c)return false;c.scale(A.cast,A.cast,A.cast).translate(0,y+.1,0).applyMatrix4(m);fig.geometry.dispose();fig.geometry=c;return true;};
  const [w,l]=A.courses[0],c=Math.cos(A.yaw),s=Math.sin(A.yaw),ring=[[-w/2,-l/2],[w/2,-l/2],[w/2,l/2],[-w/2,l/2]].map(([a,b])=>[x+a*c+b*s,z-a*s+b*c]),xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);
  obstacles.push({id:'hojbro-absalon',kind:'monument',name:'Absalon',rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:y+3.3*A.scale});}
 // the Stork Fountain: a nine-sided basin of granite with a broad coping on a low step; out of the water a bronze foot with frogs,
 // a slender stem, three storks taking wing round it, a wide bowl with reeds over them, water falling from the bowl's rim
 {const F=H.fountain,[x,z]=F.at,tau=Math.PI*2,y0=Math.max(...Array.from({length:8},(_,i)=>g(x+Math.cos(i/8*tau)*F.step[0],z+Math.sin(i/8*tau)*F.step[0])))-.03 /* on the highest ground round it: on the middle's, the square's fall buried the step on the upper side */,[ro,ri,h]=F.basin,N=F.sides,at=q=>q.translate(x,y0,z);
  stone.push(at(paint(new THREE.CylinderGeometry(F.step[0],F.step[0]+.06,F.step[1]+.6,N).translate(0,F.step[1]/2-.3,0),'#a09c92'))); // and down into the ground on the lower side
  stone.push(at(paint(new THREE.CylinderGeometry(ro-.06,ro,h-.1,N,1,true).translate(0,(h-.1)/2,0),F.stone)),at(paint(new THREE.CylinderGeometry(ri,ri,h,N,1,true).translate(0,h/2,0),'#7f7b72')));
  stone.push(at(paint(new THREE.CylinderGeometry(ro+.07,ro+.07,.1,N,1,true).translate(0,h-.05,0),F.cope)),at(paint(new THREE.RingGeometry(ri-.04,ro+.07,N).rotateX(-Math.PI/2).rotateY(Math.PI/2-Math.PI/N).translate(0,h,0),F.cope)),at(paint(new THREE.RingGeometry(ri-.04,ro+.07,N).rotateX(Math.PI/2).rotateY(Math.PI/2-Math.PI/N).translate(0,h-.1,0),F.stone)));
  plain.push(at(paint(new THREE.CircleGeometry(ri,N).rotateX(-Math.PI/2).rotateY(Math.PI/2-Math.PI/N).translate(0,F.water,0),F.pool)));
  const [f0,f1,fh]=F.foot,top=F.water-.12+fh;bronze.push(at(paint(new THREE.CylinderGeometry(f1,f0,fh,12).translate(0,F.water-.12+fh/2,0),F.dark)),at(paint(new THREE.CylinderGeometry(f1+.07,f1+.07,.07,12).translate(0,top,0),F.bronze)));
  const [s0,s1,sh]=F.stem;bronze.push(at(paint(new THREE.CylinderGeometry(s1,s0,sh,10).translate(0,top+sh/2,0),F.bronze)),at(paint(new THREE.CylinderGeometry(s0+.1,s0+.16,.16,10).translate(0,top+.08,0),F.dark)),at(paint(new THREE.TorusGeometry(s1+.05,.05,6,12).rotateX(Math.PI/2).translate(0,top+sh*.62,0),F.dark)));
  const [br,by]=F.bowl;bronze.push(at(paint(new THREE.CylinderGeometry(br,s1+.02,by-top-sh+.42,18,1,true).translate(0,(by+.42+top+sh)/2,0),F.bronze)),at(paint(new THREE.TorusGeometry(br,.055,6,18).rotateX(Math.PI/2).translate(0,by+.42,0),F.dark)),at(paint(new THREE.CircleGeometry(br-.03,18).rotateX(-Math.PI/2).translate(0,by+.34,0),F.pool)),at(paint(new THREE.CylinderGeometry(.1,.2,.5,8).translate(0,by+.55,0),F.bronze)));
  for(let i=0;i<9;i++){const a=i/9*tau,l=.7+(i%3)*.16;bronze.push(at(limb([Math.cos(a)*.12,by+.5,Math.sin(a)*.12],[Math.cos(a)*(.3+(i%2)*.14),by+.5+l,Math.sin(a)*(.3+(i%2)*.14)],.02,.008,F.dark,4)));} // reeds in the bowl
  for(let i=0;i<F.storks;i++){const a=i/F.storks*tau+.5,r=f1-.22,k=F.stork;bronze.push(at(patina(stork().scale(k,k,k),{base:F.bronze,light:'#5d8672',dark:F.dark,grain:.07}).rotateY(Math.PI/2-a).translate(Math.cos(a)*r,top+.03,Math.sin(a)*r)));count.storks++;}
  for(let i=0;i<F.frogs;i++){const a=(i+.5)/F.frogs*tau+.5,r=f0-.02;bronze.push(at(frog(F.dark).scale(1.5,1.5,1.5).rotateY(Math.PI/2-a).translate(Math.cos(a)*r,F.water-.05,Math.sin(a)*r)));}
  // the water off the bowl's rim: a thin veil all round, a ring of foam where it meets the basin (nine pale rods stood here and read as a cage: the helper on ship 222)
  {const veil=new THREE.Mesh(new THREE.CylinderGeometry(br+.02,br+.3,by+.4-F.water,36,6,true).translate(x,y0+(by+.4+F.water)/2,z),new THREE.MeshStandardMaterial({color:F.fall,transparent:true,opacity:F.veil,roughness:.15,side:THREE.DoubleSide,depthWrite:false}));veil.name='Højbro Plads: the fountain\'s falling water';veil.renderOrder=2;group.add(veil);
   // strands, not a sheet: the even veil read as a glass box round the stem (the helper on ship 226). Broken streaks of water in the veil's own colour, the gaps clear, running down.
   const strands=fallStrands();if(strands){veil.material.map=strands;veil.material.opacity=F.strands;veil.material.needsUpdate=true;veil.onBeforeRender=()=>{strands.offset.y=(performance.now()/1000*F.fallSpeed)%1;};}
   plain.push(at(paint(new THREE.RingGeometry(br+.12,br+.5,36).rotateX(-Math.PI/2).translate(0,F.water+.012,0),'#dfeef2')));}
  const ring=[];for(let i=0;i<N;i++){const a=(i+.5)/N*tau;ring.push([x+Math.sin(a)*(ro+.12),z+Math.cos(a)*(ro+.12)]);}obstacles.push({id:'amagertorv-stork-fountain',kind:'monument',name:'Storkespringvandet',rings:[ring],bbox:[x-ro-.12,z-ro-.12,x+ro+.12,z+ro+.12],height:by+1.2});}
 for(const [name,list,mat,scan] of [['stone',stone,scanMaterial('ashlar',{side:THREE.DoubleSide}),true],['brick',brick,scanMaterial('brick'),true],['water',plain,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.35,side:THREE.DoubleSide}),false],['bronze',bronze,metal,false]]){if(!list.length)continue;const merged=mergeGeometries(list),mesh=new THREE.Mesh(scan?uvMetres(merged):merged,mat);mesh.name='Højbro Plads: '+name;mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);list.forEach(q=>q.dispose());}
 return {group,obstacles,count,cast};
}
