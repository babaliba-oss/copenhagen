// The Android app (Google Play) is built from the web app manifest: what it names has to exist and have the stated size.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const manifest=JSON.parse(fs.readFileSync('public/manifest.webmanifest','utf8')),html=fs.readFileSync('index.html','utf8');
test('the page links the manifest and the manifest opens the game full screen',()=>{
 assert.match(html,/<link rel="manifest" href="\/manifest\.webmanifest"/);
 assert.equal(manifest.start_url,'/');assert.equal(manifest.scope,'/');assert.equal(manifest.display,'fullscreen');
});
test('every icon exists at its stated size, with a 512 px one for each purpose',()=>{
 for(const i of manifest.icons){const b=fs.readFileSync('public'+i.src);assert.equal(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`,i.sizes,i.src);}
 for(const p of ['any','maskable'])assert.ok(manifest.icons.some(i=>i.purpose===p&&i.sizes==='512x512'),p);
});
test('the privacy policy exists and the game links to it',()=>{
 assert.ok(fs.existsSync('public/privacy/index.html'));assert.match(html,/href="\/privacy\/"/);
});
