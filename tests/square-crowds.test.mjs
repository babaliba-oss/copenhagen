import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createSquareCrowds,createPeriodLife} from '../src/copenhagen/period-life.js';
import {ImpactSystem} from '../src/impacts.js';
import {PEOPLE_RANGE} from '../src/person-model.js';

// Daniel, 2026-12-23, at Kongens Nytorv: "people do not react to the car anymore? and you can pass through them". The people
// standing on the squares were scenery: in no list the car collides with, and with no ground they were allowed to step onto.
const open={buildings:{at:()=>false},roads:{at:()=>false}},places=[{name:'A',x:0,z:0},{name:'B',x:1500,z:0}];
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');

test('the crowd on a square runs from a car that comes at speed, over open ground only',()=>{
 const crowd=createSquareCrowds({world:open,places});
 assert.ok(crowd.people.length>60,`two squares of people (${crowd.people.length})`);
 crowd.update(.03,{x:0,z:0,speed:0});
 const p=crowd.near[0],car={x:p.x+4,z:p.z,speed:8,travelMode:'car'};
 for(let i=0;i<30;i++)crowd.update(1/30,car);
 assert.ok(p.x<p.homeX-.8,`ran away from the car (${(p.homeX-p.x).toFixed(2)} m)`);
 // a road on the far side: nobody steps onto it
 const walled=createSquareCrowds({world:{buildings:{at:()=>false},roads:{at:(x)=>x<-60}},places:[places[0]]});walled.update(.03,{x:0,z:0,speed:0});
 const q=walled.near.reduce((a,b)=>a.x<b.x?a:b);for(let i=0;i<200;i++)walled.update(1/30,{x:q.x+3,z:q.z,speed:8,travelMode:'car'});
 assert.ok(q.x>=-60,'stopped at the road');
 // someone on a bicycle scares nobody
 const calm=createSquareCrowds({world:open,places:[places[0]]});calm.update(.03,{x:0,z:0,speed:0});const c=calm.near[0];
 for(let i=0;i<30;i++)calm.update(1/30,{x:c.x+2,z:c.z,speed:6,travelMode:'bike'});assert.equal(c.x,c.homeX);
});

test('the car cannot drive through them: they are in the list it collides with',()=>{
 const crowd=createSquareCrowds({world:open,places:[places[0]]});crowd.update(.03,{x:0,z:0,speed:0});
 const p=crowd.near[0],from={x:p.x,z:p.z+3.2,heading:0,speed:1},car={...from,z:p.z+2.2}; // creeping north at it: the nose meets them
 new ImpactSystem().collide(from,car,crowd.near,[],[]);
 assert.equal(car.speed,0,'stopped');assert.equal(car.z,from.z,'where it was');
 assert.match(main,/people=fillList\(SCRATCH\.people,mobility\.people,detailPeople,squarePeople\)/,'the game hands them to the collisions with the walkers');
 assert.match(main,/crowd\.alarm\(e,\[mobility\.people,detailPeople,squarePeople\]\)/,'and to the reaction to a crash');
 assert.match(main,/squarePeople=periodLife\.near;/);assert.match(main,/squarePeople=periodLife\.people;/,'1760: its crowds too');
});

test('only the squares near the player are stepped and drawn',()=>{
 const crowd=createSquareCrowds({world:open,places});
 crowd.update(.03,{x:0,z:0,speed:0});const here=crowd.near.length;
 assert.ok(here>20&&here<crowd.people.length,`${here} of ${crowd.people.length}`);
 assert.ok(crowd.near.every(p=>Math.hypot(p.homeX,p.homeZ)<60),'all of them from the square the player is on');
 const list=crowd.near;crowd.update(.03,{x:1500,z:0,speed:0});
 assert.equal(crowd.near,list,'one list for the crowd\'s life (the game keeps a reference to it)');
 assert.ok(crowd.near.length>20&&crowd.near.every(p=>Math.hypot(p.homeX-1500,p.homeZ)<60),'the other square now');
 crowd.update(.03,{x:700,z:0,speed:0});assert.equal(crowd.near.length,0,'between the two, past where people are drawn: nobody');
});

test('nobody stands in a hot-dog stand, and a thinned crowd leaves no ghosts',()=>{
 const free=createSquareCrowds({world:open,places:[places[0]]}),stand=free.people[5];
 const crowd=createSquareCrowds({world:open,places:[places[0]],avoid:[{x:stand.x,z:stand.z}]});
 assert.ok(crowd.people.every(p=>Math.abs(p.x-stand.x)>=2.6||Math.abs(p.z-stand.z)>=2.6));
 crowd.thin(.6);crowd.update(.03,{x:0,z:0,speed:0});
 const kept=crowd.people.filter(p=>p.edge!==null).length;
 assert.ok(kept>crowd.people.length*.45&&kept<crowd.people.length*.75,`${kept} of ${crowd.people.length} stay`);
 assert.equal(crowd.near.length,kept,'the others are in no list: not drawn, not solid, nobody to talk to');
 assert.ok(crowd.people.filter(p=>p.edge===null).every(p=>p.hidden));
});

test('the 1760 crowds are solid and can run as well',()=>{
 const life=createPeriodLife({city:{era:1760},world:{...open,pavement:null},squares:[{x:0,z:0}]});
 assert.ok(life.people.length>20);assert.equal(new Set(life.people.map(p=>p.id)).size,life.people.length,'each with an id of its own');
 const p=life.people[0],car={x:p.x+4,z:p.z,speed:8,travelMode:'car'};for(let i=0;i<30;i++)life.update(1/30,car);
 assert.ok(Math.hypot(p.x-p.homeX,p.z-p.homeZ)>.8,'ran');
});

test('the last quality step: six characters, a thinner crowd, nearer furniture, no wires',()=>{
 assert.equal(PEOPLE_RANGE.kinds,Infinity,'every character until then');
 assert.match(main,/\(\)=>\{PEOPLE_RANGE\.kinds=6;PEOPLE_RANGE\.modelsTo=35;periodLife\?\.thin\?\.\(\.6\);crowdShare=\.6;KNOCKABLE_RANGE\.scale=\.45;PARKED_REACH\.scale=\.55;SIGNAL_REACH\.scale=\.5;/);
 assert.match(main,/LAMP_WIRES\.on=false;scene\.traverse\(o=>\{if\(o\.name==='Lamp wires'\)o\.visible=false;\}\);\},\n\],\{cpuStep:3,cpuLast:PHONE\?7:3,/,'the eighth, and a phone held back by its processor may take it');
 assert.match(main,/if\(crowdShare<1\)periodLife\.thin\(crowdShare\);/,'a phone that starts with it thins the crowd when it is made');
 assert.match(main,/level>0&&level<=9\?\(level===8&&at<Date\.UTC\(2026,11,23,16\)\?7:level\):0;/,'a phone starts with the steps it learnt, not all of them');
 const sk=readFileSync(new URL('../src/skinned-people.js',import.meta.url),'utf8');
 assert.equal(sk.split('%Math.min(kinds.length,PEOPLE_RANGE.kinds)').length-1,2,'the draw and the gait pick the same character');
 assert.match(sk,/d>=Math\.min\(range,PEOPLE_RANGE\.modelsTo\)\)return false;/,'past 35 m the plain far figure');assert.equal(PEOPLE_RANGE.modelsTo,Infinity);
 assert.match(readFileSync(new URL('../src/mapped-furniture.js',import.meta.url),'utf8'),/if\(chunk\.wires\?\.length&&LAMP_WIRES\.on\)/);
 assert.match(main,/if\(d>\(PHONE\?700:1000\)&&!\(above&&tileDistance\(t,car\)<430\)\)\{dropTile\(t,m\);continue;\}/,'looking elsewhere from above keeps the tiles round the car');
});

// The fifty-third helper, 2026-12-29, Krystalgade before the flower shop: five figures in a clump on the planted strip, two of
// them the same man and two more the same hoodie, there before any car came; and after a car, people standing for good where
// their flight had ended. (The fifty-second had taken them for stand-ins left behind by the new walkers.)
test('whoever ran from the car walks home and turns the way they stood',()=>{
 const crowd=createSquareCrowds({world:open,places:[places[0]]});crowd.update(.03,{x:0,z:0,speed:0});
 const p=crowd.near.find(q=>q.pose!=='walk'),stood=p.heading,car={x:p.x+4,z:p.z,speed:8,travelMode:'car'};
 for(let i=0;i<45;i++)crowd.update(1/30,car);
 const ran=Math.hypot(p.x-p.homeX,p.z-p.homeZ);assert.ok(ran>1.5,`ran ${ran.toFixed(2)} m`);
 const gone={x:300,z:0,speed:0,travelMode:'car'}; // the car has left; the square is still in sight
 let walked=false;for(let i=0;i<30*40&&(p.away||i<5);i++){crowd.update(1/30,gone);if(p.speed>1&&p.speed<1.3)walked=true;}
 assert.ok(walked,'at a walk, not a run');
 assert.ok(Math.hypot(p.x-p.homeX,p.z-p.homeZ)<.1,`home again (${Math.hypot(p.x-p.homeX,p.z-p.homeZ).toFixed(2)} m off)`);
 assert.equal(p.heading,stood,'facing as before');assert.equal(p.speed,0);
 // shut in on the way: they stand a while and try again, and do not tread on the spot
 const walled=createSquareCrowds({world:{buildings:{at:()=>false},roads:{at:()=>false}},places:[places[0]]});walled.update(.03,{x:0,z:0,speed:0});
 const q=walled.near.find(o=>o.pose!=='walk');q.x+=6;let trod=0;for(const o of walled.near)if(o!==q){o.x=q.x-1+(walled.near.indexOf(o)%7)*.3;o.z=q.z-1+(walled.near.indexOf(o)%5)*.5;o.homeX=o.x;o.homeZ=o.z;} // a wall of people round them
 for(let i=0;i<30*8;i++){walled.update(1/30,gone);if(q.speed>0&&i>30*4)trod++;}
 assert.ok(trod<30,'stands when there is no way');
});

test('no group stands inside another, and the people of a group are different characters',async()=>{
 const crowd=createSquareCrowds({world:open,places:[{name:'A',x:0,z:0},{name:'B',x:30,z:0},{name:'C',x:0,z:25}]}); // three places whose rings overlap
 const P=crowd.people;let closest=Infinity,pair=null;
 for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){const d=Math.hypot(P[i].x-P[j].x,P[i].z-P[j].z);if(d<closest&&j-i>4){closest=d;pair=[P[i].id,P[j].id];}}
 assert.ok(closest>.9,`people of different groups stand apart (${closest.toFixed(2)} m, ${pair})`);
 const src=readFileSync(new URL('../src/copenhagen/period-life.js',import.meta.url),'utf8');assert.match(src,/taken=\(x,z\)=>centres\.some\(c=>Math\.hypot\(c\[0\]-x,c\[1\]-z\)<2\.6\)/);
 // the characters: five who follow each other in the list are five different ones, with ten or eleven or sixteen to choose from
 const life=readFileSync(new URL('../src/market-life.js',import.meta.url),'utf8');
 assert.match(life,/stride=lib\.models\.length%7\?7:11,pick=p=>\(p\.crowdIndex\?\?0\)\*stride\+\(options\.seed\?\?0\)%97/);
 for(const n of [6,10,11,16,14,21]){const stride=n%7?7:11;for(let i=0;i<60;i++){const five=new Set([0,1,2,3,4].map(k=>((i+k)*stride+33)%n));assert.equal(five.size,Math.min(5,n),`${n} characters, from ${i}`);}}
 assert.match(life,/for\(const p of people\)\{const look=dress\(lib\.models\[Math\.abs\(pick\(p\)\|0\)%n\]\?\.name,p\);if\(look\)\{const \{height,phase,child,age,body,stoop,stride,\.\.\.rest\}=look;Object\.assign\(p,rest\);\}\}\}/,'the plain figure and the voice are the character\'s');
 assert.match(life,/if\(models\.kinds!==PEOPLE_RANGE\.kinds\)dressAll\(models\.pick\);return models;/,'and again when the last quality step leaves six characters');
 assert.match(main,/setBakedPeople\(walkLib,\{range:touchScreen\?45:90,dress:here\.era===1760\?null:\(name,p\)=>lookLike\(name,7001\+\(p\.crowdIndex\?\?0\)\*13,\{pram:false,extra:\{accessory:null\}\}\)\}\)/);
});
