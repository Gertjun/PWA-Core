import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createFreshSourceWrite,createSubsequentSourceWrite} from '../js/core/h1/source-write.js';
import {createFirstSourceFinalization} from '../js/core/h1/source-finalization.js';
import {createFirstSourceRetirement} from '../js/core/h1/source-retirement.js';
import {createSourceRecoveryPreview,createSubsequentSourceRecoveryPreview} from '../js/core/h1/source-recovery-preview.js';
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

async function interrupted(subsequent=true,changed=true,at='commit'){
 const x=subsequent?await retired():await physical(changed,true);
 const registry=subsequent?x.registry:new Db(registryName,stores);
 const a=subsequent?await next(x,changed):{...x.args(),db:registry,vaultDb:x.db,completionRegistry:true,firstScope:true,firstVault:true};
 const c=capture(a,x),v=x.db.writes;
 x.db.afterWrite=n=>{if(n===v+(at==='stage'?1:changed?2:1))x.coordinator.revoke(x.args().handle);};
 await assert.rejects((subsequent?createSubsequentSourceWrite:createFreshSourceWrite)(c.args).run());
 x.db.afterWrite=null;await x.reopen();
 const id=JSON.parse(a.preparedIntent)[3];
 return {...x,registry,id,recovery:()=>({...c.recovery(),db:registry,vaultDb:x.db}),current:()=>registry.data['source-intent'].get(id)};
}
const preview=(x,subsequent=true,patch={})=>(subsequent?createSubsequentSourceRecoveryPreview:createSourceRecoveryPreview)({...x.recovery(),...patch});
test('source recovery preview is read-only and confirms only observed commit for initial and subsequent changed/no-change',async()=>{
 for(const subsequent of [false,true])for(const changed of [false,true]){
  const x=await interrupted(subsequent,changed);try{
   const w=writes(x),before=structuredClone(x.db.data),actions=[];
   const c=preview(x,subsequent,{authorizeFixture:async q=>{actions.push(q.action);return q;}});
   const p=await c.preview(x.current());assert.equal(p.status,'source-intent-only-preview');
   assert.equal(p.current.state,'committing');assert.equal(p.next.state,'acknowledged');assert.equal(p.next.revision,null);
   assert.deepEqual(writes(x),w);assert.equal(p.observedRaw,undefined);assert.equal(p.token.intent,undefined);
   const out=await c.confirm(p.token);assert.equal(out.intent,x.current());assert.equal(JSON.parse(out.intent)[26],'acknowledged');
   assert.deepEqual(actions,['inspect-source-recovery','confirm-source-recovery','source-intent-ack']);
   assert.deepEqual(writes(x),[w[0]+1,w[1]]);assert.deepEqual(x.db.data,before);
   await assert.rejects(c.confirm(p.token));assert.equal((await c.preview(x.current())).status,'requires-finalization');
  }finally{await x.close();}
 }
});
test('stage interruption allows staged and committing previews only, aligned storage remains blocked',async()=>{
 const x=await interrupted(true,true,'stage');try{
  const c=preview(x),w=writes(x);
  for(const s of ['staged','committing']){
   const p=await c.preview(x.current());assert.equal(p.next.state,s);
   await c.confirm(p.token);
  }
  const aligned=await c.preview(x.current());assert.equal(aligned.status,'blocked-storage-step');assert.equal(aligned.token,undefined);
  await assert.rejects(c.confirm({}));assert.deepEqual(writes(x),[w[0]+2,w[1]]);
 }finally{await x.close();}
});
test('source recovery cancellation, copied token and superseded preview cannot confirm or abandon intent',async()=>{
 const x=await interrupted();try{
  const c=preview(x),w=writes(x),before=structuredClone(x.registry.data);
  const a=await c.preview(x.current());await assert.rejects(c.confirm({...a.token}));
  const b=await c.preview(x.current());await assert.rejects(c.confirm(a.token));
  assert.equal((await c.cancel(b.token)).status,'cancelled');await assert.rejects(c.confirm(b.token));await assert.rejects(c.cancel(b.token));
  assert.deepEqual(x.registry.data,before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('source recovery confirmation denies changed physical proof or registry after preview',async()=>{
 for(const fault of ['receipt','cursor','history','index']){
  const x=await interrupted();try{
   const c=preview(x),p=await c.preview(x.current()),w=writes(x);
   if(fault==='receipt')x.db.data['source-receipt'].delete(U(402));
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   if(fault==='history')x.registry.data['completion-witness'].clear();
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   await assert.rejects(c.confirm(p.token));await assert.rejects(c.confirm(p.token));assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source recovery denial consumes confirmation and cannot retry same revision in facade',async()=>{
 for(const action of ['confirm-source-recovery','source-intent-ack']){
  const x=await interrupted();try{
   const c=preview(x,true,{authorizeFixture:async q=>q.action===action?null:q}),p=await c.preview(x.current()),w=writes(x);
   await assert.rejects(c.confirm(p.token));await assert.rejects(c.confirm(p.token));await assert.rejects(c.preview(x.current()));
   assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source recovery approval races fail closed at preview, confirmation and durable CAS',async()=>{
 for(const action of ['inspect-source-recovery','confirm-source-recovery','source-intent-ack']){
  const x=await interrupted();try{
   const c=preview(x,true,{authorizeFixture:async q=>{if(q.action===action)x.db.data['source-cursor'].clear();return q;}}),w=writes(x);
   if(action==='inspect-source-recovery')await assert.rejects(c.preview(x.current()));
   else{const p=await c.preview(x.current());await assert.rejects(c.confirm(p.token));}
   assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source recovery rejects owner loss and foreign token across facades',async()=>{
 const x=await interrupted();try{
  const c=preview(x),a=await c.preview(x.current()),w=writes(x);
  await assert.rejects(preview(x).confirm(a.token));
  x.coordinator.revoke(x.args().handle);await assert.rejects(c.confirm(a.token));assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('source recovery rejects stale captured prior evidence and failed journal CAS without physical retry',async()=>{
 const x=await interrupted();try{
  const a=x.recovery(),prior=JSON.parse(a.priorPhysicalRaw);prior.retainedSourceReceipts=[];
  await assert.rejects(preview(x,true,{priorPhysicalRaw:JSON.stringify(prior)}).preview(x.current()));
  const c=preview(x),p=await c.preview(x.current()),w=writes(x);
  x.registry.rejectWrite=n=>n==='source-intent';
  await assert.rejects(c.confirm(p.token));x.registry.rejectWrite=null;
  await assert.rejects(c.confirm(p.token));assert.deepEqual(writes(x),w);
 }finally{await x.close();}
 }
);
