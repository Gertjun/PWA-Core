import test from 'node:test';
import assert from 'node:assert/strict';
import { createVault, PayloadValidationError } from '../js/core/vault-factory.js';

function memoryStorage() {
  const values = new Map();
  return { get length(){return values.size}, key:i=>[...values.keys()][i]??null,
    getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k),
    snapshot:()=>JSON.stringify([...values]) };
}
const good = { records:[{id:'one',amount:10}] };
const bad = { records:[{id:'one',amount:-10}] };
const valid = d => Array.isArray(d?.records) && d.records.every(r=>Number.isFinite(r.amount)&&r.amount>=0);
const make=(storage,prefix,validator=valid)=>createVault({storagePrefix:prefix,kdfIterations:100000,storage,validatePayload:validator});
const pw='synthetic test password';

test('EA-06 create and setData reject before any storage or revision change',async()=>{
  const storage=memoryStorage(),v=make(storage,'ea06-local');
  try{
    await assert.rejects(v.create(pw,bad),PayloadValidationError);
    assert.equal(storage.length,0);assert.equal(v.isUnlocked(),false);
    await v.create(pw,good);
    const before=storage.snapshot(),rev=v.getRevision();
    await assert.rejects(v.setData(bad),PayloadValidationError);
    assert.equal(storage.snapshot(),before);assert.equal(v.getRevision(),rev);
    assert.deepEqual(v.getData(),good);
  }finally{await v.dispose()}
});
test('EA-06 validated vault isolates inputs, validator mutations and getData results',async()=>{
  const storage=memoryStorage(),v=make(storage,'ea06-copy',d=>{const ok=valid(d);d.records[0].amount=-99;return ok});
  try{
    const input=structuredClone(good);const creating=v.create(pw,input);input.records[0].amount=-20;await creating;
    assert.deepEqual(v.getData(),good);
    const next=structuredClone(good);const saving=v.setData(next);next.records[0].amount=-30;await saving;
    const exposed=v.getData();exposed.records[0].amount=-40;
    assert.deepEqual(v.getData(),good);
  }finally{await v.dispose()}
});
test('EA-06 password and key import reject invalid payload before writing',async()=>{
  const src=createVault({storagePrefix:'ea06-source',kdfIterations:100000,storage:memoryStorage()});
  const storage=memoryStorage(),dst=make(storage,'ea06-dest');
  try{
    await src.create(pw,bad);
    const envelope=src.getEnvelope(),key=src.getDataKey();
    await assert.rejects(dst.importEnvelope(envelope,pw),PayloadValidationError);
    assert.equal(storage.length,0);assert.equal(dst.isUnlocked(),false);
    await assert.rejects(dst.importEnvelopeWithKey(envelope,key,{deviceSettings:{test:true},syncMeta:{dirty:true}}),PayloadValidationError);
    assert.equal(storage.length,0);assert.equal(dst.isUnlocked(),false);
    await src.setData(good);
    await dst.importEnvelope(src.getEnvelope(),pw);
    assert.deepEqual(dst.getData(),good);
  }finally{await src.dispose();await dst.dispose()}
});
test('EA-06 validator exception, false and asynchronous result fail closed',async()=>{
  for(const [i,validator] of [()=>false,()=>{throw Error('private data')},async()=>true,()=>undefined].entries()){
    const storage=memoryStorage(),v=make(storage,'ea06-fail-'+i,validator);
    try{await assert.rejects(v.create(pw,good),e=>e instanceof PayloadValidationError&&!e.message.includes('private data'));assert.equal(storage.length,0)}
    finally{await v.dispose()}
  }
});

test('EA-06 remote decryption, reconciliation and adoption reject invalid data',async()=>{
 const storage=memoryStorage(),v=make(storage,'ea06-remote');
 try{
  await v.create(pw,good);
  const before=storage.snapshot(),rev=v.getRevision(),env=v.getEnvelope();
  const { encryptJSON }=await import('../js/core/crypto.js');
  const malformed={...env,payload:await encryptJSON(bad,v.getDataKey())};
  await assert.rejects(v.decryptRemote(malformed),PayloadValidationError);
  await assert.rejects(v.adoptRemote(env,bad,'sha',{keepLocal:true}),PayloadValidationError);
  assert.throws(()=>v.reconcileRemoteData(bad,d=>d),PayloadValidationError);
  assert.throws(()=>v.mergeRemoteData(good,d=>d,()=>bad),PayloadValidationError);
  assert.throws(()=>v.reconcileRestoredBackup(bad),PayloadValidationError);
  assert.equal(v.getRevision(),rev);
  assert.deepEqual(v.getData(),good);
  // Device-ID metadata may be initialized by reconciliation; vault bytes must remain intact.
  assert.equal(storage.getItem(v.KEYS.vault),JSON.parse(before).find(([k])=>k===v.KEYS.vault)[1]);
 }finally{await v.dispose()}
});

test('EA-06 invalid existing vault remains locked and export preserves encrypted bytes',async()=>{
 const storage=memoryStorage();
 const legacy=createVault({storagePrefix:'ea06-recovery',kdfIterations:100000,storage});
 await legacy.create(pw,bad);
 const key=legacy.getDataKey(), original=legacy.getEnvelope();
 await legacy.dispose();
 const v=make(storage,'ea06-recovery');
 try{
   const before=storage.snapshot(),rev=v.getRevision();
   await assert.rejects(v.unlockWithPassword(pw),PayloadValidationError);
   await assert.rejects(v.unlockWithKey(key),PayloadValidationError);
   assert.equal(v.isUnlocked(),false);
   assert.equal(v.getRevision(),rev);
   await assert.rejects(v.exportInvalidLocalEnvelope('wrong password'));
   assert.deepEqual(await v.exportInvalidLocalEnvelope(pw),original);
   assert.equal(storage.snapshot(),before);
   assert.equal(v.isUnlocked(),false);
 }finally{await v.dispose()}
});
test('EA-06 invalid historical backup leaves unlocked vault and metadata unchanged',async()=>{
 const storage=memoryStorage(),v=make(storage,'ea06-restore');
 const legacy=createVault({storagePrefix:'ea06-bad-backup',kdfIterations:100000,storage:memoryStorage()});
 try{
   await v.create(pw,good);await legacy.create(pw,bad);
   const before=storage.snapshot(),rev=v.getRevision();
   await assert.rejects(v.restoreBackup(legacy.getEnvelope(),pw),PayloadValidationError);
   assert.equal(storage.snapshot(),before);assert.equal(v.getRevision(),rev);
   assert.deepEqual(v.getData(),good);
   await legacy.setData(good);
   assert.equal((await v.restoreBackup(legacy.getEnvelope(),pw)).sameKey,false);
   assert.equal(valid(v.getData()),true);
 }finally{await legacy.dispose();await v.dispose()}
});

test('CEA-01 and CEA-02 plan is pure and merge executes once per attempt',async()=>{
 const storage=memoryStorage(),v=make(storage,'cea-plan');
 try{
  await v.create(pw,good);
  const before=storage.snapshot(),rev=v.getRevision();
  let calls=0;
  const opts={remoteData:good,remoteSha:'remote',migrate:d=>d,expectedRevision:rev};
  assert.throws(()=>v.planValidatedSync({...opts,merge:()=>{calls++;return bad}}),PayloadValidationError);
  assert.equal(calls,1);assert.equal(storage.snapshot(),before);assert.equal(v.getRevision(),rev);
  calls=0;
  const plan=v.planValidatedSync({...opts,merge:(x,y)=>{calls++;return {...x,...y}}});
  assert.equal(calls,1);assert.equal(storage.snapshot(),before);
  assert.equal(await v.commitValidatedSync(plan,v.getEnvelope(),'remote'),true);
  assert.equal(calls,1);assert.equal(valid(v.getData()),true);
 }finally{await v.dispose()}
});
test('CEA-01 stale sync plan cannot overwrite a concurrent local edit',async()=>{
 const storage=memoryStorage(),v=make(storage,'cea-race');
 try{
  await v.create(pw,good);
  const plan=v.planValidatedSync({remoteData:null,remoteSha:null,migrate:d=>d,merge:a=>a,expectedRevision:v.getRevision()});
  await v.setData({records:[{id:'one',amount:42}]});
  const before=storage.snapshot();
  assert.equal(await v.commitValidatedSync(plan,null,null),false);
  assert.equal(storage.snapshot(),before);assert.equal(v.getData().records[0].amount,42);
 }finally{await v.dispose()}
});

test('CEA-03 concurrent local update during restore is not overwritten',async()=>{
 const storage=memoryStorage(),v=make(storage,'cea-restore-race');
 try{
  await v.create(pw,good);
  const backup=v.getEnvelope();
  const restoring=v.restoreBackup(backup,pw);
  const rejected=assert.rejects(restoring,/tijdens het herstel gewijzigd/);
  const latest={records:[{id:'one',amount:42}]};
  await v.setData(latest);
  await rejected;
  const before=storage.snapshot();
  await v.flush();
  assert.equal(storage.snapshot(),before);
  assert.deepEqual(v.getData(),latest);
  assert.equal(v.getSyncMeta().force,false);
  v.lock();await v.unlockWithPassword(pw);
  assert.deepEqual(v.getData(),latest);
 }finally{await v.dispose()}
});
test('CEA-03 lock during restore prevents reopening the vault',async()=>{
 const storage=memoryStorage(),v=make(storage,'cea-restore-lock');
 try{
  await v.create(pw,good);
  const backup=v.getEnvelope(),before=storage.snapshot();
  const restoring=v.restoreBackup(backup,pw);
  const rejected=assert.rejects(restoring,/vergrendeld/);
  v.lock();await rejected;
  assert.equal(v.isUnlocked(),false);
  assert.equal(storage.snapshot(),before);
 }finally{await v.dispose()}
});

test('EA-06 validated sync rejects invalid remote without PUT and retries after offline',async()=>{
 const storage=memoryStorage(),v=make(storage,'cea-sync-retry');
 const {createSync}=await import('../js/core/sync-factory.js');
 const {encryptJSON}=await import('../js/core/crypto.js');
 const originalFetch=globalThis.fetch;
 let offline=true,puts=0,remote;
 try{
  await v.create(pw,good);
  const envelope=v.getEnvelope();
  remote={...envelope,payload:await encryptJSON(bad,v.getDataKey())};
  globalThis.fetch=async (_url,opts)=>{
   if(offline) throw new TypeError('synthetic offline');
   if(opts.method==='PUT'){puts++;return Response.json({content:{sha:'new-sha'}})}
   return Response.json({sha:'remote-sha',encoding:'base64',content:Buffer.from(JSON.stringify(remote)).toString('base64')});
  };
  const sync=createSync({vault:v,appName:'Synthetic fixture'});
  const opts={settings:{owner:'fixture',repo:'fixture',branch:'main',path:'vault.json',token:'synthetic'},merge:(a,b)=>({...a,...b}),migrate:d=>d};
  const before=storage.snapshot(),rev=v.getRevision();
  await assert.rejects(sync.syncNow(opts),/Geen verbinding/);
  assert.equal(puts,0);assert.equal(storage.snapshot(),before);assert.equal(v.getRevision(),rev);
  offline=false;
  await assert.rejects(sync.syncNow(opts),PayloadValidationError);
  assert.equal(puts,0);assert.equal(storage.snapshot(),before);assert.equal(v.getRevision(),rev);
  remote=envelope;
  assert.equal(await sync.syncNow(opts),'merged');
  assert.equal(puts,1);assert.equal(valid(v.getData()),true);
 }finally{globalThis.fetch=originalFetch;await v.dispose()}
});
test('EA-06 vault without validator retains existing payload contract',async()=>{
 const storage=memoryStorage();
 const v=createVault({storagePrefix:'cea-legacy-contract',kdfIterations:100000,storage});
 try{
  assert.equal(v.hasPayloadValidator(),false);
  await v.create(pw,bad);
  await v.setData({legacy:true});
  v.lock();await v.unlockWithPassword(pw);
  assert.deepEqual(v.getData(),{legacy:true});
 }finally{await v.dispose()}
});

test('EA-06 storage failure prevents upload and allows explicit retry',async()=>{
 const storage=memoryStorage(),v=make(storage,'cea-sync-storage');
 const {createSync}=await import('../js/core/sync-factory.js');
 const originalFetch=globalThis.fetch, originalSet=storage.setItem;
 let fail=false,puts=0;
 try{
  await v.create(pw,good);
  const old=storage.getItem(v.KEYS.vault);
  storage.setItem=(k,value)=>{if(fail&&k===v.KEYS.vault)throw new Error('synthetic quota');originalSet(k,value)};
  globalThis.fetch=async (_url,opts)=>{
   if(opts.method==='PUT'){puts++;return Response.json({content:{sha:'new-sha'}})}
   return new Response(null,{status:404});
  };
  const sync=createSync({vault:v,appName:'Synthetic fixture'});
  const opts={settings:{owner:'fixture',repo:'fixture',branch:'main',path:'vault.json',token:'synthetic'},merge:(a,b)=>({...a,...b}),migrate:d=>d};
  fail=true;
  await assert.rejects(sync.syncNow(opts));
  assert.equal(puts,0);assert.equal(storage.getItem(v.KEYS.vault),old);
  assert.equal(v.getStorageStatus().pending,true);
  fail=false;
  await v.retryFlush();
  assert.equal(await sync.syncNow(opts),'uploaded');
  assert.equal(puts,1);assert.equal(v.getStorageStatus().pending,false);
  assert.equal(v.getSyncMeta().dirty,false);
 }finally{storage.setItem=originalSet;globalThis.fetch=originalFetch;await v.dispose()}
});
test('EA-06 validated plans cover clean, dirty, force and invalid migration',async()=>{
 const storage=memoryStorage(),v=make(storage,'cea-sync-modes');
 try{
  await v.create(pw,good);
  const options={remoteData:null,remoteSha:null,migrate:d=>d,merge:(a,b)=>({...a,...b})};
  const first=v.planValidatedSync({...options,expectedRevision:v.getRevision()});
  assert.equal(first.outcome,'uploaded');
  await v.commitValidatedSync(first,null,null);
  v.markSynced('base',v.getRevision());
  const remote={records:[{id:'one',amount:20}]};
  const plan=(extra={})=>v.planValidatedSync({...options,remoteData:remote,remoteSha:'changed',expectedRevision:v.getRevision(),...extra});
  // Registration/acknowledgement can legitimately make a clean snapshot dirty.
  const clean=plan();
  assert.ok(['downloaded','merged'].includes(clean.outcome));
  const before=storage.snapshot();
  assert.throws(()=>plan({migrate:()=>bad}),PayloadValidationError);
  assert.equal(storage.snapshot(),before);
  await v.setData({records:[{id:'one',amount:42}]});
  assert.equal(plan().outcome,'merged');
  v.updateSyncMeta({force:true});
  assert.equal(plan().outcome,'restored');
  assert.throws(()=>plan({remoteData:bad}),PayloadValidationError);
 }finally{await v.dispose()}
});

test('EA-06 truly clean sync downloads changes and skips unchanged remote',async()=>{
 const storage=memoryStorage(),v=make(storage,'cea-clean-exact');
 const {createSync}=await import('../js/core/sync-factory.js');
 const {encryptJSON}=await import('../js/core/crypto.js');
 const originalFetch=globalThis.fetch, originalNow=Date.now;
 let puts=0,remote=null,sha=null;
 try{
  Date.now=()=>1800000000000;
  await v.create(pw,good);
  globalThis.fetch=async (_url,opts)=>{
   if(opts.method==='PUT'){
    puts++;remote=JSON.parse(Buffer.from(JSON.parse(opts.body).content,'base64').toString('utf8'));
    sha='sha-'+puts;return Response.json({content:{sha}});
   }
   if(!remote)return new Response(null,{status:404});
   return Response.json({sha,encoding:'base64',content:Buffer.from(JSON.stringify(remote)).toString('base64')});
  };
  const sync=createSync({vault:v,appName:'Synthetic fixture'});
  const opts={settings:{owner:'fixture',repo:'fixture',branch:'main',path:'vault.json',token:'synthetic'},merge:()=>{throw new Error('clean sync must not merge')},migrate:d=>d};
  assert.equal(await sync.syncNow(opts),'uploaded');
  assert.equal(v.getSyncMeta().dirty,false);
  assert.equal(await sync.syncNow(opts),'up-to-date');
  assert.equal(puts,1);
  const next={...v.getData(),records:[{id:'one',amount:20}]};
  remote={...remote,payload:await encryptJSON(next,v.getDataKey())};sha='external';
  assert.equal(await sync.syncNow(opts),'downloaded');
  assert.equal(v.getData().records[0].amount,20);
  // D50: the download brought no news for GitHub, so nothing is written back.
  assert.equal(puts,1);assert.equal(v.getSyncMeta().dirty,false);
  assert.equal(await sync.syncNow(opts),'up-to-date');assert.equal(puts,1);
 }finally{Date.now=originalNow;globalThis.fetch=originalFetch;await v.dispose()}
});

test('CEA-08 lock cancels pending password and key unlocks with and without validator',async()=>{
 for(const useValidator of [true,false]){
  const storage=memoryStorage();
  const v=createVault({storagePrefix:'cea-session-'+useValidator,kdfIterations:100000,storage,...(useValidator?{validatePayload:valid}:{})});
  try{
   await v.create(pw,good);
   const key=v.getDataKey(),before=storage.snapshot();
   v.lock();
   const unlocking=v.unlockWithPassword(pw);
   v.lock();
   await assert.rejects(unlocking,/sessie is intussen gewijzigd/);
   assert.equal(v.isUnlocked(),false);
   const byKey=v.unlockWithKey(key);
   v.lock();
   await assert.rejects(byKey,/sessie is intussen gewijzigd/);
   assert.equal(v.isUnlocked(),false);
   await v.unlockWithPassword(pw);
   const reload=v.reloadFromStorage();
   v.lock();
   assert.equal(await reload,false);
   assert.equal(v.isUnlocked(),false);
   assert.equal(storage.snapshot(),before);
   await v.unlockWithPassword(pw);
   assert.deepEqual(v.getData(),good);
  }finally{await v.dispose()}
 }
});

test('CEA-09 imports cannot overwrite concurrent edits or reopen a locked vault',async()=>{
 for(const useValidator of [true,false]){
  const storage=memoryStorage();
  const v=createVault({storagePrefix:'cea-import-race-'+useValidator,kdfIterations:100000,storage,...(useValidator?{validatePayload:valid}:{})});
  const dst=createVault({storagePrefix:'cea-key-import-race-'+useValidator,kdfIterations:100000,storage:memoryStorage(),...(useValidator?{validatePayload:valid}:{})});
  try{
   await v.create(pw,good);
   const env=v.getEnvelope(),key=v.getDataKey();
   const importing=v.importEnvelope(env,pw);
   const rejected=assert.rejects(importing,/sessie is intussen gewijzigd/);
   const latest={records:[{id:'one',amount:42}]};
   await v.setData(latest);await rejected;
   assert.deepEqual(v.getData(),latest);
   const before=storage.snapshot();
   const locking=v.importEnvelope(env,pw);
   v.lock();
   await assert.rejects(locking,/sessie is intussen gewijzigd/);
   assert.equal(v.isUnlocked(),false);
   assert.equal(storage.snapshot(),before);
   const pairing=dst.importEnvelopeWithKey(env,key,{deviceSettings:{test:true},syncMeta:{dirty:true}});
   dst.lock();
   await assert.rejects(pairing,/sessie is intussen gewijzigd/);
   assert.equal(dst.isUnlocked(),false);assert.equal(dst.hasVault(),false);
   await dst.importEnvelopeWithKey(env,key);
   assert.deepEqual(dst.getData(),good);
   await v.unlockWithPassword(pw);
   assert.deepEqual(v.getData(),latest);
  }finally{await dst.dispose();await v.dispose()}
 }
});

test('CEA-10 metadata failure leaves existing vault and revision unchanged before sync retry',async()=>{
 const storage=memoryStorage(),v=make(storage,'cea-meta-failure');
 const {createSync}=await import('../js/core/sync-factory.js');
 const originalFetch=globalThis.fetch, originalSet=storage.setItem;
 let fail=false,puts=0;
 try{
  await v.create(pw,good);
  const old=storage.getItem(v.KEYS.vault),rev=v.getRevision();
  storage.setItem=(k,value)=>{if(fail&&k===v.KEYS.sync)throw new Error('synthetic metadata failure');originalSet(k,value)};
  fail=true;
  const next={records:[{id:'one',amount:42}]};
  await assert.rejects(v.setData(next),/synthetic metadata failure/);
  assert.equal(v.getRevision(),rev);assert.deepEqual(v.getData(),good);
  assert.equal(storage.getItem(v.KEYS.vault),old);
  globalThis.fetch=async (_url,opts)=>{
   if(opts.method==='PUT'){puts++;return Response.json({content:{sha:'new-sha'}})}
   return new Response(null,{status:404});
  };
  const sync=createSync({vault:v,appName:'Synthetic fixture'});
  const opts={settings:{owner:'fixture',repo:'fixture',branch:'main',path:'vault.json',token:'synthetic'},merge:(a,b)=>({...a,...b}),migrate:d=>d};
  await assert.rejects(sync.syncNow(opts),/synthetic metadata failure/);
  assert.equal(puts,0);assert.equal(v.getRevision(),rev);
  assert.equal(storage.getItem(v.KEYS.vault),old);
  fail=false;
  await v.setData(next);
  assert.equal(await sync.syncNow(opts),'uploaded');
  assert.equal(puts,1);assert.equal(v.getSyncMeta().dirty,false);
  assert.equal(v.getData().records[0].amount,42);
 }finally{storage.setItem=originalSet;globalThis.fetch=originalFetch;await v.dispose()}
});
