// node scripts/robot-drive.mjs [city] [--write] [--json out.json]   (needs `npm run dev` running; GAME_URL to point elsewhere)
// The robot driver (src/robot-driver.js): boots the game, drives every traffic lane inside the map with the car's own
// driving step and colliders, and prints where a car does not get through.
//  - "shut, traffic drives it": a lane the game's cars use and the player's car cannot pass (a house corner, a tree, a
//    gateway). Those are the faults. --write puts them into public/cities/<city>/shut-lanes.json, the list of spots
//    whose lanes traffic keeps off (road-safety.js markShutLanes); the run is then made without the list (?noshut).
//    Run again without --write afterwards: it should find none.
//  - "shut, traffic keeps off": lanes the traffic's own test already rejects (courtyards, gateways). Not faults.
//  - "wide": the robot left the lane in a bend tighter than the car turns and met something. Not faults.
// Exits non-zero when a lane the traffic drives is shut (and --write was not given).
import fs from 'node:fs';
import {chromium} from '@playwright/test';

const args=process.argv.slice(2),flag=n=>args.includes(n),after=n=>{const i=args.indexOf(n);return i<0?null:args[i+1];};
const id=args.find((a,i)=>!a.startsWith('--')&&args[i-1]!=='--json')||'copenhagen',write=flag('--write'),out=after('--json'),base=process.env.GAME_URL||'http://127.0.0.1:5173';
const launch={args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};if(process.env.PW_CHANNEL)launch.channel=process.env.PW_CHANNEL;
const browser=await chromium.launch(launch),page=await browser.newPage({viewport:{width:480,height:270}}),errors=[];
page.on('pageerror',e=>errors.push(String(e)));
await page.goto(`${base}/?city=${id}&nooverview&quality=low${write?'&noshut':''}`);
await page.waitForFunction(()=>window.openCityDrive?.getState().ready||window.helsinkiBootError,null,{timeout:900000,polling:2000});
const failed=await page.evaluate(()=>window.helsinkiBootError);if(failed)throw Error(`Game failed to start: ${failed.message}`);
await page.waitForTimeout(8000); // the late colliders (the city model's own footprints, the trimmed ones) arrive after ready
const r=await page.evaluate(()=>window.openCityDrive.robotDrive({slice:400}));await browser.close();
if(out)fs.writeFileSync(out,JSON.stringify(r,null,1));
const faults=r.shut.filter(f=>f.traffic),name=f=>f.what?`${f.what.name}${f.what.id!=null?` (${f.what.id})`:''}`:f.kind;
console.log(`${r.lanes} lanes, ${r.km} km driven in ${(r.tookMs/1000).toFixed(0)} s. Shut: ${faults.length} where traffic drives, ${r.shut.length-faults.length} where it keeps off. Ran wide in a bend: ${r.wide.length}. Lanes not driven to their end: ${r.undone}.`);
for(const f of faults)console.log(`  ${f.x}, ${f.z}  ${name(f)}  ${f.through?'the lane runs into it':'the car\'s side meets it'}  lanes ${f.lanes}`);
if(errors.length)console.log('page errors:',errors.slice(0,3));
if(write){const file=`public/cities/${id}/shut-lanes.json`;fs.writeFileSync(file,JSON.stringify(r.spots));console.log(`${file}: ${r.spots.length} spots written. Run again without --write to check.`);}
process.exit(!write&&faults.length?1:0);
