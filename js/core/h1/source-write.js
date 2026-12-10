// Fresh-only synthetic source orchestration. Registry and physical commits
// are separate databases under the same live owner; no cross-DB atomicity.
// Recovery may acknowledge observed effects only, never restart this writer.
import {createSubsequentSourceAdmission} from './subsequent-source-admission.js';
import {createSourceIntentRegistry,createSubsequentSourceIntentRegistry} from './source-intent-registry.js';
import {createSourceVaultTransaction,createSubsequentSourceVaultTransaction} from './source-vault-transaction.js';
const fail=()=>{throw new Error('H1-bronbewerking geblokkeerd; expliciete herstelcontrole vereist.');};
export function createFreshSourceWrite(args){return createWrite(args,false);}
export function createSubsequentSourceWrite(args){return createWrite(args,true);}
function createWrite(args,subsequent){
 const {db,vaultDb,coordinator,handle,epoch,preparedIntent,authorizeFixture}=args;
 coordinator.assertCurrent(handle,epoch);
 if(typeof authorizeFixture!=='function')fail();
 // Capture trusted fixture inputs before awaiting. The physical component
 // validates exact snapshot shape and digest against the immutable plan.
 const common={...args,db,vaultDb,profiles:Object.freeze([...args.profiles]),
  expectedBinding:Object.freeze([...args.expectedBinding])};
 let consumed=false;
 return Object.freeze({async run(){
  if(consumed)fail();consumed=true;
  let prior={},admitted;
  if(subsequent){
   admitted=await (await createSubsequentSourceAdmission(common)).run();
   if(admitted.status!=='subsequent-source-prepared'||admitted.intent!==preparedIntent)fail();
   prior={priorRegistryRaw:admitted.priorRegistryRaw,priorPhysicalRaw:admitted.priorPhysicalRaw,
    retainedSourceReceiptsRaw:JSON.stringify(JSON.parse(admitted.priorPhysicalRaw).retainedSourceReceipts)};
  }
  const registry=await (subsequent?createSubsequentSourceIntentRegistry:createSourceIntentRegistry)({...common,...prior});
  const physical=await (subsequent?createSubsequentSourceVaultTransaction:createSourceVaultTransaction)({...common,...prior,db:vaultDb,async authorizeFixture(q){
   if(await authorizeFixture(q)!==q)fail();
   coordinator.assertCurrent(handle,epoch);
   const check=await registry.inspect(q.currentIntent);
   if(check.status!=='blocked-storage-step'||check.observedRaw!==q.observations)fail();
   return q;
  }});
  let current=preparedIntent;
  if(!subsequent){admitted=await registry.admit();
   if(admitted.status!=='source-prepared'||admitted.intent!==current)fail();}
  async function ack(state){
   const out=await registry.acknowledge(current);
   if(out.status!=='source-intent-acknowledged'||JSON.parse(out.intent)[26]!==state)fail();
   current=out.intent;
  }
  if(JSON.parse(preparedIntent)[25]==='changed'){
   if((await physical.stage(current)).status!=='source-stage-observed')fail();
   await ack('staged');
  }
  await ack('committing');
  if((await physical.commit(current)).status!=='source-commit-observed')fail();
  await ack('acknowledged');
  const end=await registry.inspect(current);
  coordinator.assertCurrent(handle,epoch);
  if(end.status!=='requires-finalization'||end.expectedIntent!==current)fail();
  return Object.freeze({status:'requires-finalization',intent:current});
 }});
}
