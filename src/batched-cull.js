// three's per-instance culling of a BatchedMesh walks every instance of the batch on every frame, and again for the
// shadow pass (45,000 trees in each of three levels: 1.2 ms a frame on a phone-class CPU), and uploads the draw list
// each time. For a batch whose instances never move: their bounding spheres are kept once, the shown ones in a short
// list (setVisibleAt is wrapped) and only that list is tested against the view; the draw list is uploaded only when it
// changed. Call once the instances are placed (and, as a rule, hidden).
import * as THREE from 'three';
const _m=new THREE.Matrix4(),_s=new THREE.Sphere(),_f=new THREE.Frustum();
export function cullShownOnly(bm){
 const info=bm._instanceInfo,geo=bm._geometryInfo;
 if(!info||!geo||!bm._multiDrawStarts||!bm._multiDrawCounts||!bm._indirectTexture?.image?.data)return bm; // not the three this was written for: its own culling stays
 const n=info.length,sph=new Float32Array(n*4),start=new Uint32Array(n),cnt=new Uint32Array(n),pos=new Int32Array(n).fill(-1),list=new Int32Array(n);let shown=0;
 bm.updateMatrixWorld(true);
 for(let i=0;i<n;i++){
  if(!info[i].active)continue;const g=info[i].geometryIndex;
  bm.getMatrixAt(i,_m);bm.getBoundingSphereAt(g,_s).applyMatrix4(_m).applyMatrix4(bm.matrixWorld);
  sph[i*4]=_s.center.x;sph[i*4+1]=_s.center.y;sph[i*4+2]=_s.center.z;sph[i*4+3]=_s.radius;start[i]=geo[g].start;cnt[i]=geo[g].count;
  if(info[i].visible){pos[i]=shown;list[shown++]=i;}
 }
 const base=bm.setVisibleAt;
 bm.setVisibleAt=function(i,on){
  on=!!on;if(on===(pos[i]>=0))return;base.call(this,i,on);
  if(on){pos[i]=shown;list[shown++]=i;}else{const k=pos[i],last=list[--shown];list[k]=last;pos[last]=k;pos[i]=-1;}
 };
 bm.onBeforeRender=function(renderer,scene,camera,geometry){
  const index=geometry.getIndex(),bytes=index===null?1:index.array.BYTES_PER_ELEMENT,starts=this._multiDrawStarts,counts=this._multiDrawCounts,ind=this._indirectTexture.image.data;
  const P=_f.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem,camera.reversedDepth).planes;
  let c=0,dirty=false;
  for(let k=0;k<shown;k++){
   const i=list[k],o=i*4,x=sph[o],y=sph[o+1],z=sph[o+2],r=-sph[o+3];let out=false;
   for(let j=0;j<6;j++){const p=P[j],q=p.normal;if(q.x*x+q.y*y+q.z*z+p.constant<r){out=true;break;}}
   if(out)continue;
   starts[c]=start[i]*bytes;counts[c]=cnt[i];if(ind[c]!==i){ind[c]=i;dirty=true;}c++;
  }
  if(dirty)this._indirectTexture.needsUpdate=true;
  this._multiDrawCount=c;this._visibilityChanged=false;
 };
 bm.userData.shownCount=()=>shown;
 return bm;
}
