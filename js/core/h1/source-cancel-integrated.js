// H1 synthetic composition, never an authorization for abandonment.
// The physical/registry inspector remains authoritative for local facts;
// generation and recovery-copy anchors remain independently supplied fixtures.
import {requireVerifiedProfile} from './profile.js';
import {createLocalSourceCancelAuthorityReadback} from './source-cancel-authority.js';
import {createSourceCancelRecoveryEvidence} from './source-cancel-recovery-evidence.js';
import {createSourceCancelPreflight,createSubsequentSourceCancelPreflight} from './source-cancel-preflight.js';
const fail=()=>{throw new Error('Integrale H1-annuleringscontrole niet bevestigd.');};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
async function hash(raw){
 if(typeof raw!=='string')fail();
 const h=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
 return Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,'0')).join('');
}
const recoveryKeys=['intentId','terminalRevision','terminalDigest','baselineRecordDigest','baselineMarkerDigest','recoverySourceDigest'];
function matches(p,r){
 if(!r||r.status!=='source-cancel-recovery-evidence-only'||p.status!=='source-cancel-preflight-only'||
  recoveryKeys.some(k=>p[k]!==r[k]))fail();
}
export function createIntegratedSourceCancelInspection(args){return createInspection(args,false);}
export function createIntegratedSubsequentSourceCancelInspection(args){return createInspection(args,true);}
function createInspection(args,subsequent){
 const {profile,coordinator,handle,epoch,preparedIntent,generationAnchorRaw,priorHeadRaw,verifiedFirstEnrollment,
  expectedRpId,expectedOrigin,readGenerationFixture,baselineMarkerObservation,recoveryCopyId,
  readMarkerFixture,readRecoveryFixture,verifyRecoveryFixture,readDispatchFixture,authorizeFixture}=args;
 const p=requireVerifiedProfile(profile);
 const live=()=>{coordinator.assertCurrent(handle,epoch);if(coordinator.inspect(handle).profile!==p)fail();};
 live();
 if(p.required.length!==1||[readGenerationFixture,readMarkerFixture,readRecoveryFixture,verifyRecoveryFixture,readDispatchFixture,authorizeFixture].some(f=>typeof f!=='function'))fail();
 const common={...args,profiles:Object.freeze([...args.profiles]),expectedBinding:Object.freeze([...args.expectedBinding])};
 const j=JSON.parse(preparedIntent),binding=common.expectedBinding;
 const marker=JSON.parse(baselineMarkerObservation);
 let used=false;
 return Object.freeze({async inspect(currentRaw){
  if(used)fail();used=true;live();
  const generationAnchorDigest=await hash(generationAnchorRaw);live();
  let firstRecovery=null,firstCopy=null,firstPhysical=null,firstAuthority=null,checks=0,approved=false;
  const approve=async q=>{live();const answer=await authorizeFixture(q);live();return answer;};
  const checkAuthority=async challenge=>{
   live();
   if(challenge.action!=='observe-source-cancel-authority'||challenge.intentId!==j[3]||
    challenge.epoch!==epoch||challenge.preparedIntent!==preparedIntent||challenge.currentIntent!==currentRaw||
    !eq(challenge.binding,binding))fail();
   if(firstPhysical===null)firstPhysical=challenge.observations;
   else if(firstPhysical!==challenge.observations)fail();
   const g=await createLocalSourceCancelAuthorityReadback({profile:p,coordinator,handle,epoch,
    anchorRaw:generationAnchorRaw,priorHeadRaw,verifiedFirstEnrollment,expectedRpId,expectedOrigin,
    readFixture:readGenerationFixture,authorizeFixture:approve}).inspect();
   live();if(g.status!=='local-generation-readback-only')fail();
   const r=await createSourceCancelRecoveryEvidence({...common,profile:p,coordinator,handle,epoch,
    baselineMarkerObservation,recoveryCopyId,readMarkerFixture,readRecoveryFixture,readDispatchFixture,
    authorizeFixture:approve,async verifyRecoveryFixture(q){
     live();
     // q has already passed canonical structure and recomputed digest
     // checks in the recovery inspector. Retain exact proof across passes.
     const exact=Object.freeze([q.raw,q.proof]);
     if(firstCopy===null)firstCopy=exact;
     else if(!eq(firstCopy,exact))fail();
     const result=await verifyRecoveryFixture(q);live();return result;
    }}).inspect(currentRaw);
   live();
   if(firstRecovery===null)firstRecovery=r;else if(!eq(firstRecovery,r))fail();
   checks++;
   const authority=JSON.stringify({binding,activeRevision:j[19],migrationId:j[20],snapshotDigest:j[21],
    baselineMarkerRaw:marker[6],observedMarkerRaw:marker[6],verifiedMarkerAbsence:marker[5]==='verified-absent',
    dispatch:'positively-not-dispatched',publication:'positively-none',recoverableSnapshotDigest:r.recoverySourceDigest});
   if(firstAuthority===null)firstAuthority=authority;else if(firstAuthority!==authority)fail();
   return authority;
  };
  const make=subsequent?createSubsequentSourceCancelPreflight:createSourceCancelPreflight;
  const result=await make({...common,profile:p,coordinator,handle,epoch,readAuthorityFixture:checkAuthority,
   async authorizeFixture(q){
    live();
    if(approved||checks!==1||q.action!=='inspect-source-cancel'||q.authorityObservation!==firstAuthority||
     q.challenge.observations!==firstPhysical||q.challenge.currentIntent!==currentRaw)fail();
    matches(q.projection,firstRecovery);
    const request=Object.freeze({action:'inspect-integrated-source-cancel',epoch,generationAnchorDigest,recoveryCopyId,
     projection:q.projection});
    if(await approve(request)!==request)fail();
    approved=true;return q;
   }}).inspect(currentRaw);
  live();
  if(!approved||checks!==2)fail();
  matches(result,firstRecovery);
  // No raw records, credentials, proof, confirmation ticket or mutation
  // method escapes. The result is not reusable as authority.
  return Object.freeze({...result,status:'integrated-source-cancel-inspection-only'});
 }});
}
