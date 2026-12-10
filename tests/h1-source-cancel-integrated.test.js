import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createIntegratedSourceCancelInspection,createIntegratedSubsequentSourceCancelInspection} from '../js/core/h1/source-cancel-integrated.js';
import {createFreshSourceWrite,createSubsequentSourceWrite} from '../js/core/h1/source-write.js';
import {createFirstSourceFinalization} from '../js/core/h1/source-finalization.js';
import {createFirstSourceRetirement} from '../js/core/h1/source-retirement.js';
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
async function fixture({subsequent=false,changed=true,at='prepared',marker='synthetic-existing-marker'}={}){
 const x=await physical(subsequent?true:changed,true),registry=new Db(registryName,stores);
 try{
  let a={...x.args(),db:registry,vaultDb:x.db,completionRegistry:true,firstScope:true,firstVault:true,mode:'fresh'};
  if(subsequent){
   const out=await createFreshSourceWrite(a).run();
   const q=await (await createFirstSourceFinalization({...a,terminalIntent:out.intent})).run();
   for(let i=0;i<7;i++)await (await createFirstSourceRetirement({...a,terminalIntent:out.intent,expectedWitnessDigest:q.witnessDigest})).run(registry.data['completion-progress'].get(U(400)));
   const j=JSON.parse(a.preparedIntent),baseline=structuredClone(x.db.data['vault-record'].get('current'));
   const priorCursorRaw=[...x.db.data['source-cursor'].values()][0],candidate=changed?{...baseline.snapshot,envelope:'next-source-synthetic'}:baseline.snapshot;
   j[3]=U(600);j[4]=U(601);j[5]=U(602);j[15]='c'.repeat(40);j[17]=hash(priorCursorRaw);j[18]=U(603);
   j[19]=baseline.revision;j[21]=await snapshotDigest(baseline.snapshot);j[22]=changed?U(604):null;j[23]=changed?U(605):j[19];
   j[24]=await snapshotDigest(candidate);j[25]=changed?'changed':'no-change';
   a={...a,preparedIntent:JSON.stringify(j),expectedBinding:j.slice(6,17),baseline,candidate,priorCursorRaw,
    positiveInitialCursorAbsence:false,expectedScopeAnchor:[...registry.data['scope-anchor'].values()][0],
    expectedVaultAnchor:registry.data['vault-anchor'].get(j[10])};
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
  return {...x,registry,args,j,current,subsequent,generationRaw,markerRaw,dispatchRaw,copy};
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
