// Adapt parked rigid bodies to the city-independent player travel system.
// The source stays at its original slot while the player owns a separate ride.
export function knockableRideSource(set,body,item={},{kind='scooter',prefix='parked-ride',lift=0,parts=[]}={}){
 const mode=kind==='scooter'?'scooter':'bike',edge={};
 const id=`${prefix}:${body.id}`,visual={kind,color:item.color||item.accent||(kind==='citybike'?'#f4c01e':'#ffffff'),operator:item.operator,lift,parts};
 const actor={id,travelMode:mode,halfWidth:mode==='bike'?.34:.3,halfLength:mode==='bike'?.9:.62};
 Object.defineProperties(actor,{
  x:{enumerable:true,get:()=>body.x},z:{enumerable:true,get:()=>body.z},heading:{enumerable:true,get:()=>body.yaw},
  speed:{enumerable:true,get:()=>Math.hypot(body.vx||0,body.vz||0)},
  edge:{enumerable:true,get:()=>body.playerTaken?null:edge},playerTaken:{enumerable:true,get:()=>!!body.playerTaken},
 });
 let claimed=false;
 const canClaim=()=>!claimed&&!body.playerTaken&&!body.disabled&&body.resting&&(body.y||0)<.15&&actor.speed<=1.2;
 return {id,mode,label:kind==='citybike'?'City bicycle':mode==='bike'?'Bicycle':'Scooter',actor,obstacle:body,visual,canClaim,
  claim(){if(!canClaim())return false;claimed=true;body.playerTaken=true;body.disabled=true;set.update();return true;},
  release(){if(!claimed)return false;claimed=false;delete body.playerTaken;delete body.disabled;set.resetBody(body);return true;},
 };
}
export function createKnockableRideSources(set,items,options={}){return set.bodies.map((body,index)=>knockableRideSource(set,body,items[index]||{},options));}

// Very many parked rides (the bicycles in a city's racks: tens of thousands): "make it so you can steal bikes"
// (Daniel, 26 Dec 2026). One flat list of sources would be walked by the player's travel system every frame on foot,
// so a source is made only for the rides round the walker, cell by cell where they stand, and kept (the same object
// each time: the travel system holds on to the one it claimed).
// sets: [{set (createKnockables), items?, colour?, kind, prefix}]. -> {count, near(x,z,out)}
export function createNearRideSources(sets,{cell=8}={}){
 const cells=new Map(),made=new Map(),key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
 sets.forEach((s,si)=>s.set.bodies.forEach((b,bi)=>{const k=key(b.x,b.z);(cells.get(k)||cells.set(k,[]).get(k)).push(si,bi);}));
 const at=k=>{let l=made.get(k);if(!l){l=[];const c=cells.get(k);if(c)for(let i=0;i<c.length;i+=2){const s=sets[c[i]];l.push(knockableRideSource(s.set,s.set.bodies[c[i+1]],s.items?.[c[i+1]]||{color:s.colour},{kind:s.kind||'bicycle',prefix:s.prefix||'parked-ride'}));}made.set(k,l);}return l;};
 return {count:sets.reduce((t,s)=>t+s.set.bodies.length,0),made:()=>[...made.values()].reduce((t,l)=>t+l.length,0),
  near(x,z,out=[]){out.length=0;const cx=Math.floor(x/cell),cz=Math.floor(z/cell);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const r of at((cx+i)+','+(cz+j)))out.push(r);return out;}};
}
