import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './h1/mix-source-fixture.js';
import {U} from './h1/fixtures.js';
import {readAuthority,readIds} from './browser-h1/mix-read.mjs';

test('F2 unknown intent rejects even a fresh ID, registered intent isolates the collision',async()=>{
 const f=await fixture(),a=f.operation(2,false);
 const initial=f.h.snapshot();
 await assert.rejects(a.reserveId(U(9000)));
 assert.equal(f.h.snapshot(),initial);
 await a.run('admission');
 const before=f.h.snapshot();
 await assert.rejects(a.reserveId(a.id,1));
 assert.equal(f.h.snapshot(),before);
 const attempt=await a.reserveId(U(9000),1);
 const reserved=f.h.snapshot(),{allocationProof}=await f.h.verify(reserved);
 assert.deepEqual(allocationProof.allocations.at(-1),[U(9000),a.id,attempt,'source-intent-revision',[null,1]]);
 await assert.rejects(a.reserveId(U(9000),2));
 assert.equal(f.h.snapshot(),reserved);
 await a.reserveId(U(9001),2);
});

test('F3 observer and read IDs exclude the full typed catalog and one another',async()=>{
 const f=await fixture(),a=f.operation(1);
 await a.run('admission');
 const capture=JSON.parse(f.h.snapshot()),proof=await f.h.verify(f.h.snapshot());
 const unique=[U(9000),U(9001)];
 assert.deepEqual(readIds(capture,proof,...unique),unique);
 const excluded=[capture.frontier[0],...capture.sessions.map(r=>r[0]),
  ...capture.events.slice(1).map(s=>JSON.parse(s)[12]),...proof.allocationProof.excludedIds];
 for(const id of excluded){
  assert.throws(()=>readIds(capture,proof,id,unique[1]),/identity collision/);
  assert.throws(()=>readIds(capture,proof,unique[0],id),/identity collision/);
 }
 assert.throws(()=>readIds(capture,proof,unique[0],unique[0]),/identity collision/);
});

function control(){
 const owner={},subject={prepare:'p',frontier:['run',3,'dispatch',4]};
 const state={live:true,current:JSON.stringify(subject),gate:false};
 const auth=readAuthority({check:async(reader,gate)=>{
  assert(reader===owner&&state.live&&gate===state.gate,'wrong binding');
 }},subject,()=>state.current);
 return {owner,subject,state,auth};
}
for(const phase of ['receive','beforeLock','consume','finish']){
 for(const fault of ['stale','revoked'])test('F3 '+fault+' read at '+phase,async()=>{
  const {owner,state,auth}=control(),ticket=await auth.issue(owner);
  for(const name of ['receive','beforeLock','consume','finish']){
   if(name==='consume')state.gate=true;
   if(name===phase){
    if(fault==='stale')state.current+='!';
    else state.live=false;
    await assert.rejects(auth[name](owner,ticket),fault==='stale'?/stale read/:/wrong binding/);
    return;
   }
   await auth[name](owner,ticket);
  }
  assert.fail('phase missing');
 });
}
test('F3 approval identity, concurrent consumption and terminal subject check',async()=>{
 const {owner,state,auth,subject}=control(),ticket=await auth.issue(owner);
 const other=control();
 await assert.rejects(auth.receive(owner,await other.auth.issue(other.owner)),/invalid approval/);
 await assert.rejects(auth.receive(owner,{...ticket}),/invalid approval/);
 await auth.receive(owner,ticket);
 await auth.beforeLock(owner,ticket);
 state.gate=true;
 const results=await Promise.allSettled([auth.consume(owner,ticket),auth.consume(owner,ticket)]);
 assert.deepEqual(results.map(r=>r.status).sort(),['fulfilled','rejected']);
 await auth.finish(owner,ticket);
 auth.verify(ticket,subject);
 assert.throws(()=>auth.verify(ticket,{...subject,prepare:'foreign'}));
 await assert.rejects(auth.finish(owner,ticket),/invalid approval/);
});
