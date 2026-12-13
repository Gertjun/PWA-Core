import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './h1/mix-source-fixture.js';
import {U} from './h1/fixtures.js';
for(const phase of ['no-change','prepared','stage-ahead','staged'])test('MIX abandon retains original dispatch and archive '+phase,async()=>{
 const f=await fixture(),x=f.operation(0,phase!=='no-change'),base=f.db.get(U(20)),expected=['admission'];
 await x.run('admission');
 if(phase.startsWith('stag')){await x.run('stage');expected.push('stage');}
 if(phase==='staged'){await x.run('stage-ack');expected.push('stage-ack');}
 const terminal=x.current();await x.run('abandon-register');expected.push('abandon-register');
 await assert.rejects(x.run('enter-committing'));
 if(phase.startsWith('stag')){
  await assert.rejects(x.run('abandon-retire'));await assert.rejects(x.run('abandon-remove-stage'));
  await x.run('abandon-delete-intent');await assert.rejects(x.run('abandon-ack'));
  await x.run('abandon-remove-stage');await x.run('abandon-ack');
  expected.push('abandon-delete-intent','abandon-remove-stage','abandon-ack');
 }
 const r=await x.run('abandon-retire');expected.push('abandon-retire');
 const reg=f.reg(),events=JSON.parse(f.h.snapshot()).events.map(JSON.parse);
 assert.deepEqual(events.filter(e=>e[6]==='dispatch').map(e=>e[11]),expected);
 assert.deepEqual(reg['abandon-archive'],[[x.id,terminal]]);assert.deepEqual(reg['unresolved-index'],[]);
 assert.deepEqual(reg['scope-anchor'],[]);assert.deepEqual(reg['vault-anchor'],[]);
 assert.deepEqual(f.db.get(U(20)),base);assert.deepEqual(r.history.abandonOrder,[x.id]);
 assert.equal(JSON.parse(reg['abandon-progress'][0][1])[6],'retired');
});
test('MIX recovery needs independent copy, proof, unchanged marker, publication absence and original frontier',async()=>{
 const f=await fixture(),x=f.operation();await x.run('admission');
 const q=await x.plan('abandon-register');
 for(const k of ['badCopy','badProof','markerDrift','publication']){
  const old=f.control[k];f.control[k]=true;await assert.rejects(x.execute(q));f.control[k]=old;
 }
 q.payload[18][0][1]--;await assert.rejects(x.execute(q));
 assert.equal(f.reg()['abandon-witness'].length,0);
});
for(const changed of [true,false])test('MIX committing and aborted promotion prohibit cancellation without receipts, changed='+changed,async()=>{
 const f=await fixture(),x=f.operation(0,changed);await x.begin();
 await assert.rejects(x.run('abandon-register'));await x.run('promote',0,'abort');
 assert.deepEqual(f.db.get(U(20))['source-receipt'],[]);
 await assert.rejects(x.run('abandon-register'));await assert.rejects(x.run('promote'));
 const events=JSON.parse(f.h.snapshot()).events.map(JSON.parse);
 assert.equal(events.filter(e=>e[6]==='dispatch'&&e[11]==='promote').length,1);
});
test('MIX unknown metadata commit blocks cancellation, allocation and foreign work',async()=>{
 const f=await fixture(),x=f.operation(0,false);await x.begin();
 const r=await x.run('promote',0,'unknown');assert.ok(r.outstanding);
 await assert.rejects(x.run('abandon-register'));await assert.rejects(f.operation(2).run('admission'));
});
test('MIX subsequent cancellation preserves prior source cursor and rejects lost recovery before deletion',async()=>{
 const f=await fixture();await f.operation(0,false).complete();
 const previous=structuredClone(f.db.get(U(20))),anchors=structuredClone(f.reg()['vault-anchor']);
 const x=f.operation();await x.run('admission');await x.run('stage');await x.run('abandon-register');
 const q=await x.plan('abandon-delete-intent');f.control.badCopy=true;
 await assert.rejects(x.execute(q));f.control.badCopy=false;await x.execute(q);
 await x.run('abandon-remove-stage');await x.run('abandon-ack');await x.run('abandon-retire');
 assert.deepEqual(f.db.get(U(20)),previous);assert.deepEqual(f.reg()['vault-anchor'],anchors);
 assert.equal(f.reg()['abandon-archive'].length,1);
});
