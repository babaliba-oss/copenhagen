import * as THREE from 'three';

// The start from above (2026-12-22). Once the city has loaded, the welcome card stands beside the whole city seen from
// the air: the stand-in houses of the far skyline on a drawn map, the starting points as labels. A click or tap on the
// city picks the nearest street to start in, a label picks its place, and Let's explore flies the camera down to the car.
// Drag moves the view, the wheel or a pinch brings it nearer.
// This file: the camera's pose and its limits, where a point of the screen meets the ground, the gestures, the labels.
// main.js owns what is drawn (the map under the houses, the far city, fog and far plane) and what a pick does.
export const OVERVIEW={tilt:.94,near:320,far:2700,first:1650,fov:40}; // tilt: radians down from level (54 degrees); distances of the lens from the point looked at

// The lens `dist` from the ground point (x, z), south of it (turn 0 looks north, as the minimap does), `tilt` down.
export function overviewPose(o){
 const up=Math.sin(OVERVIEW.tilt)*o.dist,back=Math.cos(OVERVIEW.tilt)*o.dist,turn=o.turn||0;
 return {position:[o.x+Math.sin(turn)*back,up,o.z+Math.cos(turn)*back],target:[o.x,0,o.z]};
}
// Kept inside the map: the point looked at within `half` of the centre, the lens between its nearest and furthest.
// With the picture's shape (`aspect`, width over height) the picture itself stays on the map: the ends of its middle
// row, its top and its foot do not pass the map's edge. Without it the point looked at could be the edge itself, and
// half the picture was the empty sky past the last houses (Daniel, 2026-12-23: "the edges of the city, looks v bad").
// `card`: the welcome card's shift (shares of the picture, as framed() uses): the part under the card may pass the
// edge, or a place at the map's rim could never be brought out from under it.
export function clampOverview(o,{cx=0,cz=0,half=2750,extent=half,aspect=0,card=[0,0]}={}){ // extent: half the side of the square the city is drawn on (the houses' edge); half: how far from the centre a start may lie
 o.dist=Math.max(OVERVIEW.near,Math.min(OVERVIEW.far,o.dist));
 let w=0,e=0,n=0,f=0;
 if(aspect>0){const h=OVERVIEW.fov*Math.PI/360,up=Math.sin(OVERVIEW.tilt),back=Math.cos(OVERVIEW.tilt),side=Math.tan(h)*aspect*o.dist,[kx,ky]=card;
  n=(up/Math.tan(OVERVIEW.tilt-h)-back)*o.dist;f=(back-up/Math.tan(OVERVIEW.tilt+h))*o.dist; // how far the picture's top and foot lie north and south of the point looked at
  w=side*(1-4*Math.max(0,kx));e=side*(1-4*Math.max(0,-kx));f-=2*Math.max(0,ky)*(n+f);}
 const x0=Math.max(cx-half,Math.min(cx,cx-extent+w)),x1=Math.min(cx+half,Math.max(cx,cx+extent-e)),z0=Math.max(cz-half,Math.min(cz,cz-extent+n)),z1=Math.min(cz+half,Math.max(cz,cz+extent-f));
 o.x=Math.max(x0,Math.min(x1,o.x));o.z=Math.max(z0,Math.min(z1,o.z));return o;
}
// Where the ray through a screen point meets the ground (y = 0): [x, z], or null at and above the horizon.
// nx, ny: -1..1 across and up the picture. The camera's matrices must be current.
const _near=new THREE.Vector3(),_far=new THREE.Vector3();
export function groundPoint(camera,nx,ny){
 _near.set(nx,ny,-1).unproject(camera);_far.set(nx,ny,1).unproject(camera);
 const dy=_far.y-_near.y;if(!(dy<-1e-9))return null;const t=-_near.y/dy;if(!(t>0))return null;
 return [_near.x+(_far.x-_near.x)*t,_near.z+(_far.z-_near.z)*t];
}

// The square of ground a sharp map should cover for this view: the box round where the picture's foot, sides and the
// line four fifths up it meet the ground (the strip above that is far off and small), a sixth larger each way so a
// short drag stays inside it. {cx, cz, span} in metres, or null when the camera sees no ground there.
export function groundView(camera,margin=1.16){
 let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
 for(const [nx,ny] of [[-1,-1],[1,-1],[-1,.6],[1,.6],[0,-1],[0,.6]]){const g=groundPoint(camera,nx,ny);if(!g)return null;x0=Math.min(x0,g[0]);x1=Math.max(x1,g[0]);z0=Math.min(z0,g[1]);z1=Math.max(z1,g[1]);}
 return {cx:(x0+x1)/2,cz:(z0+z1)/2,span:Math.max(x1-x0,z1-z0)*margin,box:[x0,z0,x1,z1]};
}
// Whether a sharp map drawn for `have` still serves the view `want`: the view's box inside it, and not drawn for a view
// more than 1.6 times as wide (then its points are too coarse for this one).
export const detailServes=(have,want)=>!!have&&!!want&&have.span<=want.span*1.6&&want.box[0]>=have.cx-have.span/2&&want.box[2]<=have.cx+have.span/2&&want.box[1]>=have.cz-have.span/2&&want.box[3]<=have.cz+have.span/2;

// A drag keeps the grabbed point of the ground under the pointer; two pointers (or the wheel) change the distance.
// A press that neither moved 8 px nor lasted half a second is a pick: onPick(x, z).
// covered(x, y): whether that point of the picture lies under the welcome card (a label there showed through its glass).
export function createStartOverview({element,camera,bounds,start={x:0,z:0},onPick,labelLayer=null,card=null,covered=null,doc=globalThis.document}){
 // The welcome card covers one side of the picture (or its foot, on an upright phone): a place is framed in the middle
 // of what is left. card() gives the shift as shares of the picture's width and height; on the ground that is
 // `dist` times the lens's spread (and 1/sin(tilt) more up the picture, the ground lying at a slant).
 const framed=(x,z,dist)=>{const [sx,sy]=card?.()||[0,0],spread=2*dist*Math.tan(OVERVIEW.fov*Math.PI/360),aspect=element.clientWidth/Math.max(1,element.clientHeight);
  return {x:x-sx*spread*aspect,z:z+sy*spread/Math.sin(OVERVIEW.tilt),dist};};
 const lim=()=>({...bounds,aspect:element.clientWidth/Math.max(1,element.clientHeight),card:card?.()||[0,0]}); // the map's limits for the picture as it is now (clampOverview)
 const o=clampOverview({...framed(start.x,start.z,OVERVIEW.first),turn:0},lim());let aim=null,active=false,moved=0; // moved: counts changes of the view (the labels follow)
 const pointers=new Map();let press=null,span=0;
 const ndc=e=>{const r=element.getBoundingClientRect();return [(e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height*2-1)];};
 const place=()=>{const p=overviewPose(o);camera.position.set(...p.position);camera.lookAt(...p.target);camera.updateMatrixWorld();};
 const down=e=>{if(!active||e.button>0)return;element.setPointerCapture?.(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});aim=null;
  if(pointers.size===1){place();press={x:e.clientX,y:e.clientY,t:performance.now(),far:false,at:groundPoint(camera,...ndc(e))};}
  else{press=null;const [a,b]=[...pointers.values()];span=Math.hypot(a.x-b.x,a.y-b.y);}};
 const move=e=>{const p=pointers.get(e.pointerId);if(!active||!p)return;p.x=e.clientX;p.y=e.clientY;
  if(pointers.size===1&&press){if(Math.hypot(e.clientX-press.x,e.clientY-press.y)>8)press.far=true;
   if(press.far&&press.at){place();const g=groundPoint(camera,...ndc(e));if(g){o.x+=press.at[0]-g[0];o.z+=press.at[1]-g[1];clampOverview(o,lim());moved++;}}}
  else if(pointers.size>=2){const [a,b]=[...pointers.values()],s=Math.hypot(a.x-b.x,a.y-b.y);if(span>0&&s>0){o.dist*=span/s;clampOverview(o,lim());moved++;}span=s;}};
 const up=e=>{if(!pointers.delete(e.pointerId))return;
  if(active&&press&&!press.far&&performance.now()-press.t<500&&press.at)onPick?.(press.at[0],press.at[1]);
  press=null;span=0;};
 const wheel=e=>{if(!active)return;e.preventDefault();aim=null;o.dist*=Math.exp(Math.max(-120,Math.min(120,e.deltaY))*.0016);clampOverview(o,lim());moved++;};
 element.addEventListener('pointerdown',down);element.addEventListener('pointermove',move);element.addEventListener('pointerup',up);element.addEventListener('pointercancel',up);element.addEventListener('wheel',wheel,{passive:false});

 // The labels: one button per starting point, laid over its place; the chosen start has its own pin.
 const labels=[];let shown=-1,pin=null;
 function setLabels(list,pick){
  if(!labelLayer)return;labelLayer.replaceChildren();labels.length=0;
  for(const l of list){const b=doc.createElement('button');b.type='button';b.className='overview-label';b.textContent=l.name;b.addEventListener('click',()=>pick(l));labelLayer.append(b);labels.push({el:b,x:l.x,z:l.z,item:l});}
  pin=doc.createElement('div');pin.className='overview-pin';pin.setAttribute('aria-hidden','true');labelLayer.append(pin);shown=-1;
 }
 const v=new THREE.Vector3();
 function layout(chosen){
  const w=element.clientWidth,h=element.clientHeight,lens=camera.fov*1e4+w+h; // the picture's own shape counts too: the lens narrows on the first frame from above
  if(!labelLayer||shown===moved&&layout.chosen===chosen&&layout.lens===lens)return;shown=moved;layout.chosen=chosen;layout.lens=lens;
  const at=(x,z)=>{v.set(x,0,z).project(camera);return v.z>1||Math.abs(v.x)>1.05||Math.abs(v.y)>1.05?null:[(v.x+1)/2*w,(1-v.y)/2*h];};
  for(const l of labels){let p=at(l.x,l.z);const on=l.item===chosen;if(p&&covered?.(p[0],p[1]))p=null;l.el.hidden=!p;l.el.classList.toggle('chosen',on);if(p)l.el.style.transform=`translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-100%)`;}
  if(pin){const p=chosen&&!labels.some(l=>l.item===chosen)?at(chosen.x,chosen.z):null;pin.hidden=!p;if(p){pin.textContent=chosen.name||'';pin.style.transform=`translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-100%)`;}}
 }
 return {
  state:o,get active(){return active;},get moved(){return moved;}, // moved: goes up with every change of the view
  enter(){active=true;if(labelLayer)labelLayer.hidden=false;moved++;},
  leave(){active=false;pointers.clear();press=null;if(labelLayer)labelLayer.hidden=true;},
  // glide to look at a place (the ‹ › picker, a label, a pick): nearer if the view was far out
  lookAt(x,z,dist=Math.min(o.dist,900)){aim=framed(x,z,dist);},
  // the camera for this frame; `chosen` is the current starting point (its label or pin is marked)
  update(dt,chosen=null){
   if(aim){const k=1-Math.exp(-dt*3.2);o.x+=(aim.x-o.x)*k;o.z+=(aim.z-o.z)*k;o.dist+=(aim.dist-o.dist)*k;clampOverview(o,lim());moved++;if(Math.hypot(aim.x-o.x,aim.z-o.z)<1&&Math.abs(aim.dist-o.dist)<2)aim=null;}
   place();layout(chosen);return overviewPose(o);
  },
  setLabels,
  dispose(){element.removeEventListener('pointerdown',down);element.removeEventListener('pointermove',move);element.removeEventListener('pointerup',up);element.removeEventListener('pointercancel',up);element.removeEventListener('wheel',wheel);labelLayer?.replaceChildren();},
 };
}
