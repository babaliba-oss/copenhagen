import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {castFigure,castHorse,saddleOf,patina} from '../src/statue-cast.js';
import {castAbsalon,RIDER,HOJBRO} from '../src/copenhagen/hojbro-plads.js';
import {castFishwife,FISHWIFE} from '../src/copenhagen/gammel-strand.js';

// Statues cast from the game's own models (src/statue-cast.js). Daniel, 28 Dec 2026, of the fishwife built from a cone and a ball:
// "the statues is good, but make them more realistic pls... not like this playdough stuff". The models are read here as the game reads them.
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8');
const load=f=>new Promise((res,rej)=>{let b=fs.readFileSync(new URL('../public/models/'+f,import.meta.url));if(f.endsWith('.gz'))b=gunzipSync(b);new GLTFLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',res,rej);});
const person=async name=>{const [g,anims]=await Promise.all([load(`people/${name}.glb.gz`),load(`people/anims${name.startsWith('W_')?'_w':''}.glb.gz`)]),box=new THREE.Box3().setFromObject(g.scene);
 return {name,scene:g.scene,clips:Object.fromEntries(anims.animations.map(a=>[a.name,a])),height:Math.min(1.87,Math.max(.5,box.max.y-box.min.y))};};
const horseModel=async()=>{const g=await load('carriage/armored-horse.glb.gz');let geometry=null;g.scene.traverse(o=>{if(o.isMesh&&!geometry)geometry=o.geometry;});return {geometry,pivots:g.parser.json.meshes?.[0]?.extras||g.parser.json.nodes?.[0]?.extras};};
const box=g=>{g.computeBoundingBox();return g.boundingBox;},finite=g=>{const p=g.attributes.position.array;for(let i=0;i<p.length;i++)if(!Number.isFinite(p[i]))return false;return true;};

test('a figure of the crowd is cast as it stands in a pose: a body in one piece, normals, no skeleton',async()=>{
 const king=await person('M_King'),idle=castFigure(king);assert.ok(idle&&finite(idle.geometry));
 const b=box(idle.geometry);assert.ok(b.min.y>-.02&&b.min.y<.05,'feet on the ground');assert.ok(b.max.y>1.8&&b.max.y<1.95,'a man\'s height, crown and all');
 assert.ok(idle.geometry.attributes.normal&&!idle.geometry.attributes.skinIndex,'a plain geometry with normals');assert.ok(idle.geometry.attributes.position.count/3>5000,'the whole figure');
 for(const k of ['wristL','wristR','shoulderL','shoulderR','head','hip'])assert.ok(idle.marks[k]?.isVector3,k);assert.ok(idle.marks.wristL.x>0&&idle.marks.wristR.x<0,'his left is +X: he looks along +Z');
 // a pose moves the hands; a part can be left off by where it is and its colour
 const posed=castFigure(king,{spec:stand=>({...stand,lean:0,grip:false,hands:[[.1,1.5,.3],[.1,1.5,.3]]})});assert.ok(posed.marks.wristL.y>idle.marks.wristL.y+.3,'hands raised');
 const bare=castFigure(king,{keep:(x,y,z,r,g,bl)=>!(y>RIDER.crown[0]&&r>RIDER.crown[1]&&bl<RIDER.crown[2]&&r>g*1.3)});assert.ok(bare.geometry.attributes.position.count<idle.geometry.attributes.position.count-1500,'the crown left off');assert.ok(box(bare.geometry).max.y<box(idle.geometry).max.y-.03);
 assert.equal(castFigure(null),null);assert.equal(castFigure({scene:king.scene,clips:{}}),null);
});

test('the coach horse stands as a statue\'s horse: a foreleg lifted, the others on the ground',async()=>{
 const horse=await horseModel(),rest=castHorse(horse),posed=castHorse(horse,{swing:RIDER.swing,knee:RIDER.knee});assert.ok(rest&&posed&&finite(posed));
 const b=box(rest);assert.ok(b.max.z-b.min.z>2.2&&b.max.y>2,'a full-size horse');assert.ok(Math.abs(b.min.y)<.03,'hooves on the ground');
 // it looks along +Z: the head is high at the front
 const p=rest.attributes.position;let headZ=0,top=-1;for(let i=0;i<p.count;i++)if(p.getY(i)>top){top=p.getY(i);headZ=p.getZ(i);}assert.ok(headZ>.6,'the head before it, along +Z');
 // lowest point of the front half on each side: one fore hoof well off the ground, the other down
 const low=(g,side)=>{const q=g.attributes.position;let y=9;for(let i=0;i<q.count;i++)if(q.getZ(i)>.1&&q.getX(i)*side>.05)y=Math.min(y,q.getY(i));return y;};
 const lifted=[1,-1].map(s=>low(posed,s)),down=[1,-1].map(s=>low(rest,s));assert.ok(Math.max(...down)<.05);assert.ok(Math.max(...lifted)>.2,'a fore hoof in the air: '+lifted.map(v=>v.toFixed(2)));assert.ok(Math.min(...lifted)<.06,'the other bears');
 const seat=saddleOf(posed,{from:RIDER.saddle[0],to:RIDER.saddle[1]});assert.ok(seat.y>1.5&&seat.y<1.85,'the saddle on its back');
 assert.equal(castHorse(null),null);assert.equal(castHorse({geometry:new THREE.BoxGeometry(1,1,1),pivots:horse.pivots}),null,'a model with no legs marked is not posed');
});

test('Absalon is cast: the horse, the rider astride it under a helmet, the axe held out, a cloak; in bronze',async()=>{
 const g=castAbsalon({king:await person('M_King'),horse:await horseModel()});assert.ok(g&&finite(g));const b=box(g);
 assert.ok(b.max.y>3&&b.max.y<3.7,'to the axe\'s head');assert.ok(b.max.z-b.min.z>2.4,'the horse\'s length');assert.ok(g.attributes.color&&g.attributes.normal);assert.ok(g.attributes.position.count/3>12000,'horse, rider, helmet, axe and cloak');
 // the rider sits over the saddle: the figure's mass between 1.7 and 3 m lies over the horse's middle, not before or behind it
 const p=g.attributes.position;let n=0,z=0;for(let i=0;i<p.count;i++)if(p.getY(i)>2.2&&p.getY(i)<2.9&&Math.abs(p.getX(i))<.3){n++;z+=p.getZ(i);}assert.ok(n>500&&Math.abs(z/n-(RIDER.saddle[0]+RIDER.saddle[1])/2)<.3,'over the saddle');
 // green bronze: more green than red everywhere
 const c=g.attributes.color;for(let i=0;i<c.count;i+=97)assert.ok(c.getY(i)>c.getX(i));
 assert.equal(castAbsalon({}),null);assert.equal(castAbsalon(null),null);assert.ok(HOJBRO.absalon.cast>1.2&&HOJBRO.absalon.cast<1.8,'over life size on its pedestal');
});

test('the fishwife is cast: a stout woman in a long skirt, shawl and head scarf, a fish in her hands; in granite',async()=>{
 const g=castFishwife(await person('W_Casual'));assert.ok(g&&finite(g));const b=box(g);
 assert.ok(b.max.y>1.85&&b.max.y<2.1,'a little over life size');assert.ok(b.max.x-b.min.x>.9&&b.max.z-b.min.z>.9,'a full skirt to the ground');assert.ok(Math.abs(b.min.y)<.03);
 // the skirt hides the legs: at knee height the figure is one wide ring, wider than at the waist
 const p=g.attributes.position,wide=y0=>{let r=0;for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-y0)<.06)r=Math.max(r,Math.hypot(p.getX(i),p.getZ(i)));return r;};assert.ok(wide(.3)>.4&&wide(.3)>wide(.95)+.05&&wide(.3)>wide(1.7)+.2,'the skirt widens downward to the hem: '+[.3,.95,1.7].map(y=>wide(y).toFixed(2)));
 const c=g.attributes.color;for(let i=0;i<c.count;i+=97)assert.ok(Math.abs(c.getX(i)-c.getZ(i))<.12&&c.getX(i)>.15,'grey stone');
 assert.equal(castFishwife(null),null);assert.ok(FISHWIFE.stout[0]>1.1,'stout');
});

test('a cast gets its colour from the weather: lighter where it looks up, darker under',()=>{
 const g=new THREE.BoxGeometry(1,1,1).toNonIndexed();patina(g,{base:'#5a8f79',light:'#86b8a2',dark:'#3f6a58',grain:0});const c=g.attributes.color,n=g.attributes.normal;let up=null,down=null,side=null;
 for(let i=0;i<n.count;i++){if(n.getY(i)>.9)up=c.getY(i);else if(n.getY(i)<-.9)down=c.getY(i);else side=c.getY(i);}assert.ok(up>side&&side>down);
});

test('the statues are recast once the game is ready, and stand in plain shapes till then',()=>{
 const main=read('../src/main.js');assert.ok(main.includes("loadPeopleModels('/models/people/',['M_King','W_Casual'])"),'the two figures');assert.ok(main.includes("loadArmouredHorse('/models/carriage/armored-horse.glb.gz')]).then(([lib,horse])=>"),'and the horse');
 assert.ok(/readyGate\.then\(\(\)=>blenderLoads\.casts\(\)\)/.test(main),'behind the welcome card, as the scans are');assert.ok(main.includes('hp.cast(c)')&&main.includes('gs.cast(c)'));
 const credits=read('../public/cities/index.json');assert.ok(/Armored Horse/.test(credits)&&/Quaternius/.test(credits),'both models are credited');assert.ok(credits.includes('Absalon on Højbro Plads'),'and what is cast from them is said');
});
