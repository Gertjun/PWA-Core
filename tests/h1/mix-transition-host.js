// Independent Node test controller, not an actual transaction observer.
// Only the test harness owns this interface; no released writer uses it.
import {createMixEvidenceHost} from './mix-evidence-host.js';
import {mixHash} from '../../js/core/h1/mix-evidence-prefix.js';
import {verifyMixTransitionEvidence} from '../../js/core/h1/mix-transition-evidence.js';
const raw=JSON.stringify,clone=x=>JSON.parse(raw(x));
const fail=()=>{throw new Error('H1 MIX-testhost weigert overgang.');};
export async function createMixTransitionHost(inputs,{interleaved=false,groupStage=false,groupStageAck=false,groupPromote=false,groupComplete=false,groupCleanup=false}={}){
 const allocation=await createMixEvidenceHost(inputs),owners=new WeakMap();
 let prefix=null,original=null,busy=false;
 const capture=()=>original??raw(allocation.snapshot());
 async function record(owner,attempt,kind,payload,values,stageFrom,explicitStep){
   const o=owners.get(owner);if(!o||busy)fail();busy=true;
   try{
    const before=capture(),p=prefix??before,c=JSON.parse(before),events=c.events.map(JSON.parse);
    const a=stageFrom?events.find(e=>e[6]==='allocate'&&e[12]===stageFrom):(events.find(e=>e[12]===attempt&&e[6]==='prepare')??events.find(e=>e[12]===attempt&&e[6]==='allocate'));
    if(!a||a[8]!==o.sessionId)fail();
    const step=explicitStep??(stageFrom?'stage':a[6]==='prepare'?a[11]:'admission');
    const body=clone(payload);
    if(kind==='prepare'&&body[body.length===12?10:16]!==o.epoch||kind==='approve'&&body[1]!==o.epoch)fail();
    const bytes=values.map(v=>raw(v)),objects=new Map(c.objects);
    for(const s of bytes){
     if(typeof s!=='string')fail();const h=await mixHash(s);
     if(objects.has(h)&&objects.get(h)!==s)fail();objects.set(h,s);
    }
    const e=raw(['pwa-core','h1-mix-fixture-event',1,c.frontier[0],c.events.length,c.frontier[2],kind,...a.slice(7,11),step,attempt,body]);
    c.events.push(e);c.frontier=[c.frontier[0],c.events.length-1,await mixHash(e),c.events.length];
    c.objects=[...objects].sort(([x],[y])=>x<y?-1:x>y?1:0);
    const next=raw(c),checked=await verifyMixTransitionEvidence(next,next,p,{interleaved,groupStage,groupStageAck,groupPromote,groupComplete,groupCleanup});
    prefix=p;original=next;return checked;
   }finally{busy=false;}
 }
 return Object.freeze({
  bindOwner(profile,sessionId,epoch=1){
   if(prefix||busy||!Number.isSafeInteger(epoch)||epoch<=0)fail();
   const owner=allocation.bindOwner(profile,sessionId);
   owners.set(owner,{sessionId,epoch,scope:[profile.scopeId,profile.profileId,profile.roleId],vaults:profile.required.map(ref=>profile.domains.find(d=>d.domainRef===ref).vaultId)});return owner;
  },
  async reserve(owner,intentId,allocations,step='plan'){
   const o=owners.get(owner);if(!o||busy||prefix&&!interleaved)fail();busy=true;
   try{
    if(!prefix){await allocation.reserve(owner,intentId,allocations,step);return JSON.parse(allocation.snapshot().events.at(-1))[12];}
    const c=JSON.parse(original),attempt=globalThis.crypto.randomUUID(),seq=c.events.length;
    const event=raw(['pwa-core','h1-mix-fixture-event',1,c.frontier[0],seq,c.frontier[2],'allocate',o.scope,o.sessionId,intentId,o.vaults,step,attempt,[clone(allocations),c.frontier]]);
    c.events.push(event);c.frontier=[c.frontier[0],seq,await mixHash(event),seq+1];
    const next=raw(c);await verifyMixTransitionEvidence(next,next,prefix,{interleaved,groupStage,groupStageAck,groupPromote,groupComplete,groupCleanup});original=next;return attempt;
   }finally{busy=false;}
  },
  snapshot:capture,
  prefix:()=>prefix??capture(),
  async verify(supplied){return verifyMixTransitionEvidence(supplied,capture(),prefix??capture(),{interleaved,groupStage,groupStageAck,groupPromote,groupComplete,groupCleanup});},
  async append(owner,attempt,kind,payload,values=[]){return record(owner,attempt,kind,payload,values,null);},
  async startStage(owner,admissionAttempt,payload,values=[]){
   if(!groupStage||!owners.has(owner)||busy)fail();
   const attempt=globalThis.crypto.randomUUID();
   if(payload[17]!==admissionAttempt)fail();
   await record(owner,attempt,'prepare',payload,values,admissionAttempt);return attempt;
  },
  async startStageAck(owner,attempt,payload,values=[]){
   if(!groupStage||!groupStageAck||!owners.has(owner)||busy)fail();
   return record(owner,attempt,'prepare',payload,values,null,'stage-ack');
  },
  async startCommitStep(owner,attempt,step,payload,values=[]){
   if(!groupPromote||!['enter-committing','commit-ack','domain-ack','complete'].includes(step)||!owners.has(owner)||busy)fail();
   return record(owner,attempt,'prepare',payload,values,null,step);
  },
  async startCleanup(owner,attempt,step,payload,values=[]){
   if(!groupCleanup||!owners.has(owner)||busy)fail();
   const remove=step==='remove-artifact';
   if(remove)attempt=globalThis.crypto.randomUUID();
   await record(owner,attempt,'prepare',payload,values,remove?payload[11]:null,step);
   return attempt;
  },
  async startPromote(owner,admissionAttempt,payload,values=[]){
   if(!groupPromote||!owners.has(owner)||busy||payload[17]!==admissionAttempt)fail();
   const attempt=globalThis.crypto.randomUUID();await record(owner,attempt,'prepare',payload,values,admissionAttempt,'promote');return attempt;
  }
 });
}
