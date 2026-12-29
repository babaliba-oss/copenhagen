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
WALLS['gadgets:home']=(g,W,H)=>{const col=['#3d6f8f','#e3dccb','#b5483a','#6f8f55','#d9a441','#2a2f3a','#f3f1ea','#7a5a8c','#c98a6a'];base(g,W,H,'#ddd6c8',0);cornice(g,W,H);for(let i=0;i<4;i++){const y=H*(.24+i*.15);shelf(g,W*.03,W*.97,y,H*.016,'#b9a583');for(let j=0;j<12;j++){const x=W*(.07+j*.078),t=(i+j)%3;if(t===0)turned(g,x,y,H*.07,H*.11,col[(i*3+j)%col.length],VASE);else if(t===1)bowl(g,x,y,H*.09,col[(i+j*2)%col.length]);else turned(g,x,y,H*.05,H*.1,col[(i*5+j)%col.length],BOTTLE);}}cabinet(g,W*.03,W*.97,H*.76,H,'#b9a583');lamps(g,W,H,[.2,.5,.8]);};
WALLS['gadgets:jewels']=(g,W,H)=>{base(g,W,H,'#e9e3d6',0);cornice(g,W,H);for(let i=0;i<5;i++){const x=W*(.12+i*.19);g.save();g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=H*.03;g.shadowOffsetY=H*.015;g.fillStyle='#1d2230';g.fillRect(x-W*.07,H*.16,W*.14,H*.4);g.restore();g.strokeStyle='#b89a55';g.lineWidth=H*.012;g.strokeRect(x-W*.07,H*.16,W*.14,H*.4);for(let j=0;j<3;j++){g.strokeStyle=(i+j)%2?'#e9c75a':'#d5dade';g.lineWidth=H*.008;g.beginPath();g.moveTo(x-W*.04,H*(.2+j*.12));g.quadraticCurveTo(x,H*(.3+j*.12),x+W*.04,H*(.2+j*.12));g.stroke();glint(g,x,H*(.25+j*.12),H*.014);}}cabinet(g,W*.03,W*.97,H*.72,H,'#5b4a38');lamps(g,W,H,[.2,.5,.8]);};
WALLS['gadgets']=(g,W,H)=>{base(g,W,H,'#e6e4df',0);cornice(g,W,H);const r=lcg(61);for(let i=0;i<2;i++)for(let j=0;j<5;j++)screen(g,W*(.12+j*.19),H*(.36+i*.26),W*.16,r,{foot:false});cabinet(g,W*.03,W*.97,H*.76,H,'#d9d6cf');lamps(g,W,H,[.2,.5,.8]);};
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
