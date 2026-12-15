// First-minutes hints a newcomer needs (read from the source: they live inside main.js and game.js).
import {mainSource} from './helpers/main-source.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const main=mainSource,game=fs.readFileSync(new URL('../src/copenhagen/game.js',import.meta.url),'utf8');
test('the start hint on a keyboard says how to drive and where to go, and stays up long enough to be read (the first of the one-time prompts)',()=>{
 const p=fs.readFileSync(new URL('../src/prompts.js',import.meta.url),'utf8');
 assert.match(p,/WASD or arrow keys to drive/);assert.match(p,/line to the beam: your first job/);assert.match(p,/id==='drive'\?9000/);assert.match(main,/prompts\.update\(/);
 assert.match(main,/function toast\(message,\{important=false,ms=0\}=\{\}\)/);assert.match(main,/ms\|\|\(important\?5000:2800\)/);});
test('the first can of pant says what pant is',()=>{assert.match(game,/if\(!before\)toast\(`Empty can: \+\$\{PANT_KR\} kr pant/);});
test('the first wanted stars ever say what they mean and how to lose them, once',()=>{
 const s=main.slice(main.indexOf('police.level&&!wantedHinted'));assert.match(s.slice(0,600),/localStorage\.getItem\('wanted-hint'\)/);assert.match(s.slice(0,600),/the police are after you\. Get out of their sight to lose them\./);
 assert.match(fs.readFileSync(new URL('../src/police.js',import.meta.url),'utf8'),/this\.escape=\(!this\.seen/,'stars clear out of sight (police.js)');});
test('travelling in time during a delivery, race or timed saga asks for a second press first',()=>{
 const s=main.slice(main.indexOf('function eraJump()'),main.indexOf('function showEraCard'));assert.match(s,/cph\?\.timed\?\.\(\)/);assert.match(s,/Travelling in time drops your \$\{drop\}/);assert.match(s,/again to go anyway/);});
test('How to play on the welcome card lists Space for the handbrake',()=>{
 const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'),box=html.slice(html.indexOf('class="boot-controls"'),html.indexOf('</dl>',html.indexOf('class="boot-controls"')));assert.match(box,/<dt>Handbrake<\/dt><dd[^>]*><kbd>SPACE<\/kbd><\/dd>/);});
test('the loading card is the logo and the bar: no tagline, no tips, the title only for screen readers (2026-12: it was cluttered)',()=>{
 const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'),a=html.indexOf('id="boot-loader"'),b=html.indexOf('id="boot-launch"'),box=html.slice(a,b);
 assert.ok(a>0&&b>a);assert.doesNotMatch(box,/boot-first|boot-touch|boot-controls/);assert.doesNotMatch(html,/boot-tagline|accidentally/);
 assert.match(html,/<h1 id="boot-title">Loading game<\/h1>/,'still there for aria-labelledby');
 const css=fs.readFileSync(new URL('../src/loading-screen.css',import.meta.url),'utf8');assert.match(css,/#intro\.boot-screen:not\(\.ready\):not\(\.failed\) \.start-picker\{position:absolute/);});
test('what the first street does not need waits for the start button: two statues, Andersen, the nisse; pumpkins for their season',()=>{
 assert.match(main,/loadingScreen\.ready\(startPoint\.name\);readyOpen\(\);/);assert.match(main,/readyGate\.then\(load\)\.then\(s=>\{if\(landmarks===lm\)lm\.addStatues\(s\);\}\)/);
 assert.match(main,/readyGate\.then\(\(\)=>loadPeopleModels\('\/models\/people\/',\['R_HCA'\]\)\)/);assert.match(main,/readyGate\.then\(\(\)=>loadOneMesh\('\/models\/nisse\.glb\.gz'\)\)/);
 assert.equal((main.match(/==='halloween'\?await blenderLoads\.pumpkins\(\):null/g)||[]).length,2);
 assert.ok((main.match(/^   await breathe\(\);$/gm)||[]).length>=10,'boot() yields between its long stretches');});
