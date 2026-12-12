// Independent Node test controller, not an actual transaction observer.
// Only the test harness owns this interface; no released writer uses it.
import {createMixEvidenceHost} from './mix-evidence-host.js';
import {mixHash} from '../../js/core/h1/mix-evidence-prefix.js';
import {verifyMixTransitionEvidence} from '../../js/core/h1/mix-transition-evidence.js';
const raw=JSON.stringify,clone=x=>JSON.parse(raw(x));
const fail=()=>{throw new Error('H1 MIX-testhost weigert overgang.');};
export async function createMixTransitionHost(inputs){
 const allocation=await createMixEvidenceHost(inputs),owners=new WeakMap();
 let prefix=null,original=null,busy=false;
 const capture=()=>original??raw(allocation.snapshot());
 return Object.freeze({
  bindOwner(profile,sessionId,epoch=1){
   if(prefix||busy||!Number.isSafeInteger(epoch)||epoch<=0)fail();
   const owner=allocation.bindOwner(profile,sessionId);
   owners.set(owner,{sessionId,epoch});return owner;
  },
  async reserve(owner,intentId,allocations){
   if(prefix||busy||!owners.has(owner))fail();busy=true;
   try{await allocation.reserve(owner,intentId,allocations);
    return JSON.parse(allocation.snapshot().events.at(-1))[12];
   }finally{busy=false;}
  },
  snapshot:capture,
  prefix:()=>prefix??capture(),
  async verify(supplied){return verifyMixTransitionEvidence(supplied,capture(),prefix??capture());},
  async append(owner,attempt,kind,payload,values=[]){
   const o=owners.get(owner);
   if(!o||busy)fail();busy=true;
   try{
    const before=capture(),p=prefix??before,c=JSON.parse(before);
    const a=JSON.parse(p).events.map(JSON.parse).find(e=>e[6]==='allocate'&&e[12]===attempt);
    if(!a||a[8]!==o.sessionId)fail();
    const body=clone(payload);
    if(kind==='prepare'&&body[16]!==o.epoch||kind==='approve'&&body[1]!==o.epoch)fail();
    // Capture inputs as canonical immutable bytes before asynchronous hashing.
    const bytes=values.map(v=>raw(v)),objects=new Map(c.objects);
    for(const s of bytes){
     if(typeof s!=='string')fail();const h=await mixHash(s);
     if(objects.has(h)&&objects.get(h)!==s)fail();objects.set(h,s);
    }
    const e=raw(['pwa-core','h1-mix-fixture-event',1,c.frontier[0],c.events.length,c.frontier[2],kind,...a.slice(7,11),'admission',attempt,body]);
    c.events.push(e);c.frontier=[c.frontier[0],c.events.length-1,await mixHash(e),c.events.length];
    c.objects=[...objects].sort(([x],[y])=>x<y?-1:x>y?1:0);
    const next=raw(c),checked=await verifyMixTransitionEvidence(next,next,p);
    prefix=p;original=next;return checked;
   }finally{busy=false;}
  }
 });
}
