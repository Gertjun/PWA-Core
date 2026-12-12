import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createIntegratedSourceCancelInspection,createIntegratedSubsequentSourceCancelInspection} from '../js/core/h1/source-cancel-integrated.js';
import {createFirstSourceAbandonRegistration,createSubsequentSourceAbandonRegistration} from '../js/core/h1/source-abandon-registration.js';
import {createFirstSourceAbandonReadback,createFirstSourceAbandonDeleteIntentReadback,createFirstSourceAbandonStageRemoval,createFirstSourceAbandonDeletedAck,createFirstSourceAbandonDeletedReadback,createFirstSourceAbandonRetirement,createFirstSourceAbandonRetiredReadback,createFirstSourceAbandonNoStageRetirement,createFirstSourceAbandonNoStageRetiredReadback,createSubsequentSourceAbandonReadback,createSubsequentSourceAbandonDeleteIntentReadback,createSubsequentSourceAbandonStageRemoval,createSubsequentSourceAbandonDeletedAck,createSubsequentSourceAbandonDeletedReadback,createSubsequentSourceAbandonRetirement,createSubsequentSourceAbandonRetiredReadback,createSubsequentSourceAbandonNoStageRetirement,createSubsequentSourceAbandonNoStageRetiredReadback,createSourceAdmissionAfterSubsequentAbandon,createSourceAdmissionAfterSubsequentAbandonReadback} from '../js/core/h1/source-abandon-readback.js';
import {createSingleArchivedSourceHistoryReader,createArchivedSourceHistoryMetadataReader,createArchivedSourceHistoryAcrossFrontiersReader,createArchivedSourceHistoryReconciliationReader,createArchivedSourceHistoryAllocationReader} from '../js/core/h1/source-abandon-history.js';
import {createSourceAdmissionAfterInitialAbandon,createSourceAdmissionAfterInitialAbandonReadback,createSourceAdmissionAfterVerifiedArchive,createSourceAdmissionAfterVerifiedArchiveReadback,createVerifiedArchiveSourceStage,createVerifiedArchiveStageAcknowledgement,createVerifiedArchiveStageAcknowledgementReadback,createVerifiedArchiveSourceCommitting,createVerifiedArchiveSourceCommittingReadback,createVerifiedArchiveSourcePromotion,createVerifiedArchiveSourcePromotionReadback,createVerifiedArchiveSourceCommitAcknowledgement,createVerifiedArchiveSourceCommitAcknowledgementReadback,createVerifiedArchiveSourceFinalization,createVerifiedArchiveSourceFinalizationReadback,createVerifiedArchiveSourceRetirement,createVerifiedArchiveSourceRetirementReadback} from '../js/core/h1/source-admission-after-initial-abandon.js';
import {createFirstSourceAbandonDeleteIntent,createSubsequentSourceAbandonDeleteIntent} from '../js/core/h1/source-abandon-delete-intent.js';
import {createSourceIntentRegistry,createSubsequentSourceIntentRegistry} from '../js/core/h1/source-intent-registry.js';
import {createSubsequentSourceAdmission} from '../js/core/h1/subsequent-source-admission.js';
import {createFreshSourceWrite,createSubsequentSourceWrite} from '../js/core/h1/source-write.js';
import {createFirstSourceFinalization,createSubsequentSourceFinalization} from '../js/core/h1/source-finalization.js';
import {createFirstSourceRetirement,createSubsequentSourceRetirement} from '../js/core/h1/source-retirement.js';
import {snapshotDigest} from '../js/core/h1/snapshot-codec.js';
import {physicalVaultName,registryName} from '../js/core/h1/profile.js';
import {Db} from './h1/fresh-group-write-fixture.js';
import {physical} from './h1/source-vault-fixture.js';
import {U} from './h1/fixtures.js';
const stores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const tuple=(tag,...a)=>JSON.stringify(['pwa-core',tag,1,...a]);
const hash=s=>createHash('sha256').update(s).digest('hex');
const b64=n=>Buffer.alloc(n,1).toString('base64url');
const enc=new TextEncoder();
const edit=(s,f)=>{const a=JSON.parse(s);f(a);return JSON.stringify(a);};
function generation(p){
 const d=p.domains.find(x=>x.domainRef===p.required[0]);
 const t=tuple('h1-transition',p.scopeId,p.profileId,p.roleId,U(60),U(61),'active',
  p.domains.map(d=>[d.domainRef,d.vaultId,d.legacyPrefix,physicalVaultName(d.vaultId)]),null,null);
 const a=[tuple('h1-authority',d.authorityRef,p.scopeId,U(62),U(63),'local',null,null,
  p.domains.map(d=>[d.domainRef,d.vaultId,null]),d.policyRef,null,'active')];
 const rows=[[d.domainRef,d.vaultId,d.policyRef,d.authorityRef,U(62),U(63),null,null]];
 const b=tuple('h1-credential-binding','local',rows),u=tuple('h1-user-handle',p.scopeId,p.profileId,p.roleId,b64(32));
 const h=tuple('h1-credential-head',p.scopeId,p.profileId,p.roleId,U(70),null,U(71),'active','local',hash(b));
 const g=tuple('h1-credential-generation',p.scopeId,p.profileId,p.roleId,U(71),null,null,'active','local',rows,
  [b64(3),'example.invalid','https://example.invalid',-7,b64(16),b64(32),b64(32)],[[d.domainRef,d.vaultId,b64(32),b64(12),b64(48)]]);
 return JSON.stringify([t,a,h,g,b,u]);
}
async function fixture({subsequent=false,changed=true,at='prepared',marker='synthetic-existing-marker',allocatedBase=null,priorSeed=null,captureCompletion=false}={}){
 const x=await physical(subsequent?true:changed,true),registry=new Db(registryName,stores,priorSeed?.registry);
 try{
  let completedCapture;
  let a={...x.args(),db:registry,vaultDb:x.db,completionRegistry:true,firstScope:true,firstVault:true,mode:'fresh'};
  if(subsequent){
   if(priorSeed)x.db.data=structuredClone(priorSeed.physical);
   else{
    const acknowledgements=[],progressTrail=[];
    const authorizer=captureCompletion?{async authorizeFixture(q){
     if(q.action==='source-intent-ack')acknowledgements.push([q.nextIntent,q.observations]);
     return q;
    }}:{};
    const out=await createFreshSourceWrite({...a,...authorizer}).run();
    const q=await (await createFirstSourceFinalization({...a,terminalIntent:out.intent})).run();
    const currentProgress=()=>registry.data['completion-progress'].get(U(400));
    if(captureCompletion)progressTrail.push(currentProgress());
    for(let i=0;i<7;i++){
     const step=await (await createFirstSourceRetirement({...a,terminalIntent:out.intent,expectedWitnessDigest:q.witnessDigest})).run(currentProgress());
     if(captureCompletion&&step.status!=='remove-artifact')progressTrail.push(step.progress);
    }
    if(captureCompletion)completedCapture={preparedIntent:a.preparedIntent,baseline:a.baseline,candidate:a.candidate,
     acknowledgements,progressTrail,priorRegistryRaw:null,priorPhysicalRaw:null};
   }
   const j=JSON.parse(a.preparedIntent),baseline=structuredClone(x.db.data['vault-record'].get('current'));
   const priorCursorRaw=[...x.db.data['source-cursor'].values()][0],candidate=changed?{...baseline.snapshot,envelope:'next-source-synthetic'}:baseline.snapshot;
   j[3]=U(600);j[4]=U(601);j[5]=U(602);j[15]='c'.repeat(40);j[17]=hash(priorCursorRaw);j[18]=U(603);
   j[19]=baseline.revision;j[21]=await snapshotDigest(baseline.snapshot);j[22]=changed?U(604):null;j[23]=changed?U(605):j[19];
   j[24]=await snapshotDigest(candidate);j[25]=changed?'changed':'no-change';
   a={...a,preparedIntent:JSON.stringify(j),expectedBinding:j.slice(6,17),baseline,candidate,priorCursorRaw,
    positiveInitialCursorAbsence:false,expectedScopeAnchor:[...registry.data['scope-anchor'].values()][0],
    expectedVaultAnchor:registry.data['vault-anchor'].get(j[10])};
  }
  if(allocatedBase!==null){
   const plan=JSON.parse(a.preparedIntent);plan[3]=U(allocatedBase);plan[4]=U(allocatedBase+1);plan[5]=U(allocatedBase+2);plan[18]=U(allocatedBase+3);
   if(plan[25]==='changed'){plan[22]=U(allocatedBase+4);plan[23]=U(allocatedBase+5);}
   a={...a,preparedIntent:JSON.stringify(plan)};
  }
  const j=JSON.parse(a.preparedIntent),binding=a.expectedBinding,copyId=U(850);
  // Capture independent fixture anchors and preserved copy before admission.
  const generationRaw=generation(a.profile),markerRaw=JSON.stringify([...j.slice(6,11),marker===null?'verified-absent':'present',marker]);
  const key=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
  const copyRaw=JSON.stringify([binding,j[3],j[5],j[19],j[20],copyId,'preserved-independent-copy',structuredClone(a.baseline.snapshot)]);
  const proof=Buffer.from(await crypto.subtle.sign('HMAC',key,enc.encode(copyRaw))).toString('hex');
  const copy=Object.freeze({raw:copyRaw,proof});
  let prior={},dispatch=false;
  const admission={...a,async authorizeFixture(q){
   if(q.action==='subsequent-source-admission')prior={priorRegistryRaw:q.registry,priorPhysicalRaw:q.observations};
   if(q.action==='source-commit')dispatch=true;
   if(at==='prepared'&&(q.action==='source-stage'||q.action==='source-intent-ack'))return null;
   if(at==='staged'&&q.action==='source-intent-ack'&&JSON.parse(q.nextIntent)[26]==='committing')return null;
   if(at==='committing'&&q.action==='source-commit')return null;
   return q;
  }};
  if(at==='stage-ahead')x.db.afterWrite=()=>x.coordinator.revoke(x.args().handle);
  const run=subsequent?createSubsequentSourceWrite:createFreshSourceWrite;
  if(at==='acknowledged')await run(admission).run();else await assert.rejects(run(admission).run());
  x.db.afterWrite=null;await x.reopen();
  const current=()=>registry.data['source-intent'].get(j[3]);
  const currentRaw=current(),rev=JSON.parse(currentRaw)[4];
  // Fixture's actual observed dispatch boundary; no publication route exists
  // in this model. Real provider/outbox evidence is not asserted.
  const dispatchRaw=JSON.stringify([binding,j[3],rev,j[5],dispatch?'unknown':'positively-not-dispatched','positively-none']);
  const args={...a,handle:x.args().handle,epoch:x.args().epoch,...prior,generationAnchorRaw:generationRaw,
   priorHeadRaw:null,verifiedFirstEnrollment:true,expectedRpId:'example.invalid',expectedOrigin:'https://example.invalid',
   readGenerationFixture:async()=>generationRaw,baselineMarkerObservation:markerRaw,recoveryCopyId:copyId,
   readMarkerFixture:async()=>markerRaw,readDispatchFixture:async()=>dispatchRaw,readRecoveryFixture:async()=>({...copy}),
   verifyRecoveryFixture:async q=>/^[0-9a-f]{64}$/.test(q.proof)&&await crypto.subtle.verify('HMAC',key,Buffer.from(q.proof,'hex'),enc.encode(q.raw))?q:null,
   authorizeFixture:async q=>q};
  return {...x,registry,args,j,current,subsequent,generationRaw,markerRaw,dispatchRaw,copy,completedCapture};
 }catch(e){x.db.afterWrite=null;await x.close();throw e;}
}
const make=(x,patch={})=>(x.subsequent?createIntegratedSubsequentSourceCancelInspection:createIntegratedSourceCancelInspection)({...x.args,...patch});
const writes=x=>[x.registry.writes,x.db.writes];
const data=x=>structuredClone([x.registry.data,x.db.data]);
async function denied(x,patch={},raw=x.current()){
 const w=writes(x),r=make(x,patch);await assert.rejects(r.inspect(raw));await assert.rejects(r.inspect(raw));assert.deepEqual(writes(x),w);
}
test('integrated source cancellation exact initial and subsequent changed/no-change inspection without writes',async()=>{
 for(const subsequent of [false,true])for(const changed of [false,true]){
  const x=await fixture({subsequent,changed});try{
   const before=data(x),w=writes(x),r=make(x),q=await r.inspect(x.current());
   assert.equal(q.status,'integrated-source-cancel-inspection-only');
   assert.equal(q.terminalDigest,hash(x.current()));assert.equal(q.baselineMarkerDigest,hash('synthetic-existing-marker'));
   assert.equal(q.recoverySourceDigest,x.j[21]);assert.equal(q.priorCursorDigest,x.j[17]);assert.equal(q.stageDigest,null);
   assert.equal(q.baselineRecordDigest,hash(tuple('h1-prestate',x.j[10],'active',x.j[19],x.j[20],null,x.j[21],hash('synthetic-existing-marker'))));
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);await assert.rejects(r.inspect(x.current()));
  }finally{await x.close();}
 }
});
test('integrated source cancellation exact stage ahead and staged state, positive marker absence',async()=>{
 for(const at of ['stage-ahead','staged']){
  const x=await fixture({subsequent:true,at,marker:null});try{
   const w=writes(x),q=await make(x).inspect(x.current()),j=x.j;
   assert.equal(q.stageDigest,hash(tuple('h1-stage',j[3],j[9],j[5],j[22],j[19],j[23],j[20],j[24])));
   assert.equal(q.baselineMarkerDigest,null);assert.equal(x.db.data['staged-candidate'].size,1);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('integrated source cancellation denies committing and acknowledged even with valid external evidence',async()=>{
 for(const at of ['committing','acknowledged']){
  const x=await fixture({at,changed:false});try{await denied(x);}finally{await x.close();}
 }
});
test('integrated source cancellation denies stale generation, marker, dispatch or unauthenticated recovery',async()=>{
 const x=await fixture();try{
  for(const patch of [{readGenerationFixture:async()=>null},{readMarkerFixture:async()=>null},
   {readDispatchFixture:async()=>null},{readRecoveryFixture:async()=>({...x.copy,proof:'0'.repeat(64)})},
   {verifyRecoveryFixture:async()=>null}])await denied(x,patch);
 }finally{await x.close();}
});
test('integrated source cancellation repeats every evidence gate after final permission',async()=>{
 const x=await fixture({subsequent:true});try{
  let g=0,m=0,d=0,c=0,v=0,final=0;
  const w=writes(x),r=make(x,{
   readGenerationFixture:async()=>{g++;return x.generationRaw;},readMarkerFixture:async()=>{m++;return x.markerRaw;},
   readDispatchFixture:async()=>{d++;return x.dispatchRaw;},readRecoveryFixture:async()=>{c++;return x.copy;},
   verifyRecoveryFixture:async q=>{v++;return x.args.verifyRecoveryFixture(q);},
   authorizeFixture:async q=>{if(q.action==='inspect-integrated-source-cancel'){
    final++;assert.equal(q.generationAnchorDigest,hash(x.generationRaw));assert.equal(q.recoveryCopyId,x.args.recoveryCopyId);
    assert.deepEqual([g,m,d,c,v],[2,2,2,2,2]);assert.equal(q.projection.terminalDigest,hash(x.current()));
   }return q;}});
  const q=await r.inspect(x.current());assert.deepEqual([g,m,d,c,v,final],[4,4,4,4,4,1]);
  assert(Object.isFrozen(q));assert.deepEqual(Object.keys(r),['inspect']);assert.equal(q.proof,undefined);assert.equal(q.witness,undefined);assert.equal(q.token,undefined);
  assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('integrated source cancellation fails closed when evidence changes after final permission',async()=>{
 for(const fault of ['generation','marker','dispatch','copy','registry','physical','owner','deny']){
  const x=await fixture({subsequent:true});try{
   let changed=false,final=0;
   await denied(x,{
    readGenerationFixture:async()=>changed&&fault==='generation'?null:x.generationRaw,
    readMarkerFixture:async()=>changed&&fault==='marker'?null:x.markerRaw,
    readDispatchFixture:async()=>changed&&fault==='dispatch'?null:x.dispatchRaw,
    readRecoveryFixture:async()=>changed&&fault==='copy'?null:x.copy,
    authorizeFixture:async q=>{if(q.action==='inspect-integrated-source-cancel'){
     final++;changed=true;
     if(fault==='registry')x.registry.data['completion-witness'].clear();
     if(fault==='physical')x.db.data['source-cursor'].clear();
     if(fault==='owner')x.coordinator.revoke(x.args.handle);
     if(fault==='deny')return null;
    }return q;}});
   assert.equal(final,1);
  }finally{await x.close();}
 }
});
test('integrated source cancellation refuses missing stage, index or mismatched intent before approval',async()=>{
 for(const fault of ['stage','index','intent']){
  const x=await fixture({subsequent:true,at:'staged'});try{
   let final=0;const raw=x.current();
   if(fault==='stage')x.db.data['staged-candidate'].clear();
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   if(fault==='intent')x.registry.data['source-intent'].set(x.j[3],edit(raw,a=>a[4]=U(999)));
   await denied(x,{authorizeFixture:async q=>{if(q.action==='inspect-integrated-source-cancel')final++;return q;}},raw);
   assert.equal(final,0);
  }finally{await x.close();}
 }
});
test('integrated source cancellation refuses inner and final approval substitution, retains all reservations',async()=>{
 const x=await fixture({at:'stage-ahead'});try{
  const before=data(x);
  for(const action of ['inspect-local-source-cancel-generation','inspect-source-cancel-recovery-evidence','inspect-integrated-source-cancel']){
   await denied(x,{authorizeFixture:async q=>q.action===action?{...q}:q});
  }
  assert.deepEqual(data(x),before);assert.equal(x.registry.data['unresolved-index'].size,1);assert.equal(x.db.data['staged-candidate'].size,1);
 }finally{await x.close();}
});

const abandonStores=['abandon-progress','abandon-witness',...stores.slice(1)];
async function abandonFixture(opts={}){
 const x=await fixture(opts);
 try{
  // Explicit synthetic provisioning from exact captured prestate, not a
  // DB upgrade, migration or claim of real storage atomicity.
  const registry=new Db(registryName,abandonStores,Object.fromEntries(stores.map(n=>[n,[...x.registry.data[n]]])));
  return {...x,registry,args:{...x.args,db:registry,terminalIntent:x.current()}};
 }catch(e){await x.close();throw e;}
}
const abandon=(x,patch={})=>createFirstSourceAbandonRegistration({...x.args,...patch});
test('source abandon atomically adds exact witness and progress for prepared changed/no-change, retains index',async()=>{
 for(const changed of [true,false]){
  const x=await abandonFixture({changed});try{
   const before=data(x),w=writes(x),j=x.j,terminal=x.current();
   const r=abandon(x),out=await r.run();
   const markerDigest=hash('synthetic-existing-marker'),recordDigest=hash(tuple('h1-prestate',j[10],'active',j[19],j[20],null,j[21],markerDigest));
   const witness=tuple('h1-abandon-witness','source',j[6],j[7],j[8],j[3],j[4],hash(terminal),
    [[j[9],j[10],j[5],recordDigest,markerDigest,null,null,null,null,null,null,null,j[21]]]);
   assert.deepEqual(out,{status:'source-abandon-registered-retained',witnessDigest:hash(witness)});
   assert.equal(x.registry.data['abandon-witness'].get(j[3]),witness);
   const progress=JSON.parse(x.registry.data['abandon-progress'].get(j[3]));
   assert.deepEqual(progress.slice(0,4),['pwa-core','h1-abandon-progress',1,j[3]]);
   assert.match(progress[4],/^[0-9a-f-]{36}$/);
   assert.deepEqual(progress.slice(5),[hash(witness),'prepared',[]]);
   assert.deepEqual(x.db.data,before[1]);
   for(const n of stores.filter(n=>n!=='abandon-progress'))assert.deepEqual(x.registry.data[n],before[0][n]);
   assert.deepEqual(writes(x),[w[0]+1,w[1]]);
   await assert.rejects(r.run());await assert.rejects(abandon(x).run());
  }finally{await x.close();}
 }
});
test('source abandon retains exact owned stage and records only retained artifact',async()=>{
 for(const at of ['stage-ahead','staged']){
  const x=await abandonFixture({at,marker:null});try{
   const before=data(x),j=x.j,w=writes(x),out=await abandon(x).run();
   const stageDigest=hash(tuple('h1-stage',j[3],j[9],j[5],j[22],j[19],j[23],j[20],j[24]));
   const witness=JSON.parse(x.registry.data['abandon-witness'].get(j[3]));
   assert.equal(witness[9],hash(x.current()));assert.equal(witness[8],JSON.parse(x.current())[4]);
   assert.deepEqual(witness[10][0].slice(4,6),[null,stageDigest]);
   const progress=JSON.parse(x.registry.data['abandon-progress'].get(j[3]));
   assert.deepEqual(progress.slice(5),[out.witnessDigest,'prepared',[[j[10],j[5],stageDigest,'retained']]]);
   assert.deepEqual(x.db.data,before[1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
   assert.equal(x.registry.data['unresolved-index'].size,1);assert.equal(x.db.data['staged-candidate'].size,1);
  }finally{await x.close();}
 }
});
test('source abandon registry inspection is read-only and existing writers refuse nine-store inventory',async()=>{
 const x=await abandonFixture();try{
  const w=writes(x);
  const r=await createSourceIntentRegistry({...x.args,abandonInspection:true});
  assert.equal((await r.inspect(x.current())).expectedIntent,x.current());
  await assert.rejects(r.admit());await assert.rejects(r.acknowledge(x.current()));
  await assert.rejects(createSourceIntentRegistry(x.args));
  await assert.rejects(createFreshSourceWrite(x.args).run());
  await abandon(x).run();
  await assert.rejects(r.inspect(x.current()));await assert.rejects(r.acknowledge(x.current()));
  await assert.rejects(createFreshSourceWrite(x.args).run());
  assert.deepEqual(writes(x),[w[0]+1,w[1]]);
 }finally{await x.close();}
});
test('source abandon rejects missing stage, index, pre-existing witness and wrong registry shape',async()=>{
 for(const fault of ['stage','index','witness','shape']){
  const x=await abandonFixture({at:'staged'});try{
   if(fault==='stage')x.db.data['staged-candidate'].clear();
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   if(fault==='witness')x.registry.data['abandon-witness'].set(x.j[3],'foreign');
   if(fault==='shape')x.registry.objectStoreNames=stores;
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>abandon(x).run());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source abandon permission binds exact records, rejects substitution and evidence loss',async()=>{
 for(const fault of ['deny','copy','marker','owner','registry']){
  const x=await abandonFixture();try{
   let final=false,count=0;
   const w=writes(x),r=abandon(x,{
    readMarkerFixture:async()=>final&&fault==='marker'?null:x.markerRaw,
    readRecoveryFixture:async()=>final&&fault==='copy'?null:x.copy,
    authorizeFixture:async q=>{
     if(q.action==='register-first-source-abandon'){
      final=true;count++;assert.equal(q.terminalIntent,x.current());
      assert.equal(q.witnessDigest,hash(q.witness));
      assert.equal(JSON.parse(q.progress)[5],q.witnessDigest);
      if(fault==='owner')x.coordinator.revoke(x.args.handle);
      if(fault==='registry')x.registry.data['unresolved-index'].clear();
      if(fault==='deny')return {...q};
     }return q;
    }});
   await assert.rejects(r.run());assert.equal(count,1);assert.deepEqual(writes(x),w);
   assert.equal(x.registry.data['abandon-witness'].size,0);assert.equal(x.registry.data['abandon-progress'].size,0);
  }finally{await x.close();}
 }
});
test('source abandon both ADDs roll back on either injected fault without automatic retry',async()=>{
 for(const store of ['abandon-witness','abandon-progress']){
  const x=await abandonFixture();try{
   const before=data(x),w=writes(x);
   x.registry.rejectWrite=(n,method)=>n===store&&method==='add';
   const r=abandon(x);await assert.rejects(r.run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
   x.registry.rejectWrite=null;
   await assert.rejects(r.run());await assert.rejects(abandon(x).run());
   assert.deepEqual(data(x),before);
  }finally{await x.close();}
 }
});
test('source abandon late owner loss retains committed pair and refuses duplicate registration',async()=>{
 const x=await abandonFixture({at:'stage-ahead'});try{
  const w=writes(x),before=data(x);
  x.registry.afterWrite=()=>x.coordinator.revoke(x.args.handle);
  await assert.rejects(abandon(x).run());
  x.registry.afterWrite=null;
  assert.equal(x.registry.data['abandon-witness'].size,1);assert.equal(x.registry.data['abandon-progress'].size,1);
  assert.deepEqual(x.db.data,before[1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  await x.close();
  const fresh=await x.coordinator.acquire(x.args.profile);
  try{await assert.rejects(async()=>abandon(x,{handle:fresh,epoch:x.coordinator.inspect(fresh).epoch}).run());}
  finally{await x.coordinator.close(fresh);}
  assert.equal(x.registry.data['unresolved-index'].size,1);
 }finally{await x.close();}
});
test('source abandon blocks committing, acknowledged and subsequent paths',async()=>{
 for(const opts of [{at:'committing',changed:false},{at:'acknowledged',changed:false},{subsequent:true}]){
  const x=await abandonFixture(opts);try{
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>abandon(x).run());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});

async function registerForReadback(x,{late=false,failStore=null}={}){
 let approval;
 const a=abandon(x,{authorizeFixture:async q=>{if(q.action==='register-first-source-abandon')approval=q;return q;}});
 if(late)x.registry.afterWrite=()=>x.coordinator.revoke(x.args.handle);
 if(failStore)x.registry.rejectWrite=(n,method)=>n===failStore&&method==='add';
 try{
  if(late||failStore)await assert.rejects(a.run());else await a.run();
 }finally{x.registry.afterWrite=null;x.registry.rejectWrite=null;}
 assert(approval);
 // Captured at original explicit permission, not reconstructed from DB.
 return {approvedWitnessRaw:approval.witness,approvedProgressRaw:approval.progress};
}
const readback=(x,approved,patch={})=>createFirstSourceAbandonReadback({...x.args,...approved,...patch});
async function rejectReadback(x,approved,patch={}){
 const w=writes(x),before=data(x);
 await assert.rejects(async()=>readback(x,approved,patch).inspect());
 assert.deepEqual(writes(x),w);assert.deepEqual(data(x),before);
}
test('source abandon readback validates exact committed pair, stage/no-stage and no writes',async()=>{
 for(const opts of [{changed:true},{changed:false},{at:'stage-ahead',marker:null},{at:'staged'}]){
  const x=await abandonFixture(opts);try{
   const approved=await registerForReadback(x),before=data(x),w=writes(x);
   const r=readback(x,approved);
   assert.deepEqual(await r.inspect(),{status:'source-abandon-readback-retained',witnessDigest:hash(approved.approvedWitnessRaw)});
   assert.deepEqual(Object.keys(r),['inspect']);await assert.rejects(r.inspect());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source abandon readback resolves lost acknowledgment with fresh owner, never retries registration',async()=>{
 const x=await abandonFixture({at:'stage-ahead'});try{
  const approved=await registerForReadback(x,{late:true});
  const before=data(x),w=writes(x);
  await assert.rejects(async()=>readback(x,approved).inspect());
  await x.close();const fresh=await x.coordinator.acquire(x.args.profile);
  try{
   const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
   const q=await readback(x,approved,session).inspect();
   assert.equal(q.witnessDigest,hash(approved.approvedWitnessRaw));
   await assert.rejects(async()=>abandon(x,session).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.coordinator.close(fresh);}
 }finally{await x.close();}
});
test('source abandon readback refuses absent pair after rollback, no retry permission',async()=>{
 const x=await abandonFixture();try{
  const approved=await registerForReadback(x,{failStore:'abandon-progress'});
  assert.equal(x.registry.data['abandon-witness'].size,0);assert.equal(x.registry.data['abandon-progress'].size,0);
  await rejectReadback(x,approved);
  await assert.rejects(abandon(x).run());
 }finally{await x.close();}
});
test('source abandon readback denies missing/partial/foreign registry or index',async()=>{
 for(const fault of ['witness','progress','foreign','index','intent']){
  const x=await abandonFixture({at:'staged'});try{
   const approved=await registerForReadback(x);
   if(fault==='witness')x.registry.data['abandon-witness'].clear();
   if(fault==='progress')x.registry.data['abandon-progress'].clear();
   if(fault==='foreign')x.registry.data['journal'].set(U(999),'foreign');
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   if(fault==='intent')x.registry.data['source-intent'].set(x.j[3],edit(x.current(),a=>a[4]=U(999)));
   await rejectReadback(x,approved);
  }finally{await x.close();}
 }
});
test('source abandon readback reconstructs witness and progress, not just matching supplied anchors',async()=>{
 const x=await abandonFixture({at:'stage-ahead'});try{
  const approved=await registerForReadback(x);
  const badWitness=edit(approved.approvedWitnessRaw,a=>a[10][0][6]='a'.repeat(64));
  const badProgress=edit(approved.approvedProgressRaw,a=>a[5]=hash(badWitness));
  x.registry.data['abandon-witness'].set(x.j[3],badWitness);
  x.registry.data['abandon-progress'].set(x.j[3],badProgress);
  await rejectReadback(x,{approvedWitnessRaw:badWitness,approvedProgressRaw:badProgress});
  x.registry.data['abandon-witness'].set(x.j[3],approved.approvedWitnessRaw);
  const badState=edit(approved.approvedProgressRaw,a=>a[6]='retiring');
  x.registry.data['abandon-progress'].set(x.j[3],badState);
  await rejectReadback(x,{...approved,approvedProgressRaw:badState});
 }finally{await x.close();}
});
test('source abandon readback denies missing retained stage and changed active state',async()=>{
 for(const fault of ['stage','active']){
  const x=await abandonFixture({at:'staged'});try{
   const approved=await registerForReadback(x);
   if(fault==='stage')x.db.data['staged-candidate'].clear();
   else x.db.data['vault-record'].get('current').snapshot.envelope='changed';
   await rejectReadback(x,approved);
  }finally{await x.close();}
 }
});
test('source abandon readback independently repeats every external gate after explicit permission',async()=>{
 const x=await abandonFixture();try{
  const approved=await registerForReadback(x),before=data(x),w=writes(x);
  let g=0,m=0,d=0,c=0,v=0,final=0;
  const q=await readback(x,approved,{
   readGenerationFixture:async()=>{g++;return x.generationRaw;},
   readMarkerFixture:async()=>{m++;return x.markerRaw;},
   readDispatchFixture:async()=>{d++;return x.dispatchRaw;},
   readRecoveryFixture:async()=>{c++;return x.copy;},
   verifyRecoveryFixture:async q=>{v++;return x.args.verifyRecoveryFixture(q);},
   authorizeFixture:async q=>{if(q.action==='readback-first-source-abandon'){
    final++;assert.deepEqual([g,m,d,c,v],[2,2,2,2,2]);assert.equal(q.witness,approved.approvedWitnessRaw);
    assert.equal(q.progress,approved.approvedProgressRaw);
   }return q;}}).inspect();
  assert.equal(q.status,'source-abandon-readback-retained');assert.deepEqual([g,m,d,c,v,final],[4,4,4,4,4,1]);
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('source abandon readback blocks final permission races and substitution, no writes',async()=>{
 for(const fault of ['generation','marker','dispatch','copy','registry','owner','deny']){
  const x=await abandonFixture();try{
   const approved=await registerForReadback(x),w=writes(x);let changed=false,final=0;
   const r=readback(x,approved,{
    readGenerationFixture:async()=>changed&&fault==='generation'?null:x.generationRaw,
    readMarkerFixture:async()=>changed&&fault==='marker'?null:x.markerRaw,
    readDispatchFixture:async()=>changed&&fault==='dispatch'?null:x.dispatchRaw,
    readRecoveryFixture:async()=>changed&&fault==='copy'?null:x.copy,
    authorizeFixture:async q=>{if(q.action==='readback-first-source-abandon'){
     changed=true;final++;
     if(fault==='registry')x.registry.data['abandon-progress'].clear();
     if(fault==='owner')x.coordinator.revoke(x.args.handle);
     if(fault==='deny')return {...q};
    }return q;}});
   await assert.rejects(r.inspect());await assert.rejects(r.inspect());
   assert.equal(final,1);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});

const deleteIntent=(x,approved,patch={})=>createFirstSourceAbandonDeleteIntent({...x.args,...approved,...patch});
test('source abandon delete intent changes only progress, retains exact stage and index',async()=>{
 for(const at of ['stage-ahead','staged']){
  const x=await abandonFixture({at,marker:null});try{
   const approved=await registerForReadback(x),before=data(x),w=writes(x);
   const r=deleteIntent(x,approved),q=await r.run(),g=JSON.parse(approved.approvedProgressRaw),next=JSON.parse(q.progress);
   assert.equal(q.status,'source-abandon-delete-intent-recorded');
   assert.notEqual(next[4],g[4]);assert.match(next[4],/^[0-9a-f-]{36}$/);
   g[4]=next[4];g[6]='retiring';g[7][0][3]='delete-intent';
   assert.deepEqual(next,g);
   assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),q.progress);
   assert.deepEqual(x.db.data,before[1]);
   for(const n of abandonStores.filter(n=>n!=='abandon-progress'))assert.deepEqual(x.registry.data[n],before[0][n]);
   assert.deepEqual(writes(x),[w[0]+1,w[1]]);
   assert.equal(x.db.data['staged-candidate'].size,1);assert.equal(x.registry.data['unresolved-index'].size,1);
   await assert.rejects(r.run());await assert.rejects(deleteIntent(x,approved).run());
  }finally{await x.close();}
 }
});
test('source abandon delete intent denies no-stage, including changed prepared and no-change',async()=>{
 for(const changed of [true,false]){
  const x=await abandonFixture({changed});try{
   const approved=await registerForReadback(x),before=data(x),w=writes(x);
   await assert.rejects(async()=>deleteIntent(x,approved).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source abandon delete intent denies missing or foreign retained stage, witness, progress and index',async()=>{
 for(const fault of ['stage','active','witness','progress','index','foreign']){
  const x=await abandonFixture({at:'staged'});try{
   const approved=await registerForReadback(x);
   if(fault==='stage')x.db.data['staged-candidate'].clear();
   if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
   if(fault==='witness')x.registry.data['abandon-witness'].clear();
   if(fault==='progress')x.registry.data['abandon-progress'].set(x.j[3],edit(approved.approvedProgressRaw,a=>a[4]=U(999)));
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   if(fault==='foreign')x.registry.data['journal'].set(U(999),'foreign');
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>deleteIntent(x,approved).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source abandon delete intent binds exact next revision and repeats all gates before CAS',async()=>{
 const x=await abandonFixture({at:'stage-ahead'});try{
  const approved=await registerForReadback(x),before=data(x),w=writes(x);
  let g=0,m=0,d=0,c=0,v=0,final=0,next;
  const r=deleteIntent(x,approved,{
   readGenerationFixture:async()=>{g++;return x.generationRaw;},
   readMarkerFixture:async()=>{m++;return x.markerRaw;},
   readDispatchFixture:async()=>{d++;return x.dispatchRaw;},
   readRecoveryFixture:async()=>{c++;return x.copy;},
   verifyRecoveryFixture:async q=>{v++;return x.args.verifyRecoveryFixture(q);},
   authorizeFixture:async q=>{if(q.action==='record-first-source-abandon-delete-intent'){
    final++;assert.deepEqual([g,m,d,c,v],[2,2,2,2,2]);assert.equal(q.expectedProgress,approved.approvedProgressRaw);
    assert.equal(q.witness,approved.approvedWitnessRaw);assert.equal(q.witnessDigest,hash(q.witness));
    next=q.nextProgress;assert.equal(JSON.parse(next)[7][0][3],'delete-intent');
    assert.deepEqual(data(x),before);
   }return q;}});
  const out=await r.run();assert.equal(out.progress,next);assert.deepEqual([g,m,d,c,v,final],[4,4,4,4,4,1]);
  assert.deepEqual(writes(x),[w[0]+1,w[1]]);assert.deepEqual(x.db.data,before[1]);
 }finally{await x.close();}
});
test('source abandon delete intent blocks external and physical changes or substituted final approval',async()=>{
 for(const fault of ['generation','marker','dispatch','copy','physical','registry','owner','deny']){
  const x=await abandonFixture({at:'staged'});try{
   const approved=await registerForReadback(x),w=writes(x);let changed=false,final=0;
   const r=deleteIntent(x,approved,{
    readGenerationFixture:async()=>changed&&fault==='generation'?null:x.generationRaw,
    readMarkerFixture:async()=>changed&&fault==='marker'?null:x.markerRaw,
    readDispatchFixture:async()=>changed&&fault==='dispatch'?null:x.dispatchRaw,
    readRecoveryFixture:async()=>changed&&fault==='copy'?null:x.copy,
    authorizeFixture:async q=>{if(q.action==='record-first-source-abandon-delete-intent'){
     changed=true;final++;
     if(fault==='registry')x.registry.data['unresolved-index'].clear();
     if(fault==='physical')x.db.data['staged-candidate'].clear();
     if(fault==='owner')x.coordinator.revoke(x.args.handle);
     if(fault==='deny')return {...q};
    }return q;}});
   await assert.rejects(r.run());await assert.rejects(r.run());assert.equal(final,1);
   assert.deepEqual(writes(x),w);assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),approved.approvedProgressRaw);
  }finally{await x.close();}
 }
});
test('source abandon delete intent rolls back failed CAS and never retries same progress',async()=>{
 const x=await abandonFixture({at:'stage-ahead'});try{
  const approved=await registerForReadback(x),before=data(x),w=writes(x);
  x.registry.rejectWrite=(n,method)=>n==='abandon-progress'&&method==='put';
  const r=deleteIntent(x,approved);await assert.rejects(r.run());x.registry.rejectWrite=null;
  await assert.rejects(r.run());await assert.rejects(deleteIntent(x,approved).run());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('source abandon delete intent late owner loss retains exact authorized next progress, no deletion',async()=>{
 const x=await abandonFixture({at:'staged'});try{
  const approved=await registerForReadback(x),before=data(x),w=writes(x);let next;
  x.registry.afterWrite=()=>x.coordinator.revoke(x.args.handle);
  await assert.rejects(deleteIntent(x,approved,{authorizeFixture:async q=>{
   if(q.action==='record-first-source-abandon-delete-intent')next=q.nextProgress;return q;
  }}).run());x.registry.afterWrite=null;
  assert(next);assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),next);
  assert.deepEqual(x.db.data,before[1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  await x.close();const fresh=await x.coordinator.acquire(x.args.profile);
  try{
   const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
   await assert.rejects(async()=>deleteIntent(x,approved,session).run());
   await assert.rejects(async()=>readback(x,approved,session).inspect());
   assert.equal(x.registry.data['unresolved-index'].size,1);assert.equal(x.db.data['staged-candidate'].size,1);
  }finally{await x.coordinator.close(fresh);}
 }finally{x.registry.afterWrite=null;await x.close();}
});
test('source abandon delete intent refuses supplied retiring progress and preexisting next state',async()=>{
 const x=await abandonFixture({at:'stage-ahead'});try{
  const approved=await registerForReadback(x);
  const q=await deleteIntent(x,approved).run(),before=data(x),w=writes(x);
  await assert.rejects(async()=>deleteIntent(x,{...approved,approvedProgressRaw:q.progress}).run());
  await assert.rejects(deleteIntent(x,approved).run());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

async function registeredDeleteIntent(x,{late=false}={}){
 const approved=await registerForReadback(x);let next;
 if(late)x.registry.afterWrite=()=>x.coordinator.revoke(x.args.handle);
 const r=deleteIntent(x,approved,{authorizeFixture:async q=>{
  if(q.action==='record-first-source-abandon-delete-intent')next=q.nextProgress;return q;
 }});
 try{if(late)await assert.rejects(r.run());else await r.run();}finally{x.registry.afterWrite=null;}
 assert(next);
 return {...approved,approvedDeleteIntentRaw:next};
}
const deleteReadback=(x,approved,patch={})=>createFirstSourceAbandonDeleteIntentReadback({...x.args,...approved,...patch});
const removeStage=(x,approved,patch={})=>createFirstSourceAbandonStageRemoval({...x.args,...approved,...patch});
test('source abandon stage removal exact retained and absent readback, only stage deleted',async()=>{
 for(const at of ['staged','stage-ahead']){
  const x=await abandonFixture({at,marker:null});try{
   const approved=await registeredDeleteIntent(x),before=data(x),w=writes(x);
   const digest=hash(approved.approvedWitnessRaw);
   assert.deepEqual(await deleteReadback(x,approved).inspect(),{status:'source-abandon-delete-intent-stage-retained',witnessDigest:digest});
   const r=removeStage(x,approved);
   assert.deepEqual(await r.run(),{status:'source-abandon-stage-removed-unacknowledged',witnessDigest:digest});
   assert.deepEqual(x.registry.data,before[0]);assert.deepEqual(x.db.data,{...before[1],'staged-candidate':new Map()});
   assert.deepEqual(writes(x),[w[0],w[1]+1]);
   assert.deepEqual(await deleteReadback(x,approved).inspect(),{status:'source-abandon-delete-intent-stage-absent',witnessDigest:digest});
   await assert.rejects(r.run());await assert.rejects(removeStage(x,approved).run());
   assert.deepEqual(writes(x),[w[0],w[1]+1]);
  }finally{await x.close();}
 }
});
test('source abandon stage removal requires exact approved committed delete intent, no retained-only removal',async()=>{
 const x=await abandonFixture({at:'staged'});try{
  const approved=await registerForReadback(x),before=data(x),w=writes(x);
  const g=JSON.parse(approved.approvedProgressRaw);g[4]=U(999);g[6]='retiring';g[7][0][3]='delete-intent';
  for(const a of [approved,{...approved,approvedDeleteIntentRaw:JSON.stringify(g)}]){
   await assert.rejects(async()=>deleteReadback(x,a).inspect());await assert.rejects(async()=>removeStage(x,a).run());
  }
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('source abandon delete intent readback after late registry acknowledgment loss under fresh owner',async()=>{
 const x=await abandonFixture({at:'stage-ahead'});try{
  const approved=await registeredDeleteIntent(x,{late:true}),w=writes(x);
  await assert.rejects(async()=>deleteReadback(x,approved).inspect());
  await x.close();const fresh=await x.coordinator.acquire(x.args.profile);
  try{
   const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
   const q=await deleteReadback(x,approved,session).inspect();assert.equal(q.status,'source-abandon-delete-intent-stage-retained');
   assert.deepEqual(writes(x),w);
   await removeStage(x,approved,session).run();assert.deepEqual(writes(x),[w[0],w[1]+1]);
  }finally{await x.coordinator.close(fresh);}
 }finally{await x.close();}
});
test('source abandon stage removal denies wrong stage, active state, receipt, cursor, witness or index',async()=>{
 for(const fault of ['stage','active','receipt','cursor','witness','index']){
  const x=await abandonFixture({at:'staged'});try{
   const approved=await registeredDeleteIntent(x);
   if(fault==='stage')x.db.data['staged-candidate'].get(x.j[5]).snapshot.envelope='changed';
   if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
   if(fault==='receipt')x.db.data.receipt.set(x.j[5],'foreign');
   if(fault==='cursor')x.db.data['source-cursor'].set(x.key,'foreign');
   if(fault==='witness')x.registry.data['abandon-witness'].clear();
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>deleteReadback(x,approved).inspect());
   await assert.rejects(async()=>removeStage(x,approved).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source abandon stage removal blocks altered progress or foreign stage identity even when anchor supplied',async()=>{
 const x=await abandonFixture({at:'staged'});try{
  const approved=await registeredDeleteIntent(x),bad=edit(approved.approvedDeleteIntentRaw,a=>a[7][0][1]=U(999));
  x.registry.data['abandon-progress'].set(x.j[3],bad);const w=writes(x),before=data(x);
  await assert.rejects(async()=>deleteReadback(x,{...approved,approvedDeleteIntentRaw:bad}).inspect());
  await assert.rejects(async()=>removeStage(x,{...approved,approvedDeleteIntentRaw:bad}).run());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('source abandon stage removal rejects final permission races and substitution',async()=>{
 for(const fault of ['generation','marker','dispatch','copy','physical','registry','owner','deny']){
  const x=await abandonFixture({at:'stage-ahead'});try{
   const approved=await registeredDeleteIntent(x),w=writes(x);let changed=false,final=0;
   const r=removeStage(x,approved,{
    readGenerationFixture:async()=>changed&&fault==='generation'?null:x.generationRaw,
    readMarkerFixture:async()=>changed&&fault==='marker'?null:x.markerRaw,
    readDispatchFixture:async()=>changed&&fault==='dispatch'?null:x.dispatchRaw,
    readRecoveryFixture:async()=>changed&&fault==='copy'?null:x.copy,
    authorizeFixture:async q=>{if(q.action==='remove-first-source-abandon-stage'){
     final++;changed=true;assert.equal(q.deleteIntentProgress,approved.approvedDeleteIntentRaw);assert.equal(q.stagePresent,true);
     if(fault==='physical')x.db.data['staged-candidate'].get(x.j[5]).snapshot.envelope='changed';
     if(fault==='registry')x.registry.data['unresolved-index'].clear();
     if(fault==='owner')x.coordinator.revoke(x.args.handle);
     if(fault==='deny')return {...q};
    }return q;}});
   await assert.rejects(r.run());assert.equal(final,1);assert.deepEqual(writes(x),w);
   assert.equal(x.db.data['staged-candidate'].size,1);
  }finally{await x.close();}
 }
});
test('source abandon stage removal rolls back failed delete, no automatic retry',async()=>{
 const x=await abandonFixture({at:'staged'});try{
  const approved=await registeredDeleteIntent(x),before=data(x),w=writes(x);
  x.db.rejectWrite=(n,method)=>n==='staged-candidate'&&method==='delete';
  const r=removeStage(x,approved);await assert.rejects(r.run());x.db.rejectWrite=null;
  await assert.rejects(r.run());await assert.rejects(removeStage(x,approved).run());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  assert.equal((await deleteReadback(x,approved).inspect()).status,'source-abandon-delete-intent-stage-retained');
 }finally{await x.close();}
});
test('source abandon stage removal late owner loss proves absence only by separate fresh readback',async()=>{
 const x=await abandonFixture({at:'staged'});try{
  const approved=await registeredDeleteIntent(x),w=writes(x),before=data(x);
  x.db.afterWrite=()=>x.coordinator.revoke(x.args.handle);
  await assert.rejects(removeStage(x,approved).run());x.db.afterWrite=null;
  assert.deepEqual(x.registry.data,before[0]);assert.deepEqual(x.db.data,{...before[1],'staged-candidate':new Map()});
  assert.deepEqual(writes(x),[w[0],w[1]+1]);
  await x.close();const fresh=await x.coordinator.acquire(x.args.profile);
  try{
   const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
   assert.equal((await deleteReadback(x,approved,session).inspect()).status,'source-abandon-delete-intent-stage-absent');
   await assert.rejects(removeStage(x,approved,session).run());
   assert.deepEqual(writes(x),[w[0],w[1]+1]);assert.equal(x.registry.data['unresolved-index'].size,1);
  }finally{await x.coordinator.close(fresh);}
 }finally{x.db.afterWrite=null;await x.close();}
});

const ackDeleted=(x,approved,patch={})=>createFirstSourceAbandonDeletedAck({...x.args,...approved,...patch});
const deletedReadback=(x,approved,patch={})=>createFirstSourceAbandonDeletedReadback({...x.args,...approved,...patch});
async function removedForAck(x){
 const approved=await registeredDeleteIntent(x);
 await removeStage(x,approved).run();return approved;
}
test('source abandon deleted ACK updates only progress, independent readback retains all reservations',async()=>{
 for(const at of ['staged','stage-ahead']){
  const x=await abandonFixture({at,marker:null});try{
   const approved=await removedForAck(x),before=data(x),w=writes(x);
   const r=ackDeleted(x,approved),q=await r.run(),d=JSON.parse(q.progress),g=JSON.parse(approved.approvedDeleteIntentRaw);
   assert.equal(q.status,'source-abandon-stage-deleted-acknowledged');assert.equal(q.witnessDigest,hash(approved.approvedWitnessRaw));
   assert.notEqual(d[4],g[4]);g[4]=d[4];g[7][0][3]='deleted';assert.deepEqual(d,g);
   assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),q.progress);
   for(const n of abandonStores.filter(n=>n!=='abandon-progress'))assert.deepEqual(x.registry.data[n],before[0][n]);
   assert.deepEqual(x.db.data,before[1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
   assert.deepEqual(await deletedReadback(x,{...approved,approvedDeletedRaw:q.progress}).inspect(),{status:'source-abandon-deleted-readback',witnessDigest:q.witnessDigest});
   await assert.rejects(r.run());await assert.rejects(ackDeleted(x,approved).run());
   assert.equal(x.registry.data['unresolved-index'].size,1);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  }finally{await x.close();}
 }
});
test('source abandon deleted ACK denies retained stage and absent committed intent',async()=>{
 for(const fault of ['retained','missing-intent','missing-witness','missing-index']){
  const x=await abandonFixture({at:'staged'});try{
   const approved=fault==='retained'?await registeredDeleteIntent(x):await removedForAck(x);
   if(fault==='missing-intent')x.registry.data['abandon-progress'].clear();
   if(fault==='missing-witness')x.registry.data['abandon-witness'].clear();
   if(fault==='missing-index')x.registry.data['unresolved-index'].clear();
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>ackDeleted(x,approved).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source abandon deleted ACK denies altered physical baseline, receipt and cursor',async()=>{
 for(const fault of ['active','receipt','cursor']){
  const x=await abandonFixture({at:'staged'});try{
   const approved=await removedForAck(x);
   if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
   if(fault==='receipt')x.db.data.receipt.set(x.j[5],'foreign');
   if(fault==='cursor')x.db.data['source-cursor'].set(x.key,'foreign');
   const before=data(x),w=writes(x);
   await assert.rejects(ackDeleted(x,approved).run());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source abandon deleted ACK binds exact next revision and repeats fresh evidence before and after CAS',async()=>{
 const x=await abandonFixture({at:'stage-ahead'});try{
  const approved=await removedForAck(x),before=data(x),w=writes(x);let g=0,m=0,d=0,c=0,v=0,final=0,next;
  const r=ackDeleted(x,approved,{
   readGenerationFixture:async()=>{g++;return x.generationRaw;},
   readMarkerFixture:async()=>{m++;return x.markerRaw;},
   readDispatchFixture:async()=>{d++;return x.dispatchRaw;},
   readRecoveryFixture:async()=>{c++;return x.copy;},
   verifyRecoveryFixture:async q=>{v++;return x.args.verifyRecoveryFixture(q);},
   authorizeFixture:async q=>{if(q.action==='ack-first-source-abandon-stage-deleted'){
    final++;assert.deepEqual([g,m,d,c,v],[2,2,2,2,2]);
    assert.equal(q.stagePresent,false);assert.equal(q.deleteIntentProgress,approved.approvedDeleteIntentRaw);
    next=q.nextDeletedProgress;assert.equal(JSON.parse(next)[7][0][3],'deleted');assert.deepEqual(data(x),before);
   }return q;}});
  const out=await r.run();assert.equal(out.progress,next);assert.deepEqual([g,m,d,c,v,final],[6,6,6,6,6,1]);
  assert.deepEqual(writes(x),[w[0]+1,w[1]]);assert.deepEqual(x.db.data,before[1]);
 }finally{await x.close();}
});
test('source abandon deleted ACK blocks permission races and substituted approval',async()=>{
 for(const fault of ['generation','marker','dispatch','copy','physical','registry','owner','deny']){
  const x=await abandonFixture({at:'staged'});try{
   const approved=await removedForAck(x),w=writes(x);let changed=false,final=0;
   const r=ackDeleted(x,approved,{
    readGenerationFixture:async()=>changed&&fault==='generation'?null:x.generationRaw,
    readMarkerFixture:async()=>changed&&fault==='marker'?null:x.markerRaw,
    readDispatchFixture:async()=>changed&&fault==='dispatch'?null:x.dispatchRaw,
    readRecoveryFixture:async()=>changed&&fault==='copy'?null:x.copy,
    authorizeFixture:async q=>{if(q.action==='ack-first-source-abandon-stage-deleted'){
     changed=true;final++;
     if(fault==='physical')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
     if(fault==='registry')x.registry.data['unresolved-index'].clear();
     if(fault==='owner')x.coordinator.revoke(x.args.handle);
     if(fault==='deny')return {...q};
    }return q;}});
   await assert.rejects(r.run());await assert.rejects(r.run());assert.equal(final,1);
   assert.deepEqual(writes(x),w);assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),approved.approvedDeleteIntentRaw);
  }finally{await x.close();}
 }
});
test('source abandon deleted ACK rolls back failed CAS and never retries same progress',async()=>{
 const x=await abandonFixture({at:'stage-ahead'});try{
  const approved=await removedForAck(x),before=data(x),w=writes(x);
  x.registry.rejectWrite=(n,method)=>n==='abandon-progress'&&method==='put';
  const r=ackDeleted(x,approved);await assert.rejects(r.run());x.registry.rejectWrite=null;
  await assert.rejects(r.run());await assert.rejects(ackDeleted(x,approved).run());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('source abandon deleted ACK late owner loss requires fresh exact committed readback',async()=>{
 const x=await abandonFixture({at:'staged'});try{
  const approved=await removedForAck(x),w=writes(x);let next;
  x.registry.afterWrite=()=>x.coordinator.revoke(x.args.handle);
  await assert.rejects(ackDeleted(x,approved,{authorizeFixture:async q=>{
   if(q.action==='ack-first-source-abandon-stage-deleted')next=q.nextDeletedProgress;return q;
  }}).run());x.registry.afterWrite=null;
  assert(next);assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),next);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  await x.close();const fresh=await x.coordinator.acquire(x.args.profile);
  try{
   const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
   const q=await deletedReadback(x,{...approved,approvedDeletedRaw:next},session).inspect();
   assert.equal(q.status,'source-abandon-deleted-readback');
   await assert.rejects(ackDeleted(x,approved,session).run());assert.equal(x.registry.data['unresolved-index'].size,1);
   assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  }finally{await x.coordinator.close(fresh);}
 }finally{x.registry.afterWrite=null;await x.close();}
});
test('source abandon deleted readback rejects unapproved or altered revision and changed evidence',async()=>{
 const x=await abandonFixture({at:'staged'});try{
  const approved=await removedForAck(x),q=await ackDeleted(x,approved).run(),w=writes(x);
  await assert.rejects(async()=>deletedReadback(x,approved).inspect());
  await assert.rejects(async()=>deletedReadback(x,{...approved,approvedDeletedRaw:edit(q.progress,a=>a[4]=U(999))}).inspect());
  await assert.rejects(async()=>deletedReadback(x,{...approved,approvedDeletedRaw:edit(q.progress,a=>a[6]='retired')}).inspect());
  let changed=false;
  await assert.rejects(deletedReadback(x,{...approved,approvedDeletedRaw:q.progress},{
   readMarkerFixture:async()=>changed?null:x.markerRaw,
   authorizeFixture:async r=>{if(r.action==='readback-first-source-abandon-deleted')changed=true;return r;}
  }).inspect());
  assert.deepEqual(writes(x),w);assert.equal(x.registry.data['unresolved-index'].size,1);
 }finally{await x.close();}
});

const archiveStores=['abandon-archive',...abandonStores];
async function archiveFixture(opts={},ready=true){
 const x=await abandonFixture(opts);
 try{
  const approved=await removedForAck(x);
  const q=ready?await ackDeleted(x,approved).run():null;
  // Explicit isolated preprovisioning with captured bytes, not a DB upgrade.
  const registry=new Db(registryName,archiveStores,Object.fromEntries(abandonStores.map(n=>[n,[...x.registry.data[n]]])));
  return {...x,registry,approved:{...approved,approvedDeletedRaw:q?.progress},args:{...x.args,db:registry,archiveFixture:true}};
 }catch(e){await x.close();throw e;}
}
const retireAbandon=(x,patch={})=>createFirstSourceAbandonRetirement({...x.args,...x.approved,...patch});
const retiredAbandon=(x,raw,patch={})=>createFirstSourceAbandonRetiredReadback({...x.args,...x.approved,approvedRetiredRaw:raw,...patch});
test('source abandon retirement atomically archives exact terminal bytes, retains witness and physical baseline',async()=>{
 for(const at of ['staged','stage-ahead']){
  const x=await archiveFixture({at,marker:null});try{
   const before=data(x),w=writes(x),r=retireAbandon(x),q=await r.run(),g=JSON.parse(x.approved.approvedDeletedRaw),t=JSON.parse(q.progress);
   assert.equal(q.status,'source-abandon-retired');assert.notEqual(t[4],g[4]);g[4]=t[4];g[6]='retired';assert.deepEqual(t,g);
   assert.equal(x.registry.data['abandon-archive'].get(x.j[3]),x.args.terminalIntent);
   assert.equal(JSON.parse(x.approved.approvedWitnessRaw)[9],hash(x.args.terminalIntent));
   assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),q.progress);
   assert.equal(x.registry.data['source-intent'].size,0);assert.equal(x.registry.data['unresolved-index'].size,0);
   for(const n of archiveStores.filter(n=>!['abandon-archive','abandon-progress','source-intent','unresolved-index'].includes(n)))assert.deepEqual(x.registry.data[n],before[0][n]);
   assert.deepEqual(x.db.data,before[1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
   assert.deepEqual(await retiredAbandon(x,q.progress).inspect(),{status:'source-abandon-retired-readback',witnessDigest:q.witnessDigest});
   await assert.rejects(r.run());await assert.rejects(retireAbandon(x).run());
   assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  }finally{await x.close();}
 }
});
test('source abandon retirement denies missing deleted ACK or unapproved inventory',async()=>{
 const x=await archiveFixture({at:'staged'},false);try{
  const before=data(x),w=writes(x);
  await assert.rejects(async()=>retireAbandon(x).run());
  await assert.rejects(async()=>retireAbandon(x,{archiveFixture:false}).run());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('source abandon retirement denies duplicate or foreign archive, missing witness/index, drifted active or stage',async()=>{
 for(const fault of ['duplicate','foreign','witness','index','active','stage']){
  const x=await archiveFixture({at:'staged'});try{
   if(fault==='duplicate')x.registry.data['abandon-archive'].set(x.j[3],x.args.terminalIntent);
   if(fault==='foreign')x.registry.data['abandon-archive'].set(U(999),'foreign');
   if(fault==='witness')x.registry.data['abandon-witness'].clear();
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
   if(fault==='stage')x.db.data['staged-candidate'].set(x.j[5],'foreign');
   const before=data(x),w=writes(x);
   await assert.rejects(retireAbandon(x).run());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source abandon retirement binds exact archive and new progress with repeated fresh authority checks',async()=>{
 const x=await archiveFixture({at:'stage-ahead'});try{
  const before=data(x),w=writes(x);let g=0,m=0,d=0,c=0,v=0,final=0,next;
  const r=retireAbandon(x,{
   readGenerationFixture:async()=>{g++;return x.generationRaw;},
   readMarkerFixture:async()=>{m++;return x.markerRaw;},
   readDispatchFixture:async()=>{d++;return x.dispatchRaw;},
   readRecoveryFixture:async()=>{c++;return x.copy;},
   verifyRecoveryFixture:async q=>{v++;return x.args.verifyRecoveryFixture(q);},
   authorizeFixture:async q=>{if(q.action==='retire-first-source-abandon'){
    final++;assert.deepEqual([g,m,d,c,v],[2,2,2,2,2]);
    assert.equal(q.archiveKey,x.j[3]);assert.equal(q.archiveRaw,x.args.terminalIntent);assert.equal(q.archiveDigest,hash(q.archiveRaw));
    assert.equal(q.deletedProgress,x.approved.approvedDeletedRaw);next=q.nextRetiredProgress;
    assert.equal(JSON.parse(next)[6],'retired');assert.deepEqual(data(x),before);
   }return q;}});
  const out=await r.run();assert.equal(out.progress,next);assert.deepEqual([g,m,d,c,v,final],[6,6,6,6,6,1]);
  assert.deepEqual(writes(x),[w[0]+1,w[1]]);
 }finally{await x.close();}
});
test('source abandon retirement blocks changed evidence and substituted permission before CAS',async()=>{
 for(const fault of ['generation','marker','dispatch','copy','physical','registry','owner','deny']){
  const x=await archiveFixture({at:'staged'});try{
   const w=writes(x);let changed=false,final=0;
   const r=retireAbandon(x,{
    readGenerationFixture:async()=>changed&&fault==='generation'?null:x.generationRaw,
    readMarkerFixture:async()=>changed&&fault==='marker'?null:x.markerRaw,
    readDispatchFixture:async()=>changed&&fault==='dispatch'?null:x.dispatchRaw,
    readRecoveryFixture:async()=>changed&&fault==='copy'?null:x.copy,
    authorizeFixture:async q=>{if(q.action==='retire-first-source-abandon'){
     changed=true;final++;
     if(fault==='physical')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
     if(fault==='registry')x.registry.data['abandon-archive'].set(U(999),'foreign');
     if(fault==='owner')x.coordinator.revoke(x.args.handle);
     if(fault==='deny')return {...q};
    }return q;}});
   await assert.rejects(r.run());await assert.rejects(r.run());assert.equal(final,1);
   assert.deepEqual(writes(x),w);assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),x.approved.approvedDeletedRaw);
   assert.equal(x.registry.data['unresolved-index'].size,1);
  }finally{await x.close();}
 }
});
test('source abandon retirement rolls back each failed registry operation, never automatically retries',async()=>{
 for(const [store,method] of [['abandon-progress','put'],['abandon-archive','add'],['source-intent','delete'],['unresolved-index','delete']]){
  const x=await archiveFixture({at:'stage-ahead'});try{
   const before=data(x),w=writes(x);
   x.registry.rejectWrite=(n,m)=>n===store&&m===method;
   const r=retireAbandon(x);await assert.rejects(r.run());x.registry.rejectWrite=null;
   await assert.rejects(r.run());await assert.rejects(retireAbandon(x).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source abandon retirement late owner loss requires fresh readback of exact archive and retired bytes',async()=>{
 const x=await archiveFixture({at:'staged'});try{
  const w=writes(x),before=data(x);let next;
  x.registry.afterWrite=()=>x.coordinator.revoke(x.args.handle);
  await assert.rejects(retireAbandon(x,{authorizeFixture:async q=>{
   if(q.action==='retire-first-source-abandon')next=q.nextRetiredProgress;return q;
  }}).run());x.registry.afterWrite=null;
  assert(next);assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),next);
  assert.equal(x.registry.data['abandon-archive'].get(x.j[3]),x.args.terminalIntent);assert.deepEqual(x.db.data,before[1]);
  await x.close();const fresh=await x.coordinator.acquire(x.args.profile);
  try{
   const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
   assert.equal((await retiredAbandon(x,next,session).inspect()).status,'source-abandon-retired-readback');
   await assert.rejects(retireAbandon(x,session).run());assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  }finally{await x.coordinator.close(fresh);}
 }finally{x.registry.afterWrite=null;await x.close();}
});
test('source abandon retired readback rejects altered history and old registry admission remains closed',async()=>{
 const x=await archiveFixture({at:'staged'});try{
  const q=await retireAbandon(x).run(),w=writes(x);
  await assert.rejects(async()=>retiredAbandon(x,edit(q.progress,a=>a[4]=U(999))).inspect());
  await assert.rejects(async()=>createSourceIntentRegistry({...x.args,archiveFixture:undefined}));
  await assert.rejects(async()=>createSourceIntentRegistry({...x.args,archiveFixture:undefined,abandonInspection:true}));
  x.registry.data['abandon-archive'].set(x.j[3],edit(x.args.terminalIntent,a=>a[4]=U(999)));
  await assert.rejects(retiredAbandon(x,q.progress).inspect());
  assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

async function noStageArchiveFixture(opts={}){
 const x=await abandonFixture(opts);
 try{
  const approved=await registerForReadback(x);
  const registry=new Db(registryName,archiveStores,Object.fromEntries(abandonStores.map(n=>[n,[...x.registry.data[n]]])));
  return {...x,registry,approved,args:{...x.args,db:registry,archiveFixture:true}};
 }catch(e){await x.close();throw e;}
}
const retireNoStage=(x,patch={})=>createFirstSourceAbandonNoStageRetirement({...x.args,...x.approved,...patch});
const retiredNoStage=(x,raw,patch={})=>createFirstSourceAbandonNoStageRetiredReadback({...x.args,...x.approved,approvedRetiredRaw:raw,...patch});
test('source abandon no-stage retirement preserves exact archive for prepared changed and no-change',async()=>{
 for(const changed of [true,false]){
  const x=await noStageArchiveFixture({changed,marker:null});try{
   const before=data(x),w=writes(x),r=retireNoStage(x),q=await r.run();
   const g=JSON.parse(x.approved.approvedProgressRaw),t=JSON.parse(q.progress);
   assert.equal(q.status,'source-abandon-no-stage-retired');assert.notEqual(t[4],g[4]);
   g[4]=t[4];g[6]='retired';assert.deepEqual(t,g);assert.deepEqual(t[7],[]);
   assert.equal(x.registry.data['abandon-archive'].get(x.j[3]),x.args.terminalIntent);
   assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),q.progress);
   assert.equal(x.registry.data['source-intent'].size,0);assert.equal(x.registry.data['unresolved-index'].size,0);
   for(const n of archiveStores.filter(n=>!['abandon-archive','abandon-progress','source-intent','unresolved-index'].includes(n)))assert.deepEqual(x.registry.data[n],before[0][n]);
   assert.deepEqual(x.db.data,before[1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
   assert.deepEqual(await retiredNoStage(x,q.progress).inspect(),{status:'source-abandon-no-stage-retired-readback',witnessDigest:q.witnessDigest});
   await assert.rejects(r.run());await assert.rejects(retireNoStage(x).run());
   assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  }finally{await x.close();}
 }
});
test('source abandon no-stage retirement rejects staged or stage-ahead witnesses even if physical stage disappears',async()=>{
 for(const at of ['staged','stage-ahead']){
  const x=await noStageArchiveFixture({at});try{
   x.db.data['staged-candidate'].clear();const before=data(x),w=writes(x);
   await assert.rejects(async()=>retireNoStage(x).run());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source abandon no-stage retirement denies missing or fabricated proof and existing archive',async()=>{
 for(const fault of ['witness','index','archive','fabricated-delete','fabricated-ack','active','stage']){
  const x=await noStageArchiveFixture({changed:true});try{
   const patch={};
   if(fault==='witness')x.registry.data['abandon-witness'].clear();
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   if(fault==='archive')x.registry.data['abandon-archive'].set(x.j[3],x.args.terminalIntent);
   if(fault==='fabricated-delete')patch.approvedDeleteIntentRaw=x.approved.approvedProgressRaw;
   if(fault==='fabricated-ack')patch.approvedDeletedRaw=x.approved.approvedProgressRaw;
   if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
   if(fault==='stage')x.db.data['staged-candidate'].set(x.j[5],'foreign');
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>retireNoStage(x,patch).run());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source abandon no-stage retirement binds positive absence, exact archive and next revision with fresh checks',async()=>{
 const x=await noStageArchiveFixture({changed:false});try{
  const before=data(x),w=writes(x);let g=0,m=0,d=0,c=0,v=0,final=0,next;
  const r=retireNoStage(x,{
   readGenerationFixture:async()=>{g++;return x.generationRaw;},
   readMarkerFixture:async()=>{m++;return x.markerRaw;},
   readDispatchFixture:async()=>{d++;return x.dispatchRaw;},
   readRecoveryFixture:async()=>{c++;return x.copy;},
   verifyRecoveryFixture:async q=>{v++;return x.args.verifyRecoveryFixture(q);},
   authorizeFixture:async q=>{if(q.action==='retire-first-source-abandon-no-stage'){
    final++;assert.deepEqual([g,m,d,c,v],[2,2,2,2,2]);assert.equal(q.positiveNoStage,true);assert.equal(q.stagePresent,false);
    assert.equal(q.deleteIntentProgress,undefined);assert.equal(q.deletedProgress,undefined);
    assert.equal(q.archiveRaw,x.args.terminalIntent);assert.equal(q.archiveDigest,hash(q.archiveRaw));
    assert.equal(q.progress,x.approved.approvedProgressRaw);next=q.nextRetiredProgress;
    assert.deepEqual(JSON.parse(next)[7],[]);assert.deepEqual(data(x),before);
   }return q;}});
  const out=await r.run();assert.equal(out.progress,next);assert.deepEqual([g,m,d,c,v,final],[6,6,6,6,6,1]);
  assert.deepEqual(writes(x),[w[0]+1,w[1]]);
 }finally{await x.close();}
});
test('source abandon no-stage retirement blocks authority and physical races before CAS',async()=>{
 for(const fault of ['generation','marker','dispatch','copy','physical','registry','owner','deny']){
  const x=await noStageArchiveFixture({changed:true});try{
   const w=writes(x);let changed=false,final=0;
   const r=retireNoStage(x,{
    readGenerationFixture:async()=>changed&&fault==='generation'?null:x.generationRaw,
    readMarkerFixture:async()=>changed&&fault==='marker'?null:x.markerRaw,
    readDispatchFixture:async()=>changed&&fault==='dispatch'?null:x.dispatchRaw,
    readRecoveryFixture:async()=>changed&&fault==='copy'?null:x.copy,
    authorizeFixture:async q=>{if(q.action==='retire-first-source-abandon-no-stage'){
     changed=true;final++;
     if(fault==='physical')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
     if(fault==='registry')x.registry.data['abandon-archive'].set(U(999),'foreign');
     if(fault==='owner')x.coordinator.revoke(x.args.handle);
     if(fault==='deny')return {...q};
    }return q;}});
   await assert.rejects(r.run());await assert.rejects(r.run());assert.equal(final,1);
   assert.deepEqual(writes(x),w);assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),x.approved.approvedProgressRaw);
   assert.equal(x.registry.data['unresolved-index'].size,1);
  }finally{await x.close();}
 }
});
test('source abandon no-stage retirement rolls back each registry write without retry',async()=>{
 for(const [store,method] of [['abandon-progress','put'],['abandon-archive','add'],['source-intent','delete'],['unresolved-index','delete']]){
  const x=await noStageArchiveFixture({changed:false});try{
   const before=data(x),w=writes(x);x.registry.rejectWrite=(n,m)=>n===store&&m===method;
   const r=retireNoStage(x);await assert.rejects(r.run());x.registry.rejectWrite=null;
   await assert.rejects(r.run());await assert.rejects(retireNoStage(x).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('source abandon no-stage retirement late owner loss requires independent exact readback',async()=>{
 const x=await noStageArchiveFixture({changed:true});try{
  const w=writes(x),before=data(x);let next;
  x.registry.afterWrite=()=>x.coordinator.revoke(x.args.handle);
  await assert.rejects(retireNoStage(x,{authorizeFixture:async q=>{
   if(q.action==='retire-first-source-abandon-no-stage')next=q.nextRetiredProgress;return q;
  }}).run());x.registry.afterWrite=null;
  assert(next);assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),next);
  assert.equal(x.registry.data['abandon-archive'].get(x.j[3]),x.args.terminalIntent);
  assert.deepEqual(x.db.data,before[1]);
  await x.close();const fresh=await x.coordinator.acquire(x.args.profile);
  try{
   const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
   assert.equal((await retiredNoStage(x,next,session).inspect()).status,'source-abandon-no-stage-retired-readback');
   await assert.rejects(retireNoStage(x,session).run());assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  }finally{await x.coordinator.close(fresh);}
 }finally{x.registry.afterWrite=null;await x.close();}
});
test('source abandon no-stage retired readback rejects altered history and retained-stage admission remains separate',async()=>{
 const x=await noStageArchiveFixture({changed:false});try{
  const q=await retireNoStage(x).run(),w=writes(x);
  await assert.rejects(async()=>retiredNoStage(x,edit(q.progress,a=>a[4]=U(999))).inspect());
  await assert.rejects(async()=>retiredAbandon(x,q.progress).inspect());
  await assert.rejects(async()=>createSourceIntentRegistry({...x.args,archiveFixture:undefined}));
  x.registry.data['abandon-archive'].set(x.j[3],edit(x.args.terminalIntent,a=>a[4]=U(999)));
  await assert.rejects(retiredNoStage(x,q.progress).inspect());assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

const subsequentAbandon=(x,patch={})=>createSubsequentSourceAbandonRegistration({...x.args,...patch});
test('subsequent source abandon registers exact witness and prior cursor for prepared changed/no-change',async()=>{
 for(const changed of [true,false]){
  const x=await abandonFixture({subsequent:true,changed,marker:null});try{
   const before=data(x),w=writes(x),j=x.j,r=subsequentAbandon(x),out=await r.run();
   const recordDigest=hash(tuple('h1-prestate',j[10],'active',j[19],j[20],null,j[21],null));
   const witness=tuple('h1-abandon-witness','source',j[6],j[7],j[8],j[3],j[4],hash(x.args.terminalIntent),
    [[j[9],j[10],j[5],recordDigest,null,null,null,null,null,null,null,j[17],j[21]]]);
   assert.equal(out.witnessDigest,hash(witness));assert.equal(x.registry.data['abandon-witness'].get(j[3]),witness);
   assert.deepEqual(JSON.parse(x.registry.data['abandon-progress'].get(j[3])).slice(5),[hash(witness),'prepared',[]]);
   assert.deepEqual(x.db.data,before[1]);
   for(const n of abandonStores.filter(n=>!['abandon-progress','abandon-witness'].includes(n)))assert.deepEqual(x.registry.data[n],before[0][n]);
   assert.deepEqual(writes(x),[w[0]+1,w[1]]);
   await assert.rejects(r.run());await assert.rejects(subsequentAbandon(x).run());
  }finally{await x.close();}
 }
});
test('subsequent source abandon retains exact owned stage, prior anchors and receipts',async()=>{
 for(const at of ['staged','stage-ahead']){
  const x=await abandonFixture({subsequent:true,at});try{
   const before=data(x),w=writes(x),j=x.j,out=await subsequentAbandon(x).run();
   const witness=JSON.parse(x.registry.data['abandon-witness'].get(j[3]));
   const stageDigest=hash(tuple('h1-stage',j[3],j[9],j[5],j[22],j[19],j[23],j[20],j[24]));
   assert.equal(witness[10][0][5],stageDigest);assert.equal(witness[10][0][11],j[17]);
   assert.deepEqual(JSON.parse(x.registry.data['abandon-progress'].get(j[3])).slice(5),[out.witnessDigest,'prepared',[[j[10],j[5],stageDigest,'retained']]]);
   assert.deepEqual(x.db.data,before[1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
   for(const n of ['completion-progress','completion-witness','scope-anchor','vault-anchor','unresolved-index','source-intent'])assert.deepEqual(x.registry.data[n],before[0][n]);
  }finally{await x.close();}
 }
});
test('subsequent source abandon rejects missing or altered prior history, cursor or actual retained receipt',async()=>{
 for(const fault of ['prior','anchor','witness','progress','cursor','receipt','index']){
  const x=await abandonFixture({subsequent:true});try{
   const patch={};
   if(fault==='prior')patch.priorRegistryRaw=null;
   if(fault==='anchor')x.registry.data['vault-anchor'].clear();
   if(fault==='witness')x.registry.data['completion-witness'].clear();
   if(fault==='progress')x.registry.data['completion-progress'].clear();
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   if(fault==='receipt')x.db.data['source-receipt'].clear();
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>subsequentAbandon(x,patch).run());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source abandon inspection inventory never admits or acknowledges',async()=>{
 const x=await abandonFixture({subsequent:true,at:'stage-ahead'});try{
  const w=writes(x),before=data(x),args={...x.args,subsequentAbandonInspection:true};
  const r=await createSubsequentSourceIntentRegistry(args);
  assert.equal((await r.inspect(x.args.terminalIntent)).fact,1);
  await assert.rejects(r.admit());await assert.rejects(r.acknowledge(x.args.terminalIntent));
  const a=await createSubsequentSourceAdmission(args);await assert.rejects(a.run());
  await assert.rejects(async()=>createSubsequentSourceIntentRegistry(x.args));
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('subsequent source abandon exact permission binds prior history and repeats evidence',async()=>{
 const x=await abandonFixture({subsequent:true,at:'staged'});try{
  const before=data(x),w=writes(x);let g=0,m=0,d=0,c=0,v=0,final=0;
  const r=subsequentAbandon(x,{
   readGenerationFixture:async()=>{g++;return x.generationRaw;},
   readMarkerFixture:async()=>{m++;return x.markerRaw;},
   readDispatchFixture:async()=>{d++;return x.dispatchRaw;},
   readRecoveryFixture:async()=>{c++;return x.copy;},
   verifyRecoveryFixture:async q=>{v++;return x.args.verifyRecoveryFixture(q);},
   authorizeFixture:async q=>{if(q.action==='register-subsequent-source-abandon'){
    final++;assert.deepEqual([g,m,d,c,v],[2,2,2,2,2]);
    assert.equal(q.priorRegistryRaw,x.args.priorRegistryRaw);assert.equal(q.priorPhysicalRaw,x.args.priorPhysicalRaw);
    assert.equal(q.priorCursorRaw,x.args.priorCursorRaw);assert.equal(JSON.parse(q.witness)[10][0][11],hash(q.priorCursorRaw));
    assert.deepEqual(data(x),before);
   }return q;}});
  await r.run();assert.deepEqual([g,m,d,c,v,final],[4,4,4,4,4,1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
 }finally{await x.close();}
});
test('subsequent source abandon denies permission races in historical and recovery evidence',async()=>{
 for(const fault of ['history','receipt','marker','copy','owner','deny']){
  const x=await abandonFixture({subsequent:true});try{
   let changed=false,final=0;const w=writes(x);
   const r=subsequentAbandon(x,{
    readMarkerFixture:async()=>changed&&fault==='marker'?null:x.markerRaw,
    readRecoveryFixture:async()=>changed&&fault==='copy'?null:x.copy,
    authorizeFixture:async q=>{if(q.action==='register-subsequent-source-abandon'){
     changed=true;final++;
     if(fault==='history')x.registry.data['completion-witness'].clear();
     if(fault==='receipt')x.db.data['source-receipt'].clear();
     if(fault==='owner')x.coordinator.revoke(x.args.handle);
     if(fault==='deny')return {...q};
    }return q;}});
   await assert.rejects(r.run());assert.equal(final,1);assert.deepEqual(writes(x),w);
   assert.equal(x.registry.data['abandon-witness'].size,0);assert.equal(x.registry.data['unresolved-index'].size,1);
  }finally{await x.close();}
 }
});
test('subsequent source abandon rolls back both possible ADD faults without retry',async()=>{
 for(const store of ['abandon-witness','abandon-progress']){
  const x=await abandonFixture({subsequent:true,at:'staged'});try{
   const before=data(x),w=writes(x);x.registry.rejectWrite=(n,m)=>n===store&&m==='add';
   const r=subsequentAbandon(x);await assert.rejects(r.run());x.registry.rejectWrite=null;
   await assert.rejects(r.run());await assert.rejects(subsequentAbandon(x).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source abandon late owner loss keeps original intent, index and history, blocks retry',async()=>{
 const x=await abandonFixture({subsequent:true,at:'staged'});try{
  const before=data(x),w=writes(x);let approval;
  x.registry.afterWrite=()=>x.coordinator.revoke(x.args.handle);
  await assert.rejects(subsequentAbandon(x,{authorizeFixture:async q=>{if(q.action==='register-subsequent-source-abandon')approval=q;return q;}}).run());
  x.registry.afterWrite=null;assert(approval);
  assert.equal(x.registry.data['abandon-witness'].get(x.j[3]),approval.witness);
  assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),approval.progress);
  assert.deepEqual(x.db.data,before[1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  for(const n of abandonStores.filter(n=>!['abandon-progress','abandon-witness'].includes(n)))assert.deepEqual(x.registry.data[n],before[0][n]);
  await x.close();const fresh=await x.coordinator.acquire(x.args.profile);
  try{await assert.rejects(subsequentAbandon(x,{handle:fresh,epoch:x.coordinator.inspect(fresh).epoch}).run());}
  finally{await x.coordinator.close(fresh);}
 }finally{x.registry.afterWrite=null;await x.close();}
});

async function registerSubsequentForReadback(x,{late=false,failStore=null}={}){
 let approval;
 const a=subsequentAbandon(x,{authorizeFixture:async q=>{if(q.action==='register-subsequent-source-abandon')approval=q;return q;}});
 if(late)x.registry.afterWrite=()=>x.coordinator.revoke(x.args.handle);
 if(failStore)x.registry.rejectWrite=(n,m)=>n===failStore&&m==='add';
 try{
  if(late||failStore)await assert.rejects(a.run());else await a.run();
 }finally{x.registry.afterWrite=null;x.registry.rejectWrite=null;}
 assert(approval);return {approvedWitnessRaw:approval.witness,approvedProgressRaw:approval.progress};
}
const subsequentReadback=(x,approved,patch={})=>createSubsequentSourceAbandonReadback({...x.args,...approved,...patch});
test('subsequent source abandon readback validates prepared changed/no-change and retained stages without mutation',async()=>{
 for(const opts of [{changed:true},{changed:false},{at:'stage-ahead',marker:null},{at:'staged'}]){
  const x=await abandonFixture({subsequent:true,...opts});try{
   const approved=await registerSubsequentForReadback(x),before=data(x),w=writes(x),r=subsequentReadback(x,approved);
   assert.deepEqual(await r.inspect(),{status:'subsequent-source-abandon-readback-retained',witnessDigest:hash(approved.approvedWitnessRaw)});
   assert.deepEqual(Object.keys(r),['inspect']);await assert.rejects(r.inspect());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source abandon readback recovers late commit with fresh owner, no retry',async()=>{
 const x=await abandonFixture({subsequent:true,at:'staged'});try{
  const approved=await registerSubsequentForReadback(x,{late:true}),before=data(x),w=writes(x);
  await assert.rejects(async()=>subsequentReadback(x,approved).inspect());
  await x.close();const fresh=await x.coordinator.acquire(x.args.profile);
  try{
   const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
   assert.equal((await subsequentReadback(x,approved,session).inspect()).witnessDigest,hash(approved.approvedWitnessRaw));
   await assert.rejects(subsequentAbandon(x,session).run());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.coordinator.close(fresh);}
 }finally{await x.close();}
});
test('subsequent source abandon readback refuses rolled-back and partial committed pairs',async()=>{
 for(const fault of ['rollback','missing-witness','missing-progress']){
  const x=await abandonFixture({subsequent:true});try{
   const approved=await registerSubsequentForReadback(x,fault==='rollback'?{failStore:'abandon-progress'}:{});
   if(fault==='missing-witness')x.registry.data['abandon-witness'].clear();
   if(fault==='missing-progress')x.registry.data['abandon-progress'].clear();
   const before=data(x),w=writes(x);
   await assert.rejects(subsequentReadback(x,approved).inspect());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source abandon readback rejects altered history, cursor, receipts and missing stage',async()=>{
 for(const fault of ['prior','anchor','history','progress','cursor','receipt','stage','index']){
  const x=await abandonFixture({subsequent:true,at:'staged'});try{
   const approved=await registerSubsequentForReadback(x),patch={};
   if(fault==='prior')patch.priorRegistryRaw=null;
   if(fault==='anchor')x.registry.data['vault-anchor'].clear();
   if(fault==='history')x.registry.data['completion-witness'].clear();
   if(fault==='progress')x.registry.data['completion-progress'].clear();
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   if(fault==='receipt')x.db.data['source-receipt'].clear();
   if(fault==='stage')x.db.data['staged-candidate'].clear();
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>subsequentReadback(x,approved,patch).inspect());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source abandon readback rejects matching but invalid supplied witness or aliased historical progress',async()=>{
 for(const fault of ['cursor','revision']){
  const x=await abandonFixture({subsequent:true});try{
   const approved=await registerSubsequentForReadback(x);
   if(fault==='cursor'){
    approved.approvedWitnessRaw=edit(approved.approvedWitnessRaw,a=>a[10][0][11]=null);
    approved.approvedProgressRaw=edit(approved.approvedProgressRaw,a=>a[5]=hash(approved.approvedWitnessRaw));
   }else{
    const old=JSON.parse([...x.registry.data['completion-progress'].values()][0])[4];
    approved.approvedProgressRaw=edit(approved.approvedProgressRaw,a=>a[4]=old);
   }
   x.registry.data['abandon-witness'].set(x.j[3],approved.approvedWitnessRaw);
   x.registry.data['abandon-progress'].set(x.j[3],approved.approvedProgressRaw);
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>subsequentReadback(x,approved).inspect());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source abandon readback binds prior bytes and repeats every evidence gate',async()=>{
 const x=await abandonFixture({subsequent:true,at:'stage-ahead'});try{
  const approved=await registerSubsequentForReadback(x),before=data(x),w=writes(x);let g=0,m=0,d=0,c=0,v=0,final=0;
  const r=subsequentReadback(x,approved,{
   readGenerationFixture:async()=>{g++;return x.generationRaw;},
   readMarkerFixture:async()=>{m++;return x.markerRaw;},
   readDispatchFixture:async()=>{d++;return x.dispatchRaw;},
   readRecoveryFixture:async()=>{c++;return x.copy;},
   verifyRecoveryFixture:async q=>{v++;return x.args.verifyRecoveryFixture(q);},
   authorizeFixture:async q=>{if(q.action==='readback-subsequent-source-abandon'){
    final++;assert.deepEqual([g,m,d,c,v],[2,2,2,2,2]);
    assert.equal(q.priorRegistryRaw,x.args.priorRegistryRaw);assert.equal(q.priorPhysicalRaw,x.args.priorPhysicalRaw);assert.equal(q.priorCursorRaw,x.args.priorCursorRaw);
    assert.equal(q.witness,approved.approvedWitnessRaw);assert.equal(q.progress,approved.approvedProgressRaw);
   }return q;}});
  await r.inspect();assert.deepEqual([g,m,d,c,v,final],[4,4,4,4,4,1]);
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('subsequent source abandon readback rejects evidence or owner races after exact approval',async()=>{
 for(const fault of ['generation','marker','dispatch','copy','history','receipt','owner','deny']){
  const x=await abandonFixture({subsequent:true});try{
   const approved=await registerSubsequentForReadback(x),w=writes(x);let changed=false,final=0;
   const r=subsequentReadback(x,approved,{
    readGenerationFixture:async()=>changed&&fault==='generation'?null:x.generationRaw,
    readMarkerFixture:async()=>changed&&fault==='marker'?null:x.markerRaw,
    readDispatchFixture:async()=>changed&&fault==='dispatch'?null:x.dispatchRaw,
    readRecoveryFixture:async()=>changed&&fault==='copy'?null:x.copy,
    authorizeFixture:async q=>{if(q.action==='readback-subsequent-source-abandon'){
     changed=true;final++;
     if(fault==='history')x.registry.data['completion-witness'].clear();
     if(fault==='receipt')x.db.data['source-receipt'].clear();
     if(fault==='owner')x.coordinator.revoke(x.args.handle);
     if(fault==='deny')return {...q};
    }return q;}});
   await assert.rejects(r.inspect());await assert.rejects(r.inspect());assert.equal(final,1);
   assert.deepEqual(writes(x),w);assert.equal(x.registry.data['unresolved-index'].size,1);
  }finally{await x.close();}
 }
});
test('subsequent source abandon readback does not authorize retirement or any admission',async()=>{
 const x=await abandonFixture({subsequent:true});try{
  const approved=await registerSubsequentForReadback(x),before=data(x),w=writes(x);
  await assert.rejects(async()=>readback(x,approved).inspect());
  await assert.rejects(async()=>subsequentReadback(x,approved,{approvedDeleteIntentRaw:approved.approvedProgressRaw}).inspect());
  await assert.rejects(async()=>subsequentReadback(x,approved,{archiveFixture:true}).inspect());
  const r=await createSubsequentSourceIntentRegistry({...x.args,subsequentAbandonInspection:true});
  await assert.rejects(r.admit());await assert.rejects(r.acknowledge(x.args.terminalIntent));
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

const subsequentDeleteIntent=(x,approved,patch={})=>createSubsequentSourceAbandonDeleteIntent({...x.args,...approved,...patch});
const subsequentDeleteReadback=(x,approved,raw,patch={})=>createSubsequentSourceAbandonDeleteIntentReadback({...x.args,...approved,approvedDeleteIntentRaw:raw,...patch});
test('subsequent source abandon delete intent changes only progress and preserves all historical and physical bytes',async()=>{
 for(const at of ['staged','stage-ahead']){
  const x=await abandonFixture({subsequent:true,at,marker:null});try{
   const approved=await registerSubsequentForReadback(x),before=data(x),w=writes(x),r=subsequentDeleteIntent(x,approved),q=await r.run();
   const g=JSON.parse(approved.approvedProgressRaw),n=JSON.parse(q.progress);
   assert.equal(q.status,'subsequent-source-abandon-delete-intent-recorded');assert.notEqual(n[4],g[4]);
   g[4]=n[4];g[6]='retiring';g[7][0][3]='delete-intent';assert.deepEqual(n,g);
   assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),q.progress);
   for(const name of abandonStores.filter(n=>n!=='abandon-progress'))assert.deepEqual(x.registry.data[name],before[0][name]);
   assert.deepEqual(x.db.data,before[1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
   assert.equal((await subsequentDeleteReadback(x,approved,q.progress).inspect()).status,'subsequent-source-abandon-delete-intent-stage-retained');
   await assert.rejects(r.run());await assert.rejects(subsequentDeleteIntent(x,approved).run());
   assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  }finally{await x.close();}
 }
});
test('subsequent source abandon delete intent denies no-stage and missing or foreign historical evidence',async()=>{
 for(const fault of ['changed-no-stage','no-change','stage','history','cursor','receipt','index','prior']){
  const x=await abandonFixture({subsequent:true,at:fault.includes('no-stage')||fault==='no-change'?'prepared':'staged',changed:fault!=='no-change'});try{
   const approved=await registerSubsequentForReadback(x),patch={};
   if(fault==='stage')x.db.data['staged-candidate'].clear();
   if(fault==='history')x.registry.data['completion-witness'].clear();
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   if(fault==='receipt')x.db.data['source-receipt'].clear();
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   if(fault==='prior')patch.priorRegistryRaw=null;
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>subsequentDeleteIntent(x,approved,patch).run());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source abandon delete intent binds prior bytes and exact next progress with repeated gates',async()=>{
 const x=await abandonFixture({subsequent:true,at:'stage-ahead'});try{
  const approved=await registerSubsequentForReadback(x),before=data(x),w=writes(x);let g=0,m=0,d=0,c=0,v=0,final=0,next;
  const r=subsequentDeleteIntent(x,approved,{
   readGenerationFixture:async()=>{g++;return x.generationRaw;},
   readMarkerFixture:async()=>{m++;return x.markerRaw;},
   readDispatchFixture:async()=>{d++;return x.dispatchRaw;},
   readRecoveryFixture:async()=>{c++;return x.copy;},
   verifyRecoveryFixture:async q=>{v++;return x.args.verifyRecoveryFixture(q);},
   authorizeFixture:async q=>{if(q.action==='record-subsequent-source-abandon-delete-intent'){
    final++;assert.deepEqual([g,m,d,c,v],[2,2,2,2,2]);assert.equal(q.expectedProgress,approved.approvedProgressRaw);
    assert.equal(q.priorRegistryRaw,x.args.priorRegistryRaw);assert.equal(q.priorPhysicalRaw,x.args.priorPhysicalRaw);assert.equal(q.priorCursorRaw,x.args.priorCursorRaw);
    next=q.nextProgress;assert.equal(JSON.parse(next)[7][0][3],'delete-intent');assert.deepEqual(data(x),before);
   }return q;}});
  const out=await r.run();assert.equal(out.progress,next);assert.deepEqual([g,m,d,c,v,final],[4,4,4,4,4,1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
 }finally{await x.close();}
});
test('subsequent source abandon delete intent denies changed authority, history or owner during approval',async()=>{
 for(const fault of ['generation','marker','dispatch','copy','history','receipt','stage','owner','deny']){
  const x=await abandonFixture({subsequent:true,at:'staged'});try{
   const approved=await registerSubsequentForReadback(x),w=writes(x);let changed=false,final=0;
   const r=subsequentDeleteIntent(x,approved,{
    readGenerationFixture:async()=>changed&&fault==='generation'?null:x.generationRaw,
    readMarkerFixture:async()=>changed&&fault==='marker'?null:x.markerRaw,
    readDispatchFixture:async()=>changed&&fault==='dispatch'?null:x.dispatchRaw,
    readRecoveryFixture:async()=>changed&&fault==='copy'?null:x.copy,
    authorizeFixture:async q=>{if(q.action==='record-subsequent-source-abandon-delete-intent'){
     changed=true;final++;
     if(fault==='history')x.registry.data['completion-witness'].clear();
     if(fault==='receipt')x.db.data['source-receipt'].clear();
     if(fault==='stage')x.db.data['staged-candidate'].clear();
     if(fault==='owner')x.coordinator.revoke(x.args.handle);
     if(fault==='deny')return {...q};
    }return q;}});
   await assert.rejects(r.run());await assert.rejects(r.run());assert.equal(final,1);
   assert.deepEqual(writes(x),w);assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),approved.approvedProgressRaw);
  }finally{await x.close();}
 }
});
test('subsequent source abandon delete intent rolls back failed CAS and refuses readback or retry',async()=>{
 const x=await abandonFixture({subsequent:true,at:'stage-ahead'});try{
  const approved=await registerSubsequentForReadback(x),before=data(x),w=writes(x);let next;
  x.registry.rejectWrite=(n,m)=>n==='abandon-progress'&&m==='put';
  const r=subsequentDeleteIntent(x,approved,{authorizeFixture:async q=>{if(q.action==='record-subsequent-source-abandon-delete-intent')next=q.nextProgress;return q;}});
  await assert.rejects(r.run());x.registry.rejectWrite=null;assert(next);
  await assert.rejects(subsequentDeleteReadback(x,approved,next).inspect());
  await assert.rejects(r.run());await assert.rejects(subsequentDeleteIntent(x,approved).run());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('subsequent source abandon delete intent late owner loss requires fresh readback and retains physical stage',async()=>{
 const x=await abandonFixture({subsequent:true,at:'staged'});try{
  const approved=await registerSubsequentForReadback(x),before=data(x),w=writes(x);let next;
  x.registry.afterWrite=()=>x.coordinator.revoke(x.args.handle);
  await assert.rejects(subsequentDeleteIntent(x,approved,{authorizeFixture:async q=>{if(q.action==='record-subsequent-source-abandon-delete-intent')next=q.nextProgress;return q;}}).run());
  x.registry.afterWrite=null;assert(next);assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),next);assert.deepEqual(x.db.data,before[1]);
  await assert.rejects(async()=>subsequentDeleteReadback(x,approved,next).inspect());
  await x.close();const fresh=await x.coordinator.acquire(x.args.profile);
  try{
   const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
   assert.equal((await subsequentDeleteReadback(x,approved,next,session).inspect()).status,'subsequent-source-abandon-delete-intent-stage-retained');
   await assert.rejects(subsequentDeleteIntent(x,approved,session).run());assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  }finally{await x.coordinator.close(fresh);}
 }finally{x.registry.afterWrite=null;await x.close();}
});
test('subsequent source abandon delete intent readback distinguishes observed absent stage from durable ACK',async()=>{
 const x=await abandonFixture({subsequent:true,at:'staged'});try{
  const approved=await registerSubsequentForReadback(x),q=await subsequentDeleteIntent(x,approved).run();
  x.db.data['staged-candidate'].clear();const before=data(x),w=writes(x);
  const r=subsequentDeleteReadback(x,approved,q.progress);
  assert.deepEqual(await r.inspect(),{status:'subsequent-source-abandon-delete-intent-stage-absent',witnessDigest:hash(approved.approvedWitnessRaw)});
  assert.equal(JSON.parse(x.registry.data['abandon-progress'].get(x.j[3]))[7][0][3],'delete-intent');
  assert.deepEqual(Object.keys(r),['inspect']);assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('subsequent source abandon delete intent readback rejects unapproved or historically aliased revisions',async()=>{
 const x=await abandonFixture({subsequent:true,at:'staged'});try{
  const approved=await registerSubsequentForReadback(x),q=await subsequentDeleteIntent(x,approved).run(),w=writes(x);
  await assert.rejects(async()=>subsequentDeleteReadback(x,approved,edit(q.progress,a=>a[4]=U(999))).inspect());
  const old=JSON.parse([...x.registry.data['completion-progress'].values()][0])[4],alias=edit(q.progress,a=>a[4]=old);
  x.registry.data['abandon-progress'].set(x.j[3],alias);
  const before=data(x);await assert.rejects(async()=>subsequentDeleteReadback(x,approved,alias).inspect());
  await assert.rejects(async()=>subsequentReadback(x,approved).inspect());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

async function registeredSubsequentDeleteIntent(x,{late=false}={}){
 const approved=await registerSubsequentForReadback(x);let next;
 if(late)x.registry.afterWrite=()=>x.coordinator.revoke(x.args.handle);
 const r=subsequentDeleteIntent(x,approved,{authorizeFixture:async q=>{if(q.action==='record-subsequent-source-abandon-delete-intent')next=q.nextProgress;return q;}});
 try{if(late)await assert.rejects(r.run());else await r.run();}
 finally{x.registry.afterWrite=null;}
 assert(next);return {...approved,approvedDeleteIntentRaw:next};
}
const removeSubsequentStage=(x,approved,patch={})=>createSubsequentSourceAbandonStageRemoval({...x.args,...approved,...patch});
test('subsequent source abandon removal deletes only exact owned stage, retains every historical byte',async()=>{
 for(const at of ['staged','stage-ahead']){
  const x=await abandonFixture({subsequent:true,at,marker:null});try{
   const approved=await registeredSubsequentDeleteIntent(x),before=data(x),w=writes(x),digest=hash(approved.approvedWitnessRaw);
   assert.equal((await subsequentDeleteReadback(x,approved,approved.approvedDeleteIntentRaw).inspect()).status,'subsequent-source-abandon-delete-intent-stage-retained');
   const r=removeSubsequentStage(x,approved);
   assert.deepEqual(await r.run(),{status:'subsequent-source-abandon-stage-removed-unacknowledged',witnessDigest:digest});
   assert.deepEqual(x.registry.data,before[0]);assert.deepEqual(x.db.data,{...before[1],'staged-candidate':new Map()});
   assert.deepEqual(writes(x),[w[0],w[1]+1]);
   assert.equal((await subsequentDeleteReadback(x,approved,approved.approvedDeleteIntentRaw).inspect()).status,'subsequent-source-abandon-delete-intent-stage-absent');
   assert.equal(JSON.parse(x.registry.data['abandon-progress'].get(x.j[3]))[7][0][3],'delete-intent');
   await assert.rejects(r.run());await assert.rejects(removeSubsequentStage(x,approved).run());
   assert.deepEqual(writes(x),[w[0],w[1]+1]);
  }finally{await x.close();}
 }
});
test('subsequent source abandon removal requires exact committed independently approved delete intent',async()=>{
 const x=await abandonFixture({subsequent:true,at:'staged'});try{
  const approved=await registerSubsequentForReadback(x),before=data(x),w=writes(x);
  const g=JSON.parse(approved.approvedProgressRaw);g[4]=U(999);g[6]='retiring';g[7][0][3]='delete-intent';
  for(const a of [approved,{...approved,approvedDeleteIntentRaw:JSON.stringify(g)}]){
   await assert.rejects(async()=>removeSubsequentStage(x,a).run());
  }
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('subsequent source abandon removal after late registry commit requires fresh owner and exact readback',async()=>{
 const x=await abandonFixture({subsequent:true,at:'stage-ahead'});try{
  const approved=await registeredSubsequentDeleteIntent(x,{late:true}),w=writes(x),before=data(x);
  await assert.rejects(async()=>removeSubsequentStage(x,approved).run());
  await x.close();const fresh=await x.coordinator.acquire(x.args.profile);
  try{
   const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
   const q=await subsequentDeleteReadback(x,approved,approved.approvedDeleteIntentRaw,session).inspect();
   assert.equal(q.status,'subsequent-source-abandon-delete-intent-stage-retained');assert.deepEqual(writes(x),w);
   await removeSubsequentStage(x,approved,session).run();assert.deepEqual(writes(x),[w[0],w[1]+1]);
   assert.deepEqual(x.registry.data,before[0]);assert.deepEqual(x.db.data,{...before[1],'staged-candidate':new Map()});
  }finally{await x.coordinator.close(fresh);}
 }finally{await x.close();}
});
test('subsequent source abandon removal denies altered stage, active state, historical receipts, cursor, witness or index',async()=>{
 for(const fault of ['stage','active','receipt','cursor','history','anchor','witness','index']){
  const x=await abandonFixture({subsequent:true,at:'staged'});try{
   const approved=await registeredSubsequentDeleteIntent(x);
   if(fault==='stage')x.db.data['staged-candidate'].get(x.j[5]).snapshot.envelope='changed';
   if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
   if(fault==='receipt')x.db.data['source-receipt'].clear();
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   if(fault==='history')x.registry.data['completion-witness'].clear();
   if(fault==='anchor')x.registry.data['vault-anchor'].clear();
   if(fault==='witness')x.registry.data['abandon-witness'].clear();
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>removeSubsequentStage(x,approved).run());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source abandon removal rejects altered progress and absent stage, never infers ACK',async()=>{
 for(const fault of ['revision','operation','absent']){
  const x=await abandonFixture({subsequent:true,at:'staged'});try{
   const approved=await registeredSubsequentDeleteIntent(x),patch={};
   if(fault==='revision')x.registry.data['abandon-progress'].set(x.j[3],edit(approved.approvedDeleteIntentRaw,a=>a[4]=U(999)));
   if(fault==='operation'){
    patch.approvedDeleteIntentRaw=edit(approved.approvedDeleteIntentRaw,a=>a[7][0][1]=U(999));
    x.registry.data['abandon-progress'].set(x.j[3],patch.approvedDeleteIntentRaw);
   }
   if(fault==='absent')x.db.data['staged-candidate'].clear();
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>removeSubsequentStage(x,approved,patch).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source abandon removal binds historical evidence and refuses permission races',async()=>{
 for(const fault of ['generation','marker','dispatch','copy','stage','history','receipt','owner','deny']){
  const x=await abandonFixture({subsequent:true,at:'stage-ahead'});try{
   const approved=await registeredSubsequentDeleteIntent(x),w=writes(x);let changed=false,final=0;
   const r=removeSubsequentStage(x,approved,{
    readGenerationFixture:async()=>changed&&fault==='generation'?null:x.generationRaw,
    readMarkerFixture:async()=>changed&&fault==='marker'?null:x.markerRaw,
    readDispatchFixture:async()=>changed&&fault==='dispatch'?null:x.dispatchRaw,
    readRecoveryFixture:async()=>changed&&fault==='copy'?null:x.copy,
    authorizeFixture:async q=>{if(q.action==='remove-subsequent-source-abandon-stage'){
     final++;changed=true;assert.equal(q.deleteIntentProgress,approved.approvedDeleteIntentRaw);assert.equal(q.stagePresent,true);
     assert.equal(q.priorRegistryRaw,x.args.priorRegistryRaw);assert.equal(q.priorPhysicalRaw,x.args.priorPhysicalRaw);assert.equal(q.priorCursorRaw,x.args.priorCursorRaw);
     if(fault==='stage')x.db.data['staged-candidate'].get(x.j[5]).snapshot.envelope='changed';
     if(fault==='history')x.registry.data['completion-witness'].clear();
     if(fault==='receipt')x.db.data['source-receipt'].clear();
     if(fault==='owner')x.coordinator.revoke(x.args.handle);
     if(fault==='deny')return {...q};
    }return q;}});
   await assert.rejects(r.run());assert.equal(final,1);assert.deepEqual(writes(x),w);
   assert.equal(x.db.data['staged-candidate'].size,1);
  }finally{await x.close();}
 }
});
test('subsequent source abandon removal rolls back failed delete, no automatic retry',async()=>{
 const x=await abandonFixture({subsequent:true,at:'staged'});try{
  const approved=await registeredSubsequentDeleteIntent(x),before=data(x),w=writes(x);
  x.db.rejectWrite=(n,m)=>n==='staged-candidate'&&m==='delete';
  const r=removeSubsequentStage(x,approved);await assert.rejects(r.run());x.db.rejectWrite=null;
  await assert.rejects(r.run());await assert.rejects(removeSubsequentStage(x,approved).run());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  assert.equal((await subsequentDeleteReadback(x,approved,approved.approvedDeleteIntentRaw).inspect()).status,'subsequent-source-abandon-delete-intent-stage-retained');
 }finally{await x.close();}
});
test('subsequent source abandon removal late owner loss proves absence only by fresh readback',async()=>{
 const x=await abandonFixture({subsequent:true,at:'staged'});try{
  const approved=await registeredSubsequentDeleteIntent(x),w=writes(x),before=data(x);
  x.db.afterWrite=()=>x.coordinator.revoke(x.args.handle);
  await assert.rejects(removeSubsequentStage(x,approved).run());x.db.afterWrite=null;
  assert.deepEqual(x.registry.data,before[0]);assert.deepEqual(x.db.data,{...before[1],'staged-candidate':new Map()});
  assert.deepEqual(writes(x),[w[0],w[1]+1]);
  await x.close();const fresh=await x.coordinator.acquire(x.args.profile);
  try{
   const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
   assert.equal((await subsequentDeleteReadback(x,approved,approved.approvedDeleteIntentRaw,session).inspect()).status,'subsequent-source-abandon-delete-intent-stage-absent');
   await assert.rejects(removeSubsequentStage(x,approved,session).run());
   assert.deepEqual(writes(x),[w[0],w[1]+1]);assert.equal(x.registry.data['unresolved-index'].size,1);
  }finally{await x.coordinator.close(fresh);}
 }finally{x.db.afterWrite=null;await x.close();}
});

const ackSubsequentDeleted=(x,approved,patch={})=>createSubsequentSourceAbandonDeletedAck({...x.args,...approved,...patch});
const subsequentDeletedReadback=(x,approved,raw,patch={})=>createSubsequentSourceAbandonDeletedReadback({...x.args,...approved,approvedDeletedRaw:raw,...patch});
async function removedSubsequentForAck(x){
 const approved=await registeredSubsequentDeleteIntent(x);
 await removeSubsequentStage(x,approved).run();return approved;
}
test('subsequent source abandon deleted ACK updates only progress and preserves all historical and physical bytes',async()=>{
 for(const at of ['staged','stage-ahead']){
  const x=await abandonFixture({subsequent:true,at,marker:null});try{
   const approved=await removedSubsequentForAck(x),before=data(x),w=writes(x),r=ackSubsequentDeleted(x,approved),q=await r.run();
   const g=JSON.parse(approved.approvedDeleteIntentRaw),d=JSON.parse(q.progress);
   assert.equal(q.status,'subsequent-source-abandon-stage-deleted-acknowledged');assert.equal(q.witnessDigest,hash(approved.approvedWitnessRaw));
   assert.notEqual(d[4],g[4]);g[4]=d[4];g[7][0][3]='deleted';assert.deepEqual(d,g);
   assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),q.progress);
   for(const name of abandonStores.filter(n=>n!=='abandon-progress'))assert.deepEqual(x.registry.data[name],before[0][name]);
   assert.deepEqual(x.db.data,before[1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
   assert.deepEqual(await subsequentDeletedReadback(x,approved,q.progress).inspect(),{status:'subsequent-source-abandon-deleted-readback',witnessDigest:q.witnessDigest});
   await assert.rejects(r.run());await assert.rejects(ackSubsequentDeleted(x,approved).run());
   assert.equal(x.registry.data['unresolved-index'].size,1);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  }finally{await x.close();}
 }
});
test('subsequent source abandon deleted ACK denies retained stage or missing exact committed evidence',async()=>{
 for(const fault of ['retained','missing-intent','missing-witness','missing-index','history','anchor']){
  const x=await abandonFixture({subsequent:true,at:'staged'});try{
   const approved=fault==='retained'?await registeredSubsequentDeleteIntent(x):await removedSubsequentForAck(x);
   if(fault==='missing-intent')x.registry.data['abandon-progress'].clear();
   if(fault==='missing-witness')x.registry.data['abandon-witness'].clear();
   if(fault==='missing-index')x.registry.data['unresolved-index'].clear();
   if(fault==='history')x.registry.data['completion-witness'].clear();
   if(fault==='anchor')x.registry.data['vault-anchor'].clear();
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>ackSubsequentDeleted(x,approved).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source abandon deleted ACK denies altered physical baseline, historical receipts and cursor',async()=>{
 for(const fault of ['active','receipt','cursor','prior']){
  const x=await abandonFixture({subsequent:true,at:'staged'});try{
   const approved=await removedSubsequentForAck(x),patch={};
   if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
   if(fault==='receipt')x.db.data['source-receipt'].clear();
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   if(fault==='prior')patch.priorPhysicalRaw=null;
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>ackSubsequentDeleted(x,approved,patch).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source abandon deleted ACK binds prior bytes and exact next revision with repeated gates',async()=>{
 const x=await abandonFixture({subsequent:true,at:'stage-ahead'});try{
  const approved=await removedSubsequentForAck(x),before=data(x),w=writes(x);let g=0,m=0,d=0,c=0,v=0,final=0,next;
  const r=ackSubsequentDeleted(x,approved,{
   readGenerationFixture:async()=>{g++;return x.generationRaw;},
   readMarkerFixture:async()=>{m++;return x.markerRaw;},
   readDispatchFixture:async()=>{d++;return x.dispatchRaw;},
   readRecoveryFixture:async()=>{c++;return x.copy;},
   verifyRecoveryFixture:async q=>{v++;return x.args.verifyRecoveryFixture(q);},
   authorizeFixture:async q=>{if(q.action==='ack-subsequent-source-abandon-stage-deleted'){
    final++;assert.deepEqual([g,m,d,c,v],[2,2,2,2,2]);
    assert.equal(q.stagePresent,false);assert.equal(q.deleteIntentProgress,approved.approvedDeleteIntentRaw);
    assert.equal(q.priorRegistryRaw,x.args.priorRegistryRaw);assert.equal(q.priorPhysicalRaw,x.args.priorPhysicalRaw);assert.equal(q.priorCursorRaw,x.args.priorCursorRaw);
    next=q.nextDeletedProgress;assert.equal(JSON.parse(next)[7][0][3],'deleted');assert.deepEqual(data(x),before);
   }return q;}});
  const out=await r.run();assert.equal(out.progress,next);assert.deepEqual([g,m,d,c,v,final],[6,6,6,6,6,1]);
  assert.deepEqual(writes(x),[w[0]+1,w[1]]);assert.deepEqual(x.db.data,before[1]);
 }finally{await x.close();}
});
test('subsequent source abandon deleted ACK blocks permission races and substituted approval',async()=>{
 for(const fault of ['generation','marker','dispatch','copy','active','history','receipt','owner','deny']){
  const x=await abandonFixture({subsequent:true,at:'staged'});try{
   const approved=await removedSubsequentForAck(x),w=writes(x);let changed=false,final=0;
   const r=ackSubsequentDeleted(x,approved,{
    readGenerationFixture:async()=>changed&&fault==='generation'?null:x.generationRaw,
    readMarkerFixture:async()=>changed&&fault==='marker'?null:x.markerRaw,
    readDispatchFixture:async()=>changed&&fault==='dispatch'?null:x.dispatchRaw,
    readRecoveryFixture:async()=>changed&&fault==='copy'?null:x.copy,
    authorizeFixture:async q=>{if(q.action==='ack-subsequent-source-abandon-stage-deleted'){
     changed=true;final++;
     if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
     if(fault==='history')x.registry.data['completion-witness'].clear();
     if(fault==='receipt')x.db.data['source-receipt'].clear();
     if(fault==='owner')x.coordinator.revoke(x.args.handle);
     if(fault==='deny')return {...q};
    }return q;}});
   await assert.rejects(r.run());await assert.rejects(r.run());assert.equal(final,1);
   assert.deepEqual(writes(x),w);assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),approved.approvedDeleteIntentRaw);
  }finally{await x.close();}
 }
});
test('subsequent source abandon deleted ACK rolls back failed CAS and refuses readback or retry',async()=>{
 const x=await abandonFixture({subsequent:true,at:'stage-ahead'});try{
  const approved=await removedSubsequentForAck(x),before=data(x),w=writes(x);let next;
  x.registry.rejectWrite=(n,m)=>n==='abandon-progress'&&m==='put';
  const r=ackSubsequentDeleted(x,approved,{authorizeFixture:async q=>{if(q.action==='ack-subsequent-source-abandon-stage-deleted')next=q.nextDeletedProgress;return q;}});
  await assert.rejects(r.run());x.registry.rejectWrite=null;assert(next);
  await assert.rejects(subsequentDeletedReadback(x,approved,next).inspect());
  await assert.rejects(r.run());await assert.rejects(ackSubsequentDeleted(x,approved).run());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('subsequent source abandon deleted ACK late owner loss requires fresh exact committed readback',async()=>{
 const x=await abandonFixture({subsequent:true,at:'staged'});try{
  const approved=await removedSubsequentForAck(x),before=data(x),w=writes(x);let next;
  x.registry.afterWrite=()=>x.coordinator.revoke(x.args.handle);
  await assert.rejects(ackSubsequentDeleted(x,approved,{authorizeFixture:async q=>{if(q.action==='ack-subsequent-source-abandon-stage-deleted')next=q.nextDeletedProgress;return q;}}).run());
  x.registry.afterWrite=null;assert(next);assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),next);assert.deepEqual(x.db.data,before[1]);
  await assert.rejects(async()=>subsequentDeletedReadback(x,approved,next).inspect());
  await x.close();const fresh=await x.coordinator.acquire(x.args.profile);
  try{
   const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
   assert.equal((await subsequentDeletedReadback(x,approved,next,session).inspect()).status,'subsequent-source-abandon-deleted-readback');
   await assert.rejects(ackSubsequentDeleted(x,approved,session).run());assert.deepEqual(writes(x),[w[0]+1,w[1]]);
   assert.equal(x.registry.data['unresolved-index'].size,1);
  }finally{await x.coordinator.close(fresh);}
 }finally{x.registry.afterWrite=null;await x.close();}
});
test('subsequent source abandon deleted readback rejects unapproved or historically aliased revisions and changed evidence',async()=>{
 const x=await abandonFixture({subsequent:true,at:'staged'});try{
  const approved=await removedSubsequentForAck(x),q=await ackSubsequentDeleted(x,approved).run(),w=writes(x);
  await assert.rejects(async()=>subsequentDeletedReadback(x,approved,undefined).inspect());
  await assert.rejects(async()=>subsequentDeletedReadback(x,approved,edit(q.progress,a=>a[4]=U(999))).inspect());
  let changed=false;
  await assert.rejects(subsequentDeletedReadback(x,approved,q.progress,{
   readMarkerFixture:async()=>changed?null:x.markerRaw,
   authorizeFixture:async r=>{if(r.action==='readback-subsequent-source-abandon-deleted')changed=true;return r;}
  }).inspect());
  const old=JSON.parse([...x.registry.data['completion-progress'].values()][0])[4],alias=edit(q.progress,a=>a[4]=old);
  x.registry.data['abandon-progress'].set(x.j[3],alias);
  const before=data(x);await assert.rejects(async()=>subsequentDeletedReadback(x,approved,alias).inspect());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  assert.equal(x.registry.data['unresolved-index'].size,1);
 }finally{await x.close();}
});

async function subsequentArchiveFixture(opts={},ready=true){
 const x=await abandonFixture({subsequent:true,...opts});
 try{
  const approved=await removedSubsequentForAck(x);
  const q=ready?await ackSubsequentDeleted(x,approved).run():null;
  const registry=new Db(registryName,archiveStores,Object.fromEntries(abandonStores.map(n=>[n,[...x.registry.data[n]]])));
  return {...x,registry,approved:{...approved,approvedDeletedRaw:q?.progress},args:{...x.args,db:registry,archiveFixture:true}};
 }catch(e){await x.close();throw e;}
}
const retireSubsequentAbandon=(x,patch={})=>createSubsequentSourceAbandonRetirement({...x.args,...x.approved,...patch});
const retiredSubsequentAbandon=(x,raw,patch={})=>createSubsequentSourceAbandonRetiredReadback({...x.args,...x.approved,approvedRetiredRaw:raw,...patch});
test('subsequent source abandon retirement atomically archives exact terminal, preserves all prior and physical history',async()=>{
 for(const at of ['staged','stage-ahead']){
  const x=await subsequentArchiveFixture({at,marker:null});try{
   const before=data(x),w=writes(x),r=retireSubsequentAbandon(x),q=await r.run(),g=JSON.parse(x.approved.approvedDeletedRaw),t=JSON.parse(q.progress);
   assert.equal(q.status,'subsequent-source-abandon-retired');assert.notEqual(t[4],g[4]);g[4]=t[4];g[6]='retired';assert.deepEqual(t,g);
   assert.equal(x.registry.data['abandon-archive'].get(x.j[3]),x.args.terminalIntent);
   assert.equal(JSON.parse(x.approved.approvedWitnessRaw)[9],hash(x.args.terminalIntent));
   assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),q.progress);
   assert.equal(x.registry.data['source-intent'].size,0);assert.equal(x.registry.data['unresolved-index'].size,0);
   for(const n of archiveStores.filter(n=>!['abandon-archive','abandon-progress','source-intent','unresolved-index'].includes(n)))assert.deepEqual(x.registry.data[n],before[0][n]);
   assert.deepEqual(x.db.data,before[1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
   assert.deepEqual(await retiredSubsequentAbandon(x,q.progress).inspect(),{status:'subsequent-source-abandon-retired-readback',witnessDigest:q.witnessDigest});
   await assert.rejects(r.run());await assert.rejects(retireSubsequentAbandon(x).run());assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  }finally{await x.close();}
 }
});
test('subsequent source abandon retirement denies missing deleted ACK and requires exact explicit archive fixture',async()=>{
 const x=await subsequentArchiveFixture({at:'staged'},false);try{
  const before=data(x),w=writes(x);
  await assert.rejects(async()=>retireSubsequentAbandon(x).run());
  await assert.rejects(async()=>retireSubsequentAbandon(x,{archiveFixture:false}).run());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('subsequent source abandon retirement denies duplicate or foreign archive and drifted historical or physical evidence',async()=>{
 for(const fault of ['duplicate','foreign','witness','index','history','anchor','receipt','cursor','active','stage']){
  const x=await subsequentArchiveFixture({at:'staged'});try{
   if(fault==='duplicate')x.registry.data['abandon-archive'].set(x.j[3],x.args.terminalIntent);
   if(fault==='foreign')x.registry.data['abandon-archive'].set(U(999),'foreign');
   if(fault==='witness')x.registry.data['abandon-witness'].clear();
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   if(fault==='history')x.registry.data['completion-witness'].clear();
   if(fault==='anchor')x.registry.data['vault-anchor'].clear();
   if(fault==='receipt')x.db.data['source-receipt'].clear();
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
   if(fault==='stage')x.db.data['staged-candidate'].set(x.j[5],'foreign');
   const before=data(x),w=writes(x);
   await assert.rejects(retireSubsequentAbandon(x).run());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source abandon retirement binds prior bytes, exact archive and next revision with repeated gates',async()=>{
 const x=await subsequentArchiveFixture({at:'stage-ahead'});try{
  const before=data(x),w=writes(x);let g=0,m=0,d=0,c=0,v=0,final=0,next;
  const r=retireSubsequentAbandon(x,{
   readGenerationFixture:async()=>{g++;return x.generationRaw;},
   readMarkerFixture:async()=>{m++;return x.markerRaw;},
   readDispatchFixture:async()=>{d++;return x.dispatchRaw;},
   readRecoveryFixture:async()=>{c++;return x.copy;},
   verifyRecoveryFixture:async q=>{v++;return x.args.verifyRecoveryFixture(q);},
   authorizeFixture:async q=>{if(q.action==='retire-subsequent-source-abandon'){
    final++;assert.deepEqual([g,m,d,c,v],[2,2,2,2,2]);
    assert.equal(q.priorRegistryRaw,x.args.priorRegistryRaw);assert.equal(q.priorPhysicalRaw,x.args.priorPhysicalRaw);assert.equal(q.priorCursorRaw,x.args.priorCursorRaw);
    assert.equal(q.archiveKey,x.j[3]);assert.equal(q.archiveRaw,x.args.terminalIntent);assert.equal(q.archiveDigest,hash(q.archiveRaw));
    assert.equal(q.deletedProgress,x.approved.approvedDeletedRaw);next=q.nextRetiredProgress;
    assert.equal(JSON.parse(next)[6],'retired');assert.deepEqual(data(x),before);
   }return q;}});
  const out=await r.run();assert.equal(out.progress,next);assert.deepEqual([g,m,d,c,v,final],[6,6,6,6,6,1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
 }finally{await x.close();}
});
test('subsequent source abandon retirement blocks evidence and permission races before CAS',async()=>{
 for(const fault of ['generation','marker','dispatch','copy','active','history','receipt','archive','owner','deny']){
  const x=await subsequentArchiveFixture({at:'staged'});try{
   const w=writes(x);let changed=false,final=0;
   const r=retireSubsequentAbandon(x,{
    readGenerationFixture:async()=>changed&&fault==='generation'?null:x.generationRaw,
    readMarkerFixture:async()=>changed&&fault==='marker'?null:x.markerRaw,
    readDispatchFixture:async()=>changed&&fault==='dispatch'?null:x.dispatchRaw,
    readRecoveryFixture:async()=>changed&&fault==='copy'?null:x.copy,
    authorizeFixture:async q=>{if(q.action==='retire-subsequent-source-abandon'){
     changed=true;final++;
     if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
     if(fault==='history')x.registry.data['completion-witness'].clear();
     if(fault==='receipt')x.db.data['source-receipt'].clear();
     if(fault==='archive')x.registry.data['abandon-archive'].set(U(999),'foreign');
     if(fault==='owner')x.coordinator.revoke(x.args.handle);
     if(fault==='deny')return {...q};
    }return q;}});
   await assert.rejects(r.run());await assert.rejects(r.run());assert.equal(final,1);
   assert.deepEqual(writes(x),w);assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),x.approved.approvedDeletedRaw);assert.equal(x.registry.data['unresolved-index'].size,1);
  }finally{await x.close();}
 }
});
test('subsequent source abandon retirement rolls back each registry write and never automatically retries',async()=>{
 for(const [store,method] of [['abandon-progress','put'],['abandon-archive','add'],['source-intent','delete'],['unresolved-index','delete']]){
  const x=await subsequentArchiveFixture({at:'stage-ahead'});try{
   const before=data(x),w=writes(x);let next;
   x.registry.rejectWrite=(n,m)=>n===store&&m===method;
   const r=retireSubsequentAbandon(x,{authorizeFixture:async q=>{if(q.action==='retire-subsequent-source-abandon')next=q.nextRetiredProgress;return q;}});
   await assert.rejects(r.run());x.registry.rejectWrite=null;assert(next);
   await assert.rejects(retiredSubsequentAbandon(x,next).inspect());
   await assert.rejects(r.run());await assert.rejects(retireSubsequentAbandon(x).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source abandon retirement late owner loss requires fresh readback of exact archive and progress',async()=>{
 const x=await subsequentArchiveFixture({at:'staged'});try{
  const w=writes(x),before=data(x);let next;
  x.registry.afterWrite=()=>x.coordinator.revoke(x.args.handle);
  await assert.rejects(retireSubsequentAbandon(x,{authorizeFixture:async q=>{if(q.action==='retire-subsequent-source-abandon')next=q.nextRetiredProgress;return q;}}).run());
  x.registry.afterWrite=null;assert(next);assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),next);
  assert.equal(x.registry.data['abandon-archive'].get(x.j[3]),x.args.terminalIntent);assert.deepEqual(x.db.data,before[1]);
  await x.close();const fresh=await x.coordinator.acquire(x.args.profile);
  try{
   const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
   assert.equal((await retiredSubsequentAbandon(x,next,session).inspect()).status,'subsequent-source-abandon-retired-readback');
   await assert.rejects(retireSubsequentAbandon(x,session).run());assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  }finally{await x.coordinator.close(fresh);}
 }finally{x.registry.afterWrite=null;await x.close();}
});
test('subsequent source abandon retired readback rejects historical aliases, altered archive, and old admission paths',async()=>{
 const x=await subsequentArchiveFixture({at:'staged'});try{
  const q=await retireSubsequentAbandon(x).run(),w=writes(x);
  await assert.rejects(async()=>retiredSubsequentAbandon(x,edit(q.progress,a=>a[4]=U(999))).inspect());
  const old=JSON.parse([...x.registry.data['completion-progress'].values()][0])[4],alias=edit(q.progress,a=>a[4]=old);
  x.registry.data['abandon-progress'].set(x.j[3],alias);
  await assert.rejects(async()=>retiredSubsequentAbandon(x,alias).inspect());
  x.registry.data['abandon-progress'].set(x.j[3],q.progress);
  await assert.rejects(async()=>createSubsequentSourceAdmission(x.args));
  const inspection=await createSubsequentSourceAdmission({...x.args,subsequentAbandonInspection:true,subsequentAbandonArchiveInspection:true});
  await assert.rejects(inspection.run());
  await assert.rejects(async()=>createSubsequentSourceIntentRegistry({...x.args,subsequentAbandonInspection:true}));
  x.registry.data['abandon-archive'].set(x.j[3],edit(x.args.terminalIntent,a=>a[4]=U(999)));
  await assert.rejects(retiredSubsequentAbandon(x,q.progress).inspect());assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

async function subsequentNoStageArchiveFixture(opts={}){
 const x=await abandonFixture({subsequent:true,...opts});
 try{
  const approved=await registerSubsequentForReadback(x);
  const registry=new Db(registryName,archiveStores,Object.fromEntries(abandonStores.map(n=>[n,[...x.registry.data[n]]])));
  return {...x,registry,approved,args:{...x.args,db:registry,archiveFixture:true}};
 }catch(e){await x.close();throw e;}
}
const retireSubsequentNoStage=(x,patch={})=>createSubsequentSourceAbandonNoStageRetirement({...x.args,...x.approved,...patch});
const retiredSubsequentNoStage=(x,raw,patch={})=>createSubsequentSourceAbandonNoStageRetiredReadback({...x.args,...x.approved,approvedRetiredRaw:raw,...patch});
test('subsequent source abandon no-stage retirement archives prepared changed/no-change without modifying history or physical bytes',async()=>{
 for(const changed of [true,false]){
  const x=await subsequentNoStageArchiveFixture({changed,marker:null});try{
   const before=data(x),w=writes(x),r=retireSubsequentNoStage(x),q=await r.run();
   const g=JSON.parse(x.approved.approvedProgressRaw),t=JSON.parse(q.progress);
   assert.equal(q.status,'subsequent-source-abandon-no-stage-retired');assert.notEqual(t[4],g[4]);
   g[4]=t[4];g[6]='retired';assert.deepEqual(t,g);assert.deepEqual(t[7],[]);
   assert.equal(x.registry.data['abandon-archive'].get(x.j[3]),x.args.terminalIntent);
   assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),q.progress);
   assert.equal(x.registry.data['source-intent'].size,0);assert.equal(x.registry.data['unresolved-index'].size,0);
   for(const n of archiveStores.filter(n=>!['abandon-archive','abandon-progress','source-intent','unresolved-index'].includes(n)))assert.deepEqual(x.registry.data[n],before[0][n]);
   assert.deepEqual(x.db.data,before[1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
   assert.deepEqual(await retiredSubsequentNoStage(x,q.progress).inspect(),{status:'subsequent-source-abandon-no-stage-retired-readback',witnessDigest:q.witnessDigest});
   await assert.rejects(r.run());await assert.rejects(retireSubsequentNoStage(x).run());assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  }finally{await x.close();}
 }
});
test('subsequent source abandon no-stage retirement rejects staged or stage-ahead evidence even after stage disappearance',async()=>{
 for(const at of ['staged','stage-ahead']){
  const x=await subsequentNoStageArchiveFixture({at});try{
   x.db.data['staged-candidate'].clear();const before=data(x),w=writes(x);
   await assert.rejects(async()=>retireSubsequentNoStage(x).run());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source abandon no-stage retirement denies missing history, forged proof and foreign archive',async()=>{
 for(const fault of ['witness','index','archive','fabricated-delete','fabricated-ack','active','stage','history','anchor','receipt','cursor','prior']){
  const x=await subsequentNoStageArchiveFixture({changed:true});try{
   const patch={};
   if(fault==='witness')x.registry.data['abandon-witness'].clear();
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   if(fault==='archive')x.registry.data['abandon-archive'].set(x.j[3],x.args.terminalIntent);
   if(fault==='fabricated-delete')patch.approvedDeleteIntentRaw=x.approved.approvedProgressRaw;
   if(fault==='fabricated-ack')patch.approvedDeletedRaw=x.approved.approvedProgressRaw;
   if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
   if(fault==='stage')x.db.data['staged-candidate'].set(x.j[5],'foreign');
   if(fault==='history')x.registry.data['completion-witness'].clear();
   if(fault==='anchor')x.registry.data['vault-anchor'].clear();
   if(fault==='receipt')x.db.data['source-receipt'].clear();
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   if(fault==='prior')patch.priorPhysicalRaw=null;
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>retireSubsequentNoStage(x,patch).run());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source abandon no-stage retirement binds prior bytes and positive absence with repeated gates',async()=>{
 const x=await subsequentNoStageArchiveFixture({changed:false});try{
  const before=data(x),w=writes(x);let g=0,m=0,d=0,c=0,v=0,final=0,next;
  const r=retireSubsequentNoStage(x,{
   readGenerationFixture:async()=>{g++;return x.generationRaw;},
   readMarkerFixture:async()=>{m++;return x.markerRaw;},
   readDispatchFixture:async()=>{d++;return x.dispatchRaw;},
   readRecoveryFixture:async()=>{c++;return x.copy;},
   verifyRecoveryFixture:async q=>{v++;return x.args.verifyRecoveryFixture(q);},
   authorizeFixture:async q=>{if(q.action==='retire-subsequent-source-abandon-no-stage'){
    final++;assert.deepEqual([g,m,d,c,v],[2,2,2,2,2]);assert.equal(q.positiveNoStage,true);assert.equal(q.stagePresent,false);
    assert.equal(q.priorRegistryRaw,x.args.priorRegistryRaw);assert.equal(q.priorPhysicalRaw,x.args.priorPhysicalRaw);assert.equal(q.priorCursorRaw,x.args.priorCursorRaw);
    assert.equal(q.deleteIntentProgress,undefined);assert.equal(q.deletedProgress,undefined);
    assert.equal(q.archiveRaw,x.args.terminalIntent);assert.equal(q.archiveDigest,hash(q.archiveRaw));
    assert.equal(q.progress,x.approved.approvedProgressRaw);next=q.nextRetiredProgress;
    assert.deepEqual(JSON.parse(next)[7],[]);assert.deepEqual(data(x),before);
   }return q;}});
  const out=await r.run();assert.equal(out.progress,next);assert.deepEqual([g,m,d,c,v,final],[6,6,6,6,6,1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
 }finally{await x.close();}
});
test('subsequent source abandon no-stage retirement blocks authority, history and physical races before CAS',async()=>{
 for(const fault of ['generation','marker','dispatch','copy','active','history','receipt','archive','owner','deny']){
  const x=await subsequentNoStageArchiveFixture({changed:true});try{
   const w=writes(x);let changed=false,final=0;
   const r=retireSubsequentNoStage(x,{
    readGenerationFixture:async()=>changed&&fault==='generation'?null:x.generationRaw,
    readMarkerFixture:async()=>changed&&fault==='marker'?null:x.markerRaw,
    readDispatchFixture:async()=>changed&&fault==='dispatch'?null:x.dispatchRaw,
    readRecoveryFixture:async()=>changed&&fault==='copy'?null:x.copy,
    authorizeFixture:async q=>{if(q.action==='retire-subsequent-source-abandon-no-stage'){
     changed=true;final++;
     if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
     if(fault==='history')x.registry.data['completion-witness'].clear();
     if(fault==='receipt')x.db.data['source-receipt'].clear();
     if(fault==='archive')x.registry.data['abandon-archive'].set(U(999),'foreign');
     if(fault==='owner')x.coordinator.revoke(x.args.handle);
     if(fault==='deny')return {...q};
    }return q;}});
   await assert.rejects(r.run());await assert.rejects(r.run());assert.equal(final,1);
   assert.deepEqual(writes(x),w);assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),x.approved.approvedProgressRaw);
   assert.equal(x.registry.data['unresolved-index'].size,1);
  }finally{await x.close();}
 }
});
test('subsequent source abandon no-stage retirement rolls back each registry write without retry',async()=>{
 for(const [store,method] of [['abandon-progress','put'],['abandon-archive','add'],['source-intent','delete'],['unresolved-index','delete']]){
  const x=await subsequentNoStageArchiveFixture({changed:false});try{
   const before=data(x),w=writes(x);let next;
   x.registry.rejectWrite=(n,m)=>n===store&&m===method;
   const r=retireSubsequentNoStage(x,{authorizeFixture:async q=>{if(q.action==='retire-subsequent-source-abandon-no-stage')next=q.nextRetiredProgress;return q;}});
   await assert.rejects(r.run());x.registry.rejectWrite=null;assert(next);
   await assert.rejects(retiredSubsequentNoStage(x,next).inspect());
   await assert.rejects(r.run());await assert.rejects(retireSubsequentNoStage(x).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source abandon no-stage retirement late owner loss requires exact independent readback',async()=>{
 const x=await subsequentNoStageArchiveFixture({changed:true});try{
  const w=writes(x),before=data(x);let next;
  x.registry.afterWrite=()=>x.coordinator.revoke(x.args.handle);
  await assert.rejects(retireSubsequentNoStage(x,{authorizeFixture:async q=>{
   if(q.action==='retire-subsequent-source-abandon-no-stage')next=q.nextRetiredProgress;return q;
  }}).run());x.registry.afterWrite=null;
  assert(next);assert.equal(x.registry.data['abandon-progress'].get(x.j[3]),next);
  assert.equal(x.registry.data['abandon-archive'].get(x.j[3]),x.args.terminalIntent);assert.deepEqual(x.db.data,before[1]);
  await x.close();const fresh=await x.coordinator.acquire(x.args.profile);
  try{
   const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
   assert.equal((await retiredSubsequentNoStage(x,next,session).inspect()).status,'subsequent-source-abandon-no-stage-retired-readback');
   await assert.rejects(retireSubsequentNoStage(x,session).run());assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  }finally{await x.coordinator.close(fresh);}
 }finally{x.registry.afterWrite=null;await x.close();}
});
test('subsequent source abandon no-stage retired readback rejects historical aliases, altered archive and old admission',async()=>{
 const x=await subsequentNoStageArchiveFixture({changed:false});try{
  const q=await retireSubsequentNoStage(x).run(),w=writes(x);
  await assert.rejects(async()=>retiredSubsequentNoStage(x,edit(q.progress,a=>a[4]=U(999))).inspect());
  await assert.rejects(async()=>retiredSubsequentAbandon(x,q.progress).inspect());
  const old=JSON.parse([...x.registry.data['completion-progress'].values()][0])[4],alias=edit(q.progress,a=>a[4]=old);
  x.registry.data['abandon-progress'].set(x.j[3],alias);
  await assert.rejects(async()=>retiredSubsequentNoStage(x,alias).inspect());
  x.registry.data['abandon-progress'].set(x.j[3],q.progress);
  await assert.rejects(async()=>createSubsequentSourceAdmission(x.args));
  const inspection=await createSubsequentSourceAdmission({...x.args,subsequentAbandonInspection:true,subsequentAbandonArchiveInspection:true});
  await assert.rejects(inspection.run());
  x.registry.data['abandon-archive'].set(x.j[3],edit(x.args.terminalIntent,a=>a[4]=U(999)));
  await assert.rejects(retiredSubsequentNoStage(x,q.progress).inspect());assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

async function freshAfterAbandonFixture({noStage=false,changed=true}={}){
 const x=noStage?await subsequentNoStageArchiveFixture({changed:false}):await subsequentArchiveFixture({at:'staged'});
 try{
  let retiredRaw;
  const retire=noStage?retireSubsequentNoStage:retireSubsequentAbandon;
  await retire(x,{authorizeFixture:async q=>{if(q.nextRetiredProgress!==undefined)retiredRaw=q.nextRetiredProgress;return q;}}).run();
  assert(retiredRaw);
  const abandoned={...x.args,...x.approved,approvedRetiredRaw:retiredRaw};
  const j=[...x.j],candidate=changed?{...x.args.baseline.snapshot,envelope:'fresh-synthetic-after-abandon'}:x.args.baseline.snapshot;
  j[3]=U(910);j[4]=U(911);j[5]=U(912);j[15]='d'.repeat(40);j[18]=U(913);j[22]=changed?U(914):null;j[23]=changed?U(915):j[19];
  j[24]=await snapshotDigest(candidate);j[25]=changed?'changed':'no-change';j[26]='prepared';
  return {...x,freshArgs:{...x.args,abandoned,preparedIntent:JSON.stringify(j),expectedBinding:j.slice(6,17),candidate},freshJ:j};
 }catch(e){await x.close();throw e;}
}
const admitAfterAbandon=(x,patch={})=>createSourceAdmissionAfterSubsequentAbandon({...x.freshArgs,...patch});
test('fresh source admission after subsequent abandon retains exact archive and history for both variants and outcomes',async()=>{
 for(const noStage of [true,false])for(const changed of [true,false]){
  const x=await freshAfterAbandonFixture({noStage,changed});try{
   const before=data(x),w=writes(x),r=admitAfterAbandon(x),q=await r.run();
   assert.deepEqual(q,{status:'source-prepared-after-subsequent-abandon',intentId:x.freshJ[3],intent:x.freshArgs.preparedIntent});
   assert.equal(x.registry.data['source-intent'].get(x.freshJ[3]),x.freshArgs.preparedIntent);
   assert.equal(x.registry.data['unresolved-index'].size,1);
   for(const n of archiveStores.filter(n=>!['source-intent','unresolved-index'].includes(n)))assert.deepEqual(x.registry.data[n],before[0][n]);
   assert.deepEqual(x.db.data,before[1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
   await assert.rejects(r.run());await assert.rejects(admitAfterAbandon(x).run());
  }finally{await x.close();}
 }
});
test('fresh source admission after subsequent abandon refuses all reused allocated identities',async()=>{
 for(const field of [3,4,5,18,22,23]){
  const x=await freshAfterAbandonFixture();try{
   const j=[...x.freshJ];j[field]=x.j[5];const before=data(x),w=writes(x);
   await assert.rejects(async()=>admitAfterAbandon(x,{preparedIntent:JSON.stringify(j)}).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('fresh source admission after subsequent abandon refuses incomplete or altered archive and physical history',async()=>{
 for(const fault of ['archive','witness','progress','history','anchor','receipt','cursor','stage','index']){
  const x=await freshAfterAbandonFixture({noStage:true});try{
   if(fault==='archive')x.registry.data['abandon-archive'].clear();
   if(fault==='witness')x.registry.data['abandon-witness'].clear();
   if(fault==='progress')x.registry.data['abandon-progress'].clear();
   if(fault==='history')x.registry.data['completion-witness'].clear();
   if(fault==='anchor')x.registry.data['vault-anchor'].clear();
   if(fault==='receipt')x.db.data['source-receipt'].clear();
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   if(fault==='stage')x.db.data['staged-candidate'].set(x.j[5],'foreign');
   if(fault==='index')x.registry.data['unresolved-index'].set(x.j[10],'foreign');
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>admitAfterAbandon(x).run());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('fresh source admission after subsequent abandon binds new plan and old immutable evidence and repeats readback',async()=>{
 const x=await freshAfterAbandonFixture();try{
  const before=data(x),w=writes(x);let checks=0,final=0;
  const r=admitAfterAbandon(x,{authorizeFixture:async q=>{
   if(q.action==='readback-subsequent-source-abandon-retired')checks++;
   if(q.action==='admit-source-after-subsequent-abandon'){
    final++;assert.equal(checks,1);assert.equal(q.abandonedIntentId,x.j[3]);assert.equal(q.preparedIntent,x.freshArgs.preparedIntent);
    assert.equal(q.abandonWitness,x.approved.approvedWitnessRaw);assert.equal(q.retiredProgress,x.freshArgs.abandoned.approvedRetiredRaw);
    assert.equal(q.observations,x.args.priorPhysicalRaw);assert.deepEqual(data(x),before);
   }return q;
  }});
  await r.run();assert.deepEqual([checks,final],[2,1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
 }finally{await x.close();}
});
test('fresh source admission after subsequent abandon blocks drift or substituted permission before CAS',async()=>{
 for(const fault of ['archive','history','receipt','owner','deny']){
  const x=await freshAfterAbandonFixture({noStage:true});try{
   const w=writes(x);let final=0;
   const r=admitAfterAbandon(x,{authorizeFixture:async q=>{if(q.action==='admit-source-after-subsequent-abandon'){
    final++;
    if(fault==='archive')x.registry.data['abandon-archive'].clear();
    if(fault==='history')x.registry.data['completion-witness'].clear();
    if(fault==='receipt')x.db.data['source-receipt'].clear();
    if(fault==='owner')x.coordinator.revoke(x.args.handle);
    if(fault==='deny')return {...q};
   }return q;}});
   await assert.rejects(r.run());await assert.rejects(r.run());assert.equal(final,1);
   assert.deepEqual(writes(x),w);assert.equal(x.registry.data['source-intent'].size,0);
  }finally{await x.close();}
 }
});
test('fresh source admission after subsequent abandon rolls back both ADD faults without retry',async()=>{
 for(const name of ['source-intent','unresolved-index']){
  const x=await freshAfterAbandonFixture();try{
   const before=data(x),w=writes(x);
   x.registry.rejectWrite=(n,m)=>n===name&&m==='add';
   const r=admitAfterAbandon(x);await assert.rejects(r.run());x.registry.rejectWrite=null;
   await assert.rejects(r.run());await assert.rejects(admitAfterAbandon(x).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('fresh source admission after subsequent abandon late owner loss keeps exact reservation and denies retry',async()=>{
 const x=await freshAfterAbandonFixture();try{
  const before=data(x),w=writes(x);
  x.registry.afterWrite=()=>x.coordinator.revoke(x.args.handle);
  await assert.rejects(admitAfterAbandon(x).run());x.registry.afterWrite=null;
  assert.equal(x.registry.data['source-intent'].get(x.freshJ[3]),x.freshArgs.preparedIntent);
  assert.equal(x.registry.data['unresolved-index'].size,1);
  assert.deepEqual(x.db.data,before[1]);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  await x.close();const fresh=await x.coordinator.acquire(x.args.profile);
  try{
   const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
   await assert.rejects(admitAfterAbandon(x,session).run());assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  }finally{await x.coordinator.close(fresh);}
 }finally{x.registry.afterWrite=null;await x.close();}
});
test('fresh source admission after subsequent abandon denies mismatched binding and missing independent retired approval',async()=>{
 const x=await freshAfterAbandonFixture();try{
  const before=data(x),w=writes(x),j=[...x.freshJ];j[16]=U(999);
  await assert.rejects(async()=>admitAfterAbandon(x,{preparedIntent:JSON.stringify(j),expectedBinding:j.slice(6,17)}).run());
  await assert.rejects(async()=>admitAfterAbandon(x,{abandoned:{...x.freshArgs.abandoned,approvedRetiredRaw:undefined}}).run());
  await assert.rejects(async()=>admitAfterAbandon(x,{abandoned:{...x.freshArgs.abandoned,approvedRetiredRaw:edit(x.freshArgs.abandoned.approvedRetiredRaw,a=>a[4]=U(999))}}).run());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

async function committedFreshAdmission(x,{late=false,rollback=false}={}){
 let raw;
 if(late)x.registry.afterWrite=()=>x.coordinator.revoke(x.args.handle);
 if(rollback)x.registry.rejectWrite=(n,m)=>n==='unresolved-index'&&m==='add';
 const r=admitAfterAbandon(x,{authorizeFixture:async q=>{if(q.action==='admit-source-after-subsequent-abandon')raw=JSON.stringify(q);return q;}});
 try{if(late||rollback)await assert.rejects(r.run());else await r.run();}
 finally{x.registry.afterWrite=null;x.registry.rejectWrite=null;}
 assert(raw);return raw;
}
const readFreshAdmission=(x,raw,patch={})=>createSourceAdmissionAfterSubsequentAbandonReadback({...x.freshArgs,approvedAdmissionRaw:raw,...patch});
test('fresh source admission committed readback proves both archive paths and both outcomes without writes',async()=>{
 for(const noStage of [true,false])for(const changed of [true,false]){
  const x=await freshAfterAbandonFixture({noStage,changed});try{
   const raw=await committedFreshAdmission(x),before=data(x),w=writes(x),r=readFreshAdmission(x,raw);
   assert.deepEqual(Object.keys(r),['inspect']);
   assert.deepEqual(await r.inspect(),{status:'source-prepared-after-subsequent-abandon-readback',intentId:x.freshJ[3],intent:x.freshArgs.preparedIntent});
   await assert.rejects(r.inspect());await assert.rejects(admitAfterAbandon(x).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('fresh source admission committed readback resolves late owner loss with fresh session and exact captured approval',async()=>{
 const x=await freshAfterAbandonFixture();try{
  const raw=await committedFreshAdmission(x,{late:true}),before=data(x),w=writes(x);
  await assert.rejects(async()=>readFreshAdmission(x,raw).inspect());
  await x.close();const fresh=await x.coordinator.acquire(x.args.profile);
  try{
   const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
   assert.equal((await readFreshAdmission(x,raw,session).inspect()).status,'source-prepared-after-subsequent-abandon-readback');
   await assert.rejects(admitAfterAbandon(x,session).run());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.coordinator.close(fresh);}
 }finally{await x.close();}
});
test('fresh source admission committed readback denies rolled-back or partial registration, never retries',async()=>{
 for(const fault of ['rollback','missing-intent','missing-index']){
  const x=await freshAfterAbandonFixture();try{
   const raw=await committedFreshAdmission(x,{rollback:fault==='rollback'});
   if(fault==='missing-intent')x.registry.data['source-intent'].clear();
   if(fault==='missing-index')x.registry.data['unresolved-index'].clear();
   const before=data(x),w=writes(x);
   await assert.rejects(readFreshAdmission(x,raw).inspect());await assert.rejects(admitAfterAbandon(x).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('fresh source admission committed readback denies altered approval bytes and unapproved plan',async()=>{
 const x=await freshAfterAbandonFixture();try{
  const raw=await committedFreshAdmission(x),before=data(x),w=writes(x);
  for(const v of [undefined,raw+' ',edit(raw,a=>a.intentId=U(999)),edit(raw,a=>a.observations='foreign'),edit(raw,a=>a.abandonWitness='foreign'),edit(raw,a=>a.epoch={foreign:true})]){
   await assert.rejects(async()=>readFreshAdmission(x,v).inspect());
  }
  await assert.rejects(async()=>readFreshAdmission(x,raw,{preparedIntent:edit(x.freshArgs.preparedIntent,a=>a[4]=U(999))}).inspect());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('fresh source admission committed readback rejects drift in archive, previous history, cursor and physical stage',async()=>{
 for(const fault of ['archive','witness','progress','history','anchor','receipt','cursor','stage','active','intent','index']){
  const x=await freshAfterAbandonFixture({noStage:true});try{
   const raw=await committedFreshAdmission(x);
   if(fault==='archive')x.registry.data['abandon-archive'].clear();
   if(fault==='witness')x.registry.data['abandon-witness'].clear();
   if(fault==='progress')x.registry.data['abandon-progress'].clear();
   if(fault==='history')x.registry.data['completion-witness'].clear();
   if(fault==='anchor')x.registry.data['vault-anchor'].clear();
   if(fault==='receipt')x.db.data['source-receipt'].clear();
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   if(fault==='stage')x.db.data['staged-candidate'].set(x.freshJ[5],'foreign');
   if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
   if(fault==='intent')x.registry.data['source-intent'].set(x.freshJ[3],edit(x.freshArgs.preparedIntent,a=>a[4]=U(999)));
   if(fault==='index')x.registry.data['unresolved-index'].set(x.j[10],'foreign');
   const before=data(x),w=writes(x);
   await assert.rejects(readFreshAdmission(x,raw).inspect());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('fresh source admission committed readback binds original approval and repeats exact retired and physical checks',async()=>{
 const x=await freshAfterAbandonFixture();try{
  const raw=await committedFreshAdmission(x),before=data(x),w=writes(x);let checks=0,final=0;
  const r=readFreshAdmission(x,raw,{authorizeFixture:async q=>{
   if(q.action==='readback-subsequent-source-abandon-retired')checks++;
   if(q.action==='readback-source-admission-after-subsequent-abandon'){
    final++;assert.equal(checks,1);assert.equal(q.approvedAdmissionRaw,raw);
    assert.equal(q.preparedIntent,x.freshArgs.preparedIntent);assert.equal(q.abandonedIntentId,x.j[3]);
    assert.deepEqual(JSON.parse(q.registry)['source-intent'],[[x.freshJ[3],x.freshArgs.preparedIntent]]);
    assert.deepEqual(data(x),before);
   }return q;
  }});
  await r.inspect();assert.deepEqual([checks,final],[2,1]);assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('fresh source admission committed readback blocks evidence and owner races after permission',async()=>{
 for(const fault of ['archive','history','receipt','index','marker','owner','deny']){
  const x=await freshAfterAbandonFixture({noStage:true});try{
   const raw=await committedFreshAdmission(x),w=writes(x);let final=0,changed=false;
   const r=readFreshAdmission(x,raw,{abandoned:{...x.freshArgs.abandoned,
    readMarkerFixture:async()=>changed&&fault==='marker'?null:x.markerRaw},
    authorizeFixture:async q=>{if(q.action==='readback-source-admission-after-subsequent-abandon'){
     final++;changed=true;
     if(fault==='archive')x.registry.data['abandon-archive'].clear();
     if(fault==='history')x.registry.data['completion-witness'].clear();
     if(fault==='receipt')x.db.data['source-receipt'].clear();
     if(fault==='index')x.registry.data['unresolved-index'].clear();
     if(fault==='owner')x.coordinator.revoke(x.args.handle);
     if(fault==='deny')return {...q};
    }return q;}});
   await assert.rejects(r.inspect());assert.equal(final,1);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('fresh source admission committed readback does not expose a continuation or loosen earlier inspection inventory',async()=>{
 const x=await freshAfterAbandonFixture();try{
  const raw=await committedFreshAdmission(x),before=data(x),w=writes(x);
  const r=readFreshAdmission(x,raw);assert.deepEqual(Object.keys(r),['inspect']);await r.inspect();
  await assert.rejects(async()=>createSubsequentSourceAbandonRetiredReadback({...x.freshArgs.abandoned}).inspect());
  await assert.rejects(async()=>admitAfterAbandon(x,{approvedAdmissionRaw:raw}).run());
  await assert.rejects(async()=>createSubsequentSourceAdmission(x.freshArgs));
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

async function singleArchiveHistoryFixture({subsequent=false,noStage=false,changed=true,at='staged',marker=null,allocatedBase=null,priorSeed=null,captureCompletion=false}={}){
 const extra={allocatedBase,priorSeed,captureCompletion};
 const x=subsequent?(noStage?await subsequentNoStageArchiveFixture({changed,marker,...extra}):await subsequentArchiveFixture({at,marker,...extra})):
  (noStage?await noStageArchiveFixture({changed,marker,...extra}):await archiveFixture({at,marker,...extra}));
 try{
  let retiredRaw;
  const retire=subsequent?(noStage?retireSubsequentNoStage:retireSubsequentAbandon):(noStage?retireNoStage:retireAbandon);
  await retire(x,{authorizeFixture:async q=>{if(q.nextRetiredProgress!==undefined)retiredRaw=q.nextRetiredProgress;return q;}}).run();
  assert(retiredRaw);
  return {...x,historyArgs:{...x.args,...x.approved,approvedRetiredRaw:retiredRaw}};
 }catch(e){await x.close();throw e;}
}
const archiveHistory=(x,patch={})=>createSingleArchivedSourceHistoryReader({...x.historyArgs,...patch});
test('single archived source history verifies exact initial and subsequent no-stage changed/no-change without writes',async()=>{
 for(const subsequent of [false,true])for(const changed of [false,true]){
  const x=await singleArchiveHistoryFixture({subsequent,noStage:true,changed});try{
   const before=data(x),w=writes(x),r=archiveHistory(x),q=await r.inspect();
   assert.deepEqual(Object.keys(r),['inspect']);assert(Object.isFrozen(q));assert(Object.isFrozen(q.excludedAllocatedIds));
   assert.equal(q.status,'single-archived-source-history-verified');assert.equal(q.intentId,x.j[3]);
   assert.equal(q.terminalDigest,hash(x.args.terminalIntent));assert.equal(q.witnessDigest,hash(x.approved.approvedWitnessRaw));
   assert.equal(q.retiredRevision,JSON.parse(x.historyArgs.approvedRetiredRaw)[4]);assert.equal(q.stageDisposition,'never-staged');
   assert.equal(q.priorCursorDigest,x.j[17]);
   assert.deepEqual(q.excludedAllocatedIds,[...new Set(q.excludedAllocatedIds)].sort());
   for(const v of [x.j[3],x.j[4],x.j[5],x.j[18],JSON.parse(x.approved.approvedProgressRaw)[4],q.retiredRevision])assert(q.excludedAllocatedIds.includes(v));
   if(changed)for(const v of x.j.slice(22,24))assert(q.excludedAllocatedIds.includes(v));
   if(subsequent)for(const v of JSON.parse(x.args.priorCursorRaw).slice(8,11))assert(q.excludedAllocatedIds.includes(v));
   await assert.rejects(r.inspect());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('single archived source history verifies retained-stage variants and includes every allocated revision',async()=>{
 for(const subsequent of [false,true])for(const at of ['staged','stage-ahead']){
  const x=await singleArchiveHistoryFixture({subsequent,at,marker:'synthetic-existing-marker'});try{
   const before=data(x),w=writes(x),q=await archiveHistory(x).inspect();
   assert.equal(q.stageDisposition,'deleted');
   for(const v of [x.j[3],x.j[4],x.j[5],x.j[18],x.j[22],x.j[23],JSON.parse(x.args.terminalIntent)[4],
    ...['approvedProgressRaw','approvedDeleteIntentRaw','approvedDeletedRaw','approvedRetiredRaw'].map(k=>JSON.parse(x.historyArgs[k])[4])])assert(q.excludedAllocatedIds.includes(v));
   if(subsequent){
    const h=JSON.parse(x.args.priorRegistryRaw);
    for(const [,raw] of h['completion-witness']){
     const v=JSON.parse(raw);for(const id of [v[6],v[8],v[11],...v[12].flatMap(d=>[d[2],d[3],d[4],d[12]])])assert(q.excludedAllocatedIds.includes(id));
    }
   }
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('single archived source history rejects missing or foreign inventory and unresolved reservations',async()=>{
 for(const fault of ['archive','witness','progress','foreign','journal','intent','index','history','anchor']){
  const x=await singleArchiveHistoryFixture({subsequent:true,noStage:true});try{
   if(fault==='archive')x.registry.data['abandon-archive'].clear();
   if(fault==='witness')x.registry.data['abandon-witness'].clear();
   if(fault==='progress')x.registry.data['abandon-progress'].clear();
   if(fault==='foreign')x.registry.data['abandon-archive'].set(U(999),'foreign');
   if(fault==='journal')x.registry.data['journal'].set(U(999),'foreign');
   if(fault==='intent')x.registry.data['source-intent'].set(U(999),'foreign');
   if(fault==='index')x.registry.data['unresolved-index'].set(x.j[10],'foreign');
   if(fault==='history')x.registry.data['completion-witness'].clear();
   if(fault==='anchor')x.registry.data['vault-anchor'].clear();
   const before=data(x),w=writes(x);await assert.rejects(archiveHistory(x).inspect());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('single archived source history rejects forged matching archive/progress approval and missing independent deletion evidence',async()=>{
 const x=await singleArchiveHistoryFixture({subsequent:true});try{
  const w=writes(x),raw=x.historyArgs.approvedRetiredRaw;
  await assert.rejects(async()=>archiveHistory(x,{approvedDeletedRaw:undefined}).inspect());
  const alias=JSON.parse([...x.registry.data['completion-progress'].values()][0])[4];
  const forged=edit(raw,a=>a[4]=alias);x.registry.data['abandon-progress'].set(x.j[3],forged);
  const before=data(x);await assert.rejects(archiveHistory(x,{approvedRetiredRaw:forged}).inspect());assert.deepEqual(data(x),before);
  x.registry.data['abandon-progress'].set(x.j[3],raw);
  const terminal=edit(x.args.terminalIntent,a=>a[26]='committing');
  x.registry.data['abandon-archive'].set(x.j[3],terminal);
  await assert.rejects(archiveHistory(x,{terminalIntent:terminal}).inspect());
  assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('single archived source history rejects changed physical baseline, marker, retained receipts and cursor',async()=>{
 for(const fault of ['active','stage','receipt','cursor','marker','copy']){
  const x=await singleArchiveHistoryFixture({subsequent:true,noStage:true});try{
   const patch={};
   if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
   if(fault==='stage')x.db.data['staged-candidate'].set(x.j[5],'foreign');
   if(fault==='receipt')x.db.data['source-receipt'].clear();
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   if(fault==='marker')patch.readMarkerFixture=async()=>null;
   if(fault==='copy')patch.readRecoveryFixture=async()=>null;
   const before=data(x),w=writes(x);
   await assert.rejects(archiveHistory(x,patch).inspect());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('single archived source history binds full inventory digest and repeats actual retirement checks after permission',async()=>{
 const x=await singleArchiveHistoryFixture({subsequent:true});try{
  const before=data(x),w=writes(x);let checks=0,final=0,projection;
  const r=archiveHistory(x,{authorizeFixture:async q=>{
   if(q.action==='readback-subsequent-source-abandon-retired')checks++;
   if(q.action==='inspect-single-archived-source-history'){
    final++;assert.equal(checks,1);projection=q.projection;assert.equal(projection.registryDigest,hash(q.registry));
    const rows=JSON.parse(q.registry);assert.deepEqual(Object.keys(rows),archiveStores);
    assert.deepEqual(rows['abandon-archive'],[[x.j[3],x.args.terminalIntent]]);
    assert.deepEqual(data(x),before);
   }return q;
  }});
  assert.deepEqual(await r.inspect(),projection);assert.deepEqual([checks,final],[2,1]);
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('single archived source history rejects races after permission and substituted permission',async()=>{
 for(const fault of ['archive','receipt','marker','owner','deny']){
  const x=await singleArchiveHistoryFixture({subsequent:true,noStage:true});try{
   const w=writes(x);let changed=false,final=0;
   const r=archiveHistory(x,{readMarkerFixture:async()=>changed&&fault==='marker'?null:x.markerRaw,
    authorizeFixture:async q=>{if(q.action==='inspect-single-archived-source-history'){
     changed=true;final++;
     if(fault==='archive')x.registry.data['abandon-archive'].clear();
     if(fault==='receipt')x.db.data['source-receipt'].clear();
     if(fault==='owner')x.coordinator.revoke(x.args.handle);
     if(fault==='deny')return {...q};
    }return q;}});
   await assert.rejects(r.inspect());await assert.rejects(r.inspect());assert.equal(final,1);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('single archived source history does not enable old admission, progress or writes and requires explicit fixture',async()=>{
 const x=await singleArchiveHistoryFixture({subsequent:true});try{
  const before=data(x),w=writes(x);
  const r=archiveHistory(x);await r.inspect();assert.deepEqual(Object.keys(r),['inspect']);
  await assert.rejects(async()=>archiveHistory(x,{archiveFixture:false}).inspect());
  await assert.rejects(async()=>archiveHistory(x,{subsequentAbandonInspection:true}).inspect());
  await assert.rejects(async()=>createSubsequentSourceAdmission(x.args));
  await assert.rejects(async()=>createSubsequentSourceIntentRegistry(x.args));
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

function historyCapture(x){
 const names=['preparedIntent','terminalIntent','approvedWitnessRaw','approvedProgressRaw','approvedRetiredRaw','baselineMarkerObservation',
  'priorCursorRaw','positiveInitialCursorAbsence','firstScope','firstVault','expectedBinding','baseline','candidate',
  'approvedDeleteIntentRaw','approvedDeletedRaw','priorRegistryRaw','priorPhysicalRaw','expectedScopeAnchor','expectedVaultAnchor'];
 return Object.fromEntries(names.filter(n=>x.historyArgs[n]!==undefined).map(n=>[n,x.historyArgs[n]]));
}
function inventoryRaw(db){
 return JSON.stringify(Object.fromEntries(archiveStores.map(n=>[n,[...db.data[n]].sort(([a],[b])=>JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0)])));
}
// Independently retired fixture cases assembled into one metadata inventory.
// This does NOT execute successive cancellations on one actual database.
async function multiArchiveHistoryFixture({subsequent=false,firstNoStage=true,secondNoStage=false}={}){
 const x=await singleArchiveHistoryFixture({subsequent,noStage:firstNoStage,changed:!firstNoStage});
 let y,fresh;
 try{
  await archiveHistory(x).inspect();
  const seed=subsequent?{registry:JSON.parse(x.args.priorRegistryRaw),physical:structuredClone(x.db.data)}:null;
  // Same physical binding, even across independent synthetic coordinators:
  // release the first owner before creating the second fixture.
  await x.close();
  y=await singleArchiveHistoryFixture({subsequent,noStage:secondNoStage,changed:true,allocatedBase:1000,priorSeed:seed});
  await archiveHistory(y).inspect();
  const capture=[historyCapture(x),historyCapture(y)];
  await y.close();
  const registry=new Db(registryName,archiveStores,Object.fromEntries(archiveStores.map(n=>[n,
   ['abandon-archive','abandon-witness','abandon-progress'].includes(n)?[...x.registry.data[n],...y.registry.data[n]]:[...x.registry.data[n]]])));
  // A new exclusive owner inspects the combined metadata; never reuse an
  // expired handle or disable the cross-coordinator lock.
  fresh=await x.coordinator.acquire(x.args.profile);
  const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
  return {...x,registry,other:y,args:{...x.args,...session},historyArgs:{...x.historyArgs,...session,db:registry,approvedArchivesRaw:JSON.stringify(capture),approvedRegistryRaw:inventoryRaw(registry)},
   close:()=>x.coordinator.close(fresh)};
 }catch(e){if(fresh)await x.coordinator.close(fresh);if(y)await y.close();await x.close();throw e;}
}
const multiHistory=(x,patch={})=>createArchivedSourceHistoryMetadataReader({...x.historyArgs,...patch});
test('multi archived source metadata verifies two initial retired archives with no completion, no writes',async()=>{
 for(const firstNoStage of [true,false]){
  const x=await multiArchiveHistoryFixture({firstNoStage,secondNoStage:!firstNoStage});try{
   const before=data(x),w=writes(x),r=multiHistory(x),q=await r.inspect();
   assert.deepEqual(Object.keys(r),['inspect']);assert.equal(q.status,'archived-source-history-metadata-verified');
   assert.equal(q.registryDigest,hash(x.historyArgs.approvedRegistryRaw));assert.equal(q.entries.length,2);
   assert.deepEqual(q.entries.map(e=>e.intentId),[x.j[3],x.other.j[3]]);
   assert.deepEqual(q.entries.map(e=>e.stageDisposition),firstNoStage?['never-staged','deleted']:['deleted','never-staged']);
   for(const a of [x,x.other])for(const v of [a.j[3],a.j[4],a.j[5],a.j[18],JSON.parse(a.historyArgs.approvedRetiredRaw)[4]])assert(q.excludedAllocatedIds.includes(v));
   assert(Object.isFrozen(q.entries));assert(Object.isFrozen(q.excludedAllocatedIds));
   await assert.rejects(r.inspect());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('multi archived source metadata verifies subsequent archives against the same captured completion frontier',async()=>{
 const x=await multiArchiveHistoryFixture({subsequent:true});try{
  const before=data(x),w=writes(x),q=await multiHistory(x).inspect();
  assert.equal(q.entries.length,2);assert(q.entries.every(e=>e.priorCursorDigest===x.j[17]));
  for(const v of JSON.parse(x.args.priorCursorRaw).slice(8,11))assert(q.excludedAllocatedIds.includes(v));
  for(const [,raw] of JSON.parse(x.args.priorRegistryRaw)['completion-witness']){
   const a=JSON.parse(raw);for(const v of [a[6],a[8],a[11],...a[12].flatMap(d=>[d[2],d[3],d[4],d[12]])])assert(q.excludedAllocatedIds.includes(v));
  }
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('multi archived source metadata rejects missing foreign or unresolved inventory even with matching supplied registry',async()=>{
 for(const fault of ['archive','witness','progress','foreign','journal','intent','index','history','anchor']){
  const x=await multiArchiveHistoryFixture({subsequent:true});try{
   const k=x.other.j[3];
   if(fault==='archive')x.registry.data['abandon-archive'].delete(k);
   if(fault==='witness')x.registry.data['abandon-witness'].delete(k);
   if(fault==='progress')x.registry.data['abandon-progress'].delete(k);
   if(fault==='foreign')x.registry.data['abandon-archive'].set(U(999),'foreign');
   if(fault==='journal')x.registry.data['journal'].set(U(999),'foreign');
   if(fault==='intent')x.registry.data['source-intent'].set(U(999),'foreign');
   if(fault==='index')x.registry.data['unresolved-index'].set(x.j[10],'foreign');
   if(fault==='history')x.registry.data['completion-witness'].clear();
   if(fault==='anchor')x.registry.data['vault-anchor'].clear();
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>multiHistory(x,{approvedRegistryRaw:inventoryRaw(x.registry)}).inspect());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('multi archived source metadata rejects cross-archive allocated progress alias even if exact local bytes match',async()=>{
 const x=await multiArchiveHistoryFixture();try{
  const captures=JSON.parse(x.historyArgs.approvedArchivesRaw),alias=JSON.parse(captures[0].approvedRetiredRaw)[4];
  captures[1].approvedRetiredRaw=edit(captures[1].approvedRetiredRaw,a=>a[4]=alias);
  x.registry.data['abandon-progress'].set(x.other.j[3],captures[1].approvedRetiredRaw);
  const before=data(x),w=writes(x);
  await assert.rejects(multiHistory(x,{approvedRegistryRaw:inventoryRaw(x.registry),approvedArchivesRaw:JSON.stringify(captures)}).inspect());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('multi archived source metadata rejects incomplete, duplicate, or changed independent captures',async()=>{
 const x=await multiArchiveHistoryFixture({subsequent:true});try{
  const raw=x.historyArgs.approvedArchivesRaw,before=data(x),w=writes(x);
  const faults=[raw+' ',edit(raw,a=>a.pop()),edit(raw,a=>a[1]=a[0]),edit(raw,a=>delete a[1].approvedDeletedRaw),
   edit(raw,a=>a[1].priorPhysicalRaw='{}'),edit(raw,a=>a[1].baseline.snapshot.envelope='changed'),
   edit(raw,a=>a[1].baselineMarkerObservation='[]')];
  for(const v of faults)await assert.rejects(async()=>multiHistory(x,{approvedArchivesRaw:v}).inspect());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('multi archived source metadata binds exact independent inventory and capture bytes and repeats verification',async()=>{
 const x=await multiArchiveHistoryFixture({subsequent:true});try{
  const before=data(x),w=writes(x);let final=0,projection;
  const r=multiHistory(x,{authorizeFixture:async q=>{
   assert.equal(q.action,'inspect-archived-source-history-metadata');final++;projection=q.projection;
   assert.equal(q.registry,x.historyArgs.approvedRegistryRaw);assert.equal(q.approvedArchivesRaw,x.historyArgs.approvedArchivesRaw);
   assert.equal(projection.registryDigest,hash(q.registry));assert.deepEqual(data(x),before);return q;
  }});
  assert.deepEqual(await r.inspect(),projection);assert.equal(final,1);
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('multi archived source metadata blocks owner and registry drift after permission',async()=>{
 for(const fault of ['archive','history','owner','deny']){
  const x=await multiArchiveHistoryFixture({subsequent:true});try{
   const w=writes(x);let final=0;
   const r=multiHistory(x,{authorizeFixture:async q=>{
    final++;if(fault==='archive')x.registry.data['abandon-archive'].clear();
    if(fault==='history')x.registry.data['completion-witness'].clear();
    if(fault==='owner')x.coordinator.revoke(x.args.handle);
    return fault==='deny'?{...q}:q;
   }});
   await assert.rejects(r.inspect());await assert.rejects(r.inspect());assert.equal(final,1);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('multi archived source metadata is not current physical proof and preserves old strict admission paths',async()=>{
 const x=await multiArchiveHistoryFixture({subsequent:true});try{
  const w=writes(x);
  x.db.data['vault-record'].get('current').snapshot.envelope='later-unverified-physical-state';
  const before=data(x),q=await multiHistory(x).inspect();assert.equal(q.status,'archived-source-history-metadata-verified');
  assert.equal(q.currentPhysicalVerified,undefined);assert.equal(q.authority,undefined);
  await assert.rejects(async()=>archiveHistory(x).inspect());
  await assert.rejects(async()=>createSubsequentSourceAdmission(x.args));
  await assert.rejects(async()=>createSubsequentSourceIntentRegistry(x.args));
  await assert.rejects(async()=>multiHistory(x,{archiveFixture:false}).inspect());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

// Two independent retired fixtures around one intervening successful source
// completion; exact archived bytes assembled into one synthetic inventory.
// Not actual successive execution with archives present in the live writer.
async function acrossArchiveFrontiersFixture({firstNoStage=true,secondNoStage=false,captureCompletion=false}={}){
 const x=await singleArchiveHistoryFixture({noStage:firstNoStage,changed:true,allocatedBase:1000,marker:null});
 let y,fresh;
 try{
  await archiveHistory(x).inspect();await x.close();
  y=await singleArchiveHistoryFixture({subsequent:true,noStage:secondNoStage,changed:true,marker:'later-synthetic-marker',captureCompletion});
  await archiveHistory(y).inspect();
  const captures=[historyCapture(x),historyCapture(y)];await y.close();
  const registry=new Db(registryName,archiveStores,Object.fromEntries(archiveStores.map(n=>[n,
   ['abandon-archive','abandon-witness','abandon-progress'].includes(n)?[...x.registry.data[n],...y.registry.data[n]]:[...y.registry.data[n]]])));
  fresh=await y.coordinator.acquire(y.args.profile);
  const session={handle:fresh,epoch:y.coordinator.inspect(fresh).epoch};
  return {...y,registry,earlier:x,args:{...y.args,...session},historyArgs:{...y.historyArgs,...session,db:registry,
   approvedArchivesRaw:JSON.stringify(captures),approvedRegistryRaw:inventoryRaw(registry)},
   close:()=>y.coordinator.close(fresh)};
 }catch(e){if(fresh)await y.coordinator.close(fresh);if(y)await y.close();await x.close();throw e;}
}
const acrossHistory=(x,patch={})=>createArchivedSourceHistoryAcrossFrontiersReader({...x.historyArgs,...patch});
test('archive frontiers verify initial and later cancellation with intervening completed source without writes',async()=>{
 for(const firstNoStage of [true,false]){
  const x=await acrossArchiveFrontiersFixture({firstNoStage,secondNoStage:!firstNoStage});try{
   const before=data(x),w=writes(x),r=acrossHistory(x),q=await r.inspect();
   assert.deepEqual(Object.keys(r),['inspect']);assert.equal(q.status,'archived-source-history-frontiers-verified');
   assert.equal(q.completionCount,1);assert.equal(q.frontierCount,2);assert.equal(q.registryDigest,hash(x.historyArgs.approvedRegistryRaw));
   const early=q.entries.find(e=>e.intentId===x.earlier.j[3]),late=q.entries.find(e=>e.intentId===x.j[3]);
   assert.equal(early.historicalCompletionCount,0);assert.equal(late.historicalCompletionCount,1);
   assert.equal(early.priorCursorDigest,null);assert.equal(late.priorCursorDigest,x.j[17]);
   assert.equal(early.stageDisposition,firstNoStage?'never-staged':'deleted');
   assert.equal(late.stageDisposition,firstNoStage?'deleted':'never-staged');
   assert.notEqual(x.earlier.j[21],x.j[21]);
   assert.equal(late.historicalCompletionDigest,hash(x.args.priorRegistryRaw));
   for(const a of [x,x.earlier])for(const v of [a.j[3],a.j[4],a.j[5],a.j[18],JSON.parse(a.historyArgs.approvedRetiredRaw)[4]])assert(q.excludedAllocatedIds.includes(v));
   await assert.rejects(r.inspect());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('archive frontiers are reconstructed from exact chains not archive order or current baseline',async()=>{
 const x=await acrossArchiveFrontiersFixture();try{
  const w=writes(x),a=await acrossHistory(x).inspect(),raw=edit(x.historyArgs.approvedArchivesRaw,v=>v.reverse());
  x.db.data['vault-record'].get('current').snapshot.envelope='later-unverified-state';
  const before=data(x),b=await acrossHistory(x,{approvedArchivesRaw:raw}).inspect();
  assert.deepEqual(a,b);assert.equal(b.currentPhysicalVerified,undefined);assert.equal(b.authority,undefined);
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('archive frontiers reject missing or altered completion prefix, anchors or receipt evidence',async()=>{
 const x=await acrossArchiveFrontiersFixture();try{
  const raw=x.historyArgs.approvedArchivesRaw,before=data(x),w=writes(x);
  for(const v of [
   edit(raw,a=>a[1].priorRegistryRaw=edit(a[1].priorRegistryRaw,h=>h['completion-witness']=[])),
   edit(raw,a=>a[1].priorRegistryRaw=edit(a[1].priorRegistryRaw,h=>h['completion-progress']=[])),
   edit(raw,a=>a[1].expectedVaultAnchor='foreign'),
   edit(raw,a=>a[1].expectedScopeAnchor='foreign'),
   edit(raw,a=>a[1].priorPhysicalRaw=edit(a[1].priorPhysicalRaw,h=>h.retainedSourceReceipts=[])),
   edit(raw,a=>a[1].priorPhysicalRaw=edit(a[1].priorPhysicalRaw,h=>h.observedRaw=edit(h.observedRaw,o=>o.stage='foreign'))),
   edit(raw,a=>a[0].baseline.snapshot.envelope='changed')]){
   await assert.rejects(async()=>acrossHistory(x,{approvedArchivesRaw:v}).inspect());
  }
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('archive frontiers reject older archive allocation alias with later completion or later archive',async()=>{
 const x=await acrossArchiveFrontiersFixture();try{
  const captures=JSON.parse(x.historyArgs.approvedArchivesRaw),original=captures[0].approvedRetiredRaw,w=writes(x);
  const old=JSON.parse([...x.registry.data['completion-progress'].values()][0])[4];
  for(const alias of [old,JSON.parse(captures[1].approvedRetiredRaw)[4],JSON.parse(x.args.priorCursorRaw)[8]]){
   captures[0].approvedRetiredRaw=edit(original,a=>a[4]=alias);
   x.registry.data['abandon-progress'].set(x.earlier.j[3],captures[0].approvedRetiredRaw);
   const before=data(x);
   await assert.rejects(acrossHistory(x,{approvedRegistryRaw:inventoryRaw(x.registry),approvedArchivesRaw:JSON.stringify(captures)}).inspect());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }
 }finally{await x.close();}
});
test('archive frontiers reject incomplete or forged current inventory and unknown reservations',async()=>{
 for(const fault of ['witness','progress','anchor','archive','index','intent']){
  const x=await acrossArchiveFrontiersFixture();try{
   if(fault==='witness')x.registry.data['completion-witness'].clear();
   if(fault==='progress')x.registry.data['completion-progress'].clear();
   if(fault==='anchor')x.registry.data['scope-anchor'].clear();
   if(fault==='archive')x.registry.data['abandon-archive'].delete(x.earlier.j[3]);
   if(fault==='index')x.registry.data['unresolved-index'].set(x.j[10],'foreign');
   if(fault==='intent')x.registry.data['source-intent'].set(U(999),'foreign');
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>acrossHistory(x,{approvedRegistryRaw:inventoryRaw(x.registry)}).inspect());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('archive frontiers bind independent capture and complete inventory to separate approval',async()=>{
 const x=await acrossArchiveFrontiersFixture();try{
  const before=data(x),w=writes(x);let final=0,projection;
  const r=acrossHistory(x,{authorizeFixture:async q=>{
   assert.equal(q.action,'inspect-archived-source-history-frontiers');final++;projection=q.projection;
   assert.equal(q.registry,x.historyArgs.approvedRegistryRaw);assert.equal(q.approvedArchivesRaw,x.historyArgs.approvedArchivesRaw);
   assert.equal(projection.registryDigest,hash(q.registry));assert.deepEqual(data(x),before);return q;
  }});
  assert.deepEqual(await r.inspect(),projection);assert.equal(final,1);
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('archive frontiers deny races after approval and owner loss without write or retry',async()=>{
 for(const fault of ['archive','history','owner','deny']){
  const x=await acrossArchiveFrontiersFixture();try{
   const w=writes(x);let final=0;
   const r=acrossHistory(x,{authorizeFixture:async q=>{
    final++;if(fault==='archive')x.registry.data['abandon-archive'].clear();
    if(fault==='history')x.registry.data['completion-witness'].clear();
    if(fault==='owner')x.coordinator.revoke(x.args.handle);
    return fault==='deny'?{...q}:q;
   }});
   await assert.rejects(r.inspect());await assert.rejects(r.inspect());assert.equal(final,1);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('archive frontiers require distinct historical frontiers and preserve original strict routes',async()=>{
 const x=await acrossArchiveFrontiersFixture();try{
  const before=data(x),w=writes(x);
  await acrossHistory(x).inspect();await assert.rejects(async()=>multiHistory(x).inspect());
  await assert.rejects(async()=>archiveHistory(x).inspect());
  await assert.rejects(async()=>createSubsequentSourceAdmission(x.args));
  await assert.rejects(async()=>createSubsequentSourceIntentRegistry(x.args));
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
 const y=await multiArchiveHistoryFixture({subsequent:true});try{
  const before=data(y),w=writes(y);
  await assert.rejects(acrossHistory(y).inspect());await multiHistory(y).inspect();
  assert.deepEqual(data(y),before);assert.deepEqual(writes(y),w);
 }finally{await y.close();}
});

const reconciledHistory=(x,frontierMode,patch={})=>createArchivedSourceHistoryReconciliationReader({...x.historyArgs,frontierMode,...patch});
test('archive reconciliation verifies initial same-frontier full physical inventory and positive absence without writes',async()=>{
 for(const firstNoStage of [true,false]){
  const x=await multiArchiveHistoryFixture({firstNoStage,secondNoStage:!firstNoStage});try{
   const before=data(x),w=writes(x),r=reconciledHistory(x,'same'),q=await r.inspect();
   assert.deepEqual(Object.keys(r),['inspect']);assert.equal(q.status,'archived-source-history-reconciled');
   assert.equal(q.entries.length,2);assert.equal(q.physical.activeRevision,x.j[19]);
   assert.equal(q.physical.activeSnapshotDigest,x.j[21]);assert.equal(q.physical.cursorDigest,null);
   assert.equal(q.physical.retainedReceiptCount,0);assert.equal(q.physical.unresolvedArtifactsAbsent,true);
   assert(Object.isFrozen(q.physical));assert.equal(q.authority,undefined);
   await assert.rejects(r.inspect());assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('archive reconciliation verifies subsequent same-frontier actual retained receipt and cursor',async()=>{
 const x=await multiArchiveHistoryFixture({subsequent:true});try{
  const before=data(x),w=writes(x),q=await reconciledHistory(x,'same').inspect();
  assert.equal(q.physical.activeRevision,x.j[19]);assert.equal(q.physical.cursorDigest,x.j[17]);
  assert.equal(q.physical.retainedReceiptCount,1);assert.equal(q.physical.physicalDigest,hash(x.args.priorPhysicalRaw));
  assert.equal(q.registryDigest,hash(x.historyArgs.approvedRegistryRaw));assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('archive reconciliation across historical frontiers checks latest not earlier baseline',async()=>{
 for(const firstNoStage of [true,false]){
  const x=await acrossArchiveFrontiersFixture({firstNoStage,secondNoStage:!firstNoStage});try{
   const before=data(x),w=writes(x),q=await reconciledHistory(x,'across').inspect();
   assert.equal(q.completionCount,1);assert.equal(q.frontierCount,2);
   assert.equal(q.physical.activeRevision,x.j[19]);assert.notEqual(q.physical.activeRevision,x.earlier.j[19]);
   assert.equal(q.physical.activeSnapshotDigest,x.j[21]);assert.equal(q.physical.physicalDigest,hash(x.args.priorPhysicalRaw));
   assert.equal(q.physical.cursorDigest,x.j[17]);assert.equal(q.physical.retainedReceiptCount,1);
   assert.equal(q.entries.find(e=>e.intentId===x.earlier.j[3]).historicalCompletionCount,0);
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('archive reconciliation rejects physical drift, missing or foreign receipts and unresolved artifacts',async()=>{
 for(const fault of ['active','revision','migration','state','cursor','missing-receipt','altered-receipt','foreign-receipt','stage','generic','extra-active']){
  const x=await acrossArchiveFrontiersFixture();try{
   const d=x.db.data,active=d['vault-record'].get('current');
   if(fault==='active')active.snapshot.envelope='changed';
   if(fault==='revision')active.revision=U(999);
   if(fault==='migration')active.migrationId=U(999);
   if(fault==='state')active.state='unknown';
   if(fault==='cursor')d['source-cursor'].clear();
   if(fault==='missing-receipt')d['source-receipt'].clear();
   if(fault==='altered-receipt'){const k=[...d['source-receipt'].keys()][0];d['source-receipt'].set(k,'foreign');}
   if(fault==='foreign-receipt')d['source-receipt'].set(U(999),'foreign');
   if(fault==='stage')d['staged-candidate'].set(U(999),'foreign');
   if(fault==='generic')d.receipt.set(U(999),'foreign');
   if(fault==='extra-active')d['vault-record'].set('foreign',active);
   const before=data(x),w=writes(x);
   await assert.rejects(reconciledHistory(x,'across').inspect());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('archive reconciliation rejects missing historical captures, inventory or mismatched frontier mode',async()=>{
 const x=await acrossArchiveFrontiersFixture();try{
  const before=data(x),w=writes(x),raw=x.historyArgs.approvedArchivesRaw;
  for(const mode of [undefined,'unknown','same'])await assert.rejects(async()=>reconciledHistory(x,mode).inspect());
  for(const v of [edit(raw,a=>a.pop()),edit(raw,a=>a[1].priorPhysicalRaw=edit(a[1].priorPhysicalRaw,h=>h.retainedSourceReceipts=[])),
   edit(raw,a=>a[1].priorPhysicalRaw=edit(a[1].priorPhysicalRaw,h=>h.observedRaw=edit(h.observedRaw,o=>o.migrationId=U(999))))])
   await assert.rejects(async()=>reconciledHistory(x,'across',{approvedArchivesRaw:v}).inspect());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('archive reconciliation binds actual physical bytes and complete independent history to explicit permission',async()=>{
 const x=await acrossArchiveFrontiersFixture();try{
  const before=data(x),w=writes(x);let final=0,projection;
  const r=reconciledHistory(x,'across',{authorizeFixture:async q=>{
   assert.equal(q.action,'reconcile-archived-source-history');final++;projection=q.projection;
   assert.equal(q.frontierMode,'across');assert.equal(q.physicalRaw,x.args.priorPhysicalRaw);
   assert.equal(q.registry,x.historyArgs.approvedRegistryRaw);assert.equal(q.approvedArchivesRaw,x.historyArgs.approvedArchivesRaw);
   assert.equal(projection.physical.physicalDigest,hash(q.physicalRaw));assert.deepEqual(data(x),before);return q;
  }});
  assert.deepEqual(await r.inspect(),projection);assert.equal(final,1);
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});
test('archive reconciliation rejects physical registry and owner races after permission',async()=>{
 for(const fault of ['archive','history','active','cursor','receipt','stage','owner','deny']){
  const x=await acrossArchiveFrontiersFixture();try{
   const w=writes(x);let final=0;
   const r=reconciledHistory(x,'across',{authorizeFixture:async q=>{
    final++;
    if(fault==='archive')x.registry.data['abandon-archive'].clear();
    if(fault==='history')x.registry.data['completion-witness'].clear();
    if(fault==='active')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
    if(fault==='cursor')x.db.data['source-cursor'].clear();
    if(fault==='receipt')x.db.data['source-receipt'].clear();
    if(fault==='stage')x.db.data['staged-candidate'].set(U(999),'foreign');
    if(fault==='owner')x.coordinator.revoke(x.args.handle);
    return fault==='deny'?{...q}:q;
   }});
   await assert.rejects(r.inspect());await assert.rejects(r.inspect());assert.equal(final,1);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('archive reconciliation does not confer admission or authority and preserves metadata-only boundaries',async()=>{
 const x=await acrossArchiveFrontiersFixture();try{
  const before=data(x),w=writes(x),q=await reconciledHistory(x,'across').inspect();
  assert.equal(q.authority,undefined);assert.equal(q.admission,undefined);
  await assert.rejects(async()=>createSubsequentSourceAdmission(x.args));
  await assert.rejects(async()=>createSubsequentSourceIntentRegistry(x.args));
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  x.db.data['vault-record'].get('current').snapshot.envelope='unverified';
  const drift=data(x);
  assert.equal((await acrossHistory(x).inspect()).status,'archived-source-history-frontiers-verified');
  await assert.rejects(reconciledHistory(x,'across').inspect());
  await assert.rejects(async()=>acrossHistory(x,{frontierMode:'across'}).inspect());
  assert.deepEqual(data(x),drift);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

let nextInitialAdmissionId=3000;
async function initialAdmissionFixture({multiple=false,changed=true,archiveNoStage=false,subsequent=false}={}){
 const x=multiple?await multiArchiveHistoryFixture({subsequent}):
  await singleArchiveHistoryFixture({subsequent,noStage:archiveNoStage});
 try{
  const args={...x.args,db:x.registry,vaultDb:x.db,archiveFixture:true};
  const baseline=structuredClone(x.args.baseline),candidate=changed?{...baseline.snapshot,envelope:'new-synthetic-source'}:baseline.snapshot;
  const j=JSON.parse(x.args.preparedIntent);
  for(const field of [3,4,5,18])j[field]=U(nextInitialAdmissionId++);
  j[22]=changed?U(nextInitialAdmissionId++):null;
  j[23]=changed?U(nextInitialAdmissionId++):j[19];
  j[24]=await snapshotDigest(candidate);
  j[25]=changed?'changed':'no-change';
  // This fresh source preview has a new snapshot stamp, independently
  // captured before the admission module reads either database.
  j[15]='e'.repeat(40);
  const preparedIntent=JSON.stringify(j),previewId=U(nextInitialAdmissionId++);
  const previewRaw=JSON.stringify([previewId,preparedIntent,hash(x.generationRaw),x.markerRaw]);
  let approvedAdmissionRaw;
  return {...x,j,previewRaw,get approvedAdmissionRaw(){return approvedAdmissionRaw;},admissionArgs:{
   ...args,baseline,candidate,preparedIntent,previewId,expectedBinding:j.slice(6,17),
   approvedRegistryRaw:inventoryRaw(x.registry),
   approvedArchivesRaw:multiple?x.historyArgs.approvedArchivesRaw:JSON.stringify([historyCapture(x)]),
   readPreviewFixture:async()=>previewRaw,
   verifySourceFixture:async q=>q.previewRaw===previewRaw&&q.candidateDigest===j[24]&&q.outcome===j[25]?q:null,
   async authorizeFixture(q){
    if(q.action==='admit-source-after-initial-abandon')approvedAdmissionRaw=q.admissionRaw;
    return q;
   }
  }};
 }catch(error){await x.close();throw error;}
}
const admitInitial=(x,patch={})=>createSourceAdmissionAfterInitialAbandon({...x.admissionArgs,...patch});
const inspectInitial=(x,patch={})=>createSourceAdmissionAfterInitialAbandonReadback({
 ...x.admissionArgs,approvedAdmissionRaw:x.approvedAdmissionRaw,...patch
});
test('initial archive admission adds only prepared intent and physical index for changed and no-change plans',async()=>{
 for(const multiple of [false,true])for(const changed of [false,true]){
  const x=await initialAdmissionFixture({multiple,changed,archiveNoStage:!changed});try{
   const [registry,vault]=data(x),w=writes(x),writer=admitInitial(x);
   const result=await writer.run();
   assert.equal(result.status,'source-prepared-after-initial-abandon');
   assert.equal(result.intent,x.admissionArgs.preparedIntent);
   registry['source-intent'].set(x.j[3],result.intent);
   registry['unresolved-index'].set(x.j[10],tuple('h1-unresolved-owner',x.j[10],x.j[3],'source',...x.j.slice(6,10)));
   assert.deepEqual(data(x),[registry,vault]);
   assert.deepEqual(writes(x),[w[0]+1,w[1]]);
   assert.equal((await inspectInitial(x).inspect()).status,'source-prepared-after-initial-abandon-readback');
   await assert.rejects(writer.run());
   assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  }finally{await x.close();}
 }
});

test('initial archive admission denies every reused allocation and a duplicate in the fresh plan',async()=>{
 for(const field of [3,4,5,18,22,23,'preview','duplicate']){
  const x=await initialAdmissionFixture({multiple:true});try{
   const before=data(x),w=writes(x);
   const oldRevision=JSON.parse(x.other.historyArgs.approvedRetiredRaw)[4];
   const patch=field==='preview'?{previewId:oldRevision}:{preparedIntent:edit(x.admissionArgs.preparedIntent,j=>{
    if(field==='duplicate')j[4]=j[3];else j[field]=oldRevision;
   })};
   await assert.rejects(async()=>admitInitial(x,patch).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});

test('initial archive admission denies missing capture, foreign history and non-initial mode',async()=>{
 for(const fault of ['capture','archive','anchor','completion','subsequent']){
  const x=await initialAdmissionFixture({multiple:fault==='capture',subsequent:fault==='subsequent'});try{
   if(fault==='archive')x.registry.data['abandon-archive'].set(U(999),'foreign');
   if(fault==='anchor')x.registry.data['vault-anchor'].set(x.j[10],'foreign');
   if(fault==='completion')x.registry.data['completion-witness'].set(U(999),'foreign');
   const patch=fault==='capture'?{approvedArchivesRaw:edit(x.admissionArgs.approvedArchivesRaw,c=>c.pop())}:{
    approvedRegistryRaw:inventoryRaw(x.registry)
   };
   const before=data(x),w=writes(x);
   await assert.rejects(async()=>admitInitial(x,patch).run());
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});

test('initial archive admission repeats source, generation, marker and inventory checks after explicit permission',async()=>{
 for(const fault of ['source','preview','generation','marker','registry','physical','cursor','receipt','stage','owner','deny']){
  const x=await initialAdmissionFixture();try{
   const w=writes(x);let approved=false;
   const writer=admitInitial(x,{
    readGenerationFixture:async()=>approved&&fault==='generation'?null:x.generationRaw,
    readMarkerFixture:async()=>approved&&fault==='marker'?null:x.markerRaw,
    readPreviewFixture:async()=>approved&&fault==='preview'?null:x.previewRaw,
    verifySourceFixture:async q=>approved&&fault==='source'?null:q,
    authorizeFixture:async q=>{
     if(q.action!=='admit-source-after-initial-abandon')return q;
     approved=true;
     if(fault==='registry')x.registry.data['abandon-archive'].clear();
     if(fault==='physical')x.db.data['vault-record'].get('current').snapshot.envelope='changed';
     if(fault==='cursor')x.db.data['source-cursor'].set(U(999),'foreign');
     if(fault==='receipt')x.db.data['source-receipt'].set(U(999),'foreign');
     if(fault==='stage')x.db.data['staged-candidate'].set(U(999),'foreign');
     if(fault==='owner')x.coordinator.revoke(x.admissionArgs.handle);
     return fault==='deny'?{...q}:q;
    }
   });
   await assert.rejects(writer.run());assert(approved);
   await assert.rejects(async()=>admitInitial(x).run());
   assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});

test('initial archive admission denies stale independent preview and a mismatched candidate before approval',async()=>{
 for(const fault of ['preview','source','binding','candidate']){
  const x=await initialAdmissionFixture();try{
   let approved=false;
   const before=data(x),w=writes(x),patch={
    authorizeFixture:async q=>{if(q.action==='admit-source-after-initial-abandon')approved=true;return q;}
   };
   if(fault==='preview')patch.readPreviewFixture=async()=>edit(x.previewRaw,v=>v[0]=U(999));
   if(fault==='source')patch.verifySourceFixture=async q=>({...q});
   if(fault==='binding')patch.expectedBinding=x.j.slice(6,17).map((value,index)=>index===9?'f'.repeat(40):value);
   if(fault==='candidate')patch.candidate={...x.admissionArgs.candidate,envelope:'unverified'};
   await assert.rejects(admitInitial(x,patch).run());
   assert.equal(approved,false);assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});

test('initial archive admission CAS checks all stores and rolls back both rows on index ADD failure',async()=>{
 for(const fault of ['cas','index']){
  const x=await initialAdmissionFixture();try{
   const before=data(x),w=writes(x),transaction=x.registry.transaction.bind(x.registry);
   x.registry.transaction=(names,mode,options)=>{
    if(mode==='readwrite'){
     assert.deepEqual(options,{durability:'strict'});
     if(fault==='cas')x.registry.data['abandon-progress'].clear();
    }
    return transaction(names,mode,options);
   };
   if(fault==='index')x.registry.rejectWrite=(store,method)=>store==='unresolved-index'&&method==='add';
   await assert.rejects(admitInitial(x).run());
   if(fault==='cas')before[0]['abandon-progress'].clear();
   assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
   await assert.rejects(admitInitial(x).run());
   await assert.rejects(inspectInitial(x).inspect());
  }finally{await x.close();}
 }
});

test('initial archive admission resolves a commit observed after owner loss by exact readback only',async()=>{
 const x=await initialAdmissionFixture();let fresh;try{
  const w=writes(x);
  x.registry.afterWrite=()=>x.coordinator.revoke(x.admissionArgs.handle);
  await assert.rejects(admitInitial(x).run());
  assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  await x.close();
  fresh=await x.coordinator.acquire(x.admissionArgs.profile);
  const session={handle:fresh,epoch:x.coordinator.inspect(fresh).epoch};
  await assert.rejects(admitInitial(x,session).run());
  await assert.rejects(inspectInitial(x,{...session,approvedAdmissionRaw:'{}'}).inspect());
  assert.equal((await inspectInitial(x,session).inspect()).intentId,x.j[3]);
  x.registry.data['unresolved-index'].clear();
  await assert.rejects(inspectInitial(x,session).inspect());
  assert.deepEqual(writes(x),[w[0]+1,w[1]]);
 }finally{if(fresh)await x.coordinator.close(fresh);else await x.close();}
});

test('initial archive prepared admission leaves ordinary writer and history entry boundaries intact',async()=>{
 const x=await initialAdmissionFixture({multiple:true});try{
  await admitInitial(x).run();
  const before=data(x),w=writes(x);
  await assert.rejects(async()=>createFreshSourceWrite(x.admissionArgs).run());
  await assert.rejects(async()=>createSubsequentSourceAdmission(x.admissionArgs));
  await assert.rejects(reconciledHistory(x,'same').inspect());
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

const archiveAllocationHistory=(x,patch={})=>createArchivedSourceHistoryAllocationReader({
 ...x.historyArgs,frontierMode:'across',completionAllocationFixture:true,
 approvedCapturesRaw:JSON.stringify([x.completedCapture]),...patch
});
test('archive allocation proof joins original completion allocations to the reconciled archive and vault',async()=>{
 const x=await acrossArchiveFrontiersFixture({captureCompletion:true});try{
  const w=writes(x),before=data(x);
  const old=await reconciledHistory(x,'across').inspect(),result=await archiveAllocationHistory(x).inspect();
  assert.equal(result.status,'archived-source-allocations-verified');
  assert.equal(result.registryDigest,old.registryDigest);
  assert.deepEqual(result.entries,old.entries);assert.deepEqual(result.physical,old.physical);
  assert.equal(result.completedAllocations.length,1);
  const archived=x.completedCapture,original=JSON.parse(archived.preparedIntent);
  for(const id of [original[4],original[22],...archived.progressTrail.map(raw=>JSON.parse(raw)[4])]){
   assert(result.excludedAllocatedIds.includes(id));
  }
  assert(old.excludedAllocatedIds.every(id=>result.excludedAllocatedIds.includes(id)));
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

test('archive allocation proof denies aliases between archived abandon and earlier completed intermediate revisions',async()=>{
 const x=await acrossArchiveFrontiersFixture({captureCompletion:true});try{
  const w=writes(x),before=data(x),c=structuredClone(x.completedCapture);
  const historical=JSON.parse(c.progressTrail[1]);historical[4]=x.earlier.j[4];c.progressTrail[1]=JSON.stringify(historical);
  await assert.rejects(archiveAllocationHistory(x,{approvedCapturesRaw:JSON.stringify([c])}).inspect());
  await assert.rejects(archiveAllocationHistory(x,{approvedCapturesRaw:'[]'}).inspect());
  assert.equal((await reconciledHistory(x,'across').inspect()).status,'archived-source-history-reconciled');
  assert.deepEqual(data(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

test('archive allocation proof requires separate exact permission and rechecks the combined inventory',async()=>{
 const x=await acrossArchiveFrontiersFixture({captureCompletion:true});try{
  const w=writes(x);
  let called=0;
  const reader=archiveAllocationHistory(x,{async authorizeFixture(q){
   called++;
   assert.equal(q.action,'verify-archived-source-allocations');
   assert.equal(q.approvedCapturesRaw,JSON.stringify([x.completedCapture]));
   assert.equal(q.approvedArchivesRaw,x.historyArgs.approvedArchivesRaw);
   assert.equal(q.projection.status,'archived-source-allocations-verified');
   x.registry.data['abandon-witness'].delete(x.earlier.j[3]);
   return q;
  }});
  await assert.rejects(reader.inspect());assert.equal(called,1);
  assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

async function twoCompletionArchiveFixture({omitIntermediate=false}={}){
 const x=await acrossArchiveFrontiersFixture({captureCompletion:true});let later,fresh;
 try{
  // Use the independently verified retired completion inventory before the
  // second archive, then execute another source completion on that prestate.
  const registry=new Db(registryName,stores,JSON.parse(x.args.priorRegistryRaw));
  const baseline=structuredClone(x.db.data['vault-record'].get('current'));
  const next=JSON.parse(x.args.preparedIntent);
  for(const [index,field] of [3,4,5,18].entries())next[field]=U(2100+index);
  next[15]='f'.repeat(40);next[22]=null;next[23]=next[19];next[24]=next[21];next[25]='no-change';
  const acknowledgements=[],progressTrail=[];
  const args={...x.args,db:registry,baseline,candidate:baseline.snapshot,preparedIntent:JSON.stringify(next),expectedBinding:next.slice(6,17),
   async authorizeFixture(q){
    if(q.action==='source-intent-ack')acknowledgements.push([q.nextIntent,q.observations]);
    return q;
   }};
  const terminal=await createSubsequentSourceWrite(args).run();
  const finished={...args,terminalIntent:terminal.intent};
  const result=await (await createSubsequentSourceFinalization(finished)).run();
  progressTrail.push(registry.data['completion-progress'].get(next[3]));
  const retirement=await createSubsequentSourceRetirement({...finished,expectedWitnessDigest:result.witnessDigest});
  progressTrail.push((await retirement.run(progressTrail[0])).progress);
  const completedCapture={preparedIntent:args.preparedIntent,baseline,candidate:baseline.snapshot,acknowledgements,progressTrail,
   priorRegistryRaw:args.priorRegistryRaw,priorPhysicalRaw:args.priorPhysicalRaw};
  const priorSeed={registry:Object.fromEntries(stores.map(n=>[n,[...registry.data[n]]])),physical:structuredClone(x.db.data)};
  await x.close();
  later=await singleArchiveHistoryFixture({subsequent:true,noStage:true,allocatedBase:2200,priorSeed});
  await archiveHistory(later).inspect();
  await later.close();
  fresh=await later.coordinator.acquire(later.args.profile);
  const session={handle:fresh,epoch:later.coordinator.inspect(fresh).epoch};
  const merged=new Db(registryName,archiveStores,Object.fromEntries(archiveStores.map(n=>[n,
   ['abandon-archive','abandon-witness','abandon-progress'].includes(n)?[
    ...[...x.registry.data[n]].filter(([id])=>!omitIntermediate||id!==x.j[3]),...later.registry.data[n]]:[...later.registry.data[n]]])));
  const archiveCaptures=[historyCapture(x.earlier),...(omitIntermediate?[]:[historyCapture(x)]),historyCapture(later)];
  const argsWithArchives={...later.historyArgs,...session,db:merged,frontierMode:'across',completionAllocationFixture:true,
   approvedArchivesRaw:JSON.stringify(archiveCaptures),
   approvedRegistryRaw:inventoryRaw(merged),approvedCapturesRaw:JSON.stringify([x.completedCapture,completedCapture])};
  return {later,merged,argsWithArchives,completedCaptures:[x.completedCapture,completedCapture],
   async close(){await later.coordinator.close(fresh);}};
 }catch(error){
  if(fresh)await later.coordinator.close(fresh);
  if(later)await later.close();
  await x.close();
  throw error;
 }
}
test('archive allocation proof joins two completed frontiers and rejects an omitted intermediate capture',async()=>{
 for(const omitIntermediate of [false,true]){
  const x=await twoCompletionArchiveFixture({omitIntermediate});
  try{
   const projection=await createArchivedSourceHistoryAllocationReader(x.argsWithArchives).inspect();
   assert.equal(projection.completionCount,2);assert.equal(projection.frontierCount,omitIntermediate?2:3);
   assert.equal(projection.entries.length,omitIntermediate?2:3);assert.equal(projection.completedAllocations.length,2);
   assert.equal(projection.physical.retainedReceiptCount,2);
   for(const capture of x.completedCaptures)assert(projection.excludedAllocatedIds.includes(JSON.parse(capture.preparedIntent)[18]));
   await assert.rejects(createArchivedSourceHistoryAllocationReader({
    ...x.argsWithArchives,approvedCapturesRaw:JSON.stringify(x.completedCaptures.slice(1))
   }).inspect());
   if(omitIntermediate)await assert.rejects(async()=>createArchivedSourceHistoryReconciliationReader({
    ...x.argsWithArchives,approvedCapturesRaw:undefined
   }).inspect());
   assert.equal(x.merged.writes,0);
  }finally{await x.close();}
 }
});

let nextVerifiedArchivePreview=4000;
async function verifiedArchiveAdmissionFixture(changed=true){
 const x=await twoCompletionArchiveFixture({omitIntermediate:true});
 const current=x.later.args;
 const j=JSON.parse(current.preparedIntent),candidate=changed?{...current.baseline.snapshot,envelope:'post-archive-synthetic'}:current.baseline.snapshot;
 for(const index of [3,4,5,18])j[index]=U(nextVerifiedArchivePreview++);
 j[15]='d'.repeat(40);j[22]=changed?U(nextVerifiedArchivePreview++):null;j[23]=changed?U(nextVerifiedArchivePreview++):j[19];
 j[24]=await snapshotDigest(candidate);j[25]=changed?'changed':'no-change';
 const preparedIntent=JSON.stringify(j),previewId=U(nextVerifiedArchivePreview++);
 const previewRaw=JSON.stringify([previewId,preparedIntent,hash(current.generationAnchorRaw),current.baselineMarkerObservation]);
 let approval;
 const args={...current,...x.argsWithArchives,frontierMode:undefined,priorRegistryRaw:undefined,priorPhysicalRaw:undefined,
  expectedScopeAnchor:undefined,expectedVaultAnchor:undefined,preparedIntent,previewId,candidate,expectedBinding:j.slice(6,17),
  readPreviewFixture:async()=>previewRaw,
  verifySourceFixture:async q=>q.previewRaw===previewRaw&&q.candidateDigest===j[24]&&q.outcome===j[25]?q:null,
  async authorizeFixture(q){if(q.action==='admit-source-after-verified-archive')approval=q.admissionRaw;return q;}
 };
 return {...x,args,j,previewRaw,get approval(){return approval;}};
}

test('verified archive admission preserves all history and registers only the fresh intent and index',async()=>{
 for(const changed of [true,false]){
  const x=await verifiedArchiveAdmissionFixture(changed);try{
   const original=structuredClone(x.merged.data),vault=structuredClone(x.later.db.data);
   const result=await createSourceAdmissionAfterVerifiedArchive(x.args).run();
   original['source-intent'].set(x.j[3],result.intent);
   original['unresolved-index'].set(x.j[10],tuple('h1-unresolved-owner',x.j[10],x.j[3],'source',...x.j.slice(6,10)));
   assert.equal(result.status,'source-prepared-after-verified-archive');
   assert.deepEqual(x.merged.data,original);assert.deepEqual(x.later.db.data,vault);
   assert.equal(x.merged.writes,1);
   const checked=await createSourceAdmissionAfterVerifiedArchiveReadback({...x.args,approvedAdmissionRaw:x.approval}).inspect();
   assert.equal(checked.intentId,x.j[3]);
   await assert.rejects(createSourceAdmissionAfterVerifiedArchive(x.args).run());
   assert.equal(x.merged.writes,1);
  }finally{await x.close();}
 }
});

test('verified archive admission denies missing original captures, hidden historical allocations and stale approval',async()=>{
 for(const fault of ['capture','allocation','preview','marker','cursor']){
  const x=await verifiedArchiveAdmissionFixture();try{
   const original=structuredClone(x.merged.data),args={...x.args};
   if(fault==='capture')args.approvedCapturesRaw=JSON.stringify(x.completedCaptures.slice(1));
   if(fault==='allocation'){
    const reused=JSON.parse(x.completedCaptures[0].progressTrail[1])[4];
    args.preparedIntent=edit(args.preparedIntent,j=>j[4]=reused);
    const preview=edit(x.previewRaw,v=>v[1]=args.preparedIntent);
    args.readPreviewFixture=async()=>preview;args.verifySourceFixture=async q=>q;
   }
   if(fault==='preview')args.readPreviewFixture=async()=>null;
   if(fault==='marker')args.readMarkerFixture=async()=>null;
   if(fault==='cursor')args.priorCursorRaw=x.later.args.priorCursorRaw.replace('no-change','changed');
   await assert.rejects(async()=>createSourceAdmissionAfterVerifiedArchive(args).run());
   assert.deepEqual(x.merged.data,original);assert.equal(x.merged.writes,0);
  }finally{await x.close();}
 }
});

test('verified archive admission rolls back a failed index ADD and rejects partial committed readback',async()=>{
 const x=await verifiedArchiveAdmissionFixture();try{
  const before=structuredClone(x.merged.data);
  x.merged.rejectWrite=(store,method)=>store==='unresolved-index'&&method==='add';
  await assert.rejects(createSourceAdmissionAfterVerifiedArchive(x.args).run());
  assert.deepEqual(x.merged.data,before);assert.equal(x.merged.writes,0);
  await assert.rejects(createSourceAdmissionAfterVerifiedArchiveReadback({...x.args,approvedAdmissionRaw:x.approval}).inspect());
 }finally{await x.close();}
});

test('verified archive admission resolves a commit after owner loss by exact separate readback',async()=>{
 const x=await verifiedArchiveAdmissionFixture();let owner;
 try{
  x.merged.afterWrite=()=>x.args.coordinator.revoke(x.args.handle);
  await assert.rejects(createSourceAdmissionAfterVerifiedArchive(x.args).run());
  assert.equal(x.merged.writes,1);
  await x.close();
  owner=await x.args.coordinator.acquire(x.args.profile);
  const reopened={...x.args,handle:owner,epoch:x.args.coordinator.inspect(owner).epoch};
  await assert.rejects(createSourceAdmissionAfterVerifiedArchive(reopened).run());
  await assert.rejects(createSourceAdmissionAfterVerifiedArchiveReadback({...reopened,
   approvedAdmissionRaw:edit(x.approval,q=>q.approvedCapturesRaw='[]')
  }).inspect());
  const result=await createSourceAdmissionAfterVerifiedArchiveReadback({...reopened,approvedAdmissionRaw:x.approval}).inspect();
  assert.equal(result.intentId,x.j[3]);
  assert.equal(x.merged.writes,1);
 }finally{
  if(owner)await x.args.coordinator.close(owner);else await x.close();
 }
});

async function verifiedArchiveStageFixture(changed=true){
 const x=await verifiedArchiveAdmissionFixture(changed);
 try{
  await createSourceAdmissionAfterVerifiedArchive(x.args).run();
  let stageAckRaw;
  return {...x,get stageAckRaw(){return stageAckRaw;},stageArgs:{
   ...x.args,stageFixture:true,approvedAdmissionRaw:x.approval,
   async authorizeFixture(q){
    if(q.action==='acknowledge-source-stage-after-verified-archive')stageAckRaw=q.stageAckRaw;
    return q;
   }
  },stagedIntentRevision:U(nextVerifiedArchivePreview++)};
 }catch(error){await x.close();throw error;}
}
const stageArchive=(x,patch={})=>createVerifiedArchiveSourceStage({...x.stageArgs,...patch});
const ackArchive=(x,patch={})=>createVerifiedArchiveStageAcknowledgement({
 ...x.stageArgs,stagedIntentRevision:x.stagedIntentRevision,...patch
});
const readArchiveAck=(x,patch={})=>createVerifiedArchiveStageAcknowledgementReadback({
 ...x.stageArgs,stagedIntentRevision:x.stagedIntentRevision,approvedStageAckRaw:x.stageAckRaw,...patch
});

test('verified archive stage and acknowledgement preserve the original registry, active vault and receipts',async()=>{
 const x=await verifiedArchiveStageFixture();try{
  const registry=structuredClone(x.merged.data),vault=structuredClone(x.later.db.data);
  const registryWrites=x.merged.writes,vaultWrites=x.later.db.writes;
  await assert.rejects(ackArchive(x).run());
  assert.equal((await stageArchive(x).run()).status,'source-stage-observed-after-verified-archive');
  assert.deepEqual(x.merged.data,registry);
  assert.equal(x.later.db.data['staged-candidate'].size,1);
  const storedStage=x.later.db.data['staged-candidate'].get(x.j[5]);
  assert.equal(storedStage.stageRevision,x.j[22]);
  vault['staged-candidate'].set(x.j[5],storedStage);
  assert.deepEqual(x.later.db.data,vault);
  const {intent}=await ackArchive(x).run();
  assert.equal(intent,edit(x.args.preparedIntent,j=>{j[4]=x.stagedIntentRevision;j[26]='staged';}));
  registry['source-intent'].set(x.j[3],intent);
  assert.deepEqual(x.merged.data,registry);
  assert.deepEqual(x.later.db.data,vault);
  assert.equal((await readArchiveAck(x).inspect()).intent,intent);
  await assert.rejects(stageArchive(x).run());
  await assert.rejects(ackArchive(x).run());
  assert.deepEqual([x.merged.writes,x.later.db.writes],[registryWrites+1,vaultWrites+1]);
 }finally{await x.close();}
});

test('verified archive stage recovers a stage-ahead fact after owner loss without a second physical write',async()=>{
 const x=await verifiedArchiveStageFixture();let owner;
 try{
  const {coordinator,handle,profile}=x.stageArgs,vaultWrites=x.later.db.writes;
  x.later.db.afterWrite=()=>coordinator.revoke(handle);
  await assert.rejects(stageArchive(x).run());
  x.later.db.afterWrite=null;
  assert.equal(x.later.db.writes,vaultWrites+1);
  assert.equal(x.merged.data['source-intent'].get(x.j[3]),x.args.preparedIntent);
  await x.close();
  owner=await coordinator.acquire(profile);
  const session={handle:owner,epoch:coordinator.inspect(owner).epoch};
  await assert.rejects(stageArchive(x,session).run());
  assert.equal((await ackArchive(x,session).run()).status,'source-stage-acknowledged-after-verified-archive');
  assert.equal(x.later.db.writes,vaultWrites+1);
 }finally{if(owner)await x.stageArgs.coordinator.close(owner);else await x.close();}
});

test('verified archive stage acknowledgement has exact readback after late owner loss',async()=>{
 const x=await verifiedArchiveStageFixture();let owner;
 try{
  await stageArchive(x).run();
  const {coordinator,handle,profile}=x.stageArgs,writes=x.merged.writes;
  x.merged.afterWrite=()=>coordinator.revoke(handle);
  await assert.rejects(ackArchive(x).run());
  assert.equal(x.merged.writes,writes+1);
  await x.close();
  owner=await coordinator.acquire(profile);
  const session={handle:owner,epoch:coordinator.inspect(owner).epoch};
  await assert.rejects(ackArchive(x,session).run());
  await assert.rejects(readArchiveAck(x,{...session,approvedStageAckRaw:'{}'}).inspect());
  assert.equal((await readArchiveAck(x,session).inspect()).intent,x.merged.data['source-intent'].get(x.j[3]));
  assert.equal(x.merged.writes,writes+1);
 }finally{if(owner)await x.stageArgs.coordinator.close(owner);else await x.close();}
});

test('verified archive stage rejects unapproved plans, no-change and superseded archive or generation evidence',async()=>{
 for(const fault of ['approval','no-change','capture','marker','generation','registry','deny']){
  const x=await verifiedArchiveStageFixture(fault!=='no-change');try{
   const counts=[x.merged.writes,x.later.db.writes],patch={};
   if(fault==='approval')patch.approvedAdmissionRaw='{}';
   if(fault==='capture')patch.approvedCapturesRaw='[]';
   if(fault==='marker')patch.readMarkerFixture=async()=>null;
   if(fault==='generation')patch.readGenerationFixture=async()=>null;
   if(fault==='registry'||fault==='deny')patch.authorizeFixture=async q=>{
    if(q.action!=='stage-source-after-verified-archive')return q;
    if(fault==='registry')x.merged.data['abandon-witness'].clear();
    return fault==='deny'?{...q}:q;
   };
   await assert.rejects(async()=>stageArchive(x,patch).run());
   assert.deepEqual([x.merged.writes,x.later.db.writes],counts);
   assert.equal(x.later.db.data['staged-candidate'].size,0);
  }finally{await x.close();}
 }
});

test('verified archive stage acknowledgement refuses unrelated stages, historical revisions and partial registry writes',async()=>{
 for(const fault of ['stage','historical','index','put','receipt']){
  const x=await verifiedArchiveStageFixture();try{
   await stageArchive(x).run();
   const counts=[x.merged.writes,x.later.db.writes],patch={};
   if(fault==='stage')x.later.db.data['staged-candidate'].get(x.j[5]).snapshot.envelope='foreign';
   if(fault==='historical')patch.stagedIntentRevision=JSON.parse(x.completedCaptures[0].progressTrail[1])[4];
   if(fault==='index')x.merged.data['unresolved-index'].clear();
   if(fault==='put')x.merged.rejectWrite=(store,method)=>store==='source-intent'&&method==='put';
   if(fault==='receipt')x.later.db.data['source-receipt'].clear();
   const registry=structuredClone(x.merged.data),vault=structuredClone(x.later.db.data);
   await assert.rejects(ackArchive(x,patch).run());
   assert.deepEqual(x.merged.data,registry);assert.deepEqual(x.later.db.data,vault);
   assert.deepEqual([x.merged.writes,x.later.db.writes],counts);
   if(fault==='put')await assert.rejects(readArchiveAck(x).inspect());
  }finally{await x.close();}
 }
});

test('verified archive stage acknowledgement rechecks inventory and ownership after explicit permission',async()=>{
 for(const fault of ['archive','cursor','owner','deny']){
  const x=await verifiedArchiveStageFixture();try{
   await stageArchive(x).run();
   const counts=[x.merged.writes,x.later.db.writes];let approvals=0;
   await assert.rejects(ackArchive(x,{async authorizeFixture(q){
    if(q.action!=='acknowledge-source-stage-after-verified-archive')return q;
    approvals++;
    if(fault==='archive')x.merged.data['abandon-archive'].clear();
    if(fault==='cursor')x.later.db.data['source-cursor'].clear();
    if(fault==='owner')x.stageArgs.coordinator.revoke(x.stageArgs.handle);
    return fault==='deny'?{...q}:q;
   }}).run());
   assert.equal(approvals,1);
   assert.equal(x.merged.data['source-intent'].get(x.j[3]),x.args.preparedIntent);
   assert.deepEqual([x.merged.writes,x.later.db.writes],counts);
  }finally{await x.close();}
 }
});

async function verifiedArchiveCommittingFixture(changed=true){
 const x=await verifiedArchiveStageFixture(changed);
 try{
  if(changed){
   await stageArchive(x).run();
   await ackArchive(x).run();
  }
  let approvedCommittingRaw;
  return {...x,get approvedCommittingRaw(){return approvedCommittingRaw;},commitArgs:{
   ...x.stageArgs,commitFixture:true,committingIntentRevision:U(nextVerifiedArchivePreview++),
   ...(changed?{stagedIntentRevision:x.stagedIntentRevision,approvedStageAckRaw:x.stageAckRaw}:{}),
   async authorizeFixture(q){
    if(q.action==='begin-source-commit-after-verified-archive')approvedCommittingRaw=q.committingRaw;
    return q;
   }
  }};
 }catch(error){await x.close();throw error;}
}
const beginArchiveCommit=(x,patch={})=>createVerifiedArchiveSourceCommitting({...x.commitArgs,...patch});
const readArchiveCommitting=(x,patch={})=>createVerifiedArchiveSourceCommittingReadback({
 ...x.commitArgs,approvedCommittingRaw:x.approvedCommittingRaw,...patch
});

test('verified archive committing advances only the registered changed or no-change intent',async()=>{
 for(const changed of [true,false]){
  const x=await verifiedArchiveCommittingFixture(changed);try{
   const registry=structuredClone(x.merged.data),vault=structuredClone(x.later.db.data);
   const writes=[x.merged.writes,x.later.db.writes];
   assert.equal(x.later.db.data['staged-candidate'].size,changed?1:0);
   const result=await beginArchiveCommit(x).run();
   const expected=edit(x.args.preparedIntent,j=>{j[4]=x.commitArgs.committingIntentRevision;j[26]='committing';});
   assert.equal(result.status,'source-committing-after-verified-archive');assert.equal(result.intent,expected);
   registry['source-intent'].set(x.j[3],expected);
   assert.deepEqual(x.merged.data,registry);assert.deepEqual(x.later.db.data,vault);
   assert.equal((await readArchiveCommitting(x).inspect()).intent,expected);
   await assert.rejects(beginArchiveCommit(x).run());
   assert.deepEqual([x.merged.writes,x.later.db.writes],[writes[0]+1,writes[1]]);
  }finally{await x.close();}
 }
});

test('verified archive committing rejects missing stage acknowledgement, altered physical state and historical revision alias',async()=>{
 for(const fault of ['unacknowledged-stage','stage-proof','foreign-stage','missing-stage','no-change-stage','aliased','receipts']){
  const x=await verifiedArchiveCommittingFixture(fault!=='no-change-stage');try{
   const counts=[x.merged.writes,x.later.db.writes],patch={};
   if(fault==='unacknowledged-stage')x.merged.data['source-intent'].set(x.j[3],x.args.preparedIntent);
   if(fault==='stage-proof')patch.approvedStageAckRaw='{}';
   if(fault==='foreign-stage')x.later.db.data['staged-candidate'].get(x.j[5]).snapshot.envelope='foreign';
   if(fault==='missing-stage')x.later.db.data['staged-candidate'].clear();
   if(fault==='no-change-stage')x.later.db.data['staged-candidate'].set(x.j[5],{foreign:true});
   if(fault==='aliased')patch.committingIntentRevision=JSON.parse(x.completedCaptures[0].progressTrail[1])[4];
   if(fault==='receipts')x.later.db.data['source-receipt'].clear();
   const registry=structuredClone(x.merged.data),vault=structuredClone(x.later.db.data);
   await assert.rejects(beginArchiveCommit(x,patch).run());
   assert.deepEqual(x.merged.data,registry);assert.deepEqual(x.later.db.data,vault);
   assert.deepEqual([x.merged.writes,x.later.db.writes],counts);
  }finally{await x.close();}
 }
});

test('verified archive committing rechecks both inventories and permission, and denies rolled-back readback',async()=>{
 for(const fault of ['archive','cursor','put','owner','deny']){
  const x=await verifiedArchiveCommittingFixture(fault!=='cursor');try{
   const counts=[x.merged.writes,x.later.db.writes],predecessor=x.merged.data['source-intent'].get(x.j[3]);
   if(fault==='put')x.merged.rejectWrite=(store,method)=>store==='source-intent'&&method==='put';
   let approvals=0;
   await assert.rejects(beginArchiveCommit(x,{async authorizeFixture(q){
    if(q.action!=='begin-source-commit-after-verified-archive')return q;
    approvals++;
    await x.commitArgs.authorizeFixture(q);
    if(fault==='archive')x.merged.data['abandon-archive'].clear();
    if(fault==='cursor')x.later.db.data['source-cursor'].clear();
    if(fault==='owner')x.commitArgs.coordinator.revoke(x.commitArgs.handle);
    return fault==='deny'?{...q}:q;
   }}).run());
   assert.equal(approvals,1);
   assert.equal(x.merged.data['source-intent'].get(x.j[3]),predecessor);
   assert.deepEqual([x.merged.writes,x.later.db.writes],counts);
   if(fault==='put'){
    await assert.rejects(readArchiveCommitting(x).inspect());
    await assert.rejects(beginArchiveCommit(x).run());
   }
  }finally{await x.close();}
 }
});

test('verified archive committing uses exact readback after late owner loss for both outcomes',async()=>{
 for(const changed of [true,false]){
  const x=await verifiedArchiveCommittingFixture(changed);let owner;try{
   const {coordinator,handle,profile}=x.commitArgs,writes=[x.merged.writes,x.later.db.writes];
   x.merged.afterWrite=()=>coordinator.revoke(handle);
   await assert.rejects(beginArchiveCommit(x).run());
   assert.deepEqual([x.merged.writes,x.later.db.writes],[writes[0]+1,writes[1]]);
   await x.close();
   owner=await coordinator.acquire(profile);
   const session={handle:owner,epoch:coordinator.inspect(owner).epoch};
   await assert.rejects(beginArchiveCommit(x,session).run());
   await assert.rejects(readArchiveCommitting(x,{...session,approvedCommittingRaw:'{}'}).inspect());
   const result=await readArchiveCommitting(x,session).inspect();
   assert.equal(result.intent,x.merged.data['source-intent'].get(x.j[3]));
   assert.deepEqual([x.merged.writes,x.later.db.writes],[writes[0]+1,writes[1]]);
  }finally{if(owner)await x.commitArgs.coordinator.close(owner);else await x.close();}
 }
});

async function verifiedArchivePromotionFixture(changed=true){
 const x=await verifiedArchiveCommittingFixture(changed);
 try{
  await beginArchiveCommit(x).run();
  let promotionRaw;
  return {...x,get promotionRaw(){return promotionRaw;},promotionArgs:{
   ...x.commitArgs,promotionFixture:true,approvedCommittingRaw:x.approvedCommittingRaw,
   async authorizeFixture(q){
    if(q.action==='promote-source-after-verified-archive')promotionRaw=q.promotionRaw;
    return q;
   }
  }};
 }catch(error){await x.close();throw error;}
}
const promoteArchive=(x,patch={})=>createVerifiedArchiveSourcePromotion({...x.promotionArgs,...patch});
const readArchivePromotion=(x,patch={})=>createVerifiedArchiveSourcePromotionReadback({
 ...x.promotionArgs,approvedPromotionRaw:x.promotionRaw,...patch
});

test('verified archive promotion reuses the changed stage and limits no-change writes to exact cursor and receipt',async()=>{
 for(const changed of [true,false]){
  const x=await verifiedArchivePromotionFixture(changed);try{
   const registry=structuredClone(x.merged.data),vault=structuredClone(x.later.db.data),j=x.j;
   const writes=[x.merged.writes,x.later.db.writes];
   // A stage is never written again; for no-change even a byte-identical
   // write of the active vault or generic receipt is forbidden.
   x.later.db.rejectWrite=store=>store==='staged-candidate'||(!changed&&(store==='vault-record'||store==='receipt'));
   const result=await promoteArchive(x).run();
   assert.equal(result.status,'source-promoted-after-verified-archive');
   assert.equal(result.revision,j[23]);
   const oldCursorKey=[...vault['source-cursor'].keys()][0];
   vault['source-cursor'].set(oldCursorKey,tuple('h1-source-cursor',...j.slice(11,16),j[18],j[5],j[23],j[25]));
   vault['source-receipt'].set(j[5],tuple('h1-source-receipt',j[3],j[5],j[9],...j.slice(11,17),j[19],j[23],j[25],j[24]));
   if(changed){
    vault['vault-record'].set('current',{...x.args.baseline,revision:j[23],snapshot:x.args.candidate});
    vault.receipt.set(j[5],tuple('h1-receipt',j[3],j[9],j[5],'group-write',j[19],j[22],j[20],j[23],null,j[24]));
   }
   assert.deepEqual(x.merged.data,registry);assert.deepEqual(x.later.db.data,vault);
   assert.equal((await readArchivePromotion(x).inspect()).revision,j[23]);
   await assert.rejects(promoteArchive(x).run());
   assert.deepEqual([x.merged.writes,x.later.db.writes],[writes[0],writes[1]+1]);
  }finally{await x.close();}
 }
});

test('verified archive promotion requires committing, unchanged source proof and exact physical inventory',async()=>{
 for(const fault of ['registry','proof','stage','cursor','marker','generation']){
  const x=await verifiedArchivePromotionFixture(fault!=='cursor');try{
   const patch={},counts=[x.merged.writes,x.later.db.writes];
   if(fault==='registry')x.merged.data['source-intent'].set(x.j[3],JSON.parse(x.approvedCommittingRaw).predecessorIntent);
   if(fault==='proof')patch.approvedCommittingRaw='{}';
   if(fault==='stage')x.later.db.data['staged-candidate'].clear();
   if(fault==='cursor')x.later.db.data['source-cursor'].clear();
   if(fault==='marker')patch.readMarkerFixture=async()=>null;
   if(fault==='generation')patch.readGenerationFixture=async()=>null;
   const registry=structuredClone(x.merged.data),vault=structuredClone(x.later.db.data);
   await assert.rejects(promoteArchive(x,patch).run());
   assert.deepEqual(x.merged.data,registry);assert.deepEqual(x.later.db.data,vault);
   assert.deepEqual([x.merged.writes,x.later.db.writes],counts);
  }finally{await x.close();}
 }
});

test('verified archive promotion denies late authority and inventory races and rolls back a partial physical attempt',async()=>{
 for(const fault of ['archive','source-receipt','deny','owner','abort']){
  const x=await verifiedArchivePromotionFixture();try{
   const counts=[x.merged.writes,x.later.db.writes],vault=structuredClone(x.later.db.data);
   if(fault==='abort')x.later.db.rejectWrite=(store,method)=>store==='receipt'&&method==='add';
   let approvals=0;
   await assert.rejects(promoteArchive(x,{async authorizeFixture(q){
    if(q.action!=='promote-source-after-verified-archive')return q;
    approvals++;
    await x.promotionArgs.authorizeFixture(q);
    if(fault==='archive')x.merged.data['abandon-archive'].clear();
    if(fault==='source-receipt')x.later.db.data['source-receipt'].clear();
    if(fault==='owner')x.promotionArgs.coordinator.revoke(x.promotionArgs.handle);
    return fault==='deny'?{...q}:q;
   }}).run());
   assert.equal(approvals,1);
   assert.deepEqual([x.merged.writes,x.later.db.writes],counts);
   assert.equal(x.merged.data['source-intent'].get(x.j[3]),JSON.parse(x.approvedCommittingRaw).committingIntent);
   if(fault==='abort'){
    assert.deepEqual(x.later.db.data,vault);
    await assert.rejects(readArchivePromotion(x).inspect());
    await assert.rejects(promoteArchive(x).run());
   }
  }finally{await x.close();}
 }
});

test('verified archive promotion only reads an uncertain committed outcome after owner loss',async()=>{
 for(const changed of [true,false]){
  const x=await verifiedArchivePromotionFixture(changed);let owner;try{
   const {coordinator,handle,profile}=x.promotionArgs,writes=[x.merged.writes,x.later.db.writes];
   x.later.db.afterWrite=()=>coordinator.revoke(handle);
   await assert.rejects(promoteArchive(x).run());
   assert.deepEqual([x.merged.writes,x.later.db.writes],[writes[0],writes[1]+1]);
   await x.close();
   owner=await coordinator.acquire(profile);
   const session={handle:owner,epoch:coordinator.inspect(owner).epoch};
   await assert.rejects(promoteArchive(x,session).run());
   await assert.rejects(readArchivePromotion(x,{...session,approvedPromotionRaw:'{}'}).inspect());
   assert.equal((await readArchivePromotion(x,session).inspect()).revision,x.j[23]);
   let approvals=0;
   await assert.rejects(readArchivePromotion(x,{...session,async authorizeFixture(q){
    if(q.action==='readback-source-promotion-after-verified-archive'){
     approvals++;
     x.later.db.data['source-receipt'].delete(x.j[5]);
    }
    return q;
   }}).inspect());
   assert.equal(approvals,1);
   assert.deepEqual([x.merged.writes,x.later.db.writes],[writes[0],writes[1]+1]);
  }finally{if(owner)await x.promotionArgs.coordinator.close(owner);else await x.close();}
 }
});

async function verifiedArchiveCommitAckFixture(changed=true,{promote=true}={}){
 const x=await verifiedArchivePromotionFixture(changed);
 try{
  if(promote)await promoteArchive(x).run();
  let approvedCommitAckRaw;
  return {...x,get approvedCommitAckRaw(){return approvedCommitAckRaw;},commitAckArgs:{
   ...x.promotionArgs,commitAcknowledgementFixture:true,acknowledgedIntentRevision:U(nextVerifiedArchivePreview++),
   approvedPromotionRaw:x.promotionRaw,
   async authorizeFixture(q){
    if(q.action==='acknowledge-source-commit-after-verified-archive')approvedCommitAckRaw=q.commitAckRaw;
    return q;
   }
  }};
 }catch(error){await x.close();throw error;}
}
const ackArchiveCommit=(x,patch={})=>createVerifiedArchiveSourceCommitAcknowledgement({...x.commitAckArgs,...patch});
const readArchiveCommitAck=(x,patch={})=>createVerifiedArchiveSourceCommitAcknowledgementReadback({
 ...x.commitAckArgs,approvedCommitAckRaw:x.approvedCommitAckRaw,...patch
});

test('verified archive commit acknowledgement changes only the registered intent for both outcomes',async()=>{
 for(const changed of [true,false]){
  const x=await verifiedArchiveCommitAckFixture(changed);try{
   const registry=structuredClone(x.merged.data),vault=structuredClone(x.later.db.data);
   const writes=[x.merged.writes,x.later.db.writes];
   const expected=edit(x.args.preparedIntent,j=>{j[4]=x.commitAckArgs.acknowledgedIntentRevision;j[26]='acknowledged';});
   const result=await ackArchiveCommit(x).run();
   assert.equal(result.status,'source-commit-acknowledged-after-verified-archive');
   assert.equal(result.intent,expected);
   registry['source-intent'].set(x.j[3],expected);
   assert.deepEqual(x.merged.data,registry);assert.deepEqual(x.later.db.data,vault);
   assert.equal((await readArchiveCommitAck(x).inspect()).intent,expected);
   await assert.rejects(ackArchiveCommit(x).run());
   assert.deepEqual([x.merged.writes,x.later.db.writes],[writes[0]+1,writes[1]]);
  }finally{await x.close();}
 }
});

test('verified archive commit acknowledgement rejects absent promotion or altered history, stage, receipt or cursor',async()=>{
 for(const fault of ['unpromoted','approval','history','stage','receipt','cursor','aliased']){
  const x=await verifiedArchiveCommitAckFixture(fault!=='cursor',{promote:fault!=='unpromoted'});try{
   const patch={},writes=[x.merged.writes,x.later.db.writes];
   if(fault==='unpromoted'||fault==='approval')patch.approvedPromotionRaw='{}';
   if(fault==='history')x.merged.data['abandon-witness'].clear();
   if(fault==='stage')x.later.db.data['staged-candidate'].clear();
   if(fault==='receipt')x.later.db.data['source-receipt'].delete(x.j[5]);
   if(fault==='cursor')x.later.db.data['source-cursor'].clear();
   if(fault==='aliased')patch.acknowledgedIntentRevision=JSON.parse(x.completedCaptures[0].progressTrail[1])[4];
   const registry=structuredClone(x.merged.data),vault=structuredClone(x.later.db.data);
   await assert.rejects(ackArchiveCommit(x,patch).run());
   assert.deepEqual(x.merged.data,registry);assert.deepEqual(x.later.db.data,vault);
   assert.deepEqual([x.merged.writes,x.later.db.writes],writes);
  }finally{await x.close();}
 }
});

test('verified archive commit acknowledgement rejects late races and rolls back a failed registry write',async()=>{
 for(const fault of ['archive','receipt','owner','deny','put']){
  const x=await verifiedArchiveCommitAckFixture(fault!=='receipt');try{
   const writes=[x.merged.writes,x.later.db.writes],pending=x.merged.data['source-intent'].get(x.j[3]);
   if(fault==='put')x.merged.rejectWrite=(store,method)=>store==='source-intent'&&method==='put';
   let approvals=0;
   await assert.rejects(ackArchiveCommit(x,{async authorizeFixture(q){
    if(q.action!=='acknowledge-source-commit-after-verified-archive')return q;
    approvals++;
    await x.commitAckArgs.authorizeFixture(q);
    if(fault==='archive')x.merged.data['abandon-archive'].clear();
    if(fault==='receipt')x.later.db.data['source-receipt'].delete(x.j[5]);
    if(fault==='owner')x.commitAckArgs.coordinator.revoke(x.commitAckArgs.handle);
    return fault==='deny'?{...q}:q;
   }}).run());
   assert.equal(approvals,1);
   assert.equal(x.merged.data['source-intent'].get(x.j[3]),pending);
   assert.deepEqual([x.merged.writes,x.later.db.writes],writes);
   if(fault==='put')await assert.rejects(readArchiveCommitAck(x).inspect());
  }finally{await x.close();}
 }
});

test('verified archive commit acknowledgement only rereads a committed confirmation after owner loss',async()=>{
 for(const changed of [true,false]){
  const x=await verifiedArchiveCommitAckFixture(changed);let owner;try{
   const {coordinator,handle,profile}=x.commitAckArgs,writes=[x.merged.writes,x.later.db.writes];
   x.merged.afterWrite=()=>coordinator.revoke(handle);
   await assert.rejects(ackArchiveCommit(x).run());
   assert.deepEqual([x.merged.writes,x.later.db.writes],[writes[0]+1,writes[1]]);
   await x.close();
   owner=await coordinator.acquire(profile);
   const session={handle:owner,epoch:coordinator.inspect(owner).epoch};
   await assert.rejects(ackArchiveCommit(x,session).run());
   await assert.rejects(readArchiveCommitAck(x,{...session,approvedCommitAckRaw:'{}'}).inspect());
   assert.equal((await readArchiveCommitAck(x,session).inspect()).intent,x.merged.data['source-intent'].get(x.j[3]));
   assert.deepEqual([x.merged.writes,x.later.db.writes],[writes[0]+1,writes[1]]);
  }finally{if(owner)await x.commitAckArgs.coordinator.close(owner);else await x.close();}
 }
});

async function verifiedArchiveFinalizationFixture(changed=true){
 const x=await verifiedArchiveCommitAckFixture(changed);
 try{
  await ackArchiveCommit(x).run();
  let approvedFinalizationRaw;
  return {...x,get approvedFinalizationRaw(){return approvedFinalizationRaw;},finalizationArgs:{
   ...x.commitAckArgs,finalizationFixture:true,approvedCommitAckRaw:x.approvedCommitAckRaw,
   finalizationRevisions:{newScopeRevision:U(nextVerifiedArchivePreview++),newVaultRevision:U(nextVerifiedArchivePreview++),
    progressRevision:U(nextVerifiedArchivePreview++)},
   async authorizeFixture(q){
    if(q.action==='finalize-source-after-verified-archive')approvedFinalizationRaw=q.finalizationRaw;
    return q;
   }
  }};
 }catch(error){await x.close();throw error;}
}
const finalizeArchive=(x,patch={})=>createVerifiedArchiveSourceFinalization({...x.finalizationArgs,...patch});
const readArchiveFinalization=(x,patch={})=>createVerifiedArchiveSourceFinalizationReadback({
 ...x.finalizationArgs,approvedFinalizationRaw:x.approvedFinalizationRaw,...patch
});

test('verified archive finalization adds exact evidence and anchors while retaining the complete archive and vault',async()=>{
 for(const changed of [true,false]){
  const x=await verifiedArchiveFinalizationFixture(changed);try{
   const registry=structuredClone(x.merged.data),vault=structuredClone(x.later.db.data);
   const writes=[x.merged.writes,x.later.db.writes],scope=[...registry['scope-anchor'].keys()][0];
   const oldScope=JSON.parse(registry['scope-anchor'].get(scope)),oldVault=JSON.parse(registry['vault-anchor'].get(x.j[10]));
   const result=await finalizeArchive(x).run();
   assert.equal(result.status,'source-finalized-after-verified-archive');
   const {completion}=JSON.parse(x.approvedFinalizationRaw);
   const witness=JSON.parse(completion.witness),progress=JSON.parse(completion.progress);
   assert.equal(result.witnessDigest,hash(completion.witness));
   assert.deepEqual(witness[10],oldScope.slice(6,9));
   assert.deepEqual(witness[12][0][11],oldVault.slice(4,7));
   assert.equal(witness[9],hash(registry['source-intent'].get(x.j[3])));
   assert.equal(progress[6],'finalized');
   assert.deepEqual(progress[7][0][2],changed?[
    ['stage',x.j[5],witness[12][0][7],'retained'],['receipt',x.j[5],witness[12][0][8],'retained']
   ]:[]);
   registry['completion-witness'].set(x.j[3],completion.witness);
   registry['completion-progress'].set(x.j[3],completion.progress);
   registry['scope-anchor'].set(scope,completion.scopeAnchor);
   registry['vault-anchor'].set(x.j[10],completion.vaultAnchor);
   assert.deepEqual(x.merged.data,registry);assert.deepEqual(x.later.db.data,vault);
   assert.equal((await readArchiveFinalization(x).inspect()).witnessDigest,result.witnessDigest);
   await assert.rejects(finalizeArchive(x).run());
   assert.deepEqual([x.merged.writes,x.later.db.writes],[writes[0]+1,writes[1]]);
  }finally{await x.close();}
 }
});

test('verified archive finalization rejects missing confirmation, old revision aliases, and altered index, archive or vault',async()=>{
 for(const fault of ['ack','proof','revision','archive','index','receipt','late-index']){
  const x=await verifiedArchiveFinalizationFixture(fault!=='receipt');try{
   const patch={},writes=[x.merged.writes,x.later.db.writes];
   if(fault==='ack')x.merged.data['source-intent'].set(x.j[3],JSON.parse(x.approvedCommitAckRaw).committingIntent);
   if(fault==='proof')patch.approvedCommitAckRaw='{}';
   if(fault==='revision')patch.finalizationRevisions={...x.finalizationArgs.finalizationRevisions,
    newScopeRevision:JSON.parse(x.completedCaptures[0].progressTrail[1])[4]};
   if(fault==='archive')x.merged.data['abandon-archive'].clear();
   if(fault==='index')x.merged.data['unresolved-index'].clear();
   if(fault==='receipt')x.later.db.data['source-receipt'].delete(x.j[5]);
   if(fault==='late-index')patch.authorizeFixture=async q=>{
    if(q.action==='finalize-source-after-verified-archive')x.merged.data['unresolved-index'].clear();
    return q;
   };
   const registry=structuredClone(x.merged.data),vault=structuredClone(x.later.db.data);
   if(fault==='late-index')registry['unresolved-index'].clear();
   await assert.rejects(finalizeArchive(x,patch).run());
   assert.deepEqual(x.merged.data,registry);assert.deepEqual(x.later.db.data,vault);
   assert.deepEqual([x.merged.writes,x.later.db.writes],writes);
  }finally{await x.close();}
 }
});

test('verified archive finalization rolls back a failed write to any evidence or anchor store',async()=>{
 for(const target of ['completion-witness','completion-progress','scope-anchor','vault-anchor']){
  const x=await verifiedArchiveFinalizationFixture();try{
   const registry=structuredClone(x.merged.data),vault=structuredClone(x.later.db.data);
   const writes=[x.merged.writes,x.later.db.writes];
   x.merged.rejectWrite=store=>store===target;
   await assert.rejects(finalizeArchive(x).run());
   assert.deepEqual(x.merged.data,registry);assert.deepEqual(x.later.db.data,vault);
   assert.deepEqual([x.merged.writes,x.later.db.writes],writes);
   await assert.rejects(readArchiveFinalization(x).inspect());
  }finally{await x.close();}
 }
});

test('verified archive finalization rereads the exact committed evidence after owner loss and rejects readback drift',async()=>{
 for(const changed of [true,false]){
  const x=await verifiedArchiveFinalizationFixture(changed);let owner;try{
   const {coordinator,handle,profile}=x.finalizationArgs,writes=[x.merged.writes,x.later.db.writes];
   x.merged.afterWrite=()=>coordinator.revoke(handle);
   await assert.rejects(finalizeArchive(x).run());
   assert.deepEqual([x.merged.writes,x.later.db.writes],[writes[0]+1,writes[1]]);
   await x.close();
   owner=await coordinator.acquire(profile);
   const session={handle:owner,epoch:coordinator.inspect(owner).epoch};
   await assert.rejects(finalizeArchive(x,session).run());
   await assert.rejects(readArchiveFinalization(x,{...session,approvedFinalizationRaw:'{}'}).inspect());
   const result=await readArchiveFinalization(x,session).inspect();
   assert.equal(result.witnessDigest,hash(x.merged.data['completion-witness'].get(x.j[3])));
   let approvals=0;
   await assert.rejects(readArchiveFinalization(x,{...session,async authorizeFixture(q){
    if(q.action==='readback-source-finalization-after-verified-archive'){
     approvals++;
     x.merged.data['completion-progress'].delete(x.j[3]);
    }
    return q;
   }}).inspect());
   assert.equal(approvals,1);
   assert.deepEqual([x.merged.writes,x.later.db.writes],[writes[0]+1,writes[1]]);
  }finally{if(owner)await x.finalizationArgs.coordinator.close(owner);else await x.close();}
 }
});

function archiveRetirementArgs(x,trail,removed,patch={}){
 return {...x.finalizationArgs,retirementFixture:true,approvedFinalizationRaw:x.approvedFinalizationRaw,
  retirementTrailRaw:JSON.stringify(trail),retirementRemovedRaw:JSON.stringify(removed),...patch};
}
const archiveRetire=async(x,trail,removed,action,patch={})=>createVerifiedArchiveSourceRetirement(
 archiveRetirementArgs(x,trail,removed,{retirementAction:action,
  ...(action==='remove-artifact'?{}:{nextProgressRevision:U(nextVerifiedArchivePreview++)}),...patch})).run();
const archiveRetirementRead=async(x,trail,removed,patch={})=>createVerifiedArchiveSourceRetirementReadback(
 archiveRetirementArgs(x,trail,removed,patch)).inspect();

test('archive retirement has separate durable intents, exact physical removal and atomic release for both outcomes',async()=>{
 for(const changed of [true,false]){
  const x=await verifiedArchiveFinalizationFixture(changed);try{
   await finalizeArchive(x).run();
   const original=structuredClone(x.merged.data),vault=structuredClone(x.later.db.data);
   let trail=[JSON.parse(x.approvedFinalizationRaw).completion.progress],removed=[!changed,!changed];
   const actions=changed?['record-delete-intent','remove-artifact','acknowledge-deletion',
    'record-delete-intent','remove-artifact','acknowledge-deletion','retire']:['retire'];
   for(const action of actions){
    const read=await archiveRetirementRead(x,trail,removed);assert.equal(read.nextAction,action);
    const step=await archiveRetire(x,trail,removed,action);
    trail=JSON.parse(step.retirementTrailRaw);removed=[...step.removed];
    assert.equal(step.status,action==='retire'?'retired':action);
   }
   assert.equal((await archiveRetirementRead(x,trail,removed)).nextAction,null);
   original['completion-progress'].set(x.j[3],trail.at(-1));
   original['source-intent'].clear();original['unresolved-index'].clear();
   vault['staged-candidate'].clear();vault.receipt.clear();
   assert.deepEqual(x.merged.data,original);assert.deepEqual(x.later.db.data,vault);
   assert.equal(trail.length,changed?6:2);
  }finally{await x.close();}
 }
});

test('archive retirement rejects missing retained artifact, altered archive, stale progress and unauthorized deletion',async()=>{
 for(const fault of ['missing','archive','trail','action']){
  const x=await verifiedArchiveFinalizationFixture();try{
   await finalizeArchive(x).run();
   const trail=[JSON.parse(x.approvedFinalizationRaw).completion.progress];
   if(fault==='missing')x.later.db.data['staged-candidate'].clear();
   if(fault==='archive')x.merged.data['abandon-archive'].clear();
   if(fault==='trail')trail[0]=edit(trail[0],p=>{p[4]=U(nextVerifiedArchivePreview++);});
   const before=structuredClone(x.merged.data),vault=structuredClone(x.later.db.data);
   await assert.rejects(archiveRetire(x,trail,[false,false],fault==='action'?'remove-artifact':'record-delete-intent'));
   assert.deepEqual(x.merged.data,before);assert.deepEqual(x.later.db.data,vault);
  }finally{await x.close();}
 }
});

test('archive retirement rolls back registry release and physical removal failures',async()=>{
 for(const target of ['completion-progress','source-intent','unresolved-index','staged-candidate']){
  const x=await verifiedArchiveFinalizationFixture(target==='staged-candidate');try{
   await finalizeArchive(x).run();
   let trail=[JSON.parse(x.approvedFinalizationRaw).completion.progress],removed=[target!=='staged-candidate',target!=='staged-candidate'];
   const physical=target==='staged-candidate';
   if(physical){const step=await archiveRetire(x,trail,removed,'record-delete-intent');trail=JSON.parse(step.retirementTrailRaw);}
   const before=structuredClone(x.merged.data),vault=structuredClone(x.later.db.data);
   (physical?x.later.db:x.merged).rejectWrite=store=>store===target;
   await assert.rejects(archiveRetire(x,trail,removed,physical?'remove-artifact':'retire'));
   assert.deepEqual(x.merged.data,before);assert.deepEqual(x.later.db.data,vault);
   assert.equal((await archiveRetirementRead(x,trail,removed)).nextAction,physical?'remove-artifact':'retire');
  }finally{await x.close();}
 }
});

test('archive retirement resolves a lost physical acknowledgement only by exact readback under a new owner',async()=>{
 const x=await verifiedArchiveFinalizationFixture();let owner;try{
  await finalizeArchive(x).run();
  let trail=[JSON.parse(x.approvedFinalizationRaw).completion.progress];
  const start=await archiveRetire(x,trail,[false,false],'record-delete-intent');trail=JSON.parse(start.retirementTrailRaw);
  const {coordinator,handle,profile}=x.finalizationArgs;
  x.later.db.afterWrite=()=>coordinator.revoke(handle);
  await assert.rejects(archiveRetire(x,trail,[false,false],'remove-artifact'));
  x.later.db.afterWrite=null;await x.close();
  owner=await coordinator.acquire(profile);
  const session={handle:owner,epoch:coordinator.inspect(owner).epoch};
  await assert.rejects(archiveRetirementRead(x,trail,[false,false],session));
  const result=await archiveRetirementRead(x,trail,[true,false],session);
  assert.equal(result.nextAction,'acknowledge-deletion');
  await assert.rejects(archiveRetire(x,trail,[true,false],'remove-artifact',session));
  const ack=await archiveRetire(x,trail,[true,false],'acknowledge-deletion',session);
  assert.equal(ack.status,'acknowledge-deletion');
 }finally{if(owner)await x.finalizationArgs.coordinator.close(owner);else await x.close();}
});

test('archive retirement denies an aliased progress trail in the history reader before permission',async()=>{
 const x=await verifiedArchiveFinalizationFixture();try{
  await finalizeArchive(x).run();
  const initial=JSON.parse(x.approvedFinalizationRaw).completion.progress;
  const invalid=edit(initial,g=>{g[6]='retiring';g[7][0][2][0][3]='delete-intent';});
  x.merged.data['completion-progress'].set(x.j[3],invalid);
  let approvals=0;
  await assert.rejects(archiveRetirementRead(x,[initial,invalid],[false,false],{async authorizeFixture(q){
   if(q.action==='verify-archived-source-retirement')approvals++;
   return q;
  }}));
  assert.equal(approvals,0);
 }finally{await x.close();}
});

test('archive retirement reads the exact preapproved registry successor after owner loss for changed and no-change',async()=>{
 for(const changed of [true,false]){
  const x=await verifiedArchiveFinalizationFixture(changed);let owner;try{
   await finalizeArchive(x).run();
   const trail=[JSON.parse(x.approvedFinalizationRaw).completion.progress],removed=[!changed,!changed];
   const {coordinator,handle,profile}=x.finalizationArgs,writes=[x.merged.writes,x.later.db.writes];
   let approved;
   x.merged.afterWrite=()=>coordinator.revoke(handle);
   await assert.rejects(archiveRetire(x,trail,removed,changed?'record-delete-intent':'retire',{async authorizeFixture(q){
    if(q.action==='source-retirement-after-verified-archive')approved=q;
    return q;
   }}));
   assert.ok(approved);assert.deepEqual([x.merged.writes,x.later.db.writes],[writes[0]+1,writes[1]]);
   x.merged.afterWrite=null;await x.close();
   owner=await coordinator.acquire(profile);
   const session={handle:owner,epoch:coordinator.inspect(owner).epoch};
   const nextTrail=JSON.parse(approved.expectedNextTrailRaw),nextRemoved=JSON.parse(approved.expectedNextRemovedRaw);
   await assert.rejects(archiveRetirementRead(x,trail,removed,session));
   const observed=await archiveRetirementRead(x,nextTrail,nextRemoved,session);
   assert.equal(observed.nextAction,changed?'remove-artifact':null);
   assert.deepEqual([x.merged.writes,x.later.db.writes],[writes[0]+1,writes[1]]);
  }finally{if(owner)await x.finalizationArgs.coordinator.close(owner);else await x.close();}
 }
});

test('archive retirement receipt deletion is separately rollback-safe and retains the durable intent',async()=>{
 const x=await verifiedArchiveFinalizationFixture();try{
  await finalizeArchive(x).run();
  let trail=[JSON.parse(x.approvedFinalizationRaw).completion.progress],removed=[false,false];
  for(const action of ['record-delete-intent','remove-artifact','acknowledge-deletion','record-delete-intent']){
   const step=await archiveRetire(x,trail,removed,action);
   trail=JSON.parse(step.retirementTrailRaw);removed=[...step.removed];
  }
  const registry=structuredClone(x.merged.data),vault=structuredClone(x.later.db.data);
  x.later.db.rejectWrite=store=>store==='receipt';
  await assert.rejects(archiveRetire(x,trail,removed,'remove-artifact'));
  assert.deepEqual(x.merged.data,registry);assert.deepEqual(x.later.db.data,vault);
  assert.equal((await archiveRetirementRead(x,trail,removed)).nextAction,'remove-artifact');
  await assert.rejects(archiveRetirementRead(x,trail,[true,true]));
 }finally{await x.close();}
});

test('archive retirement rechecks the full inventory after explicit permission',async()=>{
 const x=await verifiedArchiveFinalizationFixture(false);try{
  await finalizeArchive(x).run();
  const trail=[JSON.parse(x.approvedFinalizationRaw).completion.progress],vault=structuredClone(x.later.db.data);
  const writes=[x.merged.writes,x.later.db.writes];let approvals=0;
  await assert.rejects(archiveRetire(x,trail,[true,true],'retire',{async authorizeFixture(q){
   if(q.action==='source-retirement-after-verified-archive'){
    approvals++;x.merged.data['abandon-archive'].clear();
   }
   return q;
  }}));
  assert.equal(approvals,1);assert.deepEqual(x.later.db.data,vault);
  assert.deepEqual([x.merged.writes,x.later.db.writes],writes);
  assert.ok(x.merged.data['source-intent'].has(x.j[3]));
 }finally{await x.close();}
});
