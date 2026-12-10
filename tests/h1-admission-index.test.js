import test from 'node:test';
import assert from 'node:assert/strict';
import {createAdmissionValidator} from '../js/core/h1/admission-index.js';
import {profiles,empty,group,source,put} from './h1/admission-fixtures.js';
const rejects=fn=>assert.throws(fn,/geweigerd/);
test('unique physical index and scope across group and source intents',()=>{
 const p=profiles(),v=createAdmissionValidator(p),s=empty(),raw=group(p[0]);
 const plan=v.check(s,'journal',raw,p[0]);assert.equal(plan.rows.length,2);put(s,'journal',raw,plan);
 rejects(()=>v.check(s,'journal',group(p[1],300),p[1]));
 rejects(()=>v.check(s,'source-intent',source(p[1]),p[1]));
 rejects(()=>v.check(s,'journal',group(p[2],400),p[2]));
 const src=source(p[3]),sp=v.check(s,'source-intent',src,p[3]);put(s,'source-intent',src,sp);
 rejects(()=>v.check(s,'journal',group(p[3],500),p[3]));
 assert.equal(v.check(s,'journal',group(p[4],600),p[4]).rows.length,1);
});
test('bidirectional scan rejects missing, extra, wrong and duplicate index and intent keys',()=>{
 const p=profiles(),v=createAdmissionValidator(p),s=empty(),raw=group(p[0]);put(s,'journal',raw,v.check(s,'journal',raw,p[0]));
 for(const change of [x=>x['unresolved-index'].pop(),x=>x['unresolved-index'].push(['foreign','foreign']),x=>x['unresolved-index'][0]=[x['unresolved-index'][0][0],'wrong'],x=>x['unresolved-index'].push(x['unresolved-index'][0]),x=>x.journal[0][0]='wrong',x=>x.journal.push(x.journal[0]),x=>x['abandon-progress'].push(['unknown','unknown'])]){
  const bad=structuredClone(s);change(bad);rejects(()=>v.check(bad,'journal',group(p[4],600),p[4]));
 }
});
test('canonical group and source shape, exact owner and unchanged no-change revision',()=>{
 const p=profiles(),v=createAdmissionValidator(p),s=empty(),raw=group(p[0]);
 rejects(()=>v.check(s,'journal',raw,p[1]));rejects(()=>v.check(s,'journal',' '+raw,p[0]));
 for(const mutate of [a=>a[5]='reset',a=>a[9]='committing',a=>a[10].reverse(),a=>a[10][0][13]=1,a=>a[10][0][7]=a[10][0][4],a=>a[10].pop()]){
  const a=JSON.parse(raw);mutate(a);rejects(()=>v.check(s,'journal',JSON.stringify(a),p[0]));
 }
 assert.equal(v.check(s,'source-intent',source(p[3],200,true),p[3]).rows.length,1);
 assert.equal(v.check(s,'source-intent',source(p[3]),p[3]).rows.length,1);
 for(const mutate of [a=>a[22]=a[19],a=>a[23]=a[4],a=>a[24]='d'.repeat(64),a=>a[26]='committing',a=>a[10]=p[0].domains[0].vaultId]){
  const a=JSON.parse(source(p[3]));mutate(a);rejects(()=>v.check(s,'source-intent',JSON.stringify(a),p[3]));
 }
});
