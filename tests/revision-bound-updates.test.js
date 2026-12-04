import test from 'node:test';
import assert from 'node:assert/strict';
import {createVault,PayloadValidationError} from '../js/core/vault-factory.js';
import {createSync} from '../js/core/sync-factory.js';
const pw='Synthetic revision password';
const data=ids=>({schema:1,events:ids.map(id=>({eventId:id}))});
const valid=d=>d?.schema===1&&Array.isArray(d.events)&&d.events.every(e=>typeof e.eventId==='string');
const merge=(a,b)=>({...a,events:[...new Set([...a.events,...b.events].map(e=>e.eventId))].sort().map(eventId=>({eventId}))});
function memory(){const m=new Map();let failing=null;return {get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>{if(k===failing)throw Error('synthetic quota');m.set(k,String(v));},removeItem:k=>m.delete(k),snapshot:()=>JSON.stringify([...m]),fail:k=>{failing=k;}};}
const make=(storage,storagePrefix)=>createVault({storage,storagePrefix,kdfIterations:100000,validatePayload:valid,reconcilePayload:merge,restoreMode:'merge'});
async function fixture(name,run){const s=memory(),v=make(s,name);try{await v.create(pw,data(['A']));await run(v,s);}finally{s.fail(null);await v.dispose();}}
const stale=(v,h,next)=>assert.rejects(v.commitDataUpdate(h,next),e=>e.name==='StaleDataUpdateError');
test('revision-bound snapshot isolated; cancellation, foreign handle and replay rejected without writes',async()=>fixture('guard-happy',async(v,s)=>{
 const before=s.snapshot(),rev=v.getRevision(),h=v.beginDataUpdate();
 h.data.events.push({eventId:'B'});assert.deepEqual(v.getData(),data(['A']));assert.equal(s.snapshot(),before);
 await stale(v,{...h},h.data);assert.equal(v.cancelDataUpdate(h),true);await stale(v,h,h.data);assert.equal(s.snapshot(),before);assert.equal(v.getRevision(),rev);
 const fresh=v.beginDataUpdate();fresh.data.events.push({eventId:'B'});await v.commitDataUpdate(fresh,fresh.data);assert.deepEqual(v.getData(),data(['A','B']));
 await stale(v,fresh,fresh.data);
}));
test('competing updates, external storage and metadata modifications reject stale handles',async()=>fixture('guard-compete',async(v,s)=>{
 let a=v.beginDataUpdate(),b=v.beginDataUpdate();await v.commitDataUpdate(a,data(['A','B']));
 let before=s.snapshot(),rev=v.getRevision();await stale(v,b,data(['A','C']));assert.equal(s.snapshot(),before);assert.equal(v.getRevision(),rev);
 a=v.beginDataUpdate();s.setItem(v.KEYS.sync,JSON.stringify({...v.getSyncMeta(),sha:'changed'}));before=s.snapshot();await stale(v,a,data(['A','C']));assert.equal(s.snapshot(),before);
 a=v.beginDataUpdate();const raw=s.getItem(v.KEYS.vault);s.setItem(v.KEYS.vault,'external fixture');before=s.snapshot();await stale(v,a,data(['A','C']));assert.equal(s.snapshot(),before);s.setItem(v.KEYS.vault,raw);
}));
test('session/key/reset boundaries reject handles; a new session can commit',async()=>fixture('guard-session',async(v,s)=>{
 let h=v.beginDataUpdate();v.lock();await v.unlockWithPassword(pw);let before=s.snapshot();await stale(v,h,data(['A','B']));assert.equal(s.snapshot(),before);
 h=v.beginDataUpdate();await v.changePassword(pw,'Synthetic new password');before=s.snapshot();await stale(v,h,data(['A','B']));assert.equal(s.snapshot(),before);
 h=v.beginDataUpdate();await v.reset();await v.create(pw,data(['New']));before=s.snapshot();await stale(v,h,data(['Old']));assert.equal(s.snapshot(),before);
 h=v.beginDataUpdate();await v.commitDataUpdate(h,data(['New','B']));assert.deepEqual(v.getData(),data(['New','B']));
}));
test('guarded write rejects invalid JSON and payload; metadata failure and persistence retry are distinct',async()=>fixture('guard-failure',async(v,s)=>{
 let before=s.snapshot(),rev=v.getRevision();
 await assert.rejects(v.commitDataUpdate(v.beginDataUpdate(),{schema:1,events:[{eventId:'A'}],bad:undefined}),PayloadValidationError);
 await assert.rejects(v.commitDataUpdate(v.beginDataUpdate(),{schema:2}),PayloadValidationError);
 assert.equal(s.snapshot(),before);assert.equal(v.getRevision(),rev);
 let h=v.beginDataUpdate();s.fail(v.KEYS.sync);await assert.rejects(v.commitDataUpdate(h,data(['A','B'])));assert.equal(s.snapshot(),before);assert.equal(v.getRevision(),rev);s.fail(null);
 h=v.beginDataUpdate();s.fail(v.KEYS.vault);await assert.rejects(v.commitDataUpdate(h,data(['A','B'])));assert.equal(v.getStorageStatus().pending,true);
 assert.throws(()=>v.beginDataUpdate(),e=>e.name==='StaleDataUpdateError');await stale(v,h,data(['A','B']));
 s.fail(null);await v.retryFlush();assert.deepEqual(v.getData(),data(['A','B']));assert.equal(v.getStorageStatus().pending,false);
}));
test('actual two-client encrypted sync during prepared update preserves remote event and rejects stale commit',async()=>{
 const sa=memory(),sb=memory(),a=make(sa,'guard-sync-a'),b=make(sb,'guard-sync-b'),native=globalThis.fetch;
 let remote=null,sha=null,n=0,puts=0;
 const settings={owner:'synthetic',repo:'synthetic',branch:'main',path:'vault.json',token:'synthetic'};
 const opts={settings,merge,migrate:d=>d,schemaVersion:1};
 globalThis.fetch=async(url,o)=>{
  assert.match(url,/^https:\/\/api\.github\.com\/repos\/synthetic\/synthetic\/contents\/vault\.json/);
  if(o.method==='GET')return remote?Response.json({sha,encoding:'base64',content:Buffer.from(JSON.stringify(remote)).toString('base64')}):new Response(null,{status:404});
  const body=JSON.parse(o.body);assert.equal(body.sha??null,sha);remote=JSON.parse(Buffer.from(body.content,'base64').toString('utf8'));sha='fixture-'+(++n);puts++;return Response.json({content:{sha}});
 };
 try{
  await a.create(pw,data(['A']));const syncA=createSync({vault:a,appName:'Synthetic'}),syncB=createSync({vault:b,appName:'Synthetic'});
  await syncA.syncNow(opts);await b.importEnvelopeWithKey(remote,a.getDataKey(),{syncMeta:{sha,dirty:false}});
  const handle=a.beginDataUpdate();await b.commitDataUpdate(b.beginDataUpdate(),data(['A','Remote']));await syncB.syncNow(opts);await syncA.syncNow(opts);
  const bytes=sa.snapshot(),rev=a.getRevision(),count=puts;
  await stale(a,handle,data(['A','Local']));assert.equal(sa.snapshot(),bytes);assert.equal(a.getRevision(),rev);assert.equal(puts,count);
  assert.deepEqual(a.getData().events.map(e=>e.eventId),['A','Remote']);
  const fresh=a.beginDataUpdate();fresh.data.events.push({eventId:'Local'});await a.commitDataUpdate(fresh,fresh.data);await syncA.syncNow(opts);await syncB.syncNow(opts);
  assert.deepEqual(b.getData().events.map(e=>e.eventId).sort(),['A','Local','Remote']);
 }finally{globalThis.fetch=native;await a.dispose();await b.dispose();}
});
test('legacy raw setData unchanged, guarded route requires validator',async()=>{
 const v=createVault({storage:memory(),storagePrefix:'guard-legacy',kdfIterations:100000});
 try{await v.create(pw,data(['A']));assert.throws(()=>v.beginDataUpdate(),/validatePayload/);await v.setData(data(['B']));assert.deepEqual(v.getData(),data(['B']));}finally{await v.dispose();}
});
