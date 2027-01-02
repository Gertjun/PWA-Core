// Synthetic fixture only: a real HTTP origin, service worker precache,
// closed first document, offline fresh navigation, encrypted IDB reopen.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
const manifest=JSON.parse(await readFile('core-manifest.json','utf8'));
// createNav always requests this app-owned icon, even when the static
// test header uses a data URI. Real Template SW precaches the icon.
const iconPath='/icons/icon-192.png';
const syntheticIcon=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a66kAAAAASUVORK5CYII=','base64');
const assets=['/','/fixture.js','/entry.html','/js/config.js','/js/main.js','/js/app.js',iconPath,...manifest.allowlist.map(p=>'/'+p)];
const template=await readFile('tests/browser-pairing/index.html','utf8');
const entryConfig=`export const APP={name:'Synthetic offline entry',version:'1.0.0',vaultStorageBackend:'indexedDB',
 storagePrefix:'d33-offline-template',kdfIterations:100000,minPasswordLength:12,autoLockMinutes:0,autoBiometricUnlock:false,
 syncDelaySeconds:20,syncDetails:true,defaultBranch:'main',defaultDataPath:'fixture.json',
 validatePayload:d=>d?.schema===1&&typeof d.text==='string'};
if(globalThis.fixtureRestorePreview){
 APP.restoreMode='merge';
 APP.reconcilePayload=(current,incoming)=>({...current,text:current.text+' + '+incoming.text,
  history:[...(current.history??[]),...(incoming.history??[]).filter(event=>!(current.history??[]).some(existing=>existing.id===event.id))]});
 APP.summarizeRestore=(current,incoming,candidate)=>[{label:'Aantal historische events',value:candidate.history.length}];
}`;
const entryApp=`export const app={schemaVersion:1,screens:[{id:'main',label:'Overzicht',icon:'overview'}],
 initialData:()=>({schema:1,text:'Synthetic offline template initial'}),migrate:d=>d,merge:(a,b)=>a,
 render(root,ctx){globalThis.entryContext=ctx;const text=ctx.data.text;root.textContent=text.length>100000?'Synthetic capacity '+text.length+' chars':text;}};`;
const entryMain="import {APP} from './config.js'; import {startIndexedTemplateEntry} from './core/indexeddb-shell-entry.js'; startIndexedTemplateEntry({config:APP}).then(v=>globalThis.entryOutcome=v,e=>globalThis.entryOutcome=e.name);";
const cacheName='d33-offline-fixture-v1';
const sw=`
const CACHE=${JSON.stringify(cacheName)};
const ASSETS=${JSON.stringify(assets)};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('message',event=>{
 if(event.data?.type==='GET_VERSION')event.source?.postMessage({type:'VERSION',version:'1.0.0'});
});
self.addEventListener('fetch',event=>{
 if(new URL(event.request.url).origin!==self.location.origin||event.request.method!=='GET')return;
 event.respondWith(caches.open(CACHE).then(cache=>cache.match(event.request)).then(response=>response||fetch(event.request)));
});
`;
const html='<!doctype html><meta charset="utf-8"><title>Synthetic offline D33</title><script type="module" src="/fixture.js"></script><main id="fixture" hidden></main><div id="cover">Afgeschermd</div>';
const fixture=`
import * as api from '/js/core/indexeddb-vault-session.js';
const options={storagePrefix:'d33-offline-cold-start',password:'Synthetic offline cold start password',kdfIterations:100000,validatePayload:d=>d?.schema===1&&typeof d.text==='string'};
globalThis.fixture={api,options};
`;
let requests=0;
const requestPaths=[];
const server=createServer(async(req,res)=>{
 requests++;
 try{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  // Only static synthetic fixture resource classes; never log URL query,
  // request contents or credentials.
  requestPaths.push(assets.includes(path)||path==='/sw.js'||path==='/favicon.ico'?path:'<unexpected resource>');
  let body,type;
  if(path==='/'){body=html;type='text/html';}
  else if(path==='/sw.js'){body=sw;type='text/javascript';}
  else if(path==='/fixture.js'){body=fixture;type='text/javascript';}
  else if(path==='/entry.html'){body=template;type='text/html';}
  else if(path==='/js/config.js'){body=entryConfig;type='text/javascript';}
  else if(path==='/js/main.js'){body=entryMain;type='text/javascript';}
  else if(path==='/js/app.js'){body=entryApp;type='text/javascript';}
  else if(path===iconPath){body=syntheticIcon;type='image/png';}
  else if(assets.includes(path)){body=await readFile('.'+path,'utf8');type=path.endsWith('.css')?'text/css':'text/javascript';}
  else{res.writeHead(404).end();return;}
  // Only the synthetic worker script may be reused by the browser's
  // own update algorithm. Documents and all application assets remain
  // no-store. Never exempt a request from the origin counter above.
  const worker=path==='/sw.js'&&req.headers['service-worker']==='script';
  res.writeHead(200,{'content-type':type,
   'cache-control':worker?'private, max-age=3600':'no-store',
   ...(path==='/sw.js'?{'vary':'Service-Worker'}:{})}).end(body);
 }catch{res.writeHead(500).end();}
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const origin='http://127.0.0.1:'+server.address().port;
// Playwright offline emulation does not necessarily cover browser-initiated
// worker script refreshes. Use a fresh registration per context and allow
// HTTP caching of its fixed script only during this synthetic test. Keep
// checking actual offline registration/update calls even on a cache hit.
async function watchWorkerCalls(ctx){
 const attempts=[];
 await ctx.exposeBinding('recordOfflineWorkerCall',(_,method)=>attempts.push(method));
 await ctx.addInitScript(()=>{
  globalThis.offlineRegistrations=0;
  for(const [proto,method] of [[ServiceWorkerContainer.prototype,'register'],
    [ServiceWorkerRegistration.prototype,'update']]){
   const invoke=proto[method];
   proto[method]=function(...args){
    if(navigator.onLine===false){
     globalThis.offlineRegistrations++;
     void globalThis.recordOfflineWorkerCall(method);
    }
    return Reflect.apply(invoke,this,args);
   };
  }
 });
 return ()=>assert.deepEqual(attempts,[],'Offline document requested registration or update');
}
async function prepareWorkerCache(page){
 const state=await page.evaluate(async()=>{
  const sw=navigator.serviceWorker,active=sw.controller;
  if(!navigator.onLine||!active||active.state!=='activated')throw Error('Missing online worker');
  const registration=await sw.register('/sw.js',{updateViaCache:'all'});
  return [registration.updateViaCache,registration.active===active,sw.controller===active,
   !registration.installing&&!registration.waiting,active.scriptURL];
 });
 assert.deepEqual(state,['all',true,true,true,origin+'/sw.js']);
}
let browser;
try{
 browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{channel:'chrome'});
 const context=await browser.newContext({serviceWorkers:'allow'});
 const checkRawCalls=await watchWorkerCalls(context);
 const first=await context.newPage();await first.goto(origin+'/');
 await first.waitForFunction(()=>!!globalThis.fixture);
 await first.evaluate(async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;});
 await first.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const saved=await first.evaluate(async()=>{
  const {api,options}=globalThis.fixture;
  await api.initializeIndexedVault({...options,mode:'create',initialData:{schema:1,text:'Synthetic offline cold start'}});
  const session=await api.openIndexedVaultSession(options);
  await session.updateDeviceSettings(()=>({synthetic:'Offline private settings'}));
  await session.commitDataUpdate(session.beginDataUpdate(),{schema:1,text:'Synthetic offline committed'});
  const status=await session.flush();
  const marker=localStorage.getItem(options.storagePrefix+':vault');
  await session.close();
  const cache=await caches.open('d33-offline-fixture-v1');
  return {revision:status.durableRevision,marker,cacheEntries:(await cache.keys()).length};
 });
 assert.equal(saved.cacheEntries,assets.length);
 await prepareWorkerCache(first);
 await first.close();
 await context.setOffline(true);
 const before=requests;
 const cold=await context.newPage();await cold.goto(origin+'/');
 await cold.waitForFunction(()=>!!globalThis.fixture);
 const reopened=await cold.evaluate(async()=>{
  const {api,options}=globalThis.fixture;
  const lifecycle=await api.inspectIndexedVaultLifecycle(options);
  const session=await api.openIndexedVaultSession(options);
  const root=document.querySelector('#fixture'),cover=document.querySelector('#cover');
  root.textContent=session.getData().text;
  const gate=api.bindIndexedVaultShellLifecycle({session,
    setCovered:value=>{root.hidden=value;root.inert=value;cover.hidden=!value;},
    canReveal:()=>true,abortRequests:()=>{},onError:()=>{}});
  try{
   if(!root.hidden||!root.inert)throw Error('cold start exposed unconfirmed view');
   if(!await gate.reveal()||root.hidden||root.inert)throw Error('cold start did not reveal verified session');
   return {online:navigator.onLine,controlled:!!navigator.serviceWorker.controller,
    state:lifecycle.state,revision:session.getStorageStatus().durableRevision,marker:localStorage.getItem(options.storagePrefix+':vault'),
    text:root.textContent,settings:await session.getDeviceSettings()};
  }finally{gate.dispose();await session.close();}
 });
 assert.equal(reopened.online,false);assert.equal(reopened.controlled,true);assert.equal(reopened.state,'active');
 assert.equal(reopened.revision,saved.revision);assert.equal(reopened.marker,saved.marker);
 assert.equal(reopened.text,'Synthetic offline committed');assert.equal(reopened.settings.synthetic,'Offline private settings');
 // A fresh offline document competes for the same namespace. The
 // second document can reopen only after the current owner closes.
 await cold.evaluate(async()=>{
  const {api,options}=globalThis.fixture;
  globalThis.activeSession=await api.openIndexedVaultSession(options);
 });
 const competing=await context.newPage();await competing.goto(origin+'/');
 await competing.waitForFunction(()=>!!globalThis.fixture);
 const tryOpen=async()=>competing.evaluate(async()=>{
  const {api,options}=globalThis.fixture;
  let session;
  try{
   session=await api.openIndexedVaultSession(options);
   return {revision:session.getStorageStatus().durableRevision,text:session.getData().text};
  }catch(error){return {error:error.name};}
  finally{await session?.close();}
 });
 assert.deepEqual(await tryOpen(),{error:'SessionLockBusyError'});
 await cold.evaluate(()=>globalThis.activeSession.close());
 assert.deepEqual(await tryOpen(),{revision:saved.revision,text:'Synthetic offline committed'});
 assert.equal(requests,before,'Unexpected network request during cold start');
 console.log('D33_OFFLINE_COLD_START '+JSON.stringify({offline:true,serviceWorker:true,closedPreviousDocument:true,cacheEntries:saved.cacheEntries,networkRequests:requests-before,durableReopen:true,privacyGate:true,exclusiveOfflineSession:true}));
 await context.close();
 checkRawCalls();

 // M4 evidence preparation: the actual Template entry, not only a
 // raw session, must cold-start from the verified worker while offline.
 const appContext=await browser.newContext({serviceWorkers:'allow'});
 const checkAppCalls=await watchWorkerCalls(appContext);
 const pw='Synthetic offline template password';
 async function waitEntry(page){
  await page.waitForFunction(()=>globalThis.entryOutcome!==undefined);
  assert.equal(await page.evaluate(()=>globalThis.entryOutcome),true,'Template entry not verified');
 }
 async function unlock(page){
  const form=page.locator('form[data-action=open]');await form.waitFor();
  await form.locator('[name=password]').fill(pw);await form.locator('button[type=submit]').click();
  await page.locator('#app-root').waitFor();
 }
 async function lock(page){
  await page.locator('#btn-lock').click();
  await page.waitForFunction(()=>document.body.textContent.includes('Kluis vergrendeld.'));
  assert.equal(await page.locator('#app-root').count(),0);
 }
 try{
  const online=await appContext.newPage();await online.goto(origin+'/entry.html');await waitEntry(online);
  const create=online.locator('form[data-action=create]');await create.waitFor();
  await create.locator('[name=password]').fill(pw);await create.locator('[name=confirm]').fill(pw);
  await create.locator('button[type=submit]').click();await unlock(online);
  const initial=await online.evaluate(async()=>{
   await globalThis.entryContext.update(d=>{d.text='Synthetic offline template committed';});
   await globalThis.entryContext.updateAppDeviceSettings(d=>({...d,fixturePreference:'offline-kept'}));
   const confirmed=await globalThis.entryContext.flush();
   return {revision:confirmed.durableRevision,marker:localStorage.getItem('d33-offline-template:vault'),
    assets:(await (await caches.open('d33-offline-fixture-v1')).keys()).length};
  });
  assert.equal(initial.assets,assets.length);
  assert.equal(await online.evaluate(async()=>!!(await (await caches.open('d33-offline-fixture-v1')).match('/icons/icon-192.png'))),true);
  await lock(online);await prepareWorkerCache(online);await online.close();
  await appContext.setOffline(true);
  const beforeTemplate=requests;
  const reopened=await appContext.newPage();await reopened.goto(origin+'/entry.html');await waitEntry(reopened);
  assert.deepEqual(await reopened.evaluate(()=>({online:navigator.onLine,controlled:!!navigator.serviceWorker.controller,privateDOM:!!document.querySelector('#app-root'),offlineRegistrations:globalThis.offlineRegistrations})),{online:false,controlled:true,privateDOM:false,offlineRegistrations:0});
  await unlock(reopened);
  await reopened.waitForFunction(()=>{const icon=document.querySelector('.app-nav-brand img');return icon?.complete&&icon.naturalWidth>0;});
  const observed=await reopened.evaluate(async()=>{
   const ctx=globalThis.entryContext;
   return {revision:ctx.getStorageStatus().durableRevision,marker:localStorage.getItem('d33-offline-template:vault'),
    text:ctx.data.text,preference:(await ctx.getAppDeviceSettings()).fixturePreference};
  });
  assert.deepEqual(observed,{revision:initial.revision,marker:initial.marker,text:'Synthetic offline template committed',preference:'offline-kept'});
  const offlineCommit=await reopened.evaluate(async()=>{
   const previous=globalThis.entryContext;
   await previous.update(d=>{d.text='Synthetic offline template second edit';});
   const confirmed=await previous.flush();
   window.dispatchEvent(new Event('pagehide'));
   let retired=false;try{void previous.data;}catch(e){retired=e.code==='SESSION_REQUIRED';}
   return {revision:confirmed.durableRevision,retired,covered:!document.querySelector('#privacy-cover').hidden,privateDOM:!!document.querySelector('#app-root')};
  });
  assert.notEqual(offlineCommit.revision,initial.revision);
  assert.deepEqual({retired:offlineCommit.retired,covered:offlineCommit.covered,privateDOM:offlineCommit.privateDOM},{retired:true,covered:true,privateDOM:false});
  await reopened.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
  await reopened.locator('#app-root').waitFor();
  assert.equal(await reopened.locator('#app-root').textContent(),'Synthetic offline template second edit');
  await lock(reopened);await reopened.close();
  const last=await appContext.newPage();await last.goto(origin+'/entry.html');await waitEntry(last);await unlock(last);
  assert.deepEqual(await last.evaluate(async()=>({revision:globalThis.entryContext.getStorageStatus().durableRevision,text:globalThis.entryContext.data.text,
   preference:(await globalThis.entryContext.getAppDeviceSettings()).fixturePreference})),
   {revision:offlineCommit.revision,text:'Synthetic offline template second edit',preference:'offline-kept'});
  await lock(last);
  assert.equal(await last.evaluate(()=>globalThis.offlineRegistrations),0);
  assert.equal(requests,beforeTemplate,'Unexpected network request during Template offline cold start: '+JSON.stringify(requestPaths.slice(beforeTemplate)));
  console.log('D33_TEMPLATE_OFFLINE_COLD_START '+JSON.stringify({offline:true,serviceWorker:true,closedPreviousDocument:true,cacheEntries:initial.assets,
   networkRequests:requests-beforeTemplate,durableReopen:true,appSettings:true,offlineMutation:true,privacyRetirement:true,secondColdReopen:true}));
  // Additional M4 capacity evidence through the actual verified entry.
  // Keep the original small-payload and raw-session tests unchanged.
  await last.close();
  const capacity=[];
  for(const size of [4197132,44365729]){
   const writer=await appContext.newPage();await writer.goto(origin+'/entry.html');await waitEntry(writer);await unlock(writer);
   const saved=await writer.evaluate(async size=>{
    const ctx=globalThis.entryContext;
    const prefix='D33 capacity '+size+' ';
    const expected=prefix+'x'.repeat(size-JSON.stringify({schema:1,text:prefix}).length);
    if(new TextEncoder().encode(JSON.stringify({schema:1,text:expected})).byteLength!==size)throw Error('Incorrect synthetic capacity fixture');
    const before=ctx.getStorageStatus().durableRevision,started=performance.now();
    await ctx.update(d=>{d.text=expected;});
    const confirmed=await ctx.flush(),writeMs=Math.round(performance.now()-started);
    const data=ctx.data;
    if(data.schema!==1||data.text!==expected)throw Error('Capacity mutation not exact');
    if(confirmed.durableRevision===before)throw Error('Capacity write did not advance revision');
    return {revision:confirmed.durableRevision,marker:localStorage.getItem('d33-offline-template:vault'),
     plainBytes:new TextEncoder().encode(JSON.stringify(data)).byteLength,writeMs,
     preference:(await ctx.getAppDeviceSettings()).fixturePreference};
   },size);
   assert.equal(saved.plainBytes,size);assert.equal(saved.marker,initial.marker);assert.equal(saved.preference,'offline-kept');
   assert.equal(await writer.locator('#app-root').textContent(),'Synthetic capacity '+(size-JSON.stringify({schema:1,text:''}).length)+' chars');
   await lock(writer);await writer.close();
   const started=performance.now(),reader=await appContext.newPage();
   await reader.goto(origin+'/entry.html');await waitEntry(reader);
   assert.equal(await reader.locator('#app-root').count(),0);
   await unlock(reader);
   const coldReopenMs=Math.round(performance.now()-started);
   const observed=await reader.evaluate(async size=>{
    const ctx=globalThis.entryContext,data=ctx.data,prefix='D33 capacity '+size+' ';
    const expected=prefix+'x'.repeat(size-JSON.stringify({schema:1,text:prefix}).length);
    return {exact:data.schema===1&&data.text===expected,revision:ctx.getStorageStatus().durableRevision,
     marker:localStorage.getItem('d33-offline-template:vault'),plainBytes:new TextEncoder().encode(JSON.stringify(data)).byteLength,
     preference:(await ctx.getAppDeviceSettings()).fixturePreference,offline:navigator.onLine===false,
     controlled:!!navigator.serviceWorker.controller,offlineRegistrations:globalThis.offlineRegistrations};
   },size);
   assert.deepEqual(observed,{exact:true,revision:saved.revision,marker:saved.marker,plainBytes:size,preference:'offline-kept',offline:true,controlled:true,offlineRegistrations:0});
   await lock(reader);await reader.close();
   assert.equal(requests,beforeTemplate,'Unexpected network request during capacity cold start: '+JSON.stringify(requestPaths.slice(beforeTemplate)));
   capacity.push({plainBytes:size,writeMs:saved.writeMs,coldReopenMs,durable:true});
  }
  console.log('D33_TEMPLATE_OFFLINE_CAPACITY '+JSON.stringify({capacity,networkRequests:requests-beforeTemplate,exactPayload:true,closedPreviousDocument:true,settingsKept:true}));
 }finally{await appContext.close();}
 checkAppCalls();

 // M4: use a separate browser profile with an actual encrypted legacy
 // localStorage vault. No migration helper is invoked directly: the
 // normal verified candidate entry owns the explicit migration offer.
 const migrationContext=await browser.newContext({serviceWorkers:'allow'});
 const checkMigrationCalls=await watchWorkerCalls(migrationContext);
 await migrationContext.addInitScript(()=>{globalThis.fixtureRestorePreview=true;});
 try{
  const seed=await migrationContext.newPage();await seed.goto(origin+'/');
  await seed.waitForFunction(()=>!!globalThis.fixture);
  await seed.evaluate(async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;});
  await seed.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const legacy=await seed.evaluate(async pw=>{
   const {createVault}=await import('/js/core/vault-factory.js');
   const storagePrefix='d33-offline-template';
   const v=createVault({storagePrefix,kdfIterations:100000,validatePayload:d=>d?.schema===1&&typeof d.text==='string'});
   try{
    await v.create(pw,{schema:1,text:'Synthetic legacy history',history:[{id:'synthetic-event-1',sequence:1,value:0},{id:'synthetic-event-2',sequence:2,value:17}],unknown:{keep:true}});
    v.getDeviceId();await v.setDeviceSettings({__pwaAppSettingsV1:{fixturePreference:'migration-kept'},unknownSetting:'retained'});
    await v.flush();
    return Object.fromEntries(['vault','sync','device','device-id'].map(k=>[k,localStorage.getItem(storagePrefix+':'+k)]));
   }finally{await v.dispose();}
  },pw);
  assert.ok(legacy.vault&&legacy.sync&&legacy.device&&legacy['device-id']);
  const backupPassword='Synthetic offline backup password';
  const backupJson=await seed.evaluate(async password=>{
   const {createVault}=await import('/js/core/vault-factory.js');
   const m=new Map(),storage={get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};
   const v=createVault({storagePrefix:'d33-offline-restore-source',kdfIterations:100000,storage,validatePayload:d=>d?.schema===1&&typeof d.text==='string'});
   try{
    await v.create(password,{schema:1,text:'Synthetic imported history',history:[{id:'synthetic-event-2',sequence:2,value:17},{id:'synthetic-event-3',sequence:3,value:23}]});
    return JSON.stringify(v.getEnvelope());
   }finally{await v.dispose();}
  },backupPassword);
  await prepareWorkerCache(seed);
  await seed.close();
  await migrationContext.setOffline(true);
  const beforeMigration=requests;
  const migration=await migrationContext.newPage();await migration.goto(origin+'/entry.html');await waitEntry(migration);
  const form=migration.locator('form[data-action=migrate]');await form.waitFor();
  assert.equal(await migration.locator('form[data-action=create],form[data-action=pair],#app-root').count(),0);
  await form.locator('[name=password]').fill('Synthetic deliberately incorrect password');
  await form.locator('button[type=submit]').click();
  await migration.waitForFunction(()=>document.body.textContent.includes('Het wachtwoord is onjuist.'));
  assert.equal(await migration.locator('#app-root').count(),0);
  assert.deepEqual(await migration.evaluate(()=>Object.fromEntries(['vault','sync','device','device-id'].map(k=>[k,localStorage.getItem('d33-offline-template:'+k)]))),legacy);
  await migration.locator('[data-action=inspect]').click();await form.waitFor();
  await form.locator('[name=password]').fill(pw);await form.locator('button[type=submit]').click();
  await migration.locator('form[data-action=open]').waitFor();
  assert.equal(await migration.locator('#app-root').count(),0);
  const promoted=await migration.evaluate(async()=>{
   const {openIndexedVaultStorage}=await import('/js/core/indexeddb-vault-storage.js');
   const storagePrefix='d33-offline-template',backend=await openIndexedVaultStorage({storagePrefix});
   try{
    const record=await backend.read();
    return {state:record.state,kind:record.sourceKind,revision:record.revision,snapshot:record.snapshot,marker:localStorage.getItem(storagePrefix+':vault')};
   }finally{backend.close();}
  });
  assert.equal(promoted.state,'active');assert.equal(promoted.kind,'legacy');assert.equal(JSON.parse(promoted.marker).version,2);
  assert.deepEqual(promoted.snapshot,{envelope:legacy.vault,sync:legacy.sync,device:legacy.device,deviceId:legacy['device-id']});
  // The candidate's legacy factory must refuse the migrated marker.
  const refused=await migration.evaluate(async pw=>{
   const {createVault}=await import('/js/core/vault-factory.js');
   const v=createVault({storagePrefix:'d33-offline-template',kdfIterations:100000});
   try{await v.unlockWithPassword(pw);return false;}catch(e){return /nieuwere versie/.test(e.message)&&!v.isUnlocked();}
   finally{await v.dispose();}
  },pw);
  assert.equal(refused,true);
  assert.equal(await migration.evaluate(()=>localStorage.getItem('d33-offline-template:vault')),promoted.marker);
  await unlock(migration);
  const inspect=page=>page.evaluate(async()=>{
   const ctx=globalThis.entryContext;
   return {data:ctx.data,preference:(await ctx.getAppDeviceSettings()).fixturePreference,
    marker:localStorage.getItem('d33-offline-template:vault'),revision:ctx.getStorageStatus().durableRevision};
  });
  const expected={schema:1,text:'Synthetic legacy history',history:[{id:'synthetic-event-1',sequence:1,value:0},{id:'synthetic-event-2',sequence:2,value:17}],unknown:{keep:true}};
  const opened=await inspect(migration);
  assert.deepEqual(opened.data,expected);assert.equal(opened.preference,'migration-kept');assert.equal(opened.marker,promoted.marker);
  await lock(migration);await migration.close();
  const reopened=await migrationContext.newPage();await reopened.goto(origin+'/entry.html');await waitEntry(reopened);
  assert.equal(await reopened.locator('form[data-action=migrate],form[data-action=create],#app-root').count(),0);
  await unlock(reopened);assert.deepEqual(await inspect(reopened),opened);
  assert.equal(requests,beforeMigration,'Unexpected network request during legacy migration: '+JSON.stringify(requestPaths.slice(beforeMigration)));
  console.log('D33_TEMPLATE_OFFLINE_MIGRATION '+JSON.stringify({wrongPasswordPreservedSource:true,explicitMigration:true,exactEncryptedSnapshot:true,legacyMarkerRefused:true,historyAndUnknownFieldsKept:true,deviceSettingsKept:true,coldReopen:true,networkRequests:requests-beforeMigration}));
  // D30 through the same normal entry after migration, with actual encrypted
  // backup, explicit preview, cancellation, privacy retirement and failed put.
  const readRecord=page=>page.evaluate(async()=>{
   const {openIndexedVaultStorage}=await import('/js/core/indexeddb-vault-storage.js');
   const backend=await openIndexedVaultStorage({storagePrefix:'d33-offline-template'});
   try{return await backend.read();}finally{backend.close();}
  });
  const beforeRestore=await readRecord(reopened);
  async function prepare(password){
   await reopened.evaluate(()=>globalThis.entryContext.openSettings('backup'));
   await reopened.locator('[data-action=backup-restore]').click();
   const form=reopened.locator('form[data-action=prepare-restore-preview]');
   await form.locator('[name=restoreFile]').setInputFiles({name:'synthetic-encrypted-backup.json',mimeType:'application/json',buffer:Buffer.from(backupJson)});
   await form.locator('[name=restorePassword]').fill(password);
   await form.locator('button[type=submit]').click();
  }
  async function reveal(){
   await reopened.locator('[data-action=reveal]').click();
   await reopened.locator('#app-root').waitFor();
  }
  const confirm=reopened.locator('[data-action=confirm-restore-preview]');
  await prepare('Synthetic incorrect backup password');
  await reopened.waitForFunction(()=>document.body.textContent.includes('Het wachtwoord is onjuist.'));
  assert.deepEqual(await readRecord(reopened),beforeRestore);
  await reveal();
  await prepare(backupPassword);await confirm.waitFor();
  assert.equal(await reopened.locator('#app-root').count(),0);
  assert.equal(await reopened.locator('dl dd').textContent(),'3');
  assert.deepEqual(await readRecord(reopened),beforeRestore);
  await confirm.evaluate(el=>{globalThis.retiredRestore=el;});
  await reopened.locator('[data-action=cancel-restore-preview]').click();
  await reopened.evaluate(()=>globalThis.retiredRestore.click());
  assert.deepEqual(await readRecord(reopened),beforeRestore);
  await reveal();
  await prepare(backupPassword);await confirm.waitFor();
  await confirm.evaluate(el=>{globalThis.retiredRestore=el;window.dispatchEvent(new Event('pagehide'));});
  assert.equal(await confirm.count(),0);assert.equal(await reopened.locator('#app-root').count(),0);
  await reopened.evaluate(()=>{globalThis.retiredRestore.click();window.dispatchEvent(new Event('pageshow'));});
  assert.deepEqual(await readRecord(reopened),beforeRestore);
  await reopened.locator('#app-root').waitFor();
  await prepare(backupPassword);await confirm.waitFor();
  await reopened.evaluate(()=>{
   globalThis.nativeRestorePut=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(){throw new DOMException('synthetic quota','QuotaExceededError');};
   globalThis.retiredRestore=document.querySelector('[data-action=confirm-restore-preview]');
   globalThis.retiredRestore.click();globalThis.retiredRestore.click();
  });
  try{await reopened.locator('[data-action=retry-storage]').waitFor();}
  finally{await reopened.evaluate(()=>{IDBObjectStore.prototype.put=globalThis.nativeRestorePut;});}
  assert.equal(await reopened.locator('#app-root').count(),0);
  assert.equal(await reopened.evaluate(()=>document.body.textContent.includes('Back-up lokaal samengevoegd.')),false);
  assert.deepEqual(await readRecord(reopened),beforeRestore);
  await reopened.evaluate(()=>globalThis.retiredRestore.click());
  assert.deepEqual(await readRecord(reopened),beforeRestore);
  await reopened.evaluate(()=>{
   globalThis.retryWrites=0;globalThis.nativeRestorePut=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(...args){globalThis.retryWrites++;return globalThis.nativeRestorePut.apply(this,args);};
   const retry=document.querySelector('[data-action=retry-storage]');retry.click();retry.click();
  });
  try{await reopened.waitForFunction(()=>document.body.textContent.includes('Opslag bevestigd.'));}
  finally{await reopened.evaluate(()=>{IDBObjectStore.prototype.put=globalThis.nativeRestorePut;});}
  assert.equal(await reopened.evaluate(()=>globalThis.retryWrites),1);
  assert.equal(await reopened.locator('#app-root').count(),0);
  const afterRestore=await readRecord(reopened);
  assert.notEqual(afterRestore.revision,beforeRestore.revision);
  assert.equal(afterRestore.migrationId,beforeRestore.migrationId);
  assert.deepEqual(JSON.parse(afterRestore.snapshot.envelope).wrappedKey,JSON.parse(beforeRestore.snapshot.envelope).wrappedKey);
  assert.equal(afterRestore.snapshot.device,beforeRestore.snapshot.device);
  assert.equal(afterRestore.snapshot.deviceId,beforeRestore.snapshot.deviceId);
  assert.equal(JSON.parse(afterRestore.snapshot.sync).dirty,true);
  await reveal();
  // Core D28 owns this ledger; even two inputs without deletion history
  // produce the explicit empty version-1 ledger during reconciliation.
  const merged={...expected,text:expected.text+' + Synthetic imported history',history:[...expected.history,{id:'synthetic-event-3',sequence:3,value:23}],__pwaSync:{version:1,devices:{},deletions:{}}};
  const restored=await inspect(reopened);
  assert.deepEqual(restored.data,merged);assert.equal(restored.preference,'migration-kept');assert.equal(restored.marker,promoted.marker);
  await lock(reopened);await reopened.close();
  const lastRestore=await migrationContext.newPage();await lastRestore.goto(origin+'/entry.html');await waitEntry(lastRestore);await unlock(lastRestore);
  assert.deepEqual(await inspect(lastRestore),restored);
  await lock(lastRestore);
  assert.equal(requests,beforeMigration,'Unexpected network request during offline restore: '+JSON.stringify(requestPaths.slice(beforeMigration)));
  console.log('D33_TEMPLATE_OFFLINE_RESTORE '+JSON.stringify({wrongPasswordNoWrite:true,previewNoWrite:true,cancelNoWrite:true,privacyRetired:true,quotaPreservedRecord:true,oneExplicitRetry:true,wrappedKeyKept:true,historyUnion:true,settingsKept:true,coldReopen:true,networkRequests:requests-beforeMigration}));
  // M4: an uncertain remote acknowledgement through the verified entry.
  // The actual GitHub client runs, but every remote call is intercepted
  // in the document. No live endpoint or credential is used.
  await lastRestore.close();
  await migrationContext.route('https://api.github.com/**',route=>route.abort());
  const syncPage=await migrationContext.newPage();await syncPage.goto(origin+'/entry.html');await waitEntry(syncPage);await unlock(syncPage);
  await syncPage.evaluate(async()=>{
   const ctx=globalThis.entryContext;
   const settings=await ctx.getDeviceSettings();
   await ctx.setDeviceSettings({...settings,autoSync:false,github:{owner:'fixture-only',repo:'never-real',branch:'main',path:'fixture.json',token:'synthetic-only'}});
   const {openIndexedVaultStorage}=await import('/js/core/indexeddb-vault-storage.js');
   const urlBase='https://api.github.com/repos/fixture-only/never-real/contents/fixture.json';
   const f={remote:null,gets:0,puts:0,serial:0,hold:false,arrived:false,errors:0,confirmedBeforePut:0};
   globalThis.syncFixture=f;
   globalThis.fetch=async(url,opt)=>{
    if(url!==urlBase+(opt.method==='GET'?'?ref=main':'')||opt.headers.Authorization!=='Bearer synthetic-only'){
     f.errors++;throw Error('Unexpected synthetic sync request');
    }
    if(opt.method==='GET'){
     f.gets++;
     return f.remote?Response.json({sha:f.remote.sha,encoding:'base64',content:btoa(JSON.stringify(f.remote.envelope))}):new Response(null,{status:404});
    }
    if(opt.method!=='PUT'){f.errors++;throw Error('Unexpected method');}
    f.puts++;
    const body=JSON.parse(opt.body),candidate=JSON.parse(atob(body.content));
    const backend=await openIndexedVaultStorage({storagePrefix:'d33-offline-template'});
    try{
     const record=await backend.read();
     if(JSON.stringify(JSON.parse(record.snapshot.envelope))!==JSON.stringify(candidate)||JSON.parse(record.snapshot.sync).dirty!==true){
      f.errors++;throw Error('PUT without confirmed local dirty ciphertext');
     }
     f.confirmedBeforePut++;
    }finally{backend.close();}
    if((body.sha??null)!==(f.remote?.sha??null))return Response.json({message:'Synthetic conflict'},{status:409});
    f.remote={sha:'synthetic-'+(++f.serial),envelope:candidate};
    if(f.hold){
     f.hold=false;f.signal=opt.signal;f.arrived=true;
     await new Promise(resolve=>{f.release=resolve;});
    }
    return Response.json({content:{sha:f.remote.sha}});
   };
  });
  const counts=()=>syncPage.evaluate(()=>{const f=globalThis.syncFixture;return {gets:f.gets,puts:f.puts,errors:f.errors,confirmedBeforePut:f.confirmedBeforePut};});
  const waitSync=()=>syncPage.waitForFunction(()=>!!document.querySelector('#app-root')&&document.body.textContent.includes('Synchronisatie bevestigd.'));
  assert.deepEqual(await counts(),{gets:0,puts:0,errors:0,confirmedBeforePut:0});
  await migrationContext.setOffline(false);await waitSync();
  assert.deepEqual(await counts(),{gets:1,puts:1,errors:0,confirmedBeforePut:1});
  const firstSync=await readRecord(syncPage);
  assert.equal(JSON.parse(firstSync.snapshot.sync).dirty,false);
  assert.equal(JSON.parse(firstSync.snapshot.sync).sha,'synthetic-1');
  await migrationContext.setOffline(true);
  await syncPage.evaluate(async()=>{
   const ctx=globalThis.entryContext;
   await ctx.update(d=>{d.history.push({id:'synthetic-event-4',sequence:4,value:31});});
   await ctx.flush();
   globalThis.retiredSyncContext=ctx;
   globalThis.syncFixture.hold=true;
  });
  assert.equal(JSON.parse((await readRecord(syncPage)).snapshot.sync).dirty,true);
  await migrationContext.setOffline(false);
  await syncPage.waitForFunction(()=>globalThis.syncFixture.arrived&&!!globalThis.syncFixture.release);
  assert.equal(await syncPage.locator('#app-root').isVisible(),false);
  assert.equal(await syncPage.evaluate(()=>{try{return globalThis.retiredSyncContext.data;}catch(error){return error.name;}}),'IndexedVaultStorageError');
  const uncertain=await readRecord(syncPage);
  assert.equal(JSON.parse(uncertain.snapshot.sync).dirty,true);
  assert.deepEqual(await counts(),{gets:2,puts:2,errors:0,confirmedBeforePut:2});
  // The mock has accepted the PUT but deliberately withholds the reply.
  // Disconnect revokes the real request signal; late success must not
  // acknowledge the remote SHA or expose the retired context.
  await migrationContext.setOffline(true);
  await syncPage.waitForFunction(()=>globalThis.syncFixture.signal.aborted);
  await syncPage.evaluate(()=>globalThis.syncFixture.release());
  await syncPage.locator('[data-action=reveal]').waitFor();
  assert.equal(await syncPage.locator('#app-root').isVisible(),false);
  assert.equal(await syncPage.evaluate(()=>document.body.textContent.includes('Synchronisatie bevestigd.')),false);
  assert.deepEqual(await readRecord(syncPage),uncertain);
  assert.equal(await syncPage.evaluate(()=>{try{void globalThis.retiredSyncContext.data;return false;}catch(e){return e.code==='SESSION_REQUIRED';}}),true);
  assert.deepEqual(await counts(),{gets:2,puts:2,errors:0,confirmedBeforePut:2});
  // Explicit reveal while still offline, followed by a fresh reconnect.
  await syncPage.locator('[data-action=reveal]').click();await syncPage.locator('#app-root').waitFor();
  await migrationContext.setOffline(false);await waitSync();
  // The accepted PUT already holds this content, so D50 confirms without a third one.
  assert.deepEqual(await counts(),{gets:3,puts:2,errors:0,confirmedBeforePut:2});
  const finalSync=await readRecord(syncPage),synced=await inspect(syncPage);
  assert.equal(JSON.parse(finalSync.snapshot.sync).dirty,false);
  assert.equal(JSON.parse(finalSync.snapshot.sync).sha,'synthetic-2');
  assert.equal(finalSync.snapshot.deviceId,promoted.snapshot.deviceId);
  assert.equal(synced.marker,promoted.marker);assert.equal(synced.preference,'migration-kept');
  assert.deepEqual(synced.data.history,[...merged.history,{id:'synthetic-event-4',sequence:4,value:31}]);
  assert.deepEqual(synced.data.unknown,merged.unknown);
  assert.equal(synced.data.text,merged.text);
  // Same key data and the same decrypted content; the ciphertext may differ (D50).
  const contents=await syncPage.evaluate(async password=>{
   const c=await import('/js/core/crypto.js'),env=globalThis.syncFixture.remote.envelope;
   const kek=await c.passwordKey(password,c.b64ToBytes(env.kdf.salt),env.kdf.iterations);
   return {remote:await c.decryptJSON(env.payload,await c.unwrapDataKey(env.wrappedKey,kek)),local:structuredClone(globalThis.entryContext.data)};
  },pw);
  assert.ok(contents.remote.__pwaSync);assert.deepEqual(contents.remote,contents.local);
  const remoteWrap=await syncPage.evaluate(()=>{const {kdf,wrappedKey}=globalThis.syncFixture.remote.envelope;return {kdf,wrappedKey};});
  const {kdf,wrappedKey}=JSON.parse(finalSync.snapshot.envelope);assert.deepEqual(remoteWrap,{kdf,wrappedKey});
  await migrationContext.setOffline(true);await lock(syncPage);await syncPage.close();
  const beforeSyncCold=requests,finalPage=await migrationContext.newPage();
  await finalPage.goto(origin+'/entry.html');await waitEntry(finalPage);await unlock(finalPage);
  assert.deepEqual(await inspect(finalPage),synced);assert.deepEqual(await readRecord(finalPage),finalSync);
  await lock(finalPage);assert.equal(requests,beforeSyncCold);
  console.log('D33_TEMPLATE_SYNC_UNCERTAIN_PUT '+JSON.stringify({durableBeforeEveryPut:true,remoteAcceptedBeforeAbort:true,lateAckRejected:true,dirtyRevisionKept:true,retiredContextDenied:true,explicitReveal:true,freshReconnect:true,historyKept:true,coldReopen:true,syntheticGets:3,syntheticPuts:2,coldNetworkRequests:requests-beforeSyncCold}));
  // Simulated eviction in this isolated synthetic profile, after closing
  // the authenticated session. Keep the migration marker deliberately.
  await finalPage.evaluate(()=>new Promise((resolve,reject)=>{
   const req=indexedDB.deleteDatabase('pwa-core-vault:d33-offline-template');
   req.onsuccess=()=>resolve();req.onerror=()=>reject(req.error);
   req.onblocked=()=>reject(Error('Synthetic deletion unexpectedly blocked'));
  }));
  assert.equal(await finalPage.evaluate(()=>localStorage.getItem('d33-offline-template:vault')),synced.marker);
  await finalPage.close();
  const missingPage=await migrationContext.newPage();await missingPage.goto(origin+'/entry.html');await waitEntry(missingPage);
  const missingMessage='Op dit apparaat stond een kluis, maar de gegevens zijn er niet meer.';
  await missingPage.waitForFunction(message=>document.body.textContent.includes(message),missingMessage);
  const forbidden='form[data-action=create],form[data-action=pairResume],form[data-action=migrate],form[data-action=resume],form[data-action=open],#app-root';
  assert.equal(await missingPage.locator(forbidden).count(),0);
  assert.equal(await missingPage.evaluate(()=>globalThis.entryContext===undefined),true);
  assert.equal(await readRecord(missingPage),null);
  assert.equal(await missingPage.evaluate(()=>localStorage.getItem('d33-offline-template:vault')),synced.marker);
  assert.equal(await missingPage.locator('form[data-action=pair],form[data-action=restoreRemote],form[data-action=restoreBackup],form[data-action=createNew]').count(),4);
  await missingPage.locator('[data-action=inspect]').click();
  await missingPage.waitForFunction(message=>document.body.textContent.includes(message),missingMessage);
  assert.equal(await missingPage.locator(forbidden).count(),0);
  assert.equal(await readRecord(missingPage),null);
  assert.equal(await missingPage.evaluate(()=>localStorage.getItem('d33-offline-template:vault')),synced.marker);
  assert.equal(requests,beforeSyncCold);
  console.log('D33_TEMPLATE_OFFLINE_MISSING_DB '+JSON.stringify({simulatedEviction:true,markerKept:true,noCreateOrOpen:true,recoveryOffered:true,noAppContext:true,noRecordCreated:true,explicitReinspectSameResult:true,networkRequests:requests-beforeSyncCold}));
 }finally{await migrationContext.close();}
 checkMigrationCalls();
 console.log('D33_OFFLINE_WORKER_CALLS PASS register=0 update=0');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
