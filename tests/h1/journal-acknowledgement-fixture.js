import {U,makeDomain,profile,verifiedProfiles} from './fixtures.js';
import {snapshotDigest} from '../../js/core/h1/snapshot-codec.js';
import {registryName} from '../../js/core/h1/profile.js';
import {createAdmissionValidator} from '../../js/core/h1/admission-index.js';
import {empty,put,group} from './admission-fixtures.js';
export const stores=['abandon-progress','journal','source-intent','unresolved-index'];
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const snap=(i,v)=>({envelope:JSON.stringify({synthetic:i,version:v}),sync:null,device:null,deviceId:U(80+i)});
export async function fixture(n=2){
 const a=profile({domains:[makeDomain(10,20,'Personal'),makeDomain(11,21,'shared')].slice(0,n)});
 const b=profile({scope:4,id:5,domains:[makeDomain(13,20,'Personal')]});
 const c=profile({scope:6,id:7,domains:[makeDomain(14,24,'unrelated')]});
 const profiles=verifiedProfiles(a,b,c),p=profiles[0],old=[],candidate=[],rows=[],baselines=[];
 for(let i=0;i<n;i++){
  const d=p.domains[i],k=100+i*10;old.push(snap(i,1));candidate.push(snap(i,2));
  rows.push([d.domainRef,U(k),'local','active',U(k+1),U(k+2),U(k+3),U(k+4),null,null,null,await snapshotDigest(candidate[i]),null,0,null]);
  baselines.push([d.domainRef,d.vaultId,U(k+1),U(k+2),await snapshotDigest(old[i])]);
 }
 const intentId=U(90),preparedJournal=tuple('h1-journal',intentId,U(91),'group-write',p.scopeId,p.profileId,p.roleId,'prepared',rows);
 const baselineRaw=JSON.stringify(baselines),validator=createAdmissionValidator(profiles),initial=empty();
 put(initial,'journal',preparedJournal,validator.check(initial,'journal',preparedJournal,p));
 function observe(facts){return JSON.stringify(rows.map((d,i)=>[
  d[0],p.domains[i].vaultId,facts[i]===2?d[7]:d[4],d[5],facts[i]===2?candidate[i]:old[i],
  facts[i]===0?null:tuple('h1-stage',intentId,d[0],d[1],d[6],d[4],d[7],d[5],d[11]),
  facts[i]===0?null:candidate[i],
  facts[i]===2?tuple('h1-receipt',intentId,d[0],d[1],'group-write',d[4],d[6],d[5],d[7],null,d[11]):null
 ]));}
 function addIndependent(snapshot){
  const raw=group(profiles[2],600),q=validator.check(snapshot,'journal',raw,profiles[2]);put(snapshot,'journal',raw,q);
 }
 return {profiles,profile:p,intentId,preparedJournal,baselineRaw,initial,observe,addIndependent};
}
// Deterministic private-copy fault harness, NOT IndexedDB, native scheduling,
// durability, or a simulation of actual cryptographic authentication.
export class RegistryDb{
 constructor(initial){this.name=registryName;this.version=1;this.objectStoreNames=stores;this.data=Object.fromEntries(stores.map(n=>[n,new Map(initial[n])]));this.writes=0;}
 snapshot(){return Object.fromEntries(stores.map(n=>[n,[...this.data[n]].sort(([a],[b])=>a<b?-1:a>b?1:0)]));}
 transaction(names,mode){
  const db=this;
  if(mode==='readwrite'&&db.beforeWrite){const f=db.beforeWrite;db.beforeWrite=null;f();}
  const copy=structuredClone(db.data);let ended=false,pending=0,timer;
  const tx={error:null,abort(){if(ended)throw Error('finished');ended=true;clearImmediate(timer);queueMicrotask(()=>tx.onabort?.());}};
  function schedule(){clearImmediate(timer);timer=setImmediate(()=>{
   if(ended||pending)return;ended=true;
   if(mode==='readwrite'){db.data=copy;db.writes++;db.afterWrite?.();}
   tx.oncomplete?.();
  });}
  function req(run){
   const r={};pending++;clearImmediate(timer);queueMicrotask(()=>{
    if(ended){r.error=Error('aborted');r.onerror?.();pending--;return;}
    try{r.result=structuredClone(run());r.onsuccess?.();}
    catch(e){r.error=e;tx.error=e;r.onerror?.();tx.abort();}
    finally{pending--;if(!ended)schedule();}
   });return r;
  }
  tx.objectStore=name=>({keyPath:null,autoIncrement:false,
   getAllKeys:()=>req(()=>[...copy[name].keys()].sort()),
   getAll:()=>req(()=>[...copy[name].keys()].sort().map(k=>copy[name].get(k))),
   put:(value,key)=>req(()=>{if(db.failWrite)throw Error('injected journal failure');copy[name].set(key,value);return key;})});
  schedule();return tx;
 }
}
