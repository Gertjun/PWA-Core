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
  if(value?.state==='reset-tombstone'){
    requireValue(exact(value,['version','state','revision','migrationId','resetId'])&&value.version===1&&[value.revision,value.migrationId,value.resetId].every(v=>typeof v==='string'&&uuid.test(v)));
    return value;
  }
  const fields=['version','revision','state','snapshot','migrationId','sourceKind'];
  if(value?.resetFrom!==undefined){
    const from=value.resetFrom;
    requireValue(value.state==='staged'&&value.sourceKind==='fresh'&&exact(from,['revision','migrationId','resetId'])&&
      Object.values(from).every(v=>typeof v==='string'&&uuid.test(v)));
    fields.push('resetFrom');
  }
  // D34: 'marking' says the reference may already have been written, so this
  // stage can be the only copy. 'lostFrom' replaces the reference to a
  // database that no longer exists.
  if(value?.marking!==undefined){
    requireValue(value.state==='staged'&&value.marking===true);
    fields.push('marking');
  }
  if(value?.lostFrom!==undefined){
    const from=value.lostFrom;
    requireValue(value.state==='staged'&&value.sourceKind==='fresh'&&value.resetFrom===undefined&&exact(from,['envelope'])&&
      (from.envelope===null||isReference(from.envelope)));
    fields.push('lostFrom');
  }
  requireValue(exact(value,fields)&&value.version===1&&
    typeof value.revision==='string'&&uuid.test(value.revision)&&['active','staged'].includes(value.state)&&
    (value.migrationId===null||typeof value.migrationId==='string'&&uuid.test(value.migrationId))&&
    (value.state!=='staged'||value.migrationId===value.revision)&&
    ['isolated','legacy','fresh'].includes(value.sourceKind)&&
    (value.sourceKind==='isolated'?(value.migrationId===null&&value.state==='active'):value.migrationId!==null));
  checkedSnapshot(value.snapshot);
  return value;
}
function isReference(raw){
  if(typeof raw!=='string')return false;
  let value;try{value=JSON.parse(raw);}catch{return false;}
  return value?.format==='pwa-vault'&&value.version===2&&['indexeddb','indexeddb-reset'].includes(value.backend);
}
const isSnapshot=value=>{try{checkedSnapshot(value);return true;}catch{return false;}};
const isVault=envelope=>typeof envelope==='string'&&isSnapshot({envelope,sync:null,device:null,deviceId:null});
const digest=async raw=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const samePending=(a,b)=>['resetFrom','lostFrom','marking'].every(key=>JSON.stringify(a[key])===JSON.stringify(b[key]));
const sameSnapshot=(a,b)=>a.envelope===b.envelope&&a.sync===b.sync&&a.device===b.device&&a.deviceId===b.deviceId;
export async function openIndexedVaultStorage({storagePrefix,indexedDB=globalThis.indexedDB,allowIsolated=false}={}){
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
  const legacyKey=storagePrefix+':vault';
  // A v1 reader rejects version 2 before trying to unwrap a key. This
  // marker is NOT a valid encrypted envelope and contains no payload.
  const marker=id=>JSON.stringify({format:'pwa-vault',version:2,kdf:{},wrappedKey:{},payload:{},backend:'indexeddb',migrationId:id});
  // Reset intent is a fail-closed local marker, never an encrypted vault.
  // M3f.1 intentionally does not delete a record or any credential.
  const resetMarker=(record,resetId)=>JSON.stringify({format:'pwa-vault',version:2,kdf:{},wrappedKey:{},payload:{},backend:'indexeddb-reset',migrationId:record.migrationId,revision:record.revision,resetId});
  function resetIntent(raw,record){
    if(typeof raw!=='string'||record?.state!=='active'||!record.migrationId)return null;
    let value;try{value=JSON.parse(raw);}catch{return null;}
    return typeof value?.resetId==='string'&&uuid.test(value.resetId)&&raw===resetMarker(record,value.resetId)?value.resetId:null;
  }
  function assertSession(hasSession,signal){
    if(signal?.aborted)throw new IndexedVaultStorageError('ABORTED');
    if(typeof hasSession!=='function'||hasSession()!==true)throw new IndexedVaultStorageError('SESSION_REQUIRED');
  }
  function assertMarker(storage,id,hasSession,signal){
    assertSession(hasSession,signal);
    if(!storage||storage.getItem(legacyKey)!==marker(id))throw new IndexedVaultStorageError('MIGRATION_MARKER');
  }
  async function write(expectedRevision,snapshot,state,{signal,storage,hasSession,sourceKind='isolated'}={}){
    requireValue(expectedRevision===null||typeof expectedRevision==='string'&&uuid.test(expectedRevision));
    const s=checkedSnapshot(snapshot);
    const revision=crypto.randomUUID();
    const saved=await transaction('readwrite',(current,store)=>{
      if((current?.revision??null)!==expectedRevision)throw new StorageRevisionConflictError();
      // Staged legacy copies are intentionally NOT usable as active storage.
      if(current?.state==='reset-tombstone'||current?.state==='staged'||state==='staged'&&current)throw new StorageRevisionConflictError();
      if(state==='active'&&!current?.migrationId&&!allowIsolated)throw new IndexedVaultStorageError('MIGRATION_STAGE');
      if(current?.migrationId)assertMarker(storage,current.migrationId,hasSession,signal);
      if(state==='staged')assertSession(hasSession,signal);
      const record={version:1,revision,state,snapshot:s,migrationId:state==='staged'?revision:current?.migrationId??null,sourceKind:current?.sourceKind??sourceKind};
      store.put(record,KEY);
      return record;
    },signal);
    if(saved.state==='active'&&saved.migrationId)assertMarker(storage,saved.migrationId,hasSession);
    return saved;
  }
  const commit=(expectedRevision,snapshot,{signal,storage,hasSession}={})=>write(expectedRevision,snapshot,'active',{signal,storage,hasSession});
  // Preparation only. No localStorage write/removal and no automatic promotion.
  // Caller must hold the exclusive app session and cryptographically validate
  // the source (including app payload contract) in verify().
  const cleanupKeys=['sync','device','device-id','biometric'].map(suffix=>storagePrefix+':'+suffix);
  const cleanupComplete=storage=>cleanupKeys.every(key=>storage.getItem(key)===null);
  function captureLegacy(storage){
    if(!storage||typeof storage.getItem!=='function')throw new TypeError('Migratie vereist bronopslag.');
    return {envelope:storage.getItem(legacyKey),sync:storage.getItem(storagePrefix+':sync'),
      device:storage.getItem(storagePrefix+':device'),deviceId:storage.getItem(storagePrefix+':device-id')};
  }
  const emptySource=s=>Object.values(s).every(v=>v===null);
  function assertSource(storage,record,hasSession,signal,allowMarker=false){
    assertSession(hasSession,signal);
    const raw=captureLegacy(storage),m=marker(record.migrationId);
    if(record.resetFrom){
      const from=record.resetFrom;
      // A missing reset reference hides nothing: that vault was wiped on purpose.
      const validMarker=raw.envelope===null||raw.envelope===resetMarker(from,from.resetId)||allowMarker&&raw.envelope===m;
      if(!validMarker||!cleanupComplete(storage))throw new StorageRevisionConflictError();
      return;
    }
    if(record.lostFrom){
      // Leftovers of the lost vault are never used; only the reference counts.
      if(raw.envelope!==record.lostFrom.envelope&&!(allowMarker&&raw.envelope===m))throw new StorageRevisionConflictError();
      return;
    }
    if(allowMarker&&raw.envelope===m)raw.envelope=record.sourceKind==='legacy'?record.snapshot.envelope:null;
    const ok=record.sourceKind==='fresh'?emptySource(raw):sameSnapshot(raw,record.snapshot);
    if(!ok)throw new StorageRevisionConflictError();
  }
  // May the vault now in normal storage replace this unfinished record? Yes
  // for a wiped generation, a new vault that was never opened, and an older
  // copy of the SAME vault (same password wrapping, not a later moment). Never when the reference
  // was possibly written, or when a different vault stands there now.
  const isObsolete=(record,envelope)=>{
    if(record.state==='reset-tombstone')return true;
    if(record.state!=='staged'||record.marking)return false;
    if(record.sourceKind==='fresh')return true;
    const [a,b]=[record.snapshot.envelope,envelope].map(parse);
    return b.updatedAt>=a.updatedAt&&['kdf','wrappedKey'].every(key=>JSON.stringify(a[key])===JSON.stringify(b[key]));
  };
  async function stage(sourceKind,{storage,verify,hasSession,signal,snapshot,lost=false}={}){
    assertSession(hasSession,signal);
    if(typeof verify!=='function')throw new TypeError('Migratie vereist verificatie.');
    const captured=captureLegacy(storage);
    if(sourceKind==='fresh'&&(lost?captured.envelope!==null&&!isReference(captured.envelope):!emptySource(captured)))throw new StorageRevisionConflictError();
    const source=checkedSnapshot(sourceKind==='legacy'?captured:snapshot);
    if(await verify(structuredClone(source))!==true)throw new IndexedVaultStorageError('INVALID_SOURCE');
    assertSession(hasSession,signal);
    if(!sameSnapshot(captured,captureLegacy(storage)))throw new StorageRevisionConflictError();
    const previous=await read();
    assertSession(hasSession,signal);
    let staged;
    if(previous?.state==='staged'&&previous.sourceKind===sourceKind&&sameSnapshot(previous.snapshot,source))staged=previous;
    else if(previous&&sourceKind==='legacy'&&isObsolete(previous,source.envelope)){
      // The normal vault kept changing after an unfinished move, or was made
      // after a reset. It is the current one; replace the outdated record.
      staged=await transaction('readwrite',(current,store)=>{
        assertSession(hasSession,signal);
        if(current?.revision!==previous.revision||current.state!==previous.state||!isObsolete(current,source.envelope)||
          !sameSnapshot(captured,captureLegacy(storage)))throw new StorageRevisionConflictError();
        const revision=crypto.randomUUID();
        const record={version:1,revision,state:'staged',snapshot:source,migrationId:revision,sourceKind};
        store.put(record,KEY);return record;
      },signal);
    }else if(previous)throw new StorageRevisionConflictError();
    else if(lost)staged=await transaction('readwrite',(current,store)=>{
      assertSession(hasSession,signal);
      if(current||!sameSnapshot(captured,captureLegacy(storage)))throw new StorageRevisionConflictError();
      const revision=crypto.randomUUID();
      const record={version:1,revision,state:'staged',snapshot:source,migrationId:revision,sourceKind,lostFrom:{envelope:captured.envelope}};
      store.put(record,KEY);return record;
    },signal);
    else staged=await write(null,source,'staged',{signal,storage,hasSession,sourceKind});
    const confirmed=await read();
    assertSession(hasSession,signal);
    if(!confirmed||confirmed.revision!==staged.revision||confirmed.state!=='staged'||confirmed.sourceKind!==sourceKind||
      !sameSnapshot(confirmed.snapshot,source)||!sameSnapshot(captured,captureLegacy(storage)))throw new StorageRevisionConflictError();
    return confirmed;
  }
  const stageLegacy=options=>stage('legacy',options);
  const stageFresh=options=>stage('fresh',options);
  async function stageAfterReset({expectedRevision,resetId,storage,verify,hasSession,signal,snapshot}={}){
    assertSession(hasSession,signal);
    if(typeof verify!=='function')throw new TypeError('Migratie vereist verificatie.');
    const source=checkedSnapshot(snapshot);
    if(await verify(structuredClone(source))!==true)throw new IndexedVaultStorageError('INVALID_SOURCE');
    return transaction('readwrite',(current,store)=>{
      assertSession(hasSession,signal);
      if(current?.state!=='reset-tombstone'||current.revision!==expectedRevision||current.resetId!==resetId)
        throw new StorageRevisionConflictError();
      const {revision,migrationId}=current;
      const nextRevision=crypto.randomUUID();
      const staged={version:1,state:'staged',sourceKind:'fresh',revision:nextRevision,migrationId:nextRevision,
        snapshot:source,resetFrom:{revision,migrationId,resetId}};
      assertSource(storage,staged,hasSession,signal);
      store.put(staged,KEY);
      return staged;
    },signal);
  }
  // The vault is in this database but localStorage no longer points to it.
  // 'found' tells what stands in its place; 'foreign' identifies those bytes.
  async function markerLost(record,raw){
    const own=raw===null||raw===marker(record.migrationId);
    return {state:'marker-lost',revision:record.revision,sourceKind:record.sourceKind,
      found:own?'none':isVault(raw)?'vault':'other',...(own?{}:{foreign:await digest(raw)})};
  }
  // Inspection returns only lifecycle metadata. A missing record with an
  // existing marker is a recovery state, not permission to create.
  async function inspect({storage,hasSession,signal}={}){
    assertSession(hasSession,signal);
    const record=await read();
    assertSession(hasSession,signal);
    const raw=captureLegacy(storage);
    if(!record){
      if(emptySource(raw))return {state:'empty'};
      if(isSnapshot(raw))return {state:'legacy'};
      if(raw.envelope===null||isReference(raw.envelope))return {state:'database-lost'};
      throw new IndexedVaultStorageError('MIGRATION_MARKER');
    }
    if(record.state==='reset-tombstone'){
      if(isSnapshot(raw))return {state:'legacy'};
      if(raw.envelope!==null&&raw.envelope!==resetMarker(record,record.resetId))throw new IndexedVaultStorageError('MIGRATION_MARKER');
      return {state:'reset-tombstone',revision:record.revision,resetId:record.resetId};
    }
    if(record.sourceKind==='isolated')throw new IndexedVaultStorageError('MIGRATION_STAGE');
    if(record.state==='active'){
      const resetId=resetIntent(raw.envelope,record);
      if(resetId)return {state:'reset-intent',revision:record.revision,sourceKind:record.sourceKind,resetId};
      if(raw.envelope!==marker(record.migrationId))return markerLost(record,raw.envelope);
      return {state:'active',revision:record.revision,sourceKind:record.sourceKind};
    }
    try{assertSource(storage,record,hasSession,signal,true);}
    catch(error){
      if(!(error instanceof StorageRevisionConflictError))throw error;
      return isSnapshot(raw)&&isObsolete(record,raw.envelope)?{state:'legacy'}:markerLost(record,raw.envelope);
    }
    return {state:raw.envelope===marker(record.migrationId)?'staged-marked':'staged',revision:record.revision,sourceKind:record.sourceKind};
  }
  function promote(record,store){
    const active={...record,state:'active',revision:crypto.randomUUID()};
    for(const key of ['resetFrom','lostFrom','marking'])delete active[key];
    store.put(active,KEY);return active;
  }
  const setMarking=(staged,on,signal)=>transaction('readwrite',(observed,store)=>{
    if(observed?.revision!==staged.revision||observed.state!=='staged'||!sameSnapshot(observed.snapshot,staged.snapshot))throw new StorageRevisionConflictError();
    const next={...observed};
    if(on)next.marking=true;else delete next.marking;
    store.put(next,KEY);return next;
  },signal);
  // Explicit cutover of an already staged, verified legacy source. The
  // two stores do not share a transaction: the marker is the fail-closed
  // barrier, and an interrupted promotion can only resume the exact stage.
  // Caller must hold the actual Core exclusive Web Lock throughout.
  async function activate(sourceKind,{storage,verify,hasSession,signal}={}){
    assertSession(hasSession,signal);
    if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function'||typeof verify!=='function')throw new TypeError('Migratie vereist bron en verificatie.');
    const current=await read();
    if(!current?.migrationId||current.state==='reset-tombstone'||current.sourceKind!==sourceKind)throw new IndexedVaultStorageError('MIGRATION_STAGE');
    if(await verify(structuredClone(current.snapshot))!==true)throw new IndexedVaultStorageError('INVALID_SOURCE');
    assertSession(hasSession,signal);
    if(current.state==='active'){
      const confirmed=await read();
      assertMarker(storage,current.migrationId,hasSession,signal);
      if(confirmed?.revision!==current.revision||confirmed.state!=='active'||!sameSnapshot(confirmed.snapshot,current.snapshot))throw new StorageRevisionConflictError();
      return confirmed; // explicit retry, never a new write
    }
    const source=current.snapshot,m=marker(current.migrationId);
    const checkSource=()=>assertSource(storage,current,hasSession,signal,true);
    // Verify the exact staged record still exists, then block legacy reads
    // using one synchronous storage write. No deletion of other keys.
    const rechecked=await read();
    if(rechecked?.revision!==current.revision||rechecked.state!=='staged'||!sameSnapshot(rechecked.snapshot,source)||
      !samePending(rechecked,current))throw new StorageRevisionConflictError();
    checkSource();
    if(storage.getItem(legacyKey)!==m){
      await setMarking(current,true,signal);
      try{
        checkSource();
        try{storage.setItem(legacyKey,m);}catch(e){throw storageError(e,'MIGRATION_MARKER');}
      }catch(error){
        // The reference was not written: the normal vault stays the current one.
        if(storage.getItem(legacyKey)!==m)await setMarking(current,false).catch(()=>{});
        throw error;
      }
    }
    assertMarker(storage,current.migrationId,hasSession,signal);
    const next=await transaction('readwrite',(observed,store)=>{
      assertMarker(storage,current.migrationId,hasSession,signal);
      checkSource();
      if(observed?.revision!==current.revision||observed.state!=='staged'||!sameSnapshot(observed.snapshot,source)||
        !samePending({...observed,marking:undefined},{...current,marking:undefined}))throw new StorageRevisionConflictError();
      return promote(observed,store);
    },signal);
    // If the marker is lost/tampered with after commit, report a barrier,
    // never fall back to legacy or pretend the record is absent.
    assertMarker(storage,next.migrationId,hasSession);
    return next;
  }
  const activateLegacy=options=>activate('legacy',options);
  const activateFresh=options=>activate('fresh',options);
  // Return exactly what stands in place of the lost reference, for a copy.
  async function readForeign({expectedRevision,foreign,storage,hasSession,signal}={}){
    assertSession(hasSession,signal);
    const record=await read(),raw=storage.getItem(legacyKey);
    if(!record||record.revision!==expectedRevision||raw===null||await digest(raw)!==foreign||
      storage.getItem(legacyKey)!==raw)throw new StorageRevisionConflictError();
    assertSession(hasSession,signal);
    return raw;
  }
  // Point localStorage back to the existing vault, only after the caller has
  // authenticated its exact bytes. Other bytes in that place are replaced
  // only when the caller names them ('foreign'), after offering a copy.
  async function restoreMarker({expectedRevision,foreign,verify,storage,hasSession,signal}={}){
    assertSession(hasSession,signal);
    if(typeof verify!=='function')throw new TypeError('Herstel vereist verificatie.');
    const current=await read(),raw=storage.getItem(legacyKey);
    if(!current?.migrationId||!['active','staged'].includes(current.state)||current.revision!==expectedRevision||
      resetIntent(raw,current))throw new StorageRevisionConflictError();
    const m=marker(current.migrationId);
    if(raw!==null&&raw!==m&&await digest(raw)!==foreign)throw new StorageRevisionConflictError();
    if(await verify(structuredClone(current.snapshot))!==true)throw new IndexedVaultStorageError('INVALID_SOURCE');
    const again=current.state==='staged'?await setMarking(current,true,signal):await read();
    assertSession(hasSession,signal);
    if(again?.revision!==current.revision||again.state!==current.state||!sameSnapshot(again.snapshot,current.snapshot)||
      storage.getItem(legacyKey)!==raw)throw new StorageRevisionConflictError();
    try{storage.setItem(legacyKey,m);}catch(error){throw storageError(error,'MIGRATION_MARKER');}
    assertMarker(storage,current.migrationId,hasSession,signal);
    if(current.state==='active')return current;
    const next=await transaction('readwrite',(observed,store)=>{
      assertMarker(storage,current.migrationId,hasSession,signal);
      if(observed?.revision!==current.revision||observed.state!=='staged'||!sameSnapshot(observed.snapshot,current.snapshot))throw new StorageRevisionConflictError();
      return promote(observed,store);
    },signal);
    assertMarker(storage,next.migrationId,hasSession);
    return next;
  }
  async function readMigrated({storage,hasSession,signal}={}){
    assertSession(hasSession,signal);
    const record=await read();
    if(!record?.migrationId||record.state!=='active')throw new IndexedVaultStorageError('MIGRATION_STAGE');
    assertMarker(storage,record.migrationId,hasSession,signal);
    return record;
  }
  // Trusted integration boundary: the caller holds the actual exclusive
  // Core lock and has checked pending/busy state and offered recovery.
  // Never infer destructive confirmation from a missing record.
  async function beginResetIntent({expectedRevision,confirmed,storage,hasSession,signal}={}){
    assertSession(hasSession,signal);
    if(confirmed!==true)throw new IndexedVaultStorageError('RESET_CONFIRMATION');
    const current=await read();
    if(!current?.migrationId||current.state!=='active'||current.revision!==expectedRevision)throw new StorageRevisionConflictError();
    assertMarker(storage,current.migrationId,hasSession,signal);
    const again=await read();
    if(again?.revision!==current.revision||again.state!=='active'||again.migrationId!==current.migrationId||!sameSnapshot(again.snapshot,current.snapshot))throw new StorageRevisionConflictError();
    assertMarker(storage,current.migrationId,hasSession,signal);
    const resetId=crypto.randomUUID(),raw=resetMarker(current,resetId);
    try{storage.setItem(legacyKey,raw);}catch(error){throw storageError(error,'RESET_MARKER');}
    const saved=await read();
    assertSession(hasSession,signal);
    if(saved?.revision!==current.revision||saved.state!=='active'||saved.migrationId!==current.migrationId||!sameSnapshot(saved.snapshot,current.snapshot)||storage.getItem(legacyKey)!==raw)throw new StorageRevisionConflictError();
    return Object.freeze({state:'reset-intent',revision:current.revision,resetId});
  }
  // An interrupted intent is explicitly cancellable before any tombstone
  // exists. Cancellation cannot turn an unknown/missing record into empty.
  async function cancelResetIntent({expectedRevision,resetId,storage,hasSession,signal}={}){
    assertSession(hasSession,signal);
    const current=await read();
    if(!current?.migrationId||current.state!=='active'||current.revision!==expectedRevision||typeof resetId!=='string'||resetIntent(storage.getItem(legacyKey),current)!==resetId)throw new StorageRevisionConflictError();
    const again=await read();
    assertSession(hasSession,signal);
    if(again?.revision!==current.revision||again.state!=='active'||again.migrationId!==current.migrationId||!sameSnapshot(again.snapshot,current.snapshot)||resetIntent(storage.getItem(legacyKey),again)!==resetId)throw new StorageRevisionConflictError();
    try{storage.setItem(legacyKey,marker(current.migrationId));}catch(error){throw storageError(error,'RESET_MARKER');}
    const saved=await read();
    assertMarker(storage,current.migrationId,hasSession,signal);
    if(saved?.revision!==current.revision||saved.state!=='active'||saved.migrationId!==current.migrationId||!sameSnapshot(saved.snapshot,current.snapshot))throw new StorageRevisionConflictError();
    return Object.freeze({state:'active',revision:current.revision});
  }
  // Irreversible logical reset, only after the exact confirmed intent.
  // Keep the marker and original revision as a permanent generation barrier.
  // No localStorage cleanup or remote mutation occurs here.
  async function commitResetTombstone({expectedRevision,resetId,confirmed,storage,hasSession,signal}={}){
    assertSession(hasSession,signal);
    if(confirmed!==true)throw new IndexedVaultStorageError('RESET_CONFIRMATION');
    requireValue(typeof resetId==='string'&&uuid.test(resetId));
    const saved=await transaction('readwrite',(current,store)=>{
      assertSession(hasSession,signal);
      if(!current?.migrationId||current.revision!==expectedRevision)throw new StorageRevisionConflictError();
      if(current.state==='reset-tombstone'){
        if(current.resetId!==resetId||storage.getItem(legacyKey)!==resetMarker(current,resetId))throw new StorageRevisionConflictError();
        return current;
      }
      if(current.state!=='active'||resetIntent(storage.getItem(legacyKey),current)!==resetId)throw new StorageRevisionConflictError();
      const tombstone={version:1,state:'reset-tombstone',revision:current.revision,migrationId:current.migrationId,resetId};
      store.put(tombstone,KEY);return tombstone;
    },signal);
    assertSession(hasSession,signal);
    if(storage.getItem(legacyKey)!==resetMarker(saved,resetId))throw new IndexedVaultStorageError('MIGRATION_MARKER');
    return Object.freeze({state:saved.state,revision:saved.revision,resetId});
  }
  async function cleanupResetTombstone({expectedRevision,resetId,storage,hasSession,signal}={}){
    assertSession(hasSession,signal);
    requireValue(typeof resetId==='string'&&uuid.test(resetId));
    function assertTombstone(current){
      assertSession(hasSession,signal);
      if(current?.state!=='reset-tombstone'||current.revision!==expectedRevision||current.resetId!==resetId)
        throw new StorageRevisionConflictError();
      const raw=storage.getItem(legacyKey);
      if(raw!==null&&raw!==resetMarker(current,resetId))
        throw new IndexedVaultStorageError('MIGRATION_MARKER');
    }
    // Hold the object store's writer slot while making the idempotent
    // localStorage removals. An abort cannot roll those removals back.
    await transaction('readwrite',current=>{
      for(const key of cleanupKeys){
        assertTombstone(current);
        if(storage.getItem(key)!==null)storage.removeItem(key);
      }
    },signal);
    await transaction('readonly',current=>{
      assertTombstone(current);
      if(!cleanupComplete(storage))
        throw new IndexedVaultStorageError('RESET_CLEANUP');
    },signal);
    assertSession(hasSession,signal);
    return Object.freeze({state:'reset-tombstone',revision:expectedRevision,resetId});
  }
  return Object.freeze({read,commit,inspect,stageLegacy,stageFresh,stageAfterReset,activateLegacy,activateFresh,readMigrated,restoreMarker,readForeign,
    beginResetIntent,cancelResetIntent,commitResetTombstone,cleanupResetTombstone,close});
}
