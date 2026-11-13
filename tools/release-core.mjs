import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
export const sha=value=>crypto.createHash('sha256').update(value).digest('hex');
export function safePath(name){
  if(typeof name!=='string'||!name||name.includes('\\')||name.includes('\0')||path.posix.normalize(name)!==name||name.startsWith('/')||name.split('/').includes('..')||/(^|\/)(\.git|\.data|\.env|node_modules|sources)(\/|$)/.test(name))throw Error('Forbidden release path: '+name);
  return name;
}
export const fileHash=(root,name)=>{const file=path.join(root,safePath(name));if(!fs.existsSync(file))return null;if(!fs.lstatSync(file).isFile())throw Error('Release files must be regular files: '+name);return sha(fs.readFileSync(file))};
export const git=(root,...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
export const trackedFiles=root=>git(root,'ls-files','-z').split('\0').filter(Boolean).sort();
export function symbols(source){
  return [...new Set([...source.matchAll(/\b(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/g)].map(m=>m[1]))].sort();
}
export function inventory(root,files){
  const hashes={},functions={};
  for(const name of files){safePath(name);const hash=fileHash(root,name);if(hash===null)throw Error('Missing release file: '+name);hashes[name]=hash;
    if(name.endsWith('.js')&&!/(?:\.test\.js$|^tools\/|vendor\/)/.test(name))functions[name]=symbols(fs.readFileSync(path.join(root,name),'utf8'));
  }
  return {files:hashes,functions};
}
export function detectDrift(root,baseline){
  return Object.entries(baseline.files).filter(([name,hash])=>fileHash(root,name)!==hash).map(([name])=>name);
}
export function restoreFiles(root,directory,changed){
  for(const name of [...changed].reverse()){
    const dest=path.join(root,safePath(name)),backup=path.join(directory,'previous',name);
    if(fs.existsSync(backup)){fs.mkdirSync(path.dirname(dest),{recursive:true});const temp=dest+'.release-next';fs.copyFileSync(backup,temp);fs.chmodSync(temp,0o644);fs.renameSync(temp,dest);}
    else if(fs.existsSync(dest)){const recover=path.join(directory,'rolled-back-new',name);fs.mkdirSync(path.dirname(recover),{recursive:true});fs.renameSync(dest,recover);}
  }
}
export function planRelease(root,baseline,files,intent){
  if(!intent?.task||intent.baseRelease!==baseline.id||!Array.isArray(intent.files)||!intent.files.length)throw Error('An explicit task, baseRelease and exact file scope are required');
  const next=inventory(root,files),names=new Set([...Object.keys(baseline.files),...files]);
  const changed=[...names].filter(name=>baseline.files[name]!==next.files[name]).sort();
  const scope=intent.files.map(safePath).sort();
  if(JSON.stringify(changed)!==JSON.stringify(scope))throw Error('Changed files do not match task scope. Actual: '+changed.join(', '));
  const permissions=new Map((intent.removals||[]).map(item=>{if(!item.reason?.trim())throw Error('Removal needs an explicit reason');return [item.file+':'+item.symbol,item.reason]}));
  const removed=[];
  for(const [name,functions] of Object.entries(baseline.functions||{}))for(const symbol of functions)if(!next.functions[name]?.includes(symbol))removed.push({file:name,symbol});
  for(const name of Object.keys(baseline.files))if(!next.files[name])removed.push({file:name,symbol:'FILE'});
  const blocked=removed.filter(item=>!permissions.has(item.file+':'+item.symbol));
  if(blocked.length)throw Error('Unapproved function/file removals: '+blocked.map(item=>item.file+':'+item.symbol).join(', '));
  return {changed,removed,next};
}
export function assertCapabilities(root){
  const read=name=>fs.readFileSync(path.join(root,name),'utf8');
  const chief=read('technician.js'),app=read('app.js'),worker=read('worker.js'),routes=read('routes.js');
  const capabilities={
    'production routes menu/page/save':[chief.includes("['production-settings','Пути производства'"),chief.includes("'production-settings':productionSettingsPage"),chief.includes("data-tech-production-action=\"save\""),routes.includes("'production-settings'")],
    'CAM menu/page/save':[chief.includes("['cam-settings','Настроить CAM'"),chief.includes("'cam-settings':camSettingsPage"),chief.includes('data-cam-method'),routes.includes("'cam-settings'")],
    'order-context clinic conversation':[chief.includes("action==='message-clinic'"),chief.includes('orderId:state.messageOrderId'),app.includes('clinicMessageOrderContext'),read('public/assets/chat-ui.js').includes('orderMessageReference')],
    'history filter in all cabinets':[app.includes('portalHistory.filter(isVisibleOrderHistoryEvent)'),chief.includes('orderHistory().filter(isVisibleOrderHistoryEvent)'),worker.includes('orderHistory().filter(isVisibleOrderHistoryEvent)')],
    'shared parent CAD/milling/delivery':[chief.includes('parentAssignmentMarkup'),chief.includes("action==='parent-send-milling'"),chief.includes("action==='parent-send-delivery'"),worker.includes('isCategory1Employee')],
    'single employee deletion control':[!chief.includes('data-tech-employee-action="fire"'),chief.includes('data-tech-employee-action="delete"')]
  };
  const missing=Object.entries(capabilities).filter(([,values])=>values.some(value=>!value)).map(([name])=>name);
  if(missing.length)throw Error('Protected capabilities missing: '+missing.join('; '));
  return Object.keys(capabilities);
}
