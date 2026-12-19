import test from 'node:test';
import assert from 'node:assert/strict';
import {createSubsequentGroupWrite} from '../js/core/h1/subsequent-group-write.js';
import {createSubsequentAdmission} from '../js/core/h1/subsequent-admission.js';
import {retired,permanent,quiet,next} from './h1/subsequent-admission-fixture.js';
import {U} from './h1/fixtures.js';
async function args(x,overlap=false){
 const a=await next(x,overlap),baselines=a.vaultDbs.map(v=>structuredClone(v.data['vault-record'].get('current')));
 return {...a,baselines,candidates:baselines.map((b,i)=>({...b.snapshot,envelope:'next-synthetic-'+i}))};
}
const journal=x=>x.db.data.journal.get(U(600));
const live=(x,n)=>x.db.data['unresolved-index'].size===n&&typeof journal(x)==='string';
test('subsequent actual one/two-vault writes reach terminal with unchanged history and exact ordered approvals',async()=>{
 for(const n of [1,2]){
  const x=await retired(n);try{
   const a=await args(x),old=permanent(x),w=x.db.writes,v=x.vaultDbs.map(d=>d.writes),steps=[];
   a.authorizeFixture=async q=>{steps.push(q.action==='subsequent-group-admission'?'admit':q.step);return q;};
   const c=createSubsequentGroupWrite(a),out=await c.run(),j=JSON.parse(out.journal);
   assert.equal(out.status,'requires-finalization');assert.equal(j[9],'complete');assert.equal(journal(x),out.journal);assert(live(x,n));
   assert.deepEqual(permanent(x),old);assert.equal(x.db.writes,w+3+n*3); // admit, enter, complete, three acknowledgements per vault
   assert.deepEqual(x.vaultDbs.map(d=>d.writes),v.map(n=>n+2));
   assert.deepEqual(steps,['admit',...Array.from({length:n},()=>['stage','stage-ack']).flat(),'enter-committing',
    ...Array.from({length:n},()=>['promote','commit-ack','domain-ack']).flat(),'complete']);
   for(const [i,d] of j[10].entries()){
    assert.equal(d[13],3);assert.equal(d[14],d[7]);
    const v=x.vaultDbs[i];assert.deepEqual(v.data['vault-record'].get('current').snapshot,a.candidates[i]);
    assert.equal(v.data['vault-record'].get('current').revision,d[7]);assert(v.data.receipt.has(d[1]));assert(v.data['staged-candidate'].has(d[1]));
   }
   await assert.rejects(c.run());
  }finally{await x.close();}
 }
});
test('overlapping new scope writes only its physical vault while old scope history remains exact',async()=>{
 const x=await retired(),a=await args(x,true);
 try{
  const old=permanent(x),other=structuredClone(x.vaultDbs[1].data),w=x.vaultDbs[1].writes;
  const out=await createSubsequentGroupWrite(a).run();
  assert.equal(out.status,'requires-finalization');assert(live(x,1));
  assert.deepEqual(permanent(x),old);assert.deepEqual(x.vaultDbs[1].data,other);assert.equal(x.vaultDbs[1].writes,w);
 }finally{await a.close();}
});
test('subsequent writer refuses an already admitted journal and invalid candidate before any physical mutation',async()=>{
 for(const prior of [true,false]){
  const x=await retired(1);try{
   const a=await args(x),w=x.vaultDbs[0].writes;
   if(prior)await createSubsequentAdmission(a).run();else a.candidates[0].envelope='wrong';
   await assert.rejects(createSubsequentGroupWrite(a).run());
   assert.equal(x.vaultDbs[0].writes,w);
   assert.equal(quiet(x),!prior);
  }finally{await x.close();}
 }
});
test('history change or removed index during step approval blocks further physical writes',async()=>{
 for(const fault of ['history','index']){
  const x=await retired();try{
   const a=await args(x),v=x.vaultDbs.map(d=>d.writes);
   a.authorizeFixture=async q=>{
    if(q.step==='stage'){
     if(fault==='history')x.db.data['completion-witness'].clear();
     else x.db.data['unresolved-index'].delete(x.domains[1].vaultId);
    }
    return q;
   };
   await assert.rejects(createSubsequentGroupWrite(a).run());
   assert.deepEqual(x.vaultDbs.map(d=>d.writes),v);assert.equal(JSON.parse(journal(x))[9],'prepared');
  }finally{await x.close();}
 }
});
test('second vault receipt failure keeps prior history and unresolved partial commit, no retry',async()=>{
 const x=await retired();try{
  const a=await args(x),old=permanent(x);
  x.vaultDbs[1].rejectWrite=n=>n==='receipt';
  const c=createSubsequentGroupWrite(a);
  await assert.rejects(c.run());assert(live(x,2));assert.deepEqual(permanent(x),old);
  const j=JSON.parse(journal(x));assert.equal(j[9],'committing');assert.deepEqual(j[10].map(d=>d[13]),[3,1]);
  assert.equal(x.vaultDbs[0].data['vault-record'].get('current').revision,j[10][0][7]);
  assert.equal(x.vaultDbs[1].data['vault-record'].get('current').revision,j[10][1][4]);
  assert.equal(x.vaultDbs[1].data.receipt.size,0);
  await assert.rejects(c.run());
 }finally{await x.close();}
});
test('journal acknowledgement failure after stage preserves observed stage and original admission',async()=>{
 const x=await retired(1);try{
  const a=await args(x),old=permanent(x);
  a.authorizeFixture=async q=>{if(q.step==='stage-ack')x.db.rejectWrite=(n,m)=>n==='journal'&&m==='put';return q;};
  await assert.rejects(createSubsequentGroupWrite(a).run());
  assert.equal(journal(x),a.preparedJournal);assert(live(x,1));assert.deepEqual(permanent(x),old);
  assert.equal(x.vaultDbs[0].data['staged-candidate'].size,1);assert.equal(x.vaultDbs[0].data.receipt.size,0);
 }finally{await x.close();}
});
test('lost owner during subsequent physical commit blocks journal advancement and fresh replay',async()=>{
 const x=await retired(1);try{
  const a=await args(x),old=permanent(x),v=x.vaultDbs[0],initial=v.writes;
  v.afterWrite=w=>{if(w===initial+2)x.coordinator.revoke(x.handle);};
  await assert.rejects(createSubsequentGroupWrite(a).run());assert(live(x,1));assert.deepEqual(permanent(x),old);
  const j=JSON.parse(journal(x));assert.equal(j[9],'committing');assert.equal(j[10][0][13],1);
  assert.equal(v.data['vault-record'].get('current').revision,j[10][0][7]);assert.equal(v.data.receipt.size,1);
  await x.reopen();
  await assert.rejects(createSubsequentGroupWrite({...a,handle:x.handle,epoch:x.coordinator.inspect(x.handle).epoch}).run());
  assert.equal(v.writes,initial+2);
 }finally{await x.close();}
});
test('explicit denial of second promotion leaves first committed, no second mutation or group success',async()=>{
 const x=await retired();try{
  const a=await args(x),old=permanent(x),v=x.vaultDbs.map(d=>d.writes);
  a.authorizeFixture=async q=>q.step==='promote'&&q.vaultId===x.domains[1].vaultId?null:q;
  await assert.rejects(createSubsequentGroupWrite(a).run());assert(live(x,2));assert.deepEqual(permanent(x),old);
  assert.deepEqual(x.vaultDbs.map(d=>d.writes),[v[0]+2,v[1]+1]);
  assert.deepEqual(JSON.parse(journal(x))[10].map(d=>d[13]),[3,1]);
 }finally{await x.close();}
});
