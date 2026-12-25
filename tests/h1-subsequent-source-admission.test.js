import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createFreshSourceWrite} from '../js/core/h1/source-write.js';
import {createFirstSourceFinalization} from '../js/core/h1/source-finalization.js';
import {createFirstSourceRetirement} from '../js/core/h1/source-retirement.js';
import {createSubsequentSourceAdmission} from '../js/core/h1/subsequent-source-admission.js';
import {snapshotDigest} from '../js/core/h1/snapshot-codec.js';
import {registryName} from '../js/core/h1/profile.js';
import {Db} from './h1/fresh-group-write-fixture.js';
import {physical} from './h1/source-vault-fixture.js';
import {U} from './h1/fixtures.js';
const stores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
async function retired(changed=true){
 const x=await physical(changed,true),registry=new Db(registryName,stores);
 const args=()=>({...x.args(),db:registry,vaultDb:x.db,completionRegistry:true,firstScope:true,firstVault:true,mode:'fresh'});
 const out=await createFreshSourceWrite(args()).run();
 const q=await (await createFirstSourceFinalization({...args(),terminalIntent:out.intent})).run();
 for(let i=0;i<(changed?7:1);i++)await (await createFirstSourceRetirement({...args(),terminalIntent:out.intent,expectedWitnessDigest:q.witnessDigest})).run(registry.data['completion-progress'].get(U(400)));
 return {...x,registry,args,digest:q.witnessDigest};
}
async function next(x,changed=true){
 const a=x.args(),j=JSON.parse(a.preparedIntent),baseline=structuredClone(x.db.data['vault-record'].get('current'));
 const priorCursorRaw=[...x.db.data['source-cursor'].values()][0],candidate=changed?{...baseline.snapshot,envelope:'next-source-synthetic'}:baseline.snapshot;
 j[3]=U(600);j[4]=U(601);j[5]=U(602);j[15]='c'.repeat(40);j[17]=hash(priorCursorRaw);j[18]=U(603);
 j[19]=baseline.revision;j[21]=await snapshotDigest(baseline.snapshot);j[22]=changed?U(604):null;j[23]=changed?U(605):j[19];
 j[24]=await snapshotDigest(candidate);j[25]=changed?'changed':'no-change';
 return {...a,preparedIntent:JSON.stringify(j),expectedBinding:j.slice(6,17),baseline,candidate,priorCursorRaw,
  positiveInitialCursorAbsence:false,expectedScopeAnchor:[...x.registry.data['scope-anchor'].values()][0],
  expectedVaultAnchor:x.registry.data['vault-anchor'].get(j[10])};
}
const run=async a=>(await createSubsequentSourceAdmission(a)).run();
const permanent=x=>structuredClone([x.db.data,x.registry.data['completion-witness'],x.registry.data['completion-progress'],x.registry.data['scope-anchor'],x.registry.data['vault-anchor']]);
test('subsequent source admission after actual changed or no-change retirement preserves every prior source artifact',async()=>{
 for(const old of [true,false])for(const changed of [true,false]){
  const x=await retired(old);try{
   const a=await next(x,changed),before=permanent(x),w=x.registry.writes,v=x.db.writes;
   const q=await run(a);assert.equal(q.status,'subsequent-source-prepared');assert.equal(q.intent,a.preparedIntent);
   assert.equal(x.registry.data['source-intent'].get(U(600)),a.preparedIntent);assert.equal(x.registry.data['unresolved-index'].size,1);
   assert.deepEqual(permanent(x),before);assert.equal(x.registry.writes,w+1);assert.equal(x.db.writes,v);
   await assert.rejects(run(a));assert.equal(x.registry.writes,w+1);
  }finally{await x.close();}
 }
});
test('retained source receipts must be complete exact and digest-bound to historical witnesses',async()=>{
 for(const fault of ['missing','extra','corrupt','wrong-key']){
  const x=await retired();try{
   const a=await next(x),db=x.db.data['source-receipt'],raw=db.get(U(402));
   if(fault==='missing')db.clear();
   if(fault==='extra')db.set(U(999),raw);
   if(fault==='corrupt')db.set(U(402),raw.replace('b'.repeat(40),'a'.repeat(40)));
   if(fault==='wrong-key'){db.clear();db.set(U(999),raw);}
   const w=x.registry.writes,v=x.db.writes;await assert.rejects(run(a));assert.equal(x.registry.writes,w);assert.equal(x.db.writes,v);
  }finally{await x.close();}
 }
});
test('wrong prior scope vault cursor or baseline rejects subsequent source admission',async()=>{
 for(const fault of ['scope','vault','cursor','active','history']){
  const x=await retired();try{
   const a=await next(x);
   if(fault==='scope')a.expectedScopeAnchor='wrong';
   if(fault==='vault')a.expectedVaultAnchor='wrong';
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
   if(fault==='history')x.registry.data['completion-progress'].clear();
   const w=x.registry.writes;await assert.rejects(run(a));assert.equal(x.registry.writes,w);
  }finally{await x.close();}
 }
});
test('same binding and descriptor required even with internally consistent new source plan',async()=>{
 for(const index of [11,12,13,14,16]){
  const x=await retired(false);try{
   const a=await next(x,false),j=JSON.parse(a.preparedIntent);j[index]=U(999);
   a.preparedIntent=JSON.stringify(j);a.expectedBinding=j.slice(6,17);
   const w=x.registry.writes;await assert.rejects(run(a));assert.equal(x.registry.writes,w);
  }finally{await x.close();}
 }
});
test('source admission denies historical identity reuse and unresolved physical reservation',async()=>{
 for(const fault of ['id','index']){
  const x=await retired();try{
   const a=await next(x),j=JSON.parse(a.preparedIntent);
   if(fault==='id'){j[3]=U(400);a.preparedIntent=JSON.stringify(j);}
   else x.registry.data['unresolved-index'].set(j[10],'foreign');
   const w=x.registry.writes;await assert.rejects(run(a));assert.equal(x.registry.writes,w);
  }finally{await x.close();}
 }
});
test('subsequent source admission atomic add faults preserve prior retired inventory',async()=>{
 for(const store of ['source-intent','unresolved-index']){
  const x=await retired(false);try{
   const a=await next(x),before=structuredClone(x.registry.data),w=x.registry.writes;
   x.registry.rejectWrite=n=>n===store;
   await assert.rejects(run(a));assert.deepEqual(x.registry.data,before);assert.equal(x.registry.writes,w);
   x.registry.rejectWrite=null;await assert.rejects(run(a));assert.equal(x.registry.writes,w);
  }finally{await x.close();}
 }
});
test('subsequent source admission denies permission race or revoked owner',async()=>{
 for(const fault of ['deny','registry','receipt','revoke']){
  const x=await retired();try{
   const a=await next(x);a.authorizeFixture=async q=>{
    assert.equal(q.action,'subsequent-source-admission');
    if(fault==='deny')return null;
    if(fault==='registry')x.registry.data['completion-progress'].clear();
    if(fault==='receipt')x.db.data['source-receipt'].clear();
    if(fault==='revoke')x.coordinator.revoke(x.args().handle);
    return q;
   };
   const w=x.registry.writes,v=x.db.writes;await assert.rejects(run(a));assert.equal(x.registry.writes,w);assert.equal(x.db.writes,v);
  }finally{await x.close();}
 }
});
test('current physical head can follow prior source through intervening group-write metadata; old cursor still required',async()=>{
 const x=await retired();try{
  // Seed explicitly synthetic successor metadata and matching synthetic
  // active snapshot. NOT an executed group-write physical transaction.
  const db=x.registry.data,old=JSON.parse(db['completion-witness'].get(U(400))),d=old[12][0],p=x.args().profile;
  const active=x.db.data['vault-record'].get('current');active.revision=U(900);active.snapshot.envelope='intervening-group-synthetic';
  const next=U(901),row=[d[0],d[1],U(902),d[4],U(900),null,await snapshotDigest(active.snapshot),'a'.repeat(64),'b'.repeat(64),null,null,[d[12],U(400),x.digest],U(903)];
  const raw=tuple('h1-completion-witness',p.scopeId,p.profileId,p.roleId,next,'group-write',U(904),'c'.repeat(64),[old[11],U(400),x.digest],U(905),[row]),digest=hash(raw);
  db['completion-witness'].set(next,raw);db['completion-progress'].set(next,tuple('h1-completion-progress',next,U(906),digest,'retired',[[d[1],row[2],[['stage',row[2],row[7],'deleted'],['receipt',row[2],row[8],'deleted']]]]));
  db['scope-anchor'].clear();db['scope-anchor'].set([p.scopeId,p.profileId,p.roleId],tuple('h1-scope-anchor',p.scopeId,p.profileId,p.roleId,U(905),next,digest));
  db['vault-anchor'].set(d[1],tuple('h1-vault-anchor',d[1],U(903),next,digest));
  const a=await nextPlan(x),before=permanent(x);
  assert.equal((await run(a)).status,'subsequent-source-prepared');assert.deepEqual(permanent(x),before);
 }finally{await x.close();}
});
const nextPlan=next;
