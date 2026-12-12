import test from 'node:test';
import assert from 'node:assert/strict';
import {createProfileCatalog,physicalVaultName,registryName,sessionLockNames} from '../js/core/h1/profile.js';
import {U,makeDomain,profile,verifiedProfiles} from './h1/fixtures.js';
test('single and multi use exact canonical lock names; third reset-only domain excluded',()=>{
 const single=profile({domains:[makeDomain(10,20,'Personal')]});
 const [s,m]=verifiedProfiles(single,profile({scope:4,id:5}));
 assert.deepEqual(sessionLockNames(s),['pwa-core:h1:group:'+U(1),'pwa-core:Personal:unlocked-session']);
 assert.deepEqual(sessionLockNames(m),['pwa-core:h1:group:'+U(4),'pwa-core:Personal:unlocked-session','pwa-core:shared:unlocked-session']);
 assert.equal(physicalVaultName(U(20)),'pwa-core-h1-v1-vault:'+U(20));
 assert.equal(registryName,'pwa-core-h1-v1-registry');
 assert.throws(()=>sessionLockNames(profile()));
});
test('verified mapping exact, immutable, no caller mutation or scope expansion',()=>{
 const input=profile(),catalog=createProfileCatalog([input]),p=catalog.resolve(input);
 assert(Object.isFrozen(p)&&Object.isFrozen(p.domains)&&Object.isFrozen(p.domains[0])&&Object.isFrozen(p.required));
 input.domains[0].legacyPrefix='other';
 assert.throws(()=>catalog.resolve(input));
 assert.throws(()=>catalog.resolve({...profile(),required:profile().resetDomains}));
 assert.throws(()=>catalog.resolve({...profile(),scopeId:U(99)}));
 assert.equal(p.domains[0].legacyPrefix,'Personal');
});
test('reject malformed shapes and noncanonical domain/required/reset order',()=>{
 const bad=[
  p=>({...p,extra:true}),p=>({...p,version:2}),p=>({...p,appId:'A'}),p=>({...p,appId:'synthetic-app\n'}),
  p=>({...p,scopeId:U(1).toUpperCase().replace('8000','9000')+'x'}),
  p=>({...p,required:[]}),p=>({...p,required:[p.required[0],p.required[0]]}),
  p=>({...p,required:[U(99)]}),p=>({...p,required:[...p.required].reverse()}),
  p=>({...p,resetDomains:[...p.resetDomains].reverse()}),
  p=>({...p,domains:[...p.domains].reverse()}),
  p=>({...p,domains:p.domains.map((d,i)=>i===0?{...d,legacyPrefix:'a:b'}:d)}),
  p=>({...p,domains:p.domains.map((d,i)=>i===0?{...d,authorityRef:null}:d)}),
  p=>({...p,domains:p.domains.map((d,i)=>i===1?{...d,vaultId:p.domains[0].vaultId}:d)}),
  p=>({...p,domains:p.domains.map((d,i)=>i===1?{...d,legacyPrefix:p.domains[0].legacyPrefix}:d)}),
  p=>({...p,required:new Array(2)}),
  p=>Object.defineProperty({...p},'appId',{get(){throw Error('getter executed')},enumerable:true})
 ];
 for(const mutate of bad)assert.throws(()=>createProfileCatalog([mutate(profile())]),/Ongeldig of onbekend/);
});
test('overlapping profiles accept only same physical identity and policy/authority',()=>{
 const a=profile(),b=profile({scope:4,id:5,role:'other',domains:[makeDomain(13,20,'Personal'),makeDomain(14,24,'shared2')]});
 assert.doesNotThrow(()=>createProfileCatalog([a,b]));
 for(const mutate of [d=>({...d,vaultId:U(99)}),d=>({...d,legacyPrefix:'Other'}),d=>({...d,policyRef:U(99)}),d=>({...d,authorityRef:U(99)})]){
  const altered={...b,domains:[mutate(b.domains[0]),b.domains[1]]};
  assert.throws(()=>createProfileCatalog([a,altered]));
 }
 assert.throws(()=>createProfileCatalog([a,a]));
});
