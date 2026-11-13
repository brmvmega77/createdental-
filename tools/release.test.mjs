import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';
import {safePath,inventory,planRelease,detectDrift,assertCapabilities,restoreFiles} from './release-core.mjs';
const fixture=t=>{const root=fs.mkdtempSync(path.join(os.tmpdir(),'dental-release-test-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));fs.writeFileSync(path.join(root,'app.js'),'function existingFeature(){}\n');return root};
test('old snapshots cannot silently remove a function',t=>{const root=fixture(t),base={id:'v1',...inventory(root,['app.js'])};fs.writeFileSync(path.join(root,'app.js'),'function anotherFeature(){}\n');assert.throws(()=>planRelease(root,base,['app.js'],{task:'layout',baseRelease:'v1',files:['app.js']}),/Unapproved/)});
test('unrelated edits and stale release IDs stop publication',t=>{const root=fixture(t),base={id:'v1',...inventory(root,['app.js'])};fs.writeFileSync(path.join(root,'app.js'),'function existingFeature(){return 1}\n');assert.throws(()=>planRelease(root,base,['app.js'],{task:'layout',baseRelease:'old',files:['app.js']}),/baseRelease/);assert.throws(()=>planRelease(root,base,['app.js'],{task:'layout',baseRelease:'v1',files:['routes.js']}),/scope/)});
test('intentional removal requires exact function and a reason',t=>{const root=fixture(t),base={id:'v1',...inventory(root,['app.js'])};fs.writeFileSync(path.join(root,'app.js'),'');const intent={task:'remove obsolete function',baseRelease:'v1',files:['app.js'],removals:[{file:'app.js',symbol:'existingFeature',reason:'Explicitly requested in the task'}]};assert.equal(planRelease(root,base,['app.js'],intent).removed.length,1)});
test('server drift is detected before overwriting live files',t=>{const root=fixture(t),base=inventory(root,['app.js']);assert.deepEqual(detectDrift(root,base),[]);fs.appendFileSync(path.join(root,'app.js'),'// direct server edit');assert.deepEqual(detectDrift(root,base),['app.js'])});
test('release paths cannot target credentials, user data or parent directories',()=>{for(const name of ['../data','/root/key','.git/config','.data/orders.json','.env','a/../../key'])assert.throws(()=>safePath(name));assert.equal(safePath('public/assets/chat-ui.css'),'public/assets/chat-ui.css')});
test('missing production pages are blocked as capabilities, not just labels',()=>{const root=new URL('../',import.meta.url).pathname;assert.equal(assertCapabilities(root).length,6)});
test('rollback restores previous bytes and recovers newly added files without touching runtime data',t=>{
  const root=fixture(t),release=fs.mkdtempSync(path.join(os.tmpdir(),'dental-rollback-'));t.after(()=>fs.rmSync(release,{recursive:true,force:true}));
  const original=fs.readFileSync(path.join(root,'app.js'),'utf8');fs.mkdirSync(path.join(release,'previous'));fs.copyFileSync(path.join(root,'app.js'),path.join(release,'previous/app.js'));
  fs.writeFileSync(path.join(root,'app.js'),'broken candidate');fs.writeFileSync(path.join(root,'new.js'),'new feature');fs.mkdirSync(path.join(root,'.data'));fs.writeFileSync(path.join(root,'.data/orders.json'),'unchanged user data');
  restoreFiles(root,release,['app.js','new.js']);assert.equal(fs.readFileSync(path.join(root,'app.js'),'utf8'),original);assert(!fs.existsSync(path.join(root,'new.js')));assert.equal(fs.readFileSync(path.join(release,'rolled-back-new/new.js'),'utf8'),'new feature');assert.equal(fs.readFileSync(path.join(root,'.data/orders.json'),'utf8'),'unchanged user data');
});
