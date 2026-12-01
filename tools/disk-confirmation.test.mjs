import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {orderFileDigest} from '../public/assets/order-file-digest.js';
import {uploadOrderFile} from '../portal-client.js';

test('fingerprints match SHA-256 across chunk and padding boundaries',async()=>{
  for(const size of [0,19,1024**2,1024**2+1,1024**2+55,1024**2+56,1024**2+64,2*1024**2+127]){
    const bytes=randomBytes(size);
    assert.equal(await orderFileDigest(new Blob([bytes])),createHash('sha256').update(bytes).digest('hex'));
  }
});
function configure(t,fetchImpl,send){
  t.mock.method(globalThis,'fetch',async(path,options)=>fetchImpl(path,options));
  const originals=new Map(['localStorage','sessionStorage','XMLHttpRequest'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  for(const key of ['localStorage','sessionStorage'])Object.defineProperty(globalThis,key,{configurable:true,value:{getItem:()=>''}});
  globalThis.XMLHttpRequest=class extends EventTarget{
    upload=new EventTarget();
    open(){}
    send(){send(this)}
  };
  t.after(()=>{for(const [key,descriptor] of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}});
}
test('a lost PUT acknowledgement is reconciled without a second transfer',async t=>{
  const paths=[];let transfers=0;
  configure(t,path=>{
    paths.push(path);
    return Response.json(path==='/api/uploads/init'?{mode:'direct',href:'fixture',uploadId:'id'}:{file:{id:'saved'}});
  },xhr=>{transfers++;xhr.dispatchEvent(new Event('error'))});
  const result=await uploadOrderFile('order',new File(['test'],'scan.stl'));
  assert.equal(result.alreadyRecorded,true);assert.equal(transfers,1);assert.deepEqual(paths,['/api/uploads/init','/api/uploads/id/complete']);
});
test('selecting an existing scan verifies the local bytes and sends no file',async t=>{
  const hashes=[];
  configure(t,(_path,options)=>{
    const {sha256}=JSON.parse(options.body);hashes.push(sha256);
    return Response.json(sha256?{mode:'existing',file:{id:'old'},alreadyRecorded:true}:{mode:'verify'});
  },()=>assert.fail('duplicate was transferred'));
  const saved=await uploadOrderFile('order',new File(['scan'],'scan.stl'));
  assert.equal(saved.id,'old');assert.equal(saved.alreadyRecorded,true);
  assert.deepEqual(hashes,[undefined,createHash('sha256').update('scan').digest('hex')]);
});
