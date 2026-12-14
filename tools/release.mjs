import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {sha,git,trackedFiles,inventory,planRelease,assertCapabilities} from './release-core.mjs';
const root=path.resolve(fileURLToPath(new URL('../',import.meta.url)));
const [command,...args]=process.argv.slice(2);
const json=file=>JSON.parse(fs.readFileSync(path.resolve(file),'utf8'));
const run=(program,options=[])=>execFileSync(program,options,{cwd:root,stdio:'inherit'});
const check=()=>{assertCapabilities(root);run('npm',['run','check']);run(process.execPath,['--experimental-vm-modules','tools/check-modules.mjs',root]);run(process.execPath,['--test',...fs.readdirSync(path.join(root,'tools')).filter(name=>name.endsWith('.test.mjs')).sort().map(name=>'tools/'+name)]);run('npm',['test']);run('npm',['run','check:browsers'])};
if(command==='check'){check();}
else if(command==='snapshot'){
  const id=args[0];if(!/^[a-zA-Z0-9._-]+$/.test(id||''))throw Error('Supply a snapshot release ID');
  const manifest={id,commit:git(root,'rev-parse','HEAD'),createdAt:new Date().toISOString(),...inventory(root,trackedFiles(root))};
  console.log(JSON.stringify(manifest,null,2));
}
else if(command==='plan'||command==='pack'){
  const baseline=json(args[0]),intent=json(args[1]||'release-intent.json');
  if(git(root,'status','--porcelain'))throw Error('Release requires a clean committed source tree. Commit the task first.');
  const plan=planRelease(root,baseline,trackedFiles(root),intent);assertCapabilities(root);
  console.log(JSON.stringify({task:intent.task,baseRelease:baseline.id,changed:plan.changed,removed:plan.removed},null,2));
  if(command==='pack'){
    check();
    const commit=git(root,'rev-parse','HEAD'),id=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z')+'-'+commit.slice(0,12);
    const output=path.resolve(args[2]||path.join(os.tmpdir(),'create-dental-'+id));fs.mkdirSync(output,{recursive:false});
    const archive=path.join(output,'payload.tar.gz');execFileSync('git',['archive','--format=tar.gz','--output='+archive,'HEAD'],{cwd:root});
    const manifest={schema:1,id,commit,baseRelease:baseline.id,baseManifestSha256:sha(JSON.stringify(baseline)),createdAt:new Date().toISOString(),task:intent.task,intent,changed:plan.changed,checks:'passed',archiveSha256:sha(fs.readFileSync(archive)),...plan.next};
    fs.writeFileSync(path.join(output,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
    console.log('Verified release bundle: '+output);
  }
}
else throw Error('Usage: node tools/release.mjs check | snapshot ID | plan BASELINE INTENT | pack BASELINE INTENT [OUTPUT]');
