import test from 'node:test';
import assert from 'node:assert/strict';
import {paintConvex,partBy,SLIVER} from '../scripts/ground-paint.mjs';

const tri=(x0,z0,x1,z1,x2,z2,y,c)=>[x0,y,z0,...c,x1,y,z1,...c,x2,y,z2,...c],PALE=[.8,.8,.8],DARK=[.2,.2,.2];
const areaOf=(a,i)=>((a[i+6]-a[i])*(a[i+14]-a[i+2])-(a[i+12]-a[i])*(a[i+8]-a[i+2]))/2;
const sum=(a,f=()=>true)=>{let s=0;for(let i=0;i<a.length;i+=18)if(f(a,i))s+=Math.abs(areaOf(a,i));return s;};

test('a convex polygon is parted by a line into what lies left and right of it',()=>{
 const sq=[[0,0],[4,0],[4,4],[0,4]],[L,R]=partBy(sq,2,-1,2,5),ar=p=>{let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1];}return Math.abs(s)/2;};
 assert.ok(Math.abs(ar(L)-8)<1e-9&&Math.abs(ar(R)-8)<1e-9);assert.ok(L.every(p=>p[0]<=2+1e-9)&&R.every(p=>p[0]>=2-1e-9),'left of a line pointing down the page is the smaller x');
 const [l2,r2]=partBy(sq,9,-1,9,5);assert.equal(r2.length,0,'a line that misses it leaves it whole');assert.equal(l2.length,4);
});

test('a shape painted on the ground: exact area, nothing lost, winding kept, the rest untouched',()=>{
 const a=new Float32Array([...tri(0,0,10,0,0,10,.05,PALE),...tri(10,0,10,10,0,10,.05,PALE),...tri(20,0,20,10,30,0,.05,PALE)]); // the third one is wound the other way, and lies outside
 const r=paintConvex(a,[[2,2],[6,2],[6,6],[2,6]],()=>[.068,...DARK]);
 assert.ok(Math.abs(sum(r.array,(t,i)=>Math.abs(t[i+1]-.068)<1e-6)-16)<1e-4,'16 m2 inside');assert.ok(Math.abs(sum(r.array)-150)<1e-3,'the tile covers what it covered');assert.ok(Math.abs(r.m2-16)<1e-4);
 for(let i=0;i<r.array.length-18;i+=18)assert.ok(areaOf(r.array,i)*areaOf(a,0)>0,'parts are wound as their triangle was');
 assert.deepEqual([...r.array.slice(-18)],[...a.slice(-18)],'a triangle outside the shape is as it was');assert.ok(r.fresh.length>0,'new corners are named for the mending');
 const same=paintConvex(a,[[2,2],[6,2],[6,6],[2,6]].reverse(),()=>[.068,...DARK]);assert.ok(Math.abs(same.m2-16)<1e-4,'either way round');
});

test('a triangle wholly inside is turned as it is; one the rule leaves alone is not parted; a sliver is not cut off',()=>{
 const a=new Float32Array([...tri(0,0,10,0,0,10,.05,PALE),...tri(10,0,10,10,0,10,.072,PALE)]);
 const whole=paintConvex(a,[[-5,-5],[50,-5],[50,50],[-5,50]],(t,i)=>t[i+1]<.06?[.068,...DARK]:null);
 assert.equal(whole.array.length,a.length);assert.equal(whole.painted,1);assert.ok(Math.abs(whole.array[1]-.068)<1e-6&&Math.abs(whole.array[19]-.072)<1e-6,'the setts triangle stays');assert.equal(whole.fresh.length,0);
 const none=paintConvex(a,[[2,2],[6,2],[6,6],[2,6]],()=>null);assert.equal(none.array,a,'nothing to do: the same array');
 const d=Math.sqrt(SLIVER)*.5,sl=paintConvex(a,[[-1,-1],[10-d,-1],[10-d,11],[-1,11]],(t,i)=>t[i+1]<.06?[.068,...DARK]:null); // all but a corner of a few square centimetres
 assert.equal(sl.array.length,a.length,'no triangle is made for a sliver');
});
