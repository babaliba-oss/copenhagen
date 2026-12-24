import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {stoneStrips} from '../scripts/stone-strips.mjs';

// Dark strips between the setts and the kerb in stone-paved streets, and a dark frame round the island at 1370,-933
// (2026-12-24): the 6.8 cm carriageway strips were asphalt-coloured wherever the script that drew them knew no material.
const A=[0x48/255,0x56/255,0x50/255],S=[0x67/255,0x65/255,0x57/255],P=[.6,.58,.52];
const quad=(x0,z0,x1,z1,y,c)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z0],[x1,z1],[x0,z1]].flatMap(([x,z])=>[x,y,z,...c]);
const colourAt=(a,x,z,y)=>{for(let i=0;i+17<a.length;i+=18){if(Math.abs(a[i+1]-y)>2e-5)continue;const xs=[a[i],a[i+6],a[i+12]],zs=[a[i+2],a[i+8],a[i+14]];if(x>=Math.min(...xs)&&x<=Math.max(...xs)&&z>=Math.min(...zs)&&z<=Math.max(...zs))return a[i+3];}return null;};
test('an asphalt-coloured strip that shows in a stone street takes the stone; in an asphalt street, or under the setts, it stays',()=>{
 const tile=new Float32Array([
  ...quad(20,20,120,28,.07,S),...quad(20,28,120,29,.068,A), // a street of setts and its strip to the kerb, showing
  ...quad(20,22,120,24,.06795,A),                            // a cut strip under the setts: not seen, not touched
  ...quad(20,120,120,128,.07,A),...quad(20,128,120,129,.068,A), // an asphalt street and its strip
  ...quad(150,20,250,24,.07,S),...quad(150,24,250,28,.07,A),...quad(150,28,250,29,.068,A), // half setts, half asphalt: the strip beside the asphalt stays
  ...quad(20,29,120,33,.075,P),                              // pavement: no carriageway
  // an island in a stone square, in a hole of the setts a little larger than itself, on an asphalt-coloured patch: the frame that shows
  ...quad(150,120,250,123,.07,S),...quad(150,126,250,132,.07,S),...quad(150,123,190,126,.07,S),...quad(210,123,250,126,.07,S),...quad(190,123,210,126,.068,A),...quad(191,123.5,209,125.5,.0709,P)]);
 const r=stoneStrips(k=>k==='0_0'?tile:null,['0_0']),out=r.changed.get('0_0');assert.ok(out,'the tile changed');assert.equal(r.tris,4);assert.ok(Math.abs(r.area-160)<.01);
 assert.ok(Math.abs(colourAt(out,190.5,124.5,.068)-S[0])<1e-6,'the frame round the island is stone now');
 assert.ok(Math.abs(colourAt(out,70,28.5,.068)-S[0])<1e-6,'the strip by the setts is stone now');
 assert.ok(Math.abs(colourAt(out,70,23,.06795)-A[0])<1e-6,'the strip under the setts is as it was');
 assert.ok(Math.abs(colourAt(out,70,128.5,.068)-A[0])<1e-6,'the asphalt street keeps its strip');
 assert.ok(Math.abs(colourAt(out,200,28.5,.068)-A[0])<1e-6,'a strip beside asphalt in a mixed street stays');
 assert.equal(out.length,tile.length);for(let i=0;i<tile.length;i++)if(i%6<3)assert.equal(out[i],tile[i]); // no position moved, no triangle added or dropped
 assert.equal(stoneStrips(k=>k==='0_0'?out:null,['0_0']).tris,0,'run again: nothing left to do');
});
test('Copenhagen: the island at 1370,-933 no longer sits in a dark frame',()=>{
 const dir=new URL('../public/cities/copenhagen/surfaces/',import.meta.url),load=k=>{const f=new URL(k+'.bin.pack',dir);if(!existsSync(f))return null;let b=readFileSync(f);if(b[0]===0x1f)b=gunzipSync(b);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
 const cache=new Map(),get=k=>{if(!cache.has(k))cache.set(k,load(k));return cache.get(k);};
 assert.equal(stoneStrips(get,['4_-4']).tris,0,'no asphalt-coloured strip shows in the stone square');
 const a=get('4_-4');let stone=0,dark=0;for(let i=0;i+17<a.length;i+=18){if(a[i+1]<.0675||a[i+1]>=.0685)continue;const cx=(a[i]+a[i+6]+a[i+12])/3,cz=(a[i+2]+a[i+8]+a[i+14])/3;if(Math.hypot(cx-1369.7,cz+932.7)>12)continue;if(Math.abs(a[i+3]*255-0x67)<2)stone++;else if(Math.abs(a[i+3]*255-0x48)<2)dark++;}
 assert.ok(stone>=25,`${stone} strip triangles round the island are stone (${dark} more lie under the setts, as they were)`);
});
