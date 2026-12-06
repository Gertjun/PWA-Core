import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createVault,PayloadValidationError} from '../js/core/vault-factory.js';
import {sameKey} from '../js/core/crypto.js';
const pw='Synthetic active password',bp='Synthetic backup password';
const snapshot=ids=>({schema:1,events:ids.map(id=>({id,updatedAt:1}))});
const valid=d=>d?.schema===1&&Array.isArray(d.events)&&new Set(d.events.map(e=>e.id)).size===d.events.length;
const union=(a,b)=>snapshot([...new Set([...a.events,...b.events].map(e=>e.id))].sort());
const summary=(a,b,c)=>[{label:'Bestaand',value:a.events.length},{label:'Toegevoegd',value:c.events.length-a.events.length}];
function memory(){const m=new Map();let failing=null;return {get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>{if(failing===k)throw Error('fixture write failure');m.set(k,String(v));},removeItem:k=>m.delete(k),snapshot:()=>JSON.stringify([...m]),fail:k=>{failing=k;}};}
function make(name,fn=summary){const storage=memory();return {storage,v:createVault({storagePrefix:name,kdfIterations:100000,storage,validatePayload:valid,reconcilePayload:union,restoreMode:'merge',summarizeRestore:fn})};}
async function fixture(name,fn,run){const {v,storage}=make(name,fn),{v:b}=make(name+'-backup');try{await v.create(pw,snapshot(['A']));await b.create(bp,snapshot(['B']));await v.setDeviceSettings({fixture:'settings'});await run(v,b,storage);}finally{storage.fail(null);await v.dispose();await b.dispose();}}
test('preview is opt-in merge only; default callers unchanged',async()=>{
 assert.throws(()=>createVault({summarizeRestore:summary}),/summarizeRestore/);
 assert.throws(()=>createVault({restoreMode:'merge',validatePayload:valid,reconcilePayload:union,summarizeRestore:true}),/summarizeRestore/);
 const storage=memory(),v=createVault({storagePrefix:'preview-legacy',kdfIterations:100000,storage});
 try{await v.create(pw,snapshot(['A']));await assert.rejects(v.prepareRestorePreview(v.getEnvelope(),pw),/niet ingeschakeld/);assert.deepEqual(await v.restoreBackup(v.getEnvelope(),pw),{sameKey:true});}finally{await v.dispose();}
});
test('read-only preview, cancel, no direct bypass, one-time exact candidate with independent key',async()=>fixture('preview-happy',summary,async(v,b,s)=>{
 const before=s.snapshot(),rev=v.getRevision(),env=v.getEnvelope(),key=v.getDataKey();
 const preview=await v.prepareRestorePreview(b.getEnvelope(),bp);
 assert.deepEqual(preview.summary,[{label:'Bestaand',value:1},{label:'Toegevoegd',value:1}]);
 assert.deepEqual(Object.keys(preview).sort(),['activeKeyChanged','mode','sameKey','summary']);
 assert.equal(s.snapshot(),before);assert.equal(v.getRevision(),rev);
 await assert.rejects(v.restoreBackup(b.getEnvelope(),bp),/afzonderlijk/);
 await assert.rejects(v.commitRestorePreview({...preview}),/Ongeldig/);
 assert.equal(v.cancelRestorePreview(preview),true);await assert.rejects(v.commitRestorePreview(preview),/Ongeldig/);assert.equal(s.snapshot(),before);
 const second=await v.prepareRestorePreview(b.getEnvelope(),bp);
 assert.deepEqual(await v.commitRestorePreview(second),{sameKey:false,mode:'merge',activeKeyChanged:false});
 assert.deepEqual(v.getData().events.map(e=>e.id),['A','B']);assert.deepEqual(v.getEnvelope().wrappedKey,env.wrappedKey);
 assert.equal(await sameKey(key,v.getDataKey()),true);assert.deepEqual(await v.getDeviceSettings(),{fixture:'settings'});
 assert.equal(v.getSyncMeta().force,true);await assert.rejects(v.commitRestorePreview(second),/Ongeldig/);
 v.lock();await assert.rejects(v.unlockWithPassword(bp));await v.unlockWithPassword(pw);
 assert.deepEqual(v.getData().events.map(e=>e.id),['A','B']);
}));
test('stale preview cannot cross local write, password change, storage change, lock, new plan',async()=>fixture('preview-stale',summary,async(v,b,s)=>{
 const prepare=()=>v.prepareRestorePreview(b.getEnvelope(),bp);
 let p=await prepare();await v.setData(snapshot(['A','C']));await assert.rejects(v.commitRestorePreview(p));
 p=await prepare();const q=await prepare();await assert.rejects(v.commitRestorePreview(p));assert.equal(v.cancelRestorePreview(q),true);
 p=await prepare();const raw=s.getItem(v.KEYS.sync);s.setItem(v.KEYS.sync,'{}');await assert.rejects(v.commitRestorePreview(p),/gewijzigd/);s.setItem(v.KEYS.sync,raw);
 p=await prepare();v.lock();await v.unlockWithPassword(pw);await assert.rejects(v.commitRestorePreview(p));
 p=await prepare();await v.changePassword(pw,'Synthetic new password');await assert.rejects(v.commitRestorePreview(p));
 assert.deepEqual(v.getData().events.map(e=>e.id),['A','C']);
}));
test('wrong password, concurrent mutation and invalid summary do not install candidate',async()=>{
 await fixture('preview-wrong',summary,async(v,b,s)=>{
  const before=s.snapshot();await assert.rejects(v.prepareRestorePreview(b.getEnvelope(),'wrong'));assert.equal(s.snapshot(),before);
  const preparation=v.prepareRestorePreview(b.getEnvelope(),bp);const rejection=assert.rejects(preparation);await v.setData(snapshot(['A','C']));await rejection;
  assert.deepEqual(v.getData().events.map(e=>e.id),['A','C']);
 });
 for(const [i,fn] of [()=>Promise.resolve([]),()=>[{label:'bad\nline',value:1}],()=>[{label:'x',value:Infinity}],()=>[{label:'x',value:1,extra:true}]].entries()){
  await fixture('preview-invalid-'+i,fn,async(v,b,s)=>{const before=s.snapshot(),rev=v.getRevision();await assert.rejects(v.prepareRestorePreview(b.getEnvelope(),bp),PayloadValidationError);assert.equal(s.snapshot(),before);assert.equal(v.getRevision(),rev);});
 }
});
test('callback isolated from exact stored candidate; metadata failure and pending retry',async()=>fixture('preview-storage',(a,b,c)=>{a.events.length=0;b.events.length=0;c.events.length=0;return [{label:'Test',value:1}];},async(v,b,s)=>{
 let p=await v.prepareRestorePreview(b.getEnvelope(),bp);const before=s.snapshot(),rev=v.getRevision();
 s.fail(v.KEYS.sync);await assert.rejects(v.commitRestorePreview(p));assert.equal(s.snapshot(),before);assert.equal(v.getRevision(),rev);
 s.fail(null);p=await v.prepareRestorePreview(b.getEnvelope(),bp);s.fail(v.KEYS.vault);await assert.rejects(v.commitRestorePreview(p));
 assert.equal(v.getStorageStatus().pending,true);assert.deepEqual(v.getData().events.map(e=>e.id),['A','B']);
 await assert.rejects(v.prepareRestorePreview(b.getEnvelope(),bp),/lokale opslag/);
 s.fail(null);await v.retryFlush();assert.equal(v.getStorageStatus().pending,false);v.lock();await v.unlockWithPassword(pw);assert.deepEqual(v.getData().events.map(e=>e.id),['A','B']);
}));
test('shell opt-in confirmation is after preparation and cancellation precedes sync',async()=>{
 const shell=await readFile(new URL('../js/core/shell-legacy.js',import.meta.url),'utf8');
 const block=shell.slice(shell.indexOf("const previewEnabled"),shell.indexOf("  // Updates",shell.indexOf("const previewEnabled")));
 assert.ok(block.indexOf('prepareRestorePreview')<block.indexOf('window.confirm(confirmation +'));
 assert.ok(block.indexOf('window.confirm(confirmation +')<block.indexOf('commitRestorePreview'));
 assert.ok(block.indexOf('finally { vault.cancelRestorePreview')<block.indexOf('runSync({ quiet: true })'));
});

test('preview TTL: just before boundary succeeds, exact boundary and later fail without writes',async()=>fixture('preview-ttl',summary,async(v,b,s)=>{
 const realNow=Date.now;let clock=1_800_000_000_000;
 try{
  Date.now=()=>clock;
  let p=await v.prepareRestorePreview(b.getEnvelope(),bp);
  const bytes=s.snapshot(),rev=v.getRevision();
  clock+=300000;
  await assert.rejects(v.commitRestorePreview(p),/verlopen/);
  assert.equal(s.snapshot(),bytes);assert.equal(v.getRevision(),rev);
  await assert.rejects(v.commitRestorePreview(p),/Ongeldig/);
  p=await v.prepareRestorePreview(b.getEnvelope(),bp);clock+=300001;
  await assert.rejects(v.commitRestorePreview(p),/verlopen/);
  assert.equal(s.snapshot(),bytes);assert.equal(v.getRevision(),rev);
  p=await v.prepareRestorePreview(b.getEnvelope(),bp);clock+=299999;
  await v.commitRestorePreview(p);
  assert.deepEqual(v.getData().events.map(e=>e.id),['A','B']);
 }finally{Date.now=realNow;}
}));
