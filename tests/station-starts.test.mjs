import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// "I want Norreport, Central Station marked on the map too, since these are well kjnown in the city" (Daniel, 26 Dec 2026)
test('Nørreport and the Central Station are places on today\'s map, each in a car lane of its street',async()=>{
 const {STATION_STARTS}=await import('../src/copenhagen/landmarks.js'),{expandMobility}=await import('../src/mobility-pack.js'),{prepareGraph,routePoint}=await import('../src/mobility.js');
 assert.deepEqual(STATION_STARTS.map(l=>l.name),['Nørreport','Central Station']);assert.deepEqual(STATION_STARTS.map(l=>l.street),['Nørre Voldgade','Banegårdspladsen']);
 const edges=prepareGraph(expandMobility(JSON.parse(fs.readFileSync(new URL('../public/cities/copenhagen/mobility.json',import.meta.url),'utf8'))).roads).edges.filter(e=>!e.crossing);
 for(const l of STATION_STARTS){let best=null;for(const e of edges){if(!e.points.some(p=>Math.hypot(p[0]-l.x,p[1]-l.z)<80))continue;for(let s=0;s<=e.length;s+=.25){const p=routePoint(e,s,e.lane),d=Math.hypot(p.x-l.x,p.z-l.z);if(!best||d<best.d){const q=routePoint(e,Math.min(e.length,s+1),e.lane),o=routePoint(e,Math.max(0,s-1),e.lane);best={d,dir:[q.x-o.x,q.z-o.z]};}}}
  assert.ok(best&&best.d<.3,`${l.name} is ${best?.d.toFixed(2)} m from a lane`);const n=Math.hypot(...best.dir),f=[-Math.sin(l.heading),-Math.cos(l.heading)];assert.ok((f[0]*best.dir[0]+f[1]*best.dir[1])/n>.99,`${l.name} heads along its lane`);
  assert.equal(l.district,'Copenhagen');}
 // the pack's own landmarks keep their names: no second Nørreport or station among them
 {const {squares}=await import('../src/copenhagen/landmarks.js'),all=[{name:'Nyhavn',x:0,z:0},...STATION_STARTS];assert.deepEqual(squares(all).map(l=>l.name),['Nyhavn'],'a station\'s start is no square: no crowd, no decorations round a point in a car lane');assert.deepEqual(squares(null),[]);
  const src=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.match(src,/createSquareCrowds\(\{world,water:data\.water,places:squares\(data\.landmarks\)/);assert.match(src,/createSeasonalDecor\(name,\{avoid:hotdogItems\(\),buildings:data\.buildings,world,places:squares\(data\.landmarks\),/);}
 const main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.match(main,/if\(city\.id==='copenhagen'\)data\.landmarks\.push\(\.\.\.STATION_STARTS\.map\(l=>\(\{\.\.\.l\}\)\)\);/,'today\'s map only: 1760 has its own Nørreport, the gate');
 const da=fs.readFileSync(new URL('../src/i18n-da.js',import.meta.url),'utf8');assert.match(da,/'Central Station':'Hovedbanegården'/);
});

// "I think stroget also needs to be represented fairly, with accurate shops" (Daniel, 28 Dec 2026): a start among them
test('Strøget is a start on today\'s map: in the walking street on Amagertorv, in no car lane, before the shops with rooms',async()=>{
 const {STREET_STARTS,squares}=await import('../src/copenhagen/landmarks.js'),{pickStart}=await import('../src/cities.js'),{expandMobility}=await import('../src/mobility-pack.js'),{prepareGraph,routePoint}=await import('../src/mobility.js');
 assert.deepEqual(STREET_STARTS.map(l=>[l.name,l.street,l.district,l.place]),[['Strøget','Amagertorv','Copenhagen',false]]);const l=STREET_STARTS[0];
 assert.equal(pickStart(STREET_STARTS,'stroget'),l,'?start=stroget');assert.deepEqual(squares(STREET_STARTS),[],'no second crowd round it');
 const M=expandMobility(JSON.parse(fs.readFileSync(new URL('../public/cities/copenhagen/mobility.json',import.meta.url),'utf8')));
 let lane=Infinity;for(const e of prepareGraph(M.roads).edges){if(!e.points.some(p=>Math.hypot(p[0]-l.x,p[1]-l.z)<120))continue;for(let s=0;s<=e.length;s+=.5){const p=routePoint(e,s,e.lane);lane=Math.min(lane,Math.hypot(p.x-l.x,p.z-l.z));}}
 assert.ok(lane>25,`no car lane within 25 m (${lane.toFixed(0)} m)`);
 // on the footway of the walking street, heading along it
 let best=null;for(const e of M.walks.edges){const P=e.points;for(let i=0;i+1<P.length;i++){const ax=P[i][0],az=P[i][1],dx=P[i+1][0]-ax,dz=P[i+1][1]-az,L=Math.hypot(dx,dz)||1,t=Math.max(0,Math.min(L,((l.x-ax)*dx+(l.z-az)*dz)/L)),d=Math.hypot(ax+dx/L*t-l.x,az+dz/L*t-l.z);if(!best||d<best.d)best={d,dir:[dx/L,dz/L]};}}
 assert.ok(best.d<1.5,`${best.d.toFixed(2)} m from the street's footway line`);const f=[-Math.sin(l.heading),-Math.cos(l.heading)];assert.ok(Math.abs(f[0]*best.dir[0]+f[1]*best.dir[1])>.97,'heading along the street');
 // the shops with rooms are on this stretch
 const shops=JSON.parse(fs.readFileSync(new URL('../public/cities/copenhagen/shops.json',import.meta.url),'utf8')),S=(shops.shops||shops).filter(s=>s.room&&Math.hypot((s.a[0]+s.b[0])/2-l.x,(s.a[1]+s.b[1])/2-l.z)<60);
 assert.ok(S.length>=4,`${S.length} shops with a room within 60 m`);
 const main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.match(main,/if\(city\.id==='copenhagen'\)data\.landmarks\.push\(\.\.\.STREET_STARTS\.map\(l=>\(\{\.\.\.l\}\)\)\);/);
});

// The 54th helper on ship 244: "the start place is on the zebra in a traffic lane and the queue stands a hand behind it", and a
// bus's inside in the car's camera. The car now starts behind the painted stop line; the place stays where the pack has it.
test('Kongens Nytorv: the car starts 14 m back in its lane, behind the stop line; the place itself has not moved',async()=>{
 const {START_SPOTS}=await import('../src/copenhagen/landmarks.js'),{expandMobility}=await import('../src/mobility-pack.js'),{prepareGraph,routePoint}=await import('../src/mobility.js'),{expandCity}=await import('../src/city-pack.js'),zlib=await import('node:zlib');
 assert.deepEqual(Object.keys(START_SPOTS),['Kongens Nytorv']);const spot=START_SPOTS['Kongens Nytorv'];
 const place=expandCity(JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/cities/copenhagen/city.pack',import.meta.url))))).landmarks.find(l=>l.name==='Kongens Nytorv');
 assert.ok(Math.hypot(place.x-599.32,place.z-32.63)<.05,'the pack\'s point, on the zebra');const back=Math.hypot(spot.x-place.x,spot.z-place.z);assert.ok(back>12&&back<16,`${back.toFixed(1)} m back`);assert.ok(spot.z>place.z,'south of it, the way the car came');
 const edges=prepareGraph(expandMobility(JSON.parse(fs.readFileSync(new URL('../public/cities/copenhagen/mobility.json',import.meta.url),'utf8'))).roads).edges.filter(e=>!e.crossing);
 let best=null;for(const e of edges){if(!e.points.some(p=>Math.hypot(p[0]-spot.x,p[1]-spot.z)<60))continue;for(let s=0;s<=e.length;s+=.25){const p=routePoint(e,s,e.lane),d=Math.hypot(p.x-spot.x,p.z-spot.z);if(!best||d<best.d)best={d,e,s,h:p.heading};}}
 assert.ok(best.d<.2,`on a lane's line (${best.d.toFixed(2)} m off)`);assert.ok(Math.abs(best.h-spot.heading)<.02,'heading along it');
 // the same lane runs on over the zebra to the old point: it is the lane into the square, and the signal is at its end
 const next=edges.find(e=>e.from===best.e.to&&e.points.some(p=>Math.hypot(p[0]-place.x,p[1]-place.z)<12));assert.ok(next,'the lane that leads on past the old point');assert.ok(best.e.length-best.s>8,`${(best.e.length-best.s).toFixed(1)} m of lane before the zebra's far side`);
 const main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(main,/startPoint=l;\{const at=city\?\.id==='copenhagen'&&START_SPOTS\[l\.name\]\|\|l;[^\n]{0,90}car=makeCar\(at\.x,at\.z,at\.heading\?\?\(l\.name==='Senate Square'\?0:-Math\.PI\/2\+\.17\)\);\}/,'today\'s map only; every other start as before');
 assert.doesNotMatch(main,/START_SPOTS\[[^\]]*\]\.x=|landmarks\.find\([^)]*Kongens Nytorv[^)]*\)\.x=/,'the landmark is not moved: the square\'s people, the tree and the races keep their place');
});
