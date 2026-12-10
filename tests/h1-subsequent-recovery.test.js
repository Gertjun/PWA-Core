import test from 'node:test';
import assert from 'node:assert/strict';
import {createSubsequentGroupWrite} from '../js/core/h1/subsequent-group-write.js';
import {createSubsequentRecoveryPreview} from '../js/core/h1/recovery-preview.js';
import {retired,next,permanent} from './h1/subsequent-admission-fixture.js';
import {U} from './h1/fixtures.js';
const raw=x=>x.db.data.journal.get(U(600));
const state=raw=>{const a=JSON.parse(raw);return [a[9],a[10].map(d=>d[13])];};
const writes=x=>[x.db.writes,...x.vaultDbs.map(d=>d.writes)];
async function interrupted(x,deny){
 const a=await next(x),baselines=a.vaultDbs.map(v=>structuredClone(v.data['vault-record'].get('current')));
 let retiredSnapshotRaw;
 const writer=createSubsequentGroupWrite({...a,baselines,candidates:baselines.map((b,i)=>({...b.snapshot,envelope:'next-synthetic-'+i})),
  authorizeFixture:async q=>{if(q.action==='subsequent-group-admission')retiredSnapshotRaw=q.registry;return deny(q)?null:q;}});
 await assert.rejects(writer.run());await x.reopen();
 return {...a,retiredSnapshotRaw,handle:x.handle,epoch:x.coordinator.inspect(x.handle).epoch};
}
test('subsequent stage interruption preview and one-use journal-only confirmation preserve prior history',async()=>{
 const x=await retired(1);try{
  const a=await interrupted(x,q=>q.step==='stage-ack'),old=permanent(x),w=writes(x),approvals=[];
  const c=createSubsequentRecoveryPreview({...a,authorizeFixture:async q=>{approvals.push(q);return q;}});
  const p=await c.preview(raw(x));assert.equal(p.status,'journal-only-preview');assert.deepEqual(writes(x),w);
  const out=await c.confirm(p.token);assert.deepEqual(state(out.journal),['prepared',[1]]);
  assert.deepEqual(writes(x),[w[0]+1,w[1]]);assert.deepEqual(permanent(x),old);
  assert.equal(x.db.data['unresolved-index'].size,1);await assert.rejects(c.confirm(p.token));
  assert.deepEqual(approvals.map(q=>q.action),['inspect-recovery','confirm-recovery-journal']);
  assert(approvals.every(q=>q.retiredRegistry===a.retiredSnapshotRaw&&q.baselineRaw===a.baselineRaw));
  assert.equal((await c.preview(raw(x))).status,'journal-only-preview'); // enter committing is journal-only
 }finally{await x.close();}
});
test('partial two-vault promotion can only acknowledge first committed domain, never execute next storage step',async()=>{
 const x=await retired();try{
  const a=await interrupted(x,q=>q.step==='commit-ack'),old=permanent(x),w=writes(x),c=createSubsequentRecoveryPreview(a);
  let p=await c.preview(raw(x)),out=await c.confirm(p.token);assert.deepEqual(state(out.journal),['committing',[2,1]]);
  p=await c.preview(raw(x));out=await c.confirm(p.token);assert.deepEqual(state(out.journal),['committing',[3,1]]);
  p=await c.preview(raw(x));assert.equal(p.status,'blocked-storage-step');assert(!Object.hasOwn(p,'token'));
  assert.deepEqual(writes(x),[w[0]+2,...w.slice(1)]);assert.deepEqual(permanent(x),old);
  assert.equal(x.db.data['unresolved-index'].size,2);
 }finally{await x.close();}
});
test('aligned stage or promotion cannot infer fresh dispatch permission from absence',async()=>{
 for(const boundary of ['stage','promote']){
  const x=await retired(1);try{
   const a=await interrupted(x,q=>q.step===boundary),w=writes(x),c=createSubsequentRecoveryPreview(a);
   const p=await c.preview(raw(x));assert.equal(p.status,'blocked-storage-step');assert(!Object.hasOwn(p,'token'));
   await assert.rejects(c.confirm({}));assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('changed history, index, active bytes or receipt after preview invalidates confirmation',async()=>{
 for(const fault of ['history','index','active','receipt']){
  const x=await retired();try{
   const a=await interrupted(x,q=>q.step==='commit-ack'),c=createSubsequentRecoveryPreview(a),p=await c.preview(raw(x));
   if(fault==='history')x.db.data['completion-witness'].clear();
   if(fault==='index')x.db.data['unresolved-index'].delete(x.domains[1].vaultId);
   if(fault==='active')x.vaultDbs[0].data['vault-record'].get('current').snapshot.envelope='changed';
   if(fault==='receipt')x.vaultDbs[0].data.receipt.set(U(610),'corrupt');
   const w=writes(x);await assert.rejects(c.confirm(p.token));assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('wrong expected anchor, original baseline digest or prior history blocks preview',async()=>{
 for(const fault of ['anchor','baseline','prior']){
  const x=await retired(1);try{
   const a=await interrupted(x,q=>q.step==='stage-ack'),w=writes(x);
   if(fault==='anchor')a.expectedVaultAnchors[0]='wrong';
   if(fault==='baseline'){const b=JSON.parse(a.baselineRaw);b[0][4]='a'.repeat(64);a.baselineRaw=JSON.stringify(b);}
   if(fault==='prior'){const b=JSON.parse(a.retiredSnapshotRaw);b['completion-progress']=[];a.retiredSnapshotRaw=JSON.stringify(b);}
   await assert.rejects(createSubsequentRecoveryPreview(a).preview(raw(x)));assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('cancelled, copied, superseded or denied confirmation cannot write or retry the consumed plan',async()=>{
 const x=await retired(1);try{
  const a=await interrupted(x,q=>q.step==='stage-ack'),w=writes(x);
  const c=createSubsequentRecoveryPreview({...a,authorizeFixture:async q=>q.action==='confirm-recovery-journal'?null:q});
  let p=await c.preview(raw(x));await assert.rejects(c.confirm({...p.token}));
  const q=await c.preview(raw(x));await assert.rejects(c.confirm(p.token));await c.cancel(q.token);await assert.rejects(c.confirm(q.token));
  p=await c.preview(raw(x));await assert.rejects(c.confirm(p.token));await assert.rejects(c.confirm(p.token));
  await assert.rejects(c.preview(raw(x)));assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('lost owner or changed registry during approval prevents journal-only CAS',async()=>{
 for(const fault of ['revoke','registry']){
  const x=await retired(1);try{
   const a=await interrupted(x,q=>q.step==='stage-ack'),w=writes(x);
   const c=createSubsequentRecoveryPreview({...a,authorizeFixture:async q=>{
    if(q.action==='confirm-recovery-journal'){
     if(fault==='revoke')x.coordinator.revoke(x.handle);
     else x.db.data['completion-progress'].clear();
    }return q;
   }});
   const p=await c.preview(raw(x));await assert.rejects(c.confirm(p.token));assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('terminal subsequent journal only offers finalization, with no retirement or vault mutation',async()=>{
 const x=await retired(1);try{
  const a=await interrupted(x,q=>q.step==='complete'),old=permanent(x),c=createSubsequentRecoveryPreview(a);
  const w=writes(x),p=await c.preview(raw(x));assert.equal(p.status,'journal-only-preview');
  const out=await c.confirm(p.token);assert.deepEqual(state(out.journal),['complete',[3]]);
  const end=await c.preview(raw(x));assert.equal(end.status,'requires-finalization');assert(!Object.hasOwn(end,'token'));
  assert.deepEqual(writes(x),[w[0]+1,w[1]]);assert.deepEqual(permanent(x),old);
  assert.equal(x.db.data['unresolved-index'].size,1);assert.equal(x.vaultDbs[0].data.receipt.size,1);
 }finally{await x.close();}
});
