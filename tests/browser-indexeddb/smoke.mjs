import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
const origin='http://localhost:4174';
const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{channel:'chrome'});
try{
 const context=await browser.newContext({serviceWorkers:'block'});
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.origin!==origin)return route.abort();
  if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Synthetic D33 probe</title>'});
  if(u.pathname==='/css/base.css')return route.fulfill({contentType:'text/css',body:await readFile('.'+u.pathname,'utf8')});
  if(u.pathname==='/js/config.js')return route.fulfill({contentType:'text/javascript',body:"export const APP={name:'Synthetic D33',version:'0.0.0',storagePrefix:'d33-nav-fixture'};"});
  if(/^\/js\/core\/[a-z0-9-]+\.js$/.test(u.pathname))return route.fulfill({contentType:'text/javascript',body:await readFile('.'+u.pathname,'utf8')});
  return route.fulfill({status:404,body:''});
 });
 const page=await context.newPage();await page.goto(origin);
 const result=await page.evaluate(async()=>{
  const {createVault}=await import('/js/core/vault-factory.js');
  const {createIndexedVaultAppContext}=await import('/js/core/indexeddb-app-context.js');
  const {createIndexedVaultShellHost}=await import('/js/core/indexeddb-shell-host.js');
  const {openIndexedVaultStorage}=await import('/js/core/indexeddb-vault-storage.js');
  const {decryptJSON}=await import('/js/core/crypto.js');
  const {createSessionLock}=await import('/js/core/session-lock-factory.js');
  const {openIndexedVaultSession,initializeIndexedVault,exportInvalidIndexedVaultEnvelope,pairIndexedVault,resumeIndexedVaultResetCleanup,inspectIndexedVaultLifecycle,cancelIndexedVaultResetIntent,createIndexedVaultStartup,createIndexedVaultExposureGate,bindIndexedVaultShellLifecycle}=await import('/js/core/indexeddb-vault-session.js');
  const check=(ok,message)=>{if(!ok)throw Error(message);};
  const rejects=async(promise,name,code)=>{try{await promise;}catch(e){check(e.name===name&&(!code||e.code===code),'Unexpected rejection '+e.name+' '+e.code);return;}throw Error('Expected rejection');};
  const memory=()=>{const m=new Map();return {get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
  const prefix='d33-source',storage=memory(),pw='Synthetic D33 password',v=createVault({storagePrefix:prefix,kdfIterations:100000,storage,validatePayload:d=>d?.schema===1&&typeof d.text==='string'});
  const data={schema:1,text:'Synthetic private text'};
  await v.create(pw,data);
  const snapshot=()=>({envelope:storage.getItem(prefix+':vault'),sync:storage.getItem(prefix+':sync'),device:storage.getItem(prefix+':device'),deviceId:storage.getItem(prefix+':device-id')});
  v.getDeviceId();await v.setDeviceSettings({synthetic:'private setting'});
  const small=snapshot(),stage=await openIndexedVaultStorage({storagePrefix:prefix});
  const verify=async s=>JSON.stringify(await v.decryptRemote(JSON.parse(s.envelope)))===JSON.stringify(data);
  const sourceLock=createSessionLock({storagePrefix:prefix}),sourceHandle=await sourceLock.acquireSessionLock();
  check(!!sourceHandle,'source lock missing');
  const sourceSession=sourceLock.hasSessionLock;
  const staged=await stage.stageLegacy({storage,verify,hasSession:sourceSession});
  check(staged.state==='staged'&&JSON.stringify(staged.snapshot)===JSON.stringify(small),'staged source mismatch');
  check(JSON.stringify(snapshot())===JSON.stringify(small),'legacy changed');
  check((await stage.stageLegacy({storage,verify,hasSession:sourceSession})).revision===staged.revision,'resume mismatch');
  await rejects(stage.commit(staged.revision,small),'StorageRevisionConflictError');
  await rejects(stage.stageLegacy({storage,verify:()=>false,hasSession:sourceSession}),'IndexedVaultStorageError','INVALID_SOURCE');
  stage.close();await sourceHandle.release();
  const resumed=await openIndexedVaultStorage({storagePrefix:prefix});
  check((await resumed.read()).revision===staged.revision,'staging not durable');
  resumed.close();
  const racePrefix='d33-migration-race',source=memory();
  for(const [suffix,field] of [['vault','envelope'],['sync','sync'],['device','device'],['device-id','deviceId']])if(small[field]!==null)source.setItem(racePrefix+':'+suffix,small[field]);
  const migration=await openIndexedVaultStorage({storagePrefix:racePrefix});
  const raceLock=createSessionLock({storagePrefix:racePrefix}),raceHandle=await raceLock.acquireSessionLock();
  await rejects(migration.stageLegacy({storage:source,hasSession:raceLock.hasSessionLock,verify:async()=>{source.setItem(racePrefix+':sync','{"dirty":false}');return true;}}),'StorageRevisionConflictError');
  check(await migration.read()===null,'stale source installed');migration.close();await raceHandle.release();
  const a=await openIndexedVaultStorage({storagePrefix:'d33-active',allowIsolated:true}),b=await openIndexedVaultStorage({storagePrefix:'d33-active',allowIsolated:true});
  const other=await openIndexedVaultStorage({storagePrefix:'d33-other'});
  check(await a.read()===null&&await other.read()===null,'unexpected record');
  await rejects(a.commit(null,{...small,envelope:JSON.stringify({...JSON.parse(small.envelope),plaintext:'forbidden'})}),'IndexedVaultStorageError','INVALID_RECORD');
  const initial=await a.commit(null,small);
  check(initial.state==='active'&&JSON.stringify(await b.read())===JSON.stringify(initial),'commit not visible');
  // Retain isolation and instrument the restored baseline read clone.
  // M4.7 rejected the experimental read-copy optimization on stress RSS.
  const nativeClone=globalThis.structuredClone;let readClones=0;
  try{
    globalThis.structuredClone=function(value,...args){if(value?.envelope===small.envelope)readClones++;return nativeClone(value,...args);};
    const detached=await b.read();detached.snapshot.sync='{"dirty":false}';detached.snapshot.envelope='corrupted caller copy';
    check(JSON.stringify(await b.read())===JSON.stringify(initial),'read result aliased durable record');
    check(readClones===2,'restored baseline did not validate both reads with its original copy');
  }finally{globalThis.structuredClone=nativeClone;}
  // Invalid records injected at the native storage boundary, not via a
  // deliberately invalid public write. Validation must still fail closed.
  const corrupt=await openIndexedVaultStorage({storagePrefix:'d33-invalid-read',allowIsolated:true});
  const corruptDb=await new Promise((ok,fail)=>{const r=indexedDB.open('pwa-core-vault:d33-invalid-read',1);r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error);});
  try{
    const inject=value=>new Promise((ok,fail)=>{const tx=corruptDb.transaction('vault-record','readwrite');tx.objectStore('vault-record').put(value,'current');tx.oncomplete=ok;tx.onabort=()=>fail(tx.error);});
    for(const invalid of [{...small,envelope:'{'},{...small,sync:'{"unexpected":true}'},{...small,deviceId:'invalid'},{...small,extra:true},{...small,device:'{}'}]){
      await inject({...initial,snapshot:invalid});
      await rejects(corrupt.read(),'IndexedVaultStorageError','INVALID_RECORD');
      await rejects(corrupt.commit(initial.revision,small),'IndexedVaultStorageError','INVALID_RECORD');
    }
    await inject(initial);check(JSON.stringify(await corrupt.read())===JSON.stringify(initial),'valid record not readable after invalid cases');
  }finally{corruptDb.close();corrupt.close();}
  const callerSnapshot={...small};let writeClones=0;
  const copyBoundary=await openIndexedVaultStorage({storagePrefix:'d33-write-copy',allowIsolated:true});
  try{
    globalThis.structuredClone=function(value,...args){if(value===callerSnapshot)writeClones++;return nativeClone(value,...args);};
    const write=copyBoundary.commit(null,callerSnapshot);callerSnapshot.envelope='caller changed after submission';
    const saved=await write;check(writeClones===1&&saved.snapshot.envelope===small.envelope,'write snapshot not defensively captured');
    check((await copyBoundary.read()).snapshot.envelope===small.envelope,'caller mutation reached durable write');
  }finally{globalThis.structuredClone=nativeClone;copyBoundary.close();}
  console.log('D33_READ_COPY_BOUNDARY '+JSON.stringify({readClones,writeClones,invalidCases:5,detached:true}));
  // M4: factory unavailable, synchronous open failure, and native
  // blocked/abandoned upgrade. The injected version is solely a test
  // seam to exercise actual IndexedDB events; production still opens v1.
  const faultPrefix='d33-open-fault',faultName='pwa-core-vault:'+faultPrefix;
  await rejects(openIndexedVaultStorage({storagePrefix:faultPrefix,indexedDB:null}),'IndexedVaultStorageError','UNAVAILABLE');
  const failingFactory={open(){throw new DOMException('Synthetic refused open','SecurityError');}};
  await rejects(openIndexedVaultStorage({storagePrefix:faultPrefix,indexedDB:failingFactory}),'IndexedVaultStorageError','OPEN');
  // Lifecycle wrapper must release its lock even when opening throws.
  await rejects(inspectIndexedVaultLifecycle({storagePrefix:faultPrefix,indexedDB:failingFactory}),'IndexedVaultStorageError','OPEN');
  check((await inspectIndexedVaultLifecycle({storagePrefix:faultPrefix})).state==='empty','open failure retained exclusive session');
  const faultBackend=await openIndexedVaultStorage({storagePrefix:faultPrefix,allowIsolated:true});
  const faultRecord=await faultBackend.commit(null,small);faultBackend.close();
  const nativeOpen=(version)=>new Promise((resolve,reject)=>{
    const req=indexedDB.open(faultName,version);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  const heldDb=await nativeOpen(1);
  let upgradeTerminal,blockedEvents=0;
  const terminal=new Promise(resolve=>{upgradeTerminal=resolve;});
  const blockedFactory={open(name,version){
    check(name===faultName&&version===1,'unexpected open target');
    const req=indexedDB.open(name,2);
    req.addEventListener('blocked',()=>blockedEvents++);
    req.addEventListener('error',()=>upgradeTerminal(req.error?.name));
    req.addEventListener('success',()=>{req.result.close();upgradeTerminal('unexpected success');});
    return req;
  }};
  try{
    await rejects(openIndexedVaultStorage({storagePrefix:faultPrefix,indexedDB:blockedFactory,allowIsolated:true}),'IndexedVaultStorageError','BLOCKED');
    check(blockedEvents===1,'native blocked event missing');
  }finally{heldDb.close();}
  check(await terminal==='AbortError','abandoned blocked upgrade not aborted');
  const preserved=await openIndexedVaultStorage({storagePrefix:faultPrefix,allowIsolated:true});
  check(JSON.stringify(await preserved.read())===JSON.stringify(faultRecord),'blocked open changed durable record');
  preserved.close();
  // A genuinely newer native DB must not silently downgrade or overwrite.
  const newer=await nativeOpen(2);newer.close();
  await rejects(openIndexedVaultStorage({storagePrefix:faultPrefix,allowIsolated:true}),'IndexedVaultStorageError','OPEN');
  const verifyDb=await nativeOpen(2);
  try{
    const observed=await new Promise((resolve,reject)=>{
      const tx=verifyDb.transaction('vault-record','readonly'),req=tx.objectStore('vault-record').get('current');
      tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error);
    });
    check(JSON.stringify(observed)===JSON.stringify(faultRecord),'newer database refusal changed record');
  }finally{verifyDb.close();}
    const one={...small,sync:'{"dirty":true}'},two={...small,sync:'{"dirty":false}'};
  const race=await Promise.allSettled([a.commit(initial.revision,one),b.commit(initial.revision,two)]);
  check(race.filter(x=>x.status==='fulfilled').length===1&&race.filter(x=>x.status==='rejected'&&x.reason.name==='StorageRevisionConflictError').length===1,'CAS race not isolated');
  const current=await a.read(),winning=race.find(x=>x.status==='fulfilled').value;
  check(JSON.stringify(current)===JSON.stringify(winning),'wrong committed record');
  const controller=new AbortController();const interrupted=a.commit(current.revision,small,{signal:controller.signal});controller.abort();
  await rejects(interrupted,'IndexedVaultStorageError','ABORTED');
  check(JSON.stringify(await b.read())===JSON.stringify(current),'abort changed durable bytes');
  await rejects(b.commit(initial.revision,small),'StorageRevisionConflictError');
  const target=4197132,empty={schema:1,text:''};
  const large={...empty,text:'x'.repeat(target-JSON.stringify(empty).length)};
  await v.setData(large);
  const largeSnapshot=snapshot(),big=await a.commit(current.revision,largeSnapshot);
  check(await other.read()===null,'namespace crossed');
  a.close();b.close();other.close();
  const reopened=await openIndexedVaultStorage({storagePrefix:'d33-active',allowIsolated:true}),record=await reopened.read();
  check(record.revision===big.revision&&JSON.stringify(record.snapshot)===JSON.stringify(largeSnapshot),'large record not durable');
  const plain=await decryptJSON(JSON.parse(record.snapshot.envelope).payload,v.getDataKey());
  check(plain.text===large.text,'decryption mismatch');
  check(!record.snapshot.envelope.includes('Synthetic private text')&&!record.snapshot.device.includes('private setting'),'plaintext leaked');
  const envelopeBytes=new TextEncoder().encode(record.snapshot.envelope).length;
  // Open a newer database version: the old connection must stop accepting writes.
  const upgrade=await new Promise((resolve,reject)=>{const r=indexedDB.open('pwa-core-vault:d33-active',2);r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result);});
  await rejects(reopened.read(),'IndexedVaultStorageError','CLOSED');upgrade.close();
  await v.dispose();
  const cut='d33-cutover',old=createVault({storagePrefix:cut,kdfIterations:100000,validatePayload:d=>d?.schema===1&&typeof d.text==='string'});
  const cutData={schema:1,text:'Synthetic migration record'};
  await old.create(pw,cutData);old.getDeviceId();await old.setDeviceSettings({synthetic:'migration setting'});
  const sourceRaw=localStorage.getItem(cut+':vault'),sourceDevice=localStorage.getItem(cut+':device'),sourceId=old.getDeviceId();
  const cutBackend=await openIndexedVaultStorage({storagePrefix:cut});
  const verifyCut=async s=>{
    const temp=createVault({storagePrefix:'d33-cutover-verify',storage:memory(),kdfIterations:100000,validatePayload:d=>d?.schema===1&&typeof d.text==='string'});
    try{
      await temp.importEnvelope(JSON.parse(s.envelope),pw);
      return JSON.stringify(temp.getData())===JSON.stringify(cutData)&&
        (await decryptJSON(JSON.parse(s.device),temp.getDataKey())).synthetic==='migration setting';
    }finally{await temp.dispose();}
  };
  await navigator.locks.request('pwa-core:'+cut+':unlocked-session',async lock=>{
    let held=!!lock;const hasSession=()=>held;
    const staged=await cutBackend.stageLegacy({storage:localStorage,verify:verifyCut,hasSession});
    await rejects(cutBackend.activateLegacy({storage:localStorage,verify:verifyCut,hasSession:()=>false}),'IndexedVaultStorageError','SESSION_REQUIRED');
    check(localStorage.getItem(cut+':vault')===sourceRaw,'no-session touched source');
    const failing={getItem:k=>localStorage.getItem(k),setItem:()=>{throw new DOMException('synthetic quota','QuotaExceededError');}};
    await rejects(cutBackend.activateLegacy({storage:failing,verify:verifyCut,hasSession}),'IndexedVaultStorageError','QUOTA');
    check(localStorage.getItem(cut+':vault')===sourceRaw&&(await cutBackend.read()).revision===staged.revision,'marker failure lost source');
    // Simulate interruption just after localStorage marker, before IDB promotion.
    const cancel=new AbortController();
    const interruptedStorage={getItem:k=>localStorage.getItem(k),setItem:(k,value)=>{localStorage.setItem(k,value);cancel.abort();}};
    await rejects(cutBackend.activateLegacy({storage:interruptedStorage,verify:verifyCut,hasSession,signal:cancel.signal}),'IndexedVaultStorageError','ABORTED');
    const markerRaw=localStorage.getItem(cut+':vault');
    check(JSON.parse(markerRaw).version===2&&(await cutBackend.read()).state==='staged','interruption not recoverable');
    await rejects(cutBackend.readMigrated({storage:localStorage,hasSession}),'IndexedVaultStorageError','MIGRATION_STAGE');
    old.lock();await old.unlockWithPassword(pw).then(()=>{throw Error('Legacy unlocked marker');},e=>check(/nieuwere versie/.test(e.message),'Legacy marker diagnostic'));
    check(!old.isUnlocked()&&localStorage.getItem(cut+':vault')===markerRaw,'legacy read changed marker');
    await old.dispose();cutBackend.close();
    const resumed=await openIndexedVaultStorage({storagePrefix:cut});
    const active=await resumed.activateLegacy({storage:localStorage,verify:verifyCut,hasSession});
    check(active.state==='active'&&active.migrationId===staged.revision&&active.revision!==staged.revision,'promotion failed');
    check(active.snapshot.envelope===sourceRaw&&active.snapshot.device===sourceDevice&&active.snapshot.deviceId===sourceId,'source bytes not preserved');
    check((await resumed.activateLegacy({storage:localStorage,verify:verifyCut,hasSession})).revision===active.revision,'retry changed record');
    let updated=await resumed.commit(active.revision,{...active.snapshot,sync:'{"dirty":false}'},{storage:localStorage,hasSession});
    check(updated.migrationId===active.migrationId,'marker identity changed');
    check((await resumed.readMigrated({storage:localStorage,hasSession})).revision===updated.revision,'authoritative read failed');
    // The async verification window must not return a stale durable record.
    await rejects(resumed.activateLegacy({storage:localStorage,hasSession,verify:async s=>{
      const valid=await verifyCut(s);
      updated=await resumed.commit(updated.revision,{...updated.snapshot,sync:'{"dirty":true}'},{storage:localStorage,hasSession});
      return valid;
    }}),'StorageRevisionConflictError');
    check((await resumed.readMigrated({storage:localStorage,hasSession})).revision===updated.revision,'retry race lost update');
    // A missing marker (e.g. explicit old-client reset) is not an empty
    // vault or permission to write; no fallback to previous legacy bytes.
    localStorage.removeItem(cut+':vault');
    await rejects(resumed.readMigrated({storage:localStorage,hasSession}),'IndexedVaultStorageError','MIGRATION_MARKER');
    await rejects(resumed.commit(updated.revision,updated.snapshot,{storage:localStorage,hasSession}),'IndexedVaultStorageError','MIGRATION_MARKER');
    check((await resumed.read()).revision===updated.revision,'missing marker changed record');
    localStorage.setItem(cut+':vault',markerRaw);
    held=false;
    await rejects(resumed.readMigrated({storage:localStorage,hasSession}),'IndexedVaultStorageError','SESSION_REQUIRED');
    resumed.close();
  });
  // A fresh creation is staged from a verified encrypted candidate, never
  // from a blank replacement for an unrecognized/missing database.
  const fresh='d33-fresh',freshLock=createSessionLock({storagePrefix:fresh});
  const freshHandle=await freshLock.acquireSessionLock(),hasSession=freshLock.hasSessionLock;
  const freshBackend=await openIndexedVaultStorage({storagePrefix:fresh});
  const options={storage:localStorage,hasSession};
  const competing=createSessionLock({storagePrefix:fresh});
  check(await competing.acquireSessionLock()===null,'exclusive lock bypassed');
  const prepared={...largeSnapshot,deviceId:crypto.randomUUID()};
  const verifyFresh=async s=>{
    const temp=createVault({storagePrefix:'d33-fresh-verify',storage:memory(),kdfIterations:100000,validatePayload:d=>d?.schema===1&&typeof d.text==='string'});
    try{
      await temp.importEnvelope(JSON.parse(s.envelope),pw);
      return temp.getData().text===large.text&&JSON.stringify(s)===JSON.stringify(prepared)&&
        (await decryptJSON(JSON.parse(s.device),temp.getDataKey())).synthetic==='private setting';
    }finally{await temp.dispose();}
  };
  check((await freshBackend.inspect(options)).state==='empty','fresh not empty');
  await rejects(freshBackend.stageFresh({...options,hasSession:()=>false,snapshot:prepared,verify:verifyFresh}),'IndexedVaultStorageError','SESSION_REQUIRED');
  localStorage.setItem(fresh+':device-id',crypto.randomUUID());
  await rejects(freshBackend.stageFresh({...options,snapshot:prepared,verify:verifyFresh}),'StorageRevisionConflictError');
  await rejects(freshBackend.inspect(options),'IndexedVaultStorageError','MIGRATION_MARKER');
  localStorage.removeItem(fresh+':device-id');
  await rejects(freshBackend.stageFresh({...options,snapshot:prepared,verify:()=>false}),'IndexedVaultStorageError','INVALID_SOURCE');
  check(await freshBackend.read()===null,'failed validation installed record');
  const freshStage=await freshBackend.stageFresh({...options,snapshot:prepared,verify:verifyFresh});
  check((await freshBackend.inspect(options)).state==='staged','fresh stage not visible');
  check(localStorage.getItem(fresh+':vault')===null,'stage changed marker');
  await rejects(freshBackend.activateLegacy({...options,verify:verifyFresh}),'IndexedVaultStorageError','MIGRATION_STAGE');
  await rejects(freshBackend.stageFresh({...options,snapshot:{...prepared,sync:'{"dirty":false}'},verify:()=>true}),'StorageRevisionConflictError');
  const cancelFresh=new AbortController();
  const interruptedFresh={getItem:k=>localStorage.getItem(k),setItem:(k,value)=>{localStorage.setItem(k,value);cancelFresh.abort();}};
  await rejects(freshBackend.activateFresh({...options,storage:interruptedFresh,verify:verifyFresh,signal:cancelFresh.signal}),'IndexedVaultStorageError','ABORTED');
  check((await freshBackend.inspect(options)).state==='staged-marked','missing recovery state');
  const freshMarker=localStorage.getItem(fresh+':vault');
  freshBackend.close();await freshHandle.release();
  const resumedHandle=await freshLock.acquireSessionLock(),freshAgain=await openIndexedVaultStorage({storagePrefix:fresh});
  const freshActive=await freshAgain.activateFresh({...options,verify:verifyFresh});
  check(freshActive.migrationId===freshStage.revision&&freshActive.sourceKind==='fresh','fresh identity lost');
  check((await freshAgain.inspect(options)).state==='active','fresh active not visible');
  check(JSON.stringify(freshActive.snapshot)===JSON.stringify(prepared),'fresh bytes lost');
  await rejects(freshAgain.stageFresh({...options,snapshot:prepared,verify:verifyFresh}),'StorageRevisionConflictError');
  await rejects(freshAgain.commit(null,prepared,options),'StorageRevisionConflictError');
  freshAgain.close();await resumedHandle.release();
  // First authenticated Core session using the active IDB record, not
  // a raw backend-only test. Legacy localStorage contains only the marker.
  const appOptions={storagePrefix:fresh,kdfIterations:100000,password:pw,
    validatePayload:d=>d?.schema===1&&typeof d.text==='string',
    reconcilePayload:(a,b)=>({...a,text:b.text}),restoreMode:'merge',
    summarizeRestore:(a,b,c)=>[{label:'Aantal tekens',value:c.text.length}]};
  await rejects(openIndexedVaultSession({...appOptions,password:'wrong'}),'WrongPasswordError');
  const app=await openIndexedVaultSession(appOptions);
  check(app.getData().text===large.text,'authenticated large open failed');
  await rejects(openIndexedVaultSession(appOptions),'SessionLockBusyError');
  const stale=app.beginDataUpdate(),first=app.beginDataUpdate();
  await app.commitDataUpdate(first,{schema:1,text:'Updated durable data'});
  await rejects(app.commitDataUpdate(stale,{schema:1,text:'Stale overwrite'}),'StaleDataUpdateError');
  check(app.getData().text==='Updated durable data','stale update changed data');
  const changed=await app.updateDeviceSettings(d=>({...d,app:{test:'Synthetic setting'}}));
  check(changed.synthetic==='private setting'&&changed.app.test==='Synthetic setting','D31 merge lost settings');
  const backup=createVault({storagePrefix:'d33-session-backup',storage:memory(),kdfIterations:100000,validatePayload:appOptions.validatePayload});
  await backup.create('Synthetic backup password',{schema:1,text:'Restored synthetic data'});
  const preview=await app.prepareRestorePreview(backup.getEnvelope(),'Synthetic backup password');
  const beforePreview=app.getStorageStatus().durableRevision;
  check(!preview.sameKey&&app.cancelRestorePreview(preview),'preview cancel failed');
  check(app.getStorageStatus().durableRevision===beforePreview,'cancel changed durable revision');
  await rejects(app.commitRestorePreview(preview),'Error');
  const accepted=await app.prepareRestorePreview(backup.getEnvelope(),'Synthetic backup password');
  await app.commitRestorePreview(accepted);
  check(app.getData().text==='Restored synthetic data','D30 restore mismatch');
  check((await app.getDeviceSettings()).app.test==='Synthetic setting','restore lost settings');
  await backup.dispose();
  await app.flush();
  const beforeCancelReset=app.getStorageStatus().durableRevision;
  const cancelledReset=await app.prepareReset();
  check(!app.cancelReset({}),'foreign reset cancellation accepted');
  check(app.cancelReset(cancelledReset.confirmation),'reset cancellation failed');
  check(!app.cancelReset(cancelledReset.confirmation),'cancelled offer reused');
  await rejects(app.confirmReset(cancelledReset.confirmation,{confirmed:true}),'IndexedVaultStorageError','RESET_CONFIRMATION');
  const replacedReset=await app.prepareReset();
  const replacementAbort=new AbortController();replacementAbort.abort();
  await rejects(app.prepareReset({signal:replacementAbort.signal}),'IndexedVaultStorageError','ABORTED');
  await rejects(app.confirmReset(replacedReset.confirmation,{confirmed:true}),'IndexedVaultStorageError','RESET_CONFIRMATION');
  check(app.getStorageStatus().durableRevision===beforeCancelReset&&app.getData().text==='Restored synthetic data','cancelled reset modified vault');
  const retiredUpdate=app.beginDataUpdate();
  const retiredReset=await app.prepareReset();
  await app.close();
  check(app.getStorageStatus().durableRevision===beforeCancelReset&&!app.getStorageStatus().pending,'closed status lost diagnostic revision');
  check(!app.cancelDataUpdate(retiredUpdate)&&!app.cancelRestorePreview({}),'retired session retained usable cancellation handles');
  await rejects(Promise.resolve().then(()=>app.getEnvelope()),'IndexedVaultStorageError','SESSION_REQUIRED');
  await rejects(Promise.resolve().then(()=>app.getData()),'IndexedVaultStorageError','SESSION_REQUIRED');
  await rejects(app.createRecoveryEnvelope(),'IndexedVaultStorageError','SESSION_REQUIRED');
  await rejects(app.readSyncStatus(),'IndexedVaultStorageError','SESSION_REQUIRED');
  await rejects(app.commitDataUpdate(retiredUpdate,{schema:1,text:'Retired session write'}),'IndexedVaultStorageError','SESSION_REQUIRED');
  await rejects(app.confirmReset(retiredReset.confirmation,{confirmed:true}),'IndexedVaultStorageError','SESSION_REQUIRED');
  const cancelledOpen=new AbortController();
  cancelledOpen.abort();
  await rejects(openIndexedVaultSession({...appOptions,signal:cancelledOpen.signal}),'IndexedVaultStorageError','ABORTED');
  const afterRestore=await openIndexedVaultSession(appOptions);
  check(afterRestore.getData().text==='Restored synthetic data'&&(await afterRestore.getDeviceSettings()).app.test==='Synthetic setting','reopen lost data/settings');
  await afterRestore.close();
  // Deterministic abort at the validation/encryption-to-durability boundary.
  let trigger=false;const abortWrite=new AbortController();
  const pendingApp=await openIndexedVaultSession({...appOptions,validatePayload:d=>{
    if(trigger&&d?.text==='Pending synthetic data')abortWrite.abort();
    return appOptions.validatePayload(d);
  }});
  const beforeWrite=pendingApp.getStorageStatus().durableRevision,handle=pendingApp.beginDataUpdate();
  trigger=true;
  await rejects(pendingApp.commitDataUpdate(handle,{schema:1,text:'Pending synthetic data'},{signal:abortWrite.signal}),'IndexedVaultStorageError','ABORTED');
  trigger=false;
  check(pendingApp.getStorageStatus().pending&&pendingApp.getStorageStatus().durableRevision===beforeWrite,'failed write acknowledged');
  await rejects(pendingApp.close(),'IndexedVaultStorageError','PENDING');
  await rejects(pendingApp.flush(),'IndexedVaultStorageError','PENDING');
  await rejects(pendingApp.readSyncStatus(),'IndexedVaultStorageError','PENDING');
  await rejects(pendingApp.prepareReset(),'IndexedVaultStorageError','PENDING');
  check(pendingApp.getStorageStatus().pending&&pendingApp.getStorageStatus().durableRevision===beforeWrite,'reset preparation acknowledged pending write');
  const recovery=await pendingApp.createRecoveryEnvelope();
  check(!JSON.stringify(recovery).includes('Pending synthetic data'),'recovery plaintext leaked');
  await pendingApp.retryFlush();
  check(!pendingApp.getStorageStatus().pending&&pendingApp.getData().text==='Pending synthetic data','retry failed');
  await pendingApp.close();
  const finalApp=await openIndexedVaultSession(appOptions);
  check(finalApp.getData().text==='Pending synthetic data','retry not durable');
  // Privacy cover must not reopen on a cancelled resume or marker conflict.
  let covered=false,visible=true;
  const gate=createIndexedVaultExposureGate({session:finalApp,setCovered:value=>{covered=value;},canReveal:()=>visible});
  check(covered,'gate initially exposed');
  check(await gate.reveal()&&!covered,'verified session did not reveal');
  const repeatedReveal=gate.reveal();
  check(gate.reveal()===repeatedReveal,'simultaneous reveal did not share its verified read');
  check(await repeatedReveal&&!covered,'simultaneous reveal lost exposure');
  const lateReveal=gate.reveal();gate.hide();
  check(!await lateReveal&&covered,'cancelled reveal exposed data');
  visible=false;check(!await gate.reveal()&&covered,'hidden document exposed');
  visible=true;
  const savedMarker=localStorage.getItem(fresh+':vault');
  localStorage.removeItem(fresh+':vault');
  await rejects(gate.reveal(),'IndexedVaultStorageError','MIGRATION_MARKER');
  check(covered&&finalApp.getStorageStatus().blocked,'marker loss did not block exposure');
  await rejects(finalApp.readSyncStatus(),'StorageRevisionConflictError');
  const blockedRecovery=await finalApp.createRecoveryEnvelope();
  check(!JSON.stringify(blockedRecovery).includes('Pending synthetic data'),'blocked recovery leaked plaintext');
  localStorage.setItem(fresh+':vault',savedMarker);
  gate.dispose();
  check(!await gate.reveal()&&covered,'disposed gate reopened');
  await finalApp.close();
  check(finalApp.getStorageStatus().closed,'closed lifecycle not exposed to gate');
  // Deterministic late resolution even if an underlying operation ignores abort.
  let finish,lateCovered=false;
  const lateGate=createIndexedVaultExposureGate({
    session:{flush:()=>new Promise(resolve=>{finish=resolve;}),getStorageStatus:()=>({durableRevision:'synthetic'})},
    setCovered:value=>{lateCovered=value;},canReveal:()=>true
  });
  const slow=lateGate.reveal();check(lateGate.reveal()===slow,'duplicate reveal replaced slow confirmation');
  lateGate.dispose();let drained=false;
  const pendingDrain=lateGate.drain().then(()=>{drained=true;});
  await Promise.resolve();check(!drained,'gate drain acknowledged before ignored abort completed');
  finish({durableRevision:'synthetic'});
  check(!await slow&&lateCovered,'late completion bypassed privacy barrier');
  await pendingDrain;check(drained,'gate did not drain');
  // Exercise actual browser events, DOM visibility and session replacement.
  {
  const lifecycleApp=await openIndexedVaultSession(appOptions);
  const surface=document.createElement('main'),shield=document.createElement('div');
  surface.textContent=lifecycleApp.getData().text;
  document.body.append(surface,shield);
  let current=true,aborted=0,reported=[];
  const lifecycle=bindIndexedVaultShellLifecycle({
    session:lifecycleApp,
    setCovered:covered=>{surface.hidden=covered;surface.inert=covered;shield.hidden=!covered;},
    canReveal:()=>current,
    abortRequests:()=>{aborted++;},
    onError:error=>reported.push(error.code)
  });
  const assertCovered=()=>check(surface.hidden&&surface.inert&&!shield.hidden,'DOM not covered');
  const assertVisible=()=>check(!surface.hidden&&!surface.inert&&shield.hidden,'DOM not visible');
  const until=async condition=>{
    for(let i=0;i<200;i++){if(condition())return;await new Promise(r=>setTimeout(r,5));}
    throw Error('Lifecycle event timeout');
  };
  assertCovered();
  check(await lifecycle.reveal(),'initial lifecycle reveal failed');assertVisible();
  window.dispatchEvent(new Event('pagehide'));assertCovered();
  window.dispatchEvent(new Event('focus'));assertCovered();
  check(!await lifecycle.reveal(),'pagehide bypassed');assertCovered();
  window.dispatchEvent(new Event('pageshow'));await until(()=>!surface.hidden);assertVisible();
  window.dispatchEvent(new Event('blur'));assertCovered();
  window.dispatchEvent(new Event('pageshow'));assertCovered();
  check(!await lifecycle.reveal(),'blur bypassed');
  window.dispatchEvent(new Event('focus'));await until(()=>!surface.hidden);assertVisible();
  current=false;window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));assertCovered();
  check(!await lifecycle.reveal(),'retired session revealed');
  current=true;
  const markerBefore=localStorage.getItem(fresh+':vault');
  localStorage.removeItem(fresh+':vault');
  window.dispatchEvent(new Event('focus'));
  await until(()=>reported.includes('MIGRATION_MARKER'));assertCovered();
  localStorage.setItem(fresh+':vault',markerBefore);
  lifecycle.dispose();await lifecycleApp.close();
  const abortCount=aborted;
  window.dispatchEvent(new Event('focus'));assertCovered();
  check(aborted===abortCount,'disposed lifecycle retained listeners');
  surface.remove();shield.remove();
  }
  // Actual guarded writes through the authenticated session, not only
  // raw-record staging. Byte-equivalent synthetic payloads, not app data.
  const capacityWrites=[];
  for(const size of [4197132,44365729]){
    const candidate={schema:1,text:'D33 capacity '+size+' '+ 'x'.repeat(size-JSON.stringify({schema:1,text:'D33 capacity '+size+' '}).length)};
    check(new TextEncoder().encode(JSON.stringify(candidate)).length===size,'capacity fixture bytes');
    const activeApp=await openIndexedVaultSession(appOptions);
    const prior=activeApp.getStorageStatus().durableRevision,wrapping=JSON.stringify(activeApp.getEnvelope().wrappedKey),start=performance.now();
    await activeApp.commitDataUpdate(activeApp.beginDataUpdate(),candidate);
    const saved=await activeApp.flush(),writeMs=Math.round(performance.now()-start);
    check(saved.durableRevision!==prior&&!activeApp.getStorageStatus().pending,'capacity write not acknowledged');
    const raw=activeApp.getEnvelope();
    check(JSON.stringify(raw.wrappedKey)===wrapping,'capacity write changed wrapping');
    const bytes=new TextEncoder().encode(JSON.stringify(raw)).length;
    check(localStorage.getItem(fresh+':vault')===freshMarker,'capacity write changed marker');
    await activeApp.close();
    const reopenStart=performance.now(),again=await openIndexedVaultSession(appOptions);
    check(again.getStorageStatus().durableRevision===saved.durableRevision,'capacity reopen wrong revision');
    check(again.getData().text===candidate.text,'capacity reopen lost bytes');
    check(JSON.stringify(again.getEnvelope().wrappedKey)===wrapping,'capacity reopen changed wrapping');
    check((await again.getDeviceSettings()).app.test==='Synthetic setting','capacity write lost D31 settings');
    const reopenMs=Math.round(performance.now()-reopenStart);
    await again.close();
    capacityWrites.push({plainBytes:size,envelopeBytes:bytes,writeMs,reopenMs,durable:true});
  }
  const deletionHandle=await freshLock.acquireSessionLock();
  // Simulate isolated test-origin database loss after a confirmed create.
  await new Promise((resolve,reject)=>{const r=indexedDB.deleteDatabase('pwa-core-vault:'+fresh);r.onsuccess=resolve;r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('test database deletion blocked'));});
  const missing=await openIndexedVaultStorage({storagePrefix:fresh});
  await rejects(missing.inspect(options),'IndexedVaultStorageError','MIGRATION_MARKER');
  await rejects(missing.stageFresh({...options,snapshot:prepared,verify:verifyFresh}),'StorageRevisionConflictError');
  await rejects(missing.commit(null,prepared,options),'IndexedVaultStorageError','MIGRATION_STAGE');
  check(localStorage.getItem(fresh+':vault')===freshMarker&&await missing.read()===null,'missing DB triggered fallback');
  missing.close();await deletionHandle.release();
  {
  // Explicit authenticated startup, without trusted verification callbacks
  // supplied by the caller. A wrong password must never promote a stage.
  const initOptions={kdfIterations:100000,password:pw,validatePayload:appOptions.validatePayload};
  const initFresh={...initOptions,storagePrefix:'d33-init-fresh'};
  const created=await initializeIndexedVault({...initFresh,mode:'create',initialData:{schema:1,text:'Fresh orchestrated'}});
  check(created.state==='active'&&created.sourceKind==='fresh','fresh orchestration failed');
  await rejects(initializeIndexedVault({...initFresh,mode:'create',initialData:{schema:1,text:'Overwrite'}}),'IndexedVaultStorageError','MIGRATION_STAGE');
  const opened=await openIndexedVaultSession(initFresh);
  check(opened.getData().text==='Fresh orchestrated'&&opened.getStorageStatus().durableRevision===created.revision,'orchestrated fresh open');
  await opened.close();
  const initLegacy={...initOptions,storagePrefix:'d33-init-legacy'};
  const oldVault=createVault({...initLegacy});
  await oldVault.create(pw,{schema:1,text:'Legacy orchestrated'});
  await oldVault.setDeviceSettings({keep:'synthetic'});
  const deviceId=oldVault.getDeviceId(),legacyRaw=localStorage.getItem(initLegacy.storagePrefix+':vault');
  await oldVault.dispose();
  await rejects(initializeIndexedVault({...initLegacy,mode:'migrate',password:'wrong'}),'WrongPasswordError');
  check(localStorage.getItem(initLegacy.storagePrefix+':vault')===legacyRaw,'wrong password changed legacy');
  const interruption=new AbortController();
  const interrupted={getItem:k=>localStorage.getItem(k),setItem:(k,v)=>{localStorage.setItem(k,v);interruption.abort();}};
  await rejects(initializeIndexedVault({...initLegacy,mode:'migrate',storage:interrupted,signal:interruption.signal}),'IndexedVaultStorageError','ABORTED');
  await rejects(initializeIndexedVault({...initLegacy,mode:'resume',password:'wrong'}),'WrongPasswordError');
  await rejects(initializeIndexedVault({...initLegacy,mode:'migrate'}),'IndexedVaultStorageError','MIGRATION_STAGE');
  const promoted=await initializeIndexedVault({...initLegacy,mode:'resume'});
  const migrated=await openIndexedVaultSession(initLegacy);
  check(migrated.getData().text==='Legacy orchestrated'&&(await migrated.getDeviceSettings()).keep==='synthetic','legacy migration lost content');
  check(migrated.getStorageStatus().durableRevision===promoted.revision,'migration revision mismatch');
  const migratedBackend=await openIndexedVaultStorage({storagePrefix:initLegacy.storagePrefix});
  try{const saved=await migratedBackend.read();check(saved.snapshot.envelope===legacyRaw&&saved.snapshot.deviceId===deviceId,'migration changed original envelope or actor');}finally{migratedBackend.close();}
  await migrated.close();
  }
  {
    // Startup offers must bind explicit UI actions to the observed generation.
    const opts={storagePrefix:'d33-startup-offer',kdfIterations:100000,validatePayload:appOptions.validatePayload};
    const startup=createIndexedVaultStartup(opts),otherStartup=createIndexedVaultStartup(opts);
    const empty=await startup.inspect(),foreign=await otherStartup.inspect();
    check(Object.isFrozen(empty)&&Object.isFrozen(empty.actions)&&empty.state==='empty'&&empty.actions.join(',')==='create,pair','empty startup offer mismatch');
    await rejects(startup.execute(foreign,'create',{password:pw,initialData:{schema:1,text:'Foreign'}}),'StorageRevisionConflictError');
    const invalid=await startup.inspect();
    await rejects(startup.execute(invalid,'open',{password:pw}),'IndexedVaultStorageError','MIGRATION_STAGE');
    await rejects(startup.execute(invalid,'create',{password:pw,initialData:{schema:1,text:'Reused'}}),'StorageRevisionConflictError');
    const beforeCreate=await startup.inspect(),createOffer=await otherStartup.inspect();
    const create=otherStartup.execute(createOffer,'create',{password:pw,initialData:{schema:1,text:'New generation'}});
    await rejects(otherStartup.inspect(),'IndexedVaultStorageError','BUSY');
    await create;
    await rejects(startup.execute(beforeCreate,'create',{password:pw,initialData:{schema:1,text:'Stale overwrite'}}),'StorageRevisionConflictError');
    const beforeOpen=await startup.inspect();
    check(beforeOpen.state==='active'&&beforeOpen.actions.join(',')==='open','active startup offer mismatch');
    const writer=await openIndexedVaultSession({...opts,password:pw});
    await writer.commitDataUpdate(writer.beginDataUpdate(),{schema:1,text:'Changed revision'});await writer.close();
    await rejects(startup.execute(beforeOpen,'open',{password:pw}),'StorageRevisionConflictError');
    const current=await startup.inspect();const session=await startup.execute(current,'open',{password:pw});
    check(session.getData().text==='Changed revision','startup opened wrong generation');
    await rejects(otherStartup.inspect(),'SessionLockBusyError');
    await session.close();
    const cancelled=await startup.inspect();startup.invalidate();
    await rejects(startup.execute(cancelled,'open',{password:pw}),'StorageRevisionConflictError');
    // Invalidation while inspection awaits its storage boundary may not reissue an offer.
    let inspecting,interrupt=true;
    const interruptedStorage={getItem(key){if(interrupt){interrupt=false;inspecting.invalidate();}return localStorage.getItem(key);}};
    inspecting=createIndexedVaultStartup({...opts,storagePrefix:'d33-startup-inspect-abort',storage:interruptedStorage});
    await rejects(inspecting.inspect(),'IndexedVaultStorageError','ABORTED');
    const afterAbort=await inspecting.inspect();check(afterAbort.state==='empty','inspection did not recover explicitly');
    const abortedInspection=new AbortController();abortedInspection.abort();
    await rejects(inspecting.inspect({signal:abortedInspection.signal}),'IndexedVaultStorageError','ABORTED');
    await rejects(inspecting.execute(afterAbort,'create',{password:pw,initialData:{schema:1,text:'Retired inspection'}}),'StorageRevisionConflictError');
    const legacyOpts={...opts,storagePrefix:'d33-startup-legacy'};
    const legacy=createVault(legacyOpts);await legacy.create(pw,{schema:1,text:'Original legacy'});await legacy.dispose();
    const legacyStartup=createIndexedVaultStartup(legacyOpts),legacyOffer=await legacyStartup.inspect();
    check(legacyOffer.state==='legacy'&&legacyOffer.actions.join(',')==='migrate','legacy startup offer mismatch');
    const original=localStorage.getItem(legacyOpts.storagePrefix+':vault');
    await rejects(legacyStartup.execute(legacyOffer,'migrate',{password:'wrong'}),'WrongPasswordError');
    check(localStorage.getItem(legacyOpts.storagePrefix+':vault')===original,'wrong password modified source');
    const retry=await legacyStartup.inspect();await legacyStartup.execute(retry,'migrate',{password:pw});
    const migrated=await legacyStartup.execute(await legacyStartup.inspect(),'open',{password:pw});
    check(migrated.getData().text==='Original legacy','startup migration lost history');await migrated.close();
  }
  {
    // Real D33 session, no app code receives session or owner controls.
    const opts={storagePrefix:'d33-app-context',kdfIterations:100000,validatePayload:appOptions.validatePayload};
    await initializeIndexedVault({...opts,mode:'create',password:pw,initialData:{schema:1,text:'Initial'}});
    const session=await openIndexedVaultSession({...opts,password:pw});
    let visible=true;
    const owner=createIndexedVaultAppContext({session,canAccess:()=>visible}),ctx=owner.ctx;
    await rejects(Promise.resolve().then(()=>ctx.data),'IndexedVaultStorageError','SESSION_REQUIRED');
    check(ctx.getExternalRequestSignal().aborted,'inactive context exposed request signal');
    owner.activate();
    check(Object.isFrozen(ctx)&&!Object.hasOwn(ctx,'session')&&!Object.hasOwn(ctx,'activate'),'app context leaks owner capability');
    const beforeRetry=ctx.getStorageStatus().durableRevision;
    const nativeRetryPut=IDBObjectStore.prototype.put;let healthyRetryWrites=0;
    try{
      IDBObjectStore.prototype.put=function(...args){healthyRetryWrites++;return nativeRetryPut.apply(this,args);};
      const confirmed=await ctx.retryStorage();
      check(confirmed.durableRevision===beforeRetry&&healthyRetryWrites===0,'healthy retry did not confirm exact revision without write');
    }finally{IDBObjectStore.prototype.put=nativeRetryPut;}
    const before=ctx.data;before.text='Caller tampered';
    check(ctx.data.text==='Initial','context getter aliases private data');
    const first=ctx.update(d=>{d.text+=' / A';}),second=ctx.update(d=>{d.text+=' / B';});
    const queuedRetry=ctx.retryStorage();
    await Promise.all([first,second]);
    const afterQueuedRetry=await queuedRetry;
    check(ctx.data.text==='Initial / A / B'&&afterQueuedRetry.durableRevision===ctx.getStorageStatus().durableRevision,'queued retry did not confirm latest durable write');
    await ctx.setDeviceSettings({autoLockMinutes:5});
    await ctx.updateAppDeviceSettings(()=>({region:'NL'}));
    await Promise.all([ctx.updateAppDeviceSettings(d=>({...d,enabled:true})),ctx.updateAppDeviceSettings(d=>({...d,region:'BE'}))]);
    await ctx.setDeviceSettings({autoLockMinutes:10,__pwaAppSettingsV1:{region:'forged'}});
    check((await ctx.getAppDeviceSettings()).region==='BE'&&(await ctx.getAppDeviceSettings()).enabled===true,'reserved settings overwritten');
    await rejects(ctx.updateAppDeviceSettings(async()=>({region:'async'})),'Error');
    const status=ctx.getStorageStatus();
    let release,entered,invocations=0;
    const ready=new Promise(r=>entered=r),wait=new Promise(r=>release=r);
    const stale=ctx.update(async d=>{invocations++;entered();await wait;d.text='Stale update';});
    await ready;
    await session.commitDataUpdate(session.beginDataUpdate(),{schema:1,text:'Concurrent durable update'});
    release();await rejects(stale,'StaleDataUpdateError');
    check(invocations===1&&ctx.data.text==='Concurrent durable update'&&ctx.getStorageStatus().durableRevision!==status.durableRevision,'stale mutator retried or overwrote data');
    let unlock,started;
    const waiting=new Promise(r=>unlock=r),begun=new Promise(r=>started=r);
    const signal=ctx.getExternalRequestSignal();
    const cancelled=ctx.update(async d=>{started();await waiting;d.text='Cancelled update';});
    await begun;
    const queued=ctx.update(d=>{d.text='Queued stale update';});
    const revokedRetry=ctx.retryStorage();
    visible=false;owner.suspend();check(signal.aborted&&ctx.getExternalRequestSignal().aborted,'privacy did not revoke signal');
    unlock();await rejects(cancelled,'IndexedVaultStorageError','SESSION_REQUIRED');await rejects(queued,'IndexedVaultStorageError','SESSION_REQUIRED');
    await rejects(revokedRetry,'IndexedVaultStorageError','SESSION_REQUIRED');
    await rejects(ctx.retryStorage(),'IndexedVaultStorageError','SESSION_REQUIRED');
    await owner.drain();
    visible=true;await session.flush();owner.activate();
    check(ctx.data.text==='Concurrent durable update'&&ctx.getExternalRequestSignal()!==signal,'resume reused stale epoch or installed cancelled mutation');
    await ctx.update(d=>{d.text+=' / resumed';});await ctx.flush();
    owner.retire();await owner.drain();
    await rejects(ctx.update(d=>{d.text='Retired';}),'IndexedVaultStorageError','SESSION_REQUIRED');
    await rejects(ctx.retryStorage(),'IndexedVaultStorageError','SESSION_REQUIRED');
    await rejects(Promise.resolve().then(()=>owner.activate()),'IndexedVaultStorageError','SESSION_REQUIRED');
    await session.close();
    const reopened=await openIndexedVaultSession({...opts,password:pw});
    check(reopened.getData().text==='Concurrent durable update / resumed'&&(await reopened.getDeviceSettings()).__pwaAppSettingsV1.region==='BE','reopen lost context data/settings');
    await reopened.close();
  }
  {
    // Real DOM, actual D33 lifecycle/IDB/Web Lock, no production entry or app.
    const options={storagePrefix:'d33-dom-host',kdfIterations:100000,validatePayload:appOptions.validatePayload};
    const startup=createIndexedVaultStartup(options);
    const hostRoot=document.createElement('main');document.body.append(hostRoot);
    const {createNav}=await import('/js/core/nav.js');
    const screens=[{id:'overview',label:'Overzicht'},{id:'library',label:'Bibliotheek'}];
    let initialCalls=0,renderCalls=0,latestContext;const exports=[];
    const host=createIndexedVaultShellHost({root:hostRoot,startup,minPasswordLength:12,navigation:{createNav,screens},
      initialData:()=>{initialCalls++;return {schema:1,text:'Private DOM fixture'};},
      render(root,ctx){renderCalls++;latestContext=ctx;root.textContent=ctx.screen+' '+ctx.data.text;},
      saveRecovery:async(name,text)=>{exports.push({name,text});}});
    const waitFor=async(fn)=>{for(let i=0;i<200;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error('DOM host timeout');};
    const choose=action=>hostRoot.querySelector('form[data-action="'+action+'"]');
    const submit=(action,values)=>{
      const form=choose(action);check(!!form,'expected action missing: '+action);
      for(const [name,value] of Object.entries(values))form.elements.namedItem(name).value=value;
      form.requestSubmit();
    };
    await host.start();check(!!choose('create')&&!!choose('pair')&&initialCalls===0&&renderCalls===0,'startup side effect');
    submit('create',{password:pw,confirm:'Different password'});
    check(initialCalls===0&&!!choose('create'),'mismatched password created vault');
    submit('create',{password:pw,confirm:pw});
    await waitFor(()=>!!choose('open'));
    check(initialCalls===1&&renderCalls===0&&!hostRoot.textContent.includes('Private DOM fixture'),'create revealed data automatically');
    submit('open',{password:'Synthetic wrong password'});
    await waitFor(()=>hostRoot.textContent.includes('Het wachtwoord is onjuist.'));
    hostRoot.querySelector('button[data-action="inspect"]').click();
    await waitFor(()=>!!choose('open'));
    submit('open',{password:pw});
    await waitFor(()=>hostRoot.querySelector('section[aria-label="Applicatie"]').hidden===false);
    check(renderCalls===1&&hostRoot.textContent.includes('Private DOM fixture'),'authenticated render missing');
    check(latestContext.screen==='overview','initial screen missing');
    latestContext.go('library');
    check(renderCalls===2&&latestContext.screen==='library'&&hostRoot.textContent.includes('library Private DOM fixture'),'navigation did not rerender');
    latestContext.setBadge('library',3);
    check(hostRoot.querySelector('button[data-screen=library] .app-nav-badge').textContent==='3','nav badge missing');
    const nativeConfirm=window.confirm;
    try{
      window.confirm=()=>false;check(latestContext.confirm('Synthetic confirm')===false,'cancel was not a synchronous boolean');
      window.confirm=()=>true;check(latestContext.confirm('Synthetic confirm')===true,'confirmation was not a synchronous boolean');
    }finally{window.confirm=nativeConfirm;}
    latestContext.toast('Synthetic notice');
    check(hostRoot.textContent.includes('Synthetic notice'),'context toast missing');
    const retiredButton=hostRoot.querySelector('button[data-screen=overview]');
    const oldLayout=retiredButton.closest('nav').parentElement;
    const retiredCollapse=oldLayout.querySelector('.app-nav-collapse');
    const priorContext=latestContext,signal=priorContext.getExternalRequestSignal();
    window.dispatchEvent(new Event('pagehide'));
    check(signal.aborted&&!hostRoot.textContent.includes('Private DOM fixture'),'pagehide left plaintext DOM or live signal');
    await rejects(Promise.resolve().then(()=>priorContext.data),'IndexedVaultStorageError','SESSION_REQUIRED');
    window.dispatchEvent(new Event('pageshow'));
    await waitFor(()=>renderCalls===3);
    check(latestContext!==priorContext&&hostRoot.textContent.includes('Private DOM fixture'),'resume reused retired app context');
    await rejects(Promise.resolve().then(()=>priorContext.data),'IndexedVaultStorageError','SESSION_REQUIRED');
    await rejects(Promise.resolve().then(()=>priorContext.go('library')),'IndexedVaultStorageError','SESSION_REQUIRED');
    const collapsed=localStorage.getItem('d33-nav-fixture:nav-collapsed');
    retiredButton.click();
    retiredCollapse.click();
    check(localStorage.getItem('d33-nav-fixture:nav-collapsed')===collapsed,'retired navigation changed preferences');
    check(renderCalls===3&&!oldLayout.isConnected&&!hostRoot.textContent.includes('Synthetic notice'),'retired UI was reused');
    await latestContext.update(d=>{d.text='Durable DOM update';});
    let releaseMutator;
    const heldUpdate=latestContext.update(async d=>{
      await new Promise(resolve=>{releaseMutator=resolve;});
      return d;
    });
    await waitFor(()=>typeof releaseMutator==='function');
    check(await host.prepareUpdate()===false,'update admitted during queued app work');
    releaseMutator();await heldUpdate;
    const put=IDBObjectStore.prototype.put;
    try{
      IDBObjectStore.prototype.put=function(){throw new DOMException('synthetic quota','QuotaExceededError');};
      await rejects(latestContext.update(d=>{d.text='Pending DOM mutation';}),'IndexedVaultStorageError','QUOTA');
    }finally{IDBObjectStore.prototype.put=put;}
    check(!hostRoot.textContent.includes('Private DOM fixture')&&!hostRoot.textContent.includes('Pending DOM mutation'),'failed write left private DOM');
    check(!!hostRoot.querySelector('[data-action=retry-storage]'),'pending retry missing');
    const staleRetry=hostRoot.querySelector('[data-action=retry-storage]');
    const staleExport=hostRoot.querySelector('[data-action=export-vault]');
    await rejects(latestContext.retryStorage(),'IndexedVaultStorageError','SESSION_REQUIRED');
    check(hostRoot.querySelector('[data-action=retry-storage]')===staleRetry,'retired app retry changed trusted recovery offer');
    check(await host.prepareUpdate()===false,'update admitted pending storage');
    await host.lock();
    await rejects(openIndexedVaultSession({...options,password:pw}),'SessionLockBusyError');
    const currentRetry=hostRoot.querySelector('[data-action=retry-storage]');
    check(currentRetry!==staleRetry&&!staleRetry.isConnected&&!staleExport.isConnected,'recovery offer not replaced by lock intent');
    staleRetry.click();staleExport.click();
    check(hostRoot.querySelector('[data-action=retry-storage]')===currentRetry&&exports.length===0,'detached recovery control started an operation');
    hostRoot.querySelector('[data-action=export-vault]').click();await waitFor(()=>exports.length===1);
    await waitFor(()=>hostRoot.textContent.includes('Controleer of je'));
    hostRoot.querySelector('[data-action=export-device]').click();await waitFor(()=>exports.length===2);
    await waitFor(()=>hostRoot.textContent.includes('Controleer of je'));
    check(exports.every(x=>!x.text.includes('Pending DOM mutation')),'plaintext recovery export');
    const recoveryVault=createVault({...options,storagePrefix:'d33-dom-host-recovery',storage:memory()});
    try{await recoveryVault.importEnvelope(JSON.parse(exports[0].text),pw);check(recoveryVault.getData().text==='Pending DOM mutation','recovery omitted unconfirmed mutation');}
    finally{await recoveryVault.dispose();}
    const retry=hostRoot.querySelector('[data-action=retry-storage]');
    const nativePut=IDBObjectStore.prototype.put;let retryWrites=0;
    try{
      IDBObjectStore.prototype.put=function(...args){retryWrites++;return nativePut.apply(this,args);};
      retry.click();retry.click();
      await waitFor(()=>!hostRoot.querySelector('[data-action=retry-storage]'));
      retry.click();
      check(retryWrites===1,'retry did not make exactly one durable write');
    }finally{IDBObjectStore.prototype.put=nativePut;}
    check(!hostRoot.textContent.includes('Pending DOM mutation'),'retry exposed data automatically');
    check(await host.prepareUpdate()===true,'update handoff rejected after durable retry');
    check(!hostRoot.textContent.includes('Private DOM fixture')&&!hostRoot.textContent.includes('Durable DOM update'),'update handoff left plaintext DOM');
    const reopened=await openIndexedVaultSession({...options,password:pw});
    check(reopened.getData().text==='Pending DOM mutation','lock lost durable mutation');await reopened.close();
    await host.start();check(!choose('open')&&await host.prepareUpdate()===false,'update handoff permitted reentry');
    await host.dispose();check(hostRoot.childNodes.length===0,'dispose retained DOM');hostRoot.remove();
  }
  {
    // Genuine IDB session and lifecycle. Advance wall time only for the
    // synchronous resume decision; do not wait real minutes in CI.
    const options={storagePrefix:'d33-idle-host',kdfIterations:100000,validatePayload:appOptions.validatePayload};
    await initializeIndexedVault({...options,mode:'create',password:pw,initialData:{schema:1,text:'Idle private fixture'}});
    const initial=await openIndexedVaultSession({...options,password:pw});
    await initial.updateDeviceSettings(d=>({...d,autoLockMinutes:1,__pwaAppSettingsV1:{retain:true},otherSynthetic:'preserve'}));await initial.close();
    const root=document.createElement('main');document.body.append(root);
    let ctx,rendered=0;
    const host=createIndexedVaultShellHost({root,startup:createIndexedVaultStartup(options),defaultAutoLockMinutes:5,
      initialData:()=>({schema:1,text:'Never recreate'}),render(node,value){ctx=value;rendered++;node.textContent=value.data.text;}});
    const waitFor=async fn=>{for(let i=0;i<240;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error('Idle DOM timeout');};
    const open=async()=>{
      await host.start();const form=root.querySelector('form[data-action=open]');form.elements.password.value=pw;form.requestSubmit();
      await waitFor(()=>root.querySelector('section[aria-label="Applicatie"]').hidden===false);
    };
    await open();const previous=ctx,signal=ctx.getExternalRequestSignal();
    window.dispatchEvent(new Event('pagehide'));
    const realNow=Date.now,then=realNow();
    try{
      Date.now=()=>then+61000;
      window.dispatchEvent(new Event('pageshow'));
      check(signal.aborted&&!root.textContent.includes('Idle private fixture')&&rendered===1,'expired background session revealed');
    }finally{Date.now=realNow;}
    await waitFor(()=>root.textContent.includes('Kluis vergrendeld.'));
    await rejects(Promise.resolve().then(()=>previous.data),'IndexedVaultStorageError','SESSION_REQUIRED');
    await open();
    // Device setting 0 through the actual settings form, not a fallback.
    const policyForm=async()=>{
      root.querySelector('[data-action=device-policy]').click();
      await waitFor(()=>!!root.querySelector('form[data-action=device-policy-settings]'));
      return root.querySelector('form[data-action=device-policy-settings]');
    };
    let policy=await policyForm();check(policy.elements.autoLockMinutes.value==='1','policy did not load durable value');
    policy.elements.autoLockMinutes.value='0';window.dispatchEvent(new Event('pagehide'));
    check(policy.elements.autoLockMinutes.value==='' ,'retired policy form kept value');
    policy.dispatchEvent(new Event('submit',{cancelable:true}));
    window.dispatchEvent(new Event('pageshow'));
    await waitFor(()=>root.querySelector('section[aria-label="Applicatie"]').hidden===false);
    policy=await policyForm();check(policy.elements.autoLockMinutes.value==='1','retired policy offer mutated settings');
    policy.elements.autoLockMinutes.value='0';policy.requestSubmit();
    await waitFor(()=>root.textContent.includes('Apparaatinstellingen opgeslagen.'));
    root.querySelector('[data-action=reveal]').click();await waitFor(()=>root.querySelector('section[aria-label="Applicatie"]').hidden===false);
    const savedPolicy=await ctx.getDeviceSettings();check(savedPolicy.autoLockMinutes===0&&savedPolicy.otherSynthetic==='preserve'&&savedPolicy.__pwaAppSettingsV1.retain,'policy lost unrelated settings');
    const count=rendered;window.dispatchEvent(new Event('pagehide'));
    try{Date.now=()=>then+600000;window.dispatchEvent(new Event('pageshow'));}finally{Date.now=realNow;}
    await waitFor(()=>rendered===count+1);
    check(root.textContent.includes('Idle private fixture'),'disabled idle policy locked');
    // The complete event fires after durable commit but before the host
    // receives the acknowledgement. A stale cached idle policy must not
    // survive hide/show even if the IDB transaction cannot be aborted.
    const realTransaction=IDBDatabase.prototype.transaction;
    let interrupted=0;
    function interruptNextPolicyCommit(){
      IDBDatabase.prototype.transaction=function(stores,mode,...args){
        const tx=realTransaction.call(this,stores,mode,...args);
        if(mode==='readwrite'){
          IDBDatabase.prototype.transaction=realTransaction;
          tx.addEventListener('complete',()=>{
            interrupted++;window.dispatchEvent(new Event('pagehide'));
            window.dispatchEvent(new Event('pageshow'));
            check(!root.textContent.includes('Idle private fixture'),'policy commit race revealed data');
          },{once:true});
        }
        return tx;
      };
    }
    policy=await policyForm();policy.elements.autoLockMinutes.value='5';
    try{interruptNextPolicyCommit();policy.requestSubmit();
      await waitFor(()=>root.textContent.includes('Kluis vergrendeld.'));
    }finally{IDBDatabase.prototype.transaction=realTransaction;}
    check(interrupted===1,'form policy commit interruption missing');
    await open();check((await ctx.getDeviceSettings()).autoLockMinutes===5,'committed form policy lost');
    try{interruptNextPolicyCommit();
      await rejects(ctx.setDeviceSettings({...savedPolicy,autoLockMinutes:0}),'IndexedVaultStorageError','SESSION_REQUIRED');
      await waitFor(()=>root.textContent.includes('Kluis vergrendeld.'));
    }finally{IDBDatabase.prototype.transaction=realTransaction;}
    check(interrupted===2,'app policy commit interruption missing');
    await open();check((await ctx.getDeviceSettings()).autoLockMinutes===0,'committed app policy lost');
    // Re-enable with a short real timer. Synthetic key events may not extend it.
    await ctx.setDeviceSettings({...savedPolicy,autoLockMinutes:0.025});
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'a'}));
    await waitFor(()=>root.textContent.includes('Kluis vergrendeld.'));
    check(!root.textContent.includes('Idle private fixture'),'idle timer left plaintext');
    const reopened=await openIndexedVaultSession({...options,password:pw});
    check(reopened.getData().text==='Idle private fixture'&&(await reopened.getDeviceSettings()).autoLockMinutes===0.025,'idle lost data/settings');
    await reopened.close();await host.dispose();root.remove();
  }
  {
    // Mock only WebAuthn PRF results; real AES wrapping, real IDB and locks.
    const {createBiometric,createUserHandle}=await import('/js/core/biometric-factory.js');
    const storagePrefix='d33-passkey',appName='Synthetic D33 passkey';
    const opts={storagePrefix,appName,kdfIterations:100000,validatePayload:appOptions.validatePayload};
    const keyName=storagePrefix+':biometric',credentialId=new Uint8Array([19,20,21,22]);
    const secret=crypto.getRandomValues(new Uint8Array(32));
    let currentSecret=secret,hook=null,foreign=false;
    const ownHandle=await createUserHandle({storagePrefix});
    const foreignHandle=await createUserHandle({storagePrefix:'d33-other-passkey'});
    const credential=()=>({rawId:credentialId,response:{userHandle:foreign?foreignHandle:ownHandle},
      getClientExtensionResults:()=>({prf:{enabled:true,results:{first:currentSecret}}})});
    const descriptor=Object.getOwnPropertyDescriptor(navigator,'credentials');
    Object.defineProperty(navigator,'credentials',{configurable:true,value:{
      create:async options=>{check(options.publicKey.authenticatorSelection.userVerification==='required','UV not required');hook?.();return credential();},
      get:async options=>{check(options.publicKey.userVerification==='required','UV not required');hook?.();return credential();}
    }});
    try{
      const legacy=createVault(opts);
      await legacy.create(pw,{schema:1,text:'Passkey migration'});
      await legacy.setDeviceSettings({keep:'synthetic passkey setting'});
      const bio=createBiometric({storagePrefix,appName});
      await bio.enroll(legacy.getDataKey());
      const legacyBio=localStorage.getItem(keyName);
      await legacy.dispose();
      await initializeIndexedVault({...opts,password:pw,mode:'migrate'});
      check(localStorage.getItem(keyName)===legacyBio,'migration changed legacy passkey');
      const openWithPasskey=extra=>openIndexedVaultSession({...opts,authentication:'passkey',...extra});
      currentSecret=crypto.getRandomValues(new Uint8Array(32));
      await rejects(openWithPasskey({}),'Error');
      currentSecret=secret;
      const unlocked=await openWithPasskey({});
      check(unlocked.getData().text==='Passkey migration'&&unlocked.isPasskeyEnrolled(),'legacy passkey unlock failed');
      check((await unlocked.getDeviceSettings()).keep==='synthetic passkey setting','passkey lost settings');
      const originalRevision=unlocked.getStorageStatus().durableRevision;
      foreign=true;
      await rejects(unlocked.changePasskey('existing'),'Error');
      foreign=false;
      check(localStorage.getItem(keyName)===legacyBio,'foreign credential replaced registration');
      const cancelled=new AbortController();hook=()=>cancelled.abort();
      await rejects(unlocked.changePasskey('new',{signal:cancelled.signal}),'IndexedVaultStorageError','ABORTED');
      hook=null;
      check(localStorage.getItem(keyName)===legacyBio,'cancelled enrollment changed registration');
      check((await unlocked.changePasskey('existing')).enrolled,'existing credential enrollment failed');
      check(unlocked.getStorageStatus().durableRevision===originalRevision,'credential changed vault revision');
      await unlocked.changePassword(pw,'Synthetic changed passkey password');
      await unlocked.close();
      const reopened=await openWithPasskey({});
      check(reopened.getData().text==='Passkey migration','password change broke passkey');
      check((await reopened.changePasskey('disable')).enrolled===false,'disable failed');
      await reopened.close();
      await rejects(openWithPasskey({}),'Error');
      const fallback=await openIndexedVaultSession({...opts,password:'Synthetic changed passkey password'});
      check(!fallback.isPasskeyEnrolled()&&fallback.getData().text==='Passkey migration','password fallback failed');
      check((await fallback.changePasskey('new')).enrolled,'new enrollment failed');
      await fallback.close();
      const abortOpen=new AbortController();hook=()=>abortOpen.abort();
      await rejects(openWithPasskey({signal:abortOpen.signal}),'IndexedVaultStorageError','ABORTED');
      hook=null;
      const finalPasskey=await openWithPasskey({});
      check(finalPasskey.getData().text==='Passkey migration','cancelled open lost access');
      await finalPasskey.close();
      // Same real encrypted vault through actual security controls.
      const root=document.createElement('main');document.body.append(root);
      let rendered=0,ctx;
      const host=createIndexedVaultShellHost({root,startup:createIndexedVaultStartup(opts),
        initialData:()=>({schema:1,text:'Never recreate'}),
        render(node,current){ctx=current;rendered++;node.textContent=current.data.text;}});
      const waitFor=async fn=>{for(let i=0;i<240;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error('Security DOM timeout');};
      const open=async(password)=>{
        await host.start();
        const form=root.querySelector('form[data-action=open]');form.elements.password.value=password;form.requestSubmit();
        await waitFor(()=>!root.querySelector('section[aria-label="Applicatie"]').hidden);
      };
      const security=async()=>{
        root.querySelector('[data-action=security]').click();
        await waitFor(()=>!!root.querySelector('form[data-action=change-password]'));
        return root.querySelector('form[data-action=change-password]');
      };
      await open('Synthetic changed passkey password');
      let form=await security();
      const fill=(form,current,next,confirm=next)=>{form.elements.current.value=current;form.elements.next.value=next;form.elements.confirm.value=confirm;};
      fill(form,'Synthetic changed passkey password','Synthetic host password','Mismatch');
      form.dispatchEvent(new Event('submit',{cancelable:true}));
      check(form.elements.current.value===''&&form.elements.next.value===''&&root.textContent.includes('minimaal'),'mismatch not refused or passwords retained');
      fill(form,'Wrong synthetic password','Synthetic host password');
      form.requestSubmit();await waitFor(()=>root.textContent.includes('Het wachtwoord is onjuist.'));
      form=await security();
      fill(form,'Synthetic changed passkey password','Synthetic host password');
      window.dispatchEvent(new Event('pagehide'));
      check(form.elements.current.value===''&&form.elements.next.value==='','retired password form retained values');
      form.dispatchEvent(new Event('submit',{cancelable:true}));
      window.dispatchEvent(new Event('pageshow'));await waitFor(()=>!root.querySelector('section[aria-label="Applicatie"]').hidden);
      form=await security();fill(form,'Synthetic changed passkey password','Synthetic host password');
      form.requestSubmit();await waitFor(()=>root.textContent.includes('Wachtwoord lokaal gewijzigd.'));
      check(!root.textContent.includes('Passkey migration'),'password change did not lock');
      await rejects(openIndexedVaultSession({...opts,password:'Synthetic changed passkey password'}),'WrongPasswordError');
      await host.start();root.querySelector('[data-action=passkey]').click();
      await waitFor(()=>!root.querySelector('section[aria-label="Applicatie"]').hidden);
      await security();
      root.querySelector('[data-action=disable-passkey]').click();
      check(!!root.querySelector('form[data-action=change-password]'),'unconfirmed passkey removal');
      root.querySelector('[name=disablePasskey]').checked=true;
      root.querySelector('[data-action=disable-passkey]').click();
      await waitFor(()=>root.textContent.includes('Passkey-ontgrendeling op dit apparaat uitgeschakeld.'));
      await rejects(openWithPasskey({}),'Error');
      await open('Synthetic host password');await security();
      root.querySelector('[data-action=existing-passkey]').click();
      await waitFor(()=>root.textContent.includes('Passkey ingesteld op dit apparaat.'));
      await host.start();root.querySelector('[data-action=passkey]').click();
      await waitFor(()=>!root.querySelector('section[aria-label="Applicatie"]').hidden);
      await security();
      root.querySelector('[name=disablePasskey]').checked=true;root.querySelector('[data-action=disable-passkey]').click();
      await waitFor(()=>root.textContent.includes('Passkey-ontgrendeling op dit apparaat uitgeschakeld.'));
      await open('Synthetic host password');await security();
      // Mock WebAuthn callback causes a privacy transition before publication.
      hook=()=>window.dispatchEvent(new Event('pagehide'));
      try{
        root.querySelector('[data-action=new-passkey]').click();
        await waitFor(()=>root.textContent.includes('Kluis vergrendeld.'));
      }finally{hook=null;window.dispatchEvent(new Event('pageshow'));}
      check(localStorage.getItem(keyName)===null&&!root.textContent.includes('Passkey migration'),'cancelled enrollment published credential or exposed data');
      await open('Synthetic host password');await security();
      root.querySelector('[data-action=new-passkey]').click();
      await waitFor(()=>root.textContent.includes('Passkey ingesteld op dit apparaat.'));
      const afterSecurity=await openWithPasskey({});
      check(afterSecurity.getData().text==='Passkey migration'&&(await afterSecurity.getDeviceSettings()).keep==='synthetic passkey setting','security UI lost data or settings');
      await afterSecurity.close();await host.dispose();root.remove();
      // Real vault and wrapping, mock authenticator only. Legacy automatic
      // preference is honored once per verified foreground admission.
      const autoRoot=document.createElement('main');document.body.append(autoRoot);
      let autoChecks=0,autoGets=0;
      const autoHost=createIndexedVaultShellHost({root:autoRoot,startup:createIndexedVaultStartup(opts),
        initialData:()=>({schema:1,text:'Never recreate'}),
        passkey:{autoUnlock:true,isEnrolled:()=>{autoChecks++;return bio.isEnrolled();}},
        render(node,current){node.textContent=current.data.text;}});
      const autoShown=()=>!autoRoot.querySelector('section[aria-label="Applicatie"]').hidden;
      const autoForm=()=>autoRoot.querySelector('form[data-action=open]');
      const waitStable=()=>new Promise(r=>setTimeout(r,450));
      hook=()=>autoGets++;
      try{
        await waitStable();
        check(autoChecks===0&&autoGets===0&&!autoForm(),'passkey checked before verified host start');
        await autoHost.start();await waitFor(autoShown);
        check(autoGets===1,'first auto passkey attempt missing or repeated');
        await autoHost.lock();await autoHost.start();await waitStable();
        check(autoGets===1&&autoForm()&&!autoShown(),'manual lock triggered auto passkey');
        window.dispatchEvent(new Event('blur'));window.dispatchEvent(new Event('focus'));
        await waitFor(autoForm);await waitStable();
        check(autoGets===1&&!autoShown(),'focus alone triggered auto passkey');
        // Real return schedules an automatic attempt, but entering a
        // password cancels the timer before it can consume the offer.
        window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));
        await waitFor(autoForm);
        autoForm().elements.password.value='Synthetic host password';
        autoForm().elements.password.dispatchEvent(new Event('input',{bubbles:true}));
        await waitStable();
        check(autoGets===1&&autoForm().elements.password.value==='Synthetic host password','manual password entry lost to automatic passkey');
        autoForm().requestSubmit();await waitFor(autoShown);
        await autoHost.lock();
        hook=()=>{autoGets++;throw new DOMException('synthetic cancellation','NotAllowedError');};
        window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));
        await waitFor(()=>autoRoot.textContent.includes('Passkey niet bevestigd.'));
        await waitStable();
        check(autoGets===2&&autoForm()&&autoRoot.querySelector('[data-action=passkey]')&&!autoShown(),'cancelled passkey retried or lost fallback');
        hook=()=>{autoGets++;window.dispatchEvent(new Event('blur'));window.dispatchEvent(new Event('focus'));};
        window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));
        await waitFor(()=>autoGets===3);await waitFor(autoForm);await waitStable();
        check(autoGets===3&&!autoShown()&&autoForm(),'privacy-interrupted passkey exposed data or auto-retried');
        // A second pagehide from the same background epoch, after the
        // interrupted attempt settled, must not re-arm auto authentication.
        hook=()=>{autoGets++;window.dispatchEvent(new Event('pagehide'));};
        window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));
        await waitFor(()=>autoGets===4);await waitStable();
        window.dispatchEvent(new Event('pagehide'));
        hook=()=>autoGets++;
        window.dispatchEvent(new Event('pageshow'));await waitFor(autoForm);await waitStable();
        check(autoGets===4&&!autoShown(),'duplicate background event re-armed interrupted passkey');
        autoRoot.querySelector('[data-action=passkey]').click();await waitFor(autoShown);
        check(autoGets===5&&autoRoot.textContent.includes('Passkey migration'),'explicit passkey fallback failed');
        await autoHost.lock();
      }finally{hook=null;await autoHost.dispose();autoRoot.remove();}

      // Onboarding shares the proven passkey security action, never an
      // independent registration path. Mock advisory support and PRF only.
      const beforeOnboard=await openIndexedVaultSession({...opts,password:'Synthetic host password'});
      await beforeOnboard.changePasskey('disable');await beforeOnboard.close();
      const onboardRoot=document.createElement('main');document.body.append(onboardRoot);
      let supportCalls=0,authenticatorCalls=0,dismissed=false,dismissals=0,releaseSupport;
      hook=()=>authenticatorCalls++;
      const onboardHost=createIndexedVaultShellHost({root:onboardRoot,startup:createIndexedVaultStartup(opts),
        initialData:()=>({schema:1,text:'Never recreate'}),
        passkey:{autoUnlock:false,isEnrolled:()=>bio.isEnrolled(),onboarding:{
          isSupported:()=>{supportCalls++;return supportCalls===1?new Promise(r=>releaseSupport=r):Promise.resolve(true);},
          isDismissed:()=>dismissed,dismiss:()=>{dismissals++;dismissed=true;}
        }},
        render(node,current){node.textContent=current.data.text;}});
      const onboardShown=()=>!onboardRoot.querySelector('section[aria-label="Applicatie"]').hidden;
      const onboardingVisible=()=>{const el=onboardRoot.querySelector('[data-action=passkey-onboarding]');return !!el&&!el.hidden;};
      const onboardOpen=async()=>{
        await onboardHost.start();
        const form=onboardRoot.querySelector('form[data-action=open]');form.elements.password.value='Synthetic host password';form.requestSubmit();
        await waitFor(onboardShown);
      };
      try{
        check(supportCalls===0&&authenticatorCalls===0,'onboarding probed before authentication');
        await onboardOpen();await waitFor(()=>typeof releaseSupport==='function');
        check(!onboardingVisible()&&authenticatorCalls===0,'onboarding authenticated without consent');
        window.dispatchEvent(new Event('pagehide'));releaseSupport(true);await Promise.resolve();
        check(!onboardShown()&&!onboardingVisible(),'late support result revealed retired notice');
        window.dispatchEvent(new Event('pageshow'));await waitFor(onboardingVisible);
        const retiredChoice=onboardRoot.querySelector('[data-action=onboarding-new]');
        window.dispatchEvent(new Event('pagehide'));retiredChoice.click();
        check(authenticatorCalls===0&&!onboardingVisible(),'detached onboarding registered passkey');
        window.dispatchEvent(new Event('pageshow'));await waitFor(onboardingVisible);
        onboardRoot.querySelector('[data-action=onboarding-later]').click();
        check(dismissals===1&&dismissed&&!onboardingVisible()&&authenticatorCalls===0,'dismiss did not persist preference');
        await onboardHost.lock();await onboardOpen();await new Promise(r=>setTimeout(r,100));
        check(!onboardingVisible()&&authenticatorCalls===0,'dismissed offer returned');
        // Explicit settings enrollment remains possible independently of
        // the advisory preference. Use a fresh host to simulate a new
        // document with no previously dismissed offer.
        await onboardHost.lock();
      }finally{await onboardHost.dispose();onboardRoot.remove();}
      dismissed=false;
      const consentRoot=document.createElement('main');document.body.append(consentRoot);
      const consentHost=createIndexedVaultShellHost({root:consentRoot,startup:createIndexedVaultStartup(opts),
        initialData:()=>({schema:1,text:'Never recreate'}),
        passkey:{autoUnlock:false,isEnrolled:()=>bio.isEnrolled(),onboarding:{
          isSupported:async()=>true,isDismissed:()=>dismissed,dismiss:()=>{dismissed=true;}
        }},render(node,current){node.textContent=current.data.text;}});
      try{
        await consentHost.start();const form=consentRoot.querySelector('form[data-action=open]');
        form.elements.password.value='Synthetic host password';form.requestSubmit();
        await waitFor(()=>!!consentRoot.querySelector('[data-action=onboarding-existing]'));
        check(authenticatorCalls===0,'offer started authenticator');
        const confirm=consentRoot.querySelector('[data-action=onboarding-existing]');confirm.click();confirm.click();
        await waitFor(()=>consentRoot.textContent.includes('Passkey ingesteld op dit apparaat.'));
        check(authenticatorCalls===1&&bio.isEnrolled()&&!consentRoot.textContent.includes('Passkey migration'),'onboarding duplicated enrollment or failed to lock');
        await consentHost.start();consentRoot.querySelector('[data-action=passkey]').click();
        await waitFor(()=>!consentRoot.querySelector('section[aria-label="Applicatie"]').hidden);
        await new Promise(r=>setTimeout(r,100));
        check(authenticatorCalls===2&&consentRoot.textContent.includes('Passkey migration')&&
          !consentRoot.querySelector('[data-action=onboarding-existing]'),'enrolled device offered onboarding or lost vault');
        await consentHost.lock();
      }finally{hook=null;await consentHost.dispose();consentRoot.remove();}
    }finally{
      if(descriptor)Object.defineProperty(navigator,'credentials',descriptor);else delete navigator.credentials;
    }
  }
  {
    const {createFullPairingCode,createPairingCode,newPin}=await import('/js/core/pair.js');
    const {pairingLink,pairingUsedKey}=await import('/js/core/pairing-ui.js');
    const prefix='d33-pair-new',opts={storagePrefix:prefix,kdfIterations:100000,validatePayload:appOptions.validatePayload};
    const github={owner:'fixture-only',repo:'never-real',branch:'main',path:'pair.json',token:'synthetic-only'};
    const sourceMemory=memory(),sourceVault=createVault({...opts,storagePrefix:'d33-pair-source',storage:sourceMemory});
    await sourceVault.create(pw,{schema:1,text:'Paired historical content'});
    const remote=sourceVault.getEnvelope(),sourceId=sourceVault.getDeviceId();
    const make=()=>createFullPairingCode({syncConfig:github,dataKey:sourceVault.getDataKey(),context:prefix});
    const code=await make(),expired=await createFullPairingCode({syncConfig:github,dataKey:sourceVault.getDataKey(),context:prefix,now:Date.now()-200000});
    const nativeFetch=globalThis.fetch;
    let gets=0,wrong=false,missing=false;
    const remoteSha='synthetic-pair-sha';
    globalThis.fetch=async(url,opt)=>{
      check(url==='https://api.github.com/repos/fixture-only/never-real/contents/pair.json?ref=main'&&opt.method==='GET','unexpected pair request');
      check(opt.headers.Authorization==='Bearer synthetic-only','wrong synthetic token');gets++;
      if(missing)return new Response('',{status:404});
      const body=wrong?{...remote,payload:{...remote.payload,iv:'bad'}}:remote;
      const bytes=new TextEncoder().encode(JSON.stringify(body));
      return new Response(JSON.stringify({sha:remoteSha,encoding:'base64',content:btoa(String.fromCharCode(...bytes))}),{status:200});
    };
    try{
      await rejects(pairIndexedVault({...opts,input:expired.payload}),'Error');
      check(gets===0,'expired code fetched');
      missing=true;await rejects(pairIndexedVault({...opts,input:code.payload}),'Error');missing=false;
      check(localStorage.getItem(prefix+':vault')===null&&localStorage.getItem(pairingUsedKey(prefix))===null,'missing remote changed storage');
      wrong=true;
      let refused=false;try{await pairIndexedVault({...opts,input:code.payload});}catch{refused=true;}
      wrong=false;check(refused&&localStorage.getItem(prefix+':vault')===null,'invalid remote installed');
      const controller=new AbortController();
      const cutoverStorage={getItem:k=>localStorage.getItem(k),setItem:(k,v)=>{localStorage.setItem(k,v);if(k===prefix+':vault')controller.abort();}};
      await rejects(pairIndexedVault({...opts,input:code.payload,storage:cutoverStorage,signal:controller.signal}),'IndexedVaultStorageError','ABORTED');
      const count=gets;
      await rejects(pairIndexedVault({...opts,input:code.payload,mode:'resume'}),'Error');
      const pairStartup=createIndexedVaultStartup(opts),resumeOffer=await pairStartup.inspect();
      check(resumeOffer.state==='staged-marked'&&resumeOffer.sourceKind==='fresh'&&resumeOffer.actions.includes('pairResume'),'missing explicit staged pairing route');
      const newCode=await make(),done=await pairStartup.execute(resumeOffer,'pairResume',{input:newCode.payload});
      await rejects(pairStartup.execute(resumeOffer,'pairResume',{input:newCode.payload}),'StorageRevisionConflictError');
      check(gets===count&&done.state==='active','resume refetched or failed');
      const paired=await openIndexedVaultSession({...opts,password:pw});
      check(paired.getData().text==='Paired historical content','pair lost payload');
      check((await paired.getDeviceSettings()).github.token==='synthetic-only','pair settings lost');
      const backend=await openIndexedVaultStorage({storagePrefix:prefix});
      try{
        const saved=await backend.read();
        check(saved.revision===done.revision&&JSON.stringify(JSON.parse(saved.snapshot.envelope))===JSON.stringify(remote),'pair envelope changed');
        check(saved.snapshot.deviceId!==sourceId&&JSON.parse(saved.snapshot.sync).sha===remoteSha,'pair metadata mismatch');
        check(!saved.snapshot.device.includes('synthetic-only'),'token plaintext');
      }finally{backend.close();}
      const outgoing=await paired.createPairingCode({appUrl:location.href});
      check(outgoing.code.startsWith('PWA-CORE-PAIR-3:')&&outgoing.link.includes('#pair='),'outgoing code not fragment-bound');
      await paired.close();
      await rejects(pairIndexedVault({...opts,input:(await make()).payload}),'IndexedVaultStorageError','MIGRATION_STAGE');
      const resetSession=await openIndexedVaultSession({...opts,password:pw});
      const previousPath=(await resetSession.getDeviceSettings()).github.path;
      const offer=await resetSession.prepareReset();
      const fetchesBeforeReset=gets;
      const reset=await resetSession.confirmReset(offer.confirmation,{confirmed:true});
      await rejects(pairIndexedVault({...opts,input:newCode.payload}),'Error');
      check(gets===fetchesBeforeReset,'reset or replay attempt touched remote');
      const resetPairOffer=await pairStartup.inspect();check(resetPairOffer.state==='reset-tombstone'&&resetPairOffer.actions.includes('pair'),'new pairing generation not offered');
      const rePair=await pairStartup.execute(resetPairOffer,'pair',{input:(await make()).payload});
      check(rePair.revision!==reset.revision&&gets===fetchesBeforeReset+1,'new generation did not use one explicit pairing GET');
      const afterReset=await openIndexedVaultSession({...opts,password:pw});
      check(afterReset.getData().text==='Paired historical content'&&(await afterReset.getDeviceSettings()).github.path===previousPath,'explicit pairing failed after reset');
      await afterReset.close();
      // Real paired vault through outgoing QR and local-reset controls.
      const root=document.createElement('main');document.body.append(root);
      let savedRecovery=null;
      const host=createIndexedVaultShellHost({root,startup:pairStartup,
        initialData:()=>({schema:1,text:'Never recreate'}),
        sync:{merge:(a,b)=>a,migrate:d=>d,schemaVersion:1,appName:'Synthetic D33 pair'},
        render(node,ctx){node.textContent=ctx.data.text;},
        saveRecovery:async(name,text)=>{savedRecovery={name,text};}});
      const waitFor=async fn=>{for(let i=0;i<240;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error('Pair/reset DOM timeout');};
      await host.start();const unlock=root.querySelector('form[data-action=open]');unlock.elements.password.value=pw;unlock.requestSubmit();
      await waitFor(()=>!root.querySelector('section[aria-label="Applicatie"]').hidden);
      const beforeHost=gets;
      root.querySelector('[data-action=pair-out]').click();
      await waitFor(()=>!!root.querySelector('[name=confirmPairAccess]'));
      root.querySelector('[data-action=create-pair-code]').click();
      check(!root.querySelector('textarea[aria-label="Geheime koppelcode"]'),'pair without consent');
      root.querySelector('[name=confirmPairAccess]').checked=true;
      root.querySelector('[data-action=create-pair-code]').click();
      await waitFor(()=>!!root.querySelector('textarea[aria-label="Geheime koppelcode"]'));
      const field=root.querySelector('textarea[aria-label="Geheime koppelcode"]'),qr=root.querySelector('[data-pair-qr]');
      check(field.value.startsWith('PWA-CORE-PAIR-3:')&&qr?.src.startsWith('data:image/'),'pair code or local QR missing');
      const decoder=await import('/js/core/pair.js');
      const decoded=await decoder.openFullPairingCode({payload:field.value,context:prefix,transport:'text'});
      check(decoded.syncConfig.path===previousPath,'pair DOM code wrong target');
      const staleCopy=root.querySelector('[data-action=copy-pair-code]');
      window.dispatchEvent(new Event('pagehide'));check(field.value===''&&!qr.hasAttribute('src')&&!root.querySelector('[data-pair-qr]'),'pair secret persisted after privacy');
      staleCopy.click();check(gets===beforeHost,'pair display contacted remote');
      window.dispatchEvent(new Event('pageshow'));await waitFor(()=>!root.querySelector('section[aria-label="Applicatie"]').hidden);
      const resetForm=async()=>{
        root.querySelector('[data-action=reset]').click();
        await waitFor(()=>!!root.querySelector('[data-action=confirm-reset]'));
      };
      await resetForm();
      root.querySelector('[data-action=confirm-reset]').click();
      check(!!root.querySelector('[name=resetWord]'),'reset without consent');
      root.querySelector('[data-action=reset-recovery]').click();
      await waitFor(()=>savedRecovery!==null&&root.textContent.includes('Controleer zelf'));
      check(savedRecovery.name==='kluis-voor-reset.json'&&!savedRecovery.text.includes('Paired historical content'),'reset recovery not encrypted');
      const recovery=createVault({...opts,storagePrefix:'d33-reset-ui-recovery',storage:memory()});
      try{await recovery.importEnvelope(JSON.parse(savedRecovery.text),pw);check(recovery.getData().text==='Paired historical content','reset backup lost contents');}
      finally{await recovery.dispose();}
      root.querySelector('[data-action=cancel-reset]').click();
      check(root.textContent.includes('Reset geannuleerd.'),'reset cancellation absent');
      root.querySelector('[data-action=reveal]').click();await waitFor(()=>!root.querySelector('section[aria-label="Applicatie"]').hidden);
      await resetForm();
      const staleReset=root.querySelector('[data-action=confirm-reset]'),staleWord=root.querySelector('[name=resetWord]');
      root.querySelector('[name=confirmLocalReset]').checked=true;staleWord.value='WISSEN';
      window.dispatchEvent(new Event('pagehide'));check(staleWord.value==='' ,'stale reset text retained');
      staleReset.click();window.dispatchEvent(new Event('pageshow'));
      await waitFor(()=>!root.querySelector('section[aria-label="Applicatie"]').hidden);
      await resetForm();root.querySelector('[name=confirmLocalReset]').checked=true;
      root.querySelector('[name=resetWord]').value='WISSEN';
      root.querySelector('[data-action=confirm-reset]').click();
      await waitFor(()=>root.textContent.includes('Lokale reset bevestigd.'));
      check(gets===beforeHost&&!root.textContent.includes('Paired historical content'),'reset touched remote or exposed plaintext');
      const finalState=await pairStartup.inspect();
      check(finalState.state==='reset-tombstone'&&finalState.actions.includes('create'),'reset UI did not leave explicit tombstone');
      await host.start();check(!!root.querySelector('form[data-action=create]')&&!root.querySelector('form[data-action=open]'),'reset automatically recreated vault');
      await host.dispose();root.remove();
      const v2Prefix='d33-pair-v2',pin=newPin();
      const v2=await createPairingCode({syncConfig:github,pin,context:v2Prefix});
      await rejects(pairIndexedVault({...opts,storagePrefix:v2Prefix,input:v2.payload,pin,password:'wrong'}),'WrongPasswordError');
      check(localStorage.getItem(v2Prefix+':vault')===null,'v2 wrong password installed');
      await pairIndexedVault({...opts,storagePrefix:v2Prefix,input:v2.payload,pin,password:pw});
      const legacyPair=await openIndexedVaultSession({...opts,storagePrefix:v2Prefix,password:pw});
      check(legacyPair.getData().text==='Paired historical content','v2 import lost payload');await legacyPair.close();
      const linkPrefix='d33-pair-url',linkOptions={...opts,storagePrefix:linkPrefix};
      const incoming=await createFullPairingCode({syncConfig:github,dataKey:sourceVault.getDataKey(),context:linkPrefix});
      const linkRoot=document.createElement('main');document.body.append(linkRoot);
      const linkHost=createIndexedVaultShellHost({root:linkRoot,startup:createIndexedVaultStartup(linkOptions),
        initialData:()=>({schema:1,text:'Never recreate'}),render(node,ctx){node.textContent=ctx.data.text;}});
      const originalUrl=location.href;
      try{
        const beforeLink=gets,link=pairingLink(incoming.payload,originalUrl);
        const pairForm=()=>linkRoot.querySelector('form[data-action=pair]');
        history.replaceState(null,'','/?retain=1&pair='+encodeURIComponent(incoming.payload));
        await linkHost.start();
        check(location.search==='?retain=1'&&pairForm().elements.input.value===''&&linkRoot.textContent.includes('geen geldige koppelcode'),
          'V3 query credential was not rejected and removed');
        history.replaceState(null,'',link);
        window.dispatchEvent(new Event('hashchange'));
        await waitFor(()=>pairForm()?.elements.input.value===incoming.payload);
        check(!location.hash&&gets===beforeLink&&localStorage.getItem(linkPrefix+':vault')===null,'link was retained or paired automatically');
        const staleField=pairForm().elements.input;
        window.dispatchEvent(new Event('pagehide'));
        check(staleField.value===''&&!pairForm(),'privacy retained staged link credential');
        window.dispatchEvent(new Event('pageshow'));
        history.replaceState(null,'',link);
        await linkHost.start();
        pairForm().requestSubmit();
        await waitFor(()=>linkRoot.querySelector('form[data-action=open]'));
        check(gets===beforeLink+1,'explicit link pairing did not fetch exactly once');
        history.replaceState(null,'',link);
        await linkHost.start();
        check(!location.hash&&!pairForm()&&gets===beforeLink+1,'pair link could replace an existing vault');
      }finally{
        history.replaceState(null,'',originalUrl);
        await linkHost.dispose();linkRoot.remove();
      }
    }finally{globalThis.fetch=nativeFetch;await sourceVault.dispose();}
  }
  // Restore confirmation through the DOM with real IndexedDB and crypto.
  {
    const storagePrefix='d33-restore-preview-ui',oldText='Original synthetic history',incomingText='Imported synthetic history';
    const validatePayload=d=>d?.schema===1&&typeof d.text==='string';
    const options={storagePrefix,kdfIterations:100000,validatePayload,restoreMode:'merge',
      reconcilePayload:(current,incoming)=>({...current,text:current.text+' + '+incoming.text}),
      summarizeRestore:(current,incoming,candidate)=>[{label:'<b>Aantal tekens</b>',value:candidate.text.length}]};
    const startup=createIndexedVaultStartup(options);
    await startup.execute(await startup.inspect(),'create',{password:pw,initialData:{schema:1,text:oldText}});
    const backup=createVault({storagePrefix:'d33-restore-ui-backup',storage:memory(),kdfIterations:100000,validatePayload});
    const backupPassword='Synthetic restore backup password';
    await backup.create(backupPassword,{schema:1,text:incomingText});
    const backupJson=JSON.stringify(backup.getEnvelope());
    await backup.dispose();
    const root=document.createElement('main');document.body.append(root);
    let activeContext;
    const host=createIndexedVaultShellHost({root,startup,restorePreview:true,initialData:()=>({schema:1,text:''}),
      render(node,ctx){activeContext=ctx;node.textContent=ctx.data.text;}});
    const backend=await openIndexedVaultStorage({storagePrefix});
    const click=action=>root.querySelector('[data-action='+action+']').click();
    const waitFor=async fn=>{for(let i=0;i<240;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error('Restore preview DOM timeout: '+root.textContent);};
    const exposed=()=>!root.querySelector('section[aria-label="Applicatie"]').hidden;
    try{
      await host.start();
      const unlock=root.querySelector('form[data-action=open]');
      unlock.elements.password.value=pw;unlock.requestSubmit();
      await waitFor(exposed);
      const before=await backend.read();
      const prepare=async(password=pw,fromApp=false)=>{
        if(fromApp){activeContext.openSettings('backup');click('backup-restore');}
        else click('restore-preview');
        const form=root.querySelector('form[data-action=prepare-restore-preview]'),files=new DataTransfer();
        files.items.add(new File([backupJson],'encrypted-backup.json',{type:'application/json'}));
        form.elements.restoreFile.files=files.files;
        form.elements.restorePassword.value=password;
        form.requestSubmit();
        check(form.elements.restorePassword.value===''&&form.elements.restoreFile.files.length===0,'restore form retained file or password');
      };
      await prepare(pw,true);
      await waitFor(()=>root.textContent.includes('Het wachtwoord is onjuist.'));
      check((await backend.read()).revision===before.revision,'bad backup password wrote a revision');
      const confirmButton=()=>root.querySelector('[data-action=confirm-restore-preview]');
      await prepare(backupPassword);
      await waitFor(confirmButton);
      check(!exposed()&&root.querySelector('dt').textContent==='<b>Aantal tekens</b>'&&!root.querySelector('dt b'),'private content or unsafe summary markup');
      check(JSON.stringify(await backend.read())===JSON.stringify(before),'preview modified durable record');
      const cancelled=confirmButton();
      click('cancel-restore-preview');cancelled.click();
      check(JSON.stringify(await backend.read())===JSON.stringify(before),'cancellation or stale click modified record');
      await prepare(backupPassword);
      await waitFor(confirmButton);
      const stale=confirmButton();
      window.dispatchEvent(new Event('pagehide'));
      check(!confirmButton()&&!root.querySelector('dl'),'privacy retained restore preview');
      stale.click();window.dispatchEvent(new Event('pageshow'));
      check(JSON.stringify(await backend.read())===JSON.stringify(before),'privacy-retired preview committed');
      await waitFor(exposed);
      await prepare(backupPassword);
      await waitFor(confirmButton);
      const confirmed=confirmButton();
      const originalPut=IDBObjectStore.prototype.put;
      try{
        IDBObjectStore.prototype.put=function(){throw new DOMException('synthetic quota','QuotaExceededError');};
        confirmed.click();confirmed.click();
        await waitFor(()=>root.querySelector('[data-action=retry-storage]'));
      }finally{IDBObjectStore.prototype.put=originalPut;}
      check(!exposed()&&!root.textContent.includes('Back-up lokaal samengevoegd.'),'unconfirmed restore acknowledged or exposed');
      check(JSON.stringify(await backend.read())===JSON.stringify(before),'quota failure modified durable record');
      confirmed.click();
      check(JSON.stringify(await backend.read())===JSON.stringify(before),'restore confirmation could be replayed');
      click('retry-storage');
      await waitFor(()=>root.textContent.includes('Opslag bevestigd.'));
      const after=await backend.read();
      check(after.revision!==before.revision&&JSON.parse(after.snapshot.sync).dirty,'confirmed restore not durable and dirty');
      click('reveal');await waitFor(exposed);
      check(exposed()&&root.textContent.includes(oldText+' + '+incomingText),'confirmed historical union missing');
      await prepare(backupPassword);
      await waitFor(confirmButton);
      confirmButton().click();
      await waitFor(()=>root.textContent.includes('Back-up lokaal samengevoegd.'));
      const merged=oldText+' + '+incomingText+' + '+incomingText;
      check(exposed()&&root.textContent.includes(merged),'confirmed restore did not acknowledge the durable union');
      await host.dispose();
      const reopened=await openIndexedVaultSession({...options,password:pw});
      try{check(reopened.getData().text===merged,'restore repeated or lost on reopen');}
      finally{await reopened.close();}
    }finally{backend.close();root.remove();}
  }
  // Explicit app-owned settings pages in the private root. Central
  // shortcuts never duplicate credential-bearing forms into app DOM.
  {
    const prefix='d33-app-settings-ui',privateText='Synthetic private settings scope';
    const options={storagePrefix:prefix,kdfIterations:100000,validatePayload:d=>d?.schema===1&&typeof d.text==='string'};
    await initializeIndexedVault({...options,mode:'create',password:pw,initialData:{schema:1,text:privateText}});
    const root=document.createElement('main');document.body.append(root);
    const {createNav}=await import('/js/core/nav.js');
    let ctx,settingsCalls=0,appCalls=0,previewPending=false,updateChecks=0,releaseCheck;
    const opened=[];
    const onSettingsOpen=event=>{opened.push(event.detail.section);previewPending=false;};
    document.addEventListener('settings:open',onSettingsOpen);
    const host=createIndexedVaultShellHost({root,startup:createIndexedVaultStartup(options),
      initialData:()=>({schema:1,text:''}),navigation:{createNav,screens:[{id:'overview',label:'Overzicht'},{id:'other',label:'Ander scherm'}]},
      about:{name:'Synthetic D33',version:'0.0.1',checkUpdate:()=>{updateChecks++;return new Promise(r=>releaseCheck=r);}},
      settings:{pages:[{id:'preferences',label:'Voorkeuren'}],panel:true,render(page,node,current){
        settingsCalls++;check(page==='preferences'&&current===ctx&&!previewPending,'wrong settings page, context or stale preview');
        node.textContent='Synthetic settings: '+current.data.text;
        current.showShellSettings('security');
      }},
      render(node,current){
        ctx=current;appCalls++;
        let label=node.querySelector('[data-durable-text]'),focus=node.querySelector('[data-durable-focus]');
        if(!label||!focus){
          label=document.createElement('span');label.dataset.durableText='';
          focus=document.createElement('input');focus.dataset.durableFocus='';focus.dataset.uuid='10000000-0000-4000-8000-000000000001';
          node.replaceChildren(label,focus);
        }
        label.textContent=current.screen+' '+current.data.text+(current.data.renderTick?' / '+current.data.renderTick:'');
      }});
    const click=action=>root.querySelector('[data-action='+action+']').click();
    const waitFor=async(fn,stage)=>{for(let i=0;i<240;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error('Settings DOM timeout: '+stage);};
    const exposed=()=>!root.querySelector('section[aria-label="Applicatie"]').hidden;
    const panel=()=>root.querySelector('[data-action=shell-settings-panel]');
    try{
      await host.start();const form=root.querySelector('form[data-action=open]');form.elements.password.value=pw;form.requestSubmit();await waitFor(exposed,'unlock');
      check(panel().hidden&&ctx.screen==='overview','initial settings state');
      // One durable write and one immediate render, even offline and without
      // sync configuration. The app owns stable keyed DOM and focus.
      const focus=root.querySelector('[data-durable-focus]');focus.focus();
      const beforeRender=appCalls,beforeRevision=ctx.getStorageStatus().durableRevision;
      const onlineDescriptor=Object.getOwnPropertyDescriptor(navigator,'onLine'),originalPut=IDBObjectStore.prototype.put;
      let writes=0,mutations=0;
      try{
        Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
        IDBObjectStore.prototype.put=function(...args){writes++;return originalPut.apply(this,args);};
        await ctx.update(d=>{mutations++;d.renderTick=1;});
      }finally{
        IDBObjectStore.prototype.put=originalPut;
        if(onlineDescriptor)Object.defineProperty(navigator,'onLine',onlineDescriptor);else delete navigator.onLine;
      }
      check(writes===1&&mutations===1&&appCalls===beforeRender+1&&ctx.getStorageStatus().durableRevision!==beforeRevision,'confirmed update was not rendered exactly once');
      check(root.querySelector('[data-durable-text]').textContent.endsWith(' / 1')&&root.querySelector('[data-durable-focus]')===focus&&document.activeElement===focus&&focus.dataset.uuid==='10000000-0000-4000-8000-000000000001','durable update lost visible value, focus or stable identity');
      ctx.showShellSettings('all');
      check(!panel().hidden&&panel().querySelectorAll('button').length===5,'all central settings groups missing');
      const staleGroup=panel().querySelector('[data-action=shell-group-backup]');
      ctx.showShellSettings('security');staleGroup.click();
      check(exposed()&&!panel().querySelector('[data-action=shell-group-backup]')&&panel().querySelectorAll('button').length===1,'retired panel action or wrong group');
      ctx.showShellSettings(null);check(panel().hidden&&panel().childNodes.length===0,'panel did not close');
      previewPending=true;
      root.querySelector('[data-screen=settings]').click();
      check(!previewPending&&opened.length===1&&opened[0]===undefined,'normal settings did not invalidate preview');
      check(root.querySelector('button[data-screen=settings]').getAttribute('aria-current')==='page','settings navigation not selected');
      check(!root.textContent.includes(privateText),'settings menu left app payload');
      previewPending=true;
      click('settings-page-preferences');check(!previewPending&&opened.at(-1)==='preferences'&&settingsCalls===1&&root.textContent.includes('Synthetic settings: '+privateText)&&!panel().hidden,'app settings not rendered after preview invalidation');
      const previousBack=root.querySelector('[data-action=settings-back]');
      await ctx.updateAppDeviceSettings(d=>({...d,synthetic:true}));
      check((await ctx.getAppDeviceSettings()).synthetic===true,'settings write not confirmed');
      click('settings-back');check(root.querySelector('[data-action=settings-page-preferences]')&&panel().hidden,'settings back did not return to menu');
      previousBack.click();check(root.querySelector('[data-action=settings-page-preferences]'),'stale back changed page');
      click('settings-back');check(ctx.screen==='overview'&&root.textContent.includes('overview '+privateText),'settings back did not restore app');
      ctx.openSettings('preferences');
      ctx.go('other');check(ctx.screen==='other'&&root.textContent.includes('other '+privateText)&&panel().hidden,'navigation did not leave settings');
      previewPending=true;ctx.openSettings('about');
      check(!previewPending&&opened.at(-1)==='about'&&root.textContent.includes('Synthetic D33 · versie 0.0.1')&&!root.textContent.includes(privateText),'about page or lifecycle missing');
      const oldCheck=root.querySelector('[data-action=check-update]');
      oldCheck.click();oldCheck.click();
      check(updateChecks===1&&oldCheck.disabled,'duplicate update discovery admitted');
      ctx.go('other');oldCheck.click();releaseCheck('available');
      await Promise.resolve();await Promise.resolve();
      check(updateChecks===1&&!root.textContent.includes('Nieuwe versie gevonden')&&root.textContent.includes('other '+privateText),'late update discovery changed new view');
      ctx.openSettings('about');click('check-update');releaseCheck('none');
      await waitFor(()=>root.textContent.includes('Geen nieuwe versie gevonden.'),'about update check');
      ctx.openSettings('preferences');const retired=ctx,signal=ctx.getExternalRequestSignal();
      const staleSecurity=panel().querySelector('[data-action=shell-group-security]');
      window.dispatchEvent(new Event('pagehide'));
      check(signal.aborted&&!root.textContent.includes(privateText)&&!panel(),'settings survived privacy boundary');
      staleSecurity.click();check(!root.querySelector('form[data-action=change-password]'),'retired panel opened security');
      await rejects(Promise.resolve().then(()=>retired.showShellSettings('all')),'IndexedVaultStorageError','SESSION_REQUIRED');
      window.dispatchEvent(new Event('pageshow'));await waitFor(exposed,'resume');
      check(ctx!==retired&&panel().hidden&&(await ctx.getAppDeviceSettings()).synthetic===true,'settings resume reused old capability or lost durable settings');
      ctx.showShellSettings('backup');previewPending=true;
      click('shell-group-backup');
      check(!previewPending&&opened.at(-1)==='backup'&&!exposed()&&root.querySelector('[data-action=save-backup]'),'central backup did not invalidate preview before controls');
      click('cancel-backup');click('reveal');await waitFor(exposed,'backup cancel/reveal');
      ctx.openSettings('preferences');await host.lock();
      check(!exposed()&&!root.textContent.includes(privateText),'settings survived lock');
      await host.dispose();
    }finally{document.removeEventListener('settings:open',onSettingsOpen);root.remove();}
  }

  // The actual shared base.css selectors and createNav operate on the
  // session-owned shell, with no second live header or hidden old payload.
  {
    const prefix='d33-shared-layout',privateText='Synthetic layout private text';
    const options={storagePrefix:prefix,kdfIterations:100000,validatePayload:d=>d?.schema===1&&typeof d.text==='string'};
    await initializeIndexedVault({...options,mode:'create',password:pw,initialData:{schema:1,text:privateText}});
    const root=document.createElement('div'),css=document.createElement('link');
    css.rel='stylesheet';css.href='/css/base.css';
    const loaded=new Promise((resolve,reject)=>{css.onload=resolve;css.onerror=reject;});document.head.append(css);await loaded;
    document.body.append(root);
    const {createNav}=await import('/js/core/nav.js'),{h}=await import('/js/core/dom.js');
    const header=h('header',{class:'app-header'},h('div',{class:'app-header-inner'},
      h('h1',{class:'app-brand'},h('span',{class:'app-brand-text'},h('span',{class:'app-title'},'Synthetic D33'),h('span',{class:'app-brand-version'},'v0.0.0'))),
      h('p',{class:'app-screen-title',dataset:{screenTitle:''}}),
      h('div',{class:'header-actions'},h('button',{id:'btn-sync',class:'icon-btn sync-btn',type:'button',dataset:{state:'ok'}},h('span',{class:'sync-dot'})),
        h('button',{id:'btn-lock',class:'icon-btn',type:'button','aria-label':'Vergrendelen'},'Lock'))));
    let ctx,host;
    const config={root,startup:createIndexedVaultStartup(options),initialData:()=>({schema:1,text:''}),
      navigation:{createNav,screens:[{id:'overview',label:'Overzicht'},{id:'other',label:'Ander scherm'}]},
      sharedLayout:{header,syncDetails:true,getMutationTimestamp:data=>data.changedAt??null},
      sync:{merge:(a,b)=>a,migrate:d=>d,schemaVersion:1,appName:'Synthetic D33'},
      render(node,current){ctx=current;node.textContent=current.screen+' '+current.data.text;}};
    const waitFor=async(fn,stage)=>{for(let i=0;i<240;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error('Shared layout timeout: '+stage);};
    const app=()=>root.querySelector('#screen-app'),appRoot=()=>root.querySelector('#app-root');
    const shown=()=>!!app()&&!root.querySelector('section[aria-label="Applicatie"]').hidden;
    try{
      // A mounted header is not a trusted detached template. Refuse before
      // replacing the root or attaching any session capability.
      root.append(header);
      await rejects(Promise.resolve().then(()=>createIndexedVaultShellHost(config)),'TypeError');
      check(root.contains(header),'invalid chrome changed source DOM');
      header.remove();host=createIndexedVaultShellHost(config);
      await host.start();const form=root.querySelector('form[data-action=open]');form.elements.password.value=pw;form.requestSubmit();await waitFor(shown,'unlock');
      check(document.querySelectorAll('#screen-app').length===1&&document.querySelectorAll('#app-root').length===1&&
        app().querySelector('.app-header').nextElementSibling.matches('.app-nav')&&appRoot().closest('.app-main')&&
        root.querySelector('section[aria-label="Kluis"]').hidden&&root.querySelector('section[aria-label="Kluis"]').childNodes.length===0,'shared layout or duplicate auth controls');
      check(app().querySelector('[data-screen-title]').textContent==='Overzicht'&&appRoot().textContent.includes(privateText)&&
        app().querySelector('#btn-sync').dataset.state==='off'&&!header.isConnected,'shared header identity or false green sync');
      const oldLock=app().querySelector('#btn-lock'),oldSync=app().querySelector('#btn-sync');
      const originalGet=IDBObjectStore.prototype.get;let reads=0;
      IDBObjectStore.prototype.get=function(...args){reads++;return originalGet.apply(this,args);};
      let oldDialog,oldDetailsAction;
      try{
        oldSync.click();oldSync.click();
        oldDialog=root.querySelector('#dlg-core-sync-details');
        check(oldDialog?.open&&root.querySelectorAll('#dlg-core-sync-details').length===1&&app().dataset.screen==='overview'&&
          oldSync.getAttribute('aria-haspopup')==='dialog'&&oldDialog.textContent.includes('Synchronisatie niet ingesteld')&&
          oldDialog.querySelectorAll('dd').length===2&&[...oldDialog.querySelectorAll('dd')].every(d=>d.textContent==='Onbekend')&&reads===0,
          'sync details did not open a single modal from confirmed metadata without extra IDB reads');
        oldDetailsAction=oldDialog.querySelector('[data-action=sync-details-action]');
      }finally{IDBObjectStore.prototype.get=originalGet;}
      await ctx.update(d=>{d.changedAt=1760000000000;});
      check(oldDialog.querySelectorAll('time').length===1&&oldDialog.querySelector('time').dateTime===new Date(1760000000000).toISOString()&&
        oldDialog.querySelector('dd').textContent==='Onbekend','local mutation timestamp confused with sync confirmation');
      oldDetailsAction.click();
      check(!root.querySelector('#dlg-core-sync-details'),'settings transition retained sync dialog');
      const settings=app().querySelector('section[aria-label="Instellingen"]');
      check(app().dataset.screen==='settings'&&getComputedStyle(appRoot()).display==='none'&&getComputedStyle(settings).display!=='none'&&
        !root.textContent.includes(privateText)&&settings.querySelector('[data-action=settings-sync-now]')&&
        settings.querySelector('[data-action=settings-sync-pair]'),'settings hidden by shared CSS or lost trusted actions');
      const oldAction=settings.querySelector('[data-action=settings-sync-connection]');
      app().querySelector('button[data-screen=other]').click();
      oldAction.click();
      check(shown()&&settings.hidden&&settings.childNodes.length===0&&appRoot().textContent==='other '+privateText,'stale settings action or old DOM retained');
      app().querySelector('#btn-sync').click();
      const retiredDialog=root.querySelector('#dlg-core-sync-details'),retiredAction=retiredDialog.querySelector('[data-action=sync-details-action]');
      const retired=ctx;
      window.dispatchEvent(new Event('pagehide'));
      check(!app()&&!root.textContent.includes(privateText)&&!retiredDialog.open&&!retiredDialog.isConnected,'shared chrome or sync details survived privacy');
      await rejects(Promise.resolve().then(()=>retired.data),'IndexedVaultStorageError','SESSION_REQUIRED');
      window.dispatchEvent(new Event('pageshow'));await waitFor(shown,'resume');
      oldLock.click();oldSync.click();oldDetailsAction.click();retiredAction.click();
      check(shown()&&!root.querySelector('#dlg-core-sync-details')&&ctx!==retired&&app().dataset.screen==='overview','stale header acted on new session');
      app().querySelector('#btn-lock').click();await waitFor(()=>!app()&&root.textContent.includes('Kluis vergrendeld.'),'header lock');
      check(!root.textContent.includes(privateText)&&root.querySelector('section[aria-label="Kluis"]').hidden===false,'header lock retained private DOM');
    }finally{if(host)await host.dispose();root.remove();css.remove();}
  }
  // Regular backup is a durable read, distinct from unconfirmed recovery.
  {
    const storagePrefix='d33-normal-backup-ui',privateText='Synthetic confirmed backup history';
    const options={storagePrefix,kdfIterations:100000,validatePayload:d=>d?.schema===1&&typeof d.text==='string'};
    await initializeIndexedVault({...options,mode:'create',password:pw,initialData:{schema:1,text:privateText}});
    const initial=await openIndexedVaultSession({...options,password:pw});
    await initial.updateDeviceSettings(()=>({autoLockMinutes:0,synthetic:'private settings excluded'}));
    const exact=await initial.readBackup();
    const exportArgs={expectedRevision:exact.revision,confirmed:true};
    await rejects(Promise.resolve().then(()=>initial.readPlainExport({...exportArgs,confirmed:false})),'TypeError');
    await rejects(Promise.resolve().then(()=>initial.readPlainExport({...exportArgs,expectedRevision:'stale'})),'StorageRevisionConflictError');
    const plain=await initial.readPlainExport(exportArgs);
    check(plain.revision===exact.revision&&JSON.parse(plain.text).text===privateText&&!plain.text.includes('private settings excluded'),'plaintext export scope incorrect');
    const aborted=new AbortController();aborted.abort();
    await rejects(initial.readBackup({signal:aborted.signal}),'IndexedVaultStorageError','ABORTED');
    await rejects(initial.readPlainExport({...exportArgs,signal:aborted.signal}),'IndexedVaultStorageError','ABORTED');
    await initial.close();
    await rejects(initial.readBackup(),'IndexedVaultStorageError','SESSION_REQUIRED');
    await rejects(Promise.resolve().then(()=>initial.readPlainExport(exportArgs)),'IndexedVaultStorageError','SESSION_REQUIRED');
    const backend=await openIndexedVaultStorage({storagePrefix});
    const before=await backend.read();
    check(exact.revision===before.revision&&exact.text===before.snapshot.envelope,'backup was not exact durable bytes');
    const root=document.createElement('main');document.body.append(root);
    let ctx;const exports=[];
    const host=createIndexedVaultShellHost({root,startup:createIndexedVaultStartup(options),
      initialData:()=>({schema:1,text:''}),render(node,context){ctx=context;node.textContent=context.data.text;},
      saveBackup:async(name,text)=>{exports.push({name,text});}});
    const click=action=>root.querySelector('[data-action='+action+']').click();
    const waitFor=async(fn,stage='unspecified')=>{for(let i=0;i<240;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error('Backup DOM timeout: '+stage);};
    const exposed=()=>root.querySelector('section[aria-label="Applicatie"]').hidden===false;
    try{
      await host.start();const unlock=root.querySelector('form[data-action=open]');
      unlock.elements.password.value=pw;unlock.requestSubmit();await waitFor(exposed);
      ctx.openSettings('backup');
      check(!exposed()&&!root.textContent.includes(privateText),'backup menu left private DOM');
      check(!root.querySelector('[data-action=backup-restore]'),'restore offered without opt-in');
      const stale=root.querySelector('[data-action=save-backup]');
      click('cancel-backup');stale.click();check(exports.length===0,'cancelled offer exported');
      click('reveal');await waitFor(exposed);
      ctx.openSettings('backup');
      const retired=root.querySelector('[data-action=save-backup]');
      window.dispatchEvent(new Event('pagehide'));
      retired.click();check(exports.length===0,'privacy retired offer exported');
      window.dispatchEvent(new Event('pageshow'));await waitFor(exposed);
      ctx.openSettings('backup');click('save-backup');
      window.dispatchEvent(new Event('pagehide'));
      await new Promise(resolve=>setTimeout(resolve,30));
      check(exports.length===0,'late export crossed privacy boundary');
      window.dispatchEvent(new Event('pageshow'));
      await waitFor(()=>exposed()||!!root.querySelector('[data-action=reveal]'));
      if(!exposed()){click('reveal');await waitFor(exposed,'manual and resume reveal');}
      ctx.openSettings('backup');const accepted=root.querySelector('[data-action=save-backup]');
      accepted.click();accepted.click();
      await waitFor(()=>root.textContent.includes('Controleer zelf of je de versleutelde back-up'));
      check(exports.length===1&&exports[0].name==='kluis-backup.json'&&exports[0].text===exact.text,'duplicate or changed backup');
      check(!exports[0].text.includes(privateText)&&!exports[0].text.includes('private settings excluded'),'plaintext or settings in backup');
      const restored=createVault({...options,storagePrefix:'d33-normal-backup-import',storage:memory()});
      try{await restored.importEnvelope(JSON.parse(exports[0].text),pw);check(restored.getData().text===privateText,'backup not restorable');}
      finally{await restored.dispose();}
      check(JSON.stringify(await backend.read())===JSON.stringify(before),'backup wrote durable state');
      click('reveal');await waitFor(exposed);
      const preparePlain=()=>{ctx.openSettings('backup');click('plain-export');return root.querySelector('[data-action=confirm-plain-export]');};
      const cancelledPlain=preparePlain();cancelledPlain.click();
      check(exports.length===1&&root.textContent.includes('NIET versleuteld'),'plaintext export without confirmation or warning');
      root.querySelector('[name=confirmPlainExport]').checked=true;
      click('cancel-plain-export');cancelledPlain.click();check(exports.length===1,'cancelled plaintext export');
      click('reveal');await waitFor(exposed);
      const stalePlain=preparePlain();root.querySelector('[name=confirmPlainExport]').checked=true;
      window.dispatchEvent(new Event('pagehide'));stalePlain.click();check(exports.length===1,'privacy retired plaintext export');
      window.dispatchEvent(new Event('pageshow'));await waitFor(exposed,'plain privacy resume');
      const acceptedPlain=preparePlain();root.querySelector('[name=confirmPlainExport]').checked=true;
      acceptedPlain.click();window.dispatchEvent(new Event('pagehide'));
      await new Promise(resolve=>setTimeout(resolve,30));check(exports.length===1,'late plaintext export crossed privacy boundary');
      window.dispatchEvent(new Event('pageshow'));await waitFor(()=>exposed()||!!root.querySelector('[data-action=reveal]'));
      if(!exposed()){click('reveal');await waitFor(exposed,'plain late resume');}
      const finalPlain=preparePlain();root.querySelector('[name=confirmPlainExport]').checked=true;
      finalPlain.click();finalPlain.click();
      await waitFor(()=>root.textContent.includes('Controleer zelf of je de onversleutelde export'),'plain export');
      check(exports.length===2&&exports[1].name==='kluis-export-onversleuteld.json'&&exports[1].text===plain.text,'duplicate or incorrect plaintext export');
      check(JSON.stringify(await backend.read())===JSON.stringify(before),'plaintext export wrote durable state');
      click('reveal');await waitFor(exposed);
      const put=IDBObjectStore.prototype.put;
      try{
        IDBObjectStore.prototype.put=function(){throw new DOMException('synthetic quota','QuotaExceededError');};
        await rejects(ctx.update(d=>{d.text='Unconfirmed backup fixture';}),'IndexedVaultStorageError','QUOTA');
      }finally{IDBObjectStore.prototype.put=put;}
      check(!root.querySelector('[data-action=backup-menu]')&&!!root.querySelector('[data-action=export-vault]'),'pending confused regular and recovery backup');
      accepted.click();finalPlain.click();check(exports.length===2,'stale backup or plaintext export could export pending');
      click('retry-storage');await waitFor(()=>root.textContent.includes('Opslag bevestigd.'));
      await host.dispose();
    }finally{backend.close();root.remove();}
  }
  // Merge without D30 is an explicit opt-in; the same session API must
  // refuse both the default replacement mode and preview-enabled bypass.
  {
    const storagePrefix='d33-direct-merge-ui',localText='Synthetic local merge',remoteText='Synthetic incoming merge';
    const validatePayload=d=>d?.schema===1&&typeof d.text==='string';
    const options={storagePrefix,kdfIterations:100000,validatePayload,restoreMode:'merge',
      reconcilePayload:(current,incoming)=>({...current,text:current.text+' + '+incoming.text})};
    await initializeIndexedVault({...options,mode:'create',password:pw,initialData:{schema:1,text:localText}});
    const source=createVault({storagePrefix:'d33-direct-merge-source',storage:memory(),kdfIterations:100000,validatePayload});
    const otherPassword='Synthetic merge source password';
    await source.create(otherPassword,{schema:1,text:remoteText});
    const envelope=source.getEnvelope();await source.dispose();
    const original=await openIndexedVaultSession({...options,password:pw});
    await original.updateDeviceSettings(()=>({autoLockMinutes:0,synthetic:'retain device settings'}));
    const exact=original.getStorageStatus().durableRevision;
    await rejects(original.mergeBackup(envelope,otherPassword,{expectedRevision:'stale'}),'StorageRevisionConflictError');
    await rejects(original.mergeBackup(envelope,'Wrong synthetic password',{expectedRevision:exact}),'WrongPasswordError');
    check(original.getStorageStatus().durableRevision===exact,'wrong password or stale merge wrote');
    await original.close();
    const preview=await openIndexedVaultSession({...options,summarizeRestore:()=>[{label:'Aantal',value:1}],password:pw});
    await rejects(preview.mergeBackup(envelope,otherPassword,{expectedRevision:exact}),'TypeError');await preview.close();
    const replaceSession=await openIndexedVaultSession({storagePrefix,kdfIterations:100000,validatePayload,password:pw});
    await rejects(replaceSession.mergeBackup(envelope,otherPassword,{expectedRevision:exact}),'TypeError');await replaceSession.close();
    const backend=await openIndexedVaultStorage({storagePrefix}),before=await backend.read();
    const root=document.createElement('main');document.body.append(root);
    let ctx;
    const host=createIndexedVaultShellHost({root,startup:createIndexedVaultStartup(options),restoreMerge:true,
      initialData:()=>({schema:1,text:''}),render(node,context){ctx=context;node.textContent=context.data.text;}});
    const click=action=>root.querySelector('[data-action='+action+']').click();
    const waitFor=async(fn,stage)=>{for(let i=0;i<240;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error('Direct merge DOM timeout: '+stage);};
    const exposed=()=>!root.querySelector('section[aria-label="Applicatie"]').hidden;
    const prepare=()=>{
      click('backup-menu');click('backup-restore');
      const form=root.querySelector('form[data-action=merge-backup]'),files=new DataTransfer();
      files.items.add(new File([JSON.stringify(envelope)],'merge.json',{type:'application/json'}));
      form.elements.restoreFile.files=files.files;form.elements.restorePassword.value=otherPassword;
      return form;
    };
    try{
      await host.start();const unlock=root.querySelector('form[data-action=open]');
      unlock.elements.password.value=pw;unlock.requestSubmit();await waitFor(exposed,'unlock');
      const cancelled=prepare();
      cancelled.dispatchEvent(new Event('submit',{cancelable:true}));
      check(JSON.stringify(await backend.read())===JSON.stringify(before),'unconfirmed merge wrote');
      cancelled.elements.confirmMerge.checked=true;
      click('cancel-merge-backup');cancelled.dispatchEvent(new Event('submit',{cancelable:true}));
      check(JSON.stringify(await backend.read())===JSON.stringify(before),'cancelled merge wrote');
      const stale=prepare();stale.elements.confirmMerge.checked=true;
      window.dispatchEvent(new Event('pagehide'));
      stale.dispatchEvent(new Event('submit',{cancelable:true}));
      window.dispatchEvent(new Event('pageshow'));await waitFor(exposed,'privacy resume');
      check(JSON.stringify(await backend.read())===JSON.stringify(before),'privacy-retired merge wrote');
      const accepted=prepare();accepted.elements.confirmMerge.checked=true;
      accepted.requestSubmit();accepted.dispatchEvent(new Event('submit',{cancelable:true}));
      check(accepted.elements.restorePassword.value===''&&accepted.elements.restoreFile.files.length===0,'retained file or password');
      await waitFor(()=>root.textContent.includes('Back-up lokaal samengevoegd.'),'commit');
      check(!exposed(),'merge exposed before conscious reveal');
      const after=await backend.read();
      check(after.revision!==exact&&JSON.parse(after.snapshot.sync).dirty,'merge not durable or dirty');
      check(after.snapshot.device===before.snapshot.device&&after.snapshot.deviceId===before.snapshot.deviceId,'merge changed device settings or identity');
      const a=JSON.parse(after.snapshot.envelope),b=JSON.parse(before.snapshot.envelope);
      check(JSON.stringify(a.wrappedKey)===JSON.stringify(b.wrappedKey)&&JSON.stringify(a.kdf)===JSON.stringify(b.kdf),'merge replaced active key wrapping');
      click('reveal');await waitFor(exposed,'reveal');
      check(ctx.data.text===localText+' + '+remoteText,'merge lost data or repeated');
      await host.dispose();
      await rejects(openIndexedVaultSession({...options,password:otherPassword}),'WrongPasswordError');
      const reopened=await openIndexedVaultSession({...options,password:pw});
      try{check(reopened.getData().text===localText+' + '+remoteText&&(await reopened.getDeviceSettings()).synthetic==='retain device settings','merge changed credentials or lost history');}
      finally{await reopened.close();}
    }finally{backend.close();root.remove();}
  }
  // Replacement staging is separate from the live vault and persists all
  // encrypted fields together. Different-key credentials are retired first.
  {
    const prefix='d33-replace-staged',validatePayload=d=>d?.schema===1&&typeof d.text==='string';
    const options={storagePrefix:prefix,kdfIterations:100000,validatePayload};
    const oldText='Synthetic old replacement',newText='Synthetic new replacement',nextPassword='Synthetic replacement password';
    await initializeIndexedVault({...options,mode:'create',password:pw,initialData:{schema:1,text:oldText}});
    const source=createVault({...options,storagePrefix:'d33-replace-source',storage:memory()});
    await source.create(nextPassword,{schema:1,text:newText});
    const envelope=source.getEnvelope();await source.dispose();
    const owner=await openIndexedVaultSession({...options,password:pw});
    await owner.updateDeviceSettings(()=>({autoLockMinutes:0,synthetic:'retain original settings'}));
    const backend=await openIndexedVaultStorage({storagePrefix:prefix}),before=await backend.read();
    const credentialKey=prefix+':biometric';
    localStorage.setItem(credentialKey,'synthetic-old-key-registration');
    const args={expectedRevision:before.revision,confirmed:true};
    try{
      await rejects(owner.replaceBackup(envelope,nextPassword,{...args,confirmed:false}),'TypeError');
      await rejects(owner.replaceBackup(envelope,nextPassword,{...args,expectedRevision:'stale'}),'StorageRevisionConflictError');
      await rejects(owner.replaceBackup(envelope,'Incorrect password',args),'WrongPasswordError');
      const aborted=new AbortController();aborted.abort();
      await rejects(owner.replaceBackup(envelope,nextPassword,{...args,signal:aborted.signal}),'IndexedVaultStorageError','ABORTED');
      check(JSON.stringify(await backend.read())===JSON.stringify(before)&&localStorage.getItem(credentialKey)==='synthetic-old-key-registration','rejected restore changed durable data or credential');
      const remove=Storage.prototype.removeItem;
      try{
        Storage.prototype.removeItem=function(key){if(key===credentialKey)throw new DOMException('synthetic denied','SecurityError');return remove.call(this,key);};
        await rejects(owner.replaceBackup(envelope,nextPassword,args),'SecurityError');
      }finally{Storage.prototype.removeItem=remove;}
      check(JSON.stringify(await backend.read())===JSON.stringify(before)&&owner.getData().text===oldText,'credential failure changed record');
      const put=IDBObjectStore.prototype.put;
      try{
        IDBObjectStore.prototype.put=function(){throw new DOMException('synthetic quota','QuotaExceededError');};
        await rejects(owner.replaceBackup(envelope,nextPassword,args),'IndexedVaultStorageError','QUOTA');
      }finally{IDBObjectStore.prototype.put=put;}
      check(JSON.stringify(await backend.read())===JSON.stringify(before)&&owner.getData().text===oldText&&!owner.getStorageStatus().pending,'failed staged replacement installed or became pending');
      check(localStorage.getItem(credentialKey)===null,'old key credential retained after attempted replacement');
      check((await owner.getDeviceSettings()).synthetic==='retain original settings','failed replacement lost old settings');
      const result=await owner.replaceBackup(envelope,nextPassword,args);
      check(result.closed&&!result.sameKey&&owner.getStorageStatus().closed,'confirmed replacement did not retire old session');
      await rejects(Promise.resolve().then(()=>owner.getData()),'IndexedVaultStorageError','SESSION_REQUIRED');
      const after=await backend.read();
      check(after.revision===result.durableRevision&&after.revision!==before.revision,'replacement revision not durable');
      check(after.snapshot.deviceId===before.snapshot.deviceId&&after.snapshot.device!==before.snapshot.device,'device identity/settings not retained and reencrypted');
      const meta=JSON.parse(after.snapshot.sync);check(meta.dirty&&meta.force&&meta.keyDirty,'replacement sync intent lost');
      await rejects(openIndexedVaultSession({...options,password:pw}),'WrongPasswordError');
      const reopened=await openIndexedVaultSession({...options,password:nextPassword});
      try{
        check(reopened.getData().text===newText&&(await reopened.getDeviceSettings()).synthetic==='retain original settings','replacement lost data or settings');
        check(!reopened.isPasskeyEnrolled(),'old key credential survived');
        const sameEnvelope=reopened.getEnvelope(),sameBefore=await backend.read();
        localStorage.setItem(credentialKey,'synthetic-same-key-registration');
        const sameResult=await reopened.replaceBackup(sameEnvelope,nextPassword,{expectedRevision:sameBefore.revision,confirmed:true});
        const sameAfter=await backend.read();
        check(sameResult.sameKey&&sameResult.closed&&sameAfter.snapshot.device===sameBefore.snapshot.device,'same-key restore changed settings');
        check(localStorage.getItem(credentialKey)==='synthetic-same-key-registration','same-key restore removed credential');
      }finally{if(!reopened.getStorageStatus().closed)await reopened.close();}
      const final=await openIndexedVaultSession({...options,password:nextPassword});
      try{check(final.getData().text===newText&&(await final.getDeviceSettings()).synthetic==='retain original settings','same-key reopen failed');}
      finally{await final.close();}
    }finally{
      if(!owner.getStorageStatus().closed)await owner.close();
      localStorage.removeItem(credentialKey);backend.close();
    }
  }
  // Explicit replacement UI; no route to this operation for merge-mode
  // hosts, and a successful commit requires new authentication.
  {
    const prefix='d33-replace-ui',validatePayload=d=>d?.schema===1&&typeof d.text==='string';
    const options={storagePrefix:prefix,kdfIterations:100000,validatePayload};
    const oldText='Synthetic UI old replacement',newText='Synthetic UI restored replacement',nextPassword='Synthetic UI replacement password';
    await initializeIndexedVault({...options,mode:'create',password:pw,initialData:{schema:1,text:oldText}});
    const source=createVault({...options,storagePrefix:'d33-replace-ui-source',storage:memory()});
    await source.create(nextPassword,{schema:1,text:newText});
    const envelope=source.getEnvelope();await source.dispose();
    const backend=await openIndexedVaultStorage({storagePrefix:prefix}),before=await backend.read();
    const root=document.createElement('main');document.body.append(root);
    let ctx;const exports=[];
    const host=createIndexedVaultShellHost({root,startup:createIndexedVaultStartup(options),restoreReplace:true,
      initialData:()=>({schema:1,text:''}),render(node,context){ctx=context;node.textContent=context.data.text;},
      saveBackup:async(name,text)=>{exports.push({name,text});}});
    const click=action=>root.querySelector('[data-action='+action+']').click();
    const waitFor=async(fn,stage)=>{for(let i=0;i<240;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error('Replace DOM timeout: '+stage);};
    const exposed=()=>!root.querySelector('section[aria-label="Applicatie"]').hidden;
    const unlock=secret=>{const form=root.querySelector('form[data-action=open]');form.elements.password.value=secret;form.requestSubmit();};
    const prepare=()=>{
      click('backup-menu');check(!root.querySelector('[data-action=backup-restore]'),'replacement host exposed merge');
      click('backup-replace');
      const form=root.querySelector('form[data-action=replace-backup]'),files=new DataTransfer();
      files.items.add(new File([JSON.stringify(envelope)],'replace.json',{type:'application/json'}));
      form.elements.restoreFile.files=files.files;form.elements.restorePassword.value=nextPassword;
      return form;
    };
    const confirm=form=>{form.elements.confirmReplace.checked=true;form.elements.replaceWord.value='VERVANGEN';};
    try{
      await host.start();unlock(pw);await waitFor(exposed,'unlock');
      const cancelled=prepare();
      cancelled.dispatchEvent(new Event('submit',{cancelable:true}));
      check(JSON.stringify(await backend.read())===JSON.stringify(before),'unconfirmed replace wrote');
      click('replace-recovery');await waitFor(()=>root.textContent.includes('Controleer zelf of je de versleutelde herstelkopie'),'backup export');
      check(exports.length===1&&exports[0].text===before.snapshot.envelope,'pre-replace backup mismatch');
      confirm(cancelled);click('cancel-replace-backup');cancelled.dispatchEvent(new Event('submit',{cancelable:true}));
      check(JSON.stringify(await backend.read())===JSON.stringify(before),'cancelled replace wrote');
      const stale=prepare();confirm(stale);
      window.dispatchEvent(new Event('pagehide'));
      stale.dispatchEvent(new Event('submit',{cancelable:true}));
      window.dispatchEvent(new Event('pageshow'));await waitFor(exposed,'privacy resume');
      check(JSON.stringify(await backend.read())===JSON.stringify(before),'privacy-retired replace wrote');
      const accepted=prepare();confirm(accepted);
      const retired=ctx;
      accepted.requestSubmit();accepted.dispatchEvent(new Event('submit',{cancelable:true}));
      check(accepted.elements.restorePassword.value===''&&accepted.elements.restoreFile.files.length===0,'replacement form retained secrets');
      await waitFor(()=>root.textContent.includes('Vervangende kluis lokaal opgeslagen.'),'commit');
      check(!exposed()&&!root.textContent.includes(newText)&&!root.textContent.includes(oldText),'replacement revealed payload automatically');
      await rejects(Promise.resolve().then(()=>retired.data),'IndexedVaultStorageError','SESSION_REQUIRED');
      const after=await backend.read();check(after.revision!==before.revision&&JSON.parse(after.snapshot.sync).dirty,'replacement missing durable sync intent');
      click('inspect');await waitFor(()=>root.querySelector('form[data-action=open]'),'new unlock offer');
      unlock(pw);await waitFor(()=>root.textContent.includes('Het wachtwoord is onjuist.'),'old password rejection');
      click('inspect');await waitFor(()=>root.querySelector('form[data-action=open]'),'retry unlock offer');
      unlock(nextPassword);await waitFor(exposed,'new password unlock');
      check(ctx!==retired&&ctx.data.text===newText,'new authenticated replacement missing');
      await host.dispose();
    }finally{backend.close();root.remove();}
  }
  // Distinguish an aborted write from a committed but unacknowledged
  // replacement. Marker restoration below is a synthetic fixture action,
  // never a suggested repair or an automatic production recovery path.
  {
    const prefix='d33-replace-interrupted',validatePayload=d=>d?.schema===1&&typeof d.text==='string';
    const options={storagePrefix:prefix,kdfIterations:100000,validatePayload};
    const oldText='Synthetic before interruption',newText='Synthetic after interruption',nextPassword='Synthetic interruption password';
    await initializeIndexedVault({...options,mode:'create',password:pw,initialData:{schema:1,text:oldText}});
    const source=createVault({...options,storagePrefix:'d33-replace-interruption-source',storage:memory()});
    await source.create(nextPassword,{schema:1,text:newText});
    const envelope=source.getEnvelope();await source.dispose();
    const owner=await openIndexedVaultSession({...options,password:pw});
    await owner.updateDeviceSettings(()=>({autoLockMinutes:0,synthetic:'retain through interruption'}));
    const backend=await openIndexedVaultStorage({storagePrefix:prefix}),before=await backend.read();
    const markerKey=prefix+':vault',marker=localStorage.getItem(markerKey),credentialKey=prefix+':biometric';
    localStorage.setItem(credentialKey,'synthetic-interrupted-old-key');
    const args={expectedRevision:before.revision,confirmed:true},nativePut=IDBObjectStore.prototype.put;
    let hits=0;
    try{
      const interrupted=new AbortController();
      try{
        IDBObjectStore.prototype.put=function(...values){
          const request=nativePut.apply(this,values);
          request.addEventListener('success',()=>{hits++;interrupted.abort();},{once:true});
          return request;
        };
        await rejects(owner.replaceBackup(envelope,nextPassword,{...args,signal:interrupted.signal}),'IndexedVaultStorageError','ABORTED');
      }finally{IDBObjectStore.prototype.put=nativePut;}
      check(hits===1&&JSON.stringify(await backend.read())===JSON.stringify(before),'post-put abort failed to retain exact old record');
      check(owner.getData().text===oldText&&!owner.getStorageStatus().pending&&!owner.getStorageStatus().blocked,'aborted candidate installed or blocked old record');
      check(localStorage.getItem(credentialKey)===null,'retired old-key registration restored');
      check((await owner.getDeviceSettings()).synthetic==='retain through interruption','aborted restore lost settings');
      hits=0;
      try{
        IDBObjectStore.prototype.put=function(...values){
          const request=nativePut.apply(this,values);
          request.addEventListener('success',()=>{hits++;localStorage.removeItem(markerKey);},{once:true});
          return request;
        };
        await rejects(owner.replaceBackup(envelope,nextPassword,args),'IndexedVaultStorageError','MIGRATION_MARKER');
      }finally{IDBObjectStore.prototype.put=nativePut;}
      const after=await backend.read();
      check(hits===1&&after.revision!==before.revision&&localStorage.getItem(markerKey)===null,'post-put marker loss did not exercise committed uncertain record');
      const status=owner.getStorageStatus();
      check(status.blocked&&!status.closed&&status.durableRevision===before.revision,'uncertain commit acknowledged or old capability retained');
      await rejects(Promise.resolve().then(()=>owner.getData()),'StorageRevisionConflictError');
      await rejects(owner.flush(),'StorageRevisionConflictError');
      await rejects(owner.retryFlush(),'StorageRevisionConflictError');
      await rejects(openIndexedVaultSession({...options,password:nextPassword}),'SessionLockBusyError');
      const oldRecovery=await owner.createRecoveryEnvelope();
      const recovered=createVault({...options,storagePrefix:'d33-replace-interruption-recovery',storage:memory()});
      try{await recovered.importEnvelope(oldRecovery,pw);check(recovered.getData().text===oldText,'blocked session did not preserve original recovery');}
      finally{await recovered.dispose();}
      await owner.close();
      await rejects(openIndexedVaultSession({...options,password:nextPassword}),'IndexedVaultStorageError','MIGRATION_MARKER');
      check(JSON.stringify(await backend.read())===JSON.stringify(after),'failed reopen overwrote committed record');
      localStorage.setItem(markerKey,marker);
      await rejects(openIndexedVaultSession({...options,password:pw}),'WrongPasswordError');
      const reopened=await openIndexedVaultSession({...options,password:nextPassword});
      try{
        check(reopened.getData().text===newText&&(await reopened.getDeviceSettings()).synthetic==='retain through interruption','committed candidate lost new data or settings');
        check(reopened.getStorageStatus().durableRevision===after.revision,'reopened wrong candidate revision');
      }finally{await reopened.close();}
    }finally{
      if(!owner.getStorageStatus().closed)await owner.close();
      localStorage.removeItem(credentialKey);backend.close();
    }
  }
  // Explicit conflict release, separate from ordinary retry/close.
  {
    const prefix='d33-conflict-release',validatePayload=d=>d?.schema===1&&typeof d.text==='string';
    const opts={storagePrefix:prefix,kdfIterations:100000,validatePayload};
    await initializeIndexedVault({...opts,mode:'create',password:pw,initialData:{schema:1,text:'Synthetic conflict base'}});
    const owner=await openIndexedVaultSession({...opts,password:pw});
    await owner.updateDeviceSettings(()=>({autoLockMinutes:0,synthetic:'local device'}));
    const backend=await openIndexedVaultStorage({storagePrefix:prefix}),before=await backend.read();
    const source=createVault({...opts,storagePrefix:'d33-conflict-release-source',storage:memory()});
    const otherPassword='Synthetic external conflict password';
    await source.create(otherPassword,{schema:1,text:'Synthetic external data'});
    await source.setDeviceSettings({autoLockMinutes:0,synthetic:'external device'});
    const externalEnvelope=JSON.stringify(source.getEnvelope());
    const externalSettings=JSON.stringify(await source.createDeviceSettingsRecovery(await source.getDeviceSettings({strict:true})));
    await source.dispose();
    const markerKey=prefix+':vault',marker=localStorage.getItem(markerKey);
    const credentialKey=prefix+':biometric';
    localStorage.setItem(credentialKey,'synthetic-conflict-credential');
    const pending=owner.beginDataUpdate(),nativePut=IDBObjectStore.prototype.put;
    try{
      await rejects(owner.prepareConflictRelease(),'IndexedVaultStorageError','SESSION_REQUIRED');
      try{
        IDBObjectStore.prototype.put=function(){throw new DOMException('synthetic quota','QuotaExceededError');};
        await rejects(owner.commitDataUpdate(pending,{schema:1,text:'Synthetic pending conflict'}),'IndexedVaultStorageError','QUOTA');
      }finally{IDBObjectStore.prototype.put=nativePut;}
      check(owner.getStorageStatus().pending,'fixture did not retain pending data');
      // Inject an external record in the isolated fixture, bypassing the
      // genuine exclusive lock only in the direct test backend call.
      let external=await backend.commit(before.revision,{...before.snapshot,envelope:externalEnvelope,device:externalSettings},{storage:localStorage,hasSession:()=>true});
      await rejects(owner.retryFlush(),'StorageRevisionConflictError');
      check(owner.getStorageStatus().blocked&&owner.getStorageStatus().pending,'fixture did not create blocked pending owner');
      await rejects(owner.close(),'IndexedVaultStorageError','PENDING');
      let offer=await owner.prepareConflictRelease();
      check(offer.localRevision===before.revision&&offer.externalRevision===external.revision&&offer.copies.length===4,'wrong conflict offer');
      check(offer.copies[2].text===external.snapshot.envelope&&offer.copies[3].text===external.snapshot.device,'external copies not exact');
      check(!JSON.stringify(offer.copies).includes('Synthetic pending conflict')&&!JSON.stringify(offer.copies).includes('external device'),'conflict copies leaked plaintext');
      const recovered=createVault({...opts,storagePrefix:'d33-conflict-release-recovered',storage:memory()});
      try{await recovered.importEnvelope(JSON.parse(offer.copies[0].text),pw);check(recovered.getData().text==='Synthetic pending conflict','local recovery omitted pending data');}
      finally{await recovered.dispose();}
      await rejects(owner.confirmConflictRelease(offer.confirmation,{confirmed:false}),'IndexedVaultStorageError','RESET_CONFIRMATION');
      await rejects(owner.confirmConflictRelease(offer.confirmation,{confirmed:true}),'IndexedVaultStorageError','RESET_CONFIRMATION');
      offer=await owner.prepareConflictRelease();check(owner.cancelConflictRelease(offer.confirmation),'cancel failed');
      await rejects(owner.confirmConflictRelease(offer.confirmation,{confirmed:true}),'IndexedVaultStorageError','RESET_CONFIRMATION');
      offer=await owner.prepareConflictRelease();
      external=await backend.commit(external.revision,{...external.snapshot,sync:'{"dirty":true}'},{storage:localStorage,hasSession:()=>true});
      await rejects(owner.confirmConflictRelease(offer.confirmation,{confirmed:true}),'StorageRevisionConflictError');
      check(owner.getStorageStatus().blocked&&!owner.getStorageStatus().closed,'stale offer released owner');
      localStorage.removeItem(markerKey);
      await rejects(owner.prepareConflictRelease(),'IndexedVaultStorageError','MIGRATION_MARKER');
      check(owner.getStorageStatus().blocked&&!owner.getStorageStatus().closed,'marker loss released owner');
      localStorage.setItem(markerKey,marker); // synthetic fixture only
      offer=await owner.prepareConflictRelease();
      const aborted=new AbortController();aborted.abort();
      await rejects(owner.confirmConflictRelease(offer.confirmation,{confirmed:true,signal:aborted.signal}),'IndexedVaultStorageError','ABORTED');
      offer=await owner.prepareConflictRelease();
      await rejects(openIndexedVaultSession({...opts,password:otherPassword}),'SessionLockBusyError');
      const result=await owner.confirmConflictRelease(offer.confirmation,{confirmed:true});
      check(result.closed&&owner.getStorageStatus().closed,'confirmed release left owner open');
      check(JSON.stringify(await backend.read())===JSON.stringify(external)&&localStorage.getItem(markerKey)===marker&&localStorage.getItem(credentialKey)==='synthetic-conflict-credential','conflict release wrote external record, marker or credential');
      const reopened=await openIndexedVaultSession({...opts,password:otherPassword});
      try{check(reopened.getData().text==='Synthetic external data'&&(await reopened.getDeviceSettings()).synthetic==='external device','external candidate not preserved');}
      finally{await reopened.close();}
    }finally{
      if(!owner.getStorageStatus().closed&&!owner.getStorageStatus().pending)await owner.close();
      localStorage.removeItem(credentialKey);backend.close();
    }
  }
  // Explicit conflict release UI with genuine durable storage.
  {
    const prefix='d33-conflict-release-ui',validatePayload=d=>d?.schema===1&&typeof d.text==='string';
    const opts={storagePrefix:prefix,kdfIterations:100000,validatePayload};
    await initializeIndexedVault({...opts,mode:'create',password:pw,initialData:{schema:1,text:'Synthetic conflict UI base'}});
    const backend=await openIndexedVaultStorage({storagePrefix:prefix}),before=await backend.read();
    const source=createVault({...opts,storagePrefix:'d33-conflict-release-ui-source',storage:memory()});
    const otherPassword='Synthetic external conflict UI password';
    await source.create(otherPassword,{schema:1,text:'Synthetic conflict UI external'});
    const externalEnvelope=JSON.stringify(source.getEnvelope());await source.dispose();
    const root=document.createElement('main');document.body.append(root);
    let ctx,failSave=true;const exports=[];
    const host=createIndexedVaultShellHost({root,startup:createIndexedVaultStartup(opts),initialData:()=>({schema:1,text:''}),
      render(node,current){ctx=current;node.textContent=current.data.text;},saveRecovery:async(name,text)=>{
        if(failSave){failSave=false;throw Error('Synthetic export failure');}exports.push({name,text});
      }});
    const waitFor=async(fn,stage)=>{for(let i=0;i<240;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error('Conflict UI timeout: '+stage);};
    const click=action=>root.querySelector('[data-action='+action+']').click();
    const exposed=()=>!root.querySelector('section[aria-label="Applicatie"]').hidden;
    const unlock=secret=>{const form=root.querySelector('form[data-action=open]');form.elements.password.value=secret;form.requestSubmit();};
    const prepare=async()=>{click('prepare-conflict');await waitFor(()=>root.querySelector('[data-action=save-conflict-0]'),'prepare');};
    try{
      await host.start();unlock(pw);await waitFor(exposed,'unlock');const retired=ctx;
      const nativePut=IDBObjectStore.prototype.put;
      try{
        IDBObjectStore.prototype.put=function(){throw new DOMException('synthetic quota','QuotaExceededError');};
        await rejects(ctx.update(d=>{d.text='Synthetic conflict UI pending';}),'IndexedVaultStorageError','QUOTA');
      }finally{IDBObjectStore.prototype.put=nativePut;}
      await waitFor(()=>root.querySelector('[data-action=retry-storage]'),'pending');
      const external=await backend.commit(before.revision,{...before.snapshot,envelope:externalEnvelope},{storage:localStorage,hasSession:()=>true});
      click('retry-storage');await waitFor(()=>root.querySelector('[data-action=prepare-conflict]'),'blocked');
      check(!exposed()&&!root.textContent.includes('Synthetic conflict UI pending'),'blocked plaintext');
      await prepare();
      check(root.querySelector('[data-action=confirm-conflict]').disabled,'release enabled before exports');
      click('save-conflict-0');
      await waitFor(()=>!root.querySelector('[data-action=save-conflict-0]').disabled,'failed export retry');
      check(exports.length===0&&root.querySelector('[data-action=confirm-conflict]').disabled,'failed export enabled release');
      const staleSave=root.querySelector('[data-action=save-conflict-0]');
      window.dispatchEvent(new Event('pagehide'));staleSave.click();
      window.dispatchEvent(new Event('pageshow'));
      await waitFor(()=>root.querySelector('[data-action=prepare-conflict]'),'privacy resume');
      check(exports.length===0&&!root.querySelector('[data-action=confirm-conflict]'),'privacy-retired offer survived');
      await prepare();click('cancel-conflict');
      check(!root.querySelector('[data-action=confirm-conflict]'),'cancelled offer survived');
      await prepare();
      for(let i=0;i<3;i++){click('save-conflict-'+i);await waitFor(()=>exports.length===i+1,'save '+i);}
      await waitFor(()=>!root.querySelector('[data-action=confirm-conflict]').disabled,'all offered');
      check(exports[2].text===external.snapshot.envelope,'external UI copy not exact');
      click('confirm-conflict');check(!root.querySelector('[data-action=inspect]'),'release without confirmation');
      root.querySelector('[name=confirmConflictCopies]').checked=true;
      root.querySelector('[name=conflictWord]').value='VRIJGEVEN';
      const accepted=root.querySelector('[data-action=confirm-conflict]');accepted.click();accepted.click();
      await waitFor(()=>root.textContent.includes('Oude sessie vrijgegeven.'),'release');
      check(!exposed()&&JSON.stringify(await backend.read())===JSON.stringify(external),'release wrote external or revealed');
      await rejects(Promise.resolve().then(()=>retired.data),'IndexedVaultStorageError','SESSION_REQUIRED');
      click('inspect');await waitFor(()=>root.querySelector('form[data-action=open]'),'fresh auth');
      unlock(otherPassword);await waitFor(exposed,'fresh unlock');
      check(ctx!==retired&&ctx.data.text==='Synthetic conflict UI external','fresh context missing');
      await host.dispose();
    }finally{backend.close();root.remove();}
  }
  // Local migration must finish durably before any app render or sync.
  {
    const prefix='d33-local-payload-migration',validatePayload=d=>[1,2,3].includes(d?.schema)&&Array.isArray(d.entries)&&d.entries.every(x=>typeof x.id==='string')&&d.untouched==='preserve';
    const opts={storagePrefix:prefix,kdfIterations:100000,validatePayload};
    const original={schema:1,entries:[{id:'gone',deleted:true,updatedAt:123},{id:'keep',deleted:false}],untouched:'preserve'};
    await initializeIndexedVault({...opts,mode:'create',password:pw,initialData:original});
    const backend=await openIndexedVaultStorage({storagePrefix:prefix}),before=await backend.read();
    const current=await openIndexedVaultSession({...opts,password:pw});
    let migrationCalls=0;
    const migrate=d=>{migrationCalls++;if(d.__pwaSync){d.__pwaSync.deletions={};delete d.__pwaSync;}return {...d,schema:2,entries:d.entries.filter(x=>!x.deleted)};};
    try{
      await rejects(current.prepareLocalPayload({schemaVersion:2,migrate:()=>({schema:2,entries:[]})}),'PayloadValidationError');
      check(JSON.stringify(await backend.read())===JSON.stringify(before)&&!current.getStorageStatus().pending,'invalid migration wrote partial ledger or payload');
      await rejects(current.prepareLocalPayload({schemaVersion:2,migrate:async d=>({...d,schema:2})}),'TypeError');
      const aborted=new AbortController();
      await rejects(current.prepareLocalPayload({schemaVersion:2,migrate:d=>{aborted.abort();return migrate(d);},signal:aborted.signal}),'IndexedVaultStorageError','ABORTED');
      check(JSON.stringify(await backend.read())===JSON.stringify(before)&&current.getData().schema===1,'aborted migration changed data');
      await current.close();
      const root=document.createElement('main');document.body.append(root);
      let rendered=0,ctx;
      const host=createIndexedVaultShellHost({root,startup:createIndexedVaultStartup(opts),initialData:()=>original,localMigration:{schemaVersion:2,migrate},
        render(node,c){ctx=c;rendered++;check(c.data.schema===2,'app rendered unmigrated data');node.textContent=c.data.untouched;}});
      const waitFor=async(fn,stage)=>{for(let i=0;i<240;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error('Local migration DOM timeout: '+stage);};
      const unlock=()=>{const form=root.querySelector('form[data-action=open]');form.elements.password.value=pw;form.requestSubmit();};
      try{
        await host.start();unlock();await waitFor(()=>rendered===1,'migrate');
        check(ctx.data.entries.length===1&&ctx.data.entries[0].id==='keep'&&ctx.data.__pwaSync.deletions['entries:gone']===123,'local migration lost prior deletion history or app data');
        const migrated=await backend.read();
        check(migrated.revision!==before.revision&&JSON.stringify(JSON.parse(migrated.snapshot.envelope).wrappedKey)===JSON.stringify(JSON.parse(before.snapshot.envelope).wrappedKey)&&JSON.stringify(JSON.parse(migrated.snapshot.envelope).kdf)===JSON.stringify(JSON.parse(before.snapshot.envelope).kdf)&&migrated.snapshot.device===before.snapshot.device&&migrated.snapshot.deviceId===before.snapshot.deviceId,'migration changed key or device identity');
        await host.lock();await host.start();unlock();await waitFor(()=>rendered===2,'idempotent reopen');
        check(JSON.stringify(await backend.read())===JSON.stringify(migrated),'idempotent migration wrote another record');
        await host.lock();await host.dispose();
        const future=await openIndexedVaultSession({...opts,password:pw});
        const handle=future.beginDataUpdate();
        await future.commitDataUpdate(handle,{...handle.data,schema:3});
        await future.close();
        const futureRecord=await backend.read(),calls=migrationCalls;
        const blocked=createIndexedVaultShellHost({root,startup:createIndexedVaultStartup(opts),initialData:()=>original,localMigration:{schemaVersion:2,migrate},
          render(){throw Error('future schema rendered');}});
        await blocked.start();unlock();
        await waitFor(()=>root.textContent.includes('Lokale kluis vereist een nieuwere appversie.'),'future blocked');
        check(migrationCalls===calls&&root.querySelector('section[aria-label="Applicatie"]').hidden&&!root.querySelector('[data-action=reveal]'),'future local schema migrated or exposed');
        check(JSON.stringify(await backend.read())===JSON.stringify(futureRecord),'future local schema changed storage');
        await blocked.lock();await blocked.dispose();
      }finally{root.remove();}
    }finally{if(!current.getStorageStatus().closed)await current.close();backend.close();}
  }
  // An authenticated but app-invalid active vault remains locked. Only
  // its exact encrypted envelope can be explicitly recovered.
  {
    const prefix='d33-locked-invalid-recovery';
    const initialData={schema:2,text:'Synthetic unsupported future payload'};
    const options={storagePrefix:prefix,kdfIterations:100000,validatePayload:d=>d?.schema===2&&typeof d.text==='string'};
    const strict={...options,validatePayload:d=>d?.schema===1&&typeof d.text==='string'};
    await initializeIndexedVault({...options,mode:'create',password:pw,initialData});
    const backend=await openIndexedVaultStorage({storagePrefix:prefix});
    try{
      const before=await backend.read(),marker=localStorage.getItem(prefix+':vault');
      const observed=await inspectIndexedVaultLifecycle(options);
      const args={...strict,password:pw,expectedLifecycle:observed};
      await rejects(openIndexedVaultSession({...strict,password:pw}),'PayloadValidationError');
      await rejects(exportInvalidIndexedVaultEnvelope({...args,password:'synthetic wrong password'}),'WrongPasswordError');
      await rejects(exportInvalidIndexedVaultEnvelope({...args,validatePayload:options.validatePayload}),'Error');
      await rejects(exportInvalidIndexedVaultEnvelope({...args,expectedLifecycle:{...observed,revision:crypto.randomUUID()}}),'StorageRevisionConflictError');
      await rejects(exportInvalidIndexedVaultEnvelope({...args,expectedLifecycle:undefined}),'TypeError');
      const aborted=new AbortController();aborted.abort();
      await rejects(exportInvalidIndexedVaultEnvelope({...args,signal:aborted.signal}),'IndexedVaultStorageError','ABORTED');
      const locked=await openIndexedVaultSession({...options,password:pw});
      try{await rejects(exportInvalidIndexedVaultEnvelope(args),'SessionLockBusyError');}
      finally{await locked.close();}
      const startup=createIndexedVaultStartup(strict);
      let offer=await startup.inspect();
      await rejects(startup.execute(offer,'recoverInvalid',{password:pw}),'StorageRevisionConflictError');
      await rejects(startup.execute(offer,'open',{password:pw}),'PayloadValidationError');
      const direct=await startup.execute(offer,'recoverInvalid',{password:pw});
      check(direct.text===before.snapshot.envelope,'startup recovery bytes differ');
      await rejects(startup.execute(offer,'recoverInvalid',{password:pw}),'StorageRevisionConflictError');
      offer=await startup.inspect();
      await rejects(startup.execute(offer,'open',{password:pw}),'PayloadValidationError');
      startup.invalidate();
      await rejects(startup.execute(offer,'recoverInvalid',{password:pw}),'StorageRevisionConflictError');
      const recovered=await exportInvalidIndexedVaultEnvelope(args);
      check(recovered.revision===before.revision&&recovered.text===before.snapshot.envelope,'locked recovery was not exact encrypted bytes');
      check(Object.keys(recovered).sort().join(',')==='revision,text','locked recovery exposed other fields');
      check(!recovered.text.includes(initialData.text),'locked recovery exposed plaintext');
      check(JSON.stringify(await backend.read())===JSON.stringify(before)&&localStorage.getItem(prefix+':vault')===marker,'locked recovery modified durable state or marker');
      const root=document.createElement('main');document.body.append(root);
      const exports=[];
      const host=createIndexedVaultShellHost({root,startup:createIndexedVaultStartup(strict),initialData:()=>({schema:1,text:''}),
        render(){throw Error('invalid payload rendered');},saveRecovery:async(name,text)=>exports.push({name,text})});
      const waitFor=async(fn,stage)=>{for(let i=0;i<240;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error('Invalid recovery DOM timeout: '+stage);};
      const submit=(action,password)=>{const form=root.querySelector('form[data-action='+action+']');form.elements.password.value=password;form.requestSubmit();return form;};
      const rejectUnlock=async()=>{await host.start();submit('open',pw);await waitFor(()=>root.querySelector('form[data-action=recover-invalid]'),'rejected unlock');};
      try{
        await host.start();check(!root.querySelector('form[data-action=recover-invalid]'),'recovery offered before failure');
        submit('open','wrong synthetic password');await waitFor(()=>root.querySelector('[data-action=inspect]'),'wrong password');
        check(!root.querySelector('form[data-action=recover-invalid]'),'wrong password offered recovery');
        await rejectUnlock();
        const stale=root.querySelector('form[data-action=recover-invalid]');stale.elements.password.value=pw;
        window.dispatchEvent(new Event('pagehide'));
        check(!root.querySelector('form[data-action=recover-invalid]')&&stale.elements.password.value==='','privacy retained recovery form or password');
        stale.dispatchEvent(new Event('submit',{cancelable:true}));window.dispatchEvent(new Event('pageshow'));
        check(exports.length===0,'retired form exported');
        await rejectUnlock();
        root.querySelector('[data-action=cancel-invalid-recovery]').click();
        check(!root.querySelector('form[data-action=recover-invalid]')&&exports.length===0,'cancel retained recovery');
        await rejectUnlock();
        submit('recover-invalid','wrong synthetic password');await waitFor(()=>root.querySelector('[data-action=inspect]'),'wrong recovery password');
        check(exports.length===0,'wrong recovery password exported');
        await rejectUnlock();
        const submitted=submit('recover-invalid',pw);submitted.dispatchEvent(new Event('submit',{cancelable:true}));
        await waitFor(()=>root.textContent.includes('Versleutelde herstelkopie aangeboden.'),'recovery export');
        check(exports.length===1&&exports[0].text===before.snapshot.envelope,'wrong encrypted export or duplicate');
        check(root.querySelector('section[aria-label="Applicatie"]').hidden&&!root.textContent.includes(initialData.text),'invalid vault exposed');
        check(JSON.stringify(await backend.read())===JSON.stringify(before)&&localStorage.getItem(prefix+':vault')===marker,'UI recovery changed record');
      }finally{await host.dispose();root.remove();}
      const reopened=await openIndexedVaultSession({...options,password:pw});
      try{check(JSON.stringify(reopened.getData())===JSON.stringify(initialData),'locked recovery lost data or retained a lock');}
      finally{await reopened.close();}
    }finally{backend.close();}
  }
  // M3f.1: only the reversible reset-intent barrier, no erasure.
  {
    const prefix='d33-reset-intent',key=prefix+':vault',sibling='d33-reset-intent-other:vault';
    const opts={storagePrefix:prefix,kdfIterations:100000,validatePayload:d=>d?.schema===1&&typeof d.text==='string'};
    const initialized=await initializeIndexedVault({...opts,mode:'create',password:pw,initialData:{schema:1,text:'Preserve until explicit tombstone'}});
    localStorage.setItem(sibling,'synthetic sibling');
    const gate=createSessionLock({storagePrefix:prefix}),held=await gate.acquireSessionLock();
    check(!!held,'reset intent lock missing');
    const backend=await openIndexedVaultStorage({storagePrefix:prefix});
    const options={storage:localStorage,hasSession:gate.hasSessionLock,expectedRevision:initialized.revision};
    try{
      const before=await backend.read(),originalMarker=localStorage.getItem(key);
      await rejects(backend.beginResetIntent({...options,confirmed:false}),'IndexedVaultStorageError','RESET_CONFIRMATION');
      await rejects(backend.beginResetIntent({...options,confirmed:true,hasSession:()=>false}),'IndexedVaultStorageError','SESSION_REQUIRED');
      await rejects(backend.beginResetIntent({...options,confirmed:true,expectedRevision:crypto.randomUUID()}),'StorageRevisionConflictError');
      const aborted=new AbortController();aborted.abort();
      await rejects(backend.beginResetIntent({...options,confirmed:true,signal:aborted.signal}),'IndexedVaultStorageError','ABORTED');
      const quota={getItem:k=>localStorage.getItem(k),setItem:()=>{throw new DOMException('synthetic quota','QuotaExceededError');}};
      await rejects(backend.beginResetIntent({...options,confirmed:true,storage:quota}),'IndexedVaultStorageError','QUOTA');
      check(localStorage.getItem(key)===originalMarker,'failed intent changed marker');
      const intent=await backend.beginResetIntent({...options,confirmed:true});
      const blockedMarker=localStorage.getItem(key);
      check(intent.state==='reset-intent'&&intent.revision===initialized.revision,'intent not confirmed');
      check(JSON.stringify(await backend.read())===JSON.stringify(before),'intent changed encrypted record');
      check((await backend.inspect(options)).resetId===intent.resetId,'intent not recoverable');
      await rejects(backend.readMigrated(options),'IndexedVaultStorageError','MIGRATION_MARKER');
      await rejects(backend.commit(before.revision,before.snapshot,options),'IndexedVaultStorageError','MIGRATION_MARKER');
      await rejects(backend.beginResetIntent({...options,confirmed:true}),'IndexedVaultStorageError','MIGRATION_MARKER');
      await rejects(backend.cancelResetIntent({...options,resetId:crypto.randomUUID()}),'StorageRevisionConflictError');
      localStorage.removeItem(key);
      await rejects(backend.inspect(options),'IndexedVaultStorageError','MIGRATION_MARKER');
      await rejects(backend.cancelResetIntent({...options,resetId:intent.resetId}),'StorageRevisionConflictError');
      localStorage.setItem(key,blockedMarker);
      await backend.cancelResetIntent({...options,resetId:intent.resetId});
      check(localStorage.getItem(key)===originalMarker,'cancel did not restore exact marker');
      check(JSON.stringify(await backend.readMigrated(options))===JSON.stringify(before),'cancel changed durable record');
      // A failure after the marker write is not a successful acknowledgement.
      const interrupted={getItem:k=>localStorage.getItem(k),setItem:(k,v)=>{localStorage.setItem(k,v);throw new Error('synthetic interruption');}};
      await rejects(backend.beginResetIntent({...options,confirmed:true,storage:interrupted}),'IndexedVaultStorageError','RESET_MARKER');
      const recovery=await backend.inspect(options);
      check(recovery.state==='reset-intent'&&recovery.revision===before.revision,'interrupted intent not recoverable');
      check(JSON.stringify(await backend.read())===JSON.stringify(before),'interrupted intent lost record');
      await held.release();
      const interruptedState=await inspectIndexedVaultLifecycle({storagePrefix:prefix});
      check(interruptedState.resetId===recovery.resetId,'startup lost interrupted reset identity');
      const startup=createIndexedVaultStartup(opts),offer=await startup.inspect();
      check(offer.state==='reset-intent'&&offer.resetId===recovery.resetId&&offer.actions.join(',')==='cancelReset','invalid reset-intent offer');
      await startup.execute(offer,'cancelReset');
      await rejects(startup.execute(offer,'cancelReset'),'StorageRevisionConflictError');
      check(localStorage.getItem(sibling)==='synthetic sibling','reset crossed namespace');
    }finally{backend.close();await held.release();}
    const reopened=await openIndexedVaultSession({...opts,password:pw});
    check(reopened.getData().text==='Preserve until explicit tombstone','cancelled intent lost history');
    await reopened.close();
  }
  // M3f.2: irreversible logical reset, no credential cleanup yet.
  {
    const prefix='d33-reset-tombstone',key=prefix+':vault';
    const opts={storagePrefix:prefix,kdfIterations:100000,validatePayload:d=>d?.schema===1};
    const initialized=await initializeIndexedVault({...opts,mode:'create',password:pw,initialData:{schema:1,text:'Synthetic reset'}});
    const gate=createSessionLock({storagePrefix:prefix}),held=await gate.acquireSessionLock();
    const backend=await openIndexedVaultStorage({storagePrefix:prefix});
    const options={storage:localStorage,hasSession:gate.hasSessionLock,expectedRevision:initialized.revision};
    try{
      const before=await backend.read();
      const intent=await backend.beginResetIntent({...options,confirmed:true});
      const args={...options,resetId:intent.resetId,confirmed:true};
      const marker=localStorage.getItem(key);
      await rejects(backend.commitResetTombstone({...args,confirmed:false}),'IndexedVaultStorageError','RESET_CONFIRMATION');
      await rejects(backend.commitResetTombstone({...args,resetId:crypto.randomUUID()}),'StorageRevisionConflictError');
      const abort=new AbortController();abort.abort();
      await rejects(backend.commitResetTombstone({...args,signal:abort.signal}),'IndexedVaultStorageError','ABORTED');
      const put=IDBObjectStore.prototype.put;
      try{
        IDBObjectStore.prototype.put=function(){
          throw new DOMException('synthetic quota','QuotaExceededError');
        };
        await rejects(backend.commitResetTombstone(args),'IndexedVaultStorageError','QUOTA');
        const duringCommit=new AbortController();
        IDBObjectStore.prototype.put=function(...values){
          const request=put.apply(this,values);
          request.addEventListener('success',()=>duringCommit.abort(),{once:true});
          return request;
        };
        await rejects(backend.commitResetTombstone({...args,signal:duringCommit.signal}),'IndexedVaultStorageError','ABORTED');
      }finally{IDBObjectStore.prototype.put=put;}
      check(localStorage.getItem(key)===marker,'failed reset changed intent marker');
      check(JSON.stringify(await backend.read())===JSON.stringify(before),'failed reset changed record');
      const done=await backend.commitResetTombstone(args);
      check(done.state==='reset-tombstone','tombstone missing');
      const record=await backend.read();
      check(Object.keys(record).sort().join(',')==='migrationId,resetId,revision,state,version','tombstone contains unexpected fields');
      check(localStorage.getItem(key)===marker,'reset marker changed');
      check(JSON.stringify(await backend.commitResetTombstone(args))===JSON.stringify(done),'reset retry differs');
      await rejects(backend.cancelResetIntent(args),'StorageRevisionConflictError');
      await rejects(backend.commit(before.revision,before.snapshot,options),'StorageRevisionConflictError');
      await rejects(backend.readMigrated(options),'IndexedVaultStorageError','MIGRATION_STAGE');
      const observer=await openIndexedVaultStorage({storagePrefix:prefix});
      try{
        check((await observer.inspect(options)).state==='reset-tombstone','durable tombstone not recognized');
        localStorage.removeItem(key);
        await rejects(observer.inspect(options),'IndexedVaultStorageError','MIGRATION_MARKER');
        localStorage.setItem(key,marker);
      }finally{observer.close();}
      const keys=['sync','device','device-id','biometric'].map(suffix=>prefix+':'+suffix);
      const {pairingUsedKey}=await import('/js/core/pairing-ui.js');
      const protectedKeys=[pairingUsedKey(prefix),prefix+':other',prefix+'-sibling:device'];
      for(const protectedKey of protectedKeys)localStorage.setItem(protectedKey,'preserve');
      const resumeArgs={storagePrefix:prefix,expectedRevision:done.revision,resetId:done.resetId};
      await rejects(resumeIndexedVaultResetCleanup(resumeArgs),'SessionLockBusyError');
      await rejects(backend.cleanupResetTombstone({...args,hasSession:()=>false}),'IndexedVaultStorageError','SESSION_REQUIRED');
      for(const fixtureKey of keys)localStorage.setItem(fixtureKey,'remove');
      await rejects(backend.cleanupResetTombstone({...args,expectedRevision:crypto.randomUUID()}),'StorageRevisionConflictError');
      await rejects(backend.cleanupResetTombstone({...args,resetId:crypto.randomUUID()}),'StorageRevisionConflictError');
      localStorage.removeItem(key);
      await rejects(backend.cleanupResetTombstone(args),'IndexedVaultStorageError','MIGRATION_MARKER');
      check(keys.every(k=>localStorage.getItem(k)==='remove'),'invalid reset removed metadata');
      localStorage.setItem(key,marker);
      for(const interruptedKey of keys)for(const after of [false,true]){
        for(const fixtureKey of keys)localStorage.setItem(fixtureKey,'remove');
        const interrupted={getItem:k=>localStorage.getItem(k),removeItem:k=>{
          if(k===interruptedKey&&!after)throw new Error('synthetic interruption');
          localStorage.removeItem(k);
          if(k===interruptedKey)throw new Error('synthetic interruption');
        }};
        await rejects(backend.cleanupResetTombstone({...args,storage:interrupted}),'IndexedVaultStorageError','TRANSACTION');
        check(localStorage.getItem(key)===marker,'cleanup interruption changed marker');
        check(JSON.stringify(await backend.read())===JSON.stringify(record),'cleanup interruption changed tombstone');
        await backend.cleanupResetTombstone(args);
        check(keys.every(k=>localStorage.getItem(k)===null),'cleanup retry left metadata');
      }
      check(protectedKeys.every(k=>localStorage.getItem(k)==='preserve'),'cleanup removed unrelated metadata or replay reservation');
      await held.release();
      const startup=createIndexedVaultStartup(opts),offer=await startup.inspect();
      check(offer.state==='reset-tombstone'&&offer.resetId===done.resetId&&offer.actions.includes('cleanupReset'),'missing cleanup route');
      check(JSON.stringify(await startup.execute(offer,'cleanupReset'))===JSON.stringify(done),'explicit cleanup retry differs');
      await rejects(startup.execute(offer,'cleanupReset'),'StorageRevisionConflictError');
      await rejects(openIndexedVaultSession({...opts,password:pw}),'IndexedVaultStorageError','MIGRATION_STAGE');
    }finally{backend.close();await held.release();}
  }
  // A prepared reset offers encrypted recovery before the confirmation.
  // An interrupted reinitialization retains a fail-closed stage.
  {
    const prefix='d33-reset-generation',key=prefix+':vault';
    const opts={storagePrefix:prefix,kdfIterations:100000,validatePayload:d=>d?.schema===1};
    const oldData={schema:1,text:'Old generation'},nextData={schema:1,text:'New generation'};
    await initializeIndexedVault({...opts,mode:'create',password:pw,initialData:oldData});
    const old=await openIndexedVaultSession({...opts,password:pw});
    const before=localStorage.getItem(key);
    // A settings-only revision invalidates a reset offer, even though
    // the domain payload and migration marker did not change.
    const staleReset=await old.prepareReset();
    await old.updateDeviceSettings(d=>({...d,syntheticResetReview:true}));
    const changedRevision=old.getStorageStatus().durableRevision;
    check(changedRevision!==staleReset.revision,'settings write did not advance durable revision');
    await rejects(old.confirmReset(staleReset.confirmation,{confirmed:true}),'StorageRevisionConflictError');
    await rejects(old.confirmReset(staleReset.confirmation,{confirmed:true}),'IndexedVaultStorageError','RESET_CONFIRMATION');
    check(localStorage.getItem(key)===before&&old.getData().text===oldData.text&&old.getStorageStatus().durableRevision===changedRevision,'stale reset changed active generation');
    check((await old.getDeviceSettings()).syntheticResetReview===true,'stale reset removed current settings');
    const update=old.beginDataUpdate();
    const preview=await old.prepareReset();
    check(localStorage.getItem(key)===before,'preparing reset changed marker');
    const recoveryVault=createVault({...opts,storagePrefix:prefix+'-recovery',storage:memory()});
    try{
      await recoveryVault.importEnvelope(preview.recoveryEnvelope,pw);
      check(recoveryVault.getData().text===oldData.text,'reset recovery omitted old payload');
    }finally{await recoveryVault.dispose();}
    await rejects(old.confirmReset({}, {confirmed:true}),'IndexedVaultStorageError','RESET_CONFIRMATION');
    await rejects(old.confirmReset(preview.confirmation,{confirmed:false}),'IndexedVaultStorageError','RESET_CONFIRMATION');
    check(old.getStorageStatus().durableRevision===preview.revision&&localStorage.getItem(key)===before,'unconfirmed reset changed durable state');
    const reset=await old.confirmReset(preview.confirmation,{confirmed:true});
    check(reset.state==='reset-tombstone','confirmed reset did not complete');
    await rejects(old.commitDataUpdate(update,nextData),'IndexedVaultStorageError','SESSION_REQUIRED');
    await rejects(initializeIndexedVault({...opts,mode:'resume',password:pw}),'IndexedVaultStorageError','MIGRATION_STAGE');
    const resetMarker=localStorage.getItem(key);
    check((await inspectIndexedVaultLifecycle(opts)).state==='reset-tombstone','startup treated reset as empty');
    const legacy=createVault(opts);
    try{
      check(legacy.hasVault(),'legacy startup saw an empty namespace');
      let refused=false;
      try{await legacy.unlockWithPassword(pw);}catch{refused=true;}
      check(refused,'legacy reader unlocked reset marker');
    }finally{await legacy.dispose();}
    const put=IDBObjectStore.prototype.put;
    try{
      IDBObjectStore.prototype.put=function(){throw new DOMException('synthetic quota','QuotaExceededError');};
      await rejects(initializeIndexedVault({...opts,mode:'create',password:pw,initialData:nextData}),'IndexedVaultStorageError','QUOTA');
    }finally{IDBObjectStore.prototype.put=put;}
    check((await inspectIndexedVaultLifecycle(opts)).resetId===reset.resetId,'quota replaced original reset record');
    const interrupted={getItem:k=>localStorage.getItem(k),setItem:()=>{throw new DOMException('synthetic quota','QuotaExceededError');}};
    await rejects(initializeIndexedVault({...opts,mode:'create',password:pw,initialData:nextData,storage:interrupted}),'IndexedVaultStorageError','QUOTA');
    check(localStorage.getItem(key)===resetMarker,'failed cutover erased reset marker');
    await rejects(openIndexedVaultSession({...opts,password:pw}),'IndexedVaultStorageError','MIGRATION_STAGE');
    localStorage.removeItem(key);
    await rejects(initializeIndexedVault({...opts,mode:'resume',password:pw}),'StorageRevisionConflictError');
    localStorage.setItem(key,resetMarker);
    const startup=createIndexedVaultStartup(opts),offer=await startup.inspect();
    check(offer.state==='staged'&&offer.actions.includes('resume')&&!offer.actions.includes('create'),'interrupted new-generation route mismatch');
    const next=await startup.execute(offer,'resume',{password:pw});
    check(next.revision!==reset.revision,'new generation reused reset revision');
    const current=await openIndexedVaultSession({...opts,password:pw});
    check(current.getData().text===nextData.text,'new generation reopened old data');
    await current.close();
    await rejects(resumeIndexedVaultResetCleanup({...opts,expectedRevision:reset.revision,resetId:reset.resetId}),'StorageRevisionConflictError');
  }
  // Two real IndexedDB sessions, same synthetic data key, mock network.
  // Remote upload must match the last durable encrypted snapshot exactly.
  const networkOrigin='https://api.github.com/repos/fixture-only/never-real/contents/synthetic.json';
  const syncSettings={owner:'fixture-only',repo:'never-real',branch:'main',path:'synthetic.json',token:'synthetic-only'};
  const valid=d=>d?.schema===1&&Array.isArray(d.entries)&&d.entries.every(x=>typeof x==='string');
  const merge=(a,b)=>({schema:1,entries:[...new Set([...a.entries,...b.entries])].sort()});
  const sessionOptions={kdfIterations:100000,password:pw,validatePayload:valid,reconcilePayload:merge,restoreMode:'merge',
    summarizeRestore:(a,b,c)=>[{label:'Registraties',value:c.entries.length}]};
  const seedStorage=memory(),seed=createVault({storagePrefix:'d33-sync-seed',storage:seedStorage,kdfIterations:100000,validatePayload:valid});
  await seed.create(pw,{schema:1,entries:['base']});
  const seedEnvelope=seedStorage.getItem('d33-sync-seed:vault');
  const stageClient=async prefix=>{
    const gate=createSessionLock({storagePrefix:prefix}),held=await gate.acquireSessionLock(),backend=await openIndexedVaultStorage({storagePrefix:prefix});
    try{
      const opt={storage:localStorage,hasSession:gate.hasSessionLock};
      const snapshot={envelope:seedEnvelope,sync:null,device:null,deviceId:crypto.randomUUID()};
      const verify=async s=>JSON.stringify(await seed.decryptRemote(JSON.parse(s.envelope)))===JSON.stringify(seed.getData());
      await backend.stageFresh({...opt,snapshot,verify});await backend.activateFresh({...opt,verify});
    }finally{backend.close();await held.release();}
  };
  await stageClient('d33-sync-a');await stageClient('d33-sync-b');await seed.dispose();
  const aOptions={...sessionOptions,storagePrefix:'d33-sync-a'},bOptions={...sessionOptions,storagePrefix:'d33-sync-b'};
  const sa=await openIndexedVaultSession(aOptions),sb=await openIndexedVaultSession(bOptions);
  let remote=null,serial=0,puts=0,gets=0,client='d33-sync-a',failPut=false,abortAfterPut=null;
  const nativeFetch=globalThis.fetch;
  globalThis.fetch=async(url,opt)=>{
    check(url===networkOrigin+(opt.method==='GET'?'?ref=main':''),'unexpected network target');
    check(opt.headers.Authorization==='Bearer synthetic-only','unexpected credential');
    if(opt.method==='GET'){
      gets++;return remote?Response.json({sha:remote.sha,encoding:'base64',content:btoa(JSON.stringify(remote.envelope))}):new Response(null,{status:404});
    }
    check(opt.method==='PUT','unexpected method');puts++;
    const body=JSON.parse(opt.body),candidate=JSON.parse(atob(body.content));
    const storage=await openIndexedVaultStorage({storagePrefix:client});
    try{
      const saved=await storage.read();
      check(JSON.stringify(JSON.parse(saved.snapshot.envelope))===JSON.stringify(candidate),'PUT precedes durable commit');
      check(JSON.parse(saved.snapshot.sync).dirty===true,'PUT not durably dirty');
    }finally{storage.close();}
    if(failPut){failPut=false;return Response.json({message:'Synthetic conflict'},{status:409});}
    if((body.sha??null)!==(remote?.sha??null))return Response.json({message:'Synthetic conflict'},{status:409});
    remote={sha:'synthetic-'+(++serial),envelope:candidate};
    abortAfterPut?.abort();
    return Response.json({content:{sha:remote.sha}});
  };
  const sync=async(v,prefix,signal)=>{client=prefix;return v.syncNow({settings:syncSettings,merge,migrate:d=>d,schemaVersion:1,appName:'Synthetic D33',signal});};
  try{
    await sync(sa,'d33-sync-a');await sync(sb,'d33-sync-b');
    const confirmedStatus=await sa.readSyncStatus();
    check(Object.isFrozen(confirmedStatus)&&Object.keys(confirmedStatus).sort().join(',')==='dirty,durableRevision,lastSyncAt','status leaks internal metadata');
    check(confirmedStatus.durableRevision===sa.getStorageStatus().durableRevision&&confirmedStatus.dirty===false&&Number.isSafeInteger(confirmedStatus.lastSyncAt)&&confirmedStatus.lastSyncAt>0,'sync acknowledgement status mismatch');
    const simultaneous=sa.readSyncStatus();
    await rejects(sa.readSyncStatus(),'IndexedVaultStorageError','BUSY');
    check((await simultaneous).durableRevision===confirmedStatus.durableRevision,'status read changed revision');
    const cancelledStatus=new AbortController();cancelledStatus.abort();
    await rejects(sa.readSyncStatus({signal:cancelledStatus.signal}),'IndexedVaultStorageError','ABORTED');
    const beforeSync=sa.beginDataUpdate();
    const update=(v,entries)=>v.commitDataUpdate(v.beginDataUpdate(),{schema:1,entries});
    await update(sa,['base','A']);await update(sb,['base','B']);
    const dirtyStatus=await sa.readSyncStatus();
    check(dirtyStatus.dirty&&dirtyStatus.durableRevision!==confirmedStatus.durableRevision&&dirtyStatus.lastSyncAt===confirmedStatus.lastSyncAt,'durable dirty status mismatch');
    await sync(sa,'d33-sync-a');failPut=true;await sync(sb,'d33-sync-b');await sync(sa,'d33-sync-a');
    check(JSON.stringify(sa.getData().entries)==='["A","B","base"]','merged data mismatch');
    check(JSON.stringify(sb.getData().entries)===JSON.stringify(sa.getData().entries),'clients diverged');
    await rejects(sa.commitDataUpdate(beforeSync,{schema:1,entries:['stale']}),'StaleDataUpdateError');
    const beforePassword=sa.getEnvelope();
    await rejects(sa.changePassword('wrong','Synthetic new password'),'WrongPasswordError');
    check(JSON.stringify(sa.getEnvelope())===JSON.stringify(beforePassword),'wrong password wrote');
    await sa.changePassword(pw,'Synthetic new password');
    check(JSON.stringify(sa.getEnvelope().wrappedKey)!==JSON.stringify(beforePassword.wrappedKey),'password wrapping not changed');
    await sync(sa,'d33-sync-a');await sync(sb,'d33-sync-b');
    // Abort after remote commit, before local sync acknowledgement. The
    // old durable dirty state must remain and retry can reconcile.
    await update(sa,['A','B','base','C']);
    const abort=new AbortController();abortAfterPut=abort;
    let cancelled=false;try{await sync(sa,'d33-sync-a',abort.signal);}catch(e){cancelled=e.name==='AbortError'||e.code==='ABORTED';}
    abortAfterPut=null;check(cancelled,'post-PUT abort not reported');
    const observer=await openIndexedVaultStorage({storagePrefix:'d33-sync-a'});
    try{check(JSON.parse((await observer.read()).snapshot.sync).dirty===true,'aborted ack marked clean');}finally{observer.close();}
    await sync(sa,'d33-sync-a');await sync(sb,'d33-sync-b');
    check(sa.getData().entries.includes('C')&&sb.getData().entries.includes('C'),'retry lost event');
    await sa.close();await sb.close();
    await rejects(openIndexedVaultSession(aOptions),'WrongPasswordError');
    await rejects(openIndexedVaultSession(bOptions),'WrongPasswordError');
    const reopenedA=await openIndexedVaultSession({...aOptions,password:'Synthetic new password'});
    const reopenedB=await openIndexedVaultSession({...bOptions,password:'Synthetic new password'});
    check(JSON.stringify(reopenedA.getData().entries)===JSON.stringify(reopenedB.getData().entries),'durable reopen mismatch');
    check(!JSON.stringify(remote.envelope).includes('"entries"'),'plaintext remote');
    const statusBeforeLoss=await reopenedA.readSyncStatus(),statusMarkerKey=aOptions.storagePrefix+':vault',statusMarker=localStorage.getItem(statusMarkerKey);
    check(statusBeforeLoss.dirty===false,'reopened status not acknowledged');
    localStorage.removeItem(statusMarkerKey);
    try{await rejects(reopenedA.readSyncStatus(),'IndexedVaultStorageError','MIGRATION_MARKER');
      check(reopenedA.getStorageStatus().blocked,'status read did not block on missing marker');}
    finally{localStorage.setItem(statusMarkerKey,statusMarker);}
    await reopenedA.close();await reopenedB.close();
    // Exercise the same remote adapter through explicit DOM controls. A
    // privacy transition after PUT must not publish a clean UI or durable ack.
    const hostOptions={...sessionOptions,storagePrefix:'d33-sync-host'};
    await initializeIndexedVault({...hostOptions,mode:'create',initialData:{schema:1,entries:['host-base']}});
    const configuredHost=await openIndexedVaultSession(hostOptions);
    await configuredHost.updateDeviceSettings(d=>({...d,github:syncSettings}));await configuredHost.close();
    client=hostOptions.storagePrefix;remote=null;
    const root=document.createElement('main');document.body.append(root);
    let ctx,rendered=0;
    const host=createIndexedVaultShellHost({root,startup:createIndexedVaultStartup(hostOptions),
      initialData:()=>({schema:1,entries:[]}),
      sync:{merge,migrate:d=>d,schemaVersion:1,appName:'Synthetic D33'},
      render(node,current){ctx=current;rendered++;node.textContent=current.data.entries.join(',');}});
    const waitFor=async fn=>{for(let i=0;i<240;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error('Sync DOM timeout');};
    await host.start();const form=root.querySelector('form[data-action=open]');form.elements.password.value=pw;form.requestSubmit();
    await waitFor(()=>rendered===1);
    check(ctx.syncConfigured===true,'confirmed sync config missing');
    const beforeStatus={gets,puts};root.querySelector('[data-action=sync-status]').click();
    await waitFor(()=>rendered===2&&root.textContent.includes('wachten op synchronisatie'));
    check(gets===beforeStatus.gets&&puts===beforeStatus.puts,'status read used network');
    const beforeSyncCtx=ctx;
    root.querySelector('[data-action=sync-now]').click();
    await waitFor(()=>root.textContent.includes('Synchronisatie bevestigd.'));
    check(puts===beforeStatus.puts+1,'manual sync did not upload once');
    await rejects(Promise.resolve().then(()=>beforeSyncCtx.data),'IndexedVaultStorageError','SESSION_REQUIRED');
    const change=ctx.update(d=>{d.entries.push('host-private-change');});
    check(!root.textContent.includes('Synchronisatie bevestigd.'),'new mutation retained stale confirmation');
    await change;
    const oldFetch=globalThis.fetch;
    globalThis.fetch=async(url,opt)=>{
      const response=await oldFetch(url,opt);
      if(opt.method==='PUT')window.dispatchEvent(new Event('pagehide'));
      return response;
    };
    const priorPuts=puts;
    try{
      root.querySelector('[data-action=sync-now]').click();
      await waitFor(()=>puts===priorPuts+1);
      const observer=await openIndexedVaultStorage({storagePrefix:client});
      try{await waitFor(()=>root.textContent.includes('Kluis afgeschermd.'));check(JSON.parse((await observer.read()).snapshot.sync).dirty===true,'cancelled host PUT marked clean');}finally{observer.close();}
      check(!root.textContent.includes('host-private-change')&&!root.textContent.includes('Synchronisatie bevestigd.'),'late sync exposed private or acknowledged state');
    }finally{globalThis.fetch=oldFetch;}
    window.dispatchEvent(new Event('pageshow'));
    await waitFor(()=>root.querySelector('section[aria-label="Applicatie"]').hidden===false);
    root.querySelector('[data-action=sync-now]').click();
    await waitFor(()=>root.textContent.includes('Synchronisatie bevestigd.'));
    const settingsChange=ctx.updateAppDeviceSettings(d=>({...d,synthetic:true}));
    check(!root.textContent.includes('Synchronisatie bevestigd.'),'settings mutation retained stale confirmation');
    await settingsChange;
    // Additional app file is read only after confirmed sync from the stored target.
    const normalFetch=globalThis.fetch,extraPath='derived-synthetic.json';
    const extraUrl=networkOrigin.replace(/[^/]+$/,extraPath)+'?ref=main';
    let auxiliaryReads=0,auxiliarySignal,releaseAux,reachAux;
    try{
      globalThis.fetch=async(url,opt)=>{
        if(url!==extraUrl)return normalFetch(url,opt);
        check(opt.method==='GET'&&opt.headers.Authorization==='Bearer synthetic-only','auxiliary request target/credential mismatch');
        auxiliaryReads++;auxiliarySignal=opt.signal;
        check((await (async()=>{const store=await openIndexedVaultStorage({storagePrefix:client});try{return JSON.parse((await store.read()).snapshot.sync).dirty;}finally{store.close();}})())===false,'auxiliary GET before confirmed sync');
        if(releaseAux){reachAux();await new Promise(r=>{releaseAux=r;});}
        return Response.json({sha:'synthetic-derived',encoding:'base64',content:btoa('synthetic text')});
      };
      const beforeAux=gets;
      const extra=await ctx.readSyncFile(extraPath);
      check(extra.sha==='synthetic-derived'&&extra.text==='synthetic text'&&gets>beforeAux&&auxiliaryReads===1,'auxiliary result or prior sync missing');
      await rejects(ctx.readSyncFile('../foreign.json'),'TypeError');
      check(auxiliaryReads===1,'invalid path read');
      let entered;const reached=new Promise(r=>entered=r);reachAux=entered;releaseAux=()=>{};
      const retired=ctx,late=retired.readSyncFile(extraPath);const rejected=rejects(late,'IndexedVaultStorageError','ABORTED');
      await reached;window.dispatchEvent(new Event('pagehide'));
      check(auxiliarySignal.aborted&&!root.textContent.includes('host-private-change'),'auxiliary request not revoked');
      releaseAux();await rejected;
      window.dispatchEvent(new Event('pageshow'));
      await waitFor(()=>root.querySelector('section[aria-label="Applicatie"]').hidden===false);
      await rejects(retired.readSyncFile(extraPath),'IndexedVaultStorageError','SESSION_REQUIRED');
    }finally{globalThis.fetch=normalFetch;}
    // Lock must synchronously revoke exposure and cancel an active sync,
    // without releasing the Web Lock while a request ignores abort.
    let releaseGet,enteredGet;
    const heldGet=new Promise(r=>releaseGet=r),reachedGet=new Promise(r=>enteredGet=r);
    const ordinaryFetch=globalThis.fetch;
    globalThis.fetch=async(url,opt)=>{
      if(opt.method==='GET'){enteredGet(opt.signal);await heldGet;}
      return ordinaryFetch(url,opt);
    };
    const previousCtx=ctx,previousSignal=ctx.getExternalRequestSignal(),beforeLockPuts=puts;
    let locking,finished=false;
    try{
      root.querySelector('[data-action=sync-now]').click();
      const signal=await reachedGet;
      locking=host.lock();check(host.lock()===locking,'duplicate lock request');
      void locking.then(()=>{finished=true;});
      check(signal.aborted&&previousSignal.aborted&&!root.textContent.includes('host-private-change'),'lock intent did not revoke active operation');
      await rejects(Promise.resolve().then(()=>previousCtx.data),'IndexedVaultStorageError','SESSION_REQUIRED');
      await rejects(openIndexedVaultSession(hostOptions),'SessionLockBusyError');
      check(!finished,'lock released before ignored abort settled');
    }finally{releaseGet();globalThis.fetch=ordinaryFetch;}
    await locking;
    check(finished&&puts===beforeLockPuts&&root.textContent.includes('Kluis vergrendeld.'),'lock completed with unexpected PUT or wrong state');
    const reopenedHost=await openIndexedVaultSession(hostOptions);
    check(reopenedHost.getData().entries.includes('host-private-change')&&!(await reopenedHost.readSyncStatus()).dirty,'host retry lost change or ack');
    // Changing only the token retains the target acknowledgement; moving
    // owner/repo/branch/path or disconnecting retires it atomically.
    const originalStatus=await reopenedHost.readSyncStatus();
    const originalSettings=await reopenedHost.getDeviceSettings();
    await reopenedHost.updateDeviceSettings(d=>({...d,github:{...d.github,token:'synthetic-rotated'}}));
    const rotatedStatus=await reopenedHost.readSyncStatus();
    check(!rotatedStatus.dirty&&rotatedStatus.lastSyncAt===originalStatus.lastSyncAt,'same target lost acknowledgement');
    const beforeMove=reopenedHost.getStorageStatus().durableRevision;
    const readSnapshot=async()=>{
      const store=await openIndexedVaultStorage({storagePrefix:hostOptions.storagePrefix});
      try{return await store.read();}finally{store.close();}
    };
    const priorSnapshot=await readSnapshot(),originalPut=IDBObjectStore.prototype.put;
    let mutations=0;
    try{
      IDBObjectStore.prototype.put=function(){throw new DOMException('synthetic quota','QuotaExceededError');};
      await rejects(reopenedHost.updateDeviceSettings(d=>{mutations++;return {...d,github:{...d.github,path:'other-synthetic.json'}};}),'IndexedVaultStorageError','QUOTA');
    }finally{IDBObjectStore.prototype.put=originalPut;}
    check(reopenedHost.getStorageStatus().pending&&reopenedHost.getStorageStatus().durableRevision===beforeMove,'failed connection switch acknowledged');
    const failedSnapshot=await readSnapshot();
    check(JSON.stringify(failedSnapshot)===JSON.stringify(priorSnapshot),'connection settings and sync metadata split across durable records');
    await rejects(reopenedHost.syncNow({settings:syncSettings,merge,migrate:d=>d,schemaVersion:1,appName:'Synthetic D33'}),'IndexedVaultStorageError','PENDING');
    await reopenedHost.retryFlush();
    const moved=await reopenedHost.getDeviceSettings(),movedStatus=await reopenedHost.readSyncStatus(),movedSnapshot=await readSnapshot();
    check(mutations===1&&moved.github.path==='other-synthetic.json'&&moved.github.token==='synthetic-rotated','retry lost or reran connection mutation');
    check(movedStatus.dirty&&movedStatus.lastSyncAt===null&&JSON.parse(movedSnapshot.snapshot.sync).sha===null,'old target acknowledgement survived');
    check(JSON.stringify(moved.__pwaAppSettingsV1)===JSON.stringify(originalSettings.__pwaAppSettingsV1),'connection switch lost app settings');
    await reopenedHost.close();
    const movedReopen=await openIndexedVaultSession(hostOptions);
    check((await movedReopen.getDeviceSettings()).github.path==='other-synthetic.json'&&(await movedReopen.readSyncStatus()).dirty,'moved connection not durable');
    await movedReopen.updateDeviceSettings(d=>({...d,github:null}));
    const removed=await movedReopen.getDeviceSettings(),removedStatus=await movedReopen.readSyncStatus();
    check(removed.github===null&&removedStatus.dirty&&removedStatus.lastSyncAt===null,'disconnect retained old target');
    await movedReopen.close();
    // Reopen the host on the same vault with no connection. All repository
    // checks are intercepted, and saving/removing cannot issue a file PUT.
    await host.start();
    const again=root.querySelector('form[data-action=open]');again.elements.password.value=pw;again.requestSubmit();
    await waitFor(()=>!root.querySelector('section[aria-label="Applicatie"]').hidden);
    let repoChecks=0,publicRepo=true;
    const originalFetch=globalThis.fetch;
    globalThis.fetch=async(url,opt)=>{
      check(url==='https://api.github.com/repos/fixture-only/never-real'&&opt.method==='GET','connection UI attempted file access');
      check(opt.headers.Authorization==='Bearer synthetic-new-token','connection check used unexpected token');
      repoChecks++;return Response.json({private:!publicRepo,default_branch:'main'});
    };
    const openForm=async()=>{
      root.querySelector('[data-action=connection]').click();
      await waitFor(()=>!!root.querySelector('form[data-action=connection-settings]'));
      return root.querySelector('form[data-action=connection-settings]');
    };
    const fill=form=>{
      Object.assign(form.elements.owner,{value:'fixture-only'});
      Object.assign(form.elements.repo,{value:'never-real'});
      Object.assign(form.elements.branch,{value:'main'});
      Object.assign(form.elements.path,{value:'synthetic.json'});
      Object.assign(form.elements.token,{value:'synthetic-new-token'});
    };
    try{
      let form=await openForm();fill(form);
      form.requestSubmit();
      await waitFor(()=>root.textContent.includes('Openbare of onbevestigde repository.'));
      check(repoChecks===1&&form.elements.token.value===''&&!root.textContent.includes('synthetic-new-token'),'token remained visible');
      form=await openForm();check(form.elements.owner.value==='','unconfirmed public connection saved');
      fill(form);window.dispatchEvent(new Event('pagehide'));
      check(form.elements.token.value===''&&form.elements.owner.value==='','retired form retained credentials or destination');
      form.requestSubmit();check(repoChecks===1,'retired connection form performed network request');
      window.dispatchEvent(new Event('pageshow'));
      await waitFor(()=>root.querySelector('section[aria-label="Applicatie"]').hidden===false);
      form=await openForm();fill(form);form.elements.publicOkay.checked=true;form.requestSubmit();
      await waitFor(()=>root.textContent.includes('Verbinding opgeslagen.'));
      check(repoChecks===2,'explicit repository confirmation not checked');
      form=await openForm();
      check(form.elements.owner.value==='fixture-only'&&form.elements.path.value==='synthetic.json'&&form.elements.token.value==='','connection not persisted or token disclosed');
      root.querySelector('[data-action=disconnect]').click();
      check(repoChecks===2&&!!root.querySelector('form[data-action=connection-settings]'),'disconnect without confirmation');
      const confirmation=[...root.querySelectorAll('input[type=checkbox]')].find(input=>input.name!=='publicOkay');
      confirmation.checked=true;root.querySelector('[data-action=disconnect]').click();
      await waitFor(()=>root.textContent.includes('Verbinding verwijderd.'));
      check(repoChecks===2,'disconnect accessed remote');
      await host.lock();
      const last=await openIndexedVaultSession(hostOptions);
      check((await last.getDeviceSettings()).github===null&&last.getData().entries.includes('host-private-change'),'disconnect lost data or persisted config');
      await last.close();
    }finally{globalThis.fetch=originalFetch;}
    await host.dispose();root.remove();

    // Explicitly opted-in foreground automatic sync. It must neither steal
    // a queued mutation's context nor survive a privacy/session transition.
    const autoOptions={...sessionOptions,storagePrefix:'d33-auto-sync-host'};
    await initializeIndexedVault({...autoOptions,mode:'create',initialData:{schema:1,entries:['auto-base']}});
    const autoInitial=await openIndexedVaultSession(autoOptions);
    await autoInitial.updateDeviceSettings(d=>({...d,github:syncSettings,autoSync:true}));await autoInitial.close();
    client=autoOptions.storagePrefix;remote=null;
    const autoRoot=document.createElement('main');document.body.append(autoRoot);
    let autoCtx,autoRenders=0;
    const autoHost=createIndexedVaultShellHost({root:autoRoot,startup:createIndexedVaultStartup(autoOptions),
      initialData:()=>({schema:1,entries:[]}),
      sync:{merge,migrate:d=>d,schemaVersion:1,appName:'Synthetic D33',delaySeconds:0.15},
      render(node,current){autoCtx=current;autoRenders++;node.textContent=current.data.entries.join(',');}});
    const openAuto=async()=>{
      await autoHost.start();const form=autoRoot.querySelector('form[data-action=open]');
      form.elements.password.value=pw;form.requestSubmit();
      await waitFor(()=>autoRoot.querySelector('section[aria-label="Applicatie"]').hidden===false);
    };
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    await openAuto();
    const autoBase={gets,puts};
    await sleep(250);
    check(gets===autoBase.gets&&puts===autoBase.puts,'opening auto host started network without mutation');
    let releaseMutation,startedMutation;
    const heldMutation=new Promise(r=>releaseMutation=r),enteredMutation=new Promise(r=>startedMutation=r);
    const first=autoCtx.update(d=>{d.entries.push('first-auto');});
    const second=autoCtx.update(async d=>{startedMutation();await heldMutation;d.entries.push('second-auto');});
    try{
      await first;await enteredMutation;await sleep(300);
      check(gets===autoBase.gets&&puts===autoBase.puts,'auto sync interrupted queued mutation');
    }finally{releaseMutation();}
    await second;
    await waitFor(()=>autoRoot.textContent.includes('Synchronisatie bevestigd.'));
    check(puts===autoBase.puts+1&&autoRoot.textContent.includes('first-auto,second-auto'),'auto sync did not combine durable mutations');
    await autoCtx.update(d=>{d.entries.push('covered-auto');});
    const beforeCover={gets,puts};
    window.dispatchEvent(new Event('pagehide'));await sleep(300);
    check(gets===beforeCover.gets&&puts===beforeCover.puts,'privacy did not cancel auto timer');
    window.dispatchEvent(new Event('pageshow'));
    await waitFor(()=>autoRoot.querySelector('section[aria-label="Applicatie"]').hidden===false);
    await sleep(200);check(gets===beforeCover.gets&&puts===beforeCover.puts,'resume replayed retired auto timer');
    const changePolicy=async enabled=>{
      autoRoot.querySelector('[data-action=device-policy]').click();
      await waitFor(()=>!!autoRoot.querySelector('form[data-action=device-policy-settings]'));
      const form=autoRoot.querySelector('form[data-action=device-policy-settings]');
      check(form.elements.autoSync.checked===!enabled,'auto policy did not load durable value');
      form.elements.autoSync.checked=enabled;form.requestSubmit();
      await waitFor(()=>autoRoot.textContent.includes('Apparaatinstellingen opgeslagen.'));
      check(gets===beforeCover.gets&&puts===beforeCover.puts,'policy save contacted network');
      autoRoot.querySelector('[data-action=reveal]').click();
      await waitFor(()=>autoRoot.querySelector('section[aria-label="Applicatie"]').hidden===false);
    };
    await changePolicy(false);
    await autoCtx.update(d=>{d.entries.push('disabled-auto');});
    await sleep(300);check(puts===beforeCover.puts&&gets===beforeCover.gets,'disabled auto sync contacted network');
    await changePolicy(true);
    await autoCtx.update(d=>{d.entries.push('locked-auto');});
    await autoHost.lock();await sleep(300);
    check(puts===beforeCover.puts&&gets===beforeCover.gets,'lock allowed stale auto timer');
    const autoReopen=await openIndexedVaultSession(autoOptions);
    check(autoReopen.getData().entries.includes('covered-auto')&&autoReopen.getData().entries.includes('disabled-auto')&&autoReopen.getData().entries.includes('locked-auto')&&(await autoReopen.readSyncStatus()).dirty,'cancelled auto sync lost durable changes or marked clean');
    check((await autoReopen.getDeviceSettings()).autoSync===true&&(await autoReopen.getDeviceSettings()).github.token===syncSettings.token,'policy change did not preserve connection');
    await autoReopen.close();await autoHost.dispose();autoRoot.remove();
    // Device administration is revision-bound and retains the Core ledger.
    const devicesOptions={...sessionOptions,storagePrefix:'d33-sync-devices'};
    const otherDevice='10000000-0000-4000-8000-000000000011',retiredDevice='10000000-0000-4000-8000-000000000012';
    const deletion='entries:synthetic-deleted',stamp=1760000000000;
    await initializeIndexedVault({...devicesOptions,mode:'create',initialData:{schema:1,entries:['devices-base'],
      __pwaSync:{version:1,deletions:{[deletion]:stamp},devices:{
        [otherDevice]:{createdAt:stamp,lastSeenAt:stamp,acknowledged:{[deletion]:stamp}},
        [retiredDevice]:{createdAt:stamp,lastSeenAt:stamp,acknowledged:{},deactivatedAt:stamp+1}
      }}}});
    const deviceSession=await openIndexedVaultSession(devicesOptions);
    await deviceSession.updateDeviceSettings(d=>({...d,github:syncSettings,autoSync:false,autoLockMinutes:0}));
    const originalDevices=await deviceSession.readSyncDevices(),ownId=originalDevices.devices.find(d=>d.current).id;
    const deviceRevision=originalDevices.durableRevision,exactArgs={expectedRevision:deviceRevision,confirmed:true};
    check(originalDevices.devices.length===3&&originalDevices.devices.find(d=>d.id===otherDevice).acknowledgedCount===1,'device list lost registry or acknowledgements');
    await rejects(Promise.resolve().then(()=>deviceSession.deactivateSyncDevice(otherDevice,{...exactArgs,confirmed:false})),'TypeError');
    await rejects(deviceSession.deactivateSyncDevice(otherDevice,{...exactArgs,expectedRevision:'stale'}),'StorageRevisionConflictError');
    check(!deviceSession.getStorageStatus().blocked&&!deviceSession.getStorageStatus().pending,'stale offer falsely classified as external storage conflict');
    for(const id of [ownId,retiredDevice,'unknown'])await rejects(deviceSession.deactivateSyncDevice(id,exactArgs),'Error');
    check(deviceSession.getStorageStatus().durableRevision===deviceRevision,'negative deactivation wrote storage');
    await deviceSession.close();
    client=devicesOptions.storagePrefix;remote=null;
    const devicesRoot=document.createElement('main');document.body.append(devicesRoot);
    let devicesCtx;
    const devicesHost=createIndexedVaultShellHost({root:devicesRoot,startup:createIndexedVaultStartup(devicesOptions),
      initialData:()=>({schema:1,entries:[]}),sync:{merge,migrate:d=>d,schemaVersion:1,appName:'Synthetic D33',
        defaults:{owner:'fixture-default',repo:'default-only',branch:'fixture',path:'default.json'}},
      render(node,current){devicesCtx=current;node.textContent=current.data.entries.join(',');}});
    const descriptor=Object.getOwnPropertyDescriptor(navigator,'onLine'),deviceNetwork={gets,puts};
    const shown=()=>!devicesRoot.querySelector('section[aria-label="Applicatie"]').hidden;
    const openDevices=async()=>{
      devicesRoot.querySelector('[data-action=sync-devices]').click();
      await waitFor(()=>!!devicesRoot.querySelector('[data-action=sync-device-list]'));
      return devicesRoot.querySelector('[data-action=sync-device-list]');
    };
    try{
      Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
      await devicesHost.start();const form=devicesRoot.querySelector('form[data-action=open]');form.elements.password.value=pw;form.requestSubmit();await waitFor(shown);
      devicesRoot.querySelector('[data-action=connection]').click();await waitFor(()=>!!devicesRoot.querySelector('form[data-action=connection-settings]'));
      const connection=devicesRoot.querySelector('form[data-action=connection-settings]');
      check(connection.elements.owner.value===syncSettings.owner&&connection.elements.token.value==='','defaults replaced saved target or exposed token');
      devicesRoot.querySelector('[data-action=cancel-connection]').click();devicesRoot.querySelector('[data-action=reveal]').click();await waitFor(shown);
      let list=await openDevices();
      check(list.querySelectorAll('[data-action=deactivate-device]').length===1&&list.textContent.includes('Verwijderingen bevestigd: 1 van 1')&&!devicesRoot.textContent.includes('devices-base'),'invalid device actions or private payload exposed');
      const stale=list.querySelector('[data-action=deactivate-device]');stale.click();
      check(list.isConnected,'deactivation without confirmation');
      list.querySelector('input').checked=true;window.dispatchEvent(new Event('pagehide'));
      stale.click();check(!list.isConnected&&!list.querySelector('input').checked,'stale device confirmation retained');
      window.dispatchEvent(new Event('pageshow'));await waitFor(shown);
      list=await openDevices();list.querySelector('input').checked=true;
      const confirm=list.querySelector('[data-action=deactivate-device]');confirm.click();confirm.click();
      await waitFor(()=>devicesRoot.textContent.includes('Afmelding lokaal opgeslagen.'));
      check(gets===deviceNetwork.gets&&puts===deviceNetwork.puts,'offline deactivation accessed remote');
      await devicesHost.lock();
      const reopened=await openIndexedVaultSession(devicesOptions);
      try{
        const after=await reopened.readSyncDevices(),data=reopened.getData();
        check(after.devices.find(d=>d.id===otherDevice).deactivatedAt>stamp&&after.devices.find(d=>d.id===retiredDevice).deactivatedAt===stamp+1&&
          data.__pwaSync.deletions[deletion]===stamp&&data.__pwaSync.devices[otherDevice].acknowledged[deletion]===stamp&&
          (await reopened.readSyncStatus()).dirty&&data.entries[0]==='devices-base','deactivation lost ledger, acknowledgements or dirty state');
        await rejects(reopened.deactivateSyncDevice(otherDevice,{expectedRevision:after.durableRevision,confirmed:true}),'Error');
        check(reopened.getStorageStatus().durableRevision===after.durableRevision,'already deactivated device wrote again');
        Object.defineProperty(navigator,'onLine',{configurable:true,value:true});
        await sync(reopened,devicesOptions.storagePrefix);
        check(!(await reopened.readSyncStatus()).dirty&&reopened.getData().__pwaSync.devices[otherDevice].deactivatedAt>stamp,'confirmed sync lost deactivation');
      }finally{await reopened.close();}
      // No configured target: static defaults prefill only, no request.
      await devicesHost.start();const second=devicesRoot.querySelector('form[data-action=open]');second.elements.password.value=pw;second.requestSubmit();await waitFor(shown);
      const saved=await devicesCtx.getDeviceSettings();await devicesCtx.setDeviceSettings({...saved,github:null});
      devicesRoot.querySelector('[data-action=connection]').click();await waitFor(()=>!!devicesRoot.querySelector('form[data-action=connection-settings]'));
      const blank=devicesRoot.querySelector('form[data-action=connection-settings]');
      check(blank.elements.owner.value==='fixture-default'&&blank.elements.repo.value==='default-only'&&blank.elements.branch.value==='fixture'&&blank.elements.path.value==='default.json'&&blank.elements.token.value==='','default destination mapping failed');
      check(gets===deviceNetwork.gets+1&&puts===deviceNetwork.puts+1,'defaults or offline operation created unexpected request');
      await devicesHost.lock();
    }finally{
      if(descriptor)Object.defineProperty(navigator,'onLine',descriptor);else delete navigator.onLine;
      await devicesHost.dispose();devicesRoot.remove();
    }
    // Independent auxiliary-read negatives and data-changing refresh.
    const extraOptions={...sessionOptions,storagePrefix:'d33-extra-sync-negative',
      validatePayload:d=>[1,2].includes(d?.schema)&&Array.isArray(d.entries)&&d.entries.every(x=>typeof x==='string')};
    await initializeIndexedVault({...extraOptions,mode:'create',initialData:{schema:1,entries:['extra-base']}});
    client=extraOptions.storagePrefix;remote=null;
    const extraRoot=document.createElement('main');document.body.append(extraRoot);
    let extraCtx,extraRenders=0,extraReads=0,extraFailure=false,vaultFailure=false;
    const extraHost=createIndexedVaultShellHost({root:extraRoot,startup:createIndexedVaultStartup(extraOptions),
      initialData:()=>({schema:1,entries:[]}),sync:{merge,migrate:d=>d,schemaVersion:1,appName:'Synthetic D33'},
      render(node,current){extraCtx=current;extraRenders++;node.textContent=current.data.entries.join(',');}});
    const extraFetch=globalThis.fetch,derivedPath='negative-derived.json',derivedURL=networkOrigin.replace(/[^/]+$/,derivedPath)+'?ref=main';
    const onlineDescriptor=Object.getOwnPropertyDescriptor(navigator,'onLine');
    const remoteChange=async(schema,entry)=>{
      const source=createVault({storagePrefix:'d33-extra-remote-source',storage:memory(),kdfIterations:100000,validatePayload:extraOptions.validatePayload});
      try{
        await source.importEnvelope(remote.envelope,pw);
        await source.setData({...source.getData(),schema,entries:[...source.getData().entries,entry]});
        remote={sha:'synthetic-'+(++serial),envelope:source.getEnvelope()};
      }finally{await source.dispose();}
    };
    try{
      globalThis.fetch=async(url,opt)=>{
        if(url===derivedURL){extraReads++;return extraFailure?Response.json({message:'Synthetic read failure'},{status:500}):Response.json({sha:'derived',encoding:'base64',content:btoa('derived')});}
        if(vaultFailure&&opt.method==='GET')return Response.json({message:'Synthetic sync failure'},{status:500});
        return extraFetch(url,opt);
      };
      await extraHost.start();const form=extraRoot.querySelector('form[data-action=open]');form.elements.password.value=pw;form.requestSubmit();
      await waitFor(()=>extraRenders===1);
      const noConfig={gets,puts,extraReads};
      check(!extraCtx.syncConfigured&&await extraCtx.readSyncFile(derivedPath)===null,'unconfigured auxiliary read');
      check(gets===noConfig.gets&&puts===noConfig.puts&&extraReads===noConfig.extraReads,'unconfigured read used network');
      const currentSettings=await extraCtx.getDeviceSettings();
      await extraCtx.setDeviceSettings({...currentSettings,github:syncSettings});
      check(extraCtx.syncConfigured,'new confirmed connection not visible');
      Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
      check(await extraCtx.readSyncFile(derivedPath)===null,'offline auxiliary read not null');
      check(gets===noConfig.gets&&puts===noConfig.puts&&extraReads===0,'offline read used network');
      Object.defineProperty(navigator,'onLine',{configurable:true,value:true});
      vaultFailure=true;
      await rejects(extraCtx.readSyncFile(derivedPath),'GitHubError');
      check(extraReads===0&&puts===noConfig.puts,'auxiliary GET after failed sync');
      vaultFailure=false;
      check((await extraCtx.readSyncFile(derivedPath)).text==='derived','initial auxiliary read failed');
      const stableRender=extraRenders;
      await extraCtx.readSyncFile(derivedPath);
      check(extraRenders===stableRender,'metadata-only synchronization rerendered');
      await remoteChange(1,'remote-confirmed');
      await extraCtx.readSyncFile(derivedPath);
      check(extraRenders===stableRender+1&&extraRoot.textContent.includes('remote-confirmed'),'confirmed remote data not rerendered');
      await remoteChange(1,'remote-before-failed-extra');
      extraFailure=true;
      await rejects(extraCtx.readSyncFile(derivedPath),'GitHubError');
      check(extraRenders===stableRender+2&&extraRoot.textContent.includes('remote-before-failed-extra'),'committed remote data stale after auxiliary error');
      extraFailure=false;
      await extraCtx.setDeviceSettings({...await extraCtx.getDeviceSettings(),github:null});
      const disconnected={gets,puts,extraReads};
      check(!extraCtx.syncConfigured&&await extraCtx.readSyncFile(derivedPath)===null,'disconnect did not revoke sync config');
      check(gets===disconnected.gets&&puts===disconnected.puts&&extraReads===disconnected.extraReads,'disconnected read used network');
      await extraCtx.setDeviceSettings({...await extraCtx.getDeviceSettings(),github:syncSettings});
      await extraCtx.readSyncFile(derivedPath);
      await remoteChange(2,'future-schema');
      const future=extraCtx,priorExtra=extraReads,priorPuts=puts;
      await rejects(future.readSyncFile(derivedPath),'UpdateRequiredError');
      check(extraReads===priorExtra&&puts===priorPuts&&!extraRoot.textContent.includes('future-schema')&&extraRoot.querySelector('section[aria-label="Applicatie"]').hidden,'future schema allowed auxiliary read or exposure');
      check(!extraRoot.querySelector('[data-action=reveal]'),'future schema offered reveal');
      await rejects(Promise.resolve().then(()=>future.data),'IndexedVaultStorageError','SESSION_REQUIRED');
      await extraHost.dispose();
    }finally{
      if(onlineDescriptor)Object.defineProperty(navigator,'onLine',onlineDescriptor);else delete navigator.onLine;
      globalThis.fetch=extraFetch;extraRoot.remove();
    }
    // Startup/reconnect sync is explicit lifecycle opt-in, independent
    // of the separate delayed-sync-on-mutation preference.
    const lifeOptions={...sessionOptions,storagePrefix:'d33-sync-lifecycle'};
    await initializeIndexedVault({...lifeOptions,mode:'create',initialData:{schema:1,entries:['lifecycle-base']}});
    const lifeInitial=await openIndexedVaultSession(lifeOptions);
    await lifeInitial.updateDeviceSettings(d=>({...d,github:syncSettings,autoSync:false,autoLockMinutes:0}));await lifeInitial.close();
    client=lifeOptions.storagePrefix;remote=null;
    const lifeRoot=document.createElement('main');document.body.append(lifeRoot);
    let lifeCtx;
    const lifeHost=createIndexedVaultShellHost({root:lifeRoot,startup:createIndexedVaultStartup(lifeOptions),
      initialData:()=>({schema:1,entries:[]}),sync:{merge,migrate:d=>d,schemaVersion:1,appName:'Synthetic D33',lifecycle:true,delaySeconds:0.15},
      render(node,current){lifeCtx=current;node.textContent=current.data.entries.join(',');}});
    const lifeOnlineDescriptor=Object.getOwnPropertyDescriptor(navigator,'onLine'),lifeFetch=globalThis.fetch;
    const lifeOnline=value=>Object.defineProperty(navigator,'onLine',{configurable:true,value});
    const lifeExposed=()=>lifeRoot.querySelector('section[aria-label="Applicatie"]').hidden===false;
    const lifeOpen=async()=>{await lifeHost.start();const form=lifeRoot.querySelector('form[data-action=open]');form.elements.password.value=pw;form.requestSubmit();};
    try{
      lifeOnline(false);const beforeOpen={gets,puts};
      await lifeOpen();await waitFor(lifeExposed);check(gets===beforeOpen.gets&&puts===beforeOpen.puts,'offline opening contacted network');
      let releaseMutation,enterMutation;
      const enteredMutation=new Promise(r=>enterMutation=r);
      const pending=lifeCtx.update(async d=>{enterMutation();await new Promise(r=>releaseMutation=r);d.entries.push('lifecycle-offline-edit');});
      await enteredMutation;lifeOnline(true);window.dispatchEvent(new Event('online'));window.dispatchEvent(new Event('online'));
      await sleep(50);check(gets===beforeOpen.gets&&puts===beforeOpen.puts,'reconnect overtook queued mutation');
      releaseMutation();await pending;
      await waitFor(()=>lifeRoot.textContent.includes('Synchronisatie bevestigd.'));
      check(gets===beforeOpen.gets+1&&puts===beforeOpen.puts+1&&lifeCtx.data.entries.includes('lifecycle-offline-edit'),'reconnect did not sync exactly once after drain');
      await lifeHost.lock();const locked={gets,puts};window.dispatchEvent(new Event('online'));await sleep(50);
      check(gets===locked.gets&&puts===locked.puts,'locked host reconnected');
      let releaseStartup,enterStartup;
      const enteredStartup=new Promise(r=>enterStartup=r);
      globalThis.fetch=async(url,opt)=>{
        if(opt.method==='GET'){enterStartup(opt.signal);await new Promise(r=>releaseStartup=r);}
        return lifeFetch(url,opt);
      };
      await lifeOpen();const startupSignal=await enteredStartup;
      check(!startupSignal.aborted&&!lifeExposed()&&!lifeRoot.textContent.includes('lifecycle-offline-edit'),'startup sync exposed stale payload');
      releaseStartup();await waitFor(()=>lifeRoot.textContent.includes('Synchronisatie bevestigd.'));
      check(lifeExposed()&&gets===locked.gets+1&&puts===locked.puts,'startup did not confirm configured sync with autoSync disabled');
      globalThis.fetch=lifeFetch;
      // Offline transition revokes the active request. No late response
      // may acknowledge or reveal it; privacy/reconnect does not replay.
      let releaseRead,enterRead;
      const enteredRead=new Promise(r=>enterRead=r);
      globalThis.fetch=async(url,opt)=>{
        if(opt.method==='GET'){enterRead(opt.signal);await new Promise(r=>releaseRead=r);}
        return lifeFetch(url,opt);
      };
      const prior=lifeCtx,beforeAbort={puts};
      window.dispatchEvent(new Event('online'));const readSignal=await enteredRead;
      lifeOnline(false);window.dispatchEvent(new Event('offline'));
      check(readSignal.aborted&&!lifeExposed(),'offline did not revoke in-flight lifecycle sync');
      releaseRead();await sleep(100);
      check(puts===beforeAbort.puts&&!lifeExposed()&&!lifeRoot.textContent.includes('Synchronisatie bevestigd.'),'late offline sync acknowledged or revealed');
      await rejects(Promise.resolve().then(()=>prior.data),'IndexedVaultStorageError','SESSION_REQUIRED');
      globalThis.fetch=lifeFetch;lifeRoot.querySelector('[data-action=reveal]').click();await waitFor(lifeExposed);
      // A reconnect queued behind app work is retired on pagehide, even
      // when the app mutator ignores abort and later completes.
      let releaseLate,enterLate;
      const enteredLate=new Promise(r=>enterLate=r);
      const late=lifeCtx.update(async d=>{enterLate();await new Promise(r=>releaseLate=r);d.entries.push('retired-edit');});
      const rejected=rejects(late,'IndexedVaultStorageError','SESSION_REQUIRED');
      await enteredLate;lifeOnline(true);const beforeHide={gets,puts};window.dispatchEvent(new Event('online'));
      window.dispatchEvent(new Event('pagehide'));releaseLate();await rejected;
      window.dispatchEvent(new Event('pageshow'));await waitFor(lifeExposed);await sleep(200);
      check(gets===beforeHide.gets&&puts===beforeHide.puts&&!lifeCtx.data.entries.includes('retired-edit'),'privacy retired reconnect replayed or installed cancelled mutation');
      // Accepted D33 lifecycle: no background/lock request; a fresh
      // foreground decision uses the durable dirty flag or >30s staleness.
      const fresh={gets,puts};
      window.dispatchEvent(new Event('blur'));window.dispatchEvent(new Event('focus'));
      await waitFor(lifeExposed);await sleep(100);
      check(gets===fresh.gets&&puts===fresh.puts,'focus alone created sync');
      await lifeCtx.update(d=>{d.entries.push('return-dirty');});
      const dirty={gets,puts};let enterReturn,releaseReturn;
      const returnEntered=new Promise(r=>enterReturn=r);
      const returnHeld=new Promise(r=>releaseReturn=r);
      globalThis.fetch=async(url,opt)=>{
        if(opt.method==='GET'){enterReturn(opt.signal);await returnHeld;}
        return lifeFetch(url,opt);
      };
      window.dispatchEvent(new Event('pagehide'));
      await sleep(100);
      check(!lifeExposed()&&gets===dirty.gets&&puts===dirty.puts,'background started network');
      window.dispatchEvent(new Event('pageshow'));
      const returnSignal=await returnEntered;
      check(!returnSignal.aborted&&!lifeExposed(),'return exposed before sync');
      window.dispatchEvent(new Event('pageshow'));releaseReturn();
      await waitFor(()=>lifeRoot.textContent.includes('Synchronisatie bevestigd.'));
      check(lifeExposed()&&gets===dirty.gets+1&&puts===dirty.puts+1&&lifeCtx.data.entries.includes('return-dirty'),'dirty return did not sync exactly once');
      globalThis.fetch=lifeFetch;
      const clean={gets,puts};
      window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));
      await waitFor(lifeExposed);await sleep(100);
      check(gets===clean.gets&&puts===clean.puts,'fresh clean return used network');
      const now=Date.now;
      try{
        Date.now=()=>now()+31000;
        window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));
        await waitFor(()=>lifeRoot.textContent.includes('Synchronisatie bevestigd.')&&lifeExposed());
        check(gets===clean.gets+1&&puts===clean.puts,'stale return did not perform one read-only sync');
      }finally{Date.now=now;}
      await lifeCtx.update(d=>{d.entries.push('offline-return-dirty');});
      lifeOnline(false);window.dispatchEvent(new Event('offline'));
      const offlineReturn={gets,puts};
      window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));
      await waitFor(lifeExposed);await sleep(100);
      check(gets===offlineReturn.gets&&puts===offlineReturn.puts&&lifeCtx.data.entries.includes('offline-return-dirty'),'offline return lost durable data or contacted remote');
      await lifeHost.lock();check(gets===offlineReturn.gets&&puts===offlineReturn.puts,'lock started network');
      const durableReturn=await openIndexedVaultSession(lifeOptions);
      try{check(durableReturn.getData().entries.includes('offline-return-dirty')&&(await durableReturn.readSyncStatus()).dirty,'lock lost offline dirty change');}
      finally{await durableReturn.close();}
      await lifeHost.dispose();
    }finally{
      if(lifeOnlineDescriptor)Object.defineProperty(navigator,'onLine',lifeOnlineDescriptor);else delete navigator.onLine;
      globalThis.fetch=lifeFetch;lifeRoot.remove();
    }
  }finally{globalThis.fetch=nativeFetch;}
  // H1 foundation: multiple independent authenticated D33 domains in
  // one runtime. Synthetic role names only; not an app-specific shell.
  {
    const roles=['shared','personal-a','personal-b'];
    const options=roles.map(role=>({storagePrefix:'d33-multi-'+role,password:'Synthetic distinct password '+role,
      kdfIterations:100000,validatePayload:d=>d?.schema===1&&d.role===role&&Array.isArray(d.history)}));
    const originalData=role=>({schema:1,role,history:[{id:role+'-event-1',value:1}],unknown:{keep:role}});
    const captureLegacy=opts=>Object.fromEntries(['vault','sync','device','device-id'].map(suffix=>[suffix,localStorage.getItem(opts.storagePrefix+':'+suffix)]));
    for(let i=0;i<roles.length;i++){
      const opts=options[i],legacy=createVault(opts);
      try{
        await legacy.create(opts.password,originalData(roles[i]));
        legacy.getDeviceId();
        await legacy.setDeviceSettings({syntheticRole:roles[i],syntheticPath:roles[i]+'.json'});
        await legacy.flush();
      }finally{await legacy.dispose();}
    }
    const before=options.map(captureLegacy);
    await initializeIndexedVault({...options[0],mode:'migrate'});
    await initializeIndexedVault({...options[1],mode:'migrate'});
    check(JSON.stringify(captureLegacy(options[2]))===JSON.stringify(before[2]),'unselected personal vault changed during migration');
    check((await inspectIndexedVaultLifecycle(options[2])).state==='legacy','unselected personal vault migrated');
    const readDurable=async opts=>{
      const backend=await openIndexedVaultStorage({storagePrefix:opts.storagePrefix});
      try{return await backend.read();}finally{backend.close();}
    };
    const migrated=await Promise.all(options.slice(0,2).map(readDurable));
    for(let i=0;i<2;i++){
      check(migrated[i].snapshot.envelope===before[i].vault&&migrated[i].snapshot.device===before[i].device&&
        migrated[i].snapshot.sync===before[i].sync&&migrated[i].snapshot.deviceId===before[i]['device-id'],'domain migration lost exact snapshot');
    }
    await rejects(openIndexedVaultSession({...options[1],password:options[0].password}),'WrongPasswordError');
    const shared=await openIndexedVaultSession(options[0]);
    const personal=await openIndexedVaultSession(options[1]);
    try{
      check(shared.getData().role===roles[0]&&personal.getData().role===roles[1],'cross-domain plaintext');
      check((await shared.getDeviceSettings()).syntheticRole===roles[0]&&(await personal.getDeviceSettings()).syntheticRole===roles[1],'cross-domain settings');
      await rejects(openIndexedVaultSession(options[0]),'SessionLockBusyError');
      await rejects(openIndexedVaultSession(options[1]),'SessionLockBusyError');
      await rejects(openIndexedVaultSession(options[2]),'IndexedVaultStorageError','MIGRATION_STAGE');
      const sharedHandle=shared.beginDataUpdate();
      const sharedNext={...sharedHandle.data,history:[...sharedHandle.data.history,{id:'shared-event-2',value:2}]};
      await rejects(personal.commitDataUpdate(sharedHandle,originalData(roles[1])),'StaleDataUpdateError');
      check(JSON.stringify(await readDurable(options[1]))===JSON.stringify(migrated[1]),'foreign handle modified personal vault');
      await shared.commitDataUpdate(sharedHandle,sharedNext);
      const sharedAfter=await readDurable(options[0]);
      check(sharedAfter.revision!==migrated[0].revision&&shared.getData().history.length===2,'shared commit not durable');
      const personalHandle=personal.beginDataUpdate();
      const personalNext={...personalHandle.data,history:[...personalHandle.data.history,{id:'personal-a-event-2',value:3}]};
      const nativePut=IDBObjectStore.prototype.put;let quotaHits=0;
      try{
        IDBObjectStore.prototype.put=function(...args){
          if(this.transaction.db.name==='pwa-core-vault:'+options[1].storagePrefix){
            quotaHits++;throw new DOMException('Synthetic domain quota','QuotaExceededError');
          }
          return nativePut.apply(this,args);
        };
        await rejects(personal.commitDataUpdate(personalHandle,personalNext),'IndexedVaultStorageError','QUOTA');
      }finally{IDBObjectStore.prototype.put=nativePut;}
      check(quotaHits===1&&personal.getStorageStatus().pending&&personal.getStorageStatus().durableRevision===migrated[1].revision,'partial commit status lost');
      check(JSON.stringify(await readDurable(options[1]))===JSON.stringify(migrated[1]),'failed personal write changed durable record');
      check(JSON.stringify(await readDurable(options[0]))===JSON.stringify(sharedAfter)&&!shared.getStorageStatus().pending,'personal failure changed shared record');
      await rejects(Promise.resolve().then(()=>personal.getData()),'IndexedVaultStorageError','PENDING');
      await rejects(personal.close(),'IndexedVaultStorageError','PENDING');
      let retryWrites=0;
      try{
        IDBObjectStore.prototype.put=function(...args){
          if(this.transaction.db.name==='pwa-core-vault:'+options[1].storagePrefix)retryWrites++;
          return nativePut.apply(this,args);
        };
        await personal.retryFlush();
      }finally{IDBObjectStore.prototype.put=nativePut;}
      check(retryWrites===1&&!personal.getStorageStatus().pending&&personal.getData().history.length===2,'personal explicit retry failed');
      check(JSON.stringify(await readDurable(options[0]))===JSON.stringify(sharedAfter),'personal retry changed shared record');
      check(JSON.stringify(captureLegacy(options[2]))===JSON.stringify(before[2])&&await readDurable(options[2])===null,'unselected domain modified');
      const retired=personal.beginDataUpdate();
      await personal.close();
      await rejects(Promise.resolve().then(()=>personal.getData()),'IndexedVaultStorageError','SESSION_REQUIRED');
      check(shared.getData().history.length===2,'closing personal session retired unrelated shared session');
      const reopened=await openIndexedVaultSession(options[1]);
      try{
        await rejects(reopened.commitDataUpdate(retired,personalNext),'StaleDataUpdateError');
        check(JSON.stringify(reopened.getData())===JSON.stringify(personalNext),'personal cold reopen lost exact content');
        check((await reopened.getDeviceSettings()).syntheticRole===roles[1],'personal reopen lost settings');
      }finally{await reopened.close();}
    }finally{
      if(!personal.getStorageStatus().closed){
        if(personal.getStorageStatus().pending)await personal.retryFlush();
        await personal.close();
      }
      await shared.close();
    }
    // A different explicitly authenticated role may now open its own
    // namespace; no automatic migration or credential reuse for that role.
    await initializeIndexedVault({...options[2],mode:'migrate'});
    const third=await openIndexedVaultSession(options[2]);
    const sharedReopen=await openIndexedVaultSession(options[0]);
    try{
      check(JSON.stringify(third.getData())===JSON.stringify(originalData(roles[2])),'third role original history lost');
      check(sharedReopen.getData().history.length===2&&(await sharedReopen.getDeviceSettings()).syntheticRole===roles[0],'shared cold reopen lost content');
      await rejects(openIndexedVaultSession({...options[1],password:options[2].password}),'WrongPasswordError');
    }finally{await sharedReopen.close();await third.close();}
    console.log('D33_MULTI_VAULT_FOUNDATION '+JSON.stringify({exactMigration:true,distinctAuth:true,independentLocks:true,foreignHandleRejected:true,partialCommitPreserved:true,pendingCloseRefused:true,explicitDomainRetry:true,retiredHandleRejected:true,unselectedUntouched:true,roleReopen:true}));
  }
  // H1 integral feasibility fixture: actual Core primitives, test-only
  // orchestration. This is not a production group coordinator or bundle API.
  {
    const c=await import('/js/core/crypto.js');
    const {createFullPairingCode,openFullPairingCode,assertPairingNotUsed}=await import('/js/core/pair.js');
    const {pairingUsedKey}=await import('/js/core/pairing-ui.js');
    const {createClient}=await import('/js/core/github.js');
    const ids=['shared','personal-a','personal-b'];
    const domains=ids.map(id=>({id,storagePrefix:'d33-h1-integral-'+id,kdfIterations:100000,
      password:'Synthetic H1 password '+id,
      validatePayload:d=>d?.schema===1&&d.domain===id&&d.workspace==='synthetic-workspace'&&Array.isArray(d.history),
      github:{owner:'fixture-only',repo:'never-real',branch:'main',path:'synthetic-workspace/'+id+'.json',token:'synthetic-only'}}));
    const sources=[];
    for(const d of domains){
      const vault=createVault({...d,storagePrefix:d.storagePrefix+'-source',storage:memory()});
      await vault.create(d.password,{schema:1,domain:d.id,workspace:'synthetic-workspace',history:[{id:d.id+'-1',value:1}],unknown:{keep:true}});
      sources.push({vault,envelope:vault.getEnvelope(),key:vault.getDataKey(),data:vault.getData()});
    }
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    const read=async d=>{const b=await openIndexedVaultStorage({storagePrefix:d.storagePrefix});try{return await b.read();}finally{b.close();}};
    const sourceKeys=domains.map(d=>d.storagePrefix+':vault');
    const usedKeys=domains.map(d=>pairingUsedKey(d.storagePrefix));
    async function untouched(){
      for(let i=0;i<domains.length;i++){
        check(localStorage.getItem(sourceKeys[i])===null&&localStorage.getItem(usedKeys[i])===null&&await read(domains[i])===null,'preflight changed durable state');
      }
    }
    // Reproduce the two existing legacy record shapes with actual WebCrypto.
    // Mock only the 32-byte PRF result; no authenticator or provider claim.
    const devicePrefix='d33-h1-device-personal-a',label=devicePrefix+':biometric-bundle-prf:v1',info=devicePrefix+':biometric-bundle-kek:v1';
    const prfSalt=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(label)));
    const prf=c.randomBytes(32),hkdfSalt=c.randomBytes(32),credentialId=c.randomBytes(24);
    const kek=await c.secretKey(prf,hkdfSalt,info);
    const bundleKey=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['wrapKey','unwrapKey']);
    const legacyBundle={schema:1,me:'a',keys:{shared:await c.wrapDataKey(sources[0].key,bundleKey),'personal-a':await c.wrapDataKey(sources[1].key,bundleKey)},createdAt:Date.now()};
    const legacyCredential={credentialId:c.bytesToB64(credentialId),prfSalt:c.bytesToB64(prfSalt),hkdfSalt:c.bytesToB64(hkdfSalt),wrapped:await c.wrapDataKey(bundleKey,kek)};
    const frozenBundle=JSON.stringify(legacyBundle),frozenCredential=JSON.stringify(legacyCredential);
    let unwraps=0;
    async function authenticateLegacy(bundle,credential,secret,role='a',context=devicePrefix){
      if(bundle?.schema!==1||bundle.me!==role||!bundle.keys||Object.keys(bundle.keys).sort().join(',')!==['personal-'+role,'shared'].sort().join(','))throw Error('Synthetic bundle scope refused');
      const unlockKek=await c.secretKey(secret,c.b64ToBytes(credential.hkdfSalt),context+':biometric-bundle-kek:v1');
      const key=await crypto.subtle.unwrapKey('raw',c.b64ToBytes(credential.wrapped.data),unlockKek,{name:'AES-GCM',iv:c.b64ToBytes(credential.wrapped.iv)},{name:'AES-GCM',length:256},true,['wrapKey','unwrapKey']);
      const selected=role==='a'?[0,1]:[0,2];
      const verified=[];
      for(const i of selected){
        const dek=await c.unwrapDataKey(bundle.keys[ids[i]],key);unwraps++;
        const value=await c.decryptJSON(sources[i].envelope.payload,dek);
        if(!domains[i].validatePayload(value))throw Error('Synthetic bundle payload refused');
        verified.push(value);
      }
      return verified;
    }
    async function refused(action,message){let failed=false;try{await action();}catch{failed=true;}check(failed,message);}
    try{
      const opened=await authenticateLegacy(legacyBundle,legacyCredential,prf);
      check(unwraps===2&&same(opened,[sources[0].data,sources[1].data]),'legacy bundle did not recover exact two domains');
      await refused(()=>authenticateLegacy(legacyBundle,legacyCredential,prf,'b'),'wrong role accepted');
      await refused(()=>authenticateLegacy({...legacyBundle,keys:{...legacyBundle.keys,'personal-b':legacyBundle.keys['personal-a']}},legacyCredential,prf),'extra role accepted');
      await refused(()=>authenticateLegacy(legacyBundle,legacyCredential,c.randomBytes(32)),'wrong PRF accepted');
      await refused(()=>authenticateLegacy(legacyBundle,legacyCredential,prf,'a','other-workspace-device'),'wrong HKDF namespace accepted');
      await refused(()=>authenticateLegacy({...legacyBundle,keys:{shared:legacyBundle.keys['personal-a'],'personal-a':legacyBundle.keys.shared}},legacyCredential,prf),'swapped DEKs accepted');
      check(JSON.stringify(legacyBundle)===frozenBundle&&JSON.stringify(legacyCredential)===frozenCredential,'legacy wrapping mutated');
      await untouched();
      // Real Core v3 parser, remote envelope decrypt and D33 per-domain
      // import/resume. The preflight below is a test harness, not a TOCTOU-
      // safe production protocol; its reads are not locked as a group.
      const make=(i,patch={},now=Date.now(),key=sources[i].key)=>createFullPairingCode({syncConfig:{...domains[i].github,...patch},context:domains[i].storagePrefix,dataKey:key,now});
      const codes=await Promise.all([make(0),make(1),make(2)]);
      const nativeFetch=globalThis.fetch;
      let gets=0,unexpected=0,failSecond=false;
      globalThis.fetch=async(url,opt)=>{
        const i=domains.findIndex(d=>url==='https://api.github.com/repos/fixture-only/never-real/contents/'+d.github.path+'?ref=main');
        if(i<0||i===2||opt.method!=='GET'||opt.headers.Authorization!=='Bearer synthetic-only'){unexpected++;throw Error('Unexpected synthetic group request');}
        gets++;
        if(i===1&&failSecond)return new Response('',{status:404});
        return Response.json({sha:'synthetic-h1-'+i,encoding:'base64',content:c.bytesToB64(new TextEncoder().encode(JSON.stringify(sources[i].envelope)))});
      };
      async function preflight(inputs){
        if(inputs.length!==2)throw Error('Exactly two selected codes required');
        const decoded=await Promise.all(inputs.map((input,i)=>openFullPairingCode({payload:input,context:domains[i].storagePrefix})));
        if(decoded[0].pairingId===decoded[1].pairingId)throw Error('Duplicate code');
        for(let i=0;i<2;i++){
          const config=decoded[i].syncConfig;
          if(!Object.keys(domains[i].github).every(k=>config[k]===domains[i].github[k]))throw Error('Wrong transport target');
          assertPairingNotUsed(localStorage,decoded[i].pairingId,{storageKey:usedKeys[i]});
          const lifecycle=await inspectIndexedVaultLifecycle(domains[i]);
          if(lifecycle.state!=='empty')throw Error('Existing local domain');
        }
        for(let i=0;i<2;i++){
          const remote=await createClient(decoded[i].syncConfig).getFile();
          if(!remote?.sha||!domains[i].validatePayload(await c.decryptJSON(remote.envelope.payload,decoded[i].dataKey)))throw Error('Wrong remote domain');
        }
      }
      try{
        await refused(()=>preflight([codes[1].payload,codes[0].payload]),'swapped codes accepted');
        await refused(()=>preflight([codes[0].payload,codes[2].payload]),'third role code accepted');
        await refused(()=>preflight([codes[0].payload,codes[0].payload]),'duplicate accepted');
        const wrongTarget=await make(1,{branch:'other'});
        await refused(()=>preflight([codes[0].payload,wrongTarget.payload]),'wrong target accepted');
        const expired=await make(1,{},Date.now()-200000);
        await refused(()=>preflight([codes[0].payload,expired.payload]),'expired code accepted');
        check(gets===0,'invalid codes caused network traffic');
        await untouched();
        const wrongKey=await make(1,{},Date.now(),sources[2].key);
        await refused(()=>preflight([codes[0].payload,wrongKey.payload]),'wrong remote key accepted');
        await untouched();
        failSecond=true;
        await refused(()=>preflight([codes[0].payload,codes[1].payload]),'missing second remote accepted');
        failSecond=false;await untouched();
        await preflight([codes[0].payload,codes[1].payload]);
        await untouched();
        const first=await pairIndexedVault({...domains[0],password:undefined,input:codes[0].payload});
        const confirmed=await read(domains[0]);
        check(confirmed.revision===first.revision&&same(JSON.parse(confirmed.snapshot.envelope),sources[0].envelope),'first paired domain not durable');
        // Real marker interruption after second stage and replay reservation.
        const abort=new AbortController();
        const interruptedStorage={getItem:k=>localStorage.getItem(k),setItem:(k,v)=>{localStorage.setItem(k,v);if(k===sourceKeys[1])abort.abort();}};
        await rejects(pairIndexedVault({...domains[1],password:undefined,input:codes[1].payload,storage:interruptedStorage,signal:abort.signal}),'IndexedVaultStorageError','ABORTED');
        const partial=await inspectIndexedVaultLifecycle(domains[1]);
        check(partial.state==='staged-marked'&&same(await read(domains[0]),confirmed),'partial pairing lost first confirmation or stage');
        await rejects(openIndexedVaultSession(domains[1]),'IndexedVaultStorageError','MIGRATION_STAGE');
        const beforeResumeGets=gets;
        await rejects(pairIndexedVault({...domains[1],password:undefined,input:codes[1].payload,mode:'resume'}),'Error');
        const recoveryCode=await make(1);
        await pairIndexedVault({...domains[1],password:undefined,input:recoveryCode.payload,mode:'resume'});
        check(gets===beforeResumeGets&&same(await read(domains[0]),confirmed),'resume refetched or changed confirmed domain');
        const sessions=[];
        try{
          for(let i=0;i<2;i++)sessions.push(await openIndexedVaultSession(domains[i]));
          for(let i=0;i<2;i++){
            check(same(sessions[i].getData(),sources[i].data),'paired domain payload changed');
            check(same((await sessions[i].getDeviceSettings()).github,domains[i].github),'paired domain target changed');
          }
        }finally{for(const session of sessions.reverse())await session.close();}
        check(localStorage.getItem(sourceKeys[2])===null&&localStorage.getItem(usedKeys[2])===null&&await read(domains[2])===null,'third domain modified');
        check(unexpected===0,'unauthorized or mutating network request');
      }finally{globalThis.fetch=nativeFetch;}
    }finally{
      prf.fill(0);
      for(const source of sources)await source.vault.dispose();
    }
  }
  // H1.5: feasibility of locked preparation and exact staged promotion.
  // This trusted synthetic harness is NOT a persistent group coordinator.
  {
    const c=await import('/js/core/crypto.js');
    const {createFullPairingCode,openFullPairingCode,assertPairingNotUsed,markPairingUsed}=await import('/js/core/pair.js');
    const {pairingUsedKey}=await import('/js/core/pairing-ui.js');
    const {createClient}=await import('/js/core/github.js');
    const ids=['a','b','c'];
    const domains=ids.map(id=>({storagePrefix:'d33-h1-locked-'+id,kdfIterations:100000,
      password:'Synthetic locked fixture '+id,
      validatePayload:d=>d?.schema===1&&d.domain===id&&Array.isArray(d.history),
      target:{owner:'fixture-only',repo:'never-real',branch:'main',path:'locked/'+id+'.json',token:'synthetic-only'}}));
    const sources=[];
    const fields={envelope:'vault',sync:'sync',device:'device',deviceId:'device-id'};
    for(let i=0;i<3;i++){
      const d=domains[i],vault=createVault({...d,storagePrefix:d.storagePrefix+'-source',storage:memory()});
      await vault.create(d.password,{schema:1,domain:ids[i],history:[{id:ids[i]+'-1'}],unknown:{keep:true}});
      sources.push({vault,key:vault.getDataKey(),envelope:vault.getEnvelope(),data:vault.getData()});
    }
    const original=sources.map(s=>structuredClone(s.envelope));
    const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    const originalFetch=globalThis.fetch;
    let gets=0,unexpected=0,changed=false;
    globalThis.fetch=async(url,opt)=>{
      const i=domains.findIndex(d=>url==='https://api.github.com/repos/fixture-only/never-real/contents/'+d.target.path+'?ref=main');
      if(i<0||i>1||opt.method!=='GET'||opt.headers.Authorization!=='Bearer synthetic-only'){unexpected++;throw Error('Unexpected locked fixture request');}
      gets++;
      const envelope=changed?{...original[i],updatedAt:original[i].updatedAt+1}:original[i];
      return Response.json({sha:'synthetic-locked-'+i+(changed?'-changed':''),encoding:'base64',content:c.bytesToB64(new TextEncoder().encode(JSON.stringify(envelope)))});
    };
    const held=[],backends=[];
    const releaseAll=async()=>{for(const b of backends.splice(0).reverse())b.close();for(const h of held.splice(0).reverse())await h.handle.release();};
    const acquire=async()=>{
      try{
        for(let i=0;i<2;i++){
          const lock=createSessionLock(domains[i]),handle=await lock.acquireSessionLock();
          if(!handle)throw new lock.SessionLockBusyError();
          held.push({lock,handle});
          backends.push(await openIndexedVaultStorage(domains[i]));
        }
      }catch(error){await releaseAll();throw error;}
    };
    const inspect=async i=>backends[i].inspect({storage:localStorage,hasSession:held[i].lock.hasSessionLock});
    const sameRecord=(a,b)=>equal(a,b);
    try{
      // Contention on the second domain must release the first without writes.
      const blocker=createSessionLock(domains[1]),blocked=await blocker.acquireSessionLock();
      check(!!blocked,'fixture blocker unavailable');
      try{
        await rejects(acquire(),'SessionLockBusyError');
        const probe=createSessionLock(domains[0]),handle=await probe.acquireSessionLock();
        check(!!handle,'failed acquisition retained earlier lock');await handle.release();
      }finally{await blocked.release();}
      await acquire();
      const epoch={active:true},tickets=[];
      for(let i=0;i<2;i++){
        check((await inspect(i)).state==='empty','fixture destination not empty');
        const competitor=createSessionLock(domains[i]);
        check(await competitor.acquireSessionLock()===null,'competing lock admitted');
        const d=domains[i],code=await createFullPairingCode({syncConfig:d.target,dataKey:sources[i].key,context:d.storagePrefix});
        const decoded=await openFullPairingCode({payload:code.payload,context:d.storagePrefix});
        check(equal(decoded.syncConfig,d.target),'wrong target');
        assertPairingNotUsed(localStorage,decoded.pairingId,{storageKey:pairingUsedKey(d.storagePrefix)});
        const remote=await createClient(decoded.syncConfig).getFile();
        check(remote.sha==='synthetic-locked-'+i,'unexpected prepared sha');
        const m=memory(),v=createVault({...d,storage:m});
        let snapshot;
        try{
          await v.importEnvelopeWithKey(remote.envelope,decoded.dataKey,{syncMeta:{sha:remote.sha,dirty:false,lastSyncAt:Date.now()},deviceSettings:{github:decoded.syncConfig,autoSync:true}});
          v.getDeviceId();await v.flush();
          snapshot=Object.freeze(Object.fromEntries(Object.entries(fields).map(([field,suffix])=>[field,m.getItem(d.storagePrefix+':'+suffix)])));
        }finally{await v.dispose();}
        const verify=async candidate=>{
          if(!epoch.active||Date.now()>=decoded.expiresAt||!held[i]?.lock.hasSessionLock()||!equal(candidate,snapshot))return false;
          const plain=await c.decryptJSON(JSON.parse(candidate.envelope).payload,decoded.dataKey);
          return equal(plain,sources[i].data)&&!!d.validatePayload(plain)&&epoch.active;
        };
        tickets.push(Object.freeze({i,snapshot,verify,pairingId:decoded.pairingId,expiresAt:decoded.expiresAt}));
      }
      check(gets===2&&await backends[0].read()===null&&await backends[1].read()===null,'prepare wrote state');
      // Deliberately change the mock remote response after preparation.
      // No new GET is allowed during stage/promote; use the verified snapshot.
      changed=true;
      const assertLive=()=>{check(epoch.active&&tickets.length===2&&tickets.every(t=>Date.now()<t.expiresAt&&held[t.i].lock.hasSessionLock()),'retired preparation');};
      const stage=async t=>{
        assertLive();
        check((await inspect(t.i)).state==='empty','destination changed after preparation');
        return backends[t.i].stageFresh({storage:localStorage,hasSession:held[t.i].lock.hasSessionLock,snapshot:t.snapshot,verify:t.verify});
      };
      // A stale local source must block promotion before any staging write.
      const markerKey=domains[1].storagePrefix+':vault';
      localStorage.setItem(markerKey,'synthetic-invalid-source');
      try{
        let refused=false;try{for(const t of tickets)check((await inspect(t.i)).state==='empty','destination changed');}catch{refused=true;}
        check(refused&&await backends[0].read()===null&&await backends[1].read()===null,'changed destination admitted');
      }finally{localStorage.removeItem(markerKey);}
      for(const t of tickets)check((await inspect(t.i)).state==='empty','recheck failed');
      const staged=[];
      for(const t of tickets)staged.push(await stage(t));
      check(staged.every((r,i)=>r.state==='staged'&&equal(r.snapshot,tickets[i].snapshot)),'wrong staged snapshot');
      const promote=async t=>{
        assertLive();
        const r=await backends[t.i].read();
        check(r.state==='staged'&&r.revision===staged[t.i].revision&&equal(r.snapshot,t.snapshot),'stale stage');
        markPairingUsed(localStorage,t.pairingId,{storageKey:pairingUsedKey(domains[t.i].storagePrefix)});
        return backends[t.i].activateFresh({storage:localStorage,hasSession:held[t.i].lock.hasSessionLock,verify:t.verify});
      };
      const first=await promote(tickets[0]);
      // Retire the entire in-memory preparation after first confirmation.
      epoch.active=false;
      let retired=false;try{await promote(tickets[1]);}catch{retired=true;}
      check(retired&&sameRecord(await backends[0].read(),first)&&sameRecord(await backends[1].read(),staged[1]),'retired ticket changed durable state');
      check(localStorage.getItem(pairingUsedKey(domains[1].storagePrefix))===null,'retired ticket consumed second code');
      check(gets===2&&unexpected===0,'promotion refetched or mutated remote');
      await releaseAll();
      await rejects(openIndexedVaultSession(domains[1]),'IndexedVaultStorageError','MIGRATION_STAGE');
      // Explicit per-domain password resume uses existing D33 logic. This
      // does not infer a group from arbitrary existing records after restart.
      const resumed=await initializeIndexedVault({...domains[1],mode:'resume'});
      const opened=[];
      try{
        for(let i=0;i<2;i++)opened.push(await openIndexedVaultSession(domains[i]));
        for(let i=0;i<2;i++){
          check(equal(opened[i].getData(),sources[i].data),'exact prepared payload lost');
          check(equal(opened[i].getEnvelope(),original[i]),'prepared envelope changed');
          check(equal((await opened[i].getDeviceSettings()).github,domains[i].target),'prepared settings lost');
        }
        check(opened[0].getStorageStatus().durableRevision===first.revision&&opened[1].getStorageStatus().durableRevision===resumed.revision,'unexpected durable revisions');
      }finally{for(const s of opened.reverse())await s.close();}
      const third=await openIndexedVaultStorage(domains[2]);
      try{check(await third.read()===null&&localStorage.getItem(domains[2].storagePrefix+':vault')===null&&localStorage.getItem(pairingUsedKey(domains[2].storagePrefix))===null,'third domain touched');}
      finally{third.close();}
      check(gets===2&&unexpected===0,'explicit resume refetched or mutated remote');
    }finally{
      await releaseAll();
      globalThis.fetch=originalFetch;
      for(const s of sources)await s.vault.dispose();
    }
  }
  return {lockedPreparationFeasibility:true,integralBundleAndPairingFeasibility:true,multiVaultFoundation:true,openUnavailable:true,openSynchronousFailure:true,openFailureLockReleased:true,nativeBlockedUpgradeAbandoned:true,newerDatabaseRefused:true,domInvalidRecoveryBoundary:true,lockedInvalidRecoveryBoundary:true,domLocalMigrationBoundary:true,domConflictReleaseBoundary:true,conflictReleaseBoundary:true,domSyncLifecycleBoundary:true,domReturnSyncBoundary:true,domAppSettingsBoundary:true,domSettingsPreviewAndDurableRenderBoundary:true,domRecoveryControlBoundary:true,appRetryStorageBoundary:true,domAboutUpdateCheckBoundary:true,domSharedLayoutBoundary:true,domSyncDetailsBoundary:true,domAutoPasskeyBoundary:true,domPasskeyOnboardingBoundary:true,domSyncDevicesBoundary:true,appAuxiliarySyncNegativeBoundary:true,appAuxiliarySyncReadBoundary:true,domPlainExportBoundary:true,replacementInterruptionBoundary:true,domReplacementBoundary:true,stagedReplacementBoundary:true,domDirectMergeBoundary:true,domRegularBackupBoundary:true,domPairLinkBoundary:true,domRestorePreviewBoundary:true,domPairResetBoundary:true,domSecurityBoundary:true,domPolicyCommitRace:true,domDevicePolicyBoundary:true,domAutoSyncBoundary:true,domIdleBoundary:true,domLockIntent:true,domConnectionBoundary:true,atomicSyncTarget:true,domSyncBoundary:true,domRecoveryBoundary:true,domShellHost:true,appContextBoundary:true,startupOfferBoundary:true,syncStatusBoundary:true,shellLifecycleBinding:true,exposureGate:true,resetGeneration:true,resetCleanup:true,resetTombstone:true,resetIntent:true,pairingSession:true,passkeySession:true,startupOrchestration:true,capacityWrites,syncDurableBeforePut:true,syncRetry:true,postPutAbort:true,passwordReopen:true,puts,gets,authenticatedSession:true,durableD30D31D32:true,failedWriteRetry:true,freshCreate:true,freshInterruptedResume:true,missingDatabaseRejected:true,exclusiveSession:true,migrationCutover:true,interruptedResume:true,legacyRejected:true,markerQuotaFailure:true,missingMarkerRejected:true,plainBytes:target,envelopeBytes,staged:true,casRace:true,aborted:true,reopened:true,namespaceIsolation:true,versionchange:true};
 });
 // Keep both documents loaded before disabling networking. The second tab
 // must acquire its own Web Lock and reopen durable state while offline.
 const secondTab=await context.newPage();await secondTab.goto(origin);
 const wire=tab=>tab.evaluate(async()=>{
  const api=await import('/js/core/indexeddb-vault-session.js');
  const storagePrefix='d33-offline-reset-race',password='Synthetic offline password';
  const options={storagePrefix,password,kdfIterations:100000,validatePayload:d=>d?.schema===1};
  globalThis.resetRace={api,options};
 });
 await Promise.all([wire(page),wire(secondTab)]);
 const revision=await page.evaluate(async()=>{
  const {api,options}=globalThis.resetRace;
  const initialized=await api.initializeIndexedVault({...options,mode:'create',initialData:{schema:1,text:'Before reset'}});
  globalThis.resetRace.session=await api.openIndexedVaultSession(options);
  return initialized.revision;
 });
 await context.setOffline(true);
 const blocked=await secondTab.evaluate(async()=>{
  const {api,options}=globalThis.resetRace;
  try{await api.openIndexedVaultSession(options);return false;}
  catch(error){return error.name==='SessionLockBusyError';}
 });
 assert.equal(blocked,true);
 const outcome=await page.evaluate(async()=>{
  const {session}=globalThis.resetRace;
  const prepared=await session.prepareReset();
  return session.confirmReset(prepared.confirmation,{confirmed:true});
 });
 assert.equal(outcome.revision,revision);
 const offlineResult=await secondTab.evaluate(async()=>{
  const {api,options}=globalThis.resetRace;
  const observed=await api.inspectIndexedVaultLifecycle(options);
  await api.resumeIndexedVaultResetCleanup({...options,expectedRevision:observed.revision,resetId:observed.resetId});
  const fresh=await api.initializeIndexedVault({...options,mode:'create',initialData:{schema:1,text:'After reset'}});
  const session=await api.openIndexedVaultSession(options);
  try{return {offline:!navigator.onLine,observed,reopened:session.getData().text,revision:fresh.revision};}
  finally{await session.close();}
 });
 assert.deepEqual(offlineResult.observed,outcome);
 assert.equal(offlineResult.offline,true);
 assert.equal(offlineResult.reopened,'After reset');
 assert.notEqual(offlineResult.revision,revision);
 result.offlineTwoTabReset=true;
 assert.ok(result.envelopeBytes>result.plainBytes);
 console.log('D33_STORAGE_M3B '+JSON.stringify(result));
 console.log('PASS: isolated IndexedDB encrypted record, staged migration and fresh create/recovery, missing DB refusal, legacy refusal, stale CAS, abort, namespace and large reopen; authenticated limited session with durable sync and password change; no shell integration');
 await context.close();
}finally{await browser.close();}


// M4.7: controlled paired browser-process characterization of the read-copy
// optimization. No production data, no runtime toggle or changed performance
// acceptance threshold. Reconstruct the rejected experimental module for this test only.
if(process.platform!=='linux'){
 console.log('D33_MEMORY_COMPARISON '+JSON.stringify({status:'NOT RUN',reason:'Linux procfs measurement required'}));
}else{
 const storagePath='/js/core/indexeddb-vault-storage.js';
 const baselineSource=await readFile('.'+storagePath,'utf8');
 const digest=source=>createHash('sha256').update(source,'utf8').digest('hex');
 const oldHash='952e7756290119233fcc6329dd174dc8076a0e884047b299e0f441ee053c47b5';
 const newHash='afea6e8408393a5d7aa08bfdcf36fb788af21e1ca73eb4cbf685297ae3112601';
 assert.equal(digest(baselineSource),oldHash,'memory baseline source drift');
 let candidateSource=baselineSource;
 function experimentOnce(before,after){
  assert.equal(candidateSource.split(before).length,2,'memory experiment anchor drift');
  candidateSource=candidateSource.replace(before,after);
 }
 experimentOnce('function checkedSnapshot(value){\n  const s=structuredClone(value);','function validateSnapshot(s){');
 experimentOnce('  return s;\n}\nfunction checkedRecord(value){','  return s;\n}\n// Caller-owned write/staging snapshots still need a defensive copy.\nfunction checkedSnapshot(value){return validateSnapshot(structuredClone(value));}\nfunction checkedRecord(value){');
 experimentOnce('  checkedSnapshot(value.snapshot);','  // IDB get() has already deserialized a detached record. Validate every\n  // field without cloning the ciphertext a second time just to discard it.\n  validateSnapshot(value.snapshot);');
 assert.equal(digest(candidateSource),newHash,'memory experiment source is not exact');
 const variants={baseline:baselineSource,candidate:candidateSource};
 const rendererIds=async cdp=>(await cdp.send('SystemInfo.getProcessInfo')).processInfo.filter(p=>p.type==='renderer').map(p=>p.id).sort((a,b)=>a-b);
 async function sample(ids){
  const values=await Promise.all(ids.map(async pid=>{
   const status=await readFile('/proc/'+pid+'/status','utf8');
   const rss=/^VmRSS:\s+(\d+)\s+kB$/m.exec(status),hwm=/^VmHWM:\s+(\d+)\s+kB$/m.exec(status);
   assert.ok(rss&&hwm,'renderer procfs RSS/HWM missing');
   return {pid,rssKiB:Number(rss[1]),hwmKiB:Number(hwm[1])};
  }));
  return {rssKiB:values.reduce((sum,v)=>sum+v.rssKiB,0),processes:values};
 }
 async function trial(variant,size,repeat){
  const probe=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{channel:'chrome'});
  try{
   const ctx=await probe.newContext({serviceWorkers:'block'});
   await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Synthetic memory comparison</title>'});
    if(u.pathname===storagePath)return route.fulfill({contentType:'text/javascript',body:variants[variant]});
    if(/^\/js\/core\/[a-z0-9-]+\.js$/.test(u.pathname))return route.fulfill({contentType:'text/javascript',body:await readFile('.'+u.pathname,'utf8')});
    return route.fulfill({status:404,body:''});
   });
   const page=await ctx.newPage();await page.goto(origin);
   await page.evaluate(async()=>{
    const api=await import('/js/core/indexeddb-vault-session.js');
    const options={storagePrefix:'d33-memory-probe',password:'Synthetic memory probe password',kdfIterations:100000,
     validatePayload:d=>d?.schema===1&&typeof d.text==='string'};
    await api.initializeIndexedVault({...options,mode:'create',initialData:{schema:1,text:'Synthetic memory initial'}});
    const session=await api.openIndexedVaultSession(options);
    await session.updateDeviceSettings(()=>({synthetic:'memory-settings'}));
    await session.close();
    globalThis.memoryFixture={api,options};
   });
   const cdp=await probe.newBrowserCDPSession(),pageCdp=await ctx.newCDPSession(page);
   // Equal explicit GC before the measured operation, not during it.
   await pageCdp.send('HeapProfiler.collectGarbage');
   const ids=await rendererIds(cdp);
   assert.ok(ids.length>0,'no isolated renderer process');
   const initial=await sample(ids);
   let peak=initial.rssKiB,samples=1,done=false,sampleError=null;
   const monitor=(async()=>{
    while(!done){
     try{const reading=await sample(ids);peak=Math.max(peak,reading.rssKiB);samples++;}
     catch(error){sampleError=error;break;}
     await delay(20);
    }
   })();
   let outcome;
   try{
    outcome=await page.evaluate(async size=>{
     const {api,options}=globalThis.memoryFixture;
     const empty={schema:1,text:'D33 capacity '+size+' '};
     const data={...empty,text:empty.text+'x'.repeat(size-JSON.stringify(empty).length)};
     if(new TextEncoder().encode(JSON.stringify(data)).length!==size)throw Error('memory fixture size');
     const start=performance.now(),session=await api.openIndexedVaultSession(options);
     const prior=session.getStorageStatus().durableRevision,wrapping=JSON.stringify(session.getEnvelope().wrappedKey);
     const writeStart=performance.now();
     await session.commitDataUpdate(session.beginDataUpdate(),data);
     const saved=await session.flush(),writeMs=performance.now()-writeStart;
     const env=session.getEnvelope(),envelopeBytes=new TextEncoder().encode(JSON.stringify(env)).length;
     if(saved.durableRevision===prior||session.getStorageStatus().pending||JSON.stringify(env.wrappedKey)!==wrapping)throw Error('memory write not confirmed');
     const marker=localStorage.getItem(options.storagePrefix+':vault');
     await session.close();
     const reopenStart=performance.now(),reopened=await api.openIndexedVaultSession(options);
     try{
      const reopenMs=performance.now()-reopenStart;
      if(reopened.getStorageStatus().durableRevision!==saved.durableRevision||reopened.getData().text!==data.text||
       JSON.stringify(reopened.getEnvelope().wrappedKey)!==wrapping||(await reopened.getDeviceSettings()).synthetic!=='memory-settings'||
       localStorage.getItem(options.storagePrefix+':vault')!==marker)throw Error('memory reopen mismatch');
      return {plainBytes:size,envelopeBytes,writeMs,reopenMs,totalMs:performance.now()-start,exact:true};
     }finally{await reopened.close();}
    },size);
   }finally{done=true;await monitor;}
   if(sampleError)throw sampleError;
   const final=await sample(ids);
   peak=Math.max(peak,final.rssKiB);samples++;
   assert.deepEqual(await rendererIds(cdp),ids,'renderer set changed during measurement');
   assert.equal(outcome.envelopeBytes,size===4197132?5596504:59154632);
   assert.equal(outcome.exact,true);
   const report={variant,repeat,...outcome,rendererCount:ids.length,samples,
    initialRssKiB:initial.rssKiB,peakSampledRssKiB:peak,deltaSampledRssKiB:peak-initial.rssKiB,
    initialPerRendererHwmKiB:initial.processes.map(p=>p.hwmKiB),
    finalPerRendererHwmKiB:final.processes.map(p=>p.hwmKiB)};
   console.log('D33_MEMORY_TRIAL '+JSON.stringify(report));
   return report;
  }finally{await probe.close();}
 }
 const trials=[];
 for(const size of [4197132,44365729]){
  for(let repeat=0;repeat<3;repeat++){
   for(const variant of repeat%2===0?['candidate','baseline']:['baseline','candidate']){
    trials.push(await trial(variant,size,repeat+1));
   }
  }
 }
 const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
 const summary=[];
 for(const size of [4197132,44365729]){
  for(const variant of ['baseline','candidate']){
   const group=trials.filter(t=>t.plainBytes===size&&t.variant===variant);
   assert.equal(group.length,3);
   summary.push({plainBytes:size,variant,n:group.length,
    medianPeakSampledRssKiB:median(group.map(t=>t.peakSampledRssKiB)),
    medianDeltaSampledRssKiB:median(group.map(t=>t.deltaSampledRssKiB)),
    medianWriteMs:median(group.map(t=>t.writeMs)),medianReopenMs:median(group.map(t=>t.reopenMs))});
  }
 }
 console.log('D33_MEMORY_COMPARISON '+JSON.stringify({status:'measured',baselineSha256:oldHash,candidateSha256:newHash,
  method:'Linux renderer aggregate RSS sampled at approximately 20 ms; per-process VmHWM diagnostic; isolated browser per trial',
  trials:trials.length,summary}));
}
