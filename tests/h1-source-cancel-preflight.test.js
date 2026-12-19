import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createFreshSourceWrite,createSubsequentSourceWrite} from '../js/core/h1/source-write.js';
import {createFirstSourceFinalization} from '../js/core/h1/source-finalization.js';
import {createFirstSourceRetirement} from '../js/core/h1/source-retirement.js';
import {createSourceCancelPreflight,createSubsequentSourceCancelPreflight} from '../js/core/h1/source-cancel-preflight.js';
import {createSubsequentSourceIntentRegistry} from '../js/core/h1/source-intent-registry.js';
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

const raw=x=>x.registry.data['source-intent'].get(U(600));
const state=x=>JSON.parse(raw(x))[26];
const writes=x=>[x.registry.writes,x.db.writes];
const evidence=x=>structuredClone([x.registry.data['completion-witness'],x.registry.data['completion-progress'],x.registry.data['scope-anchor'],x.registry.data['vault-anchor']]);
function capture(a,x,authorize){
 let prior;
 return {args:{...a,async authorizeFixture(q){
  if(q.action==='subsequent-source-admission')prior={priorRegistryRaw:q.registry,priorPhysicalRaw:q.observations};
  return authorize?await authorize(q):q;
 }},recovery:()=>({...a,handle:x.args().handle,epoch:x.args().epoch,...prior})};
}


async function stopped(subsequent=true,changed=true,at='prepared'){
 const x=subsequent?await retired():await physical(changed,true),registry=subsequent?x.registry:new Db(registryName,stores);
 const a=subsequent?await next(x,changed):{...x.args(),db:registry,vaultDb:x.db,completionRegistry:true,firstScope:true,firstVault:true};
 const c=capture(a,x,q=>{
  if(at==='prepared'&&(q.action==='source-stage'||q.action==='source-intent-ack'))return null;
  if(at==='staged'&&q.action==='source-intent-ack'&&JSON.parse(q.nextIntent)[26]==='committing')return null;
  if(at==='committing'&&q.action==='source-commit')return null;
  return q;
 });
 if(at==='stage-ahead')x.db.afterWrite=()=>x.coordinator.revoke(x.args().handle);
 if(at==='acknowledged')await (subsequent?createSubsequentSourceWrite:createFreshSourceWrite)(c.args).run();
 else await assert.rejects((subsequent?createSubsequentSourceWrite:createFreshSourceWrite)(c.args).run());
 x.db.afterWrite=null;await x.reopen();
 const id=JSON.parse(a.preparedIntent)[3];
 return {...x,registry,id,recovery:()=>({...c.recovery(),db:registry,vaultDb:x.db}),current:()=>registry.data['source-intent'].get(id)};
}
function proof(x,marker='synthetic-existing-marker'){
 const j=JSON.parse(x.recovery().preparedIntent);
 return {binding:x.recovery().expectedBinding,activeRevision:j[19],migrationId:j[20],snapshotDigest:j[21],
  baselineMarkerRaw:marker,observedMarkerRaw:marker,verifiedMarkerAbsence:marker===null,
  dispatch:'positively-not-dispatched',publication:'positively-none',recoverableSnapshotDigest:j[21]};
}
function preflight(x,subsequent=true,patch={}){
 return (subsequent?createSubsequentSourceCancelPreflight:createSourceCancelPreflight)({...x.recovery(),
  readAuthorityFixture:async()=>JSON.stringify(proof(x)),...patch});
}
test('source cancellation preflight checks actual prepared changed/no-change initial and subsequent without writes',async()=>{
 for(const subsequent of [false,true])for(const changed of [false,true]){
  const x=await stopped(subsequent,changed);try{
   const before=structuredClone([x.registry.data,x.db.data]),w=writes(x),j=JSON.parse(x.current()),marker='synthetic-existing-marker';
   const q=await preflight(x,subsequent).inspect(x.current());
   assert.equal(q.status,'source-cancel-preflight-only');assert.equal(q.terminalDigest,hash(x.current()));
   assert.equal(q.baselineMarkerDigest,hash(marker));assert.equal(q.stageDigest,null);assert.equal(q.priorCursorDigest,j[17]);
   assert.equal(q.recoverySourceDigest,j[21]);assert.equal(q.baselineRecordDigest,hash(tuple('h1-prestate',j[10],'active',j[19],j[20],null,j[21],hash(marker))));
   assert.deepEqual([x.registry.data,x.db.data],before);assert.deepEqual(writes(x),w);
   assert.equal(x.registry.data['unresolved-index'].size,1);assert.equal(q.marker,undefined);
  }finally{await x.close();}
 }
});
test('source cancellation preflight binds actual owned stage ahead of prepared or acknowledged staged state',async()=>{
 for(const at of ['stage-ahead','staged']){
  const x=await stopped(true,true,at);try{
   const j=JSON.parse(x.current()),w=writes(x),q=await preflight(x).inspect(x.current());
   assert.equal(q.stageDigest,hash(tuple('h1-stage',j[3],j[9],j[5],j[22],j[19],j[23],j[20],j[24])));
   assert.equal(x.db.data['staged-candidate'].size,1);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source cancellation denies committing even with no physical effect and acknowledged state',async()=>{
 for(const at of ['committing','acknowledged']){
  const x=await stopped(true,false,at);try{
   const w=writes(x);await assert.rejects(preflight(x).inspect(x.current()));assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source cancellation requires positive independent fixture marker, no-dispatch and recoverable active evidence',async()=>{
 const x=await stopped();try{
  const w=writes(x);
  for(const patch of [{observedMarkerRaw:'changed'},{baselineMarkerRaw:null,observedMarkerRaw:null,verifiedMarkerAbsence:false},
   {dispatch:'unknown'},{publication:'unknown'},{recoverableSnapshotDigest:'a'.repeat(64)},
   {binding:[]},{snapshotDigest:'b'.repeat(64)},{migrationId:U(999)}]){
   await assert.rejects(preflight(x,true,{readAuthorityFixture:async()=>JSON.stringify({...proof(x),...patch})}).inspect(x.current()));
  }
  const q=await preflight(x,true,{readAuthorityFixture:async()=>JSON.stringify(proof(x,null))}).inspect(x.current());
  assert.equal(q.baselineMarkerDigest,null);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('source cancellation denies missing acknowledged stage, changed cursor, active or retained receipt',async()=>{
 for(const fault of ['stage','cursor','active','receipt','index']){
  const x=await stopped(true,true,'staged');try{
   const w=writes(x);
   if(fault==='stage')x.db.data['staged-candidate'].clear();
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='altered';
   if(fault==='receipt')x.db.data['source-receipt'].clear();
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   await assert.rejects(preflight(x).inspect(x.current()));assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source cancellation rejects authority or physical changes during approval and consumes inspection',async()=>{
 for(const fault of ['marker','registry','physical','deny','owner']){
  const x=await stopped();try{
   let marker='synthetic-marker';const w=writes(x),c=preflight(x,true,{
    readAuthorityFixture:async()=>JSON.stringify(proof(x,marker)),
    authorizeFixture:async q=>{
     if(fault==='marker')marker='new-marker';
     if(fault==='registry')x.registry.data['completion-witness'].clear();
     if(fault==='physical')x.db.data['source-cursor'].clear();
     if(fault==='deny')return null;
     if(fault==='owner')x.coordinator.revoke(x.args().handle);
     return q;
    }
   });
   await assert.rejects(c.inspect(x.current()));await assert.rejects(c.inspect(x.current()));assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source cancellation rejects malformed fixture proof and noncanonical or changed original intent',async()=>{
 const x=await stopped();try{
  const w=writes(x);
  for(const v of [null,'null','{}',JSON.stringify({...proof(x),extra:true})]){
   await assert.rejects(preflight(x,true,{readAuthorityFixture:async()=>v}).inspect(x.current()));
  }
  const j=JSON.parse(x.current());j[4]=U(999);const fake=JSON.stringify(j);
  x.registry.data['source-intent'].set(x.id,fake);
  await assert.rejects(preflight(x).inspect(fake));assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('source cancellation preflight has no confirmation or delete capability and retains exact reservation',async()=>{
 const x=await stopped(true,true,'stage-ahead');try{
  const c=preflight(x),w=writes(x),q=await c.inspect(x.current());
  assert.equal(q.status,'source-cancel-preflight-only');assert.deepEqual(Object.keys(c),['inspect']);
  assert.equal(q.witness,undefined);assert.equal(q.token,undefined);
  await assert.rejects(c.inspect(x.current()));assert.deepEqual(writes(x),w);
  assert.equal(x.registry.data['source-intent'].size,1);assert.equal(x.registry.data['unresolved-index'].size,1);
  assert.equal(x.db.data['staged-candidate'].size,1);
 }finally{await x.close();}
});
