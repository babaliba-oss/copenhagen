// Dev check for the statues cast from the game's models (src/statue-cast.js): casts them in Node from the model files and writes
// their triangles as JSON for scripts/models/cast-draw.py, which draws them from any side without a browser. From the repo's root:
//   node scripts/models/cast-preview.mjs pose out.json     Absalon and the fishwife as the game casts them
//   node scripts/models/cast-preview.mjs stork out.json    a stork, and the Stork Fountain's bronze
//   node scripts/models/cast-preview.mjs horse out.json    the horse's leg turns one at a time
//   node scripts/models/cast-preview.mjs women out.json W_Casual W_Suit ...   figures of the crowd in the fishwife's pose
//   python3 scripts/models/cast-draw.py out.json out.png 0.5,2.2 [--mono]     (yaws in radians)
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {castFigure,castHorse,saddleOf} from '../../src/statue-cast.js';
const load=(f,gz=f.endsWith('.gz'))=>new Promise((res,rej)=>{let b=readFileSync(f);if(gz)b=gunzipSync(b);new GLTFLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',res,rej);});
export async function person(name){const rig=name.startsWith('W_')?'_w':name.startsWith('R_')?'_r':'';const [g,anims]=await Promise.all([load(`public/models/people/${name}.glb.gz`),load(`public/models/people/anims${rig}.glb.gz`)]);
 const clips=Object.fromEntries(anims.animations.map(a=>[a.name,a]));const box=new THREE.Box3().setFromObject(g.scene);return {name,scene:g.scene,clips,height:Math.min(1.87,Math.max(.5,box.max.y-box.min.y)),top:box.max.y};}
export async function horse(){const g=await load('public/models/carriage/armored-horse.glb.gz');let geo=null;g.scene.traverse(o=>{if(o.isMesh&&!geo)geo=o.geometry;});const ex=g.parser.json.meshes?.[0]?.extras||g.parser.json.nodes?.[0]?.extras;return {geometry:geo,pivots:ex};}
export const dump=(g)=>{const p=g.attributes.position,ix=g.index,P=[];const n=ix?ix.count:p.count;for(let i=0;i<n;i++){const k=ix?ix.getX(i):i;P.push(p.getX(k),p.getY(k),p.getZ(k));}return {P,flat:true};};
if(process.argv[2]==='pose'){
 const {castAbsalon}=await import('../../src/copenhagen/hojbro-plads.js'),{castFishwife}=await import('../../src/copenhagen/gammel-strand.js');
 const k=await person('M_King'),w=await person('W_Casual'),h=await horse();
 const a=castAbsalon({king:k,horse:h}),f=castFishwife(w);
 const col=g=>Array.from(g.attributes.color.array);
 writeFileSync(process.argv[3],JSON.stringify({absalon:{...dump(a),C:col(a),cs:3,flat:true},fishwife:{...dump(f),C:col(f),cs:3,flat:true}}));
 a.computeBoundingBox();f.computeBoundingBox();console.log('absalon',a.attributes.position.count/3,JSON.stringify(a.boundingBox),'fishwife',f.attributes.position.count/3,JSON.stringify(f.boundingBox));
}
if(process.argv[2]==='horse'){
 const h=await horse();const out={};
 for(const [k,o] of Object.entries({rest:{},swing0:{swing:[.55,0,0,0]},knee0:{knee:[1.05,0,0,0]},both0:{swing:[.55,0,0,0],knee:[1.05,0,0,0]},hind3:{swing:[0,0,0,-.24],knee:[0,0,0,.3]}}))out[k]=dump(castHorse(h,o));
 writeFileSync(process.argv[3],JSON.stringify(out));
 const leg=h.geometry.attributes._leg,st={};for(let i=0;i<leg.count;i++){const l=Math.round(leg.getX(i));const s=st[l]??={n:0,sw:[9,-9],kw:[9,-9],x:[9,-9]};s.n++;s.sw=[Math.min(s.sw[0],leg.getY(i)),Math.max(s.sw[1],leg.getY(i))];s.kw=[Math.min(s.kw[0],leg.getZ(i)),Math.max(s.kw[1],leg.getZ(i))];const x=h.geometry.attributes.position.getX(i);s.x=[Math.min(s.x[0],x),Math.max(s.x[1],x)];}
 console.log(JSON.stringify(st,(k,v)=>typeof v==='number'?+v.toFixed(2):v));
}
if(process.argv[2]==='women'){const out={};for(const n of process.argv.slice(4)){const w=await person(n);const f=castFigure(w,{spec:stand=>({...stand,lean:0,grip:false,hands:[[.07,1.0,.3],[.07,1.0,.3]]})});out[n]=dump(f.geometry);}writeFileSync(process.argv[3],JSON.stringify(out));}
if(process.argv[2]==='stork'){const {stork,createHojbroPlads}=await import('../../src/copenhagen/hojbro-plads.js');const g=stork();g.computeBoundingBox();console.log(g.attributes.position.count/3,JSON.stringify(g.boundingBox));
 const k=createHojbroPlads(()=>0),b=k.group.children.find(c=>c.name.endsWith('bronze')).geometry,p=b.attributes.position,c=b.attributes.color,P=[],C=[];for(let i=0;i<p.count;i+=3){if(p.getZ(i)>180)continue;for(let q=0;q<3;q++){P.push(p.getX(i+q)-223.9,p.getY(i+q),p.getZ(i+q)-129.7);C.push(c.getX(i+q),c.getY(i+q),c.getZ(i+q));}}
 writeFileSync(process.argv[3],JSON.stringify({stork:dump(g),fountain:{P,C,cs:3,flat:true}}));}
