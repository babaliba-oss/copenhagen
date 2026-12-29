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
 assert.equal(PICTURE.bays,4);assert.deepEqual([...PAINTED].sort(),['bar','books','burger','cafe','cafe:bakery','clothes','clothes:dresses','clothes:folded','clothes:men','clothes:shoes','coffee','gadgets','gadgets:bikes','gadgets:counter','gadgets:glasses','gadgets:home','gadgets:jewels','gadgets:leather','gadgets:soap','gadgets:souvenirs','grocer','juice','market','market:chemist','tea','tea:counter','tea:kebab']);
 await withDocument(()=>{for(const key of PAINTED){assert.equal(paintDisplay(canvas(2048,512),key),true,key+' display');assert.equal(paintWall(canvas(1024,512),key),true,key+' wall');}
  assert.equal(paintDisplay(canvas(2048,512),'gate'),false,'a gate or a house door is no shop: nothing painted');assert.equal(paintWall(canvas(1024,512),'door'),false);
  assert.equal(paintBoards(canvas(512,512)),true);assert.equal(paintPlaster(canvas(512,256),'#e0d9c8'),true);assert.equal(paintCounter(canvas(768,256),'#8a6a48'),true);});
 // every front that is a shop has a painted display and wall (round 73: the food shops, the bars, the bookshop, the bicycle shop and the rest; before, 54 of 93)
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/shops.json','utf8')),key=s=>s.show?s.kind+':'+s.show:s.kind,n=file.shops.filter(s=>PAINTED.includes(key(s))).length;
 assert.ok(n>=85,n+' of '+file.shops.length+' fronts');for(const s of file.shops)if(s.kind!=='gate'&&s.kind!=='door')assert.ok(PAINTED.includes(key(s)),s.name+' ('+key(s)+')');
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
test('shop windows are painted, not photographed: the photograph test of 29 Dec is out again',()=>{
 // Daniel, after seeing both side by side: "kjolen I prefer painted", "Bla denim I prefer painted too", "so maybe painted is the way?"
 const src=fs.readFileSync('src/copenhagen/shops.js','utf8');assert.ok(!/photos=1|PHOTO_STRIPS|photosOn/.test(src));
 assert.deepEqual(fs.readdirSync('public/materials').filter(f=>f.startsWith('shop-')),[]);assert.ok(!fs.existsSync('scripts/shop-photos.py'));
 assert.match(fs.readFileSync('docs/COPENHAGEN.md','utf8'),/Photographs in shop windows: tried and dropped/);
});
test('a homeware shop\'s goods stand in the room as bodies, on real boards: round, lit from the door side, inside the room',async()=>{
 // "Just bolig & form looks weird and blocky" (Daniel, 29 Dec 2026): seen from the side, a wall picture smeared its painted vases along the wall
 const {createShops,SHOP}=await import('../src/copenhagen/shops.js'),{SHELF,TURNED}=await import('../src/copenhagen/shop-pictures.js');
 assert.equal(SHELF.room,SHOP.walkIn.h,'the painted shadows are laid for the room\'s own height');assert.ok(SHELF.at.every((y,i,a)=>y>1.2&&y<SHELF.room-.5&&(!i||y-a[i-1]>.4)),'boards a walker can see between');
 for(const [k,p] of Object.entries(TURNED)){assert.ok(p.length>=3,k);assert.equal(p[0][1],0);assert.equal(p.at(-1)[1],1);assert.ok(p.every(([u,v],i)=>u>0&&u<=.5&&(!i||v>p[i-1][1])),k+' from its mouth down to its foot');}
 const room={t0:2.4,t1:7.6,depth:4,door:5},base={a:[3,0],b:[13,0],out:[0,-1],door:.5,y:1,top:4.38,room},home=createShops({shops:[{...base,name:'A',kind:'gadgets',show:'home'}],arcades:[]},()=>1),clothes=createShops({shops:[{...base,name:'B',kind:'clothes',show:'men'}],arcades:[]},()=>1);
 const g=home.group.children.filter(m=>m.name==='Shop goods');assert.equal(g.length,1,'every turned thing in one mesh');assert.equal(clothes.group.children.some(m=>m.name==='Shop goods'),false,'a clothes shop has none');
 const P=g[0].geometry.getAttribute('position'),C=g[0].geometry.getAttribute('color');assert.equal(C.count,P.count);assert.equal(g[0].material.vertexColors,true);assert.equal(g[0].material.customProgramCacheKey(),'room-no-occlusion','a room\'s surface: unlit, no ambient occlusion');
 assert.ok(P.count/3>5000&&P.count/3<18000,P.count/3+' triangles in one room');
 // inside the room's box (x 5.4 to 10.6, z 0 to 4 behind the front), over the counter's height on the back wall, under the ceiling
 let lo=9,hi=-9,bright=0,dark=0;for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i);assert.ok(x>5.4&&x<10.6&&z>0&&z<4.01,`a thing outside the room: ${x.toFixed(2)},${z.toFixed(2)}`);lo=Math.min(lo,y);hi=Math.max(hi,y);const v=C.getX(i)+C.getY(i)+C.getZ(i);if(v>.9)bright++;if(v<.2)dark++;}
 assert.ok(lo>=1+.88&&hi<1+SHELF.room-.2,`from the low drawers' top to under the ceiling: ${lo.toFixed(2)} to ${hi.toFixed(2)}`);assert.ok(bright>100&&dark>100,'lit sides and shaded ones: '+bright+' light corners, '+dark+' dark');
 // the boards they stand on are there, and the wall picture behind them has no painted goods of its own
 const src=fs.readFileSync('src/copenhagen/shop-pictures.js','utf8'),wall=src.slice(src.indexOf("WALLS['gadgets:home']=")).split('\n')[0];assert.ok(!/turned\(|bowl\(|shelf\(/.test(wall),'the wall alone: shadows, drawers, lamps');assert.match(wall,/SHELF\.at/);
 assert.match(fs.readFileSync('src/copenhagen/shops.js','utf8'),/box\('room:'\+W\.shelf,b0,b1,-D\+\.035,-D\+\.26,y-\.03,y\)/,'the boards stand before the wall\'s picture, not in its plane');
});

test('what a shop has once is on its back wall alone; no near-black goods on the homeware shelves', () => {
 // the helper on ship 240 (29 Dec 2026): a small kebab bar with three spits and the same red menu strip round every wall; on BOLIG & FORM's shelves one thing in eight a black silhouette
 const src=fs.readFileSync('src/copenhagen/shops.js','utf8'),m=src.match(/const ONE_WALL=\/(.+?)\/;/);assert.ok(m,'the rule');const one=new RegExp(m[1]);
 for(const k of ['tea:kebab','cafe','coffee','tea','burger','bar','juice','gadgets:counter','tea:counter'])assert.ok(one.test(k),k+': the back wall only');
 for(const k of ['books','clothes','clothes:men','cafe:bakery','market','market:chemist','grocer','gadgets','gadgets:home','gadgets:leather','gadgets:souvenirs'])assert.ok(!one.test(k),k+': shelves or rails run round the room');
 assert.match(src,/const single=ONE_WALL\.test\(shown\);/);assert.match(src,/if\(!single\)pictures\.push\(\{wall:shown,u:wallOf\(D,H\)/);
 const cols=src.match(/colours:\[([^\]]+)\]\}\};/);assert.ok(cols);const list=cols[1].split(',').map(c=>c.replace(/'/g,''));assert.equal(list.length,9);
 for(const c of list){const n=parseInt(c.slice(1),16),lum=(.2126*(n>>16&255)+.7152*(n>>8&255)+.0722*(n&255))/255;assert.ok(lum>.3,`${c}: reads as a colour on a shelf, not as a hole (${lum.toFixed(2)})`);}
});
