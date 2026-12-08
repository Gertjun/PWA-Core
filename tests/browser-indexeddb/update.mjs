// D33 synthetic real-browser worker handoff. No vault or production data.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';

let version='1';
const helper=await readFile(new URL('../../js/core/indexeddb-update-handoff.js',import.meta.url),'utf8');
const pageSource=`
import {createIndexedVaultUpdateHandoff} from '/handoff.js';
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
 if(req.url==='/fixture.js')return reply('text/javascript',pageSource);
 if(req.url==='/handoff.js')return reply('text/javascript',helper);
 if(req.url==='/sw.js')return reply('text/javascript',`const VERSION=${JSON.stringify(version)};
 self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
 self.addEventListener('message',event=>{
  if(event.data?.type==='GET_VERSION')event.ports[0]?.postMessage(VERSION);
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
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
}
