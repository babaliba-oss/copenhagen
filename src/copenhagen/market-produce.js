// Fruit, vegetables and the other goods of a market, piece by piece (docs/places/torvehallerne.md).
//
// "add vegetables and fruits for real.. not this roblox shit" (Daniel, 27 Dec 2026): a crate was one flat coloured
// square. A crate now holds a heap of single pieces: apples and oranges in a pile, cucumbers lying side by side,
// carrots with their tops, hands of bananas, heads of lettuce and cabbage, melons, pumpkins, punnets of berries.
// Every piece is one instance of a few small shapes (one draw call a shape, a colour an instance), so a stall of
// three hundred pieces costs as many draw calls as one apple.
import * as THREE from 'three';

// r: a piece's radius in metres; squash: its height over its width; long: its length over its width; colours: one is
// drawn for each piece. rod: lying pieces, l long. cone: carrots, the tip to the buyer. head: leafy and faceted.
// big: few and large. punnet: a small box of berries.
export const KINDS={
 'red apples':{shape:'ball',r:.05,squash:.92,colours:['#b8322a','#c8402f','#cf5a3a','#a82a25']},
 'green apples':{shape:'ball',r:.05,squash:.92,colours:['#8fb84a','#a3c456','#7fae45']},
 oranges:{shape:'ball',r:.052,colours:['#e8892b','#ee9a35','#e27f22']},
 clementines:{shape:'ball',r:.04,squash:.85,colours:['#f08a1c','#f39a2c','#ec7f14']},
 lemons:{shape:'ball',r:.038,long:1.4,colours:['#f0d24a','#ecc93a','#f3da60']},
 pears:{shape:'ball',r:.042,squash:1.3,colours:['#b9c45a','#c7cc66','#a9b84e']},
 tomatoes:{shape:'ball',r:.046,squash:.84,colours:['#d9392b','#c92f25','#e04a34']},
 potatoes:{shape:'ball',r:.046,squash:.8,long:1.3,colours:['#b99563','#a8834f','#c4a472']},
 onions:{shape:'ball',r:.044,squash:1.05,colours:['#c9904e','#b97f3f','#d39f5c']},
 'red onions':{shape:'ball',r:.044,squash:1.05,colours:['#7b3f6a','#8a4a78','#6c3460']},
 beetroot:{shape:'ball',r:.044,colours:['#6a2440','#5c1f38','#7a2c4a']},
 peppers:{shape:'ball',r:.05,squash:1.2,colours:['#d9392b','#f0c53a','#4f8f3a','#e07c3a']},
 aubergines:{shape:'rod',r:.038,l:.2,colours:['#3b2244','#4a2a52']},
 cucumbers:{shape:'rod',r:.026,l:.28,colours:['#3f7a3a','#35692f','#4a8642']},
 courgettes:{shape:'rod',r:.03,l:.2,colours:['#5f8f3a','#6c9c44']},
 leeks:{shape:'rod',r:.022,l:.38,colours:['#eef0dc','#e6ead2'],tip:['#5d8f3a','#4f7f30']},
 carrots:{shape:'cone',r:.022,l:.2,colours:['#e07c3a','#e88a3f','#d9702e'],tuft:'#4f8f3a'},
 bananas:{shape:'banana',l:.2,colours:['#f0d24a','#e9c63a','#f4dc5e']},
 lettuce:{shape:'head',r:.09,squash:.72,colours:['#a8c45a','#93b84c','#b6cf68']},
 cabbage:{shape:'head',r:.1,squash:.88,colours:['#cfe0a8','#c2d696']},
 'red cabbage':{shape:'head',r:.095,squash:.9,colours:['#6b3a6a','#7a4578']},
 cauliflower:{shape:'head',r:.078,squash:.8,colours:['#f1ede0','#ebe5d2'],collar:'#7fae45'},
 broccoli:{shape:'head',r:.074,squash:.85,colours:['#2f6b35','#3a7a3f']},
 herbs:{shape:'head',r:.052,squash:.6,long:2,colours:['#3f8f48','#4a9a50','#357f3e']},
 melons:{shape:'big',r:.115,long:1.25,colours:['#2f5e35','#3a6b3d']},
 pumpkins:{shape:'big',r:.125,squash:.72,colours:['#e07c3a','#d96f2e','#e58a45']},
 strawberries:{shape:'punnet',colours:['#c8312b','#d23c33']},
 blueberries:{shape:'punnet',colours:['#3a3f6b','#444a7a']},
 raspberries:{shape:'punnet',colours:['#c23a5a','#cc4a68']}};
export const PRODUCE={top:.4,round:.045,punnet:[.11,.05],box:'#d5dadb'}; // top: the share of the second layer's places that hold a piece. round: a piece this wide and wider is drawn with the rounder shape
// What shows between the pieces of a heap: the kind's own colour, in shade.
export function fillColour(name){const k=KINDS[name];return k?'#'+new THREE.Color(k.colours[0]).multiplyScalar(.5).getHexString():'#6f5a3c';}

const rnd=seed=>{let a=(seed>>>0)||1;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};};
// The places of a layer: columns da apart along a, rows dz apart along o, every other row set half a place aside.
function grid(a0,a1,o0,o1,da,dz,stagger,fn){
 if(a1-a0<da*.6||o1-o0<dz*.6)return;const na=Math.max(1,Math.floor((a1-a0)/da+1e-6)),no=Math.max(1,Math.floor((o1-o0)/dz+1e-6)),pa=(a1-a0-na*da)/2,po=(o1-o0-no*dz)/2;
 for(let j=0;j<no;j++){const off=stagger&&j%2&&na>1?da/2:0,n=off?na-1:na;for(let i=0;i<n;i++)fn(a0+pa+da*(i+.5)+off,o0+po+dz*(j+.5),i,j);}
}

let shapes=null;
// The few shapes every piece is an instance of, each about one unit in size.
export function produceShapes(){
 if(shapes)return shapes;
 const ball=new THREE.IcosahedronGeometry(1,1),bead=new THREE.OctahedronGeometry(1,1),big=new THREE.IcosahedronGeometry(1,2); // bead: the small pieces and the lying ones, 32 triangles each
 // leafy: a ball with its points pushed in and out, shaded by its faces
 const head=new THREE.IcosahedronGeometry(1,1),p=head.attributes.position,v=new THREE.Vector3();
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const h=Math.sin(Math.round(v.x*50)*12.9898+Math.round(v.y*50)*78.233+Math.round(v.z*50)*37.719)*43758.5453,k=1+((h-Math.floor(h))-.5)*.34;p.setXYZ(i,v.x*k,v.y*k,v.z*k);}
 head.computeVertexNormals();
 const cone=new THREE.ConeGeometry(1,1,6);cone.rotateX(Math.PI/2); // lying, the tip to +z
 const box=new THREE.BoxGeometry(1,1,1),lamp=new THREE.ConeGeometry(1,1,10,1,true),nub=new THREE.OctahedronGeometry(1,0); // nub: the smallest things, eight faces
 // a wheel (a cheese, a tin, a bowl, a bucket): eight sides and a lid, no bottom. A bottle: turned, six sides, one unit high
 const wheel=new THREE.LatheGeometry([[1,-.5],[1,.5],[0,.5]].map(([x,y])=>new THREE.Vector2(x,y)),8),bottle=new THREE.LatheGeometry([[1,0],[1,.6],[.4,.78],[.4,1],[0,1]].map(([x,y])=>new THREE.Vector2(x,y)),6);
 // a banana: a bent tube along z, thin at both ends
 const rr=[.035,.085,.1,.1,.085,.04],seg=5,pos=[],idx=[];
 for(let i=0;i<rr.length;i++){const u=i/(rr.length-1),z=u-.5,x=.17*(1-(2*u-1)**2),tx=.17*-4*(2*u-1),l=Math.hypot(tx,1),nx=1/l,nz=-tx/l; // the centre line's normal in the flat
  for(let j=0;j<seg;j++){const f=j/seg*Math.PI*2;pos.push(x+Math.cos(f)*rr[i]*nx,Math.sin(f)*rr[i],z+Math.cos(f)*rr[i]*nz);}}
 for(let i=0;i<rr.length-1;i++)for(let j=0;j<seg;j++){const a=i*seg+j,b=i*seg+(j+1)%seg,c=a+seg,d=b+seg;idx.push(a,b,c,b,d,c);}
 const banana=new THREE.BufferGeometry();banana.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));banana.setIndex(idx);banana.computeVertexNormals();
 return shapes={ball,bead,big,head,nub,cone,box,wheel,bottle,lamp,banana};
}

// A batch of pieces. piece(): one piece at a world point. heap(): a crate's worth of one kind.
// K(a,o,dy) -> [x,y,z]: the world point at a across and o deep on the heap's floor, dy over it. yaw: the turn that sets a
// piece's long axis along +o. size: 1, or more for fewer and larger pieces (a phone).
export function produceBatch(){
 const lists=new Map(),M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),P=new THREE.Vector3(),S=new THREE.Vector3(),C=new THREE.Color();let total=0;
 const piece=(shape,at,yaw,scale,colour,shade=1)=>{const l=lists.get(shape)||lists.set(shape,{m:[],c:[]}).get(shape);E.set(0,yaw,0);Q.setFromEuler(E);M.compose(P.set(at[0],at[1],at[2]),Q,S.set(scale[0],scale[1],scale[2]));for(let i=0;i<16;i++)l.m.push(M.elements[i]);C.set(colour).multiplyScalar(shade);l.c.push(C.r,C.g,C.b);total++;};
 function heap(name,{K,a0,a1,o0,o1,yaw=0,seed=1,size=1,top=PRODUCE.top,round=PRODUCE.round}){ // top: the second layer's share, 0 for none. round: pieces this wide and wider get the rounder shape (1: none does, behind glass)
  const k=KINDS[name];if(!k)return 0;const R=rnd(seed),before=total,pick=(l=k.colours)=>l[Math.floor(R()*l.length)],sh=()=>.88+R()*.22,turn=()=>yaw+R()*6.2832;
  if(k.shape==='ball'){const r=k.r*size,sy=r*(k.squash||1),sz=r*(k.long||1),da=2*r,dz=2*r*.9,g=k.r>=round?'ball':'bead';
   grid(a0,a1,o0,o1,da,dz,true,(a,o)=>piece(g,K(a+(R()-.5)*.24*r,o+(R()-.5)*.24*r,sy*(.55+R()*.3)),turn(),[r,sy,sz],pick(),sh()));
   if(top>0)grid(a0+r,a1-r,o0+r,o1-r,da*1.08,dz*1.15,true,(a,o)=>{if(R()<top)piece(g,K(a+(R()-.5)*.3*r,o+(R()-.5)*.3*r,sy*(1.75+R()*.25)),turn(),[r,sy,sz],pick(),sh());});}
  else if(k.shape==='rod'){const r=k.r*size,l=k.l*size,da=2*r*1.1,dz=l*1.05;
   const lay=(a,o,dy,chance)=>{if(R()>chance)return;const y=yaw+(R()-.5)*.3,w=K(a,o,dy),s=Math.sin(y),c=Math.cos(y);
    if(!k.tip){piece('bead',w,y,[r,r,l/2],pick(),sh());return;}
    piece('bead',[w[0]-s*l*.2,w[1],w[2]-c*l*.2],y,[r,r,l*.3],pick(),sh());piece('bead',[w[0]+s*l*.2,w[1],w[2]+c*l*.2],y,[r*1.3,r*.9,l*.3],pick(k.tip),sh());}; // a leek: the white shaft, the green leaves
   grid(a0,a1,o0,o1,da,dz,false,(a,o)=>lay(a,o,r*.85,1));if(top>0)grid(a0+r,a1-r,o0,o1,da,dz,false,(a,o)=>lay(a,o,r*2.4,top+.1));}
  else if(k.shape==='cone'){const r=k.r*size,l=k.l*size,da=2*r*1.3,dz=(l+.06*size)*1.03;
   const lay=(a,o,dy,chance)=>{if(R()>chance)return;const y=yaw+(R()-.5)*.35,w=K(a,o,dy),s=Math.sin(y),c=Math.cos(y);piece('cone',[w[0]+s*.03*size,w[1],w[2]+c*.03*size],y,[r,r,l],pick(),sh());
    if(k.tuft)piece('nub',[w[0]-s*(l/2+.005*size),w[1]+.004,w[2]-c*(l/2+.005*size)],y,[.026*size,.016*size,.055*size],k.tuft,sh());};
   grid(a0,a1,o0,o1,da,dz,false,(a,o)=>lay(a,o,r*.9,1));if(top>0)grid(a0+r,a1-r,o0,o1,da,dz,false,(a,o)=>lay(a,o,r*2.5,top+.1));}
  else if(k.shape==='banana'){const l=k.l*size;
   grid(a0,a1,o0,o1,l*1.05,l*.95,false,(a,o)=>{const y0=yaw+(R()-.5)*.8+(R()<.5?Math.PI:0),n=4+Math.floor(R()*2);
    for(let i=0;i<n;i++){const y=y0+(i-(n-1)/2)*.18,w=K(a,o,l*.1+i*.003),side=(i-(n-1)/2)*l*.15;piece('banana',[w[0]+Math.cos(y)*side,w[1],w[2]-Math.sin(y)*side],y,[l,l,l],pick(),sh());}});}
  else if(k.shape==='head'){const r=k.r*size,sy=r*(k.squash||1),lg=k.long||1;
   grid(a0,a1,o0,o1,2*r*1.02,2*r*lg,lg===1,(a,o)=>{const y=lg>1?yaw+(R()-.5)*.5:turn(),w=K(a+(R()-.5)*.1*r,o+(R()-.5)*.1*r,sy*.8);piece('head',w,y,[r,sy,r*lg],pick(),sh());
    if(k.collar)piece('head',[w[0],w[1]-sy*.35,w[2]],y+1,[r*1.14,sy*.7,r*1.14],k.collar,sh());});}
  else if(k.shape==='big'){const r=k.r*size,sy=r*(k.squash||1),lg=k.long||1;
   grid(a0,a1,o0,o1,2*r*lg,2*r,false,(a,o)=>piece('big',K(a,o,sy*.9),yaw+Math.PI/2+(R()-.5)*.5,[r,sy,r*lg],pick(),sh()));}
  else if(k.shape==='punnet'){const s=PRODUCE.punnet[0]*size,h=PRODUCE.punnet[1]*size;
   grid(a0,a1,o0,o1,s*1.12,s*1.12,false,(a,o)=>{const w=K(a,o,h/2);piece('box',w,yaw,[s,h,s],PRODUCE.box);piece('bead',[w[0],w[1]+h/2+.002,w[2]],turn(),[s*.45,.022*size,s*.45],pick(),sh());});}
  return total-before;
 }
 // -> the batch's meshes, one a shape. lit: the lamps (shape 'lamp') glow.
 function meshes({name='Produce',receive=true}={}){
  const G=produceShapes(),mat=new THREE.MeshStandardMaterial({roughness:.62,metalness:0}),lit=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),out=[];
  for(const [shape,l] of lists){const n=l.c.length/3,im=new THREE.InstancedMesh(G[shape],shape==='lamp'?lit:mat,n);im.instanceMatrix.array.set(l.m);im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(l.c),3);
   im.name=name+': '+shape;im.castShadow=false;im.receiveShadow=receive;im.computeBoundingSphere();out.push(im);}
  return out;
 }
 return {piece,heap,meshes,rnd,get count(){return total;},shapes:()=>[...lists.keys()]};
}
