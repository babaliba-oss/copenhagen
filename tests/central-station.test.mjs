// The Central Station's north front (docs/places/hovedbanegaarden.md), round 55: the middle pavilion's half-round window and the
// forecourt's kiosk (src/copenhagen/central-station.js). The fronts' floors and windows are in tests/house-colours.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {STATION,createCentralStation} from '../src/copenhagen/central-station.js';

const root='public/cities/copenhagen',S=STATION,here=[{id:S.id}];
const mesh=(k,n)=>{const m=k.group.children.find(c=>c.name==='Central Station '+n);assert.ok(m,n);const P=m.geometry.attributes.position;for(let i=0;i<P.count;i++)assert.ok(Number.isFinite(P.getX(i))&&Number.isFinite(P.getY(i))&&Number.isFinite(P.getZ(i)),n+' has no broken corner');m.geometry.computeBoundingBox();return m;};

test('the middle pavilion: one large half-round window in a stone arch on a plate of the house\'s brick, a dark band under it',()=>{
 assert.equal(createCentralStation([{id:'osm-way-1'}],()=>1),null,'only where the station stands');
 const k=createCentralStation(here,()=>1),V=S.pavilion,L=V.lunette,[ux,uz]=V.along,[nx,nz]=V.out;assert.equal(k.group.name,'Central Station');assert.equal(k.count.windows,1);
 assert.ok(Math.abs(Math.hypot(ux,uz)-1)<.01&&Math.abs(Math.hypot(nx,nz)-1)<.01&&Math.abs(ux*nx+uz*nz)<.01,'along the wall and square out of it');
 // the wall is the model's: inside the station's part, facing the forecourt and the cutting
 const ix=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),part=ix.tiles.flatMap(t=>t.parts).find(p=>p.id==='kk-'+S.id),[x0,z0,x1,z1]=part.bbox;assert.equal(part.name,'Københavns Hovedbanegård');assert.equal(part.abs,1,'its heights are the world\'s');
 assert.ok(V.at[0]>x0&&V.at[0]<x1&&V.at[1]>z0&&V.at[1]<z1);const cut=JSON.parse(fs.readFileSync(`${root}/cuttings.json`,'utf8')).cuttings[0].ring,mid=cut.reduce((s,q)=>[s[0]+q[0]/cut.length,s[1]+q[1]/cut.length],[0,0]);
 assert.ok((mid[0]-V.at[0])*nx+(mid[1]-V.at[1])*nz>20,'it looks out over the forecourt toward the cutting');
 const H=JSON.parse(fs.readFileSync(`${root}/house-colours.json`,'utf8')).houses['kk-'+S.id];assert.equal(V.wall,H.wall,'the plate is the house\'s own brick');const brick=mesh(k,'brick');assert.equal(typeof brick.material.onBeforeCompile,'function','with the walls\' grain');
 const side=(m,i)=>{const P=m.geometry.attributes.position;return [(P.getX(i)-V.at[0])*ux+(P.getZ(i)-V.at[1])*uz,P.getY(i),(P.getX(i)-V.at[0])*nx+(P.getZ(i)-V.at[1])*nz];};
 {const P=brick.geometry.attributes.position;let far=0;for(let i=0;i<P.count;i++){const [s,y,o]=side(brick,i);assert.ok(Math.abs(s)<=V.half+.01&&y>=V.y[0]-.01&&y<=V.y[1]+.01&&o>=-.01&&o<=V.proud+.01);far=Math.max(far,o);}assert.ok(Math.abs(far-V.proud)<1e-3);}
 assert.ok(V.proud>.2&&V.proud<.33,'over the guessed windows\' sills (0.2 m), inside the corner turrets (0.33 m out)');assert.ok(V.y[1]-V.y[0]>8&&V.y[0]>8,'the wall over the porch');
 const glass=mesh(k,'glass'),stone=mesh(k,'stone'),bars=mesh(k,'bar'),display=mesh(k,'display');let top=0,wide=0;{const P=glass.geometry.attributes.position;for(let i=0;i<P.count;i++){const [s,y,o]=side(glass,i);top=Math.max(top,y);wide=Math.max(wide,Math.abs(s));assert.ok(o>V.proud&&y>=L.spring-L.foot-.01);assert.ok(y<=L.spring+.01||Math.hypot(s,y-L.spring)<=L.r+.01,'half-round');}}
 assert.ok(Math.abs(top-(L.spring+L.r))<.01&&Math.abs(wide-L.r)<.01&&L.r>4&&L.spring+L.r+L.ring<V.y[1]-.5&&L.r+L.ring<V.half-2,'a window '+(2*L.r)+' m wide, under the eaves, with wall either side');
 assert.ok(L.bars>=6&&bars.geometry.attributes.position.count>=(L.bars-1)*6+6,'upright bars and a transom');assert.ok(display.material.isMeshBasicMaterial);
 {const P=display.geometry.attributes.position;for(let i=0;i<P.count;i++){const [s,y]=side(display,i);assert.ok(Math.abs(s)<=V.display.half+.01&&y>=V.display.y[0]-.01&&y<=V.display.y[1]+.01);}assert.ok(V.display.y[1]<L.spring-L.foot-.3&&V.display.y[0]>V.y[0]+.5,'between the porch\'s roof and the window\'s sill');}
 assert.ok(stone.geometry.attributes.position.count>60);const src=fs.readFileSync('src/copenhagen/central-station.js','utf8');assert.doesNotMatch(src,/CanvasTexture|fillText|TextGeometry/,'no lettering on the band or the kiosk');
});

test('the kiosk on the forecourt\'s island: small, dark green, solid, on paving and clear of the lamps',async()=>{
 const k=createCentralStation(here,()=>1),K=S.kiosk,o=k.obstacles.find(q=>q.id==='central-station-kiosk');assert.equal(k.count.kiosks,1);assert.ok(o&&o.height===K.size[2]&&o.rings[0].length===4);
 const body=mesh(k,'kiosk').geometry.boundingBox,roof=mesh(k,'roof').geometry.boundingBox;mesh(k,'panel');assert.ok(Math.abs(body.max.y-(1-.05+K.size[2]))<.01&&body.min.y<1,'standing in the ground, '+K.size[2]+' m high');assert.ok(roof.max.y>body.max.y&&roof.max.x>body.max.x,'a roof with eaves');
 assert.ok(K.size[0]<=3&&K.size[1]<=3&&K.size[2]<3,'a small box');const [r,g,b]=[1,3,5].map(i=>parseInt(S.colour.kiosk.slice(i,i+2),16));assert.ok(g>r&&g>=b,'green');
 // the ground under all four corners is paving, and no mapped lamp, bin or sign stands in it
 const zlib=await import('node:zlib'),{groundReader}=await import('../scripts/ground-paint.mjs'),{classAt}=await import('../scripts/kerb-level.mjs'),cache=new Map(),get=key=>{if(!cache.has(key)){const f=`${root}/surfaces/${key}.bin.pack`;cache.set(key,fs.existsSync(f)?(()=>{const b=zlib.gunzipSync(fs.readFileSync(f));return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));})():null);}return cache.get(key);},G=groundReader(get);
 for(const [x,z] of [...o.rings[0],K.at])assert.match(String(classAt((a,b)=>G.at(a,b),x,z)),/^P/i,'paving at '+x.toFixed(1)+', '+z.toFixed(1));
 const furn=JSON.parse(fs.readFileSync(`${root}/furniture.json`,'utf8')),items=furn.items||furn;let near=1e9;for(const it of items){const x=it.x??it[1],z=it.z??it[2];if(!Number.isFinite(x)||Math.abs(x-K.at[0])>6||Math.abs(z-K.at[1])>6)continue;const [bx0,bz0,bx1,bz1]=o.bbox;near=Math.min(near,Math.hypot(Math.max(bx0-x,0,x-bx1),Math.max(bz0-z,0,z-bz1)));}
 assert.ok(near>.3,'the nearest mapped piece stands '+near.toFixed(2)+' m off its box');
 const main=fs.readFileSync('src/main.js','utf8');assert.match(main,/const cs=createCentralStation\(data\.buildings,groundAt\);if\(cs\)\{cityModel\.add\(cs\.group\);addSolids\(cs\.obstacles\);\}/);
});
