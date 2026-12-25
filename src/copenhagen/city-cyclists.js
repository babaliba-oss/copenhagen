import {routePoint,prepareGraph,weightedPick} from '../mobility.js';
import {pointInPolygon,inWaterPolygons} from '../geo.js';
import {raisedDecks,groundAt} from '../terrain.js';
import {CAR_HALF_LENGTH} from '../lane-model.js';
const hypot=(x,z)=>Math.sqrt(x*x+z*z); // not Math.hypot: in optimised code it allocated ~80 bytes a call (its arguments boxed)

// Copenhagen's cyclists: riders on the cycle tracks along the car streets (the strip right of the traffic
// lane, outside the parked cars where there is room). Each rider follows a random ~700 m route through the
// street graph near the player and is re-spawned ahead when done or left behind. Rendered with the shared
// cyclist renderer (src/cyclists.js), which only needs `riders`.
// Where the riders are across a street (scripts/bike-lines.py, from the drawn ground). mobility.json bikeLine: the middle
// of the cycle track beside the street. bikeKerb, on a street with no track: 0.9 m in from the carriageway's right edge.
// Both are decimetres right of the centreline, one number for the whole edge or a value at every 10 m with the last at
// the edge's end. Until 21 Dec 2026 every street was ridden at a guessed 3.9, 3.2 or 1.7 m right of the car lane's line:
// the second car lane of a wide street with the track empty beside it (Grønningen), the pavement of a narrow one.
const RANGE=420,TRACK='track',KERB='kerb',KERB_IN='kerb-in',PARKED_ROW=2.3; // KERB_IN: left of the parked cars that fill the kerb strip
// A street with no track is ridden only where a rider fits beside a car in its lane: the line at least ROOM right of the car
// lane's line (a car is 0.9 m to a side, a rider 0.34). On a narrower street the riders would be in the cars' way, and in
// the player's: the cars do not wait behind a cyclist, and a knocked-down cyclist is an offence. Such a street is not ridden.
const ROOM=1.4;
// From one street's line to the next's a rider rides a curve: it leaves its line LINK metres before the street's end and
// joins the next street's line LINK metres in. Riders used to jump from the one to the other at every junction (a jump of
// over a metre every 16 seconds of riding, 4.8 m on average, 17 m at the worst: a track 11 m out, the next street's 3 m).
const LINK=6;
// Stopping for a red light: front, the front wheel ahead of the rider's place; before, how far short of the curve into
// the next street; past, how far over the stop a rider still stops (further: it rides on); brake and near, the reach it
// starts braking from (speed squared over brake, plus near).
export const STOP={front:.9,before:.3,past:.4,brake:8,near:.5};
const bez=(k,u,out)=>{const v=1-u,a=v*v*v,b=3*v*v*u,c=3*v*u*u,d=u*u*u;out.x=a*k.x0+b*k.xa+c*k.xb+d*k.x1;out.z=a*k.z0+b*k.za+c*k.zb+d*k.z1;
 const dx=3*v*v*(k.xa-k.x0)+6*v*u*(k.xb-k.xa)+3*u*u*(k.x1-k.xb),dz=3*v*v*(k.za-k.z0)+6*v*u*(k.zb-k.za)+3*u*u*(k.z1-k.zb);out.heading=Math.atan2(-dx,-dz);return out;};
const P4={x:0,z:0,heading:0},P_NEAR={f:0}; // scratch point; how far ahead the player's car begins (sidestep)
// A rider waits for a car across its way: the car's box, CAR_GROW wider and longer, holding the point 2 m or 4 m ahead on the
// rider's line. They rode through the cars at every junction. After WAIT_MAX seconds it goes on regardless (a car left
// standing on its line, a queue that does not move), and a rider beside a queue (ROOM) is not held: its line is clear.
const CAR_GROW=.3,WAIT_MAX=5,LEFT_TURN=.7,GAP=1.9; // GAP: a standing rider holds the next one this far behind it (a bicycle is 1.8 m)
// The player's car standing on the riders' line: they waited behind it for as long as it stood (the test car stood on a pavement
// beside a track for 47 minutes with riders standing at its nose, 25 Dec 2026; "cant they just resume quicker?", Daniel, 24 Dec).
// Once it has stood PASS.wait seconds they go round it: PASS.clear m from its side, the nearer way, at PASS.pace of their
// speed, stepping aside from PASS.ahead m before it and back onto their line PASS.behind m past it. A car that moves is waited for
// as before, and one they would have to leave their line by more than PASS.most for is not passed.
export const PASS={wait:3,clear:.6,ahead:7,behind:1.5,most:3.5,rate:1.5,pace:.6,near:2.5};
export function lineOffset(l,e,s){if(typeof l==='number')return l/10;const n=l.length-1,i=Math.max(0,Math.min(n-1,Math.floor(s/10))),a=i*10,b=i===n-1?e.length:a+10,t=Math.max(0,Math.min(1,(s-a)/((b-a)||1)));return (l[i]+(l[i+1]-l[i])*t)/10;}
export const trackOffset=(e,s)=>lineOffset(e.bikeLine,e,s);
const least=l=>typeof l==='number'?l:Math.min(...l);
const BUSY_BIKES=.5; // 5000 riders a day (bikeTraffic is a day's count / 10000): a street this busy or busier is always taken when drawn
// A rider on a deck link: on the deck from end to end, its surface; just off its ends, still inside the outline where it is
// lower than a kerb, its foot; anywhere else the ground (a footway beneath it), NaN. Tabulated along the link every STEP m
// (heightAt costs ~8 us a call; the riding line is fixed) and read by linear interpolation.
const MOUNT=.45,STEP=.5;
function deckHeight(e,s,x,z){const d=e.deck;if(s>=e.deckFrom&&s<=e.deckTo)return d.heightAt(x,z);const [x0,z0,x1,z1]=d.bbox;if(x<x0||x>x1||z<z0||z>z1||!pointInPolygon(x,z,d.rings))return NaN;const h=d.heightAt(x,z);return h-groundAt(x,z)<MOUNT?h:NaN;}
function deckProfile(e){const n=Math.ceil(e.length/STEP),out=new Float32Array(n+1);for(let i=0;i<=n;i++){const s=Math.min(e.length,i*STEP),p=routePoint(e,s,e.lane);out[i]=deckHeight(e,s,p.x,p.z);}return out;}
function deckY(e,s){const f=Math.max(0,Math.min(e.heights.length-1,s/STEP)),i=Math.floor(f),a=e.heights[i],b=e.heights[Math.min(i+1,e.heights.length-1)];return a!==a?(b!==b||f-i<.5?null:b):b!==b?(f-i<.5?a:null):a+(b-a)*(f-i);} // NaN: the ground

export class CityCyclists{
 constructor(roads,world,count=36,random=Math.random,{parked=null,walks=null,decks=raisedDecks(),cars=null,red=null}={}){ /* red(edge): the light at the edge's end is red now (mobility.js signalGreen), for stopAt */ // cars(): the traffic's cars ({x,z,heading,edge,knocked,halfWidth,halfLength}; mobility.cars), for carAt; // parked(x,z,r): boxes of the parked cars near a point ({x,z,heading,halfWidth,halfLength}; parked-cars.js near()); walks: the full footway graph (mobility.json), for the way onto a raised deck
  this.roads=roads;this.world=world;this.random=random;this.offsets=new Map();this.parked=parked;this.cars=cars;this.red=red;
  this.riders=Array.from({length:count},(_,id)=>({id,travelMode:'bike',halfWidth:.34,halfLength:.9,x:1e6,z:1e6,heading:0,speed:0,cruise:4.2+random()*1.8,phase:random()*6,route:null,leg:0,s:0,deckY:null,link:null,wait:0}));
  this.links=new Map();this.linkList=[];if(walks&&decks?.length)for(const d of decks)this.linkDeck(d,walks);
 }
 // Raised decks (terrain.js, quay.js findRaisedDecks: Cykelslangen) are cycle ways the car graph does not have: each is
 // linked to the street graph as a cycle-only edge pair (never added to `roads`, so no car can take it). The edge runs from a
 // street node the riders use, along the footway graph to the deck's end, the deck's centreline, and on to a street node at
 // its other end; deckFrom..deckTo is the stretch on the deck, where the rider is drawn at the deck's height (deckY).
 linkDeck(d,walks){
  const c=d.centre,W=walks,E=this.roads.edges,N=this.roads.nodes,w=this.world;if(!c||c.length<2)return;
  const P=n=>Array.isArray(n)?n:[n.x,n.z],[x0,z0,x1,z1]=d.bbox,on=e=>{const p=e.points[Math.floor(e.points.length/2)],q=e.points[Math.max(0,Math.floor(e.points.length/2)-1)],x=(p[0]+q[0])/2,z=(p[1]+q[1])/2;return x>=x0&&x<=x1&&z>=z0&&z<=z1&&pointInPolygon(x,z,d.rings);}; // a footway along the deck itself
  const out=new Map();for(const e of W.edges){const [x,z]=e.points[0];if(x<x0-270||x>x1+270||z<z0-270||z>z1+270||on(e))continue; /* the footways within reach of the deck, less the one along it */if(!out.has(e.from))out.set(e.from,[]);out.get(e.from).push(e);}
  const incoming=new Map();for(const e of E){const [x,z]=e.points.at(-1);if(x<x0-280||x>x1+280||z<z0-280||z>z1+280)continue;if(!incoming.has(e.to))incoming.set(e.to,[]);incoming.get(e.to).push(e);}
  const ride=e=>e.length>4&&!e.crossing&&this.offset(e)!==null,ok=new Map(),cells=new Map(),key=(x,z)=>Math.floor(x/10)*65536+Math.floor(z/10); // street nodes near the deck in 10 m cells; whether riders use one is asked only of those reached
  const usable=i=>{if(!ok.has(i))ok.set(i,(this.roads.outgoing[i]||[]).map(j=>typeof j==='number'?E[j]:j).some(ride)&&(incoming.get(i)||[]).some(ride));return ok.get(i);};
  N.forEach((n,i)=>{const [x,z]=P(n);if(x<x0-270||x>x1+270||z<z0-270||z>z1+270)return;const k=key(x,z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push([x,z,i]);});
  const near=(x,z)=>{const list=[];for(let dx=-10;dx<=10;dx+=10)for(let dz=-10;dz<=10;dz+=10)for(const n of cells.get(key(x+dx,z+dz))||[])list.push(n);return list;};
  const clear=(a,b)=>{const n=Math.ceil(hypot(b[0]-a[0],b[1]-a[1])/.5);for(let k=0;k<=n;k++){const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n;if(w.buildings.at(x,z)||!w.roads.at(x,z)&&!w.pavement?.at(x,z)&&w.water&&inWaterPolygons(w.water,x,z))return false;}return true;};
  const end=pt=>{ // from the deck's end along the footways (up to 250 m) to the nearest street node a rider uses (within 10 m of a footway node, in a clear line)
   let start=-1,sd=8;W.nodes.forEach((n,i)=>{const [x,z]=P(n),k=hypot(x-pt[0],z-pt[1]);if(k<sd&&out.has(i)){sd=k;start=i;}});if(start<0)return null;
   const dist=new Map([[start,0]]),prev=new Map(),queue=[[0,start]];let best=null;
   while(queue.length){let m=0;for(let i=1;i<queue.length;i++)if(queue[i][0]<queue[m][0])m=i;const [g,n]=queue.splice(m,1)[0];if(g>dist.get(n))continue;if(g>250||best&&g>=best.cost)break;
    const p=P(W.nodes[n]);for(const [x,z,i] of near(p[0],p[1])){const k=hypot(x-p[0],z-p[1]);if(k<10&&(!best||g+k<best.cost)&&usable(i)&&clear(p,[x,z]))best={cost:g+k,node:i,walk:n};}
    for(const e of out.get(n)||[]){const h=g+e.length;if(h<(dist.get(e.to)??Infinity)){dist.set(e.to,h);prev.set(e.to,e);queue.push([h,e.to]);}}}
   if(!best)return null;const pts=[P(N[best.node])];for(let n=best.walk;n!==start;){const e=prev.get(n);for(let k=e.points.length-2;k>=0;k--)pts.push(e.points[k]);n=e.from;}return {node:best.node,pts};}; // street node -> deck end
  const a=end(c[0]),b=end(c.at(-1));if(!a||!b||a.node===b.node)return;
  const join=(q,list)=>{let k=0;for(let i=1;i<list.length&&hypot(list[i][0]-list[0][0],list[i][1]-list[0][1])<15;i++)if(hypot(list[i][0]-q[0],list[i][1]-q[1])<hypot(list[k][0]-q[0],list[k][1]-q[1]))k=i;return k;}; // onto the centreline where the footway meets it, not back to its tip (a hairpin)
  const i0=join(a.pts.at(-1),c),i1=c.length-1-join(b.pts.at(-1),[...c].reverse()),line=c.slice(i0,i1+1);
  const pts=[];for(const p of [...a.pts,...line,...[...b.pts].reverse()])if(!pts.length||hypot(p[0]-pts.at(-1)[0],p[1]-pts.at(-1)[1])>.05)pts.push(p);
  const g=prepareGraph({nodes:[0,1],edges:[{from:0,to:1,points:pts,lane:.9},{from:1,to:0,points:[...pts].reverse(),lane:.9}]}),at=q=>{let k=0;for(let i=1;i<pts.length;i++)if(hypot(pts[i][0]-q[0],pts[i][1]-q[1])<hypot(pts[k][0]-q[0],pts[k][1]-q[1]))k=i;return g.edges[0].cumulative[k];};
  const s0=at(line[0]),s1=at(line.at(-1)),L=g.edges[0].length,n=this.linkList.length;
  for(const [e,from,to,lo,hi] of [[g.edges[0],a.node,b.node,s0,s1],[g.edges[1],b.node,a.node,L-s1,L-s0]]){Object.assign(e,{id:`deck${n}:${from}`,from,to,crossing:false,cycleOnly:true,deck:d,deckFrom:lo,deckTo:hi});e.heights=deckProfile(e);this.offsets.set(e.id,e.lane);if(!this.links.has(from))this.links.set(from,[]);this.links.get(from).push(e);this.linkList.push(e);}
 }
 // the ways on from a street node: the streets, and a raised deck's cycle way from there (taken every other time: it is the way across)
 onward(cur,list){const l=this.links.get(cur.to);if(!l)return list;const deck=l.filter(e=>e.to!==cur.from);return deck.length&&this.random()<.5?deck:list;}
 // The edge's riding line: TRACK (the drawn track), KERB or KERB_IN (the carriageway's edge), a guessed distance right of the
 // centreline (a street the drawn ground says nothing about), or null (not ridden).
 offset(e){
  if(this.offsets.has(e.id))return this.offsets.get(e.id);
  const w=this.world;let best=null;
  if(e.bikeLine!=null&&!this.throughParked(e,TRACK))best=TRACK;
  else if(e.bikeLine==null&&e.bikeKerb!=null){ // no track: on the carriageway by its edge, or beside the cars parked there; never the pavement
   const room=least(e.bikeKerb)/10-e.lane;
   if(room>=ROOM&&!this.throughParked(e,KERB))best=KERB;else if(room-PARKED_ROW>=ROOM&&!this.throughParked(e,KERB_IN))best=KERB_IN;
  }
  else for(const o of [e.lane+3.9,e.lane+3.2,e.lane+1.7]){
   let ok=0;for(const f of [.25,.5,.75]){const p=routePoint(e,e.length*f,o);if(!w.buildings.at(p.x,p.z)&&(w.roads.at(p.x,p.z)||w.pavement?.at(p.x,p.z)))ok++;}
   if(ok>=2&&!this.throughParked(e,o)){best=o;break;}
  }
  this.offsets.set(e.id,best);return best;
 }
 // Metres right of the centreline at distance s along the edge, for the line offset() chose (a street with none: the kerb strip).
 // A street that is not ridden but has to be passed (a rider in sight at the end of its route): its carriageway's edge if known.
 across(e,s,o=this.offset(e)){return o===TRACK?lineOffset(e.bikeLine,e,s):o===KERB?lineOffset(e.bikeKerb,e,s):o===KERB_IN?lineOffset(e.bikeKerb,e,s)-PARKED_ROW:o??(e.bikeKerb!=null&&e.bikeLine==null?lineOffset(e.bikeKerb,e,s):e.lane+1.7);}
 // A riding line through a parked car (narrow streets: the cars at the kerb fill the strip the track would take) is
 // no line: riders went through the parked cars along 174 streets in the centre. No line left: the street is not ridden.
 throughParked(e,o){if(!this.parked)return false;for(let s=1;s<e.length;s+=2){const p=routePoint(e,s,this.across(e,s,o));for(const b of this.parked(p.x,p.z,3.2)){const dx=p.x-b.x,dz=p.z-b.z,c=Math.cos(b.heading),sn=Math.sin(b.heading);if(Math.abs(dx*c-dz*sn)<b.halfWidth+.45&&Math.abs(dx*sn+dz*c)<b.halfLength+.45)return true;}}return false;}
 spawn(r,player){
  const E=this.roads.edges;
  for(let tries=0;tries<40;tries++){
   const k=Math.floor(this.random()*(E.length+this.linkList.length)),e=k<E.length?E[k]:this.linkList[k-E.length];if(e.length<15||e.crossing)continue;
   if(e.bikeTraffic!==undefined&&this.random()>e.bikeTraffic/BUSY_BIKES)continue; // measured cyclists (mobility.json bikeTraffic): a quiet street is picked less often
   const mid=e.points[Math.floor(e.points.length/2)];if(hypot(mid[0]-player.x,mid[1]-player.z)>500)continue;
   const o=this.offset(e);if(o===null)continue;
   // Tested where the rider is put, not at the street's middle: on a long street its start can be right at the player
   // while its middle is 100 m off and behind (a rider appeared in the junction the player was driving into).
   const s0=this.random()*e.length*.5,at=routePoint(e,s0,this.across(e,s0,o)),m=[at.x,at.z],d=hypot(m[0]-player.x,m[1]-player.z);if(d<60||d>340)continue;
   if(d<200&&player.heading!==undefined){const fx=-Math.sin(player.heading),fz=-Math.cos(player.heading);if(((m[0]-player.x)*fx+(m[1]-player.z)*fz)/d>.2)continue;} // not popping up ahead
   if(this.visibilityTest&&d<260&&tries<30&&this.visibilityTest({x:m[0],z:m[1]}))continue; // nor anywhere else the camera looks
   const route=[e];let total=e.length,cur=e;
   while(total<700){const next=this.onward(cur,this.keepRight(cur,(this.roads.outgoing[cur.to]||[]).map(i=>typeof i==='number'?E[i]:i).filter(n=>n.to!==cur.from&&n.length>4&&!n.crossing&&this.offset(n)!==null)));if(!next.length)break;cur=this.pick(next);route.push(cur);total+=cur.length;}
   r.route=route;r.leg=0;r.s=s0;r.speed=r.cruise*.8;r.link=null;r.wait=0;r.side=0;r._step=null;return true;
  }
  r.route=null;return false;
 }
 // visibilityTest: set by main.js (the camera frustum, as for the traffic); without one, anything within 160 m counts as seen.
 visible(r,player){const d=hypot(r.x-player.x,r.z-player.z);return d<RANGE&&(this.visibilityTest?d<12||this.visibilityTest(r):d<160);}
 // The way on is a street of some length, not a crossing. Where a junction has only a stub of a street to offer (1.6 m between
 // two of its nodes) that is the way on: riders found none, stood at the street's end for as long as the camera saw them, and
 // the next one stood in the same spot (ten on one point in the junction at -602,-1513, the cars waiting round them; 77 such
 // street ends in the playable area, 2026-12-24).
 extend(r){const E=this.roads.edges,cur=r.route.at(-1),all=(this.roads.outgoing[cur.to]||[]).map(i=>typeof i==='number'?E[i]:i),long=all.filter(n=>n.length>4&&!n.crossing),short=long.length?long:all.filter(n=>!n.crossing),out=short.length?short:all,on=out.filter(n=>n.to!==cur.from),usual=on.filter(n=>this.offset(n)!==null);
  const list=this.onward(cur,this.keepRight(cur,usual.length?usual:on.length?on:out));if(!list.length)return false;r.route.push(this.pick(list));return true;}
 // The ways on that are not a left turn or a turn back, if there is one: a rider turning left rode a curve across the
 // junction through the cars waiting in it (a cyclist here turns left in two stages, along the kerb). Left: the next
 // street's start more than LEFT_TURN radians to the left of this one's end.
 keepRight(cur,list){
  if(list.length<2||cur.cycleOnly)return list;const a=cur.points.at(-2),b=cur.points.at(-1),dx=b[0]-a[0],dz=b[1]-a[1],l=hypot(dx,dz)||1;
  const ok=list.filter(n=>{if(n.cycleOnly)return true;const p=n.points[0],q=n.points[1],ex=q[0]-p[0],ez=q[1]-p[1],m=hypot(ex,ez)||1,dot=(dx*ex+dz*ez)/(l*m),right=(-dz*ex+dx*ez)/(l*m);return right>=0?dot>-.9:dot>Math.cos(LEFT_TURN);});
  return ok.length?ok:list;
 }
 // The next street: by the cyclists counted on it where counts are known (cycle-only deck links count as busy), else any.
 pick(list){return list.every(e=>e.bikeTraffic===undefined)?list[Math.floor(this.random()*list.length)]:weightedPick(list,e=>e.bikeTraffic??BUSY_BIKES,this.random);}
 // Is the point in a car's box (CAR_GROW grown)? The cars driving, not the parked ones (throughParked keeps the lines clear of those).
 carAt(x,z){
  const cars=this._cars;if(!cars)return false;
  for(let i=0;i<cars.length;i++){const c=cars[i];if(!c.edge)continue;const dx=x-c.x,dz=z-c.z;if(dx>6||dx<-6||dz>6||dz<-6)continue;
   const hx=-Math.sin(c.heading),hz=-Math.cos(c.heading),f=dx*hx+dz*hz,l=dx*hz-dz*hx;if(f<(c.halfLength??2.2)+CAR_GROW&&f>-(c.halfLength??2.2)-CAR_GROW&&l<(c.halfWidth??1)+CAR_GROW&&l>-(c.halfWidth??1)-CAR_GROW)return true;}
  return false;
 }
 // A rider standing on the line ahead, the same way round, holds this one GAP behind it (and its braking distance, at 5 m/s2).
 // With the player's car standing on a cycle track the riders stopped one by one on the same spot, three and more deep
 // (-147,-510, 2026-12-25); so did those waiting at a dead end in sight. They queue now, and ride on when the first does.
 held(r){
  const st=this._still;if(!st||!st.length)return false;const fx=-Math.sin(r.heading),fz=-Math.cos(r.heading),reach=GAP+r.speed*r.speed/10;
  for(const o of st){if(o===r)continue;const dx=o.x-r.x,dz=o.z-r.z,f=dx*fx+dz*fz;if(f<=.05||f>reach||Math.abs(dx*fz-dz*fx)>.6||Math.cos(o.heading-r.heading)<.5||(o.deckY!=null)!==(r.deckY!=null))continue;return true;}
  return false;
 }
 // How far beside its line (to the right; left is negative) a rider should be at p, heading p.heading, to go round the player's
 // standing car: 0 where the line is clear of it. null: the car has not stood long enough, or is too far across to pass.
 sidestep(p,player){
  if(!(this._stood>=PASS.wait))return null;
  const fx=-Math.sin(p.heading),fz=-Math.cos(p.heading),rx=Math.cos(p.heading),rz=-Math.sin(p.heading),ph=player.heading||0,Fx=-Math.sin(ph),Fz=-Math.cos(ph),hl=player.halfLength??2.3,hw=player.halfWidth??1;
  let f0=1e9,f1=-1e9,l0=1e9,l1=-1e9;for(const a of [-1,1])for(const b of [-1,1]){const dx=player.x+Fx*hl*a+Fz*-hw*b-p.x,dz=player.z+Fz*hl*a+Fx*hw*b-p.z,f=dx*fx+dz*fz,l=dx*rx+dz*rz;if(f<f0)f0=f;if(f>f1)f1=f;if(l<l0)l0=l;if(l>l1)l1=l;}
  if(f1<-PASS.behind||f0>PASS.ahead||l0-PASS.clear>=0||l1+PASS.clear<=0)return 0; // behind the rider, far ahead, or beside its line with room
  const left=l0-PASS.clear,right=l1+PASS.clear,to=-left<right?left:right;P_NEAR.f=f0;return Math.abs(to)>PASS.most?null:to;
 }
 // Where a rider waits at a red light on this street (its s): the front wheel at the cars' stop line (lane-model.js
 // stopGap), and before the curve into the next street starts; null on a street with no light at its end ("can we make
 // them follow the red/green light? like respect that like in real life?", Daniel, 25 Dec 2026).
 stopAt(e){
  if(!(e.signal>=0)||e.heights||!e.stopGap)return null;
  const s=Math.min(e.length-(e.stopGap-CAR_HALF_LENGTH)-STOP.front,e.length-Math.min(LINK,e.length/2)-STOP.before);return s>1?s:null;
 }
 // Whether a rider at r.s holds for the red light: within braking reach of the stop, and not past it (who is past rides on).
 holdsAtRed(r,e){
  if(!this.red||r.deckY!=null)return false;const stop=this.stopAt(e);
  return stop!=null&&r.s<=stop+STOP.past&&r.s+r.speed*r.speed/STOP.brake+STOP.near>=stop&&this.red(e);
 }
 // The speed a rider aims for: none while the player is right ahead, or (for WAIT_MAX seconds at most) a car is across its way.
 aim(r,dt,playerAhead,carAhead){
  if(carAhead&&r.wait<WAIT_MAX)r.wait+=dt;else if(!carAhead)r.wait=0;
  return playerAhead||carAhead&&r.wait<WAIT_MAX?0:r.cruise;
 }
 // Going round the player's standing car: slower, and not forward into it before the rider is beside it.
 pace(r,step,aim){if(!step)return aim;return Math.abs((r.side||0)-step)>.3&&P_NEAR.f<PASS.near?0:Math.min(aim,r.cruise*PASS.pace);}
 // The rider on its line at p, or beside it by its side step (eased at PASS.rate m/s, back to 0 with nothing to go round).
 place(r,p,step,dt){
  const to=step||0,side=r.side||0;r.side=Math.abs(to-side)<=PASS.rate*dt?to:side+Math.sign(to-side)*PASS.rate*dt;
  r.x=p.x+Math.cos(p.heading)*r.side;r.z=p.z-Math.sin(p.heading)*r.side;r.heading=p.heading;
 }
 snapshot(){return this.riders.filter(r=>!r.playerTaken&&r.route).map(({id,x,z,heading,speed,deckY})=>({id,x,z,heading,speed,deckY}));}
 step(dt,player){
  if(!player)return;
  this._cars=this.cars?this.cars():null;this._stood=Math.abs(player.speed||0)<.5?(this._stood||0)+dt:0; // how long the player's car has stood
  {const st=this._still??=[];st.length=0;for(const r of this.riders)if(r.route&&r.speed<.5&&!r.knockdown&&!r.playerTaken&&!r.link)st.push(r);} // the riders standing on their line now (held below)
  for(const r of this.riders){
   if(r.knockdown||r.playerTaken){r.speed=0;continue;}
   if(!r.route||hypot(r.x-player.x,r.z-player.z)>RANGE){if(!this.spawn(r,player)){r.x=r.z=1e6;r.deckY=null;continue;}}
   const e=r.route[r.leg];
   if(r.link){ // on the curve to the next street's line (r.leg is that street already)
    const k=r.link,ahead=bez(k,Math.min(1,k.u+4/k.len),P4),close=hypot(ahead.x-player.x,ahead.z-player.z)<3,here=bez(k,k.u,P4) /* the same scratch point: `ahead` is read before it */,step=player.deckY==null?this.sidestep(here,player):null,blocked=step==null&&close&&player.deckY==null;r._step=step;
    r.speed+=Math.max(-5*dt,Math.min(1.5*dt,this.pace(r,step,this.aim(r,dt,blocked,false))-r.speed));k.u+=r.speed*dt/k.len; // no waiting for cars here: a rider standing in the junction is in everybody's way
    if(k.u<1){const p=bez(k,k.u,P4);this.place(r,p,step,dt);r.phase+=r.speed*dt*2.2;r.deckY=null;continue;}
    r.s=k.s1+(k.u-1)*k.len;r.link=null;
   }else{
    const s4=Math.min(e.length,r.s+4);
    const level=(player.deckY!=null)===(r.deckY!=null),here=routePoint(e,r.s,this.across(e,r.s),undefined,undefined,P4),step=level?this.sidestep(here,player):null;r._step=step;
    const ahead=routePoint(e,s4,this.across(e,s4),undefined,undefined,P4),blocked=step==null&&hypot(ahead.x-player.x,ahead.z-player.z)<3&&level; // the player under the deck (or on it, the rider below) is no one in the way
    let car=r.deckY==null&&this.carAt(ahead.x,ahead.z);
    if(!car&&r.deckY==null){const s2=Math.min(e.length,r.s+2),near=routePoint(e,s2,this.across(e,s2),undefined,undefined,P4);car=this.carAt(near.x,near.z);}
    const red=this.holdsAtRed(r,e);
    r.speed+=Math.max(-5*dt,Math.min(1.5*dt,this.pace(r,step,this.aim(r,dt,blocked||red||this.held(r),car))-r.speed));
    r.s+=r.speed*dt;if(red){const stop=this.stopAt(e);if(r.s>stop){r.s=stop;r.speed=0;}} // never over the line on red
    // Near the street's end: onto the curve to the next street's line (the route is extended first when it ends here in sight).
    const b=Math.min(LINK,e.length/2);
    if(r.s>=e.length-b&&r.s<e.length&&!e.heights){
     if(r.leg+1>=r.route.length&&this.visible(r,player))this.extend(r);
     const n=r.route[r.leg+1];
     if(n&&!n.heights){const s1=Math.min(LINK,n.length/2),p0=routePoint(e,r.s,this.across(e,r.s),undefined,undefined,P4),x0=p0.x,z0=p0.z,h0=p0.heading,p1=routePoint(n,s1,this.across(n,s1),undefined,undefined,P4),d=hypot(p1.x-x0,p1.z-z0);
      if(d>.3&&d<60){const h=d/3,k=r.link={x0,z0,xa:x0-Math.sin(h0)*h,za:z0-Math.cos(h0)*h,xb:p1.x+Math.sin(p1.heading)*h,zb:p1.z+Math.cos(p1.heading)*h,x1:p1.x,z1:p1.z,len:d,u:0,s1};
       let len=0,px=x0,pz=z0;for(let q=1;q<=8;q++){const c=bez(k,q/8,P4);len+=hypot(c.x-px,c.z-pz);px=c.x;pz=c.z;}k.len=Math.max(d,len); // the curve's own length, so the speed along it is the rider's
       r.leg++;if(r.leg>8){r.route.splice(0,r.leg);r.leg=0;}r.x=x0;r.z=z0;r.heading=h0;r.phase+=r.speed*dt*2.2;r.deckY=null;continue;}}
    }
    // End of the route: out of sight the rider is re-spawned elsewhere; in sight it rides on (the route is extended), so
    // nobody vanishes in the middle of a junction. A dead end in sight: wait there until the camera has turned away.
    if(r.s>=e.length){if(r.leg+1>=r.route.length&&(this.visible(r,player)?!this.extend(r):true)){if(this.visible(r,player)){r.s=e.length;r.speed=0;}else{r.route=null;continue;}}else{r.s-=e.length;r.leg++;if(r.leg>8){r.route.splice(0,r.leg);r.leg=0;}}}
   }
   const cur=r.route[r.leg],p=routePoint(cur,r.s,this.across(cur,r.s),undefined,undefined,P4);this.place(r,p,r._step,dt);r.phase+=r.speed*dt*2.2;
   r.deckY=cur.heights?deckY(cur,r.s):null; // up on a raised deck: its height (drawn there by cyclists.js)
  }
 }
}
