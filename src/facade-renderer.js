import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {storeyBands,storeyStyle,SMALL_FRONT} from './facade-data.js';
import {signCell,SHOP_NAMES} from './shop-sign-layout.js';

// Data-driven street fronts for buildings described in a city's facades.json (src/facade-data.js).
// Works on the measured or extruded wall faces found by analyseBuilding(): every element sits in
// a face's own frame (outward normal n, offset d = n·p, abscissa s = x·nz − z·nx, height y) and is
// kept on real wall. Output is two merged, vertex-coloured batches per building (glass, relief),
// so a whole street costs a few draw calls. No per-city code: everything comes from the data.

const linear=hex=>new THREE.Color(hex); // hex is sRGB; three converts it to the linear working space
export const hexRGB=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
const SKY=linear('#9fb4c4'),WARM=linear('#d9b47a');
const hash=(a,b)=>{const x=Math.sin(a*12.9898+b*78.233)*43758.5453;return x-Math.floor(x);};

class Batch{
 constructor(){this.parts=[];}
 add(g,color,gradient=null){
  if(g.index)g=g.toNonIndexed();for(const k of Object.keys(g.attributes))if(k!=='position')g.deleteAttribute(k);
  const p=g.attributes.position,c=new Float32Array(p.count*3),tmp=new THREE.Color();
  for(let i=0;i<p.count;i++){tmp.copy(color);if(gradient)gradient(tmp,p.getY(i));c[i*3]=tmp.r;c[i*3+1]=tmp.g;c[i*3+2]=tmp.b;}
  g.setAttribute('color',new THREE.BufferAttribute(c,3));this.parts.push(g);
 }
 get triangles(){return this.parts.reduce((n,g)=>n+g.attributes.position.count/3,0);}
 finish(){if(!this.parts.length)return null;const g=mergeGeometries(this.parts);this.parts.forEach(x=>x.dispose());g.computeVertexNormals();g.computeBoundingSphere();return g;}
}

// One wall face's frame: placement and the "is this point on real wall" test.
export class FaceFrame{
 constructor(face){Object.assign(this,{nx:face.normal.x,nz:face.normal.z,d:face.d,lean:face.lean||0,yRef:face.yRef||0,s0:face.s0,s1:face.s1,y0:face.y0,y1:face.y1,tris:face.triangles||[]});this.rot=Math.atan2(this.nx,this.nz);}
 covered(s,y){
  for(const {local:[a,b,c]} of this.tris){
   const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-8)continue;
   const p=((b[1]-c[1])*(s-c[0])+(c[0]-b[0])*(y-c[1]))/den,q=((c[1]-a[1])*(s-c[0])+(a[0]-c[0])*(y-c[1]))/den;
   if(p>=-1e-6&&q>=-1e-6&&p+q<=1+1e-6)return true;
  }
  return false;
 }
 rect(s0,s1,y0,y1){for(const u of [0,.5,1])for(const v of [0,.5,1])if(!this.covered(s0+u*(s1-s0),y0+v*(y1-y0)))return false;return true;}
 // The wall's top and foot at a place along it, to 5 cm (a wall along a sloping street: its edges are no level lines)
 topAt(s){for(let y=this.y1;y>this.y0;y-=.05)if(this.covered(s,y-.02))return y;return this.y1;}
 footAt(s){for(let y=this.y0;y<this.y1;y+=.05)if(this.covered(s,y+.02))return y;return this.y0;}
 place(g,s,y,e){const d=this.d-this.lean*(y-this.yRef)+e;g.rotateY(this.rot);g.translate(this.nx*d+this.nz*s,y,this.nz*d-this.nx*s);return g;} // a leaning wall: at the wall's offset for this height (building-detail.js analyseBuilding)
}

// Glass reads as glass without an environment map: lighter toward the top (sky reflection),
// a few panes with warm light or a pale blind behind them.
function glassTone(s,y,h,base){
 const r=hash(s,y),tint=r<.12?WARM:r<.2?linear('#d8d2c4'):null;
 return (c,worldY)=>{const v=Math.min(1,Math.max(0,(worldY-y)/h+.5));c.lerp(SKY,.06+.26*v*v);if(tint)c.lerp(tint,.4*(1-v));};
}
// Shop windows: dark glass with the lit shop behind it (warm, brighter toward the display at the bottom),
// a sky reflection at the top, and every few bays a pale blind or a dark closed one.
const SHOP_LIGHT=[linear('#e2c08a'),linear('#d8d2c4'),linear('#c7a27e'),linear('#b9c6c9')];
function shopTone(s,y,h){const r=hash(s,y*1.7),light=SHOP_LIGHT[Math.floor(r*4)%4],lit=r<.82;
 return (c,worldY)=>{const v=Math.min(1,Math.max(0,(worldY-y)/h+.5));if(lit)c.lerp(light,.55*(1-v)*(1-v)+.08);c.lerp(SKY,.05+.3*v*v);};}
// What stands in a lit shop window, so a shop reads as a shop from the street and not as a dark panel ("in norreport
// avoid blank bases, make shops", Daniel, 25 Dec 2026; the test car's pictures showed dark empty windows on most
// streets): goods on two shelves, clothes on figures, or a counter under lamps with the menu on a board. Flat pieces a
// few millimetres before the glass, in the houses' own batch: vertex colours, no texture, no draw call of their own.
const GOODS=['#b5483a','#d9a441','#3f6f8f','#6f8f55','#e3dccb','#7a5a8c','#c7773c','#2f5f5a'].map(linear),SHELF=linear('#cfc4ae'),SKIN=linear('#d8b79a'),COUNTER=linear('#6b4f38'),LAMP=linear('#fff0c4'),BOARD=linear('#22262a');
export const DISPLAY={lit:.82,out:.088,inset:.16};
// What is behind a flat's window (the fronts of the Zürich page Daniel sent, 28 Dec 2026, have curtains and blinds behind
// every pane; ours were all the same dark glass): of every ten windows about four have curtains drawn back at the sides, one
// a blind part of the way down, one net curtains over the whole pane. In the pane's own plane (the pane is cut in pieces, no
// layer before it to flicker), in the glass batch: the sky is mirrored over them and they glow with the room at night.
export const DRESS={curtains:.42,blind:.54,nets:.64,cloth:['#e9e4d8','#d9cfb8','#c8ccd0','#a9b6bf','#c9b7a2','#e3d9c6'].map(linear),blindTone:linear('#dcd8cc'),netTone:linear('#cfd3d2')};
export function dressOf(s,y,D=DRESS){const r=hash(s*1.31+7.7,y*2.17+3.1);return r<D.curtains?'curtains':r<D.blind?'blind':r<D.nets?'nets':null;}
function dressedPane(F,G,s,y,w,h,glass){
 const kind=dressOf(s,y),at=(cs,cy,cw,ch,color,tone)=>G.add(F.place(new THREE.PlaneGeometry(cw,ch),cs,cy,.08),color,tone||null);
 if(!kind||w<.6||h<.9){pane(F,G,s,y,w,h,glass);return kind&&null;}
 if(kind==='curtains'){const cw=w*(.15+.12*hash(y*1.9,s*.7)),col=DRESS.cloth[Math.floor(hash(s*3.3,y*.9)*DRESS.cloth.length)%DRESS.cloth.length],fold=(c,wy)=>{c.multiplyScalar(.9+.1*Math.sin(wy*31.));};
  at(s-w/2+cw/2,y,cw,h,col,fold);at(s+w/2-cw/2,y,cw,h,col,fold);at(s,y,w-2*cw,h,glass,glassTone(s,y,h,glass));return kind;}
 if(kind==='blind'){const bh=h*(.28+.4*hash(s*.37,y*1.3));at(s,y+h/2-bh/2,w,bh,DRESS.blindTone);at(s,y-bh/2,w,h-bh,glass,glassTone(s,y,h,glass));return kind;}
 at(s,y,w,h,DRESS.netTone,(c,wy)=>{c.lerp(glass,.35+.25*Math.max(0,Math.min(1,(wy-y)/h+.5)));});return kind;}
export function display(F,G,s,base,w,h,y=base+h/2){ // y: the pane's middle, which its light is drawn from (an arched pane's is higher than the middle of what is on show)
 if(!(hash(s,y*1.7)<DISPLAY.lit))return 0; // shopTone's own draw: a window that is dark shows nothing
 const kind=Math.floor(hash(s*1.31,base+2.7)*3),inner=w-2*DISPLAY.inset,n=inner>2.4?4:inner>1.5?3:2,step=inner/n,x0=s-inner/2;let q=0;if(inner<.6)return 0;
 const put=(cx,y0,bw,bh,col)=>{if(bw<.05||bh<.05)return;G.add(F.place(new THREE.PlaneGeometry(bw,bh),cx,y0+bh/2,DISPLAY.out),col);q++;};
 const pick=(i,j=0)=>GOODS[Math.floor(hash(s+i*3.7,base+j*5.1)*GOODS.length)];
 if(kind===0){for(const [j,f] of [[0,.08],[1,.36]]){const y=base+h*f;put(s,y-.04,inner,.04,SHELF);for(let i=0;i<n;i++)put(x0+step*(i+.5),y,step*(.45+.3*hash(i+s,j+base)),h*(.1+.12*hash(s+i,base+j)),pick(i,j));}} // goods on two shelves
 else if(kind===1){for(let i=0;i<n-1;i++){const cx=x0+inner*(i+1)/n,bw=Math.min(.42,step*.5),bh=h*.44,y=base+h*.06;put(cx,y,bw,bh,pick(i));put(cx,y+bh+.03,bw*.42,bw*.46,SKIN);}} // clothes on figures
 else{put(s,base+h*.04,inner,h*.2,COUNTER);for(let i=0;i<n-1;i++)put(x0+inner*(i+1)/n,base+h*.58,.14,.1,LAMP);put(x0+step*.5,base+h*.32,Math.min(.7,step*.7),h*.2,BOARD);} // a counter under lamps, the menu on a board
 return q;}
function pane(F,G,s,y,w,h,glass,arch=false,tone=null){
 let g;
 if(arch){const r=w/2,sh=new THREE.Shape();sh.moveTo(-r,-h/2);sh.lineTo(r,-h/2);sh.lineTo(r,h/2-r);sh.absarc(0,h/2-r,r,0,Math.PI,false);sh.lineTo(-r,-h/2);g=new THREE.ShapeGeometry(sh,5);}
 else g=new THREE.PlaneGeometry(w,h);
 G.add(F.place(g,s,y,.08),glass,(tone||glassTone)(s,y,h,glass)); // 8 cm proud: overlapping LOD2 walls a few cm in front must not swallow it
}
const flat=(F,B,s,y,e,w,h,color)=>B.add(F.place(new THREE.PlaneGeometry(w,h),s,y,e),color);
const slab=(F,B,s,y,e,w,h,depth,color)=>{const g=new THREE.BoxGeometry(w,h,depth),i=g.index.array;g.setIndex([...i.slice(0,30)]);B.add(F.place(g,s,y,e+depth/2),color);}; // no back face (it lies on the wall)
// A window's surround without the faces nothing can see (a box's faces come as its two ends, top, underside, front, back):
// a jamb's top and bottom ends lie inside the head above it and on the sill below, and a head's top is seen only from
// over the roof. 10 of a window's 58 triangles; the windows are most of what a detailed front is made of.
const jamb=(F,B,s,y,e,w,h,depth,color)=>{const g=new THREE.BoxGeometry(w,h,depth),i=g.index.array;g.setIndex([...i.slice(0,12),...i.slice(24,30)]);B.add(F.place(g,s,y,e+depth/2),color);};
const head=(F,B,s,y,e,w,h,depth,color)=>{const g=new THREE.BoxGeometry(w,h,depth),i=g.index.array;g.setIndex([...i.slice(0,12),...i.slice(18,30)]);B.add(F.place(g,s,y,e+depth/2),color);};
const ledge=(F,B,s,y,e,w,h,depth,color)=>{const g=new THREE.BoxGeometry(w,h,depth),i=g.index.array;g.setIndex([...i.slice(0,12),...i.slice(18,30)]);B.add(F.place(g,s,y,e+depth/2),color);}; // nor a top: a plinth's 8 cm top, lit from above, drew a white line along the street at knee height

// Evenly spaced bay centres across [a,b] with at least `margin` at each end.
export function bays(a,b,pitch,margin=.6){
 const n=Math.floor((b-a-2*margin)/pitch+.25);if(n<1)return (b-a)>=pitch*.6?[(a+b)/2]:[];
 return Array.from({length:n},(_,i)=>(a+b)/2+(i-(n-1)/2)*pitch);
}

function upperStorey(F,G,B,band,st,c,avoid=null,only=null,skip=null){ // only: the bay centres to use (a facet of a curved wall, curvedWalls below) in place of the wall's own; skip: stretches of the wall that get no window (shop fronts, shopSpans)
 const span=[F.s0,F.s1],h=band.y1-band.y0;if(st.shape==='none'||h<1.6)return 0;
 const wh=Math.min(st.height,h-.7),ww=st.width,y=band.y0+Math.max(.55,(h-wh)/2-.1)+wh/2;let n=0;
 if(st.shape==='ribbon'){
  // A continuous glazed band with mullions at the bay pitch (penthouses, curtain walls).
  for(const [a,b] of skip?.length?cutRuns(runs(F,y,span),skip):runs(F,y,span)){const w=b-a-(only?.06:.3);if(w<(only?.3:1))continue;pane(F,G,(a+b)/2,y,w,wh,c.glass);
   for(const s of bays(a,b,st.pitch,.15))slab(F,B,s+st.pitch/2,y,.03,.08,wh,.06,c.frame);
   slab(F,B,(a+b)/2,y-wh/2-.06,.02,w,.12,.12,c.frame);n+=Math.max(1,Math.round(w/st.pitch));}
  return n;
 }
 const deep=st.surround!==false&&st.shape!=='square';
 const level=y;
 const put=s=>{
  const arch=st.shape==='arch',w=st.shape==='square'?Math.min(ww,wh):ww,hh0=st.shape==='square'?w:wh,m=only?.04:.2,E=band.eaves?eavesAt(F,s,band.eaves,band.index,st.shape==='square'?w:wh):null,hh=E?E.h:hh0,y=E?E.y:level; // counted from the eaves: by the wall's top and foot (and the street's level) at this bay
  if(E&&band.index>0&&(E.one||E.y-hh/2<eavesAt(F,s,band.eaves,band.index-1,hh).y+hh/2+.05))return false; // a wall too low for two floors of windows: the lower one alone
  if(!F.rect(s-w/2-m,s+w/2+m,y-hh/2-.25,y+hh/2+.2))return false;
  if(avoid&&Math.abs(s-avoid)<w/2+.21+1.0)return false; // the street door takes this bay (its sill would cross the door)
  if(skip&&skip.some(([p,q])=>s+w/2+.2>p&&s-w/2-.2<q))return false; // a shop front takes this bay: a house with windows on its ground floor kept them, stone frames and all, in front of the shop's glass (Frederiksborggade's north-east side, 25 Dec 2026)
  if(arch||!deep)pane(F,G,s,y,w,hh,c.glass,arch);else dressedPane(F,G,s,y,w,hh,c.glass); // a flat's window: what hangs behind it
  const sideH=hh-(arch?w/2:0),sideY=y-(arch?w/4:0);
  if(deep){
   // A real reveal: the surround stands 16 cm proud of the wall, so the glass sits back in a recess that
   // catches light and shadow; plus the sash frame and the Danish cross bar (post and transom).
   for(const dx of [-1,1])jamb(F,B,s+dx*(w/2+.07),sideY,0,.14,sideH+.14,.16,c.surround);
   if(!arch)head(F,B,s,y+hh/2+.07,0,w+.28,.14,.16,c.surround);
   else for(let k=0;k<5;k++){const a=Math.PI*(k+.5)/5,r=w/2+.07;B.add(F.place(new THREE.BoxGeometry(.14,w*.34,.16).rotateZ(a),s+Math.cos(a)*r,y+hh/2-w/2+Math.sin(a)*r,.08),c.surround);}
   for(const dx of [-w/2+.04,w/2-.04])flat(F,B,s+dx,sideY,.09,.08,sideH,c.frame);
   if(!arch){flat(F,B,s,y+hh/2-.04,.09,w,.08,c.frame);flat(F,B,s,y-hh/2+.04,.09,w,.08,c.frame);}
   if(st.shape!=='ribbon'&&w>.7){flat(F,B,s,y,.095,.07,hh-.1,c.frame);if(!arch&&hh>1.2)flat(F,B,s,y+hh*.2,.095,w-.08,.07,c.frame);}
   // Wooden shutters folded back beside the window (1760 houses).
   // Sill: projecting stone ledge; a hood moulding over the main-floor windows of older fronts.
   slab(F,B,s,y-hh/2-.1,0,w+.42,.1,.24,c.trim);
   if(st.hood&&!arch)head(F,B,s,y+hh/2+.26,0,w+.5,.12,.22,c.cornice);
  }else{
   for(const dx of [-w/2,w/2])flat(F,B,s+dx,sideY,.1,.1,sideH,c.frame);
   if(!arch)flat(F,B,s,y+hh/2,.1,w+.1,.1,c.frame);
   if(w>1.1&&!arch)flat(F,B,s,y,.1,.06,hh,c.frame);
   flat(F,B,s,y-hh/2-.05,.2,w+.3,.1,c.trim);B.add(F.place(new THREE.PlaneGeometry(w+.3,.18).rotateX(-Math.PI/2),s,y-hh/2,.11),c.trim);
  }
  // Wooden shutters folded back beside the window (1760 houses; Nyboder's ground floors today). A floor's own `shutters: false` leaves them off.
  if(c.shutter&&!arch&&st.shutters!==false)for(const dx of [-1,1])slab(F,B,s+dx*(w/2+.16+w*.25),y,0,w*.48,hh,.05,c.shutter);
  n++;return true;
 };
 const centres=only||bays(...span,st.pitch),set=centres.filter(put);
 // A stretch of real wall that got no window (the wall is in pieces, another volume standing against it, and the bays laid
 // over its whole length fell in the gaps): that stretch's own bays. The 1904 house at Højbro Plads had three columns of
 // windows on 16 m of quay front and bare brick between. Only looked for where a bay was dropped.
 if(!only&&set.length<centres.length)for(const [p,q] of runs(F,y,span)){if(q-p<ww+1||set.some(s=>s>p-.01&&s<q+.01))continue;for(const s of bays(p,q,st.pitch))put(s);}
 return n;
}

// Horizontal stretches of real wall at height y (skips courtyard gaps and stepped corners).
function runs(F,y,[a,b]){
 const out=[];let start=null;
 for(let s=a+.25;s<=b;s+=.5){const on=F.covered(s,y);if(on&&start===null)start=s-.25;else if(!on&&start!==null){out.push([start,s-.25]);start=null;}}
 if(start!==null)out.push([start,b]);
 return out.filter(([p,q])=>q-p>.8);
}

// Shops with a front of their own (cities/<id>/shops.json, copenhagen/shops.js): the guessed shop bays, their band, awnings and
// sign are left off the wall along such a front, or two shop fronts stood in each other (Nørreport, 25 Dec 2026). The fronts
// come with the part (part.shops, main-parts.js shopParts): the houses are built in a worker (building-worker.js), which
// shares nothing with the page but what a part carries.
let shopFronts=[];
export function setShopFronts(list){shopFronts=(list||[]).map(s=>({a:s.a,b:s.b,out:s.out}));}
// the stretches of a wall (along it, metres) that such fronts take: fronts looking the wall's way, on the wall's plane
export function shopSpans(F,fronts=shopFronts,{off=1.5,margin=.25}={}){const out=[];for(const f of fronts){if(F.nx*f.out[0]+F.nz*f.out[1]<.8)continue;
  if(Math.abs(F.nx*f.a[0]+F.nz*f.a[1]-F.d)>off||Math.abs(F.nx*f.b[0]+F.nz*f.b[1]-F.d)>off)continue;const s0=F.nz*f.a[0]-F.nx*f.a[1],s1=F.nz*f.b[0]-F.nx*f.b[1];out.push([Math.min(s0,s1)-margin,Math.max(s0,s1)+margin]);}return out;}
export function cutRuns(list,spans){let out=list;for(const [p,q] of spans)out=out.flatMap(([a,b])=>q<=a||p>=b?[[a,b]]:[[a,p],[q,b]].filter(([u,v])=>v-u>.8));return out;}
// A shop bay on a wall whose foot rises: the front of a bay is a rectangle on the wall that began 0.25 m over the wall's LOWEST point,
// so along a street that rises every bay over the higher part of the foot hung under the wall's bottom edge, failed the test and was
// left out: a blank wall under the band and its sign (Halmtorvet's north-west side: 4 bays of 15; the street by Det Ny Teater: 2 of
// 13; the survey robot's pictures of 27 Dec 2026). A bay begins at the wall's own foot under it: its foot steps up SHOP_RISE.step
// at a time, SHOP_RISE.max at most, as long as SHOP_RISE.glass of window is left. -> how far up the bay begins, or null
export const SHOP_RISE={step:.1,max:1.5,glass:1.2};
export function shopRise(F,s,w,low,base,glassTop,R=SHOP_RISE){
 for(let d=0;d<=R.max+1e-6;d+=R.step){if(glassTop-(base+d)<R.glass)return null;if(F.rect(s-w/2,s+w/2,low+d,glassTop))return +d.toFixed(2);}
 return null;
}
function groundStorey(F,G,B,band,g,c){
 if(!g)return 0;const top=band.y1;let n=0;
 const fascia=g.type==='glass'?0:Math.min(.8,(top-band.y0)*.18),glassTop=top-fascia-.25,base=band.y0+(g.type==='glass'?.1:.45);
 if(glassTop-base<1.2)return 0;
 const taken=shopSpans(F);
 for(const [a,b] of cutRuns(runs(F,band.y0+1.2,[F.s0,F.s1]),taken)){
  const inRun=(s,w)=>!taken.length||s-w/2>=a-.02&&s+w/2<=b+.02; // beside a shop front a bay stays inside what the front leaves of the wall: in 0.9 m of brick between a gate and the house's end stood a window 1.3 m wide, a third of it behind the gate's bars (no. 92's carriage gate, Nørreport, 26 Dec 2026)
  const low=base-(g.type==='glass'?0:.2),fits=s=>{const w=g.pitch-(g.type==='glass'?.12:.7);return inRun(s,w)&&shopRise(F,s,w,low,base,glassTop)!==null;}; // the test each bay must pass below
  if(taken.length&&g.type!=='solid'&&!bays(a,b,g.pitch,.4).some(fits))continue; // what a shop leaves of the run holds no bay: no sign band of the house's own over bare wall (a black board between two shops, Nørre Voldgade, 25 Dec 2026); nor where it holds bays and none of them is on the wall (14 m of black board over a blank wall beside BOBLE TE, a sign BOGHANDEL over bare brick beside FAD & GAFFEL, 26 Dec 2026)
  if(g.type!=='solid'&&fascia)slab(F,B,(a+b)/2,top-fascia/2-.15,.02,b-a,fascia,.14,c.band);
  // A shop sign on the fascia: one per run, a name from the shared atlas.
  if(g.type==='shops'&&fascia>.35&&b-a>2.6&&c.signs&&!F.signed&&c.signs.length<3&&F.s1-F.s0>8&&hash(F.d,a)<.75){F.signed=true;const k=Math.floor(hash(F.s0+a,F.d)*SHOP_NAMES.length),sw=Math.min(b-a-.5,2.4+hash(a,b)*1.4),sh=Math.min(fascia*.78,sw/4),[u0,v0,u1,v1]=signCell(k);
   const pg=new THREE.PlaneGeometry(sw,sh),uv=pg.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,u0+uv.getX(i)*(u1-u0),v0+uv.getY(i)*(v1-v0));
   c.signs.push(F.place(pg,(a+b)/2,top-fascia/2-.15,.17));}
  if(g.canopy)slab(F,B,(a+b)/2,top-.12,.05,b-a,.28,2.2,c.canopy);
  if(g.type==='solid')continue;
  for(const s of bays(a,b,g.pitch,.4)){
   const w=g.pitch-(g.type==='glass'?.12:.7),up=inRun(s,w)?shopRise(F,s,w,low,base,glassTop):null;
   if(up===null)continue;const foot=base+up,h=glassTop-foot,y=foot+h/2; /* foot: this bay's own (shopRise) */ // the whole shop front on wall: the run is tested at one height, and a bay wider than a short run (or one at a stepped corner) hung past the wall's end
   pane(F,G,s,y,w,h,c.shop,g.type==='arcade',shopTone);display(F,G,s,foot,w,g.type==='arcade'?h-w/2:h,y); // an arched window: under the arch's spring
   if(g.type!=='arcade'&&w>1.4)slab(F,B,s,foot+h*.62,.03,w,.06,.06,c.groundFrame); // transom bar
   for(const dx of [-w/2,w/2])slab(F,B,s+dx,y-(g.type==='arcade'?w/4:0),.03,.12,h-(g.type==='arcade'?w/2:0),.09,c.groundFrame);
   if(g.type!=='glass')slab(F,B,s,foot-.2,.02,w,.4,.1,c.groundFrame);
   if(g.awning)B.add(F.place(new THREE.BoxGeometry(w*.92,.05,1.0).rotateX(-.3),s,glassTop+.05,.55),c.awning);
   n++;
  }
 }
 return n;
}

// One wall of a building under 4 m (facade-data.js smallFacade): a board along a level roof edge, a base, the door where
// `door` gives its place on this wall, and a row of windows where the part's walls stand 3.2 m (`tall`). Returns the number of windows.
function smallFront(F,G,B,spec,c,door,tall){
 const height=F.y1-F.y0;let n=0;
 for(const [a,b] of runs(F,F.y1-.2,[F.s0,F.s1]))if(F.rect(a,b,F.y1-.3,F.y1-.06))slab(F,B,(a+b)/2,F.y1-.09,0,b-a+.08,.18,.07,c.cornice); // not under a gable's sloping edge
 for(const [a0,b0] of runs(F,F.y0+.15,[F.s0,F.s1]))for(const [a,b] of door===null?[[a0,b0]]:[[a0,Math.min(b0,door-.6)],[Math.max(a0,door+.6),b0]])if(b-a>.3)ledge(F,B,(a+b)/2,F.y0+.11,0,b-a,.22,.04,c.plinth);
 if(door!==null){const h=Math.min(2.02,height-.4);
  flat(F,B,door,F.y0+h/2+.03,.06,1.08,h+.06,c.surround);flat(F,B,door,F.y0+h/2,.07,.92,h,c.door);
  flat(F,B,door+.34,F.y0+Math.min(1.02,h*.52),.08,.05,.14,linear('#b9b4a8'));slab(F,B,door,F.y0+.04,0,1.2,.08,.28,c.plinth);}
 if(tall&&height>=SMALL_FRONT.windowsFrom-.4)n+=upperStorey(F,G,B,{y0:F.y0,y1:F.y1-.25},{...spec.windows,hood:false},c,door);
 return n;
}

// A curved wall comes as a chain of narrow facets, each under the 2.5 m a wall needs to be laid out and most under one
// window's width: the round end of the block at -204,1128 stood as 70 m of blank wall, the Opera's front the same (164
// parts inside today's map with 6 m and more of it, 2.7 km, 2026-12-25). Facets that share an end (8 cm) and turn 0.03 to
// 0.5 rad from one to the next are one wall; from CURVE.least facets and CURVE.run m on, bays are laid along it at the
// window pitch, each on the facet its middle falls on, as wide as that facet lets it be. Returns Map(face -> {s, width,
// bay}) for every facet of such a chain: bay says whether a window stands on it (a glazed band runs over them all).
// A pilaster or a fin meets its wall square on and is no part of a curve. A chain that turns more than CURVE.round rad is
// a drum and stays as it is: the round end at -204,1128 is one, and nothing says what it is.
// One set of floor levels for the whole building, on fronts the game makes up. Each wall used to divide its own height
// into the front's storeys (storeyBands on the wall's height, from the wall's foot): a wall half a metre lower than the
// one next to it had lower storeys, a gable end taller ones, and the rows of windows stepped at the corner; a wall
// standing on a lower roof (a penthouse, a stair tower, the upper part of a tower) began with a ground floor of its
// own, shop fronts and a street door up on the roof. Now the building has its floors (LEVELS): from the level most
// of its walls stand on (`foot`, the middle of the walls' feet weighed by their width) to where most of the walls
// standing there end (`top`: not the strips above a set-back, which end at the roof), divided as before. Every wall
// takes those floors as far as it reaches:
//   - a wall on the ground: its ground floor from its own foot up to the building's first floor, then the floors that
//     reach it (a floor may end above the wall's top as long as its windows sit under the edge: `over` 0.45 m at
//     least, more where the storeys are tall; upperStorey leaves out what does not fit); above the building's last
//     floor a taller wall (a gable, a tower) has further floors of the same height where a whole one fits, and
//     an attic floor in what is left under its cornice where that is `attic` 1.9 m and more;
//   - a wall that begins `roof` 2 m and more above the foot stands on a roof or over a passage (a penthouse, the
//     set-back top floor of a block, which the model holds as a strip of wall of its own): the building's upper
//     floors from the first that begins at its foot, no ground floor; where none fits, an attic floor of its own;
//   - a wall on higher or lower ground than the rest, where the building's first floor would leave its ground floor
//     under `least` 2.6 m or over `most` 6 m, keeps floors of its own, as before.
export const LEVELS={over:.45,roof:2,least:2.6,most:6,uneven:.6,attic:1.9};
export function buildingLevels(faces,spec){
 if(!spec.estimated||spec.storeys<2)return null;
 const walls=[];let total=0;for(const f of faces){if(Math.abs(f.normal.y)>.12)continue;const F=new FaceFrame(f),w=F.s1-F.s0;if(w<2.5||F.y1-F.y0<2.4)continue;walls.push([F.y0,F.y1,w]);total+=w;}
 if(walls.length<2)return null; // one wall: its own height is the building's
 const middle=(k,of=walls)=>{const v=of.slice().sort((a,b)=>a[k]-b[k]);let sum=0,acc=0;for(const x of v)sum+=x[2];for(const x of v){acc+=x[2];if(acc>=sum/2)return x[k];}return v.at(-1)[k];};
 const foot=middle(0),top=middle(1,walls.filter(w=>w[0]<foot+LEVELS.roof));if(!(top-foot>=2.4))return null;
 const bands=storeyBands(spec,top-foot);return bands.length<2?null:{foot,top,bands,step:bands[1].y1-bands[1].y0};
}
export const EAVES={gap:.1,tall:1,under:.6,sill:.4,between:.08,street:.9,head:.28,apart:.5,least:.8,two:3.7}; // street: a ground-floor sill over the street; head: the wall over the top floor's window (a wall's top is read in 5 cm steps: at 0.2 m the window's frame reached past it on some bays and those windows were left out); apart: the least wall between the two; least: the lowest a window is made; two: the lowest wall over the street that takes two floors of windows
export const ROW_DOOR={w:.95,h:1.98,light:.26}; // a row house's door: a board leaf, a light over it // floors counted from the eaves: the top floor ends 10 cm under the wall's top; a wall more than 1 m taller than the house's (a gable) takes the house's top; a floor may begin 0.6 m under the wall's foot, not more
// Where a floor counted from the eaves stands at a place along its wall: the floor's level (not under the wall's foot)
// and a window's middle on floor i (not lower than the windows under it leave room for: a wall of 3.3 m still takes two).
// With the street's level along the row (e.ground, main-parts.js rowGrounds: the model's walls stand 3.3 to 5.2 m over it
// from row to row, and up to 1.4 m in it) the ground floor's window stands a sill's height over the street and the top
// floor's close under the eaves, as the rows' are. A wall lower than 3.7 m over the street anywhere along it takes the
// ground floor's windows alone (`one`): two floors squeezed into 3.3 m stood 12 cm apart on some bays and one alone on
// the next (Suensonsgade's north row, 29 Dec 2026). Without it
// the ground floor was 3.1 m under the eaves: at the pavement on a low row, over the parked cars' roofs on a high one
// (the helper on ship 236: "drawn at three heights"). -> {base: the floor's level, y: the window's middle, h: its height}
export function rowGroundAt(rows,x,z){let best=null,bd=Infinity;for(const r of rows||[]){const dx=r.b[0]-r.a[0],dz=r.b[1]-r.a[1],L2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-r.a[0])*dx+(z-r.a[1])*dz)/L2)),d=Math.hypot(x-r.a[0]-dx*t,z-r.a[1]-dz*t);if(d<bd){bd=d;const f=t*(r.y.length-1),k=Math.min(r.y.length-2,Math.floor(f));best=r.y.length>1?r.y[k]+(r.y[k+1]-r.y[k])*(f-k):r.y[0];}}return best;}
const ROW_FLOORS=new WeakMap();
export function rowFloors(F,e){if(!e?.ground)return e?.n||1;let n=ROW_FLOORS.get(F);if(n)return n;let least=Infinity;const a=F.s0+.3,b=F.s1-.3;
 for(let k=0;k<=8;k++){const s=b>a?a+(b-a)*k/8:(F.s0+F.s1)/2,G=rowGroundAt(e.ground,F.nx*F.d+F.nz*s,F.nz*F.d-F.nx*s),H=F.topAt(s)-Math.max(G??-Infinity,F.footAt(s));if(H<least)least=H;}
 n=least>=EAVES.two?2:1;ROW_FLOORS.set(F,n);return n;}
export function eavesAt(F,s,e,i=0,wh=0){const top=F.topAt(s),foot=F.footAt(s),G=e.ground?rowGroundAt(e.ground,F.nx*F.d+F.nz*s,F.nz*F.d-F.nx*s):null;
 if(G===null||!(e.n===2)){const base=Math.max(foot,top-EAVES.gap-e.n*e.h);return {base,h:wh,y:Math.max(top-EAVES.gap-(e.n-i-.5)*e.h,base+EAVES.sill+i*(wh+EAVES.between)+wh/2)};}
 const base=Math.max(G,foot),H=top-base;if(rowFloors(F,e)<2){const h=Math.max(EAVES.least,Math.min(wh,H-EAVES.street-EAVES.head));return i?{base,h:0,y:top,one:true}:{base,h,y:base+EAVES.street+h/2,one:true};}
 const h=Math.max(EAVES.least,Math.min(wh,(H-EAVES.head-EAVES.street-EAVES.apart)/2));return {base,h,y:i?top-EAVES.head-h/2:base+EAVES.street+h/2};}
export function faceBands(levels,spec,F){
 // A seen front with `storeyHeight`: its floors are counted down from the eaves, each that high. Nyboder's rows stand on
 // sloping streets and the model has their walls' feet 0.1 to 1.4 m in the ground, in pieces: counted from the foot the
 // ground floor's windows lay in the ground and the upper floor's stood at 3 m on one piece and were missing on the next.
 // The bands are level, from the wall's highest point; each window and the door are then set by the wall's own top and
 // foot where they stand (`eaves`, upperStorey, eavesAt): the rows' walls slope with their streets, 1.5 m in 126 m on
 // Suensonsgade's north side, where level floors left the upper windows over the wall's top for most of its length.
 if(spec.fromEaves>0){const h=spec.fromEaves,n=Math.max(1,spec.storeys),gable=!!levels&&F.y1>levels.top+EAVES.tall,top=(gable?levels.top:F.y1)-EAVES.gap,out=[];for(let i=0;i<n;i++){const y0=top-(n-i)*h;if(y0>=F.y0-EAVES.under||!gable&&spec.rowGround)out.push({index:i,y0,y1:y0+h,...(gable?{}:{eaves:{n,h,ground:spec.rowGround||null}})});}return out;}
 const own=()=>storeyBands(spec,F.y1-F.y0).map(b=>({...b,y0:b.y0+F.y0,y1:b.y1+F.y0}));if(!levels)return own();
 const {foot,bands,step}=levels,d=F.y0-foot,first=foot+bands[0].y1,n=bands.length,out=[];
 const level=i=>i<n?{index:i,y0:foot+bands[i].y0,y1:foot+bands[i].y1}:{index:i,y0:foot+bands[n-1].y1+(i-n)*step,y1:foot+bands[n-1].y1+(i-n+1)*step};
 const over=Math.max(LEVELS.over,(step-(spec.windows?.height??1.5))/2-.15),roofEdge=Math.max(.5,Math.min(1,(F.y1-F.y0)*.04)); // the window stands in the middle of its floor; the cornice takes the wall's top
 const upper=from=>{let i=from,last=null;for(;i<n+40;i++){const b=level(i);if(b.y1>F.y1+(i<n?over:-.3))break;if(b.y0<F.y0-.3)continue;out.push(last=b);}
  const y0=last?Math.min(last.y1,F.y1):Math.max(F.y0,out.length?out.at(-1).y1:F.y0),y1=F.y1-roofEdge; // what is left under the wall's top: an attic floor
  if(y1-y0>=LEVELS.attic&&(last||from===1&&d>=LEVELS.roof||out.length))out.push({index:Math.max(i,n-1),y0,y1});return out;};
 if(d>=LEVELS.roof)return upper(1);
 if(Math.abs(d)>LEVELS.uneven&&(first-F.y0<LEVELS.least||first-F.y0>LEVELS.most))return own();
 const parapet=Math.min(1,(F.y1-F.y0)*.04);if(first>F.y1-parapet+.01){out.push({index:0,y0:F.y0,y1:F.y1-parapet});return out;} // a wall lower than the ground floor
 out.push({index:0,y0:F.y0,y1:first});return upper(1);
}
export const CURVE={facet:2.5,least:4,run:6,narrowest:.5,end:.08,turn:[.03,.5],round:3.5};
export function curvedWalls(faces,pitch,width){
 const walls=[];for(const face of faces){if(Math.abs(face.normal.y)>.12)continue;const w=face.s1-face.s0;if(!(w<CURVE.facet)||w<.2||face.y1-face.y0<2.4)continue;
  const nx=face.normal.x,nz=face.normal.z,P=q=>[nx*face.d+nz*q,nz*face.d-nx*q];walls.push({face,w,a:Math.atan2(nz,nx),ends:[P(face.s0),P(face.s1)],next:[]});}
 const out=new Map();if(walls.length<CURVE.least)return out;
 const grid=new Map(),cell=p=>Math.round(p[0]*4)+','+Math.round(p[1]*4);walls.forEach((u,i)=>u.ends.forEach(p=>{const k=cell(p);let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(i);}));
 walls.forEach((u,i)=>u.ends.forEach(p=>{const cx=Math.round(p[0]*4),cz=Math.round(p[1]*4);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const j of grid.get((cx+dx)+','+(cz+dz))||[]){if(j<=i)continue;const v=walls[j];
  if(!v.ends.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<CURVE.end))continue;const t=Math.abs(Math.atan2(Math.sin(u.a-v.a),Math.cos(u.a-v.a)));if(t<CURVE.turn[0]||t>CURVE.turn[1])continue;if(!u.next.includes(j)){u.next.push(j);v.next.push(i);}}}));
 const seen=new Uint8Array(walls.length);
 for(let i0=0;i0<walls.length;i0++){if(seen[i0]||!walls[i0].next.length)continue;
  // the chain this facet is in, walked from one of its ends (a ring: from this facet)
  const members=[i0];seen[i0]=1;for(let h=0;h<members.length;h++)for(const j of walls[members[h]].next)if(!seen[j]){seen[j]=1;members.push(j);}
  const start=members.find(i=>walls[i].next.length===1)??i0,order=[start],placed=new Set([start]);for(let cur=start;;){const nx=walls[cur].next.find(j=>!placed.has(j));if(nx===undefined)break;placed.add(nx);order.push(nx);cur=nx;}
  const run=order.reduce((q,i)=>q+walls[i].w,0);if(order.length<CURVE.least||run<CURVE.run)continue;
  let round=0;for(let q=1;q<order.length;q++)round+=Math.abs(Math.atan2(Math.sin(walls[order[q]].a-walls[order[q-1]].a),Math.cos(walls[order[q]].a-walls[order[q-1]].a)));if(round>CURVE.round)continue; // a drum (a tank, a ramp, a silo, the Planetarium): over 200 degrees round it stays plain
  const n=Math.max(1,Math.round(run/pitch)),gap=run/n;let at=0,k=0;
  for(const i of order){const u=walls[i],mid=at+u.w/2,here={s:(u.face.s0+u.face.s1)/2,width:Math.min(width,u.w-.12),bay:false};at+=u.w;out.set(u.face,here);
   if(mid<(k+.5)*gap-u.w/2||u.w<CURVE.narrowest)continue;k=Math.floor(mid/gap)+1;here.bay=true;}} // the facet under this bay's middle, or the first one after it that is wide enough
 return out;
}

// Meshes for every wall face of one described building part. Returns {glass,relief,windows,triangles}.
// A house with shops in its front (shops.json; each with `top`, the height its sign band ends at, or the ceiling of
// the covered walk it stands in): its first floor begins over them. Every shop front is as high as a shop is (3.4 m
// over the pavement), while the house's ground floor is counted from the foot of the model's wall, which stands up
// to a metre in the ground: on Nørre Voldgade the first floor's windows began inside the sign bands, and the string
// course ran through them ("windows over the sign", "the brick wall goes through the sign", Daniel, 25 Dec 2026).
export const LOWER_LAP=.016; // the lower floors' cladding runs 8 mm past either end of its wall: where two walls meet at a corner the two slabs (2 cm thick) left a notch, a thin dark line down the ground floor (Højbro Plads 21's cut corner, the helper on ship 224). 8 mm closes the notch of a cut corner (45 degrees) and stays inside the next wall's own slab; at 2 cm an end stood out of the cut corner's wall as a salmon sliver down the shop front there (the helper on ship 225)
export const PILASTER={proud:.1,under:.84,flute:.74,apart:1.1,band:.34}; // a pilaster: 10 cm out of the wall, its head under the frieze, its flutes a quarter darker; no second one within 1.1 m on the same front
// What a wall of a house seen to be rendered carries in aGlass (0 a wall, 1 glass; a fifth survives the byte the attribute is
// packed into, compact-attributes.js): under the .5 from which a vertex is glass, and the wall shader (facade-grain.js
// GRAIN_PLASTER) reads it as plaster whatever the colour.
export const PLASTER_FLAG=.2;
export const SHOP_CLEAR=.2;
export const onFace=(F,s)=>{const sp=shopSpans(F,[s])[0];return !!sp&&Math.min(sp[1],F.s1)-Math.max(sp[0],F.s0)>.5;}; // the front lies along this wall, not only in its plane (the next house down the street stands in the same plane)
export function overShops(faces,spec,shops,walks=null){
 const fronts=[...(shops||[]),...(walks||[])].filter(s=>Number.isFinite(s.top));if(!fronts.length||!(spec.storeys>1))return spec;
 // only the fronts that lie on a wall of this house: a part takes every shop near its box, its neighbour's too
 let top=-Infinity,low;for(const f of faces){if(Math.abs(f.normal.y)>.12)continue;const F=new FaceFrame(f);if(F.s1-F.s0<2.5)continue;if(low===undefined||F.y0<low)low=F.y0;for(const s of fronts)if(s.top>top&&onFace(F,s))top=s.top;}
 if(top===-Infinity)return spec;const foot=buildingLevels(faces,spec)?.foot??low,need=top+SHOP_CLEAR-foot;
 let out=need>spec.groundStorey&&need<LEVELS.most+2?{...spec,groundStorey:need}:spec;
 // And on the shop's own wall: a wall whose foot lies far from the house's counts its floors from its own foot (faceBands).
 // Østergade's mint green house is a part whose walls mostly begin on its lower roofs (the middle foot 8 m over the street):
 // nothing was raised, and the string course at 3.4 m lay across SKRÆDDEREN's sign band, the name behind it (the helper on
 // ship 235). Not on a wall no higher than its shop.
 for(let k=0;k<3;k++){const lv=buildingLevels(faces,out);let short=0;for(const f of faces){if(Math.abs(f.normal.y)>.12)continue;const F=new FaceFrame(f);if(F.s1-F.s0<2.5)continue;const b=faceBands(lv,out,F)[0];if(!b||b.index!==0)continue;for(const s of fronts)if(onFace(F,s)&&F.y1>s.top+SHOP_CLEAR+1)short=Math.max(short,s.top+SHOP_CLEAR-b.y1);}
  if(short<=.01||!(out.groundStorey+short<LEVELS.most+2))break;out={...out,groundStorey:out.groundStorey+short};}
 return out;
}
// A covered walk in the house's own brick (shops.json arcades, look 'brick': Regensen opposite the Round Tower): its wall set back is plain
// brick, with none of the house's guessed ground-floor windows or doors in it. It takes its stretch of that wall as a shop front would.
export const plainBacks=walks=>(walks||[]).filter(w=>w.look==='brick').map(w=>({a:[w.a[0]-w.out[0]*w.depth,w.a[1]-w.out[1]*w.depth],b:[w.b[0]-w.out[0]*w.depth,w.b[1]-w.out[1]*w.depth],out:w.out}));
export function createFacade(faces,spec,shops=null,walks=null){setShopFronts([...(shops||[]),...plainBacks(walks)]);spec=overShops(faces,spec,shops,walks);
 const c={glass:linear(spec.windows.glass),frame:linear(spec.windows.frame),trim:linear(spec.trim||spec.windows.frame),
  shop:linear('#30363a'),band:linear(spec.ground?.band||'#2e3134'),groundFrame:linear(spec.ground?.frame||'#2b2d2f'),
  awning:linear(spec.ground?.awning||'#2b2d2f'),canopy:linear(spec.ground?.canopy||'#2b2d2f'),door:linear(spec.door||'#3a2a20'),lower:spec.wallLower&&linear(spec.wallLower),cornice:linear(spec.cornice||spec.trim||spec.wall)};
 c.plinth=linear(spec.plinth||'#5d5a55');c.pilaster=spec.pilasters?linear(spec.pilasters.colour):null;c.rail=linear(spec.rail||'#3a3f42');c.shutter=spec.windows.shutters?linear(spec.windows.shutters):null;c.surround=linear(spec.surround||spec.cornice||spec.trim||spec.windows.frame);
 const G=new Batch(),B=new Batch();let windows=0;c.signs=[];
 if(spec.small){
  // the door goes in the longest stretch of wall that can take it whole
  const walls=faces.filter(f=>Math.abs(f.normal.y)<=.12).map(f=>new FaceFrame(f)).filter(F=>F.s1-F.s0>=1.2&&F.y1-F.y0>=1.2);let at=null;
  for(const F of walls){const h=Math.min(2.02,F.y1-F.y0-.4);if(h<SMALL_FRONT.door)continue;
   for(const [a,b] of runs(F,F.y0+1,[F.s0,F.s1])){if(b-a<1.5||(at&&b-a<=at.w))continue;const half=(b-a)/2,s=(a+b)/2+(hash(F.s0,F.d)-.5)*2*Math.min(half*.4,Math.max(0,half-.8));if(F.rect(s-.6,s+.6,F.y0+.1,F.y0+h+.1))at={F,s,w:b-a};}}
  // windows by the walls' own height, as the far shell's shader decides (shell-colors.js shellHeightAttribute): the model's
  // walls reach down to the lowest ground under the part, so a part listed at 2.8 m can stand 3.3 m over the pavement
  const tall=Math.max(0,...walls.map(F=>F.y1-F.y0))>=SMALL_FRONT.windowsFrom;
  for(const F of walls)windows+=smallFront(F,G,B,spec,c,at?.F===F?at.s:null,tall);
  return {triangles:G.triangles+B.triangles,glass:G.finish(),relief:B.finish(),signs:null,windows};
 }
 // A front of one storey, 4 m and more (a pavilion, a kiosk, a hall): one street door for the whole part, in the middle of
 // its widest run of wall that takes the doorway whole. It had a window a wall and no way in (439,-611, 2026-12-25).
 let lone=null;if(spec.storeys===1&&spec.estimated&&spec.ground?.type==='solid')for(const face of faces){if(Math.abs(face.normal.y)>.12)continue;const F=new FaceFrame(face);if(F.s1-F.s0<2.5||F.y1-F.y0<3.2)continue;
  for(const [a,b] of runs(F,F.y0+1.2,[F.s0,F.s1])){if(b-a<3.1||lone&&b-a<=lone.w)continue;const s=(a+b)/2;if(F.rect(s-.95,s+.95,F.y0+.1,F.y0+2.95))lone={face,s,w:b-a};}}
 const levels=buildingLevels(faces,spec); // the building's floors, the same on every wall (LEVELS above)
 const shafts=[]; // pilasters set so far (where, and which way their wall looks): two faces of one front meet at a slight bend, and each end got its own
 for(const face of faces){
  const F=new FaceFrame(face),width=F.s1-F.s0,height=F.y1-F.y0;
  if(height<2.4||Math.abs(face.normal.y)>.12)continue;
  // A strip of wall too narrow for a window (the side of a bay, a pier, what is left between two volumes) still wears the
  // lower floors' cladding: the 1904 house on Gammel Strand stood on panels of grey granite with strips of red brick between.
  if(width<2.5){if(c.lower&&width>=.2){const low=faceBands(levels,spec,F);if(low.length&&low[0].index===0){const top=low[Math.min(low.length-1,spec.lowerStoreys-1)].y1;if(top-F.y0>1&&F.rect(F.s0+.03,F.s1-.03,F.y0+.3,top-.1))slab(F,B,(F.s0+F.s1)/2,(F.y0+top)/2,.0,width+LOWER_LAP,top-F.y0,.02,c.lower);}}continue;}
  const bands=faceBands(levels,spec,F);
  const rowDoors=[]; // [s, top] of a row's doors on this face (spec.doorEvery): the upper floor's window gives way where one would stand in a door's head
  let doorAt=null; // this face's street door: the plinth stops either side of it (it ran across the door, 1 cm in front of the leaves)
  // A differently clad base (granite, brick) over the lower storeys.
  if(c.lower&&bands.length&&bands[0].index===0){const top=bands[Math.min(bands.length-1,spec.lowerStoreys-1)].y1;for(const [a,b] of runs(F,F.y0+1,[F.s0,F.s1]))slab(F,B,(a+b)/2,(F.y0+top)/2,.0,b-a+LOWER_LAP,top-F.y0,.02,c.lower);}
  // Pilasters seen on a front (house-colours.json front.pilasters; Højbro Plads 21): a flat shaft between the windows from the
  // given floor up to the frieze, three flutes down it, a block for its foot and one for its head. They stand on the windows'
  // own bays (bays above), so every window has one either side.
  // Their head is the top floor's own top, not the wall's: the model's wall runs on up into the dormers' fronts, and shafts
  // measured to the wall's top stood only under the dormers and ran up into them (three of seven, the first picture).
  // Over the heads a plain band along the wall, which they carry.
  if(c.pilaster&&bands.length>spec.pilasters.from){const P=spec.pilasters,pitch=storeyStyle(spec,P.from,spec.storeys).pitch,n=bays(F.s0,F.s1,pitch).length,last=bands.filter(q=>q.index<spec.storeys).at(-1),y0=bands[P.from].y0+.12,y1=Math.min(F.y1-PILASTER.under,last.y1-.02),w=P.width,dark=c.pilaster.clone().multiplyScalar(PILASTER.flute);let set=0;
   // one only beside a bay that takes a window: on a wall in pieces (the 1904 house's quay front) shafts stood in pairs with bare brick between them
   const ww=storeyStyle(spec,P.from,spec.storeys).width,ym=(bands[P.from].y0+bands[P.from].y1)/2,bay=k=>{if(k<0||k>=n)return false;const cc=(F.s0+F.s1)/2+(k-(n-1)/2)*pitch;return F.rect(cc-ww/2-.2,cc+ww/2+.2,ym-.9,ym+.9);};
   if(n&&y1-y0>3)for(let i=0;i<=n;i++){const s=Math.max(F.s0+w/2+.1,Math.min(F.s1-w/2-.1,(F.s0+F.s1)/2+(i-n/2)*pitch));if(!F.rect(s-w/2,s+w/2,y0,y1)||!(bay(i-1)||bay(i)))continue;
    const x=F.nx*F.d+F.nz*s,z=F.nz*F.d-F.nx*s;if(shafts.some(q=>Math.hypot(q[0]-x,q[1]-z)<PILASTER.apart&&q[2]*F.nx+q[3]*F.nz>.9))continue;shafts.push([x,z,F.nx,F.nz]);set++;
    slab(F,B,s,(y0+y1)/2,0,w,y1-y0,PILASTER.proud,c.pilaster);slab(F,B,s,y0+.14,0,w+.14,.28,PILASTER.proud+.05,c.cornice);slab(F,B,s,y1-.17,0,w+.2,.34,PILASTER.proud+.07,c.cornice);
    for(const dx of [-w/4,0,w/4])flat(F,B,s+dx,(y0+y1)/2,PILASTER.proud+.004,.04,y1-y0-.95,dark);}
   if(set&&F.y1-y1>PILASTER.band+.1)for(const [a,b2] of runs(F,y1+PILASTER.band/2,[F.s0,F.s1]))if(b2-a>1&&F.rect(a+.05,b2-.05,y1,y1+PILASTER.band))slab(F,B,(a+b2)/2,y1+PILASTER.band/2,0,b2-a,PILASTER.band,PILASTER.proud+.1,c.cornice);}
  for(const band of bands){
   if(band.index===0&&band.eaves&&spec.doorEvery>0&&spec.storeys>1&&spec.ground?.type==='solid'&&spec.estimated){
    // A row of small houses (Nyboder, a seen front's `doorEvery`): a door to every house, in every so-many-th bay in place of
    // its window, a plain board door with a light over it where the floor above leaves room. Each by the wall's own foot there.
    const st0=storeyStyle(spec,spec.storeyWindows?.[0]?0:1,spec.storeys),every=Math.max(2,Math.round(spec.doorEvery)),taken=shopSpans(F),D=ROW_DOOR,whU=Math.min(storeyStyle(spec,1,spec.storeys).height,band.eaves.h-.7);
    const spots=bays(F.s0,F.s1,st0.pitch).filter((_,i)=>i%every===every>>1).filter(s=>{const y0=eavesAt(F,s,band.eaves).base;return F.rect(s-D.w/2-.1,s+D.w/2+.1,y0+.05,y0+D.h+.1)&&!taken.some(([p,q])=>s+.7>p&&s-.7<q);});
    windows+=upperStorey(F,G,B,band,st0,c,null,null,[...taken,...spots.map(s=>[s-.3,s+.3])]);
    for(const s of spots){const y0=eavesAt(F,s,band.eaves).base,up=eavesAt(F,s,band.eaves,1,whU),light=up.y-up.h/2>=y0+D.h+D.light+.2;
     flat(F,B,s,y0+(D.h+.06)/2,.05,D.w+.14,D.h+.06,c.frame);flat(F,B,s,y0+D.h/2,.065,D.w,D.h,c.door);for(const dx of [-D.w/4,D.w/4])flat(F,B,s+dx,y0+D.h/2,.07,.02,D.h-.12,c.door.clone().multiplyScalar(.78)); // the frame, the leaf, its boards
     if(light){flat(F,B,s,y0+D.h+.06+(D.light+.08)/2,.05,D.w+.14,D.light+.08,c.frame);pane(F,G,s,y0+D.h+.08+D.light/2,D.w,D.light,c.glass);}
     slab(F,B,s,y0+.06,0,D.w+.4,.12,.3,c.plinth);rowDoors.push([s,y0+D.h+(light?D.light+.16:.06)]);}
    continue;}
   if(band.index===0&&(spec.storeys>1||lone?.face===face)&&spec.ground?.type==='solid'&&spec.estimated){
    // Estimated fronts: windows on the ground floor too, and a street door in the widest run.
    const taken=shopSpans(F);let best=null;for(const [a,b] of cutRuns(runs(F,band.y0+1.2,[F.s0,F.s1]),taken))if(!best||b-a>best[1]-best[0])best=[a,b]; // the street door stands clear of the shops
    // Off the middle by up to a fifth of the run, but its surround kept 0.6 m off either end: on a narrow front (a
    // one-bay house by Højbro Plads) the door stood against the corner, its frame on the edge of the wall.
    const half=best?(best[1]-best[0])/2:0;let door=best&&half>1.5?(best[0]+best[1])/2+((F.s0*7.3)%1-.5)*2*Math.min(half*.4,Math.max(0,half-1.55)):null;
    // the whole doorway (surround, cornice, step) on this wall: one tested at a single height hung off a corner or a bend
    // in the front, and the door stood turned against the wall beside it
    const floor=s=>band.eaves?eavesAt(F,s,band.eaves).base:band.y0; // a front counted from the eaves: the floor's level where the door stands
    if(door!==null&&!F.rect(door-.95,door+.95,floor(door)+.1,floor(door)+2.95))door=null;
    if(spec.storeys===1)door=lone.s; // the one door of a one-storey front, found above
    if(spec.fromEaves)door=null; // a row counted from the eaves has its doors along its fronts (doorEvery): the town-house door this puts on a wall stood on a ledge half a door's height over the pavement at a row's gable end (Suensonsgade's east end, the helper on ship 236)
    windows+=upperStorey(F,G,B,band,storeyStyle(spec,spec.storeys>1&&!spec.storeyWindows?.[0]?1:0,spec.storeys),c,door,null,taken); // the ground floor's windows are the first floor's, unless its own were seen (storeyWindows[0]: a station's tall round-headed ones under a floor of small windows)
    if(door!==null){const s=door,y0=floor(s);doorAt=s;
     // Street door: stone surround, two panelled leaves set back in it, a glazed fanlight and a step.
     for(const dx of [-.74,.74])slab(F,B,s+dx,y0+1.4,0,.18,2.8,.14,c.surround);slab(F,B,s,y0+2.86,0,1.66,.16,.18,c.cornice);
     flat(F,B,s,y0+1.12,.07,1.3,2.24,c.door);flat(F,B,s,y0+1.12,.08,.04,2.2,linear('#1c1410')); // 7 cm proud: the model's walls are not perfectly flat, and a leaf at 2 cm vanished into the brick
     for(const dx of [-.33,.33])for(const [py,ph] of [[.62,.8],[1.62,.9]])flat(F,B,s+dx,y0+py,.085,.42,ph,c.door.clone().multiplyScalar(1.25));
     pane(F,G,s,y0+2.5,1.3,.42,c.glass);flat(F,B,s,y0+2.27,.04,1.32,.06,c.surround);
     slab(F,B,s,y0+.07,0,1.8,.14,.42,c.plinth);}
    continue;}
   if(band.index===0&&spec.storeys>1){windows+=groundStorey(F,G,B,band,spec.ground,c);continue;}
   // Balconies on newer blocks: a slab and a front rail on every other bay.
   if(spec.balconies&&band.index>=1&&width>6)bays(F.s0,F.s1,spec.windows.pitch*2,1).forEach((s,i)=>{if(!F.rect(s-1.3,s+1.3,band.y0+.1,band.y0+1.2))return;
    slab(F,B,s,band.y0+.05,0,2.6,.16,1.35,c.trim);slab(F,B,s,band.y0+.62,1.3,2.6,.95,.05,spec.balconyGlass?c.glass:c.rail);});
   {const st=storeyStyle(spec,band.index,spec.storeys),wh=Math.min(st.height,band.y1-band.y0-.7),over=band.eaves&&rowDoors.length?rowDoors.filter(([s,top])=>{const E=eavesAt(F,s,band.eaves,band.index,wh);return E.y-E.h/2<top+.08;}).map(([s])=>[s-.3,s+.3]):null; // a row's low wall: no window in a door's head
   windows+=upperStorey(F,G,B,band,{...st,hood:band.index===1&&spec.material!=='glass'&&spec.windows.shape!=='ribbon'&&!spec.modern},c,null,null,over?.length?over:null);}
   // String course between storeys of masonry fronts.
   if(band.index===1&&spec.material!=='glass'&&!band.eaves)for(const [a,b] of runs(F,band.y0+.1,[F.s0,F.s1]))slab(F,B,(a+b)/2,band.y0,.0,b-a,.22,.12,c.cornice); // not on a front counted from the eaves: its windows follow the wall's own top, and a level course ran through them at the low end of Nyboder's rows
  }
  if(spec.storeys===1&&spec.ground?.type==='glass')windows+=groundStorey(F,G,B,{y0:F.y0,y1:F.y1-.3},spec.ground,c);
  // Cornice along the top edge: frieze, a projecting crown and a shadow line under it.
  if(spec.cornice||spec.material!=='glass')for(const [a,b] of runs(F,F.y1-.4,[F.s0,F.s1])){if(!F.rect(a,b,F.y1-(height>6?.8:.44),F.y1-.1))continue; // along a level top only: under a gable's sloping edge the crown hung in the air past the wall
   slab(F,B,(a+b)/2,F.y1-.22,.0,b-a+.1,.44,spec.cornice?.42:.18,c.cornice);
   if(spec.material!=='glass'&&height>6){slab(F,B,(a+b)/2,F.y1-.62,0,b-a,.36,.1,c.cornice);slab(F,B,(a+b)/2,F.y1-.03,.0,b-a+.2,.08,spec.cornice?.58:.3,c.cornice);}}
  // Plinth: a darker stone base along the street.
  // The plinth stops under the shop windows' sills (0.45 m): at 0.7 m its front, 8 cm out, lay in the panes' own plane and the
  // bottom of every shop front flickered as a dark jagged bar.
  if(spec.material!=='glass'&&height>4&&!spec.fromEaves /* a front counted from the eaves stands on a sloping street: no level plinth from the wall's lowest point */){const ph=spec.ground?.type==='glass'?0:spec.ground&&spec.ground.type!=='solid'?.44:.7;if(ph)for(const [a0,b0] of cutRuns(runs(F,F.y0+.4,[F.s0,F.s1]),shopSpans(F)) /* the house's plinth stops at a shop front: 8 cm proud, it ran across the shop's own plinth and the foot of its door */)for(const [a,b] of doorAt===null?[[a0,b0]]:[[a0,Math.min(b0,doorAt-.9)],[Math.max(a0,doorAt+.9),b0]])if(b-a>.3)ledge(F,B,(a+b)/2,F.y0+ph/2,0,b-a,ph,.08,c.plinth);}
 }
 // Curved walls: windows along each chain of narrow facets (curvedWalls above), on the storeys above the ground and on
 // the ground floor of a front that has windows there; a glazed band runs over every facet of the chain.
 if(spec.estimated&&spec.windows.shape!=='none'){const ribbon=spec.windows.shape==='ribbon',bent=curvedWalls(faces,spec.windows.pitch,spec.windows.width);
  for(const [face,bay] of bent){if(!bay.bay&&!ribbon)continue;const F=new FaceFrame(face),height=F.y1-F.y0;
   for(const band of faceBands(levels,spec,F)){const ground=band.index===0&&spec.storeys>1;if(ground&&spec.ground?.type!=='solid')continue;const st=storeyStyle(spec,ground?1:band.index,spec.storeys); // on the ground floor where the front has windows there (a solid ground storey), not across shop fronts
    windows+=upperStorey(F,G,B,band,{...st,width:Math.min(st.width,bay.width),hood:false},c,null,[bay.s]);}}}
 const signs=c.signs.length?mergeGeometries(c.signs.map(g=>g.index?g.toNonIndexed():g)):null;c.signs.forEach(g=>g.dispose());if(signs){signs.computeVertexNormals();signs.computeBoundingSphere();}
 return {triangles:G.triangles+B.triangles,glass:G.finish(),relief:B.finish(),signs,windows};
}

// Materials for the two batches; the shell itself keeps the building's own material.
export function facadeMaterials(){
 // Depth offsets: the model's LOD2 walls are not flat, and where one stood the 8 cm a pane is set proud of its face, glass and
 // wall fought over the same depth and the shop fronts flickered as you drove past (brick showing through the glass in bands).
 return {glass:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.1,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}),relief:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})};
}
