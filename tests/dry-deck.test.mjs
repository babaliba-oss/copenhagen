import test from 'node:test';import assert from 'node:assert/strict';
import {findDryDecks,findRaisedDecks,buildRaisedDecks,partsUnderDecks,DRY_DECK} from '../src/quay.js';
import {setTerrain,groundAt,cutDeckRidges,dryDecks,setRaisedDecks,rideDeck,deckBlocks,raisedDeckAt} from '../src/terrain.js';

// Langeliniebroen in miniature: a rail yard at -4, a street at +2 west of x=-100 and a park's bank at +2 east of x=100, and
// between them the bridge as the elevation model has it: a ridge at +2 along z=0, falling to the yard within 9 m to both
// sides. A street passes under at x=40..52 (the ground there is the yard's). The mapped strip is 2 m wide.
const CELL=3,SIZE=121,E=(SIZE-1)*CELL/2;
const yard=(x,z)=>{if(x<=-100||x>=100)return 2;if(x>=40&&x<=52)return -4;const a=Math.abs(z);return a<=3?2:a>=9?-4:2-6*(a-3)/6;};
const lay=(fn=yard)=>{const ground=new Float32Array(SIZE*SIZE);for(let j=0;j<SIZE;j++)for(let i=0;i<SIZE;i++)ground[j*SIZE+i]=fn(-E+i*CELL,-E+j*CELL);setTerrain({size:SIZE,cell:CELL,extent:E,base:0,ground,water:null,lake:null});};
const strip=(kind,x0=-110,x1=110,w=2,name='Broen')=>({id:'b',name,kind,rings:[[[x0,-w/2],[x1,-w/2],[x1,w/2],[x0,w/2]]]});
const bridge=strip('Jalkakäytävä (Silta)');

test('a footbridge the elevation model holds as a ridge over dry ground is found, and nothing else is',()=>{
 lay();const [d,...rest]=findDryDecks({pavement:[bridge]},{ground:groundAt});assert.ok(d,'found');assert.equal(rest.length,0);
 assert.equal(d.deck,bridge);assert.equal(d.dry,true);assert.equal(d.name,'Broen');
 assert.ok(Math.abs(d.level[0]-2)<.05&&Math.abs(d.level[1]-2)<.05,`level between the ground at its ends: ${d.level}`);
 assert.ok(d.span[0]>=8&&d.span[0]<=14&&d.span[1]>=206&&d.span[1]<=212,`over the yard from its bank to its bank: ${d.span}`);
 const zs=d.rings[0].map(p=>p[1]),mid=d.rings[0].filter(p=>Math.abs(p[0])<80).map(p=>Math.abs(p[1]));
 assert.ok(mid.every(z=>Math.abs(z-DRY_DECK.WIDTH/2)<.05),'the mapped strip is its centre line: the deck is WIDTH wide');assert.ok(Math.max(...zs)<DRY_DECK.WIDTH/2+1.2&&Math.min(...zs)>-DRY_DECK.WIDTH/2-1.2,'also at its ends');
 assert.ok(d.centre.length>50&&d.caps.length===2&&d.look.pier.w>2,'a raised deck in every field the others read');
 assert.equal(findDryDecks({pavement:[strip('Jalkakäytävä')]},{ground:groundAt}).length,0,'not tagged a bridge');
 assert.equal(findDryDecks({pavement:[strip('Ajorata (Silta)')]},{ground:groundAt}).length,0,'a carriageway: cars cannot ride a raised deck');
 assert.equal(findDryDecks({pavement:[strip('Jalkakäytävä (Silta)',-20,20)]},{ground:groundAt}).length,0,'short');
 assert.equal(findDryDecks({pavement:[bridge]},{ground:groundAt,wet:(x)=>Math.abs(x)<60}).length,0,'over water: findRaisedDecks has those');
 lay(()=>-4);assert.equal(findDryDecks({pavement:[bridge]},{ground:groundAt}).length,0,'no ridge: a path on the ground');
 lay((x,z)=>Math.abs(z)<=3?2+4*Math.max(0,1-Math.abs(x)/110):-4);assert.equal(findDryDecks({pavement:[bridge]},{ground:groundAt}).length,0,'an arch 4 m over the line between its ends: not a level deck, left as it was');
 lay();assert.equal(findRaisedDecks([],{pavement:[bridge]}).length,0,'and the older finder still leaves a bridge over dry ground alone');
});

test('the ridge is cut out of the ground under the deck: the yard runs through, the banks and the street under it stay',()=>{
 lay();const [d]=findDryDecks({pavement:[bridge]},{ground:groundAt}),street=groundAt(46,0),bank=groundAt(-106,0);
 const cut=cutDeckRidges([d],{reach:DRY_DECK.REACH,abut:DRY_DECK.ABUT});assert.ok(cut>100,`samples lowered: ${cut}`);assert.deepEqual(dryDecks(),[d]);
 for(const x of [-70,-40,0,20,70])for(const z of [0,3,6])assert.ok(groundAt(x,z)<-3.6,`the yard under the bridge at ${x},${z}: ${groundAt(x,z).toFixed(2)}`);
 assert.equal(groundAt(46,0),street,'the street under it was no ridge: as it was');assert.equal(groundAt(-106,0),bank,'the bank it stands on: as it was');
 assert.ok(groundAt(-98,0)>groundAt(-92,0)&&groundAt(-92,0)>groundAt(-84,0),'the ground climbs to its end as a bank');
 assert.equal(groundAt(0,30),-4,'beyond its reach nothing moved');
 for(const x of [-60,0,60])assert.ok(Math.abs(d.heightAt(x,0)-2)<.05&&d.heightAt(x,0)-groundAt(x,0)>5.5,`the deck stays level, 6 m over the yard, at ${x}`);
 setTerrain(null);assert.deepEqual(dryDecks(),[],'another city: none');
});

test('it is a level of its own: a walker comes onto it at its end, a car passes under it and cannot drive onto it',()=>{
 lay();const [d]=findDryDecks({pavement:[bridge]},{ground:groundAt});cutDeckRidges([d],{reach:DRY_DECK.REACH,abut:DRY_DECK.ABUT});setRaisedDecks([d]);
 const w={x:-108,z:0,deckY:null};assert.ok(Math.abs(rideDeck(w)-(2+DRY_DECK.LIE))<.02,'on at the street, where it lies on its bank');
 for(let x=-108;x<=108;x+=2){w.x=x;assert.ok(Math.abs(rideDeck(w)-2)<.15,`still on it at ${x}: ${w.deckY}`);}
 assert.equal(rideDeck({x:0,z:0,deckY:null}),null,'from the yard below nobody is put on it');
 assert.equal(deckBlocks({x:0,z:-20,deckY:null},{x:0,z:0,deckY:null},'car'),false,'a car in the yard passes under: 6 m of room');
 assert.equal(deckBlocks({x:-112,z:0,deckY:null},{x:-108,z:0,deckY:null},'car'),true,'at its end a car meets it as a kerb');
 assert.equal(deckBlocks({x:0,z:0,deckY:2},{x:0,z:4,deckY:null},'walk'),true,'its railing: no step off the side');
 assert.equal(raisedDeckAt(0,8),null);setRaisedDecks([]);setTerrain(null);
});

test('drawn in its own look: a red deck a metre deep, railings, and broad piers that keep off a street',()=>{
 lay();const [d]=findDryDecks({pavement:[bridge]},{ground:groundAt});cutDeckRidges([d],{reach:DRY_DECK.REACH,abut:DRY_DECK.ABUT});
 const piers=g=>{const p=g.attributes.position.array,xs=new Set();for(let i=0;i<p.length;i+=3)if(p[i+1]<-2&&Math.abs(p[i+2])<1.8)xs.add(Math.round(p[i]/2)*2);return [...xs].sort((a,b)=>a-b);};
 const all=buildRaisedDecks([d],{ground:groundAt}),clear=buildRaisedDecks([d],{ground:groundAt,clear:x=>!(x>=36&&x<=56)});
 const p=all.attributes.position.array;let top=-Infinity,low=Infinity;for(let i=1;i<p.length;i+=3){assert.ok(Number.isFinite(p[i]));top=Math.max(top,p[i]);low=Math.min(low,p[i]);}
 assert.ok(top>3&&top<3.2,`railings 1.1 m over the deck: ${top}`);assert.ok(low<-4&&low>-4.5,'piers down into the yard');
 const A=piers(all),B=piers(clear);assert.ok(A.length>=12,`piers every ${DRY_DECK.look.pier.every} m: ${A}`);assert.ok(A.some(x=>x>=38&&x<=54),'one would stand in the street');assert.ok(!B.some(x=>x>=38&&x<=54)&&B.length>=A.length-4,`none there when the street is given: ${B}`);
 const c=all.attributes.color.array,red=[...new Set(Array.from({length:c.length/3},(_,i)=>[c[i*3],c[i*3+1],c[i*3+2]].map(v=>v.toFixed(3)).join()))];assert.ok(red.length>=4,'deck, sides, underside, piers and rails each in their colour');
 setTerrain(null);
});

test('a model house under the deck that reaches its underside is found; a low shed there, a house beside the bridge or on its bank is not',()=>{
 lay();const [d]=findDryDecks({pavement:[bridge]},{ground:groundAt});cutDeckRidges([d],{reach:DRY_DECK.REACH,abut:DRY_DECK.ABUT});
 const box=(id,x,z,height=6.6,w=8,l=5)=>({id,bbox:[x-w/2,z-l/2,x+w/2,z+l/2],height});
 const under=box('under',20,1.5),low=box('low',-20,0,2.6),beside=box('beside',20,9),far=box('far',20,40),bank=box('bank',-106,0),other=box('other',60,-3.5,9);
 const got=partsUnderDecks([d],[under,low,beside,far,bank,other],groundAt);
 assert.deepEqual(got.map(g=>g[0].id).sort(),['other','under'],'centre within a metre of the deck\'s edge, over the yard, taller than the room under the deck');
 for(const [,top] of got)assert.ok(Math.abs(top-(2-DRY_DECK.look.depth-.3))<.06,`the ceiling: the underside less 0.3 m: ${top}`);
 assert.deepEqual(partsUnderDecks([],[under],groundAt),[]);assert.deepEqual(partsUnderDecks([d],[],groundAt),[]);
 setTerrain(null);
});
