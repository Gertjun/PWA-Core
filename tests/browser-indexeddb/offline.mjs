// Synthetic fixture only: a real HTTP origin, service worker precache,
// closed first document, offline fresh navigation, encrypted IDB reopen.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
const manifest=JSON.parse(await readFile('core-manifest.json','utf8'));
const assets=['/','/fixture.js',...manifest.allowlist.map(p=>'/'+p)];
const cacheName='d33-offline-fixture-v1';
const sw=`
const CACHE=${JSON.stringify(cacheName)};
const ASSETS=${JSON.stringify(assets)};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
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
const server=createServer(async(req,res)=>{
 requests++;
 try{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  let body,type;
  if(path==='/'){body=html;type='text/html';}
  else if(path==='/sw.js'){body=sw;type='text/javascript';}
  else if(path==='/fixture.js'){body=fixture;type='text/javascript';}
  else if(assets.includes(path)){body=await readFile('.'+path,'utf8');type=path.endsWith('.css')?'text/css':'text/javascript';}
  else{res.writeHead(404).end();return;}
  res.writeHead(200,{'content-type':type,'cache-control':'no-store'}).end(body);
 }catch{res.writeHead(500).end();}
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{channel:'chrome'});
 const context=await browser.newContext({serviceWorkers:'allow'});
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
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
