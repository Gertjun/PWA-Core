// D34 5b, repair round 1, and D36 (the app view itself): choosing a file or fetching a token makes the page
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
// Same app, but automatic sync follows one second after a change.
modes.quick=modes.replace+'APP.syncDelaySeconds=1;';
const app=`const make=(tag,props)=>Object.assign(document.createElement(tag),props);
function edit(root,ctx){
 globalThis.log??=[];
 const change=make('input',{name:'direct'});change.addEventListener('change',()=>{void ctx.update(d=>{d.items.push('direct:'+change.value);}).catch(e=>log.push(e.name));});
 const choose=make('input',{name:'import',type:'file'});choose.addEventListener('change',async()=>{
  const chosen=choose.files[0];if(ctx.getExternalRequestSignal().aborted){log.push('refused');return;}
  const value=await chosen.text();await ctx.update(d=>{d.items.push('import:'+value);});});
 const dialog=make('dialog',{id:'sheet'});dialog.append(make('input',{name:'inside'}));dialog.addEventListener('close',()=>log.push('closed'));
 const open=make('button',{type:'button',id:'open-sheet',textContent:'Open'});open.addEventListener('click',()=>dialog.showModal());
 const space=make('div',{});space.style.height='3000px';
 root.append(open,dialog,space,make('input',{name:'draft'}),make('textarea',{name:'notes'}),change,choose);
}
export const app={schemaVersion:1,screens:[{id:'main',label:'Overzicht',icon:'overview'},{id:'edit',label:'Invoer',icon:'overview'}],
 initialData:()=>({schema:1,items:[]}),migrate:d=>d,merge:(a,b)=>({...a,...b,items:[...new Set([...a.items,...b.items])]}),
 render(root,ctx){globalThis.ctx=ctx;globalThis.renders=(globalThis.renders??0)+1;root.textContent='items:'+ctx.data.items.join(',');if(ctx.screen==='edit')edit(root,ctx);}};`;
const main="import {start} from './core/shell.js';start().then(()=>globalThis.started=true,e=>globalThis.started=String(e));";
const worker=`self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{if(e.data?.type==='GET_VERSION')(e.ports[0]??e.source).postMessage(e.ports[0]?'1.0.0':{type:'VERSION',version:'1.0.0'});});`;
let variant='';
let workerSerial=0;
const server=createServer(async(req,res)=>{
 try{
  const [,mode,...rest]=new URL(req.url,'http://x').pathname.split('/'),path=rest.join('/');
  let type='text/javascript',body;
  if(mode==='blank'){type='text/html';body='<!doctype html><title>blank</title>';}
  else if(!modes[mode])return res.writeHead(404).end();
  else if(path===''){type='text/html';body=template;}
  else if(path==='sw.js')body=worker+'//'+workerSerial;
  else if(path==='js/config.js')body=config(mode);
  else if(path==='js/app.js')body=app;
  else if(path==='js/main.js')body=main;
  else if(/^(js\/core\/[a-z0-9-]+\.js|css\/base\.css)$/.test(path)){if(path.endsWith('css'))type='text/css';body=await source(path);
   if(path==='js/core/indexeddb-shell-host.js'){
    if(variant==='park')body=body.replace('autoSync:autoTimer!==null,','autoSync:autoTimer!==null||autoDeferred,');
    if(variant==='path')body=body.replace('value!==autoDestination[i]',"destinationKeys[i]==='path'&&value!==autoDestination[i]");
   }}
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
// What a person can see: covered app content is in the page, not displayed.
const seen=page=>page.evaluate(()=>document.body.innerText.replace(/\s+/g,' '));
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
 // put: undefined works, 'error' answers 500, 'down' loses the connection,
 // 'hold' never answers. Fetching keeps working in all of these.
 const remote={text:null,sha:'synthetic-1',serial:1,put:undefined,gets:0,puts:0};
 await context.exposeFunction('syntheticGithub',(method,url,body)=>{
  if(method!=='GET'){
   remote.puts++;
   if(remote.put==='error')return {status:500,json:{message:'synthetic failure'}};
   if(remote.put==='down')return {status:0};
   if(remote.put==='hold')return new Promise(()=>{});
   remote.text=JSON.parse(body).content;remote.sha='synthetic-'+(++remote.serial);return {status:200,json:{content:{sha:remote.sha}}};
  }
  if(url.endsWith('/never-real'))return {status:200,json:{private:true,default_branch:'main'}};
  remote.gets++;
  return remote.text===null?{status:404,json:{}}:{status:200,json:{sha:remote.sha,encoding:'base64',content:remote.text}};
 });
 await context.addInitScript(()=>{
  const native=globalThis.fetch;
  globalThis.fetch=async(url,options={})=>{
   if(!String(url).startsWith('https://api.github.com/'))return native(url,options);
   if(globalThis.githubDown)throw new TypeError('synthetic outage');
   (globalThis.githubTokens??=[]).push(new Headers(options.headers).get('authorization'));
   // Like a real request, an aborted one stops at once.
   const stopped=new Promise((_,reject)=>options.signal?.addEventListener('abort',()=>reject(new DOMException('synthetic','AbortError')),{once:true}));
   const r=await Promise.race([globalThis.syntheticGithub(options.method??'GET',String(url),options.body),stopped]);
   if(!r.status)throw new TypeError('synthetic outage');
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
async function editing(mode='replace'){
 const p=await profile(mode);await create(p.page,['private item']);await p.page.evaluate(()=>{globalThis.ctx.go('edit');globalThis.log=[];});return p;
}
// Also report the page as hidden; the browser does this itself for a real tab.
const hide=({page},hidden)=>page.evaluate(hidden=>{Object.defineProperty(document,'hidden',{configurable:true,value:hidden});document.dispatchEvent(new Event('visibilitychange'));},hidden);
const connect=({page},autoSync)=>page.evaluate(([autoSync,token])=>globalThis.ctx.setDeviceSettings({autoLockMinutes:0,autoSync,github:{owner:'fixture-only',repo:'never-real',branch:'main',path:'vault.json',token}}),[autoSync,token]);
const settings=async(page,id)=>{await page.evaluate(i=>globalThis.ctx.openSettings(i),id);};
// After a sync: type, switch windows, and nothing may be lost.
const until=async(p,test,what)=>{for(let i=0;i<80;i++){if(test())return;await p.page.waitForTimeout(100);}throw new Error('Never happened: '+what);};
const visible=page=>page.waitForFunction(()=>document.querySelector('#app-root')?.checkVisibility());
// Start a sync by returning to the page, or leave it to the automatic sync.
async function startSync(p,how){
 if(how==='automatisch'){await connect(p,true);await p.page.evaluate(()=>globalThis.ctx.update(d=>{d.items.push('nieuw');}));}
 else{await connect(p,false);await hide(p,true);await away(p);await hide(p,false);}
}
async function synced(how){
 const p=await editing(how==='automatisch'?'quick':'replace');await startSync(p,how);
 await has(p.page,'Synchronisatie bevestigd.');await visible(p.page);assert.ok(p.remote.puts>0&&p.remote.text);
 return p;
}
const typed=(page,name='draft')=>page.locator('[name='+name+']').evaluate(e=>[e.value,e.selectionStart,e.selectionEnd,document.activeElement===e]);
async function halfTitle(page,name='draft'){
 const input=page.locator('[name='+name+']');await input.fill('Half getypte titel');await input.focus();await input.evaluate(e=>e.setSelectionRange(4,9));
}
const kept=['Half getypte titel',4,9,true];
const editingAgain=async page=>{await visible(page);await page.waitForTimeout(300);assert.equal(await page.locator('[name=draft]').count(),1,'screen is gone');};
// How many copies of the vault data are alive in the page (after a collection).
async function copies({context,page}){
 const cdp=await context.newCDPSession(page);
 try{
  const {result}=await cdp.send('Runtime.evaluate',{expression:'Object.prototype'});
  const {objects}=await cdp.send('Runtime.queryObjects',{prototypeObjectId:result.objectId});
  const counted=await cdp.send('Runtime.callFunctionOn',{objectId:objects.objectId,returnByValue:true,functionDeclaration:"function(){let n=0;for(const o of this){const d=Object.getOwnPropertyDescriptor(o,'items');if(Array.isArray(d?.value)&&d.value.includes('private item'))n++;}return n;}"});
  return counted.result.value;
 }finally{await cdp.detach();}
}
// The other device of the user adds an item to the vault on GitHub.
async function elsewhere(p,reorder=false){
 p.remote.text=await p.page.evaluate(async([text,password,reorder])=>{
  const {createVault}=await import('/replace/js/core/vault-factory.js'),m=new Map([['x:vault',atob(text)]]);
  const v=createVault({storagePrefix:'x',kdfIterations:100000,storage:{get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,x)=>m.set(k,x),removeItem:k=>m.delete(k)}});
  await v.unlockWithPassword(password);const d=v.getData();if(reorder)d.items.reverse();else d.items.push('elders');await v.setData(d);await v.flush();const out=btoa(JSON.stringify(v.getEnvelope()));await v.dispose();return out;
 },[p.remote.text,pw,reorder]);p.remote.sha='synthetic-other';
}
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
   assert.ok(!(await seen(p.page)).includes('private item'));
   assert.equal(await p.page.locator('#app-root').isVisible(),false);
   assert.equal(await p.page.evaluate(()=>{try{return globalThis.ctx.data;}catch(e){return e.name;}}),'IndexedVaultStorageError');
   assert.equal(await p.page.evaluate(()=>globalThis.ctx.update(d=>{d.items.push('x');}).catch(e=>e.name)),'IndexedVaultStorageError');
   assert.equal(await p.page.locator('#privacy-cover').isVisible(),true);
   await back(p);await has(p.page,'private item');assert.equal(await p.page.locator('#privacy-cover').isVisible(),false);
  }finally{await p.context.close();}
 },
 ...Object.fromEntries(['ander venster','ander tabblad'].map(kind=>['app: scherm, tekst, cursor en plek blijven staan na '+kind,async()=>{
  const p=await editing();try{
   const draft=p.page.locator('[name=draft]');await draft.fill('Half getypte titel');await p.page.locator('[name=notes]').fill('Notitie');
   await draft.focus();await draft.evaluate(e=>e.setSelectionRange(4,9));const place=await p.page.evaluate(()=>scrollY),renders=await p.page.evaluate(()=>globalThis.renders);assert.ok(place>500);
   if(kind==='ander tabblad')await hide(p,true);
   await away(p);if(kind==='ander tabblad')await hide(p,false);await draft.waitFor();await p.page.waitForTimeout(200);
   assert.deepEqual(await draft.evaluate(e=>[e.value,e.selectionStart,e.selectionEnd,document.activeElement===e]),['Half getypte titel',4,9,true]);
   assert.equal(await p.page.locator('[name=notes]').inputValue(),'Notitie');
   assert.equal(await p.page.evaluate(()=>scrollY),place);assert.equal(await p.page.evaluate(()=>globalThis.renders),renders);
  }finally{await p.context.close();}
 }])),
 ...Object.fromEntries(['before','after'].map(order=>['app: importbestand komt aan ('+order+')',async()=>{
  const p=await editing();try{
   const [dialog]=await Promise.all([p.page.waitForEvent('filechooser'),p.page.locator('[name=import]').click()]);
   await leave(p);const set=()=>dialog.setFiles(file('inhoud'));if(order==='before')await set();await p.page.waitForTimeout(100);
   assert.ok(!(await p.page.evaluate(()=>globalThis.log)).length);await back(p);if(order==='after')await set();
   await has(p.page,'import:inhoud');await p.page.waitForTimeout(200);
   assert.deepEqual(await p.page.evaluate(()=>globalThis.ctx.data.items),['private item','import:inhoud']);
  }finally{await p.context.close();}
 }])),
 async 'app: open dialoog met invoer blijft open, zonder sluitmelding'(){
  const p=await editing();try{
   await p.page.locator('#open-sheet').click();await p.page.locator('[name=inside]').fill('in dialoog');
   await away(p,async()=>assert.equal(await p.page.locator('#sheet').isVisible(),false));
   assert.equal(await p.page.locator('[name=inside]').inputValue(),'in dialoog');assert.equal(await p.page.locator('#sheet').evaluate(d=>d.matches(':modal')),true);
   assert.deepEqual(await p.page.evaluate(()=>globalThis.log),[]);
   await p.page.keyboard.press('Escape');await p.page.waitForFunction(()=>globalThis.log.includes('closed'));
  }finally{await p.context.close();}
 },
 async 'app: wijziging vlak voor vertrek wordt opgeslagen'(){
  const p=await editing();try{
   await p.page.locator('[name=direct]').click();await p.page.keyboard.type('net op tijd');await away(p);
   await has(p.page,'direct:net op tijd');assert.deepEqual(await p.page.evaluate(()=>globalThis.log),[]);
   assert.equal(await p.page.evaluate(()=>globalThis.ctx.screen),'edit');
   await p.load();await unlock(p.page);await shown(p.page,['private item','direct:net op tijd']);
  }finally{await p.context.close();}
 },
 ...Object.fromEntries(['automatisch vergrendelen','pagina verlaten'].map(kind=>['app: '+kind+' wist scherm en invoer',async()=>{
  const p=await editing();try{
   await p.page.locator('[name=draft]').fill('geheime invoer');await p.page.evaluate(()=>{globalThis.old=document.querySelector('[name=draft]');});
   if(kind[0]==='a')await p.page.evaluate(()=>globalThis.ctx.setDeviceSettings({autoLockMinutes:0.03}));
   await leave(p);if(kind[0]==='a')await p.page.waitForTimeout(2800);else await p.page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
   assert.ok(!(await text(p.page)).includes('private item'));assert.equal(await p.page.locator('[name=draft]').count(),0);
   assert.equal(await p.page.evaluate(()=>old.isConnected),false);
   if(kind[0]!=='a')await p.page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
   await back(p);if(kind[0]==='a'){await has(p.page,'Kluis vergrendeld.');}
   else await has(p.page,'private item');
   assert.equal(await p.page.locator('[name=draft]').count(),0);
  }finally{await p.context.close();}
 }])),
 async 'app: synchroniseren bij terugkeer behoudt scherm en tekst'(){
  const p=await editing();try{
   await connect(p,false);await p.page.locator('[name=draft]').fill('Half getypt');
   await hide(p,true);await away(p);await hide(p,false);
   await p.page.waitForFunction(()=>globalThis.githubTokens?.length>0&&document.querySelector('#app-root')?.checkVisibility());await p.page.waitForTimeout(300);
   assert.ok(p.remote.text);assert.equal(await p.page.locator('[name=draft]').inputValue(),'Half getypt');
  }finally{await p.context.close();}
 },
 async 'app: nieuwe gegevens van een ander apparaat verschijnen op hetzelfde scherm'(){
  const p=await editing();try{
   await connect(p,false);await hide(p,true);await away(p);await hide(p,false);await p.page.waitForFunction(()=>document.querySelector('#app-root')?.checkVisibility()&&globalThis.githubTokens);
   for(let i=0;i<40&&!p.remote.text;i++)await p.page.waitForTimeout(100);
   p.remote.text=await p.page.evaluate(async([text,password])=>{
    const {createVault}=await import('/replace/js/core/vault-factory.js'),m=new Map([['x:vault',atob(text)]]);
    const v=createVault({storagePrefix:'x',kdfIterations:100000,storage:{get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,x)=>m.set(k,x),removeItem:k=>m.delete(k)}});
    await v.unlockWithPassword(password);const d=v.getData();d.items.push('elders');await v.setData(d);await v.flush();const out=btoa(JSON.stringify(v.getEnvelope()));await v.dispose();return out;
   },[p.remote.text,pw]);p.remote.sha='synthetic-other';
   await p.page.evaluate(()=>globalThis.ctx.update(d=>{d.items.push('hier');}));
   await hide(p,true);await away(p);await hide(p,false);await has(p.page,'elders');
   assert.equal(await p.page.evaluate(()=>globalThis.ctx.screen),'edit');assert.deepEqual(await p.page.evaluate(()=>[...globalThis.ctx.data.items].sort()),['elders','hier','private item']);
  }finally{await p.context.close();}
 },
 async 'app: mislukte synchronisatie bij terugkeer kost geen tekst, ook niet met een open dialoog'(){
  const p=await editing();try{
   await connect(p,false);await p.page.locator('#open-sheet').click();await p.page.locator('[name=inside]').fill('Half getypt');
   await p.page.evaluate(()=>{globalThis.githubDown=true;});await hide(p,true);await away(p);await hide(p,false);
   await p.page.locator('[data-action=reveal]').click();await p.page.locator('#sheet').waitFor();
   assert.equal(await p.page.locator('[name=inside]').inputValue(),'Half getypt');
  }finally{await p.context.close();}
 },
 async 'app: automatische synchronisatie wacht tijdens typen en behoudt de tekst'(){
  const p=await editing('quick');try{
   await connect(p,true);await p.page.evaluate(()=>globalThis.ctx.update(d=>{d.items.push('nieuw');}));
   const draft=p.page.locator('[name=draft]');await draft.click();
   for(let i=0;i<8;i++){await p.page.keyboard.type('a');await p.page.waitForTimeout(300);}
   assert.equal(p.remote.text,null,'sync interrupted typing');assert.equal(await draft.inputValue(),'aaaaaaaa');
   for(let i=0;i<40&&!p.remote.text;i++)await p.page.waitForTimeout(100);
   assert.ok(p.remote.text,'sync never followed');await draft.waitFor();await p.page.waitForTimeout(300);
   assert.deepEqual(await draft.evaluate(e=>[e.value,document.activeElement===e]),['aaaaaaaa',true]);
  }finally{await p.context.close();}
 },
 ...Object.fromEntries(['bij terugkeer','automatisch'].flatMap(how=>[['draft','tekst en cursor'],['inside','tekst en cursor in een open dialoog']].map(([name,what])=>['na synchronisatie ('+how+'): '+what+' blijven bij een vensterwissel',async()=>{
  const p=await synced(how);try{
   for(let i=0;i<2;i++){
    if(name==='inside'&&!i)await p.page.locator('#open-sheet').click();
    await halfTitle(p.page,name);const {renders,gets}={renders:await p.page.evaluate(()=>globalThis.renders),gets:p.remote.gets};
    await away(p,async()=>assert.equal(await p.page.locator('#app-root').isVisible(),false));await editingAgain(p.page);
    assert.deepEqual(await typed(p.page,name),kept);assert.equal(await p.page.evaluate(()=>globalThis.renders),renders);assert.equal(p.remote.gets,gets);
    if(name==='inside')assert.equal(await p.page.locator('#sheet').evaluate(d=>d.matches(':modal')),true);
   }
   assert.deepEqual(await p.page.evaluate(()=>globalThis.log),[]);
  }finally{await p.context.close();}
 }]))),
 ...Object.fromEntries(['bij terugkeer','automatisch'].flatMap(how=>['before','after'].map(order=>['na synchronisatie ('+how+'): gekozen bestand komt precies één keer aan (keuze '+(order==='before'?'vóór':'ná')+' focus)',async()=>{
  const p=await synced(how);try{
   const items=await p.page.evaluate(()=>globalThis.ctx.data.items);
   const [dialog]=await Promise.all([p.page.waitForEvent('filechooser'),p.page.locator('[name=import]').click()]);
   await leave(p);const set=()=>dialog.setFiles(file('inhoud'));if(order==='before')await set();await p.page.waitForTimeout(100);
   await back(p);if(order==='after')await set();
   await has(p.page,'import:inhoud');await p.page.waitForTimeout(300);await visible(p.page);
   assert.deepEqual(await p.page.evaluate(()=>globalThis.ctx.data.items),[...items,'import:inhoud']);
  }finally{await p.context.close();}
 }]))),
 ...Object.fromEntries(['bij terugkeer','automatisch'].flatMap(how=>[['error','fout 500'],['down','netwerk weg']].map(([put,what])=>['ophalen lukt, versturen mislukt ('+what+', '+how+'): tekst blijft',async()=>{
  const p=await editing(how==='automatisch'?'quick':'replace');try{
   p.remote.put=put;
   if(how==='automatisch'){await startSync(p,how);await halfTitle(p.page);}else{await halfTitle(p.page);await startSync(p,how);}
   await has(p.page,'Synchronisatie of statuscontrole niet bevestigd.');assert.ok(p.remote.gets>0&&p.remote.puts>0);assert.equal(p.remote.text,null);
   await p.page.locator('[data-action=reveal]').click();await editingAgain(p.page);assert.deepEqual(await typed(p.page),kept);
   await away(p);await editingAgain(p.page);assert.deepEqual(await typed(p.page),kept);
   // The next sync does succeed; still nothing new for this screen.
   p.remote.put=undefined;await hide(p,true);await away(p);await hide(p,false);await has(p.page,'Synchronisatie bevestigd.');
   await editingAgain(p.page);assert.ok(p.remote.text);assert.deepEqual(await typed(p.page),kept);
  }finally{await p.context.close();}
 }]))),
 ...Object.fromEntries(['bij terugkeer','automatisch'].map(how=>['opnieuw wisselen tijdens het versturen ('+how+'): tekst blijft',async()=>{
  const p=await editing(how==='automatisch'?'quick':'replace');try{
   p.remote.put='hold';
   if(how==='automatisch'){await startSync(p,how);await halfTitle(p.page);}else{await halfTitle(p.page);await startSync(p,how);}
   await until(p,()=>p.remote.puts>0,'upload');assert.equal(await p.page.locator('#app-root').isVisible(),false);
   await away(p);await editingAgain(p.page);assert.deepEqual(await typed(p.page),kept);
   if(how==='automatisch'){ // the interrupted sync still follows
    p.remote.put=undefined;await has(p.page,'Synchronisatie bevestigd.');assert.ok(p.remote.text);
    await editingAgain(p.page);assert.deepEqual(await typed(p.page),kept);
   }
  }finally{await p.context.close();}
 }])),
 ...Object.fromEntries([['error','versturen mislukt'],['hold','wisselen tijdens het versturen']].map(([put,what])=>['echt nieuwe gegevens, '+what+': ze verschijnen wel',async()=>{
  const p=await synced('bij terugkeer');try{
   await elsewhere(p);await p.page.evaluate(()=>globalThis.ctx.update(d=>{d.items.push('hier');}));
   const puts=p.remote.puts;p.remote.put=put;await hide(p,true);await away(p);await hide(p,false);
   await until(p,()=>p.remote.puts>puts,'upload');
   if(put==='hold')await away(p);
   else{await has(p.page,'Synchronisatie of statuscontrole niet bevestigd.');await p.page.locator('[data-action=reveal]').click();}
   await editingAgain(p.page);assert.ok((await seen(p.page)).includes('elders'));
   assert.equal(await p.page.evaluate(()=>globalThis.ctx.screen),'edit');assert.deepEqual(await p.page.evaluate(()=>[...globalThis.ctx.data.items].sort()),['elders','hier','private item']);
  }finally{await p.context.close();}
 }])),
 // Order can have a meaning for an app. The shell does not decide that it has not.
 async 'alleen de volgorde gewijzigd op een ander apparaat: het scherm toont de nieuwe volgorde'(){
  const p=await synced('automatisch');try{
   await connect(p,false);await elsewhere(p,true);
   await p.page.evaluate(()=>{const now=Date.now;Date.now=()=>now()+40000;}); // long enough ago to sync without a local change
   await hide(p,true);await away(p);await hide(p,false);
   await has(p.page,'items:nieuw,private item');await editingAgain(p.page);
   assert.deepEqual(await p.page.evaluate(()=>globalThis.ctx.data.items),['nieuw','private item']);
  }finally{await p.context.close();}
 },
 // The shell keeps a copy of the shown data during a sync. It must go with the view.
 ...Object.fromEntries(['vergrendelen','pagina verlaten','app-update','opslagfout'].map(kind=>['bewaarde gegevens en scherm verdwijnen bij '+kind+' tijdens de synchronisatie',async()=>{
  const p=await editing();try{
   await halfTitle(p.page);await p.page.evaluate(()=>{globalThis.old=document.querySelector('[name=draft]');});
   const before=await copies(p);assert.ok(before>0);
   if(kind==='opslagfout')await p.page.evaluate(()=>{ // once the upload is due, the browser refuses to store
    const put=IDBObjectStore.prototype.put,native=globalThis.fetch;let full=false;
    globalThis.fetch=async(...a)=>{const r=await native(...a);full=true;return r;};
    IDBObjectStore.prototype.put=function(...a){if(full)throw new DOMException('synthetic','QuotaExceededError');return put.apply(this,a);};});
   p.remote.put='hold';await startSync(p,'bij terugkeer');
   if(kind==='opslagfout')await has(p.page,'Opslag');
   else{
    await until(p,()=>p.remote.puts>0,'upload');await p.page.waitForTimeout(200);
    assert.ok(await copies(p)>before,'the probe does not see the kept copy');assert.equal(await p.page.evaluate(()=>old.isConnected),true);
    if(kind==='vergrendelen')await p.page.locator('[data-action=lock]').first().click();
    else if(kind==='app-update'){ // a real update: another worker takes over
     workerSerial++;await p.page.evaluate(()=>new Promise(resolve=>{navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true});void navigator.serviceWorker.getRegistration().then(r=>r.update());}));
    }
    else await p.page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
   }
   await p.page.waitForTimeout(500);
   assert.deepEqual(await p.page.evaluate(()=>[old.isConnected,document.querySelectorAll('[name=draft]').length]),[false,0]);
   const after=await copies(p);
   // An unlocked session has its own data; nothing else may be left.
   assert.equal(after,kind==='vergrendelen'||kind==='app-update'?0:1,'kept copy is still there');
  }finally{await p.context.close();}
 }])),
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

// #96. Start with dirty data but no timer (created before connecting).
// Count reads too: a cancelled upload alone would hide a premature sync.
async function autoSyncProbe(kind,expected){
 const p=await editing('quick'),{page,remote}=p;
 try{
  await connect(p,true);
  await page.evaluate(async kind=>{
   const reject=async promise=>{await promise.then(()=>{throw Error('Missing rejection');},()=>{});};
   const change=()=>ctx.update(d=>{d.items.push('pending');});
   const refused=()=>reject(ctx.update(()=>{throw Error('synthetic');}));
   const setting=()=>ctx.updateAppDeviceSettings(()=>({option:true}));
   if(kind==='no timer'){await refused();await setting();return;}
   if(kind==='queue'){
    const writes=[change(),refused(),setting(),reject(ctx.update(async()=>{
     await new Promise(resolve=>{globalThis.finishMutation=resolve;});
     throw Error('synthetic');
    }))];
    globalThis.finished=Promise.all(writes);return;
   }
   await change();
   if(kind==='invalid')await reject(ctx.update(d=>{d.schema=0;}));
   if(kind==='throw')await refused();
   if(kind==='settings')await setting();
   if(kind==='unconfirmed')await reject(ctx.updateAppDeviceSettings(()=>{throw Error('synthetic');}));
   if(kind==='storage'){
    IDBObjectStore.prototype.put=()=>{throw new DOMException('synthetic','QuotaExceededError');};
    await reject(change());
   }
   if(kind==='disabled'||kind.startsWith('moved ')){
    const settings=await ctx.getDeviceSettings();
    if(kind==='disabled')settings.autoSync=false;
    else settings.github[kind.slice(6)]='other';
    await ctx.setDeviceSettings(settings);
   }
  },kind);
  if(kind==='lock')await page.locator('#btn-lock').click();
  if(kind==='queue'){
   await page.waitForFunction(()=>!!globalThis.finishMutation);
   await page.waitForTimeout(1400);
   assert.deepEqual([remote.gets,remote.puts],[0,0]);
   await page.evaluate(async()=>{finishMutation();await finished;});
  }
  if(expected)await has(page,'Synchronisatie bevestigd.');
  await page.waitForTimeout(1500);
  assert.equal(remote.puts,expected);
  if(!expected)assert.equal(remote.gets,0);
  if(expected||kind==='no timer')assert.equal(await page.locator('#btn-sync').getAttribute('data-state'),expected?'ok':'pending');
 }finally{await p.context.close();}
}

async function queuedFocus(kind,expected){
 const p=await editing('quick'),{page,remote}=p;
 try{
  await connect(p,true);
  await page.evaluate(async kind=>{
   const settings=await ctx.getDeviceSettings();
   const change=ctx.update(d=>{d.items.push('pending');});
   if(kind==='planned')await change;
   const slow=ctx.update(async()=>{
    await new Promise(resolve=>{globalThis.releaseSlow=resolve;});
    throw Error('slow refusal');
   });
   const writes=[change,slow];
   if(kind==='moved'||kind==='disabled'){
    if(kind==='moved')settings.github.path='other.json';
    else settings.autoSync=false;
    writes.push(ctx.setDeviceSettings(settings));
   }
   if(kind==='unconfirmed')writes.push(ctx.updateAppDeviceSettings(()=>{throw Error('unconfirmed');}));
   globalThis.results=Promise.allSettled(writes).then(rows=>rows.map(r=>r.reason?.message??r.status));
  },kind);
  await page.waitForFunction(()=>!!globalThis.releaseSlow);
  await leave(p);
  await page.waitForTimeout(1300);
  assert.deepEqual([remote.gets,remote.puts],[0,0]);
  const results=await page.evaluate(()=>{releaseSlow();return globalThis.results;});
  const tail=kind==='unconfirmed'?['unconfirmed']:expected?[]:['fulfilled'];
  assert.deepEqual(results,['fulfilled','slow refusal',...tail]);
  await back(p);
  if(kind!=='unconfirmed')await visible(page);
  if(expected)await until(p,()=>remote.puts>0,'upload after focus');
  await page.waitForTimeout(1500);
  assert.equal(remote.puts,expected);
  if(!expected)assert.equal(remote.gets,0);
 }finally{await p.context.close();}
}

let failed=0;
const only=process.env.FOCUS_ONLY; // run only the probes with this text in their name
const run=async(name,probe)=>{
 if(only&&!name.includes(only))return;
 try{await probe();console.log('PASS: '+name);}catch(error){failed++;console.log('FAIL: '+name+' | '+String(error.message).split('\n')[0].slice(0,300));}
};
try{
 for(const kind of ['queued','planned','moved','disabled','unconfirmed']){
  await run('focus #96: '+kind,()=>queuedFocus(kind,['queued','planned'].includes(kind)?1:0));
 }
 for(const kind of ['control','invalid','throw','settings','queue','no timer','storage','lock','unconfirmed','disabled','moved owner','moved repo','moved branch','moved path']){
  const expected=['control','invalid','throw','settings','queue'].includes(kind)?1:0;
  await run('autosync #96: '+kind,()=>autoSyncProbe(kind,expected));
 }
 variant='park';
 await run('negative park only',()=>queuedFocus('moved',0));
 variant='path';
 for(const key of ['owner','repo','branch'])await run('negative path only '+key,()=>autoSyncProbe('moved '+key,0));
 variant='';
 for(const [name,probe] of Object.entries(routes)){
  if(probe.length)for(const order of ['before','after'])await run('route: '+name+' (keuze '+(order==='before'?'vóór':'ná')+' focus)',()=>probe(order));
  else await run('route: '+name,probe);
 }
 for(const [name,probe] of Object.entries(guards))await run('bescherming: '+name,probe);
}finally{await browser.close();server.close();}
console.log('D34_FOCUS '+JSON.stringify({core:commit??'worktree',failed}));
if(failed)process.exitCode=1;
