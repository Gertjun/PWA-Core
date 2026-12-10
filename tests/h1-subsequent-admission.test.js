import test from 'node:test';
import assert from 'node:assert/strict';
import {createFirstFinalization} from '../js/core/h1/first-finalization.js';
import {createFirstRetirement} from '../js/core/h1/first-retirement.js';
import {createSubsequentAdmission} from '../js/core/h1/subsequent-admission.js';
import {snapshotDigest} from '../js/core/h1/snapshot-codec.js';
import {setup} from './h1/first-finalization-fixture.js';
import {U} from './h1/fixtures.js';
const edit=(raw,fn)=>{const a=JSON.parse(raw);fn(a);return JSON.stringify(a);};
const progress=x=>x.db.data['completion-progress'].get(x.intentId);
async function retired(n=2){
 const x=await setup(n);await createFirstFinalization(x.args()).run();
 for(let i=0;i<6*n+1;i++)await createFirstRetirement(x.args()).run(progress(x));
 return x;
}
function permanent(x){return structuredClone(['completion-witness','completion-progress','scope-anchor','vault-anchor'].map(n=>[...x.db.data[n]]));}
const quiet=x=>x.db.data.journal.size===0&&x.db.data['unresolved-index'].size===0;
async function next(x,overlap=false){
 const p=overlap?x.profiles[1]:x.profile;
 let handle=x.handle;
 if(overlap){await x.close();handle=await x.coordinator.acquire(p);}
 const vaultDbs=x.vaultDbs.slice(0,p.required.length),j=JSON.parse(x.preparedJournal);
 j[3]=U(600);j[4]=U(601);j[6]=p.scopeId;j[7]=p.profileId;j[8]=p.roleId;j[10]=j[10].slice(0,p.required.length);
 const baseline=[];
 for(const [i,d] of j[10].entries()){
  const a=vaultDbs[i].data['vault-record'].get('current'),domain=p.domains.find(x=>x.domainRef===p.required[i]);
  d[0]=domain.domainRef;d[1]=U(610+i*10);d[4]=a.revision;d[5]=a.migrationId;
  d[6]=U(611+i*10);d[7]=U(612+i*10);d[11]=await snapshotDigest({...a.snapshot,envelope:'next-synthetic-'+i});
  baseline.push([d[0],domain.vaultId,d[4],d[5],await snapshotDigest(a.snapshot)]);
 }
 const epoch=x.coordinator.inspect(handle).epoch;
 return {db:x.db,vaultDbs,profiles:x.profiles,profile:p,coordinator:x.coordinator,handle,epoch,
  preparedJournal:JSON.stringify(j),baselineRaw:JSON.stringify(baseline),
  expectedScopeAnchor:overlap?null:[...x.db.data['scope-anchor'].values()][0],firstScope:overlap,
  expectedVaultAnchors:baseline.map(b=>x.db.data['vault-anchor'].get(b[1])),authorizeFixture:async a=>a,
  close:()=>x.coordinator.close(handle)};
}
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
