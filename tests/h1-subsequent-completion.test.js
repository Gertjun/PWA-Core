import test from 'node:test';
import assert from 'node:assert/strict';
import {createSubsequentGroupWrite} from '../js/core/h1/subsequent-group-write.js';
import {createSubsequentFinalization} from '../js/core/h1/first-finalization.js';
import {createSubsequentRetirement} from '../js/core/h1/first-retirement.js';
import {createRetiredHistoryReader} from '../js/core/h1/retired-history.js';
import {retired,next,permanent,quiet} from './h1/subsequent-admission-fixture.js';
import {U} from './h1/fixtures.js';
async function terminal(x,overlap=false,seed=600){
 const a=await next(x,overlap,seed),baselines=a.vaultDbs.map(v=>structuredClone(v.data['vault-record'].get('current')));
 let retiredSnapshotRaw;
 const out=await createSubsequentGroupWrite({...a,baselines,candidates:baselines.map((b,i)=>({...b.snapshot,envelope:'next-synthetic-'+i})),
  authorizeFixture:async q=>{if(q.action==='subsequent-group-admission')retiredSnapshotRaw=q.registry;return q;}}).run();
 return {...a,retiredSnapshotRaw,terminalJournal:out.journal,mode:'fresh',intentId:out.journal?JSON.parse(out.journal)[3]:null};
}
const progress=a=>a.db.data['completion-progress'].get(a.intentId);
const finish=a=>createSubsequentFinalization(a).run();
const step=a=>createSubsequentRetirement(a).run(progress(a));
const retireAll=async a=>{for(let i=0;i<6*a.vaultDbs.length+1;i++)await step(a);};
function priorUnchanged(a){
 const prior=JSON.parse(a.retiredSnapshotRaw);
 for(const n of ['completion-witness','completion-progress'])for(const [k,v] of prior[n])assert.equal(a.db.data[n].get(k),v);
}
test('subsequent atomic finalization and retirement preserve every previous witness and progress in one/two vaults',async()=>{
 for(const n of [1,2]){
  const x=await retired(n);try{
   const a=await terminal(x),w=x.db.writes,v=x.vaultDbs.map(d=>structuredClone(d.data['vault-record']));
   const out=await finish(a);assert.equal(out.status,'finalized-retained');assert.equal(x.db.writes,w+1);priorUnchanged(a);
   assert.equal(x.db.data['completion-witness'].size,2);assert.equal(x.db.data['scope-anchor'].size,1);
   const proof=JSON.parse(x.db.data['completion-witness'].get(a.intentId));
   assert.equal(proof[10][1],x.intentId);assert(proof[12].every(d=>d[11][1]===x.intentId));
   assert.deepEqual(await createSubsequentFinalization({...a,mode:'readback'}).run(),out);
   await retireAll(a);assert(quiet(x));priorUnchanged(a);assert.equal(JSON.parse(progress(a))[6],'retired');
   assert.deepEqual(x.vaultDbs.map(d=>d.data['vault-record']),v);
   assert.equal((await createRetiredHistoryReader(a).inspect(a.intentId,out.witnessDigest)).status,'historical-retirement-verified');
  }finally{await x.close();}
 }
});
test('third full transaction advances chain again without rewriting first two retired records',async()=>{
 const x=await retired(1);try{
  const a=await terminal(x),q=await finish(a);await retireAll(a);
  const old=permanent(x),b=await terminal(x,false,700),r=await finish(b);await retireAll(b);
  assert(quiet(x));priorUnchanged(b);assert.equal(x.db.data['completion-witness'].size,3);
  assert.equal(JSON.parse(x.db.data['completion-witness'].get(b.intentId))[10][1],a.intentId);
  assert.equal((await createRetiredHistoryReader(b).inspect(a.intentId,q.witnessDigest)).intentId,a.intentId);
  assert.equal((await createRetiredHistoryReader(b).inspect(b.intentId,r.witnessDigest)).intentId,b.intentId);
  assert.equal(old[0].length,2);
 }finally{await x.close();}
});
test('overlapping scope adds its own anchor, updates only shared vault and keeps other anchor unchanged',async()=>{
 const x=await retired(),a=await terminal(x,true);
 try{
  const prior=JSON.parse(a.retiredSnapshotRaw),out=await finish(a);await retireAll(a);priorUnchanged(a);
  assert.equal(x.db.data['scope-anchor'].size,2);
  assert([...x.db.data['scope-anchor'].values()].includes(prior['scope-anchor'][0][1]));
  assert.equal(x.db.data['vault-anchor'].get(x.domains[1].vaultId),prior['vault-anchor'].find(([k])=>k===x.domains[1].vaultId)[1]);
  const w=JSON.parse(x.db.data['completion-witness'].get(a.intentId));assert.equal(w[10],null);assert.equal(w[12][0][11][1],x.intentId);
  assert.equal((await createRetiredHistoryReader(a).inspect(a.intentId,out.witnessDigest)).intentId,a.intentId);
 }finally{await a.close();}
});
test('fault in any completion store aborts subsequent finalization without changing retained registry',async()=>{
 for(const store of ['completion-witness','completion-progress','scope-anchor','vault-anchor']){
  const x=await retired();try{
   const a=await terminal(x),before=structuredClone(x.db.data),w=x.db.writes;
   x.db.rejectWrite=n=>n===store;
   await assert.rejects(finish(a));assert.deepEqual(x.db.data,before);assert.equal(x.db.writes,w);
   x.db.rejectWrite=null;await assert.rejects(finish(a));assert.deepEqual(x.db.data,before);
  }finally{await x.close();}
 }
});
test('lost finalization acknowledgement permits exact readback only, then ordered retirement',async()=>{
 const x=await retired(1);try{
  let a=await terminal(x);x.db.afterWrite=()=>x.coordinator.revoke(x.handle);
  await assert.rejects(finish(a));assert.equal(x.db.data['completion-witness'].size,2);
  x.db.afterWrite=null;await x.reopen();
  a={...a,handle:x.handle,epoch:x.coordinator.inspect(x.handle).epoch};
  const w=x.db.writes;await assert.rejects(finish(a));
  assert.equal((await createSubsequentFinalization({...a,mode:'readback'}).run()).status,'finalized-retained');assert.equal(x.db.writes,w);
  await retireAll(a);assert(quiet(x));priorUnchanged(a);
 }finally{await x.close();}
});
test('altered prior history, missing stage or stale expected anchor prevents subsequent finalization',async()=>{
 for(const fault of ['history','stage','anchor']){
  const x=await retired();try{
   const a=await terminal(x),w=x.db.writes;
   if(fault==='history')x.db.data['completion-progress'].delete(x.intentId);
   if(fault==='stage')x.vaultDbs[0].data['staged-candidate'].clear();
   if(fault==='anchor')a.expectedVaultAnchors[0]='stale';
   await assert.rejects(finish(a));assert.equal(x.db.writes,w);assert.equal(x.db.data['completion-witness'].size,1);
  }finally{await x.close();}
 }
});
test('retirement denies corrupted old history or retained absence and never releases index',async()=>{
 for(const fault of ['history','artifact']){
  const x=await retired(1);try{
   const a=await terminal(x);await finish(a);
   if(fault==='history')x.db.data['completion-witness'].delete(x.intentId);
   else x.vaultDbs[0].data.receipt.clear();
   const w=x.db.writes;await assert.rejects(step(a));assert.equal(x.db.writes,w);assert(!quiet(x));
  }finally{await x.close();}
 }
});
test('lost deletion acknowledgement and final retirement CAS fault retain history and exact indexes',async()=>{
 const x=await retired(1);try{
  let a=await terminal(x);await finish(a);await step(a);
  const v=x.vaultDbs[0];v.afterWrite=()=>x.coordinator.revoke(x.handle);
  await assert.rejects(step(a));v.afterWrite=null;await x.reopen();
  a={...a,handle:x.handle,epoch:x.coordinator.inspect(x.handle).epoch};
  assert.equal((await step(a)).status,'acknowledge-deletion');for(let i=0;i<3;i++)await step(a);
  const before=structuredClone(x.db.data);
  x.db.rejectWrite=n=>n==='unresolved-index';
  await assert.rejects(step(a));assert.deepEqual(x.db.data,before);assert(!quiet(x));priorUnchanged(a);
  x.db.rejectWrite=null;assert.equal((await step(a)).status,'retired');assert(quiet(x));priorUnchanged(a);
 }finally{await x.close();}
 }
);
