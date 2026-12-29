// Beds under the trees that stand on the carriageway (cities/<id>/tree-beds.json, written by scripts/tree-beds.mjs;
// docs/COPENHAGEN.md "Trees on the asphalt stand in beds").
//
// The city's tree register has trees in parking strips, medians and kerb build-outs; the ground data has no bed for
// them, and the game drew them growing out of bare asphalt (the 54th helper at (775,-1606), round 79's pictures at
// (764,-1604)). Each gets a bed: a frame of granite kerb stones, soil inside, the long side along the street. Drawn
// only where the game has drawn the tree (a tree a square replaced or a cutting took has no bed left behind). Nothing
// solid: the trunk already is.
import * as THREE from 'three';

export const TREE_BED={frame:.14,top:.15,soil:.115,foot:-.06,cell:160,match:.35,stone:'#9d9089',earth:'#4a4036'}; // metres; top: the frame over the terrain (the street's kerb stones stand 16 cm, people 13); soil: the earth's level

// file: tree-beds.json; trees: the drawn trees [{p:[x,z]}]; groundAt(x,z). -> {group, count:{beds, drawn, cells}}
export function createTreeBeds(file,{groundAt,trees=[]}={}){
 const B=TREE_BED,b=file?.beds||[],group=new THREE.Group();group.name='Tree beds';
 const has=new Set();for(const t of trees)has.add(Math.round(t.p[0]*2)+','+Math.round(t.p[1]*2)); // by half metre
 const near=(x,z)=>{const i=Math.round(x*2),j=Math.round(z*2);for(let a=-1;a<=1;a++)for(let c=-1;c<=1;c++)if(has.has((i+a)+','+(j+c)))return trees.length?trees.some(t=>Math.abs(t.p[0]-x)<B.match&&Math.abs(t.p[1]-z)<B.match):true;return false;};
 const cells=new Map(),stone=new THREE.Color(B.stone),earth=new THREE.Color(B.earth),g=(x,z)=>groundAt(x,z)||0,count={beds:b.length/5,drawn:0,cells:0};
 // a box on the ground from four corners (in order round it): its top and four sides, each vertex at its own ground
 const box=(o,q,lo,hi,c,tone)=>{const P=q.map(([x,z])=>[x,g(x,z),z]),tri=(A,B2,C,k)=>{o.pos.push(...A,...B2,...C);for(let i=0;i<3;i++)o.col.push(c.r*tone*k,c.g*tone*k,c.b*tone*k);};
  const T=P.map(p=>[p[0],p[1]+hi,p[2]]),L=P.map(p=>[p[0],p[1]+lo,p[2]]);tri(T[0],T[2],T[1],1);tri(T[0],T[3],T[2],1);
  if(hi>lo)for(let i=0;i<4;i++){const j=(i+1)%4;tri(T[i],T[j],L[j],.86);tri(T[i],L[j],L[i],.86);}};
 for(let i=0;i+4<b.length;i+=5){const x=b[i]/100,z=b[i+1]/100,h=b[i+2]/100,hw=b[i+3]/100,hl=b[i+4]/100;if(trees.length&&!near(x,z))continue;count.drawn++;
  const k=Math.floor(x/B.cell)+','+Math.floor(z/B.cell);let o=cells.get(k);if(!o)cells.set(k,o={pos:[],col:[]});
  const s=Math.sin(h),c=Math.cos(h),at=(f,r)=>[x-s*f+c*r,z-c*f-s*r],rect=(f0,f1,r0,r1)=>[at(f0,r0),at(f1,r0),at(f1,r1),at(f0,r1)],F=B.frame,tone=.93+((Math.abs(Math.round(x*7+z*13))%15)/100);
  box(o,rect(-hl,hl,-hw,-hw+F),B.foot,B.top,stone,tone);box(o,rect(-hl,hl,hw-F,hw),B.foot,B.top,stone,tone*.985); // the two long stones
  box(o,rect(-hl,-hl+F,-hw+F,hw-F),B.foot,B.top,stone,tone*1.015);box(o,rect(hl-F,hl,-hw+F,hw-F),B.foot,B.top,stone,tone); // the two ends between them
  box(o,rect(-hl+F,hl-F,-hw+F,hw-F),B.soil,B.soil,earth,.9+((Math.abs(Math.round(x*3+z*5))%21)/100));} // the earth
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95});
 for(const [k,o] of cells){const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(o.pos,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(o.col,3));geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,material);mesh.name='Tree beds '+k;mesh.receiveShadow=true;group.add(mesh);count.cells++;}
 return {group,count};
}
