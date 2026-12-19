import {U,makeDomain,profile,verifiedProfiles} from './fixtures.js';
import {snapshotDigest} from '../../js/core/h1/snapshot-codec.js';
import {physicalVaultName} from '../../js/core/h1/profile.js';
export const stores=['receipt','staged-candidate','vault-record'];
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
export async function fixture(){
 const [p]=verifiedProfiles(profile({domains:[makeDomain(10,20,'Personal')]}));
 const snapshot={envelope:'{"synthetic":"before"}',sync:null,device:null,deviceId:U(80)};
 const candidate={...snapshot,envelope:'{"synthetic":"after"}'};
 const baseline={version:1,revision:U(101),state:'active',snapshot,migrationId:U(102),sourceKind:'fresh'};
 const row=[p.required[0],U(100),'local','active',U(101),U(102),U(103),U(104),null,null,null,await snapshotDigest(candidate),null,0,null];
 const journal=(phase,k,rev)=>tuple('h1-journal',U(90),rev,'group-write',p.scopeId,p.profileId,p.roleId,phase,[[...row.slice(0,13),k,k===3?U(104):null]]);
 return {profile:p,baseline,candidate,preparedJournal:journal('prepared',0,U(91)),committing:journal('committing',1,U(92)),nextRevision:U(93),name:physicalVaultName(p.domains[0].vaultId),op:U(100),commitRevision:U(104)};
}
// Synthetic logical locks only, native fixture uses navigator.locks.
export class Locks{
 held=new Set();
 async request(name,options,fn){
  if(this.held.has(name))return fn(null);
  this.held.add(name);try{return await fn({name,mode:'exclusive'});}finally{this.held.delete(name);}
 }
}
