import {createOwnerCoordinator} from '../../js/core/h1/owner.js';
import {physicalVaultName} from '../../js/core/h1/profile.js';
import {Db} from './fresh-group-write-fixture.js';
import {Locks} from './vault-transaction-fixture.js';
import {setup} from './source-intent-fixture.js';
const stores=['receipt','source-cursor','source-receipt','staged-candidate','vault-record'];
export async function physical(changed=true,initial=false){
 const f=await setup(changed,initial),j=JSON.parse(f.preparedIntent),key=[j[11],j[14]],
  baseline={version:1,revision:f.pre.activeRevision,state:'active',snapshot:f.pre.activeSnapshot,migrationId:f.pre.migrationId,sourceKind:'fresh'};
 const db=new Db(physicalVaultName(j[10]),stores,{'vault-record':[['current',baseline]],'source-cursor':initial?[]:[[key,f.pre.cursor]]});
 const coordinator=createOwnerCoordinator(new Locks());let handle=await coordinator.acquire(f.args.profile);
 const approvals=[];
 const args=()=>({...f.args,db,coordinator,handle,epoch:coordinator.inspect(handle).epoch,baseline,candidate:f.committed.activeSnapshot,
  authorizeFixture:async q=>{approvals.push(q);return q;}});
 return {...f,db,key,baseline,approvals,args,coordinator,get handle(){return handle;},
  async reopen(){await coordinator.close(handle);handle=await coordinator.acquire(f.args.profile);},close:()=>coordinator.close(handle)};
}
