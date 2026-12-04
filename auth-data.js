import fs from 'node:fs';
import path from 'node:path';
import {randomBytes,createHash,scryptSync,timingSafeEqual} from 'node:crypto';

const file=process.env.AUTH_DATA_FILE||path.join(process.cwd(),'.data','accounts.json');
const sessionFile=process.env.SESSION_DATA_FILE||path.join(process.cwd(),'.data','sessions.json');
let accounts=[];
try{accounts=JSON.parse(fs.readFileSync(file,'utf8'))}catch(error){if(error.code!=='ENOENT')throw error}
let sessions=new Map();
export const sessionKey=token=>'sha256:'+createHash('sha256').update(String(token||'')).digest('hex');
try{const stored=JSON.parse(fs.readFileSync(sessionFile,'utf8'));if(Array.isArray(stored))sessions=new Map(stored.filter(([key,item])=>String(key).startsWith('sha256:')&&item?.expires>Date.now()))}catch(error){if(error.code!=='ENOENT')throw error}
let queue=Promise.resolve();

const normalize=email=>String(email||'').trim().toLowerCase();
export const validEmail=email=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalize(email))&&normalize(email).length<=200;
export const validPassword=password=>typeof password==='string'&&password.length>=8&&password.length<=200;
const hash=password=>{const salt=randomBytes(16).toString('hex');return `${salt}:${scryptSync(password,salt,64).toString('hex')}`};
const verify=(password,stored)=>{
  try{
    const [salt,digest]=String(stored||'').split(':');
    if(!/^[0-9a-f]{32}$/.test(salt)||!/^[0-9a-f]{128}$/.test(digest)||typeof password!=='string')return false;
    const actual=scryptSync(password,salt,64),expected=Buffer.from(digest,'hex');
    return actual.length===expected.length&&timingSafeEqual(actual,expected);
  }catch{return false}
};
async function save(){
  queue=queue.catch(()=>{}).then(async()=>{
    await fs.promises.mkdir(path.dirname(file),{recursive:true,mode:0o700});
    await fs.promises.writeFile(file+'.tmp',JSON.stringify(accounts),{mode:0o600});
    await fs.promises.rename(file+'.tmp',file);
  });
  await queue;
}
function saveSessions(){
  fs.mkdirSync(path.dirname(sessionFile),{recursive:true,mode:0o700});
  fs.writeFileSync(sessionFile+'.tmp',JSON.stringify([...sessions]),{mode:0o600});
  fs.renameSync(sessionFile+'.tmp',sessionFile);
}
export function hasAccount(email){return accounts.some(account=>account.email===normalize(email))}
export async function resetAccountsToChief(username,password){
  const name=String(username||'').trim();
  if(!/^[A-Za-z0-9_-]{3,40}$/.test(name)||typeof password!=='string'||password.length<8)throw new Error('invalid_chief_credentials');
  accounts=[{id:randomBytes(16).toString('hex'),username:name.toLowerCase(),displayName:name,passwordHash:hash(password),role:'technician',subjectId:'chief'}];
  sessions.clear();
  saveSessions();
  await save();
}
export async function createAccount({email,password,role,subjectId}){
  if(!validEmail(email)||!validPassword(password)||hasAccount(email))throw new Error('invalid_account');
  const account={id:randomBytes(16).toString('hex'),email:normalize(email),passwordHash:hash(password),role,subjectId};
  accounts.push(account);
  try{await save()}catch(error){accounts=accounts.filter(item=>item!==account);throw error}
  return account;
}
export async function upsertWorkerAccount({employeeId,email,password}){
  if(!validEmail(email)||password&&!validPassword(password))throw new Error('invalid_account');
  const normalized=normalize(email);
  if(accounts.some(item=>item.role!=='owner'&&item.email===normalized&&item.subjectId!==employeeId))throw new Error('duplicate_email');
  let account=accounts.find(item=>item.role==='worker'&&item.subjectId===employeeId);
  if(!account){if(!password)throw new Error('password_required');return createAccount({email,password,role:'worker',subjectId:employeeId})}
  account.email=normalized;
  if(password)account.passwordHash=hash(password);
  await save();
  return account;
}
// Public directory for internal correspondence; credentials and emails stay private.
export function chiefMessageRecipients(){
  const seen=new Set();
  return accounts.filter(account=>account.role==='technician'&&!account.deleted&&!account.disabled&&account.subjectId&&!seen.has(account.subjectId)&&seen.add(account.subjectId)).map(account=>({id:account.subjectId,name:account.displayName||account.username||'Главный техник',avatar:account.avatar||''}));
}
export function chiefAccountProfile(){
  const account=accounts.find(item=>item.role==='technician'&&item.subjectId==='chief');
  return {
    displayName:account?.displayName||account?.username||'Главный техник',
    email:account?.email||'',
    avatar:account?.avatar||''
  };
}
export async function updateChiefAccount({displayName,email,password,avatar}){
  const account=accounts.find(item=>item.role==='technician'&&item.subjectId==='chief');
  if(!account)throw new Error('missing_account');
  const name=String(displayName||'').trim();
  const normalizedEmail=normalize(email);
  if(name.length<2||name.length>80||/[<>]/.test(name))throw new Error('invalid_profile');
  if(normalizedEmail&&!validEmail(normalizedEmail))throw new Error('invalid_profile');
  if(normalizedEmail&&accounts.some(item=>item.role!=='owner'&&item!==account&&item.email===normalizedEmail))throw new Error('duplicate_email');
  if(password!==undefined&&password!==''&&(typeof password!=='string'||password.length<8||password.length>200))throw new Error('invalid_password');
  const image=String(avatar||'');
  if(image&&(!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)||image.length>1800000))throw new Error('invalid_avatar');
  account.displayName=name;
  if(normalizedEmail)account.email=normalizedEmail;else delete account.email;
  if(password)account.passwordHash=hash(password);
  if(image)account.avatar=image;else delete account.avatar;
  await save();
  return chiefAccountProfile();
}
export function workerAccountProfile(employeeId){
  const account=accounts.find(item=>item.role==='worker'&&item.subjectId===employeeId);
  return {
    displayName:account?.displayName||'',
    email:account?.email||'',
    avatar:account?.avatar||''
  };
}
export async function updateWorkerAccount({employeeId,displayName,email,password,avatar}){
  const account=accounts.find(item=>item.role==='worker'&&item.subjectId===employeeId);
  if(!account)throw new Error('missing_account');
  const name=String(displayName||'').trim();
  const normalizedEmail=normalize(email);
  if(name&&(/[<>]/.test(name)||name.length>80))throw new Error('invalid_profile');
  if(!validEmail(normalizedEmail))throw new Error('invalid_profile');
  if(accounts.some(item=>item.role!=='owner'&&item!==account&&item.email===normalizedEmail))throw new Error('duplicate_email');
  if(password!==undefined&&password!==''&&(typeof password!=='string'||password.length<8||password.length>200))throw new Error('invalid_password');
  const image=String(avatar||'');
  if(image&&(!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)||image.length>1800000))throw new Error('invalid_avatar');
  if(name)account.displayName=name;
  account.email=normalizedEmail;
  if(password)account.passwordHash=hash(password);
  if(image)account.avatar=image;else delete account.avatar;
  await save();
  return workerAccountProfile(employeeId);
}
export function login(email,password){
  const account=accounts.find(item=>item.role!=='owner'&&(item.email===normalize(email)||item.username===normalize(email)));
  if(!account||typeof password!=='string'||!verify(password,account.passwordHash))return null;
  return account;
}
export function issueSession(role,subjectId,displayName='',accountId=''){
  const token=randomBytes(32).toString('hex');
  sessions.set(sessionKey(token),{role,subjectId,displayName,...(accountId?{accountId}:{}),expires:Date.now()+7*86400000});
  try{saveSessions()}catch(error){sessions.delete(token);throw error}
  return token;
}
export function sessionFor(token){
  return sessionForKey(sessionKey(token));
}
export function sessionForKey(key){
  const session=sessions.get(key);
  if(!session)return null;
  if(session.expires<Date.now()){sessions.delete(key);try{saveSessions()}catch(error){console.error('Unable to persist expired session cleanup:',error.message)}return null}
  if(session.chiefSession)return {role:session.role,subjectId:session.subjectId,displayName:'Главный техник',chiefVisit:true,expires:session.expires};
  return session;
}
// Rotate the active credential on each switch. The separate return proof is held
// in an HttpOnly cookie and is never included in the public session.
function rotatePortalSession(previousToken,next){
  const previousKey=sessionKey(previousToken),previous=sessions.get(previousKey);
  const token=randomBytes(32).toString('hex'),key=sessionKey(token);
  sessions.set(key,next);
  sessions.delete(previousKey);
  try{saveSessions()}catch(error){sessions.delete(key);sessions.set(previousKey,previous);throw error}
  return token;
}
export function enterClinicCabinet(token,clinicId){return enterCabinet(token,'clinic',clinicId)}
export function enterWorkerCabinet(token,employeeId){return enterCabinet(token,'worker',employeeId)}
function enterCabinet(token,role,subjectId){
  const chief=sessionFor(token);
  if(chief?.role!=='technician'||chief.subjectId!=='chief')return null;
  const proof=randomBytes(32).toString('hex');
  return {proof,token:rotatePortalSession(token,{role,subjectId,expires:chief.expires,chiefSession:chief,returnHash:sessionKey(proof)})};
}
export function leaveClinicCabinet(token,proof){
  if(!sessionFor(token)?.chiefVisit)return null;
  const visit=sessions.get(sessionKey(token));
  if(!proof||visit.returnHash!==sessionKey(proof))return null;
  return rotatePortalSession(token,visit.chiefSession);
}
function matchesSessionSubject(current,role,subjectId){
  return current.role===role&&current.subjectId===subjectId||
    current.chiefSession?.role===role&&current.chiefSession.subjectId===subjectId;
}
export function revokeSession(token){sessions.delete(sessionKey(token));saveSessions()}
export function revokeSubjectSessions(role,subjectId){let changed=false;for(const [token,current] of sessions)if(matchesSessionSubject(current,role,subjectId)){sessions.delete(token);changed=true}if(changed)saveSessions()}
export function revokeOtherSubjectSessions(role,subjectId,keepToken,accountId=''){let changed=false;const keep=sessionKey(keepToken);for(const [token,current] of sessions)if(token!==keep&&matchesSessionSubject(current,role,subjectId)&&(!accountId||!(current.chiefSession||current).accountId||(current.chiefSession||current).accountId===accountId)){sessions.delete(token);changed=true}if(changed)saveSessions()}
export function emailAvailableForEmployee(email,employeeId){const normalized=normalize(email);return validEmail(normalized)&&!accounts.some(item=>item.role!=='owner'&&item.email===normalized&&item.subjectId!==employeeId)}

// Owner provisioning is an administrative operation, never public registration.
export async function createOwnerAccount({email,password}){
  if(!validEmail(email)||!validPassword(password)||accounts.some(a=>a.role==='owner'&&a.email===normalize(email)))throw new Error('invalid_account');
  const account={id:randomBytes(16).toString('hex'),email:normalize(email),passwordHash:hash(password),role:'owner',subjectId:'owner-'+randomBytes(8).toString('hex'),mustChangePassword:true};
  accounts.push(account);
  try{await save()}catch(error){accounts=accounts.filter(item=>item!==account);throw error}
  return {id:account.id,email:account.email};
}
export async function updateOwnerPassword(subjectId,currentPassword,password){
  const account=accounts.find(a=>a.role==='owner'&&a.subjectId===subjectId);
  if(!account||typeof currentPassword!=='string'||!verify(currentPassword,account.passwordHash))throw Object.assign(new Error('Текущий пароль неверен'),{status:400});
  if(!validPassword(password)||password===currentPassword)throw Object.assign(new Error('Новый пароль должен отличаться и содержать от 8 до 200 символов'),{status:400});
  const previous=account.passwordHash;account.passwordHash=hash(password);account.mustChangePassword=false;
  try{await save();}catch(e){account.passwordHash=previous;throw e;}
  revokeSubjectSessions('owner',subjectId);
}
export function isOwnerOnlyEmail(email){return accounts.some(a=>a.role==='owner'&&a.email===normalize(email))&&!accounts.some(a=>a.role!=='owner'&&(a.email===normalize(email)||a.username===normalize(email)));}
export function loginOwner(email,password){const account=accounts.find(a=>a.role==='owner'&&a.email===normalize(email));return account&&typeof password==='string'&&verify(password,account.passwordHash)?account:null;}

// Resolve the account on the server and keep only a salted hash while Telegram confirms.
export function preparePasswordChange(user,password){
  const matches=accounts.filter(a=>a.role===user.role&&a.subjectId===user.subjectId&&(!user.accountId||a.id===user.accountId)&&!a.disabled&&!a.deleted);
  if(matches.length!==1||!validPassword(password))throw new Error('Проверьте аккаунт и пароль (от 8 до 200 символов).');
  const account=matches[0],previous=account.passwordHash;
  if(verify(password,previous))throw new Error('Укажите пароль, который отличается от текущего.');
  return preparedPassword(account,user,previous,hash(password));
}
function preparedPassword(account,user,previous,next){
  return {
    privateChat:account.passwordChatId||'',
    checkCurrent:value=>typeof value==='string'&&value.length<=200&&verify(value,previous),
    async commit(chatId,keepToken){
      if(!accounts.includes(account)||account.disabled||account.deleted||account.passwordHash!==previous)throw new Error('Аккаунт изменился. Создайте новый запрос.');
      const oldChat=account.passwordChatId;
      account.passwordHash=next;
      if(chatId)account.passwordChatId=chatId;
      try{revokeOtherSubjectSessions(user.role,user.subjectId,keepToken,user.recoveryAccountId);await save();}
      catch(error){account.passwordHash=previous;account.passwordChatId=oldChat;throw error;}
    }
  };
}

export function prepareRecovery(login,password,route){
  const next=hash(password),key=normalize(login);
  const account=accounts.find(a=>!a.deleted&&!a.disabled&&
    (route==='harry'?a.role==='clinic':['worker','technician'].includes(a.role))&&(a.email===key||a.username===key));
  if(!account)return null;
  return {role:account.role,subjectId:account.subjectId,login:account.email||account.username,
    ...preparedPassword(account,{role:account.role,subjectId:account.subjectId,recoveryAccountId:account.id},account.passwordHash,next)};
}
