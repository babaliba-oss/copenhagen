// Monuments: the bronzes and memorials in the city's register of monuments (public/cities/copenhagen/monuments.json,
// written by scripts/kk-monuments.py from Københavns Kommune's k101 monumenter, CC BY 4.0).
//
// "in the park there's some statues and stuff, pls make accurate" (Daniel, 27 Dec 2026, in Ørstedsparken). The park
// had none. The register says where each monument stands and what it is called; what it looks like was looked up one
// by one (docs/places/ørstedsparken.md) and is written in the file as a kind: figure, seated, ground, crouching,
// lying, group, boy, bust, bust-group, monument. A monument without a kind is not drawn.
//
// A monument is a stone plinth and, on it, figures in dark bronze. The figures are the game's own character models
// (public/models/people, Quaternius, CC0) set in a pose (people-poses.js pose(): the same bone-turning that seats the
// café guests), their skinned vertices taken once as plain geometry and welded smooth, in one colour: a cast figure,
// not a dressed one. They come when the walkers' models have loaded (setModels); until then the plinths stand bare.
// The plinth is solid (obstacles). Figures are drawn within MONUMENT.reach metres.
import * as THREE from 'three';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {rigOf,measure,pose,POSE_HEIGHT,standSpecFrom} from '../people-poses.js';
import {MeshoptSimplifier} from 'meshoptimizer';
let simplifier=null;MeshoptSimplifier.ready.then(()=>{simplifier=MeshoptSimplifier;}).catch(()=>{});

export const MONUMENT={bronze:'#566b5c',stone:'#b5afa1',reach:170,scale:1.14,sunk:.35,chest:1.3,keep:.42,
 who:{man:'M_Casual_2',gentleman:'M_Suit',woman:'W_Formal',child:'W_Casual'}};
// Where the wrists go (a 1.74 m person's metres: out to the side, up, ahead), per `pose` of a standing figure.
// b: the figure standing as its Idle clip has it (people-poses.js standSpecFrom).
export const ARMS={
 down:b=>b.hands,
 out:b=>[[.6,1.36,.22],b.hands[1]],          // an arm stretched out (the Apollo Belvedere)
 up:b=>[[.3,1.7,.18],b.hands[1]],            // an arm raised (to the child on the shoulder)
 trunk:b=>[[.3,1.7,.18],b.hands[1]],         // an arm raised at a tree trunk (the lizard killer)
 flute:()=>[[.08,1.42,.24],[.1,1.38,.26]],   // both hands at the mouth
 cradle:()=>[[.12,1.14,.28],[.14,1.1,.28]],  // a child held before the chest
 cymbals:()=>[[.26,1.22,.4],[.26,1.22,.4]],  // a cymbal in each hand before him (straight out to the sides he stood like a scarecrow: seen)
 hip:b=>[[.27,.98,0],b.hands[1]],
};
// The poses (people-poses.js pose(): hip height, lean, ankles, wrists). grip false: the trunk leans as said and no more.
export const POSES={
 stand:(b,arms)=>({...b,grip:false,hands:(ARMS[arms]||ARMS.down)(b)}),
 seated:()=>({hipY:.56,hipZ:-.04,lean:.08,grip:false,feet:[[.13,.09,.42],[.13,.09,.36]],hands:[[.18,.62,.3],[.18,.62,.3]]}), // hands on the knees
 chin:()=>({hipY:.56,hipZ:-.04,lean:.2,grip:false,feet:[[.13,.09,.42],[.15,.09,.3]],hands:[[.05,1.1,.2],[.18,.62,.3]]}),    // chin on a hand
 ground:()=>({hipY:.2,hipZ:0,lean:.22,grip:false,feet:[[.22,.08,.42],[.02,.08,.5]],hands:[[.05,.42,.36],[.05,.42,.36]]}),    // on the ground, hands clasped on the knees
 crouching:()=>({hipY:.4,hipZ:-.12,lean:.6,grip:false,feet:[[.17,.08,.2],[.17,.08,.08]],hands:[[.1,.3,.52],[.1,.26,.5]]}),
 lying:()=>({hipY:.14,hipZ:0,lean:-.35,grip:false,feet:[[.1,.07,.86],[.22,.07,.62]],hands:[[.34,.05,-.28],[.2,.32,.3]]}),    // legs out, leaning back on a hand
 under:()=>({hipY:.42,hipZ:-.1,lean:1.05,grip:false,feet:[[.2,.08,-.35],[.2,.08,-.5]],hands:[[.2,.05,.55],[.2,.05,.5]]}),     // the wrestler held down: on his knees and hands
 over:()=>({hipY:.7,hipZ:-.05,lean:1,grip:false,feet:[[.32,.08,-.25],[.32,.08,-.6]],hands:[[.25,.36,.5],[.25,.4,.45]]}),      // and the one over him, astride, bent down on his back
};
// What a kind is made of. plinth [width, depth, height]; `slabs` more stone [w,h,d, x,y,z]; figures {who, pose, arms,
// at [x,y,z] from the plinth's top middle (z ahead), yaw, scale, bust}; props in bronze: block [w,h,d, x,y,z],
// post [radius, height, x,y,z], jar [height, x,y,z].
const S=MONUMENT.scale;
export const KINDS={
 figure:(it)=>({plinth:[.9,.9,1.45],figures:[{who:'man',pose:'stand',arms:it.pose||'down'},
   ...(it.pose==='up'?[{who:'child',pose:'seated',at:[.2,1.42*S-.19,-.02],scale:.36}]:it.pose==='cradle'?[{who:'child',pose:'ground',at:[.02,1.04*S,.2],yaw:Math.PI/2,scale:.34}]:[])],
  props:it.pose==='trunk'?[{post:[.09,1.25,.3,0,.14]}]:[]}),
 seated:(it)=>it.pose==='high'?{plinth:[1.2,1.4,2.5],figures:[{who:'gentleman',pose:'chin'}],props:[{block:[.66,.5*S,.6,0,0,-.14]}]}
  :{plinth:[1.05,1.25,1.35],figures:[{who:'man',pose:'seated'}],props:[{block:[.62,.5*S,.55,0,0,-.12]}]},
 ground:()=>({plinth:[1.2,1.5,1.1],figures:[{who:'woman',pose:'ground'}]}),
 crouching:()=>({plinth:[1.1,1.25,1.25],figures:[{who:'man',pose:'crouching'}],props:[{block:[.3,.08,.2,0,0,.5]}]}), // the grinder's stone
 lying:()=>({plinth:[1.15,2,1],figures:[{who:'man',pose:'lying',at:[0,0,-.45]}]}),
 group:()=>({plinth:[1.4,1.9,1.15],figures:[{who:'man',pose:'under',at:[0,0,.1]},{who:'man',pose:'over',at:[.04,0,-.08],yaw:.18}]}),
 boy:()=>({plinth:[.75,.75,1],figures:[{who:'man',pose:'stand',arms:'flute',at:[0,0,-.1],scale:.62}],props:[{jar:[.55,0,0,.26]}]}),
 bust:()=>({plinth:[.5,.5,1.85],figures:[{who:'gentleman',bust:true,scale:1.3}]}),
 'bust-group':()=>({plinth:[.62,.62,2.3],at:[0,-.5],slabs:[[1.9,.35,2.1,0,0,0]],
  figures:[{who:'woman',bust:true,scale:1.3},{who:'woman',pose:'seated',at:[-.28,.35-2.3,.72]},{who:'child',pose:'stand',arms:'down',at:[.4,.35-2.3,.8],scale:.66}],props:[{block:[.6,.5*S,.5,-.28,.35-2.3,.6]}]}),
 // people on a bench, life size, with room to sit down beside them: no plinth, a thin slab let into the paving (Hyldemor on Kultorvet)
 bench:()=>({plinth:[2.3,.95,.05],flat:true,figures:[{who:'gentleman',pose:'seated',at:[-.68,0,.08],scale:1},{who:'woman',pose:'seated',at:[-.12,0,.08],scale:.96}],
  props:[{block:[2,.06,.46,0,.42,-.05]},{block:[2,.4,.05,0,.56,-.3]},{block:[.07,.92,.5,-.98,0,-.05]},{block:[.07,.92,.5,.98,0,-.05]}]}),
 monument:()=>({plinth:[1.3,1.3,4.1],slabs:[[3.2,.45,3.2,0,0,0],[2.3,1.2,2.3,0,0,0]],
  figures:[{who:'gentleman',pose:'stand',arms:'cradle',scale:1.4},
   ...[0,2*Math.PI/3,-2*Math.PI/3].map(a=>({who:'woman',pose:'seated',at:[Math.sin(a)*1.02,1.2-4.1-.5*1.2,Math.cos(a)*1.02],yaw:a,scale:1.2}))]}), // three seated on the step, facing out
};

// A character model in a pose, as plain geometry in a 1.74 m person's metres (origin on the ground under the hips,
// facing +z), welded so its surface shades smooth. model: {scene, clips:{Idle}, height} (skinned-people.js). null if
// the model has no rig the poses know.
const baked=new WeakMap();
export function bakeFigure(model,key,specOf){
 let cache=baked.get(model);if(!cache)baked.set(model,cache=new Map());if(cache.has(key))return cache.get(key);cache.set(key,null);
 const root=cloneSkinned(model.scene);let mesh=null;root.traverse(o=>{if(o.isSkinnedMesh&&!mesh)mesh=o;});if(!mesh||!model.clips?.Idle)return null;
 const mixer=new THREE.AnimationMixer(root);mixer.clipAction(model.clips.Idle).play();mixer.setTime(0);root.updateMatrixWorld(true);
 const bones=rigOf(root);if(!bones){mixer.stopAllAction();return null;}
 const m=measure(bones),s=model.height/POSE_HEIGHT,off=pose(root,bones,m,specOf(standSpecFrom(m,s)),s);root.updateMatrixWorld(true);
 const src=mesh.geometry,n=src.attributes.position.count,v=new THREE.Vector3(),pos=new Float32Array(n*3);
 for(let i=0;i<n;i++){mesh.getVertexPosition(i,v);v.applyMatrix4(mesh.matrixWorld).add(off);pos[i*3]=v.x/s;pos[i*3+1]=v.y/s;pos[i*3+2]=v.z/s;}
 mixer.stopAllAction();
 const g=weld(pos,src.index?.array);cache.set(key,g);return g;
}
// One vertex per place (the characters come with every triangle's corners apart, for flat colours): smooth normals.
function weld(pos,index){
 const n=pos.length/3,seen=new Map(),remap=new Uint32Array(n),out=[];
 for(let i=0;i<n;i++){const k=Math.round(pos[i*3]*2e3)+','+Math.round(pos[i*3+1]*2e3)+','+Math.round(pos[i*3+2]*2e3);let r=seen.get(k);if(r===undefined){seen.set(k,r=out.length/3);out.push(pos[i*3],pos[i*3+1],pos[i*3+2]);}remap[i]=r;}
 const idx=[];for(let i=0,m=index?index.length:n;i+2<m;i+=3){const a=remap[index?index[i]:i],b=remap[index?index[i+1]:i+1],c=remap[index?index[i+2]:i+2];if(a!==b&&b!==c&&a!==c)idx.push(a,b,c);}
 // a cast figure needs no more: the character's 5,800 triangles thinned to MONUMENT.keep of them (17 monuments were 150,000)
 let use=idx;if(simplifier&&idx.length>900){try{const [cut]=simplifier.simplify(new Uint32Array(idx),new Float32Array(out),3,Math.floor(idx.length*MONUMENT.keep/3)*3,.02,[]);if(cut.length>=300&&cut.length<idx.length)use=Array.from(cut);}catch{}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(out,3));g.setIndex(use);g.computeVertexNormals();return g;
}
// Head and shoulders: what of a standing figure lies above `cut`, set down on y=0.
export function bustOf(g,cut=MONUMENT.chest){
 const p=g.attributes.position,src=g.index.array,idx=[],pos=[],map=new Map(),at=i=>{let k=map.get(i);if(k===undefined){map.set(i,k=pos.length/3);pos.push(p.getX(i),p.getY(i)-cut,p.getZ(i));}return k;};
 for(let i=0;i<src.length;i+=3)if(p.getY(src[i])>=cut&&p.getY(src[i+1])>=cut&&p.getY(src[i+2])>=cut)idx.push(at(src[i]),at(src[i+1]),at(src[i+2]));
 const out=new THREE.BufferGeometry();out.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));out.setIndex(idx);out.computeVertexNormals();return out;
}
const plain=g=>{const o=(g.index?g.toNonIndexed():g.clone());for(const k of Object.keys(o.attributes))if(k!=='position'&&k!=='normal')o.deleteAttribute(k);return o;};
function jar(h){const pts=[[.02,0],[.07,.03],[.13,.3],[.14,.5],[.1,.7],[.05,.8],[.05,.92],[.08,1]].map(([r,y])=>new THREE.Vector2(r*h/.55*.9,y*h));return new THREE.LatheGeometry(pts,10);}

// Mapped street furniture standing in a monument's foot is left out (a street lamp stood in the base of H.C. Ørsted's
// monument, 1.3 m from its middle: the register's point and the lamp's are two surveys). The foot: the plinth's own, or
// its widest slab, turned as the monument is, and `clear` metres round it. -> {items, dropped}
export function monumentFurniture(items,monuments,{clear=.3}={}){
 const feet=(monuments||[]).filter(m=>KINDS[m.kind]&&Number.isFinite(m.x)&&Number.isFinite(m.z)).map(m=>{const spec=KINDS[m.kind](m),[w,d]=spec.plinth,[px,pz]=spec.slabs?[0,0]:spec.at||[0,0],hw=(spec.slabs?Math.max(...spec.slabs.map(b=>b[0])):w+.16)/2+clear,hd=(spec.slabs?Math.max(...spec.slabs.map(b=>b[2])):d+.16)/2+clear,yaw=m.yaw||0;return {x:m.x,z:m.z,c:Math.cos(yaw),s:Math.sin(yaw),px,pz,hw,hd};});
 if(!feet.length||!items?.length)return {items:items||[],dropped:0};let dropped=0;
 const out=items.filter(it=>{for(const f of feet){const dx=it.x-f.x,dz=it.z-f.z;if(Math.abs(dx)>6||Math.abs(dz)>6)continue;const lx=dx*f.c-dz*f.s-f.px,lz=dx*f.s+dz*f.c-f.pz;if(Math.abs(lx)<f.hw&&Math.abs(lz)<f.hd){dropped++;return false;}}return true;});
 return {items:out,dropped};
}

// The drawn monuments of a list: {group, obstacles, count:{monuments,figures}, items, setModels(lib)}.
// items: [{x,z,kind,pose,yaw,name}] (monuments.json); groundAt(x,z).
export function createMonuments(items,groundAt=()=>0,M=MONUMENT){
 const group=new THREE.Group();group.name='Monuments';const obstacles=[],stone=[],drawn=[],count={monuments:0,figures:0};
 const stoneMaterial=new THREE.MeshStandardMaterial({color:M.stone,roughness:.92}),bronze=new THREE.MeshStandardMaterial({color:M.bronze,roughness:.62,metalness:.2}) /* weathered green-brown; more metal and it is a black shape under the trees (seen) */;
 for(const it of items||[]){const make=KINDS[it.kind];if(!make||!Number.isFinite(it.x)||!Number.isFinite(it.z))continue;
  const spec=make(it),[w,d,h]=spec.plinth,yaw=it.yaw||0,c=Math.cos(yaw),s=Math.sin(yaw),y0=(groundAt(it.x,it.z)||0),[px,pz]=spec.at||[0,0];
  const world=(x,z)=>[it.x+x*c+z*s,it.z-x*s+z*c],at=new THREE.Matrix4().makeRotationY(yaw).setPosition(it.x,y0,it.z);
  // stone: the plinth with a foot and a cap, and any slabs; each sunk a little so a slope does not show under it
  const box=(bw,bh,bd,x,y,z)=>{const low=y<=0?M.sunk:0,g=new THREE.BoxGeometry(bw,bh+low,bd);g.translate(x,y+(bh-low)/2,z);g.applyMatrix4(at);stone.push(plain(g));};
  for(const [bw,bh,bd,x,y,z] of spec.slabs||[])box(bw,bh,bd,x,y,z);
  if(spec.flat)box(w,h,d,px,0,pz);else{box(w+.16,.16,d+.16,px,0,pz);box(w,h-.26,d,px,.16,pz);box(w+.12,.1,d+.12,px,h-.1,pz);}
  const foot=(spec.slabs||[]).reduce((a,b)=>Math.max(a,b[0],b[2]),Math.max(w,d)+.16)/2,fw=spec.flat?w/2:foot,fd=spec.flat?d/2:foot,ring=[[-fw,-fd],[fw,-fd],[fw,fd],[-fw,fd]].map(([x,z])=>world(x+px*(spec.slabs?0:1),z+pz*(spec.slabs?0:1))); // flat: the bench's own outline, not a square of its length
  const xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);obstacles.push({id:`monument-${it.id??count.monuments}`,kind:'monument',name:it.name||'',rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:spec.flat?.95:h});
  drawn.push({it,spec,top:[px,h,pz],x:it.x,y:y0,z:it.z,yaw});count.monuments++;}
 if(stone.length){const m=new THREE.Mesh(mergeGeometries(stone),stoneMaterial);m.name='Monument stone';m.castShadow=true;m.receiveShadow=true;group.add(m);stone.forEach(g=>g.dispose());}
 const figures=new THREE.Group();figures.name='Monument figures';group.add(figures);
 // the figures, once the character models are there: lib {models:[{name,scene,clips,height}]} (skinned-people.js loadPeopleModels)
 function setModels(lib){
  if(!lib?.models?.length||figures.children.length)return 0;const by=n=>lib.models.find(m=>m.name===n)||null;
  for(const D of drawn){const parts=[],[tx,ty,tz]=D.top;
   for(const f of D.spec.figures||[]){const model=by(M.who[f.who]);if(!model)continue;const key=f.bust?'stand:down':`${f.pose}:${f.arms||''}`;
    let g=bakeFigure(model,key,b=>(POSES[f.bust?'stand':f.pose]||POSES.stand)(b,f.bust?'down':f.arms));if(!g)continue;if(f.bust){const kb='bust';let cache=baked.get(model);g=cache.get(kb)||(cache.set(kb,bustOf(g)),cache.get(kb));}
    const k=(f.scale||M.scale),[x,y,z]=f.at||[0,0,0],o=plain(g);o.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(tx+x,ty+y,tz+z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),f.yaw||0),new THREE.Vector3(k,k,k)));parts.push(o);count.figures++;}
   if(!parts.length)continue; // a seat or a jar with nobody at it is not shown
   for(const p of D.spec.props||[]){let g=null;
    if(p.block){const [w,h,d,x,y,z]=p.block;g=new THREE.BoxGeometry(w,h,d);g.translate(tx+x,ty+y+h/2,tz+z);}
    else if(p.post){const [r,h,x,y,z]=p.post;g=new THREE.CylinderGeometry(r*.8,r,h,8);g.translate(tx+x,ty+y+h/2,tz+z);}
    else if(p.jar){const [h,x,y,z]=p.jar;g=jar(h);g.translate(tx+x,ty+y,tz+z);}
    if(g)parts.push(plain(g));}
   const mesh=new THREE.Mesh(mergeGeometries(parts),bronze);parts.forEach(g=>g.dispose());mesh.name=`Monument: ${D.it.name||D.it.kind}`;mesh.castShadow=true;mesh.receiveShadow=true;
   const lod=new THREE.LOD();lod.name=mesh.name;lod.addLevel(mesh,0);lod.addLevel(new THREE.Object3D(),M.reach);lod.position.set(D.x,D.y,D.z);lod.rotation.y=D.yaw;lod.updateMatrixWorld(true);figures.add(lod);}
  return figures.children.length;
 }
 return {group,obstacles,count,items:drawn.map(d=>d.it),setModels};
}
