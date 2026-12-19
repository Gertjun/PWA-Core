import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,options} from './h1/mix-source-fixture.js';
import {U} from './h1/fixtures.js';
import {verifyMixTransitionEvidence} from '../js/core/h1/mix-transition-evidence.js';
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

// Supply matching bytes as both inputs to exercise semantic replay beyond
// the private host's initial byte-for-byte comparison.
async function rejectAlteration(h,change){
 const c=JSON.parse(h.snapshot());
 change(c);
 const bytes=JSON.stringify(c);
 await assert.rejects(verifyMixTransitionEvidence(bytes,bytes,h.prefix(),options));
}
for(const staged of [false,true])test('MIX original recovery reads through retirement, staged='+staged,async()=>{
 const f=await fixture(),x=f.operation(0,staged);
 await x.run('admission');
 if(staged){await x.run('stage');await x.run('stage-ack');}
 await x.run('abandon-register');
 if(staged){
  await x.run('abandon-delete-intent');
  const q=await x.plan('abandon-remove-stage'),before=f.h.snapshot();
  f.control.badProof=true;
  await assert.rejects(x.execute(q));
  assert.equal(f.h.snapshot(),before);
  f.control.badProof=false;
  await x.execute(q);await x.run('abandon-ack');
 }
 await x.run('abandon-retire');
 const bytes=f.h.snapshot(),c=JSON.parse(bytes),objects=new Map(c.objects);
 assert.equal((await f.h.verify(bytes)).status,'mix-transition-evidence-verified');
 const evidence=c.checks.filter(row=>row[3].length);
 assert.equal(evidence.length,staged?15:6);
 for(const [,marker,absence,reads] of evidence){
  assert.equal(reads.length,2);
  for(const [index,r] of reads.entries()){
   assert.equal(r[0],index);assert.equal(r[1],x.id);
   assert.equal(JSON.parse(objects.get(r[10]))[2],r[2]);
   assert.deepEqual(r.slice(11),['synthetic-proof-'+x.id,true,marker,absence]);
  }
 }
 for(const change of [
  rows=>rows.pop(),rows=>rows.reverse(),rows=>rows.at(-1)[3].reverse(),
  rows=>rows.at(-1)[3].pop(),rows=>rows.at(-1)[3][1]=rows.at(-2)[3][1],
  ...[1,2,3,4,5,6,7,8,9,10,11,12,13,14].map(i=>rows=>rows.at(-1)[3][1][i]=null)
 ])await rejectAlteration(f.h,c=>change(c.checks));
});
test('MIX unused third session excludes first no-change intent before reservation',async()=>{
 const f=await fixture(U(1000)),x=f.operation(0,false),before=f.h.snapshot();
 assert.equal(x.id,U(1000));await assert.rejects(x.complete());
 assert.equal(f.h.snapshot(),before);
 assert.equal(JSON.parse(before).sessions[2][0],x.id);
});
test('MIX binding rejects duplicate, run, static, genesis and late identities',async()=>{
 for(const id of [800,700,400,100,101])await assert.rejects(fixture(U(id)));
 const f=await fixture(),x=f.operation(0,false);
 await x.plan('admission');
 assert.throws(()=>f.h.bindOwner(f.profiles[2],x.id));
});
test('MIX disjoint unused owner retained and independently checked against attempts and retired IDs',async()=>{
 const f=await fixture(),x=f.operation(0,false),r=await x.complete();
 assert.deepEqual(r.history.completionOrder,[x.id]);
 const c=JSON.parse(f.h.snapshot()),p=JSON.parse(f.h.prefix());
 assert.deepEqual(c.sessions,p.sessions);assert.equal(c.sessions[2][0],U(802));
 await rejectAlteration(f.h,c=>c.sessions.pop());
 const allocations=c.events.map(JSON.parse).filter(e=>e[6]==='allocate');
 for(const id of [x.id,allocations.at(-1)[13][0].at(-1)[0],allocations[0][12],U(800),U(700),U(400),U(100)]){
  c.sessions[2][0]=p.sessions[2][0]=id;
  const bytes=JSON.stringify(c);
  await assert.rejects(verifyMixTransitionEvidence(bytes,bytes,JSON.stringify(p),options));
 }
});
