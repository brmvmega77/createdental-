import test from 'node:test';
import assert from 'node:assert/strict';
import {createPasswordConfirmations,passwordCommand} from '../password-confirmation.js';
import {felixPasswordMessage} from '../password-telegram.js';

test('a change is single use, bound to the designated chat, and expires or is superseded',async()=>{
  let now=1000000,applied=0;
  const store=createPasswordConfirmations({clock:()=>now});
  const issue=()=>store.issue({subject:'clinic-A',route:'harry',chatId:'-123',apply:async()=>{applied++;}});
  const first=issue();assert.match(first.code,/^\d{6}$/);assert.equal(applied,0);
  assert.equal(await store.confirm('harry','-456',first.code),false);
  assert.equal(await store.confirm('felix','-123',first.code),false);
  now+=6000;const next=issue();assert.equal(await store.confirm('harry','-123',first.code),false);
  assert.equal(passwordCommand('/password@Harry_bot '+next.code),next.code);
  assert.deepEqual(await Promise.all([store.confirm('harry','-123',next.code),store.confirm('harry','-123',next.code)]),[true,false]);
  assert.equal(store.status('clinic-A',next.id),'confirmed');assert.equal(store.status('clinic-B',next.id),'expired');
  assert.equal(applied,1);now+=6000;const stale=issue();now+=600001;
  assert.equal(await store.confirm('harry','-123',stale.code),false);assert.equal(applied,1);
});
test('Felix accepts first pairing and confirmation only in the same private chat',async()=>{
  const store=createPasswordConfirmations();let count=0;
  const t=store.issue({subject:'chief',route:'felix',apply:()=>{count++;}});
  const msg=(type,id,text)=>({from:{id},chat:{id,type},text});
  assert.equal(await felixPasswordMessage(msg('group',123,t.code),store),'');
  assert.match(await felixPasswordMessage(msg('private',123,t.code),store),/не найден/);
  assert.match(await felixPasswordMessage(msg('private',123,'/start pw_'+t.link),store),/Теперь/);
  assert.match(await felixPasswordMessage(msg('private',456,t.code),store),/не найден/);
  assert.match(await felixPasswordMessage(msg('private',123,t.code),store),/изменён/);
  assert.match(await felixPasswordMessage(msg('private',123,t.code),store),/не найден/);
  assert.equal(count,1);
});
test('only the requesting account changes in a clinic with multiple accounts',async t=>{
  const fs=await import('node:fs/promises'),os=await import('node:os'),path=await import('node:path');
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pw-change-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  process.env.AUTH_DATA_FILE=path.join(dir,'accounts');process.env.SESSION_DATA_FILE=path.join(dir,'sessions');
  const auth=await import('../auth-data.js');
  const a=await auth.createAccount({email:'a@example.org',password:'before-a',role:'clinic',subjectId:'c'});
  await auth.createAccount({email:'b@example.org',password:'before-b',role:'clinic',subjectId:'c'});
  const user={role:'clinic',subjectId:'c',accountId:a.id},keep=auth.issueSession(user.role,'c','',a.id);
  const old=auth.issueSession(user.role,'c','',a.id);
  const change=auth.preparePasswordChange(user,'after-confirmation');
  assert.ok(auth.login(a.email,'before-a'));assert.equal(auth.login(a.email,'after-confirmation'),null);
  await change.commit('',keep);assert.ok(auth.login(a.email,'after-confirmation'));assert.equal(auth.login(a.email,'before-a'),null);
  assert.ok(auth.login('b@example.org','before-b'));assert.ok(auth.sessionFor(keep));assert.equal(auth.sessionFor(old),null);
});
