import test from 'node:test';
import assert from 'node:assert/strict';
import {createGroupWriteInspector} from '../js/core/h1/journal-recovery.js';
import {snapshotDigest} from '../js/core/h1/snapshot-codec.js';
import {U,makeDomain,profile,verifiedProfiles} from './h1/fixtures.js';
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const snap=(i,version)=>({envelope:JSON.stringify({synthetic:i,version}),sync:null,device:null,deviceId:U(80+i)});
async function fixture(n){
 const [p]=verifiedProfiles(profile({domains:[makeDomain(10,20,'Personal'),makeDomain(11,21,'shared')].slice(0,n)}));
 const old=[],candidate=[],rows=[],baselines=[];
 for(let i=0;i<n;i++){
  old.push(snap(i,1));candidate.push(snap(i,2));
  const b=100+i*10,d=p.domains[i];
  rows.push([d.domainRef,U(b),'local','active',U(b+1),U(b+2),U(b+3),U(b+4),null,null,null,await snapshotDigest(candidate[i]),null,0,null]);
  baselines.push([d.domainRef,d.vaultId,U(b+1),U(b+2),await snapshotDigest(old[i])]);
 }
 const current=(phase,k,rev=U(91))=>tuple('h1-journal',U(90),rev,'group-write',p.scopeId,p.profileId,p.roleId,phase,rows.map((d,i)=>[...d.slice(0,13),k[i],k[i]===3?d[7]:null]));
 const observations=f=>JSON.stringify(rows.map((d,i)=>{
  const stage=tuple('h1-stage',U(90),d[0],d[1],d[6],d[4],d[7],d[5],d[11]);
  const receipt=tuple('h1-receipt',U(90),d[0],d[1],'group-write',d[4],d[6],d[5],d[7],null,d[11]);
  return [d[0],p.domains[i].vaultId,f[i]===2?d[7]:d[4],d[5],f[i]===2?candidate[i]:old[i],f[i]>0?stage:null,f[i]>0?candidate[i]:null,f[i]===2?receipt:null];
 }));
 const prepared=current('prepared',Array(n).fill(0));
 return {p,current,observations,inspector:createGroupWriteInspector(p,prepared,JSON.stringify(baselines)),prepared,baseline:JSON.stringify(baselines)};
}
// Independent explicit tables: [phase, recorded k vector, physical vector,
// expected result; expected next phase/k where journal-only].
const P='prepared',C='committing',T='complete',S='requires-verified-storage-step',J='journal-only-proposal',F='requires-finalization';
const one=[
 [P,[0],[0],S],[P,[0],[1],J,P,[1]],[P,[1],[1],J,C,[1]],
 [C,[1],[1],S],[C,[1],[2],J,C,[2]],[C,[2],[2],J,C,[3]],
 [C,[3],[2],J,T,[3]],[T,[3],[2],F]
];
const two=[
 [P,[0,0],[0,0],S],[P,[0,0],[1,0],J,P,[1,0]],
 [P,[1,0],[1,0],S],[P,[1,0],[1,1],J,P,[1,1]],
 [P,[1,1],[1,1],J,C,[1,1]],[C,[1,1],[1,1],S],
 [C,[1,1],[2,1],J,C,[2,1]],[C,[2,1],[2,1],J,C,[3,1]],
 [C,[3,1],[2,1],S],[C,[3,1],[2,2],J,C,[3,2]],
 [C,[3,2],[2,2],J,C,[3,3]],[C,[3,3],[2,2],J,T,[3,3]],
 [T,[3,3],[2,2],F]
];
function vectors(n,values){return n===0?[[]]:vectors(n-1,values).flatMap(a=>values.map(v=>[...a,v]));}
for(const [n,table] of [[1,one],[2,two]]){
 test('complete recorded/physical state matrix, '+n+' domain(s)',async()=>{
  const f=await fixture(n);
  const known=new Map(table.map(x=>[JSON.stringify(x.slice(0,3)),x]));
  let accepted=0,denied=0;
  for(const phase of [P,C,T])for(const k of vectors(n,[0,1,2,3]))for(const facts of vectors(n,[0,1,2])){
   const raw=f.current(phase,k),obs=f.observations(facts),expected=known.get(JSON.stringify([phase,k,facts]));
   if(!expected){await assert.rejects(f.inspector.inspect(raw,obs,U(92)),/geblokkeerd/);denied++;continue;}
   const result=await f.inspector.inspect(raw,obs,U(92));assert.equal(result.status,expected[3]);assert.equal(result.expectedJournal,raw);
   if(expected[3]===J)assert.equal(result.nextJournal,f.current(expected[4],expected[5],U(92)));
   else assert(!Object.hasOwn(result,'nextJournal'));
   accepted++;
  }
  assert.equal(accepted,table.length);assert.equal(denied,3*4**n*3**n-table.length);
 });
}
test('missing, foreign or mismatched stage, receipt, revision and snapshot never produce journal proposal',async()=>{
 const f=await fixture(2),raw=f.current(C,[1,1]),obs=f.observations([2,1]);
 const changes=[
  a=>a[0][7]=null,a=>a[0][5]=null,a=>a[0][6]=null,a=>a[0][4].envelope+='x',
  a=>a[0][6].envelope+='x',a=>a[0][2]=U(999),a=>a[0][3]=U(999),
  a=>a[0][1]=a[1][1],a=>a.reverse(),a=>a.pop(),
  a=>a[0][7]=a[0][7].replace(U(100),U(999)),
  a=>a[0][5]=a[0][5].replace(U(103),U(999)),
  a=>a[1][7]=a[0][7]
 ];
 for(const mutate of changes){
  const a=JSON.parse(obs);mutate(a);
  await assert.rejects(f.inspector.inspect(raw,JSON.stringify(a),U(92)),/geblokkeerd/);
 }
});
test('original plan, exact baseline and new revision are required',async()=>{
 const f=await fixture(1),raw=f.current(P,[0]),obs=f.observations([1]);
 const a=JSON.parse(raw);a[10][0][7]=U(999);
 await assert.rejects(f.inspector.inspect(JSON.stringify(a),obs,U(92)),/geblokkeerd/);
 await assert.rejects(f.inspector.inspect(raw,obs,U(91)),/geblokkeerd/);
 await assert.rejects(f.inspector.inspect(' '+raw,obs,U(92)),/geblokkeerd/);
 const b=JSON.parse(f.baseline);b[0][1]=U(999);
 assert.throws(()=>createGroupWriteInspector(f.p,f.prepared,JSON.stringify(b)),/geblokkeerd/);
 assert.throws(()=>createGroupWriteInspector(f.p,f.current(P,[1]),f.baseline),/geblokkeerd/);
});
