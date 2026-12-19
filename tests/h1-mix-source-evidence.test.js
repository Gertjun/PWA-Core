import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,options} from './h1/mix-source-fixture.js';
import {U} from './h1/fixtures.js';
import {verifyMixTransitionEvidence} from '../js/core/h1/mix-transition-evidence.js';

for(const changed of [true,false])test('MIX original source through retirement, changed='+changed,async()=>{
 const f=await fixture(),x=f.operation(0,changed),before=f.db.get(U(20)),r=await x.complete();
 const inv=f.db.get(U(20)),reg=f.reg(),w=JSON.parse(reg['completion-witness'][0][1]),d=w[12][0];
 assert.equal(w[7],'source-import');assert.equal(w[6],x.id);assert.equal(d[3]!==d[4],changed);
 assert.equal(inv['source-receipt'].length,1);assert.equal(inv['source-cursor'].length,1);
 assert.deepEqual(inv['staged-candidate'],[]);assert.deepEqual(inv.receipt,[]);
 assert.equal(inv['vault-record'][0][1].revision,d[4]);
 if(!changed)assert.deepEqual(inv['vault-record'],before['vault-record']);
 assert.equal(JSON.parse(reg['completion-progress'][0][1])[6],'retired');
 assert.deepEqual(reg['source-intent'],[]);assert.deepEqual(reg['unresolved-index'],[]);
 assert.deepEqual(r.history.completionOrder,[x.id]);
 const bytes=f.h.snapshot(),steps=JSON.parse(bytes).events.map(JSON.parse).filter(e=>e[6]==='dispatch');
 assert.deepEqual(steps.find(e=>e[11]==='promote')[13][2].map(d=>d[0]),
  changed?['source-receipt','source-cursor','vault-record','receipt']:['source-receipt','source-cursor']);
 assert.equal(steps.some(e=>e[11]==='stage'),changed);
 await assert.rejects(verifyMixTransitionEvidence(bytes,bytes,f.h.prefix(),{...options,mixedHistory:false}));
});
test('MIX rejects missing stage, premature source ACK, partial receipt and wrong cursor',async()=>{
 const f=await fixture(),x=f.operation();await x.run('admission');
 await assert.rejects(x.run('stage-ack'));await assert.rejects(x.run('enter-committing'));
 await x.run('stage');await x.run('stage-ack');await x.run('enter-committing');
 await assert.rejects(x.run('source-ack'));
 for(const change of [q=>q.delta.pop(),q=>q.delta[1][1].reverse(),q=>q.delta[0][3]='foreign']){
  const q=await x.plan('promote');change(q);await assert.rejects(x.execute(q));
 }
 await x.run('promote');await assert.rejects(x.run('finalize'));await x.run('source-ack');
 await x.run('finalize');await assert.rejects(x.run('retire'));
 await assert.rejects(x.run('remove-artifact'));await x.run('record-delete-intent');
 await assert.rejects(x.run('acknowledge-deletion'));
});
test('MIX no-change rejects staging, copied preview and altered readback after dispatch',async()=>{
 const f=await fixture(),x=f.operation(0,false);
 f.control.previewDrift=true;const q=await x.plan('admission');await assert.rejects(x.execute(q));
 f.control.previewDrift=false;await x.execute(q);
 await assert.rejects(x.run('stage'));await x.run('enter-committing');
 const promotion=await x.plan('promote');
 await assert.rejects(x.execute(promotion,'complete',a=>[a[0],promotion.payload[4],a[2]]));
 const r=await f.h.verify(f.h.snapshot());assert.equal(r.status,'mix-transition-outstanding');
 await assert.rejects(x.run('source-ack'));
});
test('MIX denied admission leaves all allocated revisions excluded and cannot dispatch',async()=>{
 const f=await fixture(),x=f.operation(),q=await x.plan('admission');
 const r=await x.execute(q,'not-dispatched');
 assert.equal(r.history.liveCount,0);assert.equal(r.allocationProof.allocations.length,6);
 await assert.rejects(x.execute(q));assert.equal(f.reg()['unresolved-index'].length,0);
});
