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
