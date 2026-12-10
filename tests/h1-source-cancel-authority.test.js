import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createLocalSourceCancelAuthorityReadback as create} from '../js/core/h1/source-cancel-authority.js';
import {createOwnerCoordinator} from '../js/core/h1/owner.js';
import {physicalVaultName} from '../js/core/h1/profile.js';
import {U,profile,verifiedProfiles} from './h1/fixtures.js';
import {Locks} from './h1/vault-transaction-fixture.js';
const tuple=(tag,...a)=>JSON.stringify(['pwa-core',tag,1,...a]);
const hash=s=>createHash('sha256').update(s).digest('hex');
const b64=n=>Buffer.alloc(n,1).toString('base64url');
const edit=(s,f)=>{const a=JSON.parse(s);f(a);return JSON.stringify(a);};
async function fixture({prior=false}={}){
 const raw=profile(),[p]=verifiedProfiles({...raw,required:[raw.required[0]]});
 const d=p.domains[0];
 const t=tuple('h1-transition',p.scopeId,p.profileId,p.roleId,U(60),U(61),'active',
  p.domains.map(d=>[d.domainRef,d.vaultId,d.legacyPrefix,physicalVaultName(d.vaultId)]),null,null);
 const a=[tuple('h1-authority',d.authorityRef,p.scopeId,U(62),U(63),'local',null,null,
  p.domains.map(d=>[d.domainRef,d.vaultId,null]),d.policyRef,null,'active')];
 const rows=[[d.domainRef,d.vaultId,d.policyRef,d.authorityRef,U(62),U(63),null,null]];
 const b=tuple('h1-credential-binding','local',rows),u=tuple('h1-user-handle',p.scopeId,p.profileId,p.roleId,b64(32));
 const h=tuple('h1-credential-head',p.scopeId,p.profileId,p.roleId,U(70),prior?U(68):null,U(71),'active','local',hash(b));
 const g=tuple('h1-credential-generation',p.scopeId,p.profileId,p.roleId,U(71),prior?U(69):null,prior?U(68):null,
  'active','local',rows,[b64(3),'example.invalid','https://example.invalid',-7,b64(16),b64(32),b64(32)],
  [[d.domainRef,d.vaultId,b64(32),b64(12),b64(48)]]);
 const previous=prior?tuple('h1-credential-head',p.scopeId,p.profileId,p.roleId,U(68),null,U(69),'active','local',hash(b)):null;
 const anchorRaw=JSON.stringify([t,a,h,g,b,u]);
 // Build fixture metadata before acquiring, so setup errors cannot leak a lock.
 const coordinator=createOwnerCoordinator(new Locks()),handle=await coordinator.acquire(p),epoch=coordinator.inspect(handle).epoch;
 const args={profile:p,coordinator,handle,epoch,anchorRaw,priorHeadRaw:previous,verifiedFirstEnrollment:!prior,
  expectedRpId:'example.invalid',expectedOrigin:'https://example.invalid',readFixture:async()=>anchorRaw,authorizeFixture:async q=>q};
 return {args,close:()=>coordinator.close(handle)};
}
function alter(raw,i,fn){return edit(raw,a=>{a[i]=edit(a[i],fn);});}
async function deny(args){await assert.rejects(async()=>create(args).inspect());}
test('local generation exact anchored first and successor readback remains prerequisite only',async()=>{
 for(const prior of [false,true]){const x=await fixture({prior});try{
  const r=create(x.args),v=await r.inspect();assert.deepEqual(v,{status:'local-generation-readback-only'});
  assert.deepEqual(Object.keys(r),['inspect']);await assert.rejects(r.inspect());
 }finally{await x.close();}}
});
test('local generation denies missing/stale/changed actual readback',async()=>{
 const x=await fixture();try{for(const r of [null,'',alter(x.args.anchorRaw,2,a=>a[6]=U(800)),
  alter(x.args.anchorRaw,0,a=>a[7]=U(800)),edit(x.args.anchorRaw,a=>a[1]=[])]){
  await deny({...x.args,readFixture:async()=>r});
 }}finally{await x.close();}
});
test('local generation rejects matching but disabled, legacy, foreign or mismatched head/generation',async()=>{
 const x=await fixture();try{for(const raw of [
  alter(x.args.anchorRaw,2,a=>a[9]='disabled'),alter(x.args.anchorRaw,2,a=>a[9]='legacy-authorized'),
  alter(x.args.anchorRaw,2,a=>a[3]=U(800)),alter(x.args.anchorRaw,3,a=>a[6]=U(800)),
  alter(x.args.anchorRaw,3,a=>a[10]='mock'),alter(x.args.anchorRaw,2,a=>a[11]='0'.repeat(64))]){
  await deny({...x.args,anchorRaw:raw,readFixture:async()=>raw});
 }}finally{await x.close();}
});
test('local generation requires explicit first fixture proof or exact predecessor head relation',async()=>{
 const first=await fixture();try{
  await deny({...first.args,verifiedFirstEnrollment:false});
  // The same scope must remain exclusive even across coordinators.
  await assert.rejects(fixture({prior:true}),/H1-sessie is bezet/);
 }finally{await first.close();}
 // Only acquire the successor after the first owner's guaranteed cleanup.
 const next=await fixture({prior:true});try{
  await deny({...next.args,priorHeadRaw:null,verifiedFirstEnrollment:true});
  await deny({...next.args,priorHeadRaw:edit(next.args.priorHeadRaw,a=>a[8]=U(800))});
  await deny({...next.args,priorHeadRaw:edit(next.args.priorHeadRaw,a=>a[6]=U(800))});
  assert.deepEqual(await create(next.args).inspect(),{status:'local-generation-readback-only'});
 }finally{await next.close();}
});
test('local generation binds exact authority descriptor and one required domain without third slots',async()=>{
 const x=await fixture();try{for(const raw of [
  edit(x.args.anchorRaw,a=>a[1][0]=edit(a[1][0],b=>b[6]=U(800))),
  alter(x.args.anchorRaw,3,a=>a[11][0][5]=U(800)),
  alter(x.args.anchorRaw,3,a=>a[13][0][1]=U(22)),
  alter(x.args.anchorRaw,3,a=>a[13].push([...a[13][0]])),
  alter(x.args.anchorRaw,4,a=>a[4][0][6]=U(800))]){
  await deny({...x.args,anchorRaw:raw,readFixture:async()=>raw});
 }}finally{await x.close();}
});
test('local generation rejects malformed encoding and wrong RP, origin or mapped handle',async()=>{
 const x=await fixture();try{for(const raw of [
  alter(x.args.anchorRaw,3,a=>a[12][0]='AQ=='),alter(x.args.anchorRaw,3,a=>a[12][4]=''),
  alter(x.args.anchorRaw,3,a=>a[12][1]='other.invalid'),alter(x.args.anchorRaw,3,a=>a[12][2]='https://other.invalid'),
  alter(x.args.anchorRaw,3,a=>a[12][6]=Buffer.alloc(32,2).toString('base64url')),
  alter(x.args.anchorRaw,3,a=>a[13][0][3]=b64(11)),alter(x.args.anchorRaw,5,a=>a[5]='other')]){
  await deny({...x.args,anchorRaw:raw,readFixture:async()=>raw});
 }}finally{await x.close();}
});
test('local generation exact second read after approval and one-use even on refusal',async()=>{
 const x=await fixture();try{
  let n=0;const r=create({...x.args,readFixture:async()=>++n===1?x.args.anchorRaw:null});
  await assert.rejects(r.inspect());await assert.rejects(r.inspect());assert.equal(n,2);
  await deny({...x.args,authorizeFixture:async q=>({...q})});
 }finally{await x.close();}
});
test('local generation owner loss or foreign owner denies before returning prerequisite',async()=>{
 const x=await fixture();try{
  await deny({...x.args,epoch:{}});
  await deny({...x.args,authorizeFixture:async q=>{x.args.coordinator.revoke(x.args.handle);return q;}});
 }finally{await x.close();}
});
