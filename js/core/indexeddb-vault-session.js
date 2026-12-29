// D33 M3e: explicit opt-in authenticated session over an already active
// marked record. Not wired to the shell yet.
// The existing Core vault performs crypto/validation/D30-D32 in PRIVATE
// in-memory Storage. Only this boundary acknowledges durable writes.
import {createVault,assertJsonValue} from './vault-factory.js';
import {createSync,UpdateRequiredError} from './sync-factory.js';
import {SYSTEM_KEY,mergeSyncStates,collectDeletions} from './deletions.js';
import {createBiometric} from './biometric-factory.js';
import {createClient} from './github.js';
import {extractPairCode,isFullPairCode,pairingUsedKey,createPairing} from './pairing-ui.js';
import {openFullPairingCode,openPairingCode,assertPairingNotUsed,markPairingUsed} from './pair.js';
import {createSessionLock} from './session-lock-factory.js';
import {openIndexedVaultStorage,IndexedVaultStorageError,StorageRevisionConflictError} from './indexeddb-vault-storage.js';
const same=(a,b)=>a.envelope===b.envelope&&a.sync===b.sync&&a.device===b.device&&a.deviceId===b.deviceId;
const cloneJson=value=>{assertJsonValue(value);return structuredClone(value);};
function memoryStorage(){
  const m=new Map();
  return {get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,
    setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),clear:()=>m.clear()};
}
async function withIndexedVaultLifecycle({storagePrefix,storage=globalThis.localStorage,
  indexedDB=globalThis.indexedDB,signal}={},operation){
  const session=createSessionLock({storagePrefix}),lock=await session.acquireSessionLock();
  if(!lock)throw new session.SessionLockBusyError();
  let backend;
  try{
    backend=await openIndexedVaultStorage({storagePrefix,indexedDB});
    return await operation(backend,{storage,hasSession:session.hasSessionLock,signal});
  }finally{backend?.close();await lock.release();}
}

function assertExpectedLifecycle(expected,actual){
  if(expected===undefined)return;
  if(!expected||['state','revision','sourceKind','resetId','found','foreign'].some(key=>expected[key]!==actual[key]))
    throw new StorageRevisionConflictError();
}

// Startup only observes state. It never completes an intent or creates a vault.
export function inspectIndexedVaultLifecycle(options){
  return withIndexedVaultLifecycle(options,(backend,context)=>backend.inspect(context));
}

// Locked recovery is intentionally separate from authentication into the app.
// Only a password-authenticated, decryptable but app-invalid active record is
// eligible. Return exact durable encrypted bytes, not plaintext or settings.
export async function exportInvalidIndexedVaultEnvelope({storagePrefix,kdfIterations,password,validatePayload,
  expectedLifecycle,storage=globalThis.localStorage,indexedDB=globalThis.indexedDB,signal}={}){
  const expected=expectedLifecycle&&Object.freeze({...expectedLifecycle});
  if(typeof validatePayload!=='function'||typeof password!=='string'||!expected||
    expected.state!=='active'||typeof expected.revision!=='string'||!expected.revision)
    throw new TypeError('Herstelkopie vereist een actuele actieve kluis, wachtwoord en gegevensvalidator.');
  return withIndexedVaultLifecycle({storagePrefix,storage,indexedDB,signal},async(backend,context)=>{
    const durable=await backend.readMigrated(context);
    assertExpectedLifecycle(expected,{state:'active',revision:durable.revision,sourceKind:durable.sourceKind});
    if(signal?.aborted)throw new IndexedVaultStorageError('ABORTED');
    const memory=memoryStorage();
    let vault;
    try{
      memory.setItem(storagePrefix+':vault',durable.snapshot.envelope);
      vault=createVault({storagePrefix,kdfIterations,storage:memory,validatePayload});
      await vault.exportInvalidLocalEnvelope(password);
      const confirmed=await backend.readMigrated(context);
      if(signal?.aborted)throw new IndexedVaultStorageError('ABORTED');
      if(confirmed.revision!==durable.revision||confirmed.migrationId!==durable.migrationId||
        confirmed.sourceKind!==durable.sourceKind||!same(confirmed.snapshot,durable.snapshot))
        throw new StorageRevisionConflictError();
      return Object.freeze({revision:durable.revision,text:durable.snapshot.envelope});
    }finally{
      try{if(vault)await vault.dispose();}finally{memory.clear();}
    }
  });
}

// D34 5b: localStorage no longer points to the vault in this database. Only
// the password of that vault brings the reference back; nothing else changes.
export async function restoreIndexedVaultReference({storagePrefix,kdfIterations,password,expectedLifecycle,foreignKept,
  storage=globalThis.localStorage,indexedDB=globalThis.indexedDB,signal}={}){
  const expected=expectedLifecycle&&Object.freeze({...expectedLifecycle});
  if(typeof password!=='string'||expected?.state!=='marker-lost')throw new TypeError('Herstel vereist een gevonden kluis en wachtwoord.');
  // Other bytes in that place are replaced only after a copy was offered.
  if(expected.found!=='none'&&(typeof foreignKept!=='string'||foreignKept!==expected.foreign))throw new IndexedVaultStorageError('FOREIGN_COPY');
  return withIndexedVaultLifecycle({storagePrefix,storage,indexedDB,signal},async(backend,context)=>{
    assertExpectedLifecycle(expected,await backend.inspect(context));
    const saved=await backend.restoreMarker({...context,expectedRevision:expected.revision,foreign:expected.foreign,
      verify:async snapshot=>{
        // Authentication only. App validation stays with the normal open
        // route, so an app-invalid vault still reaches its recovery copy.
        const memory=memoryStorage();memory.setItem(storagePrefix+':vault',snapshot.envelope);
        const vault=createVault({storagePrefix,kdfIterations,storage:memory});
        try{await vault.unlockWithPassword(password);return true;}
        finally{try{await vault.dispose();}finally{memory.clear();}}
      }});
    return Object.freeze({state:'active',revision:saved.revision,sourceKind:saved.sourceKind});
  });
}
export function exportForeignIndexedVaultBytes({expectedLifecycle,...options}={}){
  const expected=expectedLifecycle&&Object.freeze({...expectedLifecycle});
  if(expected?.state!=='marker-lost'||expected.found==='none')throw new TypeError('Er is geen andere kluis gevonden.');
  return withIndexedVaultLifecycle(options,async(backend,context)=>{
    assertExpectedLifecycle(expected,await backend.inspect(context));
    const text=await backend.readForeign({...context,expectedRevision:expected.revision,foreign:expected.foreign});
    return Object.freeze({foreign:expected.foreign,text});
  });
}

export function cancelIndexedVaultResetIntent({expectedRevision,resetId,...options}={}){
  return withIndexedVaultLifecycle(options,(backend,context)=>
    backend.cancelResetIntent({...context,expectedRevision,resetId}));
}

// Resume cleanup of a committed reset, never an uncommitted intent.
export function resumeIndexedVaultResetCleanup({expectedRevision,resetId,...options}={}){
  return withIndexedVaultLifecycle(options,(backend,context)=>
    backend.cleanupResetTombstone({...context,expectedRevision,resetId}));
}
// Explicit startup operation. No automatic migration or fallback; a staged
// candidate can only be resumed by its own authenticated recovery route.
export async function initializeIndexedVault({storagePrefix,kdfIterations,password,validatePayload,
  mode,initialData,envelope,github,confirmedLoss,expectedLifecycle,storage=globalThis.localStorage,indexedDB=globalThis.indexedDB,signal}={}){
  const expected=expectedLifecycle===undefined?undefined:Object.freeze({...expectedLifecycle});
  if(typeof validatePayload!=='function'||typeof password!=='string'||!['create','migrate','resume','restoreBackup','restoreRemote'].includes(mode))
    throw new TypeError('Expliciete kluisoperatie, wachtwoord en app-validatie vereist.');
  if(mode==='create')assertJsonValue(initialData);
  else if(initialData!==undefined)throw new TypeError('Alleen een nieuwe kluis accepteert initiële gegevens.');
  const seed=mode==='create'?cloneJson(initialData):undefined;
  // Bring an existing encrypted vault back: from a backup file, or from the
  // app's own GitHub destination. Neither route writes to the remote.
  const restoring=mode==='restoreBackup'||mode==='restoreRemote';
  const incoming=mode==='restoreBackup'?cloneJson(envelope):undefined;
  const target=mode==='restoreRemote'?Object.freeze(Object.fromEntries(['owner','repo','branch','path','token'].map(key=>[key,github?.[key]]))):undefined;
  if(target&&Object.values(target).some(value=>typeof value!=='string'||!value))throw new TypeError('Onvolledige GitHub-gegevens.');
  const session=createSessionLock({storagePrefix}),lock=await session.acquireSessionLock();
  if(!lock)throw new session.SessionLockBusyError();
  const options={storage,hasSession:session.hasSessionLock,signal};
  let backend;
  const fields={envelope:'vault',sync:'sync',device:'device',deviceId:'device-id'};
  async function withPrivateVault(snapshot,action){
    const memory=memoryStorage();
    if(snapshot)for(const [field,suffix] of Object.entries(fields)){
      if(snapshot[field]!==null)memory.setItem(storagePrefix+':'+suffix,snapshot[field]);
    }
    const vault=createVault({storagePrefix,kdfIterations,storage:memory,validatePayload});
    try{return await action(vault,memory);}
    finally{await vault.dispose();}
  }
  const verify=snapshot=>withPrivateVault(snapshot,async vault=>{
    await vault.unlockWithPassword(password);
    if(snapshot.device!==null)await vault.getDeviceSettings({strict:true});
    return true;
  });
  try{
    backend=await openIndexedVaultStorage({storagePrefix,indexedDB});
    const status=await backend.inspect(options);
    assertExpectedLifecycle(expected,status);
    if((mode==='create'||restoring)&&['empty','reset-tombstone','database-lost'].includes(status.state)){
      const lost=status.state==='database-lost';
      if(lost&&mode==='create'&&confirmedLoss!==true)throw new IndexedVaultStorageError('LOSS_CONFIRMATION');
      const remote=target?await createClient({...target,signal}).getFile():null;
      if(target&&(!remote||typeof remote.sha!=='string'||!remote.sha))throw new Error('Geen kluisbestand gevonden.');
      const snapshot=await withPrivateVault(null,async(vault,memory)=>{
        if(mode==='create')await vault.create(password,seed);
        else{
          await vault.importEnvelope(remote?remote.envelope:incoming,password);
          vault.setSyncMeta(remote?{sha:remote.sha,dirty:false,lastSyncAt:Date.now()}:{sha:null,dirty:true});
          if(target)await vault.setDeviceSettings({github:{...target},autoSync:true});
        }
        vault.getDeviceId();await vault.flush();
        return Object.fromEntries(Object.entries(fields).map(([field,suffix])=>[field,memory.getItem(storagePrefix+':'+suffix)]));
      });
      if(status.state==='reset-tombstone'){
        await backend.stageAfterReset({...options,snapshot,verify,expectedRevision:status.revision,resetId:status.resetId});
      }else await backend.stageFresh({...options,snapshot,verify,lost});
      // A new vault has a new key; the passkey of the lost one cannot open it.
      if(lost&&mode==='create')storage.removeItem(storagePrefix+':biometric');
    }else if(mode==='migrate'&&status.state==='legacy'){
      await backend.stageLegacy({...options,verify});
    }else if(mode==='resume'&&['staged','staged-marked'].includes(status.state)){
      // The exact staged bytes, not a new caller-supplied payload.
    }else throw new IndexedVaultStorageError('MIGRATION_STAGE');
    const kind=mode==='resume'?status.sourceKind:mode==='migrate'?'legacy':'fresh';
    const active=await (kind==='fresh'?backend.activateFresh:backend.activateLegacy)({...options,verify});
    return Object.freeze({state:'active',revision:active.revision,sourceKind:active.sourceKind});
  }finally{backend?.close();await lock.release();}
}
// Explicit new-device import. The existing protocol owns context/TTL/PRF
// rules. The incoming envelope and all settings enter one durable snapshot.
// A local replay reservation is separate, never a global revocation claim.
export async function pairIndexedVault({storagePrefix,kdfIterations,validatePayload,input,pin,password,
  mode='import',expectedLifecycle,storage=globalThis.localStorage,indexedDB=globalThis.indexedDB,signal}={}){
  const expected=expectedLifecycle===undefined?undefined:Object.freeze({...expectedLifecycle});
  if(typeof validatePayload!=='function'||!['import','resume'].includes(mode))throw new TypeError('Ongeldige koppeloperatie.');
  const code=extractPairCode(input),full=isFullPairCode(code);
  if(!code||(!full&&typeof password!=='string')||(full&&password!==undefined))throw new TypeError('Ongeldige koppelcode of ontgrendelmethode.');
  const session=createSessionLock({storagePrefix}),lock=await session.acquireSessionLock();
  if(!lock)throw new session.SessionLockBusyError();
  const options={storage,hasSession:session.hasSessionLock,signal};
  let backend;
  const fields={envelope:'vault',sync:'sync',device:'device',deviceId:'device-id'};
  async function privateVault(snapshot,action){
    const memory=memoryStorage();
    if(snapshot)for(const [field,suffix] of Object.entries(fields))if(snapshot[field]!==null)memory.setItem(storagePrefix+':'+suffix,snapshot[field]);
    const vault=createVault({storagePrefix,kdfIterations,storage:memory,validatePayload});
    try{return await action(vault,memory);}finally{await vault.dispose();}
  }
  try{
    backend=await openIndexedVaultStorage({storagePrefix,indexedDB});
    const status=await backend.inspect(options);
    assertExpectedLifecycle(expected,status);
    if(mode==='import'?!['empty','reset-tombstone','database-lost'].includes(status.state):!['staged','staged-marked'].includes(status.state)||status.sourceKind!=='fresh')
      throw new IndexedVaultStorageError('MIGRATION_STAGE');
    const lost=status.state==='database-lost';
    if(!lost&&mode==='import'&&storage.getItem(storagePrefix+':biometric')!==null)throw new IndexedVaultStorageError('MIGRATION_STAGE');
    const opened=full?await openFullPairingCode({payload:code,context:storagePrefix}):await openPairingCode({payload:code,pin,context:storagePrefix});
    const github=opened.syncConfig,storageKey=pairingUsedKey(storagePrefix);
    const assertLive=()=>{
      if(signal?.aborted)throw new IndexedVaultStorageError('ABORTED');
      if(!session.hasSessionLock())throw new IndexedVaultStorageError('SESSION_REQUIRED');
      if(Date.now()>=opened.expiresAt)throw new Error('Deze koppelcode is verlopen. Maak op het andere apparaat een nieuwe code.');
    };
    assertLive();
    assertPairingNotUsed(storage,opened.pairingId,{storageKey});
    const verify=snapshot=>privateVault(snapshot,async vault=>{
      assertLive();
      if(full)await vault.unlockWithKey(opened.dataKey);else await vault.unlockWithPassword(password);
      const settings=await vault.getDeviceSettings({strict:true});
      // Resume must authenticate the exact staged candidate and its target.
      // No new download/overwrite on this route, even with a valid code.
      const meta=vault.getSyncMeta();
      if(settings?.autoSync!==true||!settings.github||Object.keys(settings.github).length!==5||
        !Object.keys(github).every(k=>settings.github[k]===github[k])||typeof meta.sha!=='string'||!meta.sha||
        meta.dirty!==false||!snapshot.deviceId)throw new IndexedVaultStorageError('INVALID_SOURCE');
      assertLive();return true;
    });
    if(mode==='import'){
      const remote=await createClient({...github,signal}).getFile();
      assertLive();
      if(!remote||typeof remote.sha!=='string'||!remote.sha)throw new Error('Geen kluisbestand gevonden.');
      const snapshot=await privateVault(null,async(vault,memory)=>{
        const syncMeta={sha:remote.sha,dirty:false,lastSyncAt:Date.now()},deviceSettings={github,autoSync:true};
        if(full)await vault.importEnvelopeWithKey(remote.envelope,opened.dataKey,{syncMeta,deviceSettings});
        else{await vault.importEnvelope(remote.envelope,password);vault.setSyncMeta(syncMeta);await vault.setDeviceSettings(deviceSettings);}
        vault.getDeviceId();await vault.flush();assertLive();
        return Object.fromEntries(Object.entries(fields).map(([field,suffix])=>[field,memory.getItem(storagePrefix+':'+suffix)]));
      });
      if(status.state==='reset-tombstone'){
        // Reserve before replacing the reset barrier; a failed write may
        // consume the code, but cannot leave an unreserved pairing stage.
        markPairingUsed(storage,opened.pairingId,{storageKey});
        await backend.stageAfterReset({...options,snapshot,verify,expectedRevision:status.revision,resetId:status.resetId});
      }else await backend.stageFresh({...options,snapshot,verify,lost});
    }else{
      const staged=await backend.read();
      if(staged?.revision!==status.revision||staged.state!=='staged')throw new StorageRevisionConflictError();
      await verify(staged.snapshot);
    }
    assertLive();
    // Reserve only after full validation and staging, before the marker.
    // If promotion is interrupted, the same code is intentionally consumed;
    // a new authorized code (or password resume) may recover the exact stage.
    if(status.state!=='reset-tombstone')markPairingUsed(storage,opened.pairingId,{storageKey});
    const active=await backend.activateFresh({...options,verify});
    return Object.freeze({state:'active',revision:active.revision,sourceKind:active.sourceKind});
  }finally{backend?.close();await lock.release();}
}
export async function openIndexedVaultSession({storagePrefix,kdfIterations,password,authentication='password',appName,signal:openSignal,validatePayload,reconcilePayload,restoreMode='replace',summarizeRestore,
  expectedLifecycle,storage=globalThis.localStorage,indexedDB=globalThis.indexedDB}={}){
  const expected=expectedLifecycle===undefined?undefined:Object.freeze({...expectedLifecycle});
  if(typeof validatePayload!=='function')throw new TypeError('IndexedDB vereist app-validatie.');
  if(!['password','passkey'].includes(authentication)||(authentication==='password'?typeof password!=='string':password!==undefined))
    throw new TypeError('Kies precies één ontgrendelmethode.');
  if(authentication==='passkey'&&(typeof appName!=='string'||!appName.trim()))throw new TypeError('Appnaam vereist voor passkey.');
  const session=createSessionLock({storagePrefix}),lock=await session.acquireSessionLock();
  if(!lock)throw new session.SessionLockBusyError();
  const options={storage,hasSession:session.hasSessionLock};
  let backend,core,durable;
  const memory=memoryStorage();
  const fields={envelope:'vault',sync:'sync',device:'device',deviceId:'device-id'};
  const biometricKey=storagePrefix+':biometric';
  const readBiometric=()=>storage.getItem(biometricKey);
  function privateBiometric(raw){
    const temporary=memoryStorage();
    if(raw!==null)temporary.setItem(biometricKey,raw);
    return {biometric:createBiometric({storagePrefix,appName,storage:temporary}),temporary};
  }
  const assertBiometricUnchanged=raw=>{if(readBiometric()!==raw)throw new StorageRevisionConflictError();};
  const snapshot=()=>Object.fromEntries(Object.entries(fields).map(([field,suffix])=>[field,memory.getItem(storagePrefix+':'+suffix)]));
  try{
    backend=await openIndexedVaultStorage({storagePrefix,indexedDB});
    durable=await backend.readMigrated({...options,signal:openSignal});
    assertExpectedLifecycle(expected,{state:'active',revision:durable.revision,sourceKind:durable.sourceKind});
    for(const [field,suffix] of Object.entries(fields))if(durable.snapshot[field]!==null)memory.setItem(storagePrefix+':'+suffix,durable.snapshot[field]);
    core=createVault({storagePrefix,kdfIterations,storage:memory,validatePayload,reconcilePayload,restoreMode,summarizeRestore});
    const biometricRaw=authentication==='passkey'?readBiometric():null;
    if(authentication==='passkey'){
      const {biometric}=privateBiometric(biometricRaw);
      await core.unlockWithKey(await biometric.unlock());
      assertBiometricUnchanged(biometricRaw);
    }else await core.unlockWithPassword(password);
    if(durable.snapshot.device!==null)await core.getDeviceSettings({strict:true});
    const confirmed=await backend.readMigrated({...options,signal:openSignal});
    if(authentication==='passkey')assertBiometricUnchanged(biometricRaw);
    if(openSignal?.aborted)throw new IndexedVaultStorageError('ABORTED');
    if(confirmed.revision!==durable.revision||!same(confirmed.snapshot,durable.snapshot))throw new StorageRevisionConflictError();
  }catch(error){
    try{if(core)await core.dispose();}finally{backend?.close();await lock.release();}
    throw error;
  }
  let busy=false,closed=false,pending=false,blocked=false,lastError=null;
  const requireOpen=()=>{if(closed||!session.hasSessionLock())throw new IndexedVaultStorageError('SESSION_REQUIRED');};
  const requireReady=()=>{
    requireOpen();
    if(busy)throw new IndexedVaultStorageError('BUSY');
    if(blocked)throw new StorageRevisionConflictError();
    if(pending)throw new IndexedVaultStorageError('PENDING');
  };
  const errorStatus=error=>({name:error.name,message:error.code==='QUOTA'||/opslag.*vol/i.test(error.message??'')?'De opslag op dit apparaat is vol.':'Opslag of sessie is niet bevestigd.'});
  function recordError(error){
    lastError=errorStatus(error);
    if(error instanceof StorageRevisionConflictError||['MIGRATION_MARKER','MIGRATION_STAGE','CLOSED','SESSION_REQUIRED','INVALID_RECORD'].includes(error.code))blocked=true;
  }
  async function checkCurrent(signal){
    const current=await backend.readMigrated({...options,signal});
    if(current.revision!==durable.revision||!same(current.snapshot,durable.snapshot))throw new StorageRevisionConflictError();
  }
  async function exclusive(action,{allowPending=false,allowBlocked=false}={}){
    requireOpen();
    if(busy)throw new IndexedVaultStorageError('BUSY');
    if(blocked&&!allowBlocked)throw new StorageRevisionConflictError();
    if(pending&&!allowPending)throw new IndexedVaultStorageError('PENDING');
    busy=true;
    try{return await action();}finally{busy=false;}
  }
  async function persistCandidate(signal){
    await core.flush();requireOpen();
    if(signal?.aborted)throw new IndexedVaultStorageError('ABORTED');
    await checkCurrent(signal);
    const next=snapshot();
    if(!same(next,durable.snapshot)){
      pending=true;
      // A failure here never becomes a durable acknowledgement.
      durable=await backend.commit(durable.revision,next,{...options,signal});
    }
    pending=false;lastError=null;
  }
  async function mutate(operation,signal){
    return exclusive(async()=>{
      try{
        await checkCurrent(signal);
        const result=await operation();
        await persistCandidate(signal);
        return result;
      }catch(error){
        pending=core.getStorageStatus().pending||!same(snapshot(),durable.snapshot);
        if(pending||error instanceof StorageRevisionConflictError||error instanceof IndexedVaultStorageError)recordError(error);
        throw error;
      }
    });
  }
  async function readOperation(operation,signal){
    return exclusive(async()=>{
      try{await checkCurrent(signal);const result=await operation();await checkCurrent(signal);return result;}
      catch(error){if(error instanceof StorageRevisionConflictError||error instanceof IndexedVaultStorageError)recordError(error);throw error;}
    });
  }
  function beginDataUpdate(){requireReady();return core.beginDataUpdate();}
  async function commitDataUpdate(handle,next,{signal}={}){
    try{
      requireReady();
      const candidate=cloneJson(next);
      return await mutate(()=>core.commitDataUpdate(handle,candidate),signal);
    }finally{core?.cancelDataUpdate(handle);}
  }
  // Non-preview D29 merge only. A preview-enabled session must never
  // bypass D30; replacement/key changes need a separate safe route.
  async function mergeBackup(envelope,password,{expectedRevision,signal}={}){
    requireReady();
    if(restoreMode!=='merge'||summarizeRestore!==undefined)
      throw new TypeError('Deze kluis vereist een andere herstelroute.');
    if(expectedRevision!==durable.revision)throw new StorageRevisionConflictError();
    const candidate=cloneJson(envelope);
    return mutate(()=>{
      if(expectedRevision!==durable.revision)throw new StorageRevisionConflictError();
      return core.restoreBackup(candidate,password);
    },signal);
  }
  // Replacement can change the DEK. Prepare the complete candidate in
  // isolated memory before touching the durable record or credential.
  async function replaceBackup(envelope,password,{expectedRevision,confirmed,signal}={}){
    requireReady();
    if(restoreMode!=='replace'||summarizeRestore!==undefined||confirmed!==true)
      throw new TypeError('Vervangend herstel vereist expliciete toestemming en replace-modus.');
    if(expectedRevision!==durable.revision)throw new StorageRevisionConflictError();
    const incoming=cloneJson(envelope);
    return exclusive(async()=>{
      let staged,temporary,committing=false;
      try{
        await checkCurrent(signal);
        if(core.getStorageStatus().pending)throw new IndexedVaultStorageError('PENDING');
        resetOffer=null;
        const previousBiometric=readBiometric();
        const previousSettings=await core.getDeviceSettings({strict:true});
        const prefix='d33-restore-'+crypto.randomUUID();
        temporary=memoryStorage();
        for(const [field,suffix] of Object.entries(fields))
          if(durable.snapshot[field]!==null)temporary.setItem(prefix+':'+suffix,durable.snapshot[field]);
        staged=createVault({storagePrefix:prefix,kdfIterations,storage:temporary,validatePayload,reconcilePayload,restoreMode:'replace'});
        await staged.unlockWithKey(core.getDataKey());
        if(signal?.aborted)throw new IndexedVaultStorageError('ABORTED');
        const result=await staged.restoreBackup(incoming,password);
        // Keep the original encrypted settings bytes on same-key restores;
        // on a new key encrypt the original settings with that key.
        if(!result.sameKey&&durable.snapshot.device!==null)await staged.setDeviceSettings(previousSettings);
        await staged.flush();
        if(durable.snapshot.device!==null)await staged.getDeviceSettings({strict:true});
        const candidate=Object.fromEntries(Object.entries(fields).map(([field,suffix])=>[field,temporary.getItem(prefix+':'+suffix)]));
        await staged.dispose();staged=null;temporary.clear();
        await checkCurrent(signal);
        assertBiometricUnchanged(previousBiometric);
        if(signal?.aborted)throw new IndexedVaultStorageError('ABORTED');
        // A credential for the old key must never be published alongside
        // the new record. Fail safely: a later failed IDB commit can leave
        // password access only, never an old-key credential with new data.
        if(!result.sameKey&&previousBiometric!==null){
          storage.removeItem(biometricKey);
          assertBiometricUnchanged(null);
        }
        committing=true;
        const saved=await backend.commit(expectedRevision,candidate,{...options,signal});
        // No old capability survives the confirmed replacement. Reopen
        // only through startup using the restored password (or same key).
        await core.dispose();
        durable=saved;retirePrivateState();backend.close();await lock.release();
        return Object.freeze({sameKey:result.sameKey,durableRevision:saved.revision,closed:true});
      }catch(error){
        // An acknowledgement can be uncertain after transaction completion.
        // Never continue with a possibly stale authenticated memory state.
        if(committing){
          try{await checkCurrent();}catch(conflict){recordError(conflict);blocked=true;}
        }
        if(error instanceof StorageRevisionConflictError||error instanceof IndexedVaultStorageError)recordError(error);
        throw error;
      }finally{
        try{if(staged)await staged.dispose();}finally{temporary?.clear();}
      }
    });
  }
  async function prepareRestorePreview(envelope,password,{signal}={}){
    const candidate=cloneJson(envelope);
    let preview;
    try{return await readOperation(async()=>{preview=await core.prepareRestorePreview(candidate,password);return preview;},signal);}
    catch(error){if(preview)core.cancelRestorePreview(preview);throw error;}
  }
  async function commitRestorePreview(preview,{signal}={}){
    try{return await mutate(()=>core.commitRestorePreview(preview),signal);}
    finally{core?.cancelRestorePreview(preview);}
  }
  function updateDeviceSettings(mutator,{signal}={}){
    // Device settings and target-specific sync acknowledgement share one
    // durable IDB record. Never retain the previous destination's SHA after
    // a destination change, including the legacy full-replacement ctx route.
    // The mutator remains synchronous, executed once by the private vault.
    return mutate(async()=>{
      let moved=false;
      const result=await core.updateDeviceSettings(previous=>{
        const target=['owner','repo','branch','path'].map(key=>previous?.github?.[key]);
        const next=mutator(previous);
        moved=['owner','repo','branch','path'].some((key,index)=>target[index]!==next?.github?.[key]);
        return next;
      });
      if(moved)core.updateSyncMeta({sha:null,dirty:true,lastSyncAt:null});
      return result;
    },signal);
  }
  function changePassword(current,next,{signal}={}){
    return mutate(()=>core.changePassword(current,next),signal);
  }
  // Biometric registration is a separate legacy local device credential.
  // Never expose the DEK; stage enrollment privately and only publish after
  // rechecking the durable record and the exact prior registration.
  function changePasskey(mode,{signal}={}){
    if(!['new','existing','disable'].includes(mode))throw new TypeError('Ongeldige passkey-actie.');
    return exclusive(async()=>{
      try{
        await checkCurrent(signal);
        const previous=readBiometric(),{biometric,temporary}=privateBiometric(previous);
        if(mode==='new')await biometric.enroll(core.getDataKey());
        else if(mode==='existing')await biometric.enrollExisting(core.getDataKey());
        else biometric.disable();
        await checkCurrent(signal);
        assertBiometricUnchanged(previous);
        if(signal?.aborted)throw new IndexedVaultStorageError('ABORTED');
        const next=temporary.getItem(biometricKey);
        // No vault mutation and no claim of cross-store atomicity.
        if(next===null)storage.removeItem(biometricKey);
        else storage.setItem(biometricKey,next);
        if(readBiometric()!==next)throw new StorageRevisionConflictError();
        return {enrolled:next!==null};
      }catch(error){
        if(error instanceof StorageRevisionConflictError||error instanceof IndexedVaultStorageError)recordError(error);
        throw error;
      }
    });
  }
  const isPasskeyEnrolled=()=>{requireReady();return readBiometric()!==null;};
  // Explicit bearer-code creation, after durable confirmation, using only
  // the current encrypted device settings. Never return the raw DEK.
  function createPairingCode({appUrl,signal}={}){
    return readOperation(async()=>{
      const settings=await core.getDeviceSettings({strict:true});
      const github=settings?.github;
      if(!github)throw new Error('Configureer eerst GitHub-synchronisatie.');
      const syncConfig=Object.fromEntries(['owner','repo','branch','path','token'].map(k=>[k,github[k]]));
      return createPairing({syncConfig,dataKey:core.getDataKey(),context:storagePrefix,appUrl});
    },signal);
  }
  async function runSync({settings,merge,migrate,schemaVersion,appName,signal}){
      const config=cloneJson(settings);
      // Private adapter: the generic validated sync engine can see only
      // the Core methods it needs, with async durability on flush/ack.
      const adapter={
        flush:()=>persistCandidate(signal),
        getEnvelope:core.getEnvelope,getRevision:core.getRevision,
        getPersistedRevision:core.getPersistedRevision,
        assertValidPayload:core.assertValidPayload,hasPayloadValidator:core.hasPayloadValidator,
        decryptRemote:core.decryptRemote,openRemoteForSync:core.openRemoteForSync,
        planValidatedSync:core.planValidatedSync,
        commitValidatedSync:async(...args)=>{
          signal?.throwIfAborted();await checkCurrent(signal);
          const installed=await core.commitValidatedSync(...args);
          if(installed)await persistCandidate(signal);
          return installed;
        },
        markSynced:async(...args)=>{
          // A remote PUT may have succeeded even if acknowledgement fails.
          // Keep the durable dirty snapshot until local acknowledgement.
          signal?.throwIfAborted();await checkCurrent(signal);
          core.markSynced(...args);await persistCandidate(signal);
        }
      };
      return createSync({vault:adapter,appName}).syncNow({settings:config,merge,migrate,schemaVersion,signal});
  }
  function syncNow({settings,merge,migrate,schemaVersion,appName,signal}={}){
    const config=cloneJson(settings);
    return mutate(()=>runSync({settings:config,merge,migrate,schemaVersion,appName,signal}),signal);
  }
  // Serialize the confirmed vault sync and auxiliary GET within one
  // session operation. No caller-supplied repository or credential.
  function readSyncFile(path,{merge,migrate,schemaVersion,appName,signal}={}){
    if(typeof path!=='string'||!path.trim()||path.startsWith('/')||
      path.split('/').some(part=>!part||part==='.'||part==='..'))
      throw new TypeError('Ongeldig synchronisatiebestandspad.');
    return mutate(async()=>{
      const settings=(await core.getDeviceSettings({strict:true}))?.github;
      if(!settings?.token||!globalThis.navigator?.onLine)return null;
      await runSync({settings,merge,migrate,schemaVersion,appName,signal});
      await persistCandidate(signal);
      await checkCurrent(signal);
      if(!globalThis.navigator?.onLine)return null;
      const result=await createClient({...settings,path,signal}).getText();
      await checkCurrent(signal);
      return result;
    },signal);
  }
  // Explicit local startup preparation, before shell exposure or sync.
  // Capture deleted records before migration can omit them, but install
  // only one fully validated candidate. No intermediate durable write.
  function prepareLocalPayload({migrate,schemaVersion,signal}={}){
    if(typeof migrate!=='function'||!Number.isSafeInteger(schemaVersion)||schemaVersion<1)
      throw new TypeError('Ongeldige lokale migratieconfiguratie.');
    return mutate(async()=>{
      const current=core.getData(),version=current?.schema??0;
      if(version>schemaVersion)throw new UpdateRequiredError();
      const state=mergeSyncStates(current[SYSTEM_KEY],null);
      const before=JSON.stringify(state.deletions);
      for(const [key,time] of Object.entries(collectDeletions(current)))
        state.deletions[key]=Math.max(Number(state.deletions[key])||0,Number(time)||0);
      const input=cloneJson(current);
      const capturedDeletions=before!==JSON.stringify(state.deletions);
      const retainLedger=!!current[SYSTEM_KEY]||capturedDeletions;
      if(capturedDeletions)input[SYSTEM_KEY]=cloneJson(state);
      const migrated=migrate(input);
      if(migrated&&typeof migrated.then==='function'){
        Promise.resolve(migrated).catch(()=>{});
        throw new TypeError('Lokale migratie moet synchroon zijn.');
      }
      const next=cloneJson(migrated);
      if(!next||typeof next!=='object'||Array.isArray(next)||next.schema!==schemaVersion)
        throw new TypeError('Migratie levert geen ondersteund schema op.');
      if(retainLedger)next[SYSTEM_KEY]=mergeSyncStates(state,next[SYSTEM_KEY]);
      if(signal?.aborted)throw new IndexedVaultStorageError('ABORTED');
      const changed=JSON.stringify(next)!==JSON.stringify(current);
      if(changed)await core.setData(next);
      return Object.freeze({changed});
    },signal);
  }
  function retryFlush({signal}={}){
    return exclusive(async()=>{
      try{await checkCurrent(signal);if(core.getStorageStatus().pending)await core.retryFlush();await persistCandidate(signal);return {durableRevision:durable.revision};}
      catch(error){recordError(error);throw error;}
    },{allowPending:true});
  }
  function flush({signal}={}){
    return readOperation(()=>({durableRevision:durable.revision}),signal);
  }
  // UI status only; no raw sync SHA, key flags, credentials or mutable metadata.
  // Use at controlled lifecycle boundaries, not in every synchronous render.
  function confirmedSyncMetadata(){
    const meta=core.getSyncMeta(),time=meta.lastSyncAt;
    return Object.freeze({durableRevision:durable.revision,dirty:meta.dirty===true,
      lastSyncAt:Number.isSafeInteger(time)&&time>0&&time<=8.64e15?time:null});
  }
  function readSyncStatus({signal}={}){
    return readOperation(confirmedSyncMetadata,signal);
  }
  // Trusted shell only: last locally confirmed metadata, not a fresh
  // cross-tab read or a new acknowledgement. No full envelope copy/read.
  function getConfirmedSyncStatus(){
    requireReady();
    if(core.getStorageStatus().pending)throw new IndexedVaultStorageError('PENDING');
    return confirmedSyncMetadata();
  }
  // Trusted shell only. Listing must not implicitly allocate an identity
  // (some migrated legacy snapshots have no deviceId yet).
  function readSyncDevices({signal}={}){
    return readOperation(()=>{
      const devices=durable.snapshot.deviceId?core.getSyncDevices().map(device=>Object.freeze({...device})):null;
      return Object.freeze({durableRevision:durable.revision,devices:devices&&Object.freeze(devices)});
    },signal);
  }
  async function deactivateSyncDevice(deviceId,{expectedRevision,confirmed,signal}={}){
    requireReady();
    if(confirmed!==true||typeof deviceId!=='string'||!deviceId||typeof expectedRevision!=='string')
      throw new TypeError('Afmelding vereist een expliciete revisiegebonden bevestiging.');
    // An obsolete offer is not an external storage conflict. Reject it
    // before entering mutate's conflict-classifying catch. The exclusive
    // operation still checks the actual durable record and CAS.
    if(expectedRevision!==durable.revision)throw new StorageRevisionConflictError();
    return mutate(async()=>{
      if(!durable.snapshot.deviceId)throw new Error('Synchroniseer eerst dit apparaat.');
      const settings=await core.getDeviceSettings({strict:true});
      if(!settings?.github?.token)throw new Error('Synchronisatie is niet ingesteld.');
      if(signal?.aborted)throw new IndexedVaultStorageError('ABORTED');
      const target=core.getSyncDevices().find(device=>device.id===deviceId);
      if(!target||target.current||!target.registered||target.deactivatedAt)
        throw new Error('Dit apparaat kan niet worden afgemeld.');
      await core.deactivateSyncDevice(deviceId);
    },signal);
  }
  let conflictOffer=null;
  function sameConflictRecord(a,b){
    return a.revision===b.revision&&a.migrationId===b.migrationId&&a.sourceKind===b.sourceKind&&same(a.snapshot,b.snapshot);
  }
  // Release is deliberately distinct from retry, reset or normal close.
  // Only an active record with the valid migration marker is eligible.
  // Export both encrypted versions; never attempt to repair either here.
  async function prepareConflictRelease({signal}={}){
    return exclusive(async()=>{
      conflictOffer=null;
      if(!blocked)throw new IndexedVaultStorageError('SESSION_REQUIRED');
      const external=await backend.readMigrated({...options,signal});
      const localEnvelope=JSON.stringify(await core.createRecoveryEnvelope(),null,2);
      const localDevice=JSON.stringify(await core.createDeviceSettingsRecovery(await core.getDeviceSettings({strict:true})),null,2);
      const current=await backend.readMigrated({...options,signal});
      if(!sameConflictRecord(external,current))throw new StorageRevisionConflictError();
      if(signal?.aborted)throw new IndexedVaultStorageError('ABORTED');
      const confirmation=Object.freeze({});
      const copies=[
        {name:'kluis-conflict-lokaal.json',text:localEnvelope},
        {name:'apparaatinstellingen-conflict-lokaal.json',text:localDevice},
        {name:'kluis-conflict-opslag.json',text:external.snapshot.envelope}
      ];
      if(external.snapshot.device!==null)copies.push({name:'apparaatinstellingen-conflict-opslag.json',text:external.snapshot.device});
      conflictOffer={confirmation,external,localRevision:core.getRevision(),localSnapshot:snapshot()};
      return Object.freeze({confirmation,localRevision:durable.revision,externalRevision:external.revision,copies:Object.freeze(copies.map(Object.freeze))});
    },{allowPending:true,allowBlocked:true});
  }
  function cancelConflictRelease(confirmation){
    requireOpen();
    if(conflictOffer?.confirmation!==confirmation)return false;
    conflictOffer=null;return true;
  }
  async function confirmConflictRelease(confirmation,{confirmed,signal}={}){
    return exclusive(async()=>{
      const prepared=conflictOffer;
      conflictOffer=null; // consume even on stale, failed or denied confirmation
      if(!blocked||confirmed!==true||!prepared||prepared.confirmation!==confirmation)
        throw new IndexedVaultStorageError('RESET_CONFIRMATION');
      const current=await backend.readMigrated({...options,signal});
      if(!sameConflictRecord(prepared.external,current)||core.getRevision()!==prepared.localRevision||
        !same(prepared.localSnapshot,snapshot()))throw new StorageRevisionConflictError();
      if(signal?.aborted)throw new IndexedVaultStorageError('ABORTED');
      // dispose flushes only private memory. No IDB commit, deletion,
      // marker change, credential change or remote request is performed.
      // If disposal fails the blocked session and recovery stay available.
      await core.dispose();
      retirePrivateState();backend.close();await lock.release();
      return Object.freeze({closed:true,externalRevision:current.revision});
    },{allowPending:true,allowBlocked:true});
  }
  let resetOffer=null;
  function retirePrivateState(){
    // Only after successful disposal. Keep diagnostic revision, not the snapshot.
    resetOffer=null;conflictOffer=null;
    memory.clear();
    durable={revision:durable.revision};
    core=null;
    closed=true;
  }
  async function prepareReset({signal}={}){
    return exclusive(async()=>{
      // A replacement attempt retires the previous offer even on failure.
      resetOffer=null;
      try{
        await checkCurrent(signal);
        if(core.getStorageStatus().pending)throw new IndexedVaultStorageError('PENDING');
        const recoveryEnvelope=await core.createRecoveryEnvelope();
        await checkCurrent(signal);
        if(signal?.aborted)throw new IndexedVaultStorageError('ABORTED');
        const confirmation=Object.freeze({});
        resetOffer={confirmation,revision:durable.revision};
        return Object.freeze({confirmation,recoveryEnvelope,revision:durable.revision});
      }catch(error){
        if(error instanceof StorageRevisionConflictError||error instanceof IndexedVaultStorageError)recordError(error);
        throw error;
      }
    });
  }
  function cancelReset(confirmation){
    requireOpen();
    if(!resetOffer||resetOffer.confirmation!==confirmation)return false;
    resetOffer=null;
    return true;
  }
  async function confirmReset(confirmation,{confirmed,signal}={}){
    return exclusive(async()=>{
      if(confirmed!==true||!resetOffer||resetOffer.confirmation!==confirmation)
        throw new IndexedVaultStorageError('RESET_CONFIRMATION');
      if(core.getStorageStatus().pending)throw new IndexedVaultStorageError('PENDING');
      const {revision}=resetOffer;
      resetOffer=null;
      if(revision!==durable.revision)throw new StorageRevisionConflictError();
      await checkCurrent(signal);
      // Retire the private vault and invalidate Core requests and handles
      // before writing the barrier. Its flush only touches in-memory Storage.
      // If disposal fails, retain the session and its recovery path.
      await core.dispose();
      retirePrivateState();
      try{
        const args={...options,expectedRevision:revision,confirmed,signal};
        const intent=await backend.beginResetIntent(args);
        const resetArgs={...args,resetId:intent.resetId};
        await backend.commitResetTombstone(resetArgs);
        return await backend.cleanupResetTombstone(resetArgs);
      }finally{
        closed=true;
        backend.close();
        await lock.release();
      }
    });
  }
  async function close(){
    // An unconfirmed revision must not silently disappear on normal close.
    return exclusive(async()=>{resetOffer=null;await core.dispose();retirePrivateState();backend.close();await lock.release();},{allowBlocked:true});
  }
  const getData=()=>{requireReady();return core.getData();};
  // Trusted context controller only: metadata writes do not change this revision.
  const getDataRevision=()=>{requireReady();return core.getRevision();};
  const getEnvelope=()=>{requireReady();return core.getEnvelope();};
  // Regular backup is the exact authenticated durable envelope, not a
  // newly encrypted memory recovery snapshot or a device-settings export.
  function readBackup({signal}={}){
    return readOperation(()=>{
      if(core.getStorageStatus().pending)throw new IndexedVaultStorageError('PENDING');
      return Object.freeze({revision:durable.revision,text:durable.snapshot.envelope});
    },signal);
  }
  function readPlainExport({expectedRevision,confirmed,signal}={}){
    requireReady();
    if(confirmed!==true)throw new TypeError('Onversleutelde export vereist expliciete bevestiging.');
    if(expectedRevision!==durable.revision)throw new StorageRevisionConflictError();
    return readOperation(()=>{
      if(core.getStorageStatus().pending)throw new IndexedVaultStorageError('PENDING');
      if(expectedRevision!==durable.revision)throw new StorageRevisionConflictError();
      return Object.freeze({revision:durable.revision,text:JSON.stringify(core.getData(),null,2)});
    },signal);
  }
  const getStorageStatus=()=>({durableRevision:durable.revision,closed,pending:pending||(core?.getStorageStatus().pending??false),busy,blocked,lastError:lastError&&{...lastError}});
  const createRecoveryEnvelope=()=>exclusive(()=>core.createRecoveryEnvelope(),{allowPending:true,allowBlocked:true});
  const createDeviceSettingsRecovery=()=>exclusive(async()=>core.createDeviceSettingsRecovery(await core.getDeviceSettings({strict:true})),{allowPending:true,allowBlocked:true});
  return Object.freeze({getData,getDataRevision,getEnvelope,readBackup,readPlainExport,getStorageStatus,beginDataUpdate,commitDataUpdate,cancelDataUpdate:handle=>core?.cancelDataUpdate(handle)??false,
    prepareConflictRelease,cancelConflictRelease,confirmConflictRelease,
    mergeBackup,replaceBackup,prepareRestorePreview,commitRestorePreview,cancelRestorePreview:preview=>core?.cancelRestorePreview(preview)??false,
    getDeviceSettings:({signal}={})=>readOperation(()=>core.getDeviceSettings({strict:true}),signal),updateDeviceSettings,
    changePassword,changePasskey,isPasskeyEnrolled,createPairingCode,syncNow,readSyncFile,readSyncStatus,getConfirmedSyncStatus,readSyncDevices,deactivateSyncDevice,prepareLocalPayload,retryFlush,flush,createRecoveryEnvelope,createDeviceSettingsRecovery,prepareReset,cancelReset,confirmReset,close});
}


// Shell startup offers are one-shot, scoped to this controller, and never
// hold a second Web Lock. Each selected operation rechecks under its own lock.
// Legacy has no durable revision yet: authentication and source-byte checks
// in the migration primitive remain authoritative.
const actions=Object.freeze({"empty":["create","pair","restoreRemote","restoreBackup"],"marker-lost":["exportForeign","restoreMarker"],"database-lost":["pair","restoreRemote","restoreBackup","createNew"],"legacy":["migrate"],"staged":["resume","pairResume"],"staged-marked":["resume","pairResume"],"active":["open"],"reset-intent":["cancelReset"],"reset-tombstone":["cleanupReset","create","pair","restoreRemote","restoreBackup"]});
function createStartupCoordinator(operations){
  let observation=null,failedOpen=null,busy=false,inspectionEpoch=0;
  async function exclusive(operation){
    if(busy)throw new IndexedVaultStorageError('BUSY');
    busy=true;
    try{return await operation();}finally{busy=false;}
  }
  function inspect({signal}={}){
    return exclusive(async()=>{
      observation=null;failedOpen=null;
      const epoch=++inspectionEpoch;
      const status=await operations.inspect(signal);
      if(epoch!==inspectionEpoch||signal?.aborted)throw new IndexedVaultStorageError('ABORTED');
      if(!Object.hasOwn(actions,status.state))throw new IndexedVaultStorageError('MIGRATION_STAGE');
      const available=actions[status.state].filter(action=>(action!=='pairResume'||status.sourceKind==='fresh')&&(action!=='exportForeign'||status.found!=='none'));
      const offer=Object.freeze({...status,actions:Object.freeze(available)});
      observation=offer;
      return offer;
    });
  }
  function execute(offer,action,parameters={}){
    return exclusive(async()=>{
      if(action==='recoverInvalid'){
        if(!failedOpen||offer!==failedOpen)throw new StorageRevisionConflictError();
        failedOpen=null;
        if(parameters.signal?.aborted)throw new IndexedVaultStorageError('ABORTED');
        const {actions:ignored,...expected}=offer;
        return operations.execute(action,parameters,Object.freeze(expected));
      }
      if(!observation||offer!==observation)throw new StorageRevisionConflictError();
      observation=null;failedOpen=null;
      if(!offer.actions.includes(action))throw new IndexedVaultStorageError('MIGRATION_STAGE');
      const {actions:ignored,...expected}=offer,epoch=inspectionEpoch;
      try{return await operations.execute(action,parameters,Object.freeze(expected));}
      catch(error){
        if(action==='open'&&error?.name==='PayloadValidationError'&&epoch===inspectionEpoch&&!parameters.signal?.aborted)
          failedOpen=offer;
        throw error;
      }
    });
  }
  const invalidate=()=>{observation=null;failedOpen=null;inspectionEpoch++;};
  return Object.freeze({inspect,execute,invalidate});
}

export function createIndexedVaultStartup({storagePrefix,kdfIterations,validatePayload,
  reconcilePayload,restoreMode,summarizeRestore,appName,storage,indexedDB}={}){
  if(typeof validatePayload!=='function')throw new TypeError('IndexedDB vereist app-validatie.');
  const options=Object.freeze({storagePrefix,kdfIterations,validatePayload,reconcilePayload,
    restoreMode,summarizeRestore,appName,storage,indexedDB});
  return createStartupCoordinator({
    inspect:signal=>inspectIndexedVaultLifecycle({...options,signal}),
    execute(action,{password,authentication,initialData,input,pin,envelope,github,confirmedLoss,foreignKept,signal},expectedLifecycle){
      const base={...options,signal,expectedLifecycle};
      if(action==='open')return openIndexedVaultSession({...base,password,authentication});
      if(action==='recoverInvalid')return exportInvalidIndexedVaultEnvelope({...base,password});
      if(action==='create')return initializeIndexedVault({...base,password,initialData,mode:'create'});
      if(action==='createNew')return initializeIndexedVault({...base,password,initialData,confirmedLoss,mode:'create'});
      if(action==='restoreBackup')return initializeIndexedVault({...base,password,envelope,mode:action});
      if(action==='restoreRemote')return initializeIndexedVault({...base,password,github,mode:action});
      if(action==='restoreMarker')return restoreIndexedVaultReference({...base,password,foreignKept});
      if(action==='exportForeign')return exportForeignIndexedVaultBytes(base);
      if(action==='migrate'||action==='resume')return initializeIndexedVault({...base,password,mode:action});
      if(action==='pair'||action==='pairResume')return pairIndexedVault({...base,password,input,pin,mode:action==='pair'?'import':'resume'});
      const reset={...base,expectedRevision:expectedLifecycle.revision,resetId:expectedLifecycle.resetId};
      if(action==='cancelReset')return cancelIndexedVaultResetIntent(reset);
      if(action==='cleanupReset')return resumeIndexedVaultResetCleanup(reset);
      throw new IndexedVaultStorageError('MIGRATION_STAGE');
    }
  });
}

// D33 shell integration boundary. The shell must synchronously hide its
// own data/DOM and call hide on suspension, lock or session replacement.
// Reveal is never an unlock and never acknowledges a pending write.
export function createIndexedVaultExposureGate({session,setCovered,canReveal}={}){
  if(typeof session?.flush!=='function'||typeof session?.getStorageStatus!=='function'||
    typeof setCovered!=='function'||typeof canReveal!=='function')throw new TypeError('Privacygrens vereist sessie, afscherming en zichtbaarheid.');
  let attempt=null,disposed=false,activeReveal=null;
  const inFlight=new Set();
  function hide(){
    const previous=attempt;
    attempt=null;
    try{setCovered(true);}finally{previous?.abort();}
  }
  async function performReveal(){
    hide();
    if(disposed||!canReveal())return false;
    const controller=new AbortController();
    attempt=controller;
    try{
      const confirmed=await session.flush({signal:controller.signal});
      if(attempt!==controller||controller.signal.aborted||disposed||!canReveal())return false;
      const status=session.getStorageStatus();
      if(status.closed||status.busy||status.blocked||status.pending||status.durableRevision!==confirmed.durableRevision)return false;
      setCovered(false);
      return true;
    }catch(error){
      if(attempt!==controller||controller.signal.aborted)return false;
      throw error;
    }finally{
      if(attempt===controller)attempt=null;
    }
  }
  function reveal(){
    // A user click and a browser resume may request the same visible epoch.
    // Share its read; do not abort it and start a competing storage read.
    // hide() retires attempt, so a later privacy epoch cannot reuse it.
    if(attempt&&activeReveal)return activeReveal;
    const operation=performReveal();activeReveal=operation;inFlight.add(operation);
    const retire=()=>{inFlight.delete(operation);if(activeReveal===operation)activeReveal=null;};
    void operation.then(retire,retire);
    return operation;
  }
  const drain=()=>Promise.allSettled([...inFlight]).then(()=>undefined);
  function dispose(){disposed=true;hide();}
  hide();
  return Object.freeze({hide,reveal,dispose,drain});
}

// Explicitly bind one authenticated session to browser lifecycle events.
// The caller owns DOM hiding (including dialogs), idle policy and session
// replacement. Never attach this alongside the legacy lock owner.
export function bindIndexedVaultShellLifecycle({session,setCovered,canReveal,abortRequests,onError,onResume,
  document:doc=globalThis.document,window:win=globalThis.window}={}){
  if(typeof setCovered!=='function'||typeof canReveal!=='function'||typeof abortRequests!=='function'||
    typeof onError!=='function'||(onResume!==undefined&&typeof onResume!=='function')||!doc||!win)throw new TypeError('Onvolledige shell-lifecyclebinding.');
  let suspended=false,focusLost=false,disposed=false;
  const gate=createIndexedVaultExposureGate({
    session,
    setCovered:covered=>{
      if(covered){try{setCovered(true);}finally{abortRequests();}}
      else setCovered(false);
    },
    canReveal:()=>!disposed&&!suspended&&!focusLost&&!doc.hidden&&canReveal()
  });
  const hide=()=>gate.hide();
  const reveal=()=>gate.reveal();
  const resume=()=>{
    if(onResume){
      if(disposed||suspended||focusLost||doc.hidden)return;
      // The host may require a new foreground sync before revealing.
      try{onResume();}catch(error){if(!disposed)onError(error);}
    }else void reveal().catch(error=>{if(!disposed)onError(error);});
  };
  const pagehide=()=>{suspended=true;hide();};
  const pageshow=()=>{suspended=false;resume();};
  const visibility=()=>{if(doc.hidden)hide();else resume();};
  const blur=()=>{focusLost=true;hide();};
  const focus=()=>{focusLost=false;resume();};
  const listeners=[[win,'pagehide',pagehide],[win,'pageshow',pageshow],
    [doc,'visibilitychange',visibility],[win,'blur',blur],[win,'focus',focus]];
  for(const [target,event,handler] of listeners)target.addEventListener(event,handler);
  function dispose(){
    if(disposed)return;
    disposed=true;
    for(const [target,event,handler] of listeners)target.removeEventListener(event,handler);
    gate.dispose();
  }
  return Object.freeze({hide,reveal,dispose,drain:gate.drain});
}
