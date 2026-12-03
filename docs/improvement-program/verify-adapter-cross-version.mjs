// WP9.4: two exact application versions in isolated real browser contexts.
// All remote file traffic is intercepted in memory; no production credentials/data.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import test from 'node:test';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const root=resolve(process.env.WP9_APP_ROOT);
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon'};
const NOW=Date.parse('2026-12-03T12:00:00Z'),pw='Synthetic cross-version password 42';
async function server(dir){
 const base=resolve(root,dir);
 const s=createServer(async(req,res)=>{try{
   const u=new URL(req.url,'http://localhost'),p=resolve(base,'.'+(u.pathname==='/'?'/index.html':u.pathname));
   assert.ok(p.startsWith(base+sep));let b=await readFile(p);
   // VL wraps the actual merge in an IIFE. Expose that exact closure only
   // in this synthetic server response, without editing either checked-out app.
   if(dir.startsWith('vl-')&&u.pathname==='/js/app.js'){
     const original=b.toString('utf8'),end=original.lastIndexOf('})();');
     assert.ok(end>0&&original.slice(end+5).trim()==='','unexpected VL IIFE ending');
     b=Buffer.from(original.slice(0,end)+'globalThis.__wp9Merge=merge;\n'+original.slice(end));
   }
   res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream','Cache-Control':'no-store'}).end(b);
 }catch{res.writeHead(404).end()}});
 await new Promise(r=>s.listen(0,'127.0.0.1',r));
 return {url:'http://127.0.0.1:'+s.address().port,close:()=>new Promise(r=>s.close(r))};
}
function remote(paths){
 const files=new Map(),puts=new Map(),requests=[];
 const handle=async route=>{
  const req=route.request(),u=new URL(req.url()),p=decodeURIComponent(u.pathname).replace(/^\/repos\/fixture\/fixture\/contents\//,'');
  assert.equal(u.origin,'https://api.github.com');assert.ok(paths.includes(p),p);
  requests.push([req.method(),p]);const f=files.get(p);
  if(req.method()==='GET')return f?route.fulfill({json:{sha:f.sha,encoding:'base64',content:f.content}}):route.fulfill({status:404,json:{}});
  assert.equal(req.method(),'PUT');const b=req.postDataJSON();assert.equal(b.branch,'main');
  if((b.sha??null)!==(f?.sha??null))return route.fulfill({status:409,json:{}});
  const envelope=JSON.parse(Buffer.from(b.content,'base64').toString('utf8'));
  assert.equal(envelope.format,'pwa-vault');assert.equal(envelope.version,1);assert.ok(envelope.payload.data);
  const n=(puts.get(p)||0)+1;puts.set(p,n);files.set(p,{sha:'synthetic-'+n,content:b.content});
  return route.fulfill({json:{content:{sha:'synthetic-'+n}}});
 };
 return {handle,files,puts,requests};
}
async function clients(app,paths,run){
 const a=await server(app+'-old'),b=await server(app+'-new');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 const mock=remote(paths),contexts=[];
 try{
  const pages=[];
  for(const s of [a,b]){
   const ctx=await browser.newContext({serviceWorkers:'block'});contexts.push(ctx);
   await ctx.route('**/*',r=>{
     const u=new URL(r.request().url());
     if(u.origin===s.url)return r.continue();
     if(u.origin==='https://api.github.com'&&u.pathname.startsWith('/repos/fixture/fixture/contents/'))return mock.handle(r);
     return r.abort();
   });
   const page=await ctx.newPage();page.setDefaultTimeout(20000);
   await page.addInitScript(()=>{globalThis.__CPT_TEST_LEGACY__=true;globalThis.__cgFast=true;});
   await page.clock.setFixedTime(NOW);await page.goto(s.url+'/index.html');
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   try{await page.waitForFunction(app=>app==='vl'?typeof globalThis.__wp9Merge==='function':typeof merge==='function',app)}
   catch(e){throw Error(app+' startup: '+errors.join('; ')+'; '+e.message)}
   pages.push(page);
  }
  await run(pages[0],pages[1],mock);
 }finally{for(const c of contexts)await c.close();await browser.close();await a.close();await b.close()}
}
const workspace='12345678-abcd-1234-abcd-1234567890ab';
const domains=['shared','personal-p1','personal-p2'];
const vpaths=['samen','eigen-p1','eigen-p2'].map(x=>'workspaces/'+workspace+'/pwa-core-v1/'+x+'.json');
test('VL exact old/new: independent domains, supported schema2, barriers 3 and 4',async()=>{
 await clients('vl',vpaths,async(old,cur,mock)=>{
  for(const [page,isNew] of [[old,false],[cur,true]]){
   await page.evaluate(async({workspace,isNew,pw,NOW})=>{
    const A=await import('/js/multi-vault-adapter.js');
    const {createVault}=await import('/js/core/vault-factory.js'),{createSync}=await import('/js/core/sync-factory.js');
    const {createSessionLock}=await import('/js/core/session-lock-factory.js'),{createBiometric}=await import('/js/core/biometric-factory.js');
    const {createClient}=await import('/js/core/github.js');
    const domains=A.createVaultDomains({workspaceId:workspace});
    const registry=A.createVaultRegistry({createVault,createSync,createSessionLock,createBiometric,domains,kdfIterations:100000});
    const settings={owner:'fixture',repo:'fixture',branch:'main',token:'synthetic'};
    const initial=id=>({schema:2,domain:id,workspaceId:workspace,items:[{id:id+'-a',name:'Synthetic '+id,amount:10,freq:'m',day:1,month:1,cat:'overig',example:false,u:NOW}],del:{},paid:{}});
    const passwords=id=>pw+' '+id;
    const sync=id=>registry[id].sync.syncNow({settings:{...settings,path:domains[id].path},schemaVersion:isNew?A.CORE_DOMAIN_SCHEMA:2,
      merge:(l,r)=>A.mergeDomainPayload(l,r,id,globalThis.__wp9Merge,domains),migrate:d=>A.validateDomainPayload(d,id,domains)});
    const open=id=>A.openAndSyncDomain({id,password:passwords(id),legacyData:initial(id),registry,settings,createClient,mergeStore:globalThis.__wp9Merge,domains,allowCreate:!isNew});
    const data=id=>registry[id].vault.getData();
    const update=async(id,fn)=>{const v=registry[id].vault,d=structuredClone(data(id));fn(d);await v.setData(d);await v.flush()};
    const reject=async(id)=>{const v=registry[id].vault,before=JSON.stringify(v.getEnvelope()),d=JSON.stringify(v.getData());let err;
      try{await sync(id)}catch(e){err=e.name}if(err!=='UpdateRequiredError')throw Error('Expected old schema barrier: '+err);
      if(before!==JSON.stringify(v.getEnvelope())||d!==JSON.stringify(v.getData()))throw Error('Rejected sync mutated local vault');return err};
    window.wp={open,sync,data,update,reject,registry,domains,passwords};
   },{workspace,isNew,pw,NOW});
  }
  const action=(p,id,fn)=>p.evaluate(fn,id);
  for(const id of domains){await action(old,id,id=>wp.open(id));await action(cur,id,id=>wp.open(id))}
  // Same schema, independent edits in both shared and private vaults.
  await old.evaluate(N=>wp.update('shared',d=>{d.items[0].amount=12;d.items[0].u=N+1}),NOW);
  await cur.evaluate(N=>wp.update('shared',d=>{d.items.push({...d.items[0],id:'shared-b',name:'Synthetic B',amount:17,u:N+2})}),NOW);
  await old.evaluate(N=>wp.update('personal-p1',d=>{d.items[0].amount=23;d.items[0].u=N+3}),NOW);
  await cur.evaluate(N=>wp.update('personal-p2',d=>{d.items[0].amount=31;d.items[0].u=N+4}),NOW);
  for(const id of domains){await action(old,id,id=>wp.sync(id));await action(cur,id,id=>wp.sync(id));await action(old,id,id=>wp.sync(id))}
  const snapshot=p=>p.evaluate(()=>Object.fromEntries(Object.keys(wp.registry).map(id=>[id,wp.data(id).items.map(x=>[x.id,x.amount]).sort()])));
  const expected={shared:[['shared-a',12],['shared-b',17]],'personal-p1':[['personal-p1-a',23]],'personal-p2':[['personal-p2-a',31]]};
  assert.deepEqual(await snapshot(old),expected);assert.deepEqual(await snapshot(cur),expected);
  // New start-month raises only p1 to schema3; old p1 must stop without a PUT.
  await cur.evaluate(N=>wp.update('personal-p1',d=>{d.schema=3;d.items[0].startYm='2027-01';d.items[0].u=N+5}),NOW);
  await action(cur,'personal-p1',id=>wp.sync(id));
  let count=mock.puts.get(vpaths[1]);await action(old,'personal-p1',id=>wp.reject(id));assert.equal(mock.puts.get(vpaths[1]),count);
  // New month-close raises only p2 to schema4; shared stays compatible.
  await cur.evaluate(N=>wp.update('personal-p2',d=>{
    const row={id:'personal-p2-a',name:'Synthetic close',category:'Overig',amount:31,planned:31,split:100,d:1,paid:true};
    d.schema=4;d.monthClosures={'2026-11':VasteLastenMonthClose.append({},'synthetic-close',[row],N+6)};
  }),NOW);
  await action(cur,'personal-p2',id=>wp.sync(id));count=mock.puts.get(vpaths[2]);await action(old,'personal-p2',id=>wp.reject(id));assert.equal(mock.puts.get(vpaths[2]),count);
  await old.evaluate(N=>wp.update('shared',d=>{d.items[0].amount=15;d.items[0].u=N+7}),NOW);
  await action(old,'shared',id=>wp.sync(id));await action(cur,'shared',id=>wp.sync(id));
  assert.deepEqual(await cur.evaluate(()=>Object.fromEntries(Object.keys(wp.registry).map(id=>[id,wp.data(id).schema]))),{shared:2,'personal-p1':3,'personal-p2':4});
  assert.equal(await cur.evaluate(()=>wp.data('shared').items.find(x=>x.id==='shared-a').amount),15);
  // Reject foreign person/workspace before writing, then reopen each actual vault.
  const final=await cur.evaluate(async()=>{
    const v=wp.registry['personal-p1'].vault,before=JSON.stringify(v.getEnvelope());let rejected=0;
    for(const bad of [{...v.getData(),domain:'personal-p2'},{...v.getData(),workspaceId:'87654321-abcd-1234-abcd-1234567890ab'}]){
      try{await v.setData(bad)}catch(e){if(e.name==='PayloadValidationError')rejected++}
    }
    if(before!==JSON.stringify(v.getEnvelope()))throw Error('foreign write changed envelope');
    for(const [id,e] of Object.entries(wp.registry)){await e.vault.flush();e.vault.lock();await e.vault.unlockWithPassword(wp.passwords(id))}
    return {rejected,start:wp.data('personal-p1').items[0].startYm,month:wp.data('personal-p2').monthClosures['2026-11']['synthetic-close'].rows[0].amount};
  });assert.deepEqual(final,{rejected:2,start:'2027-01',month:31});
  assert.equal(mock.files.size,3);
  console.log('PASS cross-version VL schema2 merges across three domains; schema3/4 old clients reject without PUT; shared continues, isolation and reopen');
 });
});
test('Crypto exact old/new: adapter kascorrectie, deletion, restore, future schema',async()=>{
 const path='crypto-portfolio.pwa-core-v1.json';
 await clients('crypto',[path],async(old,cur,mock)=>{
  for(const [page,isNew] of [[old,false],[cur,true]]){
   await page.evaluate(async({pw,NOW})=>{
    const {createVault}=await import('/js/core/vault-factory.js'),{createSync}=await import('/js/core/sync-factory.js');
    const {validateCryptotrackerPayload}=await import('/js/payload-validation.js');
    const {createLegacyStorageAdapter,splitLegacySnapshot}=await import('/js/core/legacy-adapter.js');
    const {encryptJSON}=await import('/js/core/crypto.js');
    const vault=createVault({storagePrefix:'wp9-crypto-fixture',kdfIterations:100000,validatePayload:validateCryptotrackerPayload});
    const sync=createSync({vault,appName:'Synthetic crypto'});
    const opts={settings:{owner:'fixture',repo:'fixture',branch:'main',path:'crypto-portfolio.pwa-core-v1.json',token:'synthetic'},merge,migrate:d=>d,schemaVersion:1};
    const adapter=createLegacyStorageAdapter(vault),buy={id:'buy',type:'buy',coinId:'bitcoin',qty:1,price:100,date:'2026-10-02',mod:NOW-3000},deposit={id:'deposit',type:'deposit',amount:100,date:'2026-10-01',mod:NOW-1000};
    const seed={v:1,txs:[buy],deleted:[],updated:NOW-3000,adminUpdated:NOW-3000};
    const snapshot=data=>({data,settings:{gh:{repo:'fixture/fixture',token:'synthetic'}},prices:{}});
    window.wp={vault,adapter,buy,deposit,seed,snapshot,encryptJSON,splitLegacySnapshot,sync:()=>sync.syncNow(opts),save:d=>adapter.save(snapshot(d),{merge}),report:()=>{const d=vault.getData();return {ids:d.txs.map(t=>t.id).sort(),conflicts:cashFundingDiagnostics(d.txs,NOW,{includeImplicit:true}).reduce((n,x)=>n+x.conflicts.length,0),admin:administrativeTimestamp(d)}}};
   },{pw,NOW});
  }
  await old.evaluate(async pw=>{await wp.adapter.create(pw,wp.snapshot(wp.seed));await wp.sync()},pw);
  const env=await old.evaluate(()=>wp.vault.getEnvelope());
  await cur.evaluate(async({env,pw,sha})=>{await wp.vault.importEnvelope(env,pw);wp.vault.setSyncMeta({sha,dirty:false});await wp.sync()},{env,pw,sha:mock.files.get(path).sha});
  assert.equal((await cur.evaluate(()=>wp.report())).conflicts,1);
  // New client corrects cash. Old client saves its stale snapshot after pulling.
  await cur.evaluate(async N=>{await wp.save({...wp.seed,txs:[wp.buy,wp.deposit],updated:N-1000,adminUpdated:N-1000});await wp.sync()},NOW);
  await old.evaluate(async N=>{await wp.sync();await wp.save({...wp.seed,updated:N});await wp.sync()},NOW);await cur.evaluate(()=>wp.sync());
  for(const page of [old,cur])assert.deepEqual(await page.evaluate(()=>wp.report()),{ids:['buy','deposit'],conflicts:0,admin:NOW-1000});
  const backup=await cur.evaluate(()=>wp.vault.getEnvelope());
  // Deletion on new client, older snapshot cannot bring the buy back.
  await cur.evaluate(async N=>{await wp.save({...wp.vault.getData(),txs:[wp.deposit],deleted:['buy'],updated:N+1,adminUpdated:N+1});await wp.sync()},NOW);
  await old.evaluate(async()=>{await wp.save(wp.seed);await wp.sync()});await cur.evaluate(()=>wp.sync());
  for(const page of [old,cur])assert.deepEqual((await page.evaluate(()=>wp.report())).ids,['deposit']);
  await cur.evaluate(async({backup,pw})=>{await wp.vault.restoreBackup(backup,pw);await wp.vault.flush();await wp.sync()},{backup,pw});
  await old.evaluate(()=>wp.sync());await cur.evaluate(()=>wp.sync());
  for(const page of [old,cur]){await page.evaluate(async pw=>{await wp.adapter.flush();wp.vault.lock();await wp.vault.unlockWithPassword(pw)},pw);assert.deepEqual((await page.evaluate(()=>wp.report())).ids,['deposit'])}
  const future=await cur.evaluate(async()=>({...wp.vault.getEnvelope(),payload:await wp.encryptJSON({...wp.vault.getData(),schema:2},wp.vault.getDataKey())}));
  mock.files.set(path,{sha:'future-schema',content:Buffer.from(JSON.stringify(future)).toString('base64')});const puts=mock.puts.get(path);
  for(const page of [old,cur]){
   const result=await page.evaluate(async()=>{const before=JSON.stringify(wp.vault.getEnvelope()),data=JSON.stringify(wp.vault.getData());let err;try{await wp.sync()}catch(e){err=e.name}return {err,unchanged:before===JSON.stringify(wp.vault.getEnvelope())&&data===JSON.stringify(wp.vault.getData())}});
   assert.ok(['UpdateRequiredError','PayloadValidationError'].includes(result.err),JSON.stringify(result));assert.equal(result.unchanged,true);assert.equal(mock.puts.get(path),puts);
  }
  console.log('PASS cross-version Crypto schema1 adapters cash correction, stale save, deletion/restore, reopen, future schema no PUT');
 });
});
