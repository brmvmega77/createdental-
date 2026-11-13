// Install a trusted copy under /root/create-dental-release-control, outside the web root.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {sha,safePath,fileHash,detectDrift,planRelease,assertCapabilities,restoreFiles} from './release-core.mjs';
const root=process.env.RELEASE_APP_ROOT||'/var/www/www-root/data/www/createdental.io';
const control=process.env.RELEASE_CONTROL_ROOT||'/root/create-dental-release-control';
const service='create-dental.service';
const [command,arg]=process.argv.slice(2);
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const currentPath=path.join(control,'current.json');
const current=read(currentPath);
const releases=path.join(control,'releases');fs.mkdirSync(releases,{recursive:true});
const lock=path.join(control,'release.lock');fs.mkdirSync(lock); // Atomic; one publisher only.
const writeCurrent=value=>{fs.writeFileSync(currentPath+'.next',JSON.stringify(value,null,2)+'\n');fs.renameSync(currentPath+'.next',currentPath)};
const atomicCopy=(source,dest)=>{fs.mkdirSync(path.dirname(dest),{recursive:true});const temp=dest+'.release-next';fs.copyFileSync(source,temp);fs.chmodSync(temp,0o644);fs.renameSync(temp,dest)};
async function health(manifest){
  const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const entry=index.match(/<script\b[^>]*type="module"[^>]*src="([^"]+)"/)[1];
  for(let attempt=0;attempt<20;attempt++){
    try{for(const pathname of ['/login',entry,'/technician/production-settings','/technician/cam-settings']){const response=await fetch('http://127.0.0.1:4173'+pathname,{signal:AbortSignal.timeout(2500)});if(!response.ok)throw Error('HTTP '+response.status);const content=Buffer.from(await response.arrayBuffer());if(pathname===entry&&sha(content)!==manifest.files['app.js'])throw Error('Published application differs from release');if(pathname!==entry&&!content.toString().includes(entry))throw Error('Wrong cabinet entry');}return;}
    catch(error){if(attempt===19)throw error;await new Promise(resolve=>setTimeout(resolve,500));}
  }
}
function restore(record){
  restoreFiles(root,record.directory,record.changed);
}
try{
  const drift=detectDrift(root,current);if(drift.length)throw Error('Server changed outside the accepted release: '+drift.join(', '));
  if(command==='status'){console.log(JSON.stringify({id:current.id,commit:current.commit,drift:[]},null,2));}
  else if(command==='deploy'){
    const bundle=path.resolve(arg||''),manifest=read(path.join(bundle,'manifest.json'));
    if(manifest.schema!==1||manifest.checks!=='passed'||manifest.baseRelease!==current.id||manifest.baseManifestSha256!==sha(JSON.stringify(current)))throw Error('Stale or unchecked release bundle');
    if(!/^[a-zA-Z0-9._-]+$/.test(manifest.id))throw Error('Invalid release ID');
    const archive=path.join(bundle,'payload.tar.gz');if(sha(fs.readFileSync(archive))!==manifest.archiveSha256)throw Error('Archive checksum mismatch');
    const names=execFileSync('tar',['-tzf',archive],{encoding:'utf8'}).trim().split('\n');
    for(const name of names){safePath(name.replace(/\/$/,''));if(!name.endsWith('/')&&!Object.hasOwn(manifest.files,name))throw Error('Archive contains undeclared file: '+name);}
    const types=execFileSync('tar',['-tvzf',archive],{encoding:'utf8'}).trim().split('\n');if(types.some(line=>!['-','d'].includes(line[0])))throw Error('Links/devices not permitted in releases');
    const directory=path.join(releases,manifest.id);fs.mkdirSync(directory);const stage=path.join(directory,'source');fs.mkdirSync(stage);execFileSync('tar',['-xzf',archive,'-C',stage]);
    for(const [name,hash] of Object.entries(manifest.files))if(fileHash(stage,name)!==hash)throw Error('Candidate file checksum mismatch: '+name);
    const plan=planRelease(stage,current,Object.keys(manifest.files),manifest.intent);if(JSON.stringify(plan.changed)!==JSON.stringify(manifest.changed))throw Error('Changed-file manifest mismatch');
    assertCapabilities(stage);
    execFileSync(process.execPath,['--experimental-vm-modules',path.join(control,'check-modules.mjs'),stage],{stdio:'inherit'});
    const record={directory,changed:plan.changed,previous:current,manifest};fs.writeFileSync(path.join(directory,'transaction.json'),JSON.stringify(record,null,2));
    for(const name of plan.changed)if(fs.existsSync(path.join(root,name)))atomicCopy(path.join(root,name),path.join(directory,'previous',name));
    try{
      const ordered=plan.changed.filter(name=>name!=='index.html');if(plan.changed.includes('index.html'))ordered.push('index.html');
      for(const name of ordered){const dest=path.join(root,name);if(manifest.files[name])atomicCopy(path.join(stage,name),dest);else{const retired=path.join(directory,'retired',name);fs.mkdirSync(path.dirname(retired),{recursive:true});fs.renameSync(dest,retired)}}
      execFileSync('systemctl',['restart',service]);await health(manifest);
      fs.writeFileSync(path.join(directory,'accepted.json'),JSON.stringify({at:new Date().toISOString(),commit:manifest.commit}));writeCurrent({...manifest,previousRelease:current.id});console.log('Accepted '+manifest.id);
    }catch(error){restore(record);execFileSync('systemctl',['restart',service]);await health(current);throw Error('Release rolled back: '+error.message);}
  }
  else if(command==='rollback'){
    if(arg!==current.id)throw Error('Supply the exact current release ID to roll back');
    const record=read(path.join(releases,current.id,'transaction.json'));restore(record);execFileSync('systemctl',['restart',service]);await health(record.previous);writeCurrent(record.previous);console.log('Rolled back to '+record.previous.id);
  }
  else throw Error('Usage: remote-release.mjs status | deploy BUNDLE | rollback CURRENT_RELEASE_ID');
}finally{fs.rmdirSync(lock)}
