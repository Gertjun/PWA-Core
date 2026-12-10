import {createFirstFinalization} from '../../js/core/h1/first-finalization.js';
import {createFirstRetirement} from '../../js/core/h1/first-retirement.js';
import {snapshotDigest} from '../../js/core/h1/snapshot-codec.js';
import {setup} from './first-finalization-fixture.js';
import {U} from './fixtures.js';
export const progress=x=>x.db.data['completion-progress'].get(x.intentId);
export async function retired(n=2){
 const x=await setup(n);await createFirstFinalization(x.args()).run();
 for(let i=0;i<6*n+1;i++)await createFirstRetirement(x.args()).run(progress(x));
 return x;
}
export function permanent(x){return structuredClone(['completion-witness','completion-progress','scope-anchor','vault-anchor'].map(n=>[...x.db.data[n]]));}
export const quiet=x=>x.db.data.journal.size===0&&x.db.data['unresolved-index'].size===0;
export async function next(x,overlap=false,seed=600){
 const p=overlap?x.profiles[1]:x.profile;
 let handle=x.handle;
 if(overlap){await x.close();handle=await x.coordinator.acquire(p);}
 const vaultDbs=x.vaultDbs.slice(0,p.required.length),j=JSON.parse(x.preparedJournal);
 j[3]=U(seed);j[4]=U(seed+1);j[6]=p.scopeId;j[7]=p.profileId;j[8]=p.roleId;j[10]=j[10].slice(0,p.required.length);
 const baseline=[];
 for(const [i,d] of j[10].entries()){
  const a=vaultDbs[i].data['vault-record'].get('current'),domain=p.domains.find(x=>x.domainRef===p.required[i]);
  d[0]=domain.domainRef;d[1]=U(seed+10+i*10);d[4]=a.revision;d[5]=a.migrationId;
  d[6]=U(seed+11+i*10);d[7]=U(seed+12+i*10);d[11]=await snapshotDigest({...a.snapshot,envelope:'next-synthetic-'+i});
  baseline.push([d[0],domain.vaultId,d[4],d[5],await snapshotDigest(a.snapshot)]);
 }
 const epoch=x.coordinator.inspect(handle).epoch;
 return {db:x.db,vaultDbs,profiles:x.profiles,profile:p,coordinator:x.coordinator,handle,epoch,
  preparedJournal:JSON.stringify(j),baselineRaw:JSON.stringify(baseline),
  expectedScopeAnchor:[...x.db.data['scope-anchor']].find(([k])=>JSON.stringify(k)===JSON.stringify([p.scopeId,p.profileId,p.roleId]))?.[1]??null,firstScope:![...x.db.data['scope-anchor'].keys()].some(k=>JSON.stringify(k)===JSON.stringify([p.scopeId,p.profileId,p.roleId])),
  expectedVaultAnchors:baseline.map(b=>x.db.data['vault-anchor'].get(b[1])),authorizeFixture:async a=>a,
  close:()=>x.coordinator.close(handle)};
}
