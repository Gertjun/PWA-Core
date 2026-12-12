import {U,makeDomain,profile,verifiedProfiles} from './fixtures.js';
export const D='a'.repeat(64), H='b'.repeat(40);
export const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
export const empty=()=>({'abandon-progress':[],journal:[],'source-intent':[],'unresolved-index':[]});
export function profiles(){
 return verifiedProfiles(profile(),profile({scope:4,id:5,domains:[makeDomain(13,20,'Personal')]}),
  profile({scope:1,id:6,role:'other',domains:[makeDomain(14,24,'independent')]}),
  profile({scope:7,id:8,domains:[makeDomain(15,25,'source')]}),
  profile({scope:9,id:16,domains:[makeDomain(17,26,'other')]}));
}
export function group(p,n=100){
 return tuple('h1-journal',U(n),U(n+1),'group-write',p.scopeId,p.profileId,p.roleId,'prepared',p.required.map((ref,i)=>{
  const b=n+10+i*10;return [ref,U(b),'local','active',U(b+1),U(b+2),U(b+3),U(b+4),null,null,null,D,null,0,null];
 }));
}
export function source(p,n=200,changed=false){
 const d=p.domains.find(x=>x.domainRef===p.required[0]);
 return tuple('h1-source-intent',U(n),U(n+1),U(n+2),p.scopeId,p.profileId,p.roleId,d.domainRef,d.vaultId,U(n+3),U(n+4),U(n+5),U(n+6),H,U(n+7),null,U(n+8),U(n+9),U(n+10),D,changed?U(n+11):null,changed?U(n+12):U(n+9),changed?'c'.repeat(64):D,changed?'changed':'no-change','prepared');
}
export function put(snapshot,store,raw,plan){snapshot[store].push([plan.intentId,raw]);snapshot['unresolved-index'].push(...plan.rows);}
