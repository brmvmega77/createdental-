import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {sentMailMessage,createSentMailArchive} from '../sent-mail.js';
const fixture=t=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cd-sent-copy-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir};
test('sent copy is private, survives restart and only confirmed delivery can be archived',async t=>{
 const directory=path.join(fixture(t),'queue');let password='',copies=[];
 const archive=createSentMailArchive({directory,password:()=>password,append:async item=>copies.push(item)}),message=sentMailMessage({to:'cam@example.invalid',subject:'3 ед. ЦИРКОН внутри красить A2',text:'Ссылка на папку'});
 await archive.prepare(message);await archive.flush();assert.equal(copies.length,0);assert.equal(archive.status().unconfirmed,1);
 assert.equal(fs.statSync(path.join(directory,message.id+'.json')).mode&0o777,0o600);assert.equal(fs.statSync(directory).mode&0o777,0o700);
 await archive.confirm(message.id);await archive.flush();assert.equal(archive.status().pending,1);assert.equal(copies.length,0);
 password='fictional-app-password';const restarted=createSentMailArchive({directory,password:()=>password,append:async item=>copies.push(item)});await restarted.flush();assert.equal(copies.length,1);assert.equal(Buffer.from(copies[0].raw,'base64').toString('utf8'),message.raw);assert.equal(restarted.status().pending,0);await restarted.flush();assert.equal(copies.length,1);
});
test('an append failure retains a retryable copy without any recipient delivery; concurrent flushes share one attempt',async t=>{
 const directory=path.join(fixture(t),'queue');let fail=true,attempts=0,release;
 const archive=createSentMailArchive({directory,password:()=> 'fictional-password',append:async()=>{attempts++;if(fail)throw Error('provider unavailable');await new Promise(resolve=>release=resolve)}});
 const message=sentMailMessage({to:'cam@example.invalid',subject:'1 ед. Воск',text:'Ссылка'});await archive.prepare(message);await archive.confirm(message.id);await archive.flush();assert.equal(archive.status().pending,1);assert(archive.status().lastError);
 fail=false;const a=archive.flush(),b=archive.flush();while(!release)await new Promise(resolve=>setImmediate(resolve));release();await Promise.all([a,b]);assert.equal(attempts,2);assert.equal(archive.status().pending,0);
});
test('message identity and headers are shared between SMTP and the Sent copy; header injection is rejected',()=>{
 const value=sentMailMessage({to:'cam@example.invalid',subject:'1 ед. PMMA A3',text:'Текст'});assert.match(value.raw,/\r\nDate: /);assert(value.raw.includes('Message-ID: '+value.messageId));
 assert.throws(()=>sentMailMessage({to:'cam@example.invalid\r\nBcc:other@example.invalid',subject:'Тема',text:''}));
 assert.throws(()=>sentMailMessage({to:'cam@example.invalid',subject:'Тема\nBcc:other@example.invalid',text:''}));
});
test('IMAP adapter verifies TLS, selects Sent, appends as read and deduplicates an uncertain APPEND by Message-ID',()=>{
 const script=fileURLToPath(new URL('./mail-sent-append.py',import.meta.url));
 const program=`import importlib.util, ssl, base64, json
spec=importlib.util.spec_from_file_location('sent',${JSON.stringify(script)})
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
class Fake:
    exists=False
    appended=[]
    def __init__(self,host,port,ssl_context,timeout):
        assert host=='imap.yandex.ru' and port==993
        assert ssl_context.check_hostname and ssl_context.verify_mode==ssl.CERT_REQUIRED
    def login(self,user,password):
        assert user=='orders@createdental.io' and password=='fictional-password';return ('OK',[])
    def list(self):return ('OK',[b'(\\\\HasNoChildren) "/" "INBOX"',b'(\\\\HasNoChildren \\\\Sent) "/" "Sent"'])
    def select(self,folder,readonly):assert folder==b'"Sent"' and readonly;return ('OK',[])
    def uid(self,*args):assert args[:4]==('SEARCH',None,'HEADER','Message-ID');return ('OK',[b'9' if self.exists else b''])
    def append(self,folder,flags,date,raw):
        assert folder==b'"Sent"' and flags=='\\\\Seen';self.appended.append(raw);return ('OK',[])
    def logout(self):return ('BYE',[])
raw=b'From: orders@createdental.io\\r\\nMessage-ID: <abc-123@createdental.io>\\r\\nSubject: Test\\r\\n\\r\\nbody'
data={'password':'fictional-password','raw':base64.b64encode(raw).decode()}
assert module.save_copy({'action':'check','password':'fictional-password'},Fake)=={'ok':True}
assert not Fake.appended
assert module.save_copy(data,Fake)=={'ok':True}
assert Fake.appended==[raw]
Fake.exists=True
assert module.save_copy(data,Fake)=={'ok':True,'alreadySaved':True}
assert len(Fake.appended)==1
print('verified')
`;
 const run=spawnSync('python3',['-B','-c',program],{encoding:'utf8',env:{...process.env,PYTHONPYCACHEPREFIX:'/private/tmp/dental-python-check-cache'}});assert.equal(run.status,0,run.stderr);assert.match(run.stdout,/verified/);
});
