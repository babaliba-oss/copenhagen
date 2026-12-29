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
 // Twenty more of the same library (round 80; Daniel: "Twenty more people from the same Microsoft library: yes"). Fitted the same way.
 // By eye where the fit's boxes miss: the face under a headscarf or a fringe (X_F06, X_F08, X_M18 under his hood), a top with bare
 // shoulders (X_F03), a dress (X_F11: the dress is the skirt's colour, the legs bare), and all the hair.
 X_F02:woman({hairStyle:'bun',hair:'#23160e',skirt:true,coat:.55,shirt:'#adb1ab',trousers:'#363437',tights:'#d4ad98',shoes:'#14130f',skin:'#d4ad98'}),
 X_F03:woman({hair:'#17120f',shirt:'#8a3a72',trousers:'#202325',shoes:'#211e16',skin:'#c79a80'}),
 X_F05:woman({hair:'#1d1712',shirt:'#c4a19b',trousers:'#38505c',shoes:'#13120d',skin:'#b98e78'}),
 X_F06:woman({hairStyle:'beanie',hat:'#d3d2d0',hair:'#d3d2d0',coat:.9,outer:'coat',shirt:'#74663c',trousers:'#6a572c',shoes:'#26221e',skin:'#cda88c'}),
 X_F08:woman({hairStyle:'bun',hair:'#302117',shirt:'#847a70',trousers:'#303d48',shoes:'#1b120c',skin:'#cfa98f'}),
 X_F11:woman({hairStyle:'bun',hair:'#211710',skirt:true,coat:.6,shirt:'#251d1c',trousers:'#251d1c',tights:'#c9a083',shoes:'#261b15',skin:'#cfa585'}),
 X_F12:woman({hairStyle:'ponytail',hair:'#311c11',outer:'hoodie',shirt:'#211c1f',trousers:'#59504c',shoes:'#a498a0',skin:'#ac8470'}),
 X_F13:woman({hair:'#c9ad7e',shirt:'#5a5852',trousers:'#2f3b47',shoes:'#402015',skin:'#caad90'}),
 X_F15:woman({hairStyle:'long',hair:'#5a3a22',skirt:true,coat:.6,shirt:'#393e5b',trousers:'#0e0c0a',tights:'#1a1616',shoes:'#161414',skin:'#ba8c74'}),
 X_F17:woman({hairStyle:'bun',hair:'#c8a878',shirt:'#738f70',trousers:'#7e9099',shoes:'#4b3e3c',skin:'#b89a87'}),
 X_M02:man({hair:'#201610',shirt:'#a89884',trousers:'#202020',shoes:'#634631',skin:'#d6b49d'}),
 X_M05:man({hair:'#3a2e26',shirt:'#b39d7a',trousers:'#382d29',shoes:'#5e4a30',skin:'#d8ac97'}),
 X_M06:man({hair:'#342216',shirt:'#932129',trousers:'#242b2b',shoes:'#4e565c',skin:'#d6ad95'}),
 X_M08:man({hair:'#302016',shirt:'#839ab0',trousers:'#21252a',shoes:'#1a1916',skin:'#c9a28c'}),
 X_M10:man({hair:'#140d04',shirt:'#602122',trousers:'#1b1d1f',shoes:'#885f5a',skin:'#ba9270'}),
 X_M11:man({hair:'#8a6a4c',shirt:'#3c352f',trousers:'#667984',shoes:'#261a0e',skin:'#dcb89f'}),
 X_M13:man({hair:'#8a6a50',shirt:'#57595b',trousers:'#3a474a',shoes:'#4d382a',skin:'#d7a68c'}),
 X_M14:man({hair:'#9c8f84',shirt:'#686a61',trousers:'#89795e',shoes:'#271a12',skin:'#d9ab96'}),
 X_M18:man({hairStyle:'beanie',hat:'#7e786c',hair:'#20140e',outer:'hoodie',shirt:'#6e685f',trousers:'#191b1d',shoes:'#1e1f1b',skin:'#5a3a2e'}),
 X_M20:man({hair:'#3b261d',outer:'hoodie',shirt:'#2e211d',trousers:'#24282c',shoes:'#4e4e4f',skin:'#ae8b82'}),
};
// a woman, a man, by turns: on the last quality step only the first six are drawn (PEOPLE_RANGE.kinds), and five of the first six were women
export const REAL_PEOPLE=['X_F01','X_M03','X_F04','X_M04','X_F07','X_M07','X_F09','X_M12','X_F14','X_M17',
 'X_F02','X_M02','X_F03','X_M05','X_F05','X_M06','X_F06','X_M08','X_F08','X_M10','X_F11','X_M11','X_F12','X_M13','X_F13','X_M14','X_F15','X_M18','X_F17','X_M20']; // thirty since round 80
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
