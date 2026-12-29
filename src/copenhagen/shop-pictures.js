// Shop pictures painted on a canvas: the display in a shop window (one bay a pane) and the wall behind a room's counter.
// "they looks like the utmost shit.. even if it's just an image, like to look more real.. why are you going only for
// the roblox cheap ass boxy look?" (Daniel, 29 Dec 2026, of KAPPEN's window: flat silhouettes of suits on a white
// ground, one picture stretched across the whole front). What is painted here has what the flat ones lacked: bodies and
// cloth with a lit and a shaded side, folds, soft shadows where a thing stands, lamps that light a patch of wall, a room
// seen out of focus behind the display, a wooden floor that runs back, and the street's light on the glass.
// Painted in code: nothing here is any real shop's, no name, no mark, no photograph. Browser only (a canvas).
export const PICTURE={bays:4,unit:512}; // a display is `bays` squares side by side, each one pane's; a wall is two squares wide

const TAU=Math.PI*2;
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mix=(a,b,t)=>{const x=hex(a),y=hex(b);return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('');};
const rgba=(h,a)=>{const [r,g,b]=hex(h);return `rgba(${r},${g},${b},${a})`;};
const lcg=seed=>{let s=(seed>>>0)||1;return()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296;};

// a warm pool of light on whatever is there
function glow(g,x,y,rx,ry,a=.4,col='#fff1d2'){g.save();g.globalCompositeOperation='screen';g.translate(x,y);g.scale(1,ry/rx);const r=g.createRadialGradient(0,0,0,0,0,rx);r.addColorStop(0,rgba(col,a));r.addColorStop(.6,rgba(col,a*.35));r.addColorStop(1,rgba(col,0));g.fillStyle=r;g.beginPath();g.arc(0,0,rx,0,TAU);g.fill();g.restore();}
// the soft dark patch under a thing that stands on a floor
function contact(g,x,y,rx,ry,a=.4){g.save();g.translate(x,y);g.scale(1,ry/rx);const r=g.createRadialGradient(0,0,0,0,0,rx);r.addColorStop(0,`rgba(0,0,0,${a})`);r.addColorStop(.55,`rgba(0,0,0,${a*.45})`);r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.beginPath();g.arc(0,0,rx,0,TAU);g.fill();g.restore();}
// A shape filled in its colour and then given a round body: a shaded left and right side, a lit band off the middle,
// darker towards its foot. trace() draws the path.
function solid(g,trace,col,x0,x1,y0,y1,{side=.4,lit=.13,foot=.2,turn=.4}={}){
 trace();g.fillStyle=col;g.fill();g.save();trace();g.clip();
 let l=g.createLinearGradient(x0,0,x1,0);l.addColorStop(0,`rgba(0,0,0,${side*.8})`);l.addColorStop(Math.max(.05,turn-.2),'rgba(0,0,0,0)');l.addColorStop(turn,`rgba(255,255,255,${lit})`);l.addColorStop(Math.min(.95,turn+.22),'rgba(0,0,0,0)');l.addColorStop(1,`rgba(0,0,0,${side})`);g.fillStyle=l;g.fillRect(x0-2,y0-2,x1-x0+4,y1-y0+4);
 l=g.createLinearGradient(0,y0,0,y1);l.addColorStop(0,'rgba(255,255,255,.07)');l.addColorStop(.3,'rgba(0,0,0,0)');l.addColorStop(1,`rgba(0,0,0,${foot})`);g.fillStyle=l;g.fillRect(x0-2,y0-2,x1-x0+4,y1-y0+4);g.restore();
}
const line=(g,pts,col,w)=>{g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);g.stroke();};

const BUILD=.78; // a dummy's breadth: the widths below were drawn for a figure a quarter wider than a person is (the first picture: shoulders like a door)
// --- what stands in a window ---------------------------------------------------------------------------------------
// A shop dummy, x its middle, y its feet, h its height. look: {top:'jacket'|'coat'|'knit'|'shirt'|'dress'|'blouse',
// cloth, legs:'trousers'|'skirt'|'none', lower, shirt, tie, skin}
function dummy(g,x,y,h,look){
 const X=u=>x+u*h*BUILD,Y=t=>y-h+t*h,skin=look.skin||'#e9e3d8',cloth=look.cloth,lower=look.lower||mix(cloth,'#000000',.15),sw=look.top==='dress'||look.top==='blouse'?.108:.132;
 contact(g,x,y+h*.004,h*.2,h*.028,.5);
 // the stand's plate under the feet
 g.fillStyle='rgba(30,30,32,.55)';g.beginPath();g.ellipse(x,y+h*.002,h*.11,h*.014,0,0,TAU);g.fill();
 // legs
 if(look.legs==='trousers')for(const s of [-1,1]){const a=s*.012,b=s*.108,leg=()=>{g.beginPath();g.moveTo(X(a),Y(.5));g.lineTo(X(b),Y(.5));g.quadraticCurveTo(X(s*.1),Y(.74),X(s*.082),Y(.955));g.lineTo(X(s*.022),Y(.955));g.quadraticCurveTo(X(s*.03),Y(.74),X(a),Y(.5));g.closePath();};
   solid(g,leg,lower,X(Math.min(a,b)),X(Math.max(a,b)),Y(.5),Y(.955),{side:.42,lit:.1,turn:s<0?.45:.4});line(g,[[X(s*.062),Y(.54)],[X(s*.054),Y(.94)]],'rgba(255,255,255,.1)',h*.004); // the crease
   const shoe=()=>{g.beginPath();g.moveTo(X(s*.018),Y(.955));g.lineTo(X(s*.086),Y(.955));g.quadraticCurveTo(X(s*.104),Y(.975),X(s*.1),Y(.998));g.lineTo(X(s*.012),Y(.998));g.quadraticCurveTo(X(s*.008),Y(.97),X(s*.018),Y(.955));g.closePath();};solid(g,shoe,look.shoes||'#2a1d16',X(Math.min(s*.008,s*.104)),X(Math.max(s*.008,s*.104)),Y(.955),Y(.998),{side:.3,lit:.25,foot:.1});}
 else{ // a dummy's own legs under a skirt or a dress, or a pole
  for(const s of [-1,1]){const leg=()=>{g.beginPath();g.moveTo(X(s*.02),Y(.6));g.lineTo(X(s*.07),Y(.6));g.quadraticCurveTo(X(s*.06),Y(.8),X(s*.046),Y(.965));g.lineTo(X(s*.022),Y(.965));g.quadraticCurveTo(X(s*.022),Y(.8),X(s*.02),Y(.6));g.closePath();};solid(g,leg,skin,X(Math.min(s*.02,s*.07)),X(Math.max(s*.02,s*.07)),Y(.6),Y(.965),{side:.3,lit:.2});
   const shoe=()=>{g.beginPath();g.moveTo(X(s*.018),Y(.962));g.lineTo(X(s*.05),Y(.962));g.quadraticCurveTo(X(s*.072),Y(.98),X(s*.07),Y(.998));g.lineTo(X(s*.014),Y(.998));g.closePath();};solid(g,shoe,look.shoes||'#1f1a18',X(Math.min(s*.014,s*.072)),X(Math.max(s*.014,s*.072)),Y(.962),Y(.998),{side:.3,lit:.25,foot:.1});}
  if(look.legs==='skirt'){const sk=()=>{g.beginPath();g.moveTo(X(-.085),Y(.44));g.lineTo(X(.085),Y(.44));g.quadraticCurveTo(X(.13),Y(.58),X(.14),Y(.7));g.lineTo(X(-.14),Y(.7));g.quadraticCurveTo(X(-.13),Y(.58),X(-.085),Y(.44));g.closePath();};solid(g,sk,lower,X(-.14),X(.14),Y(.44),Y(.7),{side:.4,lit:.12});folds(g,X,Y,-.12,.12,.47,.695,7,.5);}
 }
 // arms (behind the body's edge), hands
 const sleeve=look.top==='dress'?null:look.top==='blouse'?mix(cloth,'#ffffff',.05):cloth,cuff=look.top==='knit'||look.top==='coat'||look.top==='jacket'?.5:.46;
 for(const s of [-1,1]){const o=s*sw,arm=()=>{g.beginPath();g.moveTo(X(o-s*.012),Y(.168));g.quadraticCurveTo(X(o+s*.05),Y(.19),X(o+s*.052),Y(.3));g.lineTo(X(o+s*.06),Y(cuff));g.lineTo(X(o+s*.012),Y(cuff));g.quadraticCurveTo(X(o-s*.004),Y(.34),X(o-s*.022),Y(.25));g.closePath();};
  solid(g,arm,sleeve||skin,X(Math.min(o-s*.022,o+s*.06)),X(Math.max(o-s*.022,o+s*.06)),Y(.168),Y(cuff),{side:.45,lit:.12,turn:s<0?.5:.38});
  const hand=()=>{g.beginPath();g.moveTo(X(o+s*.018),Y(cuff));g.lineTo(X(o+s*.056),Y(cuff));g.quadraticCurveTo(X(o+s*.062),Y(cuff+.035),X(o+s*.04),Y(cuff+.052));g.quadraticCurveTo(X(o+s*.018),Y(cuff+.04),X(o+s*.018),Y(cuff));g.closePath();};solid(g,hand,skin,X(Math.min(o+s*.018,o+s*.062)),X(Math.max(o+s*.018,o+s*.062)),Y(cuff),Y(cuff+.052),{side:.3,lit:.2});
  if(look.top==='jacket'||look.top==='coat'){g.fillStyle=look.shirt||'#f1ede4';g.fillRect(X(Math.min(o+s*.016,o+s*.058)),Y(cuff-.004),h*.042,h*.008);}} // a finger of shirt cuff
 // neck and head
 const neck=()=>{g.beginPath();g.moveTo(X(-.026),Y(.1));g.lineTo(X(.026),Y(.1));g.lineTo(X(.034),Y(.165));g.lineTo(X(-.034),Y(.165));g.closePath();};solid(g,neck,skin,X(-.034),X(.034),Y(.1),Y(.165),{side:.45,lit:.15});
 const head=()=>{g.beginPath();g.ellipse(x,Y(.062),h*.04,h*.061,0,0,TAU);};head();g.fillStyle=skin;g.fill();g.save();head();g.clip();{const rg=g.createRadialGradient(x-h*.014,Y(.042),h*.004,x,Y(.064),h*.072);rg.addColorStop(0,'rgba(255,255,255,.5)');rg.addColorStop(.4,'rgba(255,255,255,0)');rg.addColorStop(1,'rgba(0,0,0,.45)');g.fillStyle=rg;g.fillRect(x-h*.06,Y(0)-2,h*.12,h*.14);}g.restore(); // a smooth egg of a head, lit from above left
 {const l=g.createLinearGradient(0,Y(.105),0,Y(.14));l.addColorStop(0,'rgba(0,0,0,.4)');l.addColorStop(1,'rgba(0,0,0,0)');g.save();neck();g.clip();g.fillStyle=l;g.fillRect(x-h*.05,Y(.1),h*.1,h*.05);g.restore();} // the chin's shade on the neck
 // the body
 const hem=look.top==='coat'?.74:look.top==='dress'?.72:look.top==='knit'?.5:look.top==='jacket'?.52:.47,wide=look.top==='coat'?.14:look.top==='dress'?.19:.118,waist=look.top==='dress'||look.top==='blouse'?.074:look.top==='coat'?.118:.104;
 const body=()=>{g.beginPath();g.moveTo(X(-.034),Y(.15));g.quadraticCurveTo(X(-sw*.7),Y(.15),X(-sw),Y(.172));g.quadraticCurveTo(X(-sw+.012),Y(.26),X(-waist),Y(.39));g.quadraticCurveTo(X(-wide*.86),Y((hem+.39)/2),X(-wide),Y(hem));g.lineTo(X(wide),Y(hem));g.quadraticCurveTo(X(wide*.86),Y((hem+.39)/2),X(waist),Y(.39));g.quadraticCurveTo(X(sw-.012),Y(.26),X(sw),Y(.172));g.quadraticCurveTo(X(sw*.7),Y(.15),X(.034),Y(.15));g.closePath();};
 solid(g,body,cloth,X(-Math.max(sw,wide)),X(Math.max(sw,wide)),Y(.15),Y(hem),{side:.46,lit:.14,foot:.22});
 if(look.top==='dress'){folds(g,X,Y,-wide*.92,wide*.92,.42,hem-.004,9,.6);line(g,[[X(-waist*.98),Y(.39)],[X(waist*.98),Y(.39)]],rgba(mix(cloth,'#000000',.5),.7),h*.012);
  g.fillStyle=skin;g.beginPath();g.moveTo(X(-.03),Y(.15));g.quadraticCurveTo(X(0),Y(.215),X(.03),Y(.15));g.closePath();g.fill();} // a round neckline
 if(look.top==='jacket'||look.top==='coat'){const v=look.top==='coat'?.3:.33;
  g.fillStyle=look.shirt||'#f1ede4';g.beginPath();g.moveTo(X(-.032),Y(.15));g.lineTo(X(.032),Y(.15));g.lineTo(X(.004),Y(v));g.closePath();g.fill();
  if(look.tie){const tie=()=>{g.beginPath();g.moveTo(X(-.011),Y(.158));g.lineTo(X(.011),Y(.158));g.lineTo(X(.016),Y(v-.05));g.lineTo(X(.004),Y(v-.012));g.lineTo(X(-.01),Y(v-.05));g.closePath();};solid(g,tie,look.tie,X(-.012),X(.018),Y(.158),Y(v),{side:.3,lit:.2});}
  else if(look.scarf){const sc=()=>{g.beginPath();g.moveTo(X(-.04),Y(.135));g.quadraticCurveTo(X(0),Y(.2),X(.04),Y(.135));g.lineTo(X(.046),Y(.17));g.quadraticCurveTo(X(.02),Y(.24),X(.03),Y(.36));g.lineTo(X(-.012),Y(.36));g.quadraticCurveTo(X(-.02),Y(.24),X(-.046),Y(.17));g.closePath();};solid(g,sc,look.scarf,X(-.046),X(.046),Y(.135),Y(.36),{side:.35,lit:.18});}
  for(const s of [-1,1]){const lap=()=>{g.beginPath();g.moveTo(X(s*.034),Y(.148));g.lineTo(X(s*.078),Y(.232));g.lineTo(X(s*.058),Y(.238));g.lineTo(X(.004),Y(v));g.lineTo(X(s*.016),Y(.2));g.closePath();};solid(g,lap,mix(cloth,s<0?'#ffffff':'#000000',s<0?.06:.1),X(Math.min(0,s*.078)),X(Math.max(0,s*.078)),Y(.148),Y(v),{side:.2,lit:.08});line(g,[[X(s*.034),Y(.148)],[X(s*.078),Y(.232)],[X(s*.058),Y(.238)],[X(.004),Y(v)]],rgba(mix(cloth,'#000000',.55),.8),h*.003);}
  line(g,[[X(.004),Y(v)],[X(.01),Y(hem)]],rgba(mix(cloth,'#000000',.6),.85),h*.004); // where the fronts meet
  const rows=look.top==='coat'?[[.36,.43,.5],[-.03,.036]]:[[v+.035,v+.09],[.012]];for(const t of rows[0])for(const u of rows[1]){g.fillStyle=mix(cloth,'#000000',.6);g.beginPath();g.arc(X(u),Y(t),h*.0062,0,TAU);g.fill();g.fillStyle='rgba(255,255,255,.3)';g.beginPath();g.arc(X(u)-h*.002,Y(t)-h*.002,h*.002,0,TAU);g.fill();}
  for(const s of [-1,1])line(g,[[X(s*.036),Y(look.top==='coat'?.53:.445)],[X(s*.092),Y(look.top==='coat'?.535:.45)]],rgba(mix(cloth,'#000000',.55),.8),h*.0036); // pocket flaps
  if(look.top==='jacket'){g.fillStyle='#f3efe6';g.beginPath();g.moveTo(X(.05),Y(.262));g.lineTo(X(.082),Y(.258));g.lineTo(X(.078),Y(.272));g.lineTo(X(.052),Y(.274));g.closePath();g.fill();}} // a pocket square
 if(look.top==='knit'){for(let i=1;i<9;i++)line(g,[[X(-.1+i*.0225),Y(.47)],[X(-.1+i*.0225),Y(.498)]],rgba(mix(cloth,'#000000',.5),.5),h*.0024); // the ribbed hem
  g.strokeStyle=rgba(mix(cloth,'#000000',.45),.8);g.lineWidth=h*.008;g.beginPath();g.moveTo(X(-.034),Y(.152));g.quadraticCurveTo(X(0),Y(.19),X(.034),Y(.152));g.stroke();
  g.fillStyle=look.shirt||'#f1ede4';g.beginPath();g.moveTo(X(-.028),Y(.15));g.quadraticCurveTo(X(0),Y(.18),X(.028),Y(.15));g.closePath();g.fill();}
 if(look.top==='shirt'||look.top==='blouse'){line(g,[[X(0),Y(.16)],[X(.002),Y(hem)]],rgba(mix(cloth,'#000000',.4),.7),h*.003);for(let i=0;i<5;i++){g.fillStyle=rgba(mix(cloth,'#000000',.5),.8);g.beginPath();g.arc(X(.002),Y(.2+i*.052),h*.0035,0,TAU);g.fill();}
  for(const s of [-1,1]){g.fillStyle=mix(cloth,'#ffffff',.12);g.beginPath();g.moveTo(X(s*.034),Y(.148));g.lineTo(X(s*.052),Y(.19));g.lineTo(X(0),Y(.176));g.closePath();g.fill();}}
 // where the sleeves lie on the body: a line of shade
 for(const s of [-1,1])line(g,[[X(s*(sw-.014)),Y(.2)],[X(s*(waist+.004)),Y(.38)]],'rgba(0,0,0,.22)',h*.006);
}
// folds in hanging cloth: thin dark and light lines that spread towards the hem
function folds(g,X,Y,u0,u1,t0,t1,n,a=.5){for(let i=0;i<=n;i++){const u=u0+(u1-u0)*i/n,top=u*.45;g.strokeStyle=i%2?`rgba(255,255,255,${.1*a})`:`rgba(0,0,0,${.24*a})`;g.lineWidth=Math.abs(X(.006)-X(0));g.beginPath();g.moveTo(X(top),Y(t0));g.quadraticCurveTo(X((top+u)/2),Y((t0+t1)/2),X(u),Y(t1));g.stroke();}}

// a low table or a block with things on it
function block(g,x,y,w,h,col){const top=h*.16;contact(g,x,y,w*.62,h*.16,.45);
 g.fillStyle=mix(col,'#000000',.28);g.fillRect(x-w/2,y-h+top,w,h-top);const l=g.createLinearGradient(x-w/2,0,x+w/2,0);l.addColorStop(0,'rgba(0,0,0,.3)');l.addColorStop(.4,'rgba(255,255,255,.06)');l.addColorStop(1,'rgba(0,0,0,.35)');g.fillStyle=l;g.fillRect(x-w/2,y-h+top,w,h-top);
 g.fillStyle=mix(col,'#ffffff',.1);g.beginPath();g.moveTo(x-w/2,y-h+top);g.lineTo(x-w/2+w*.06,y-h);g.lineTo(x+w/2-w*.06,y-h);g.lineTo(x+w/2,y-h+top);g.closePath();g.fill();return y-h+top*.5;}
function foldedStack(g,x,y,w,cols,n,r){for(let k=0;k<n;k++){const yy=y-k*w*.16,c=cols[Math.floor(r()*cols.length)],p=()=>{g.beginPath();g.roundRect(x-w/2+(r()-.5)*w*.04,yy-w*.15,w,w*.15,w*.03);};solid(g,p,c,x-w/2,x+w/2,yy-w*.15,yy,{side:.3,lit:.14,foot:.3});line(g,[[x-w*.32,yy-w*.04],[x+w*.36,yy-w*.04]],'rgba(0,0,0,.18)',w*.012);}}
function shoe(g,x,y,w,col,flip=1){const p=()=>{g.beginPath();g.moveTo(x-flip*w*.5,y);g.lineTo(x-flip*w*.5,y-w*.34);g.quadraticCurveTo(x-flip*w*.3,y-w*.44,x-flip*w*.12,y-w*.3);g.quadraticCurveTo(x+flip*w*.2,y-w*.2,x+flip*w*.44,y-w*.17);g.quadraticCurveTo(x+flip*w*.54,y-w*.1,x+flip*w*.5,y);g.closePath();};
 contact(g,x,y,w*.55,w*.07,.4);solid(g,p,col,x-w*.5,x+w*.54,y-w*.44,y,{side:.28,lit:.3,foot:.25,turn:.5});g.fillStyle=mix(col,'#000000',.55);g.fillRect(x-w*.5,y-w*.05,w*1.02,w*.05);line(g,[[x-flip*w*.1,y-w*.29],[x+flip*w*.12,y-w*.2]],'rgba(255,255,255,.35)',w*.02);}

// --- the room behind, the floor, the lamps, the glass --------------------------------------------------------------
// The shop beyond the display, out of focus: painted small and drawn large. back(q,U): what hangs on its far wall.
function beyond(g,U,wall,back){const n=176,s=document.createElement('canvas');s.width=s.height=n;const q=s.getContext('2d');q.scale(n/U,n/U);
 const w=q.createLinearGradient(0,0,0,U);w.addColorStop(0,mix(wall,'#ffffff',.2));w.addColorStop(.55,wall);w.addColorStop(1,mix(wall,'#000000',.3));q.fillStyle=w;q.fillRect(0,0,U,U);
 back(q,U);g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(s,0,0,U,U);g.restore();
 g.fillStyle='rgba(24,18,12,.2)';g.fillRect(0,0,U,U);}
// the display's own floor: boards running back, lighter where the lamps fall, a dark edge at the glass
function boards(g,U,y0,col,r){let l=g.createLinearGradient(0,y0,0,U);l.addColorStop(0,mix(col,'#000000',.38));l.addColorStop(.35,mix(col,'#000000',.08));l.addColorStop(1,mix(col,'#ffffff',.08));g.fillStyle=l;g.fillRect(0,y0,U,U-y0);
 const vx=U*.5,vy=y0-U*.55,k=(y0-vy)/(U-vy);for(let i=-8;i<=24;i++){const xb=i*U/14,xt=vx+(xb-vx)*k;g.fillStyle=`rgba(${r()<.5?'255,236,200':'30,18,8'},${.05+r()*.07})`;g.beginPath();g.moveTo(xt,y0);g.lineTo(vx+(xb+U/14-vx)*k,y0);g.lineTo(xb+U/14,U);g.lineTo(xb,U);g.closePath();g.fill();line(g,[[xt,y0],[xb,U]],'rgba(30,18,8,.4)',1);}
 l=g.createLinearGradient(0,y0,0,y0+U*.05);l.addColorStop(0,'rgba(0,0,0,.45)');l.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=l;g.fillRect(0,y0,U,U*.05);}
// the lamps over a display (their pools fall on what stands under them), the shade under the fascia, darker corners
function lit(g,U,xs,floor=true){for(const x of xs){glow(g,x,U*.36,U*.26,U*.4,.2);if(floor)glow(g,x,U*.86,U*.2,U*.06,.22);g.fillStyle='#fff6dc';g.beginPath();g.ellipse(x,U*.022,U*.016,U*.008,0,0,TAU);g.fill();glow(g,x,U*.03,U*.06,U*.04,.6);}
 let l=g.createLinearGradient(0,0,0,U*.16);l.addColorStop(0,'rgba(0,0,0,.5)');l.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=l;g.fillRect(0,0,U,U*.16);
 for(const [a,b] of [[0,U*.09],[U,U*.91]]){l=g.createLinearGradient(a,0,b,0);l.addColorStop(0,'rgba(0,0,0,.34)');l.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=l;g.fillRect(Math.min(a,b),0,U*.09,U);}}
// the street on the glass: the sky's pale light at the top, two slanted bands of it across the pane
function glass(g,U,k){g.save();g.globalCompositeOperation='screen';let l=g.createLinearGradient(0,0,0,U*.42);l.addColorStop(0,'rgba(170,196,224,.2)');l.addColorStop(1,'rgba(170,196,224,0)');g.fillStyle=l;g.fillRect(0,0,U,U*.42);
 for(const [a,w,o] of [[.08+.1*(k%3),.17,.05],[.6-.07*(k%2),.06,.035]]){g.fillStyle=`rgba(255,255,255,${o})`;g.beginPath();g.moveTo(U*(a+.2),0);g.lineTo(U*(a+.2+w),0);g.lineTo(U*(a+w-.12),U);g.lineTo(U*(a-.12),U);g.closePath();g.fill();}g.restore();}
let GRAIN=null; // a fine speckle over the whole picture: without it the washes are a vector drawing's
function grain(g,W,H){if(!GRAIN){const n=128,c=document.createElement('canvas');c.width=c.height=n;const q=c.getContext('2d'),d=q.createImageData(n,n),r=lcg(77);for(let i=0;i<n*n;i++){const v=r()<.5?0:255;d.data[i*4]=d.data[i*4+1]=d.data[i*4+2]=v;d.data[i*4+3]=Math.floor(r()*9);}q.putImageData(d,0,0);GRAIN=c;}
 g.save();g.setTransform(1,0,0,1,0,0);g.fillStyle=g.createPattern(GRAIN,'repeat');g.fillRect(0,0,W,H);g.restore();}

// garments on a rail along a wall (in the room beyond, or on a room's own wall)
function rail(g,x0,x1,y,drop,cols,r,{metal='#8c8478',kind='jacket',gap=1}={}){line(g,[[x0,y],[x1,y]],metal,drop*.035);line(g,[[x0,y-drop*.012],[x1,y-drop*.012]],'rgba(255,255,255,.35)',drop*.008);
 for(const x of [x0+drop*.05,(x0+x1)/2,x1-drop*.05])line(g,[[x,y],[x,y-drop*.16]],mix(metal,'#000000',.25),drop*.03); // brackets up to the wall
 const w=drop*.3*gap;for(let x=x0+w*.6;x<x1-w*.5;x+=w*(.62+r()*.16)){const c=cols[Math.floor(r()*cols.length)],hgt=drop*(kind==='dress'?.82+r()*.3:.7+r()*.22),sh=kind==='dress'?.3:.5;
  line(g,[[x,y],[x,y+drop*.05]],metal,drop*.014);line(g,[[x-w*sh,y+drop*.1],[x,y+drop*.05],[x+w*sh,y+drop*.1]],'#a58a63',drop*.02);
  const p=()=>{g.beginPath();g.moveTo(x-w*.1,y+drop*.07);g.lineTo(x+w*.1,y+drop*.07);g.lineTo(x+w*sh,y+drop*.12);if(kind==='dress'){g.quadraticCurveTo(x+w*.26,y+drop*.36,x+w*.56,y+hgt);g.lineTo(x-w*.56,y+hgt);g.quadraticCurveTo(x-w*.26,y+drop*.36,x-w*sh,y+drop*.12);}else{g.lineTo(x+w*.52,y+hgt);g.lineTo(x-w*.52,y+hgt);g.lineTo(x-w*sh,y+drop*.12);}g.closePath();};
  g.save();g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=drop*.06;g.shadowOffsetX=drop*.02;g.shadowOffsetY=drop*.03;p();g.fillStyle=c;g.fill();g.restore();solid(g,p,c,x-w*.56,x+w*.56,y+drop*.07,y+hgt,{side:.5,lit:.14,foot:.25});
  if(kind!=='dress'){line(g,[[x,y+drop*.09],[x+w*.02,y+hgt]],rgba(mix(c,'#000000',.6),.8),drop*.008);line(g,[[x-w*.1,y+drop*.08],[x,y+drop*.3],[x+w*.1,y+drop*.08]],rgba(mix(c,'#ffffff',.25),.6),drop*.01);}}}
// a wall shelf with a shadow under it
function shelf(g,x0,x1,y,t,col){g.fillStyle='rgba(0,0,0,.22)';g.fillRect(x0+t,y+t,x1-x0,t*1.6);const l=g.createLinearGradient(0,y,0,y+t);l.addColorStop(0,mix(col,'#ffffff',.2));l.addColorStop(1,mix(col,'#000000',.3));g.fillStyle=l;g.fillRect(x0,y,x1-x0,t);}
// wall panels: upright fields with a thin shadow line between
function panels(g,U,W,y0,y1,n,col){for(let i=0;i<n;i++){const x=W*i/n,w=W/n,l=g.createLinearGradient(x,0,x+w,0);l.addColorStop(0,'rgba(0,0,0,.1)');l.addColorStop(.06,'rgba(255,255,255,.05)');l.addColorStop(.94,'rgba(0,0,0,0)');l.addColorStop(1,'rgba(0,0,0,.16)');g.fillStyle=l;g.fillRect(x,y0,w,y1-y0);}}

// --- by kind ---------------------------------------------------------------------------------------------------------
const MEN={suits:['#1f2a3d','#2a2d33','#3a3f49','#4b4338','#22303a','#5a5148'],coats:['#3b3128','#27303a','#5b4a3a','#1f2226','#6b5a48'],knits:['#7a2f2a','#2f4a3d','#c9b48a','#33415c','#8a8f96'],ties:['#7a2028','#1d2c4a','#2f5d46','#b08a3c'],wall:'#b9ad9a',floor:'#7a5a3c'};
const WOMEN={dresses:['#b5262b','#1f2226','#d98a9c','#2f5d6b','#c9a23f','#8a5fa0','#e7dccb','#3f6b4f'],tops:['#e9e2d0','#d98a9c','#33415c','#b5562b','#2f5d46'],wall:'#d6c9bd',floor:'#b59a78'};
const MIXED={tops:['#2b3a55','#b5262b','#e9e2d0','#3f6b4f','#c9a23f','#22262b','#8a5fa0','#d98a9c'],wall:'#cfc8ba',floor:'#9a8468'};
const DISPLAYS={
 'clothes:men':(g,U,k,r)=>{const P=MEN,pick=a=>a[Math.floor(r()*a.length)];
  beyond(g,U,P.wall,(q)=>{panels(q,U,U,0,U,5);rail(q,U*.04,U*.96,U*.2,U*.5,[...P.suits,...P.coats],lcg(11+k));shelf(q,U*.02,U*.98,U*.14,U*.014,'#6b5236');glow(q,U*.5,U*.3,U*.5,U*.3,.25);});
  boards(g,U,U*.83,P.floor,r);
  const y=U*.93,h=U*.86;
  if(k%4===0){dummy(g,U*.3,y,h,{top:'jacket',cloth:P.suits[0],legs:'trousers',tie:P.ties[0]});dummy(g,U*.7,y*.995,h*.985,{top:'jacket',cloth:P.suits[3],legs:'trousers',lower:'#3b352d',tie:P.ties[3],shirt:'#dfe6ee'});}
  else if(k%4===1){dummy(g,U*.36,y,h,{top:'coat',cloth:P.coats[0],legs:'trousers',lower:'#2a2d33',scarf:'#8a2f2a'});const t=block(g,U*.76,U*.955,U*.3,U*.26,'#6b5236');foldedStack(g,U*.7,t+U*.012,U*.12,P.knits,4,r);shoe(g,U*.84,t+U*.012,U*.11,'#5b3a24');}
  else if(k%4===2){dummy(g,U*.28,y,h,{top:'knit',cloth:P.knits[1],legs:'trousers',lower:'#6b5f4c',shirt:'#e9e2d0',shoes:'#5b3a24'});dummy(g,U*.7,y*.995,h*.985,{top:'jacket',cloth:P.suits[2],legs:'trousers',tie:P.ties[1]});}
  else{dummy(g,U*.66,y,h,{top:'coat',cloth:P.coats[1],legs:'trousers',lower:'#3a3f49',scarf:'#c9b48a'});const t=block(g,U*.24,U*.955,U*.3,U*.2,'#6b5236');shoe(g,U*.17,t+U*.012,U*.11,'#2a1d16');shoe(g,U*.3,t+U*.012,U*.11,'#6b4426',-1);}
  lit(g,U,k%2?[U*.36,U*.76]:[U*.3,U*.7]);},
 'clothes:dresses':(g,U,k,r)=>{const P=WOMEN;
  beyond(g,U,P.wall,(q)=>{rail(q,U*.04,U*.96,U*.2,U*.5,P.dresses,lcg(21+k),{kind:'dress',metal:'#b8a47c'});glow(q,U*.5,U*.3,U*.5,U*.3,.3);});
  boards(g,U,U*.83,P.floor,r);const y=U*.93,h=U*.84,d=P.dresses;
  if(k%2===0){dummy(g,U*.3,y,h,{top:'dress',cloth:d[k%d.length],legs:'none'});dummy(g,U*.7,y*.995,h*.985,{top:'dress',cloth:d[(k+3)%d.length],legs:'none'});}
  else{dummy(g,U*.34,y,h,{top:'blouse',cloth:P.tops[k%P.tops.length],legs:'skirt',lower:d[(k+1)%d.length]});dummy(g,U*.72,y*.995,h*.985,{top:'dress',cloth:d[(k+5)%d.length],legs:'none'});}
  lit(g,U,[U*.3,U*.7]);},
 'clothes':(g,U,k,r)=>{const P=MIXED,t=P.tops;
  beyond(g,U,P.wall,(q)=>{rail(q,U*.04,U*.96,U*.2,U*.5,t,lcg(31+k),{metal:'#8b8f94'});glow(q,U*.5,U*.3,U*.5,U*.3,.3);});
  boards(g,U,U*.83,P.floor,r);const y=U*.93,h=U*.85;
  if(k%3===0){dummy(g,U*.28,y,h,{top:'knit',cloth:t[k%t.length],legs:'trousers',lower:'#2b3a55',shirt:'#e9e2d0',shoes:'#e9e2d0'});dummy(g,U*.7,y*.995,h*.97,{top:'blouse',cloth:t[(k+2)%t.length],legs:'skirt',lower:'#22262b'});}
  else if(k%3===1){dummy(g,U*.34,y,h*.97,{top:'dress',cloth:t[(k+3)%t.length],legs:'none'});dummy(g,U*.72,y*.995,h,{top:'shirt',cloth:t[(k+2)%t.length],legs:'trousers',lower:'#5f6a78'});}
  else{dummy(g,U*.64,y,h,{top:'jacket',cloth:'#3f4a5c',legs:'trousers',lower:'#c9b48a',shirt:'#f1ede4',shoes:'#5b3a24'});const b=block(g,U*.24,U*.955,U*.3,U*.22,'#b9a583');foldedStack(g,U*.24,b+U*.012,U*.14,t,5,r);}
  lit(g,U,[U*.3,U*.7]);},
 'clothes:folded':(g,U,k,r)=>{const cols=['#2b3a55','#3d5578','#5f7fa6','#22262b','#8a8f96','#e9e2d0','#7a4a2a','#3f6b4f'];
  beyond(g,U,'#c9c2b4',(q)=>{for(let i=0;i<4;i++){const y=U*(.16+i*.15);shelf(q,U*.04,U*.96,y+U*.1,U*.014,'#a58a63');for(let j=0;j<6;j++)foldedStack(q,U*(.13+j*.15),y+U*.1,U*.11,cols,2+((i+j+k)%3),lcg(i*9+j+k));}});
  boards(g,U,U*.83,'#8a7458',r);
  if(k%2){const t=block(g,U*.36,U*.955,U*.5,U*.3,'#a58a63');for(let j=0;j<3;j++)foldedStack(g,U*(.2+j*.16),t+U*.014,U*.14,cols,3+((j+k)%3),r);dummy(g,U*.76,U*.93,U*.84,{top:'shirt',cloth:cols[(k+2)%3],legs:'trousers',lower:cols[0],shoes:'#e9e2d0'});} // nothing that matters in a bay's outer fifth: a narrow pane shows its middle only
  else{const t=block(g,U*.5,U*.955,U*.66,U*.3,'#a58a63');for(let j=0;j<4;j++)foldedStack(g,U*(.27+j*.155),t+U*.014,U*.14,cols,3+((j+k)%3),r);}
  lit(g,U,[U*.3,U*.7]);},
 'clothes:shoes':(g,U,k,r)=>{const cols=['#22262b','#7a4a2a','#b5262b','#e9e2d0','#2b3a55','#c9a23f','#5b3a24','#3f6b4f'];
  beyond(g,U,'#d2ccc0',(q)=>{for(let i=0;i<5;i++){const y=U*(.2+i*.12);shelf(q,U*.04,U*.96,y,U*.012,'#cfc6b4');for(let j=0;j<7;j++)shoe(q,U*(.11+j*.13),y,U*.1,cols[(i*3+j*5+k)%cols.length],j%2?1:-1);}});
  boards(g,U,U*.83,'#9a8a74',r);
  const steps=[[.2,.2],[.5,.34],[.8,.2]];for(const [u,hh] of steps){const t=block(g,U*u,U*.955,U*.26,U*hh,'#e4ddcf');shoe(g,U*(u-.055),t+U*.012,U*.12,cols[Math.floor(r()*cols.length)],1);shoe(g,U*(u+.07),t+U*.014,U*.12,cols[Math.floor(r()*cols.length)],-1);}
  const t=block(g,U*.5,U*.61,U*.2,U*.03,'#e4ddcf');
  lit(g,U,[U*.25,U*.75]);},
};
// --- things for the other shops' windows -----------------------------------------------------------------------------
// a turned thing (a vase, a bottle, a jar): its outline as [u,t] pairs down one side (u: half-width over w, t: 0 top to 1 foot)
function turned(g,x,y,w,h,col,side,{gloss=.5}={}){const p=()=>{g.beginPath();g.moveTo(x-side[0][0]*w,y-h+side[0][1]*h);for(const [u,t] of side)g.lineTo(x-u*w,y-h+t*h);for(const [u,t] of [...side].reverse())g.lineTo(x+u*w,y-h+t*h);g.closePath();};
 contact(g,x,y,w*.75,w*.14,.45);solid(g,p,col,x-w*.5,x+w*.5,y-h,y,{side:.45,lit:.22,foot:.18,turn:.34});g.save();p();g.clip();g.fillStyle=`rgba(255,255,255,${.5*gloss})`;g.beginPath();g.ellipse(x-w*.17,y-h*.62,w*.045,h*.16,-.08,0,TAU);g.fill();g.restore();}
const VASE=[[.14,0],[.12,.08],[.3,.3],[.42,.55],[.36,.85],[.22,1]],BOTTLE=[[.1,0],[.1,.25],[.3,.4],[.3,.95],[.26,1]],JAR=[[.3,0],[.34,.06],[.4,.2],[.4,.9],[.34,1]],URN=[[.3,0],[.22,.1],[.46,.4],[.4,.8],[.16,.9],[.26,1]];
export const SHELF={at:[1.42,1.9,2.36],room:3.05},TURNED={VASE,BOTTLE,JAR,URN,BOWL:[[.5,0],[.46,.3],[.2,.92],[.16,1]]}; // the same outlines turned as bodies in a room (shops.js turn): [half width, height from the top]
function bowl(g,x,y,w,col){const p=()=>{g.beginPath();g.moveTo(x-w/2,y-w*.3);g.quadraticCurveTo(x-w*.42,y,x-w*.14,y);g.lineTo(x+w*.14,y);g.quadraticCurveTo(x+w*.42,y,x+w/2,y-w*.3);g.closePath();};contact(g,x,y,w*.55,w*.08,.4);solid(g,p,col,x-w/2,x+w/2,y-w*.3,y,{side:.4,lit:.25,turn:.36});g.fillStyle=mix(col,'#000000',.45);g.beginPath();g.ellipse(x,y-w*.3,w/2,w*.06,0,0,TAU);g.fill();}
function tableLamp(g,x,y,h,col){turned(g,x,y,h*.34,h*.5,col,URN);line(g,[[x,y-h*.5],[x,y-h*.62]],'#8c8478',h*.02);const p=()=>{g.beginPath();g.moveTo(x-h*.16,y-h);g.lineTo(x+h*.16,y-h);g.lineTo(x+h*.28,y-h*.6);g.lineTo(x-h*.28,y-h*.6);g.closePath();};p();g.fillStyle='#f3e3b8';g.fill();solid(g,p,'#f3e3b8',x-h*.28,x+h*.28,y-h,y-h*.6,{side:.18,lit:.3,turn:.5,foot:0});glow(g,x,y-h*.78,h*.6,h*.5,.5,'#ffe2a0');}
function frame(g,x,y,w,h,cols,r){g.save();g.shadowColor='rgba(0,0,0,.4)';g.shadowBlur=w*.08;g.shadowOffsetY=w*.04;g.fillStyle='#2a2622';g.fillRect(x-w/2,y-h/2,w,h);g.restore();g.fillStyle='#f1ede4';g.fillRect(x-w*.44,y-h*.44,w*.88,h*.88);for(let i=0;i<3;i++){g.fillStyle=rgba(cols[Math.floor(r()*cols.length)],.85);g.beginPath();g.ellipse(x+(r()-.5)*w*.4,y+(r()-.5)*h*.4,w*(.1+r()*.16),h*(.08+r()*.14),r()*3,0,TAU);g.fill();}}
// a jeweller's bust in dark velvet with a chain on it, a ring box, a watch on its stand, a glint
function bust(g,x,y,h,chain){const p=()=>{g.beginPath();g.moveTo(x-h*.09,y-h);g.quadraticCurveTo(x-h*.1,y-h*.78,x-h*.3,y-h*.66);g.quadraticCurveTo(x-h*.34,y-h*.3,x-h*.24,y);g.lineTo(x+h*.24,y);g.quadraticCurveTo(x+h*.34,y-h*.3,x+h*.3,y-h*.66);g.quadraticCurveTo(x+h*.1,y-h*.78,x+h*.09,y-h);g.closePath();};contact(g,x,y,h*.34,h*.05,.5);solid(g,p,'#1d2230',x-h*.34,x+h*.34,y-h,y,{side:.5,lit:.2,turn:.36});
 g.strokeStyle=chain;g.lineWidth=h*.014;g.beginPath();g.moveTo(x-h*.09,y-h*.9);g.quadraticCurveTo(x,y-h*.3,x+h*.09,y-h*.9);g.stroke();g.fillStyle=chain;g.beginPath();g.arc(x,y-h*.6,h*.04,0,TAU);g.fill();glint(g,x-h*.012,y-h*.612,h*.05);}
function glint(g,x,y,s){g.save();g.globalCompositeOperation='screen';g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=Math.max(.6,s*.12);for(const [dx,dy] of [[1,0],[0,1]]){g.beginPath();g.moveTo(x-dx*s,y-dy*s);g.lineTo(x+dx*s,y+dy*s);g.stroke();}g.restore();}
function ringBox(g,x,y,w,metal){const t=block(g,x,y,w,w*.5,'#232838');g.strokeStyle=metal;g.lineWidth=w*.07;g.beginPath();g.arc(x,t-w*.16,w*.16,0,TAU);g.stroke();glint(g,x+w*.1,t-w*.28,w*.14);}
function watch(g,x,y,h,metal){const p=()=>{g.beginPath();g.roundRect(x-h*.1,y-h,h*.2,h,h*.06);};contact(g,x,y,h*.2,h*.04,.45);solid(g,p,'#2a2f3a',x-h*.1,x+h*.1,y-h,y,{side:.4,lit:.2});g.fillStyle=metal;g.beginPath();g.arc(x,y-h*.62,h*.15,0,TAU);g.fill();g.fillStyle='#f3f1ea';g.beginPath();g.arc(x,y-h*.62,h*.115,0,TAU);g.fill();line(g,[[x,y-h*.62],[x,y-h*.7]],'#22262b',h*.018);line(g,[[x,y-h*.62],[x+h*.06,y-h*.6]],'#22262b',h*.018);glint(g,x-h*.06,y-h*.7,h*.06);}
// a screen that shows a picture of its own, on a foot; headphones on a stand; a row of telephones lying on a table
function screen(g,x,y,w,r,{foot=true}={}){const h=w*.6;if(foot){contact(g,x,y,w*.3,w*.04,.45);g.fillStyle='#17191c';g.fillRect(x-w*.03,y-w*.12,w*.06,w*.12);g.beginPath();g.ellipse(x,y,w*.18,w*.025,0,0,TAU);g.fill();}const y1=y-(foot?w*.1:0);
 g.save();g.shadowColor='rgba(0,0,0,.45)';g.shadowBlur=w*.06;g.shadowOffsetY=w*.03;g.fillStyle='#101214';g.beginPath();g.roundRect(x-w/2,y1-h,w,h,w*.02);g.fill();g.restore();
 const a=['#2f6fb5','#e0703a','#3f9a6a','#8a4fb0','#d9a441','#c8402f'],c0=a[Math.floor(r()*a.length)],c1=a[Math.floor(r()*a.length)],l=g.createLinearGradient(x-w/2,y1-h,x+w/2,y1);l.addColorStop(0,c0);l.addColorStop(1,mix(c1,'#000000',.3));g.fillStyle=l;g.fillRect(x-w*.47,y1-h+w*.03,w*.94,h-w*.06);
 g.save();g.beginPath();g.rect(x-w*.47,y1-h+w*.03,w*.94,h-w*.06);g.clip();g.fillStyle='rgba(255,255,255,.22)';g.beginPath();g.ellipse(x-w*.1,y1-h*.25,w*.5,h*.3,-.3,0,TAU);g.fill();g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.moveTo(x-w/2,y1);g.lineTo(x-w*.1,y1-h*.4);g.lineTo(x+w*.2,y1-h*.2);g.lineTo(x+w/2,y1-h*.5);g.lineTo(x+w/2,y1);g.closePath();g.fill();g.restore();glow(g,x,y1-h/2,w*.75,h*.8,.22,c0);}
function headphones(g,x,y,h,col){contact(g,x,y,h*.22,h*.04,.45);line(g,[[x,y],[x,y-h*.72]],'#8c8f94',h*.03);g.fillStyle='#55585c';g.beginPath();g.ellipse(x,y,h*.16,h*.025,0,0,TAU);g.fill();g.strokeStyle=col;g.lineWidth=h*.06;g.beginPath();g.arc(x,y-h*.7,h*.24,Math.PI*1.05,Math.PI*1.95);g.stroke();for(const s of [-1,1]){const p=()=>{g.beginPath();g.ellipse(x+s*h*.24,y-h*.58,h*.08,h*.13,0,0,TAU);};solid(g,p,col,x+s*h*.24-h*.08,x+s*h*.24+h*.08,y-h*.71,y-h*.45,{side:.4,lit:.25});}}
function phones(g,x,y,w,n,r){for(let i=0;i<n;i++){const px=x-w/2+w*(i+.5)/n,pw=w/n*.5,ph=pw*.5;g.fillStyle='#17191c';g.beginPath();g.moveTo(px-pw*.5,y);g.lineTo(px+pw*.5,y);g.lineTo(px+pw*.4,y-ph);g.lineTo(px-pw*.4,y-ph);g.closePath();g.fill();g.fillStyle=['#6fb3e0','#e9b93a','#c8402f','#3f8f58','#b58ae0'][Math.floor(r()*5)];g.beginPath();g.moveTo(px-pw*.42,y-ph*.12);g.lineTo(px+pw*.42,y-ph*.12);g.lineTo(px+pw*.35,y-ph*.9);g.lineTo(px-pw*.35,y-ph*.9);g.closePath();g.fill();}}
DISPLAYS['gadgets:home']=(g,U,k,r)=>{const col=['#3d6f8f','#e3dccb','#b5483a','#6f8f55','#d9a441','#2a2f3a','#f3f1ea','#7a5a8c','#c98a6a'],pick=()=>col[Math.floor(r()*col.length)];
 beyond(g,U,'#d8d1c3',(q)=>{for(let i=0;i<3;i++){const y=U*(.3+i*.18);shelf(q,U*.04,U*.96,y,U*.014,'#b9a583');const rr=lcg(41+i*7+k);for(let j=0;j<8;j++){const x=U*(.1+j*.115),t=(i+j+k)%3;if(t===0)turned(q,x,y,U*.07,U*.11,col[(i*3+j)%col.length],VASE);else if(t===1)bowl(q,x,y,U*.08,col[(i+j*2)%col.length]);else turned(q,x,y,U*.05,U*.1,col[(i*5+j)%col.length],BOTTLE);}}glow(q,U*.5,U*.3,U*.5,U*.3,.3);});
 boards(g,U,U*.83,'#a58a68',r);
 if(k%2===0){const t1=block(g,U*.26,U*.955,U*.34,U*.34,'#e6dfd2'),t2=block(g,U*.7,U*.955,U*.42,U*.2,'#e6dfd2');turned(g,U*.2,t1+U*.014,U*.13,U*.24,pick(),VASE);turned(g,U*.34,t1+U*.014,U*.08,U*.17,pick(),BOTTLE);bowl(g,U*.6,t2+U*.014,U*.16,pick());turned(g,U*.76,t2+U*.014,U*.11,U*.2,pick(),URN);turned(g,U*.86,t2+U*.014,U*.07,U*.12,pick(),JAR);frame(g,U*.74,U*.36,U*.26,U*.32,col,r);}
 else{const t1=block(g,U*.72,U*.955,U*.34,U*.3,'#e6dfd2'),t2=block(g,U*.28,U*.955,U*.42,U*.18,'#e6dfd2');tableLamp(g,U*.72,t1+U*.014,U*.3,pick());turned(g,U*.16,t2+U*.014,U*.1,U*.2,pick(),VASE);bowl(g,U*.3,t2+U*.014,U*.15,pick());turned(g,U*.42,t2+U*.014,U*.07,U*.14,pick(),JAR);frame(g,U*.28,U*.36,U*.24,U*.3,col,r);}
 lit(g,U,[U*.28,U*.72]);};
DISPLAYS['gadgets:jewels']=(g,U,k,r)=>{const gold='#e9c75a',silver='#d5dade';
 beyond(g,U,'#3a3642',(q)=>{for(let i=0;i<4;i++){const x=U*(.14+i*.24);q.fillStyle='#1d2230';q.fillRect(x-U*.09,U*.2,U*.18,U*.26);q.strokeStyle='#8c7a4a';q.lineWidth=U*.008;q.strokeRect(x-U*.09,U*.2,U*.18,U*.26);q.fillStyle=i%2?gold:silver;q.beginPath();q.arc(x,U*.33,U*.045,0,TAU);q.fill();q.fillStyle='#1d2230';q.beginPath();q.arc(x,U*.33,U*.03,0,TAU);q.fill();}glow(q,U*.5,U*.34,U*.5,U*.28,.3,'#ffe6b0');});
 let l=g.createLinearGradient(0,U*.83,0,U);l.addColorStop(0,'#141722');l.addColorStop(1,'#2a2f40');g.fillStyle=l;g.fillRect(0,U*.83,U,U*.17); // a velvet floor to the display
 l=g.createLinearGradient(0,U*.83,0,U*.87);l.addColorStop(0,'rgba(0,0,0,.5)');l.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=l;g.fillRect(0,U*.83,U,U*.04);
 const steps=k%2?[[.22,.3],[.52,.42],[.8,.24]]:[[.2,.24],[.5,.36],[.8,.3]];steps.forEach(([u,hh],i)=>{const t=block(g,U*u,U*.955,U*.26,U*hh,'#232838');const what=(i+k)%3;if(what===0){bust(g,U*u,t+U*.012,U*.26,i%2?silver:gold);}else if(what===1){watch(g,U*(u-.06),t+U*.012,U*.15,gold);watch(g,U*(u+.06),t+U*.012,U*.15,silver);}else{ringBox(g,U*(u-.06),t+U*.014,U*.09,gold);ringBox(g,U*(u+.06),t+U*.014,U*.09,silver);}});
 lit(g,U,[U*.25,U*.75],false);};
DISPLAYS['gadgets']=(g,U,k,r)=>{
 beyond(g,U,'#b9bcc0',(q)=>{const rr=lcg(51+k);for(let i=0;i<2;i++)for(let j=0;j<4;j++)screen(q,U*(.16+j*.23),U*(.34+i*.2),U*.19,rr,{foot:false});});
 boards(g,U,U*.83,'#8f8a80',r);
 if(k%2===0){screen(g,U*.32,U*.9,U*.46,r);const t=block(g,U*.76,U*.955,U*.34,U*.26,'#e9e7e2');headphones(g,U*.7,t+U*.012,U*.2,'#22262b');headphones(g,U*.84,t+U*.012,U*.2,'#c8402f');}
 else{const t=block(g,U*.3,U*.955,U*.44,U*.22,'#e9e7e2');phones(g,U*.3,t+U*.024,U*.4,4,r);screen(g,U*.74,U*.9,U*.4,r);}
 lit(g,U,[U*.3,U*.72]);};
// A window display for a shop of this kind (key as shops.js has it: 'clothes', 'clothes:men', ...). false: none painted
// here, the caller keeps its own picture.
export function paintDisplay(c,key){const D=DISPLAYS[key];if(!D)return false;const g=c.getContext('2d'),U=PICTURE.unit,S=c.height/U;
 for(let k=0;k<PICTURE.bays;k++){g.save();g.setTransform(S,0,0,S,k*c.height,0);g.beginPath();g.rect(0,0,U,U);g.clip();D(g,U,k,lcg(101+k*17+key.length));glass(g,U,k);g.restore();}
 grain(g,c.width,c.height);return true;}

// The wall behind a room's counter, floor to ceiling (the counter hides its foot): two squares wide.
const WALLS={
 'clothes:men':(g,W,H)=>{const P=MEN;base(g,W,H,P.wall,5);cornice(g,W,H);shelf(g,W*.03,W*.97,H*.17,H*.018,'#6b5236');for(let i=0;i<9;i++)foldedStack(g,W*(.08+i*.105),H*.17,W*.06,P.knits,2+(i%3),lcg(i+3));
  rail(g,W*.05,W*.95,H*.25,H*.4,[...P.suits,...P.coats],lcg(5),{gap:.9});cabinet(g,W*.03,W*.97,H*.7,H,'#6b5236');lamps(g,W,H,[.2,.5,.8]);},
 'clothes:dresses':(g,W,H)=>{const P=WOMEN;base(g,W,H,P.wall,0);cornice(g,W,H);rail(g,W*.05,W*.95,H*.2,H*.44,P.dresses,lcg(6),{kind:'dress',metal:'#b8a47c',gap:.9});cabinet(g,W*.03,W*.97,H*.72,H,'#c9b79a');lamps(g,W,H,[.2,.5,.8]);},
 'clothes':(g,W,H)=>{const P=MIXED;base(g,W,H,P.wall,0);cornice(g,W,H);shelf(g,W*.03,W*.97,H*.17,H*.018,'#a58a63');for(let i=0;i<9;i++)foldedStack(g,W*(.08+i*.105),H*.17,W*.06,P.tops,2+(i%3),lcg(i+9));rail(g,W*.05,W*.95,H*.25,H*.4,P.tops,lcg(7),{metal:'#8b8f94',gap:.9});cabinet(g,W*.03,W*.97,H*.7,H,'#b9a583');lamps(g,W,H,[.2,.5,.8]);},
 'clothes:folded':(g,W,H)=>{const cols=['#2b3a55','#3d5578','#5f7fa6','#22262b','#8a8f96','#e9e2d0','#7a4a2a','#3f6b4f'];base(g,W,H,'#cfc8ba',0);cornice(g,W,H);for(let i=0;i<4;i++){const y=H*(.26+i*.15);shelf(g,W*.03,W*.97,y,H*.018,'#a58a63');for(let j=0;j<11;j++)foldedStack(g,W*(.075+j*.085),y,W*.062,cols,2+((i+j)%3),lcg(i*13+j));}cabinet(g,W*.03,W*.97,H*.76,H,'#a58a63');lamps(g,W,H,[.2,.5,.8]);},
 'clothes:shoes':(g,W,H)=>{const cols=['#22262b','#7a4a2a','#b5262b','#e9e2d0','#2b3a55','#c9a23f','#5b3a24','#3f6b4f'];base(g,W,H,'#d8d2c6',0);cornice(g,W,H);for(let i=0;i<5;i++){const y=H*(.2+i*.115);shelf(g,W*.03,W*.97,y,H*.014,'#cfc6b4');for(let j=0;j<13;j++)shoe(g,W*(.07+j*.072),y,W*.05,cols[(i*3+j*5)%cols.length],j%2?1:-1);}cabinet(g,W*.03,W*.97,H*.76,H,'#cfc6b4');lamps(g,W,H,[.2,.5,.8]);},
};
function base(g,W,H,wall,n){const l=g.createLinearGradient(0,0,0,H);l.addColorStop(0,mix(wall,'#000000',.12));l.addColorStop(.12,mix(wall,'#ffffff',.14));l.addColorStop(.6,wall);l.addColorStop(1,mix(wall,'#000000',.22));g.fillStyle=l;g.fillRect(0,0,W,H);if(n)panels(g,H,W,0,H,n);}
function cornice(g,W,H){const l=g.createLinearGradient(0,0,0,H*.05);l.addColorStop(0,'rgba(0,0,0,.35)');l.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=l;g.fillRect(0,0,W,H*.05);}
function lamps(g,W,H,us){for(const u of us){glow(g,W*u,H*.3,W*.2,H*.42,.26);glow(g,W*u,H*.02,W*.05,H*.06,.5);}for(const [a,b] of [[0,W*.06],[W,W*.94]]){const l=g.createLinearGradient(a,0,b,0);l.addColorStop(0,'rgba(0,0,0,.28)');l.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=l;g.fillRect(Math.min(a,b),0,W*.06,H);}}
// a run of drawers along the wall's foot
function cabinet(g,x0,x1,y0,y1,col){const l=g.createLinearGradient(0,y0,0,y1);l.addColorStop(0,mix(col,'#ffffff',.12));l.addColorStop(.08,col);l.addColorStop(1,mix(col,'#000000',.35));g.fillStyle=l;g.fillRect(x0,y0,x1-x0,y1-y0);g.fillStyle='rgba(0,0,0,.3)';g.fillRect(x0,y0-(y1-y0)*.03,x1-x0,(y1-y0)*.03);
 const n=Math.round((x1-x0)/((y1-y0)*1.3));for(let i=0;i<n;i++){const x=x0+(x1-x0)*i/n,w=(x1-x0)/n;for(let j=0;j<2;j++){const y=y0+(y1-y0)*(.08+j*.46),h=(y1-y0)*.4;g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=(y1-y0)*.012;g.strokeRect(x+w*.05,y,w*.9,h);g.strokeStyle='rgba(255,255,255,.14)';g.strokeRect(x+w*.05+1.5,y+1.5,w*.9,h);g.fillStyle='#c9a85a';g.beginPath();g.arc(x+w/2,y+h/2,(y1-y0)*.022,0,TAU);g.fill();}}}
export function paintWall(c,key){const P=WALLS[key];if(!P)return false;const g=c.getContext('2d'),U=PICTURE.unit,S=c.height/U;g.save();g.setTransform(S,0,0,S,0,0);P(g,c.width/S,U);g.restore();grain(g,c.width,c.height);return true;}
// The homeware shops' walls carry real shelves with turned goods on them (shops.js REAL, round 73): the picture is the wall
// alone, with the boards' shadows where they hang. SHELF.at: the boards' tops over the floor, in a room SHELF.room high.
WALLS['gadgets:home']=(g,W,H)=>{base(g,W,H,'#ddd6c8',0);cornice(g,W,H);for(const y of SHELF.at){const py=H*(1-y/SHELF.room),l=g.createLinearGradient(0,py,0,py+H*.07);l.addColorStop(0,'rgba(0,0,0,.3)');l.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=l;g.fillRect(W*.02,py,W*.96,H*.07);}cabinet(g,W*.03,W*.97,H*.76,H,'#b9a583');lamps(g,W,H,[.2,.5,.8]);};
WALLS['gadgets:jewels']=(g,W,H)=>{base(g,W,H,'#e9e3d6',0);cornice(g,W,H);for(let i=0;i<5;i++){const x=W*(.12+i*.19);g.save();g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=H*.03;g.shadowOffsetY=H*.015;g.fillStyle='#1d2230';g.fillRect(x-W*.07,H*.16,W*.14,H*.4);g.restore();g.strokeStyle='#b89a55';g.lineWidth=H*.012;g.strokeRect(x-W*.07,H*.16,W*.14,H*.4);for(let j=0;j<3;j++){g.strokeStyle=(i+j)%2?'#e9c75a':'#d5dade';g.lineWidth=H*.008;g.beginPath();g.moveTo(x-W*.04,H*(.2+j*.12));g.quadraticCurveTo(x,H*(.3+j*.12),x+W*.04,H*(.2+j*.12));g.stroke();glint(g,x,H*(.25+j*.12),H*.014);}}cabinet(g,W*.03,W*.97,H*.72,H,'#5b4a38');lamps(g,W,H,[.2,.5,.8]);};
WALLS['gadgets']=(g,W,H)=>{base(g,W,H,'#e6e4df',0);cornice(g,W,H);const r=lcg(61);for(let i=0;i<2;i++)for(let j=0;j<5;j++)screen(g,W*(.12+j*.19),H*(.36+i*.26),W*.16,r,{foot:false});cabinet(g,W*.03,W*.97,H*.76,H,'#d9d6cf');lamps(g,W,H,[.2,.5,.8]);};
// --- round 73: food and drink, books, bicycles, the other small shops ------------------------------------------------
// Things a food shop, a bar, a bookshop or a bicycle shop shows. As above: a colour, then light and shade, nothing flat.
const pickOf=(r,a)=>a[Math.floor(r()*a.length)];
function ball(g,x,y,rad,col){const p=()=>{g.beginPath();g.arc(x,y,rad,0,TAU);};solid(g,p,col,x-rad,x+rad,y-rad,y+rad,{side:.45,lit:.24,foot:.32,turn:.36});}
function loaf(g,x,y,w,col='#b97a34',round=false){const h=w*(round?.62:.42),p=()=>{g.beginPath();g.ellipse(x,y-h*.5,w/2,h/2,0,0,TAU);};contact(g,x,y,w*.52,h*.16,.4);solid(g,p,col,x-w/2,x+w/2,y-h,y,{side:.42,lit:.16,foot:.38});
 g.save();p();g.clip();g.strokeStyle='rgba(255,232,186,.6)';g.lineWidth=w*.03;g.lineCap='round';for(let i=-1;i<=1;i++){g.beginPath();g.moveTo(x+i*w*.2-w*.07,y-h*.82);g.lineTo(x+i*w*.2+w*.07,y-h*.4);g.stroke();}g.restore();}
function sticks(g,x,y,w,h,n,seed){const r=lcg(seed);for(let i=0;i<n;i++){const bx=x-w/2+w*(i+.5)/n,bw=w/n*.74,top=h*(.86+r()*.14),c=mix('#c98f3e','#9a6226',r()),p=()=>{g.beginPath();g.roundRect(bx-bw/2,y-top,bw,top,bw/2);};solid(g,p,c,bx-bw/2,bx+bw/2,y-top,y,{side:.42,lit:.18});for(let k=1;k<4;k++)line(g,[[bx-bw*.3,y-top+k*top*.16],[bx+bw*.3,y-top+k*top*.16-bw*.3]],'rgba(255,232,186,.45)',bw*.1);}
 const b=()=>{g.beginPath();g.moveTo(x-w*.58,y-h*.4);g.lineTo(x+w*.58,y-h*.4);g.lineTo(x+w*.48,y);g.lineTo(x-w*.48,y);g.closePath();};contact(g,x,y,w*.6,h*.07,.45);solid(g,b,'#8f6e44',x-w*.58,x+w*.58,y-h*.4,y,{side:.38,lit:.1});
 g.save();b();g.clip();for(let i=1;i<5;i++)line(g,[[x-w*.6,y-h*.4+i*h*.08],[x+w*.6,y-h*.4+i*h*.08]],'rgba(40,24,10,.3)',1);for(let i=0;i<9;i++)line(g,[[x-w*.6+i*w*.15,y-h*.4],[x-w*.52+i*w*.13,y]],'rgba(255,230,180,.14)',1);g.restore();}
function cake(g,x,y,w,col,top='#f3ead8'){const h=w*.42,sy=y-w*.3;line(g,[[x,y],[x,sy]],'#d9d4c8',w*.06);g.fillStyle='#e9e4d8';g.beginPath();g.ellipse(x,y,w*.22,w*.035,0,0,TAU);g.fill();g.beginPath();g.ellipse(x,sy,w*.58,w*.07,0,0,TAU);g.fill();g.fillStyle='rgba(0,0,0,.18)';g.beginPath();g.ellipse(x,sy+w*.02,w*.56,w*.05,0,0,Math.PI);g.fill();contact(g,x,y,w*.4,w*.05,.4);
 const p=()=>{g.beginPath();g.moveTo(x-w/2,sy-h);g.lineTo(x+w/2,sy-h);g.lineTo(x+w/2,sy-w*.03);g.quadraticCurveTo(x,sy+w*.06,x-w/2,sy-w*.03);g.closePath();};solid(g,p,col,x-w/2,x+w/2,sy-h,sy,{side:.35,lit:.2});g.fillStyle=top;g.beginPath();g.ellipse(x,sy-h,w/2,w*.08,0,0,TAU);g.fill();g.fillStyle='rgba(255,255,255,.35)';g.beginPath();g.ellipse(x-w*.12,sy-h-w*.01,w*.2,w*.03,0,0,TAU);g.fill();g.fillStyle='#b5262b';g.beginPath();g.arc(x,sy-h-w*.03,w*.045,0,TAU);g.fill();}
function cup(g,x,y,h,col,{lid='#f1ede4',clear=0,pearls=false,straw=null}={}){const w=h*.52,p=()=>{g.beginPath();g.moveTo(x-w/2,y-h);g.lineTo(x+w/2,y-h);g.lineTo(x+w*.36,y);g.lineTo(x-w*.36,y);g.closePath();};contact(g,x,y,w*.55,h*.05,.4);solid(g,p,col,x-w/2,x+w/2,y-h,y,{side:.35,lit:.28,turn:.34});
 if(clear){g.save();p();g.clip();g.fillStyle=`rgba(255,255,255,${clear})`;g.fillRect(x-w/2,y-h,w,h*.2);if(pearls){g.fillStyle='rgba(40,24,16,.85)';const r=lcg(Math.round(x*7+y*3));for(let i=0;i<9;i++){g.beginPath();g.arc(x+(r()-.5)*w*.6,y-h*(.04+r()*.14),h*.035,0,TAU);g.fill();}}g.restore();}
 if(straw)line(g,[[x+w*.08,y-h*.9],[x+w*.2,y-h*1.3]],straw,h*.05);
 g.fillStyle=lid;g.beginPath();g.roundRect(x-w*.54,y-h*1.04,w*1.08,h*.08,h*.02);g.fill();g.fillStyle='rgba(0,0,0,.15)';g.fillRect(x-w*.54,y-h*.975,w*1.08,h*.015);}
const BOOKS=['#7a2f2a','#2f4a3d','#c9b48a','#33415c','#22262b','#b5562b','#e9e2d0','#5a3b6b','#c9a23f','#3d6f8f','#8a8f96'];
function spines(g,x0,x1,y,h,seed,cols=BOOKS){const r=lcg(seed);for(let x=x0;x<x1-h*.05;){const w=h*(.1+r()*.12),hh=h*(.72+r()*.28),c=pickOf(r,cols);
  const l=g.createLinearGradient(x,0,x+w,0);l.addColorStop(0,mix(c,'#000000',.35));l.addColorStop(.3,mix(c,'#ffffff',.12));l.addColorStop(1,mix(c,'#000000',.25));g.fillStyle=l;g.fillRect(x,y-hh,w,hh);g.fillStyle='rgba(255,244,214,.55)';g.fillRect(x+w*.22,y-hh*.82,w*.56,hh*.05);g.fillRect(x+w*.22,y-hh*.3,w*.56,hh*.03);x+=w+h*.006;}}
function cover(g,x,y,w,h,col,seed){const r=lcg(seed);g.fillStyle='rgba(0,0,0,.3)';g.fillRect(x-w/2+w*.06,y-h+h*.04,w,h);const p=()=>{g.beginPath();g.rect(x-w/2,y-h,w,h);};solid(g,p,col,x-w/2,x+w/2,y-h,y,{side:.22,lit:.16,turn:.3,foot:.2});
 g.fillStyle='rgba(255,246,222,.85)';g.fillRect(x-w*.32,y-h*.84,w*.64,h*.07);g.fillRect(x-w*.22,y-h*.72,w*.44,h*.035);g.fillStyle=rgba(pickOf(r,BOOKS),.9);if(r()<.5){g.beginPath();g.arc(x,y-h*.38,w*.24,0,TAU);g.fill();}else g.fillRect(x-w*.3,y-h*.56,w*.6,h*.32);g.fillStyle='rgba(255,246,222,.6)';g.fillRect(x-w*.16,y-h*.12,w*.32,h*.025);}
function wheel(g,x,y,rad,rim='#b9bdc2'){g.strokeStyle='#17181b';g.lineWidth=rad*.11;g.beginPath();g.arc(x,y,rad,0,TAU);g.stroke();g.strokeStyle=rim;g.lineWidth=rad*.035;g.beginPath();g.arc(x,y,rad*.9,0,TAU);g.stroke();g.strokeStyle='rgba(200,204,210,.55)';g.lineWidth=Math.max(.5,rad*.012);for(let i=0;i<14;i++){const a=i*TAU/14;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*rad*.88,y+Math.sin(a)*rad*.88);g.stroke();}g.fillStyle='#9a9ea4';g.beginPath();g.arc(x,y,rad*.07,0,TAU);g.fill();}
function bicycle(g,x,y,w,col,flip=1){const rad=w*.23,ax=x-flip*w*.29,bx=x+flip*w*.29,ay=y-rad,bb=[x-flip*w*.03,ay],seat=[x-flip*w*.1,ay-rad*1.25],head=[x+flip*w*.2,ay-rad*1.3];contact(g,x,y,w*.5,w*.03,.4);wheel(g,ax,ay,rad);wheel(g,bx,ay,rad);
 const tube=(a,b,wd=w*.028)=>{line(g,[a,b],mix(col,'#000000',.35),wd*1.25);line(g,[a,b],col,wd);line(g,[[a[0],a[1]-wd*.3],[b[0],b[1]-wd*.3]],'rgba(255,255,255,.3)',wd*.25);};
 tube([ax,ay],bb);tube([ax,ay],seat,w*.02);tube(bb,seat);tube(seat,head);tube(bb,head);tube(head,[bx,ay],w*.022);
 line(g,[seat,[seat[0]-flip*w*.02,seat[1]-rad*.3]],'#8c8f94',w*.018);g.fillStyle='#1d1d20';g.beginPath();g.ellipse(seat[0]-flip*w*.03,seat[1]-rad*.34,w*.07,w*.018,0,0,TAU);g.fill();
 line(g,[head,[head[0]-flip*w*.01,head[1]-rad*.32]],'#8c8f94',w*.018);line(g,[[head[0]-flip*w*.08,head[1]-rad*.42],[head[0]+flip*w*.05,head[1]-rad*.3]],'#1d1d20',w*.022);
 g.fillStyle='#55585c';g.beginPath();g.arc(bb[0],bb[1],rad*.2,0,TAU);g.fill();line(g,[bb,[bb[0]+flip*rad*.3,bb[1]+rad*.34]],'#3a3c40',w*.014);}
function crate(g,x,y,w,h,cols,seed,{wood='#b08a58'}={}){const r=lcg(seed);contact(g,x,y,w*.56,h*.12,.45);const n=Math.max(3,Math.round(w/(h*.42))),rad=w/n*.5;for(let j=1;j>=0;j--)for(let i=0;i<n-j;i++)ball(g,x-w/2+rad+(i+j*.5)*rad*2,y-h*.62-j*rad*1.5-rad*.2,rad*1.02,mix(pickOf(r,cols),'#000000',r()*.12));
 const p=()=>{g.beginPath();g.moveTo(x-w/2,y-h*.62);g.lineTo(x+w/2,y-h*.62);g.lineTo(x+w*.46,y);g.lineTo(x-w*.46,y);g.closePath();};solid(g,p,wood,x-w/2,x+w/2,y-h*.62,y,{side:.3,lit:.1,foot:.3});g.save();p();g.clip();for(let i=1;i<3;i++)line(g,[[x-w/2,y-h*.62+i*h*.2],[x+w/2,y-h*.62+i*h*.2]],'rgba(40,24,10,.4)',h*.02);g.restore();}
function packets(g,x0,x1,y,h,seed,cols){const r=lcg(seed);for(let x=x0;x<x1-h*.2;){const w=h*(.36+r()*.4),hh=h*(.6+r()*.4),c=pickOf(r,cols),kind=r(),p=()=>{g.beginPath();if(kind<.3)g.roundRect(x,y-hh,w,hh,w*.3);else g.rect(x,y-hh,w,hh);};solid(g,p,c,x,x+w,y-hh,y,{side:.3,lit:.2,turn:.35,foot:.15});g.fillStyle=rgba(mix(c,'#ffffff',.7),.8);g.fillRect(x+w*.14,y-hh*.66,w*.72,hh*.28);g.fillStyle=rgba(mix(c,'#000000',.5),.5);g.fillRect(x+w*.22,y-hh*.56,w*.56,hh*.05);x+=w+h*.04;}}
function fridge(g,x,y,w,h,seed,cols){const r=lcg(seed);contact(g,x,y,w*.6,h*.03,.4);g.fillStyle='#d9dde0';g.fillRect(x-w/2,y-h,w,h);const l=g.createLinearGradient(0,y-h,0,y);l.addColorStop(0,'#f4f8fb');l.addColorStop(1,'#b9c4cc');g.fillStyle=l;g.fillRect(x-w*.45,y-h*.95,w*.9,h*.88);
 for(let i=0;i<5;i++){const sy=y-h*.95+h*.88*(i+1)/5;g.fillStyle='rgba(60,70,80,.5)';g.fillRect(x-w*.45,sy-h*.008,w*.9,h*.012);for(let j=0;j<Math.floor(w*.86/(h*.052));j++){const bx=x-w*.43+j*h*.052,c=pickOf(r,cols),bh=h*(.1+r()*.04);g.fillStyle=c;g.beginPath();g.roundRect(bx,sy-bh-h*.008,h*.04,bh,h*.012);g.fill();g.fillStyle='rgba(255,255,255,.45)';g.fillRect(bx+h*.006,sy-bh,h*.008,bh*.8);}}
 glow(g,x,y-h*.5,w*.6,h*.55,.22,'#eaf6ff');g.strokeStyle='#8a9198';g.lineWidth=w*.02;g.strokeRect(x-w*.45,y-h*.95,w*.9,h*.88);line(g,[[x,y-h*.95],[x,y-h*.07]],'#8a9198',w*.02);g.fillStyle='rgba(255,255,255,.16)';g.beginPath();g.moveTo(x-w*.4,y-h*.95);g.lineTo(x-w*.2,y-h*.95);g.lineTo(x-w*.36,y-h*.07);g.lineTo(x-w*.45,y-h*.07);g.fill();}
function table(g,x,y,w,h,col='#5b4332'){contact(g,x,y,w*.4,w*.05,.45);line(g,[[x,y],[x,y-h]],'#2b2b2e',w*.05);g.fillStyle='#2b2b2e';g.beginPath();g.ellipse(x,y,w*.2,w*.03,0,0,TAU);g.fill();g.fillStyle=mix(col,'#000000',.35);g.beginPath();g.ellipse(x,y-h+w*.025,w/2,w*.07,0,0,TAU);g.fill();g.fillStyle=col;g.beginPath();g.ellipse(x,y-h,w/2,w*.07,0,0,TAU);g.fill();g.fillStyle='rgba(255,255,255,.18)';g.beginPath();g.ellipse(x-w*.1,y-h-w*.01,w*.24,w*.025,0,0,TAU);g.fill();return y-h;}
function chair(g,x,y,h,col='#2b2b2e',flip=1){const w=h*.4;contact(g,x,y,w*.6,h*.03,.4);for(const dx of [-w/2,w/2])line(g,[[x+dx,y],[x+dx,y-h*.48]],col,h*.03);line(g,[[x-flip*w/2,y-h*.48],[x-flip*w/2,y-h]],col,h*.03);g.fillStyle=mix(col,'#6b4a2e',.5);g.beginPath();g.roundRect(x-w/2-h*.01,y-h*.52,w+h*.02,h*.06,h*.02);g.fill();g.strokeStyle=col;g.lineWidth=h*.025;g.beginPath();g.ellipse(x-flip*w/2,y-h*.8,h*.02,h*.17,0,0,TAU);g.stroke();}
function pendant(g,x,y,w,col='#22262b',warm='#ffd89a'){line(g,[[x,0],[x,y-w*.5]],'#2a2a2c',Math.max(1,w*.03));const p=()=>{g.beginPath();g.moveTo(x-w*.16,y-w*.5);g.lineTo(x+w*.16,y-w*.5);g.quadraticCurveTo(x+w*.5,y-w*.2,x+w*.5,y);g.lineTo(x-w*.5,y);g.quadraticCurveTo(x-w*.5,y-w*.2,x-w*.16,y-w*.5);g.closePath();};solid(g,p,col,x-w/2,x+w/2,y-w*.5,y,{side:.35,lit:.25});g.fillStyle='#fff3d6';g.beginPath();g.ellipse(x,y,w*.42,w*.05,0,0,TAU);g.fill();glow(g,x,y+w*.5,w*1.5,w*1.6,.3,warm);}
// a price board: a dark panel with pale bars where words and numbers would be (no lettering anywhere in these pictures)
function board(g,x,y,w,h,{dark='#22262b',rows=5,seed=3,tint='#e9c75a'}={}){const r=lcg(seed);g.save();g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=w*.04;g.shadowOffsetY=w*.02;g.fillStyle=dark;g.fillRect(x-w/2,y-h/2,w,h);g.restore();for(let i=0;i<rows;i++){const yy=y-h*.38+h*.76*i/(rows-1||1);g.fillStyle=`rgba(244,238,222,${i?.6:.9})`;g.fillRect(x-w*.4,yy,w*(i?.3+r()*.25:.5),h*(i?.03:.05));g.fillStyle=rgba(tint,.8);g.fillRect(x+w*.26,yy,w*.12,h*.03);}}
function bottles(g,x0,x1,y,h,seed,cols,{labels=.6}={}){const r=lcg(seed);for(let x=x0+h*.2;x<x1-h*.1;x+=h*(.3+r()*.08)){const c=pickOf(r,cols),hh=h*(.75+r()*.25);turned(g,x,y,hh*.3,hh,c,r()<.3?JAR:BOTTLE,{gloss:.7});if(r()<labels){g.fillStyle='rgba(244,238,222,.85)';g.fillRect(x-hh*.07,y-hh*.42,hh*.14,hh*.2);}}}
// a counter seen from the street: a top, a front in panels; returns the top's height
function bar(g,x0,x1,y,h,col,top='#e9e4d8'){const l=g.createLinearGradient(0,y-h,0,y);l.addColorStop(0,mix(col,'#ffffff',.08));l.addColorStop(1,mix(col,'#000000',.4));g.fillStyle=l;g.fillRect(x0,y-h,x1-x0,h);const n=Math.max(2,Math.round((x1-x0)/(h*.8)));for(let i=0;i<n;i++){const x=x0+(x1-x0)*i/n,w=(x1-x0)/n;g.strokeStyle='rgba(0,0,0,.3)';g.lineWidth=h*.012;g.strokeRect(x+w*.08,y-h*.86,w*.84,h*.74);g.strokeStyle='rgba(255,255,255,.1)';g.strokeRect(x+w*.08+1.2,y-h*.86+1.2,w*.84,h*.74);}
 g.fillStyle=mix(top,'#000000',.3);g.fillRect(x0-h*.03,y-h,x1-x0+h*.06,h*.07);g.fillStyle=top;g.fillRect(x0-h*.03,y-h-h*.03,x1-x0+h*.06,h*.05);return y-h-h*.03;}
// --- the displays of the food shops, the bars, the bookshop -----------------------------------------------------------
const CRUST=['#b97a34','#a86a2a','#c98f3e','#8f5a24','#d2a05a'],FRUIT=['#c8402f','#e9b93a','#6f9a3a','#e07c3a','#b5262b','#d9c23a','#7a3a6b'],PACK=['#c8402f','#e9b93a','#2f5d8a','#3f8f58','#f1ede4','#e07c3a','#7a3a8c','#22262b'],DRINK=['#c8402f','#e9b93a','#2f8f9a','#3f8f58','#e07c3a','#f1ede4','#5a3b2a'],GLASSY=['#3f6b4f','#5b3a24','#c9a23f','#2a2f3a','#8a2f2a','#d9dde0','#2f5d6b'];
function machine(g,x,y,w){const h=w*.62,p=()=>{g.beginPath();g.roundRect(x-w/2,y-h,w,h,w*.04);};contact(g,x,y,w*.55,w*.05,.45);solid(g,p,'#b9bdc2',x-w/2,x+w/2,y-h,y,{side:.35,lit:.3,turn:.3});g.fillStyle='#22262b';g.fillRect(x-w*.44,y-h*.52,w*.88,h*.34);
 for(const dx of [-.22,.22]){g.fillStyle='#8a8f96';g.fillRect(x+dx*w-w*.07,y-h*.5,w*.14,h*.08);g.fillStyle='#17181b';g.fillRect(x+dx*w-w*.02,y-h*.42,w*.04,h*.1);}for(let i=0;i<3;i++){g.fillStyle='#f1ede4';g.beginPath();g.roundRect(x-w*.34+i*w*.24,y-h*1.16,w*.2,h*.16,w*.02);g.fill();}g.fillStyle='rgba(255,255,255,.5)';g.fillRect(x-w*.44,y-h*.94,w*.88,h*.03);}
DISPLAYS['cafe:bakery']=(g,U,k,r)=>{
 beyond(g,U,'#e4d7bf',(q)=>{for(let i=0;i<3;i++){const y=U*(.3+i*.17);shelf(q,U*.04,U*.96,y,U*.016,'#8f6e44');for(let j=0;j<6;j++)loaf(q,U*(.12+j*.152),y,U*(.1+((i+j+k)%3)*.02),CRUST[(i*2+j+k)%5],(i+j)%3===0);}glow(q,U*.5,U*.3,U*.5,U*.3,.3);});
 boards(g,U,U*.83,'#a58a68',r);
 if(k%2===0){const t1=block(g,U*.3,U*.955,U*.46,U*.2,'#e9e1d0'),t2=block(g,U*.76,U*.955,U*.3,U*.34,'#e9e1d0');sticks(g,U*.19,t1+U*.014,U*.2,U*.36,5,7+k);loaf(g,U*.4,t1+U*.014,U*.18,CRUST[0],true);cake(g,U*.76,t2+U*.014,U*.2,'#e9d3b0');}
 else{const t1=block(g,U*.7,U*.955,U*.46,U*.2,'#e9e1d0'),t2=block(g,U*.25,U*.955,U*.3,U*.3,'#e9e1d0');cake(g,U*.25,t2+U*.014,U*.2,'#7a4a2a','#5b3320');loaf(g,U*.58,t1+U*.014,U*.17,CRUST[2]);loaf(g,U*.8,t1+U*.014,U*.19,CRUST[1],true);loaf(g,U*.68,t1+U*.014-U*.065,U*.15,CRUST[4]);}
 lit(g,U,[U*.28,U*.72]);};
DISPLAYS['cafe']=(g,U,k,r)=>{
 beyond(g,U,'#d9cdb8',(q)=>{board(q,U*.3,U*.2,U*.42,U*.2,{seed:5+k});shelf(q,U*.56,U*.96,U*.24,U*.014,'#6b5236');for(let j=0;j<5;j++)cup(q,U*(.62+j*.075),U*.24,U*.07,'#f1ede4');const t=bar(q,U*.04,U*.96,U*.8,U*.34,'#6b5236','#d9d4c8');cake(q,U*.7,t,U*.14,'#e9d3b0');for(let j=0;j<4;j++)cup(q,U*(.16+j*.07),t,U*.06,'#f1ede4');glow(q,U*.5,U*.34,U*.5,U*.3,.28);});
 boards(g,U,U*.83,'#8f7354',r);
 const x=k%2?U*.62:U*.38,t=table(g,x,U*.95,U*.3,U*.34);chair(g,x-U*.27,U*.955,U*.42,'#2b2b2e',1);chair(g,x+U*.27,U*.955,U*.42,'#2b2b2e',-1);cup(g,x-U*.06,t,U*.055,'#f1ede4');cup(g,x+U*.07,t,U*.055,'#f1ede4');
 pendant(g,x,U*.3,U*.16);pendant(g,k%2?U*.2:U*.8,U*.24,U*.13);lit(g,U,[U*.5],false);};
DISPLAYS['coffee']=(g,U,k,r)=>{
 beyond(g,U,'#cfc3ae',(q)=>{board(q,U*.5,U*.17,U*.7,U*.16,{seed:9+k,rows:4});for(let i=0;i<2;i++){const y=U*(.42+i*.16);shelf(q,U*.06,U*.94,y,U*.014,'#5b4332');packets(q,U*.08,U*.92,y,U*.1,21+i*5+k,['#5b3a24','#c9a23f','#22262b','#e9e2d0','#7a2f2a']);}glow(q,U*.5,U*.34,U*.5,U*.3,.28);});
 boards(g,U,U*.83,'#7a6248',r);const t=bar(g,U*.04,U*.96,U*.955,U*.36,'#4b3a2c','#2a2622');
 if(k%2===0){machine(g,U*.34,t,U*.36);for(let j=0;j<3;j++)cup(g,U*(.66+j*.09),t,U*.075,j===1?'#5b3a24':'#f1ede4');}
 else{cake(g,U*.26,t,U*.18,'#e9d3b0');for(let j=0;j<4;j++)cup(g,U*(.5+j*.085),t-(j%2)*U*.0,U*.07,j%2?'#f1ede4':'#c9b48a');turned(g,U*.88,t,U*.07,U*.18,'#22262b',JAR);}
 pendant(g,U*.3,U*.26,U*.14,'#b5562b');pendant(g,U*.7,U*.26,U*.14,'#b5562b');lit(g,U,[U*.5],false);};
DISPLAYS['tea']=(g,U,k,r)=>{const tea=['#e9b6c8','#c9a06a','#9ad0c0','#e9d27a','#b58ad0','#f1ede4','#e07c3a'];
 beyond(g,U,'#e9f1ee',(q)=>{board(q,U*.5,U*.2,U*.8,U*.2,{dark:'#2c8f86',seed:13+k,rows:4,tint:'#fdf6e3'});const t=bar(q,U*.04,U*.96,U*.82,U*.3,'#f1ede4','#2c8f86');for(let j=0;j<7;j++)cup(q,U*(.14+j*.12),t,U*.1,tea[(j+k)%7],{clear:.25,pearls:true});glow(q,U*.5,U*.34,U*.5,U*.3,.3);});
 boards(g,U,U*.83,'#c9c2b4',r);
 const t1=block(g,U*.5,U*.955,U*.8,U*.2,'#f6f2ea'),t2=block(g,k%2?U*.28:U*.72,t1+U*.02,U*.3,U*.14,'#2c8f86');
 for(let j=0;j<3;j++)cup(g,(k%2?U*.2:U*.64)+j*U*.08,t2+U*.012,U*.16,tea[(j*2+k)%7],{clear:.25,pearls:true,straw:j===1?'#22262b':'#c8402f'});
 for(let j=0;j<3;j++)cup(g,(k%2?U*.58:U*.16)+j*U*.1,t1+U*.014,U*.14,tea[(j*3+k+1)%7],{clear:.25,pearls:true,straw:'#22262b'});
 lit(g,U,[U*.28,U*.72]);};
// a kebab and pizza bar: the spit behind the counter, pizzas on the counter, cans in a fridge
function spit(g,x,y,h){line(g,[[x,y],[x,y-h*1.12]],'#8c8f94',h*.03);const p=()=>{g.beginPath();g.moveTo(x-h*.12,y-h);g.quadraticCurveTo(x-h*.3,y-h*.6,x-h*.2,y-h*.08);g.lineTo(x+h*.2,y-h*.08);g.quadraticCurveTo(x+h*.3,y-h*.6,x+h*.12,y-h);g.closePath();};solid(g,p,'#8a4a24',x-h*.3,x+h*.3,y-h,y,{side:.5,lit:.2,turn:.35});g.save();p();g.clip();for(let i=0;i<9;i++)line(g,[[x-h*.3,y-h*(.1+i*.1)],[x+h*.3,y-h*(.14+i*.1)]],'rgba(40,16,6,.3)',h*.012);g.restore();glow(g,x+h*.34,y-h*.5,h*.3,h*.5,.35,'#ff8a3a');g.fillStyle='#55585c';g.fillRect(x-h*.3,y-h*.06,h*.6,h*.06);}
function pizza(g,x,y,w){g.fillStyle='#8f6e44';g.beginPath();g.ellipse(x,y,w*.56,w*.13,0,0,TAU);g.fill();g.fillStyle='#d9a45a';g.beginPath();g.ellipse(x,y-w*.02,w/2,w*.11,0,0,TAU);g.fill();g.fillStyle='#c8402f';g.beginPath();g.ellipse(x,y-w*.02,w*.43,w*.09,0,0,TAU);g.fill();g.fillStyle='#f3e3b0';const r=lcg(Math.round(x*3));for(let i=0;i<9;i++){g.beginPath();g.ellipse(x+(r()-.5)*w*.6,y-w*.02+(r()-.5)*w*.1,w*.05,w*.02,0,0,TAU);g.fill();}}
DISPLAYS['tea:kebab']=(g,U,k,r)=>{
 beyond(g,U,'#e6dccb',(q)=>{board(q,U*.5,U*.16,U*.84,U*.18,{dark:'#b3261e',seed:17+k,rows:4,tint:'#fff4dc'});g.fillStyle='#d9dde0';g.fillRect(U*.08,U*.3,U*.84,U*.5);for(let i=0;i<6;i++)line(q,[[U*.08,U*(.3+i*.1)],[U*.92,U*(.3+i*.1)]],'rgba(120,130,140,.35)',1);spit(q,k%2?U*.3:U*.7,U*.74,U*.34);glow(q,U*.5,U*.34,U*.5,U*.3,.28);});
 boards(g,U,U*.83,'#b9b2a4',r);const t=bar(g,U*.04,U*.96,U*.955,U*.38,'#b3261e','#d9dde0');
 if(k%2===0){pizza(g,U*.3,t-U*.004,U*.3);for(let j=0;j<3;j++)turned(g,U*(.62+j*.1),t,U*.05,U*.12,DRINK[(j+k)%7],BOTTLE);}
 else{fridge(g,U*.24,U*.955,U*.34,U*.78,31+k,DRINK);pizza(g,U*.68,t-U*.004,U*.28);}
 lit(g,U,[U*.3,U*.7],false);};
DISPLAYS['market']=(g,U,k,r)=>{
 beyond(g,U,'#dfe3e4',(q)=>{for(let i=0;i<4;i++){const y=U*(.24+i*.15);shelf(q,U*.04,U*.96,y,U*.014,'#c9cdd0');packets(q,U*.06,U*.94,y,U*.1,41+i*7+k,PACK);}glow(q,U*.5,U*.3,U*.5,U*.3,.32,'#f2f8ff');});
 boards(g,U,U*.83,'#b9b6ae',r);
 if(k%2===0){fridge(g,U*.27,U*.955,U*.42,U*.84,51+k,DRINK);const t=block(g,U*.74,U*.955,U*.38,U*.3,'#e6e4de');packets(g,U*.58,U*.9,t+U*.014,U*.14,61+k,PACK);}
 else{const t1=block(g,U*.3,U*.955,U*.44,U*.24,'#e6e4de'),t2=block(g,U*.74,U*.955,U*.36,U*.42,'#e6e4de');packets(g,U*.1,U*.5,t1+U*.014,U*.15,63+k,PACK);crate(g,U*.74,t2+U*.014,U*.3,U*.16,FRUIT,65+k);}
 lit(g,U,[U*.28,U*.72]);};
DISPLAYS['market:chemist']=(g,U,k,r)=>{const cols=['#f3f1ea','#9ad0c0','#3f8f6a','#d9e6e0','#2f5d8a','#e9b6c8','#f6f2ea'];
 beyond(g,U,'#eef2ef',(q)=>{for(let i=0;i<4;i++){const y=U*(.24+i*.15);shelf(q,U*.04,U*.96,y,U*.012,'#f6f6f2');if(i%2)bottles(q,U*.05,U*.95,y,U*.1,71+i+k,cols,{labels:.9});else packets(q,U*.06,U*.94,y,U*.09,73+i+k,cols);}glow(q,U*.5,U*.3,U*.5,U*.3,.34,'#f2fff8');});
 boards(g,U,U*.83,'#d6d8d2',r);
 const t1=block(g,k%2?U*.7:U*.3,U*.955,U*.44,U*.3,'#f6f6f2'),t2=block(g,k%2?U*.26:U*.74,U*.955,U*.32,U*.18,'#3f8f6a');
 bottles(g,(k%2?U*.7:U*.3)-U*.2,(k%2?U*.7:U*.3)+U*.2,t1+U*.014,U*.16,75+k,cols,{labels:.9});packets(g,(k%2?U*.26:U*.74)-U*.14,(k%2?U*.26:U*.74)+U*.15,t2+U*.014,U*.13,77+k,cols);
 lit(g,U,[U*.28,U*.72]);};
DISPLAYS['grocer']=(g,U,k,r)=>{
 beyond(g,U,'#dcd6c6',(q)=>{for(let i=0;i<3;i++){const y=U*(.26+i*.16);shelf(q,U*.04,U*.96,y,U*.014,'#a58a63');if(i===1)bottles(q,U*.05,U*.95,y,U*.11,81+k,GLASSY);else packets(q,U*.06,U*.94,y,U*.1,83+i+k,PACK);}glow(q,U*.5,U*.3,U*.5,U*.3,.3);});
 boards(g,U,U*.83,'#9a8468',r);
 const a=k%2?[.28,.72]:[.72,.28];crate(g,U*a[0]-U*.11,U*.955,U*.2,U*.22,[FRUIT[0],FRUIT[4]],85+k);crate(g,U*a[0]+U*.11,U*.955,U*.2,U*.22,[FRUIT[1],FRUIT[5]],86+k);crate(g,U*a[0],U*.955-U*.2,U*.2,U*.2,[FRUIT[2]],87+k);
 const t=block(g,U*a[1],U*.955,U*.36,U*.26,'#e2dccd');crate(g,U*a[1],t+U*.014,U*.3,U*.2,[FRUIT[3],FRUIT[1]],88+k);
 lit(g,U,[U*.28,U*.72]);};
DISPLAYS['burger']=(g,U,k,r)=>{
 beyond(g,U,'#3a2f2a',(q)=>{g.fillStyle='#5b2a22';g.fillRect(0,U*.5,U,U*.3);for(let i=0;i<5;i++){g.fillStyle='rgba(0,0,0,.2)';g.fillRect(U*(.02+i*.2),U*.52,U*.004,U*.26);}board(q,U*.5,U*.22,U*.5,U*.22,{dark:'#17181b',seed:91+k});for(const x of [.16,.84])frame(q,U*x,U*.24,U*.16,U*.2,['#c9a23f','#b5262b','#e9e2d0'],lcg(92+k));glow(q,U*.5,U*.4,U*.5,U*.3,.2,'#ffcf8a');});
 boards(g,U,U*.83,'#6b5236',r);
 const x=k%2?U*.36:U*.64,t=table(g,x,U*.95,U*.38,U*.34,'#3a2a20');chair(g,x-U*.3,U*.955,U*.42,'#7a2f2a',1);chair(g,x+U*.3,U*.955,U*.42,'#7a2f2a',-1);turned(g,x,t,U*.035,U*.1,'#3f6b4f',BOTTLE);cup(g,x-U*.1,t,U*.05,'#e9e2d0',{lid:'#e9e2d0'});cup(g,x+U*.1,t,U*.05,'#e9e2d0',{lid:'#e9e2d0'});
 pendant(g,x,U*.36,U*.18,'#8a5a2a','#ffc27a');turned(g,k%2?U*.84:U*.16,U*.955,U*.2,U*.3,'#4b3a2c',URN);ball(g,k%2?U*.84:U*.16,U*.955-U*.36,U*.11,'#3f6b4f');ball(g,(k%2?U*.84:U*.16)-U*.07,U*.955-U*.3,U*.08,'#2f5d46');ball(g,(k%2?U*.84:U*.16)+U*.07,U*.955-U*.31,U*.08,'#4a7a52');
 lit(g,U,[U*.5],false);};
DISPLAYS['bar']=(g,U,k,r)=>{
 beyond(g,U,'#2a211c',(q)=>{g.fillStyle='#17110d';g.fillRect(U*.06,U*.16,U*.88,U*.5);for(let i=0;i<3;i++){const y=U*(.32+i*.15);g.fillStyle='rgba(255,196,110,.25)';g.fillRect(U*.08,y-U*.13,U*.84,U*.13);shelf(q,U*.08,U*.92,y,U*.012,'#4b3a2c');bottles(q,U*.09,U*.91,y,U*.11,101+i*3+k,GLASSY,{labels:.5});}const t=bar(q,U*.02,U*.98,U*.86,U*.24,'#3a2a20','#5b4332');for(let j=0;j<3;j++){line(q,[[U*(.4+j*.1),t],[U*(.4+j*.1),t-U*.1]],'#c9a85a',U*.02);g.fillStyle='#c9a85a';g.fillRect(U*(.4+j*.1)-U*.03,t-U*.1,U*.06,U*.015);}glow(q,U*.5,U*.4,U*.5,U*.3,.22,'#ffb86a');});
 boards(g,U,U*.83,'#4b3a2c',r);
 for(const dx of k%2?[.2,.44]:[.56,.8]){const x=U*dx;contact(g,x,U*.955,U*.09,U*.012,.45);line(g,[[x,U*.955],[x,U*.66]],'#2b2b2e',U*.018);g.fillStyle='#2b2b2e';g.beginPath();g.ellipse(x,U*.955,U*.07,U*.012,0,0,TAU);g.fill();g.fillStyle='#7a2f2a';g.beginPath();g.ellipse(x,U*.655,U*.075,U*.022,0,0,TAU);g.fill();g.fillStyle='rgba(255,255,255,.15)';g.beginPath();g.ellipse(x-U*.02,U*.65,U*.04,U*.008,0,0,TAU);g.fill();}
 const t=table(g,k%2?U*.76:U*.24,U*.95,U*.22,U*.5,'#3a2a20');turned(g,(k%2?U*.76:U*.24)-U*.04,t,U*.035,U*.11,'#5b3a24',BOTTLE);cup(g,(k%2?U*.76:U*.24)+U*.05,t,U*.06,'#c9a23f',{clear:.3,lid:'#f6f2ea'});
 pendant(g,U*.3,U*.3,U*.12,'#3f6b4f','#ffb86a');pendant(g,U*.7,U*.3,U*.12,'#3f6b4f','#ffb86a');lit(g,U,[U*.5],false);g.fillStyle='rgba(20,12,6,.18)';g.fillRect(0,0,U,U);};
DISPLAYS['juice']=(g,U,k,r)=>{const j=['#e07c3a','#c8402f','#6f9a3a','#e9b93a','#b5468a','#e9d27a'];
 beyond(g,U,'#f3dfe4',(q)=>{board(q,U*.5,U*.18,U*.8,U*.18,{dark:'#b5468a',seed:111+k,rows:4,tint:'#fff4dc'});const t=bar(q,U*.04,U*.96,U*.82,U*.3,'#f6f2ea','#e9b6c8');for(let i=0;i<3;i++){turned(q,U*(.2+i*.14),t,U*.07,U*.2,'#d9dde0',JAR);g.fillStyle=rgba(j[(i+k)%6],.8);g.fillRect(U*(.2+i*.14)-U*.028,t-U*.14,U*.056,U*.12);}crate(q,U*.76,t,U*.3,U*.16,[j[0],j[3]],113+k);glow(q,U*.5,U*.34,U*.5,U*.3,.3);});
 boards(g,U,U*.83,'#d9cdb8',r);
 const t1=block(g,U*.5,U*.955,U*.84,U*.22,'#f6f2ea');
 if(k%2===0){crate(g,U*.26,t1+U*.014,U*.3,U*.2,[j[0],j[3]],115+k);for(let i=0;i<4;i++)cup(g,U*(.52+i*.1),t1+U*.014,U*.13,j[(i+k)%6],{clear:.2,straw:i%2?'#22262b':'#3f8f58'});}
 else{for(let i=0;i<4;i++)cup(g,U*(.16+i*.1),t1+U*.014,U*.13,j[(i*2+k)%6],{clear:.2,straw:i%2?'#22262b':'#3f8f58'});crate(g,U*.72,t1+U*.014,U*.32,U*.2,[j[1],j[2]],117+k);ball(g,U*.56,t1+U*.014-U*.045,U*.045,'#6f9a3a');}
 lit(g,U,[U*.28,U*.72]);};
DISPLAYS['books']=(g,U,k,r)=>{
 beyond(g,U,'#3b3128',(q)=>{for(let i=0;i<4;i++){const y=U*(.2+i*.165);shelf(q,U*.03,U*.97,y,U*.014,'#5b4332');spines(q,U*.04,U*.96,y,U*.13,121+i*7+k);}glow(q,U*.5,U*.3,U*.5,U*.3,.26);});
 boards(g,U,U*.83,'#6b5236',r);
 const t1=block(g,U*.5,U*.955,U*.86,U*.14,'#4b3a2c'),t2=block(g,k%2?U*.3:U*.7,t1+U*.02,U*.46,U*.14,'#5b4332');
 const bx=k%2?U*.3:U*.7;for(let i=0;i<3;i++)cover(g,bx-U*.15+i*U*.15,t2+U*.012,U*.12,U*.17,BOOKS[(i*3+k)%11],131+i+k);
 const cx=k%2?U*.74:U*.26;for(let i=0;i<2;i++)cover(g,cx-U*.08+i*U*.16,t1+U*.014,U*.13,U*.19,BOOKS[(i*4+k+2)%11],135+i+k);
 for(let i=0;i<4;i++){const p=()=>{g.beginPath();g.rect(bx+U*.27-U*.07,t1+U*.014-(i+1)*U*.022,U*.14,U*.022);};if(bx+U*.34<U)solid(g,p,BOOKS[(i*2+k)%11],bx+U*.2,bx+U*.34,t1-U*.1,t1+U*.014,{side:.25,lit:.14});}
 lit(g,U,[U*.28,U*.72]);};
// --- the walls behind their counters -------------------------------------------------------------------------------------
WALLS['cafe:bakery']=(g,W,H)=>{base(g,W,H,'#e4d7bf',0);cornice(g,W,H);for(let i=0;i<4;i++){const y=H*(.24+i*.15);shelf(g,W*.03,W*.97,y,H*.018,'#8f6e44');for(let j=0;j<11;j++){const x=W*(.075+j*.085);if((i*3+j)%7===3)sticks(g,x,y,H*.09,H*.13,3,i*11+j);else loaf(g,x,y,H*(.1+((i+j)%3)*.02),CRUST[(i*2+j)%5],(i+j)%3===0);}}cabinet(g,W*.03,W*.97,H*.76,H,'#8f6e44');lamps(g,W,H,[.2,.5,.8]);};
WALLS['cafe']=(g,W,H)=>{base(g,W,H,'#d9cdb8',0);cornice(g,W,H);board(g,W*.3,H*.22,W*.44,H*.22,{seed:5,rows:6});board(g,W*.76,H*.22,W*.3,H*.22,{seed:6,rows:5});for(let i=0;i<2;i++){const y=H*(.5+i*.14);shelf(g,W*.03,W*.97,y,H*.016,'#6b5236');if(i)bottles(g,W*.04,W*.96,y,H*.1,7,GLASSY);else for(let j=0;j<16;j++)cup(g,W*(.06+j*.058),y,H*.07,j%5===2?'#c9b48a':'#f1ede4');}cabinet(g,W*.03,W*.97,H*.74,H,'#6b5236');lamps(g,W,H,[.2,.5,.8]);};
WALLS['coffee']=(g,W,H)=>{base(g,W,H,'#cfc3ae',0);cornice(g,W,H);board(g,W*.5,H*.17,W*.86,H*.18,{seed:9,rows:5});for(let i=0;i<3;i++){const y=H*(.42+i*.13);shelf(g,W*.03,W*.97,y,H*.016,'#5b4332');if(i===1)for(let j=0;j<18;j++)cup(g,W*(.06+j*.052),y,H*.07,j%4===1?'#5b3a24':'#f1ede4');else packets(g,W*.04,W*.96,y,H*.1,21+i*5,['#5b3a24','#c9a23f','#22262b','#e9e2d0','#7a2f2a']);}cabinet(g,W*.03,W*.97,H*.76,H,'#4b3a2c');lamps(g,W,H,[.2,.5,.8]);};
WALLS['tea']=(g,W,H)=>{const tea=['#e9b6c8','#c9a06a','#9ad0c0','#e9d27a','#b58ad0','#f1ede4','#e07c3a'];base(g,W,H,'#e9f1ee',0);cornice(g,W,H);board(g,W*.5,H*.19,W*.86,H*.2,{dark:'#2c8f86',seed:13,rows:5,tint:'#fdf6e3'});for(let i=0;i<2;i++){const y=H*(.5+i*.16);shelf(g,W*.03,W*.97,y,H*.016,'#2c8f86');for(let j=0;j<13;j++){const x=W*(.07+j*.072);if(i)turned(g,x,y,H*.07,H*.12,tea[(j*2)%7],JAR);else cup(g,x,y,H*.1,tea[j%7],{clear:.25,pearls:true});}}cabinet(g,W*.03,W*.97,H*.76,H,'#f1ede4');lamps(g,W,H,[.2,.5,.8]);};
WALLS['tea:kebab']=(g,W,H)=>{base(g,W,H,'#e9e9e4',0);for(let i=0;i<=16;i++)line(g,[[0,H*i/16],[W,H*i/16]],'rgba(120,130,140,.22)',1);for(let j=0;j<=32;j++)line(g,[[W*j/32,0],[W*j/32,H]],'rgba(120,130,140,.22)',1);cornice(g,W,H);board(g,W*.5,H*.16,W*.86,H*.18,{dark:'#b3261e',seed:17,rows:5,tint:'#fff4dc'});shelf(g,W*.03,W*.6,H*.5,H*.016,'#b9bdc2');bottles(g,W*.04,W*.59,H*.5,H*.1,19,DRINK);spit(g,W*.78,H*.74,H*.36);g.fillStyle='#b9bdc2';g.fillRect(W*.64,H*.36,W*.28,H*.03);cabinet(g,W*.03,W*.97,H*.76,H,'#b9bdc2');lamps(g,W,H,[.2,.5,.8]);};
WALLS['market']=(g,W,H)=>{base(g,W,H,'#dfe3e4',0);cornice(g,W,H);for(let i=0;i<5;i++){const y=H*(.2+i*.125);shelf(g,W*.03,W*.74,y,H*.014,'#c9cdd0');packets(g,W*.04,W*.73,y,H*.09,41+i*7,PACK);}fridge(g,W*.86,H*.99,W*.2,H*.8,51,DRINK);cabinet(g,W*.03,W*.74,H*.78,H,'#c9cdd0');lamps(g,W,H,[.2,.5,.8]);};
WALLS['market:chemist']=(g,W,H)=>{const cols=['#f3f1ea','#9ad0c0','#3f8f6a','#d9e6e0','#2f5d8a','#e9b6c8','#f6f2ea'];base(g,W,H,'#eef2ef',0);cornice(g,W,H);for(let i=0;i<5;i++){const y=H*(.2+i*.125);shelf(g,W*.03,W*.97,y,H*.012,'#f6f6f2');if(i%2)bottles(g,W*.04,W*.96,y,H*.09,71+i,cols,{labels:.9});else packets(g,W*.04,W*.96,y,H*.085,73+i,cols);}cabinet(g,W*.03,W*.97,H*.78,H,'#f6f6f2');lamps(g,W,H,[.2,.5,.8]);};
WALLS['grocer']=(g,W,H)=>{base(g,W,H,'#dcd6c6',0);cornice(g,W,H);for(let i=0;i<4;i++){const y=H*(.22+i*.14);shelf(g,W*.03,W*.97,y,H*.016,'#a58a63');if(i%2)bottles(g,W*.04,W*.96,y,H*.1,81+i,GLASSY);else packets(g,W*.04,W*.96,y,H*.095,83+i,PACK);}for(let j=0;j<5;j++)crate(g,W*(.12+j*.19),H*.76,W*.15,H*.11,[FRUIT[j%7],FRUIT[(j+3)%7]],85+j);cabinet(g,W*.03,W*.97,H*.78,H,'#a58a63');lamps(g,W,H,[.2,.5,.8]);};
WALLS['burger']=(g,W,H)=>{base(g,W,H,'#3a2f2a',0);cornice(g,W,H);board(g,W*.5,H*.2,W*.46,H*.24,{dark:'#17181b',seed:91,rows:6});for(const x of [.12,.88])frame(g,W*x,H*.22,W*.12,H*.24,['#c9a23f','#b5262b','#e9e2d0'],lcg(92+Math.round(x*10)));for(let i=0;i<2;i++){const y=H*(.52+i*.13);shelf(g,W*.03,W*.97,y,H*.016,'#5b4332');bottles(g,W*.04,W*.96,y,H*.1,93+i,GLASSY,{labels:.4});}cabinet(g,W*.03,W*.97,H*.74,H,'#4b3a2c');lamps(g,W,H,[.2,.5,.8]);g.fillStyle='rgba(20,12,6,.12)';g.fillRect(0,0,W,H);};
WALLS['bar']=(g,W,H)=>{base(g,W,H,'#2a211c',0);cornice(g,W,H);g.fillStyle='#17110d';g.fillRect(W*.04,H*.1,W*.92,H*.62);for(let i=0;i<4;i++){const y=H*(.25+i*.145);g.fillStyle='rgba(255,196,110,.22)';g.fillRect(W*.05,y-H*.125,W*.9,H*.125);shelf(g,W*.05,W*.95,y,H*.014,'#4b3a2c');bottles(g,W*.055,W*.945,y,H*.105,101+i*3,GLASSY,{labels:.5});}cabinet(g,W*.03,W*.97,H*.76,H,'#3a2a20');lamps(g,W,H,[.2,.5,.8]);g.fillStyle='rgba(20,12,6,.12)';g.fillRect(0,0,W,H);};
WALLS['juice']=(g,W,H)=>{const j=['#e07c3a','#c8402f','#6f9a3a','#e9b93a','#b5468a','#e9d27a'];base(g,W,H,'#f3dfe4',0);cornice(g,W,H);board(g,W*.5,H*.18,W*.86,H*.18,{dark:'#b5468a',seed:111,rows:5,tint:'#fff4dc'});shelf(g,W*.03,W*.97,H*.5,H*.016,'#e9b6c8');for(let i=0;i<9;i++){const x=W*(.08+i*.105);turned(g,x,H*.5,H*.07,H*.2,'#d9dde0',JAR);g.fillStyle=rgba(j[i%6],.8);g.fillRect(x-H*.028,H*.5-H*.14,H*.056,H*.12);}for(let i=0;i<5;i++)crate(g,W*(.12+i*.19),H*.74,W*.15,H*.11,[j[i%6],j[(i+2)%6]],113+i);cabinet(g,W*.03,W*.97,H*.76,H,'#f6f2ea');lamps(g,W,H,[.2,.5,.8]);};
WALLS['books']=(g,W,H)=>{base(g,W,H,'#3b3128',0);cornice(g,W,H);for(let i=0;i<5;i++){const y=H*(.2+i*.135);shelf(g,W*.02,W*.98,y,H*.016,'#5b4332');spines(g,W*.03,W*.97,y,H*.11,121+i*7);}for(const x of [.25,.5,.75]){g.fillStyle='#4b3a2c';g.fillRect(W*x-H*.012,H*.06,H*.024,H*.7);}cabinet(g,W*.02,W*.98,H*.78,H,'#4b3a2c');lamps(g,W,H,[.2,.5,.8]);};
// --- the bicycle shop, the money exchanges, the optician, leather, soap, souvenirs --------------------------------------
const BIKE=['#b5262b','#22262b','#2f5d8a','#e9e2d0','#3f8f58','#e07c3a','#c9a23f'];
function helmet(g,x,y,w,col){const p=()=>{g.beginPath();g.moveTo(x-w/2,y);g.quadraticCurveTo(x-w*.52,y-w*.62,x,y-w*.62);g.quadraticCurveTo(x+w*.52,y-w*.62,x+w/2,y);g.closePath();};contact(g,x,y,w*.5,w*.06,.4);solid(g,p,col,x-w/2,x+w/2,y-w*.62,y,{side:.4,lit:.25,turn:.36});g.save();p();g.clip();for(let i=-1;i<=1;i++){g.fillStyle='rgba(0,0,0,.35)';g.beginPath();g.ellipse(x+i*w*.2,y-w*.36,w*.05,w*.16,i*.25,0,TAU);g.fill();}g.restore();}
DISPLAYS['gadgets:bikes']=(g,U,k,r)=>{
 beyond(g,U,'#d6d3cc',(q)=>{for(let j=0;j<4;j++)wheel(q,U*(.16+j*.22),U*.22,U*.09);shelf(q,U*.04,U*.96,U*.52,U*.014,'#8c8f94');for(let j=0;j<6;j++)helmet(q,U*(.12+j*.152),U*.52,U*.1,BIKE[(j+k)%7]);g.fillStyle='#b9b6ae';g.fillRect(U*.04,U*.6,U*.92,U*.012);for(let j=0;j<9;j++){line(q,[[U*(.1+j*.1),U*.612],[U*(.1+j*.1),U*.7]],'#55585c',U*.008);}glow(q,U*.5,U*.3,U*.5,U*.3,.3);});
 boards(g,U,U*.83,'#9a968c',r);
 bicycle(g,U*.5,U*.95,U*.84,BIKE[k%7],k%2?-1:1);
 const t=block(g,k%2?U*.14:U*.86,U*.955,U*.2,U*.3,'#e6e4de');helmet(g,k%2?U*.14:U*.86,t+U*.014,U*.15,BIKE[(k+3)%7]);
 lit(g,U,[U*.3,U*.7]);};
WALLS['gadgets:bikes']=(g,W,H)=>{base(g,W,H,'#d6d3cc',0);cornice(g,W,H);for(let j=0;j<7;j++)wheel(g,W*(.1+j*.133),H*.2,H*.11);shelf(g,W*.03,W*.97,H*.5,H*.016,'#8c8f94');for(let j=0;j<12;j++)helmet(g,W*(.07+j*.078),H*.5,H*.11,BIKE[j%7]);shelf(g,W*.03,W*.97,H*.66,H*.016,'#8c8f94');packets(g,W*.04,W*.96,H*.66,H*.09,141,['#22262b','#b5262b','#e9e2d0','#2f5d8a','#c9a23f']);cabinet(g,W*.03,W*.97,H*.76,H,'#8c8f94');lamps(g,W,H,[.2,.5,.8]);};
// a money exchange: a counter behind glass, a board of rates (bars, no figures), little flags as coloured fields
function flags(g,x0,x1,y,h,seed){const r=lcg(seed),F=[['#b5262b','#f3f1ea'],['#2f5d8a','#e9c75a'],['#3f8f58','#f3f1ea'],['#22262b','#b5262b'],['#f3f1ea','#2f5d8a'],['#e07c3a','#3f8f58']];for(let x=x0,i=0;x<x1-h;x+=h*1.9,i++){const [a,b]=F[i%F.length];g.fillStyle=a;g.fillRect(x,y-h,h*1.5,h);g.fillStyle=b;if(i%3===0)g.fillRect(x+h*.45,y-h,h*.2,h),g.fillRect(x,y-h*.6,h*1.5,h*.2);else if(i%3===1)g.fillRect(x,y-h,h*1.5,h*.34);else g.fillRect(x+h*.5,y-h,h*.5,h);g.strokeStyle='rgba(0,0,0,.25)';g.lineWidth=1;g.strokeRect(x,y-h,h*1.5,h);}}
const exchange=(g,U,k,r)=>{
 beyond(g,U,'#e6e2d6',(q)=>{board(q,U*.5,U*.26,U*.84,U*.36,{dark:'#1d2733',seed:151+k,rows:7,tint:'#e8c21a'});flags(q,U*.1,U*.9,U*.52,U*.05,152+k);glow(q,U*.5,U*.34,U*.5,U*.3,.3);});
 boards(g,U,U*.83,'#b9b2a4',r);const t=bar(g,U*.04,U*.96,U*.955,U*.4,'#5a5148','#d9d4c8');
 g.fillStyle='rgba(200,220,235,.16)';g.fillRect(U*.06,t-U*.3,U*.88,U*.3);g.strokeStyle='#8c8f94';g.lineWidth=U*.012;g.strokeRect(U*.06,t-U*.3,U*.88,U*.3);line(g,[[U*.5,t-U*.3],[U*.5,t]],'#8c8f94',U*.012);
 g.fillStyle='#22262b';g.fillRect(U*(k%2?.2:.62),t-U*.012,U*.18,U*.012);screen(g,U*(k%2?.7:.3),t,U*.2,r);
 lit(g,U,[U*.3,U*.7],false);};
DISPLAYS['gadgets:counter']=exchange;DISPLAYS['tea:counter']=exchange;
const exchangeWall=(g,W,H)=>{base(g,W,H,'#e6e2d6',0);cornice(g,W,H);board(g,W*.36,H*.3,W*.6,H*.4,{dark:'#1d2733',seed:151,rows:9,tint:'#e8c21a'});board(g,W*.82,H*.3,W*.26,H*.4,{dark:'#1d2733',seed:153,rows:7,tint:'#e8c21a'});flags(g,W*.06,W*.94,H*.62,H*.05,152);cabinet(g,W*.03,W*.97,H*.74,H,'#5a5148');lamps(g,W,H,[.2,.5,.8]);};
WALLS['gadgets:counter']=exchangeWall;WALLS['tea:counter']=exchangeWall;
// an optician: frames in rows on lit shelves, a mirror
function specs(g,x,y,w,col,dark=false){g.strokeStyle=col;g.lineWidth=w*.07;for(const s of [-1,1]){g.beginPath();g.roundRect(x+s*w*.27-w*.2,y-w*.3,w*.4,w*.28,w*.08);if(dark){g.fillStyle='rgba(30,34,40,.75)';g.fill();}else{g.fillStyle='rgba(210,228,240,.35)';g.fill();}g.stroke();}line(g,[[x-w*.07,y-w*.2],[x+w*.07,y-w*.2]],col,w*.06);g.fillStyle='rgba(255,255,255,.5)';g.fillRect(x-w*.4,y-w*.26,w*.1,w*.04);}
const SPEC=['#22262b','#7a4a2a','#b5262b','#c9a23f','#2f5d8a','#8a8f96','#5a3b6b'];
DISPLAYS['gadgets:glasses']=(g,U,k,r)=>{
 beyond(g,U,'#eceae4',(q)=>{for(let i=0;i<4;i++){const y=U*(.22+i*.14);g.fillStyle='rgba(255,250,235,.5)';g.fillRect(U*.06,y-U*.09,U*.88,U*.09);shelf(q,U*.06,U*.94,y,U*.01,'#d9d6cc');for(let j=0;j<6;j++)specs(q,U*(.14+j*.145),y,U*.1,SPEC[(i*2+j+k)%7],(i+j)%4===0);}glow(q,U*.5,U*.3,U*.5,U*.3,.34);});
 boards(g,U,U*.83,'#c9c2b4',r);
 const t1=block(g,k%2?U*.68:U*.32,U*.955,U*.44,U*.36,'#f3f1ea'),t2=block(g,k%2?U*.24:U*.76,U*.955,U*.28,U*.22,'#22262b');
 const cx=k%2?U*.68:U*.32;for(let j=0;j<2;j++)specs(g,cx-U*.1+j*U*.2,t1+U*.014,U*.17,SPEC[(j*3+k)%7],j===1);specs(g,k%2?U*.24:U*.76,t2+U*.014,U*.18,SPEC[(k+4)%7],true);
 const mx=k%2?U*.24:U*.76;g.save();g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=U*.02;g.fillStyle='#c9a85a';g.beginPath();g.ellipse(mx,U*.4,U*.09,U*.13,0,0,TAU);g.fill();g.restore();const m=g.createLinearGradient(mx-U*.08,0,mx+U*.08,0);m.addColorStop(0,'#aebccb');m.addColorStop(.5,'#e9f1f6');m.addColorStop(1,'#9fb0c0');g.fillStyle=m;g.beginPath();g.ellipse(mx,U*.4,U*.078,U*.118,0,0,TAU);g.fill();
 lit(g,U,[U*.28,U*.72]);};
WALLS['gadgets:glasses']=(g,W,H)=>{base(g,W,H,'#eceae4',0);cornice(g,W,H);for(let i=0;i<5;i++){const y=H*(.2+i*.115);g.fillStyle='rgba(255,250,235,.5)';g.fillRect(W*.04,y-H*.08,W*.92,H*.08);shelf(g,W*.04,W*.96,y,H*.01,'#d9d6cc');for(let j=0;j<13;j++)specs(g,W*(.08+j*.07),y,H*.1,SPEC[(i*2+j)%7],(i+j)%4===0);}cabinet(g,W*.03,W*.97,H*.76,H,'#d9d6cc');lamps(g,W,H,[.2,.5,.8]);};
// leather: bags on blocks and shelves, a case, belts hung up
function bag(g,x,y,w,col){const h=w*.72,p=()=>{g.beginPath();g.moveTo(x-w*.42,y-h);g.lineTo(x+w*.42,y-h);g.quadraticCurveTo(x+w*.56,y-h*.4,x+w*.5,y);g.lineTo(x-w*.5,y);g.quadraticCurveTo(x-w*.56,y-h*.4,x-w*.42,y-h);g.closePath();};contact(g,x,y,w*.55,w*.07,.45);g.strokeStyle=mix(col,'#000000',.3);g.lineWidth=w*.05;g.beginPath();g.ellipse(x,y-h,w*.24,w*.26,0,Math.PI,TAU);g.stroke();solid(g,p,col,x-w*.56,x+w*.56,y-h,y,{side:.4,lit:.22,turn:.36,foot:.3});g.fillStyle=mix(col,'#000000',.25);g.fillRect(x-w*.44,y-h*.74,w*.88,h*.05);g.fillStyle='#c9a85a';g.fillRect(x-w*.05,y-h*.8,w*.1,h*.14);}
const HIDE=['#7a4a2a','#22262b','#5b3a24','#a86a3a','#8a2f2a','#c9a06a','#3a3f49'];
DISPLAYS['gadgets:leather']=(g,U,k,r)=>{
 beyond(g,U,'#d8cdb9',(q)=>{for(let i=0;i<3;i++){const y=U*(.3+i*.18);shelf(q,U*.04,U*.96,y,U*.016,'#6b5236');for(let j=0;j<5;j++)bag(q,U*(.14+j*.18),y,U*(.11+((i+j)%3)*.015),HIDE[(i*2+j+k)%7]);}glow(q,U*.5,U*.3,U*.5,U*.3,.28);});
 boards(g,U,U*.83,'#8f7354',r);
 const t1=block(g,k%2?U*.7:U*.3,U*.955,U*.4,U*.3,'#e2dccd'),t2=block(g,k%2?U*.25:U*.75,U*.955,U*.34,U*.16,'#e2dccd');
 bag(g,k%2?U*.7:U*.3,t1+U*.014,U*.26,HIDE[k%7]);bag(g,(k%2?U*.25:U*.75)-U*.07,t2+U*.014,U*.17,HIDE[(k+2)%7]);bag(g,(k%2?U*.25:U*.75)+U*.09,t2+U*.014,U*.13,HIDE[(k+4)%7]);
 const p=()=>{g.beginPath();g.roundRect((k%2?U*.06:U*.8),U*.955-U*.26,U*.15,U*.26,U*.02);};solid(g,p,HIDE[(k+5)%7],(k%2?U*.06:U*.8),(k%2?U*.21:U*.95),U*.695,U*.955,{side:.35,lit:.2});
 lit(g,U,[U*.28,U*.72]);};
WALLS['gadgets:leather']=(g,W,H)=>{base(g,W,H,'#d8cdb9',0);cornice(g,W,H);for(let i=0;i<4;i++){const y=H*(.25+i*.15);shelf(g,W*.03,W*.97,y,H*.016,'#6b5236');for(let j=0;j<10;j++)bag(g,W*(.08+j*.093),y,H*(.11+((i+j)%3)*.015),HIDE[(i*2+j)%7]);}cabinet(g,W*.03,W*.97,H*.76,H,'#6b5236');lamps(g,W,H,[.2,.5,.8]);};
// soap and scent: bottles and jars in pale colours, bars of soap in stacks
const SOAP=['#e9b6c8','#f3ead8','#9ad0c0','#d9c7e6','#f1dba0','#c9dfe9','#e9d3b0'];
function soapStack(g,x,y,w,n,seed){const r=lcg(seed);for(let i=0;i<n;i++){const yy=y-i*w*.3,c=pickOf(r,SOAP),p=()=>{g.beginPath();g.roundRect(x-w/2,yy-w*.28,w,w*.28,w*.08);};solid(g,p,c,x-w/2,x+w/2,yy-w*.28,yy,{side:.25,lit:.25,foot:.2});}contact(g,x,y,w*.6,w*.06,.35);}
DISPLAYS['gadgets:soap']=(g,U,k,r)=>{
 beyond(g,U,'#efe6ea',(q)=>{for(let i=0;i<3;i++){const y=U*(.3+i*.17);shelf(q,U*.04,U*.96,y,U*.012,'#f6f2ea');bottles(q,U*.05,U*.95,y,U*.11,161+i*3+k,SOAP,{labels:.9});}glow(q,U*.5,U*.3,U*.5,U*.3,.34);});
 boards(g,U,U*.83,'#d9cdb8',r);
 const t1=block(g,k%2?U*.7:U*.3,U*.955,U*.44,U*.28,'#f6f2ea'),t2=block(g,k%2?U*.25:U*.75,U*.955,U*.32,U*.4,'#f6f2ea');const cx=k%2?U*.7:U*.3,dx=k%2?U*.25:U*.75;
 for(let j=0;j<4;j++)soapStack(g,cx-U*.15+j*U*.1,t1+U*.014,U*.08,2+((j+k)%3),163+j+k);turned(g,dx-U*.07,t2+U*.014,U*.09,U*.2,SOAP[k%7],BOTTLE);turned(g,dx+U*.06,t2+U*.014,U*.1,U*.13,SOAP[(k+3)%7],JAR);
 ball(g,dx,t2+U*.014-U*.3,U*.06,'#d98a9c');ball(g,dx-U*.06,t2+U*.014-U*.26,U*.045,'#e9b6c8');line(g,[[dx,t2-U*.2],[dx,t2+U*.0]],'#6f8f55',U*.008);
 lit(g,U,[U*.28,U*.72]);};
WALLS['gadgets:soap']=(g,W,H)=>{base(g,W,H,'#efe6ea',0);cornice(g,W,H);for(let i=0;i<4;i++){const y=H*(.24+i*.15);shelf(g,W*.03,W*.97,y,H*.012,'#f6f2ea');if(i%2)for(let j=0;j<18;j++)soapStack(g,W*(.06+j*.052),y,H*.07,1+((i+j)%3),171+j);else bottles(g,W*.04,W*.96,y,H*.1,161+i*3,SOAP,{labels:.9});}cabinet(g,W*.03,W*.97,H*.76,H,'#f6f2ea');lamps(g,W,H,[.2,.5,.8]);};
// souvenirs: a rack of cards, mugs, little flags, a folded shirt or two
function cards(g,x,y,w,h,seed){const r=lcg(seed);g.fillStyle='#55585c';g.fillRect(x-w*.03,y-h,w*.06,h);contact(g,x,y,w*.4,h*.03,.4);for(let i=0;i<5;i++)for(let j=-1;j<=1;j+=2){const cx=x+j*w*.28,cy=y-h*(.16+i*.17),c=pickOf(r,['#3d6f8f','#e3dccb','#b5483a','#6f8f55','#d9a441','#f3f1ea','#7a5a8c']);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(cx-w*.2+1.5,cy-h*.13+1.5,w*.4,h*.13);g.fillStyle=c;g.fillRect(cx-w*.2,cy-h*.13,w*.4,h*.13);g.fillStyle=rgba(pickOf(r,['#f3f1ea','#22262b','#e9c75a']),.7);g.fillRect(cx-w*.14,cy-h*.1,w*.28,h*.05);}}
function mug(g,x,y,w,col){const p=()=>{g.beginPath();g.roundRect(x-w/2,y-w*.9,w,w*.9,w*.08);};contact(g,x,y,w*.6,w*.07,.4);g.strokeStyle=col;g.lineWidth=w*.12;g.beginPath();g.arc(x+w*.55,y-w*.45,w*.22,-1.3,1.3);g.stroke();solid(g,p,col,x-w/2,x+w/2,y-w*.9,y,{side:.4,lit:.26,turn:.34});}
DISPLAYS['gadgets:souvenirs']=(g,U,k,r)=>{const C=['#b5262b','#f3f1ea','#2f5d8a','#e9c75a','#22262b','#3f8f58'];
 beyond(g,U,'#ddd6c8',(q)=>{for(let i=0;i<3;i++){const y=U*(.3+i*.17);shelf(q,U*.04,U*.96,y,U*.014,'#a58a63');for(let j=0;j<8;j++){const x=U*(.1+j*.115);if((i+j)%3===0)mug(q,x,y,U*.06,C[(i+j+k)%6]);else if((i+j)%3===1){g.fillStyle='#b5262b';g.fillRect(x-U*.035,y-U*.09,U*.07,U*.05);g.fillStyle='#f3f1ea';g.fillRect(x-U*.015,y-U*.09,U*.01,U*.05);g.fillRect(x-U*.035,y-U*.07,U*.07,U*.01);line(q,[[x-U*.035,y],[x-U*.035,y-U*.09]],'#8c8478',U*.006);}else foldedStack(q,x,y,U*.08,C,2,lcg(181+i*8+j+k));}}glow(q,U*.5,U*.3,U*.5,U*.3,.3);});
 boards(g,U,U*.83,'#a58a68',r);
 cards(g,k%2?U*.8:U*.2,U*.955,U*.2,U*.6,183+k);const t=block(g,k%2?U*.36:U*.64,U*.955,U*.5,U*.26,'#e6dfd2'),cx=k%2?U*.36:U*.64;
 for(let j=0;j<3;j++)mug(g,cx-U*.17+j*U*.1,t+U*.014,U*.07,C[(j*2+k)%6]);foldedStack(g,cx+U*.16,t+U*.014,U*.13,C,3,lcg(185+k));
 lit(g,U,[U*.28,U*.72]);};
WALLS['gadgets:souvenirs']=(g,W,H)=>{const C=['#b5262b','#f3f1ea','#2f5d8a','#e9c75a','#22262b','#3f8f58'];base(g,W,H,'#ddd6c8',0);cornice(g,W,H);for(let i=0;i<4;i++){const y=H*(.24+i*.15);shelf(g,W*.03,W*.97,y,H*.016,'#a58a63');for(let j=0;j<14;j++){const x=W*(.06+j*.068);if((i+j)%3===0)mug(g,x,y,H*.06,C[(i+j)%6]);else if((i+j)%3===1)foldedStack(g,x,y,H*.09,C,2+((i+j)%2),lcg(191+i*8+j));else{g.fillStyle='#b5262b';g.fillRect(x-H*.04,y-H*.1,H*.08,H*.055);g.fillStyle='#f3f1ea';g.fillRect(x-H*.018,y-H*.1,H*.012,H*.055);g.fillRect(x-H*.04,y-H*.078,H*.08,H*.012);line(g,[[x-H*.04,y],[x-H*.04,y-H*.1]],'#8c8478',H*.006);}}}cabinet(g,W*.03,W*.97,H*.76,H,'#a58a63');lamps(g,W,H,[.2,.5,.8]);};
export const PAINTED=Object.keys(DISPLAYS);

// --- a room's own surfaces -------------------------------------------------------------------------------------------
// Floor boards, 2 m by 2 m, to be repeated: rows of planks with joints at odd places, each plank its own tone, a fine grain.
export function paintBoards(c,col='#a9825a'){const g=c.getContext('2d'),W=c.width,H=c.height,r=lcg(5),rows=10,h=H/rows;g.fillStyle=col;g.fillRect(0,0,W,H);
 for(let j=0;j<rows;j++){let x=-r()*W*.4;while(x<W){const w=W*(.35+r()*.4),t=r(),tone=t<.5?mix(col,'#000000',t*.3):mix(col,'#ffffff',(t-.5)*.24);
   for(const dx of [0,W,-W]){g.fillStyle=tone;g.fillRect(x+dx,j*h,w,h);const l=g.createLinearGradient(0,j*h,0,j*h+h);l.addColorStop(0,'rgba(255,255,255,.1)');l.addColorStop(.12,'rgba(255,255,255,0)');l.addColorStop(.9,'rgba(0,0,0,0)');l.addColorStop(1,'rgba(0,0,0,.28)');g.fillStyle=l;g.fillRect(x+dx,j*h,w,h);g.fillStyle='rgba(30,18,8,.5)';g.fillRect(x+dx,j*h,1.2,h);}
   x+=w;}
  for(let k=0;k<26;k++){const y=j*h+r()*h,x0=r()*W,len=W*(.1+r()*.3);g.strokeStyle=`rgba(${r()<.6?'60,36,16':'255,236,200'},${.05+r()*.08})`;g.lineWidth=.6+r();g.beginPath();g.moveTo(x0,y);g.bezierCurveTo(x0+len*.3,y+(r()-.5)*3,x0+len*.7,y+(r()-.5)*3,x0+len,y);g.stroke();}}
 grain(g,W,H);return true;}
// A wall of a room in its colour: lighter where the lamps fall, shade under the ceiling, at the floor and in the corners.
export function paintPlaster(c,col='#e0d9c8'){const g=c.getContext('2d'),W=c.width,H=c.height;let l=g.createLinearGradient(0,0,0,H);l.addColorStop(0,mix(col,'#000000',.2));l.addColorStop(.1,mix(col,'#ffffff',.1));l.addColorStop(.55,col);l.addColorStop(.9,mix(col,'#000000',.12));l.addColorStop(1,mix(col,'#000000',.3));g.fillStyle=l;g.fillRect(0,0,W,H);
 for(const [a,b] of [[0,W*.14],[W,W*.86]]){l=g.createLinearGradient(a,0,b,0);l.addColorStop(0,'rgba(0,0,0,.24)');l.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=l;g.fillRect(Math.min(a,b),0,W*.14,H);}
 glow(g,W*.3,H*.3,W*.3,H*.4,.14);glow(g,W*.72,H*.3,W*.3,H*.4,.14);grain(g,W,H);return true;}
// A counter's front: framed wooden panels over a dark kick board, the worktop's shade along the top.
export function paintCounter(c,col='#8a6a48'){const g=c.getContext('2d'),W=c.width,H=c.height,r=lcg(9);let l=g.createLinearGradient(0,0,0,H);l.addColorStop(0,mix(col,'#000000',.45));l.addColorStop(.07,mix(col,'#ffffff',.06));l.addColorStop(.8,mix(col,'#000000',.1));l.addColorStop(1,mix(col,'#000000',.3));g.fillStyle=l;g.fillRect(0,0,W,H);
 for(let k=0;k<120;k++){const x=r()*W,y0=r()*H;g.strokeStyle=`rgba(${r()<.6?'40,24,10':'255,230,190'},${.04+r()*.07})`;g.lineWidth=.6+r();g.beginPath();g.moveTo(x,y0);g.lineTo(x+(r()-.5)*4,y0+H*(.1+r()*.3));g.stroke();}
 const n=Math.max(2,Math.round(W/H*1.1)),kick=H*.1;for(let i=0;i<n;i++){const x=W*i/n+W*.012,w=W/n-W*.024,y=H*.11,h=H-kick-H*.16;g.strokeStyle='rgba(0,0,0,.45)';g.lineWidth=H*.012;g.strokeRect(x,y,w,h);g.strokeStyle='rgba(255,240,210,.16)';g.strokeRect(x+H*.012,y+H*.012,w,h);const p=g.createLinearGradient(x,y,x+w,y+h);p.addColorStop(0,'rgba(255,240,210,.07)');p.addColorStop(1,'rgba(0,0,0,.1)');g.fillStyle=p;g.fillRect(x+H*.02,y+H*.02,w-H*.04,h-H*.04);}
 g.fillStyle=mix(col,'#000000',.62);g.fillRect(0,H-kick,W,kick);grain(g,W,H);return true;}
