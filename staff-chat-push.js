import {sign} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const oauthUrl = 'https://oauth2.googleapis.com/token';
const fcmScope = 'https://www.googleapis.com/auth/firebase.messaging';
const androidPackage = 'com.example.createdental_crm';
const requestTimeout = 15000;

function retryableStatus(status) {
  return status === 408 || status === 429 || status >= 500;
}

function retryDelay(response, attempt) {
  const retryAfter = response?.headers.get('retry-after');
  const minimum = response?.status === 429 ? 60000 : 1200 * 2 ** attempt;
  const requested = retryAfter && (/^\d+$/.test(retryAfter)
    ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - Date.now());
  return Math.max(minimum, requested || 0) + Math.floor(Math.random() * 500);
}

// Do not log the token, message body, credentials, or response from Firebase.
async function firebaseRequest(stage, url, options, stillActive = () => true) {
  const deadline = Date.now() + 540000;
  for (let attempt = 0; ; attempt++) {
    if (!stillActive()) return null;
    let response, reason, transient;
    try {
      response = await fetch(url, {...options, signal:AbortSignal.timeout(requestTimeout)});
      if (response.ok || !retryableStatus(response.status)) {
        if (!response.ok) console.warn('Staff push', stage, 'HTTP', response.status);
        const credentials = stage === 'oauth' && response.ok ? await response.json() : null;
        return {response, credentials};
      }
      reason = 'HTTP ' + response.status;
      transient = true;
      await response.body?.cancel().catch(()=>{});
    } catch (error) {
      const timeout = error.name === 'TimeoutError' || error.name === 'AbortError';
      const code = error.cause?.code;
      reason = timeout ? 'timeout' : ['ECONNRESET','EAI_AGAIN','ENETUNREACH','UND_ERR_CONNECT_TIMEOUT'].includes(code) ? code : 'network';
      transient = timeout || error instanceof TypeError || error instanceof SyntaxError;
    }
    const delay = retryDelay(response, attempt);
    const retry = transient && attempt < 2 && Date.now() + delay < deadline;
    console.warn('Staff push', stage, reason, 'attempt', attempt + 1, retry ? 'retry' : 'stopped');
    if (!retry) throw new Error('Firebase ' + stage + ' failed');
    await new Promise(resolve=>setTimeout(resolve, delay));
  }
}

export function isStaffPushToken(token) {
  return typeof token === 'string' && /^[A-Za-z0-9_:-]{1,2048}$/.test(token);
}

function createFirebaseAccess({credentialsFile}) {
  let cached, pending, warnedMissing = false;

  async function refreshAccess() {
    let credentials;
    try {
      if (credentialsFile) credentials = await fs.promises.readFile(credentialsFile, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw new Error('Unable to read Firebase service account');
    }
    if (credentials === undefined) {
      if (!warnedMissing) console.warn('Staff chat push needs a Firebase service account');
      warnedMissing = true;
      return null;
    }
    const account = JSON.parse(credentials);
    if (account?.type !== 'service_account' || typeof account.project_id !== 'string' || !/^[a-z0-9-]{1,80}$/.test(account.project_id) ||
        typeof account.client_email !== 'string' || typeof account.private_key !== 'string') {
      throw new Error('Invalid Firebase service account');
    }

    const issuedAt = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({alg:'RS256',typ:'JWT'})).toString('base64url');
    const claims = Buffer.from(JSON.stringify({
      iss:account.client_email, scope:fcmScope, aud:oauthUrl, iat:issuedAt, exp:issuedAt+3600
    })).toString('base64url');
    const unsigned = `${header}.${claims}`;
    const signature = sign('sha256', Buffer.from(unsigned), account.private_key).toString('base64url');
    const {response,credentials:auth} = await firebaseRequest('oauth', oauthUrl, {
      method:'POST', redirect:'error',
      body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:`${unsigned}.${signature}`})
    });
    if (!response.ok) throw new Error(`Firebase authorization status ${response.status}`);
    const {access_token:token,expires_in:expiresIn} = auth;
    if (typeof token !== 'string' || !token || !Number.isFinite(expiresIn) || expiresIn <= 0) {
      throw new Error('Invalid Firebase authorization response');
    }
    cached = {token, projectId:account.project_id, expiresAt:issuedAt*1000+expiresIn*1000};
    return cached;
  }

  return function access() {
    if (cached?.expiresAt > Date.now()+60000) return Promise.resolve(cached);
    if (!pending) pending = refreshAccess().finally(()=>{pending=undefined});
    return pending;
  };
}

export function createStaffChatPush({file,credentialsFile,isActive}) {
  let devices = new Map(), queue = Promise.resolve();
  const access = createFirebaseAccess({credentialsFile});
  try {
    devices = new Map(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Unable to load staff chat push registrations');
  }

  function update(action) {
    const task = queue.catch(()=>{}).then(async()=>{
      const next = new Map(devices);
      if (!action(next)) return;
      await fs.promises.mkdir(path.dirname(file), {recursive:true,mode:0o700});
      const temporary = file+'.tmp';
      await fs.promises.writeFile(temporary, JSON.stringify([...next]), {mode:0o600});
      await fs.promises.rename(temporary, file);
      devices = next;
    });
    queue = task;
    return task;
  }

  function register(token, sessionKey, recipientId) {
    return update(next=>{
      const registration = {sessionKey,recipientId};
      if (!isActive(registration)) return false;
      let changed = false;
      for (const [existingToken, device] of next) {
        if (!isActive(device) || device.sessionKey === sessionKey && existingToken !== token) {
          next.delete(existingToken);
          changed = true;
        }
      }
      if (next.get(token)?.sessionKey === sessionKey) return changed;
      next.set(token, registration);
      return true;
    });
  }

  function unregister(token, sessionKey) {
    return update(next=>next.get(token)?.sessionKey === sessionKey && next.delete(token));
  }

  function recipients() {
    return new Set([...devices.values()].filter(isActive).map(device=>device.recipientId));
  }

  function send({recipientId,peerId,messageId}) {
    return deliver({type:'staff_chat',peerId,messageId,recipientId});
  }

  function sendNotice({recipientId,noticeId,kind,orderId}) {
    return deliver({type:'staff_notice',recipientId,noticeId,kind,orderId});
  }

  async function deliver(data) {
    const {recipientId}=data;
    const targets = [...devices].filter(([,device])=>device?.recipientId === recipientId && isActive(device));
    if (!targets.length) return;
    const auth = await access();
    if (!auth) return;
    const endpoint = `https://fcm.googleapis.com/v1/projects/${auth.projectId}/messages:send`;
    const deliveries = await Promise.allSettled(targets.map(async([token,device])=>{
      const active = () => devices.get(token) === device && isActive(device);
      const attempt = await firebaseRequest(data.type, endpoint, {
        method:'POST', redirect:'error',
        headers:{Authorization:`Bearer ${auth.token}`,'Content-Type':'application/json'},
        body:JSON.stringify({message:{
          token,
          data,
          android:{priority:'high',ttl:'600s',restricted_package_name:androidPackage}
        }})
      }, active);
      if (!attempt) return;
      const {response} = attempt;
      if (response.ok) { await response.body?.cancel().catch(()=>{}); return; }
      const result = await response.json();
      const unregistered = result?.error?.details?.some(detail=>detail?.errorCode === 'UNREGISTERED');
      if (unregistered) await update(next=>next.get(token) === device && next.delete(token));
      else throw new Error(`Firebase send status ${response.status}`);
    }));
    if (deliveries.some(delivery=>delivery.status === 'rejected')) throw new Error('Unable to send staff chat push to all registered devices');
  }

  return {register,unregister,send,recipients,sendNotice};
}
