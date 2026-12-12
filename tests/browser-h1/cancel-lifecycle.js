// G4.4 isolated native cancellation lifecycle, no real migration or authority.
// Exact 8-, 9-, 10-store fixture contexts are separately provisioned from
// captured prior bytes. Actual retirement and successor admission share the
// final native database. The synthetic HMAC key is not a real credential.
import {physicalVaultName} from '../../js/core/h1/profile.js';
import {createFreshSourceWrite,createSubsequentSourceWrite} from '../../js/core/h1/source-write.js';
import {createIntegratedSourceCancelInspection,createIntegratedSubsequentSourceCancelInspection} from '../../js/core/h1/source-cancel-integrated.js';
import {createFirstSourceAbandonRegistration,createSubsequentSourceAbandonRegistration} from '../../js/core/h1/source-abandon-registration.js';
import {createFirstSourceAbandonDeleteIntent,createSubsequentSourceAbandonDeleteIntent} from '../../js/core/h1/source-abandon-delete-intent.js';
import * as abandon from '../../js/core/h1/source-abandon-readback.js';
import {createSingleArchivedSourceHistoryReader} from '../../js/core/h1/source-abandon-history.js';
import {createSourceAdmissionAfterInitialAbandon,createSourceAdmissionAfterInitialAbandonReadback} from '../../js/core/h1/source-admission-after-initial-abandon.js';
import {registryStores,archiveStores,vaultStores,makeProfile,genesis,makePlan,nativeSession,inventory,empty,row,raw,same,tuple,hash,U,denied,report} from './native-fixtures.js';

const b64=n=>btoa(String.fromCharCode(...new Uint8Array(n).fill(1))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
async function generation(p){
 const d=p.domains.find(x=>x.domainRef===p.required[0]);
 const t=tuple('h1-transition',p.scopeId,p.profileId,p.roleId,U(60),U(61),'active',
  p.domains.map(d=>[d.domainRef,d.vaultId,d.legacyPrefix,physicalVaultName(d.vaultId)]),null,null);
 const a=[tuple('h1-authority',d.authorityRef,p.scopeId,U(62),U(63),'local',null,null,
  p.domains.map(d=>[d.domainRef,d.vaultId,null]),d.policyRef,null,'active')];
 const rows=[[d.domainRef,d.vaultId,d.policyRef,d.authorityRef,U(62),U(63),null,null]];
 const b=tuple('h1-credential-binding','local',rows),u=tuple('h1-user-handle',p.scopeId,p.profileId,p.roleId,b64(32));
 const h=tuple('h1-credential-head',p.scopeId,p.profileId,p.roleId,U(70),null,U(71),'active','local',await hash(b));
 const g=tuple('h1-credential-generation',p.scopeId,p.profileId,p.roleId,U(71),null,null,'active','local',rows,
  [b64(3),'example.invalid','https://example.invalid',-7,b64(16),b64(32),b64(32)],[[d.domainRef,d.vaultId,b64(32),b64(12),b64(48)]]);
 return raw([t,a,h,g,b,u]);
}

const nine=archiveStores.slice(1);
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const enc=new TextEncoder();
// Fixed public synthetic fixture input, isolated from the storage under test.
const key=()=>crypto.subtle.importKey('raw',new Uint8Array(32).fill(37),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
const registryShape=(rows,stores)=>Object.fromEntries(stores.map(n=>[n,rows[n]??[]]));
const captureNames=['preparedIntent','terminalIntent','approvedWitnessRaw','approvedProgressRaw','approvedRetiredRaw','baselineMarkerObservation',
 'priorCursorRaw','positiveInitialCursorAbsence','firstScope','firstVault','expectedBinding','baseline','candidate',
 'approvedDeleteIntentRaw','approvedDeletedRaw','priorRegistryRaw','priorPhysicalRaw','expectedScopeAnchor','expectedVaultAnchor'];

await report(async record=>{
 const url=new URL(location.href),phase=url.searchParams.get('phase'),scope=url.searchParams.get('scope'),at=url.searchParams.get('at');
 record(['prepare','cancel','archive'].includes(phase)&&['initial','subsequent'].includes(scope)&&
  ['prepared-changed','prepared-no-change','stage-ahead','staged'].includes(at),'explicit cancellation matrix');
 const subsequent=scope==='subsequent',noStage=at.startsWith('prepared'),changed=at!=='prepared-no-change';
 const seed=globalThis.__h1NativeSeed;
 delete globalThis.__h1NativeSeed;
 const p=makeProfile(),prefix=subsequent?'subsequent-':'',family=subsequent?'Subsequent':'First';
 if(phase==='prepare'){
  const initial=genesis(),physical=subsequent?seed.physical:empty(vaultStores);
  if(!subsequent)physical['vault-record']=[['current',initial]];
  const registry=subsequent?seed.registry:empty(registryStores);
  const x=await nativeSession(p,registryStores,registry,physical);
  try{
   const baseline=row(physical,'vault-record','current'),priorCursorRaw=physical['source-cursor'][0]?.[1]??null;
   const plan=await makePlan(p,baseline,priorCursorRaw,4200,changed),j=JSON.parse(plan.preparedIntent);
   const anchors=subsequent?{expectedScopeAnchor:registry['scope-anchor'][0][1],expectedVaultAnchor:registry['vault-anchor'][0][1]}:{};
   const generationAnchorRaw=await generation(p),marker=subsequent?'synthetic-marker':null;
   const baselineMarkerObservation=raw([...j.slice(6,11),marker===null?'verified-absent':'present',marker]),recoveryCopyId=U(4300);
   const copyRaw=raw([plan.expectedBinding,j[3],j[5],j[19],j[20],recoveryCopyId,'preserved-independent-copy',structuredClone(baseline.snapshot)]);
   const copy={raw:copyRaw,proof:hex(await crypto.subtle.sign('HMAC',await key(),enc.encode(copyRaw)))};
   let prior={},dispatch=false,stopped=false;
   const authorizeFixture=async q=>{
    if(q.action==='subsequent-source-admission')prior={priorRegistryRaw:q.registry,priorPhysicalRaw:q.observations};
    if(q.action==='source-commit')dispatch=true;
    if((noStage&&(q.action==='source-stage'||q.action==='source-intent-ack'))||
       (at==='stage-ahead'&&q.action==='source-intent-ack')||
       (at==='staged'&&q.action==='source-intent-ack'&&JSON.parse(q.nextIntent)[26]==='committing')){
     stopped=true;return null;
    }
    return q;
   };
   const writer=subsequent?createSubsequentSourceWrite:createFreshSourceWrite;
   await denied(()=>writer({...x.args(),...plan,...anchors,mode:'fresh',authorizeFixture}).run(),'explicit pre-dispatch stop');
   record(stopped&&!dispatch,'write stopped at intended permission before dispatch');
   await x.reopen();
   const r=await inventory(x.db),v=await inventory(x.vaultDb),terminalIntent=row(r,'source-intent',j[3]),t=JSON.parse(terminalIntent);
   record(t[26]===(at==='staged'?'staged':'prepared'),'actual terminal intent state');
   record(r['source-intent'].length===1&&r['unresolved-index'].length===1,'actual admission retained');
   record(v['staged-candidate'].length===(noStage?0:1),'actual stage disposition');
   for(const n of vaultStores.filter(n=>n!=='staged-candidate'))record(same(v[n],physical[n]),'pre-dispatch permanent bytes '+n);
   if(subsequent)record(prior.priorRegistryRaw===raw(registry)&&typeof prior.priorPhysicalRaw==='string','original prior evidence captured');
   const dispatchRaw=raw([plan.expectedBinding,j[3],t[4],j[5],'positively-not-dispatched','positively-none']);
   globalThis.__h1NativeSeed={plan:{...plan,...anchors,...prior,terminalIntent,generationAnchorRaw,
    baselineMarkerObservation,recoveryCopyId},copy,dispatchRaw,registry:r,physical:v};
  }finally{await x.close();}
  return;
 }
 record(seed?.plan&&seed.copy&&typeof seed.dispatchRaw==='string','captured predecessor fixture');
 const plan=seed.plan,j=JSON.parse(plan.preparedIntent),stores=phase==='cancel'?nine:archiveStores;
 const registryRows=registryShape(seed.registry,stores),x=await nativeSession(p,stores,registryRows,seed.physical);
 try{
  record(same(await inventory(x.db),registryRows)&&same(await inventory(x.vaultDb),seed.physical),'fresh synthetic provisioning exact captured bytes');
  const approved={...(seed.approved??{})},hmac=await key();
  let permission;
  const authorizeFixture=async q=>{
   if(permission)permission(q);
   return q;
  };
  const shared={...plan,priorHeadRaw:null,verifiedFirstEnrollment:true,expectedRpId:'example.invalid',expectedOrigin:'https://example.invalid',
   readGenerationFixture:async()=>plan.generationAnchorRaw,readMarkerFixture:async()=>plan.baselineMarkerObservation,
   readDispatchFixture:async()=>seed.dispatchRaw,readRecoveryFixture:async()=>({...seed.copy}),
   verifyRecoveryFixture:async q=>/^[0-9a-f]{64}$/.test(q.proof)&&await crypto.subtle.verify('HMAC',hmac,
    Uint8Array.from(q.proof.match(/../g),v=>parseInt(v,16)),enc.encode(q.raw))?q:null,authorizeFixture};
  const args=patch=>({...x.args(),...shared,...approved,...patch});
  const run=async(factory,patch)=>factory(args(patch)).run();
  const read=async(factory,patch)=>factory(args(patch)).inspect();
  const get=(suffix)=>abandon['create'+family+'SourceAbandon'+suffix];
  const expect=async(r,v,label)=>record(same(await inventory(x.db),r)&&same(await inventory(x.vaultDb),v),label);
  const preserve=async(before,physical,label)=>{
   const r=await inventory(x.db),v=await inventory(x.vaultDb);
   for(const n of stores.filter(n=>!['abandon-progress','abandon-witness','abandon-archive','source-intent','unresolved-index'].includes(n)))record(same(r[n],before[n]),label+' '+n);
   for(const n of vaultStores.filter(n=>n!=='staged-candidate'))record(same(v[n],physical[n]),label+' '+n);
  };
  if(phase==='cancel'){
   const register=subsequent?createSubsequentSourceAbandonRegistration:createFirstSourceAbandonRegistration;
   const before=await inventory(x.db),physical=await inventory(x.vaultDb);
   // Use a read-only preflight, not a consumed registration attempt.
   // The mutator is invoked only once after explicit authenticated evidence.
   const inspect=subsequent?createIntegratedSubsequentSourceCancelInspection:createIntegratedSourceCancelInspection;
   const inspectionArgs={...(subsequent?{subsequentAbandonInspection:true}:{abandonInspection:true})};
   await denied(()=>inspect(args({...inspectionArgs,verifyRecoveryFixture:async()=>null})).inspect(plan.terminalIntent),'unauthenticated recovery denied');
   await expect(before,physical,'unauthenticated recovery writes nothing');
   record((await inspect(args(inspectionArgs)).inspect(plan.terminalIntent)).status==='integrated-source-cancel-inspection-only','valid read-only cancellation evidence');
   await expect(before,physical,'valid preflight is read only');
   permission=q=>{if(q.action==='register-'+(subsequent?'subsequent':'first')+'-source-abandon'){
    approved.approvedWitnessRaw=q.witness;approved.approvedProgressRaw=q.progress;
   }};
   const result=await run(register);
   record(result.status==='source-abandon-registered-retained'&&typeof approved.approvedWitnessRaw==='string'&&typeof approved.approvedProgressRaw==='string','native cancellation permission captured');
   permission=undefined;
   await x.reopen();
   const after=structuredClone(before);
   after['abandon-witness']=[[j[3],approved.approvedWitnessRaw]];
   after['abandon-progress']=[[j[3],approved.approvedProgressRaw]];
   await expect(after,physical,'registration writes only witness and progress');
   record((await read(get('Readback'))).status===prefix+'source-abandon-readback-retained','retained registration readback');
   if(!noStage){
    const deleteIntent=subsequent?createSubsequentSourceAbandonDeleteIntent:createFirstSourceAbandonDeleteIntent;
    permission=q=>{if(q.action==='record-'+(subsequent?'subsequent':'first')+'-source-abandon-delete-intent')approved.approvedDeleteIntentRaw=q.nextProgress;};
    const intent=await run(deleteIntent);
    record(intent.status===prefix+'source-abandon-delete-intent-recorded'&&intent.progress===approved.approvedDeleteIntentRaw,'actual delete intent approved');
    permission=undefined;await x.reopen();
    after['abandon-progress']=[[j[3],approved.approvedDeleteIntentRaw]];
    await expect(after,physical,'delete intent retains physical stage');
    record((await read(get('DeleteIntentReadback'))).status===prefix+'source-abandon-delete-intent-stage-retained','delete-intent readback retained');
    record((await run(get('StageRemoval'))).status===prefix+'source-abandon-stage-removed-unacknowledged','actual stage removed');
    await x.reopen();const removed=structuredClone(physical);removed['staged-candidate']=[];
    await expect(after,removed,'only owned stage removed');
    record((await read(get('DeleteIntentReadback'))).status===prefix+'source-abandon-delete-intent-stage-absent','positive native stage absence');
    permission=q=>{if(q.action==='ack-'+(subsequent?'subsequent':'first')+'-source-abandon-stage-deleted')approved.approvedDeletedRaw=q.nextDeletedProgress;};
    const ack=await run(get('DeletedAck'));
    record(ack.status===prefix+'source-abandon-stage-deleted-acknowledged'&&ack.progress===approved.approvedDeletedRaw,'actual deletion acknowledgement captured');
    permission=undefined;await x.reopen();
    after['abandon-progress']=[[j[3],approved.approvedDeletedRaw]];
    await expect(after,removed,'deleted acknowledgement preserves reservation');
    record((await read(get('DeletedReadback'))).status===prefix+'source-abandon-deleted-readback','deleted acknowledgement readback');
   }
   await preserve(before,physical,'cancellation preserves prior evidence');
   globalThis.__h1NativeSeed={...seed,approved,registry:await inventory(x.db),physical:await inventory(x.vaultDb)};
   return;
  }
  const before=await inventory(x.db),physical=await inventory(x.vaultDb);
  permission=q=>{if(typeof q.nextRetiredProgress==='string')approved.approvedRetiredRaw=q.nextRetiredProgress;};
  const retire=get(noStage?'NoStageRetirement':'Retirement'),retired=get(noStage?'NoStageRetiredReadback':'RetiredReadback');
  const out=await run(retire,{archiveFixture:true});
  record(out.status===prefix+'source-abandon-'+(noStage?'no-stage-':'')+'retired'&&out.progress===approved.approvedRetiredRaw,'native retirement permission captured');
  permission=undefined;await x.reopen();
  const after=structuredClone(before);
  after['abandon-archive']=[[j[3],plan.terminalIntent]];
  after['abandon-progress']=[[j[3],approved.approvedRetiredRaw]];
  after['source-intent']=[];after['unresolved-index']=[];
  await expect(after,physical,'native exact retired archive, positive reservation absence');
  record((await read(retired,{archiveFixture:true})).status===prefix+'source-abandon-'+(noStage?'no-stage-':'')+'retired-readback','retired archive reopen readback');
  const proof=await read(createSingleArchivedSourceHistoryReader,{archiveFixture:true});
  record(proof.status==='single-archived-source-history-verified'&&proof.stageDisposition===(noStage?'never-staged':'deleted'),'actual single archive history projection');
  record([j[3],j[4],j[5],j[18],JSON.parse(approved.approvedProgressRaw)[4],JSON.parse(approved.approvedRetiredRaw)[4]].every(v=>proof.excludedAllocatedIds.includes(v)),'historical allocations excluded');
  await expect(after,physical,'archive verification read only');
  // New independently selected plan against the exact retired archive on the
  // same native database; old archive bytes are never removed.
  const next=await makePlan(p,plan.baseline,plan.priorCursorRaw,4500,!changed),k=JSON.parse(next.preparedIntent);
  const historyArgs={...args({archiveFixture:true})},historyCapture=Object.fromEntries(captureNames.filter(n=>historyArgs[n]!==undefined).map(n=>[n,historyArgs[n]]));
  const previewId=U(4600),previewRaw=raw([previewId,next.preparedIntent,await hash(plan.generationAnchorRaw),plan.baselineMarkerObservation]);
  const admissionArgs=()=>({...x.args(),...shared,...next,
   archiveFixture:true,...(subsequent?{abandoned:{...historyArgs,...x.args()}}:{
    approvedRegistryRaw:raw(after),approvedArchivesRaw:raw([historyCapture]),previewId,
    readPreviewFixture:async()=>previewRaw,
    verifySourceFixture:async q=>q.previewRaw===previewRaw&&q.candidateDigest===k[24]&&q.outcome===k[25]?q:null})});
  const admit=subsequent?abandon.createSourceAdmissionAfterSubsequentAbandon:createSourceAdmissionAfterInitialAbandon;
  const readAdmission=subsequent?abandon.createSourceAdmissionAfterSubsequentAbandonReadback:createSourceAdmissionAfterInitialAbandonReadback;
  let approval;
  const mode=subsequent?'subsequent-abandon':'initial-abandon';
  permission=q=>{if(q.action==='admit-source-after-'+mode)approval=subsequent?raw(q):q.admissionRaw;};
  const admitted=await admit(admissionArgs()).run();
  record(admitted.status==='source-prepared-after-'+mode&&admitted.intent===next.preparedIntent&&typeof approval==='string','separate successor admission permission');
  permission=undefined;await x.reopen();
  const final=structuredClone(after);
  final['source-intent']=[[k[3],next.preparedIntent]];
  final['unresolved-index']=[[k[10],tuple('h1-unresolved-owner',k[10],k[3],'source',...k.slice(6,10))]];
  await expect(final,physical,'only new reservation added, all archived bytes retained');
  record((await readAdmission({...admissionArgs(),approvedAdmissionRaw:approval}).inspect()).status==='source-prepared-after-'+mode+'-readback','successor readback on same native database');
  await expect(final,physical,'successor readback leaves archive and active bytes unchanged');
  await denied(()=>admit(admissionArgs()).run(),'duplicate successor admission denied');
  await expect(final,physical,'duplicate successor leaves all bytes unchanged');
 }finally{await x.close();}
});
