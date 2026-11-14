import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
test('release guard rejects a browser dependency present on disk but unavailable through the server',()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'dental-module-routes-'));
  try{
    fs.writeFileSync(path.join(root,'index.html'),'<script type="module" src="/app.js?v=test"></script>');
    fs.writeFileSync(path.join(root,'app.js'),"import {value} from './helper.js';");
    fs.writeFileSync(path.join(root,'helper.js'),'export const value=1;');
    for(const file of ['technician.js','worker.js'])fs.writeFileSync(path.join(root,file),'');
    const serve=files=>fs.writeFileSync(path.join(root,'server.js'),'const publicFiles = new Set('+JSON.stringify(files)+');');
    const run=()=>spawnSync(process.execPath,['--experimental-vm-modules',new URL('./check-modules.mjs',import.meta.url).pathname,root],{encoding:'utf8'});
    const files=['/app.js','/technician.js','/worker.js'];serve(files);
    const blocked=run();assert.notEqual(blocked.status,0);assert.match(blocked.stderr,/Browser module is not served by the server: \/helper\.js/);
    serve([...files,'/helper.js']);const accepted=run();assert.equal(accepted.status,0,accepted.stderr);assert.match(accepted.stdout,/Module linkage OK/);
  }finally{fs.rmSync(root,{recursive:true,force:true})}
});
