// Vertex normals and colours as small integers. Every attribute used to be 32-bit floats: on a phone the detailed house
// fronts alone held 32 MB of normals and 32 MB of colours for the tiles round Nyhavn (117 MB with their positions), and a
// phone has that memory once in the page and once on the graphics chip. A unit normal fits a signed byte a component
// (under half a degree off), a colour 16 bits a channel (8 bits banded the dark stone), a 0-1 mask a byte. The values the
// shaders read are the same: the attributes are normalized.
export const int8=f=>{const a=new Int8Array(f.length);for(let i=0;i<f.length;i++){const v=Math.round(f[i]*127);a[i]=v>127?127:v<-127?-127:v;}return a;};
export const uint16=f=>{const a=new Uint16Array(f.length);for(let i=0;i<f.length;i++)a[i]=Math.round(f[i]*65535);return a;};
const uint8=f=>{const a=new Uint8Array(f.length);for(let i=0;i<f.length;i++)a[i]=Math.round(f[i]*255);return a;};
const within=(f,lo,hi)=>{for(let i=0;i<f.length;i++)if(!(f[i]>=lo&&f[i]<=hi))return false;return true;};
const exact8=f=>{for(let i=0;i<f.length;i++)if(Math.abs(f[i]*255-Math.round(f[i]*255))>1e-4)return false;return true;};
// One attribute's array by name: {array, normalized}. Left as it is when it is not floats or its values would not survive
// (a colour over 1, a normal that is not a unit vector's component). `masks`: names of 0-1 attributes worth a byte when
// their values are exact in 8 bits (aGlass: 0 or 1).
export function compactArray(name,array,itemSize,normalized=false,masks=MASKS){
 if(!(array instanceof Float32Array)||normalized)return {array,normalized};
 if(name==='normal'&&itemSize===3&&within(array,-1.0001,1.0001))return {array:int8(array),normalized:true};
 if(name==='color'&&(itemSize===3||itemSize===4)&&within(array,0,1))return {array:uint16(array),normalized:true};
 if(masks.includes(name)&&itemSize===1&&within(array,0,1)&&exact8(array))return {array:uint8(array),normalized:true};
 return {array,normalized};
}
const MASKS=['aGlass'];
// A geometry's own attributes, in place (three.js BufferGeometry; interleaved attributes are left). Returns the geometry.
export function compactGeometry(geometry,THREE,masks=MASKS){
 for(const [name,a] of Object.entries(geometry.attributes)){if(a.isInterleavedBufferAttribute||!a.array)continue;const c=compactArray(name,a.array,a.itemSize,a.normalized,masks);
  if(c.array!==a.array){const b=new THREE.BufferAttribute(c.array,a.itemSize,c.normalized);b.setUsage(a.usage);b.name=a.name;geometry.setAttribute(name,b);}}
 return geometry;
}
