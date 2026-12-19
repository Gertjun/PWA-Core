import test from 'node:test';
import assert from 'node:assert/strict';
import {createIndexedVaultUpdateHandoff} from '../js/core/indexeddb-update-handoff.js';

function fixture(prepare=async()=>true){
  const messages=[];let reloads=0,calls=0;
  const worker={state:'installed',postMessage:message=>messages.push(message)};
  const old={state:'activated'};
  let waiting=worker,controller=old;
  const handoff=createIndexedVaultUpdateHandoff({
    prepareUpdate:()=>{calls++;return prepare();},readWaiting:()=>waiting,
    readController:()=>controller,reload:()=>{reloads++;}
  });
  return {handoff,worker,old,messages,get reloads(){return reloads;},get calls(){return calls;},
    set waiting(value){waiting=value;},set controller(value){controller=value;}};
}

test('update waits for explicit durable close and reloads once for the exact target',async()=>{
  let finish;const f=fixture(()=>new Promise(resolve=>{finish=resolve;}));
  const pending=f.handoff.request(f.worker);
  assert.equal(await f.handoff.request(f.worker),'busy');
  assert.equal(f.handoff.controllerChanged(),false);
  assert.deepEqual(f.messages,[]);finish(true);
  assert.equal(await pending,'sent');assert.equal(f.calls,1);
  assert.deepEqual(f.messages,[{type:'SKIP_WAITING'}]);
  assert.equal(f.handoff.controllerChanged(),false);
  f.controller=f.worker;assert.equal(f.handoff.controllerChanged(),true);
  assert.equal(f.handoff.controllerChanged(),false);assert.equal(f.reloads,1);
  assert.equal(await f.handoff.request(f.worker),'retired');
});

test('unavailable target or unconfirmed close never sends and permits explicit retry',async()=>{
  let ready=false;const f=fixture(async()=>ready);
  assert.equal(await f.handoff.request({state:'installed'}),'unavailable');
  f.controller=null;assert.equal(await f.handoff.request(f.worker),'unavailable');
  f.controller=f.old;assert.equal(f.calls,0);
  assert.equal(await f.handoff.request(f.worker),'not-ready');
  assert.deepEqual(f.messages,[]);ready=true;
  assert.equal(await f.handoff.request(f.worker),'sent');assert.equal(f.calls,2);
});

test('changed waiting worker, state or controller during close retires the handoff',async()=>{
  for(const change of [f=>{f.waiting={};},f=>{f.worker.state='redundant';},f=>{f.controller={};}]){
    let finish;const f=fixture(()=>new Promise(resolve=>{finish=resolve;}));
    const pending=f.handoff.request(f.worker);change(f);finish(true);
    assert.equal(await pending,'closed-stale');assert.deepEqual(f.messages,[]);
    assert.equal(await f.handoff.request(f.worker),'retired');
    f.controller=f.worker;assert.equal(f.handoff.controllerChanged(),false);assert.equal(f.reloads,0);
  }
});

test('send failure or unexpected controller never reloads automatically',async()=>{
  const f=fixture();f.worker.postMessage=()=>{throw Error('send failed');};
  assert.equal(await f.handoff.request(f.worker),'closed-send-failed');
  f.controller=f.worker;assert.equal(f.handoff.controllerChanged(),false);
  assert.equal(await f.handoff.request(f.worker),'retired');
  const g=fixture();assert.equal(await g.handoff.request(g.worker),'sent');
  g.controller={};assert.equal(g.handoff.controllerChanged(),false);
  g.controller=g.worker;assert.equal(g.handoff.controllerChanged(),false);assert.equal(g.reloads,0);
});

test('dispose or uncertain close rejects further update activity',async()=>{
  let finish;const f=fixture(()=>new Promise(resolve=>{finish=resolve;}));
  const pending=f.handoff.request(f.worker);f.handoff.dispose();finish(true);
  assert.equal(await pending,'retired');assert.deepEqual(f.messages,[]);
  const g=fixture(async()=>{throw Error('close failed');});
  await assert.rejects(g.handoff.request(g.worker),/close failed/);
  assert.equal(await g.handoff.request(g.worker),'retired');assert.deepEqual(g.messages,[]);
  const h=fixture();assert.equal(await h.handoff.request(h.worker),'sent');h.handoff.dispose();
  h.controller=h.worker;assert.equal(h.handoff.controllerChanged(),false);
});

function bindingFixture(prepareUpdate=async()=>true){
 const sw=new EventTarget(),registration=new EventTarget(),button=new EventTarget();
 const banner={},status={},versionWarning={};let retirements=0,reloads=0;
 const old={state:'activated',postMessage(){}};
 const sent=[],worker={state:'installed',postMessage:value=>sent.push(value),addEventListener(){},removeEventListener(){}};
 sw.controller=null;registration.waiting=worker;sw.register=async()=>registration;
 const change=controller=>{sw.controller=controller;sw.dispatchEvent(new Event('controllerchange'));};
 return {sw,registration,button,banner,status,versionWarning,old,worker,sent,change,
  options:{host:{prepareUpdate,retireForExternalUpdate(){retirements++;}},banner,button,status,versionWarning,version:'1',serviceWorker:sw,reload:()=>{reloads++;}},
  get retirements(){return retirements;},get reloads(){return reloads;}};
}

test('first controller is not an external update; later controller retires the host once',async()=>{
 const {registerIndexedVaultUpdates}=await import('../js/core/indexeddb-update-handoff.js');
 const f=bindingFixture(),binding=await registerIndexedVaultUpdates(f.options);
 f.change(f.old);assert.equal(f.retirements,0);assert.equal(f.button.disabled,false);
 f.change({state:'activated',postMessage(){}});assert.equal(f.retirements,1);
 assert.equal(f.button.disabled,true);assert.match(f.status.textContent,/herlaad niet/);
 f.change(f.worker);assert.equal(f.retirements,1);assert.equal(f.reloads,0);
 binding.dispose();f.change(f.old);assert.equal(f.retirements,1);
});

test('external activation during preparation retires host without sending or replacing status',async()=>{
 const {registerIndexedVaultUpdates}=await import('../js/core/indexeddb-update-handoff.js');
 let finish;const f=bindingFixture(()=>new Promise(resolve=>{finish=resolve;}));
 const binding=await registerIndexedVaultUpdates(f.options);f.change(f.old);
 f.button.dispatchEvent(new Event('click'));assert.equal(typeof finish,'function');
 f.change({state:'activated',postMessage(){}});finish(true);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.retirements,1);assert.deepEqual(f.sent,[]);assert.equal(f.reloads,0);
 assert.match(f.status.textContent,/herlaad niet/);assert.equal(f.button.disabled,true);binding.dispose();
});

function versionMessage(sw,source,version){
 const event=new Event('message');
 Object.defineProperties(event,{source:{value:source},data:{value:{type:'VERSION',version}}});
 sw.dispatchEvent(event);
}

test('verified start waits for first controller and its exact version; duplicate calls share one start',async()=>{
 const {registerIndexedVaultUpdates}=await import('../js/core/indexeddb-update-handoff.js');
 const f=bindingFixture();let starts=0;f.options.host.start=async()=>{starts++;};
 const b=await registerIndexedVaultUpdates(f.options);
 const pending=b.startVerified({timeoutMs:1000});
 assert.equal(b.startVerified({timeoutMs:1000}),pending);
 versionMessage(f.sw,f.worker,'1');assert.equal(starts,0);
 f.change(f.old);versionMessage(f.sw,f.worker,'1');assert.equal(starts,0);
 versionMessage(f.sw,f.old,'1');
 assert.equal(await pending,true);assert.equal(starts,1);
 assert.equal(await b.startVerified(),true);assert.equal(starts,1);b.dispose();
});

test('missing or wrong version fails closed; only explicit retry starts',async()=>{
 const {registerIndexedVaultUpdates}=await import('../js/core/indexeddb-update-handoff.js');
 const f=bindingFixture();let starts=0;f.options.host.start=async()=>{starts++;};
 f.change(f.old);const b=await registerIndexedVaultUpdates(f.options);
 const timed=b.startVerified({timeoutMs:15});
 versionMessage(f.sw,f.worker,'1');
 assert.equal(await timed,false);assert.equal(starts,0);assert.match(f.versionWarning.textContent,/Versiebevestiging ontbreekt/);
 const wrong=b.startVerified({timeoutMs:1000});versionMessage(f.sw,f.old,'2');
 assert.equal(await wrong,false);assert.equal(starts,0);assert.match(f.versionWarning.textContent,/andere appversie/);
 versionMessage(f.sw,f.old,'1');assert.equal(starts,0);
 assert.equal(await b.startVerified(),true);assert.equal(starts,1);b.dispose();
});

test('controller change, disposal and unavailable registration prevent startup',async()=>{
 const {registerIndexedVaultUpdates}=await import('../js/core/indexeddb-update-handoff.js');
 const f=bindingFixture();let starts=0;f.options.host.start=async()=>{starts++;};
 f.change(f.old);const b=await registerIndexedVaultUpdates(f.options);
 const pending=b.startVerified({timeoutMs:1000});
 versionMessage(f.sw,f.old,'1');f.change(f.worker);
 assert.equal(await pending,false);assert.equal(starts,0);assert.equal(f.retirements,1);
 assert.equal(await b.startVerified(),false);b.dispose();
 const g=bindingFixture();g.options.host.start=async()=>{starts++;};
 const disposed=await registerIndexedVaultUpdates(g.options),wait=disposed.startVerified({timeoutMs:1000});
 disposed.dispose();assert.equal(await wait,false);
 const missing=await registerIndexedVaultUpdates({...g.options,serviceWorker:null});
 assert.equal(await missing.startVerified(),false);
 g.sw.register=async()=>{throw Error('registration failed');};
 const failed=await registerIndexedVaultUpdates(g.options);
 assert.equal(await failed.startVerified(),false);assert.equal(starts,0);
});

test('offline entry reuses only the exact existing active controller; never registers',async()=>{
 const {registerIndexedVaultUpdates}=await import('../js/core/indexeddb-update-handoff.js');
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'navigator');
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{onLine:false}});
 const scriptURL='https://fixture.invalid/sw.js';
 try{
  for(const scenario of ['valid','missing','wrong-script','changed','wrong-active','not-active']){
   const f=bindingFixture();let starts=0,registers=0,lookups=0;
   f.options.host.start=async()=>{starts++;};
   f.sw.register=async()=>{registers++;throw Error('offline register called');};
   f.old.scriptURL=scenario==='wrong-script'?'https://fixture.invalid/other.js':scriptURL;
   f.old.state=scenario==='not-active'?'activating':'activated';
   f.change(f.old);f.registration.active=scenario==='wrong-active'?f.worker:f.old;
   f.sw.getRegistration=async()=>{
    lookups++;
    if(scenario==='changed')f.change(f.worker);
    return scenario==='missing'?undefined:f.registration;
   };
   const b=await registerIndexedVaultUpdates({...f.options,scriptURL});
   try{
    assert.equal(registers,0);assert.equal(lookups,1);
    const pending=b.startVerified({timeoutMs:1000});
    versionMessage(f.sw,f.old,'1');
    assert.equal(await pending,scenario==='valid');
    assert.equal(starts,scenario==='valid'?1:0);
   }finally{b.dispose();}
  }
 }finally{
  if(descriptor)Object.defineProperty(globalThis,'navigator',descriptor);else delete globalThis.navigator;
 }
});
