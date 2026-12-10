import test from 'node:test';
import assert from 'node:assert/strict';
import {createSubsequentAdmission} from '../js/core/h1/subsequent-admission.js';
import {snapshotDigest} from '../js/core/h1/snapshot-codec.js';
import {U} from './h1/fixtures.js';
import {progress,retired,permanent,quiet,next} from './h1/subsequent-admission-fixture.js';
const edit=(raw,fn)=>{const a=JSON.parse(raw);fn(a);return JSON.stringify(a);};
test('subsequent one/two-vault admission atomically adds exact new intent and indexes while retaining history and active bytes',async()=>{
 for(const n of [1,2]){
  const x=await retired(n);try{
   const a=await next(x),old=permanent(x),w=x.db.writes,v=x.vaultDbs.map(d=>d.writes);
   const c=createSubsequentAdmission(a),out=await c.run();
   assert.equal(out.status,'subsequent-prepared');assert.equal(out.intentId,U(600));assert.equal(out.journal,a.preparedJournal);
   assert.equal(x.db.writes,w+1);assert.deepEqual(permanent(x),old);assert.deepEqual(x.vaultDbs.map(d=>d.writes),v);
   assert.equal(x.db.data.journal.get(U(600)),a.preparedJournal);assert.equal(x.db.data['unresolved-index'].size,n);
   for(const [i,d] of x.domains.entries()){
    const raw=JSON.parse(x.db.data['unresolved-index'].get(d.vaultId));
    assert.deepEqual(raw.slice(3),[d.vaultId,U(600),'group',a.profile.scopeId,a.profile.profileId,a.profile.roleId,a.profile.required[i]]);
   }
   await assert.rejects(c.run());
  }finally{await x.close();}
 }
});
test('new overlapping scope may use exact existing physical head with explicit first-scope proof',async()=>{
 const x=await retired(),a=await next(x,true);
 try{
  const old=permanent(x),out=await createSubsequentAdmission(a).run();
  assert.equal(out.status,'subsequent-prepared');assert.deepEqual(permanent(x),old);
  assert.equal(x.db.data['unresolved-index'].size,1);
  const row=JSON.parse(x.db.data['unresolved-index'].get(x.domains[0].vaultId));
  assert.equal(row[6],a.profile.scopeId);assert.equal(row[9],a.profile.required[0]);
 }finally{await a.close();}
});
test('historical intent, operation or committed revision cannot be recycled for next admission',async()=>{
 for(const fault of ['intent','operation','revision']){
  const x=await retired(1);try{
   const a=await next(x),w=x.db.writes,old=JSON.parse(x.terminalJournal);
   a.preparedJournal=edit(a.preparedJournal,j=>{
    if(fault==='intent')j[3]=old[3];
    if(fault==='operation')j[10][0][1]=old[10][0][1];
    if(fault==='revision')j[10][0][7]=old[10][0][4];
   });
   await assert.rejects(createSubsequentAdmission(a).run());assert(quiet(x));assert.equal(x.db.writes,w);
  }finally{await x.close();}
 }
});
test('changed active bytes even with matching supplied baseline, or unretired artifact, denies admission',async()=>{
 for(const fault of ['digest','artifact','revision']){
  const x=await retired(1);try{
   const a=await next(x),v=x.vaultDbs[0],w=x.db.writes;
   if(fault==='digest'){
    const active=v.data['vault-record'].get('current');active.snapshot.envelope='changed-without-witness';
    const b=JSON.parse(a.baselineRaw);b[0][4]=await snapshotDigest(active.snapshot);a.baselineRaw=JSON.stringify(b);
   }
   if(fault==='artifact')v.data.receipt.set('unexpected','foreign');
   if(fault==='revision')v.data['vault-record'].get('current').revision=U(999);
   await assert.rejects(createSubsequentAdmission(a).run());assert(quiet(x));assert.equal(x.db.writes,w);
  }finally{await x.close();}
 }
});
test('missing or altered history, stale anchor, unknown unresolved intent or inconsistent progress denies admission',async()=>{
 for(const fault of ['witness','anchor','expected','index','progress']){
  const x=await retired();try{
   const a=await next(x),w=x.db.writes;
   if(fault==='witness')x.db.data['completion-witness'].clear();
   if(fault==='anchor')x.db.data['vault-anchor'].delete(x.domains[1].vaultId);
   if(fault==='expected')a.expectedVaultAnchors[0]='stale';
   if(fault==='index')x.db.data['unresolved-index'].set(x.domains[0].vaultId,'foreign');
   if(fault==='progress')x.db.data['completion-progress'].set(x.intentId,edit(progress(x),p=>p[6]='retiring'));
   await assert.rejects(createSubsequentAdmission(a).run());assert.equal(x.db.writes,w);assert.equal(x.db.data.journal.size,0);
  }finally{await x.close();}
 }
});
test('denial or registry/physical change during approval prevents write',async()=>{
 for(const fault of ['deny','registry','physical']){
  const x=await retired();try{
   const a=await next(x),w=x.db.writes;
   a.authorizeFixture=async q=>{
    if(fault==='deny')return {...q};
    if(fault==='registry')x.db.data['completion-progress'].clear();
    if(fault==='physical')x.vaultDbs[0].data['vault-record'].get('current').snapshot.envelope='changed';
    return q;
   };
   await assert.rejects(createSubsequentAdmission(a).run());assert(quiet(x));assert.equal(x.db.writes,w);
  }finally{await x.close();}
 }
});
test('registry fault rolls back whole admission; no automatic retry or history changes',async()=>{
 for(const store of ['journal','unresolved-index']){
  const x=await retired();try{
   const a=await next(x),old=permanent(x),w=x.db.writes;
   x.db.rejectWrite=n=>n===store;
   await assert.rejects(createSubsequentAdmission(a).run());assert(quiet(x));assert.equal(x.db.writes,w);assert.deepEqual(permanent(x),old);
   x.db.rejectWrite=null;
   await assert.rejects(createSubsequentAdmission(a).run());assert(quiet(x));assert.equal(x.db.writes,w);
  }finally{await x.close();}
 }
});
test('lost owner after admission commit cannot acknowledge or repeat, exact durable intent remains',async()=>{
 const x=await retired();try{
  const a=await next(x),old=permanent(x),w=x.db.writes;
  x.db.afterWrite=()=>x.coordinator.revoke(x.handle);
  await assert.rejects(createSubsequentAdmission(a).run());
  assert.equal(x.db.writes,w+1);assert.equal(x.db.data.journal.get(U(600)),a.preparedJournal);
  assert.equal(x.db.data['unresolved-index'].size,2);assert.deepEqual(permanent(x),old);
  x.db.afterWrite=null;await x.reopen();
  await assert.rejects(createSubsequentAdmission({...a,handle:x.handle,epoch:x.coordinator.inspect(x.handle).epoch}).run());
  assert.equal(x.db.writes,w+1);
 }finally{await x.close();}
});
