import test from 'node:test';
import assert from 'node:assert/strict';
import {createFreshSourceWrite} from '../js/core/h1/source-write.js';
import {createFirstSourceFinalization} from '../js/core/h1/source-finalization.js';
import {createFirstSourceRetirement} from '../js/core/h1/source-retirement.js';
import {registryName} from '../js/core/h1/profile.js';
import {Db} from './h1/fresh-group-write-fixture.js';
import {physical} from './h1/source-vault-fixture.js';
import {U} from './h1/fixtures.js';
const stores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
async function setup(changed=true){
 const x=await physical(changed,true),registry=new Db(registryName,stores);
 const args=()=>({...x.args(),db:registry,vaultDb:x.db,completionRegistry:true,firstScope:true,firstVault:true,mode:'fresh'});
 const out=await createFreshSourceWrite(args()).run();
 const q=await (await createFirstSourceFinalization({...args(),terminalIntent:out.intent})).run();
 return {...x,registry,retireArgs:()=>({...args(),terminalIntent:out.intent,expectedWitnessDigest:q.witnessDigest})};
}
const progress=x=>x.registry.data['completion-progress'].get(U(400));
const step=async(x,patch={})=>(await createFirstSourceRetirement({...x.retireArgs(),...patch})).run(progress(x));
const permanent=x=>structuredClone([x.db.data['vault-record'],x.db.data['source-receipt'],x.db.data['source-cursor'],
 x.registry.data['completion-witness'],x.registry.data['scope-anchor'],x.registry.data['vault-anchor']]);
const indexed=x=>x.registry.data['unresolved-index'].size===1;
test('changed source ordered retirement removes only stage and generic receipt and preserves source evidence',async()=>{
 const x=await setup();try{
  const before=permanent(x),w=x.registry.writes,v=x.db.writes;
  const actions=['record-delete-intent','remove-artifact','acknowledge-deletion','record-delete-intent','remove-artifact','acknowledge-deletion','retired'];
  for(const action of actions){
   const out=await step(x);assert.equal(out.status,action);assert.deepEqual(permanent(x),before);
   assert.equal(indexed(x),action!=='retired');
  }
  assert.equal(x.registry.writes,w+5);assert.equal(x.db.writes,v+2);
  assert.equal(x.db.data.receipt.size,0);assert.equal(x.db.data['staged-candidate'].size,0);
  assert.equal(x.registry.data['source-intent'].size,0);assert.equal(JSON.parse(progress(x))[6],'retired');
  assert(JSON.parse(progress(x))[7][0][2].every(a=>a[3]==='deleted'));await assert.rejects(step(x));
 }finally{await x.close();}
});
test('no-change source retirement has empty artifact list and performs registry CAS only',async()=>{
 const x=await setup(false);try{
  const before=permanent(x),w=x.registry.writes,v=x.db.writes;
  x.db.rejectWrite=()=>true;
  assert.equal((await step(x)).status,'retired');assert.deepEqual(permanent(x),before);
  assert.equal(x.registry.writes,w+1);assert.equal(x.db.writes,v);
  assert.deepEqual(JSON.parse(progress(x))[7][0][2],[]);assert(!indexed(x));
 }finally{await x.close();}
});
test('lost owner after artifact deletion permits only exact durable deletion acknowledgement',async()=>{
 const x=await setup();try{
  await step(x);const before=permanent(x),w=x.registry.writes,v=x.db.writes;
  x.db.afterWrite=()=>x.coordinator.revoke(x.args().handle);
  await assert.rejects(step(x));assert.equal(x.db.data['staged-candidate'].size,0);assert.equal(x.registry.writes,w);
  x.db.afterWrite=null;await x.reopen();
  assert.equal((await step(x)).status,'acknowledge-deletion');assert.equal(x.db.writes,v+1);
  assert.deepEqual(permanent(x),before);assert(indexed(x));
 }finally{await x.close();}
});
test('missing retained stage, foreign receipt, changed cursor or active bytes block retirement',async()=>{
 for(const fault of ['stage','receipt','cursor','active','source']){
  const x=await setup();try{
   if(fault==='stage')x.db.data['staged-candidate'].clear();
   if(fault==='receipt')x.db.data.receipt.set(U(402),'foreign');
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
   if(fault==='source')x.db.data['source-receipt'].clear();
   const w=x.registry.writes,v=x.db.writes;
   await assert.rejects(step(x));assert.equal(x.registry.writes,w);assert.equal(x.db.writes,v);assert(indexed(x));
  }finally{await x.close();}
 }
});
test('wrong witness digest anchor index or progress order cannot authorize deletion',async()=>{
 for(const fault of ['digest','anchor','index','order']){
  const x=await setup();try{
   let patch={};
   if(fault==='digest')patch={expectedWitnessDigest:'a'.repeat(64)};
   if(fault==='anchor')x.registry.data['vault-anchor'].clear();
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   if(fault==='order'){const g=JSON.parse(progress(x));g[6]='retiring';g[7][0][2][1][3]='delete-intent';x.registry.data['completion-progress'].set(U(400),JSON.stringify(g));}
   const w=x.registry.writes,v=x.db.writes;
   await assert.rejects(step(x,patch));assert.equal(x.registry.writes,w);assert.equal(x.db.writes,v);
  }finally{await x.close();}
 }
});
test('atomic retirement CAS fault at each write retains source intent and index',async()=>{
 for(const store of ['completion-progress','source-intent','unresolved-index']){
  const x=await setup(false);try{
   const before=structuredClone(x.registry.data),w=x.registry.writes;
   x.registry.rejectWrite=n=>n===store;
   await assert.rejects(step(x));assert.deepEqual(x.registry.data,before);assert.equal(x.registry.writes,w);
   x.registry.rejectWrite=null;assert.equal((await step(x)).status,'retired');assert(!indexed(x));
  }finally{await x.close();}
 }
});
test('delete fault or denial leaves exact durable intent and does not advance progress',async()=>{
 for(const fault of ['delete','deny']){
  const x=await setup();try{
   await step(x);const g=progress(x),v=x.db.writes,w=x.registry.writes;
   if(fault==='delete')x.db.rejectWrite=n=>n==='staged-candidate';
   await assert.rejects(step(x,fault==='deny'?{authorizeFixture:async()=>null}:{}));
   assert.equal(progress(x),g);assert.equal(x.db.writes,v);assert.equal(x.registry.writes,w);assert(indexed(x));
   x.db.rejectWrite=null;assert.equal((await step(x)).status,'remove-artifact');
  }finally{await x.close();}
 }
});
test('approval race and consumed facade block stale retirement actions',async()=>{
 const x=await setup();try{
  const c=await createFirstSourceRetirement({...x.retireArgs(),authorizeFixture:async q=>{x.db.data['source-cursor'].clear();return q;}});
  const g=progress(x),w=x.registry.writes,v=x.db.writes;
  await assert.rejects(c.run(g));await assert.rejects(c.run(g));
  assert.equal(x.registry.writes,w);assert.equal(x.db.writes,v);assert(indexed(x));
 }finally{await x.close();}
});
