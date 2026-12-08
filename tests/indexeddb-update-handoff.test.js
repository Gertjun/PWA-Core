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
