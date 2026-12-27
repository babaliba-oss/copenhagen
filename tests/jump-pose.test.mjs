// "jumping feels weird, the characters should throw it's lets ahead of him, you know like a regular jumping motion" (Daniel, 27 Dec 2026).
// The jump of 26 Dec moved the figure up and down while the walk or idle clip went on: it rose and sank standing. In the air the figure
// now takes a jump's pose (people-poses.js jumpOffsets): legs up and thrown ahead, arms up, a lean; the rig by pose(), the procedural
// figure in posePerson.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {jumpOffsets,jumpSpecFrom,standSpecFrom,JUMP_POSE} from '../src/people-poses.js';
import {posePerson,personLook,advanceGait,createJoints,JOINT,PROPORTIONS} from '../src/person-model.js';
import {jumpPhase} from '../src/player-travel-renderer.js';
import {JUMP} from '../src/player-travel.js';

test('the jump\'s pose: from standing, legs up and ahead by the top, reaching ahead on the way down, standing again at the landing',()=>{
 const a=jumpOffsets(0),top=jumpOffsets(.5),down=jumpOffsets(.8),end=jumpOffsets(1),J=JUMP_POSE;
 assert.deepEqual(a.feet,[[0,0],[0,0]],'the feet leave the ground from where they stand');assert.ok(a.arm[0]===0&&a.crouch>0&&a.crouch<=J.crouch,'the knees give a little at take-off');
 assert.ok(Math.abs(top.feet[0][0]-J.up[0])<1e-9&&Math.abs(top.feet[0][1]-J.ahead[0])<.02,'at the top the leading foot is 30 cm up and 36 cm ahead');
 assert.ok(top.feet[1][0]<top.feet[0][0]&&top.feet[1][1]<top.feet[0][1],'the other foot trails: one leg leads');
 assert.ok(top.arm[0]>.35&&top.arm[1]>.2&&top.lean>.25,'arms up and forward, the trunk leaning into it');
 assert.ok(down.feet[0][1]>down.feet[0][0]*1.5&&down.feet[0][1]>.25,'coming down the feet are further ahead than up: the legs thrown ahead of him');
 for(const f of end.feet)assert.ok(Math.abs(f[0])<1e-9&&Math.abs(f[1])<1e-9,'at the landing the feet are under him again (no pop into the walk)');
 assert.ok(Math.abs(end.crouch-J.crouch)<1e-9&&end.arm[0]<.01,'a soft knee and the arms down at the landing');
 // no jerk: no foot moves more than 7 cm from one frame to the next of the jump's 41 (0.68 s at 60 a second)
 let last=jumpOffsets(0);for(let i=1;i<=41;i++){const o=jumpOffsets(i/41);for(const s of [0,1])for(const k of [0,1])assert.ok(Math.abs(o.feet[s][k]-last.feet[s][k])<.07,'a foot jumps at frame '+i);last=o;}
 assert.deepEqual(jumpOffsets(-1),jumpOffsets(0));assert.deepEqual(jumpOffsets(2),jumpOffsets(1));
});

test('how far through the jump: 0 as the feet leave the ground, a half at the top, 1 at the landing',()=>{
 assert.equal(jumpPhase({rise:JUMP.speed}),0);assert.equal(jumpPhase({rise:0}),.5);assert.equal(jumpPhase({rise:-JUMP.speed}),1);assert.equal(jumpPhase({}),.5);
 // followed through a real jump: it only grows
 let air=1e-4,rise=JUMP.speed,last=-1,n=0;while(air>0&&n<200){const u=jumpPhase({rise});assert.ok(u>=last&&u>=0&&u<=1);last=u;air+=rise/60;rise-=JUMP.gravity/60;n++;}assert.ok(last>.95,'near 1 at the landing: '+last.toFixed(2));
});

test('a rig\'s jump spec is its own standing pose with the offsets; the procedural figure lifts and throws its legs the same way',()=>{
 const V=(x,y,z)=>({x,y,z}),m={hip:V(0,.93,.01),ankleL:V(.1,.09,0),ankleR:V(-.1,.09,0),wristL:V(.3,.85,.02),wristR:V(-.3,.85,.02)};
 const stand=standSpecFrom(m,1),top=jumpSpecFrom(m,1,.5),o=jumpOffsets(.5);
 assert.ok(Math.abs(top.feet[0][1]-(stand.feet[0][1]+o.feet[0][0]))<1e-9&&Math.abs(top.feet[0][2]-(stand.feet[0][2]+o.feet[0][1]))<1e-9,'the feet: up (y) and ahead (+z, the way the model faces)');
 assert.ok(top.hands[0][1]>stand.hands[0][1]+.35&&top.hands[0][2]>stand.hands[0][2]+.2&&top.lean>.25&&top.hipY<=stand.hipY);
 assert.equal(top.grip,false,'the hands hold nothing: the trunk leans by the pose\'s own lean, not until the wrists are in reach (it bent the figure double)');
 assert.match(fs.readFileSync(new URL('../src/people-poses.js',import.meta.url),'utf8'),/if\(spec\.hands&&bones\.spine1&&lean>0&&spec\.grip!==false\)/);
 // the procedural figure (body space: -z is ahead)
 const look=personLook(5),p={...look,x:0,z:0,heading:0,speed:0,pose:'walk'},g={};advanceGait(p,g,0);const J=createJoints(),S=createJoints(),k=look.height/1.75;
 posePerson(p,look,g,S);posePerson({...p,jump:.5},look,g,J);
 for(const [side,a,kn,h] of [[0,JOINT.ankleL,JOINT.kneeL,JOINT.hipL],[1,JOINT.ankleR,JOINT.kneeR,JOINT.hipR]]){
  assert.ok(J[a+1]-S[a+1]>o.feet[side][0]*k-.02,'ankle '+side+' up by '+(J[a+1]-S[a+1]).toFixed(2)+' m');assert.ok(S[a+2]-J[a+2]>o.feet[side][1]*k-.02,'and ahead by '+(S[a+2]-J[a+2]).toFixed(2)+' m');
  assert.ok(J[kn+2]<J[h+2]-.1&&J[kn+1]>S[kn+1],'the knee comes up in front of the hip');
  const d=(x,y)=>Math.hypot(J[x]-J[y],J[x+1]-J[y+1],J[x+2]-J[y+2]);assert.ok(Math.abs(d(h,kn)-PROPORTIONS.thigh*look.height)<1e-6&&Math.abs(d(kn,a)-PROPORTIONS.shin*look.height)<1e-6,'bone lengths kept');}
 assert.ok(J[JOINT.wristL+1]>S[JOINT.wristL+1]+.3&&J[JOINT.wristR+1]>S[JOINT.wristR+1]+.3,'both wrists up');assert.ok(J[JOINT.wristL+2]<S[JOINT.wristL+2]-.1,'and forward');
 assert.ok(-J[JOINT.spineY+2]>-S[JOINT.spineY+2]+.2,'the trunk leans forward');
 // at the landing the legs are the standing legs again, a little bent
 posePerson({...p,jump:1},look,g,J);assert.ok(Math.abs(J[JOINT.ankleL+1]-S[JOINT.ankleL+1])<.01&&Math.abs(J[JOINT.ankleL+2]-S[JOINT.ankleL+2])<.01&&J[JOINT.pelvis+1]<S[JOINT.pelvis+1]-.03);
 // someone who is not jumping is posed as before
 const N=createJoints();posePerson({...p},look,g,N);assert.deepEqual([...N],[...S]);
 const src=fs.readFileSync(new URL('../src/player-travel-renderer.js',import.meta.url),'utf8');
 assert.match(src,/if\(pose==='walk'&&p\.air>0&&!p\.knockdown\)actor\.jump=jumpPhase\(p\);/,'in the air the player\'s figure is told');
 assert.match(src,/else if\(rigged&&actor\.jump!=null&&rig\.bones\)\{ride\(p,actor,'jump',bike\);gait\.yaw=undefined;step\.key=null;\}/,'the rig is posed, its clip stopped, no footfalls in the air');
 assert.match(src,/mode==='jump'\?jumpSpecFrom\(rig\.measure,rig\.height\/POSE_HEIGHT,actor\.jump\)/);
});
