import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {personLook,PERIOD} from '../src/person-model.js';
import {MODEL_LOOKS,lookLike} from '../src/copenhagen/people-looks.js';

// A woman who ran from the car turned into a man as she set off (Daniel, 2026-12-24): near the camera a walker is a
// character model, running or fallen the plain figure, and the plain figure had a look of its own.
test('the plain figure of a walker is dressed as its character: the same sex, hair and clothes',()=>{
 for(const [name,want] of Object.entries(MODEL_LOOKS)){
  PERIOD.year=/^(W_Medieval|W_Victorian|W_Merchant|R_Coat|R_Domostroj|R_Mysli|M_Sailor|M_Shipboy)/.test(name)?1760:null;
  let dressed=0;
  for(let id=0;id<300;id++){const seed=5003+id*11,own=personLook(seed),look=lookLike(name,seed);
   if(own.accessory==='stroller'){assert.deepEqual(look,own,'someone pushing a pram is never a character: the look of their own');continue;}
   dressed++;assert.equal(look.figure,want.figure,`${name} ${id}: sex`);assert.equal(look.figure,name.startsWith('W_')||name.startsWith('X_F')?1:0,`${name}: a W_ character is a woman, so is a pictured X_F one; the others men`);
   for(const k of ['hair','shirt','trousers','shoes','skin','hairStyle'])assert.equal(look[k],want[k],`${name} ${id}: ${k}`);
   assert.equal(look.skirt,!!want.skirt);assert.equal(look.bagType,null);assert.equal(look.scarf,null);assert.equal(look.phoneWalk,false);assert.notEqual(look.accessory,'stroller');assert.notEqual(look.age,'senior');
   assert.ok(want.figure?look.height<1.77:look.height>1.67,`${name} ${id}: the height of someone of that sex (${look.height.toFixed(2)})`);
  }
  assert.ok(dressed>250,`${name}: ${dressed} of 300 walkers dressed`);
 }
 PERIOD.year=null;
 assert.deepEqual(lookLike('No_Such_Character',77),personLook(77),'a character with no entry: the look of their own');
 assert.equal(lookLike('M_Suit',9001,{pram:false,extra:{accessory:null}}).accessory,null,'a rider: no pram, no dog');
 assert.deepEqual(lookLike('W_Casual',5003+11*4),lookLike('W_Casual',5003+11*4),'the same walker, the same look');
});
test('every character the game loads has a look, and the walkers and riders are dressed by it',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),lists=main.match(/names=city\.era===1760\?\[([^\]]+)\]:\[([^\]]+)\]/);assert.ok(lists,'the two lists of characters in main.js');
 const names=[lists[1],lists[2]].flatMap(l=>l.split(',').map(s=>s.trim().replace(/'/g,'')));assert.ok(names.length>=27);
 for(const n of names)assert.ok(MODEL_LOOKS[n],`${n} has a look`);
 assert.match(main,/streetLife\.dress\(/);assert.match(main,/cyclistRenderer\?\.dress\?\.\(/);
 assert.match(main,/PEOPLE_RANGE\.kinds=6;[^\n]*REACH\.ground=240;redressPeople\?\.\(\);/,'fewer characters drawn on the last quality step: dressed again');
});
