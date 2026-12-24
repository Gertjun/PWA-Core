// Independent Node fixture controller only. No writer has access to the
// retained originals or owner binding functions in the future browser host.
// This prefix fixture does not yet attest real Web Locks or IDB events.
import {mixHash,verifyMixAllocationPrefix} from '../../js/core/h1/mix-evidence-prefix.js';
const raw=JSON.stringify,clone=x=>JSON.parse(raw(x));
const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const fail=()=>{throw new Error('H1 MIX-fixturehost weigert allocatie.');};
export async function createMixEvidenceHost({runId,profiles,registry,vaults,staticIds=[]}){
 const ps=clone(profiles),reg=raw(registry),objects=new Map(),owners=new WeakMap(),sessionIds=new Set();
 const put=async s=>{const h=await mixHash(s);if(objects.has(h)&&objects.get(h)!==s)fail();objects.set(h,s);return h;};
 const registryHash=await put(reg),vaultRows=[];
 for(const [v,inventory] of [...vaults].sort(([x],[y])=>x<y?-1:x>y?1:0))vaultRows.push([v,await put(raw(inventory))]);
 const genesis=raw(['pwa-core','h1-mix-fixture-event',1,runId,0,null,'genesis',null,null,null,vaultRows.map(r=>r[0]),null,null,
  [ps,'verified-genesis',registryHash,vaultRows,[...staticIds].sort()]]);
 let original={frontier:[runId,0,await mixHash(genesis),1],events:[genesis],objects:[...objects].sort(([x],[y])=>x<y?-1:x>y?1:0)},busy=false,released=false;
 await verifyMixAllocationPrefix(clone(original),original);
 return Object.freeze({
  // Only test controller binds sessions; opaque identity not a serialized
  // caller claim. Actual page/frame/epoch/lock binding remains later work.
  bindOwner(profile,sessionId){
   const p=ps.find(x=>raw(x)===raw(profile));if(!p||sessionIds.has(sessionId))fail();
   sessionIds.add(sessionId);const owner=Object.freeze({});
   owners.set(owner,{sessionId,scope:[p.scopeId,p.profileId,p.roleId],vaults:p.required.map(ref=>p.domains.find(d=>d.domainRef===ref).vaultId)});
   return owner;
  },
  snapshot:()=>clone(original),
  // The transition host becomes the only keeper. It receives the very same
  // genesis and profiles, without a second copy in this closure.
  handover(){
   if(busy||released||original.events.length!==1)fail();
   released=true;
   return {genesis:freeze(original),profiles:freeze(ps)};
  },
  async verify(supplied){return verifyMixAllocationPrefix(supplied,original);},
  async reserve(owner,intentId,allocations,step='plan'){
   const o=owners.get(owner);if(!o||busy||released)fail();busy=true;
   try{
    const previous=original.frontier,seq=original.events.length,attemptId=globalThis.crypto.randomUUID();
    const event=raw(['pwa-core','h1-mix-fixture-event',1,runId,seq,previous[2],'allocate',o.scope,o.sessionId,intentId,o.vaults,step,attemptId,[clone(allocations),previous]]);
    const next={frontier:[runId,seq,await mixHash(event),seq+1],events:[...original.events,event],objects:original.objects};
    // Reject malformed allocation batches atomically. A valid reserved ID
    // remains excluded even when no later plan/approval/dispatch occurs.
    const checked=await verifyMixAllocationPrefix(next,next);
    original=next;return checked;
   }finally{busy=false;}
  }
 });
}
