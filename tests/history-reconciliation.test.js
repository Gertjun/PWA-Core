import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createVault, PayloadValidationError } from '../js/core/vault-factory.js';
import { createSync } from '../js/core/sync-factory.js';
import { encryptJSON, decryptJSON } from '../js/core/crypto.js';
const password='synthetic history password';
const memory=()=>{const m=new Map();return {get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),snapshot:()=>JSON.stringify([...m])}};
const snapshot=(events,records=[])=>({schema:1,appId:'history-fixture',events:events.map(id=>({id,updatedAt:1})),records});
const valid=d=>d?.schema===1&&d.appId==='history-fixture'&&Array.isArray(d.events)&&Array.isArray(d.records)&&d.events.every(e=>typeof e.id==='string')&&new Set(d.events.map(e=>e.id)).size===d.events.length;
const ids=d=>d.events.map(e=>e.id);
function union(a,b){return {...a,events:[...new Map([...a.events,...b.events].map(e=>[e.id,e])).values()].sort((x,y)=>x.id.localeCompare(y.id))};}
const make=(name,hook=union)=>{const storage=memory();return {storage,v:createVault({storage,storagePrefix:name,kdfIterations:100000,validatePayload:valid,reconcilePayload:hook})}};
const settings={owner:'fixture',repo:'fixture',branch:'main',path:'history.json',token:'synthetic'};
async function clean(v){const p=v.planValidatedSync({remoteData:null,remoteSha:null,merge:union,migrate:d=>d,expectedRevision:v.getRevision()});assert.equal(await v.commitValidatedSync(p,null,null),true);await v.flush();v.markSynced('base',v.getRevision());assert.equal(v.getSyncMeta().dirty,false);}
async function fakeSync(v,remote,opts={}){
 const native=globalThis.fetch;let puts=0,uploaded;const env={...v.getEnvelope(),payload:await encryptJSON(remote,v.getDataKey())};
 globalThis.fetch=async(_url,init)=>{if(init.method==='PUT'){puts++;uploaded=JSON.parse(Buffer.from(JSON.parse(init.body).content,'base64').toString());return Response.json({content:{sha:'new-sha'}});}return Response.json({sha:'incoming',encoding:'base64',content:Buffer.from(JSON.stringify(env)).toString('base64')});};
 try{const sync=createSync({vault:v,appName:'history fixture'});const outcome=await sync.syncNow({settings,merge:union,migrate:d=>d,schemaVersion:1,...opts});return {outcome,puts,uploaded};}
 catch(error){assert.equal(puts,0);throw error;}
 finally{globalThis.fetch=native;}
}
test('AC1 opt-in requires validator and singleton forwards contract',async()=>{
 assert.throws(()=>createVault({reconcilePayload:union}),/validatePayload/);
 assert.throws(()=>createVault({reconcilePayload:true,validatePayload:valid}),/reconcilePayload/);
 assert.match(await readFile(new URL('../js/core/vault.js',import.meta.url),'utf8'),/reconcilePayload: APP.reconcilePayload/);
});
test('AC2 restore keeps both histories after persisted reopen, with different backup key',async()=>{
 const calls=[];const {v}=make('reconcile-restore',(a,b,c)=>{calls.push(c.operation);return union(a,b)});const {v:source}=make('reconcile-source');
 try{await v.create(password,snapshot(['A','B']));await source.create('other synthetic password',snapshot(['A','C']));const result=await v.restoreBackup(source.getEnvelope(),'other synthetic password');assert.equal(result.sameKey,false);assert.deepEqual(ids(v.getData()),['A','B','C']);assert.equal(v.getSyncMeta().force,true);v.lock();await v.unlockWithPassword('other synthetic password');assert.deepEqual(ids(v.getData()),['A','B','C']);assert.deepEqual(calls,['restore']);}finally{await v.dispose();await source.dispose();}
});
for(const operation of ['download','force','dirty']){
 test('AC3/4 full mock sync '+operation+' preserves events in memory, storage and PUT',async()=>{
  const calls=[];const {v}=make('reconcile-sync-'+operation,(a,b,c)=>{calls.push(c.operation);return union(a,b)});
  try{await v.create(password,snapshot(['A','B']));if(operation==='download')await clean(v);if(operation==='force')v.updateSyncMeta({force:true,dirty:true});
   const result=await fakeSync(v,snapshot(['A','C']));assert.equal(result.outcome,{download:'downloaded',force:'restored',dirty:'merged'}[operation]);assert.equal(result.puts,1);assert.deepEqual(ids(await decryptJSON(result.uploaded.payload,v.getDataKey())),['A','B','C']);assert.deepEqual(ids(v.getData()),['A','B','C']);v.lock();await v.unlockWithPassword(password);assert.deepEqual(ids(v.getData()),['A','B','C']);assert.deepEqual(calls,operation==='dirty'?[]:[operation]);
  }finally{await v.dispose();}
 });
}
for(const [name,hook] of [['throw',()=>{throw Error('private data')}],['async',async()=>{throw Error('private data')}],['invalid',()=>({schema:1})],['null',()=>null]]){
 test('AC5 '+name+' rejection before restore/sync changes or PUT',async()=>{
  const {v,storage}=make('reconcile-reject-'+name,hook);try{
   await v.create(password,snapshot(['A','B']));await clean(v);const before=storage.snapshot(),rev=v.getRevision();
   await assert.rejects(v.restoreBackup(v.getEnvelope(),password),PayloadValidationError);assert.equal(storage.snapshot(),before);assert.equal(v.getRevision(),rev);
   await assert.rejects(fakeSync(v,snapshot(['A'])),PayloadValidationError);assert.equal(storage.snapshot(),before);assert.equal(v.getRevision(),rev);assert.deepEqual(ids(v.getData()),['A','B']);
  }finally{await v.dispose();}
 });
}
test('AC6 isolated inputs and output, Core ledger remains authoritative',async()=>{
 let returned;const {v}=make('reconcile-isolation',(a,b,c)=>{assert.equal(Object.isFrozen(c),true);a.events.push({id:'B',updatedAt:1});b.__pwaSync={deletions:{'records:live':100}};returned={...a,records:[{id:'gone',updatedAt:1},{id:'live',updatedAt:1}],__pwaSync:b.__pwaSync};return returned;});
 try{await v.create(password,{...snapshot(['A']),__pwaSync:{version:1,devices:{},deletions:{'records:gone':10}}});await clean(v);const p=v.planValidatedSync({remoteData:snapshot(['A']),remoteSha:'incoming',merge:union,migrate:d=>d,expectedRevision:v.getRevision()});assert.deepEqual(ids(v.getData()),['A']);assert.deepEqual(ids(p.next),['A','B']);assert.deepEqual(p.next.records.map(x=>x.id),['live']);returned.events.push({id:'C'});p.next.events=[];assert.equal(await v.commitValidatedSync(p,null,'incoming'),true);assert.deepEqual(ids(v.getData()),['A','B']);assert.equal(await v.commitValidatedSync(p,null,'incoming'),false);
 }finally{await v.dispose();}
});
test('AC7 opt-in cannot bypass replacement policy through direct adoption, create or import',async()=>{
 const {v,storage}=make('reconcile-direct');try{await v.create(password,snapshot(['A','B']));const before=storage.snapshot();const env=v.getEnvelope();await assert.rejects(v.adoptRemote(env,snapshot(['A']),'sha',{keepLocal:true}),/synchronisatieplan/);await assert.rejects(v.create(password,snapshot(['A'])),/herstel/);await assert.rejects(v.importEnvelope(env,password),/herstel/);await assert.rejects(v.unlockWithPassword(password),/ontgrendeld/);assert.equal(storage.snapshot(),before);assert.deepEqual(ids(v.getData()),['A','B']);}finally{await v.dispose();}
});
test('AC1 no hook retains old replacement behavior',async()=>{
 const v=createVault({storage:memory(),storagePrefix:'reconcile-legacy',kdfIterations:100000,validatePayload:valid});try{await v.create(password,snapshot(['A']));const backup=v.getEnvelope();await v.setData(snapshot(['A','B']));await v.restoreBackup(backup,password);assert.deepEqual(ids(v.getData()),['A']);}finally{await v.dispose();}
});

test('AC2/3 local restore then forced sync preserves local-only and remote-only events',async()=>{
 const calls=[];const {v}=make('reconcile-sequence',(a,b,c)=>{calls.push(c.operation);return union(a,b)});
 try{
  await v.create(password,snapshot(['A']));const backup=v.getEnvelope();await v.setData(snapshot(['A','B']));await v.restoreBackup(backup,password);
  assert.deepEqual(ids(v.getData()),['A','B']);assert.equal(v.getSyncMeta().force,true);
  const r=await fakeSync(v,snapshot(['A','C']));assert.equal(r.outcome,'restored');assert.equal(r.puts,1);assert.deepEqual(ids(await decryptJSON(r.uploaded.payload,v.getDataKey())),['A','B','C']);assert.deepEqual(calls,['restore','force']);assert.equal(v.getSyncMeta().force,false);
  v.lock();await v.unlockWithPassword(password);assert.deepEqual(ids(v.getData()),['A','B','C']);
 }finally{await v.dispose();}
});
for(const [name,extra] of [['bigint',()=>1n],['nan',()=>NaN],['undefined',()=>undefined],['date',()=>new Date(0)],['cycle',()=>{const x={};x.x=x;return x}],['sparse',()=>Array(2)],['map',()=>new Map()]]){
 test('AC5 non-JSON result '+name+' rejected before write or PUT',async()=>{
  const {v,storage}=make('reconcile-json-'+name,(a,b)=>({...union(a,b),extra:extra()}));try{
   await v.create(password,snapshot(['A','B']));await clean(v);const before=storage.snapshot(),rev=v.getRevision();
   await assert.rejects(v.restoreBackup(v.getEnvelope(),password),PayloadValidationError);
   await assert.rejects(fakeSync(v,snapshot(['A'])),PayloadValidationError);
   assert.equal(storage.snapshot(),before);assert.equal(v.getRevision(),rev);
  }finally{await v.dispose();}
 });
}
test('AC6 final ledger output is validated before install',async()=>{
 const storage=memory(),strict=d=>valid(d)&&d.records.some(x=>x.id==='required'),v=createVault({storage,storagePrefix:'reconcile-post-ledger',kdfIterations:100000,validatePayload:strict,reconcilePayload:union});
 try{
  const original=snapshot(['A'],[{id:'required',updatedAt:1}]);await v.create(password,original);await clean(v);
  const incoming={...original,__pwaSync:{version:1,devices:{},deletions:{'records:required':5}}};
  const before=storage.snapshot(),rev=v.getRevision();await assert.rejects(fakeSync(v,incoming),PayloadValidationError);assert.equal(storage.snapshot(),before);assert.equal(v.getRevision(),rev);
 }finally{await v.dispose();}
});
test('AC7 stale and forged plan cannot install a replacement',async()=>{
 const {v,storage}=make('reconcile-stale');try{
  await v.create(password,snapshot(['A','B']));await clean(v);const p=v.planValidatedSync({remoteData:snapshot(['A','C']),remoteSha:'incoming',merge:union,migrate:d=>d,expectedRevision:v.getRevision()});
  assert.equal(await v.commitValidatedSync({...p},null,'incoming'),false);
  await v.setData(snapshot(['A','B','D']));const before=storage.snapshot(),rev=v.getRevision();
  assert.equal(await v.commitValidatedSync(p,null,'incoming'),false);assert.equal(storage.snapshot(),before);assert.equal(v.getRevision(),rev);assert.deepEqual(ids(v.getData()),['A','B','D']);
 }finally{await v.dispose();}
});
test('AC7 direct reconciliation helpers respect opt-in',async()=>{
 const calls=[];const {v}=make('reconcile-helpers',(a,b,c)=>{calls.push(c.operation);return union(a,b)});try{
  await v.create(password,snapshot(['A','B']));assert.deepEqual(ids(v.reconcileRemoteData(snapshot(['A','C']),d=>d)),['A','B','C']);assert.deepEqual(ids(v.reconcileRestoredBackup(snapshot(['A','D']))),['A','B','D']);assert.deepEqual(ids(v.getData()),['A','B']);assert.deepEqual(calls,['download','force']);
 }finally{await v.dispose();}
});
test('AC7 reload rejects external replacement without overwriting storage',async()=>{
 const {v,storage}=make('reconcile-reload');try{
  await v.create(password,snapshot(['A','B']));assert.equal(await v.reloadFromStorage(),true);
  const env={...v.getEnvelope(),payload:await encryptJSON(snapshot(['A']),v.getDataKey())};storage.setItem(v.KEYS.vault,JSON.stringify(env));const before=storage.snapshot();
  assert.equal(await v.reloadFromStorage(),false);assert.equal(v.isUnlocked(),false);assert.equal(storage.snapshot(),before);
 }finally{await v.dispose();}
});

test('AC5 dense JSON arrays including multi-digit indices remain valid',async()=>{
 const events=Array.from({length:15},(_,i)=>'E'+String(i).padStart(2,'0'));
 const {v}=make('reconcile-dense-arrays');try{await v.create(password,snapshot(events));const backup=v.getEnvelope();await v.restoreBackup(backup,password);assert.deepEqual(ids(v.getData()),events);}finally{await v.dispose();}
});
