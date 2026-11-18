import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';

export function sentMailMessage({to,subject,text,from='orders@createdental.io'},now=new Date(),id=randomUUID()){
 if(from!=='orders@createdental.io'||typeof to!=='string'||/[\r\n]/.test(to)||!to.trim()||typeof subject!=='string'||/[\r\n\0]/.test(subject))throw new Error('invalid_email_headers');
 const messageId=`<${id}@createdental.io>`;
 const raw=[`From: ${from}`,`To: ${to}`,`Date: ${now.toUTCString()}`,`Message-ID: ${messageId}`,`Subject: =?UTF-8?B?${Buffer.from(subject,'utf8').toString('base64')}?=`,'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: 8bit','',String(text||'')].join('\r\n');
 return {id,messageId,raw};
}
export function runSentMailbox(input){
 return new Promise((resolve,reject)=>{
  const child=spawn('python3',[new URL('./tools/mail-sent-append.py',import.meta.url).pathname],{stdio:['pipe','pipe','ignore']});let output='';
  const timer=setTimeout(()=>{child.kill('SIGKILL');reject(new Error('sent_mail_connection_failed'))},45000);timer.unref();
  child.stdout.on('data',chunk=>{output+=chunk;if(output.length>4096)child.kill('SIGKILL')});
  child.stdin.on('error',()=>{});
  child.once('error',()=>{clearTimeout(timer);reject(new Error('sent_mail_connection_failed'))});
  child.once('close',code=>{clearTimeout(timer);try{const data=JSON.parse(output);if(code!==0||data.ok!==true)throw Error();resolve(data)}catch{reject(new Error('sent_mail_connection_failed'))}});
  child.stdin.end(JSON.stringify(input));
 });
}
export function createSentMailArchive({directory,password,append=runSentMailbox}){
 let running=null,lastError='';
 const file=id=>{if(!/^[a-f0-9-]{36}$/.test(id))throw new Error('invalid_mail_id');return path.join(directory,id+'.json')};
 async function write(item){
  await fs.promises.mkdir(directory,{recursive:true,mode:0o700});
  const target=file(item.id),temp=target+'.tmp-'+randomUUID();
  await fs.promises.writeFile(temp,JSON.stringify(item),{mode:0o600,flag:'wx'});await fs.promises.rename(temp,target);
 }
 function entries(){try{return fs.readdirSync(directory).filter(name=>/^[a-f0-9-]{36}\.json$/.test(name)).map(name=>JSON.parse(fs.readFileSync(path.join(directory,name),'utf8')))}catch(error){if(error.code==='ENOENT')return [];throw error}}
 function status(){let pending=0,unconfirmed=0;try{for(const item of entries()){if(item.state==='queued')pending++;else unconfirmed++}}catch{lastError='Не удалось прочитать очередь копий писем'}return {configured:Boolean(password()),pending,unconfirmed,lastError};}
 async function flush(){
  if(running)return running;
  running=(async()=>{
   if(!password())return;
   for(const item of entries().filter(item=>item.state==='queued').slice(0,20)){
    try{await append({action:'append',password:password(),raw:item.raw});await fs.promises.unlink(file(item.id));lastError=''}
    catch{lastError='Копия письма ожидает сохранения. Проверьте подключение Яндекс Почты.';break}
   }
  })().finally(()=>{running=null});return running;
 }
 return {
  status,flush,
  prepare:async message=>{await write({id:message.id,messageId:message.messageId,raw:Buffer.from(message.raw,'utf8').toString('base64'),state:'prepared',createdAt:new Date().toISOString()});return message.id},
  confirm:async id=>{const item=JSON.parse(await fs.promises.readFile(file(id),'utf8'));await write({...item,state:'queued'});void flush().catch(()=>{lastError='Копия письма ожидает сохранения'})}
 };
}
