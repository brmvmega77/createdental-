// One-time installation only. Subsequent changes must use remote-release.mjs deploy.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {sha,inventory,detectDrift,planRelease,assertCapabilities,safePath} from './release-core.mjs';
const root='/var/www/www-root/data/www/createdental.io',control='/root/create-dental-release-control';
if(fs.existsSync(path.join(control,'current.json')))throw Error('Controller already initialized: bootstrap cannot be reused');
const bundle=path.resolve(process.argv[2]||''),record=JSON.parse(fs.readFileSync(path.join(bundle,'bootstrap.json'),'utf8'));
if(record.id!=='bootstrap-20261114'||record.before.commit!=='712c95d8d6c9628ee190adcd49bc65a992a7a225')throw Error('Unexpected bootstrap baseline');
const drift=detectDrift(root,record.before);if(drift.length)throw Error('Production changed since snapshot: '+drift.join(', '));
const archive=path.join(bundle,'payload.tar.gz');if(sha(fs.readFileSync(archive))!==record.archiveSha256)throw Error('Bootstrap archive differs');
for(const name of execFileSync('tar',['-tzf',archive],{encoding:'utf8'}).trim().split('\n')){safePath(name.replace(/\/$/,''));if(!name.endsWith('/')&&!record.files.includes(name))throw Error('Undeclared bootstrap file '+name)}
if(execFileSync('tar',['-tvzf',archive],{encoding:'utf8'}).trim().split('\n').some(line=>!['-','d'].includes(line[0])))throw Error('Bootstrap cannot include links or devices');
const directory=path.join(control,'bootstrap');fs.mkdirSync(directory,{recursive:false});const stage=path.join(directory,'source');fs.mkdirSync(stage);execFileSync('tar',['-xzf',archive,'-C',stage]);
const candidate=inventory(stage,record.files);if(JSON.stringify(candidate)!==JSON.stringify(record.candidate))throw Error('Bootstrap source checksums differ');
const plan=planRelease(stage,record.before,record.files,record.intent);assertCapabilities(stage);
execFileSync(process.execPath,['--experimental-vm-modules',path.join(control,'check-modules.mjs'),stage],{stdio:'inherit'});
// Only the module-import fix may change runtime logic during installation.
const runtimeChanges=plan.changed.filter(file=>/\.(js|css|html)$/.test(file)&&!file.startsWith('tools/'));
if(JSON.stringify(runtimeChanges)!==JSON.stringify(['technician.js']))throw Error('Bootstrap is not allowed to change application features');
for(const name of plan.changed){const dest=path.join(root,name);if(fs.existsSync(dest)){const backup=path.join(directory,'previous',name);fs.mkdirSync(path.dirname(backup),{recursive:true});fs.copyFileSync(dest,backup)}fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(stage,name),dest+'.release-next');fs.chmodSync(dest+'.release-next',0o644);fs.renameSync(dest+'.release-next',dest)}
const current={id:record.id,commit:record.commit,createdAt:new Date().toISOString(),bootstrap:true,knownBaselineTestFailures:10,...candidate};
const after=detectDrift(root,current);if(after.length)throw Error('Post-install mismatch: '+after.join(', '));
fs.writeFileSync(path.join(directory,'record.json'),JSON.stringify(record,null,2));
fs.writeFileSync(path.join(control,'current.json'),JSON.stringify(current,null,2)+'\n',{flag:'wx'});
console.log('Controller initialized; normal releases require all tests to pass. No application service restart or user-data changes performed.');
