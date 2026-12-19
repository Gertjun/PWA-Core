import test from 'node:test';
import assert from 'node:assert/strict';
import {U} from './h1/fixtures.js';
import {terminal,hash} from './h1/mix-group-fixture.js';
import {mixHash} from '../js/core/h1/mix-evidence-prefix.js';
import {verifyMixTransitionEvidence} from '../js/core/h1/mix-transition-evidence.js';
const raw=JSON.stringify,tuple=(tag,...fields)=>raw(['pwa-core',tag,1,...fields]);

async function scenario(two=true){
 const {f,state}=await terminal(two),{h,A}=f,id=A.intent;
 const read=hsh=>JSON.parse(new Map(JSON.parse(h.snapshot()).objects).get(hsh));
 const terminalRaw=read(state.current),j=JSON.parse(terminalRaw),scope=j.slice(6,9);
 let reg=read(state.registry),physical=state.physical,serial=3000;
 async function plan(step,n=null){
  const next=structuredClone(reg),after=structuredClone(physical),delta=[],alloc=[],values=[];
  const old=reg['completion-progress'][0]?.[1]??null;
  const i=Math.floor(n/2),kind=n%2?'receipt':'stage',artifact=n===null?null:[i,kind];
  const add=(name,key,value)=>{next[name].push([key,value]);delta.push([name,key,null,value]);};
  let progress=old,db='registry';
  if(step==='finalize'){
   const rows=[],artifacts=[],sr=U(serial++);
   alloc.push([sr,'scope-anchor-revision',[null,0]]);
   for(const [k,d] of j[10].entries()){
    const [v,digest]=physical[k],inv=read(digest),vr=U(serial++);
    alloc.push([vr,'vault-anchor-revision',[k,0]]);
    const stage=await mixHash(tuple('h1-stage',id,d[0],d[1],d[6],d[4],d[7],d[5],d[11]));
    const receipt=await mixHash(inv.receipt[0][1]);
    rows.push([d[0],v,d[1],d[4],d[7],null,d[11],stage,receipt,null,null,null,vr]);
    artifacts.push([v,d[1],[['stage',d[1],stage,'retained'],['receipt',d[1],receipt,'retained']]]);
   }
   const w=tuple('h1-completion-witness',...scope,id,'group-write',j[4],await mixHash(terminalRaw),null,sr,rows);
   const digest=await mixHash(w),r=U(serial++);
   alloc.push([r,'completion-progress-revision',[null,0]]);
   add('completion-witness',id,w);add('scope-anchor',scope,tuple('h1-scope-anchor',...scope,sr,id,digest));
   for(const d of rows)add('vault-anchor',d[1],tuple('h1-vault-anchor',d[1],d[12],id,digest));
   progress=tuple('h1-completion-progress',id,r,digest,'finalized',artifacts);
   add('completion-progress',id,progress);
  }else if(step==='remove-artifact'){
   const [v,digest]=physical[i],inv=read(digest),store=n%2?'receipt':'staged-candidate';
   delta.push([store,...inv[store][0],null]);inv[store]=[];
   after[i][1]=await hash(inv);values.push(inv);db='pwa-core-h1-v1-vault:'+v;
  }else{
   const g=JSON.parse(old),retire=step==='retire',ack=step==='acknowledge-deletion';
   g[4]=U(serial++);g[6]=retire?'retired':'retiring';
   alloc.push([g[4],'completion-progress-revision',[null,retire?4*physical.length+1:2*n+(ack?2:1)]]);
   if(!retire)g[7][i][2][n%2][3]=ack?'deleted':'delete-intent';
   progress=raw(g);next['completion-progress'][0][1]=progress;
   delta.push(['completion-progress',id,old,progress]);
   if(retire){
    delta.push(['journal',id,terminalRaw,null],...A.index.map(([k,v])=>['unresolved-index',k,v,null]));
    next.journal=next.journal.filter(r=>r[0]!==id);
    next['unresolved-index']=next['unresolved-index'].filter(r=>!A.index.some(x=>x[0]===r[0]));
   }
  }
  const attempt=alloc.length?await h.reserve(A.owner,id,alloc):null;
  if(db==='registry')values.push(next);
  const payload=[artifact,state.a.jh,state.current,await hash(reg),physical,old,progress,delta,
   [...A.refs,...alloc.map(r=>r[0])],db==='registry'?await hash(next):after,A.epoch,A.attempt];
  return {attempt,step,payload,values,next,after,db,delta};
 }
 const start=q=>h.startCleanup(A.owner,q.attempt,q.step,q.payload,q.values);
 async function execute(q,outcome='complete'){
  const attempt=await start(q),last=()=>JSON.parse(h.snapshot()).frontier[2];
  const append=(kind,payload)=>h.append(A.owner,attempt,kind,payload);
  await append('approve',[last(),A.epoch,'allow']);await append('dispatch',[last(),q.db,q.delta,true]);
  if(outcome==='complete'){reg=q.next;physical=q.after;}
  return append('observe',outcome==='unknown'?[last(),outcome,null,null,null]:
   [last(),outcome,await hash(reg),physical,reg.journal.some(r=>r[0]===id)?state.current:null]);
 }
 return {h,plan,start,execute,run:async(...args)=>execute(await plan(...args)),read,reg:()=>reg,physical:()=>physical,B:f.B};
}
test('MIX original two-vault finalize, guarded deletion and retirement preserve disjoint B',async()=>{
 const x=await scenario();await x.run('finalize');const witness=x.reg()['completion-witness'];
 for(let i=0;i<4;i++){
  await x.run('record-delete-intent',i);const prior=await hash(x.reg());
  assert.equal((await x.run('remove-artifact',i)).registryDigest,prior);
  await x.run('acknowledge-deletion',i);assert.equal(x.reg()['unresolved-index'].length,3);
 }
 const result=await x.run('retire'),reg=x.reg();
 assert.equal(result.registryDigest,await hash(reg));assert.deepEqual(reg.journal,[[x.B.intent,x.B.journal]]);
 assert.deepEqual(reg['unresolved-index'],x.B.index);assert.deepEqual(reg['completion-witness'],witness);
 assert.equal(JSON.parse(reg['completion-progress'][0][1])[6],'retired');
 for(const [,d] of x.physical()){
  const inv=x.read(d);assert.deepEqual(inv.receipt,[]);assert.deepEqual(inv['staged-candidate'],[]);
  assert.equal(inv['vault-record'].length,1);
 }
 const bytes=x.h.snapshot();
 await assert.rejects(verifyMixTransitionEvidence(bytes,bytes,x.h.prefix(),{interleaved:true,groupStage:true,groupStageAck:true,groupPromote:true,groupComplete:true}));
});
test('MIX rejects changed witness, skipped intent, early release and removal of wrong artifact',async()=>{
 const x=await scenario(false),q=await x.plan('finalize');
 q.next['completion-witness'][0][1]=q.delta[0][3]=q.delta[0][3].replace('group-write','source-import');
 q.payload[9]=await hash(q.next);await assert.rejects(x.start(q));
 await x.run('finalize');await assert.rejects(x.run('remove-artifact',0));await assert.rejects(x.run('retire'));
 await x.run('record-delete-intent',0);await assert.rejects(x.run('remove-artifact',1));
 await assert.rejects(x.run('acknowledge-deletion',0));
});
for(const outcome of ['abort','unknown'])test('MIX blocked after physical removal '+outcome,async()=>{
 const x=await scenario(false);await x.run('finalize');await x.run('record-delete-intent',0);
 const q=await x.plan('remove-artifact',0),r=await x.execute(q,outcome);
 assert.equal(Boolean(r.outstanding),outcome==='unknown');
 await assert.rejects(x.start(q));await assert.rejects(x.run('acknowledge-deletion',0));
});
test('MIX single vault retirement abort keeps exact index, progress and terminal journal',async()=>{
 const x=await scenario(false);await x.run('finalize');
 for(const i of [0,1]){
  await x.run('record-delete-intent',i);await x.run('remove-artifact',i);await x.run('acknowledge-deletion',i);
 }
 const before=await hash(x.reg()),q=await x.plan('retire');
 const result=await x.execute(q,'abort');
 assert.equal(result.registryDigest,before);assert.equal(x.reg()['unresolved-index'].length,2);
 assert.equal(JSON.parse(x.reg()['completion-progress'][0][1])[6],'retiring');
 await assert.rejects(x.run('retire'));
});
