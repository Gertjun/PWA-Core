// D34 5b, 5c and 5d in a real browser, through the normal start (shell.js).
// The old versions are the actual published Core files from Git, not copies or
// imitations. Synthetic vaults, synthetic GitHub, one local origin.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
const old={'1.6.0':'3cddf39ff1e145e9b6134449ab55f199d6a1c259','1.11.0':'373d9587cb36ff03c7bde0dd0182d989de860904'};
const git=new Map();
const show=(commit,path)=>{
 const id=commit+':'+path;
 if(!git.has(id))git.set(id,execFileSync('git',['show',id],{maxBuffer:4*1024*1024}).toString());
 return git.get(id);
};
const prefix='d34-recovery',pw='Synthetic vault password one',pw2='Synthetic other password two';
const github={owner:'fixture-only',repo:'never-real',branch:'main',path:'vault.json',token:'synthetic-only'};
const template=await readFile('tests/browser-pairing/index.html','utf8');
const config=(version,backend)=>`export const APP=${JSON.stringify({name:'Synthetic D34',version,storagePrefix:prefix,...(backend?{vaultStorageBackend:backend}:{}),
 kdfIterations:100000,minPasswordLength:12,autoLockMinutes:0,autoBiometricUnlock:false,syncDelaySeconds:9999,syncDetails:false,
 defaultOwner:github.owner,defaultRepo:github.repo,defaultBranch:'main',defaultDataPath:'vault.json'})};
APP.validatePayload=d=>d?.schema===1&&Array.isArray(d.items);`;
const app=`export const app={schemaVersion:1,screens:[{id:'main',label:'Overzicht',icon:'overview'}],
 initialData:()=>({schema:1,items:[]}),migrate:d=>d,merge:(a,b)=>({...a,...b,items:[...new Set([...a.items,...b.items])]}),
 render(root,ctx){globalThis.ctx=ctx;root.textContent='items:'+ctx.data.items.join(',');}};`;
const main="import {start} from './core/shell.js';start().then(()=>globalThis.started=true,e=>globalThis.started=String(e));";
// Cache-first per version, like the apps: an old version keeps running from
// the cache until the user accepts the update.
const worker=version=>`const V=${JSON.stringify(version)};
self.addEventListener('install',e=>e.waitUntil(fetch('./files.json',{cache:'no-store'}).then(r=>r.json()).then(f=>caches.open('d34-'+V+self.registration.scope).then(c=>c.addAll(f)))));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{
 if(e.data?.type==='GET_VERSION')(e.ports[0]??e.source).postMessage(e.ports[0]?V:{type:'VERSION',version:V});
 if(e.data?.type==='SKIP_WAITING')e.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch',e=>{
 if(new URL(e.request.url).origin!==location.origin||e.request.method!=='GET')return;
 e.respondWith(caches.open('d34-'+V+self.registration.scope).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)));
});`;
// Which version each folder serves at this moment.
const deployed={};
const coreFiles=async commit=>commit?execFileSync('git',['ls-tree','-r','--name-only',commit,'js/core/','css/base.css']).toString().trim().split('\n'):
 JSON.parse(await readFile('core-manifest.json','utf8')).allowlist;
const server=createServer(async(req,res)=>{
 try{
  const [,folder,...rest]=new URL(req.url,'http://x').pathname.split('/'),path=rest.join('/'),d=deployed[folder];
  if(folder==='blank')return res.writeHead(200,{'content-type':'text/html','cache-control':'no-store'}).end('<!doctype html><title>blank</title>');
  if(!d)return res.writeHead(404).end();
  let type='text/javascript',body;
  if(path===''){type='text/html';body=d.commit?show(d.commit,'tests/browser-pairing/index.html'):template;}
  else if(path==='sw.js')body=worker(d.version);
  else if(path==='files.json'){type='application/json';body=JSON.stringify(['./','js/main.js','js/app.js','js/config.js',...await coreFiles(d.commit)]);}
  else if(path==='js/config.js')body=config(d.version,d.backend);
  else if(path==='js/app.js')body=app;
  else if(path==='js/main.js')body=main;
  else if(/^(js\/core\/[a-z0-9-]+\.js|css\/base\.css)$/.test(path)){if(path.endsWith('css'))type='text/css';body=d.commit?show(d.commit,path):await readFile(path,'utf8');}
  else return res.writeHead(404).end();
  res.writeHead(200,{'content-type':type,'cache-control':'no-store'}).end(body);
 }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{channel:'chrome'});

async function profile(){
 const context=await browser.newContext({serviceWorkers:'allow',acceptDownloads:true});
 const remote={sha:null,text:null,serial:0,puts:0};
 await context.exposeFunction('syntheticGithub',(method,url,body)=>{
  if(!url.startsWith('https://api.github.com/repos/fixture-only/never-real'))return {status:404,json:{}};
  if(url.endsWith('/never-real'))return {status:200,json:{private:true,default_branch:'main'}};
  if(method==='GET')return remote.text===null?{status:404,json:{}}:{status:200,json:{sha:remote.sha,encoding:'base64',content:remote.text}};
  const next=JSON.parse(body);
  if((next.sha??null)!==remote.sha)return {status:409,json:{}};
  remote.text=next.content;remote.sha='synthetic-'+(++remote.serial);remote.puts++;
  return {status:200,json:{content:{sha:remote.sha}}};
 });
 await context.addInitScript(()=>{
  const native=globalThis.fetch;
  globalThis.fetch=async(url,options={})=>{
   if(!String(url).startsWith('https://api.github.com/'))return native(url,options);
   const r=await globalThis.syntheticGithub(options.method??'GET',String(url),options.body);
   return new Response(JSON.stringify(r.json),{status:r.status});
  };
 });
 const open=async(folder,ready=true)=>{
  const page=await context.newPage();page.setDefaultTimeout(20000);
  page.on('dialog',d=>void d.accept());
  await page.goto(origin+'/'+folder+'/');
  if(ready)await page.waitForFunction(()=>globalThis.started!==undefined);
  return page;
 };
 return {context,remote,open};
}
const bytes=page=>page.evaluate(p=>JSON.stringify(Object.entries(localStorage).filter(([k])=>k.startsWith(p+':')).sort()),prefix);
const reference=page=>page.evaluate(p=>localStorage.getItem(p+':vault'),prefix);
const record=page=>page.evaluate(p=>new Promise((resolve,reject)=>{
 const r=indexedDB.open('pwa-core-vault:'+p,1);r.onerror=()=>reject(r.error);
 r.onupgradeneeded=()=>r.result.createObjectStore('vault-record');
 r.onsuccess=()=>{const q=r.result.transaction('vault-record').objectStore('vault-record').get('current');q.onsuccess=()=>{r.result.close();resolve(JSON.stringify(q.result??null));};};
}),prefix);
const dropDatabase=page=>page.evaluate(p=>new Promise((resolve,reject)=>{
 const r=indexedDB.deleteDatabase('pwa-core-vault:'+p);r.onsuccess=()=>resolve();r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('blocked'));
}),prefix);
const items=page=>page.evaluate(()=>[...globalThis.ctx.data.items]);
const add=(page,item)=>page.evaluate(async i=>{await globalThis.ctx.update(d=>{d.items.push(i);});},item);
const has=(page,text)=>page.waitForFunction(t=>document.body.textContent.includes(t),text).catch(async()=>{
 throw new Error('Not shown: '+text+' | shown: '+(await page.evaluate(()=>document.body.textContent.replace(/\s+/g,' '))).slice(-700));
});

// Unlocking may already have sent the change; count from the given moment.
async function sync(page,remote,puts=0){
 await page.locator('#btn-sync').click();
 for(let i=0;remote.puts<=puts;i++){assert.ok(i<200,'no upload');await page.waitForTimeout(50);}
 await page.waitForFunction(()=>['ok','synced'].includes(document.querySelector('#btn-sync')?.dataset.state));
}
// The localStorage shell: published versions and the current default.
const legacy={
 async create(page,password=pw){
  await page.locator('#form-setup-new [name=password]').fill(password);await page.locator('#form-setup-new [name=confirm]').fill(password);
  await page.locator('#form-setup-new [type=submit]').click();await page.locator('#screen-app').waitFor();
 },
 async unlock(page,password=pw){
  await page.locator('#form-lock [name=password], #screen-lock [name=password]').first().fill(password);
  await page.locator('#screen-lock [type=submit]').first().click();
 },
 async lock(page){await page.locator('#btn-lock').click();await page.locator('#screen-lock').waitFor();},
 async connect(page,folder){
  await page.evaluate(async([f,g])=>{const v=await import('/'+f+'/js/core/vault.js');await v.setDeviceSettings({github:g,autoSync:true});},[folder,github]);
  await legacy.lock(page);await legacy.unlock(page);await page.locator('#screen-app').waitFor();
 }
};
// The new screens.
const form=(page,action)=>page.locator('form[data-action='+action+']');
const recovery={
 async submit(page,action,values){
  const f=form(page,action);
  if(await page.locator('details[data-fold='+action+']').count())await page.locator('details[data-fold='+action+']').evaluate(d=>{d.open=true;});
  for(const [name,value] of Object.entries(values)){
   const input=f.locator('[name='+name+']');
   if(value===true)await input.check();else if(value?.buffer)await input.setInputFiles(value);else await input.fill(value);
  }
  await f.locator('[type=submit]').click();
 },
 async unlock(page,password=pw){await recovery.submit(page,'open',{password});await page.locator('#app-root').waitFor();await page.waitForFunction(()=>globalThis.ctx!==undefined);},
 async lock(page){await page.locator('#btn-lock').click();await page.evaluate(()=>{delete globalThis.ctx;});await page.locator('[data-action=inspect]').first().waitFor();},
};
const isReference=raw=>{try{return JSON.parse(raw).backend==='indexeddb';}catch{return false;}};

// 5c: update from a real old version with an unlocked old tab, a forgotten old
// tab on the first-use screen, and the old version later returning from cache.
async function oldTabs(version){
 const {context,remote,open}=await profile();
 try{
  deployed.app={commit:old[version],version:'1.0.0'};deployed.cached={commit:old[version],version:'1.0.0'};
  const forgotten=await open('app');await forgotten.locator('#screen-setup').waitFor();
  const forgotten2=await open('app');await forgotten2.locator('#screen-setup').waitFor();
  const working=await open('app');await legacy.create(working);
  await working.evaluate(()=>navigator.serviceWorker.ready.then(()=>new Promise(r=>setTimeout(r,300))));
  await add(working,'before update');await legacy.connect(working,'app');
  await sync(working,remote);
  // Publish the new version. Accept the update in another, locked old tab.
  deployed.app={version:'2.0.0',backend:'indexedDB'};
  const updated=await open('app');
  await updated.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();});
  const button=updated.locator('#update-btn');await button.waitFor();
  await Promise.all([updated.waitForEvent('load'),button.click()]);
  // While the old tab is unlocked, nothing can be moved.
  await has(updated,'De kluis is in een ander tabblad geopend.');
  const untouched=await bytes(working);
  assert.equal(await record(updated),'null');
  await add(working,'last change in old tab');assert.notEqual(await bytes(working),untouched);
  await legacy.lock(working);
  await updated.locator('[data-action=inspect]').first().click();
  await recovery.submit(updated,'migrate',{password:pw});await recovery.unlock(updated);
  assert.deepEqual(await items(updated),['before update','last change in old tab']);
  assert.ok(isReference(await reference(updated)));
  // The old tab cannot open or change the vault while the new app is open.
  let before=await bytes(updated);
  await legacy.unlock(working);await working.waitForFunction(()=>!document.querySelector('#lock-error')?.hidden);
  assert.equal(await bytes(updated),before);
  await add(updated,'made in new app');await recovery.lock(updated);
  await legacy.unlock(working);await working.waitForFunction(()=>/nieuwere versie/.test(document.querySelector('#lock-error')?.textContent??''));
  assert.equal(await bytes(updated),before);
  // The old version from the cache, opened again later: same refusal.
  const cached=await open('cached');await cached.locator('#screen-lock').waitFor();
  await legacy.unlock(cached);await cached.waitForFunction(()=>/nieuwere versie/.test(document.querySelector('#lock-error')?.textContent??''));
  assert.equal(await bytes(updated),before);
  // The forgotten tab does overwrite the reference: published code, cannot be changed.
  const durable=await record(updated);
  // 1.6.0 continues with its own vault. 1.11.0 has replaced the reference too,
  // but then stops on the device settings of the first vault.
  const continues=version==='1.6.0';
  if(continues){await legacy.create(forgotten,pw2);await add(forgotten,'typed in forgotten tab');}
  else{
   await forgotten.locator('#form-setup-new [name=password]').fill(pw2);await forgotten.locator('#form-setup-new [name=confirm]').fill(pw2);
   await forgotten.locator('#form-setup-new [type=submit]').click();
   await forgotten.waitForFunction(()=>document.querySelector('#setup-error')?.textContent==='Apparaatinstellingen zijn niet leesbaar.');
  }
  assert.ok(!isReference(await reference(updated)));assert.equal(await record(updated),durable,'old version touched the new storage');
  if(continues)await legacy.lock(forgotten);
  // 5b: found, other vault first copied, wrong password changes nothing.
  await updated.reload();await has(updated,'er is een andere kluis voor in de plaats gezet');
  assert.equal(await form(updated,'restoreMarker').count(),0);
  assert.equal(await form(updated,'create').count()+await form(updated,'open').count()+await form(updated,'migrate').count(),0);
  before=await bytes(updated);
  const [download]=await Promise.all([updated.waitForEvent('download'),updated.locator('[data-action=export-foreign]').click()]);
  const copy=await readFile(await download.path(),'utf8');
  assert.equal(copy,await reference(updated));
  await form(updated,'restoreMarker').waitFor();
  await recovery.submit(updated,'restoreMarker',{password:pw2,confirmRecovery:true});await has(updated,'Het wachtwoord is onjuist.');
  assert.equal(await bytes(updated),before);assert.equal(await record(updated),durable);
  await recovery.submit(updated,'restoreMarker',{password:pw,confirmRecovery:true});await has(updated,'Je kluis is hersteld.');
  await recovery.unlock(updated);
  assert.deepEqual(await items(updated),['before update','last change in old tab','made in new app']);
  // The other vault is not lost either.
  assert.deepEqual(await updated.evaluate(async([text,password])=>{
   const {createVault}=await import('/app/js/core/vault-factory.js');
   const m=new Map(),v=createVault({storagePrefix:'d34-copy',kdfIterations:100000,storage:{get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,x)=>m.set(k,x),removeItem:k=>m.delete(k)}});
   await v.importEnvelope(JSON.parse(text),password);const r=v.getData().items;await v.dispose();return r;
  },[copy,pw2]),continues?['typed in forgotten tab']:[]);
  await recovery.lock(updated);
  // A reset in an old version removes the reference, never the vault.
  for(const tab of [forgotten,working,cached])await tab.close();
  if(continues){
   await legacy.create(forgotten2,pw2);
   await forgotten2.evaluate(()=>document.querySelector('#btn-reset').click());
  }else{
   // Not reachable through the screens of 1.11.0; use its own vault code.
   await forgotten2.evaluate(async()=>{const v=await import('/app/js/core/vault.js');await v.reset();location.reload();});
  }
  await updated.waitForFunction(p=>localStorage.getItem(p+':vault')===null,prefix);
  // The old tab reloads itself after the reset and then runs the new version.
  await has(forgotten2,'Je bestaande kluis is teruggevonden op dit apparaat.');await forgotten2.close();
  await updated.reload();await has(updated,'Je bestaande kluis is teruggevonden op dit apparaat.');
  before=await bytes(updated);
  await recovery.submit(updated,'restoreMarker',{password:'Synthetic wrong password'});await has(updated,'Het wachtwoord is onjuist.');
  assert.equal(await bytes(updated),before);
  await recovery.submit(updated,'restoreMarker',{password:pw});await has(updated,'Je kluis is hersteld.');await recovery.unlock(updated);
  assert.deepEqual(await items(updated),['before update','last change in old tab','made in new app']);
  // The connection survived the whole route: the change reaches GitHub.
  const puts=remote.puts;await add(updated,'after recovery');await sync(updated,remote,puts);
  // 5d after the move: the backup still opens in the version that made the
  // vault, and a deliberate reset wipes this device but not GitHub.
  await recovery.lock(updated);const blank=await open('blank',false);
  assert.deepEqual(await blank.evaluate(async([prefix,password])=>{
   const session=await import('/app/js/core/indexeddb-vault-session.js'),{createVault}=await import('/cached/js/core/vault-factory.js');
   const options={storagePrefix:prefix,kdfIterations:100000,validatePayload:d=>d?.schema===1&&Array.isArray(d.items)};
   const s=await session.openIndexedVaultSession({...options,password}),text=(await s.readBackup()).text;
   const m=new Map(),v=createVault({storagePrefix:'d34-backup',kdfIterations:100000,storage:{get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,x)=>m.set(k,x),removeItem:k=>m.delete(k)}});
   await v.importEnvelope(JSON.parse(text),password);const items=v.getData().items.length;await v.dispose();
   await s.confirmReset((await s.prepareReset()).confirmation,{confirmed:true});
   const left=['sync','device','device-id','biometric'].filter(k=>localStorage.getItem(prefix+':'+k)!==null);
   return {items,left,state:(await session.inspectIndexedVaultLifecycle(options)).state};
  },[prefix,pw]),{items:4,left:[],state:'reset-tombstone'});
  assert.ok(!(await record(blank)).includes('envelope'));assert.ok(remote.text);
  console.log('PASS: 5c '+version+' unlocked old tab, forgotten old tab, cached old version, reset in old version; nothing lost');
 }finally{await context.close();}
}

// 5b: the whole database is gone.
async function databaseLost(){
 const {context,remote,open}=await profile();
 try{
  deployed.app={version:'2.0.0',backend:'indexedDB'};
  const page=await open('app');
  await recovery.submit(page,'create',{password:pw,confirm:pw});await recovery.unlock(page);await add(page,'in backup');
  const backup=JSON.parse(await record(page)).snapshot.envelope;
  remote.text=Buffer.from(backup).toString('base64');remote.sha='synthetic-1';remote.serial=1;
  await recovery.lock(page);
  const lose=async()=>{await dropDatabase(page);await page.reload();await has(page,'Op dit apparaat stond een kluis');
   await has(page,'kan de app niet terughalen');
   assert.equal(await form(page,'create').count()+await form(page,'open').count(),0);assert.equal(await record(page),'null');};
  const file=(text,name='kluis-backup.json')=>({name,mimeType:'application/json',buffer:Buffer.from(text)});
  await lose();const before=await bytes(page);
  // Mistakes change nothing and leave the choices available.
  for(const [action,values,message] of [
   ['restoreBackup',{restoreFile:file(backup),password:'Synthetic wrong password'},'Het wachtwoord is onjuist.'],
   ['restoreBackup',{restoreFile:file('not json'),password:pw},'Dit is geen geldig kluisbestand'],
   ['restoreBackup',{restoreFile:file('{"a":1}'),password:pw},'Dit is geen geldig kluisbestand'],
   ['restoreRemote',{path:'vault.json',token:'synthetic-only',password:'Synthetic wrong password'},'Het wachtwoord is onjuist.'],
   ['restoreRemote',{repo:'elsewhere',token:'synthetic-only',password:pw},'Er staat geen kluisbestand op dit pad.'],
  ]){
   await recovery.submit(page,action,values);await has(page,message);
   assert.equal(await bytes(page),before);assert.equal(await record(page),'null');
  }
  assert.equal(await page.locator('form[data-action=createNew] [type=submit]').isVisible(),false,'starting over must stay folded');
  assert.equal(await page.evaluate(async([prefix,password])=>{
   const {createIndexedVaultStartup}=await import('/app/js/core/indexeddb-vault-session.js');
   const s=createIndexedVaultStartup({storagePrefix:prefix,kdfIterations:100000,validatePayload:()=>true});
   return s.execute(await s.inspect(),'createNew',{password,initialData:{schema:1,items:[]}}).then(()=>'created',e=>e.code);
  },[prefix,pw2]),'LOSS_CONFIRMATION');
  await recovery.submit(page,'createNew',{password:pw2,confirm:pw2}); // without the checkbox the browser blocks it
  assert.equal(await record(page),'null');assert.equal(await bytes(page),before);
  await recovery.submit(page,'restoreBackup',{restoreFile:file(backup),password:pw});await has(page,'Je kluis is teruggezet.');
  await recovery.unlock(page);assert.deepEqual(await items(page),['in backup']);assert.ok(isReference(await reference(page)));await recovery.lock(page);
  await lose();await recovery.submit(page,'restoreRemote',{token:'synthetic-only',password:pw});await has(page,'Je kluis is teruggezet.');
  await recovery.unlock(page);assert.deepEqual(await items(page),['in backup']);
  const puts=remote.puts;await add(page,'after remote restore');await sync(page,remote,puts);
  await recovery.lock(page);
  await lose();
  const code=await page.evaluate(async([g,p,text,password])=>{
   const {createVault}=await import('/app/js/core/vault-factory.js'),pair=await import('/app/js/core/pair.js');
   const m=new Map(),v=createVault({storagePrefix:'d34-pair',kdfIterations:100000,storage:{get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,x)=>m.set(k,x),removeItem:k=>m.delete(k)}});
   await v.importEnvelope(JSON.parse(text),password);const r=await pair.createFullPairingCode({syncConfig:g,dataKey:v.getDataKey(),context:p});await v.dispose();return typeof r==='string'?r:r.payload??r.code;
  },[github,prefix,backup,pw]);
  await page.evaluate(p=>localStorage.setItem(p+':biometric','stale synthetic credential'),prefix);
  await recovery.submit(page,'pair',{input:code});await form(page,'open').waitFor();await recovery.unlock(page);
  assert.deepEqual(await items(page),['in backup','after remote restore']);await recovery.lock(page);
  await lose();
  await recovery.submit(page,'createNew',{password:pw2,confirm:pw2,confirmRecovery:true});await form(page,'open').waitFor();
  assert.equal(await page.evaluate(p=>localStorage.getItem(p+':biometric'),prefix),null);
  await recovery.unlock(page,pw2);assert.deepEqual(await items(page),[]);await recovery.lock(page);
  // Everything wiped at once: the app cannot know, but says how to get back.
  await dropDatabase(page);await page.evaluate(()=>localStorage.clear());await page.reload();
  await has(page,'Had je hier eerder al een kluis?');
  await recovery.submit(page,'restoreRemote',{token:'synthetic-only',password:pw});await has(page,'Je kluis is teruggezet.');
  await recovery.unlock(page);assert.deepEqual(await items(page),['in backup','after remote restore']);
  console.log('PASS: 5b lost database: honest message, backup, GitHub, pairing code, deliberate new start, full wipe');
 }finally{await context.close();}
}

// 5c in detail: the move is interrupted at each point and an old version acts
// before the new app returns. Every vault must remain available afterwards.
async function interrupted(version){
 const {context,open}=await profile();
 try{
  deployed.app={version:'2.0.0',backend:'indexedDB'};deployed.cached={commit:old[version],version:'1.0.0'};
  const page=await open('blank',false);
  const rows=await page.evaluate(async([prefix,pw,pw2])=>{
   const oldFactory=await import('/cached/js/core/vault-factory.js'),factory=await import('/app/js/core/vault-factory.js');
   const session=await import('/app/js/core/indexeddb-vault-session.js'),{openIndexedVaultStorage}=await import('/app/js/core/indexeddb-vault-storage.js');
   const valid=d=>d?.schema===1&&Array.isArray(d.items),base={storagePrefix:prefix,kdfIterations:100000};
   const opts={...base,validatePayload:valid},key=prefix+':vault',rows=[];
   const memory=()=>{const m=new Map();return {get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,x)=>m.set(k,x),removeItem:k=>m.delete(k)};};
   const readBytes=async(text,password)=>{const v=factory.createVault({...base,storagePrefix:'d34-read',storage:memory()});try{await v.importEnvelope(JSON.parse(text),password);return v.getData().items.join();}finally{await v.dispose();}};
   const put=change=>new Promise((resolve,reject)=>{const r=indexedDB.open('pwa-core-vault:'+prefix,1);r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,tx=db.transaction('vault-record','readwrite'),s=tx.objectStore('vault-record'),g=s.get('current');g.onsuccess=()=>s.put(change(g.result),'current');tx.oncomplete=()=>{db.close();resolve();};};});
   for(const point of ['staged','marking','marked','active'])for(const action of ['none','change','create','import','import older copy','import newer copy','reset','reset+create']){
    await new Promise((resolve,reject)=>{const r=indexedDB.deleteDatabase('pwa-core-vault:'+prefix);r.onsuccess=resolve;r.onerror=reject;r.onblocked=()=>reject(Error('blocked'));});
    localStorage.clear();
    let v=oldFactory.createVault({...base,storage:localStorage});
    await v.create(pw,{schema:1,items:['older']});const older=JSON.stringify(v.getEnvelope());
    await new Promise(resolve=>setTimeout(resolve,5));await v.setData({schema:1,items:['original']});v.getDeviceId();await v.setDeviceSettings({kept:true});
    // The same vault, changed on another device and fetched from GitHub.
    const local=localStorage.getItem(key);await v.setData({schema:1,items:['newer']});const newer=JSON.stringify(v.getEnvelope());
    await v.dispose();localStorage.setItem(key,local);localStorage.setItem(prefix+':sync',JSON.stringify({sha:null,dirty:true}));
    // Stop the move at the chosen point.
    if(point==='active')await session.initializeIndexedVault({...opts,mode:'migrate',password:pw});
    else{
     const abort=new AbortController();
     const storage={getItem:k=>localStorage.getItem(k),removeItem:k=>localStorage.removeItem(k),setItem:(k,x)=>{
      if(point!=='marked')throw new Error('synthetic stop');localStorage.setItem(k,x);abort.abort();}};
     let stopped=false;try{await session.initializeIndexedVault({...opts,mode:'migrate',password:pw,storage,signal:abort.signal});}catch{stopped=true;}
     if(!stopped)throw Error('not interrupted');
     // A crash gives the code no chance to take the note back.
     if(point==='marking')await put(r=>({...r,marking:true}));
    }
    // An old version, without any lock.
    const expected=['original'];let performed=action;
    v=oldFactory.createVault({...base,storage:localStorage});
    if(action==='change'){
     try{await v.unlockWithPassword(pw);await v.setData({schema:1,items:['original','changed']});expected[0]='original,changed';}
     catch{performed='change refused';}
    }
    if(action==='import older copy')await v.importEnvelope(JSON.parse(older),pw);
    if(action==='import newer copy'){
     await v.importEnvelope(JSON.parse(newer),pw);
     // Before the move has started this is simply the normal vault changing.
     if(point==='staged')expected[0]='newer';else expected.push('newer');
    }
    if(action.startsWith('reset'))await v.reset();
    if(action.endsWith('create')){await v.create(pw2,{schema:1,items:['other']});expected.push('other');}
    if(action==='import'){
     const o=oldFactory.createVault({...base,storagePrefix:'d34-other',storage:memory()});await o.create(pw2,{schema:1,items:['other']});const e=o.getEnvelope();await o.dispose();
     await v.importEnvelope(e,pw2);expected.push('other');
    }
    await v.dispose();
    // The new app returns. Follow only what it offers.
    const startup=session.createIndexedVaultStartup(opts),states=[],found=[];
    let offer=await startup.inspect();states.push(offer.state);let kept;
    if(offer.state==='marker-lost'&&offer.found!=='none'){
     let refused=false;const raw=localStorage.getItem(key);
     try{await startup.execute(offer,'restoreMarker',{password:pw});}catch(e){refused=e.code==='FOREIGN_COPY';}
     if(!refused||localStorage.getItem(key)!==raw)throw Error('replaced other vault without copy');
     offer=await startup.inspect();const copy=await startup.execute(offer,'exportForeign',{});kept=copy.foreign;
     try{found.push(await readBytes(copy.text,pw2));}catch{found.push(await readBytes(copy.text,pw));}
     offer=await startup.inspect();
    }
    const next={legacy:'migrate',staged:'resume','staged-marked':'resume','marker-lost':'restoreMarker'}[offer.state];
    if(next){
     const raw=localStorage.getItem(key);let refused=false;
     try{await startup.execute(offer,next,{password:'Synthetic wrong password',foreignKept:kept});}catch(e){refused=e.name==='WrongPasswordError';}
     if(!refused||localStorage.getItem(key)!==raw)throw Error('wrong password changed something');
     offer=await startup.inspect();await startup.execute(offer,next,{password:pw,foreignKept:kept});offer=await startup.inspect();
    }
    if(offer.state!=='active')throw Error('not recovered: '+offer.state);
    const opened=await startup.execute(offer,'open',{password:pw});
    found.unshift(opened.getData().items.join());if((await opened.getDeviceSettings())?.kept!==true)throw Error('settings lost');
    await opened.close();
    rows.push({point,action:performed,state:states[0],ok:expected.every(x=>found.includes(x)),found});
   }
   // A vault made by an old version after a completed reset is a normal vault.
   await new Promise(resolve=>{const r=indexedDB.deleteDatabase('pwa-core-vault:'+prefix);r.onsuccess=resolve;});localStorage.clear();
   const startup=session.createIndexedVaultStartup(opts);
   await startup.execute(await startup.inspect(),'create',{password:pw,initialData:{schema:1,items:['wiped']}});
   const s=await startup.execute(await startup.inspect(),'open',{password:pw});
   await s.confirmReset((await s.prepareReset()).confirmation,{confirmed:true});
   localStorage.removeItem(key);
   const v=oldFactory.createVault({...base,storage:localStorage});await v.create(pw2,{schema:1,items:['after reset']});await v.dispose();
   const offer=await startup.inspect();await startup.execute(offer,'migrate',{password:pw2});
   const again=await startup.execute(await startup.inspect(),'open',{password:pw2});
   rows.push({point:'reset-tombstone',action:'reset+create',state:offer.state,ok:again.getData().items.join()==='after reset',found:[]});await again.close();
   return rows;
  },[prefix,pw,pw2]);
  assert.equal(rows.length,33);
  assert.deepEqual(rows.filter(r=>!r.ok),[],'data lost');
  console.log('D34_INTERRUPTED_MOVE '+JSON.stringify({version,cases:rows.length,lost:0,rows:rows.map(r=>[r.point,r.action,r.state].join('/'))}));
 }finally{await context.close();}
}

// 5d: a vault made by an old version behaves the same after the update when
// the app keeps the normal storage. The same steps run in both versions.
async function unchangedDefault(version){
 const {context,remote,open}=await profile();
 try{
  deployed.app={commit:old[version],version:'1.0.0'};
  let page=await open('app');await legacy.create(page);await add(page,'made by old');await legacy.connect(page,'app');
  await sync(page,remote);
  await legacy.lock(page);
  const start=await page.evaluate(()=>Object.entries(localStorage)),remoteStart={...remote};
  await page.close();
  const results={};deployed.old={commit:old[version],version:'1.0.0'};deployed.new={version:'1.0.0'};
  for(const folder of ['old','new']){
   Object.assign(remote,remoteStart);
   const setup=await open('blank',false);await setup.evaluate(e=>{localStorage.clear();for(const [k,v] of e)localStorage.setItem(k,v);},start);await setup.close();
   page=await open(folder);const r=results[folder]={};
   await page.locator('#screen-lock').waitFor();
   await legacy.unlock(page,'Synthetic wrong password');await page.waitForFunction(()=>!document.querySelector('#lock-error').hidden);
   r.wrong=await page.locator('#lock-error').textContent();r.unchanged=JSON.stringify(await page.evaluate(()=>Object.entries(localStorage).sort()))===JSON.stringify([...start].sort());
   await legacy.unlock(page);await page.locator('#screen-app').waitFor();r.opened=await items(page);
   await add(page,'changed');r.changed=await items(page);
   const puts=remoteStart.puts;await sync(page,remote,puts);r.uploads=remote.puts-puts;
   const [download]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>document.querySelector('#btn-export').click())]);
   r.backupName=download.suggestedFilename().replace(/\d/g,'0');const backup=await readFile(await download.path(),'utf8');
   r.backup=await page.evaluate(async([f,text,password])=>{
    const {createVault}=await import('/'+f+'/js/core/vault-factory.js');
    const m=new Map(),v=createVault({storagePrefix:'d34-check',kdfIterations:100000,storage:{get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,x)=>m.set(k,x),removeItem:k=>m.delete(k)}});
    await v.importEnvelope(JSON.parse(text),password);const x=v.getData().items;await v.dispose();return x;
   },[folder,backup,pw]);
   await legacy.lock(page);
   r.keys=await page.evaluate(p=>Object.keys(localStorage).filter(k=>k.startsWith(p)).sort(),prefix);
   r.databases=(await page.evaluate(()=>indexedDB.databases())).length;
   // The other version still reads the result: no hidden format change.
   const reader=await open('blank',false);
   r.readBack=await reader.evaluate(async([f,p,password])=>{
    const {createVault}=await import('/'+f+'/js/core/vault-factory.js');const v=createVault({storagePrefix:p,kdfIterations:100000});
    await v.unlockWithPassword(password);const x=v.getData().items;v.lock();await v.dispose();return x;
   },[folder==='new'?'old':'new',prefix,pw]);await reader.close();
   await legacy.unlock(page);await page.locator('#screen-app').waitFor();
   await page.evaluate(()=>document.querySelector('#btn-reset').click());
   await page.waitForFunction(p=>!['vault','sync','device','device-id','biometric'].some(k=>localStorage.getItem(p+':'+k)!==null),prefix);
   await page.locator('#screen-setup').waitFor();r.afterReset=await page.evaluate(p=>Object.keys(localStorage).filter(k=>k.startsWith(p)).sort(),prefix);r.remoteKept=remote.text!==null;
   await page.close();
  }
  assert.deepEqual(results.new,results.old);
  assert.deepEqual(results.new.opened,['made by old']);assert.deepEqual(results.new.backup,['made by old','changed']);
  assert.equal(results.new.databases,0);assert.equal(results.new.unchanged,true);assert.equal(results.new.uploads,1);
  console.log('PASS: 5d '+version+' open, wrong password, change, sync, backup, reset are the same: '+JSON.stringify(results.new));
 }finally{await context.close();}
}

try{
 for(const version of Object.keys(old)){await oldTabs(version);await interrupted(version);await unchangedDefault(version);}
 await databaseLost();
}finally{await browser.close();server.close();}
