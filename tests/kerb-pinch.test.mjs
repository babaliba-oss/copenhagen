import test from 'node:test';import assert from 'node:assert/strict';
import {SpatialIndex} from '../src/geo.js';
import {Mobility,PINCH,routePoint} from '../src/mobility.js';
import {kerbSide,vehicleFitsRoad} from '../src/road-safety.js';
import {loadCity,seeded} from '../scripts/traffic-harness.mjs';

// A street 7 m wide running north from (0,0), a lane 1.625 m to the right of its middle. At 49.3 to 50.7 m the pavement
// is built out 1.05 m into the carriageway (bicycle racks): a car on the lane has a corner or its side over it between
// 47.5 and 52.5 m, and at none of the places the lane is tested at (every 2 m from 1 m: 47, 49, 51 and 53 fit).
const poly=(id,ring)=>{const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);return {id,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]};};
const street=(notch=[2.45,-50.7,-49.3])=>poly('street',notch?[[-3.5,10],[3.5,10],[3.5,notch[2]],[notch[0],notch[2]],[notch[0],notch[1]],[3.5,notch[1]],[3.5,-150],[-3.5,-150]]:[[-3.5,10],[3.5,10],[3.5,-150],[-3.5,-150]]); // on past both ends, as at a junction
const tongue=(notch=[2.45,-50.7,-49.3])=>poly('tongue',[[notch[0],notch[2]],[3.5,notch[2]],[3.5,notch[1]],[notch[0],notch[1]]]);
const none={at:()=>null};
function scene({road=street(),pavement=[tongue()],houses=[],islands=[],twoWay=false,lane=1.625,start=30}={}){
 const nodes=[[0,0],[0,-140]],edges=[{from:0,to:1,points:[[0,0],[0,-140]],lane,signal:-1}];if(twoWay)edges.push({from:1,to:0,points:[[0,-140],[0,0]],lane,signal:-1});
 const world={roads:new SpatialIndex([road]),buildings:houses.length?new SpatialIndex(houses):none,pavement:new SpatialIndex(pavement),trafficForbidden:new SpatialIndex(islands),water:[]};
 const m=new Mobility({roads:{nodes,edges},walks:{nodes:[],edges:[]},signals:[]},world,{random:seeded(1),cars:1,people:0});m.time=10;m.visibilityTest=()=>true;m.fitWork=Infinity;
 const e=m.roads.edges[0],a=m.cars[0];Object.assign(a,{edge:e,s:start,plan:[],cruise:10,speed:8,offset:undefined});Object.assign(a,m.position(a));
 return {m,e,a,world,player:{x:300,z:300,heading:0,speed:0,edge:undefined}};
}
const drive=(sc,seconds)=>{let road=0,least=Infinity;for(let t=0;t<seconds*60&&sc.a.edge===sc.e;t++){sc.m.fitWork=Infinity;sc.m.step(1/60,sc.player);if(sc.a.hold==='road')road++;if(sc.a.s>46&&sc.a.s<53)least=Math.min(least,sc.a.x);}return {road,least};};

test('how a pose fails the road: one side over a kerb, a hole, or something that cannot be passed',()=>{
 const {world}=scene(),at=(x,z,heading=0)=>({x,z,heading});
 assert.equal(kerbSide(at(1.625,-30),world),0,'on the lane, clear');assert.equal(vehicleFitsRoad(at(1.625,-50),world),false);
 const gap=[9];assert.equal(kerbSide(at(1.625,-50),world,gap),1,'its right side over the built-out pavement');assert.equal(gap[0],0,'pavement: no hole');
 assert.equal(kerbSide(at(1.625,-50,Math.PI),world),-1,'driven the other way on the wrong side: its left');
 assert.equal(kerbSide(at(3.2,-30),world),1,'half off the carriageway at the kerb: the side only');assert.equal(kerbSide(at(4.2,-30),world),2,'its middle off: not a pinch');
 const hole={...world,pavement:new SpatialIndex([])};assert.equal(kerbSide(at(1.625,-50),hole,gap),1);assert.equal(gap[0],1,'nothing mapped there: a hole in the carriageway');
 const wet={...hole,water:[{rings:tongue().rings,bbox:tongue().bbox}]};kerbSide(at(1.625,-50),wet,gap);assert.equal(gap[0],0,'water is no hole to drive over');
 const house={...world,buildings:new SpatialIndex([tongue()])};assert.equal(kerbSide(at(1.625,-50),house),2,'a house in the path');
 const island={...world,trafficForbidden:new SpatialIndex([tongue()])};assert.equal(kerbSide(at(1.625,-50),island),2,'an island in the path');
 const narrow={...world,roads:new SpatialIndex([poly('lane',[[.9,10],[2.3,10],[2.3,-150],[.9,-150]])])};assert.equal(kerbSide(at(1.625,-30),narrow),2,'both sides off');
});

test('a kerb that steps into a lane between the places it is tested at: the lane moves off it, and a car drives past',()=>{
 const sc=scene(),{m,e}=sc;assert.equal(m.fits(e),true);assert.ok(e.pinch.length>=1&&e.pinch.length<=3,'front corner, side, rear corner: one stretch or three');const s0=e.pinch[0][0],s1=e.pinch.at(-1)[1],shift=e.pinch[0][2];
 assert.ok(s0>=47&&s0<=48&&s1>=52&&s1<=53,`where a car's corner or side is over the kerb: ${s0} to ${s1}`);assert.ok(e.pinch.every(q=>q[2]===-PINCH.SHIFTS[0]),'the first shift that fits, to the left');
 for(let s=s0-PINCH.LEAD;s<=s1+PINCH.TAIL;s+=.25)assert.ok(vehicleFitsRoad(routePoint(e,s,e.lane+shift),sc.world),`the moved lane fits at ${s}`);
 const {road,least}=drive(sc,12);assert.ok(sc.a.edge!==e||sc.a.s>70,`past the kerb: ${sc.a.s}`);assert.equal(road,0,'never stopped by the road');
 assert.ok(Math.abs(least-(1.625-PINCH.SHIFTS[0]))<.06,`0.3 m off its lane at the kerb: ${least}`);
 const back=scene({start:60});drive(back,1.5);assert.ok(Math.abs(back.a.x-1.625)<.05,'and back on its lane after it');
 // without the rule the car stopped for good: the same street, the pinch forgotten
 const old=scene();old.m.fits(old.e);old.e.pinch=undefined;const r=drive(old,12);assert.ok(old.a.s<52&&r.road>300,`stood at the kerb: ${old.a.s}`);
});

test('a deeper kerb takes a larger shift; on a two-way street the lane stays on its own side, or is no lane for cars',()=>{
 const deep=[1.9,-50.7,-49.3],one=scene({road:street(deep),pavement:[tongue(deep)]});assert.equal(one.m.fits(one.e),true);assert.ok(one.e.pinch.every(q=>q[2]===-.9),'0.9 m: the car\'s side 0.2 m clear of it');
 assert.equal(drive(one,12).road,0);assert.ok(one.a.edge!==one.e||one.a.s>70);
 const two=scene({road:street(deep),pavement:[tongue(deep)],twoWay:true});assert.equal(two.m.fits(two.e),false,'0.9 m would put it over the middle line: closed');assert.equal(two.e.pinch,undefined);
 assert.equal(two.m.trap(two.e,0),true,'and cars are not sent into it');
 const shallow=scene({twoWay:true});assert.equal(shallow.m.fits(shallow.e),true,'0.3 m keeps it on its side');assert.ok(shallow.e.pinch.every(q=>q[2]===-.3));
 const other=shallow.m.roads.edges[1];assert.equal(shallow.m.fits(other),true);assert.equal(other.pinch,undefined,'the lane the other way is not touched by it');
});

test('a hole in the carriageway is driven over; a house or an island in the path closes the lane; a street without either is as before',()=>{
 const wide=[2,-50.7,-49.3],hole=scene({road:street(wide),pavement:[],twoWay:true});assert.equal(hole.m.fits(hole.e),true,'no shift fits, nothing is mapped there: asphalt is drawn');
 assert.ok(hole.e.pinch.every(q=>q[2]===0));const r=drive(hole,12);assert.equal(r.road,0);assert.ok(hole.a.edge!==hole.e||hole.a.s>70,'driven over');assert.ok(Math.abs(r.least-1.625)<.02,'on its lane');
 const paved=scene({road:street(wide),pavement:[tongue(wide)],twoWay:true});assert.equal(paved.m.fits(paved.e),false,'pavement that far into a two-way street: closed');
 const shed=poly('shed',[[2.5,-49.3],[3.4,-49.3],[3.4,-50.7],[2.5,-50.7]]),house=scene({road:street(null),pavement:[],houses:[shed]});assert.equal(house.m.fits(house.e),false,'a house corner in the path');
 const isle=scene({road:street(null),pavement:[],islands:[shed]});assert.equal(isle.m.fits(isle.e),false,'an island in the path');
 const plain=scene({road:street(null),pavement:[]});assert.equal(plain.m.fits(plain.e),true);assert.equal(plain.e.pinch,undefined);assert.equal(drive(plain,12).road,0);
 const short=scene();short.m.roads.edges[0].length=6;assert.doesNotThrow(()=>short.m.pinches(short.m.roads.edges[0]),'a lane too short to have a middle');
});

test('a kerb clipped by a car\'s side at a lane\'s end is taken at once; a house corner there still stops the car first',()=>{
 // the built-out pavement 0.1 to 0.8 m before the lane's end: only poses in the last three metres touch it
 const end=[2.45,-139.9,-139.2],run=sc=>{let road=0,slow=Infinity;for(let t=0;t<600&&sc.a.edge===sc.e&&sc.a.s<139.95;t++){sc.m.fitWork=Infinity;sc.m.step(1/60,sc.player);if(sc.a.edge!==sc.e)break;if(sc.a.hold==='road')road++;if(sc.a.s>134)slow=Math.min(slow,sc.a.speed);}return {road,slow};};
 const kerb=scene({road:street(end),pavement:[tongue(end)],start:120});assert.equal(kerb.m.fits(kerb.e),true);assert.equal(kerb.e.pinch,undefined,'not between the lane\'s ends: no shift');
 const k=run(kerb);assert.equal(k.road,0,'not stopped by the road');assert.ok(k.slow>3,`drove on through the corner: slowest ${k.slow.toFixed(1)} m/s`);
 const shed=poly('shed',[[2.5,-139.2],[3.4,-139.2],[3.4,-139.9],[2.5,-139.9]]),house=scene({road:street(null),pavement:[],houses:[shed],start:120});assert.equal(house.m.fits(house.e),true);
 const h=run(house);assert.ok(h.road>=25,`stood before the house corner for the half second: ${h.road} steps`);assert.ok(h.slow<.1);
});

test('Copenhagen: the lanes with a kerb in their path get a shift, a few are closed, none is left to stop a car for good',()=>{
 const c=loadCity('copenhagen'),m=new Mobility(structuredClone(c.mobility),c.world,{random:seeded(1),cars:0,people:0});let pinched=0,spans=0,max=0,bad=0;
 for(const e of m.roads.edges){m.fitWork=Infinity;if(!m.fits(e))continue;if(e.pinch){pinched++;for(const q of e.pinch){spans++;max=Math.max(max,Math.abs(q[2]));}}
  const end=3.5;for(let s=end;s<=e.length-end;s+=.5){const lane=e.pinch?.find(q=>s>q[0]-PINCH.LEAD&&s<q[1]+PINCH.TAIL);const p=routePoint(e,s,e.lane+(lane?lane[2]:0));if(!vehicleFitsRoad(p,c.world)&&!(lane&&lane[2]===0)){bad++;break;}}}
 assert.ok(pinched>=60&&pinched<=110,`lanes with a kerb in their path: ${pinched}`);assert.ok(spans>=pinched);assert.ok(max<=PINCH.SHIFTS.at(-1));
 assert.equal(bad,0,'between its ends every fitting lane now fits a car all the way');
 const lane=(a,b)=>m.roads.edges.find(e=>e.from===a&&e.to===b);assert.ok(lane(1140,1141).pinch,'Borgergade-side street by the bicycle racks (the queue seen in the dev build)');
 assert.equal(lane(1821,12985).fits,false,'a house corner in the lane: no cars');
});
