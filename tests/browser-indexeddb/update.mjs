// D33 synthetic real-browser worker handoff. Synthetic vault data only.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';

let version='1';
const helper=await readFile(new URL('../../js/core/indexeddb-update-handoff.js',import.meta.url),'utf8');
const manifest=JSON.parse(await readFile(new URL('../../core-manifest.json',import.meta.url),'utf8'));
const corePaths=new Set(manifest.allowlist.filter(path=>path.startsWith('js/core/')).map(path=>'/'+path));
const entryTemplate=(await readFile(new URL('../browser-pairing/index.html',import.meta.url),'utf8'))
 .replace('<section id="settings-sync"', '<section id="settings-fixture" class="settings-section app-settings" data-title="Synthetische instellingen" data-app-page hidden></section><section id="settings-sync"')
 .replace('<li><button type="button" class="menu-row" data-page="sync">','<li><button type="button" class="menu-row" data-page="fixture">Synthetische instellingen</button></li><li><button type="button" class="menu-row" data-page="sync">');
const entryConfig=`export const APP={name:'Synthetic D33 entry',version:'1.0.0',vaultStorageBackend:'indexedDB',
 storagePrefix:'d33-template-entry',kdfIterations:100000,minPasswordLength:12,autoLockMinutes:0,autoBiometricUnlock:false,
 syncDelaySeconds:20,syncDetails:true,defaultBranch:'main',defaultDataPath:'fixture.json',
 validatePayload:d=>d?.schema===1&&typeof d.text==='string'};`;
const entryApp=`globalThis.syntheticAppImported=true;
if(globalThis.delayEntryApp){globalThis.entryAppLoading=true;await new Promise(resolve=>globalThis.releaseEntryApp=resolve);}
export const app={schemaVersion:1,screens:[{id:'main',label:'Overzicht',icon:'overview'}],
 initialData:()=>({schema:1,text:'Synthetic entry private data'}),migrate:d=>d,merge:(a,b)=>a,
 render(root,ctx){globalThis.entryContext=ctx;root.textContent=ctx.data.text;},
 renderSettings(page,section,ctx){section.textContent=page+' '+ctx.data.text;}};
if(globalThis.fixtureMissingRenderer)delete app.renderSettings;
if(globalThis.fixtureCustomSettings)app.openSettings=()=>{globalThis.customSettingsCalled=true;};`;
const pageSource=`
import {createIndexedVaultUpdateHandoff,registerIndexedVaultUpdates} from '/handoff.js';
const check=(condition,message)=>{if(!condition)throw Error(message);};
const wait=async(predicate)=>{
 const deadline=performance.now()+15000;
 while(!predicate()){
  if(performance.now()>deadline)throw Error('Timed out waiting for worker state');
  await new Promise(resolve=>setTimeout(resolve,25));
 }
};
const setVersion=async(value)=>{
 const response=await fetch('/test-version',{method:'POST',body:value});
 check(response.ok,'Version fixture failed');
};
const readVersion=worker=>new Promise((resolve,reject)=>{
 const channel=new MessageChannel();
 const timeout=setTimeout(()=>{channel.port1.close();reject(Error('No version response'));},5000);
 channel.port1.onmessage=event=>{clearTimeout(timeout);channel.port1.close();resolve(event.data);};
 worker.postMessage({type:'GET_VERSION'},[channel.port2]);
});
globalThis.activeVersion=async()=>{
 await wait(()=>!!navigator.serviceWorker.controller);
 return readVersion(navigator.serviceWorker.controller);
};
globalThis.runUpdateScenario=async(scenario)=>{
 await setVersion('1');
 const reg=await navigator.serviceWorker.register('/sw.js');
 await navigator.serviceWorker.ready;
 await wait(()=>!!navigator.serviceWorker.controller);
 const old=navigator.serviceWorker.controller;
 check(await readVersion(old)==='1','Incorrect initial controller');
 await setVersion('2');await reg.update();
 await wait(()=>reg.waiting?.state==='installed');
 const target=reg.waiting;
 check(await readVersion(target)==='2','Incorrect waiting worker');
 let finish,reloads=0,calls=0;
 const handoff=createIndexedVaultUpdateHandoff({
  prepareUpdate:()=>{calls++;return new Promise(resolve=>{finish=resolve;});},
  readWaiting:()=>reg.waiting,readController:()=>navigator.serviceWorker.controller,
  reload:()=>{reloads++;}
 });
 const onChange=()=>handoff.controllerChanged();
 navigator.serviceWorker.addEventListener('controllerchange',onChange);
 try{
  const pending=handoff.request(target);
  check(await handoff.request(target)==='busy','Concurrent request admitted');
  check(calls===1&&reg.waiting===target&&navigator.serviceWorker.controller===old&&reloads===0,'Worker changed before preparation');
  if(scenario==='success'){
   finish(true);check(await pending==='sent','Confirmed handoff not sent');
   await wait(()=>navigator.serviceWorker.controller===target&&reloads===1);
   check(await globalThis.activeVersion()==='2','Wrong active worker');
   check(handoff.controllerChanged()===false&&reloads===1,'Reload repeated');
   return {scenario,reloads,active:await globalThis.activeVersion()};
  }
  check(scenario==='stale','Unknown scenario');
  await setVersion('3');await reg.update();
  await wait(()=>reg.waiting?.state==='installed'&&reg.waiting!==target);
  const replacement=reg.waiting;
  check(await readVersion(replacement)==='3','Wrong replacement worker');
  finish(true);check(await pending==='closed-stale','Stale worker accepted');
  check(navigator.serviceWorker.controller===old&&reg.waiting===replacement&&reloads===0,'Unexpected activation');
  check(await handoff.request(replacement)==='retired','Replacement admitted after closure');
  // Simulate activation from outside this coordinator, not a local request.
  replacement.postMessage({type:'SKIP_WAITING'});
  await wait(()=>navigator.serviceWorker.controller===replacement);
  check(await globalThis.activeVersion()==='3'&&reloads===0,'Unrelated activation reloaded document');
  return {scenario,reloads,active:await globalThis.activeVersion()};
 }finally{navigator.serviceWorker.removeEventListener('controllerchange',onChange);handoff.dispose();}
};
globalThis.runInitialVersionGate=async()=>{
 await setVersion('1');
 const reg=await navigator.serviceWorker.register('/sw.js');
 await navigator.serviceWorker.ready;await wait(()=>!!navigator.serviceWorker.controller);
 const root=document.createElement('main'),banner=document.createElement('section'),button=document.createElement('button'),
  status=document.createElement('p'),versionWarning=document.createElement('p');
 banner.append(button,status);document.body.append(root,banner,versionWarning);
 let starts=0,retirements=0;
 const host={start:async()=>{starts++;root.textContent='Synthetic auth offer';},
  prepareUpdate:async()=>true,retireForExternalUpdate:()=>{retirements++;root.replaceChildren();}};
 const wrong=await registerIndexedVaultUpdates({host,banner,button,status,versionWarning,version:'2',scriptURL:'/sw.js'});
 try{
  check(await wrong.startVerified({timeoutMs:5000})===false&&starts===0&&!root.textContent,'Mismatched worker started auth');
  check(!versionWarning.hidden,'Mismatch warning missing');
 }finally{wrong.dispose();}
 const correct=await registerIndexedVaultUpdates({host,banner,button,status,versionWarning,version:'1',scriptURL:'/sw.js'});
 try{
  check(await correct.startVerified({timeoutMs:5000})&&starts===1&&root.textContent==='Synthetic auth offer','Verified worker failed to start');
  check(await correct.startVerified()&&starts===1,'Verified startup repeated');
  check(await correct.checkForUpdate()==='none','Unchanged worker reported an update');
  await setVersion('2');await correct.checkForUpdate();await wait(()=>!!reg.waiting);
  check(await correct.checkForUpdate()==='available'&&await globalThis.activeVersion()==='1','Discovery failed or activated waiting worker');
  reg.waiting.postMessage({type:'SKIP_WAITING'});
  await wait(()=>retirements===1);
  check(await correct.startVerified()===false&&!root.textContent,'Retired worker reopened auth');
  check(await correct.checkForUpdate()==='unavailable','Retired worker admitted update discovery');
  return {starts,retirements,mismatchBlocked:true,manualDiscovery:true,active:await globalThis.activeVersion()};
 }finally{correct.dispose();}
};
globalThis.verifyHostReopen=async()=>{
 const {openIndexedVaultSession}=await import('/js/core/indexeddb-vault-session.js');
 const session=await openIndexedVaultSession({storagePrefix:'d33-worker-host',kdfIterations:100000,
  validatePayload:d=>d?.schema===1&&typeof d.text==='string',password:'Synthetic D33 worker password'});
 try{
  const data=session.getData(),settings=await session.getDeviceSettings();
  check(data.text==='Synthetic pending mutation'&&settings.synthetic==='preserved','Durable data/settings lost');
  return session.getStorageStatus().durableRevision;
 }finally{await session.close();}
};
globalThis.runHostUpdateScenario=async(scenario='host')=>{
 const {initializeIndexedVault,createIndexedVaultStartup,openIndexedVaultSession}=await import('/js/core/indexeddb-vault-session.js');
 const {createIndexedVaultShellHost}=await import('/js/core/indexeddb-shell-host.js');
 const options={storagePrefix:'d33-worker-host',kdfIterations:100000,validatePayload:d=>d?.schema===1&&typeof d.text==='string'};
 const password='Synthetic D33 worker password';
 await initializeIndexedVault({...options,mode:'create',password,initialData:{schema:1,text:'Synthetic private fixture'}});
 const root=document.createElement('main'),banner=document.createElement('section'),button=document.createElement('button'),
  status=document.createElement('p'),versionWarning=document.createElement('p');
 button.textContent='Bijwerken';banner.append(button,status);document.body.append(root,banner,versionWarning);
 let ctx,reloads=0;
 const startup=createIndexedVaultStartup(options);let inspections=0;
 const host=createIndexedVaultShellHost({root,startup:{inspect:args=>{inspections++;return startup.inspect(args);},execute:startup.execute,invalidate:startup.invalidate},initialData:()=>({schema:1,text:'unused'}),
  render(node,context){ctx=context;node.textContent=context.data.text;}});
 await setVersion('1');
 // Exercise the real host, not just a mock start callback: neither the
 // status button nor an arriving pairing link may bypass worker admission.
 const wrong=await registerIndexedVaultUpdates({host,banner,button,status,versionWarning,version:'2',scriptURL:'/sw.js'});
 try{
  await navigator.serviceWorker.ready;await wait(()=>!!navigator.serviceWorker.controller);
  check(await wrong.startVerified({timeoutMs:5000})===false,'Mismatched real host started');
  check(!root.querySelector('[data-action=inspect]')&&!root.querySelector('form')&&inspections===0,'Pre-verification controls exposed');
  history.replaceState(null,'','/#pair=invalid');
  window.dispatchEvent(new Event('hashchange'));
  await Promise.resolve();
  check(!location.hash&&inspections===0&&!root.querySelector('form'),'Pair link bypassed real host version gate or was retained');
  window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));
  check(!root.querySelector('[data-action=inspect]')&&inspections===0,'Resume bypassed real host version gate');
 }finally{wrong.dispose();}
 const binding=await registerIndexedVaultUpdates({host,banner,button,status,versionWarning,version:'1',scriptURL:'/sw.js',reload:()=>{reloads++;}});
 try{
  const reg=binding.registration;check(!!reg,'Worker registration failed');
  const old=navigator.serviceWorker.controller;
  check(await binding.startVerified({timeoutMs:5000})&&inspections===1,'Active worker version was not confirmed or inspected repeatedly');
  const form=root.querySelector('form[data-action=open]');check(!!form,'Open form missing');
  form.elements.namedItem('password').value=password;form.requestSubmit();
  await wait(()=>!!ctx&&root.querySelector('section[aria-label=Applicatie]')?.hidden===false);
  await ctx.setDeviceSettings({synthetic:'preserved',autoLockMinutes:0});
  await ctx.update(d=>{d.text='Synthetic durable mutation';});
  await setVersion('2');await reg.update();
  await wait(()=>!!reg.waiting&&!banner.hidden&&!button.disabled);
  const target=reg.waiting;
  const denied=async()=>{
   button.click();await wait(()=>!button.disabled&&status.textContent.includes('Bijwerken kan nog niet'));
   check(reg.waiting===target&&navigator.serviceWorker.controller===old&&reloads===0,'Denied update activated');
  };
  let release;
  const mutation=ctx.update(async d=>{await new Promise(resolve=>{release=resolve;});return d;});
  await wait(()=>typeof release==='function');await denied();release();await mutation;
  const originalPut=IDBObjectStore.prototype.put;
  let rejected=false;
  try{
   IDBObjectStore.prototype.put=function(){throw new DOMException('synthetic quota','QuotaExceededError');};
   try{await ctx.update(d=>{d.text='Synthetic pending mutation';});}catch(error){rejected=error.code==='QUOTA';}
  }finally{IDBObjectStore.prototype.put=originalPut;}
  check(rejected,'Quota fault not exercised');
  check(!root.textContent.includes('Synthetic pending mutation'),'Pending payload exposed');await denied();
  if(scenario==='external'){
   // Simulate another client activating the waiting worker while this
   // document still owns an unconfirmed encrypted snapshot.
   target.postMessage({type:'SKIP_WAITING'});
   await wait(()=>navigator.serviceWorker.controller===target&&status.textContent.includes('herlaad niet'));
   await wait(()=>root.textContent.includes('Kluis blijft afgeschermd.'));
   check(reloads===0&&button.disabled,'External activation reloaded or reoffered update');
   let blocked=false;
   try{const opened=await openIndexedVaultSession({...options,password});await opened.close();}
   catch(error){blocked=error.name==='SessionLockBusyError';}
   check(blocked,'Pending session lost its exclusive lock');
   check(!root.textContent.includes('Synthetic pending mutation'),'External activation exposed pending payload');
   root.querySelector('[data-action=retry-storage]').click();
   await wait(()=>!root.querySelector('[data-action=retry-storage]')&&root.querySelector('[data-action=lock]'));
   root.querySelector('[data-action=lock]').click();
   await wait(()=>root.textContent.includes('Oude appversie geblokkeerd.'));
   const revision=await globalThis.verifyHostReopen();
   await host.start();check(!root.querySelector('form[data-action=open]'),'Externally retired document can reopen');
   check(reloads===0,'External activation caused a late reload');
   return {scenario,reloads,active:await globalThis.activeVersion(),revision,denied:2,preStartBlocked:true};
  }
  root.querySelector('[data-action=retry-storage]').click();
  await wait(()=>!root.querySelector('[data-action=retry-storage]')&&root.querySelector('[data-action=reveal]'));
  const retired=ctx;
  button.click();await wait(()=>navigator.serviceWorker.controller===target&&reloads===1);
  check(button.disabled&&status.textContent.includes('Kluis vergrendeld'),'Update status not terminal');
  check(!root.textContent.includes('Synthetic durable mutation')&&!root.textContent.includes('Synthetic pending mutation'),'Private data survived update');
  let inaccessible=false;try{void retired.data;}catch(error){inaccessible=error.code==='SESSION_REQUIRED';}
  check(inaccessible,'Retired context still live');
  const revision=await globalThis.verifyHostReopen();
  await host.start();check(!root.querySelector('form[data-action=open]'),'Old document can reopen');
  await wait(()=>!versionWarning.hidden);check(versionWarning.textContent.includes('andere appversie'),'Version mismatch missing');
  return {scenario:'host',reloads,active:await globalThis.activeVersion(),revision,denied:2,preStartBlocked:true};
 }finally{binding.dispose();await host.dispose();}
};
`;
const server=createServer(async(req,res)=>{
 const reply=(type,body)=>res.writeHead(200,{'content-type':type,'cache-control':'no-store'}).end(body);
 if(req.method==='POST'&&req.url==='/test-version'){
  let body='';for await(const chunk of req)body+=chunk;
  if(!['1','2','3'].includes(body))return res.writeHead(400).end();
  version=body;return reply('text/plain','OK');
 }
 if(req.method!=='GET')return res.writeHead(405).end();
 if(req.url==='/')return reply('text/html','<!doctype html><meta charset="utf-8"><title>Synthetic D33 update</title><script type="module" src="/fixture.js"></script>');
 if(req.url==='/entry.html')return reply('text/html',entryTemplate);
 if(req.url==='/entry-malformed.html')return reply('text/html',entryTemplate.replace('</body>','<div id="settings-panel"></div></body>'));
 if(req.url==='/entry-invalid.html')return reply('text/html',entryTemplate);
 if(req.url==='/entry-static.html')return reply('text/html',entryTemplate.replace('data-app-page hidden></section><section id="settings-sync"','data-app-page hidden><p>Synthetische statische instellingen</p></section><section id="settings-sync"'));
 if(req.url==='/entry-grouped.html')return reply('text/html',entryTemplate.replace('data-mode="page"','data-mode="grouped"'));
 if(req.url==='/entry-duplicate.html')return reply('text/html',entryTemplate.replace('<li><button type="button" class="menu-row" data-page="fixture">','<li><button type="button" data-page="fixture">Dubbele route</button></li><li><button type="button" class="menu-row" data-page="fixture">'));
 if(req.url==='/entry-selector.html')return reply('text/html',entryTemplate);
 if(req.url==='/js/config.js')return reply('text/javascript',entryConfig+"\nif(location.pathname==='/entry-invalid.html')APP.restoreMode=null; if(globalThis.alternateEntryIdentity){APP.name='Synthetic D33 alternate';APP.storagePrefix='d33-template-alt';}");
 if(req.url==='/js/app.js')return reply('text/javascript',entryApp);
 if(req.url==='/js/main.js')return reply('text/javascript',"import {APP} from './config.js'; if(location.pathname==='/entry-selector.html'){const {start}=await import('./core/shell.js');start().then(v=>globalThis.entryOutcome=v,e=>globalThis.entryOutcome=e.message);}else{const {startIndexedTemplateEntry}=await import('./core/indexeddb-shell-entry.js');startIndexedTemplateEntry({config:APP}).then(v=>globalThis.entryOutcome=v,e=>globalThis.entryOutcome=e.name);}");
 if(req.url==='/css/base.css')return reply('text/css',await readFile(new URL('../../css/base.css',import.meta.url),'utf8'));
 if(req.url==='/fixture.js')return reply('text/javascript',pageSource);
 if(req.url==='/handoff.js')return reply('text/javascript',helper);
 if(corePaths.has(req.url))return reply('text/javascript',await readFile(new URL('../..'+req.url,import.meta.url),'utf8'));
 if(req.url==='/sw.js')return reply('text/javascript',`const VERSION=${JSON.stringify(version)};
 self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
 self.addEventListener('message',event=>{
  if(event.data?.type==='GET_VERSION'){
   if(event.ports[0])event.ports[0].postMessage(VERSION);
   else event.source?.postMessage({type:'VERSION',version:VERSION});
  }
  if(event.data?.type==='SKIP_WAITING')event.waitUntil(self.skipWaiting());
 });`);
 res.writeHead(404).end();
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const origin='http://127.0.0.1:'+server.address().port;
if(process.argv.includes('--serve')){
 // Local browser drivers can execute the exact same fixture without Node Playwright.
 console.log(origin);
}else{
 let browser;
 try{
  const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
  browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{channel:'chrome'});
  for(const [scenario,expected] of [['success',{scenario:'success',reloads:1,active:'2'}],['stale',{scenario:'stale',reloads:0,active:'3'}]]){
   const context=await browser.newContext({serviceWorkers:'allow'});
   try{
    const page=await context.newPage();await page.goto(origin+'/');
    await page.waitForFunction(()=>typeof globalThis.runUpdateScenario==='function');
    const actual=await page.evaluate(s=>globalThis.runUpdateScenario(s),scenario);
    assert.deepEqual(actual,expected);
    await page.reload();await page.waitForFunction(()=>typeof globalThis.activeVersion==='function');
    assert.equal(await page.evaluate(()=>globalThis.activeVersion()),expected.active);
    console.log('D33_WORKER_HANDOFF',JSON.stringify(actual));
   }finally{await context.close();}
  }
  {
   const context=await browser.newContext({serviceWorkers:'allow'});
   try{
    const page=await context.newPage();await page.goto(origin+'/');
    await page.waitForFunction(()=>typeof globalThis.runInitialVersionGate==='function');
    const actual=await page.evaluate(()=>globalThis.runInitialVersionGate());
    assert.deepEqual(actual,{starts:1,retirements:1,mismatchBlocked:true,manualDiscovery:true,active:'2'});
    console.log('D33_WORKER_VERSION_GATE',JSON.stringify(actual));
   }finally{await context.close();}
  }
  for(const scenario of ['host','external']){
   const context=await browser.newContext({serviceWorkers:'allow'});
   try{
    const page=await context.newPage();await page.goto(origin+'/');
    await page.waitForFunction(()=>typeof globalThis.runHostUpdateScenario==='function');
    const actual=await page.evaluate(s=>globalThis.runHostUpdateScenario(s),scenario);
    assert.equal(actual.scenario,scenario);assert.equal(actual.reloads,scenario==='host'?1:0);assert.equal(actual.active,'2');assert.equal(actual.denied,2);
    await page.reload();await page.waitForFunction(()=>typeof globalThis.verifyHostReopen==='function');
    assert.equal(await page.evaluate(()=>globalThis.activeVersion()),'2');
    assert.equal(await page.evaluate(()=>globalThis.verifyHostReopen()),actual.revision);
    console.log('D33_WORKER_HOST_HANDOFF',JSON.stringify(actual));
   }finally{await context.close();}
  }
  // Actual template markup and entry adapter, worker admission before
  // app import or any vault inspection. Public shell.js remains blocked.
  const markupFailures=['invalid','malformed','static','grouped','duplicate'];
  for(const scenario of [...markupFailures,'selector','missing-renderer','custom-settings','mismatch','delayed','persist-retired','verified']){
   version=scenario==='mismatch'?'2.0.0':'1.0.0';
   const context=await browser.newContext({serviceWorkers:'allow'});
   try{
    await context.addInitScript(()=>{
     globalThis.entryEffects=[];globalThis.persistChecks=0;globalThis.persistRequests=0;
     Object.defineProperty(navigator.storage,'persisted',{configurable:true,value:()=>{globalThis.persistChecks++;return globalThis.delayPersist?new Promise(resolve=>globalThis.releasePersist=resolve):Promise.resolve(false);}});
     Object.defineProperty(navigator.storage,'persist',{configurable:true,value:async()=>{globalThis.persistRequests++;return false;}});
     for(const [proto,names] of [[IDBFactory.prototype,['open','deleteDatabase']],[Storage.prototype,['getItem','setItem','removeItem']],[LockManager.prototype,['request']]])for(const name of names){
      const original=proto[name];proto[name]=function(...args){globalThis.entryEffects.push(name);return original.apply(this,args);};
     }
    });
    if(scenario==='delayed')await context.addInitScript(()=>{globalThis.delayEntryApp=true;});
    if(scenario==='persist-retired')await context.addInitScript(()=>{globalThis.delayPersist=true;globalThis.alternateEntryIdentity=true;});
    if(scenario==='missing-renderer')await context.addInitScript(()=>{globalThis.fixtureMissingRenderer=true;});
    if(scenario==='custom-settings')await context.addInitScript(()=>{globalThis.fixtureCustomSettings=true;});
    const page=await context.newPage();
    const path=markupFailures.includes(scenario)||scenario==='selector'?'/entry-'+scenario+'.html':'/entry.html#pair=invalid';
    await page.goto(origin+path);
    if(scenario==='delayed'){
     await page.waitForFunction(()=>globalThis.entryAppLoading===true);
     await page.evaluate(()=>{window.dispatchEvent(new Event('blur'));window.dispatchEvent(new Event('pagehide'));globalThis.releaseEntryApp();});
    }
    await page.waitForFunction(()=>globalThis.entryOutcome!==undefined);
    assert.deepEqual(await page.evaluate(()=>[globalThis.persistChecks,globalThis.persistRequests]),[0,0]);
    if(markupFailures.includes(scenario)){
     assert.deepEqual(await page.evaluate(()=>({outcome:globalThis.entryOutcome,app:!!globalThis.syntheticAppImported,effects:globalThis.entryEffects,legacy:!!document.querySelector('#screen-app'),candidate:!!document.querySelector('#indexeddb-shell-root')})),
      {outcome:'TypeError',app:false,effects:[],legacy:true,candidate:false});
    }else if(scenario==='selector'){
     assert.deepEqual(await page.evaluate(()=>({outcome:globalThis.entryOutcome,app:!!globalThis.syntheticAppImported,effects:globalThis.entryEffects,legacy:!!document.querySelector('#screen-app'),candidate:!!document.querySelector('#indexeddb-shell-root')})),
      {outcome:'De IndexedDB-schil is nog niet beschikbaar.',app:false,effects:[],legacy:true,candidate:false});
    }else if(scenario==='missing-renderer'||scenario==='custom-settings'){
     assert.deepEqual(await page.evaluate(()=>({outcome:globalThis.entryOutcome,app:!!globalThis.syntheticAppImported,effects:globalThis.entryEffects,
      legacy:!!document.querySelector('#screen-app'),candidate:!!document.querySelector('#indexeddb-shell-root'),context:!!globalThis.entryContext,
      customCalled:!!globalThis.customSettingsCalled,auth:!!document.querySelector('form'),hash:location.hash})),
      {outcome:'Error',app:true,effects:[],legacy:false,candidate:true,context:false,customCalled:false,auth:false,hash:''});
     assert.equal(await page.locator('#indexeddb-shell-root [role=alert]').textContent(),'De IndexedDB-schil kon niet veilig starten.');
    }else if(scenario==='delayed'){
     assert.equal(await page.evaluate(()=>location.hash),'');
     assert.deepEqual(await page.evaluate(()=>({outcome:globalThis.entryOutcome,effects:globalThis.entryEffects,form:!!document.querySelector('form'),covered:!document.querySelector('#privacy-cover').hidden})),
      {outcome:true,effects:[],form:false,covered:true});
     await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
     assert.equal(await page.locator('form').count(),0);
     await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
     await page.locator('form[data-action=create]').waitFor();
     assert.equal(await page.locator('#privacy-cover').isHidden(),true);
    }else if(scenario==='mismatch'){
     assert.equal(await page.evaluate(()=>location.hash),'');
     assert.deepEqual(await page.evaluate(()=>({outcome:globalThis.entryOutcome,app:!!globalThis.syntheticAppImported,effects:globalThis.entryEffects,form:!!document.querySelector('form'),warning:!document.querySelector('#version-warning').hidden})),
      {outcome:false,app:false,effects:[],form:false,warning:true});
    }else{
     assert.equal(await page.evaluate(()=>globalThis.entryOutcome),true);
     assert.equal(await page.evaluate(()=>location.hash),'');
     const accountName=scenario==='persist-retired'?'Synthetic D33 alternate':'Synthetic D33 entry';
     const checkAccount=async(form)=>{
      const hint=form.locator('input[name=username]');
      assert.equal(await hint.count(),1);
      assert.deepEqual(await hint.evaluate(el=>[el.value,el.type,el.autocomplete,el.tabIndex,el.required,el.getAttribute('aria-hidden')]),[accountName,'text','username',-1,false,'true']);
      assert.equal(await hint.evaluate(el=>el.classList.contains('visually-hidden')),true);
     };
     const create=page.locator('form[data-action=create]');await create.waitFor();
     assert.equal(await create.locator('[name=username]').count(),0);
     const password=create.locator('[name=password]'),toggle=create.locator('.pw-toggle').first(),meter=create.locator('.pw-meter');
     await password.fill('short');
     assert.equal(await meter.getAttribute('data-score'),'0');
     await toggle.click();assert.equal(await password.getAttribute('type'),'text');
     assert.equal(await toggle.getAttribute('aria-pressed'),'true');
     await create.locator('[name=confirm]').fill('short');
     await create.locator('button[type=submit]').click();
     assert.equal(await password.inputValue(),'');
     assert.equal(await password.getAttribute('type'),'password');
     assert.equal(await meter.isHidden(),true);
     assert.equal(await toggle.getAttribute('aria-pressed'),'false');
     await password.fill('Synthetic template password');
     assert.equal(await meter.getAttribute('data-score'),'3');
     await toggle.click();
     await page.evaluate(()=>{globalThis.retiredPassword=document.querySelector('form[data-action=create] [name=password]');globalThis.retiredToggle=document.querySelector('form[data-action=create] .pw-toggle');window.dispatchEvent(new Event('pagehide'));});
     assert.deepEqual(await page.evaluate(()=>{globalThis.retiredToggle.click();return [globalThis.retiredPassword.value,globalThis.retiredPassword.type,globalThis.retiredPassword.isConnected];}),['','password',false]);
     await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
     await create.waitFor();
     await create.locator('[name=password]').fill('Synthetic template password');
     await create.locator('[name=confirm]').fill('Synthetic template password');
     await create.locator('button[type=submit]').click();
     const open=page.locator('form[data-action=open]');await open.waitFor();
     await checkAccount(open);
     assert.equal(await open.locator('[name=password]').getAttribute('autocomplete'),'current-password');
     await open.locator('[name=username]').evaluate(el=>{globalThis.retiredAccountHint=el;el.value='Ignored synthetic account';});
     await open.locator('[name=password]').fill('Synthetic template password');
     await open.locator('button[type=submit]').click();
     await page.locator('#app-root').waitFor();
     assert.equal(await page.locator('#app-root').textContent(),'Synthetic entry private data');
     assert.deepEqual(await page.evaluate(()=>[globalThis.retiredAccountHint.value,globalThis.retiredAccountHint.isConnected]),['',false]);
     await page.waitForFunction(()=>globalThis.persistChecks===1);
     if(scenario==='persist-retired'){
      await page.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));globalThis.releasePersist(false);});
      await page.evaluate(()=>Promise.resolve());
      assert.equal(await page.evaluate(()=>globalThis.persistRequests),0);
      await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));await page.locator('#app-root').waitFor();
     }else await page.waitForFunction(()=>globalThis.persistRequests===1);
     assert.equal(await page.locator('#screen-app .app-header [data-app-version]').textContent(),'v1.0.0');
     assert.equal(await page.locator('#screen-app').count(),1);
     assert.equal(await page.locator('#screen-setup,#screen-lock').count(),0);
     await page.evaluate(()=>globalThis.entryContext.openSettings('fixture'));
     const fixtureSection=page.locator('#settings-fixture');
     assert.equal(await fixtureSection.textContent(),'fixture Synthetic entry private data');
     assert.deepEqual(await fixtureSection.evaluate(el=>[el.tagName,el.dataset.title,el.hasAttribute('data-app-page'),el.classList.contains('settings-section'),el.classList.contains('app-settings')]),['SECTION','Synthetische instellingen',true,true,true]);
     await page.locator('[data-action=settings-back]').click();
     assert.deepEqual(await page.locator('[data-action^=settings-page-]').evaluateAll(els=>els.map(el=>el.dataset.action)),['settings-page-device','settings-page-fixture','settings-page-sync','settings-page-security','settings-page-backup','settings-page-about','settings-page-danger']);
     await page.locator('[data-action=settings-page-fixture]').click();
     assert.equal(await fixtureSection.textContent(),'fixture Synthetic entry private data');
     await page.locator('[data-action=settings-back]').click();
     await page.locator('[data-action=settings-back]').click();
     await page.evaluate(()=>globalThis.entryContext.update(d=>{d.text='Synthetic entry durable edit';}));
     await page.locator('#app-root').waitFor();
     assert.equal(await page.locator('#app-root').textContent(),'Synthetic entry durable edit');
     await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
     assert.equal(await page.locator('#privacy-cover').isVisible(),true);
     assert.equal(await page.locator('#screen-app').count(),0);
     await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
     await page.locator('#app-root').waitFor();
     assert.equal(await page.locator('#privacy-cover').isHidden(),true);
     assert.deepEqual(await page.evaluate(()=>[globalThis.persistChecks,globalThis.persistRequests]),[1,scenario==='persist-retired'?0:1]);
     await page.locator('#btn-lock').click();
     await page.waitForFunction(()=>document.body.textContent.includes('Kluis vergrendeld.'));
     assert.equal(await page.locator('#screen-app').count(),0);
     assert.equal(await page.evaluate(()=>document.body.textContent.includes('Synthetic entry durable edit')),false);
     await page.reload();await page.waitForFunction(()=>globalThis.entryOutcome===true);
     await open.waitFor();await checkAccount(open);
     await page.locator('form[data-action=open] [name=password]').fill('Synthetic template password');
     await page.locator('form[data-action=open] button[type=submit]').click();
     await page.locator('#app-root').waitFor();
     assert.equal(await page.locator('#app-root').textContent(),'Synthetic entry durable edit');
     await page.evaluate(()=>globalThis.entryContext.openSettings('security'));
     const change=page.locator('form[data-action=change-password]');await change.waitFor();await checkAccount(change);
     assert.deepEqual(await change.locator('input[type=password]').evaluateAll(els=>els.map(el=>el.autocomplete)),['current-password','new-password','new-password']);
     await change.locator('[name=username]').evaluate(el=>{globalThis.retiredChangeHint=el;el.value='Ignored synthetic account';});
     await change.locator('[name=current]').fill('Synthetic template password');
     await change.locator('[name=next]').fill('Synthetic changed template password');
     await change.locator('[name=confirm]').fill('Synthetic changed template password');
     await change.locator('button[type=submit]').click();
     // A successful security mutation explicitly locks the host. A fresh
     // status inspection is required before another authentication offer.
     await page.waitForFunction(()=>document.body.textContent.includes('Wachtwoord lokaal gewijzigd.'));
     assert.equal(await page.locator('#screen-app').count(),0);
     await page.locator('[data-action=inspect]').click();
     await open.waitFor();await checkAccount(open);
     assert.deepEqual(await page.evaluate(()=>[globalThis.retiredChangeHint.value,globalThis.retiredChangeHint.isConnected]),['',false]);
     await open.locator('[name=password]').fill('Synthetic changed template password');
     await open.locator('button[type=submit]').click();
     await page.locator('#app-root').waitFor();
     assert.equal(await page.locator('#app-root').textContent(),'Synthetic entry durable edit');
    }
    console.log('D33_TEMPLATE_ENTRY',JSON.stringify({scenario,workerGate:true,template:true}));
   }finally{await context.close();}
  }
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
}
