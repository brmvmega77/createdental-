import {withCadLoading} from './cad-loading.js';
import {saveOrderFeedback} from './order-assistant-feedback.js';
import {interpretOrder} from './order-assistant.js';
import {handleDictation} from './speech/dictation.mjs';
import {createPasswordConfirmations,passwordError,recoveryLimit} from './password-confirmation.js';
import {felixPasswordMessage,felixPasswordDecision} from './password-telegram.js';
import {preparePasswordChange,prepareRecovery} from './auth-data.js';
import {publicTask,withTaskNotifications} from './task-notifications.js';
import {cadNotifications} from './cad-notifications.js';
import {isPreprodNotificationEmployee,preprodNotifications} from './preprod-notifications.js';
import {cadFileRemovalReason,cadFileRemovalOverrides} from './cad-file-removal.js';
import {orderAssignmentUpdate,skipAssignmentStages,groupCadAssignmentChanges} from './order-assignment.js';
import {createStaffChatStore} from './staff-chat-store.js';
import {createStaffChatPush,isStaffPushToken} from './staff-chat-push.js';
import {sessionForKey,sessionKey} from './auth-data.js';
import {clinicDeliverySettings,withUrgencyPrice} from './urgent-work.js';
import {createMillingHandoff} from './milling-handoff.js';
import {millingMailPreview,confirmedMillingMail} from './milling-mail.js';
import {sentMailMessage,createSentMailArchive,runSentMailbox} from './sent-mail.js';
import {orderDiskFolderPath} from './order-disk-path.js';
import {availablePromoRule,promoRulesWithClients,normalizePromoCode,priceNewClinicOrder} from './promo-codes.js';
import {projectLabSnapshot,isLabGroup,isLabWork,relatedFileOrderIds,stripLabProjection,afterProductionStep,reconcileLabOrders,isAwaitingConfirmation,productionReadyForDelivery} from './lab-orders.js';
import {requiresDoctorCadApproval,supportsCadReview,routeForOrder,cadReadyForProduction} from './production-routes.js';
import {samePortalValue} from './collection-concurrency.js';
import {clientRequestConflict,hasServiceChanges,reviseOrderVariants,reviseOrderServices,reconcilePayment} from './order-revision.js';
import {chiefWorkbenches} from './production-routes.js';
import {assignmentChange,cadDecisionChange,workerTransitionAllowed,employeeFlowRole} from './flow-rules.js';
import {handleChiefLeads,initializeChiefLeads} from './chief-leads.js';
import {handlePayroll} from './payroll-api.js';
import {deliveryStage,deliveryTrips} from './delivery-expenses.js';
import {financeLedger,handleChiefAccounting,handleChiefFinance,handleOwner} from './owner-api.js';
import {camCanAccept,camCanSubmitQuality,camCanSendMilling,camCanCompleteMilling,camAfterMilling} from './cam-workflow.js';
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {gzip} from 'node:zlib';
import { timingSafeEqual,randomBytes,createHash } from 'node:crypto';
import {createDataBackup} from './backup-data.js';
import {onCommittedNotices,onCommittedOrders,removePortalOrder,pendingClinicShipments,portalSnapshot,portalSnapshotFor,portalSnapshotForDatabase,replacePortalCollection,recordPortalEvent,portalClient,portalEmployee,portalPricingForClinic} from './portal-data.js';
import {chiefMessageRecipients,validEmail,validPassword,hasAccount,createAccount,upsertWorkerAccount,updateChiefAccount,chiefAccountProfile,workerAccountProfile,updateWorkerAccount,isOwnerOnlyEmail,login,issueSession,enterClinicCabinet,enterWorkerCabinet,leaveClinicCabinet,sessionFor,revokeSession,revokeSubjectSessions,emailAvailableForEmployee} from './auth-data.js';
import {createTelegramBridge} from './telegram-bot.js';
import {createEmployeeTelegramBridge} from './employee-telegram-bot.js';
import {createFinanceTelegramBridge} from './finance-telegram.js';
import {createDiskUpload,diskFolderFiles,diskMetadata,diskDownloadUrl,deleteDiskResource,ensureDiskFolder,moveDiskResource,copyDiskResource,publishDiskResource,unpublishDiskResource} from './yandex-disk-storage.js';
import {implantSystems,isProstheticVariant,requiresRestorationShade,normalizeOrderShade,restorationShadeError,restorationToothConflict,restorationMaterialError,workCatalog,camMethodForOrder,rubles,orderDeadlineError,earliestDueDateForOrder,isWorkingDay,isoDateLocal,isValidIsoDate,estimateWork,resolveWorkSelection,prostheticSelectionError,isSiliconeKeySelection,siliconeKeySelectionError,siliconeKeyJaws} from './work-catalog.js';
import {validNewOrderId,laboratoryDate,orderWorkLabel,displayOrderId} from './order-list-utils.js';

await initializeChiefLeads();

const root = process.cwd();
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';
const supportToken = process.env.SUPPORT_TOKEN || (process.env.SUPPORT_TOKEN_FILE ? fs.readFileSync(process.env.SUPPORT_TOKEN_FILE, 'utf8').trim() : '');
const loginFailureBuckets=new Map();
const loginFailureWindowMs=15*60*1000;
const loginFailureLimit=10;
const loginFailureFile=process.env.LOGIN_RATE_LIMIT_FILE||path.join(process.env.DATA_DIR||path.join(root,'.data'),'login-rate-limit.json');
let loginFailurePersistQueue=Promise.resolve();
function loginRateFingerprint(value){return createHash('sha256').update(`create-dental-login:${value}`).digest('hex')}
function loginRateKeys(req,email){
  const address=String(req.socket?.remoteAddress||'unknown').slice(0,100);
  const identity=String(email||'').trim().toLowerCase().slice(0,200);
  return [`ip:${loginRateFingerprint(address)}`,`email:${loginRateFingerprint(identity)}`];
}
try{
  const stored=JSON.parse(fs.readFileSync(loginFailureFile,'utf8'));
  for(const [key,failures] of Object.entries(stored||{})){
    const valid=Array.isArray(failures)?failures.filter(item=>Number.isFinite(item)&&Date.now()-item<loginFailureWindowMs).slice(-loginFailureLimit):[];
    if(valid.length)loginFailureBuckets.set(key,{failures:valid});
  }
}catch(error){if(error.code!=='ENOENT')console.error('Login limiter state load failed:',error.message)}
function pruneLoginFailures(now=Date.now()){
  for(const [key,bucket] of loginFailureBuckets){
    bucket.failures=bucket.failures.filter(at=>now-at<loginFailureWindowMs);
    if(!bucket.failures.length)loginFailureBuckets.delete(key);
  }
}
function persistLoginFailures(){
  loginFailurePersistQueue=loginFailurePersistQueue.catch(()=>{}).then(async()=>{
    pruneLoginFailures();
    await fs.promises.mkdir(path.dirname(loginFailureFile),{recursive:true,mode:0o700});
    const snapshot=Object.fromEntries([...loginFailureBuckets].slice(-10000).map(([key,bucket])=>[key,bucket.failures]));
    const temporary=loginFailureFile+'.tmp';
    await fs.promises.writeFile(temporary,JSON.stringify(snapshot),{mode:0o600});
    await fs.promises.rename(temporary,loginFailureFile);
  });
  return loginFailurePersistQueue;
}
function scheduleLoginFailurePersist(){void persistLoginFailures().catch(error=>console.error('Login limiter state save failed:',error.message))}
function loginIsBlocked(req,email){
  const now=Date.now();pruneLoginFailures(now);
  return loginRateKeys(req,email).some(key=>(loginFailureBuckets.get(key)?.failures.length||0)>=loginFailureLimit);
}
function noteLoginFailure(req,email){
  const now=Date.now();pruneLoginFailures(now);
  for(const key of loginRateKeys(req,email)){
    const bucket=loginFailureBuckets.get(key)||{failures:[]};
    bucket.failures.push(now);loginFailureBuckets.set(key,bucket);
  }
  scheduleLoginFailurePersist();
}
function clearLoginFailures(req,email){for(const key of loginRateKeys(req,email))loginFailureBuckets.delete(key);scheduleLoginFailurePersist()}
// Lightweight in-process latency telemetry. It keeps a bounded rolling window
// so p95 can be inspected without adding a metrics dependency to the request path.
const apiMetricSamples=new Map();
const apiMetricWindow=2000;
const apiMetricsFile=process.env.API_METRICS_FILE||path.join(process.env.DATA_DIR||path.join(root,'.data'),'api-metrics.json');
let apiMetricsPersistTimer=null;
let apiMetricsPersistQueue=Promise.resolve();
try{
  const stored=JSON.parse(fs.readFileSync(apiMetricsFile,'utf8'));
  for(const [key,samples] of Object.entries(stored||{})){
    if(!Array.isArray(samples))continue;
    const valid=samples.filter(item=>item&&Number.isFinite(item.duration)&&Number.isFinite(item.status)).slice(-apiMetricWindow);
    if(valid.length)apiMetricSamples.set(key,valid);
  }
}catch(error){if(error.code!=='ENOENT')console.error('API metrics load failed:',error.message)}
function persistApiMetrics(){
  const snapshot=Object.fromEntries(apiMetricSamples);
  apiMetricsPersistQueue=apiMetricsPersistQueue.catch(()=>{}).then(async()=>{
    await fs.promises.mkdir(path.dirname(apiMetricsFile),{recursive:true,mode:0o700});
    const temporary=apiMetricsFile+'.tmp';
    await fs.promises.writeFile(temporary,JSON.stringify(snapshot),{mode:0o600});
    await fs.promises.rename(temporary,apiMetricsFile);
  });
  return apiMetricsPersistQueue;
}
function scheduleApiMetricsPersist(){
  if(apiMetricsPersistTimer)return;
  apiMetricsPersistTimer=setTimeout(()=>{apiMetricsPersistTimer=null;void persistApiMetrics().catch(error=>console.error('API metrics save failed:',error.message))},5000);
  apiMetricsPersistTimer.unref?.();
}
function recordApiMetric(key,duration,status){
  const list=apiMetricSamples.get(key)||[];
  list.push({duration,status,at:Date.now()});
  if(list.length>apiMetricWindow)list.splice(0,list.length-apiMetricWindow);
  apiMetricSamples.set(key,list);
  scheduleApiMetricsPersist();
}
async function flushApiMetricsOnShutdown(){
  try{await persistApiMetrics()}catch(error){console.error('API metrics shutdown save failed:',error.message)}
  process.exit(0);
}
process.once('SIGTERM',flushApiMetricsOnShutdown);
process.once('SIGINT',flushApiMetricsOnShutdown);
function percentile(values,ratio){
  if(!values.length)return 0;
  const sorted=[...values].sort((a,b)=>a-b),index=Math.min(sorted.length-1,Math.ceil(sorted.length*ratio)-1);
  return Math.round(sorted[index]*100)/100;
}
function apiMetricsSnapshot(){
  const endpoints={};
  for(const [key,samples] of apiMetricSamples){
    const durations=samples.map(item=>item.duration),errors=samples.filter(item=>item.status>=500).length;
    endpoints[key]={count:samples.length,p50:percentile(durations,.5),p95:percentile(durations,.95),max:Math.round(Math.max(...durations)*100)/100,errors};
  }
  return {window:apiMetricWindow,uptime:Math.round(process.uptime()),endpoints};
}
const chatFile = process.env.CHAT_DATA_FILE || path.join(root, '.data', 'chat.json');
const clinicMessagesFile=process.env.CLINIC_MESSAGES_FILE||path.join(root,'.data','clinic-messages.json');
const clinicMessageUploadDir=process.env.CLINIC_MESSAGE_UPLOAD_DIR||path.join(root,'.data','clinic-message-files');
const clinicMessageUploadMetaFile=process.env.CLINIC_MESSAGE_UPLOAD_META_FILE||path.join(root,'.data','clinic-message-files.json');
const uploadDir=process.env.ORDER_UPLOAD_DIR||path.join(root,'.data','order-files');
const uploadMetaFile=process.env.ORDER_UPLOAD_META_FILE||path.join(root,'.data','order-files.json');
const notificationReadFile=process.env.NOTIFICATION_READ_FILE||path.join(root,'.data','notification-read.json');
const integrationSecretFiles={
  telegramBotToken:process.env.TELEGRAM_BOT_TOKEN_FILE||path.join(root,'.data','telegram-bot-token'),
  employeeTelegramBotToken:process.env.EMPLOYEE_TELEGRAM_BOT_TOKEN_FILE||path.join(root,'.data','employee-telegram-bot-token'),
  speechKitKey:process.env.YANDEX_SPEECHKIT_API_KEY_FILE||path.join(root,'.data','yandex-speechkit-api-key'),
  yandexGptKey:process.env.YANDEX_GPT_API_KEY_FILE||path.join(root,'.data','yandex-gpt-api-key'),
  folderId:process.env.YANDEX_FOLDER_ID_FILE||path.join(root,'.data','yandex-folder-id'),
  yandexDiskToken:process.env.YANDEX_DISK_TOKEN_FILE||path.join(root,'.data','yandex-disk-token')
};
const tlsKeyFile=process.env.TLS_KEY_FILE||'';
const tlsCertFile=process.env.TLS_CERT_FILE||'';
const httpsRedirect=process.env.HTTPS_REDIRECT==='1';
const publicFiles = new Set(['/order-price-display.js','/urgent-work.js','/promo-clinic-ui.js','/promo-codes.js','/lab-orders.js','/flow-rules.js','/collection-concurrency.js','/clinic-doctors.js','/order-revision.js','/payroll.js','/payroll-ui.js','/owner.js','/owner.css','/','/index.html','/index-boot.js','/app.js','/work-catalog.js','/money.js','/technician.js','/production-stages.js','/production-routes.js','/tasks.js','/cam-workflow.js','/company-pulse.js','/order-list-utils.js','/worker.js','/seed-orders.js','/portal-client.js','/routes.js','/location-assist.js','/notification-center.js','/theme.js','/order-print.js','/price-print.js','/styles.css','/orders-overrides.css','/public/assets/surgical-template-utils.js','/support.html','/support.js','/large-upload.html','/large-upload.js','/cad-preview.html','/cad-preview-boot.js','/yandex_a7db0249ed96373e.html','/landing.html','/landing.css','/landing-boot.js','/landing.js']);
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon'};
const sharedAttachmentTypes={
  '.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.pdf':'application/pdf','.stl':'model/stl','.ply':'application/octet-stream',
  '.constructioninfo':'application/octet-stream','.dentalcad':'application/octet-stream','.3fr':'application/octet-stream','.arq':'application/octet-stream','.arw':'application/octet-stream','.bay':'application/octet-stream','.bmq':'application/octet-stream','.cap':'application/octet-stream','.cr2':'application/octet-stream','.cr3':'application/octet-stream','.crw':'application/octet-stream','.cs1':'application/octet-stream','.dc2':'application/octet-stream','.dcr':'application/octet-stream','.dcs':'application/octet-stream','.dng':'application/octet-stream','.drf':'application/octet-stream','.dsc':'application/octet-stream','.dxo':'application/octet-stream','.eip':'application/octet-stream','.erf':'application/octet-stream','.fff':'application/octet-stream','.gpr':'application/octet-stream','.hdr':'application/octet-stream','.ia':'application/octet-stream','.iiq':'application/octet-stream','.k25':'application/octet-stream','.kc2':'application/octet-stream','.kdc':'application/octet-stream','.lfp':'application/octet-stream','.lfr':'application/octet-stream','.mdc':'application/octet-stream','.mef':'application/octet-stream','.mfw':'application/octet-stream','.mos':'application/octet-stream','.mrw':'application/octet-stream','.nef':'application/octet-stream','.nrw':'application/octet-stream','.orf':'application/octet-stream','.ori':'application/octet-stream','.pef':'application/octet-stream','.ptx':'application/octet-stream','.pxn':'application/octet-stream','.qtk':'application/octet-stream','.raf':'application/octet-stream','.raw':'application/octet-stream','.rdc':'application/octet-stream','.rw2':'application/octet-stream','.rwl':'application/octet-stream','.rwz':'application/octet-stream','.sr2':'application/octet-stream','.srf':'application/octet-stream','.srw':'application/octet-stream','.sti':'application/octet-stream','.tif':'application/octet-stream','.tiff':'application/octet-stream','.x3f':'application/octet-stream','.cip':'application/octet-stream','.crn':'application/octet-stream',
  '.zip':'application/zip','.rar':'application/vnd.rar','.7z':'application/x-7z-compressed','.doc':'application/msword','.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls':'application/vnd.ms-excel','.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','.txt':'text/plain','.rtf':'application/rtf','.html':'text/html'
};
const rawPhotoExtensions=['.3fr','.arq','.arw','.bay','.bmq','.cap','.cr2','.cr3','.crw','.cs1','.dc2','.dcr','.dcs','.dng','.drf','.dsc','.dxo','.eip','.erf','.fff','.gpr','.hdr','.ia','.iiq','.k25','.kc2','.kdc','.lfp','.lfr','.mdc','.mef','.mfw','.mos','.mrw','.nef','.nrw','.orf','.ori','.pef','.ptx','.pxn','.qtk','.raf','.raw','.rdc','.rw2','.rwl','.rwz','.sr2','.srf','.srw','.sti','.tif','.tiff','.x3f','.cip','.crn'];
const maximumAttachmentSize=200*1024*1024;
const maximumLargeUploadFiles=10;
const uploadSessionLifetime=2*60*60*1000;
const diskUploadSessions=new Map();
const clinicDraftUploadLifetime=24*60*60*1000;
const clinicDraftUploads=new Map();
const clinicDraftBusy=new Set();
const clinicDraftMetaKey='@clinicWebDrafts';
const largeUploadLinks=new Map();
const largeUploadLinksFile=process.env.LARGE_UPLOAD_LINKS_FILE||path.join(process.env.DATA_DIR||path.join(root,'.data'),'large-upload-links.json');
try{const saved=JSON.parse(fs.readFileSync(largeUploadLinksFile,'utf8'));for(const [key,item] of Object.entries(saved||{}))if(item&&item.expiresAt>Date.now())largeUploadLinks.set(key,item)}catch(error){if(error.code!=='ENOENT')console.error('Large upload link state load failed:',error.message)}
let largeUploadLinksQueue=Promise.resolve();
async function persistLargeUploadLinks(){
  largeUploadLinksQueue=largeUploadLinksQueue.catch(()=>{}).then(async()=>{await fs.promises.mkdir(path.dirname(largeUploadLinksFile),{recursive:true,mode:0o700});await fs.promises.writeFile(largeUploadLinksFile+'.tmp',JSON.stringify(Object.fromEntries(largeUploadLinks)),{mode:0o600});await fs.promises.rename(largeUploadLinksFile+'.tmp',largeUploadLinksFile)});
  await largeUploadLinksQueue;
}
const publicOrderFolderLinks=new Map();
const cadPreviewLinks=new Map();
const cadPreviewLinkLifetime=7*24*60*60*1000;
const orderFileMigrationJobs=new Map();
const cadHtmlCache=new Map();
const cadHtmlInflight=new Map();
let cadHtmlCacheBytes=0;
const cadHtmlCacheLimit=24*1024*1024;
// Intake confirms the due date already recorded for this order.
function orderDeadlineValidation(order){return orderDeadlineError(order,order.date,{unrestricted:true})}
function orderCatalogIsValid(order){
  const variants=Array.isArray(order?.variants)&&order.variants.length?order.variants:[{work:order?.work,workOption:order?.material}];
  return variants.length>0&&variants.every(variant=>Boolean(resolveWorkSelection(variant?.workId||variant?.work,variant?.serviceId||variant?.workOption).option));
}

function rememberCadHtml(id,html){
  const size=Buffer.byteLength(html,'utf8');
  if(size>cadHtmlCacheLimit)return;
  if(cadHtmlCache.has(id))cadHtmlCacheBytes-=cadHtmlCache.get(id).size;
  cadHtmlCache.set(id,{html,size,usedAt:Date.now()});cadHtmlCacheBytes+=size;
  while(cadHtmlCacheBytes>cadHtmlCacheLimit){
    const oldest=[...cadHtmlCache.entries()].sort((a,b)=>a[1].usedAt-b[1].usedAt)[0];
    if(!oldest)break;
    cadHtmlCacheBytes-=oldest[1].size;cadHtmlCache.delete(oldest[0]);
  }
}
async function readCadHtml(record){
  const key=String(record.file.id),cached=cadHtmlCache.get(key);
  if(cached){cached.usedAt=Date.now();return cached.html}
  if(cadHtmlInflight.has(key))return cadHtmlInflight.get(key);
  const promise=(async()=>{
    let html='';
    if(record.file.storage==='yandex-disk'){
      const href=await signedDiskRecordUrl(record.file),remote=await fetch(href,{signal:AbortSignal.timeout(120000)});
      if(!remote.ok)throw new Error('download_failed');
      html=await remote.text();
    }else html=await fs.promises.readFile(path.join(uploadDir,record.file.id),'utf8');
    rememberCadHtml(key,html);return html;
  })();
  cadHtmlInflight.set(key,promise);
  try{return await promise}finally{cadHtmlInflight.delete(key)}
}
function validAttachmentSignature(ext,data){
  if(!Buffer.isBuffer(data)||!data.length)return false;
  const ascii=data.subarray(0,16).toString('ascii'),hex=data.subarray(0,12).toString('hex');
  if(['.jpg','.jpeg'].includes(ext))return hex.startsWith('ffd8ff');
  if(ext==='.png')return hex.startsWith('89504e470d0a1a0a');
  if(ext==='.webp')return ascii.startsWith('RIFF')&&data.subarray(8,12).toString('ascii')==='WEBP';
  if(ext==='.pdf')return ascii.startsWith('%PDF-');
  if(ext==='.zip')return ascii.startsWith('PK');
  if(ext==='.docx')return ascii.startsWith('PK')&&data.includes(Buffer.from('[Content_Types].xml'))&&data.includes(Buffer.from('word/'));
  if(ext==='.xlsx')return ascii.startsWith('PK')&&data.includes(Buffer.from('[Content_Types].xml'))&&data.includes(Buffer.from('xl/'));
  if(ext==='.rar')return ascii.startsWith('Rar!');
  if(ext==='.7z')return hex.startsWith('377abcaf271c');
  if(['.doc','.xls'].includes(ext))return hex.startsWith('d0cf11e0a1b11ae1');
  if(ext==='.rtf')return ascii.startsWith('{\\rtf');
  if(ext==='.html'){
    if(data.subarray(0,8192).includes(0))return false;
    return /<(?:!doctype\s+html|html|head|body|script|canvas|div)\b/i.test(data.subarray(0,65536).toString('utf8'));
  }
  if(ext==='.ply')return ascii.toLowerCase().startsWith('ply');
  if(ext==='.txt')return !data.subarray(0,4096).includes(0);
  if(['.constructioninfo','.dentalcad',...rawPhotoExtensions].includes(ext))return true;
  if(ext==='.stl'){
    if(ascii.trimStart().toLowerCase().startsWith('solid'))return data.subarray(0,4096).toString('ascii').toLowerCase().includes('facet');
    if(data.length<84)return false;
    const triangles=data.readUInt32LE(80);
    return triangles<=10000000&&84+triangles*50===data.length;
  }
  return false;
}
const conversationIdPattern = /^[a-f0-9]{32}$/;
let chats = {};
let saveQueue = Promise.resolve();
let clinicChats={};
let clinicSaveQueue=Promise.resolve();
let clinicMessageFiles={};
let clinicMessageFilesQueue=Promise.resolve();
let orderFiles={};
let orderFilesQueue=Promise.resolve();
let notificationReads={};
let notificationReadQueue=Promise.resolve();
let telegramBridge=null;
const passwordRequests=createPasswordConfirmations();
const limitPasswordRecovery=recoveryLimit();
let employeeTelegramBridge=null;
let financeTelegramBridge=null;
try{orderFiles=JSON.parse(fs.readFileSync(uploadMetaFile,'utf8'));for(const item of orderFiles[clinicDraftMetaKey]||[])clinicDraftUploads.set(item.id,item);delete orderFiles[clinicDraftMetaKey];for(const [id,files] of Object.entries(orderFiles)){const removed=new Set((portalSnapshot().orderOverrides[id]?.removedCadFiles||[]).map(item=>item.fileId));orderFiles[id]=files.filter(file=>!removed.has(file.id));}}catch(error){if(error.code!=='ENOENT')throw error}
try{notificationReads=JSON.parse(fs.readFileSync(notificationReadFile,'utf8'))}catch(error){if(error.code!=='ENOENT')throw error}
const locationCache=new Map();
try{clinicChats=JSON.parse(fs.readFileSync(clinicMessagesFile,'utf8'))}catch(error){if(error.code!=='ENOENT')throw error}
try{clinicMessageFiles=JSON.parse(fs.readFileSync(clinicMessageUploadMetaFile,'utf8'))}catch(error){if(error.code!=='ENOENT')throw error}

try {
  chats = JSON.parse(fs.readFileSync(chatFile, 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

function json(res, status, data) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify(data));
}

function secureHeaders(req,res){
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data: https:; connect-src 'self' https:; frame-src 'self' blob: https:");
  if(req.socket.encrypted||req.headers['x-forwarded-proto']==='https')res.setHeader('Strict-Transport-Security','max-age=31536000; includeSubDomains');
}

function isOperator(req) {
  const incoming = req.headers['x-support-token'];
  if (!supportToken || typeof incoming !== 'string') return false;
  const left = Buffer.from(incoming);
  const right = Buffer.from(supportToken);
  return left.length === right.length && timingSafeEqual(left, right);
}

function session(req){
  const current=sessionFor(req.headers['x-portal-token']);
  if(!current)return null;
  if(current.role==='clinic'){
    const clinic=portalClient(current.subjectId);
    if(!clinic||current.chiefVisit&&clinic.approved===false)return null;
  }
  if(current.role==='worker'&&chiefWorkbenches.some(item=>item.id===current.subjectId)&&!current.chiefVisit)return null;
  if(current.role==='worker'&&portalEmployee(current.subjectId)?.status!=='active')return null;
  return current;
}
function canAccessOrder(user,order,snapshot=null){
  if(!user||!order)return false;
  if(user.role==='technician')return true;
  if(user.role==='clinic')return order.clinicId===user.subjectId;
  const employee=portalEmployee(user.subjectId),details=(snapshot||portalSnapshot()).orderOverrides[order.id]||{};
  return user.role==='worker'&&employee&&[details.assignee,details.cadOperator,details.preprodTechnician,details.technician,details.frameTechnician,details.category1Technician,details.painter,details.ceramicist].includes(employee.originalName);
}
function approvedWorkerCadFile(user,order,snapshot=portalSnapshot()){
 if(user?.role!=='worker'||!canAccessOrder(user,order,snapshot))return null;
 const review=snapshot.orderOverrides[order.id]?.cadReview;
 if(review?.status!=='approved'||!review.fileId)return null;
 const source=snapshot.orders.find(item=>item.id===(review.sharedFrom||order.id)),scopeId=order.parentOrderId||order.id;
 if(!source||(source.parentOrderId||source.id)!==scopeId)return null;
 const sourceReview=snapshot.orderOverrides[source.id]?.cadReview;
 if(sourceReview?.status!=='approved'||sourceReview.fileId!==review.fileId)return null;
 for(const orderId of new Set([source.id,scopeId])){
  const file=(orderFiles[orderId]||[]).find(file=>file.id===review.fileId&&file.purpose==='cad-review'&&path.extname(file.name).toLowerCase()==='.html');
  if(file)return {orderId,file};
 }
 return null;
}
function canAccessOrderFile(user,record,snapshot=portalSnapshot()){
 const order=snapshot.orders.find(item=>item.id===record.orderId);
 if(record.file.purpose==='quality-photo'){
  if(!canAccessOrder(user,order,snapshot))return false;
  if(user.role==='technician')return true;
  if(user.role!=='worker')return false;
  const includesPhoto=item=>item?.photos?.some(photo=>photo.id===record.file.id);
  return includesPhoto(snapshot.orderOverrides[record.orderId]?.qualityDecision)||snapshot.orderHistory.some(event=>event.orderId===record.orderId&&includesPhoto(event));
 }
 if(canAccessOrder(user,order,snapshot))return true;
 if(user?.role==='worker'&&snapshot.orders.some(work=>{const approved=approvedWorkerCadFile(user,work,snapshot);return approved?.orderId===record.orderId&&approved.file.id===record.file.id}))return true;
 return user.role==='worker'&&isLabGroup(order)&&snapshot.orders.some(work=>work.parentOrderId===order.id&&canAccessOrder(user,work,snapshot)&&(!['cad-review','result-photo'].includes(record.file.purpose)||snapshot.orderOverrides[work.id]?.cadReview?.fileId===record.file.id));
}
function actorName(user){
  if(user?.chiefVisit)return 'Главный техник';
  if(user?.role==='clinic')return portalClient(user.subjectId)?.name||user.displayName||'Клиника';
  if(user?.role==='worker')return portalEmployee(user.subjectId)?.name||user.displayName||'Техник';
  return user?.displayName||user?.email||'Главный техник';
}
function isCadOperatorEmployee(employee){
  return /cad\s*\/?\s*cam|cadcam|cad\s*оператор|моделировщик/i.test(String(employee?.specialty||''));
}
function cadProductionSiblings(order,snapshot=portalSnapshot()){
  const parentId=order?.parentOrderId||order?.id;
  if(!parentId)return [];
  return snapshot.orders.filter(item=>item.id!==order.id&&(item.parentOrderId===parentId||item.id===parentId));
}
function hasSiblingCad(order,snapshot=portalSnapshot()){
  return cadProductionSiblings(order,snapshot).some(item=>supportsCadReview(item)&&((snapshot.orderOverrides[item.id]?.cadReview?.fileId&&!snapshot.orderOverrides[item.id]?.cadReview?.sharedFrom)||(orderFiles[item.id]||[]).some(file=>file.purpose==='cad-review')));
}
function isPreprodEmployee(employee){return /гипсов|препрод|pre\s*prod|предпрод/i.test(String(employee?.specialty||''));}
function isPainterEmployee(employee){
  const value=String(employee?.specialty||'').trim();
  return /красильщик|керамист|эстетист/i.test(value);
}
function isCategory1Employee(employee){return /техник\s+первой\s+категории/i.test(String(employee?.specialty||''));}
const isCeramicistEmployee=isPainterEmployee;
function isFrameEmployee(employee){
  const value=String(employee?.specialty||'').trim();
  return !isCadOperatorEmployee(employee)&&!isPreprodEmployee(employee)&&(!value||/зубной\s+техник|каркасист|cam\s*оператор/i.test(value));
}
function publicUser(user){
  if(user?.role==='technician'&&user.subjectId==='chief')return {...user,...chiefAccountProfile()};
  if(user?.role==='worker'){
    const employee=portalEmployee(user.subjectId);
    return {...user,...workerAccountProfile(user.subjectId),displayName:employee?.name||workerAccountProfile(user.subjectId).displayName||'Техник',email:workerAccountProfile(user.subjectId).email||employee?.email||''};
  }
  return user;
}
function publicClinicOverride(detail={}){
  const {assignee,cadOperator,preprodTechnician,technician,frameTechnician,category1Technician,painter,ceramicist,frameTechnicianStatus,category1TechnicianStatus,painterStatus,ceramicistStatus,manufacturingStatus,milling,removedCadFiles,...visible}=detail||{};
  if(visible.qualityDecision?.photos){const {photos,...decision}=visible.qualityDecision;visible.qualityDecision=decision}
  return {...visible,assigned:Boolean(detail?.assigned||assignee&&assignee!=='Не назначен')};
}
function publicClinicHistoryEvent(event){
  if(event?.photos){const {photos,...visible}=event;return visible}
  if(event?.action!=='assignee_changed')return event;
  const {from,to,...visible}=event;
  return {...visible,assigned:Boolean(to&&to!=='Не назначен')};
}

function publicBaseUrl(){return String(process.env.PUBLIC_BASE_URL||'https://createdental.io').replace(/\/$/,'')}
function cadPreviewKey(token){return createHash('sha256').update(String(token)).digest('hex')}
function createCadPreviewLink(order){
  const orderId=String(order?.id||''),clinicId=String(order?.clinicId||''),fileId=String(order?.cadReview?.fileId||'');
  if(!orderId||!clinicId||!fileId)return '';
  const parentId=portalSnapshot().orders.find(item=>item.id===orderId)?.parentOrderId;
  const file=[...(orderFiles[orderId]||[]),...(parentId?orderFiles[parentId]||[]:[])].find(item=>item.id===fileId&&item.purpose==='cad-review'&&path.extname(item.name).toLowerCase()==='.html');
  if(!file)return '';
  const now=Date.now();
  for(const [key,item] of cadPreviewLinks)if(item.expiresAt<=now)cadPreviewLinks.delete(key);
  const token=randomBytes(32).toString('base64url');
  cadPreviewLinks.set(cadPreviewKey(token),{orderId,clinicId,fileId,createdAt:now,expiresAt:now+cadPreviewLinkLifetime});
  return `${publicBaseUrl()}/cad-preview.html?token=${encodeURIComponent(token)}`;
}
async function handleCadPreviewLink(req,res,url){
  const user=session(req);if(!user)return json(res,401,{error:'Войдите в кабинет'});
  if(req.method!=='GET')return json(res,405,{error:'Метод не поддерживается'});
  const orderId=url.pathname.match(/^\/api\/orders\/([A-Za-z0-9_-]{1,80})\/cad-preview-link$/)?.[1]||'',fileId=String(url.searchParams.get('fileId')||'');
  const snapshot=portalSnapshot(),order=snapshot.orders.find(item=>item.id===orderId);
  if(!order||!canAccessOrder(user,order))return json(res,404,{error:'Заказ не найден'});
  if(!fileId)return json(res,400,{error:'CAD-файл не указан'});
  const scopeId=order.parentOrderId||order.id;
  const candidates=snapshot.orders.filter(item=>item.id===scopeId||item.parentOrderId===scopeId);
  const target=candidates.find(item=>(orderFiles[item.id]||[]).some(file=>file.id===fileId&&file.purpose==='cad-review'&&path.extname(file.name).toLowerCase()==='.html'));
  if(!target)return json(res,404,{error:'CAD-файл недоступен'});
  const file=[...(orderFiles[target.id]||[]),...(target.parentOrderId?orderFiles[target.parentOrderId]||[]:[])].find(item=>item.id===fileId&&item.purpose==='cad-review'&&path.extname(item.name).toLowerCase()==='.html');
  if(!file||!canAccessOrderFile(user,{orderId:target.id,file},snapshot))return json(res,404,{error:'CAD-файл недоступен'});
  const urlValue=createCadPreviewLink({...target,cadReview:{fileId}});
  if(!urlValue)return json(res,404,{error:'CAD-файл недоступен'});
  return json(res,200,{url:urlValue,name:file.name});
}
async function handleCadPreview(req,res,url){
  const match=url.pathname.match(/^\/api\/cad-preview\/([A-Za-z0-9_-]{30,80})$/);
  if(!match)return json(res,404,{error:'Ссылка на CAD не найдена'});
  const token=match[1],link=cadPreviewLinks.get(cadPreviewKey(token))||telegramBridge?.resolveCadPreview(token);
  if(!link||link.expiresAt<=Date.now()){if(link)cadPreviewLinks.delete(cadPreviewKey(token));return json(res,410,{error:'Ссылка на CAD истекла'});}
  const snapshot=portalSnapshot(),order=snapshot.orders.find(item=>item.id===link.orderId&&item.clinicId===link.clinicId);
  const details=snapshot.orderOverrides[link.orderId]||{},file=[...(orderFiles[link.orderId]||[]),...(order?.parentOrderId?orderFiles[order.parentOrderId]||[]:[])].find(item=>item.id===link.fileId&&item.purpose==='cad-review'&&path.extname(item.name).toLowerCase()==='.html');
  if(!order||!file)return json(res,404,{error:'CAD-файл недоступен'});
  if(req.method!=='GET'&&req.method!=='HEAD')return json(res,405,{error:'Метод не поддерживается'});
  try{
    const source=await readCadHtml({file});
    const html=url.searchParams.get('clinicProgress')==='1'?withCadLoading(source):source;
    const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Content-Disposition':`inline; filename*=UTF-8''${encodeURIComponent(file.name)}`,'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors https://createdental.io https://www.createdental.io; form-action 'none'; script-src 'self' https://cdn.jsdelivr.net 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' blob:; frame-src 'none'; worker-src 'self' blob:"};
    res.removeHeader('X-Frame-Options');
    if(req.method==='HEAD')return res.writeHead(200,headers).end();
    res.writeHead(200,{...headers,'Content-Length':Buffer.byteLength(html,'utf8')});res.end(html);
  }catch(error){console.error('Public CAD preview load failed:',error.message);return json(res,504,{error:'Не удалось загрузить CAD. Откройте ссылку ещё раз.'})}
}

async function readBody(req,limit=8192) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > limit) throw new Error('too_large');
  }
  return JSON.parse(body || '{}');
}

function visibleTask(task,user){
  if(user.role==='worker')return task.personalRole!=='technician'&&task.assigneeId===user.subjectId;
  return user.role==='technician'&&(!task.personalRole||task.personalRole==='technician'&&task.assigneeId==='chief-self-'+user.subjectId);
}

function mayRemoveTask(task,user){
  if(!visibleTask(task,user))return false;
  if(task.personalRole)return task.personalRole===user.role;
  // Assignments predating author tracking belong to the original chief.
  return user.role==='technician'&&(task._notices?.author||'chief')===user.subjectId;
}
function taskView(task,user){
  const view=publicTask(task);
  if(user.role==='technician')view.canDelete=mayRemoveTask(task,user);
  return view;
}
async function handleTaskUpdate(req,res,user,snapshot){
  if(!['technician','worker'].includes(user.role))return json(res,403,{error:'Доступ запрещён'});
  let value;
  try{value=await readBody(req,500000)}catch{return json(res,400,{error:'Неверные данные задач'})}
  if(!Array.isArray(value)||value.some(task=>!task||typeof task!=='object'||Array.isArray(task)))return json(res,400,{error:'Неверные данные задач'});
  value=value.map(({canDelete,...task})=>publicTask(task));
  const previous=new Map(snapshot.tasks.map(task=>[task.id,publicTask(task)]));
  for(const task of value){
    if(!previous.has(task.id)){task.status='backlog';task.completedAt=''}
  }
  const pending=new Map(),claimed=new Set();
  for(const task of value){
    const old=previous.get(task.id);
    // Only the server can supply stored metadata, including on reassignment.
    if(!samePortalValue(task.attachments||[],old?.attachments||[]))return json(res,403,{error:'Список вложений изменился. Обновите задачи'});
    if(old?.attachments)task.attachments=old.attachments;else delete task.attachments;
    if(task.pendingFiles===undefined)continue;
    if(!Array.isArray(task.pendingFiles)||task.pendingFiles.length>20)return json(res,400,{error:'За раз можно добавить до 20 файлов'});
    for(const id of task.pendingFiles){
      const item=taskDraftFiles.get(id);
      if(!item?.ready||item.owner!==uploadOwner(user)||item.expires<Date.now()||claimed.has(id))return json(res,400,{error:'Проверьте вложения и загрузите их заново'});
      claimed.add(id);
      if(!pending.has(task.id))pending.set(task.id,[]);
      pending.get(task.id).push(item.file);
    }
    delete task.pendingFiles;
  }
  const changed=value.filter(task=>pending.has(task.id)||!samePortalValue(task,previous.get(task.id)));
  const stamp=new Date().toISOString();
  if(value.some(task=>task._delete)){
    const request=value[0],old=previous.get(request.id);
    if(user.role!=='worker'||value.length!==1||!old||!mayRemoveTask(old,user)||claimed.size||portalEmployee(user.subjectId)?.status!=='active'||portalEmployee(user.subjectId)?.deleted)
      return json(res,403,{error:'Удалить задачу может только её автор'});
    if((request._revision??0)!==(old._revision??0))return json(res,409,{error:'Задача изменилась. Обновите страницу.'});
    value=snapshot.tasks.filter(task=>task.id!==old.id);
  }else if(user.role==='worker'){
    if(changed.length!==1)return json(res,403,{error:'Можно изменить только одну свою задачу'});
    const task=changed[0],old=previous.get(task.id);
    const employee=portalEmployee(user.subjectId);
    if(!employee||employee.deleted||employee.status!=='active'||task.assigneeId!==user.subjectId||old&&!visibleTask(old,user))return json(res,403,{error:'Можно изменить только свою задачу'});
    if(!['backlog','in_progress','review','done'].includes(task.status))return json(res,400,{error:'Неверный статус задачи'});
    const statusFields={status:task.status,updatedAt:stamp,completedAt:task.status==='done'?(old?.completedAt||stamp):''};
    let updated;
    if(!old||old.personalRole==='worker'){
      if(task.personalRole!=='worker'||task.orderId)return json(res,403,{error:'Можно создать только личную задачу'});
      const {title,description='',priority,dueDate=''}=task;
      if(typeof title!=='string'||!title.trim()||typeof description!=='string'||typeof dueDate!=='string'||dueDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)||!Number.isFinite(Date.parse(dueDate))||new Date(dueDate).toISOString().slice(0,10)!==dueDate))return json(res,400,{error:'Проверьте заголовок и срок задачи'});
      updated={id:task.id,_revision:old?task._revision:0,personalRole:'worker',assigneeId:employee.id,assigneeName:employee.name,createdBy:old?.createdBy||employee.name,createdAt:old?.createdAt||stamp,title:title.trim(),description:description.trim(),priority,dueDate,...statusFields};
    }else{
      if(Object.keys({...old,...task}).some(key=>!['status','updatedAt','completedAt'].includes(key)&&!samePortalValue(old[key],task[key])))return json(res,403,{error:'У поручения можно менять только статус'});
      updated={...old,...statusFields};
    }
    value=old?snapshot.tasks.map(item=>item.id===old.id?updated:item):[updated,...snapshot.tasks];
  }else{
    const incoming=new Map(value.map(task=>[task.id,task]));
    const selfId='chief-self-'+user.subjectId;
    for(const old of snapshot.tasks){
      if(!visibleTask(old,user)||mayRemoveTask(old,user))continue;
      const item=incoming.get(old.id);
      if(!item||item.assigneeId===selfId)return json(res,403,{error:'Удалить задачу или сделать её личной может только автор'});
    }
    const activeEmployees=new Map(snapshot.employees.filter(employee=>employee.status==='active'&&!employee.deleted).map(employee=>[employee.id,employee]));
    if(changed.some(task=>{
      const old=previous.get(task.id);
      if(old&&!visibleTask(old,user))return true;
      if(task.assigneeId===selfId)return false;
      const employee=activeEmployees.get(task.assigneeId);
      return !employee||task.assigneeName!==employee.name;
    }))return json(res,403,{error:'Проверьте исполнителя задачи'});
    const changedIds=new Set(changed.map(task=>task.id));
    value=value.map(task=>{
      if(!changedIds.has(task.id))return previous.get(task.id);
      const old=previous.get(task.id);
      if(task.assigneeId===selfId){
        task.personalRole='technician';
        task.assigneeName='Себе';
      }else delete task.personalRole;
      return {...task,createdBy:old?.createdBy||actorName(user),createdAt:old?.createdAt||stamp,updatedAt:stamp,completedAt:task.status==='done'?(old?.completedAt||stamp):''};
    });
    // The chief sends a replacement list containing only tasks visible on their board.
    value.push(...snapshot.tasks.filter(task=>!visibleTask(task,user)));
  }
  for(const task of value){
    const old=previous.get(task.id);
    if(old?.attachments||pending.has(task.id))task.attachments=[...(old?.attachments||[]),...(pending.get(task.id)||[])];
  }
  for(const id of claimed)taskDraftFiles.get(id).expires=Date.now()+uploadSessionLifetime;
  try{
    await replacePortalCollection('tasks',value,{role:user.role,subjectId:user.subjectId,name:actorName(user)},{expectedVersion:req.headers['x-portal-version']===undefined?(snapshot.collectionVersions?.tasks||0):Number(req.headers['x-portal-version'])});
    for(const id of claimed)taskDraftFiles.delete(id);
    for(const task of value){
      const before=previous.get(task.id),employee=portalEmployee(task.assigneeId);
      if(!task.personalRole&&employee&&(task.assigneeId!==before?.assigneeId||task.status!==before?.status))void employeeTelegramBridge?.notifyTask?.(task,employee,before||{}).catch(error=>console.error('Employee Telegram task notification failed:',error.message));
    }
    return json(res,200,{ok:true,saved:portalSnapshotFor(user.role,user.subjectId).tasks.filter(task=>visibleTask(task,user)).map(task=>taskView(task,user)),collectionVersions:portalSnapshot().collectionVersions});
  }catch(error){if(error.message==='collection_conflict')return json(res,409,{error:'Задачи уже изменились. Обновите страницу.'});return json(res,error.message==='invalid_collection'?400:500,{error:error.message==='invalid_collection'?'Неверные данные задач':'Не удалось сохранить задачу'})}
}

const portalSectionAliases={
  orders:'orders',
  'order-overrides':'orderOverrides',orderOverrides:'orderOverrides',
  history:'orderHistory','order-history':'orderHistory',orderHistory:'orderHistory',
  requests:'clientRequests','client-requests':'clientRequests',clientRequests:'clientRequests',
  tasks:'tasks',clients:'clients',employees:'employees',
  catalog:'workCatalog','work-catalog':'workCatalog',workCatalog:'workCatalog',
  deliverySettings:'deliverySettings','delivery-settings':'deliverySettings',
  promoCodes:'promoCodes','promo-codes':'promoCodes'
};

const workerPriceFields=new Set(['sum','amount','price','unitPrice','servicesTotal','deliveryFee','paidAmount','paidAt','paymentStatus','paymentDueDate','prices','baseAmount','promoPrice']);
async function portalViewForUser(user,view=''){
  const snapshot=projectLabSnapshot(await portalSnapshotForDatabase(user.role,user.subjectId,view),user.role);
  snapshot.tasks=snapshot.tasks.filter(task=>visibleTask(task,user)).map(task=>taskView(task,user));
  if(user.role==='technician')snapshot.promoCodes=promoRulesWithClients(snapshot.promoCodes,snapshot.clients);
  if(user.role==='clinic'){
    snapshot.clients=snapshot.clients.filter(item=>item.id===user.subjectId).map(({shortName,...client})=>client);
    snapshot.orders=snapshot.orders.filter(item=>item.clinicId===user.subjectId);
    snapshot.employees=[];
    snapshot.deliverySettings=clinicDeliverySettings(snapshot.deliverySettings,user.subjectId);
    snapshot.orderOverrides=Object.fromEntries(Object.entries(snapshot.orderOverrides).filter(([id])=>snapshot.orders.some(order=>order.id===id)).map(([id,detail])=>{const visible=publicClinicOverride(detail);if(detail.qualityRequest?.kind==='cad')delete visible.cadReview;return [id,visible]}));
    snapshot.orderHistory=snapshot.orderHistory.filter(event=>event.clinicId===user.subjectId||snapshot.orders.some(order=>order.id===event.orderId)).map(publicClinicHistoryEvent);
    snapshot.clientRequests=snapshot.clientRequests.filter(item=>item.clinicId===user.subjectId);
    snapshot.tasks=[];
  }else if(user.role==='worker'){
    const employee=portalEmployee(user.subjectId);
    snapshot.orders=snapshot.orders.filter(item=>{
      const details=snapshot.orderOverrides[item.id]||{};
      return employee&&[details.assignee,details.cadOperator,details.preprodTechnician,details.technician,details.frameTechnician,details.category1Technician,details.painter,details.ceramicist].includes(employee.originalName);
    });
    for(const order of snapshot.orders){
      const clinic=portalClient(order.clinicId);
      if(clinic?.shortName)order.clinicShortName=clinic.shortName;
      if(clinic?.name)order.clinic=clinic.name;
    }
    snapshot.clients=[];
    snapshot.employees=employee?[employee]:[];
    snapshot.orderOverrides=Object.fromEntries(Object.entries(snapshot.orderOverrides).filter(([id])=>snapshot.orders.some(order=>order.id===id)));
    snapshot.orderHistory=snapshot.orderHistory.filter(event=>snapshot.orders.some(order=>order.id===event.orderId));
    snapshot.clientRequests=[];
    snapshot.tasks=snapshot.tasks.filter(task=>task.assigneeId===user.subjectId);
  }
  if(user.role==='worker'){
    const strip=value=>Array.isArray(value)?value.map(strip):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).filter(([key])=>!workerPriceFields.has(key)).map(([key,item])=>[key,strip(item)])):value;
    snapshot.orders=strip(snapshot.orders);snapshot.orderOverrides=strip(snapshot.orderOverrides);snapshot.orderHistory=strip(snapshot.orderHistory);snapshot.workCatalog=strip(snapshot.workCatalog);snapshot.deliverySettings={};snapshot.promoCodes=[];
  }
  snapshot.collectionVersions=portalSnapshot().collectionVersions||{};
  return snapshot;
}

function chiefOrderInput(draft,snapshot){
  const clinic=snapshot.clients.find(item=>item.id===draft?.clinicId&&!item.deleted&&item.approved!==false);
  if(!clinic)throw new Error('Выберите действующую клинику');
  if(!validNewOrderId(draft.id))throw new Error('Неверный номер заказа');
  if(!draft.patient?.trim()||!['digital','analog'].includes(draft.productionType))throw new Error('Укажите пациента и тип заказа');
  if(!Array.isArray(draft.variants)||!draft.variants.length||draft.variants.length>10)throw new Error('Добавьте от 1 до 10 услуг');
  const variants=draft.variants.map(line=>{
    if(!line||!Array.isArray(line.selectedTeeth)||!line.selectedTeeth.every(tooth=>Number.isInteger(tooth)&&tooth>=11&&tooth<=48&&tooth%10>=1&&tooth%10<=8))throw new Error('Проверьте выбранные зубы');
    if(line.units!=null&&(!Number.isSafeInteger(line.units)||line.units<1))throw new Error('Проверьте количество единиц');
    if(line.implantSystem&&(!isProstheticVariant({work:line.work,workOption:line.workOption})||!implantSystems.includes(line.implantSystem)))throw new Error('Выберите систему имплантатов из списка для позиции протетики');
    return {work:line.work,workOption:line.workOption,...(line.implantSystem?{implantSystem:line.implantSystem}:{}),toothMode:line.toothMode,selectedTeeth:line.selectedTeeth,bridgeRanges:line.bridgeRanges||[],
      ...(line.unitPrice!=null?{unitPrice:line.unitPrice}:{}),...(line.units!=null?{units:line.units}:{}),...(line.restorationMaterial?{restorationMaterial:line.restorationMaterial}:{})};
  });
  if(typeof draft.date!=='string')throw new Error('Укажите корректную дату срока');
  const now=new Date(),today=laboratoryDate(now);
  const orderDay=draft.orderDay===undefined?today:draft.orderDay;
  if(typeof orderDay!=='string'||!isValidIsoDate(orderDay))throw new Error('Укажите корректную дату создания заказа');
  // The form provides a calendar day. Noon keeps historical dates on the same day in Moscow and UTC.
  const createdAt=orderDay===today?now.toISOString():new Date(orderDay+'T12:00:00+03:00').toISOString();
  const rule=availablePromoRule(snapshot.promoCodes,clinic.promoCode,snapshot.orders);
  const selection=reviseOrderVariants({},variants,{deliverySettings:snapshot.deliverySettings,promoPrices:rule?.prices,allowUnitPriceEdits:true});
  return {...selection,promoCode:rule?.code||'',id:draft.id,patient:draft.patient.trim(),clinicId:clinic.id,clinic:clinic.name,doctorId:draft.doctorId||'',
    birth:draft.birth||'',date:draft.date,shade:draft.shade,comment:draft.comment||'',productionType:draft.productionType,
    status:'Новый',createdAt,image:'tooth.png'};
}

async function handlePortal(req,res,url){
  const user=session(req);
  if(!user)return json(res,401,{error:'Войдите в кабинет'});
  if(req.method==='GET'&&url.pathname==='/api/portal/task-avatars'){
    if(user.role!=='worker')return json(res,403,{error:'Доступ запрещён'});
    const chiefs=new Map(chiefMessageRecipients().map(person=>[person.id,person.avatar]));
    const avatars=new Map(),authors=[];
    for(const task of portalSnapshotFor('worker',user.subjectId).tasks){
      if(task.personalRole||!visibleTask(task,user))continue;
      const author=task._notices?.author||'chief',avatar=chiefs.get(author);
      if(!avatar)continue;
      avatars.set(author,avatar);
      authors.push([task.id,author]);
    }
    res.setHeader('Cache-Control','private, no-store');
    return json(res,200,{authors,avatars:Object.fromEntries(avatars)});
  }
  if(url.pathname==='/api/portal/clinic-pricing'){
    if(user.role!=='clinic')return json(res,403,{error:'Доступ запрещён'});
    if(req.method!=='GET')return json(res,405,{error:'Метод не поддерживается'});
    const pricing=portalPricingForClinic(user.subjectId);
    pricing.deliverySettings=clinicDeliverySettings(pricing.deliverySettings,user.subjectId);
    return json(res,200,pricing);
  }
  const snapshot=req.method==='GET'?await portalViewForUser(user,url.searchParams.get('view')||''):portalSnapshot();
  if(req.method==='PUT'&&url.pathname==='/api/portal/tasks')return handleTaskUpdate(req,res,user,snapshot);
  if(req.method==='GET'&&url.pathname==='/api/portal'){
    return json(res,200,{...snapshot,user:publicUser(user)});
  }
  const key=url.pathname.slice('/api/portal/'.length);
  if(req.method==='GET'){
    const section=portalSectionAliases[key];
    if(section==='promoCodes'&&user.role!=='technician')return json(res,403,{error:'Доступ запрещён'});
    if(section==='tasks')return json(res,200,{tasks:snapshot.tasks,taskVersion:snapshot.collectionVersions?.tasks||0,user:publicUser(user)});
    if(section)return json(res,200,{[section]:snapshot[section]??(section==='orderOverrides'?{}:[]),user:publicUser(user)});
  }
  const chiefCreate=req.method==='POST'&&key==='orders';
  if(chiefCreate&&user.role!=='technician')return json(res,403,{error:'Заказ может оформить главный техник'});
  if(chiefCreate||req.method==='PUT'&&['orders','orderOverrides','clients','employees','workCatalog','deliverySettings','promoCodes'].includes(key)){
    if(user.role==='worker'&&key!=='orderOverrides')return json(res,403,{error:'Доступ запрещён'});
    let value;
    try {value=await readBody(req,500000)} catch {return json(res,400,{error:'Неверные данные'})}
    const draftFilesByOrder=new Map();
    let orderClinicId=user.subjectId;
    if(chiefCreate){
      if(snapshot.orders.some(order=>order.id===value?.id))return json(res,409,{error:'Заказ с таким номером уже существует'});
      try{value=[chiefOrderInput(value,snapshot)]}catch(error){return json(res,400,{error:error.message})}
      orderClinicId=value[0].clinicId;
    }
    if(user.role==='clinic'||chiefCreate){
      if(key==='clients'){
        if(!Array.isArray(value)||value.length!==1||value[0].id!==user.subjectId)return json(res,403,{error:'Доступ запрещён'});
        // Profile preferences are descriptive only. Login and pricing remain separate.
        const preferences=['contactEmail','deliveryPreference','paymentTerms','accessManager','securityPhone','securityNotes'];
        for(const key of preferences){
          if(!Object.hasOwn(value[0],key))continue;
          const text=value[0][key];
          if(typeof text!=='string'||text.length>(key==='securityNotes'?2000:300)||/[<>]/.test(text)){
            return json(res,400,{error:'Проверьте длину и символы в данных клиники'});
          }
        }
        const allowed=new Set([...preferences,'name','country','inn','city','address','phone','email','contact','contactPosition','contactPhone','workHours','labNotes','logo','doctors','doctorsRevision','clinicHiddenDoctorIds','doctorCadApproval','cadApprovalMinUnits','promoCode','_revision']);
        const changes=Object.fromEntries(Object.entries(value[0]).filter(([key])=>allowed.has(key)));
        if(Object.hasOwn(changes,'promoCode')){
          const code=normalizePromoCode(changes.promoCode),previous=snapshot.clients.find(item=>item.id===user.subjectId);
          if(code&&code!==normalizePromoCode(previous?.promoCode)&&!snapshot.promoCodes?.some(rule=>rule.active!==false&&normalizePromoCode(rule.code)===code))return json(res,400,{error:'Промокод не найден или больше не действует'});
          changes.promoCode=code;
        }
        value=snapshot.clients.map(item=>item.id===user.subjectId?{...item,...changes,id:item.id,originalName:item.originalName,telegramCode:item.telegramCode}:item);
      }else if(key==='orders'){
        if(!Array.isArray(value))return json(res,400,{error:'Неверные данные'});
        const existing=new Set(snapshot.orders.map(item=>item.id));
        const additions=value.filter(item=>!existing.has(item.id));
        if(!additions.length||additions.length>20||(!chiefCreate&&value.length!==snapshot.orders.filter(item=>item.clinicId===user.subjectId&&!isLabWork(item)).length+additions.length)||additions.some(item=>item.clinicId!==orderClinicId||snapshot.orders.some(existingOrder=>existingOrder.id===item.id)))return json(res,403,{error:'Можно добавить до 20 своих заказов за один раз'});
        if(additions.some(order=>/^CD-[^-]+-/i.test(order.id)&&!validNewOrderId(order.id)))return json(res,400,{error:'Неверный номер заказа. Обновите страницу.'});
        if(additions.some(order=>!orderCatalogIsValid(order)))return json(res,400,{error:'Выберите услугу из актуального прайса'});
        for(const order of additions){
          const variants=order.variants?.length?order.variants:[{work:order.work,workOption:order.material}];
          const issue=restorationShadeError(variants,order.shade)||(!chiefCreate&&restorationToothConflict(variants))||restorationMaterialError(variants);
          if(issue)return json(res,400,{error:issue});
        }
        const prostheticIssue=additions.map(order=>prostheticSelectionError(order.variants?.length?order.variants:[{work:order.work,workOption:order.material,implantSystem:order.implantSystem,selectedTeeth:order.teeth||[]}],{requireTeeth:true,requireSystem:!chiefCreate,requireRestoration:true})).find(Boolean);
        if(prostheticIssue)return json(res,400,{error:prostheticIssue});
        const siliconeKeyIssue=additions.map(order=>siliconeKeySelectionError(order.variants?.length?order.variants:[{work:order.work,workOption:order.material,selectedTeeth:order.teeth||[]}])).find(Boolean);
        if(siliconeKeyIssue)return json(res,400,{error:siliconeKeyIssue});
        const invalidDeadline=additions.map(order=>orderDeadlineError(order,order.date,{unrestricted:chiefCreate||order.urgent===true,notBefore:chiefCreate?undefined:new Date()})).find(Boolean);
        if(invalidDeadline)return json(res,400,{error:invalidDeadline});
        if(chiefCreate){
          const order=additions[0],dueDay=order.date.replace(/^(\d{2})\.(\d{2})\.(\d{4})$/,'$3-$2-$1');
          if(dueDay<laboratoryDate(new Date(order.createdAt)))return json(res,400,{error:'Срок сдачи не может быть раньше даты создания заказа'});
        }
        // Keep the delivery rule authoritative on the server as well. The
        // clinic UI sends the service subtotal, but the API recomputes the
        // delivery amount before persisting a new order so stale clients
        // cannot save a mismatched total.
        const selectedDraftIds=new Set();
        for(const order of additions){
          if(order.draftUploadIds===undefined)continue;
          if(!Array.isArray(order.draftUploadIds))return json(res,400,{error:'Проверьте список файлов заказа'});
          for(const id of order.draftUploadIds){
            if(typeof id!=='string'||!isClinicDraftId(id)||selectedDraftIds.has(id))return json(res,400,{error:'Проверьте список файлов заказа'});
            selectedDraftIds.add(id);
          }
          if(order.draftUploadIds.length)draftFilesByOrder.set(order.id,order.draftUploadIds);
        }
        if(draftFilesByOrder.size){
          const folderIds=new Set(snapshot.orders.filter(order=>!isLabWork(order)).map(order=>displayOrderId(order.id).toUpperCase()));
          for(const order of additions){
            const folderId=displayOrderId(order.id).toUpperCase();
            if(!/^CD-[A-Z0-9_-]{1,76}$/.test(order.id)||!folderId||folderIds.has(folderId))return json(res,409,{error:'Номер заказа уже используется или неверен. Обновите форму заказа.'});
            folderIds.add(folderId);
          }
        }
        const normalizedAdditions=additions.map(raw=>{
          const order=stripLabProjection(raw);order.shade=normalizeOrderShade(order.variants?.length?order.variants:[{work:order.work,workOption:order.material}],order.shade);delete order.draftUploadIds;delete order.deadlineOverride;delete order.urgency;if(order.urgent===true){order.status='Новый';delete order.stage;delete order.acceptedAt;delete order.confirmedAt;delete order.urgencyDecision;}delete order.parentOrderId;delete order.labWorkIds;delete order.serviceKey;if(order.variants)order.variants=order.variants.map(v=>{const copy={...v};delete copy.labWorkId;return copy;});
          if(chiefCreate)order.deadlineOverride=true;
          const priced=chiefCreate?order:priceNewClinicOrder(order,snapshot.clients.find(clinic=>clinic.id===orderClinicId),snapshot.promoCodes,snapshot.deliverySettings);
          if(priced.variants.some(variant=>isSiliconeKeySelection(variant.work,variant.workOption))){
            priced.variants=priced.variants.map(variant=>isSiliconeKeySelection(variant.work,variant.workOption)?{...variant,units:siliconeKeyJaws(variant).length,pricingUnit:'jaw',toothMode:'Челюсть',bridgeRanges:[]}:variant);
            priced.quantity=priced.variants.reduce((sum,variant)=>sum+estimateWork({work:variant.work,option:variant.workOption,teeth:variant.selectedTeeth||[],units:variant.units}).units,0);
            priced.teeth=[...new Set(priced.variants.flatMap(variant=>variant.selectedTeeth||[]))].sort((a,b)=>a-b);
            if(priced.variants.length===1)priced.toothMode='Челюсть';
          }
          return priced;
        });
        value=[...normalizedAdditions,...snapshot.orders];
      }else if(key==='orderOverrides'){
        if(user.chiefVisit)return json(res,403,{error:'Принять работу может только клиника'});
        if(!value||typeof value!=='object'||Array.isArray(value))return json(res,400,{error:'Неверные данные'});
        const clinicView=projectLabSnapshot(snapshot,'clinic');
        const changes=Object.entries(value).filter(([id,detail])=>!samePortalValue(detail,publicClinicOverride(clinicView.orderOverrides[id]||{})));
        if(changes.length!==1)return json(res,403,{error:'Можно изменить только один свой заказ'});
        const [id,next]=changes[0],order=snapshot.orders.find(item=>item.id===id&&item.clinicId===user.subjectId),old=snapshot.orderOverrides[id]||{};
        const visibleOld=publicClinicOverride(clinicView.orderOverrides[id]||old);
        const currentStage=old.stage||(['В пути к вам','В доставке'].includes(order?.status)?'В доставке':order?.status==='Принято'?'Принято доктором':order?.status);
        if(!order||isLabWork(order)||currentStage!=='В доставке'||next.stage!=='Принято доктором'||Object.keys({...visibleOld,...next}).some(field=>!['stage','doctorAcceptedAt'].includes(field)&&!samePortalValue(next[field],visibleOld[field])))return json(res,403,{error:'Неверный переход этапа'});
        value={...snapshot.orderOverrides,[id]:{...old,stage:'Принято доктором',doctorAcceptedAt:new Date().toISOString()}};
      }else return json(res,403,{error:'Доступ запрещён'});
    }else if(user.role==='worker'&&key==='orderOverrides'){
      // Hidden commercial fields remain server-owned during staff status updates.
      const restore=(next,old)=>{if(!next||typeof next!=='object'||Array.isArray(next))return next;const result={...next};for(const field of workerPriceFields){if(Object.hasOwn(old||{},field))result[field]=old[field];else delete result[field]}for(const field of Object.keys(result))if(!workerPriceFields.has(field)&&result[field]&&typeof result[field]==='object')result[field]=restore(result[field],old?.[field]);return result;};
      if(value&&typeof value==='object')value=Object.fromEntries(Object.entries(value).map(([id,detail])=>[id,restore(detail,snapshot.orderOverrides[id])]));
      if(key!=='orderOverrides'||!value||typeof value!=='object')return json(res,403,{error:'Доступ запрещён'});
      const employee=portalEmployee(user.subjectId);
      const changes=Object.entries(value).filter(([id,detail])=>!samePortalValue(detail,snapshot.orderOverrides[id]));
      const groupKeys=changes.map(([id])=>snapshot.orders.find(item=>item.id===id)?.parentOrderId);
      const cadGroup=employee&&isCadOperatorEmployee(employee)&&changes.length>1&&groupKeys[0]&&new Set(groupKeys).size===1;
      if(cadGroup){
        for(const [id,next] of changes){const old=snapshot.orderOverrides[id],order=snapshot.orders.find(item=>item.id===id);if(!workerTransitionAllowed(old,next,employee,order))return json(res,409,{error:'Этот переход недоступен. Примите свою работу перед отправкой на ОТК; решение ОТК принимает главный техник.'});}
        value={...snapshot.orderOverrides};for(const [id,next] of changes)value[id]=next;
      }else{
        if(changes.length!==1)return json(res,403,{error:'Можно изменить только один свой заказ'});
        const [id,next]=changes[0],old=snapshot.orderOverrides[id],order=snapshot.orders.find(item=>item.id===id);
        if(!workerTransitionAllowed(old,next,employee,order))return json(res,409,{error:'Этот переход недоступен. Примите свою работу перед отправкой на ОТК; решение ОТК принимает главный техник.'});
        value={...snapshot.orderOverrides,[id]:next};
      }
    }else if(user.role==='technician'&&key==='workCatalog'){
      if(!Array.isArray(value))return json(res,400,{error:'Неверный каталог'});
    }else if(user.role==='technician'&&key==='deliverySettings'){
      if(!value||typeof value!=='object'||Array.isArray(value))return json(res,400,{error:'Неверные условия доставки'});
      const freeThreshold=Number(value.freeThreshold),fee=Number(value.fee);
      if(!Number.isFinite(freeThreshold)||freeThreshold<0||freeThreshold>100000000||!Number.isFinite(fee)||fee<0||fee>100000000)return json(res,400,{error:'Порог и стоимость доставки должны быть корректными суммами'});
      value={...snapshot.deliverySettings,freeThreshold,fee,...(Object.hasOwn(value,'urgency')?{urgency:value.urgency}:{})};
    }else if(user.role==='technician'&&key==='promoCodes'){
      if(!Array.isArray(value))return json(res,400,{error:'Неверные промокоды'});
      value=value.map(item=>({...item,code:String(item.code||'').trim().toUpperCase()}));
    }else if(user.role==='technician'&&key==='orderOverrides'){
      if(!value||typeof value!=='object'||Array.isArray(value))return json(res,400,{error:'Неверные данные'});
      value={...Object.fromEntries(snapshot.orders.filter(isLabGroup).map(order=>[order.id,snapshot.orderOverrides[order.id]||{}])),...value};
      const ids=new Set([...Object.keys(snapshot.orderOverrides),...Object.keys(value)]);
      for(const order of snapshot.orders){const before=snapshot.orderOverrides[order.id]||{},after=value[order.id];if(!after)continue;
       const decision=after.qualityDecision;
       if(decision?.photos&&!samePortalValue(before.qualityDecision,decision)){
         if(before.stage!=='Контроль качества'||decision.result!=='rejected'||before.qualityRequest?.kind!==decision.kind||decision.requestedAt!==(before.qualityRequest?.requestedAt||''))return json(res,409,{error:'Решение ОТК уже изменилось. Обновите заказ'});
         if(!Array.isArray(decision.photos)||decision.photos.some(photo=>!(orderFiles[order.id]||[]).some(file=>file.purpose==='quality-photo'&&file.id===photo?.id&&file.name===photo?.name&&file.type===photo?.type)))return json(res,400,{error:'Фото ОТК не относится к этому заказу'});
       }
       if(isLabWork(order)&&after.stage!==before.stage&&['В доставке','Принято доктором'].includes(after.stage))return json(res,409,{error:'Доставка и приёмка выполняются только для всего главного заказа'});
       if(isLabGroup(order)&&after.groupDeliveryAt!==before.groupDeliveryAt)return json(res,409,{error:'Передайте весь заказ в доставку из главного заказа'});
      }
      const childConfirmation=[...ids].find(id=>snapshot.orders.some(order=>order.id===id&&isLabWork(order))&&isAwaitingConfirmation(snapshot.orderOverrides[id])&&value[id]?.stage==='Подготовка');
      if(childConfirmation)return json(res,409,{error:'Подтвердите главный заказ. Подзаказы подтверждаются вместе с ним.'});
      const cadConfirmed=detail=>detail?.cadReview?.status==='approved'||['Изготовление','Контроль качества','Работа принята','В доставке','Принято доктором'].includes(detail?.stage);
      const assignmentViolation=[...ids].find(id=>{
        const old=snapshot.orderOverrides[id]||{},next=value[id]||{};
        const oldStage=old.stage==='Черновик из Telegram'?'Ожидает распределения':old.stage;
        const technicianChanged=next.technician!==old.technician||next.preprodTechnician!==old.preprodTechnician||next.frameTechnician!==old.frameTechnician||next.category1Technician!==old.category1Technician||next.painter!==old.painter||next.ceramicist!==old.ceramicist;
        const cadChanged=next.cadOperator!==old.cadOperator;
        const order=snapshot.orders.find(item=>item.id===id),analog=order?.productionType==='analog';
        const firstAnalogAssigned=order&&routeForOrder(order).roles.includes('preprod')&&next.preprodTechnician&&['Подготовка','Препрод'].includes(oldStage);
        const category1Assigned=next.category1Technician&&oldStage==='Техник первой категории';
        const analogProductionAssigned=analog&&(next.frameTechnician||next.category1Technician||next.painter||next.ceramicist)&&['Изготовление','Техник первой категории','Контроль качества','Работа принята','В доставке','Принято доктором'].includes(oldStage);
        if(technicianChanged&&(next.technician||next.frameTechnician||next.category1Technician||next.painter||next.ceramicist||next.preprodTechnician)&&!cadConfirmed(next)&&!cadConfirmed(old)&&!firstAnalogAssigned&&!analogProductionAssigned&&!category1Assigned)return true;
        if(cadChanged&&next.cadOperator&&oldStage==='Ожидает распределения')return true;
        return false;
      });
      if(assignmentViolation)return json(res,409,{error:'Сначала подтвердите CAD врачом и переведите заказ на этап «Приём / Доставка». Каркасиста и красильщика можно назначить только после этого'});
      const finalQualityBypass=[...ids].find(id=>{
        const old=snapshot.orderOverrides[id]||{},next=value[id];
        const order=snapshot.orders.find(order=>order.id===id),child=isLabWork(order);
        if(!next||next.stage!==(child?'Работа принята':'В доставке')||old.stage===next.stage)return false;
        if(order&&!routeForOrder(order).flow.includes('quality')){
          const kind=old.qualityRequest?.kind,approvedAt=next[`${kind}QualityApprovedAt`];
          if(old.stage!=='Контроль качества'||!['cad','preprod','cam','category1','esthetic'].includes(kind)||!approvedAt||approvedAt===old[`${kind}QualityApprovedAt`])return true;
          const expected=afterProductionStep(order,kind,approvedAt);
          return next.stage!==expected.stage||Boolean(next.qualityRequest)||next.completedAt!==expected.completedAt;
        }
        return old.stage!=='Контроль качества'||old.qualityRequest?.kind!=='final'||!next.finalQualityApprovedAt||next.finalQualityApprovedAt===old.finalQualityApprovedAt;
      });
      if(finalQualityBypass)return json(res,409,{error:'Сначала отдельно подтвердите финальную ОТК. Приёмка работы эстетиста не переводит заказ на доставку.'});
      for(const id of ids){
        const before=snapshot.orderOverrides[id]||{},after=value[id],kind=before.qualityRequest?.kind,order=snapshot.orders.find(item=>item.id===id);
        if(!order||before.stage!=='Контроль качества'||!['preprod','cam','category1','esthetic'].includes(kind)||after?.qualityDecision?.result!=='approved'||after.qualityDecision.at===before.qualityDecision?.at)continue;
        const expected=afterProductionStep(order,kind,after.qualityDecision.at);
        if(after.stage!==expected.stage||(expected.stage==='Изготовление'&&after.manufacturingStatus!==expected.manufacturingStatus)||(after.qualityRequest?.kind||'')!==(expected.qualityRequest?.kind||''))return json(res,409,{error:'Следующий этап должен соответствовать маршруту услуги. Обновите страницу и повторите приёмку ОТК.'});
      }
      const acceptanceDeadlineViolation=[...ids].map(id=>{
        const old=snapshot.orderOverrides[id]||{},next=value[id]||{},order=snapshot.orders.find(item=>item.id===id),oldStage=old.stage||'Ожидает распределения';
        if(!order||!['Черновик из Telegram','Ожидает распределения','Ожидает подтверждения'].includes(oldStage)||next.stage!=='Подготовка')return '';
        return orderDeadlineValidation(order);
      }).find(Boolean);
      if(acceptanceDeadlineViolation)return json(res,409,{error:acceptanceDeadlineViolation});
      if([...ids].some(id=>snapshot.orderOverrides[id]?.stage==='Контроль качества'&&!snapshot.orderOverrides[id].qualityRequest?.kind&&value[id]&&(value[id].stage!=='Контроль качества'||value[id].qualityRequest?.kind)))return json(res,409,{error:'Этап ОТК не определён. Верните заказ на конкретный этап доработки.'});
      const cadQualityBypass=[...ids].find(id=>{
        const old=snapshot.orderOverrides[id]||{},next=value[id];
        if(old.stage!=='Контроль качества'||old.qualityRequest?.kind!=='cad'||!next||next.stage===old.stage)return false;
        const order=snapshot.orders.find(item=>item.id===id);
        const approved=requiresDoctorCadApproval({...order,...old})?next.stage==='Согласование CAD'&&!next.qualityRequest&&next.cadOperatorStatus==='Согласование с врачом':next.cadQualityApprovedAt&&next.cadOperatorStatus==='Передал дальше'&&next.stage===afterProductionStep(order,'cad',next.cadQualityApprovedAt).stage&&((next.qualityRequest?.kind||'')===(afterProductionStep(order,'cad',next.cadQualityApprovedAt).qualityRequest?.kind||''));
        const returned=next.stage==='Моделирование'&&!next.qualityRequest&&next.cadReview?.status==='returned';
        return !approved&&!returned;
      });
      if(cadQualityBypass)return json(res,409,{error:'Сначала проверьте CAD на ОТК, затем дождитесь решения врача.'});
      const forbidden=[...ids].find(id=>{
        const old=snapshot.orderOverrides[id]||{},next=value[id];
        const downstream=['Согласование CAD','Изготовление','Контроль качества','Работа принята','В доставке','Принято доктором'];
        return old.stage==='Моделирование'&&downstream.includes(next?.stage)||old.stage==='Согласование CAD'&&next?.stage!==old.stage;
      });
      if(forbidden)return json(res,409,{error:'CAD должен подтвердить или вернуть врач'});
      for(const id of ids){
        const old=snapshot.orderOverrides[id]||{},next=value[id];
        if(next?.milling?.completedAt&&!old.milling?.completedAt){
          return json(res,403,{error:'Завершение фрезеровки отмечает назначенный CAM-оператор в своём кабинете'});
        }
      }
      const normalizedOverrides={...value};
      try{for(const id of ids){if(value[id])normalizedOverrides[id]=assignmentChange(snapshot.orderOverrides[id]||{},value[id],snapshot.orders.find(order=>order.id===id));}}
      catch(error){return json(res,409,{error:error.message==='assignment_under_review'?'Во время проверки качества и согласования CAD исполнители не меняются. Сначала примите работу или верните её на доработку.':error.message==='assignment_stage_unavailable'?'Исполнитель назначается только на своём этапе производства.':error.message})}

      value=normalizedOverrides;
    }
    if(user.role==='technician'&&key==='clients'&&Array.isArray(value)){
      for(const client of value){
        if(!Object.hasOwn(client||{},'shortName'))continue;
        if(typeof client.shortName!=='string'||client.shortName.trim().length>40||/[<>]/.test(client.shortName))return json(res,400,{error:'Короткое название должно содержать до 40 символов без угловых скобок'});
        client.shortName=client.shortName.trim();
      }
      const invalidPromo=value.some(client=>{
        const previous=snapshot.clients.find(item=>item.id===client?.id),code=normalizePromoCode(Object.hasOwn(client||{},'promoCode')?client.promoCode:previous?.promoCode);
        return !client?.deleted&&code&&code!==normalizePromoCode(previous?.promoCode)&&!snapshot.promoCodes?.some(rule=>rule.active!==false&&normalizePromoCode(rule.code)===code);
      });
      if(invalidPromo)return json(res,400,{error:'Выберите действующий промокод из списка или «Без промокода»'});
      // Compact technician loads omit heavy logo data. Preserve an existing
      // logo when a quick edit is saved before the background refresh arrives.
      value=value.map(client=>{
        const previous=snapshot.clients.find(item=>item.id===client?.id);
        return client?{...client,promoCode:normalizePromoCode(Object.hasOwn(client,'promoCode')?client.promoCode:previous?.promoCode),...(previous?.logo&&!Object.hasOwn(client,'logo')?{logo:previous.logo}:{})}:client;
      });
    }
    if(key==='employees'&&Array.isArray(value)&&value.some(employee=>chiefWorkbenches.some(chief=>chief.id===employee?.id||chief.originalName===employee?.originalName||chief.originalName===employee?.name)))return json(res,400,{error:'Этот исполнитель зарезервирован для главного техника'});
    if(user.role==='technician'&&key==='employees'&&Array.isArray(value)&&value.some(employee=>employee.email&&!emailAvailableForEmployee(employee.email,employee.id)))return json(res,409,{error:'Email сотрудника уже используется другим входом'});
    if(!chiefCreate&&user.role==='technician'&&key==='orders'&&Array.isArray(value)){
      value=value.map(stripLabProjection);
      for(const parent of snapshot.orders.filter(isLabGroup))if(!value.some(order=>order.id===parent.id))value.push(parent);
      try{value=value.map(order=>{
        const before=snapshot.orders.find(item=>item.id===order.id);
        if(!before){
          if(/^CD-[^-]+-/i.test(order.id)&&!validNewOrderId(order.id))throw new Error('Неверный номер заказа');
          if(!order.date)return order;
          const issue=orderDeadlineError(order,order.date,{unrestricted:true});
          if(issue)throw new Error(issue);
          return {...order,deadlineOverride:true};
        }
        const promo=snapshot.promoCodes?.find(item=>item.active!==false&&item.code===before.promoCode);
        if(before.parentOrderId!==order.parentOrderId||before.serviceKey!==order.serviceKey||JSON.stringify(before.labWorkIds)!==JSON.stringify(order.labWorkIds))throw new Error('Связь производственной работы с заказом изменять нельзя');
        const updated=order.variants?reconcilePayment(before,{...order,...reviseOrderVariants(before,order.variants,{allowUnitPriceEdits:true,deliverySettings:isLabWork(before)?{freeThreshold:0,fee:0}:snapshot.deliverySettings,promoPrices:promo?.prices||{}})}):order;
        const serviceChanged=!samePortalValue(before.variants||[],updated.variants||[]);
        if(serviceChanged||updated.shade!==before.shade){
          const variants=updated.variants?.length?updated.variants:[{work:updated.work,workOption:updated.material}];
          const issue=restorationShadeError(variants,updated.shade);
          if(issue)throw new Error(issue);
          updated.shade=normalizeOrderShade(variants,updated.shade);
        }
        const manualDeadline=updated.date!==before.date||updated.deadlineOverride===true&&before.deadlineOverride!==true;
        if(manualDeadline||serviceChanged){
          const issue=orderDeadlineError(updated,updated.date,{unrestricted:true});
          if(issue)throw new Error(issue);
          updated.deadlineOverride=true;
        }
        return updated;
      });
        // A production work can be edited separately from its sibling key.
        // Validate the same merged commercial lines that persistence will use.
        const grouped=reconcileLabOrders({...snapshot,orders:value},snapshot,'orders');
        for(const order of grouped.orders.filter(item=>!isLabWork(item))){
          const before=snapshot.orders.find(item=>item.id===order.id);
          if(before&&samePortalValue(before.variants||[],order.variants||[])&&before.shade===order.shade)continue;
          const variants=order.variants?.length?order.variants:[{work:order.work,workOption:order.material,selectedTeeth:order.teeth||[]}];
          const issue=restorationShadeError(variants,order.shade)||prostheticSelectionError(variants,{requireRestoration:true})||siliconeKeySelectionError(variants);
          if(issue)throw new Error(issue);
        }
      }catch(error){return json(res,400,{error:error.message})}
    }
    const newOrders=key==='orders'&&Array.isArray(value)?value.filter(order=>!snapshot.orders.some(existing=>existing.id===order.id)):[];
    const draftIds=[...draftFilesByOrder.values()].flat();
    const stagedItems=[];
    const draftOrderFolders=new Map();
    let ordersCommitted=false,draftsLocked=false;
    try {
      if(draftIds.length){
        for(const [orderId,ids] of draftFilesByOrder)for(const id of ids){
          const item=clinicDraftUploads.get(id);
          if(!item||item.owner!==uploadOwner(user)||item.status!=='ready'||item.expiresAt<Date.now()||item.claim&&item.claim.orderId!==orderId||draftAlreadyAttached(item))return json(res,409,{error:'Файл черновика недоступен. Удалите его из списка и загрузите заново.'});
          if(clinicDraftBusy.has(id))return json(res,409,{error:'Файл уже обрабатывается. Повторите оформление через несколько секунд.'});
          stagedItems.push(item);
        }
        for(const item of stagedItems)clinicDraftBusy.add(item.id);
        draftsLocked=true;
        await stageClinicOrderFiles(newOrders,draftFilesByOrder,draftOrderFolders);
      }
      await replacePortalCollection(key,value,{role:user.role,name:actorName(user)},{keepChiefOrderPrices:chiefCreate,expectedVersion:req.headers['x-portal-version']===undefined?(snapshot.collectionVersions?.[key]||0):Number(req.headers['x-portal-version']),...(key==='promoCodes'&&req.headers['x-portal-clients-version']!==undefined?{expectedClientsVersion:Number(req.headers['x-portal-clients-version'])}:{})});
      if(key==='clients'&&Array.isArray(value)){
        for(const clinic of value){
          const previous=snapshot.clients.find(item=>item.id===clinic.id);
          if(previous&&previous.logo!==clinic.logo){
            void telegramBridge?.syncClinicChatPhoto(clinic.id,clinic.logo||'').catch(error=>console.error('Telegram clinic chat photo sync failed:',error.message));
          }
        }
      }
      ordersCommitted=true;
      for(const [orderId,folderUrl] of draftOrderFolders)publicOrderFolderLinks.set(orderId,folderUrl);
      if(draftIds.length){
        for(const item of stagedItems){
          void discardClinicDraftUpload(item).catch(error=>console.error('Clinic draft cleanup failed:',error.message));
          void recordPortalEvent(item.claim.orderId,{role:'clinic',name:actorName(user)},'file_uploaded',{summary:'Добавлен файл к заказу',fileName:item.name,purpose:'order-file',clinicId:user.subjectId}).catch(()=>{});
        }
      }else if(newOrders.length){
        const created=await Promise.allSettled(newOrders.map(order=>ensurePublicOrderFolder(order.id)));
        const failed=created.find(result=>result.status==='rejected');
        if(failed){
          for(const order of newOrders)await removePortalOrder(order.id,{role:user.role,name:actorName(user)},{failedCreation:true});
          // Patient folders are shared by sibling orders. Keep the folder if
          // one order creation fails and let the next upload reuse it.
          for(const order of newOrders)publicOrderFolderLinks.delete(order.id);
          throw new Error('order_folder_failed');
        }
      }
      if(key==='employees')for(const employee of value)if(employee.status!=='active'){revokeSubjectSessions('worker',employee.id);void employeeTelegramBridge?.revokeEmployee(employee.id).catch(error=>console.error('Employee Telegram revoke failed:',error.message))}
      if(key==='orderOverrides')for(const [id,detail] of Object.entries(value)){
        const before=snapshot.orderOverrides[id]||{};
        if(detail&&(detail.assignee!==before.assignee||detail.technician!==before.technician||detail.preprodTechnician!==before.preprodTechnician||detail.frameTechnician!==before.frameTechnician||detail.category1Technician!==before.category1Technician||detail.painter!==before.painter||detail.ceramicist!==before.ceramicist||detail.cadOperator!==before.cadOperator||detail.milling?.completedAt&&!before.milling?.completedAt)){const order=snapshot.orders.find(item=>item.id===id);if(order)void employeeTelegramBridge?.notifyAssignment(order,detail,before).catch(error=>console.error('Employee Telegram assignment notification failed:',error.message))}

      }
      if(key==='tasks')for(const task of value){
        const before=snapshot.tasks.find(item=>item.id===task.id);
        const assignedChanged=task.assigneeId&&task.assigneeId!==before?.assigneeId;
        const statusChanged=task.status!==before?.status;
        const employee=portalEmployee(task.assigneeId);
        if(employee&&(assignedChanged||statusChanged))void employeeTelegramBridge?.notifyTask(task,employee,before||{}).catch(error=>console.error('Employee Telegram task notification failed:',error.message));
      }
      const saved=(await portalViewForUser(user))[key];
      return json(res,200,{ok:true,saved,...(key==='promoCodes'?{clients:(await portalViewForUser(user)).clients}:{}),...(['employees','orders','workCatalog'].includes(key)?{orderOverrides:(await portalViewForUser(user)).orderOverrides}:{}),collectionVersions:portalSnapshot().collectionVersions})
    }
    catch(error){
      if(error.status===400)return json(res,400,{error:error.message});
      if(error.message==='collection_conflict')return json(res,409,{error:'Данные уже изменились в другой вкладке или у другого сотрудника. Обновите страницу и повторите изменение.'});
      if(error.message==='promo_clients_conflict')return json(res,409,{error:'Список клиник изменился. Обновите страницу перед сохранением промокодов.'});
      if(error.message==='invalid_promo_clinics')return json(res,400,{error:'Выберите существующие клиники из списка'});
      if(error.message==='duplicate_promo_clinic')return json(res,400,{error:'Для одной клиники можно выбрать только один промокод'});
      if(error.message==='doctors_conflict')return json(res,409,{error:'Список врачей уже изменился. Обновите страницу и повторите изменение.'});
      if(error.message==='invalid_doctor')return json(res,400,{error:'Выберите действующего врача вашей клиники'});
      if(error.message==='invalid_order_service')return json(res,400,{error:'Выберите услугу из актуального прайса'});
      if(error.message==='order_folder_failed')return json(res,502,{error:'Не удалось создать папку заказа на Яндекс Диске. Заказ не создан'});
      if(error.message==='draft_attach_failed')return json(res,502,{error:'Не удалось прикрепить файлы. Повторите оформление, загружать их заново не нужно.'});
      return json(res,error.message==='invalid_collection'?400:500,{error:error.message==='invalid_collection'?'Неверные данные':'Не удалось сохранить'});
    }finally{
      if(draftsLocked){
        if(!ordersCommitted)await rollbackClinicOrderFiles(stagedItems).catch(error=>console.error('Clinic draft order cleanup failed:',error.message));
        for(const item of stagedItems)clinicDraftBusy.delete(item.id);
      }
    }
  }
  return json(res,404,{error:'Не найдено'});
}

function clientRequestLabel(type){return type==='cancel'?'отмену заказа':type==='deadline'?'изменение срока':'изменение заказа'}

const permanentTeeth=[11,12,13,14,15,16,17,18,21,22,23,24,25,26,27,28,31,32,33,34,35,36,37,38,41,42,43,44,45,46,47,48];
const permanentTeethSet=new Set(permanentTeeth);
const upperJaw=permanentTeeth.filter(tooth=>tooth<30);
const lowerJaw=permanentTeeth.filter(tooth=>tooth>30);
function cleanRequestText(value,maximum=2000){return String(value??'').replace(/[<>]/g,'').trim().slice(0,maximum)}


async function handleClientRequestCreate(req,res,url){
  const user=session(req);
  if(!user)return json(res,401,{error:'Войдите в кабинет'});
  if(user.role!=='clinic')return json(res,403,{error:'Запрос может отправить только клиника'});
  if(req.method!=='POST')return json(res,405,{error:'Метод не поддерживается'});
  const match=url.pathname.match(/^\/api\/orders\/([A-Za-z0-9_-]{1,80})\/client-request$/);
  if(!match)return json(res,404,{error:'Заказ не найден'});
  let body;try{body=await readBody(req,12000)}catch{return json(res,400,{error:'Неверные данные запроса'})}
  const snapshot=portalSnapshot(),order=snapshot.orders.find(item=>item.id===match[1]&&item.clinicId===user.subjectId);
  if(!order)return json(res,404,{error:'Заказ не найден'});
  if(order.status==='Отменён')return json(res,409,{error:'Заказ уже отменён'});
  const type=body.type==='cancel'?'cancel':body.type==='edit'?'edit':'';
  if(!type)return json(res,400,{error:'Выберите тип запроса'});
  const requestedBy=actorName(user),createdAt=new Date().toISOString();
  const manual=type==='edit'&&body.field==='request';
  let reason='',summary='',changes={},requestType=type;
  if(type==='cancel'){
    reason=cleanRequestText(body.reason);
    if(reason.length<3)return json(res,400,{error:'Коротко укажите причину отмены'});
    summary=`Отмена заказа: ${reason}`;
  }else if(manual){
    reason=cleanRequestText(body.reason);
    if(reason.length<3)return json(res,400,{error:'Опишите, что нужно изменить в заказе'});
    summary=`Правка заказа: ${reason}`;
  }else{
    const field=cleanRequestText(body.field,40),value=body.value;
    if(field==='patient'){
      const patient=cleanRequestText(value,160);
      if(patient.split(/\s+/).filter(Boolean).length<2)return json(res,400,{error:'Укажите имя и фамилию пациента'});
      changes={patient};summary=`Пациент: ${patient}`;
    }else if(field==='birth'){
      const birth=cleanRequestText(value,20);
      if(!isValidIsoDate(birth))return json(res,400,{error:'Укажите корректную дату рождения'});
      changes={birth};summary=`Дата рождения: ${birth.split('-').reverse().join('.')}`;
    }else if(field==='teeth'){
      const teeth=[...new Set(String(value||'').split(/[^0-9]+/).filter(Boolean).map(Number))].filter(tooth=>permanentTeethSet.has(tooth));
      if(!teeth.length)return json(res,400,{error:'Укажите номера зубов через запятую'});
      changes={teeth};summary=`Зубы: ${teeth.join(', ')}`;
    }else if(field==='mode'){
      const mode=cleanRequestText(value,30);
      if(!['single','bridge','upper','lower'].includes(mode))return json(res,400,{error:'Выберите режим'});
      if(mode==='upper'||mode==='lower'){
        const teeth=mode==='upper'?upperJaw:lowerJaw;
        changes={toothMode:'Челюсть',teeth,bridgeRanges:[]};summary=`Режим: ${mode==='upper'?'верхняя челюсть':'нижняя челюсть'}`;
      }else{changes={toothMode:mode==='bridge'?'Мост':'Одиночка'};summary=`Режим: ${changes.toothMode}`}
    }else if(field==='service'){
      const [work,material]=String(value||'').split('|||').map(item=>cleanRequestText(item,200));
      const category=workCatalog.find(item=>item.name===work),option=category?.options.find(item=>item.name===material);
      if(!category||!option)return json(res,400,{error:'Выберите услугу из прайса'});
      changes={work:category.name,material:option.name};summary=`Услуга: ${category.name} · ${option.name}`;
    }else if(field==='date'){
      const date=cleanRequestText(value,20);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(`${date}T00:00:00`)))return json(res,400,{error:'Укажите новый срок'});
      changes={date:date.split('-').reverse().join('.')};requestType='deadline';summary=`Новый срок: ${changes.date}`;
    }else if(field==='shade'){
      const variants=order.variants?.length?order.variants:[{work:order.work,workOption:order.material}];
      const shade=normalizeOrderShade(variants,cleanRequestText(value,80)),issue=restorationShadeError(variants,shade);
      if(issue)return json(res,400,{error:issue});changes={shade};summary=`Цвет: ${shade}`;
    }else if(field==='comment'){
      const comment=cleanRequestText(value);if(comment.length<3)return json(res,400,{error:'Введите новый комментарий'});changes={comment};summary='Изменение комментария к заказу';
    }else return json(res,400,{error:'Выберите, что нужно изменить'});
  }
  if(type==='edit'&&['teeth','mode','service'].includes(body.field)){
    const promoRule=snapshot.promoCodes?.find(item=>item.active!==false&&item.code===order.promoCode);
    try{changes=reviseOrderServices(order,changes,{variantIndex:body.variantIndex,deliverySettings:snapshot.deliverySettings,promoPrices:promoRule?.prices||{}})}catch(error){return json(res,400,{error:error.message})}
    const issue=prostheticSelectionError(changes.variants,{requireRestoration:true});
    if(issue)return json(res,400,{error:issue});
  }
  if(changes.date||changes.variants){const issue=orderDeadlineError({...order,...changes},changes.date||order.date,{referenceDate:new Date(),notBefore:new Date(),unrestricted:order.urgent===true});if(issue)return json(res,400,{error:issue});}
  if(snapshot.clientRequests.some(item=>item.orderId===order.id&&item.type===requestType&&item.status==='pending'))return json(res,409,{error:requestType==='cancel'?'Запрос на отмену уже ожидает решения':requestType==='deadline'?'Запрос на изменение срока уже ожидает решения':'По заказу уже есть правка, ожидающая решения'});
  const before=Object.fromEntries(Object.keys(changes).map(key=>[key,order[key]??'']));
  const request={id:`cr-${randomBytes(10).toString('hex')}`,baseOrderRevision:order._revision||0,...(manual?{manual:true}:{}),...(body.variantIndex!==undefined?{variantIndex:Number(body.variantIndex)}:{}),orderId:order.id,clinicId:order.clinicId,type:requestType,status:'pending',requestedBy,confirmedBy:requestedBy,summary,reason,changes,before,createdAt,source:'portal'};
  try{
    await replacePortalCollection('clientRequests',[request,...snapshot.clientRequests],{role:'clinic',name:requestedBy},{expectedVersion:snapshot.collectionVersions?.clientRequests||0});
    await recordPortalEvent(order.id,{role:'clinic',name:requestedBy},'client_change_requested',{clinicId:order.clinicId,summary:`Запрошено ${clientRequestLabel(requestType)}`,clientRequestId:request.id}).catch(()=>{});
    return json(res,201,{ok:true,request});
  }catch(error){if(error.message==='collection_conflict')return json(res,409,{error:'Список запросов изменился. Повторите отправку.'});console.error('Client request creation failed:',error.message);return json(res,500,{error:'Не удалось отправить запрос'})}
}

const clientRequestBusy=new Set();
async function handleClientRequestDecision(req,res,url){
  const user=session(req);
  if(!user)return json(res,401,{error:'Войдите в кабинет'});
  if(user.role!=='technician')return json(res,403,{error:'Решение может принять только главный техник'});
  const match=url.pathname.match(/^\/api\/client-requests\/([A-Za-z0-9_-]{1,80})(?:\/(approve|reject))?$/);
  if(!match)return json(res,404,{error:'Запрос не найден'});
  const [,requestId,decision]=match;
  if(req.method!==(decision?'POST':'DELETE'))return json(res,405,{error:'Метод не поддерживается'});
  if(clientRequestBusy.has(requestId))return json(res,409,{error:'Запрос уже обрабатывается. Повторите действие.'});
  clientRequestBusy.add(requestId);
  try{
    if(decision)return await reviewClientRequest(req,res,user,requestId,decision);
    const snapshot=portalSnapshot();
    if(!snapshot.clientRequests.some(item=>item.id===requestId))return json(res,404,{error:'Запрос не найден'});
    const portal=await replacePortalCollection('clientRequests',snapshot.clientRequests.filter(item=>item.id!==requestId),{role:'technician',name:actorName(user)},{expectedVersion:snapshot.collectionVersions?.clientRequests||0});
    return json(res,200,{ok:true,clientRequests:portal.clientRequests});
  }catch(error){
    if(error.message==='collection_conflict')return json(res,409,{error:'Список запросов изменился. Повторите удаление.'});
    console.error('Client request deletion failed:',error.message);
    return json(res,500,{error:'Не удалось удалить запрос'});
  }finally{clientRequestBusy.delete(requestId)}
}

async function reviewClientRequest(req,res,user,requestId,decision){
  let decisionBody={};try{decisionBody=await readBody(req,12000)}catch{return json(res,400,{error:'Неверные данные решения'})}
  const snapshot=portalSnapshot();
  const request=snapshot.clientRequests.find(item=>item.id===requestId);
  if(!request)return json(res,404,{error:'Запрос не найден'});
  if(request.status!=='pending')return json(res,409,{error:'По этому запросу уже принято решение'});
  const order=snapshot.orders.find(item=>item.id===request.orderId&&item.clinicId===request.clinicId);
  if(!order)return json(res,404,{error:'Заказ не найден'});
  if(decision==='approve'&&request.manual&&(order._revision||0)<=(request.baseOrderRevision||0))return json(res,409,{error:'Сначала внесите и сохраните изменения в заказе, затем отметьте правки выполненными.'});
  if(decision==='approve'&&!request.manual&&clientRequestConflict(request,order)&&!(request.baseOrderRevision===undefined&&!Object.keys(request.before||{}).length&&decisionBody.orderRevision===(order._revision||0)))return json(res,409,{error:'Заказ изменился после создания запроса. Проверьте актуальные данные и создайте новый запрос.'});
  const reviewedAt=new Date().toISOString(),reviewedBy=actorName(user),status='archived',decisionResult=decision==='approve'?'approved':'rejected';
  try{
    if(decision==='approve'){
      if(request.type==='cancel'){
        const reason=request.reason||request.summary||'Отмена по запросу клиента';
        await replacePortalCollection('orders',snapshot.orders.map(item=>item.id===order.id?{...item,status:'Отменён',cancelledAt:reviewedAt,cancelReason:reason}:item),{role:'technician',name:reviewedBy});
        const current=portalSnapshot();
        await replacePortalCollection('orderOverrides',{...current.orderOverrides,[order.id]:{...(current.orderOverrides[order.id]||{}),stage:'Отменён',cancelledAt:reviewedAt,cancelReason:reason}},{role:'technician',name:reviewedBy});
      }else if(!request.manual){
        const allowed=new Set(['patient','birth','work','material','teeth','quantity','toothMode','date','shade','comment','sum','bridgeRanges','variants','servicesTotal','deliveryFee']);
        const changes=Object.fromEntries(Object.entries(request.changes||{}).filter(([key])=>allowed.has(key)));
        if(!changes.variants&&['work','material','teeth','toothMode'].some(key=>Object.hasOwn(changes,key))){const revised=reviseOrderServices(order,changes,{variantIndex:request.variantIndex??decisionBody.variantIndex,deliverySettings:snapshot.deliverySettings,promoPrices:snapshot.promoCodes?.find(item=>item.active!==false&&item.code===order.promoCode)?.prices||{}});Object.assign(changes,revised);}
        const updated=reconcilePayment(order,withUrgencyPrice({...order,...changes,id:order.id,clinicId:order.clinicId,createdAt:order.createdAt,updatedAt:reviewedAt}));
        if(hasServiceChanges(changes)||Object.hasOwn(changes,'shade')){
          const variants=updated.variants?.length?updated.variants:[{work:updated.work,workOption:updated.material,selectedTeeth:updated.teeth||[]}];
          const issue=restorationShadeError(variants,updated.shade)||prostheticSelectionError(variants,{requireRestoration:true});
          if(issue)return json(res,400,{error:issue});
          updated.shade=normalizeOrderShade(variants,updated.shade);
        }
        if(changes.date||hasServiceChanges(changes)){
          const issue=orderDeadlineError(updated,updated.date,{unrestricted:true});
          if(issue)return json(res,400,{error:issue});
          updated.deadlineOverride=true;
        }
        await replacePortalCollection('orders',snapshot.orders.map(item=>item.id===order.id?updated:item),{role:'technician',name:reviewedBy});
      }
    }
    const reviewedRequest={...request,status,decision:decisionResult,reviewedAt,reviewedBy};
    for(let attempt=0;attempt<3;attempt++){
      const current=portalSnapshot();
      try{
        await replacePortalCollection('clientRequests',current.clientRequests.map(item=>item.id===request.id?reviewedRequest:item),{role:'technician',name:reviewedBy},{expectedVersion:current.collectionVersions?.clientRequests||0});
        break;
      }catch(error){if(error.message!=='collection_conflict'||attempt===2)throw error;}
    }
    await recordPortalEvent(order.id,{role:'technician',name:reviewedBy},decision==='approve'?'client_request_approved':'client_request_rejected',{clinicId:order.clinicId,summary:request.manual&&decision==='approve'?'Правки по запросу клиники внесены':`Запрос на ${clientRequestLabel(request.type)} ${decision==='approve'?'одобрен':'отклонён'}`,clientRequestId:request.id}).catch(()=>{});
    return json(res,200,{ok:true,request:reviewedRequest,portal:portalSnapshot()});
  }catch(error){if(error.status===400)return json(res,400,{error:error.message});if(error.message==='collection_conflict')return json(res,409,{error:'Данные заказа изменились. Обновите страницу.'});console.error('Client request decision failed:',error.message);return json(res,500,{error:'Не удалось обработать запрос'})}
}

async function persistOrderFiles(){
  orderFilesQueue=orderFilesQueue.catch(()=>{}).then(async()=>{
    await fs.promises.mkdir(path.dirname(uploadMetaFile),{recursive:true,mode:0o700});
    await fs.promises.writeFile(uploadMetaFile+'.tmp',JSON.stringify({...orderFiles,[clinicDraftMetaKey]:[...clinicDraftUploads.values()]}),{mode:0o600});
    await fs.promises.rename(uploadMetaFile+'.tmp',uploadMetaFile);
  });
  await orderFilesQueue;
}
async function readRaw(req,limit){
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>limit)throw new Error('too_large');chunks.push(chunk)}
  return Buffer.concat(chunks,size);
}
function readIntegrationSecret(name){
  const environmentNames={yandexDiskToken:'YANDEX_DISK_TOKEN'};
  const environment=environmentNames[name]&&String(process.env[environmentNames[name]]||'').trim();
  if(environment)return environment;
  try{return fs.readFileSync(integrationSecretFiles[name],'utf8').trim()}catch(error){if(error.code==='ENOENT')return '';throw error}
}
function cleanUploadName(value){
  return String(value||'').replace(/[\\/\0-\x1f]/g,'_').trim().slice(0,180);
}
function safeDiskSegment(value){
  return String(value||'unknown').replace(/[^\p{L}\p{N}._-]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,80)||'unknown';
}
const scanFileTypes={'.dcm':'application/dicom','.dicom':'application/dicom','.obj':'application/octet-stream'};
function validateUploadDescription({name,size,type,purpose='order-file'}){
  const safeName=cleanUploadName(name),ext=path.extname(safeName).toLowerCase(),storedType=sharedAttachmentTypes[ext]||(purpose==='order-file'&&scanFileTypes[ext]),bytes=Number(size);
  if(purpose==='order-file'&&safeName!==name)throw new Error('Укажите имя файла до 180 символов без разделителей пути и пробелов по краям');
  if(!safeName||!storedType)throw new Error('Формат файла не поддерживается');
  if(!Number.isSafeInteger(bytes)||bytes<1)throw new Error('Файл пустой');
  if(purpose!=='order-file'&&bytes>maximumAttachmentSize)throw new Error('Файл больше 200 МБ');
  if(!['order-file','result-photo','source-photo','message-file','cad-review','cad-review-attachment','quality-photo'].includes(purpose))throw new Error('Неизвестный тип файла');
  if(ext==='.html'&&!['cad-review','cad-review-attachment'].includes(purpose))throw new Error('HTML можно загрузить только для согласования CAD');
  if(purpose==='cad-review'&&ext!=='.html')throw new Error('Для согласования CAD нужен HTML-файл');
  if(purpose==='quality-photo'&&!['.jpg','.jpeg','.png','.webp'].includes(ext))throw new Error('Фото ОТК должно быть в формате JPG, PNG или WebP');
  if(purpose==='source-photo'&&!['.jpg','.jpeg','.png','.webp',...rawPhotoExtensions].includes(ext))throw new Error('Исходные фото должны быть JPG, PNG, WebP или RAW');
  return {name:safeName,size:bytes,type:storedType,ext,purpose};
}
function uploadOwner(user){return `${user.role}:${user.subjectId}`}
function messageDiskFolder(clinicId){return `/Клиенты/Сообщения/${safeDiskSegment(clinicId)}`}
function telegramDraftDiskFolder(clinicId,key){return `${messageDiskFolder(clinicId)}/Новые заказы/${safeDiskSegment(key)}`}
const qualityPhotoFolder=orderId=>'/ОТК/'+safeDiskSegment(orderId);
function newDiskPath({target,orderId,clinicId,name,purpose,largeLinkKey}){
  const folder=purpose==='quality-photo'?qualityPhotoFolder(orderId):target==='message'?messageDiskFolder(clinicId):target==='telegram-draft'?telegramDraftDiskFolder(clinicId,largeLinkKey||'upload'):purpose==='source-photo'?`${orderDiskFolder(orderId)}/Исходные фото`:orderDiskFolder(orderId);
  if(!folder)throw new Error('Не удалось определить папку на Яндекс Диске');
  const day=new Date().toISOString().slice(0,10),unique=randomBytes(8).toString('hex');
  return `${folder}/${day}-${unique}-${name}`;
}
function orderDiskFolder(orderId){
  const snapshot=portalSnapshot(),order=snapshot.orders.find(item=>item.id===orderId);
  const fileDates=[orderId,order?.parentOrderId].filter(Boolean).flatMap(id=>(orderFiles[id]||[]).map(file=>file.uploadedAt)).filter(Boolean).sort();
  return orderDiskFolderPath(orderId,snapshot.orders,{fallbackDate:fileDates[0]||new Date()});
}
function orderMillingFolder(orderId){return `${orderDiskFolder(orderId)}/фрезеровка`}
function isMillingFile(name){return /(?:\.constructionInfo|_cad\.stl)$/i.test(String(name||''))}

const sentMailPasswordFile=process.env.MAIL_SENT_PASSWORD_FILE||path.join(process.env.DATA_DIR||path.join(root,'.data'),'mail-sent-password');
function sentMailPassword(){try{return fs.readFileSync(sentMailPasswordFile,'utf8').trim()}catch(error){if(error.code==='ENOENT')return '';throw error}}
const sentMailArchive=createSentMailArchive({directory:process.env.MAIL_SENT_QUEUE_DIR||path.join(process.env.DATA_DIR||path.join(root,'.data'),'sent-mail-queue'),password:sentMailPassword});
async function sendTextEmail({to,subject,text,from='orders@createdental.io'}){
  const message=sentMailMessage({to,subject,text,from});
  const archiveId=await sentMailArchive.prepare(message);
  await new Promise((resolve,reject)=>{
    const child=spawn('/usr/sbin/sendmail',['-t','-oi','-f',from],{stdio:['pipe','ignore','pipe']});
    let stderr='';
    child.stderr.on('data',chunk=>{stderr+=chunk.toString()});
    child.once('error',reject);
    child.once('close',code=>code===0?resolve():reject(new Error(stderr.trim()||`sendmail завершился с кодом ${code}`)));
    child.stdin.on('error',reject);
    child.stdin.end(message.raw);
  });
  // The recipient has already been contacted. Archival failure must never resend.
  try{await sentMailArchive.confirm(archiveId)}catch{console.error('Sent mail copy awaits confirmation; recipient delivery was already accepted')}
}

async function ensurePublicOrderFolder(orderId){
  const order=portalSnapshot().orders.find(item=>item.id===String(orderId||''));
  const key=String(order?.parentOrderId||orderId||'');
  if(!key)throw new Error('Не указан ID заказа');
  if(publicOrderFolderLinks.has(key))return publicOrderFolderLinks.get(key);
  const token=readIntegrationSecret('yandexDiskToken');
  if(!token)throw new Error('Яндекс Диск не подключён');
  const folder=orderDiskFolder(key);
  await ensureDiskFolder(token,folder);
  const publicUrl=await publishDiskResource(token,folder);
  publicOrderFolderLinks.set(key,publicUrl);
  return publicUrl;
}
async function deleteOrderWithFolder(user,orderId){
  if(user.role!=='technician')throw new Error('forbidden');
  const snapshot=portalSnapshot(),order=snapshot.orders.find(item=>item.id===orderId);
  if(!order)throw new Error('not_found');
  if(isLabWork(order))throw new Error('delete_group_required');
  const token=readIntegrationSecret('yandexDiskToken');
  if(!token)throw new Error('disk_not_connected');
  // Commit the database deletion first. If cloud cleanup fails, files remain
  // recoverable and the cleanup can be retried without losing the order data.
  await removePortalOrder(orderId,{role:user.role,name:actorName(user)});
  let cleanupPending=false;
  // Orders belonging to one patient share a folder. Remove only the files
  // owned by this order and keep the patient folder for sibling orders.
  const fileOrderIds=[orderId,...(order.labWorkIds||[])];
  const files=fileOrderIds.flatMap(id=>orderFiles[id]||[]);
  for(const file of files){
    if(file.storage==='yandex-disk'&&file.diskPath)await deleteDiskResource(token,file.diskPath).catch(error=>{cleanupPending=true;console.error('Deleted order file cleanup failed:',error.message)});
  }
  publicOrderFolderLinks.delete(orderId);orderFileMigrationJobs.delete(orderId);
  for(const file of files)if(file.storage!=='yandex-disk')await fs.promises.unlink(path.join(uploadDir,file.id)).catch(()=>{});
  delete orderFiles[orderId];
  for(const id of order.labWorkIds||[]){delete orderFiles[id];publicOrderFolderLinks.delete(id);orderFileMigrationJobs.delete(id);}
  await persistOrderFiles().catch(error=>console.error('Deleted order file metadata cleanup failed:',error.message));
  return {order,cleanupPending};
}
async function ensureOrderFilesOnDisk(orderId){
  const key=String(orderId||'');
  const folder=orderDiskFolder(key);
  const legacy=(orderFiles[key]||[]).filter(file=>file.purpose!=='quality-photo'&&(file.storage!=='yandex-disk'||!String(file.diskPath||'').startsWith(folder+'/')));
  if(!legacy.length)return;
  if(orderFileMigrationJobs.has(key))return orderFileMigrationJobs.get(key);
  const job=(async()=>{
    const token=readIntegrationSecret('yandexDiskToken');
    if(!token)throw new Error('Яндекс Диск не подключён');
    await ensurePublicOrderFolder(key);
    let changed=false;
    for(const file of legacy){
      if(file.storage==='yandex-disk'&&file.diskPath){
        const destination=`${folder}/${file.purpose==='source-photo'?'Исходные фото/':''}${safeDiskSegment(file.id)}-${cleanUploadName(file.name)}`;
        const sourceMetadata=await diskMetadata(token,file.diskPath);
        let targetMetadata;
        try{targetMetadata=await diskMetadata(token,destination)}catch(error){if(error.status!==404)throw error;}
        if(!targetMetadata){await copyDiskResource(token,file.diskPath,destination);targetMetadata=await diskMetadata(token,destination)}
        if(Number(targetMetadata.size)!==Number(sourceMetadata.size)||!sourceMetadata.md5||targetMetadata.md5!==sourceMetadata.md5)throw new Error(`Не удалось проверить копию ${file.name}`);
        const previousPath=file.diskPath;file.diskPath=destination;
        try{await persistOrderFiles()}catch(error){file.diskPath=previousPath;throw error}
        continue;
      }
      const source=path.join(uploadDir,file.id),diskPath=`${orderDiskFolder(key)}/import-${safeDiskSegment(file.id)}-${cleanUploadName(file.name)}`;
      const data=await fs.promises.readFile(source);
      let metadata=null;
      try{metadata=await diskMetadata(token,diskPath)}catch{/* Upload when this legacy file is not on Disk yet. */}
      if(!metadata){
        const upload=await createDiskUpload(token,diskPath);
        const response=await fetch(upload.href,{method:upload.method||'PUT',headers:{'Content-Type':file.type||'application/octet-stream'},body:data,signal:AbortSignal.timeout(120000)});
        if(!response.ok)throw new Error(`Яндекс Диск не принял ${file.name}`);
        metadata=await diskMetadata(token,diskPath);
      }
      if(Number(metadata.size)!==data.length)throw new Error(`Размер ${file.name} на Яндекс Диске не совпадает`);
      file.storage='yandex-disk';file.diskPath=diskPath;changed=true;
    }
    if(changed)await persistOrderFiles();
  })();
  orderFileMigrationJobs.set(key,job);
  try{return await job}finally{orderFileMigrationJobs.delete(key)}
}
function publicUploadRecord(record){
  const {diskPath,storage,clinicId,largeLinkKey,...visible}=record;
  return visible;
}
function normalizedUploadName(value){return String(value||'').trim().toLocaleLowerCase('ru-RU')}
function duplicateOrderFile(orderId,description,metadata={}){
  const name=normalizedUploadName(description?.name),size=Number(description?.size)||0,hash=String(metadata?.md5||'');
  return (orderFiles[String(orderId)]||[]).find(file=>{
    if(description.purpose==='quality-photo'||file.purpose==='quality-photo')return description.purpose===file.purpose&&hash&&file.md5===hash;
    if(normalizedUploadName(file.name)===name&&Number(file.size)===size)return true;
    return Boolean(hash&&file.md5&&String(file.md5)===hash);
  })||null;
}
async function namedOrderDiskFile(item){
  const token=readIntegrationSecret('yandexDiskToken'),folder=orderDiskFolder(item.orderId);
  const knownPaths=new Map();
  for(const [orderId,files] of Object.entries(orderFiles)){
    for(const file of files)if(file.diskPath?.startsWith(folder+'/'))knownPaths.set(file.diskPath,{orderId,file});
  }
  const record=(orderFiles[item.orderId]||[]).findLast(file=>
    (file.purpose||'order-file')==='order-file'&&file.name===item.name&&file.diskPath?.startsWith(folder+'/'));
  if(record){
    if(Object.entries(orderFiles).some(([id,files])=>id!==item.orderId&&files.some(file=>file.diskPath===record.diskPath)))throw new Error('Путь файла используется другим заказом');
    let metadata;
    try{metadata=await diskMetadata(token,record.diskPath)}catch(error){if(error.status!==404)throw error}
    return {path:record.diskPath,record,metadata};
  }
  // An order-scoped prefix also distinguishes names differing only in case on Disk.
  const key=createHash('sha256').update(JSON.stringify([item.orderId,item.name])).digest('hex').slice(0,32);
  const basename=key+'-'+item.name;
  const order=portalSnapshot().orders.find(order=>order.id===item.orderId);
  const shared=order.parentOrderId||portalSnapshot().orders.some(other=>other.parentOrderId===item.orderId);
  let legacy=null;
  for await(const entry of diskFolderFiles(token,folder)){
    const path=folder+'/'+entry.name;
    if(knownPaths.has(path))continue;
    if(entry.name===basename)return {path,metadata:entry};
    // Unregistered historical files in a shared directory have no reliable owner.
    if(!shared&&entry.name.replace(/^\d{4}-\d{2}-\d{2}-[a-f0-9]{16}-/,'')===item.name)legacy={path,metadata:entry};
  }
  return legacy||{path:folder+'/'+basename};
}
function matchesOrderUpload(item,metadata){
  return Number(metadata?.size)===item.size&&metadata?.sha256?.toLowerCase()===item.sha256;
}
async function existingDiskUpload(item,sha256,uploadedBy){
  if(!sha256)return {mode:'verify'};
  item.sha256=sha256;
  await ensureOrderFilesOnDisk(item.orderId);
  const current=await namedOrderDiskFile(item);
  if(!matchesOrderUpload(item,current.metadata))return null;
  const result=await confirmStoredOrderFile(item,uploadedBy);
  return result?{...result,mode:'existing'}:null;
}
async function commitNamedOrderFile(item,uploadedBy){
  const token=readIntegrationSecret('yandexDiskToken'),current=await namedOrderDiskFile(item);
  let metadata=current.metadata;
  if(metadata&&!metadata.sha256)metadata=await diskMetadata(token,current.path);
  if(metadata&&!metadata.sha256)throw new Error('Яндекс Диск пока не предоставил контрольную сумму файла. Повторите проверку.');
  const identical=matchesOrderUpload(item,metadata);
  if(!identical){
    if(!item.id)return null; // Another confirmation changed the file after the initial lookup.
    const staged=await diskMetadata(token,item.diskPath);
    if(!matchesOrderUpload(item,staged))throw new Error('Содержимое загруженного файла отличается. Повторите загрузку.');
    item.replacing=Boolean(current.record||metadata);
    await moveDiskResource(token,item.diskPath,current.path,{overwrite:Boolean(metadata)});
    metadata=await diskMetadata(token,current.path);
    if(!matchesOrderUpload(item,metadata))throw new Error('Не удалось подтвердить новую версию на Яндекс Диске');
  }
  const updated=Boolean(item.replacing),alreadyRecorded=identical&&!updated;
  let record=current.record||{id:randomBytes(18).toString('hex')};
  if(!identical||!current.record||record.sha256!==item.sha256){
    const value={...record,name:item.name,size:item.size,type:item.type,md5:metadata.md5||'',sha256:item.sha256,
      uploadedAt:record.uploadedAt||new Date().toISOString(),...(updated?{updatedAt:new Date().toISOString()}:{}),uploadedBy,uploadedById:item.owner||'',purpose:'order-file',storage:'yandex-disk',diskPath:current.path};
    const files=orderFiles[item.orderId]||[];
    orderFiles[item.orderId]=current.record?files.map(file=>file===record?value:file):[...files,value];
    record=value;
  }
  await persistOrderFiles();
  if(item.id&&identical)await deleteDiskResource(token,item.diskPath).catch(()=>{});
  if(!alreadyRecorded)await recordPortalEvent(item.orderId,{role:item.actorRole,name:uploadedBy},'file_uploaded',{
    summary:updated?'Обновлён файл заказа':'Добавлен файл к заказу',fileName:item.name,purpose:item.purpose,clinicId:item.clinicId
  }).catch(()=>{});
  return {target:'order',file:publicUploadRecord(record),alreadyRecorded,updated};
}
async function signedDiskRecordUrl(record){
  if(record?.storage!=='yandex-disk'||!record.diskPath)return '';
  return diskDownloadUrl(readIntegrationSecret('yandexDiskToken'),record.diskPath);
}
async function streamDiskRecord(res,record){
  const href=await signedDiskRecordUrl(record),response=await fetch(href,{signal:AbortSignal.timeout(120000)});
  if(!response.ok)throw new Error('disk_download_failed');
  const headers={'Content-Type':record.type||response.headers.get('content-type')||'application/octet-stream','Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(record.name||'file')}`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
  const length=response.headers.get('content-length');if(length)headers['Content-Length']=length;
  res.writeHead(200,headers);for await(const chunk of response.body)res.write(chunk);res.end();
}
const orderConfirmationJobs=new Map();
async function confirmStoredOrderFile(item,uploadedBy){
  const previous=orderConfirmationJobs.get(item.orderId)||Promise.resolve();
  const job=previous.catch(()=>{}).then(()=>commitNamedOrderFile(item,uploadedBy));
  orderConfirmationJobs.set(item.orderId,job);
  try{return await job}
  finally{if(orderConfirmationJobs.get(item.orderId)===job)orderConfirmationJobs.delete(item.orderId)}
}
async function completeDiskUpload(item,uploadedBy){
  const token=readIntegrationSecret('yandexDiskToken');
  if(!token)throw new Error('Яндекс Диск не подключён');
  const metadata=await diskMetadata(token,item.diskPath);
  if(Number(metadata.size)!==item.size)throw new Error('Размер загруженного файла не совпадает');
  if(item.sha256&&metadata.sha256?.toLowerCase()!==item.sha256)throw new Error('Содержимое файла на Диске изменилось. Повторите проверку');
  if(item.target==='message'||item.target==='telegram-draft'){
    const existing=Object.values(clinicMessageFiles).find(file=>file?.storage==='yandex-disk'&&file.diskPath===item.diskPath);
    if(existing)return {target:'message',attachment:publicUploadRecord(existing),alreadyRecorded:true};
  }
  const id=randomBytes(18).toString('hex'),uploadedAt=new Date().toISOString();
  if(item.target==='message'||item.target==='telegram-draft'){
    const record={id,clinicId:item.clinicId,name:item.name,size:item.size,type:item.type,uploadedAt,uploadedBy,kind:String(item.type||'').startsWith('image/')?'photo':'document',orderEligible:true,source:'large-upload',largeLinkKey:item.largeLinkKey||'',storage:'yandex-disk',diskPath:item.diskPath};
    clinicMessageFiles[id]=record;await saveClinicMessageFiles();
    return {target:'message',attachment:publicUploadRecord(record)};
  }
  const order=portalSnapshot().orders.find(order=>order.id===item.orderId&&order.clinicId===item.clinicId);
  if(!order)throw new Error('Заказ не найден');
  if(item.purpose!=='quality-photo')await ensurePublicOrderFolder(item.orderId);
  const duplicate=duplicateOrderFile(item.orderId,item,metadata);
  if(duplicate){
    if(duplicate.diskPath===item.diskPath)return {target:'order',file:publicUploadRecord(duplicate),alreadyRecorded:true};
    await deleteDiskResource(token,item.diskPath).catch(()=>{});
    if(item.purpose==='quality-photo')return {target:'order',file:publicUploadRecord(duplicate),alreadyRecorded:true};
    const error=new Error(`Файл «${item.name}» уже загружен в этот заказ`);error.status=409;throw error;
  }
  if(item.purpose==='cad-review'&&item.actorRole==='worker'){
    const workerId=String(item.owner||'').startsWith('worker:')?String(item.owner).slice(7):'',employee=portalEmployee(workerId),details=portalSnapshot().orderOverrides[order.id]||{};
    if(!employee||!isCadOperatorEmployee(employee)||(details.cadOperator||details.assignee)!==employee.originalName||details.stage!=='Моделирование')throw new Error('CAD-файл можно отправить только CAD оператору на этапе «Моделирование»');
  }
  const record={id,name:item.name,size:item.size,type:item.type,md5:metadata.md5||'',sha256:metadata.sha256||'',uploadedAt,uploadedBy,uploadedById:item.owner||'',purpose:item.purpose,storage:'yandex-disk',diskPath:item.diskPath};
  orderFiles[item.orderId]=[...(orderFiles[item.orderId]||[]),record];await persistOrderFiles();
  if(item.purpose!=='quality-photo')await recordPortalEvent(item.orderId,{role:item.actorRole,name:uploadedBy},'file_uploaded',{summary:item.purpose==='result-photo'?'Добавлено фото готовой работы':item.purpose==='source-photo'?'Добавлены исходные фото от клиники':'Добавлен файл к заказу',fileName:item.name,purpose:item.purpose,clinicId:item.clinicId}).catch(()=>{});
  return {target:'order',file:publicUploadRecord(record)};
}
async function beginDiskUpload(item){
  const token=readIntegrationSecret('yandexDiskToken');
  if(!token)throw new Error('Яндекс Диск не подключён');
  if(item.purpose==='quality-photo')await ensureDiskFolder(token,qualityPhotoFolder(item.orderId));
  else if(item.target==='message')await ensureDiskFolder(token,messageDiskFolder(item.clinicId));
  else if(item.target==='telegram-draft')await ensureDiskFolder(token,telegramDraftDiskFolder(item.clinicId,item.largeLinkKey));
  else {await ensurePublicOrderFolder(item.orderId);if(item.purpose==='source-photo')await ensureDiskFolder(token,`${orderDiskFolder(item.orderId)}/Исходные фото`)}
  const id=randomBytes(18).toString('hex');
  const diskPath=item.target==='order'&&item.purpose==='order-file'?`/Загрузки заказов/${id}`:newDiskPath(item);
  const upload=await createDiskUpload(token,diskPath);
  diskUploadSessions.set(id,{...item,id,diskPath,createdAt:Date.now(),expiresAt:Date.now()+uploadSessionLifetime});
  return {mode:'direct',uploadId:id,href:upload.href,method:upload.method,expiresAt:new Date(Date.now()+uploadSessionLifetime).toISOString()};
}
async function uploadEmployeeCadFile({employee,order,name,type,data}){
  if(!employee||employee.status!=='active'||!order||!Buffer.isBuffer(data))throw new Error('Неверные данные CAD-файла');
  if(!supportsCadReview(order))throw new Error('Для этой услуги согласование CAD не требуется');
  if(hasSiblingCad(order))throw new Error('Для пациента уже загружен CAD. Используйте один CAD на весь заказ');
  const description=validateUploadDescription({name,size:data.length,type,purpose:'cad-review'}),snapshot=portalSnapshot(),details=snapshot.orderOverrides[order.id]||{};
  if(!isCadOperatorEmployee(employee)||(details.cadOperator||details.assignee)!==employee.originalName||details.stage!=='Моделирование')throw new Error('CAD-файл можно загрузить только назначенному CAD оператору на этапе «Моделирование»');
  const token=readIntegrationSecret('yandexDiskToken');if(!token)throw new Error('Яндекс Диск не подключён');
  await ensurePublicOrderFolder(order.id);
  const diskPath=newDiskPath({target:'order',orderId:order.id,clinicId:order.clinicId,name:description.name,purpose:'cad-review'}),upload=await createDiskUpload(token,diskPath);
  const response=await fetch(upload.href,{method:upload.method||'PUT',headers:{'Content-Type':description.type},body:data,signal:AbortSignal.timeout(120000)});
  if(!response.ok)throw new Error('Яндекс Диск не принял CAD-файл');
  return completeDiskUpload({...description,target:'order',orderId:order.id,clinicId:order.clinicId,owner:`worker:${employee.id}`,actorRole:'worker',diskPath},employee.name);
}
uploadEmployeeCadFile.findFile=async(orderId,fileId)=>{
  const file=(orderFiles[String(orderId)]||[]).find(item=>item.id===String(fileId)&&item.purpose==='cad-review'&&path.extname(item.name).toLowerCase()==='.html');
  return file?publicUploadRecord(file):null;
};
uploadEmployeeCadFile.findLatest=async(orderId)=>{
  const file=[...(orderFiles[String(orderId)]||[])].reverse().find(item=>item.purpose==='cad-review'&&path.extname(item.name).toLowerCase()==='.html');
  return file?publicUploadRecord(file):null;
};
const isClinicDraftId=id=>/^[a-f0-9]{36}$/.test(id);
function draftAlreadyAttached(item){
  const orderId=item.claim?.orderId;
  return Boolean(orderId&&portalSnapshot().orders.some(order=>order.id===orderId)&&orderFiles[orderId]?.some(file=>file.id===item.id));
}
async function stageClinicOrderFiles(orders,draftFilesByOrder,folders){
  const token=readIntegrationSecret('yandexDiskToken');
  if(!token)throw new Error('draft_attach_failed');
  try{
    for(const order of orders){
      const folder=orderDiskFolderPath(order.id,orders);
      const files=(draftFilesByOrder.get(order.id)||[]).map(id=>clinicDraftUploads.get(id));
      for(const item of files)item.claim={orderId:order.id,diskPath:`${folder}/${path.basename(item.diskPath)}`};
      await persistOrderFiles();
      await ensureDiskFolder(token,folder);
      for(let index=0;index<files.length;index+=4){
        const copies=await Promise.allSettled(files.slice(index,index+4).map(item=>copyDiskResource(token,item.diskPath,item.claim.diskPath,{overwrite:true,folderReady:true})));
        const failed=copies.find(result=>result.status==='rejected');
        if(failed)throw failed.reason;
      }
      folders.set(order.id,await publishDiskResource(token,folder));
      if(files.length){
        const ids=new Set(files.map(item=>item.id));
        const records=files.map(item=>({
          id:item.id,name:item.name,size:item.size,type:item.type,md5:item.md5,uploadedAt:item.uploadedAt,uploadedBy:item.uploadedBy,
          uploadedById:item.owner,purpose:'order-file',storage:'yandex-disk',diskPath:item.claim.diskPath
        }));
        orderFiles[order.id]=[...(orderFiles[order.id]||[]).filter(file=>!ids.has(file.id)),...records];
        await persistOrderFiles();
      }
    }
  }catch(error){
    console.error('Clinic draft attachment failed:',error.message);
    throw new Error('draft_attach_failed');
  }
}
async function clearUncommittedClinicFiles(items){
  let changed=false;
  for(const item of items){
    const orderId=item.claim?.orderId;
    if(!orderId||!orderFiles[orderId]||portalSnapshot().orders.some(order=>order.id===orderId))continue;
    const remaining=orderFiles[orderId].filter(file=>file.id!==item.id);
    if(remaining.length===orderFiles[orderId].length)continue;
    if(remaining.length)orderFiles[orderId]=remaining;else delete orderFiles[orderId];
    changed=true;
  }
  if(changed)await persistOrderFiles();
}
async function rollbackClinicOrderFiles(items){
  const token=readIntegrationSecret('yandexDiskToken');
  await clearUncommittedClinicFiles(items);
  await Promise.allSettled(items.filter(item=>item.claim&&!draftAlreadyAttached(item)).map(item=>deleteDiskResource(token,item.claim.diskPath)));
}
async function discardClinicDraftUpload(item){
  const token=readIntegrationSecret('yandexDiskToken');
  const attached=draftAlreadyAttached(item);
  if(item.claim&&!attached){
    await deleteDiskResource(token,item.claim.diskPath);
    await clearUncommittedClinicFiles([item]);
  }
  await deleteDiskResource(token,item.diskPath);
  clinicDraftUploads.delete(item.id);
  try{await persistOrderFiles()}catch(error){clinicDraftUploads.set(item.id,item);throw error}
}
async function beginClinicDraftUpload(user,description){
  const id=randomBytes(18).toString('hex'),expiresAt=Date.now()+uploadSessionLifetime;
  const diskPath=`/Клиенты/Черновики заказов/${safeDiskSegment(user.subjectId)}/${id}-${description.name}`;
  const upload=await createDiskUpload(readIntegrationSecret('yandexDiskToken'),diskPath);
  const item={...description,id,owner:uploadOwner(user),diskPath,expiresAt,status:'uploading'};
  clinicDraftUploads.set(id,item);
  try{await persistOrderFiles()}catch(error){clinicDraftUploads.delete(id);throw error}
  return {mode:'direct',uploadId:id,href:upload.href,method:upload.method,expiresAt:new Date(expiresAt).toISOString()};
}
function completeClinicDraftResult(item){
  return {file:{id:item.id,name:item.name,size:item.size,type:item.type},expiresAt:new Date(item.expiresAt).toISOString()};
}
async function handleClinicDraftUpload(req,res,user,item){
  if(!item||item.owner!==uploadOwner(user))return json(res,404,{error:'Файл черновика не найден'});
  if(clinicDraftBusy.has(item.id))return json(res,409,{error:'Файл уже обрабатывается'});
  clinicDraftBusy.add(item.id);
  try{
    if(req.method==='DELETE'){
      await discardClinicDraftUpload(item);
      return json(res,200,{ok:true});
    }
    if(item.expiresAt<Date.now())return json(res,404,{error:'Ссылка загрузки истекла'});
    if(item.status==='ready')return json(res,200,completeClinicDraftResult(item));
    let metadata;
    try{metadata=await diskMetadata(readIntegrationSecret('yandexDiskToken'),item.diskPath)}
    catch(error){if(error.status===404)return json(res,404,{error:'Файл ещё не появился на Диске'});throw error}
    if(Number(metadata.size)!==item.size)return json(res,400,{error:'Размер загруженного файла не совпадает'});
    const ready={...item,status:'ready',md5:metadata.md5||'',uploadedAt:new Date().toISOString(),uploadedBy:actorName(user),expiresAt:Date.now()+clinicDraftUploadLifetime};
    clinicDraftUploads.set(item.id,ready);
    try{await persistOrderFiles()}catch(error){clinicDraftUploads.set(item.id,item);throw error}
    return json(res,201,completeClinicDraftResult(ready));
  }finally{clinicDraftBusy.delete(item.id)}
}
async function cleanupClinicDraftUploads(){
  for(const item of clinicDraftUploads.values()){
    if(item.expiresAt>Date.now()||clinicDraftBusy.has(item.id))continue;
    clinicDraftBusy.add(item.id);
    try{await discardClinicDraftUpload(item)}catch(error){console.error('Expired clinic draft cleanup failed:',error.message)}
    finally{clinicDraftBusy.delete(item.id)}
  }
}
const taskDraftFiles=new Map();
const taskDiskPath=file=>'/Задачи/'+file.id+'-'+file.name;
async function handleTaskFile(req,res,url,user){
  if(!['technician','worker'].includes(user.role))return json(res,403,{error:'Доступ запрещён'});
  const token=readIntegrationSecret('yandexDiskToken');
  const id=url.pathname.split('/').pop();
  if(req.method==='GET'){
    const task=portalSnapshot().tasks.find(t=>t.id===url.searchParams.get('task'));
    const file=task&&visibleTask(task,user)&&task.attachments?.find(f=>f.id===id);
    if(!file)return json(res,404,{error:'Файл не найден'});
    return streamDiskRecord(res,{...file,storage:'yandex-disk',diskPath:taskDiskPath(file)});
  }
  if(req.method!=='POST')return json(res,405,{error:'Метод недоступен'});
  if(!token)return json(res,503,{error:'Яндекс Диск не подключён'});
  if(id==='init'){
    let info;
    try{
      const body=await readBody(req,4000);
      info=validateUploadDescription({name:body.name,size:body.size});
    }catch(error){return json(res,400,{error:error.message})}
    if(info.size>maximumAttachmentSize)return json(res,413,{error:'Максимум 200 МБ на файл'});
    const file={id:randomBytes(18).toString('hex'),name:info.name,type:info.type,size:info.size};
    const upload=await createDiskUpload(token,taskDiskPath(file));
    taskDraftFiles.set(file.id,{file,owner:uploadOwner(user),expires:Date.now()+uploadSessionLifetime});
    return json(res,200,{id:file.id,href:upload.href,method:upload.method});
  }
  const item=taskDraftFiles.get(id);
  if(!item||item.owner!==uploadOwner(user)||item.expires<Date.now())return json(res,404,{error:'Загрузите файл заново'});
  const meta=await diskMetadata(token,taskDiskPath(item.file));
  if(meta.size!==item.file.size||meta.antivirus_status==='infected')return json(res,400,{error:'Файл не прошёл проверку на Диске'});
  item.ready=true;
  return json(res,200,{ok:true});
}

async function handleUploads(req,res,url){
  const user=session(req);if(!user)return json(res,401,{error:'Войдите в кабинет'});
  if(url.pathname.startsWith('/api/uploads/task/')){
    try{return await handleTaskFile(req,res,url,user)}
    catch{if(res.headersSent)return res.destroy();return json(res,502,{error:'Яндекс Диск недоступен. Повторите попытку'})}
  }
  if(req.method==='POST'&&url.pathname==='/api/uploads/init'){
    let body;try{body=await readBody(req,12000)}catch{return json(res,400,{error:'Неверные данные файла'})}
    let description;try{description=validateUploadDescription({name:body.name,size:body.size,type:body.type,purpose:body.purpose||(body.target==='message'?'message-file':'order-file')})}catch(error){return json(res,error.message.includes('200 МБ')?413:400,{error:error.message})}
    if(description.purpose==='quality-photo'&&(body.target!=='order'||user.role!=='technician'))return json(res,403,{error:'Фото ОТК добавляет главный техник'});
    if(body.target==='message'&&description.purpose!=='message-file')return json(res,400,{error:'Неверное назначение файла'});
    if(body.target==='clinic-order-draft'){
      if(user.role!=='clinic'||description.purpose!=='order-file'||!portalClient(user.subjectId))return json(res,403,{error:'Доступ запрещён'});
      try{return json(res,200,await beginClinicDraftUpload(user,description))}
      catch(error){console.error('Clinic draft upload init failed:',error.message);return json(res,502,{error:'Не удалось подготовить загрузку на Яндекс Диск'})}
    }
    const target=body.target==='message'?'message':'order';
    if(target==='order'){
      const order=portalSnapshot().orders.find(item=>item.id===String(body.orderId||''));
      if(!canAccessOrder(user,order))return json(res,404,{error:'Заказ не найден'});
      if(description.purpose==='result-photo'&&(user.role==='clinic'||!['.jpg','.jpeg','.png',...rawPhotoExtensions].includes(description.ext)))return json(res,403,{error:'Фото результата может добавить только лаборатория в формате JPG, PNG или RAW'});
      if(description.purpose==='source-photo'&&(order.productionType!=='analog'||user.role!=='technician'||!['.jpg','.jpeg','.png','.webp',...rawPhotoExtensions].includes(description.ext)))return json(res,403,{error:'Исходные фото доступны только для аналогового заказа и только главному технику в формате JPG, PNG, WebP или RAW'});
      if(description.purpose==='cad-review'&&!supportsCadReview(order))return json(res,409,{error:'Для этой услуги согласование CAD не требуется'});
      if(description.purpose==='cad-review'&&hasSiblingCad(order))return json(res,409,{error:'Для пациента уже загружен CAD. Используйте один CAD на весь заказ'});
      if(description.purpose==='result-photo'&&user.role==='worker'&&portalSnapshot().orderOverrides[order.id]?.stage!=='Контроль качества')return json(res,409,{error:'Фото результата можно добавить на этапе контроля качества'});
      if(description.purpose==='cad-review'&&user.role!=='technician'&&(user.role!=='worker'||!isCadOperatorEmployee(portalEmployee(user.subjectId))||(portalSnapshot().orderOverrides[order.id]?.cadOperator||portalSnapshot().orderOverrides[order.id]?.assignee)!==portalEmployee(user.subjectId)?.originalName||portalSnapshot().orderOverrides[order.id]?.stage!=='Моделирование'))return json(res,409,{error:'CAD-файл можно отправить только CAD оператору на этапе «Моделирование»'});
      if(description.purpose==='quality-photo'&&portalSnapshot().orderOverrides[order.id]?.stage!=='Контроль качества')return json(res,409,{error:'Заказ больше не находится на ОТК'});
      if(description.purpose!=='order-file'&&duplicateOrderFile(order.id,description))return json(res,409,{error:`Файл «${description.name}» уже загружен в этот заказ`});
      const item={...description,target,orderId:order.id,clinicId:order.clinicId,owner:uploadOwner(user),actorRole:user.role};
      try{
        if(item.purpose==='order-file'){
          const hash=body.sha256;
          if(hash!==undefined&&!/^[a-f0-9]{64}$/.test(hash))return json(res,400,{error:'Неверная контрольная сумма'});
          const existing=await existingDiskUpload(item,hash,actorName(user));
          if(existing)return json(res,200,existing);
        }
        return json(res,200,await beginDiskUpload(item));
      }catch(error){console.error('Yandex Disk upload init failed:',error.message);return json(res,502,{error:'Не удалось подготовить загрузку на Яндекс Диск'})}
    }
    const clinicId=user.role==='clinic'?user.subjectId:String(body.clinicId||'');
    if(!['clinic','technician'].includes(user.role)||!portalClient(clinicId))return json(res,404,{error:'Клиника не найдена'});
    try{return json(res,200,await beginDiskUpload({...description,target,clinicId,owner:uploadOwner(user),actorRole:user.role}))}catch(error){console.error('Yandex Disk message upload init failed:',error.message);return json(res,502,{error:'Не удалось подготовить загрузку на Яндекс Диск'})}
  }
  const match=url.pathname.match(/^\/api\/uploads\/([a-f0-9]{36})\/complete$/);
  const draftDelete=req.method==='DELETE'&&url.pathname.match(/^\/api\/uploads\/([a-f0-9]{36})$/);
  if(draftDelete)return handleClinicDraftUpload(req,res,user,clinicDraftUploads.get(draftDelete[1]));
  if(match&&req.method==='POST'){
    const draft=clinicDraftUploads.get(match[1]);
    if(draft)return handleClinicDraftUpload(req,res,user,draft);
    const item=diskUploadSessions.get(match[1]);
    if(!item||item.expiresAt<Date.now()||item.owner!==uploadOwner(user))return json(res,404,{error:'Ссылка загрузки истекла'});
    if(item.target==='order'&&!canAccessOrder(user,portalSnapshot().orders.find(order=>order.id===item.orderId)))return json(res,404,{error:'Заказ не найден'});
    if(item.confirmed)return json(res,200,item.confirmed);
    if(item.completing)return json(res,409,{error:'Загрузка уже обрабатывается'});item.completing=true;
    try{
      const ordinary=item.target==='order'&&item.purpose==='order-file';
      const result=ordinary?await confirmStoredOrderFile(item,actorName(user)):await completeDiskUpload(item,actorName(user));
      if(ordinary)item.confirmed=result;else diskUploadSessions.delete(item.id);
      return json(res,201,result);
    }
    catch(error){item.completing=false;console.error('Yandex Disk upload completion failed:',error.message);return json(res,error.status===409?409:400,{error:error.message||'Не удалось подтвердить загрузку'})}
  }
  return json(res,404,{error:'Не найдено'});
}
const cadFileRemovalLocks=new Set();
async function removeCadOrderFile(user,record){
 const {orderId,file}=record,snapshot=portalSnapshot(),order=snapshot.orders.find(item=>item.id===orderId),employee=user.role==='worker'?portalEmployee(user.subjectId):null;
 const reason=cadFileRemovalReason(user,order,file,snapshot,employee,isCadOperatorEmployee(employee));
 if(reason){const error=new Error(reason);error.status=403;throw error;}
 if(cadFileRemovalLocks.has(file.id)){const error=new Error('Файл уже удаляется');error.status=409;throw error;}
 cadFileRemovalLocks.add(file.id);
 const token=readIntegrationSecret('yandexDiskToken'),archivePath=`/removed-cad/${orderId}/${file.id}/${path.basename(file.name)}`;let moved=false,committed=false;
 try{
  if(file.storage==='yandex-disk'){
   if(!token)throw new Error('Яндекс Диск не подключён. Повторите удаление позже');
   await moveDiskResource(token,file.diskPath,archivePath);moved=true;
  }
  const next=cadFileRemovalOverrides(order,file,snapshot,actorName(user),new Date().toISOString());
  await replacePortalCollection('orderOverrides',next,{role:user.role,name:actorName(user)},{expectedVersion:snapshot.collectionVersions?.orderOverrides||0});
  committed=true;
  // The database tombstone is authoritative, including after a metadata write failure or restart.
  orderFiles[orderId]=(orderFiles[orderId]||[]).filter(item=>item.id!==file.id);
  await persistOrderFiles().catch(error=>console.error('Removed CAD metadata save failed:',error.message));
  for(const [key,link] of cadPreviewLinks)if(link.fileId===file.id)cadPreviewLinks.delete(key);
  const cached=cadHtmlCache.get(file.id);if(cached){cadHtmlCacheBytes-=cached.size;cadHtmlCache.delete(file.id);}
  return {ok:true,deletedFileId:file.id,orderOverrides:(await portalViewForUser(user)).orderOverrides};
 }catch(error){
  if(moved&&!committed)await moveDiskResource(token,archivePath,file.diskPath).catch(rollback=>console.error('CAD archive rollback failed:',rollback.message));
  if(error.message==='collection_conflict'){error.status=409;error.message='Данные заказа изменились. Обновите страницу и повторите удаление';}
  throw error;
 }finally{cadFileRemovalLocks.delete(file.id);}
}
function orderIdFromFileRoute(pathname){return pathname.match(/^\/api\/orders\/([A-Za-z0-9_-]{1,80})\/files$/)?.[1]||''}
async function handleOrderFiles(req,res,url){
  const user=session(req);if(!user)return json(res,401,{error:'Войдите в кабинет'});
  const orderId=orderIdFromFileRoute(url.pathname);
  if(orderId){
    const order=portalSnapshot().orders.find(item=>item.id===orderId);
    if(!canAccessOrder(user,order))return json(res,404,{error:'Заказ не найден'});
    if(req.method==='GET'){
      let folderUrl='';
      const snapshot=portalSnapshot(),fileIds=relatedFileOrderIds(order,snapshot.orders,{all:user.role!=='worker'}),approved=approvedWorkerCadFile(user,order,snapshot);
      const cadEmployee=user.role==='worker'?portalEmployee(user.subjectId):null;
      if(order.parentOrderId&&isCadOperatorEmployee(cadEmployee)){
        for(const sibling of snapshot.orders.filter(item=>item.parentOrderId===order.parentOrderId)){
          const detail=snapshot.orderOverrides[sibling.id]||{};
          if((detail.cadOperator||detail.assignee)===cadEmployee.originalName&&!fileIds.includes(sibling.id))fileIds.push(sibling.id);
        }
      }
      if(approved&&!fileIds.includes(approved.orderId))fileIds.push(approved.orderId);
      for(const id of fileIds)try{await ensureOrderFilesOnDisk(id)}catch(error){console.error('Order file migration failed:',error.message)}
      try{folderUrl=await ensurePublicOrderFolder(order.parentOrderId||orderId)}catch(error){console.error('Yandex Disk folder publication failed:',error.message)}
      const rawFiles=[...new Map(fileIds.flatMap(id=>(orderFiles[id]||[]).filter(file=>canAccessOrderFile(user,{orderId:id,file},snapshot))).map(file=>[file.id,file])).values()];
      for(const file of rawFiles.filter(item=>item.purpose==='cad-review'&&path.extname(item.name).toLowerCase()==='.html'))void readCadHtml({file}).catch(error=>console.error('CAD prefetch failed:',error.message));
      const visibleFiles=rawFiles.map(file=>{const {id,name,size,type,uploadedAt,uploadedBy,purpose}=file,ownerId=fileIds.find(key=>(orderFiles[key]||[]).some(item=>item.id===id)),owner=snapshot.orders.find(item=>item.id===ownerId),employee=user.role==='worker'?portalEmployee(user.subjectId):null;return {id,name,size,type,uploadedAt,uploadedBy,purpose:purpose||'order-file',submitOrderId:purpose==='cad-review'&&isCadOperatorEmployee(employee)&&(snapshot.orderOverrides[ownerId]?.cadOperator||snapshot.orderOverrides[ownerId]?.assignee)===employee.originalName&&snapshot.orderOverrides[ownerId]?.stage==='Моделирование'?ownerId:undefined,canDeleteCad:!cadFileRemovalReason(user,owner,file,snapshot,employee,isCadOperatorEmployee(employee))};});
      return json(res,200,{folderUrl,files:visibleFiles});
    }
    if(req.method!=='POST')return json(res,405,{error:'Метод не поддерживается'});
    return json(res,410,{error:'Загружайте файлы через Яндекс Диск'});
    /* Legacy local upload code is intentionally unreachable. */
    const name=decodeURIComponent(String(req.headers['x-upload-name']||'')).replace(/[\\/\\0-\\x1f]/g,'_').trim().slice(0,180);
    const ext=path.extname(name).toLowerCase();
    const purpose=String(req.headers['x-file-purpose']||'order-file');
    if(!['order-file','result-photo','source-photo','cad-review'].includes(purpose))return json(res,400,{error:'Неизвестный тип файла'});
    if(purpose==='result-photo'&&(user.role==='clinic'||!['.jpg','.jpeg','.png',...rawPhotoExtensions].includes(ext)))return json(res,403,{error:'Фото результата может добавить только лаборатория в формате JPG, PNG или RAW'});
    if(purpose==='source-photo'&&(order.productionType!=='analog'||user.role!=='technician'||!['.jpg','.jpeg','.png','.webp',...rawPhotoExtensions].includes(ext)))return json(res,403,{error:'Исходные фото доступны только для аналогового заказа и только главному технику в формате JPG, PNG, WebP или RAW'});
    if(purpose==='result-photo'&&user.role==='worker'&&portalSnapshot().orderOverrides[orderId]?.stage!=='Контроль качества')return json(res,409,{error:'Фото результата можно добавить на этапе контроля качества'});
    if(purpose==='cad-review'&&!supportsCadReview(order))return json(res,409,{error:'Для этой услуги согласование CAD не требуется'});
    if(purpose==='cad-review'&&hasSiblingCad(order))return json(res,409,{error:'Для пациента уже загружен CAD. Используйте один CAD на весь заказ'});
    if(ext==='.html'&&purpose!=='cad-review'||purpose==='cad-review'&&ext!=='.html')return json(res,400,{error:'Для согласования CAD нужен HTML-файл'});
    if(purpose==='cad-review'&&user.role!=='technician'&&(user.role!=='worker'||!isCadOperatorEmployee(portalEmployee(user.subjectId))||(portalSnapshot().orderOverrides[orderId]?.cadOperator||portalSnapshot().orderOverrides[orderId]?.assignee)!==portalEmployee(user.subjectId)?.originalName||portalSnapshot().orderOverrides[orderId]?.stage!=='Моделирование'))return json(res,409,{error:'CAD-файл можно отправить только CAD оператору на этапе «Моделирование»'});
    const allowed=sharedAttachmentTypes;
    if(!name||!allowed[ext])return json(res,400,{error:'Формат файла не поддерживается'});
    const type=String(req.headers['content-type']||'').split(';')[0].toLowerCase();
    if(type&&type!=='application/octet-stream'&&type!==allowed[ext])return json(res,400,{error:'Тип файла не совпадает с расширением'});
    let data;try{data=await readRaw(req,maximumAttachmentSize)}catch(error){return json(res,error.message==='too_large'?413:400,{error:error.message==='too_large'?'Файл больше 200 МБ':'Не удалось прочитать файл'})}
    if(!data.length)return json(res,400,{error:'Файл пустой'});
    if(!validAttachmentSignature(ext,data))return json(res,400,{error:'Содержимое файла не соответствует его формату'});
    const id=randomBytes(18).toString('hex');
    try{
      await fs.promises.mkdir(uploadDir,{recursive:true,mode:0o700});
      await fs.promises.writeFile(path.join(uploadDir,id),data,{flag:'wx',mode:0o600});
      const record={id,name,size:data.length,type:allowed[ext],uploadedAt:new Date().toISOString(),uploadedBy:actorName(user),purpose};
      orderFiles[orderId]=[...(orderFiles[orderId]||[]),record];await persistOrderFiles();
      await recordPortalEvent(orderId,{role:user.role,name:actorName(user)},'file_uploaded',{summary:purpose==='result-photo'?'Добавлено фото готовой работы':'Добавлен файл к заказу',fileName:name,purpose,clinicId:order.clinicId}).catch(()=>{});
      return json(res,201,{file:record});
    }catch{return json(res,500,{error:'Не удалось сохранить файл'})}
  }
  const match=url.pathname.match(/^\/api\/order-files\/([a-f0-9]{36})$/);
  if(match&&req.method==='DELETE'){
    const record=Object.entries(orderFiles).flatMap(([orderId,files])=>files.filter(file=>file.id===match[1]).map(file=>({orderId,file})))[0];
    if(!record||!canAccessOrderFile(user,record))return json(res,404,{error:'Файл не найден'});
    try{return json(res,200,await removeCadOrderFile(user,record));}catch(error){console.error('CAD removal failed:',error.message);return json(res,error.status||503,{error:error.message||'Не удалось удалить HTML-файл'});}
  }
  if(match&&req.method==='GET'){
    const record=Object.entries(orderFiles).flatMap(([id,files])=>files.filter(file=>file.id===match[1]).map(file=>({orderId:id,file})))[0];
    if(!record||!canAccessOrderFile(user,record))return json(res,404,{error:'Файл не найден'});
    if(url.searchParams.get('content')==='1'){
      if(record.file.purpose!=='cad-review'||path.extname(record.file.name).toLowerCase()!=='.html')return json(res,403,{error:'Предпросмотр доступен только для CAD HTML'});
      try{
        const html=await readCadHtml(record),headers={'Content-Type':'text/html; charset=utf-8','Content-Length':Buffer.byteLength(html,'utf8'),'Content-Disposition':`inline; filename*=UTF-8''${encodeURIComponent(record.file.name)}`,'Cache-Control':'private, max-age=60','X-Content-Type-Options':'nosniff'};
        res.writeHead(200,headers);res.end(html);return;
      }catch(error){console.error('CAD preview load failed:',error.message);return json(res,504,{error:'Не удалось быстро загрузить CAD. Повторите открытие ещё раз.'})}
    }
    if(record.file.storage==='yandex-disk'){
      try{if(url.searchParams.get('download')==='1')return await streamDiskRecord(res,record.file);const href=await signedDiskRecordUrl(record.file);if(url.searchParams.get('link')==='1')return json(res,200,{url:href,name:record.file.name,type:record.file.type});res.writeHead(302,{Location:href,'Cache-Control':'private, no-store'});return res.end()}
      catch{return json(res,404,{error:'Файл не найден на Яндекс Диске'})}
    }
    try{const data=await fs.promises.readFile(path.join(uploadDir,record.file.id));res.writeHead(200,{'Content-Type':record.file.type,'Content-Length':data.length,'Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(record.file.name)}`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});return res.end(data)}catch{return json(res,404,{error:'Файл не найден'})}
  }
  return json(res,404,{error:'Не найдено'});
}

async function handleOrderConfirmation(req,res,url){
 const user=session(req);if(!user)return json(res,401,{error:'Войдите в кабинет'});
 if(user.role!=='technician')return json(res,403,{error:'Подтверждать заказ может только главный техник'});
 if(req.method!=='POST')return json(res,405,{error:'Метод не поддерживается'});
 const id=url.pathname.match(/^\/api\/orders\/([A-Za-z0-9_-]{1,80})\/confirm$/)?.[1],snapshot=portalSnapshot(),order=snapshot.orders.find(item=>item.id===id);
 if(!order)return json(res,404,{error:'Заказ не найден'});
 if(isLabWork(order))return json(res,409,{error:'Подтвердите главный заказ. Подзаказы подтверждаются вместе с ним.'});
 if(order.status==='Отменён'||snapshot.orderOverrides[id]?.stage==='Отменён')return json(res,409,{error:'Отменённый заказ подтвердить нельзя'});
 const works=isLabGroup(order)?snapshot.orders.filter(item=>item.parentOrderId===id):[order];
 const pending=works.filter(item=>isAwaitingConfirmation(snapshot.orderOverrides[item.id]));
 if(!pending.length)return json(res,200,{ok:true,alreadyConfirmed:true});
 for(const work of pending){const issue=orderDeadlineValidation(work);if(issue)return json(res,409,{error:issue});}
 const at=new Date().toISOString(),overrides={...snapshot.orderOverrides};
 for(const work of pending)overrides[work.id]={...overrides[work.id],...afterProductionStep(work,'intake',at),confirmedAt:at};
 overrides[id]={...overrides[id],confirmedAt:at,...(order.urgent?{urgencyDecision:{status:'approved',date:order.date,requestedDate:order.urgency?.requestedDate||order.date,at,by:actorName(user)}}:{})};
 try{
  await replacePortalCollection('orderOverrides',overrides,{role:user.role,name:actorName(user)},{expectedVersion:snapshot.collectionVersions?.orderOverrides||0});
  return json(res,200,{ok:true});
 }catch(error){return json(res,error.message==='collection_conflict'?409:500,{error:error.message==='collection_conflict'?'Данные изменились. Обновите страницу и повторите подтверждение.':'Не удалось сохранить подтверждение заказа'});}
}

async function handleGroupCadAssignment(req,res,url){
 const user=session(req);if(!user)return json(res,401,{error:'Войдите в кабинет'});
 if(user.role!=='technician')return json(res,403,{error:'Назначать CAD-оператора может только главный техник'});
 if(req.method!=='POST')return json(res,405,{error:'Метод не поддерживается'});
 let body;try{body=await readBody(req,4000)}catch{return json(res,400,{error:'Неверные данные назначения'})}
 const role=url.pathname.endsWith('/group-cad')?'cad':body?.role;
 if(!['cad','preprod','frame','category1','painter'].includes(role))return json(res,400,{error:'Выберите специализацию'});
 if(typeof body?.name!=='string')return json(res,400,{error:'Выберите специалиста'});
 const name=body.name,snapshot=portalSnapshot(),id=url.pathname.split('/')[3],parent=snapshot.orders.find(o=>o.id===id);
 if(!isLabGroup(parent))return json(res,404,{error:'Главный заказ не найден'});
 if(role==='cad'&&name&&![...snapshot.employees,...chiefWorkbenches].some(e=>e.originalName===name&&e.status==='active'&&!e.deleted&&isCadOperatorEmployee(e)))return json(res,400,{error:'CAD-оператор недоступен'});
 if(['Отменён','Принято доктором','В доставке','Работа принята'].includes(snapshot.orderOverrides[id]?.stage))return json(res,409,{error:'Заказ уже завершён или отменён'});
 try{
  const {changes,count}=groupCadAssignmentChanges(snapshot,parent,name,role,body.revisions);
  if(Object.keys(changes).length)await replacePortalCollection('orderOverrides',{...snapshot.orderOverrides,...changes},{role:user.role,name:actorName(user)},{expectedVersion:snapshot.collectionVersions?.orderOverrides||0});
  return json(res,200,{ok:true,count,orderOverrides:(await portalViewForUser(user)).orderOverrides});
 }catch(error){
  if(error.status)return json(res,error.status,{error:error.message});
  if(error.message==='collection_conflict')return json(res,409,{error:'Заказ изменился. Обновите страницу и повторите назначение.'});
  return json(res,500,{error:'Не удалось сохранить назначение специалиста.'});
 }
}

async function handleGroupDelivery(req,res,url){
 const user=session(req);if(!user)return json(res,401,{error:'Войдите в кабинет'});
 if(user.role!=='technician')return json(res,403,{error:'Доступ запрещён'});
 if(req.method!=='POST')return json(res,405,{error:'Метод не поддерживается'});
 const id=url.pathname.match(/^\/api\/orders\/([A-Za-z0-9_-]{1,80})\/delivery$/)?.[1],snapshot=portalSnapshot(),parent=snapshot.orders.find(o=>o.id===id);
 if(!isLabGroup(parent))return json(res,404,{error:'Заказ не найден'});
 if(snapshot.orderOverrides[id]?.groupDeliveryAt)return json(res,200,{ok:true});
 if(!parent.labWorkIds.every(id=>productionReadyForDelivery(snapshot.orders.find(work=>work.id===id),snapshot.orderOverrides[id]||{})))return json(res,409,{error:'Сначала завершите все работы и подтвердите финальную ОТК там, где она включена в маршруте'});
 try{await replacePortalCollection('orderOverrides',{...snapshot.orderOverrides,[id]:{...snapshot.orderOverrides[id],groupDeliveryAt:new Date().toISOString()}},{role:'technician',name:actorName(user)},{expectedVersion:snapshot.collectionVersions?.orderOverrides||0});return json(res,200,{ok:true});}
 catch(error){return json(res,error.message==='collection_conflict'?409:500,{error:'Данные изменились. Обновите страницу и повторите действие.'});}
}

function orderMillingIdFromRoute(pathname){
  return pathname.match(/^\/api\/orders\/([A-Za-z0-9_-]{1,80})\/milling$/)?.[1]||'';
}

async function handleOrderAssignment(req,res,url){
 const user=session(req);if(!user)return json(res,401,{error:'Войдите в кабинет'});
 if(user.role!=='technician')return json(res,403,{error:'Сотрудников назначает главный техник'});
 if(req.method!=='POST')return json(res,405,{error:'Метод не поддерживается'});
 let input;try{input=await readBody(req,4000)}catch{return json(res,400,{error:'Неверные данные назначения'})}
 const id=url.pathname.match(/^\/api\/orders\/([A-Za-z0-9_-]{1,80})\/assignment$/)?.[1]||'';
 try{
  for(let attempt=0;attempt<3;attempt++){
   const snapshot=portalSnapshot(),skip=input?.action==='skip';
   const assignment=skip?null:orderAssignmentUpdate(snapshot,id,input);
   const changes=skip?skipAssignmentStages(snapshot,id,input):{[id]:assignment.next};
   try{
    await replacePortalCollection('orderOverrides',{...snapshot.orderOverrides,...changes},{role:'technician',name:actorName(user)},{expectedVersion:snapshot.collectionVersions?.orderOverrides||0});
    const saved=portalSnapshot().orderOverrides[id];
    if(assignment&&!samePortalValue(saved,assignment.before))void employeeTelegramBridge?.notifyAssignment(assignment.order,saved,assignment.before).catch(error=>console.error('Employee Telegram assignment notification failed:',error.message));
    const fresh=await portalViewForUser(user,'compact');
    return json(res,200,{ok:true,orders:fresh.orders,orderOverrides:fresh.orderOverrides,employees:fresh.employees,collectionVersions:fresh.collectionVersions});
   }catch(error){if(error.message!=='collection_conflict'||attempt===2)throw error;}
  }
 }catch(error){return json(res,error.status||409,{code:error.code||'assignment_conflict',error:error.message==='collection_conflict'?'Данные обновляются. Повторите назначение.':error.message||'Не удалось назначить сотрудника'});}
}

function camMillingActorOrder(snapshot,id,actor){
 const employee=[...snapshot.employees,...chiefWorkbenches].find(item=>item.id===actor.employeeId&&item.status==='active'&&!item.deleted);
 const order=snapshot.orders.find(item=>item.id===id),detail=snapshot.orderOverrides[id]||{};
 if(!employee||employeeFlowRole(employee)!=='cam'||!order||(detail.frameTechnician||detail.technician)!==employee.originalName)throw Object.assign(new Error('Действие доступно только назначенному CAM-оператору'),{status:403});
 return {employee,order:{...order,...detail},detail};
}
function camMillingRecipient(snapshot,id,actor){
 const {employee}=camMillingActorOrder(snapshot,id,actor);
 const email=String(workerAccountProfile(employee.id).email||'').trim().toLowerCase();
 if(!validEmail(email))throw Object.assign(new Error('У назначенного CAM-оператора не указан email для входа. Главному технику нужно настроить доступ сотрудника.'),{status:409});
 return email;
}

const millingUsesOrder=order=>camMethodForOrder(order)==='milling'&&routeForOrder(order).flow.includes('cam');
const sharedMillingHandoff=createMillingHandoff({
 snapshot:portalSnapshot,
 saveOverrides:async(patch,actor)=>{for(let attempt=0;attempt<3;attempt++){const current=portalSnapshot();try{return await replacePortalCollection('orderOverrides',patch(current.orderOverrides),actor,{expectedVersion:current.collectionVersions?.orderOverrides||0})}catch(error){if(error.message!=='collection_conflict'||attempt===2)throw error}}},
 migrateFiles:ensureOrderFilesOnDisk,
 getFiles:id=>orderFiles[id]||[],
 usesMilling:millingUsesOrder,
 mailFor:(snapshot,id,input)=>confirmedMillingMail(snapshot,id,input,millingUsesOrder),
 cadReady:cadReadyForProduction,requiresApproval:requiresDoctorCadApproval,
 authorize:(snapshot,id,actor)=>{const {order}=camMillingActorOrder(snapshot,id,actor);if(!camCanSendMilling(order))throw Object.assign(new Error('Сначала примите заказ в работу в кабинете CAM-оператора'),{status:409});camMillingRecipient(snapshot,id,actor);},
 createId:()=>randomBytes(16).toString('hex'),
 preparePackage:async(order,sourceFiles)=>{
  const token=readIntegrationSecret('yandexDiskToken');if(!token)throw Object.assign(new Error('Яндекс Диск не подключён'),{status:503});
  const folder=orderMillingFolder(order.id);await ensureDiskFolder(token,folder);
  const fileNames=[],usedNames=new Set();
  for(const source of sourceFiles){const base=cleanUploadName(path.basename(source.name))||'файл';let name=base,index=2;while(usedNames.has(name))name=`${path.parse(base).name}-${index++}${path.extname(base)}`;usedNames.add(name);fileNames.push(name);await copyDiskResource(token,source.diskPath,`${folder}/${name}`,{overwrite:true});}
  return {folderUrl:await publishDiskResource(token,folder),fileNames};
 },
 sendPackage:(order,prepared,{id,actor,subject})=>sendTextEmail({to:camMillingRecipient(portalSnapshot(),id,actor),subject,text:`Заказ ${order.id} целиком\n\nПапка фрезеровки на Яндекс Диске:\n${prepared.folderUrl}\n`}),
 recordEvent:recordPortalEvent
});
async function handleOrderMilling(req,res,url){
 const user=session(req);if(!user)return json(res,401,{error:'Войдите в кабинет'});
 if(user.role!=='worker')return json(res,403,{error:'Фрезеровкой управляет назначенный CAM-оператор в своём кабинете'});
 if(req.method!=='POST')return json(res,405,{error:'Метод не поддерживается'});
 try{
  const id=orderMillingIdFromRoute(url.pathname),actor={role:'worker',name:actorName(user),employeeId:user.subjectId};
  if(url.searchParams.get('action')==='complete'){
   for(let attempt=0;attempt<3;attempt++){
    const snapshot=portalSnapshot(),{order,detail,employee}=camMillingActorOrder(snapshot,id,actor);
    if(detail.milling?.completedAt&&detail.stage==='Контроль качества'&&detail.qualityRequest?.kind==='cam'&&detail.qualityRequest.employeeId===employee.id)return json(res,200,{ok:true});
    if(!camCanCompleteMilling(order))return json(res,409,{error:'Сначала примите заказ и успешно отправьте файлы на фрезеровку'});
    const next=camAfterMilling(detail,new Date().toISOString(),employee);
    try{
     await replacePortalCollection('orderOverrides',{...snapshot.orderOverrides,[id]:next},actor,{expectedVersion:snapshot.collectionVersions?.orderOverrides||0});
     await recordPortalEvent(id,actor,'quality_check_requested',{summary:'CAM оператор завершил фрезеровку и передал работу главному технику на ОТК'}).catch(()=>{});
     return json(res,200,{ok:true});
    }catch(error){if(error.message!=='collection_conflict'||attempt===2)throw error;}
   }
  }
  const snapshot=portalSnapshot(),{order}=camMillingActorOrder(snapshot,id,actor);
  if(!camCanSendMilling(order))return json(res,409,{error:'Сначала примите заказ в работу в кабинете CAM-оператора'});
  camMillingRecipient(snapshot,id,actor);
  if(url.searchParams.get('action')==='preview')return json(res,200,millingMailPreview(snapshot,id,millingUsesOrder));
  let body;try{body=await readBody(req,8000)}catch{return json(res,400,{error:'Не удалось прочитать тему письма'})}
  return json(res,200,await sharedMillingHandoff(id,actor,{subject:body?.subject,previewToken:body?.previewToken,resend:url.searchParams.get('resend')==='true',previousRequestId:url.searchParams.get('previousRequestId')||''}));
 }
 catch(error){console.error('Shared milling handoff failed:',error.message);return json(res,error.status||502,{...(error.code?{code:error.code}:{}),error:error.message||'Не удалось отправить заказ на фрезеровку'});}
}

async function handleCadReview(req,res,url){
  const user=session(req);if(!user)return json(res,401,{error:'Войдите в кабинет'});
  if(req.method!=='POST')return json(res,405,{error:'Метод не поддерживается'});
  const orderId=url.pathname.match(/^\/api\/orders\/([A-Za-z0-9_-]{1,80})\/cad-review$/)?.[1]||'',snapshot=portalSnapshot();
  const order=snapshot.orders.find(item=>item.id===orderId);if(!order)return json(res,404,{error:'Заказ не найден'});
  const details=snapshot.orderOverrides[orderId]||{},now=new Date().toISOString();
  if(!supportsCadReview({...order,...details}))return json(res,409,{error:'Для этой услуги согласование CAD не требуется'});
  if(isLabGroup(order))return json(res,409,{error:'Выберите CAD конкретной услуги в общем заказе'});
  let body;try{body=await readBody(req,12000)}catch{return json(res,400,{error:'Неверные данные'})}
  if(body.action==='submit'){
    const employee=user.role==='worker'?portalEmployee(user.subjectId):null;
    if(!employee||!isCadOperatorEmployee(employee)||(details.cadOperator||details.assignee)!==employee.originalName)return json(res,403,{error:'CAD может отправить только назначенный CAD оператор'});
    if(details.cadReview?.status==='pending'&&details.cadReview.fileId===body.fileId)return json(res,200,{ok:true,orderOverride:details});
    if(cadProductionSiblings(order,snapshot).some(item=>{const review=snapshot.orderOverrides[item.id]?.cadReview;return review?.fileId&&!review.sharedFrom&&['pending','approved'].includes(review.status)}))return json(res,409,{error:'Общая модель уже передана на согласование'});
    if(details.cadReview?.status==='returned'&&details.cadReview.fileId===body.fileId)return json(res,409,{error:'Загрузите исправленную версию CAD'});
    if(details.stage!=='Моделирование')return json(res,409,{error:'CAD можно отправить только на этапе «Моделирование»'});
    const file=(orderFiles[orderId]||[]).find(item=>item.id===String(body.fileId||'')&&item.purpose==='cad-review'&&path.extname(item.name).toLowerCase()==='.html');
    if(!file)return json(res,404,{error:'CAD HTML не найден'});
    const review={status:'pending',fileId:file.id,fileName:file.name,sentAt:now,sentBy:employee.name,employeeId:employee.id,revision:Math.max(Number(details.cadReview?.revision)||0,Number(details.cadRevision)||0)+1,comment:''};
    const next={...snapshot.orderOverrides,[orderId]:{...details,stage:'Контроль качества',cadOperatorStatus:'ОТК',qualityRequest:{kind:'cad',employeeId:user.subjectId,requestedBy:employee.originalName,requestedByName:employee.name,requestedAt:now,next:order.doctorCadApproval===false?'Следующий этап производства':'CAD на согласование у врача'},cadReview:review}};
    try{
      await replacePortalCollection('orderOverrides',next,{role:'worker',name:employee.name},{expectedVersion:snapshot.collectionVersions?.orderOverrides||0});
      await recordPortalEvent(orderId,{role:'worker',name:employee.name},'cad_review_requested',{clinicId:order.clinicId,summary:`CAD передан главному технику на ОТК · версия ${review.revision}`,fileId:file.id,fileName:file.name}).catch(()=>{});
      return json(res,201,{ok:true,orderOverride:portalSnapshot().orderOverrides[orderId]});
    }catch(error){if(error.message==='collection_conflict')return json(res,409,{error:'Заказ обновился. Повторите отправку.'});console.error('CAD review submit failed:',error.message);return json(res,500,{error:'Не удалось отправить CAD на проверку главному технику'})}
  }
  if(user.chiefVisit||user.role!=='clinic'||order.clinicId!==user.subjectId)return json(res,403,{error:'Решение может принять только врач этой клиники'});
  try{
    const result=await saveClinicCadDecision(user.subjectId,orderId,body,user.displayName||portalClient(user.subjectId)?.contact||portalClient(user.subjectId)?.name||'Врач');
    return json(res,200,{ok:true,orderOverride:publicClinicOverride(result)});
  }catch(error){return json(res,error.status||500,{error:error.status?error.message:'Не удалось сохранить решение по CAD'})}
}

async function saveClinicCadDecision(clinicId,orderId,body,reviewer){
  const snapshot=portalSnapshot(),order=snapshot.orders.find(item=>item.id===orderId&&item.clinicId===clinicId);
  if(!order||isLabGroup(order))throw Object.assign(new Error('Заказ не найден'),{status:404});
  const details=snapshot.orderOverrides[orderId]||{},now=new Date().toISOString();
  if(!['approve','return'].includes(body.action))throw Object.assign(new Error('Неизвестное действие'),{status:400});
  if(!requiresDoctorCadApproval({...order,...details}))throw Object.assign(new Error('Для этого заказа согласование врача не требуется'),{status:409});
  if(details.stage!=='Согласование CAD'||details.cadReview?.status!=='pending')throw Object.assign(new Error('CAD уже рассмотрен или не отправлен на согласование'),{status:409});
  if(body.fileId&&(details.cadReview.fileId!==body.fileId||details.cadReview.revision!==body.revision))throw Object.assign(new Error('Уже доступна другая версия CAD'),{status:409});
  const comment=String(body.comment||'').replace(/[<>]/g,'').trim().slice(0,2000);
  if(body.action==='return'&&comment.length<5)throw Object.assign(new Error('Опишите, что нужно исправить'),{status:400});
  const attachmentIds=[...new Set(Array.isArray(body.attachments)?body.attachments.map(id=>String(id||'')).filter(Boolean).slice(0,10):[])];
  const orderAttachments=(orderFiles[orderId]||[]).filter(file=>attachmentIds.includes(file.id)&&file.purpose==='cad-review-attachment');
  if(orderAttachments.length!==attachmentIds.length)throw Object.assign(new Error('Не удалось проверить прикреплённые файлы'),{status:400});
  const approved=body.action==='approve',review={...details.cadReview,status:approved?'approved':'returned',returnedByRole:approved?'':'clinic',reviewedByRole:'clinic',reviewedAt:now,reviewedBy:reviewer,comment:approved?'':comment,...(orderAttachments.length?{attachments:orderAttachments.map(publicUploadRecord)}:{})};
  const parentId=order.parentOrderId||order.id;
  const cadTargets=snapshot.orders.filter(item=>item.id===order.id||item.parentOrderId===parentId);
  const sourceId=details.cadReview.sharedFrom||order.id;
  const source=cadTargets.find(target=>target.id===sourceId);
  if(!source||snapshot.orderOverrides[sourceId]?.cadReview?.fileId!==details.cadReview.fileId)throw Object.assign(new Error('Общий CAD изменился. Обновите заказ и повторите решение.'),{status:409});
  delete review.sharedFrom;
  const next={...snapshot.orderOverrides};
  for(const target of cadTargets){
    const targetDetails=snapshot.orderOverrides[target.id]||{};
    const targetReview=target.id===sourceId?review:{...review,sharedFrom:sourceId};
    next[target.id]={...targetDetails,...cadDecisionChange({...target,...targetDetails},approved,targetReview)};
  }
  try{
    await replacePortalCollection('orderOverrides',next,{role:'clinic',name:reviewer},{expectedVersion:snapshot.collectionVersions?.orderOverrides||0});
  }catch(error){
    if(error.message==='collection_conflict')throw Object.assign(new Error('Заказ изменился. Проверьте текущий статус CAD.'),{status:409});
    throw error;
  }
    await recordPortalEvent(orderId,{role:'clinic',name:reviewer},approved?'cad_review_approved':'cad_review_returned',{clinicId:order.clinicId,summary:approved?'CAD подтверждён врачом':`CAD возвращён моделировщику: ${comment}`,comment}).catch(()=>{});
    for(const target of cadTargets.filter(item=>item.id!==orderId))await recordPortalEvent(target.id,{role:'clinic',name:reviewer},approved?'cad_review_approved':'cad_review_returned',{clinicId:target.clinicId,summary:approved?'Общий CAD подтверждён врачом':`Общий CAD возвращён моделировщику: ${comment}`,comment,sharedFrom:sourceId}).catch(()=>{});
  return portalSnapshot().orderOverrides[orderId];
}

async function handleOrderResource(req,res,url){
  const user=session(req);if(!user)return json(res,401,{error:'Войдите в кабинет'});
  if(user.role!=='technician')return json(res,403,{error:'Удалять заказы может только главный техник'});
  if(req.method!=='DELETE')return json(res,405,{error:'Метод не поддерживается'});
  const orderId=url.pathname.match(/^\/api\/orders\/([A-Za-z0-9_-]{1,80})$/)?.[1]||'';
  if(!orderId)return json(res,404,{error:'Заказ не найден'});
  try{const result=await deleteOrderWithFolder(user,orderId);return json(res,200,{ok:true,cleanupPending:Boolean(result.cleanupPending)})}
  catch(error){
    if(error.message==='not_found')return json(res,404,{error:'Заказ не найден'});
    if(error.message==='delete_group_required')return json(res,409,{error:'Удалите общий заказ клиники: отдельные работы связаны с его услугами'});
    if(error.message==='forbidden')return json(res,403,{error:'Доступ запрещён'});
    if(error.message==='disk_not_connected')return json(res,503,{error:'Яндекс Диск не подключён. Заказ не удалён'});
    console.error('Order and Yandex Disk folder deletion failed:',error.message);
    return json(res,502,{error:'Не удалось удалить папку на Яндекс Диске. Заказ сохранён'});
  }
}

async function persistNotificationReads(){
  notificationReadQueue=notificationReadQueue.catch(()=>{}).then(async()=>{
    await fs.promises.mkdir(path.dirname(notificationReadFile),{recursive:true,mode:0o700});
    await fs.promises.writeFile(notificationReadFile+'.tmp',JSON.stringify(notificationReads),{mode:0o600});
    await fs.promises.rename(notificationReadFile+'.tmp',notificationReadFile);
  });
  await notificationReadQueue;
}
function activeStaffPushRegistration(device){
 const current=sessionForKey(device?.sessionKey);
 if(!current||current.chiefVisit||device.recipientId!==`${current.role}:${current.subjectId}`)return false;
 if(current.role==='worker'){
  const worker=portalEmployee(current.subjectId);
  return worker?.status==='active'&&!worker.deleted&&!chiefWorkbenches.some(item=>item.id===current.subjectId);
 }
 return current.role==='technician'&&chiefMessageRecipients().some(chief=>chief.id===current.subjectId);
}
const staffChatPush=createStaffChatPush({
 file:path.join(process.env.DATA_DIR||path.join(root,'.data'),'staff-push-devices.json'),
 credentialsFile:process.env.FIREBASE_SERVICE_ACCOUNT_FILE||process.env.GOOGLE_APPLICATION_CREDENTIALS,
 isActive:activeStaffPushRegistration
});
const staffChats=createStaffChatStore({file:path.join(root,'.data','staff-chats.json'),snapshot:portalSnapshot,chiefs:chiefMessageRecipients,canAccessOrder,workerAvatar:id=>workerAccountProfile(id).avatar,onMessage:staffChatPush.send});
async function handleStaffChats(req,res,url){
 const user=session(req);if(!user)return json(res,401,{error:'Войдите в кабинет'});
 if(!['worker','technician'].includes(user.role))return json(res,403,{error:'Внутренняя переписка доступна только сотрудникам'});
 try{
  if(url.pathname==='/api/staff-chat/push-device'){
   if(!['PUT','DELETE'].includes(req.method))return json(res,405,{error:'Метод не поддерживается'});
   const key=sessionKey(req.headers['x-portal-token']);
   const recipientId=`${user.role}:${user.subjectId}`;
   if(!activeStaffPushRegistration({sessionKey:key,recipientId}))return json(res,403,{error:'Уведомления доступны только сотрудникам'});
   let body;
   try{body=await readBody(req,4096)}catch{return json(res,400,{error:'Неверные данные устройства'})}
   if(!isStaffPushToken(body?.token))return json(res,400,{error:'Неверный токен устройства'});
   if(req.method==='PUT')await staffChatPush.register(body.token,key,recipientId);
   else await staffChatPush.unregister(body.token,key);
   return json(res,200,{ok:true});
  }
  if(req.method==='POST'&&url.pathname==='/api/staff-chat/files/init'){
   const body=await readBody(req,12000),target=staffChats.uploadPair(user,body.peerId);let description;
   try{description=validateUploadDescription({...body,purpose:'message-file'})}catch(error){return json(res,error.message.includes('200 МБ')?413:400,{error:error.message})}
   const token=readIntegrationSecret('yandexDiskToken');if(!token)return json(res,503,{error:'Хранилище файлов пока недоступно. Попробуйте позже.'});
   const diskPath=`/Сотрудники/Рабочие диалоги/${target.participants.map(safeDiskSegment).join('/')}/${randomBytes(18).toString('hex')}-${description.name}`,upload=await createDiskUpload(token,diskPath),id=randomBytes(18).toString('hex');
   diskUploadSessions.set(id,{...description,...target,id,peerId:body.peerId,target:'staff-message',owner:uploadOwner(user),diskPath,expiresAt:Date.now()+uploadSessionLifetime});
   return json(res,200,{uploadId:id,href:upload.href,method:upload.method||'PUT'});
  }
  if(req.method==='POST'&&url.pathname==='/api/staff-chat/files/complete'){
   const body=await readBody(req,2000),item=diskUploadSessions.get(String(body.uploadId||''));
   if(!item||item.target!=='staff-message'||item.owner!==uploadOwner(user)||item.expiresAt<Date.now())return json(res,404,{error:'Загрузка не найдена. Выберите файл снова.'});
   staffChats.uploadPair(user,item.peerId);const metadata=await diskMetadata(readIntegrationSecret('yandexDiskToken'),item.diskPath);
   if(Number(metadata.size)!==item.size)return json(res,400,{error:'Файл загрузился не полностью. Повторите отправку.'});
   const attachment=await staffChats.registerFile(user,item.peerId,item);item.completed=true;return json(res,200,{attachment});
  }
  const fileMatch=url.pathname.match(/^\/api\/staff-chat\/files\/([a-f0-9]{36})$/);
  if(req.method==='GET'&&fileMatch){const file=staffChats.file(user,fileMatch[1]);try{return await streamDiskRecord(res,file)}catch{return json(res,404,{error:'Не удалось скачать файл. Попробуйте ещё раз.'})}}
  if(req.method==='GET'&&url.pathname==='/api/staff-chat/people')return json(res,200,{people:staffChats.directory(user,String(url.searchParams.get('orderId')||''))});
  if(req.method==='GET'&&url.pathname==='/api/staff-chat/conversations')return json(res,200,{conversations:staffChats.conversations(user)});
  if(req.method==='GET'&&url.pathname==='/api/staff-chat/thread'){
   const before=url.searchParams.has('before')?Number(url.searchParams.get('before')):Infinity,after=Number(url.searchParams.get('after')||0);
   if(before!==Infinity&&(!Number.isSafeInteger(before)||before<1)||!Number.isSafeInteger(after)||after<0)return json(res,400,{error:'Неверная страница переписки'});
   return json(res,200,staffChats.thread(user,String(url.searchParams.get('peerId')||''),{before,after}));
  }
  if(req.method==='POST'&&url.pathname==='/api/staff-chat/messages'){const body=await readBody(req,20000);return json(res,200,{message:await staffChats.send(user,body||{})})}
  if(req.method==='POST'&&url.pathname==='/api/staff-chat/read'){const body=await readBody(req,2000);return json(res,200,await staffChats.markRead(user,body?.peerId,body?.messageId))}
  return json(res,404,{error:'Не найдено'});
 }catch(error){return json(res,error.status||500,{error:error.status?error.message:'Не удалось обработать внутреннюю переписку'})}
}
// Only freshly committed events are eligible. Rebuilding a feed, logging in or
// restarting the service must never deliver the existing unread backlog.
const pendingNotices=new Map();
let noticeTimer;
// Reconcile committed history on restart as well as live transitions. A ledger outage
// must never undo an order transition or prevent the other notifications.
let deliveryRetry;
async function syncDeliveryExpenses(){
  try{
    const trips=deliveryTrips(portalSnapshot());
    if(trips.length)await financeLedger.syncDeliveries(trips);
  }catch{
    console.error('Delivery expense sync failed, retrying in one minute');
    if(!deliveryRetry)deliveryRetry=setTimeout(()=>{deliveryRetry=null;void syncDeliveryExpenses();},60000).unref();
  }
}
onCommittedNotices((events,previousTasks,tasks)=>{
  if(events.some(deliveryStage))void syncDeliveryExpenses();
  const recipients=staffChatPush.recipients();
  if(!recipients.size)return;
  const changes=new Map(events.map(event=>[event.id,
    event.action==='stage_changed'&&['Работа принята','Принято доктором'].includes(event.to)?'quality_check_approved':event.action
  ]));
  if(previousTasks){
    const before=new Map(previousTasks.map(task=>[task.id,task._notices]));
    for(const task of tasks){
      const old=before.get(task.id),meta=task._notices;
      if(!meta)continue;
      if(meta.assignedAt&&meta.assignedAt!==old?.assignedAt)changes.set('task-'+task.id+'-'+meta.assignedAt,'assignment');
      for(const entry of meta.history||[]){
        if(!old?.history?.some(item=>item.at===entry.at))changes.set('task-'+task.id+'-'+entry.at,'task_status');
      }
    }
  }
  if(!changes.size)return;
  for(const id of recipients){
    if(!pendingNotices.has(id))pendingNotices.set(id,new Map());
    for(const [key,action] of changes)pendingNotices.get(id).set(key,action);
  }
  // One CAD decision can be committed for several sibling works. Let the
  // website's grouping logic pick the visible notification for the group.
  if(!noticeTimer)noticeTimer=setTimeout(()=>{
    try{flushStaffNotices()}catch{console.error('Unable to process staff notices')}
  },400);
});

function flushStaffNotices(){
  noticeTimer=null;
  const pending=new Map(pendingNotices);
  pendingNotices.clear();
  const active=staffChatPush.recipients();
  if(!active.size)return;
  const snapshot=portalSnapshot();
  for(const [recipientId,changes] of pending){
    if(!active.has(recipientId))continue;
    const split=recipientId.indexOf(':');
    const user={role:recipientId.slice(0,split),subjectId:recipientId.slice(split+1)};
    try{
      for(const item of notificationFeed(user,snapshot).items){
        if(item.read||item.actorRole===user.role||item.target==='staff-messages'||!changes.has(item.id))continue;
        const action=changes.get(item.id);
        changes.delete(item.id);
        const kind=noticeKind(item,action);
        const noticeId=createHash('sha256').update(JSON.stringify([recipientId,item.id,item.at])).digest('hex');
        const orderId=typeof item.orderId==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(item.orderId)?item.orderId:'';
        void staffChatPush.sendNotice({recipientId,noticeId,kind,orderId}).catch(()=>console.error('Unable to deliver staff notice'));
      }
    }catch{console.error('Unable to prepare staff notices')}
  }
}

function noticeKind(item,action){
  if(item.type==='task')return action==='assignment'?'task':'task_status';
  if(item.type==='rework'||['cad_review_returned','rework_requested','quality_check_rejected'].includes(action))return 'rework';
  if(['cad_operator_schedule_changed','preprod_schedule_changed'].includes(action))return 'schedule';
  if(['cad_review_approved','quality_check_approved'].includes(action))return 'approved';
  if(item.type==='order'||action==='assignee_changed')return 'order';
  if(item.type==='quality'||action==='cad_review_requested')return 'quality';
  if(action==='file_uploaded')return 'file';
  if(item.type==='message'||item.type==='registration')return item.type;
  return 'update';
}

function notificationFeed(user,snapshot){
  const key=user.role+':'+user.subjectId;
  const sendFeed=feed=>withTaskNotifications(feed,snapshot.tasks,user,notificationReads[key]);
  if(user.role==='worker'&&isCadOperatorEmployee(portalEmployee(user.subjectId)))return sendFeed(cadNotifications({snapshot,employee:portalEmployee(user.subjectId),readAt:notificationReads[key]||'',messages:staffChats.notifications(user)}));
  if(user.role==='worker'&&isPreprodNotificationEmployee(portalEmployee(user.subjectId)))return sendFeed(preprodNotifications({snapshot,employee:portalEmployee(user.subjectId),readAt:notificationReads[key]||'',messages:staffChats.notifications(user)}));
  const accessible=new Set(snapshot.orders.filter(order=>canAccessOrder(user,order,snapshot)).map(order=>order.id));
  const events=snapshot.orderHistory.filter(event=>{
    if(event.action.startsWith('preprod_')||event.action.startsWith('cad_operator_'))return false;
    if(user.role==='technician')return event.action==='message_received'||event.action==='clinic_registered'||event.action==='telegram_binding_requested'||event.action==='order_created'||event.action.startsWith('cad_review_')||(event.action==='stage_changed'&&['Контроль качества','Работа принята','Принято доктором'].includes(event.to));
    if(user.role==='clinic'&&event.action==='stage_changed'&&event.to==='Контроль качества'&&snapshot.orders.some(order=>order.id===event.orderId&&isLabWork(order)))return false;
    return event.actorRole!=='clinic'&&(event.clinicId===user.subjectId||accessible.has(event.orderId))&&!(event.action==='stage_changed'&&event.to==='На доработке');
  });
  const readAt=notificationReads[key]||'';
  const describe=event=>{
    const order=snapshot.orders.find(item=>item.id===event.orderId),clinic=portalClient(event.clinicId||order?.clinicId);
    if(event.action==='clinic_registered')return `Новая регистрация: ${event.summary||event.actor||'клиника'}`;
    if(event.action==='message_received')return `Новое сообщение от ${event.actor||clinic?.name||'клиники'}`;
    if(event.action==='telegram_binding_requested')return `Запрос на подключение Telegram: ${event.summary||clinic?.name||'клиника'}`;
    if(event.action==='order_created')return `Новый заказ ${event.orderId}${order?.clinic||clinic?.name?` от ${order?.clinic||clinic?.name}`:''}`;
    if(event.action==='stage_changed'&&event.to==='Контроль качества')return `Заказ ${event.orderId} требует проверки качества`;
    if(event.action==='stage_changed'&&event.to==='Работа принята')return `Работа принята: заказ ${event.orderId}`;
    if(event.action==='stage_changed'&&event.to==='Принято доктором')return `Клиент принял работу по заказу ${event.orderId}`;
    if(event.action==='stage_changed')return `Заказ ${event.orderId}: ${event.to}`;
    if(event.action==='assignee_changed')return user.role==='clinic'?`Заказ ${event.orderId}: исполнитель назначен`:`Заказ ${event.orderId}: исполнитель ${event.to}`;
    if(event.action==='rework_requested')return `Заказ ${event.orderId}: запрошена доработка`;
    if(event.action==='cad_review_requested')return event.summary?.includes('ОТК')?`Заказ ${event.orderId}: CAD передан главному технику на проверку`:`Заказ ${event.orderId}: CAD ожидает согласования врача`;
    if(event.action==='cad_review_approved')return `Заказ ${event.orderId}: врач подтвердил CAD`;
    if(event.action==='cad_review_returned')return `Заказ ${event.orderId}: ${event.actorRole==='clinic'?'врач':'главный техник'} вернул CAD${event.comment?' · '+event.comment:' с комментарием'}`;
    if(event.action==='file_uploaded')return `Заказ ${event.orderId}: ${event.purpose==='result-photo'?'добавлено фото готовой работы':'добавлен файл'}`;
    if(event.action==='message_replied')return `Лаборатория ответила на сообщение`;
    return `Заказ ${event.orderId}: ${event.summary||'есть обновление'}`;
  };
  const notificationMeta=event=>{
    if(event.action==='clinic_registered')return {type:'registration',target:'clients',clinicId:event.clinicId||''};
    if(['message_received','message_replied'].includes(event.action))return {type:'message',target:'messages',clinicId:event.clinicId||''};
    if(event.action==='telegram_binding_requested')return {type:'registration',target:'profile',clinicId:event.clinicId||''};
    if(event.action==='order_created')return {type:'order',target:'detail',clinicId:event.clinicId||''};
    if(event.action==='stage_changed'&&event.to==='Контроль качества')return {type:'quality',target:'detail',clinicId:event.clinicId||''};
    if(event.action==='stage_changed'&&['Работа принята','Принято доктором'].includes(event.to))return {type:'quality',target:'detail',clinicId:event.clinicId||''};
    return {type:'update',target:event.orderId?'detail':'messages',clinicId:event.clinicId||''};
  };
  const items=events.slice(-100).reverse().map(event=>{const work=snapshot.orders.find(order=>order.id===event.orderId),id=user.role==='clinic'?(work?.parentOrderId||event.orderId):event.orderId;return {id:event.id,orderId:id||'',at:event.at,text:describe(event).replaceAll(event.orderId||'__no_order__',id||'')+(user.role==='clinic'&&work?.parentOrderId?` · ${work.material}`:''),read:Boolean(readAt&&event.at<=readAt),actorRole:event.actorRole,...notificationMeta(event)};});
  return sendFeed({items:items.slice(0,40),unreadCount:items.filter(item=>!item.read&&item.actorRole!==user.role).length});
}

async function handleNotifications(req,res){
  const user=session(req);if(!user)return json(res,401,{error:'Войдите в кабинет'});
  const key=`${user.role}:${user.subjectId}`;
  if(req.method==='GET'){
    return json(res,200,notificationFeed(user,portalSnapshot()));
  }
  if(req.method==='POST'){
    notificationReads[key]=new Date().toISOString();
    try{await persistNotificationReads();return json(res,200,{ok:true})}catch{return json(res,500,{error:'Не удалось отметить уведомления прочитанными'})}
  }
  return json(res,405,{error:'Метод не поддерживается'});
}

async function writeIntegrationSecret(file,value){
  await fs.promises.mkdir(path.dirname(file),{recursive:true,mode:0o700});
  const temporary=file+'.tmp-'+randomBytes(5).toString('hex');
  await fs.promises.writeFile(temporary,value,{mode:0o600});
  await fs.promises.rename(temporary,file);
  await fs.promises.chmod(file,0o600);
}

function validIntegrationSecret(name,value){
  if(typeof value!=='string'||!value||value.length>500||/\s/.test(value))return false;
  if(name==='telegramBotToken'||name==='employeeTelegramBotToken')return /^\d{6,15}:[A-Za-z0-9_-]{20,}$/.test(value);
  if(name==='folderId')return /^[a-z0-9]{10,50}$/.test(value);
  if(name==='yandexDiskToken')return value.length>=20;
  return value.length>=20;
}

function combinedIntegrationStatus(){
  const status=telegramBridge?.status()||{telegramBot:false,speechKit:false,yandexGpt:false,folderId:false,ready:false,enabled:false};
  return {...status,...(employeeTelegramBridge?.status()||{}),yandexDisk:Boolean(readIntegrationSecret('yandexDiskToken')),sentMail:sentMailArchive.status()};
}
async function handleSentMailIntegration(req,res){
 const user=session(req);if(user?.role!=='technician')return json(res,403,{error:'Доступ запрещён'});
 if(req.method!=='POST')return json(res,405,{error:'Метод не поддерживается'});
 const secure=Boolean(req.socket.encrypted)||req.headers['x-forwarded-proto']==='https',local=/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(String(req.headers.host||''));
 if(!secure&&!local)return json(res,400,{error:'Откройте кабинет по HTTPS'});
 let body;try{body=await readBody(req,2000)}catch{return json(res,400,{error:'Не удалось прочитать настройки почты'})}
 const password=typeof body?.password==='string'?body.password.trim():'';
 if(password.length<8||password.length>128||/\s/.test(password))return json(res,400,{error:'Введите пароль приложения Яндекс Почты для orders@createdental.io'});
 try{
  await runSentMailbox({action:'check',password});await writeIntegrationSecret(sentMailPasswordFile,password);
  void sentMailArchive.flush().catch(()=>{});
  return json(res,200,{ok:true,status:combinedIntegrationStatus()});
 }catch{return json(res,400,{error:'Не удалось подключить orders@createdental.io. Проверьте пароль приложения и разрешение доступа по IMAP в Яндекс Почте.'})}
}

async function handleTelegramIntegration(req,res){
  const user=session(req);
  if(user?.role!=='technician')return json(res,403,{error:'Доступ запрещён'});
  if(req.method==='GET')return json(res,200,{status:combinedIntegrationStatus()});
  if(req.method!=='POST')return json(res,405,{error:'Метод не поддерживается'});
  const secure=Boolean(req.socket.encrypted)||req.headers['x-forwarded-proto']==='https';
  const local=/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(String(req.headers.host||''));
  if(!secure&&!local)return json(res,400,{error:'Откройте кабинет по HTTPS, чтобы сохранить ключи безопасно'});
  let body;try{body=await readBody(req,12000)}catch{return json(res,400,{error:'Не удалось прочитать настройки'})}
  if(body.action){
    try{
      if(body.action==='approve-binding')await telegramBridge.approveBinding(String(body.requestId||''),actorName(user));
      else if(body.action==='reject-binding')await telegramBridge.rejectBinding(String(body.requestId||''));
      else if(body.action==='unbind')await telegramBridge.unbindClinic(String(body.clinicId||''));
      else return json(res,400,{error:'Неизвестное действие'});
      return json(res,200,{ok:true,status:combinedIntegrationStatus()});
    }catch(error){return json(res,400,{error:String(error.message||'Не удалось выполнить действие')})}
  }
  const supplied=Object.entries(integrationSecretFiles).filter(([name])=>typeof body[name]==='string'&&body[name].trim());
  if(!supplied.length)return json(res,400,{error:'Введите хотя бы одно новое значение'});
  for(const [name] of supplied)if(!validIntegrationSecret(name,body[name].trim()))return json(res,400,{error:name==='telegramBotToken'?'Проверьте токен Telegram-бота':name==='employeeTelegramBotToken'?'Проверьте токен Telegram-бота сотрудников':name==='folderId'?'Проверьте ID каталога Yandex Cloud':name==='yandexDiskToken'?'Проверьте OAuth-токен Яндекс Диска':'Проверьте API-ключ Yandex Cloud'});
  if(supplied.some(([name])=>['telegramBotToken','employeeTelegramBotToken'].includes(name)&&financeTelegramBridge.isConfiguredBotToken(body[name].trim()))){
    return json(res,400,{error:'Этот токен уже подключён к отдельному боту расходов'});
  }
  try{
    const diskEntry=supplied.find(([name])=>name==='yandexDiskToken');
    if(diskEntry)await ensureDiskFolder(body.yandexDiskToken.trim(),'/clients');
    for(const [name,file] of supplied)await writeIntegrationSecret(file,body[name].trim());
    await telegramBridge.reloadSecrets();
    await employeeTelegramBridge?.reloadSecrets();
    return json(res,200,{ok:true,status:combinedIntegrationStatus()});
  }catch(error){console.error('Integration settings failed:',error.message);return json(res,500,{error:String(error.message||'').toLowerCase().includes('диск')||supplied.some(([name])=>name==='yandexDiskToken')?'Не удалось подключить Яндекс Диск. Проверьте OAuth-токен и права чтения/записи':'Не удалось сохранить настройки интеграции'})}
}

async function handleEmployeeTelegramPair(req,res){
  const user=session(req);
  if(!user)return json(res,401,{error:'Войдите в кабинет'});
  if(user.role!=='worker'||user.chiefVisit)return json(res,403,{error:'Подключить Telegram можно из кабинета сотрудника'});
  if(req.method!=='POST')return json(res,405,{error:'Метод не поддерживается'});
  try{return json(res,200,{ok:true,pairing:await employeeTelegramBridge.createPairing(user.subjectId)})}
  catch(error){return json(res,400,{error:error.message||'Не удалось создать код подключения'})}
}

async function handleFinanceTelegram(req,res){
  const user=session(req);
  if(!user)return json(res,401,{error:'Войдите в кабинет'});
  if(user.role!=='technician')return json(res,403,{error:'Раздел доступен главному технику'});
  if(!['GET','POST'].includes(req.method))return json(res,405,{error:'Метод не поддерживается'});
  try{
    let body=null;
    if(req.method==='POST'){
      const secure=Boolean(req.socket.encrypted)||req.headers['x-forwarded-proto']==='https';
      if(!secure&&!/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(String(req.headers.host||'')))return json(res,400,{error:'Откройте кабинет по HTTPS'});
      try{body=await readBody(req,1024);}catch{return json(res,400,{error:'Не удалось прочитать запрос'});}
      if(!body||typeof body!=='object'||Array.isArray(body))return json(res,400,{error:'Укажите действие'});
    }
    return json(res,200,await financeTelegramBridge.manage(user.subjectId,body));
  }catch(error){
    return json(res,error.status||500,{error:error.status?error.message:'Не удалось обновить подключение Telegram. Повторите попытку.'});
  }
}

async function handleDeliveryReceipt(req,res,url){
  const user=session(req);
  if(!user)return json(res,401,{error:'Войдите в кабинет'});
  if(user.role!=='clinic')return json(res,403,{error:'Откройте заказ в кабинете клиники'});
  if(req.method!=='POST')return json(res,405,{error:'Метод не поддерживается'});
  const id=url.pathname.split('/')[3];
  const actor={role:user.chiefVisit?'technician':'clinic',name:actorName(user)};
  const {status,...result}=await acceptClinicDelivery(user.subjectId,id,actor);
  return json(res,status,result);
}

async function acceptClinicDelivery(clinicId,id,actor,expectedShipment,doctorId){
  for(let attempt=0;attempt<3;attempt++){
    const snapshot=portalSnapshot();
    const order=snapshot.orders.find(item=>item.id===id&&item.clinicId===clinicId&&!isLabWork(item));
    if(!order)return {status:404,error:'Заказ не найден'};
    const detail=snapshot.orderOverrides[id]||{};
    const stage=detail.stage||order.stage||order.status;
    if(order.status==='Отменён')return {status:409,error:'Заказ отменён'};
    if(['Принято доктором','Принято'].includes(stage))return {status:200,ok:true};
    if(!['В доставке','В пути к вам'].includes(stage))return {status:409,error:'Принять работу можно после передачи в доставку'};
    if(expectedShipment!==undefined&&(order.doctorId!==doctorId||pendingClinicShipments(snapshot,id)[0]?.sentAt!==expectedShipment))return {status:409,error:'Эта доставка уже неактуальна'};
    const receipt={...detail,stage:'Принято доктором',doctorAcceptedAt:new Date().toISOString()};
    try{
      await replacePortalCollection('orderOverrides',{...snapshot.orderOverrides,[id]:receipt},actor,{expectedVersion:snapshot.collectionVersions?.orderOverrides||0});
      return {status:200,ok:true};
    }catch(error){
      if(error.message==='collection_conflict')continue;
      console.error('Delivery receipt failed:',error.message);
      return {status:500,error:'Не удалось сохранить приёмку'};
    }
  }
  return {status:409,error:'Заказ обновляется. Повторите приёмку.'};
}

async function handleOrderRework(req,res,url){
  const user=session(req);if(!user)return json(res,401,{error:'Войдите в кабинет'});
  if(user.chiefVisit)return json(res,403,{error:'Решение по доставленной работе принимает клиника'});
  if(req.method!=='POST')return json(res,405,{error:'Метод не поддерживается'});
  const id=url.pathname.match(/^\/api\/orders\/([A-Za-z0-9_-]{1,80})\/rework$/)?.[1];
  if(!id)return json(res,404,{error:'Не найдено'});
  const snapshot=portalSnapshot(),order=snapshot.orders.find(item=>item.id===id);
  if(user.role!=='clinic'||!order||order.clinicId!==user.subjectId)return json(res,404,{error:'Заказ не найден'});
  const old=snapshot.orderOverrides[id]||{};
  const currentStage=old.stage||(['В пути к вам','В доставке'].includes(order.status)?'В доставке':order.status==='Принято'?'Принято доктором':order.status);
  if(currentStage!=='В доставке')return json(res,409,{error:'Отправить заказ на доработку можно после доставки'});
  let body;try{body=await readBody(req,6000)}catch{return json(res,400,{error:'Укажите причину доработки'})}
  const reason=String(body.reason||'').trim();
  if(reason.length<5||reason.length>2000)return json(res,400,{error:'Опишите причину доработки (от 5 до 2000 символов)'});
  const next={...snapshot.orderOverrides,[id]:{...old,stage:'На доработке',reworkKind:'pending',reworkNeedsAssignment:true,reworkReason:reason,reworkAt:new Date().toISOString()}};
  try{await replacePortalCollection('orderOverrides',next,{role:'clinic',name:actorName(user)},{expectedVersion:snapshot.collectionVersions?.orderOverrides||0});return json(res,200,{ok:true})}
  catch(error){if(error.message==='collection_conflict')return json(res,409,{error:'Заказ изменился. Обновите страницу.'});return json(res,500,{error:'Не удалось сохранить запрос на доработку'})}
}

async function passwordChange(req,res,url){
  res.setHeader('Cache-Control','no-store');
  const bot=employeeTelegramBridge?.status();
  if(req.method==='GET'&&url.pathname==='/api/auth/password-bot')return json(res,200,{username:bot?.employeeTelegramUsername||''});
  const user=session(req);
  if(!user||!['clinic','worker','technician'].includes(user.role))return json(res,401,{error:'Войдите в кабинет.'});
  if(user.chiefVisit)return json(res,403,{error:'Изменить пароль может только владелец кабинета'});
  const subject=user.role+':'+user.subjectId+':'+(user.accountId||'');
  if(req.method==='GET')return json(res,200,{state:passwordRequests.status(subject,url.searchParams.get('id'))});
  if(req.method!=='POST')return json(res,405,{error:'Метод не поддерживается.'});
  try{
    const body=await readBody(req,1800);
    const clinic=user.role==='clinic',worker=user.role==='worker';
    const target=()=>clinic?telegramBridge.passwordChat(user.subjectId):worker?employeeTelegramBridge.passwordChat(user.subjectId):'';
    const bound=target();
    if(clinic&&!bound)throw passwordError('Для подключения чата клиники обратитесь в лабораторию.');
    if(!clinic&&!bot?.employeeTelegramUsername)throw passwordError('Telegram-бот для сотрудников временно недоступен. Попробуйте позже.',503);
    if(worker&&!bound)throw passwordError('Сначала нажмите «Подключить Telegram» в своём профиле и откройте Telegram-бот для сотрудников.');
    const key='password-change:'+subject;
    if(loginIsBlocked(req,key))throw passwordError('Слишком много попыток. Попробуйте через 15 минут.',429);
    const prepared=preparePasswordChange(user,body.password);
    const chatId=bound||prepared.privateChat;
    if(!chatId&&!body.currentPassword)return json(res,409,{needsCurrent:true,error:'Для первого подключения Telegram введите текущий пароль.'});
    if(!chatId&&!prepared.checkCurrent(body.currentPassword)){
      noteLoginFailure(req,key);throw passwordError('Текущий пароль неверен.');
    }
    const token=req.headers['x-portal-token'];
    const ticket=passwordRequests.issue({subject,route:clinic?'harry':'felix',chatId,apply:async confirmed=>{
      if(!sessionFor(token)||clinic&&(!portalClient(user.subjectId)||target()!==confirmed)||
        worker&&(portalEmployee(user.subjectId)?.status!=='active'||target()!==confirmed))throw passwordError('Подключение изменилось. Создайте новый запрос.');
      await prepared.commit(!clinic&&!worker?confirmed:'',token);
    }});
    return json(res,200,{...ticket,username:clinic?telegramBridge.passwordUsername():bot.employeeTelegramUsername});
  }catch(error){return json(res,error.status||400,{error:error.message});}
}
async function handleAuth(req,res,url){
  if(url.pathname==='/api/auth/password-recovery'){
    res.setHeader('Cache-Control','no-store');
    if(req.method==='GET')return json(res,200,{state:passwordRequests.recoveryStatus(url.searchParams.get('id'))});
    if(req.method!=='POST')return json(res,405,{error:'Метод не поддерживается'});
    try{
      const body=await readBody(req,2000),login=String(body.login||'').trim().toLowerCase(),route=body.route;
      if(!login||login.length>200||!validPassword(body.password)||!['harry','felix'].includes(route))return json(res,400,{error:'Проверьте логин и новый пароль.'});
      limitPasswordRecovery(req.socket.remoteAddress,login);
      const user=prepareRecovery(login,body.password,route);
      const bound=()=>{
        if(!user)return '';
        if(user.role==='clinic'){
          const clinic=portalClient(user.subjectId);
          return clinic&&clinic.approved!==false?telegramBridge.passwordChat(user.subjectId):'';
        }
        if(user.role==='worker')return portalEmployee(user.subjectId)?.status==='active'?employeeTelegramBridge.passwordChat(user.subjectId):'';
        return user.privateChat;
      };
      const ticket=passwordRequests.recovery({route,chatId:bound(),
        prompt:'Изменить пароль для входа '+login+'? Подтвердите, только если вы запросили восстановление.',
        apply:async chatId=>{
          if(!user||bound()!==chatId)throw passwordError('Привязка Telegram изменилась.');
          await user.commit('','');
        }});
      return json(res,200,{...ticket,username:route==='harry'?telegramBridge.passwordUsername():employeeTelegramBridge.status().employeeTelegramUsername});
    }catch(error){return json(res,error.status||400,{error:error.message});}
  }
  if(['/api/auth/password-change','/api/auth/password-bot'].includes(url.pathname))return passwordChange(req,res,url);

  if(req.method==='POST'&&url.pathname==='/api/auth/logout'){try{revokeSession(req.headers['x-portal-token']);return json(res,200,{ok:true})}catch{return json(res,500,{error:'Не удалось завершить сеанс. Закройте браузер и повторите попытку'})}}
  if(req.method==='POST'&&url.pathname==='/api/auth/chief-profile'){
    const user=session(req);
    if(user?.role!=='technician')return json(res,403,{error:'Доступ запрещён'});
    let body;try{body=await readBody(req,2000000)}catch(error){return json(res,400,{error:error.message==='too_large'?'Фото слишком большое. Загрузите изображение поменьше.':'Неверные данные'})}
    if(body.password)return json(res,400,{error:'Подтвердите новый пароль через Феликса.'});
    try{const profile=await updateChiefAccount(body);return json(res,200,{ok:true,profile,user:publicUser(user)})}
    catch(error){
      const messages={missing_account:'Аккаунт главного техника не найден',invalid_profile:'Проверьте имя и email',duplicate_email:'Такой email уже используется',invalid_password:'Пароль должен быть от 8 символов',invalid_avatar:'Аватар должен быть изображением до 1.8 МБ'};
      return json(res,400,{error:messages[error.message]||'Не удалось сохранить профиль'});
    }
  }
  if(req.method==='POST'&&url.pathname==='/api/auth/worker-profile'){
    const user=session(req);
    if(user?.role!=='worker')return json(res,403,{error:'Доступ запрещён'});
    let body;try{body=await readBody(req,2000000)}catch(error){return json(res,400,{error:error.message==='too_large'?'Фото слишком большое. Загрузите изображение поменьше.':'Неверные данные'})}
    const employee=portalEmployee(user.subjectId);
    if(!employee||employee.status!=='active')return json(res,403,{error:'Доступ недоступен'});
    if(body.password)return json(res,400,{error:'Подтвердите новый пароль через Феликса.'});
    // Employee identity and contact details are managed by the chief technician.
    // Only the worker's password and avatar may be changed from this cabinet.
    const name=String(employee.name||'').trim(),specialty=String(employee.specialty||'').trim(),phone=String(employee.phone||'').trim(),email=String(employee.email||'').trim().toLowerCase();
    if(name.length<2||name.length>120||/[<>]/.test(name+specialty+phone)||specialty.length>120||phone.length>40||!validEmail(email))return json(res,400,{error:'Профиль сотрудника заполнен неверно'});
    try{
      const profile=await updateWorkerAccount({employeeId:employee.id,displayName:name,email,avatar:body.avatar||''});
      const updated={...employee,name,specialty,phone,email};
      await replacePortalCollection('employees',portalSnapshot().employees.map(item=>item.id===employee.id?updated:item));
      return json(res,200,{ok:true,employee:updated,profile,user:publicUser(user)});
    }catch(error){
      const messages={missing_account:'Аккаунт техника не найден',invalid_profile:'Проверьте имя и email',duplicate_email:'Такой email уже используется',invalid_password:'Пароль должен быть от 8 символов',invalid_avatar:'Аватар должен быть изображением до 1.8 МБ'};
      return json(res,400,{error:messages[error.message]||'Не удалось сохранить профиль'});
    }
  }
  let body;try{body=await readBody(req,12000)}catch{return json(res,400,{error:'Неверные данные'})}
  if(req.method==='POST'&&['/api/auth/clinic-access','/api/auth/worker-access'].includes(url.pathname)){
    const workerVisit=url.pathname==='/api/auth/worker-access';
    const token=req.headers['x-portal-token'];
    const cookie='; Path='+url.pathname+'; HttpOnly; SameSite=Strict'+(req.socket.encrypted||req.headers['x-forwarded-proto']==='https'?'; Secure':'');
    if(body?.action==='return'){
      const proof=(req.headers.cookie||'').match(/(?:^|; *)cd_clinic_return=([0-9a-f]{64})(?:;|$)/)?.[1];
      const restored=sessionFor(token)?.role===(workerVisit?'worker':'clinic')&&leaveClinicCabinet(token,proof);
      if(!restored)return json(res,403,{error:'Сеанс возврата недоступен. Войдите заново.'});
      res.setHeader('Set-Cookie','cd_clinic_return=; Max-Age=0'+cookie);
      return json(res,200,{token:restored});
    }
    const user=session(req);
    if(user?.role!=='technician'||user.subjectId!=='chief')return json(res,403,{error:'Доступ только для главного техника'});
    let visit;
    if(workerVisit){
      const employee=portalEmployee(body?.employeeId);
      if(!employee||employee.deleted||employee.status!=='active')return json(res,404,{error:'Кабинет сотрудника недоступен'});
      visit=enterWorkerCabinet(token,employee.id);
    }else{
      const clinic=portalClient(body?.clinicId);
      if(!clinic||clinic.approved===false)return json(res,404,{error:'Кабинет клиники недоступен'});
      visit=enterClinicCabinet(token,clinic.id);
    }
    res.setHeader('Set-Cookie','cd_clinic_return='+visit.proof+'; Max-Age='+Math.ceil((user.expires-Date.now())/1000)+cookie);
    return json(res,200,{token:visit.token});
  }
  if(req.method==='POST'&&url.pathname==='/api/auth/register'){
    const name=String(body.name||'').trim(),email=String(body.email||'').trim().toLowerCase();
    const phone=String(body.phone||'').trim(),country=String(body.country||'').trim(),city=String(body.city||'').trim(),address=String(body.address||'').trim();
    const requestedPromo=normalizePromoCode(body.promoCode);
    const promoCode=portalSnapshot().promoCodes?.some(item=>item.active!==false&&normalizePromoCode(item.code)===requestedPromo)?requestedPromo:'';
    const allowedCountries=new Set(['RU','BY','AM','KZ','UZ','AE']);
    if(body.personalDataConsentVersion!=='1.0')return json(res,400,{error:'Для регистрации необходимо дать отдельное согласие на обработку персональных данных'});
    if(name.length<2||name.length>120||/[<>]/.test(name)||!validEmail(email)||!validPassword(body.password)||hasAccount(email))return json(res,400,{error:'Проверьте название, email и пароль (от 8 символов)'});
    if(!allowedCountries.has(country))return json(res,400,{error:'Выберите страну'});
    if(phone&&!/^\+7 \(\d{3}\) \d{3}-\d{2}-\d{2}$/.test(phone)||city.length>120||address.length>250||/[<>]/.test(city+address))return json(res,400,{error:'Проверьте телефон, город и адрес'});
    const existing=portalSnapshot().clients.find(item=>item.email?.toLowerCase()===email&&!item.deleted);
    const id=existing?.id||'client-'+randomBytes(12).toString('hex');
    const client={...(existing||{}),id,originalName:existing?.originalName||id,name,email,contact:existing?.contact||'',phone,city,address,country,promoCode:promoCode||normalizePromoCode(existing?.promoCode),approved:existing?.approved??false,personalDataConsent:{version:'1.0',acceptedAt:new Date().toISOString()}};
    const clientsBefore=portalSnapshot().clients,versionBefore=portalSnapshot().collectionVersions?.clients||0;
    try{
      await replacePortalCollection('clients',existing?clientsBefore.map(item=>item.id===id?client:item):[...clientsBefore,client],{role:'system',name:'Регистрация'});
      await createAccount({email,password:body.password,role:'clinic',subjectId:id});
      await recordPortalEvent('',{role:'clinic',name},'clinic_registered',{clinicId:id,summary:name}).catch(()=>{});
      return json(res,201,{pendingApproval:true,email});
    }catch(error){
      try{await replacePortalCollection('clients',clientsBefore,{role:'system',name:'Откат регистрации'},{expectedVersion:versionBefore+1})}catch(rollbackError){console.error('Clinic registration rollback failed:',rollbackError.message)}
      return json(res,500,{error:'Не удалось создать кабинет'});
    }
  }
  if(req.method==='POST'&&url.pathname==='/api/auth/login'){
    if(isOwnerOnlyEmail(body.email))return json(res,403,{error:'Для владельца откройте отдельный вход: /owner/login'});
    if(loginIsBlocked(req,body.email))return json(res,429,{error:'Слишком много неудачных попыток. Повторите через 15 минут'});
    const account=login(body.email,body.password);
    if(!account||account.role==='worker'&&portalEmployee(account.subjectId)?.status!=='active'||account.role==='clinic'&&!portalClient(account.subjectId)){
      noteLoginFailure(req,body.email);
      return json(res,401,{error:'Неверный email или пароль'});
    }
    if(account.role==='clinic'&&portalClient(account.subjectId).approved===false){clearLoginFailures(req,body.email);return json(res,403,{error:'Кабинет ожидает подтверждения главным техником'})}
    clearLoginFailures(req,body.email);
    try{return json(res,200,{token:issueSession(account.role,account.subjectId,account.displayName||account.email,account.id),user:publicUser({role:account.role,subjectId:account.subjectId})})}
    catch{return json(res,500,{error:'Не удалось безопасно сохранить сеанс'})}
  }
  if(req.method==='POST'&&url.pathname==='/api/auth/staff'){
    if(session(req)?.role!=='technician')return json(res,403,{error:'Доступ запрещён'});
    const employee=portalEmployee(body.employeeId);
    if(!employee||employee.status==='fired'||employee.email?.toLowerCase()!==String(body.email||'').toLowerCase())return json(res,400,{error:'Сначала сохраните техника с email'});
    try{await upsertWorkerAccount({employeeId:employee.id,email:body.email,password:body.password||''});revokeSubjectSessions('worker',employee.id)}
    catch(error){return json(res,400,{error:error.message==='password_required'?'Укажите пароль для нового техника':'Проверьте email и пароль (от 8 символов)'})}
    return json(res,200,{ok:true});
  }
  return json(res,404,{error:'Не найдено'});
}

async function saveClinicChats(){
  clinicSaveQueue=clinicSaveQueue.catch(()=>{}).then(async()=>{
    await fs.promises.mkdir(path.dirname(clinicMessagesFile),{recursive:true,mode:0o700});
    await fs.promises.writeFile(clinicMessagesFile+'.tmp',JSON.stringify(clinicChats),{mode:0o600});
    await fs.promises.rename(clinicMessagesFile+'.tmp',clinicMessagesFile);
  });
  await clinicSaveQueue;
}

async function appendTelegramClinicMessage(clinicId,{text,attachment=null,sender,senderUsername='',senderLabel='',telegramMessageId,telegramChatId,messageRole='client'}){
  if(!portalClient(clinicId))throw new Error('clinic_not_found');
  const chat=clinicChats[clinicId]||={messages:[],updatedAt:''};
  const externalId=`telegram:${telegramChatId}:${telegramMessageId}`;
  const existing=chat.messages.find(message=>message.externalId===externalId);
  if(existing){const known=attachment&&clinicMessageFiles[String(attachment.id||'')]?.clinicId===clinicId?attachment:existing.attachment;existing.text=known?.kind==='photo'?'Послано изображение':cleanTelegramMessage(text);if(attachment&&clinicMessageFiles[String(attachment.id||'')]?.clinicId===clinicId)existing.attachment=attachment;existing.editedAt=new Date().toISOString();chat.updatedAt=existing.editedAt;await saveClinicChats();return existing}
  const from=['support','bot'].includes(messageRole)?messageRole:'client';
  const storedAttachment=attachment&&clinicMessageFiles[String(attachment.id||'')]?.clinicId===clinicId?attachment:null;
  const normalizedText=storedAttachment?.kind==='photo'?'Послано изображение':cleanTelegramMessage(text);
  const entry={id:randomBytes(12).toString('hex'),from,text:normalizedText,time:new Date().toISOString(),source:'telegram',externalId,sender:String(sender||'Клиент Telegram').slice(0,120),senderUsername:String(senderUsername||'').replace(/^@/,'').slice(0,64),senderLabel:String(senderLabel||'').slice(0,120),...(storedAttachment?{attachment:storedAttachment}:{})};
  chat.messages.push(entry);chat.updatedAt=entry.time;
  await saveClinicChats();
  const eventRole=from==='client'?'clinic':from==='support'?'technician':'telegram';
  const eventName=from==='client'?(portalClient(clinicId)?.name||'Клиника'):from==='support'?(entry.senderLabel||'Главный техник'):'Бот Create Dental';
  await recordPortalEvent('',{role:eventRole,name:eventName},from==='client'?'message_received':'message_replied',{clinicId,summary:from==='client'?'Новое сообщение из Telegram':from==='support'?'Ответ поддержки из Telegram':'Автоматический ответ бота'}).catch(()=>{});
}

function cleanTelegramMessage(text){return String(text||'').replace(/[<>]/g,'').trim().slice(0,6000)}

async function loadTelegramAttachment(id){
  const record=clinicMessageFiles[id];
  if(!record)return null;
  if(record.storage==='yandex-disk'){
    try{
      const url=await signedDiskRecordUrl(record);
      if(record.size>45*1024*1024)return {record,url};
      const response=await fetch(url,{signal:AbortSignal.timeout(60000)});if(!response.ok)return {record,url};
      return {record,url,data:Buffer.from(await response.arrayBuffer())};
    }catch{return null}
  }
  try{return {record,data:await fs.promises.readFile(path.join(clinicMessageUploadDir,record.id))}}catch{return null}
}

async function deliverSupportMessage(clinicId,message){
  if(message?.from==='support')return deliverPortalChatMessage(clinicId,message);
}

const activeChatDeliveries=new Set();
async function deliverPortalChatMessage(clinicId,message){
  const clinicCopy=message.from==='client'&&message.source==='platform';
  if(message.source==='telegram'||(!clinicCopy&&message.from!=='support')||
    ['delivered','portal'].includes(message.deliveryStatus)||activeChatDeliveries.has(message.id))return message;
  activeChatDeliveries.add(message.id);
  try{
    message.deliveryStatus='sending';message.deliveryError='';message.deliveryAttempts=(Number(message.deliveryAttempts)||0)+1;
    await saveClinicChats();
    const parts=[];
    if(clinicCopy)parts.push((portalClient(clinicId)?.name||'Клиника')+' · сообщение с платформы');
    if(message.orderId)parts.push('Заказ '+(message.orderLabel||displayOrderId(message.orderId)));
    if(message.from==='support')parts.push('Главный техник: '+(message.text||message.attachment?.name||'Файл'));
    else if(message.text)parts.push(message.text);
    try{
      const delivered=await telegramBridge.sendClinicMessage(clinicId,parts.join('\n\n'),message.attachment);
      message.deliveryStatus=delivered?'delivered':'portal';message.deliveredAt=new Date().toISOString();
    }catch(error){
      // A network timeout can occur after Telegram has accepted the message.
      message.deliveryStatus=clinicCopy&&!error.retryable?'unconfirmed':'error';
      message.deliveryError=String(error.message||'Ошибка Telegram').slice(0,300);
    }
    await saveClinicChats();return message;
  }finally{activeChatDeliveries.delete(message.id)}
}

async function saveClinicMessageFiles(){
  clinicMessageFilesQueue=clinicMessageFilesQueue.catch(()=>{}).then(async()=>{
    await fs.promises.mkdir(path.dirname(clinicMessageUploadMetaFile),{recursive:true,mode:0o700});
    await fs.promises.writeFile(clinicMessageUploadMetaFile+'.tmp',JSON.stringify(clinicMessageFiles),{mode:0o600});
    await fs.promises.rename(clinicMessageUploadMetaFile+'.tmp',clinicMessageUploadMetaFile);
  });
  await clinicMessageFilesQueue;
}
async function cleanupOrphanMessageFiles(){
  const referenced=new Set();
  for(const chat of Object.values(clinicChats))for(const message of chat.messages||[])if(message.attachment?.id)referenced.add(message.attachment.id);
  for(const files of Object.values(orderFiles))for(const file of files||[])if(file.sourceAttachmentId)referenced.add(file.sourceAttachmentId);
  let changed=false;
  for(const [id,file] of Object.entries(clinicMessageFiles)){
    if(referenced.has(id)||Date.parse(file.uploadedAt||0)>Date.now()-24*60*60*1000)continue;
    if(file.storage==='yandex-disk'&&file.diskPath)await deleteDiskResource(readIntegrationSecret('yandexDiskToken'),file.diskPath).catch(()=>{});
    else await fs.promises.unlink(path.join(clinicMessageUploadDir,id)).catch(()=>{});
    delete clinicMessageFiles[id];changed=true;
  }
  if(changed)await saveClinicMessageFiles();
}

async function handleClinicMessageFiles(req,res,url){
  const user=session(req);if(!user)return json(res,401,{error:'Войдите в кабинет'});
  if(url.pathname==='/api/clinic-message-files'&&req.method==='POST'){
    return json(res,410,{error:'Загружайте файлы через Яндекс Диск'});
    /* Legacy local upload code is intentionally unreachable. */
    const clinicId=user.role==='clinic'?user.subjectId:String(req.headers['x-clinic-id']||'');
    if(user.role!=='clinic'&&user.role!=='technician')return json(res,403,{error:'Доступ запрещён'});
    if(!portalClient(clinicId))return json(res,404,{error:'Клиника не найдена'});
    let name='';try{name=decodeURIComponent(String(req.headers['x-upload-name']||''))}catch{return json(res,400,{error:'Неверное имя файла'})}
    name=name.replace(/[\\/\0-\x1f]/g,'_').trim().slice(0,180);
    const ext=path.extname(name).toLowerCase();
    const allowed=sharedAttachmentTypes;
    if(!name||!allowed[ext])return json(res,400,{error:'Поддерживаются изображения, PDF, STL, PLY, ZIP, Word и Excel'});
    let data;try{data=await readRaw(req,maximumAttachmentSize)}catch(error){return json(res,error.message==='too_large'?413:400,{error:error.message==='too_large'?'Файл больше 200 МБ':'Не удалось прочитать файл'})}
    if(!data.length)return json(res,400,{error:'Файл пустой'});
    if(!validAttachmentSignature(ext,data))return json(res,400,{error:'Содержимое файла не соответствует его формату'});
    const clinicFiles=Object.values(clinicMessageFiles).filter(file=>file.clinicId===clinicId),usedBytes=clinicFiles.reduce((total,file)=>total+(Number(file.size)||0),0);
    if(clinicFiles.length>=1000||usedBytes+data.length>2*1024*1024*1024)return json(res,413,{error:'Достигнут лимит файлов клиники'});
    const id=randomBytes(18).toString('hex'),record={id,clinicId,name,size:data.length,type:allowed[ext],uploadedAt:new Date().toISOString(),uploadedBy:actorName(user)};
    try{
      await fs.promises.mkdir(clinicMessageUploadDir,{recursive:true,mode:0o700});
      await fs.promises.writeFile(path.join(clinicMessageUploadDir,id),data,{flag:'wx',mode:0o600});
      clinicMessageFiles[id]=record;await saveClinicMessageFiles();
      return json(res,201,{attachment:{id,name,size:record.size,type:record.type}});
    }catch{return json(res,500,{error:'Не удалось сохранить файл'})}
  }
  const match=url.pathname.match(/^\/api\/clinic-message-files\/([a-f0-9]{36})$/);
  if(match&&req.method==='GET'){
    const record=clinicMessageFiles[match[1]];
    if(!record||user.role==='clinic'&&record.clinicId!==user.subjectId||!['clinic','technician'].includes(user.role))return json(res,404,{error:'Файл не найден'});
    if(record.storage==='yandex-disk'){
      try{if(url.searchParams.get('download')==='1')return await streamDiskRecord(res,record);const href=await signedDiskRecordUrl(record);if(url.searchParams.get('link')==='1')return json(res,200,{url:href,name:record.name,type:record.type});res.writeHead(302,{Location:href,'Cache-Control':'private, no-store'});return res.end()}
      catch{return json(res,404,{error:'Файл не найден на Яндекс Диске'})}
    }
    try{const data=await fs.promises.readFile(path.join(clinicMessageUploadDir,record.id));res.writeHead(200,{'Content-Type':record.type,'Content-Length':data.length,'Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(record.name)}`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});return res.end(data)}catch{return json(res,404,{error:'Файл не найден'})}
  }
  return json(res,404,{error:'Не найдено'});
}

function clinicMessageReadState(chat){
  const messages=chat?.messages||[],readIndex=chat?.clinicReadMessageId?messages.findIndex(message=>message.id===chat.clinicReadMessageId):-1;
  return {unreadCount:messages.slice(readIndex+1).filter(message=>['support','bot'].includes(message.from)).length,lastMessageId:messages.at(-1)?.id||''};
}

function chiefMessageReadState(chat){
  const messages=chat?.messages||[],readIndex=chat?.chiefReadMessageId?messages.findIndex(message=>message.id===chat.chiefReadMessageId):-1;
  return {unreadCount:messages.slice(readIndex+1).filter(message=>message.from==='client').length,lastMessageId:messages.at(-1)?.id||''};
}

function chiefUnreadMessageCount(){
  return portalSnapshot().clients.filter(clinic=>!clinic.deleted).reduce((total,clinic)=>total+chiefMessageReadState(clinicChats[clinic.id]).unreadCount,0);
}

async function handleClinicMessages(req,res,url){
  const user=session(req);
  if(!user)return json(res,401,{error:'Войдите в кабинет'});
  if(['/api/clinic-messages','/api/clinic-messages/unread','/api/clinic-messages/read'].includes(url.pathname)){
    if(user.role!=='clinic')return json(res,403,{error:'Доступ запрещён'});
    const chat=clinicChats[user.subjectId];
    if(req.method==='GET'&&url.pathname==='/api/clinic-messages/unread')return json(res,200,clinicMessageReadState(chat));
    if(req.method==='GET'&&url.pathname==='/api/clinic-messages')return json(res,200,{messages:chat?.messages||[],...clinicMessageReadState(chat)});
    if(req.method==='POST'&&url.pathname==='/api/clinic-messages')return addClinicMessage(req,res,user.subjectId,user.chiefVisit?'support':'client');
    if(req.method==='POST'&&url.pathname==='/api/clinic-messages/read'){
      let body;try{body=await readBody(req,2000)}catch{return json(res,400,{error:'Неверная отметка прочтения'})}
      if(!body||typeof body.messageId!=='string'||body.messageId.length>120)return json(res,400,{error:'Неверная отметка прочтения'});
      const index=chat?.messages.findIndex(message=>message.id===body.messageId)??-1;
      if(index<0)return json(res,400,{error:'Сообщение не найдено'});
      const previous=chat.clinicReadMessageId,readIndex=previous?chat.messages.findIndex(message=>message.id===previous):-1;
      if(index>readIndex){
        chat.clinicReadMessageId=body.messageId;
        try{await saveClinicChats()}catch{if(chat.clinicReadMessageId===body.messageId)chat.clinicReadMessageId=previous;return json(res,500,{error:'Не удалось сохранить прочтение'})}
      }
      return json(res,200,clinicMessageReadState(chat));
    }
    return json(res,405,{error:'Метод не поддерживается'});
  }
  if(user.role!=='technician')return json(res,403,{error:'Доступ запрещён'});
  if(req.method==='GET'&&url.pathname==='/api/chief/conversations'){
    const conversations=portalSnapshot().clients.filter(clinic=>!clinic.deleted).map(clinic=>{const chat=clinicChats[clinic.id],last=chat?.messages?.at(-1),preview=last?.text||(last?.attachment?`Файл: ${last.attachment.name}`:''),readState=chiefMessageReadState(chat);return {id:clinic.id,name:clinic.name,logo:clinic.logo||'',lastMessage:last?.orderId?`Заказ ${last.orderLabel||displayOrderId(last.orderId)} · ${preview}`:preview,updatedAt:chat?.updatedAt||'',unreadCount:readState.unreadCount}}).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||a.name.localeCompare(b.name,'ru'));
    return json(res,200,{conversations,totalUnreadCount:chiefUnreadMessageCount()});
  }
  const match=url.pathname.match(/^\/api\/chief\/conversations\/([A-Za-z0-9_-]+)(?:\/(reply|retry|read)\/?)?(?:\/([a-f0-9]{24}))?$/);
  if(!match||!portalClient(match[1]))return json(res,404,{error:'Диалог не найден'});
  const chat=clinicChats[match[1]]||={messages:[],updatedAt:''};
  if(req.method==='GET'&&!match[2])return json(res,200,{messages:chat.messages||[],...chiefMessageReadState(chat),totalUnreadCount:chiefUnreadMessageCount()});
  if(req.method==='POST'&&match[2]==='read'){
    let body;try{body=await readBody(req,2000)}catch{return json(res,400,{error:'Неверная отметка прочтения'})}
    if(!body||typeof body.messageId!=='string'||body.messageId.length>120)return json(res,400,{error:'Неверная отметка прочтения'});
    const index=chat.messages.findIndex(message=>message.id===body.messageId);
    if(index<0)return json(res,400,{error:'Сообщение не найдено'});
    const previous=chat.chiefReadMessageId,readIndex=previous?chat.messages.findIndex(message=>message.id===previous):-1;
    if(index>readIndex){
      chat.chiefReadMessageId=body.messageId;
      try{await saveClinicChats()}catch{if(chat.chiefReadMessageId===body.messageId)chat.chiefReadMessageId=previous;return json(res,500,{error:'Не удалось сохранить прочтение'})}
    }
    return json(res,200,{...chiefMessageReadState(chat),totalUnreadCount:chiefUnreadMessageCount()});
  }
  if(req.method==='POST'&&match[2]==='reply')return addClinicMessage(req,res,match[1],'support');
  if(req.method==='POST'&&match[2]==='retry'&&match[3]){
    const message=clinicChats[match[1]]?.messages?.find(item=>item.id===match[3]&&item.from==='support');
    if(!message)return json(res,404,{error:'Сообщение не найдено'});
    await deliverSupportMessage(match[1],message);return json(res,message.deliveryStatus==='delivered'?200:502,{message,error:message.deliveryError||''});
  }
  return json(res,404,{error:'Не найдено'});
}

async function addClinicMessage(req,res,id,from){
  let body;try{body=await readBody(req,220000)}catch{return json(res,400,{error:'Неверное сообщение'})}
  const message=String(body.text||'').trim();
  const orderId=String(body.orderId||'').trim(),order=orderId?portalSnapshot().orders.find(item=>item.id===orderId&&item.clinicId===id):null;
  if(orderId&&!order)return json(res,400,{error:'Заказ не найден или не относится к этой клинике'});
  const requested=body.attachment&&typeof body.attachment==='object'?body.attachment:null;
  const stored=requested&&clinicMessageFiles[String(requested.id||'')];
  if(requested&&(!stored||stored.clinicId!==id))return json(res,400,{error:'Не удалось найти прикреплённый файл'});
  if(!message&&!stored||message.length>2000)return json(res,400,{error:'Добавьте текст или файл'});
  const preview=stored&&typeof requested.preview==='string'&&requested.preview.length<=180000&&/^data:image\/(?:jpeg|png|webp);base64,/i.test(requested.preview)?requested.preview:'';
  const attachment=stored?{id:stored.id,name:stored.name,size:stored.size,type:stored.type,preview}:null;
  const entry={id:randomBytes(12).toString('hex'),from,text:from==='support'&&attachment?.type?.startsWith('image/')?'Послано изображение':message,time:new Date().toISOString(),...(order?{orderId:order.id,orderLabel:displayOrderId(order),orderParentId:order.parentOrderId||order.id}:{}),...(attachment?{attachment}:{}),source:'platform',deliveryStatus:'pending',deliveryError:''};
  const chat=clinicChats[id]||={messages:[],updatedAt:''};
  chat.messages.push(entry);chat.updatedAt=entry.time;
  try{await saveClinicChats()}catch{return json(res,500,{error:'Не удалось сохранить сообщение'})}
  await recordPortalEvent(order?.id||'',{role:from==='client'?'clinic':'technician',name:from==='client'?(portalClient(id)?.name||'Клиника'):'Главный техник'},from==='client'?'message_received':'message_replied',{clinicId:id,summary:(order?`Заказ ${displayOrderId(order)} · `:'')+(from==='client'?'Новое сообщение от клиники':'Лаборатория ответила на сообщение')}).catch(()=>{});
  if(from==='support')await deliverSupportMessage(id,entry);
  else void deliverPortalChatMessage(id,entry).catch(error=>console.error('Clinic Telegram delivery:',error.message));
  return json(res,from==='support'&&entry.deliveryStatus==='error'?202:201,{message:entry});
}

async function handleLocations(req,res,url){
  if(req.method!=='GET')return json(res,405,{error:'Метод не поддерживается'});
  const kind=url.searchParams.get('kind'),q=String(url.searchParams.get('q')||'').trim(),city=String(url.searchParams.get('city')||'').trim();
  if(!['city','address'].includes(kind)||q.length<2||q.length>100||city.length>100)return json(res,400,{error:'Проверьте запрос'});
  const key=JSON.stringify([kind,q,city]);
  const cached=locationCache.get(key);
  if(cached&&Date.now()-cached.time<600000)return json(res,200,{items:cached.items});
  const params=new URLSearchParams({q:kind==='address'&&city?q+' '+city:q,countrycode:'RU',limit:'7'});
  if(kind==='city')params.set('layer','city');
  try{
    const response=await fetch('https://photon.komoot.io/api/?'+params,{signal:AbortSignal.timeout(4500)});
    if(!response.ok)throw new Error('service_unavailable');
    const result=await response.json();
    const items=[...new Set((result.features||[]).map(feature=>{
      const p=feature.properties||{};
      if(kind==='city')return p.name||p.city||'';
      const street=p.street||p.name||'',number=p.housenumber||'',place=p.city||p.town||p.village||city;
      return [street,number,place].filter(Boolean).join(', ');
    }).filter(Boolean))].slice(0,7);
    if(locationCache.size>300)locationCache.clear();
    locationCache.set(key,{time:Date.now(),items});
    return json(res,200,{items});
  }catch{return json(res,503,{error:'Подсказки временно недоступны'})}
}

function saveChats() {
  saveQueue = saveQueue.then(async () => {
    await fs.promises.mkdir(path.dirname(chatFile), {recursive:true, mode:0o700});
    const temporary = chatFile + '.tmp';
    await fs.promises.writeFile(temporary, JSON.stringify(chats), {mode:0o600});
    await fs.promises.rename(temporary, chatFile);
  });
  return saveQueue;
}

async function handleChat(req, res, url) {
  const operatorRoute = url.pathname.startsWith('/api/support/');
  if (operatorRoute && !isOperator(req)) return json(res, supportToken ? 401 : 503, {error:supportToken ? 'Требуется ключ оператора' : 'Панель оператора не настроена'});

  if (req.method === 'GET' && url.pathname === '/api/chat') {
    const id = url.searchParams.get('conversation') || '';
    if (!conversationIdPattern.test(id)) return json(res, 400, {error:'Неверный идентификатор чата'});
    return json(res, 200, {messages:chats[id]?.messages || []});
  }
  if (req.method === 'GET' && url.pathname === '/api/support/conversations') {
    const list = Object.entries(chats).map(([id, chat]) => ({
      id, updatedAt:chat.updatedAt, lastMessage:chat.messages.at(-1)?.text || '',
      unread:chat.messages.filter(message => message.from === 'client').length
    })).sort((a,b) => b.updatedAt.localeCompare(a.updatedAt));
    return json(res, 200, {conversations:list});
  }
  if (req.method === 'GET' && url.pathname === '/api/support/messages') {
    const id = url.searchParams.get('conversation') || '';
    if (!conversationIdPattern.test(id)) return json(res, 400, {error:'Неверный идентификатор чата'});
    return json(res, 200, {messages:chats[id]?.messages || []});
  }
  if (req.method === 'POST' && (url.pathname === '/api/chat' || url.pathname === '/api/support/reply')) {
    let body;
    try { body = await readBody(req); } catch { return json(res, 400, {error:'Неверное сообщение'}); }
    const id = String(body.conversation || '');
    const message = String(body.text || '').trim();
    if (!conversationIdPattern.test(id) || !message || message.length > 2000) return json(res, 400, {error:'Сообщение должно содержать от 1 до 2000 символов'});
    const operator = url.pathname === '/api/support/reply';
    if (operator && !chats[id]) return json(res, 404, {error:'Диалог не найден'});
    const chat = chats[id] ||= {messages:[],updatedAt:''};
    const entry = {id:`${Date.now()}-${Math.random().toString(36).slice(2)}`,from:operator?'support':'client',text:message,time:new Date().toISOString()};
    chat.messages.push(entry);
    chat.updatedAt = entry.time;
    try { await saveChats(); } catch { return json(res, 500, {error:'Не удалось сохранить сообщение'}); }
    return json(res, 201, {message:entry});
  }
  return json(res, 404, {error:'Не найдено'});
}

function serveNotFound(req, res, pathname) {
  const accept = req.headers.accept || '*/*';
  const wantsPage = /\btext\/html\b/i.test(accept) ||
    (accept === '*/*' && !req.headers['sec-fetch-dest'] && (!path.extname(pathname) || pathname.endsWith('.html')));
  res.setHeader('Vary', 'Accept, Sec-Fetch-Dest');
  if (!wantsPage || pathname === '/api') return json(res, 404, {error:'Не найдено'});

  fs.readFile(path.join(root, '404.html'), (error, html) => {
    if (error) return json(res, 404, {error:'Не найдено'});
    res.writeHead(404, {
      'Content-Type': types['.html'],
      'Cache-Control': 'no-store',
      'Content-Length': html.length
    });
    res.end(req.method === 'HEAD' ? undefined : html);
  });
}

function serveFile(req, res, pathname) {
  let file;
  const appRoute=/^\/(?:login|register|forgot-password|(?:clinic|technician|worker)(?:\/[A-Za-z0-9_-]+){0,2})\/?$/.test(pathname);
  const landingRoute=pathname==='/landing'||pathname==='/landing/';
  const publicLandingRoute=pathname==='/'||landingRoute;
  if (/^\/owner(?:\/(?:login|overview|finance|economics|production|team|clients|settings))?\/?$/.test(pathname)) {
    file = path.join(root, 'owner.html');
  } else if (pathname==='/favicon.ico') {
    file = path.join(root, 'public', 'assets', 'favicon.ico');
  } else if (publicFiles.has(pathname)||appRoute||publicLandingRoute) {
    file = path.join(root, appRoute ? 'index.html' : publicLandingRoute ? 'landing.html' : pathname);
  } else if (pathname.startsWith('/assets/')) {
    file = path.resolve(root, 'public', '.' + pathname);
    if (!file.startsWith(path.join(root, 'public', 'assets') + path.sep)) return json(res, 403, {error:'Доступ запрещён'});
  } else {
    return serveNotFound(req, res, pathname);
  }
  fs.readFile(file, (error, data) => {
    if (error) return serveNotFound(req, res, pathname);
    const isAsset=pathname.startsWith('/assets/');
    const isVersionedCode=/\.(?:js|css)$/.test(pathname)&&/[?&]v=[A-Za-z0-9._-]+/.test(req.url||'');
    const cacheControl=isAsset?'public, max-age=2592000':isVersionedCode?'public, max-age=31536000, immutable':'no-store';
    // The login and cabinet routes share one document during client-side navigation.
    if (file === path.join(root,'index.html') || file === path.join(root,'support.html')) {
      res.setHeader('Permissions-Policy','camera=(), microphone=(self), geolocation=()');
    }
    const headers={'Content-Type':types[path.extname(file)] || 'application/octet-stream','Cache-Control':cacheControl,'X-Content-Type-Options':'nosniff'};
    const canCompress=/\.(?:html|css|js)$/.test(file)&&/\bgzip\b/i.test(String(req.headers['accept-encoding']||''));
    if(req.method==='HEAD')return res.writeHead(200,headers).end();
    if(canCompress){
      gzip(data,(gzipError,compressed)=>{
        if(gzipError)return res.writeHead(200,headers).end(data);
        res.writeHead(200,{...headers,'Content-Encoding':'gzip','Vary':'Accept-Encoding','Content-Length':compressed.length});
        res.end(compressed);
      });
      return;
    }
    res.writeHead(200,{...headers,'Content-Length':data.length});
    res.end(data);
  });
}

const requestHandler=async (req,res) => {
  secureHeaders(req,res);
  let url;
  try { url = new URL(req.url || '/', 'http://localhost'); } catch { return json(res, 400, {error:'Неверный адрес'}); }
  const metricKey=url.pathname.startsWith('/api/')?`${req.method} ${url.pathname}`:'';
  const metricStartedAt=metricKey?process.hrtime.bigint():null;
  if(metricKey)res.once('finish',()=>recordApiMetric(metricKey,Number(process.hrtime.bigint()-metricStartedAt)/1e6,res.statusCode||0));
  const isSecure=Boolean(req.socket.encrypted)||req.headers['x-forwarded-proto']==='https';
  if(httpsRedirect&&!isSecure){const requestHost=String(req.headers.host||'').replace(/[^A-Za-z0-9.:[\]-]/g,'');if(!requestHost)return json(res,400,{error:'Неверный адрес'});res.writeHead(308,{Location:`https://${requestHost}${req.url||'/'}`,'Cache-Control':'no-store'});return res.end()}
  if(url.pathname==='/api/clinic/order-assistant/feedback')return saveOrderFeedback(req,res,{
    user:session(req),readBody,json,pricing:portalPricingForClinic,directory:path.join(process.env.DATA_DIR||path.join(root,'.data'),'order-assistant-feedback')
  });
  if(url.pathname==='/lead-visit-map-frame'&&req.method==='GET'){
    res.setHeader('X-Frame-Options','SAMEORIGIN');
    res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://tile.openstreetmap.org; connect-src 'none'");
    res.setHeader('Referrer-Policy','origin');
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    return res.end('<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Клиники на OpenStreetMap</title><link rel="stylesheet" href="/assets/leaflet-1.9.4/leaflet.css"><style>html,body,#map{height:100%;margin:0}aside{position:absolute;z-index:900;top:8px;right:8px;max-width:65%;background:white;color:#333;padding:6px;border-radius:4px;font:13px system-ui}</style><div id="map"></div><aside data-tile-warning hidden>Не удалось загрузить часть карты</aside><script src="/assets/leaflet-1.9.4/leaflet.js"></script><script src="/assets/chief-visit-map-frame.js?v=open-houses-1"></script></html>');
  }
  if(url.pathname==='/api/clinic/order-assistant')return interpretOrder(req,res,{user:session(req),readBody,json,pricing:portalPricingForClinic});
  if (url.pathname.startsWith('/api/chat-dictation/')) {
    const user = session(req);
    const owner = user ? user.role + '/' + user.subjectId : isOperator(req) ? 'support/operator' : null;
    return handleDictation(req, res, url.pathname.slice('/api/chat-dictation/'.length), owner, json);
  }
  if(url.pathname==='/api/health'){
    if(req.method!=='GET')return json(res,405,{error:'Метод не поддерживается'});
    if(!isOperator(req))return json(res,supportToken?401:503,{error:supportToken?'Требуется ключ оператора':'Метрики не настроены'});
    return json(res,200,{ok:true,service:'create-dental',metrics:apiMetricsSnapshot()});
  }
  if(url.pathname.startsWith('/api/large-upload/'))return json(res,410,{error:'Загрузка по ссылке из Telegram закрыта. Используйте кабинет клиники.'});
  if(url.pathname.startsWith('/api/cad-preview/')){try{return await handleCadPreview(req,res,url)}catch(error){console.error('CAD preview request failed:',error.message);return json(res,500,{error:'Ошибка предпросмотра CAD'})}}
  if(url.pathname.startsWith('/api/owner/'))return handleOwner(req,res,url);
  if(url.pathname==='/api/chief/leads'||url.pathname.startsWith('/api/chief/leads/'))return handleChiefLeads(req,res,url,{user:session(req),json,readBody});
  if(url.pathname==='/api/chief-finance')return handleChiefFinance(req,res,session(req));
  if(url.pathname==='/api/chief-finance/accounting')return handleChiefAccounting(req,res,url,session(req));
  if(url.pathname==='/api/chief-finance/telegram')return handleFinanceTelegram(req,res);
  if(url.pathname.startsWith('/api/')&&session(req)?.role==='owner'&&url.pathname!=='/api/auth/logout')return json(res,403,{error:'Используйте кабинет владельца'});
  if(url.pathname==='/api/payroll'||url.pathname==='/api/payroll/settings')return handlePayroll(req,res,url,{user:session(req),json,readBody});
  if(url.pathname.startsWith('/api/auth/'))return handleAuth(req,res,url);
  if(url.pathname==='/api/uploads/init'||url.pathname.startsWith('/api/uploads/')){try{return await handleUploads(req,res,url)}catch(error){console.error('Upload request failed:',error.message);return json(res,500,{error:'Ошибка загрузки файла'})}}
  if(url.pathname==='/api/clinic-message-files'||url.pathname.startsWith('/api/clinic-message-files/')){
    try{return await handleClinicMessageFiles(req,res,url)}catch{return json(res,500,{error:'Ошибка файла сообщения'})}
  }
  if(/^\/api\/orders\/[A-Za-z0-9_-]{1,80}\/cad-preview-link$/.test(url.pathname))return handleCadPreviewLink(req,res,url);
  if(/^\/api\/orders\/[A-Za-z0-9_-]{1,80}\/(?:group-cad|group-assignment)$/.test(url.pathname))return handleGroupCadAssignment(req,res,url);
  if(/^\/api\/orders\/[A-Za-z0-9_-]{1,80}\/confirm$/.test(url.pathname))return handleOrderConfirmation(req,res,url);
  if(/^\/api\/orders\/[A-Za-z0-9_-]{1,80}\/accept-delivery$/.test(url.pathname))return handleDeliveryReceipt(req,res,url);
  if(/^\/api\/orders\/[A-Za-z0-9_-]{1,80}\/assignment$/.test(url.pathname))return handleOrderAssignment(req,res,url);
  if(url.pathname.startsWith('/api/orders/')&&(url.pathname.endsWith('/files')||url.pathname.endsWith('/rework')||url.pathname.endsWith('/cad-review')||url.pathname.endsWith('/client-request')||url.pathname.endsWith('/milling')||url.pathname.endsWith('/delivery'))){
    try{return url.pathname.endsWith('/delivery')?await handleGroupDelivery(req,res,url):url.pathname.endsWith('/client-request')?await handleClientRequestCreate(req,res,url):url.pathname.endsWith('/cad-review')?await handleCadReview(req,res,url):url.pathname.endsWith('/rework')?await handleOrderRework(req,res,url):url.pathname.endsWith('/milling')?await handleOrderMilling(req,res,url):await handleOrderFiles(req,res,url)}catch(error){console.error('Order request failed:',error.message);return json(res,500,{error:'Ошибка обработки заказа'})}
  }
  if(/^\/api\/orders\/[A-Za-z0-9_-]{1,80}$/.test(url.pathname))return handleOrderResource(req,res,url);
  if(url.pathname.startsWith('/api/staff-chat/'))return handleStaffChats(req,res,url);
  if(url.pathname==='/api/notifications')return handleNotifications(req,res);
  if(url.pathname==='/api/integrations/telegram')return handleTelegramIntegration(req,res);
  if(url.pathname==='/api/integrations/sent-mail')return handleSentMailIntegration(req,res);
  if(url.pathname==='/api/employee-telegram/pair')return handleEmployeeTelegramPair(req,res);
  if(url.pathname.startsWith('/api/order-files/')){try{return await handleOrderFiles(req,res,url)}catch{return json(res,500,{error:'Ошибка чтения файла'})}}
  if(url.pathname==='/api/locations')return handleLocations(req,res,url);
  if(url.pathname==='/api/clinic-messages'||url.pathname.startsWith('/api/clinic-messages/')||url.pathname.startsWith('/api/chief/conversations')){
    try{return await handleClinicMessages(req,res,url)}catch{return json(res,500,{error:'Ошибка сообщений'})}
  }
  if(url.pathname.startsWith('/api/client-requests/'))return handleClientRequestDecision(req,res,url);
  if(req.method==='GET'&&url.pathname==='/api/clinic/doctors/telegram'){
    const user=session(req);
    if(user?.role!=='clinic')return json(res,403,{error:'Войдите в кабинет клиники'});
    return json(res,200,{linked:telegramBridge.linkedDoctorIds(portalClient(user.subjectId))});
  }
  const doctorTelegramRoute=url.pathname.match(/^\/api\/clinic\/doctors\/([A-Za-z0-9_-]{1,80})\/telegram$/);
  if(doctorTelegramRoute){
    const user=session(req);
    if(user?.role!=='clinic')return json(res,403,{error:'Войдите в кабинет клиники'});
    if(!['GET','POST'].includes(req.method))return json(res,405,{error:'Метод не поддерживается'});
    try{
      const {action,confirmKey,handle}=req.method==='GET'?{action:'status'}:await readBody(req,1000);
      if(user.chiefVisit&&req.method==='POST'&&action!=='handle')return json(res,403,{error:'При входе главного техника можно только указать ник врача до привязки Telegram.'});
      return json(res,200,await telegramBridge.doctorConnection(user.subjectId,doctorTelegramRoute[1],action,confirmKey,handle));
    }catch(error){return json(res,error.status||400,{error:error.status?error.message:'Не удалось изменить привязку Telegram'})}
  }
  if(url.pathname==='/api/portal'||url.pathname.startsWith('/api/portal/'))return handlePortal(req,res,url);
  if (url.pathname.startsWith('/api/')) {
    try { return await handleChat(req,res,url); } catch { return json(res, 500, {error:'Ошибка сервера'}); }
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, {error:'Метод не поддерживается'});
  return serveFile(req,res,url.pathname);
};
if(Boolean(tlsKeyFile)!==Boolean(tlsCertFile))throw new Error('Set both TLS_KEY_FILE and TLS_CERT_FILE to enable HTTPS');
const server=tlsKeyFile&&tlsCertFile?https.createServer({key:fs.readFileSync(tlsKeyFile),cert:fs.readFileSync(tlsCertFile)},requestHandler):http.createServer(requestHandler);
await fs.promises.mkdir(path.join(root,'.data'),{recursive:true,mode:0o700});
await fs.promises.chmod(path.join(root,'.data'),0o700);
await fs.promises.mkdir(uploadDir,{recursive:true,mode:0o700});
await fs.promises.chmod(uploadDir,0o700);
await fs.promises.mkdir(clinicMessageUploadDir,{recursive:true,mode:0o700});
await fs.promises.chmod(clinicMessageUploadDir,0o700);
telegramBridge=createTelegramBridge({passwordRequests,saveCadDecision:saveClinicCadDecision,acceptDelivery:acceptClinicDelivery,publicUrl:publicBaseUrl(),onClinicMessage:appendTelegramClinicMessage,onBotMessage:appendTelegramClinicMessage,loadClinicAttachment:loadTelegramAttachment});
onCommittedOrders(telegramBridge.notifyStageChanges);
employeeTelegramBridge=createEmployeeTelegramBridge({
  tokenFile:integrationSecretFiles.employeeTelegramBotToken,
  passwordMessage:message=>felixPasswordMessage(message,passwordRequests),
  passwordDecision:query=>felixPasswordDecision(query,passwordRequests),
  uploadCadFile:uploadEmployeeCadFile,
});
financeTelegramBridge=createFinanceTelegramBridge({
  file:process.env.FINANCE_TELEGRAM_STATE_FILE||path.join(process.env.DATA_DIR||path.join(root,'.data'),'finance-telegram.json'),
  ledger:financeLedger,
  accountExists:id=>chiefMessageRecipients().some(chief=>chief.id===id),
  otherBotIds:()=>[
    process.env.TELEGRAM_BOT_TOKEN||readIntegrationSecret('telegramBotToken'),
    process.env.EMPLOYEE_TELEGRAM_BOT_TOKEN||readIntegrationSecret('employeeTelegramBotToken')
  ].filter(Boolean).map(token=>token.trim().split(':')[0])
});
server.listen(port,host,()=>{
  void syncDeliveryExpenses();
  console.log(`Create Dental: ${tlsKeyFile?'https':'http'}://${host}:${port}`);
  void sentMailArchive.flush().catch(()=>{});
  const sentCopyTimer=setInterval(()=>void sentMailArchive.flush().catch(()=>{}),60*1000);sentCopyTimer.unref();
  // Integrations may need a network round-trip to Telegram. They must not
  // delay the HTTP listener and turn a deploy/restart into a visible 502.
  void telegramBridge.start().catch(error=>console.error('Telegram bridge startup failed:',error.message));
  void employeeTelegramBridge.start().catch(error=>console.error('Employee Telegram bridge startup failed:',error.message));
  void financeTelegramBridge.start().catch(()=>console.error('Finance Telegram bridge startup failed'));
  const backup=async()=>{try{const saved=await createDataBackup();console.log(`Data backup created: ${path.basename(saved)}`)}catch(error){console.error('Data backup failed:',error.message)}};
  void backup();
  const backupTimer=setInterval(backup,24*60*60*1000);backupTimer.unref();
  const deliveryTimer=setInterval(()=>{for(const [clinicId,chat] of Object.entries(clinicChats))for(const message of chat.messages||[])if((message.deliveryStatus==='pending'||message.deliveryStatus==='error')&&(Number(message.deliveryAttempts)||0)<5)void deliverPortalChatMessage(clinicId,message).catch(error=>console.error('Chat delivery retry:',error.message))},60*1000);deliveryTimer.unref();
  void cleanupOrphanMessageFiles();const cleanupTimer=setInterval(()=>void cleanupOrphanMessageFiles(),6*60*60*1000);cleanupTimer.unref();
  const uploadCleanupTimer=setInterval(()=>{void cleanupClinicDraftUploads();const now=Date.now(),token=readIntegrationSecret('yandexDiskToken');for(const [id,item] of taskDraftFiles){
    if(item.expires<now){taskDraftFiles.delete(id);void deleteDiskResource(token,taskDiskPath(item.file)).catch(()=>{})}
  }
  for(const [id,item] of diskUploadSessions)if(item.expiresAt<now){diskUploadSessions.delete(id);if(!item.completing&&(item.target!=='staff-message'||!item.completed))void deleteDiskResource(token,item.diskPath).catch(()=>{})}let linksChanged=false;for(const [id,item] of largeUploadLinks)if(item.expiresAt<now||item.usedAt&&item.usedAt<now-24*60*60*1000){if(item.draft&&!item.claimedOrderId)for(const attachmentId of item.draftAttachmentIds||[]){const source=clinicMessageFiles[String(attachmentId)];if(source?.diskPath)void deleteDiskResource(token,source.diskPath).catch(()=>{});delete clinicMessageFiles[String(attachmentId)]}if(item.draft&&!item.claimedOrderId)void saveClinicMessageFiles().catch(()=>{});largeUploadLinks.delete(id);linksChanged=true}if(linksChanged)void persistLargeUploadLinks().catch(()=>{});for(const [id,item] of cadPreviewLinks)if(item.expiresAt<now)cadPreviewLinks.delete(id)},10*60*1000);uploadCleanupTimer.unref();
  void (async()=>{
    for(const order of portalSnapshot().orders){
      await ensureOrderFilesOnDisk(order.id).catch(error=>console.error('Legacy order file migration failed:',error.message));
      await ensurePublicOrderFolder(order.id).catch(error=>console.error('Yandex Disk folder publication failed:',error.message));
    }
  })();
});
