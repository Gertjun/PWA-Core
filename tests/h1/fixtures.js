import {createProfileCatalog} from '../../js/core/h1/profile.js';
export const U=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
export const makeDomain=(ref,vault,legacyPrefix)=>({domainRef:U(ref),vaultId:U(vault),legacyPrefix,policyRef:U(90),authorityRef:U(91)});
export function profile({scope=1,id=2,role='default',domains=[makeDomain(10,20,'Personal'),makeDomain(11,21,'shared'),makeDomain(12,22,'third')],required=domains.slice(0,2).map(d=>d.domainRef)}={}){
 return {version:1,appId:'synthetic-app',workspaceId:U(3),profileId:U(id),roleId:role,scopeId:U(scope),required,resetDomains:domains.map(d=>d.domainRef),domains};
}
export function verifiedProfiles(...ps){const catalog=createProfileCatalog(ps);return ps.map(p=>catalog.resolve(p));}
