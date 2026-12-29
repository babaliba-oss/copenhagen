import * as THREE from 'three';

// Seated and cycling poses for the character models, made from their Idle pose by turning bones in world space, so the
// same code serves both rigs (Quaternius: UpperLeg/LowerLeg under Body, the feet under Root; the R_ costumes: a Mixamo
// chain Hips > LeftUpLeg > LeftLeg > LeftFoot). A pose is described like the procedural rider's (person-model.js):
// hip height and how far it sits back, the crank (centre, radius, angle) or where the feet rest, the bar or the table
// for the hands, a forward lean; in metres for a 1.74 m person, with the model facing +Z and its origin on the ground
// under the bike or chair. Each pose is captured as absolute vertex positions (a morph target) and the hips moved onto
// the saddle or chair (skinned-people.js bakeModel). Checked off-line with scripts/people/pose-preview.mjs.
export const POSE_HEIGHT=1.74;
// On a bike (cyclists.js): hips over the saddle (a little lower than the procedural rider's 1.06: the R_ rig's legs are
// shorter), a forward lean, pedals on the crank, hands on the swept-back grips.
export const RIDE={hipY:1.02,hipZ:-.2,lean:.5,crank:{y:.36,z:-.08,r:.17,x:.13},hands:[[.27,1.15,.32],[.27,1.15,.32]]};
// On a café chair (main.js, the guests; cafes.js: seat .48 m, table top .76 m, both on the ground): hips just above
// the seat, feet under the table, forearms on its top.
export const SIT={hipY:.56,hipZ:-.04,lean:.1,feet:[[.13,.09,.42],[.13,.09,.36]],hands:[[.2,.79,.34],[.2,.79,.34]]};
// On a bench, a wall or a fountain's rim, with no table: the hands rest on the thighs. With the café pose "the sitters on the rim hold both
// arms straight out in front" (the robot's helper at Kultorvet, 28 Dec 2026).
export const REST={...SIT,lean:.06,hands:[[.17,.63,.24],[.17,.63,.24]]};
// The same poses from the procedural rider's anchors (player-ride-models.js: forward is -Z there, +Z here), for the
// player's own bike (a = the crank angle, as the bike's cranks turn) and e-scooter (one foot ahead of the other).
export const rideSpec=(b,a=0)=>({hipY:b.hipY,hipZ:-(b.hipZ||0),lean:.35,crank:{y:b.crankY,z:-(b.crankZ||0),r:b.crankR,x:b.pedalX??.13,a},hands:[[b.barX,b.barY,-b.barZ],[b.barX,b.barY,-b.barZ]]});
export const standSpec=sc=>({hipY:sc.hipY,hipZ:0,lean:.15,feet:[[.07,.08,-sc.frontZ],[.07,.08,-sc.backZ]],hands:[[sc.barX,sc.barY,-sc.barZ],[sc.barX,sc.barY,-sc.barZ]]});
// Standing composed (a character waiting where the camera comes close: H.C. Andersen): hips where Idle has them, the
// feet under them a hand apart, the arms where Idle has them. From the rig's own Idle measurements (measure).
export const standSpecFrom=(m,s)=>{const hy=m.hip.y/s,hz=m.hip.z/s,ay=Math.min(m.ankleL.y,m.ankleR.y)/s,w=(p,x)=>[Math.abs(p.x)/s,p.y/s,p.z/s];return {hipY:hy,hipZ:hz,lean:0,feet:[[.11,ay,hz+.03],[.11,ay,hz-.01]],hands:[w(m.wristL),w(m.wristR)]};}; // the arms as Idle holds them
// A jump on foot (player-travel.js JUMP: 0.68 s in the air), u from 0 as the feet leave the ground to 1 as they land: the legs come up
// and are thrown ahead, one foot leading, then reach down for the ground; the arms swing up and forward and are back down at the
// landing; the trunk leans into it, and the knees give at take-off and landing. ("jumping feels weird, the characters should throw
// it's lets ahead of him, you know like a regular jumping motion", Daniel, 27 Dec 2026: the walk or idle clip went on in the air,
// so the figure rose and sank standing.) Offsets from standing, in a 1.74 m person's metres: [left, right] feet up and ahead, the
// wrists up and ahead; lean in radians at the ground and added at the top.
export const JUMP_POSE={up:[.30,.22],ahead:[.36,.24],reach:[.18,.12],arms:[.46,.30],lean:[.08,.22],crouch:.06};
const ease=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export function jumpOffsets(u,J=JUMP_POSE){
 u=Math.max(0,Math.min(1,u));const tuck=Math.sin(Math.PI*u),reach=ease(.5,.8,u)*(1-ease(.8,1,u)),arm=Math.sin(Math.PI*Math.min(1,u*1.2));
 return {feet:[0,1].map(i=>[J.up[i]*tuck,J.ahead[i]*tuck+J.reach[i]*reach]),arm:[J.arms[0]*arm,J.arms[1]*arm],lean:J.lean[0]+J.lean[1]*tuck,crouch:J.crouch*(ease(.86,1,u)+.5*(1-ease(0,.1,u)))};
}
// ...for a rig: standing as its Idle stands (standSpecFrom), with those offsets
export const jumpSpecFrom=(m,s,u)=>{const b=standSpecFrom(m,s),o=jumpOffsets(u);return {hipY:b.hipY-o.crouch,hipZ:b.hipZ,lean:o.lean,grip:false,feet:b.feet.map((f,i)=>[f[0],f[1]+o.feet[i][0],f[2]+o.feet[i][1]]),hands:b.hands.map(h=>[h[0],h[1]+o.arm[0],h[2]+o.arm[1]])};};
// Swimming (player-travel.js SWIM): the figure stands in the water to the shoulders, leaning into it, and the arms make a breast
// stroke just at the surface: together out ahead, swept apart and back, drawn in to the chest. a: the stroke's angle (0: hands
// together ahead). Offsets as for the jump: the wrists from the shoulders' height, the feet trailing with a small kick.
export const SWIM_POSE={lean:.5,ahead:[.5,.16],apart:[.1,.46],up:-.02,kick:.07,trail:.22}; // up: the wrists just under the shoulders' height, so the hands lie in the surface (3 cm over it they waved in the air, 8 cm under it only a head was left to see)
export function swimOffsets(a,S=SWIM_POSE){const t=.5-.5*Math.cos(a),k=Math.sin(a);return {hand:[S.apart[0]+(S.apart[1]-S.apart[0])*t,S.up-.05*t,S.ahead[0]+(S.ahead[1]-S.ahead[0])*t],feet:[[.03+S.kick*Math.max(0,k),-S.trail],[.03+S.kick*Math.max(0,-k),-S.trail]],lean:S.lean};}
// ...for a rig: its Idle stance (standSpecFrom), the wrists placed from its own shoulders' height
export const swimSpecFrom=(m,s,a)=>{const b=standSpecFrom(m,s),o=swimOffsets(a),sh=(m.shoulderL.y+m.shoulderR.y)/2/s;return {hipY:b.hipY,hipZ:b.hipZ,lean:o.lean,grip:false,feet:b.feet.map((f,i)=>[f[0],f[1]+o.feet[i][0],f[2]+o.feet[i][1]]),hands:[0,1].map(()=>[o.hand[0],sh+o.hand[1],o.hand[2]])};};
// The third name of each: the pictured people's skeleton (X_*, the Microsoft Rocketbox library's 3ds Max Biped), a chain
// like the Mixamo one: Bip01 Pelvis > Spine > L Thigh > L Calf > L Foot.
const NAMES={
 thighL:['UpperLeg.L','LeftUpLeg','Bip01 L Thigh'],shinL:['LowerLeg.L','LeftLeg','Bip01 L Calf'],footL:['Foot.L','LeftFoot','Bip01 L Foot'],
 thighR:['UpperLeg.R','RightUpLeg','Bip01 R Thigh'],shinR:['LowerLeg.R','RightLeg','Bip01 R Calf'],footR:['Foot.R','RightFoot','Bip01 R Foot'],
 armL:['UpperArm.L','LeftArm','Bip01 L UpperArm'],foreL:['LowerArm.L','LeftForeArm','Bip01 L Forearm'],handL:['Wrist.L','LeftHand','Bip01 L Hand'],
 armR:['UpperArm.R','RightArm','Bip01 R UpperArm'],foreR:['LowerArm.R','RightForeArm','Bip01 R Forearm'],handR:['Wrist.R','RightHand','Bip01 R Hand'],
 spine1:['Abdomen','Spine','Bip01 Spine1'],spine2:['Torso','Spine1','Bip01 Spine2'],spine3:['Chest','Spine2'],neck:['Neck','Bip01 Neck'],head:['Head','Bip01 Head'], // the Biped's legs hang off the bone named Bip01 Spine: the lean starts one bone up, or it would swing the hips off the saddle
};
const v1=new THREE.Vector3(),v2=new THREE.Vector3(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),q3=new THREE.Quaternion();
export function rigOf(root){
 const by={},key=n=>n.replace(/[.\s_]/g,''); // GLTFLoader drops the dots (UpperLeg.L -> UpperLegL) and writes a space as _ (Bip01 L Thigh -> Bip01_L_Thigh)
 root.traverse(o=>{if(o.isBone)by[key(o.name)]=o;});
 const bones={};for(const [k,names] of Object.entries(NAMES)){const n=names.find(n=>by[key(n)]);if(n)bones[k]=by[key(n)];}
 const need=['thighL','shinL','footL','thighR','shinR','footR','armL','foreL','handL','armR','foreR','handR'];
 return need.every(k=>bones[k])?bones:null;
}
const wpos=(b,out)=>b.getWorldPosition(out);
// Turn bone `b` (world space) so that the direction it had towards `from` now points along `to`.
function turn(b,fromDir,toDir){
 q1.setFromUnitVectors(fromDir,toDir);b.getWorldQuaternion(q2);b.parent.getWorldQuaternion(q3);
 b.quaternion.copy(q3.invert().multiply(q1.multiply(q2)));b.updateMatrixWorld(true);
}
function setWorldQuat(b,qw){b.parent.updateMatrixWorld(true);b.parent.getWorldQuaternion(q3);b.quaternion.copy(q3.invert().multiply(q2.copy(qw)));b.updateMatrixWorld(true);}
function setWorldPos(b,p){b.parent.updateMatrixWorld(true);b.position.copy(b.parent.worldToLocal(v1.copy(p)));b.updateMatrixWorld(true);}
// Two-bone IK: the middle joint for a chain from a (length l1) to t (length l2), bending towards `pole`.
function knee(a,t,l1,l2,pole){
 const d=v1.copy(t).sub(a),len=Math.min(Math.max(d.length(),Math.abs(l1-l2)+1e-4),l1+l2-1e-4);d.normalize();
 const x=(l1*l1-l2*l2+len*len)/(2*len),h=Math.sqrt(Math.max(0,l1*l1-x*x));
 const p=v2.copy(pole).addScaledVector(d,-pole.dot(d)).normalize();
 return new THREE.Vector3().copy(a).addScaledVector(d,x).addScaledVector(p,h);
}
export function measure(bones){
 const P=k=>wpos(bones[k],new THREE.Vector3());
 const m={};for(const s of ['L','R']){m['hip'+s]=P('thigh'+s);m['knee'+s]=P('shin'+s);m['ankle'+s]=P('foot'+s);m['shoulder'+s]=P('arm'+s);m['elbow'+s]=P('fore'+s);m['wrist'+s]=P('hand'+s);
  m['thighLen'+s]=m['hip'+s].distanceTo(m['knee'+s]);m['shinLen'+s]=m['knee'+s].distanceTo(m['ankle'+s]);m['upperLen'+s]=m['shoulder'+s].distanceTo(m['elbow'+s]);m['foreLen'+s]=m['elbow'+s].distanceTo(m['wrist'+s]);
  m['footQ'+s]=bones['foot'+s].getWorldQuaternion(new THREE.Quaternion());m['shinQ'+s]=bones['shin'+s].getWorldQuaternion(new THREE.Quaternion());}
 m.hip=m.hipL.clone().add(m.hipR).multiplyScalar(.5);return m;
}
// Pose the rig (already in its Idle pose, measured by `measure`). spec, in the model's frame (+Z forward, y up, origin on the
// ground under the saddle or chair) and a 1.74 m rider's metres (s scales them to the model): {hipY, hipZ, lean (radians),
// feet:[[x,y,z],[x,y,z]] (ankles; x is the distance out to either side) or crank:{y,z,r,a,x} (pedals; a = 0 at the top),
// hands:[[x,y,z],[x,y,z]] (wrists)}. Returns the offset that moves the hips onto spec's hip.
export function pose(root,bones,m,spec,s){
 const hipT=new THREE.Vector3(0,spec.hipY*s,(spec.hipZ||0)*s),off=hipT.clone().sub(m.hip);
 // lean the trunk forward about the model's X, mostly low in the back, and bring the head back up; at least spec.lean,
 // more where the arms would not reach the hands' targets (the characters' torsos and arms differ a lot)
 let lean=spec.lean||0;const X=new THREE.Vector3(1,0,0);
 if(spec.hands&&bones.spine1&&lean>0&&spec.grip!==false){ // (a pose with no lean of its own keeps its back straight; grip false: the hands hold nothing, so the trunk leans by spec.lean and no more. A jump's hanging arms are at full stretch, out of the reach this loop asks for, and it bent the figure double: seen in the sandbox)
  const base=wpos(bones.spine1,new THREE.Vector3()),sh=[wpos(bones.armL,new THREE.Vector3()),wpos(bones.armR,new THREE.Vector3())];
  const reach=Math.min(m.upperLenL+m.foreLenL,m.upperLenR+m.foreLenR)*.97,R=new THREE.Quaternion();
  const want=spec.hands.map((h,i)=>new THREE.Vector3((i?-1:1)*h[0]*s,h[1]*s,h[2]*s).sub(off));
  for(;lean<1.1;lean+=.05){R.setFromAxisAngle(X,lean);if(sh.every((p,i)=>p.clone().sub(base).applyQuaternion(R).add(base).distanceTo(want[i])<=reach))break;}
 }
 for(const [k,f] of [['spine1',.45],['spine2',.35],['spine3',.2]])if(bones[k]){bones[k].getWorldQuaternion(q2);setWorldQuat(bones[k],q1.setFromAxisAngle(X,lean*f).multiply(q2));}
 if(bones.neck){bones.neck.getWorldQuaternion(q2);setWorldQuat(bones.neck,q1.setFromAxisAngle(X,-lean*.7).multiply(q2));}
 root.updateMatrixWorld(true);
 const c=spec.crank,feet=c?[0,1].map(i=>{const a=c.a+i*Math.PI;return [c.x??.13,c.y+Math.cos(a)*c.r+.08,c.z+Math.sin(a)*c.r-.05];}):spec.feet; // the ankle a little above and behind the pedal
 for(const [i,sd] of [[0,'L'],[1,'R']]){
  const hip=wpos(bones['thigh'+sd],new THREE.Vector3()),side=sd==='L'?1:-1;
  const f=feet[i],ankle=new THREE.Vector3(side*f[0]*s,f[1]*s,f[2]*s).sub(off); // into the rig's frame (hips not yet moved)
  const k=knee(hip,ankle,m['thighLen'+sd],m['shinLen'+sd],new THREE.Vector3(side*.08,0,1));
  const kNow=wpos(bones['shin'+sd],new THREE.Vector3());turn(bones['thigh'+sd],kNow.sub(hip).normalize(),k.clone().sub(hip).normalize());
  const kk=wpos(bones['shin'+sd],new THREE.Vector3()),aNow=wpos(bones['foot'+sd],new THREE.Vector3());
  if(bones['foot'+sd].parent===bones['shin'+sd])turn(bones['shin'+sd],aNow.sub(kk).normalize(),ankle.clone().sub(kk).normalize());
  else{ // Quaternius: the foot hangs from Root, so the shin is aimed by its own length axis (towards where the ankle was)
   const dir=m['ankle'+sd].clone().sub(m['knee'+sd]).normalize();bones['shin'+sd].getWorldQuaternion(q2);
   const cur=dir.clone().applyQuaternion(q3.copy(m['shinQ'+sd]).invert()).applyQuaternion(q2);
   turn(bones['shin'+sd],cur.normalize(),ankle.clone().sub(kk).normalize());setWorldPos(bones['foot'+sd],ankle);}
  setWorldQuat(bones['foot'+sd],m['footQ'+sd]);
 }
 root.updateMatrixWorld(true);
 for(const [i,sd] of [[0,'L'],[1,'R']]){
  const sh=wpos(bones['arm'+sd],new THREE.Vector3()),side=sd==='L'?1:-1,h=spec.hands[i];
  const wrist=new THREE.Vector3(side*h[0]*s,h[1]*s,h[2]*s).sub(off);
  const e=knee(sh,wrist,m['upperLen'+sd],m['foreLen'+sd],new THREE.Vector3(side*.6,-.8,-.2));
  const eNow=wpos(bones['fore'+sd],new THREE.Vector3());turn(bones['arm'+sd],eNow.sub(sh).normalize(),e.clone().sub(sh).normalize());
  const ee=wpos(bones['fore'+sd],new THREE.Vector3()),wNow=wpos(bones['hand'+sd],new THREE.Vector3());turn(bones['fore'+sd],wNow.sub(ee).normalize(),wrist.clone().sub(ee).normalize());
 }
 root.updateMatrixWorld(true);return off;
}
