// D34 5b, repair round 1: choosing a file or fetching a token makes the page
// lose focus. Playwright normally pretends that a page always has focus, which
// hid this fault. Here that is switched off and another tab is brought to the
// front, so the browser itself sends a real blur and focus.
// Synthetic vaults and a synthetic GitHub only.
//   FOCUS_CORE_COMMIT=<sha>  run the same probes on the Core files of a commit.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
const commit=process.env.FOCUS_CORE_COMMIT;
const source=path=>commit?execFileSync('git',['show',commit+':'+path],{maxBuffer:4*1024*1024}).toString():readFile(path,'utf8');
const prefix='d34-focus',pw='Synthetic vault password one',pw2='Synthetic backup password two';
const token='synthetic-token-only';
const template=await readFile('tests/browser-pairing/index.html','utf8');
const modes={
 replace:"APP.restoreMode='replace';",
 merge:"APP.restoreMode='merge';APP.reconcilePayload=(a,b)=>({...a,items:[...new Set([...a.items,...b.items])]});",
};
modes.preview=modes.merge+"APP.summarizeRestore=(a,b,c)=>[{label:'Aantal na samenvoegen',value:c.items.length}];";
const config=mode=>`export const APP=${JSON.stringify({name:'Synthetic focus',version:'1.0.0',storagePrefix:prefix,vaultStorageBackend:'indexedDB',
 kdfIterations:100000,minPasswordLength:12,autoLockMinutes:0,autoBiometricUnlock:false,syncDelaySeconds:9999,syncDetails:false,
 defaultOwner:'fixture-only',defaultRepo:'never-real',defaultBranch:'main',defaultDataPath:'vault.json'})};
APP.validatePayload=d=>d?.schema===1&&Array.isArray(d.items);${modes[mode]}`;
const app=`export const app={schemaVersion:1,screens:[{id:'main',label:'Overzicht',icon:'overview'}],
 initialData:()=>({schema:1,items:[]}),migrate:d=>d,merge:(a,b)=>({...a,...b,items:[...new Set([...a.items,...b.items])]}),
 render(root,ctx){globalThis.ctx=ctx;root.textContent='items:'+ctx.data.items.join(',');}};`;
const main="import {start} from './core/shell.js';start().then(()=>globalThis.started=true,e=>globalThis.started=String(e));";
const worker=`self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{if(e.data?.type==='GET_VERSION')(e.ports[0]??e.source).postMessage(e.ports[0]?'1.0.0':{type:'VERSION',version:'1.0.0'});});`;
const server=createServer(async(req,res)=>{
 try{
  const [,mode,...rest]=new URL(req.url,'http://x').pathname.split('/'),path=rest.join('/');
  let type='text/javascript',body;
  if(mode==='blank'){type='text/html';body='<!doctype html><title>blank</title>';}
  else if(!modes[mode])return res.writeHead(404).end();
  else if(path===''){type='text/html';body=template;}
  else if(path==='sw.js')body=worker;
  else if(path==='js/config.js')body=config(mode);
  else if(path==='js/app.js')body=app;
  else if(path==='js/main.js')body=main;
  else if(/^(js\/core\/[a-z0-9-]+\.js|css\/base\.css)$/.test(path)){if(path.endsWith('css'))type='text/css';body=await source(path);}
  else return res.writeHead(404).end();
  res.writeHead(200,{'content-type':type,'cache-control':'no-store'}).end(body);
 }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{channel:'chrome'});

async function backup(page,items,password){
 return page.evaluate(async([items,password])=>{
  const {createVault}=await import('/replace/js/core/vault-factory.js');
  const m=new Map(),v=createVault({storagePrefix:'d34-focus-made',kdfIterations:100000,storage:{get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,x)=>m.set(k,x),removeItem:k=>m.delete(k)}});
  await v.create(password,{schema:1,items});const text=JSON.stringify(v.getEnvelope());await v.dispose();return text;
 },[items,password]);
}
const file=text=>({name:'kluis-backup.json',mimeType:'application/json',buffer:Buffer.from(text)});
const form=(page,action)=>page.locator('form[data-action='+action+']');
const text=page=>page.evaluate(()=>document.body.textContent.replace(/\s+/g,' '));
const has=(page,value)=>page.waitForFunction(t=>document.body.textContent.includes(t),value).catch(async()=>{
 throw new Error('Not shown: '+value+' | shown: '+(await text(page)).slice(-400));
});
const record=page=>page.evaluate(p=>new Promise((resolve,reject)=>{
 const r=indexedDB.open('pwa-core-vault:'+p,1);r.onerror=()=>reject(r.error);
 r.onupgradeneeded=()=>r.result.createObjectStore('vault-record');
 r.onsuccess=()=>{const q=r.result.transaction('vault-record').objectStore('vault-record').get('current');q.onsuccess=()=>{r.result.close();resolve(JSON.stringify(q.result??null));};};
}),prefix);
const dropDatabase=page=>page.evaluate(p=>new Promise((resolve,reject)=>{
 const r=indexedDB.deleteDatabase('pwa-core-vault:'+p);r.onsuccess=()=>resolve();r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('blocked'));
}),prefix);

async function profile(mode){
 const context=await browser.newContext({serviceWorkers:'allow',acceptDownloads:true});
 const remote={text:null,sha:'synthetic-1',serial:1};
 await context.exposeFunction('syntheticGithub',(method,url,body)=>{
  if(method!=='GET'){remote.text=JSON.parse(body).content;remote.sha='synthetic-'+(++remote.serial);return {status:200,json:{content:{sha:remote.sha}}};}
  if(url.endsWith('/never-real'))return {status:200,json:{private:true,default_branch:'main'}};
  return remote.text===null?{status:404,json:{}}:{status:200,json:{sha:remote.sha,encoding:'base64',content:remote.text}};
 });
 await context.addInitScript(()=>{
  const native=globalThis.fetch;
  globalThis.fetch=async(url,options={})=>{
   if(!String(url).startsWith('https://api.github.com/'))return native(url,options);
   (globalThis.githubTokens??=[]).push(new Headers(options.headers).get('authorization'));
   const r=await globalThis.syntheticGithub(options.method??'GET',String(url),options.body);
   return new Response(JSON.stringify(r.json),{status:r.status});
  };
  globalThis.focusEvents=[];
  for(const type of ['blur','focus'])window.addEventListener(type,e=>{if(e.isTrusted&&e.target===window)focusEvents.push(type);},true);
 });
 // The other window of the user: a password manager, GitHub, the file dialog.
 const other=await context.newPage();await other.goto(origin+'/blank/');
 const page=await context.newPage();page.setDefaultTimeout(8000);
 await (await context.newCDPSession(page)).send('Emulation.setFocusEmulationEnabled',{enabled:false});
 await page.bringToFront();
 const load=async()=>{await page.goto(origin+'/'+mode+'/');await page.waitForFunction(()=>globalThis.started!==undefined);};
 await load();
 return {context,remote,page,other,load};
}
async function leave({page,other}){
 const count=await page.evaluate(()=>focusEvents.length);
 await other.bringToFront();
 await page.waitForFunction(n=>focusEvents.length>n&&focusEvents.at(-1)==='blur'&&!document.hasFocus(),count);
}
async function back({page}){
 await page.bringToFront();
 await page.waitForFunction(()=>focusEvents.at(-1)==='focus'&&document.hasFocus());
 await page.waitForTimeout(200); // let any reaction to the return finish
}
async function away(p,during){await leave(p);if(during)await during();await p.page.waitForTimeout(100);await back(p);}
// Open the file dialog, really lose focus, choose, return. The browser may
// report the choice before or after the focus; both orders must work.
async function choose(p,input,content,order){
 const [dialog]=await Promise.all([p.page.waitForEvent('filechooser'),input.click()]);
 await leave(p);
 const set=()=>dialog.setFiles(file(content));
 if(order==='before')await set();
 await p.page.waitForTimeout(100);await back(p);
 if(order==='after')await set();
 // Look at the form that is on the screen now, as the user does.
 assert.deepEqual(await p.page.evaluate(()=>[...document.querySelectorAll('input[type=file]')].flatMap(i=>[...i.files].map(f=>f.name))),
  ['kluis-backup.json'],'chosen backup file is gone');
}
async function submit(page,action,values){
 const f=form(page,action),fold=page.locator('details[data-fold='+action+']');
 if(await fold.count())await fold.evaluate(d=>{d.open=true;});
 for(const [name,value] of Object.entries(values)){const input=f.locator('[name='+name+']');if(value===true)await input.check();else await input.fill(value);}
 await f.locator('[type=submit]').click();
}
const shown=async(page,items)=>{await page.waitForFunction(()=>globalThis.ctx!==undefined&&document.querySelector('#app-root'));
 assert.deepEqual(await page.evaluate(()=>[...globalThis.ctx.data.items].sort()),[...items].sort());};
async function unlock(page,password=pw){await page.evaluate(()=>{delete globalThis.ctx;});await submit(page,'open',{password});await page.locator('#app-root').waitFor();await page.waitForFunction(()=>globalThis.ctx!==undefined);}
async function create(page,items=[]){
 await submit(page,'create',{password:pw,confirm:pw});await form(page,'open').waitFor();await unlock(page);
 for(const item of items)await page.evaluate(async i=>{await globalThis.ctx.update(d=>{d.items.push(i);});},item);
}
const settings=async(page,id)=>{await page.evaluate(i=>globalThis.ctx.openSettings(i),id);};
const unfold=(page,action)=>page.locator('details[data-fold='+action+'] summary').click();
const restoreForms={
 async replace(p){await create(p.page,['local']);await settings(p.page,'backup');await p.page.locator('[data-action=backup-replace]').click();return form(p.page,'replace-backup');},
 async merge(p){await create(p.page,['local']);await settings(p.page,'backup');await p.page.locator('[data-action=backup-restore]').click();return form(p.page,'merge-backup');},
 async preview(p){await create(p.page,['local']);await settings(p.page,'backup');await p.page.locator('[data-action=backup-restore]').click();return form(p.page,'prepare-restore-preview');},
 async connection(p){await create(p.page,['local']);await settings(p.page,'sync');await p.page.locator('[data-action=settings-sync-connection]').click();return form(p.page,'connection-settings');}
};
async function restoreOnStart(p,order){
 const content=await backup(p.other,['from backup'],pw2);
 await unfold(p.page,'restoreBackup');
 await choose(p,form(p.page,'restoreBackup').locator('[name=restoreFile]'),content,order);
 await submit(p.page,'restoreBackup',{password:pw2});await has(p.page,'Je kluis is teruggezet.');
 await unlock(p.page,pw2);await shown(p.page,['from backup']);
}

// Routes 1 and 2 of the repair request. All of these fail on 180d66d.
const routes={
 async 'back-up terugzetten, database weg'(order){
  const p=await profile('replace');try{
   await create(p.page,['lost']);await p.page.locator('#btn-lock').click();await form(p.page,'open').or(p.page.locator('[data-action=inspect]')).first().waitFor();
   await dropDatabase(p.page);await p.load();await has(p.page,'Op dit apparaat stond een kluis');
   await restoreOnStart(p,order);
  }finally{await p.context.close();}
 },
 async 'back-up terugzetten, leeg apparaat'(order){
  const p=await profile('replace');try{await has(p.page,'Er is nog geen kluis op dit apparaat.');await restoreOnStart(p,order);}finally{await p.context.close();}
 },
 async 'back-up terugzetten, na een reset'(order){
  const p=await profile('replace');try{
   await create(p.page,['reset']);await settings(p.page,'danger');
   await p.page.locator('[name=confirmLocalReset]').check();await p.page.locator('[name=resetWord]').fill('WISSEN');
   await p.page.locator('[data-action=confirm-reset]').click();await has(p.page,'Lokale reset bevestigd.');
   await p.page.locator('[data-action=inspect]').first().click();await has(p.page,'De vorige kluis is definitief gereset.');
   await restoreOnStart(p,order);
  }finally{await p.context.close();}
 },
 async 'kluis vervangen'(order){
  const p=await profile('replace');try{
   const content=await backup(p.other,['from backup'],pw2),f=await restoreForms.replace(p);
   await choose(p,f.locator('[name=restoreFile]'),content,order);
   await submit(p.page,'replace-backup',{restorePassword:pw2,confirmReplace:true,replaceWord:'VERVANGEN'});
   await has(p.page,'Vervangende kluis lokaal opgeslagen.');await p.page.locator('[data-action=inspect]').first().click();
   await unlock(p.page,pw2);await shown(p.page,['from backup']);
  }finally{await p.context.close();}
 },
 async 'samenvoegen zonder voorbeeld'(order){
  const p=await profile('merge');try{
   const content=await backup(p.other,['from backup'],pw2),f=await restoreForms.merge(p);
   await choose(p,f.locator('[name=restoreFile]'),content,order);
   await submit(p.page,'merge-backup',{restorePassword:pw2,confirmMerge:true});await has(p.page,'Back-up lokaal samengevoegd.');
   await p.page.evaluate(()=>{delete globalThis.ctx;});await p.page.locator('[data-action=reveal]').click();await shown(p.page,['local','from backup']);
  }finally{await p.context.close();}
 },
 async 'samenvoegen met voorbeeld'(order){
  const p=await profile('preview');try{
   const content=await backup(p.other,['from backup'],pw2),f=await restoreForms.preview(p);
   await choose(p,f.locator('[name=restoreFile]'),content,order);
   await submit(p.page,'prepare-restore-preview',{restorePassword:pw2});await has(p.page,'Aantal na samenvoegen');
   await p.page.evaluate(()=>{delete globalThis.ctx;});await p.page.locator('[data-action=confirm-restore-preview]').click();
   await shown(p.page,['local','from backup']);
  }finally{await p.context.close();}
 },
 async 'GitHub-formulier bij terughalen'(){
  const p=await profile('replace');try{
   p.remote.text=Buffer.from(await backup(p.other,['from github'],pw2)).toString('base64');
   await unfold(p.page,'restoreRemote');const f=form(p.page,'restoreRemote');
   await f.locator('[name=owner]').fill('fixture-other');await away(p);
   await f.locator('[name=token]').fill(token);await away(p);
   await f.locator('[name=password]').fill(pw2);await away(p);
   assert.deepEqual(await f.evaluate(e=>['owner','repo','branch','path','token','password'].map(n=>e.elements[n].value)),['fixture-other','never-real','main','vault.json',token,pw2]);
   await f.locator('[type=submit]').click();await has(p.page,'Je kluis is teruggezet.');
   assert.ok((await p.page.evaluate(()=>githubTokens)).every(t=>t.includes('synthetic-token-only')));
   await unlock(p.page,pw2);await shown(p.page,['from github']);
  }finally{await p.context.close();}
 },
 async 'GitHub-formulier bij verbinding instellen'(){
  const p=await profile('replace');try{
   const f=await restoreForms.connection(p);
   await f.locator('[name=owner]').fill('fixture-other');await away(p);
   await f.locator('[name=token]').fill(token);await away(p);
   assert.deepEqual(await f.evaluate(e=>['owner','repo','branch','path','token'].map(n=>e.elements[n].value)),['fixture-other','never-real','main','vault.json',token]);
   await f.locator('[type=submit]').click();await has(p.page,'Verbinding opgeslagen.');
  }finally{await p.context.close();}
 }
};

// Requirement 3 and 4: what must not have become weaker.
const guards={
 async 'open kluis verdwijnt bij blur en komt terug bij focus'(){
  const p=await profile('replace');try{
   await create(p.page,['private item']);await leave(p);
   assert.ok(!(await text(p.page)).includes('private item'));assert.equal(await p.page.locator('#privacy-cover').isVisible(),true);
   await back(p);await has(p.page,'private item');assert.equal(await p.page.locator('#privacy-cover').isVisible(),false);
  }finally{await p.context.close();}
 },
 async 'wachtend formulier: afgedekt, geen kluisgegevens, wachtwoord gemaskeerd, versturen doet niets'(){
  const p=await profile('replace');try{
   const content=await backup(p.other,['from backup'],pw2),f=await restoreForms.replace(p),before=await record(p.page);
   await f.locator('[name=restoreFile]').setInputFiles(file(content));await f.locator('[name=restorePassword]').fill(pw2);
   await f.locator('.pw-toggle').click();assert.equal(await f.locator('[name=restorePassword]').getAttribute('type'),'text');
   await f.locator('[name=confirmReplace]').check();await f.locator('[name=replaceWord]').fill('VERVANGEN');
   await away(p,async()=>{
    assert.equal(await p.page.locator('#privacy-cover').isVisible(),true);assert.ok(!(await text(p.page)).includes('items:'));
    assert.equal(await f.locator('[name=restorePassword]').getAttribute('type'),'password');
    await f.evaluate(e=>e.requestSubmit());await p.page.waitForTimeout(300);assert.equal(await record(p.page),before);
   });
   assert.equal(await record(p.page),before);assert.equal(await f.count(),1);
  }finally{await p.context.close();}
 },
 async 'startscherm: koppelcode en nieuw wachtwoord worden wel gewist'(){
  const p=await profile('replace');try{
   await unfold(p.page,'restoreBackup');await form(p.page,'pair').locator('[name=input]').fill('synthetic pairing code');
   await form(p.page,'create').locator('[name=password]').fill(pw);await form(p.page,'restoreBackup').locator('[name=password]').fill(pw2);
   await away(p,async()=>assert.ok(!(await p.page.evaluate(()=>[...document.querySelectorAll('input,textarea')].map(i=>i.type==='file'?'':i.value).join())).includes('synthetic pairing code')));
   assert.equal(await form(p.page,'create').locator('[name=password]').inputValue(),'');assert.equal(await form(p.page,'restoreBackup').locator('[name=password]').inputValue(),pw2);
  }finally{await p.context.close();}
 },
 async 'voorbeeld van samenvoegen verdwijnt bij blur'(){
  const p=await profile('preview');try{
   const f=await restoreForms.preview(p);await f.locator('[name=restoreFile]').setInputFiles(file(await backup(p.other,['from backup'],pw2)));
   await submit(p.page,'prepare-restore-preview',{restorePassword:pw2});await has(p.page,'Aantal na samenvoegen');
   await leave(p);assert.ok(!(await text(p.page)).includes('Aantal na samenvoegen'));await back(p);await shown(p.page,['local']);
  }finally{await p.context.close();}
 },
 async 'automatisch vergrendelen werkt terwijl het formulier wacht; oud formulier doet niets'(){
  const p=await profile('replace');try{
   await create(p.page,['local']);await settings(p.page,'device');await submit(p.page,'device-policy-settings',{autoLockMinutes:'0.05'});await has(p.page,'Apparaatinstellingen opgeslagen.');
   await p.page.locator('[data-action=backup-menu]').click();await p.page.locator('[data-action=backup-replace]').click();
   const f=form(p.page,'replace-backup');await f.locator('[name=restoreFile]').setInputFiles(file(await backup(p.other,['from backup'],pw2)));
   await p.page.evaluate(()=>{globalThis.oldForm=document.querySelector('form[data-action=replace-backup]');});
   await leave(p);await has(p.page,'Kluis vergrendeld.');const before=await record(p.page);
   assert.equal(await f.count(),0);await back(p);
   await p.page.evaluate(password=>{const e=oldForm.elements,d=new DataTransfer();d.items.add(new File(['{}'],'x.json'));e.restoreFile.files=d.files;
    e.restorePassword.value=password;e.confirmReplace.checked=true;e.replaceWord.value='VERVANGEN';document.body.append(oldForm);oldForm.requestSubmit();oldForm.remove();},pw2);
   await p.page.waitForTimeout(300);assert.equal(await record(p.page),before);
   await p.page.locator('[data-action=inspect]').first().click();await form(p.page,'open').waitFor();await unlock(p.page);await shown(p.page,['local']);
  }finally{await p.context.close();}
 },
 async 'intussen een kluis gemaakt in een ander tabblad: formulier wordt geweigerd'(){
  const p=await profile('replace');try{
   const content=await backup(p.other,['from backup'],pw2);await unfold(p.page,'restoreBackup');
   await form(p.page,'restoreBackup').locator('[name=restoreFile]').setInputFiles(file(content));
   await leave(p);
   await p.other.goto(origin+'/replace/');await p.other.waitForFunction(()=>globalThis.started!==undefined);await create(p.other,['made elsewhere']);
   await p.other.locator('#btn-lock').click();await p.other.locator('[data-action=inspect]').first().waitFor();const before=await record(p.other);
   await back(p);await submit(p.page,'restoreBackup',{password:pw2});await form(p.page,'open').waitFor();
   assert.equal(await record(p.page),before);await unlock(p.page);await shown(p.page,['made elsewhere']);
  }finally{await p.context.close();}
 },
 async 'na tien minuten is het formulier weg, ook als timers stilstonden'(){
  for(const sleeping of [false,true])for(const open of [false,true]){
   const p=await profile('replace');try{
    await p.page.evaluate(sleeping=>{const native=globalThis.setTimeout;globalThis.setTimeout=(fn,ms,...a)=>ms===600000?(sleeping?0:native(fn,600,...a)):native(fn,ms,...a);},sleeping);
    let f;if(open)f=await restoreForms.connection(p);else{await unfold(p.page,'restoreRemote');f=form(p.page,'restoreRemote');}
    await f.locator('[name=token]').fill(token);await p.page.evaluate(()=>{globalThis.oldToken=document.querySelector('[name=token]');});
    await leave(p);assert.equal(await p.page.evaluate(()=>oldToken.value),token);
    if(sleeping)await p.page.evaluate(()=>{const now=Date.now;Date.now=()=>now()+601000;});
    else await p.page.waitForFunction(()=>!oldToken.isConnected);
    await back(p);assert.deepEqual(await p.page.evaluate(()=>[oldToken.isConnected,oldToken.value]),[false,'']);
    if(open)await shown(p.page,['local']);else await form(p.page,'restoreRemote').waitFor({state:'attached'});
   }finally{await p.context.close();}
  }
 },
 async 'ander tabblad (verborgen pagina) houdt het formulier, pagina verlaten wist het'(){
  // Headless Chrome keeps a background tab "visible"; document.hidden is
  // therefore simulated here, on top of the real blur.
  const p=await profile('replace');try{
   const f=await restoreForms.connection(p);await f.locator('[name=token]').fill(token);
   const hidden=value=>p.page.evaluate(v=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});document.dispatchEvent(new Event('visibilitychange'));},value);
   await away(p,async()=>{await hidden(true);await p.page.waitForTimeout(100);await hidden(false);});
   assert.equal(await f.locator('[name=token]').inputValue(),token);
   await p.page.evaluate(()=>{globalThis.oldToken=document.querySelector('[name=token]');window.dispatchEvent(new Event('pagehide'));});
   assert.deepEqual(await p.page.evaluate(()=>[oldToken.isConnected,oldToken.value]),[false,'']);
  }finally{await p.context.close();}
 },
 async 'geen los woord null in het back-upscherm'(){
  for(const mode of ['replace','merge','preview']){
   const p=await profile(mode);try{await create(p.page);await settings(p.page,'backup');await p.page.locator('[data-action=save-backup]').waitFor();
    assert.deepEqual(await p.page.evaluate(()=>{const w=document.createTreeWalker(document.querySelector('#indexeddb-shell-root'),NodeFilter.SHOW_TEXT),t=[];
     while(w.nextNode())if(/^(null|undefined|false)$/.test(w.currentNode.data.trim()))t.push(w.currentNode.data);return t;}),[],'loose word in '+mode);
   }finally{await p.context.close();}
  }
 }
};

let failed=0;
const run=async(name,probe)=>{
 try{await probe();console.log('PASS: '+name);}catch(error){failed++;console.log('FAIL: '+name+' | '+String(error.message).split('\n')[0].slice(0,300));}
};
try{
 for(const [name,probe] of Object.entries(routes)){
  if(probe.length)for(const order of ['before','after'])await run('route: '+name+' (keuze '+(order==='before'?'vóór':'ná')+' focus)',()=>probe(order));
  else await run('route: '+name,probe);
 }
 for(const [name,probe] of Object.entries(guards))await run('bescherming: '+name,probe);
}finally{await browser.close();server.close();}
console.log('D34_FOCUS '+JSON.stringify({core:commit??'worktree',failed}));
if(failed)process.exitCode=1;
