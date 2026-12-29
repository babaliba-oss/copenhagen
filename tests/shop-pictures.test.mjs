import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// "they looks like the utmost shit.. even if it's just an image, like to look more real.. why are you going only for the
// roblox cheap ass boxy look?" (Daniel, 29 Dec 2026, of KAPPEN's window and room: flat silhouettes on a white ground, one
// picture stretched over the whole front, a brown box for a counter). The windows of clothes, homeware, jewellers' and
// electronics shops are painted displays now, a bay a pane, and a room has boards, plaster and a panelled counter.

// A canvas that takes every call: the painters run here as they do in a browser, so a slip in one of them fails a test and
// not the first visit to a shop. What they draw is looked at in pictures (gtc-tools/paintshot.mjs), not here.
const context=()=>new Proxy({},{get:(t,k)=>k in t?t[k]:k==='createImageData'?(w,h)=>({data:new Uint8ClampedArray(w*h*4)}):()=>({addColorStop(){}}),set:(t,k,v)=>{t[k]=v;return true;}});
const canvas=(width=0,height=0)=>{let c=null;return {width,height,getContext:()=>c||(c=context())};};
const withDocument=async run=>{const had=Object.getOwnPropertyDescriptor(globalThis,'document');globalThis.document={createElement:()=>canvas()};try{return await run();}finally{if(had)Object.defineProperty(globalThis,'document',had);else delete globalThis.document;}};

test('every painted shop picture can be painted: a display of four bays and a wall, by kind',async()=>{
 const {PICTURE,PAINTED,paintDisplay,paintWall,paintBoards,paintPlaster,paintCounter}=await import('../src/copenhagen/shop-pictures.js');
 assert.equal(PICTURE.bays,4);assert.deepEqual([...PAINTED].sort(),['clothes','clothes:dresses','clothes:folded','clothes:men','clothes:shoes','gadgets','gadgets:home','gadgets:jewels']);
 await withDocument(()=>{for(const key of PAINTED){assert.equal(paintDisplay(canvas(2048,512),key),true,key+' display');assert.equal(paintWall(canvas(1024,512),key),true,key+' wall');}
  assert.equal(paintDisplay(canvas(2048,512),'cafe'),false,'a kind not painted here keeps the picture shops.js draws');assert.equal(paintWall(canvas(1024,512),'bar'),false);
  assert.equal(paintBoards(canvas(512,512)),true);assert.equal(paintPlaster(canvas(512,256),'#e0d9c8'),true);assert.equal(paintCounter(canvas(768,256),'#8a6a48'),true);});
 // every shop whose windows show clothes, homeware, jewels or electronics has a painted display
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/shops.json','utf8')),key=s=>s.show?s.kind+':'+s.show:s.kind,n=file.shops.filter(s=>PAINTED.includes(key(s))).length;
 assert.ok(n>=50,n+' of '+file.shops.length+' fronts');for(const s of file.shops)if(s.kind==='clothes')assert.ok(PAINTED.includes(key(s)),s.name);
 const src=fs.readFileSync('src/copenhagen/shop-pictures.js','utf8');assert.ok(!/https?:|\.jpg|\.png|\.webp/.test(src),'painted in code: no picture file, no address');
});

test('a pane shows one bay of the display, never squeezed; a wall the middle of its picture',async()=>{
 const {bayOf,wallOf,SHOP,createShops}=await import('../src/copenhagen/shops.js'),{PICTURE}=await import('../src/copenhagen/shop-pictures.js'),B=PICTURE.bays,h=SHOP.head-SHOP.sill;
 for(const [b,w] of [[0,h],[1,2.6],[2,1.3],[7,1.8],[-1,2.1]]){const [u0,u1]=bayOf(b,w,h),k=((b%B)+B)%B;assert.ok(u0>=k/B-1e-9&&u1<=(k+1)/B+1e-9,'inside its own bay: '+[u0,u1]);assert.ok(Math.abs((u0+u1)/2-(k+.5)/B)<1e-9,'its middle');
  const shown=(u1-u0)*B*h;assert.ok(w>=h?Math.abs(shown-h)<1e-9:Math.abs(shown-w)<1e-9,'a pane narrower than it is high shows as much of the bay as it is wide: '+shown.toFixed(2)+' m of picture on '+w+' m of glass');}
 assert.ok(SHOP.paneMost/h<1.3,'the widest pane stretches its bay by less than a third');
 assert.deepEqual(wallOf(2*3.05,3.05),[0,1]);{const [a,b]=wallOf(5.2,3.05);assert.ok(a>0&&b<1&&Math.abs(a+b-1)<1e-9&&Math.abs((b-a)-5.2/6.1)<1e-9);}
 // a front of a painted kind: its panes are no wider than SHOP.paneMost, each with a bay; the room's back wall is a wall picture
 const src=fs.readFileSync('src/copenhagen/shops.js','utf8');assert.match(src,/m=Math\.max\(1,bays\?Math\.ceil\(span\/L\.paneMost\):Math\.round\(span\/L\.pane\)\)/);assert.match(src,/u:bays\?bayOf\(bay\+\+,p1-p0,L\.head-L\.sill\):\[i\/m,\(i\+1\)\/m\]/);assert.match(src,/PAINTED\.includes\(shown\)\?\{wall:shown,u:wallOf\(R\.t1-R\.t0,H\)\}:\{room:shown,u:\[0,1\]\}/);
 // the room: boards, plaster on three walls, a panelled counter front, a till, lamps in the ceiling; flat colours where no canvas is to be had (here)
 const s={name:'A',kind:'clothes',show:'men',a:[3,0],b:[13,0],out:[0,-1],door:.5,y:1,top:4.38,room:{t0:2.4,t1:7.6,depth:4,door:5}},sh=createShops({shops:[s],arcades:[]},()=>1),rooms=sh.group.children.filter(m=>m.name==='Shop room');
 const withUv=rooms.filter(m=>m.geometry.getAttribute('uv'));assert.equal(withUv.length,4,'boards, the side walls\' plaster, the front wall\'s, the counter\'s front');for(const m of withUv){assert.equal(m.material.map,null);assert.equal(m.material.customProgramCacheKey(),'room-no-occlusion','no ambient occlusion on them either');}
 assert.match(src,/tquad\('boards',fy\(ta,oa\),fy\(tb,oa\),fy\(tb,ob\),fy\(ta,ob\),\[oa\/2,ta\/2\]/,'boards running in from the door, 2 m of picture repeated');assert.ok(sh.group.children.some(m=>m.name==='Shop lamp'),'lamps in the ceiling');
});
test('photographs in shop windows are a test behind ?photos=1: three strips of CC0 photographs, their sources written down',async()=>{
 // Daniel, 29 Dec 2026: "can we test a few with copyright free images?" The painted bays stay what everyone sees
 const {PHOTO_STRIPS,photosOn,room}=await import('../src/copenhagen/shops.js'),{PAINTED,PICTURE}=await import('../src/copenhagen/shop-pictures.js');
 assert.equal(photosOn(''),false);assert.equal(photosOn('?city=copenhagen'),false);assert.equal(photosOn('?photos=0'),false);assert.equal(photosOn('?city=copenhagen&photos=1'),true);
 assert.deepEqual(Object.keys(PHOTO_STRIPS).sort(),['clothes:dresses','clothes:folded','gadgets:home']);for(const k of Object.keys(PHOTO_STRIPS))assert.ok(PAINTED.includes(k),k+' has painted bays to fall back on');
 assert.equal(room('clothes:dresses'),null,'without a page nothing is made and nothing is fetched');
 // a strip: a JPEG of four square bays, small enough to fetch on a phone
 const size=b=>{for(let i=2;i<b.length;){if(b[i]!==0xff)throw new Error('not a JPEG');const m=b[i+1],n=b.readUInt16BE(i+2);if(m>=0xc0&&m<=0xc3)return [b.readUInt16BE(i+7),b.readUInt16BE(i+5)];i+=2+n;}};
 for(const f of Object.values(PHOTO_STRIPS)){const b=fs.readFileSync('public/materials/'+f);assert.ok(b[0]===0xff&&b[1]===0xd8,f);const [w,h]=size(b);assert.equal(w,h*PICTURE.bays,f+': '+PICTURE.bays+' square bays');assert.equal(h,PICTURE.unit);assert.ok(b.length<400e3,f+' is '+b.length+' bytes');}
 // where they are from and their licence stand with the code and with the script that makes them
 const src=fs.readFileSync('src/copenhagen/shops.js','utf8'),py=fs.readFileSync('scripts/shop-photos.py','utf8'),doc=fs.readFileSync('docs/COPENHAGEN.md','utf8');
 assert.ok(/wordpress\.org\/photos/.test(src)&&/CC0/.test(src)&&/photos=1/.test(src));assert.ok(/CC0/.test(py));
 const pages=py.match(/wordpress\.org\/photos\/photo\/[0-9a-f]+\//g)||[];assert.equal(new Set(pages).size,6,'six photographs, each with its page');for(const p of new Set(pages))assert.ok(doc.includes(p),p+' is in docs/COPENHAGEN.md');
 for(const f of ['dress-window.jpg','clothes-rack.jpg','folded-shirts.jpg','white-vases.jpg','ribbed-vases.jpg','pots-on-shelf.jpg'])assert.ok(py.includes("'"+f+"'")&&py.includes(f+'  '),f+' is used and listed');
 for(const f of Object.values(PHOTO_STRIPS))assert.ok(py.includes("'"+f+"'"),'the script writes '+f);
});
