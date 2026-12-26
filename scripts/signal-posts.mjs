#!/usr/bin/env node
// Where a traffic signal's post stands, by rule: one for each way into a signalled junction, on the paving beside
// its stop (public/cities/<city>/signal-posts.json; src/street-life.js builds them: the cars' head and, under it,
// a small head for the cycle track).
//
// Why: Copenhagen's signal heads came from street photographs (furniture.json: 2,821 traffic lights, 1,525 walk
// signals). One real post seen in several photos stood as two to four posts, a walk signal beside each, and none
// belonged to a lane. Daniel, 25 Dec 2026, at Nørreport's metro island (four posts within three metres): "review
// traffic lights there and in general... they are too many and dont make sense. we should have one for bikes one for
// cars". The game's own rule (road-safety.js signalAnchor) looks for a mapped footway polygon beside the lane and
// finds none at more than half of the ways in: the pack's footways do not follow every street. The ground tiles do
// (the city's surface map), so the place is read off them here.
//
//   node scripts/signal-posts.mjs copenhagen            # dry run: counts
//   node scripts/signal-posts.mjs copenhagen --write    # after the ground steps (the tiles) and traffic-rules.py (the signals)
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {groundReader} from './ground-paint.mjs';

// back: how far before its stop the post stands (tried in turn); out: the sideways search from the lane's middle;
// deep: paving this far on, so that the post is not on a sliver; in: the post's place past the paving's edge;
// bucket: ways in whose headings fall in one bucket of this many radians share a post (two lanes of one street).
// track, kerb: where the ground tells nothing (no carriageway in the tiles, no road polygon), the post stands this far past the middle of the cycle
// track beside the street, or past the carriageway's edge (mobility.json bikeLine, bikeKerb); more: how much further it may go to get off a road.
export const POST={back:[1,3,5.5],out:[1.5,16,.25],deep:.6,in:.45,bucket:1.6,clear:.35,track:1.8,kerb:.7,more:[4,.5]};

// The place for one way in. edge: a road edge that stops at the signal; point(edge,s,offset) -> {x,z,heading};
// kind(x,z) -> 'paving' | 'road' | 'track' | ... | null; blocked(x,z): a house or water. -> {x,z,heading,side} | null
export function postPlace(edge,opts){const {point,kind,blocked=()=>false,stop=edge.stopGap||4}=opts;
 for(const back of POST.back){const s=Math.max(0,edge.length-stop-back);
  for(const side of [1,-1]){let left=false; // the right-hand side first, then the other (a median or an island)
   for(let o=POST.out[0];o<=POST.out[1];o+=POST.out[2]){const p=point(edge,s,side*o),k=kind(p.x,p.z);if(k!=='paving'){if(k==='road'||k==='track'||k==='stone')left=true;continue;}
    if(!left)break; // paving before any carriageway: the lane's middle is not in the road here
    const q=point(edge,s,side*(o+POST.deep));if(kind(q.x,q.z)!=='paving')continue;const at=point(edge,s,side*(o+POST.in));
    if(blocked(at.x,at.z)||[[POST.clear,0],[-POST.clear,0],[0,POST.clear],[0,-POST.clear]].some(([dx,dz])=>blocked(at.x+dx,at.z+dz)))break;
    return {x:+at.x.toFixed(2),z:+at.z.toFixed(2),heading:+at.heading.toFixed(3),side};}}}
 // the ground tells nothing here: beside the street as the graph has it
 const o0=opts.beside?.(edge);if(o0==null)return null;const s=Math.max(0,edge.length-stop-POST.back[0]);
 for(let o=o0;o<=o0+POST.more[0];o+=POST.more[1]){const at=point(edge,s,o),k=kind(at.x,at.z);if(k==='road'||k==='track'||k==='stone'||blocked(at.x,at.z))continue;return {x:+at.x.toFixed(2),z:+at.z.toFixed(2),heading:+at.heading.toFixed(3),side:1,beside:true};}
 return null;
}
// All the posts of a road graph. -> {posts:[[x,z,heading,signal]], ways, none}
export function signalPosts(edges,opts){const used=new Set(),tried=new Set(),posts=[];
 for(const e of edges){if(!(e.signal>=0)||e.length<4)continue;const key=e.signal+':'+Math.round(opts.point(e,Math.max(0,e.length-3),e.lane).heading/POST.bucket);tried.add(key);if(used.has(key))continue;
  const p=postPlace(e,opts);if(!p)continue;used.add(key);posts.push([p.x,p.z,p.heading,e.signal]);}
 return {posts,ways:tried.size,none:tried.size-used.size};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const city=process.argv.slice(2).find(a=>!a.startsWith('--'))||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`;
 const H=await import('./traffic-harness.mjs'),{Mobility,routePoint}=await import('../src/mobility.js'),{signalAnchor}=await import('../src/road-safety.js');
 const c=H.loadCity(city),m=new Mobility(structuredClone(c.mobility),c.world,{cars:0,people:0});
 const dir=`${root}/surfaces`,cache=new Map(),load=k=>{if(!cache.has(k)){const f=`${dir}/${k}.bin.pack`;let a=null;if(fs.existsSync(f)){const b=zlib.gunzipSync(fs.readFileSync(f));a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);}return cache.get(k);};
 // The ground at a point: what the tiles have there; where they have nothing (the carriageway is not in every tile, and the tiles end at the
 // city's border), the mapped road polygon is carriageway and anything else is paving, as the game draws unmapped ground. Not in a house or in water.
 const {pointInPolygon}=await import('../src/geo.js'),wet=(x,z)=>(c.world.water||[]).some(w=>w.rings&&(!w.bbox||x>=w.bbox[0]&&x<=w.bbox[2]&&z>=w.bbox[1]&&z<=w.bbox[3])&&pointInPolygon(x,z,w.rings));
 const at=groundReader(load).at,kind=(x,z)=>at(x,z)?.[0]??(c.world.roads.at(x,z)?'road':'paving'),gone=new Set(fs.existsSync(`${root}/stations.json`)?JSON.parse(fs.readFileSync(`${root}/stations.json`,'utf8')).gone||[]:[]),blocked=(x,z)=>{const b=c.world.buildings.at(x,z);return !!b&&!gone.has(b.id)||wet(x,z);}; // gone: a station's mapped parts under the ground are no houses (stations.json; the game leaves them out of its walls, the harness's world does not). One lies across Nørregade's mouth at Nørreport, 12 m high in the pack: with the paving beside it turned to carriageway, the post for that way in went to the island 16 m away on the other side (26 Dec 2026)
 const last=v=>Array.isArray(v)?v[v.length-1]:v,beside=e=>e.bikeLine!=null?last(e.bikeLine)/10+POST.track:e.bikeKerb!=null?last(e.bikeKerb)/10+.9+POST.kerb:(e.lane||0)+1.6+POST.kerb+.3;
 const r=signalPosts(m.roads.edges,{point:(e,s,o)=>routePoint(e,s,o),kind,blocked,beside});
 let old=0;{const used=new Set();for(const e of m.roads.edges){if(e.signal<0||e.length<4)continue;const key=e.signal+':'+Math.round(routePoint(e,e.length-3).heading/POST.bucket);if(used.has(key))continue;if(signalAnchor(e,c.world)){used.add(key);old++;}}}
 const junctions=new Set(m.roads.edges.filter(e=>e.signal>=0).map(e=>e.signal)),served=new Set(r.posts.map(p=>p[3]));
 console.log(`${city}: ${r.ways} ways into ${junctions.size} signalled junctions; ${r.posts.length} posts on the paving beside the stop (the footway-polygon rule finds ${old}); ${r.none} ways in with no place for one; ${junctions.size-served.size} junctions with no post at all`);
 if(WRITE){const out={source:'scripts/signal-posts.mjs: one post for each way into a signalled junction, on the paving beside its stop, read off the ground tiles',posts:r.posts};fs.writeFileSync(`${root}/signal-posts.json`,JSON.stringify(out));console.log('written',`${root}/signal-posts.json`,fs.statSync(`${root}/signal-posts.json`).size,'bytes');}
}
