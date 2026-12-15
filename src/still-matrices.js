// three recomposes every object's matrix from its position, rotation and scale on every render and, because that marks
// it changed, multiplies every world matrix again as well: 5,000 objects a frame here, of which 4,000 never move
// (2.9 ms of a 20 ms phone frame). This is the same walk, but an object whose position, rotation, scale and parent are
// what they were last time keeps its matrices. Whatever moves is caught by the comparison, so nothing has to be
// declared static, and an object seen for the first time or under a new parent gets its world matrix once.
// (An object with matrixAutoUpdate off whose .matrix is written by hand must set matrixWorldNeedsUpdate, as three asks:
// no auto-updating ancestor forces it any more. breakable-signs.js, the only place that does this, sets it.)
//
// still(root): a family that never moves once placed (street furniture chunks, rails, lawns, quays: 3,200 objects) is
// passed by altogether. A child added anywhere below it marks the root (add is patched too), so it is placed once;
// and every 128th frame the family is gone through anyway, in case something in there did move.
import {Object3D} from 'three';
let tick=0;
const add=Object3D.prototype.add;
Object3D.prototype.add=function(){const r=add.apply(this,arguments);for(let p=this;p;p=p.parent)if(p._stillRoot===true)p._stillDirty=true;return r;};
export function still(root){root._stillRoot=true;root._stillDirty=true;return root;}
// The object's own matrix, recomposed only if its position, rotation or scale changed.
function recompose(o){
 if(o.pivot){o.updateMatrix();return;}
 const p=o.position,q=o.quaternion,s=o.scale;let c=o._still;if(c===undefined)c=o._still=new Float64Array(10).fill(NaN);
 if(c[0]!==p.x||c[1]!==p.y||c[2]!==p.z||c[3]!==q._x||c[4]!==q._y||c[5]!==q._z||c[6]!==q._w||c[7]!==s.x||c[8]!==s.y||c[9]!==s.z){
  c[0]=p.x;c[1]=p.y;c[2]=p.z;c[3]=q._x;c[4]=q._y;c[5]=q._z;c[6]=q._w;c[7]=s.x;c[8]=s.y;c[9]=s.z;o.updateMatrix();}
}
Object3D.prototype.updateMatrixWorld=function(force){
 if(this.isScene===true)tick++;
 if(this._stillRoot===true){if(force!==true&&this._stillDirty!==true&&this.matrixWorldNeedsUpdate!==true&&this._stillParent===this.parent&&((tick+this.id)&127)!==0)return;this._stillDirty=false;}
 if(this._stillParent!==this.parent){this._stillParent=this.parent;this.matrixWorldNeedsUpdate=true;}
 if(this.matrixAutoUpdate)recompose(this);
 if(this.matrixWorldNeedsUpdate||force){
  if(this.matrixWorldAutoUpdate===true){if(this.parent===null)this.matrixWorld.copy(this.matrix);else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix);}
  this.matrixWorldNeedsUpdate=false;force=true;
 }
 const children=this.children;for(let i=0,l=children.length;i<l;i++)children[i].updateMatrixWorld(force);
};
// getWorldPosition and its kin come this way, some thirty times a frame. three's version recomposes the object and every
// ancestor up to the scene, which marks them all changed: the next walk then went through the whole scene again, forced.
Object3D.prototype.updateWorldMatrix=function(updateParents,updateChildren){
 const parent=this.parent;
 if(updateParents===true&&parent!==null)parent.updateWorldMatrix(true,false);
 if(this.matrixAutoUpdate)recompose(this);
 if(this.matrixWorldAutoUpdate===true){if(parent===null)this.matrixWorld.copy(this.matrix);else this.matrixWorld.multiplyMatrices(parent.matrixWorld,this.matrix);}
 if(updateChildren===true){const children=this.children;for(let i=0,l=children.length;i<l;i++)children[i].updateWorldMatrix(false,true);}
};
