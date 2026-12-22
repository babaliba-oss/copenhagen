import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shellHeightAttribute} from '../src/shell-colors.js';

// The painted windows of the plain shells (2026-12-22): what a phone shows on every big building, and on every house
// past 95 m. Daniel, of Christiansborg on his phone: "some buildings are just... sad".
const grain=readFileSync(new URL('../src/facade-grain.js',import.meta.url),'utf8');
// a part as the tiles store it: x, y, z, u, v a point
const part=ys=>{const a=new Float32Array(ys.length*5);ys.forEach((y,i)=>{a[i*5]=100+i;a[i*5+1]=y;a[i*5+2]=-50;});return a;};

test('storeys are counted from the street, not from the wall\'s buried foot',()=>{
 const ys=[-4,-4,0,.5,3.6,20,20,12],a=part(ys),attr=shellHeightAttribute(a,[{start:0,count:8}],0,8,()=>.5);
 assert.equal(attr.getX(3),0,'the street is height 0');assert.equal(attr.getX(4),3.0999999046325684);assert.equal(attr.getX(0),-4.5,'below it: negative, never painted');
 for(let i=0;i<8;i++)assert.equal(attr.getY(i),19.5,'the height from the street up');
});

test('a part that starts above the ground keeps its own base, and a church its negative height',()=>{
 const wing=shellHeightAttribute(part([6,6,14,14]),[{start:0,count:4}],0,4,()=>1);
 assert.equal(wing.getX(0),0);assert.equal(wing.getY(0),8);
 const church=shellHeightAttribute(part([-2,-2,30,30]),[{start:0,count:4,noFacade:true}],0,4,()=>0);
 assert.equal(church.getY(0),-30);assert.equal(church.getX(2),30);
 const mound=shellHeightAttribute(part([0,0,4,4]),[{start:0,count:4}],0,4,()=>9); // ground data above a low part: at least 3 m of it stay
 assert.equal(mound.getY(0),3);
});

test('the ground under a part is one level: rows of windows stay level on a slope',()=>{
 const a=part([0,0,0,0,10,10,10,10]);let n=0;const attr=shellHeightAttribute(a,[{start:0,count:8}],0,8,x=>(n++,(x-100)*.5)); // rising 3.5 m along the wall
 assert.equal(n,2,'every fourth point is asked');assert.equal(attr.getX(0),attr.getX(3),'one base for the whole part');assert.equal(attr.getX(0),-1);
});

test('a window has a casing, a sill, bars and sky in its glass, with soft edges',()=>{
 assert.match(grain,/float gBox\(vec2 f,vec2 lo,vec2 hi,vec2 aa\)/);assert.match(grain,/float gBar\(float d,float half_,float aa\)/);
 assert.match(grain,/float open=gBox\(wf,vec2\(\.29,\.3\),vec2\(\.71,\.83\),aa\)\*exists;/);
 assert.match(grain,/float under=gBox\(/,'the sill\'s shadow line');assert.match(grain,/float bars=max\(gBar\(abs\(wf\.x-\.5\)/,'a mullion and a transom');
 assert.match(grain,/vec3 glass=mix\(vec3\(\.04,\.055,\.08\),vec3\(\.2,\.27,\.36\),gy\*sqrt\(gy\)\)/,'dark at the sill, the sky at the head');
 assert.doesNotMatch(grain,/vec3 glass=vec3\(\.05,\.07,\.09\)/,'not one near-black rectangle');
 assert.doesNotMatch(grain,/float open=step\(\.29,wf\.x\)/,'no stair-stepped edges');
});

test('the ground floor has whole windows, and the shader\'s cache key moved with it',()=>{
 assert.match(grain,/exists=tall\*step\(1\.,vRel\.x\)\*step\(vRel\.x,vRel\.y-1\.2\)/);assert.doesNotMatch(grain,/step\(2\.4,vRel\.x\)/,'from 2.4 m up the ground floor was a row of slivers');
 assert.match(grain,/'\|facade-grain3'/);
});
