import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalTransitionGuard} from '../js/core/h1/transition-guard.js';
import {physicalVaultName} from '../js/core/h1/profile.js';
import {U,profile,verifiedProfiles,makeDomain} from './h1/fixtures.js';
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
function metadata(p){
 const transition=tuple('h1-transition',p.scopeId,p.profileId,p.roleId,U(60),U(61),'active',
  p.domains.map(d=>[d.domainRef,d.vaultId,d.legacyPrefix,physicalVaultName(d.vaultId)]),null,null);
 const authorities=[...new Set(p.domains.map(d=>d.authorityRef))].map(ref=>{
  const ds=p.domains.filter(d=>d.authorityRef===ref);
  return tuple('h1-authority',ref,p.scopeId,U(62),U(63),'local',null,null,ds.map(d=>[d.domainRef,d.vaultId,null]),ds[0].policyRef,null,'active');
 });
 return {transition,authorities};
}
function alter(raw,mutate){const a=JSON.parse(raw);mutate(a);return JSON.stringify(a);}
test('verified matching local metadata only permits next authentication gate',()=>{
 const [single,multi]=verifiedProfiles(profile({domains:[makeDomain(10,20,'Personal')]}),profile({scope:4,id:5}));
 for(const p of [single,multi]){
  const m=metadata(p),guard=createLocalTransitionGuard(p,m);
  const out=guard.inspect(m.transition,m.authorities);
  assert.deepEqual(out,{status:'requires-local-auth'});assert(Object.isFrozen(out));
 }
});
test('unknown, missing, stale, prepared or retired transition never permits fallback',()=>{
 const [p]=verifiedProfiles(profile()),m=metadata(p),g=createLocalTransitionGuard(p,m);
 assert.throws(()=>createLocalTransitionGuard(p,{}));
 assert.throws(()=>createLocalTransitionGuard(profile(),m));
 for(const raw of [null,undefined,'', ' '+m.transition,alter(m.transition,a=>a[6]=U(99)),alter(m.transition,a=>a[7]=U(99)),...['legacy-authorized','prepared','retired'].map(state=>alter(m.transition,a=>a[8]=state))]){
  assert.throws(()=>g.inspect(raw,m.authorities),/geweigerd/);
 }
});
test('exact canonical domain set, physical namespace, role and local-only mode',()=>{
 const [p]=verifiedProfiles(profile()),m=metadata(p),g=createLocalTransitionGuard(p,m);
 for(const mutate of [a=>a[5]='other',a=>a[9].reverse(),a=>a[9].pop(),a=>a[9][0][3]='pwa-core-vault:Personal',a=>a[9][0][2]='personal',a=>a[10]=U(91),a=>a[11]='a'.repeat(40)]){
  assert.throws(()=>g.inspect(alter(m.transition,mutate),m.authorities),/geweigerd/);
 }
 for(const mutate of [a=>a[3]=U(88),a=>a[4]=U(88),a=>a[5]=U(88),a=>a[6]=U(88),a=>a[7]='github',a=>a[8]='42',a=>a[9]='refs/heads/main',a=>a[10].reverse(),a=>a[10][0][2]=U(99),a=>a[11]=U(99),a=>a[12]='a'.repeat(40),a=>a[13]='retired']){
  assert.throws(()=>g.inspect(m.transition,[alter(m.authorities[0],mutate)]),/geweigerd/);
 }
 assert.throws(()=>g.inspect(m.transition,[]));assert.throws(()=>g.inspect(m.transition,[...m.authorities,...m.authorities]));
});
test('anchor bytes are privately captured; caller cannot change expected authority',()=>{
 const [p]=verifiedProfiles(profile()),m=metadata(p),g=createLocalTransitionGuard(p,m);
 const original=m.authorities[0];m.authorities[0]=alter(original,a=>a[6]=U(100));
 assert.throws(()=>g.inspect(m.transition,m.authorities));
 assert.deepEqual(g.inspect(m.transition,[original]),{status:'requires-local-auth'});
});
