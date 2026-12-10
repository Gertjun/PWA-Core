// Explicit one-use source recovery preview; journal-only confirmation.
// Neither preview nor cancellation grants storage dispatch or abandonment.
// Fixture authority and captured prior evidence are not independent provenance.
import {requireVerifiedProfile} from './profile.js';
import {createSourceIntentRegistry,createSubsequentSourceIntentRegistry} from './source-intent-registry.js';
const fail=()=>{throw new Error('H1-bronherstel geweigerd; nieuwe controle vereist.');};
function transition(raw){
 const a=JSON.parse(raw);a[4]=null;return JSON.stringify(a);
}
function summary(raw){
 const a=JSON.parse(raw);
 return Object.freeze({revision:a[4],state:a[26],outcome:a[25],domainRef:a[9]});
}
export function createSourceRecoveryPreview(args){return createPreview(args,false);}
export function createSubsequentSourceRecoveryPreview(args){return createPreview(args,true);}
function createPreview(args,subsequent){
 const {profile,coordinator,handle,epoch,preparedIntent,authorizeFixture,priorRegistryRaw,priorPhysicalRaw}=args;
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||typeof authorizeFixture!=='function')fail();
 const common={...args,profiles:Object.freeze([...args.profiles]),expectedBinding:Object.freeze([...args.expectedBinding])};
 const intentId=JSON.parse(preparedIntent)[3];
 let active=null,busy=false,confirming=null;
 const attempted=new Set();
 async function serial(body){
  coordinator.assertCurrent(handle,epoch);
  if(busy)fail();busy=true;
  try{return await body();}finally{busy=false;}
 }
 async function permit(action,raw,observed,next=null){
  const q=Object.freeze({action,intentId,epoch,preparedIntent,currentIntent:raw,
   scopeId:p.scopeId,profileId:p.profileId,roleId:p.roleId,observations:observed.observedRaw,fact:observed.fact,
   transition:next,...(subsequent?{priorRegistryRaw,priorPhysicalRaw}:{})});
  if(await authorizeFixture(q)!==q)fail();
  coordinator.assertCurrent(handle,epoch);
 }
 async function registry(){
  return (subsequent?createSubsequentSourceIntentRegistry:createSourceIntentRegistry)({...common,async authorizeFixture(q){
   const plan=confirming;
   if(!plan||q.action!=='source-intent-ack'||q.currentIntent!==plan.raw||q.observations!==plan.observed.observedRaw||
     transition(q.nextIntent)!==plan.next)fail();
   // This is the exact current registry CAS approval, not a second preview.
   if(await authorizeFixture(q)!==q)fail();
   coordinator.assertCurrent(handle,epoch);return q;
  }});
 }
 function matches(plan,observed){
  return observed.status==='source-intent-only-proposal'&&observed.expectedIntent===plan.raw&&
   observed.observedRaw===plan.observed.observedRaw&&observed.fact===plan.observed.fact&&transition(observed.nextIntent)===plan.next;
 }
 return Object.freeze({
  async preview(raw){return serial(async()=>{
   active=null;
   if(typeof raw!=='string')fail();
   const reg=await registry(),observed=await reg.inspect(raw);
   if(observed.expectedIntent!==raw)fail();
   const next=observed.status==='source-intent-only-proposal'?transition(observed.nextIntent):null;
   await permit('inspect-source-recovery',raw,observed,next);
   const again=await reg.inspect(raw);
   if(again.status!==observed.status||again.expectedIntent!==raw||again.observedRaw!==observed.observedRaw||
      again.fact!==observed.fact||(next!==null&&transition(again.nextIntent)!==next))fail();
   if(['blocked-storage-step','requires-finalization'].includes(observed.status)){
    return Object.freeze({status:observed.status,current:summary(raw)});
   }
   if(observed.status!=='source-intent-only-proposal'||attempted.has(raw))fail();
   const token=Object.freeze({});active={token,raw,observed,next};
   return Object.freeze({status:'source-intent-only-preview',token,current:summary(raw),next:summary(next)});
  });},
  async confirm(token){return serial(async()=>{
   if(!active||active.token!==token)fail();
   const plan=active;active=null;
   if(attempted.has(plan.raw))fail();attempted.add(plan.raw);
   const reg=await registry();
   const observed=await reg.inspect(plan.raw);if(!matches(plan,observed))fail();
   await permit('confirm-source-recovery',plan.raw,observed,plan.next);
   const again=await reg.inspect(plan.raw);if(!matches(plan,again))fail();
   confirming=plan;
   try{
    const out=await reg.acknowledge(plan.raw);
    coordinator.assertCurrent(handle,epoch);
    if(out.status!=='source-intent-acknowledged'||transition(out.intent)!==plan.next)fail();
    return Object.freeze({status:out.status,intent:out.intent});
   }finally{confirming=null;}
  });},
  async cancel(token){return serial(async()=>{
   if(!active||active.token!==token)fail();active=null;
   return Object.freeze({status:'cancelled'});
  });}
 });
}
