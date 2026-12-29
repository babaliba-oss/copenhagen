// One walker, one look. The few walkers nearest the camera are drawn as character models (skinned-people.js); anyone
// running, fallen, talking, posed or far off is drawn as the plain figure (person-model.js). The plain figure's look came
// from the walker's own seed, the character from another draw: a woman who ran from the car turned into a man as she set
// off, in other clothes (Daniel, 2026-12-24). The plain figure is now dressed as the walker's character: its sex, its hair
// and the colours of its clothes. The colours are the models' own vertex colours by height band (hair, top, legs, shoes),
// the textured ones (R_*) by their mean.
import {personLook} from '../person-model.js';
const PLAIN={coat:0,skirt:false,outer:'jacket',scarf:null,bagType:null,phoneWalk:false}; // no character carries a bag, a scarf or a phone
const SKIN='#cead86';
const man=o=>({figure:0,hairStyle:'short',skin:SKIN,...o}),woman=o=>({figure:1,hairStyle:'bob',skin:SKIN,...o});
// 1760: the men of the costume set in a long coat, breeches, a black tricorne over a powdered wig; the women in a gown to the ground
const coat=(shirt,trousers,o)=>man({hairStyle:'cap',hat:'#141211',hair:'#cfccc6',coat:.85,outer:'coat',shirt,trousers,shoes:'#1b1714',skin:'#c58771',...o});
const gown=(shirt,skirt,o)=>woman({skirt:true,coat:.97,outer:'coat',shirt,trousers:skirt,tights:'#3a3530',shoes:'#3a2a20',...o});
export const MODEL_LOOKS={
 M_Casual_2:man({hair:'#492e18',shirt:'#969083',trousers:'#333f47',shoes:'#7d2734'}),
 W_Casual:woman({hair:'#8b7547',shirt:'#b4b4b4',trousers:'#9e6238',shoes:'#3f3f3f'}),
 M_Suit:man({hair:'#492e18',shirt:'#21282e',trousers:'#21282e',shoes:'#242424'}),
 W_Formal:woman({hair:'#68220c',skirt:true,coat:.62,shirt:'#466843',trousers:'#466843',tights:SKIN,shoes:'#68220c'}), // a green dress, bare legs
 M_Casual_Hoodie:man({hair:'#492e18',outer:'hoodie',shirt:'#47375b',trousers:'#333f47',shoes:'#b4b4b4'}),
 W_Suit:woman({hair:'#8b7547',shirt:'#312e2b',trousers:'#312e2b',shoes:'#312e2b'}),
 M_Worker:man({hairStyle:'cap',hat:'#b49413',hair:'#3e3429',shirt:'#b9642a',trousers:'#756440',shoes:'#242424'}), // yellow helmet, orange vest
 W_Worker:woman({hairStyle:'cap',hat:'#b49413',hair:'#492e18',shirt:'#b9642a',trousers:'#756440',shoes:'#312e2b'}),
 M_Punk:man({hair:'#7c0f1f',shirt:'#242424',trousers:'#333f47',shoes:'#242424'}),
 R_CoolMan:man({hair:'#26221f',shirt:'#6b5c49',trousers:'#1c1b1a',shoes:'#2f261d',skin:'#cf9580'}),
 M_Pmariano:man({hair:'#6a5039',shirt:'#1f2229',trousers:'#191919',shoes:'#382a1d',skin:'#c37f67'}),
 W_Medieval:gown('#5e3d23','#312e2b',{hairStyle:'beanie',hat:'#b4b4b4',hair:'#492e18',shoes:'#6e4624'}), // a white headcloth
 R_Coat_Red:coat('#7f1c18','#7d6857'),R_Coat_Blue:coat('#24345b','#7d6857'),R_Coat_Brown:coat('#57402e','#4b3b2d',{skin:'#a08366'}),R_Coat_Green:coat('#314437','#7d6857'),
 R_Domostroj:coat('#0b3340','#6d5f6e'),R_Mysli:coat('#d5dfd2','#1c2e17'),
 W_Victorian:gown('#353535','#566070',{hairStyle:'bun',hair:'#7e7166',shoes:'#4d4a47',skin:'#b59988'}),
 W_Merchant:gown('#8a3a42','#1b1e38',{hairStyle:'beanie',hat:'#15172b',hair:'#787170',skin:'#b57a6b'}),
 M_Shipboy:man({hairStyle:'cap',hat:'#0a0a0a',hair:'#604d32',shirt:'#344570',trousers:'#c0bab2',shoes:'#191919',skin:'#e2bc91'}),
 M_Sailor1:man({hair:'#1d1a1a',shirt:'#baafa6',trousers:'#3c2c23',shoes:'#211e1d',skin:'#a06150'}),
 M_Sailor2:man({hair:'#130f0c',shirt:'#6a3617',trousers:'#b9b6b0',shoes:'#252525',skin:'#935e4a'}),
 M_Sailor3:man({hair:'#45241d',shirt:'#6b251f',trousers:'#59211c',shoes:'#3e221c',skin:'#8a4936'}),
 M_Sailor4:man({hairStyle:'bald',hair:'#9b4a3b',shirt:'#c4bdb0',trousers:'#2b333a',shoes:'#39231f',skin:'#c57c58'}),
 M_Sailor5:man({hair:'#361407',shirt:'#521b0a',trousers:'#b2a69e',shoes:'#282625',skin:'#9b583d'}),
 M_Sailor6:man({hair:'#753017',shirt:'#1b1614',trousers:'#1b1614',shoes:'#39201a',skin:'#b17664'}),
 // The pictured people (Microsoft Rocketbox, MIT). Until round 78 the colours were their picture's own at the hair, the chest,
 // the thigh, the shoe and the cheek, as scripts/people/rocketbox_build.py prints them (the shoes still are): the skin came out
 // brown for the fair, and a fair man fell down as a brown one. Now they are fitted to the people as rendered: each beside its
 // stand-in in one light (gtc-tools/peopleshot.mjs with plain:true), skin, top and trousers read off the person and divided
 // by what the renderer makes of a flat colour (gtc-tools/lookfit.py); hair, and X_M12's jacket under its white shirt, by eye.
 X_F01:woman({hairStyle:'bun',hair:'#b99a77',shirt:'#cd7b81',trousers:'#4c6168',shoes:'#232825',skin:'#dcb494'}),
 X_F04:woman({hairStyle:'bun',hair:'#d3caaf',shirt:'#402821',trousers:'#5d5844',shoes:'#12120f',skin:'#debfa5'}),
 X_F07:woman({hairStyle:'bun',hair:'#3a2618',shirt:'#231813',trousers:'#4c5150',shoes:'#1a1411',skin:'#cda68a'}),
 X_F09:woman({hairStyle:'bun',hair:'#685141',shirt:'#60574c',trousers:'#2a2e2f',shoes:'#3e3129',skin:'#cda180'}),
 X_F14:woman({hair:'#413731',shirt:'#867d6a',trousers:'#252a2c',shoes:'#1a1412',skin:'#c29677'}),
 X_M03:man({hair:'#b3aca2',shirt:'#504a3e',trousers:'#222526',shoes:'#31302c',skin:'#ddad92'}),
 X_M04:man({hair:'#211812',shirt:'#252b2b',trousers:'#322c24',shoes:'#a19f9b',skin:'#956a4d'}),
 X_M07:man({hair:'#413129',shirt:'#443b30',trousers:'#2a393d',shoes:'#322f26',skin:'#dcae8a'}),
 X_M12:man({hair:'#1b1510',shirt:'#46546a',trousers:'#899391',shoes:'#b2b3b3',skin:'#6f4c3b'}),
 X_M17:man({hairStyle:'cap',hat:'#181714',hair:'#181714',outer:'hoodie',shirt:'#9ca19e',trousers:'#2b3635',shoes:'#8c8976',skin:'#7d5c48'}),
};
// a woman, a man, by turns: on the last quality step only the first six are drawn (PEOPLE_RANGE.kinds), and five of the first six were women
export const REAL_PEOPLE=['X_F01','X_M03','X_F04','X_M04','X_F07','X_M07','X_F09','X_M12','X_F14','X_M17'];
// The look of the walker with this seed, dressed as the character `name`. Someone pushing a pram is never drawn as a
// character (skinned-people.js) and keeps the look of their own; so does anyone whose character has no entry here.
// The body under the clothes is one of that sex from the same seed (its height and build: a man's 1.9 m is not hers),
// and not a senior's: the characters do not stoop.
export function lookLike(name,seed,{pram=true,extra=null}={}){
 const own=personLook(seed),want=MODEL_LOOKS[name];
 if(!want||pram&&own.accessory==='stroller')return extra?Object.assign(own,extra):own;
 let look=own;for(let k=1;k<=40&&(look.figure!==want.figure||look.age==='senior'||look.accessory==='stroller');k++)look=personLook(seed+k*7919);
 return Object.assign(look,PLAIN,want,extra);
}
