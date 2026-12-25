#!/usr/bin/env node
// An aerial photograph of one place from GeoDanmark's spring orthophotos (Datafordeleren's WMS), to look a place up:
// where the towers on a square stand, how a plaza is paved, where the bicycle stands are. The game takes nothing from
// the picture itself; what is read off it (a place, an outline) goes into the data with the source named.
//
// Needs an API key of the modernised Datafordeler in the environment (DATAFORDELER_API_KEY). It is read from there and
// nowhere else, sent as the `apikey` parameter, and never printed: every line this script writes has the key cut out.
// Run by .github/workflows/ortho-photo.yml (started by hand), which hands the picture back as a file.
//
//   DATAFORDELER_API_KEY=... node scripts/ortho-photo.mjs copenhagen -250 -390 170 ortho.jpg [pixels a metre, 8]
//
// Beside the picture it writes <out>.json: the picture's box in EPSG:25832 and its size, and the city's own projection,
// so a pixel can be turned back into the game's metres (the game's grid is turned about 3 degrees from UTM's here).
import fs from 'node:fs';import zlib from 'node:zlib';
const KEY=process.env.DATAFORDELER_API_KEY||'',[city='copenhagen',X,Z,HALF='150',out='ortho.jpg',PPM='8']=process.argv.slice(2);
const say=(...a)=>console.log(...a.map(v=>String(v).split(KEY||'\u0000').join('***')));
if(!KEY){say('No DATAFORDELER_API_KEY in the environment (the repository secret is missing or empty).');process.exit(2);}
const x=+X,z=+Z,half=+HALF,ppm=+PPM;
if(!/^[a-z0-9-]+$/.test(city)||![x,z,half,ppm].every(Number.isFinite)||half<10||half>400||ppm<1||ppm>10){say('Usage: ortho-photo.mjs <city> <x> <z> <half 10..400 m> <out.jpg> [pixels a metre 1..10]');process.exit(2);}
const UTM='+proj=utm +zone=32 +ellps=GRS80 +units=m +no_defs',BASE='https://wms.datafordeler.dk/GeoDanmarkOrto/orto_foraar/1.0.0/WMS';
try{
 const {default:proj4}=await import('proj4');const {expandCity}=await import('../src/city-pack.js');
 let b=fs.readFileSync(`public/cities/${city}/city.pack`);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const projection=expandCity(JSON.parse(b)).projection;
 // the game's x is east and z is south of the city's origin
 const corners=[[x-half,z-half],[x+half,z-half],[x+half,z+half],[x-half,z+half]].map(([px,pz])=>proj4(projection,UTM,[px,-pz])),es=corners.map(c=>c[0]),ns=corners.map(c=>c[1]);
 const box=[Math.min(...es),Math.min(...ns),Math.max(...es),Math.max(...ns)].map(v=>Math.round(v*10)/10),w=Math.min(4000,Math.round((box[2]-box[0])*ppm)),h=Math.min(4000,Math.round((box[3]-box[1])*ppm));
 const ask=async q=>{const r=await fetch(BASE+'?apikey='+encodeURIComponent(KEY)+'&'+q);return {r,type:r.headers.get('content-type')||''};};
 // the layer's name, from the service itself
 let layer='orto_foraar';{const {r}=await ask('SERVICE=WMS&REQUEST=GetCapabilities&VERSION=1.3.0'),t=await r.text();if(!r.ok)throw new Error(`the service answered ${r.status} to GetCapabilities: ${t.slice(0,400)}`);
  const names=[...t.matchAll(/<Layer[^>]*>\s*<Name>([^<]+)<\/Name>/g)].map(m=>m[1]);say('Layers:',names.slice(0,12).join(', ')||'none found');if(names.length&&!names.includes(layer))layer=names.find(n=>/orto/i.test(n))||names[0];}
 const {r,type}=await ask(`SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=${encodeURIComponent(layer)}&STYLES=&CRS=EPSG:25832&BBOX=${box.join(',')}&WIDTH=${w}&HEIGHT=${h}&FORMAT=image/jpeg`);
 if(!r.ok||!/image\//.test(type))throw new Error(`the service answered ${r.status} (${type}) to GetMap: ${(await r.text()).slice(0,500)}`);
 const img=Buffer.from(await r.arrayBuffer());fs.writeFileSync(out,img);
 fs.writeFileSync(out+'.json',JSON.stringify({source:'GeoDanmark Ortofoto (forår), Datafordeleren',layer,city,centre:[x,z],half,box,crs:'EPSG:25832',width:w,height:h,projection,fetched:new Date().toISOString()}));
 say(`${layer}: ${w} x ${h} px of ${box.join(', ')} (EPSG:25832), ${img.length} bytes, written ${out}`);
}catch(e){say('Failed:',e.message);process.exit(1);}
