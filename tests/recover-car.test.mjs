import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// "when you are on foot ... there is no way to call the car to you ... if you press R you teleport to the beginning" (Daniel, 25 Dec 2026)
test('R out of the car brings the car to the nearest clear lane beside the player; in the car it is the recovery it was',()=>{
 const main=fs.readFileSync('src/main.js','utf8'),i=main.indexOf('function recoverCar(){'),body=main.slice(i,main.indexOf('\n}\n',i));
 const foot=body.indexOf("if(travel&&travel.mode!=='car'&&mobility&&travel.car&&travel.car!==travel.actor){"),old=body.indexOf("if(travel?.mode!=='car'||!mobility){");
 assert.ok(foot>0&&old>foot,'the walker\'s case comes first; with no car to bring (or no streets yet) it is still the reset to the start');
 const part=body.slice(foot,old);
 assert.match(part,/const p=clearLaneSpot\(travel\.actor,undefined,45\);if\(!p\)\{toast\('No clear lane nearby for the car\.'\);return;\}/,'a lane spot near where the player stands, not where the car was left');
 assert.match(part,/Object\.assign\(travel\.car,\{x:p\.x,z:p\.z,heading:p\.heading,speed:0,steer:0\}\);settleOnGround\(travel\.car\);playerCars\.sync\(travel\);/,'the car moves; the player stays on foot where they are');
 assert.ok(!/Object\.assign\(car,|setStart\(|reset\(\)/.test(part),'the player is not moved and nothing is reset');
 assert.match(part,/if\(Math\.hypot\(travel\.car\.x-travel\.actor\.x,travel\.car\.z-travel\.actor\.z\)<Math\.hypot\(p\.x-travel\.actor\.x,p\.z-travel\.actor\.z\)\+2\)\{toast\(/,'a car that already stands nearer than the nearest lane spot stays where it is');
 assert.match(part,/if\(police\?\.level>0\)\{toast\('Lose the police first\.'\);return;\}/,'not a way out of a chase');
 assert.match(part,/toast\(city\?\.era===1760\?'Your coach is here\.':'Your car is here\.'\)/);
 const da=fs.readFileSync('src/i18n-da.js','utf8');for(const k of ['Your car is here.','Your coach is here.','Your car is right there.','Your coach is right there.','No clear lane nearby for the car.'])assert.ok(da.includes(`'${k}':'`),k+' in Danish');
 assert.match(body.slice(old),/const p=clearLaneSpot\(\);/,'in the car: the nearest lane spot to the car, upright and repaired');
});
