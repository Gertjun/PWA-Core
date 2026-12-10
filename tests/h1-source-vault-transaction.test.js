import test from 'node:test';
import assert from 'node:assert/strict';
import {createSourceVaultTransaction} from '../js/core/h1/source-vault-transaction.js';
import {createSourceIntentInspector} from '../js/core/h1/source-intent-inspector.js';
import {createOwnerCoordinator} from '../js/core/h1/owner.js';
import {physicalVaultName} from '../js/core/h1/profile.js';
import {Db} from './h1/fresh-group-write-fixture.js';
import {Locks} from './h1/vault-transaction-fixture.js';
import {setup} from './h1/source-intent-fixture.js';
import {U} from './h1/fixtures.js';
const stores=['receipt','source-cursor','source-receipt','staged-candidate','vault-record'];
async function physical(changed=true,initial=false){
 const f=await setup(changed,initial),j=JSON.parse(f.preparedIntent),key=[j[11],j[14]],
  baseline={version:1,revision:f.pre.activeRevision,state:'active',snapshot:f.pre.activeSnapshot,migrationId:f.pre.migrationId,sourceKind:'fresh'};
 const db=new Db(physicalVaultName(j[10]),stores,{'vault-record':[['current',baseline]],'source-cursor':initial?[]:[[key,f.pre.cursor]]});
 const coordinator=createOwnerCoordinator(new Locks());let handle=await coordinator.acquire(f.args.profile);
 const approvals=[];
 const args=()=>({...f.args,db,coordinator,handle,epoch:coordinator.inspect(handle).epoch,baseline,candidate:f.committed.activeSnapshot,
  authorizeFixture:async q=>{approvals.push(q);return q;}});
 return {...f,db,key,baseline,approvals,args,coordinator,get handle(){return handle;},
  async reopen(){await coordinator.close(handle);handle=await coordinator.acquire(f.args.profile);},close:()=>coordinator.close(handle)};
}
test('changed source stages then atomically commits active generic source receipt and cursor',async()=>{
 for(const initial of [true,false]){
  const x=await physical(true,initial);try{
   const c=await createSourceVaultTransaction(x.args()),before=structuredClone(x.db.data['vault-record']);
   await c.stage(x.preparedIntent);assert.deepEqual(x.db.data['vault-record'],before);assert.equal(x.db.writes,1);
   const out=await c.commit(x.state('committing'));assert.equal(out.status,'source-commit-observed');assert.equal(x.db.writes,2);
   assert.deepEqual(JSON.parse(await c.observe(2)),x.committed);assert.equal(x.db.data.receipt.size,1);
   assert.equal(x.db.data['source-receipt'].size,1);assert.equal(x.db.data['source-cursor'].size,1);
   assert.deepEqual(x.approvals.map(q=>q.action),['source-stage','source-commit']);
   await assert.rejects(c.commit(x.state('committing')));await assert.rejects(c.stage(x.preparedIntent));
  }finally{await x.close();}
 }
});
test('no-change source commits only receipt and cursor without active put or stage',async()=>{
 for(const initial of [true,false]){
  const x=await physical(false,initial);try{
   const before=structuredClone(x.db.data['vault-record']),calls=[];
   x.db.rejectWrite=(n,m)=>{calls.push([n,m]);return ['vault-record','staged-candidate','receipt'].includes(n);};
   const c=await createSourceVaultTransaction(x.args());await assert.rejects(c.stage(x.preparedIntent));
   const out=await c.commit(x.state('committing'));assert.equal(out.revision,x.pre.activeRevision);
   assert.deepEqual(x.db.data['vault-record'],before);assert.equal(x.db.writes,1);
   assert.deepEqual(calls,[['source-receipt','add'],['source-cursor',initial?'add':'put']]);
   assert.deepEqual(JSON.parse(await c.observe(2)),x.committed);
   assert.equal(x.db.data.receipt.size,0);assert.equal(x.db.data['staged-candidate'].size,0);
  }finally{await x.close();}
 }
});
test('fault in any changed commit store rolls back all effects and consumes dispatch',async()=>{
 for(const store of ['vault-record','receipt','source-receipt','source-cursor']){
  const x=await physical();try{
   const c=await createSourceVaultTransaction(x.args());await c.stage(x.preparedIntent);
   const old=structuredClone(x.db.data),w=x.db.writes;x.db.rejectWrite=n=>n===store;
   await assert.rejects(c.commit(x.state('committing')));assert.deepEqual(x.db.data,old);assert.equal(x.db.writes,w);
   x.db.rejectWrite=null;await assert.rejects(c.commit(x.state('committing')));assert.equal(x.db.writes,w);
  }finally{await x.close();}
 }
});
test('no-change receipt or cursor fault is atomic and never replaces active',async()=>{
 for(const store of ['source-receipt','source-cursor']){
  const x=await physical(false);try{
   const c=await createSourceVaultTransaction(x.args()),old=structuredClone(x.db.data);
   x.db.rejectWrite=n=>n===store;await assert.rejects(c.commit(x.state('committing')));
   assert.deepEqual(x.db.data,old);assert.equal(x.db.writes,0);
  }finally{await x.close();}
 }
});
test('changed stage fault or explicit denial consumes stage without write or promotion',async()=>{
 for(const fault of ['stage','deny']){
  const x=await physical();try{
   const a=x.args();if(fault==='deny')a.authorizeFixture=async q=>({...q});else x.db.rejectWrite=n=>n==='staged-candidate';
   const c=await createSourceVaultTransaction(a),old=structuredClone(x.db.data);
   await assert.rejects(c.stage(x.preparedIntent));await assert.rejects(c.stage(x.preparedIntent));
   await assert.rejects(c.commit(x.state('committing')));assert.equal(x.db.writes,0);assert.deepEqual(x.db.data,old);
  }finally{await x.close();}
 }
});
test('stale active cursor or foreign receipt during approval blocks entire transaction',async()=>{
 for(const fault of ['active','cursor','receipt']){
  const x=await physical(false);try{
   const c=await createSourceVaultTransaction({...x.args(),authorizeFixture:async q=>{
    if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='altered';
    if(fault==='cursor')x.db.data['source-cursor'].clear();
    if(fault==='receipt')x.db.data['source-receipt'].set(U(999),'foreign');
    return q;
   }});
   await assert.rejects(c.commit(x.state('committing')));assert.equal(x.db.writes,0);
  }finally{await x.close();}
 }
});
test('wrong database binding, candidate, missing cursor and pre-existing source receipt deny construction',async()=>{
 for(const fault of ['db','binding','candidate','cursor','receipt']){
  const x=await physical();try{
   const a=x.args();
   if(fault==='db')x.db.name='wrong';
   if(fault==='binding')a.expectedBinding=[...a.expectedBinding.slice(0,-1),U(999)];
   if(fault==='candidate')a.candidate={...a.candidate,envelope:'wrong'};
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   if(fault==='receipt')x.db.data['source-receipt'].set(U(999),'foreign');
   await assert.rejects(createSourceVaultTransaction(a));assert.equal(x.db.writes,0);
  }finally{await x.close();}
 }
});
test('lost owner after durable source commit yields no success or fresh replay, only exact observed acknowledgement proposal',async()=>{
 for(const changed of [true,false]){
  const x=await physical(changed);try{
   const c=await createSourceVaultTransaction(x.args());
   if(changed)await c.stage(x.preparedIntent);
   x.db.afterWrite=()=>x.coordinator.revoke(x.handle);
   await assert.rejects(c.commit(x.state('committing')));assert.equal(x.db.data['source-receipt'].size,1);
   x.db.afterWrite=null;await x.reopen();await assert.rejects(createSourceVaultTransaction(x.args()));
   const inspector=createSourceIntentInspector(x.args());
   const row=x.db.data['vault-record'].get('current'),stage=x.db.data['staged-candidate'].get(U(402));
   const o={activeRevision:row.revision,migrationId:row.migrationId,activeSnapshot:row.snapshot,
    stage:changed?x.committed.stage:null,stagedSnapshot:stage?.snapshot??null,receipt:x.db.data.receipt.get(U(402))??null,
    sourceReceipt:x.db.data['source-receipt'].get(U(402)),cursor:[...x.db.data['source-cursor'].values()][0]};
   assert.deepEqual(o,x.committed);
   const result=await inspector.inspect(x.state('committing'),JSON.stringify(o),U(499));
   assert.equal(JSON.parse(result.nextIntent)[26],'acknowledged');assert.equal(x.db.writes,changed?2:1);
  }finally{await x.close();}
 }
});
