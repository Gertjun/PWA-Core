// Isolated synthetic readback prerequisite, not credential authentication.
// No IDB writes, source access, marker access or recovery authorization.
import {requireVerifiedProfile} from './profile.js';
import {createLocalTransitionGuard} from './transition-guard.js';
const fail=()=>{throw new Error('H1-generatie niet bevestigd; annulering geblokkeerd.');};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hex=/^[0-9a-f]{64}$/;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function id(v){if(typeof v!=='string'||v.length!==36||!uuid.test(v))fail();}
function digest(v){if(typeof v!=='string'||v.length!==64||!hex.test(v))fail();}
function parse(raw,length){
 if(typeof raw!=='string')fail();
 let a;try{a=JSON.parse(raw);}catch{fail();}
 if(!Array.isArray(a)||a.length!==length||JSON.stringify(a)!==raw)fail();
 return a;
}
function tuple(raw,tag,length){
 const a=parse(raw,length);
 if(a[0]!=='pwa-core'||a[1]!==tag||a[2]!==1)fail();
 return a;
}
function b64(v,min,max=min){
 if(typeof v!=='string'||v.length>Math.ceil(max*4/3)||!/^[A-Za-z0-9_-]+$/.test(v))fail();
 let b;try{b=atob(v.replace(/-/g,'+').replace(/_/g,'/'));}catch{fail();}
 if(b.length<min||b.length>max||btoa(b).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_')!==v)fail();
}
async function hash(raw){
 const h=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
 return Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,'0')).join('');
}
function identity(p,a){if(!eq(a.slice(3,6),[p.scopeId,p.profileId,p.roleId]))fail();}
function head(p,raw){
 const a=tuple(raw,'h1-credential-head',12);identity(p,a);
 id(a[6]);if(a[7]!==null)id(a[7]);id(a[8]);digest(a[11]);
 if(a[9]!=='active'||a[10]!=='local'||a[6]===a[7])fail();
 return a;
}
// Anchors supplied independently by trusted synthetic fixture setup. They
// must NOT be reconstructed from current readback. Prior head provenance,
// enrollment, cryptographic key validity and actual freshness are NOT proven.
export function createLocalSourceCancelAuthorityReadback({
 profile,coordinator,handle,epoch,anchorRaw,priorHeadRaw,verifiedFirstEnrollment,
 expectedRpId,expectedOrigin,readFixture,authorizeFixture
}){
 const p=requireVerifiedProfile(profile);
 const live=()=>{coordinator.assertCurrent(handle,epoch);if(coordinator.inspect(handle).profile!==p)fail();};
 live();
 if(p.required.length!==1||typeof readFixture!=='function'||typeof authorizeFixture!=='function')fail();
 if(typeof expectedRpId!=='string'||!expectedRpId||typeof expectedOrigin!=='string'||!expectedOrigin)fail();
 const [transition,authorities,headRaw,generationRaw,bindingRaw,userHandleRaw]=parse(anchorRaw,6);
 const guard=createLocalTransitionGuard(p,{transition,authorities});
 const h=head(p,headRaw),g=tuple(generationRaw,'h1-credential-generation',14);
 identity(p,g);id(g[6]);if(g[7]!==null)id(g[7]);if(g[8]!==null)id(g[8]);
 if(g[6]!==h[8]||g[8]!==h[7]||g[9]!=='active'||g[10]!=='local'||g[6]===g[7])fail();
 if(priorHeadRaw===null){
  if(verifiedFirstEnrollment!==true||h[7]!==null||g[7]!==null)fail();
 }else{
  const prev=head(p,priorHeadRaw);
  if(verifiedFirstEnrollment!==false||prev[6]!==h[7]||prev[8]!==g[7]||prev[8]===h[8])fail();
 }
 const d=p.domains.find(x=>x.domainRef===p.required[0]);
 const a=authorities.map(x=>tuple(x,'h1-authority',14)).find(x=>x[3]===d.authorityRef);
 if(!a)fail();
 const rows=[[d.domainRef,d.vaultId,d.policyRef,d.authorityRef,a[5],a[6],null,null]];
 const b=tuple(bindingRaw,'h1-credential-binding',5);
 if(b[3]!=='local'||!eq(b[4],rows)||!eq(g[11],rows))fail();
 const u=tuple(userHandleRaw,'h1-user-handle',7);identity(p,u);b64(u[6],32);
 const c=g[12],s=g[13];
 if(!Array.isArray(c)||c.length!==7||c[1]!==expectedRpId||c[2]!==expectedOrigin||![-7,-257].includes(c[3])||c[6]!==u[6])fail();
 b64(c[0],1,4096);b64(c[4],1,4096);b64(c[5],32);
 if(!Array.isArray(s)||s.length!==1||!Array.isArray(s[0])||s[0].length!==5||!eq(s[0].slice(0,2),[d.domainRef,d.vaultId]))fail();
 b64(s[0][2],32);b64(s[0][3],12);b64(s[0][4],48);
 let used=false;
 return Object.freeze({async inspect(){
  if(used)fail();used=true;live();
  if(await hash(bindingRaw)!==h[11])fail();live();
  const read=async()=>{
   live();const raw=await readFixture();live();
   if(raw!==anchorRaw)fail();
   const [t,aa]=parse(raw,6);guard.inspect(t,aa);
  };
  await read();
  const request=Object.freeze({action:'inspect-local-source-cancel-generation',scopeId:p.scopeId,profileId:p.profileId,
   roleId:p.roleId,domainRef:d.domainRef,vaultId:d.vaultId,revision:h[6],generationId:h[8],bindingDigest:h[11],epoch});
  if(await authorizeFixture(request)!==request)fail();live();
  await read();live();
  // No credential, slot, authentication ticket, source-cancel capability or
  // authority over an auxiliary source is exposed by this prerequisite.
  return Object.freeze({status:'local-generation-readback-only'});
 }});
}
