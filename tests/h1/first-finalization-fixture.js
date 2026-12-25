import {createFreshGroupWrite} from '../../js/core/h1/fresh-group-write.js';
import {createFreshTwoVaultWrite} from '../../js/core/h1/fresh-two-vault-write.js';
import {createOwnerCoordinator} from '../../js/core/h1/owner.js';
import {registryName,physicalVaultName} from '../../js/core/h1/profile.js';
import {fixture} from './journal-acknowledgement-fixture.js';
import {Locks} from './vault-transaction-fixture.js';
import {Db} from './fresh-group-write-fixture.js';
export const baseStores=['abandon-progress','journal','source-intent','unresolved-index'];
const full=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
export const meta=['completion-progress','completion-witness','scope-anchor','vault-anchor'];
const vaultStores=['receipt','staged-candidate','vault-record'];
export async function setup(n=2){
 const f=await fixture(n),old=JSON.parse(f.observe(Array(n).fill(0))),next=JSON.parse(f.observe(Array(n).fill(1)));
 const domains=f.profile.required.map(ref=>f.profile.domains.find(d=>d.domainRef===ref));
 const baselines=old.map(row=>({version:1,revision:row[2],state:'active',snapshot:row[4],migrationId:row[3],sourceKind:'fresh'}));
 const candidates=next.map(row=>row[6]);
 const vaultDbs=domains.map((d,i)=>new Db(physicalVaultName(d.vaultId),vaultStores,{'vault-record':[['current',baselines[i]]]}));
 const prior=new Db(registryName,baseStores),coordinator=createOwnerCoordinator(new Locks());
 let handle=await coordinator.acquire(f.profile);
 const make=()=>({...f,coordinator,handle,epoch:coordinator.inspect(handle).epoch,authorizeFixture:async a=>a});
 const initial=make();
 const result=n===1?await createFreshGroupWrite({...initial,db:prior,vaultDb:vaultDbs[0],baseline:baselines[0],candidate:candidates[0]}).run():
  await createFreshTwoVaultWrite({...initial,db:prior,vaultDbs,baselines,candidates}).run();
 // Fixture-only copy of synthetic terminal rows into the explicitly
 // preprovisioned eight-store model; NOT an IDB schema upgrade or migration.
 const db=new Db(registryName,full,Object.fromEntries(baseStores.map(s=>[s,[...prior.data[s]]])));
 const approvals=[];
 const args=(mode='fresh')=>({...make(),db,vaultDbs,terminalJournal:result.journal,mode,
  firstScope:true,firstVaults:Array(n).fill(true),authorizeFixture:async a=>{approvals.push(a);return a;}});
 return {...f,db,vaultDbs,domains,args,approvals,coordinator,terminalJournal:result.journal,get handle(){return handle;},
  async reopen(){await coordinator.close(handle);handle=await coordinator.acquire(f.profile);},
  close:()=>coordinator.close(handle)};
}
