import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createFreshSourceWrite} from '../js/core/h1/source-write.js';
import {createFirstSourceFinalization} from '../js/core/h1/source-finalization.js';
import {projectFirstSourceCompletion} from '../js/core/h1/source-completion-witness.js';
import {registryName} from '../js/core/h1/profile.js';
import {Db} from './h1/fresh-group-write-fixture.js';
import {physical} from './h1/source-vault-fixture.js';
import {U} from './h1/fixtures.js';
const stores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const hash=raw=>createHash('sha256').update(raw,'utf8').digest('hex');
const revs={newScopeRevision:U(800),newVaultRevision:U(801),progressRevision:U(802)};
const meta=['completion-witness','completion-progress','scope-anchor','vault-anchor'];
async function terminal(changed=true){
 const x=await physical(changed,true),registry=new Db(registryName,stores);
 const args=()=>({...x.args(),db:registry,vaultDb:x.db,completionRegistry:true,firstScope:true,firstVault:true,mode:'fresh'});
 const out=await createFreshSourceWrite(args()).run();
 return {...x,registry,terminalIntent:out.intent,finalArgs:()=>({...args(),terminalIntent:out.intent})};
}
const finish=async x=>(await createFirstSourceFinalization(x.finalArgs())).run();
const project=async(x,patch={})=>projectFirstSourceCompletion({...x.finalArgs(),observedRaw:JSON.stringify(x.committed),...revs,...patch});
test('source completion projection binds exact terminal source receipt cursor and changed artifacts',async()=>{
 for(const changed of [true,false]){
  const x=await terminal(changed);try{
   const q=await project(x),w=JSON.parse(q.witness),g=JSON.parse(q.progress),d=w[12][0],j=JSON.parse(x.terminalIntent);
   assert.equal(q.witnessDigest,hash(q.witness));assert.equal(w[7],'source-import');assert.equal(w[9],hash(x.terminalIntent));
   assert.deepEqual(d.slice(0,7),[j[9],j[10],j[5],j[19],j[23],null,j[24]]);
   assert.deepEqual(d.slice(7,11),[changed?hash(x.committed.stage):null,changed?hash(x.committed.receipt):null,
    hash(x.committed.sourceReceipt),hash(x.committed.cursor)]);
   assert.deepEqual(g[7][0][2],changed?[['stage',j[5],d[7],'retained'],['receipt',j[5],d[8],'retained']]:[]);
   assert.equal(w[10],null);assert.equal(d[11],null);assert.equal(w[11],U(800));assert.equal(d[12],U(801));
   assert.equal(JSON.parse(q.scopeAnchor)[8],q.witnessDigest);assert.equal(JSON.parse(q.vaultAnchor)[6],q.witnessDigest);
   assert.equal(x.registry.data['completion-witness'].size,0);
  }finally{await x.close();}
 }
});
test('source witness refuses missing or mixed actual artifacts, uncertain genesis or aliased revisions',async()=>{
 const x=await terminal();try{
  for(const field of ['stage','receipt','sourceReceipt','cursor'])await assert.rejects(project(x,{observedRaw:JSON.stringify({...x.committed,[field]:null})}));
  for(const patch of [{firstScope:false},{firstVault:false},{positiveInitialCursorAbsence:false},{priorCursorRaw:'foreign'},
   {terminalIntent:x.preparedIntent},{newScopeRevision:U(402)},{newVaultRevision:U(800)}])await assert.rejects(project(x,patch));
  const o={...x.committed,activeSnapshot:{...x.committed.activeSnapshot,envelope:'wrong'}};
  await assert.rejects(project(x,{observedRaw:JSON.stringify(o)}));
 }finally{await x.close();}
});
test('atomic first source finalization retains exact intent index and physical source receipts for both outcomes',async()=>{
 for(const changed of [true,false]){
  const x=await terminal(changed);try{
   const before=structuredClone(x.db.data),old=structuredClone(x.registry.data),w=x.registry.writes;
   const q=await finish(x);assert.equal(q.status,'finalized-retained');assert.equal(x.registry.writes,w+1);
   assert.deepEqual(x.db.data,before);assert.deepEqual(x.registry.data['source-intent'],old['source-intent']);
   assert.deepEqual(x.registry.data['unresolved-index'],old['unresolved-index']);
   assert(meta.every(n=>x.registry.data[n].size===1));
   const readback=await (await createFirstSourceFinalization({...x.finalArgs(),mode:'readback'})).run();
   assert.deepEqual(readback,q);assert.equal(x.registry.writes,w+1);
   await assert.rejects(finish(x));
  }finally{await x.close();}
 }
});
test('fault in any completion store atomically preserves exact pre-finalization registry',async()=>{
 for(const n of meta){
  const x=await terminal();try{
   const old=structuredClone(x.registry.data),w=x.registry.writes;
   x.registry.rejectWrite=k=>k===n;await assert.rejects(finish(x));assert.deepEqual(x.registry.data,old);assert.equal(x.registry.writes,w);
   x.registry.rejectWrite=null;await assert.rejects(finish(x));assert.equal(x.registry.writes,w);
  }finally{await x.close();}
 }
});
test('lost finalization acknowledgement permits exact readback under fresh owner but not a second witness',async()=>{
 const x=await terminal(false);try{
  x.registry.afterWrite=()=>x.coordinator.revoke(x.args().handle);
  await assert.rejects(finish(x));assert.equal(x.registry.data['completion-witness'].size,1);
  const w=x.registry.writes;x.registry.afterWrite=null;await x.reopen();
  await assert.rejects(finish(x));const q=await (await createFirstSourceFinalization({...x.finalArgs(),mode:'readback'})).run();
  assert.equal(q.status,'finalized-retained');assert.equal(x.registry.writes,w);
  assert.equal(x.registry.data['unresolved-index'].size,1);
 }finally{await x.close();}
});
test('wrong index foreign history or damaged source receipt/cursor blocks finalization',async()=>{
 for(const fault of ['index','history','receipt','cursor']){
  const x=await terminal();try{
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   if(fault==='history')x.registry.data['completion-witness'].set(U(999),'foreign');
   if(fault==='receipt')x.db.data['source-receipt'].clear();
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   const w=x.registry.writes;await assert.rejects(finish(x));assert.equal(x.registry.writes,w);
  }finally{await x.close();}
 }
});
test('explicit denial or registry/physical change during approval prevents finalization',async()=>{
 for(const fault of ['deny','registry','physical']){
  const x=await terminal(false);try{
   const w=x.registry.writes,a=x.finalArgs();
   a.authorizeFixture=async q=>{
    if(fault==='deny')return null;
    if(fault==='registry')x.registry.data['unresolved-index'].clear();
    if(fault==='physical')x.db.data['source-receipt'].clear();
    return q;
   };
   await assert.rejects((await createFirstSourceFinalization(a)).run());assert.equal(x.registry.writes,w);
   assert.equal(x.registry.data['completion-witness'].size,0);
  }finally{await x.close();}
 }
});
test('mixed persisted completion or unproved eight-store genesis blocks readback/admission',async()=>{
 const x=await terminal(false);try{
  await finish(x);const w=x.registry.writes;x.registry.data['completion-progress'].clear();
  await assert.rejects((await createFirstSourceFinalization({...x.finalArgs(),mode:'readback'})).run());assert.equal(x.registry.writes,w);
 }finally{await x.close();}
 const y=await physical(false,true);try{
  const registry=new Db(registryName,stores);
  await assert.rejects(createFreshSourceWrite({...y.args(),db:registry,vaultDb:y.db,completionRegistry:true,firstScope:false,firstVault:true}).run());
  assert.equal(registry.writes,0);assert.equal(y.db.writes,0);
 }finally{await y.close();}
});
