import * as THREE from 'three';
import {createModelledBuilding} from './building-detail.js';
import {compactArray} from './compact-attributes.js';
import {cutArcades} from './arcade-cut.js';

// Facade interpretation and mesh construction used to block keyboard/camera
// updates as each new tile arrived. Do that work off the browser's main thread.

// Atlas pixels are sampled for wall colours and window evidence. Decoding here (from the encoded
// bytes) spares the main thread a synchronous canvas draw and readback per texture.
async function decodePixels(image){
 if(!(image instanceof ArrayBuffer))return image;
 const bitmap=await createImageBitmap(new Blob([image]),{premultiplyAlpha:'none',colorSpaceConversion:'none'});
 const canvas=new OffscreenCanvas(bitmap.width,bitmap.height),ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0);bitmap.close();
 const {data}=ctx.getImageData(0,0,canvas.width,canvas.height);return {data,width:canvas.width,height:canvas.height};
}

async function handle({id,array,parts,pixels,shellOver=0}){
 try{
  const images={};for(const [file,image] of Object.entries(pixels||{}))images[file]=await decodePixels(image);
  const buildings=[],transfer=new Set(),heroes=new Set();
  for(const part of parts){
   const texture=part.texture?new THREE.Texture():null;
   const cuts=part.rooms?.length?[...(part.arcades||[]),...part.rooms]:part.arcades; /* rooms: the rooms of shops one can walk into, cut out of the model (main-parts.js shopRoomCut) */
   const cut=cuts?.length?cutArcades(array,part,cuts):null; // a covered walk under the front: the ground storey cut out of this part's wall (arcade-cut.js)
   const detail=createModelledBuilding(cut?.cuts?cut.array:array,cut?.cuts?{...part,start:cut.start,count:cut.count}:part,images[part.texture],texture,!heroes.has(part.ratu));heroes.add(part.ratu);
   // Phones (main.js): a detailed building is shown whole or not at all, and a big one is hundreds of thousands of
   // triangles whenever any wall of it is near (Christiansborg 225k, Rigshospitalet 230k, Panum 280k: a third of a
   // phone's frame). Over the limit it is not handed over: the tile's merged shell keeps drawing it, windows painted on.
   if(shellOver&&!detail.meshes.some(m=>m.userData.role==='detail')){let n=0;for(const m of detail.meshes)n+=(m.geometry.index?m.geometry.index.count:m.geometry.attributes.position.count)/3;
    if(n>shellOver){buildings.push({part,meshes:[],windows:0,shellOnly:true});texture?.dispose();detail.meshes.forEach(m=>{m.geometry.dispose();m.material.dispose();});continue;}}
   const meshes=detail.meshes.map(m=>{
    const attributes={};for(const [name,a] of Object.entries(m.geometry.attributes)){const c=compactArray(name,a.array,a.itemSize,a.normalized);attributes[name]={array:c.array,itemSize:a.itemSize,normalized:c.normalized};transfer.add(c.array.buffer);} // normals and colours as small integers (compact-attributes.js): half the bytes of a detailed front
    const index=m.geometry.index?.array;if(index)transfer.add(index.buffer);
    const mat=m.material;
    return {attributes,index,shell:!!m.userData.shell,role:m.userData.role,provisional:!!m.userData.provisional,material:{color:mat.color.getHex(),roughness:mat.roughness,metalness:mat.metalness,side:mat.side,vertexColors:mat.vertexColors,textured:!!mat.map,signs:!!mat.userData?.signs,combined:!!mat.userData?.facadeCombined}};
   });
   buildings.push({part,meshes,windows:detail.windows});texture?.dispose();detail.meshes.forEach(m=>{m.geometry.dispose();m.material.dispose();});
  }
  self.postMessage({id,buildings},[...transfer]);
 }catch(error){self.postMessage({id,error:String(error.stack||error)});}
}
// Tiles are processed strictly in arrival order; the main thread already sends nearest-first.
let chain=Promise.resolve();
self.onmessage=({data})=>{chain=chain.then(()=>handle(data));};
