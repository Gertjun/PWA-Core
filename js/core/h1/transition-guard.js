// Isolated structural guard for positively verified local-only metadata.
// Never supplies authentication, a mutation ticket, or a recovery decision.
import {requireVerifiedProfile,physicalVaultName} from './profile.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const fail=()=>{throw new Error('H1-overgang geweigerd: actuele kluisidentiteit niet bevestigd.');};
function id(v){if(typeof v!=='string'||/[\r\n\u2028\u2029]/.test(v)||!uuid.test(v))fail();}
function decode(raw,tag,length){
 if(typeof raw!=='string')fail();
 let tuple;try{tuple=JSON.parse(raw);}catch{fail();}
 if(!Array.isArray(tuple)||tuple.length!==length||tuple[0]!=='pwa-core'||tuple[1]!==tag||tuple[2]!==1||JSON.stringify(tuple)!==raw)fail();
 return tuple.slice(3);
}
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function localMetadata(profile,transition,authorities){
 const [scope,profileId,role,revision,generation,state,domains,authorityRef,head]=decode(transition,'h1-transition',12);
 if(scope!==profile.scopeId||profileId!==profile.profileId||role!==profile.roleId||state!=='active'||authorityRef!==null||head!==null)fail();
 id(revision);id(generation);
 // Metadata only; a reset-only domain is never opened or authenticated.
 const expectedDomains=profile.domains.map(d=>[d.domainRef,d.vaultId,d.legacyPrefix,physicalVaultName(d.vaultId)]);
 if(!equal(domains,expectedDomains))fail();
 if(!Array.isArray(authorities))fail();
 const expected=new Map();
 for(const d of profile.domains){
  const ds=expected.get(d.authorityRef)||[];
  ds.push(d);expected.set(d.authorityRef,ds);
 }
 if(authorities.length!==expected.size)fail();
 const seen=new Set(),records=new Map();
 for(const raw of authorities){
  const [ref,s,g,rev,mode,repo,branch,rows,policy,observedHead,status]=decode(raw,'h1-authority',14);
  for(const v of [ref,g,rev,policy])id(v);
  if(seen.has(ref)||!expected.has(ref)||s!==scope||mode!=='local'||repo!==null||branch!==null||observedHead!==null||status!=='active')fail();
  const ds=expected.get(ref);
  if(ds.some(d=>d.policyRef!==policy)||!equal(rows,ds.map(d=>[d.domainRef,d.vaultId,null])))fail();
  seen.add(ref);records.set(ref,raw);
 }
 return records;
}
// Trusted fixture coordinator supplies independent previously verified bytes.
// This constructor does NOT establish their trust, provenance or freshness.
// Missing expected evidence cannot bootstrap. Real multi-authority and
// overlapping-scope descriptors are not implemented by this local-only slice.
export function createLocalTransitionGuard(profile,{transition,authorities}={}){
 const p=requireVerifiedProfile(profile);
 const anchors=localMetadata(p,transition,authorities);
 return Object.freeze({
  inspect(observedTransition,observedAuthorities){
   const observed=localMetadata(p,observedTransition,observedAuthorities);
   if(observedTransition!==transition||observed.size!==anchors.size)fail();
   for(const [ref,raw] of anchors)if(observed.get(ref)!==raw)fail();
   // Only a prerequisite. No DB open, secret, ticket, app exposure or sync.
   return Object.freeze({status:'requires-local-auth'});
  }
 });
}
