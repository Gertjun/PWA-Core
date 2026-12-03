// WP9.4/H07/H08: exact old and new application modules, separate vaults.
import assert from 'node:assert/strict';
import test from 'node:test';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=resolve(process.env.WP9_APP_ROOT||'.');
const memory=()=>{const m=new Map();return {get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}};
globalThis.localStorage=memory();
const load=(dir,path)=>import(pathToFileURL(resolve(root,dir,path)).href);
const password='synthetic cross-version password';
const cases=[
 {name:'template',schema:1,path:'items',modelOld:'js/app.js',modelNew:'js/items.js',validator:'js/items.js',
  record:(id,t)=>({id,title:'Synthetic '+id,done:false,createdAt:t,updatedAt:t}),edit:(r,v)=>{r.title=v}},
 {name:'energie',schema:5,path:'dagen',modelOld:'js/energie/model.js',modelNew:'js/energie/model.js',validator:'js/energie/payload-validation.js',
  record:(id,t)=>({id:'d:'+id,datum:id,createdAt:t,updatedAt:t,afname:4,terug:0}),edit:(r,v)=>{r.afname=v},ids:['2026-01-01','2026-01-02'],values:[7,9],get:r=>r.afname},
 {name:'games',schema:9,path:'games',modelOld:'js/app.js',modelNew:'js/app.js',validator:'js/payload-validation.js',
  record:(id,t)=>({id,title:'Synthetic '+id,section:'retro',group:'Overig',platforms:['NES'],years:[1985],status:'done',rating:80,finished:'2024-01-01',createdAt:t,updatedAt:t}),edit:(r,v)=>{r.title=v}},
 {name:'mw4',schema:4,path:'loadouts',modelOld:'js/app.js',modelNew:'js/app.js',validator:'js/payload-validation.js',
  record:(id,t)=>({id,name:'Synthetic '+id,createdAt:t,updatedAt:t}),edit:(r,v)=>{r.name=v},get:r=>r.name},
];
for(const c of cases)test(c.name+' exact old/new clients: merge, deletion/restore, future schema barrier',async()=>{
 const nativeFetch=globalThis.fetch,nativeNow=Date.now;
 let t=Date.parse('2026-12-03T12:00:00Z');Date.now=()=>t;
 const oldDir=c.name+'-old',newDir=c.name+'-new';
 let old,newer;
 try{
  const om=await load(oldDir,c.modelOld),nm=await load(newDir,c.modelNew);
  const oldApp=om.app??om,newApp=nm.app??nm;
  const {validatePayload}=await load(newDir,c.validator);
  const ov=await load(oldDir,'js/core/vault-factory.js'),nv=await load(newDir,'js/core/vault-factory.js');
  const os=await load(oldDir,'js/core/sync-factory.js'),ns=await load(newDir,'js/core/sync-factory.js');
  const {encryptJSON}=await load(newDir,'js/core/crypto.js');
  const ids=c.ids??['synthetic-a','synthetic-b'],a=c.record(ids[0],t),b=c.record(ids[1],t);
  const seed=oldApp.migrate({schema:c.schema,[c.path]:[a,b]});
  assert.equal(seed.schema,c.schema);assert.equal(validatePayload(seed),true);
  const val=c.get??(r=>r.title),values=c.values??['Old client edit','New client edit'];
  const oldStorage=memory(),newStorage=memory();
  old=ov.createVault({storagePrefix:'fixture-old',storage:oldStorage,kdfIterations:100000});
  newer=nv.createVault({storagePrefix:'fixture-new',storage:newStorage,kdfIterations:100000,validatePayload});
  const settings={owner:'fixture',repo:'fixture',branch:'main',path:c.name+'.json',token:'synthetic'};
  let remote=null,sha=null,puts=0;
  globalThis.fetch=async (url,opts)=>{
   const u=new URL(url);assert.equal(u.origin,'https://api.github.com');
   assert.equal(u.pathname,'/repos/fixture/fixture/contents/'+settings.path);
   if(opts.method==='GET')return remote?Response.json({sha,encoding:'base64',content:Buffer.from(JSON.stringify(remote)).toString('base64')}):new Response(null,{status:404});
   assert.equal(opts.method,'PUT');const body=JSON.parse(opts.body);
   if((body.sha??null)!==sha)return Response.json({}, {status:409});
   assert.equal(body.branch,'main');remote=JSON.parse(Buffer.from(body.content,'base64').toString('utf8'));sha='fixture-'+(++puts);
   return Response.json({content:{sha}});
  };
  const oldSync=os.createSync({vault:old,appName:c.name+' old'}),newSync=ns.createSync({vault:newer,appName:c.name+' new'});
  const opts=app=>({settings,merge:app.merge.bind(app),migrate:app.migrate.bind(app),schemaVersion:c.schema});
  const so=()=>oldSync.syncNow(opts(oldApp)),sn=()=>newSync.syncNow(opts(newApp));
  await old.create(password,seed);await old.flush();await so();
  await newer.importEnvelope(structuredClone(remote),password);
  await newer.flush();newer.updateSyncMeta({sha,dirty:false,keyDirty:false,force:false});await sn();await so();
  const backup=structuredClone(newer.getEnvelope());
  const record=(v,id)=>v.getData()[c.path].find(r=>r.id===id);
  const change=async(v,id,edit)=>{const d=structuredClone(v.getData());const r=d[c.path].find(x=>x.id===id);assert.ok(r);edit(r);r.updatedAt=++t;await v.setData(d);await v.flush()};
  await change(old,a.id,r=>c.edit(r,values[0]));await change(newer,b.id,r=>c.edit(r,values[1]));
  await so();await sn();await so();
  for(const v of [old,newer]){assert.equal(val(record(v,a.id)),values[0]);assert.equal(val(record(v,b.id)),values[1]);}
  // New client deletes, then the still-offline old client uploads its older edit.
  await change(old,a.id,r=>c.edit(r,values[0]));await change(newer,a.id,r=>{r.deleted=true});
  await sn();await so();await sn();
  const gone=v=>!record(v,a.id)||record(v,a.id).deleted===true;
  assert.ok(gone(old)&&gone(newer),'no stale resurrection');
  // Restore pre-deletion data; the newer deletion ledger must still win.
  await newer.restoreBackup(backup,password);await newer.flush();await sn();await so();await sn();
  assert.ok(gone(old)&&gone(newer),'no resurrection from historical backup');
  assert.equal(val(record(old,b.id)),val(record(newer,b.id)));
  for(const v of [old,newer]){await v.flush();v.lock();await v.unlockWithPassword(password);assert.ok(gone(v));}
  // Inject a valid encrypted payload with an unsupported future app schema.
  const future={...structuredClone(newer.getData()),schema:c.schema+1};
  remote={...structuredClone(newer.getEnvelope()),payload:await encryptJSON(future,newer.getDataKey())};sha='future-schema';
  const before=puts;
  for(const [v,sync] of [[old,so],[newer,sn]]){
   const data=structuredClone(v.getData()),env=JSON.stringify(v.getEnvelope());
   await assert.rejects(sync(),e=>e.name==='UpdateRequiredError');
   assert.equal(puts,before);assert.equal(JSON.stringify(v.getEnvelope()),env);
   assert.deepEqual(v.getData(),data);assert.equal(sha,'future-schema');
  }
  console.log('PASS cross-version '+c.name+' schema '+c.schema+' old/new disjoint edits, deletion/restore, reopen, future schema no PUT');
 }finally{globalThis.fetch=nativeFetch;Date.now=nativeNow;await old?.dispose();await newer?.dispose();}
});
