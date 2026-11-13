import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {git,trackedFiles,inventory,planRelease} from './release-core.mjs';
const root=new URL('../',import.meta.url).pathname;
const intent=JSON.parse(fs.readFileSync(path.join(root,'release-intent.json'),'utf8'));
let base=process.env.BASE_SHA||intent.baseCommit;
if(/^0+$/.test(base||''))base=intent.baseCommit;
if(!/^[a-f0-9]{40}$/.test(base||'')||intent.baseCommit!==base)throw Error('Task intent must target the exact reviewed base commit');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'dental-base-'));
try{
  const archive=path.join(temp,'base.tar');execFileSync('git',['archive','--format=tar','--output='+archive,base],{cwd:root});
  const source=path.join(temp,'source');fs.mkdirSync(source);execFileSync('tar',['-xf',archive,'-C',source]);
  const files=git(root,'ls-tree','-r','--name-only',base).split('\n').filter(Boolean);
  const baseline={id:intent.baseRelease,...inventory(source,files)};
  const result=planRelease(root,baseline,trackedFiles(root),intent);
  console.log('Reviewed task scope OK: '+result.changed.length+' files, '+result.removed.length+' explicitly permitted removals');
}finally{fs.rmSync(temp,{recursive:true,force:true})}
