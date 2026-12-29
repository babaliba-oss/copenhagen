// The 54th helper on ship 244, getting into the car at Kongens Nytorv's start: "the picture is the dark inside of a
// yellow bus that stands right behind the car". The chase camera's boom now takes buses and trams for walls.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {drivingCameraPose,withBodies,LOW_RIG,CAMERA_CLEARANCE} from '../src/driving-camera.js';

const inBox=(b,x,z,pad=0)=>{const dx=x-b.x,dz=z-b.z,s=Math.sin(b.heading),c=Math.cos(b.heading);return Math.abs(dx*s+dz*c)<=b.hl+pad&&Math.abs(dx*c-dz*s)<=b.hw+pad;};
const none={at:()=>null};
// a car heading north (forward is -z): behind it is +z. A bus 12 m long and 2.5 m wide, its nose `gap` behind the car's tail.
const car={x:0,z:0,y:0},bus=gap=>({x:0,z:2.36+gap+6,heading:0,hl:6,hw:1.25,speed:0});

test('no bus near: the boom is the houses\' own, the same object and the same picture',()=>{
 assert.equal(withBodies(none,[]),none);assert.equal(withBodies(none,null),none);
 const far=bus(30);assert.deepEqual(drivingCameraPose(car,0,150,0,withBodies(none,[far]),16/9,LOW_RIG),drivingCameraPose(car,0,150,0,none,16/9,LOW_RIG),'a bus 30 m behind changes nothing');
});
test('a bus stopped a hand behind the car: the lens is outside it, and clear of it by the camera\'s clearance',()=>{
 const free=drivingCameraPose(car,0,150,0,none,16/9,LOW_RIG),b=bus(.4);
 assert.ok(inBox(b,free.position[0],free.position[2]),'as it was: the lens 6.8 m back is inside the bus');
 let pose;for(let i=0;i<40;i++)pose=drivingCameraPose(car,0,150,0,withBodies(none,[b]),16/9,LOW_RIG); // the boom's swing is eased over frames
 const [x,y,z]=pose.position;assert.ok(!inBox(b,x,z,CAMERA_CLEARANCE.r-.3),`the lens at ${x.toFixed(1)},${z.toFixed(1)} is clear of the bus`);
 assert.ok(Math.hypot(x,z)<4&&y>free.position[1]+.8,`short and risen, looking down over the car (${Math.hypot(x,z).toFixed(1)} m back, ${y.toFixed(1)} m up)`);
 for(let i=0;i<60;i++)pose=drivingCameraPose(car,0,150,0,none,16/9,LOW_RIG);assert.deepEqual(pose,free,'the bus gone: the boom is back');
});
test('a bus following 6 m behind leaves the boom its length; one beside the car does nothing',()=>{
 const free=drivingCameraPose(car,0,150,0,none,16/9,LOW_RIG);
 assert.deepEqual(drivingCameraPose(car,0,150,0,withBodies(none,[bus(6.5)]),16/9,LOW_RIG),free);
 assert.deepEqual(drivingCameraPose(car,0,150,0,withBodies(none,[{x:5,z:0,heading:0,hl:6,hw:1.25}]),16/9,LOW_RIG),free);
});
test('the houses still count, a body the boom starts in does not, and the game hands over the buses near the car',()=>{
 const house={id:'h'},houses={at:(x,z,skip)=>z>4&&!(skip?.has(house))?house:null},w=withBodies(houses,[bus(.4)]);
 assert.equal(w.at(0,5),house,'a house first');assert.equal(w.at(0,5,new Set([house])).hl,6,'then the bus');assert.equal(w.at(0,5,new Set([house,w.at(0,5,new Set([house]))])),null,'and neither when both are passed over');
 const own={x:0,z:.5,heading:0,hl:6,hw:1.25},pose=drivingCameraPose(car,0,150,0,withBodies(none,[own]),16/9,LOW_RIG);assert.deepEqual(pose,drivingCameraPose(car,0,150,0,none,16/9,LOW_RIG),'the bus the car itself is (or stands in) is no wall');
 const main=fs.readFileSync('src/main.js','utf8');
 assert.match(main,/const TALL=\[\],tallBehind=c=>\{TALL\.length=0;if\(!c\)return TALL;for\(const list of \[buses\?\.bodies,tramSim\?\.bodies\]\)if\(list\)for\(const b of list\)if\(b\.ref!==c&&Math\.abs\(b\.x-c\.x\)<24&&Math\.abs\(b\.z-c\.z\)<24\)TALL\.push\(b\);return TALL;\};/);
 assert.match(main,/travel\.mode==='car'\?withBodies\(world\.driveCameraBuildings\|\|world\.cameraBuildings,tallBehind\(travel\.viewActor\(\)\)\)/);
});
