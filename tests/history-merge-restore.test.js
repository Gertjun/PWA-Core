import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createVault,PayloadValidationError} from '../js/core/vault-factory.js';
import {createSync} from '../js/core/sync-factory.js';
import {sameKey,decryptJSON} from '../js/core/crypto.js';
const pw='Synthetic current password',other='Synthetic backup password';
const memory=()=>{const m=new Map();let reject=null;return {get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>{if(reject?.(k))throw Error('fixture storage error');m.set(k,String(v));},removeItem:k=>m.delete(k),snapshot:()=>JSON.stringify([...m]),fail:fn=>{reject=fn;}}};
const data=ids=>({schema:1,events:ids.map(id=>({id,updatedAt:1}))});
const valid=d=>d?.schema===1&&Array.isArray(d.events)&&new Set(d.events.map(e=>e.id)).size===d.events.length;
const union=(a,b)=>{const events=new Map();for(const e of [...a.events,...b.events]){if(events.has(e.id)&&JSON.stringify(events.get(e.id))!==JSON.stringify(e))throw Error('conflict');events.set(e.id,e);}return {schema:1,events:[...events.values()].sort((x,y)=>x.id.localeCompare(y.id))};};
const ids=d=>d.events.map(e=>e.id);
function make(name,{mode='merge',hook=union,storage=memory()}={}){return {storage,v:createVault({storage,storagePrefix:name,kdfIterations:100000,validatePayload:valid,reconcilePayload:hook,restoreMode:mode})};}
const credentials=e=>({kdf:e.kdf,wrappedKey:e.wrappedKey});
const settings={owner:'fixture',repo:'fixture',branch:'main',path:'history.json',token:'synthetic'};
async function sync(v,env){const native=globalThis.fetch;let puts=0,uploaded;globalThis.fetch=async(_url,init)=>{if(init.method==='PUT'){puts++;uploaded=JSON.parse(Buffer.from(JSON.parse(init.body).content,'base64').toString());return Response.json({content:{sha:'new'}});}return Response.json({sha:'remote',encoding:'base64',content:Buffer.from(JSON.stringify(env)).toString('base64')});};try{const result=await createSync({vault:v,appName:'fixture'}).syncNow({settings,merge:union,migrate:d=>d,schemaVersion:1});return {result,puts,uploaded};}catch(e){assert.equal(puts,0);throw e;}finally{globalThis.fetch=native;}}
test('merge restore configuration fails closed, singleton forwards opt-in',async()=>{
 for(const args of [{restoreMode:'invalid'},{restoreMode:'merge'},{restoreMode:'merge',validatePayload:valid},{restoreMode:'merge',reconcilePayload:union}])assert.throws(()=>createVault({storagePrefix:'invalid',kdfIterations:100000,storage:memory(),...args}),/restoreMode|validatePayload/);
 assert.match(await readFile(new URL('../js/core/vault.js',import.meta.url),'utf8'),/restoreMode: APP.restoreMode/);
});
test('older same-key backup never rolls back changed password, retains metadata',async()=>{
 const {v,storage}=make('merge-restore-same');try{await v.create(other,data(['A']));const backup=v.getEnvelope();await v.changePassword(other,pw);await v.setData(data(['A','B']));const before=credentials(v.getEnvelope()),key=v.getDataKey(),meta=v.getSyncMeta();await v.setDeviceSettings({fixture:'local'});storage.setItem('merge-restore-same:biometric','fixture enrollment');const device=storage.getItem('merge-restore-same:device'),rev=v.getRevision();const r=await v.restoreBackup(backup,other);assert.deepEqual(r,{sameKey:true,activeKeyChanged:false,mode:'merge'});assert.equal(v.getRevision(),rev+1);assert.deepEqual(credentials(v.getEnvelope()),before);assert.equal(await sameKey(key,v.getDataKey()),true);assert.deepEqual(ids(v.getData()),['A','B']);assert.equal(v.getSyncMeta().keyDirty,meta.keyDirty);assert.equal(v.getSyncMeta().force,meta.force);assert.equal(storage.getItem('merge-restore-same:device'),device);assert.equal(storage.getItem('merge-restore-same:biometric'),'fixture enrollment');v.lock();await assert.rejects(v.unlockWithPassword(other));await v.unlockWithPassword(pw);assert.deepEqual(ids(v.getData()),['A','B']);assert.deepEqual(await v.getDeviceSettings(),{fixture:'local'});}finally{await v.dispose();}
});
test('different backup key: merge preserves active credentials and remote-only events through normal sync',async()=>{
 const {v}=make('merge-restore-local'),{v:b}=make('merge-restore-source');try{await v.create(pw,data(['A','B']));await b.create(other,data(['A','C']));const before=credentials(v.getEnvelope()),key=v.getDataKey();await v.setData(data(['A','D']));const remote=v.getEnvelope();await v.setData(data(['A','B']));const r=await v.restoreBackup(b.getEnvelope(),other);assert.deepEqual(r,{sameKey:false,activeKeyChanged:false,mode:'merge'});assert.equal(await sameKey(key,v.getDataKey()),true);assert.equal(v.getSyncMeta().force,false);assert.equal(v.getSyncMeta().keyDirty,false);assert.deepEqual(credentials(v.getEnvelope()),before);const result=await sync(v,remote);assert.equal(result.result,'merged');assert.equal(result.puts,1);assert.deepEqual(ids(await decryptJSON(result.uploaded.payload,key)),['A','B','C','D']);assert.deepEqual(credentials(result.uploaded),before);v.lock();await v.unlockWithPassword(pw);assert.deepEqual(ids(v.getData()),['A','B','C','D']);}finally{await v.dispose();await b.dispose();}
});
test('remote with genuinely different key is never overwritten',async()=>{
 const {v}=make('merge-restore-remote'),{v:b}=make('merge-restore-wrong-remote');try{await v.create(pw,data(['A']));await b.create(other,data(['B']));await v.restoreBackup(b.getEnvelope(),other);const rev=v.getRevision();await assert.rejects(sync(v,b.getEnvelope()),/andere sleutel/);assert.equal(v.getRevision(),rev);assert.deepEqual(ids(v.getData()),['A','B']);}finally{await v.dispose();await b.dispose();}
});
for(const [name,hook] of [['throw',()=>{throw Error('fixture')}],['invalid',()=>({schema:2})],['async',async()=>data(['B'])]])test('merge restore '+name+' rejected before storage/revision/credential mutation',async()=>{
 const {v,storage}=make('merge-restore-'+name,{hook});try{await v.create(pw,data(['A']));const before=storage.snapshot(),rev=v.getRevision(),key=v.getDataKey();await assert.rejects(v.restoreBackup(v.getEnvelope(),pw),PayloadValidationError);assert.equal(storage.snapshot(),before);assert.equal(v.getRevision(),rev);assert.equal(v.getDataKey(),key);}finally{await v.dispose();}
});
test('wrong password/corrupt envelope rejected before state change',async()=>{
 const {v,storage}=make('merge-restore-wrong');try{await v.create(pw,data(['A']));const before=storage.snapshot(),rev=v.getRevision();await assert.rejects(v.restoreBackup(v.getEnvelope(),other));await assert.rejects(v.restoreBackup({},pw));assert.equal(storage.snapshot(),before);assert.equal(v.getRevision(),rev);}finally{await v.dispose();}
});
test('concurrent write and lock invalidate pending restore',async()=>{
 const {v}=make('merge-restore-race');try{await v.create(pw,data(['A']));const backup=v.getEnvelope();const task=v.restoreBackup(backup,pw);await v.setData(data(['B']));await assert.rejects(task,/gewijzigd/);assert.deepEqual(ids(v.getData()),['B']);const task2=v.restoreBackup(backup,pw);v.lock();await assert.rejects(task2);await v.unlockWithPassword(pw);assert.deepEqual(ids(v.getData()),['B']);}finally{await v.dispose();}
});
test('failed merge persistence remains pending; retry same snapshot under current key',async()=>{
 const {v,storage}=make('merge-restore-retry'),{v:b}=make('merge-restore-retry-source');try{await v.create(pw,data(['A']));await b.create(other,data(['B']));const before=credentials(v.getEnvelope());storage.fail(k=>k===v.KEYS.vault);await assert.rejects(v.restoreBackup(b.getEnvelope(),other));assert.equal(v.getStorageStatus().pending,true);assert.deepEqual(ids(v.getData()),['A','B']);storage.fail(null);await v.retryFlush();assert.deepEqual(credentials(v.getEnvelope()),before);v.lock();await v.unlockWithPassword(pw);assert.deepEqual(ids(v.getData()),['A','B']);}finally{storage.fail(null);await v.dispose();await b.dispose();}
});
test('explicit replace and default preserve prior credential-adoption contract',async()=>{
 const {v}=make('merge-restore-legacy',{mode:'replace'}),{v:b}=make('merge-restore-legacy-source');try{await v.create(pw,data(['A']));await b.create(other,data(['B']));assert.deepEqual(await v.restoreBackup(b.getEnvelope(),other),{sameKey:false});assert.equal(v.getSyncMeta().force,true);v.lock();await v.unlockWithPassword(other);assert.deepEqual(ids(v.getData()),['A','B']);}finally{await v.dispose();await b.dispose();}
});
