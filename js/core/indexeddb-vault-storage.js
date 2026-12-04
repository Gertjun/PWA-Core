// D33 M1: isolated encrypted-record storage primitive, NOT a vault adapter.
// One app namespace per DB. Nothing selects this backend automatically.
const STORE='vault-record';
const KEY='current';
const prefixPattern=/^[a-z0-9][a-z0-9._-]*$/i;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const b64=x=>typeof x==='string'&&x.length>0&&x.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(x);
const box=x=>exact(x,['iv','data'])&&b64(x.iv)&&b64(x.data);
export class StorageRevisionConflictError extends Error {
  constructor(){super('De duurzame kluisrevisie is intussen gewijzigd.');this.name='StorageRevisionConflictError';}
}
export class IndexedVaultStorageError extends Error {
  constructor(code,cause){super(code==='QUOTA'?'De opslag op dit apparaat is vol.':'De IndexedDB-kluisopslag is niet beschikbaar of niet bevestigd.',{cause});this.name='IndexedVaultStorageError';this.code=code;}
}
const storageError=(error,code='TRANSACTION')=>error instanceof StorageRevisionConflictError||error instanceof IndexedVaultStorageError?error:new IndexedVaultStorageError(error?.name==='QuotaExceededError'?'QUOTA':code,error);
function requireValue(ok){if(!ok)throw new IndexedVaultStorageError('INVALID_RECORD');}
function parse(raw){try{return JSON.parse(raw);}catch{throw new IndexedVaultStorageError('INVALID_RECORD');}}
function checkedSnapshot(value){
  const s=structuredClone(value);
  requireValue(exact(s,['envelope','sync','device','deviceId'])&&typeof s.envelope==='string');
  const e=parse(s.envelope);
  requireValue(exact(e,['format','version','kdf','wrappedKey','payload','updatedAt'])&&e.format==='pwa-vault'&&e.version===1&&
    exact(e.kdf,['name','iterations','salt'])&&e.kdf.name==='PBKDF2-SHA256'&&Number.isSafeInteger(e.kdf.iterations)&&e.kdf.iterations>=100000&&e.kdf.iterations<=2000000&&b64(e.kdf.salt)&&box(e.wrappedKey)&&box(e.payload)&&Number.isSafeInteger(e.updatedAt)&&e.updatedAt>=0);
  requireValue(s.device===null||(typeof s.device==='string'&&box(parse(s.device))));
  requireValue(s.deviceId===null||(typeof s.deviceId==='string'&&uuid.test(s.deviceId)));
  if(s.sync!==null){
    requireValue(typeof s.sync==='string');const m=parse(s.sync);
    requireValue(m&&typeof m==='object'&&!Array.isArray(m)&&Object.keys(m).every(k=>
      k==='sha'?(m[k]===null||typeof m[k]==='string'&&m[k].length<=128):
      k==='lastSyncAt'?(m[k]===null||Number.isSafeInteger(m[k])&&m[k]>=0):
      ['dirty','keyDirty','force'].includes(k)&&typeof m[k]==='boolean'));
  }
  return s;
}
function checkedRecord(value){
  if(value===undefined)return null;
  requireValue(exact(value,['version','revision','state','snapshot'])&&value.version===1&&
    typeof value.revision==='string'&&uuid.test(value.revision)&&['active','staged'].includes(value.state));
  checkedSnapshot(value.snapshot);
  return value;
}
const sameSnapshot=(a,b)=>a.envelope===b.envelope&&a.sync===b.sync&&a.device===b.device&&a.deviceId===b.deviceId;
export async function openIndexedVaultStorage({storagePrefix,indexedDB=globalThis.indexedDB}={}){
  if(typeof storagePrefix!=='string'||!prefixPattern.test(storagePrefix))throw new TypeError('Ongeldige opslagprefix.');
  if(!indexedDB||typeof indexedDB.open!=='function')throw new IndexedVaultStorageError('UNAVAILABLE');
  const db=await new Promise((resolve,reject)=>{
    let abandoned=false,request;
    try{request=indexedDB.open('pwa-core-vault:'+storagePrefix,1);}catch(e){reject(storageError(e,'OPEN'));return;}
    request.onupgradeneeded=()=>{
      if(abandoned){request.transaction.abort();return;}
      if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE);
    };
    request.onblocked=()=>{abandoned=true;reject(new IndexedVaultStorageError('BLOCKED'));};
    request.onerror=()=>reject(storageError(request.error,'OPEN'));
    request.onsuccess=()=>{if(abandoned)request.result.close();else resolve(request.result);};
  });
  let closed=false;
  const transactions=new Set();
  function close(){
    if(closed)return;closed=true;
    for(const tx of transactions)try{tx.abort();}catch{}
    db.close();
  }
  db.onversionchange=close;
  db.onclose=close;
  function transaction(mode,operation,signal){
    if(closed)return Promise.reject(new IndexedVaultStorageError('CLOSED'));
    if(signal?.aborted)return Promise.reject(new IndexedVaultStorageError('ABORTED'));
    return new Promise((resolve,reject)=>{
      let tx,error,result;
      try{
        // strict is a durability hint, not a guarantee against OS/eviction.
        tx=mode==='readwrite'?db.transaction(STORE,mode,{durability:'strict'}):db.transaction(STORE,mode);
      }catch(e){reject(storageError(e));return;}
      transactions.add(tx);
      const abort=()=>{error=new IndexedVaultStorageError('ABORTED');try{tx.abort();}catch{}};
      const finish=()=>{transactions.delete(tx);signal?.removeEventListener('abort',abort);};
      tx.oncomplete=()=>{finish();resolve(result);};
      tx.onabort=()=>{finish();reject(error||storageError(tx.error));};
      tx.onerror=event=>{if(!error)error=storageError(event.target?.error||tx.error);};
      signal?.addEventListener('abort',abort,{once:true});
      if(signal?.aborted){abort();return;}
      const fail=e=>{error=storageError(e);try{tx.abort();}catch{}};
      try{
        const store=tx.objectStore(STORE),request=store.get(KEY);
        request.onsuccess=()=>{try{result=operation(checkedRecord(request.result),store);}catch(e){fail(e);}};
      }catch(e){fail(e);}
    });
  }
  const read=()=>transaction('readonly',current=>current);
  async function write(expectedRevision,snapshot,state,signal){
    requireValue(expectedRevision===null||typeof expectedRevision==='string'&&uuid.test(expectedRevision));
    const s=checkedSnapshot(snapshot);
    const record={version:1,revision:crypto.randomUUID(),state,snapshot:s};
    return transaction('readwrite',(current,store)=>{
      if((current?.revision??null)!==expectedRevision)throw new StorageRevisionConflictError();
      // Staged legacy copies are intentionally NOT usable as active storage.
      if(current?.state==='staged'||state==='staged'&&current)throw new StorageRevisionConflictError();
      store.put(record,KEY);
      return record;
    },signal);
  }
  const commit=(expectedRevision,snapshot,{signal}={})=>write(expectedRevision,snapshot,'active',signal);
  // Preparation only. No localStorage write/removal and no automatic promotion.
  // Caller must hold the exclusive app session and cryptographically validate
  // the source (including app payload contract) in verify().
  async function stageLegacy({storage,verify,signal}={}){
    if(!storage||typeof storage.getItem!=='function'||typeof verify!=='function')throw new TypeError('Migratie vereist bron en verificatie.');
    const capture=()=>checkedSnapshot({envelope:storage.getItem(storagePrefix+':vault'),sync:storage.getItem(storagePrefix+':sync'),
      device:storage.getItem(storagePrefix+':device'),deviceId:storage.getItem(storagePrefix+':device-id')});
    const source=capture();
    if(await verify(structuredClone(source))!==true)throw new IndexedVaultStorageError('INVALID_SOURCE');
    if(signal?.aborted)throw new IndexedVaultStorageError('ABORTED');
    if(!sameSnapshot(source,capture()))throw new StorageRevisionConflictError();
    const previous=await read();
    let staged;
    if(previous){
      if(previous.state!=='staged'||!sameSnapshot(previous.snapshot,source))throw new StorageRevisionConflictError();
      staged=previous; // exact interrupted preparation is safe to resume
    }else staged=await write(null,source,'staged',signal);
    const confirmed=await read();
    if(!confirmed||confirmed.revision!==staged.revision||confirmed.state!=='staged'||
      !sameSnapshot(confirmed.snapshot,source)||!sameSnapshot(source,capture()))throw new StorageRevisionConflictError();
    return confirmed;
  }
  return Object.freeze({read,commit,stageLegacy,close});
}
