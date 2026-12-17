import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {nativeAvailable} from '../speech/native-engine.mjs';
import {handleDictation} from '../speech/dictation.mjs';

async function send(op,owner,id,seq,body) {
  const request=Readable.from(body ? [body] : []);
  request.method='POST';
  request.headers={'x-dictation-id':id,'x-dictation-seq':String(seq),
    'content-length':String(body?.length || 0),'content-type':'application/octet-stream'};
  let response;
  await handleDictation(request,null,op,owner,(_res,code,data)=>{response={code,...data};});
  return response;
}
test('server dictation binds streams to their owner and consumes each piece once',async()=>{
  assert.equal((await send('start',null)).code,401);
  const started=await send('start','clinic/a');assert.equal(started.code,201);
  const {id}=started;
  try {
    assert.equal((await send('start','clinic/a')).code,409);
    assert.equal((await send('audio','clinic/b',id,0,Buffer.alloc(6400))).code,404);
    assert.equal((await send('audio','clinic/a',id,2,Buffer.alloc(6400))).code,409);
    assert.equal((await send('audio','clinic/a',id,0,Buffer.alloc(3))).code,400);
    const first=await send('audio','clinic/a',id,0,Buffer.alloc(6400));
    assert.deepEqual(first,{code:200,text:''});
    assert.deepEqual(await send('audio','clinic/a',id,0,Buffer.alloc(6400)),first);
    assert.equal((await send('finish','clinic/a',id,1)).code,200);
    assert.equal((await send('finish','clinic/a',id,1)).code,200);
  } finally {await send('cancel','clinic/a',id);}
  assert.equal((await send('audio','clinic/a',id,1,Buffer.alloc(6400))).code,404);
});

test('assistant dictation isolates concurrent drafts and cancellation', async()=>{
  const start = owner => {
    const req=Readable.from([]);
    req.method='POST';req.headers={'x-dictation-mode':'order-assistant'};
    let result;
    return handleDictation(req,null,'start',owner,(_res,code,data)=>{result={code,...data};}).then(()=>result);
  };
  const first=await start('clinic/assistant-a'), second=await start('clinic/assistant-b');
  try {
    const expected=nativeAvailable?'native':'wasm';
    assert.equal(first.code,201);assert.equal(second.code,201);
    assert.equal(first.engine,expected);assert.equal(second.engine,expected);
    assert.notEqual(first.id,second.id);
    assert.equal((await send('audio','clinic/assistant-a',second.id,0,Buffer.alloc(7680))).code,404);
    assert.equal((await send('cancel','clinic/assistant-a',first.id)).code,200);
    assert.deepEqual(await send('audio','clinic/assistant-b',second.id,0,Buffer.alloc(7680)),{code:200,text:''});
    assert.equal((await send('finish','clinic/assistant-b',second.id,1)).code,200);
  } finally {
    await send('cancel','clinic/assistant-a',first.id);
    await send('cancel','clinic/assistant-b',second.id);
  }
});
