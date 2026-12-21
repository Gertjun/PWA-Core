import {bindReader,readAuthority,readIds,verifyRead} from '../browser-h1/mix-read.mjs';
import {createMixEvidenceHost} from './mix-evidence-host.js';
import {mixHash,MIX_PREFIX_BOUNDS,verifyMixAllocationPrefix} from '../../js/core/h1/mix-evidence-prefix.js';
import {verifyMixTransitionEvidence} from '../../js/core/h1/mix-transition-evidence.js';
const raw=JSON.stringify,clone=x=>JSON.parse(raw(x));
const fail=()=>{throw new Error('H1 MIX-testhost weigert overgang.');};
export async function createMixTransitionHost(inputs,{interleaved=false,groupStage=false,groupStageAck=false,groupPromote=false,groupComplete=false,groupCleanup=false,mixedHistory=false}={}){
 const {readSourcePreview,readSourceMarker,readRecoveryCopy,verifyRecoveryCopy,readPublication,capacityAdmission,capacityGroup=false}=inputs;
 const allocation=await createMixEvidenceHost(inputs),owners=new WeakMap();
 const profiles=clone(inputs.profiles),{acquire,foreign,transient,ticketState,route}=inputs.environment??{};
 if(acquire&&!['proof','regression'].includes(route))fail();
 const meter=route==='proof'?nativeMeter(inputs.environment,()=>capture(),()=>privateState()):null;
 let investigation,retained,successor,readProof=null,recheck=null,contradiction=null;
 const deny=reason=>{throw Error('MIX recovery: '+reason);};
 const generation=s=>s.handle.evaluate(api=>api.generation());
 const scanPage=s=>s.handle.evaluate(api=>api.scan());
 async function investigate(before,nextOwner){
  meter?.charge('investigate',before,before);
  if(busy||investigation||!mixedHistory||!acquire||before!==capture()||!prefix)fail();
  const c=JSON.parse(before),d=JSON.parse(c.events.at(-1)),o=owners.get(nextOwner);
  if(d[6]!=='dispatch'||!['stage','promote','admission','stage-ack','enter-committing','commit-ack',
   'domain-ack','complete','source-ack','remove-artifact','abandon-register','abandon-delete-intent',
   'abandon-remove-stage','abandon-ack','abandon-retire','finalize','record-delete-intent','acknowledge-deletion','retire'].includes(d[11])||!o||raw(o.scope)!==raw(d[7])||
   raw(o.vaults)!==raw(d[10])||c.events.some(x=>JSON.parse(x)[8]===o.sessionId))fail();
  busy=true;
  try{
   const proof=await verifyMixTransitionEvidence(before,before,prefix,{interleaved,groupStage,groupStageAck,
    groupPromote,groupComplete,groupCleanup,mixedHistory});
   if(proof.outstanding!==d[12])fail();
   const identity=[o.sessionId,o.epoch,c.frontier[2],...readIds(c,proof)];
   const index=profiles.findIndex(p=>raw([p.scopeId,p.profileId,p.roleId])===raw(o.scope));
   const reader=await acquire(index,null,true,clone(identity));
   const binding=await bindReader(reader,profiles,index,identity);
   const live=Object.freeze({...reader});
   investigation={index,before,nextOwner,reader,live,binding,identity,d,physical:proof.physicalDigests};
   return {reader,identity:clone(identity)};
  }finally{busy=false;}
 }
 function authorize(description){
  const q=investigation;
  if(!q||q.authority||capture()!==q.before)fail();
  const subject=clone(description),{binding,d,live}=q;
  if(subject.session!==q.identity[3]||subject.read!==q.identity[4])fail();
  if(raw([subject.scope,subject.intent,subject.vs,subject.attempt,subject.link,subject.frontier,
   subject.profile,subject.locks])!==raw([d[7],d[9],d[10],d[12],q.identity[2],
   JSON.parse(q.before).frontier,binding.profile,binding.locks]))fail();
  // Check both hypotheses against the retained prepare before issuing permission.
  const c=JSON.parse(q.before),objects=new Map(c.objects);
  const proposal=c.events.map(JSON.parse).find(e=>e[6]==='prepare'&&e[12]===d[12])[13];
  const local=['stage','promote','remove-artifact','abandon-remove-stage'].includes(d[11]),after=proposal[proposal.length===12?9:15];
  q.source=proposal.length===19;
  const image=(rows,registry)=>raw({...Object.fromEntries([...rows].reverse().map(([v,h])=>
   ['pwa-core-h1-v1-vault:'+v,JSON.parse(objects.get(h))])),registry:JSON.parse(objects.get(registry))});
  if(subject.prior!==image(proposal[4],proposal[3])||
   subject.successor!==(local?image(after,proposal[3]):image(proposal[4],after)))fail();
  const expectedOther=q.physical.filter(([v])=>!d[10].includes(v)).map(([v,h])=>[v,JSON.parse(objects.get(h))]);
  if(subject.foreign!==raw(expectedOther))fail();
  const authority=readAuthority(binding,subject,()=>{
   if(capture()!==q.before)fail();
   return raw(subject);
  },ticketState);
  q.authority=authority;q.subject=subject;
  meter?.charge('authority',q.before,q.before);
  return Object.freeze({...authority,
   async settle(candidate,ticket,withhold){
    await authority.consume(candidate,ticket);
    const lease=await generation(live);
    if(!lease)fail();
    let scan=null;
    if(!withhold){
     const captureScan=async()=>raw([await scanPage(live),await foreign(q.index,true)]);
     scan=await captureScan();
     if(await captureScan()!==scan)fail();
    }
    await authority.finish(candidate,ticket);
    authority.verify(ticket,subject);
    if(await generation(live)!==lease)deny('stale gate');
    q.scan=scan;q.ticket=ticket;q.lease=lease;
    meter?.charge('settle',q.before,q.before);
    return scan;
   }
  });
 }
 function evidence(attestation=null){
  const {identity,scan,events}=retained;
  return raw([identity[2],events,identity[0],identity[1],scan,attestation]);
 }
 async function acquireSuccessor(owner){
  if(!retained||retained.nextOwner!==owner||!retained.live.page.isClosed()||
   retained.result==='blocked'||successor||busy)fail();
  busy=true;
  try{
   const {identity}=retained;
   const credential=[...identity,crypto.randomUUID()];
   const s=await acquire(retained.index,null,false,clone(credential));
   if(s.page===retained.live.page)fail();
   const binding=await bindReader(s,profiles,retained.index,credential);
   successor={s,binding,live:Object.freeze({...s})};
   [s.session,s.epoch]=identity;
   return s;
  }finally{busy=false;}
 }
 async function checkAck(owner,gate,inventory=true){
  if(!successor||retained.source||owner!==retained.nextOwner||retained.result!=='successor'||
   !['stage','promote'].includes(retained.d[11]))deny('owner');
  const {s,binding,live}=successor,{identity,subject,scan}=retained;
  if(s.session!==identity[0]||s.epoch!==identity[1])deny('identity');
  await binding.check(s,gate);
  if(inventory){
   const image=await scanPage(live),other=await foreign(retained.index);
   if(raw([image,other])!==scan||raw(await scanPage(live))!==raw(image))deny('inventory');
   await binding.check(s,gate);
  }
  readProof=evidence([s.session,s.epoch,identity[2],subject.session,subject.scope,subject.vs]);
 }
 let prefix=null,original=null,busy=false,capacityBook=null;
 const genesis=allocation.snapshot(),sessions=[],reserved=new Set([genesis.frontier[0]]);
 if(mixedHistory){
  const proof=await verifyMixAllocationPrefix(genesis,genesis);
  for(const id of proof.excludedIds){
   if(reserved.has(id))fail();
   reserved.add(id);
  }
 }
 const capture=()=>original??raw(mixedHistory?{...genesis,sessions,checks:[]}:allocation.snapshot());
 async function record(owner,attempt,kind,payload,values,stageFrom,explicitStep){
   const o=owners.get(owner);if(!o||busy)fail();busy=true;
   try{
    if(retained)await checkAck(owner,kind!=='approve',kind==='prepare'||kind==='dispatch');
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
    const proposal=kind==='prepare'?body:a[6]==='prepare'?a[13]:null;
    const observation=await sourceCheck(c,events,objects,proposal,a[9],o,step,attempt,kind);
    const e=raw(['pwa-core','h1-mix-fixture-event',1,c.frontier[0],c.events.length,c.frontier[2],kind,...a.slice(7,11),step,attempt,body]);
    c.events.push(e);c.frontier=[c.frontier[0],c.events.length-1,await mixHash(e),c.events.length];
    if(observation)c.checks.push([c.frontier[2],...observation]);
    c.objects=[...objects].sort(([x],[y])=>x<y?-1:x>y?1:0);
    if(kind==='prepare'&&meter)await nativePlan(before,raw(c),p,null);
    if(mixedHistory&&kind==='dispatch'){
     const maximum=raw(['pwa-core','h1-mix-fixture-event',1,c.frontier[0],c.events.length,c.frontier[2],
      'observe',...a.slice(7,11),step,attempt,[c.frontier[2],'complete',c.frontier[2],
       a[10].map(v=>[v,c.frontier[2]]),c.frontier[2]]]);
     if(c.events.length+1>MIX_PREFIX_BOUNDS.events||
      new TextEncoder().encode(raw(c)).length+new TextEncoder().encode(raw(maximum)).length+4+
       (observation?new TextEncoder().encode(raw(c.checks.at(-1))).length+1:0)>MIX_PREFIX_BOUNDS.bytes)fail();
    }
    const next=raw(c);
    const lease=meter&&kind!=='approve'?await meter.gate():null,commitCost=meter?.charge(kind,before,next,undefined,true,lease);transient?.(kind,next,{before,c,events,bytes,body,values,e,observation});
    const checked=await verifyMixTransitionEvidence(next,next,p,{interleaved,groupStage,groupStageAck,groupPromote,groupComplete,groupCleanup,mixedHistory,readProof});
    if(retained)await checkAck(owner,kind!=='approve',false);
    let publish;
    if(capacityAdmission){
     if(!capacityBook||capture()!==before)fail();
     let book=capacityBook;
     const newTransition=capacityGroup&&kind==='prepare'&&
      book.snapshot().remaining.every(v=>v===0);
     if(newTransition){
      const event=JSON.parse(next).events.at(-1);
      const archive=groupContinuation(book,before,event,step);
      const options={
       interleaved,
       groupStage,
       groupStageAck,
       groupPromote,
       groupComplete,
       groupCleanup,
       mixedHistory,
       readProof
      };
      book=await planGroupBook(
       before,next,p,null,capacityAdmission,options,
       archive,sourceCheck,capacityGroup
      );
      if(capture()!==before)fail();
     }
     publish=inputs.checkModel?.(kind,attempt,step,body);
     advanceAdmissionBook(book,before,next,p);
     capacityBook=book;
    }else publish=inputs.checkModel?.(kind,attempt,step,body);
    if(lease)await meter.gate(lease);if(capture()!==before)fail();publish?.();commitCost?.();prefix=p;original=next;
    return checked;
   }finally{busy=false;}
 }
 return Object.freeze({
  bindOwner(profile,sessionId,epoch=1){
   if(prefix||busy||!Number.isSafeInteger(epoch)||epoch<=0)fail();
   if(mixedHistory&&(typeof sessionId!=='string'||sessionId.length!==36||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(sessionId)||reserved.has(sessionId)))fail();
   const owner=allocation.bindOwner(profile,sessionId);
   owners.set(owner,{sessionId,epoch,scope:[profile.scopeId,profile.profileId,profile.roleId],vaults:profile.required.map(ref=>profile.domains.find(d=>d.domainRef===ref).vaultId)});
   if(mixedHistory)sessions.push([sessionId,owners.get(owner).scope,epoch]);
   return owner;
  },
  // M13 pins the pre-await busy rejection in both orders at line 205.
  async reserve(owner,intentId,allocations,step='plan',admission=null){
   const o=owners.get(owner);if(!o||busy||prefix&&!interleaved)fail();busy=true;
   try{
    if(capacityAdmission&&(typeof capacityAdmission!=='function'||!admission||(!capacityGroup&&(capacityBook||prefix))||!mixedHistory||!interleaved||inputs.environment||step!=='plan'))fail();
    if(retained)await checkAck(owner,true);
    if(!prefix&&!mixedHistory){await allocation.reserve(owner,intentId,allocations,step);return JSON.parse(allocation.snapshot().events.at(-1))[12];}
    const before=capture(),p=prefix??before,c=JSON.parse(before),attempt=globalThis.crypto.randomUUID(),seq=c.events.length;
    const event=raw(['pwa-core','h1-mix-fixture-event',1,c.frontier[0],seq,c.frontier[2],'allocate',o.scope,o.sessionId,intentId,o.vaults,step,attempt,[clone(allocations),c.frontier]]);
    c.events.push(event);c.frontier=[c.frontier[0],seq,await mixHash(event),seq+1];
    const next=raw(c);
    transient?.('reserve',next,{before,c,event,allocations});
    let commitCost,lease;
    if(meter){
     lease=await meter.gate();
     await nativePlan(before,next,p,admission);
     commitCost=meter.charge('reserve',before,next,undefined,true,lease);
    }
    inputs.environment?.beforeReserve?.(next,seq+1);
    const opts={interleaved,groupStage,groupStageAck,groupPromote,groupComplete,groupCleanup,mixedHistory,readProof};
    const planned=capacityAdmission?await planGroupBook(before,next,p,admission,capacityAdmission,opts,capacityBook?groupContinuation(capacityBook,before,event,admission.step):[],sourceCheck,capacityGroup):null;
    await verifyMixTransitionEvidence(next,next,p,opts);
    if(planned){if(capture()!==before)fail();advanceAdmissionBook(planned,before,next,p);capacityBook=planned;}
    if(lease)await meter.gate(lease);
    if(capture()!==before)fail();
    commitCost?.();prefix=p;original=next;return attempt;
   }finally{busy=false;}
  },
  investigate,authorize,acquireSuccessor,
  // §95.2.7. Validate the private original, not just the supplied suffix.
  checkHistory,
  // Negative probe only. No path to issue, store or consume an approval.
  checkFactScope(fact){
   if(!retained)fail();
   const name=retained.d[13][1];
   validateFact(fact,[retained.identity[2],name==='registry'?'pwa-core-h1-v1-registry':name,
    1,Object.keys(JSON.parse(retained.subject.prior)[name]),1]);
  },
  recheckStatus:()=>raw({consumed:!!recheck,contradiction,result:recheck?.result}),
  beginRecheck(first,identity){
   checkHistory(first);
   const id=clone(identity),q=retained;
   if(id[2]!==q.identity[2]||id[3]!==JSON.parse(first).frontier[2])fail();
   const [link,name,tx]=JSON.parse(inputs.environment.nativeTerminal());
   if(link!==id[2]||name!==q.d[13][1]||!['complete','abort'].includes(tx.outcome)||
    raw(tx.image)!==raw(JSON.parse(q.subject.prior)[name])||tx.requests!==q.d[13][2].length)fail();
   const current=recheck={first,id,terminal:tx.outcome};
   const stable=()=>{
    if(contradiction)deny('permanent contradiction');
    if(current!==recheck||first!==capture()||current.result)deny('consumed');
   };
   return Object.freeze({
    async open(){
     stable();
     if(current.opening)deny('consumed');
     current.opening=true;
     const reader=await acquire(q.index,null,true,clone(id));
     current.handle=reader.handle;
     return reader;
    },
    async compare(result,inject){
     stable();
     if(!current.handle||current.comparing)fail();
     current.comparing=true;
     const scope=Object.keys(tx.image);
     const expected=[link,name==='registry'?'pwa-core-h1-v1-registry':name,1,scope,1];
     // Only the handle opened by this host can supply a second fact.
     if(inject){
      const fact=await current.handle.evaluate((api,request)=>api.conflictingFact(request),
       {name,abort:tx.outcome==='complete'});
      stable();
      validateFact(fact,expected);
      if(fact[5]!==tx.outcome){
       contradiction=raw([tx.outcome,fact]);
       deny('contradictory settlement');
      }
     }
     if(result!=='blocked'&&result!==(tx.outcome==='abort'?'prior':'successor')){
      contradiction=raw([tx.outcome,result]);
      deny('contradictory settlement');
     }
     current.checked=result;
    },
    publish(proof){
     stable();
     if(!current.checked||proof.result!==current.checked||proof.first!==first||
      proof.description.link!==link||proof.description.session!==id[0]||proof.description.read!==id[1])fail();
     current.result=proof.result;
     current.proof=proof;
    }
   });
  },
  async integrate(before,bytes,ticket,nextOwner){
   if(busy||!mixedHistory||!prefix)fail();
   if(retained)deny('consumed');
   if(before!==capture())deny('stale frontier');
   busy=true;
   try{
    const c=JSON.parse(before),extension=JSON.parse(bytes);
    if(extension.events.length!==4||JSON.parse(c.events.at(-1))[6]!=='dispatch')fail();
    const q=investigation;
    if(!q||!q.ticket||ticket!==q.ticket)deny('approval');
    if(q.before!==before||nextOwner!==q.nextOwner)deny('reservation');
    await q.binding.check(q.reader,true);
    if(await generation(q.live)!==q.lease)deny('stale gate');
    q.authority.verify(ticket,q.subject);
    const result=verifyRead(bytes,q.subject,q.scan);
    retained={...q,result,events:extension.events};
    readProof=evidence();
    c.events.push(...extension.events);
    c.frontier=extension.frontier;
    const objects=new Map(c.objects);
    for(const [key,value] of extension.objects){
     if(objects.has(key)&&objects.get(key)!==value)fail();
     objects.set(key,value);
    }
    c.objects=[...objects].sort(([x],[y])=>x<y?-1:x>y?1:0);
    const next=raw(c);
    const commitCost=meter?.charge('integrate',before,next,bytes,true,q.lease);
    transient?.('integrate',next,{before,c,bytes,extension,readProof,scan:q.scan,subject:q.subject});
    const proof=await verifyMixTransitionEvidence(next,next,prefix,{interleaved,groupStage,groupStageAck,
     groupPromote,groupComplete,groupCleanup,mixedHistory,readProof});
    await q.binding.check(q.reader,true);
    if(await generation(q.live)!==q.lease)deny('stale gate');
    commitCost?.();original=next;return proof;
   }catch(error){retained=null;readProof=null;throw error;}finally{busy=false;}
  },
  diagnoseSource,
  capacityStatus:()=>capacityBook?.snapshot()??null,
  capacityEvidence:()=>capacityBook?.evidence()??Object.freeze([]),
  snapshot:capture,
  async checkInspection(offered){
   if(!successor||!meter||!retained||retained.result==='blocked')deny('inspection');
   const {binding,s,live}=successor,frontier=JSON.parse(capture()).frontier;
   await binding.check(s,true);
   const image=await scanPage(live),lease=await generation(live);
   const expected={owner:retained.identity[0],gate:lease,inventory:image,
    approval:retained.d[13][0],epoch:retained.identity[1],schema:Object.entries(image).map(([k,v])=>[k,Object.keys(v)]),
    locks:binding.locks,catalog:profiles,frontier,index:image.registry['unresolved-index'],
    anchors:Object.entries(image.registry).filter(([k])=>k.includes('anchor')),
    capacity:meter.peak()};
   if(!lease||raw(offered)!==raw(expected))deny('incomplete inspection');
   await binding.check(s,true);
   if(await generation(live)!==lease||raw(JSON.parse(capture()).frontier)!==raw(frontier))deny('stale inspection');
  },
  verifyWithoutOriginal:supplied=>verifyMixTransitionEvidence(supplied,undefined,prefix,{mixedHistory}),
  checkAttestation(offered){
   const q=investigation;
   if(!q||raw(offered)!==raw({owner:q.identity[0],epoch:q.identity[1],dispatch:q.identity[2],
    observer:q.identity[3],scope:q.d[7],vaults:q.d[10]}))fail();
  },
  meter:kind=>meter.charge(kind,capture(),capture()),
  prefix:()=>prefix??capture(),
  async verify(supplied){return verifyMixTransitionEvidence(supplied,capture(),prefix??capture(),{interleaved,groupStage,groupStageAck,groupPromote,groupComplete,groupCleanup,mixedHistory,readProof});},
  async append(owner,attempt,kind,payload,values=[]){return record(owner,attempt,kind,payload,values,null);},
  async startSource(owner,attempt,step,payload,values=[]){
   if(!mixedHistory||!owners.has(owner)||busy||payload.length!==19)fail();
   const local=['stage','promote','remove-artifact','abandon-remove-stage'].includes(step);
   if(local)attempt=globalThis.crypto.randomUUID();
   await record(owner,attempt,'prepare',payload,values,local?payload[17]:null,step);
   return attempt;
  },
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
 // Diagnostic only. Always scan the private original, even when the
 // presented history fails comparison. Never feed this result into P.
 async function diagnoseSource(id,supplied){
  const before=capture();
  // Only the prebound controller may supply an audited, longer original.
  let history=before,failedAudit=false;
  try{
   if(inputs.environment?.diagnosticHistory)history=await inputs.environment.diagnosticHistory(before);
  }catch{failedAudit=true;}
  const c=JSON.parse(history),events=c.events.map(JSON.parse);
  const end=c.events.length-1,objects=new Map(c.objects);
  let dispatch=null,incomplete=null,phase=null,known=false,marker=null,publicationBlocked=null;
  const gaps=new Set();
  const gap=name=>{gaps.add(name);missing(end);};
  const missing=i=>{incomplete=Math.min(incomplete??Infinity,i);};
  const result=()=>Object.freeze({
   forbiddenDispatch:dispatch!==null?true:incomplete===null?false:null,
   publicationBlocked,publicationEvent:publicationBlocked===true?end:null,
   currentGaps:Object.freeze([...gaps]),
   incompleteEvidence:incomplete!==null,wrongPhase:known?phase!==null:null,
   first:Object.freeze({dispatch,incomplete,phase})
  });
  if(!original||!mixedHistory||busy){missing(0);return result();}
  if(failedAudit)gap('private-chain');
  if(supplied!==history){
   try{
    const offered=JSON.parse(supplied);
    const i=c.events.findIndex((e,n)=>e!==offered.events[n]);
    missing(i<0?end:i);
    const j=c.checks.findIndex((row,n)=>raw(row)!==raw(offered.checks?.[n]));
    if(j>=0){
     const hashes=await Promise.all(c.events.map(e=>mixHash(e)));
     missing(hashes.indexOf(c.checks[j][0]));
    }
   }catch{missing(0);}
  }
  try{
   await verifyMixTransitionEvidence(before,before,prefix,{interleaved,groupStage,groupStageAck,
    groupPromote,groupComplete,groupCleanup,mixedHistory,readProof});
  }catch{missing(0);}
  const admission=events.find(e=>e[9]===id&&e[6]==='prepare'&&e[11]==='admission'&&e[13].length===19);
  if(!admission){missing(0);return result();}
  marker=objects.get(admission[13][7]);
  for(const e of events){
   if(e[9]!==id)continue;
   const kind=e[6],step=e[11],i=e[4];
   if(kind==='dispatch'){
    if(!['admission','stage','stage-ack',...sourceSteps.slice(1)].includes(step))dispatch??=i;
    if(events[i+1]?.[6]!=='observe'||events[i+1][12]!==e[12]){
     let position=i+4,resolution=events[position];
     // Only traverse complete, already audited, linked blocked attempts.
     while(resolution?.[6]==='resolve'&&resolution[11]==='resolve-readback'&&
           resolution[13][1]===e[12]&&resolution[13][6]==='blocked'&&
           position+4<=end)resolution=events[position+=4];
     const result=resolution?.[13][6];
     if(resolution?.[6]!=='resolve'||resolution[11]!=='resolve-readback'||
        resolution[13][1]!==e[12]||!['prior','successor'].includes(result)){
      known=false;missing(i);
     }else{
      const plan=events.find(p=>p[6]==='prepare'&&p[12]===e[12])[13];
      const digest=plan[result==='prior'?2:12];
      const value=digest===null?null:JSON.parse(JSON.parse(objects.get(digest)))[26];
      known=true;
      if(!['prepared','staged'].includes(value))phase??=resolution[4];
      else phase=null;
     }
    }
   }
   if(kind!=='observe'||step==='resolve-readback')continue;
   const [,outcome,,,digest]=e[13];
   if(outcome==='unknown'){known=false;missing(i);continue;}
   const current=digest===null?null:JSON.parse(JSON.parse(objects.get(digest)))[26];
   known=true;
   if(!['prepared','staged'].includes(current))phase??=i;
   else phase=null;
  }
  if(failedAudit)known=false;
  if(!known)missing(end);
  const current=()=>{
   const facts=inputs.currentSource?.(id,admission[8],admission[13][16]);
   for(const name of ['original','inventory','owner','gate','proof'])if(!facts?.[name])gap(name);
   if(capture()!==before||busy)gap('frontier');
   return facts;
  };
  const expected=current();
  const challenge=Object.freeze({id,owner:admission[8],epoch:admission[13][16],
   step:'diagnose',frontier:raw(c.frontier),kind:'read-only'});
  let first;
  for(let n=0;n<2;n++){
   try{
    const copy=await readRecoveryCopy(challenge);
    current();
    if(!copy?.raw||copy.raw!==expected?.copy||n&&first!==raw(copy))gap('copy');
    first=raw(copy);
    const q=Object.freeze({...challenge,raw:copy.raw,proof:copy.proof});
    if(!q.proof||await verifyRecoveryCopy(q)!==q)gap('proof');
   }catch{gap('copy');}
   current();
   try{if(raw(await readSourceMarker(id))!==marker)gap('marker');}catch{gap('marker');}
   current();
   try{
    const publication=await readPublication(id);
    if(publication==='published'){publicationBlocked=true;gap('publication');}
    else if(publication!=='positively-none')gap('publication');
    else if(!gaps.has('publication'))publicationBlocked=false;
   }catch{gap('publication');}
   current();
  }
  if(gaps.has('publication')&&!publicationBlocked)publicationBlocked=null;
  return result();
 }
 function privateState(){
  const q=retained??investigation;
  return [prefix,q?.identity,q?.d,q?.subject,q?.scan,q?.ticket,q?.events,
   readProof,recheck,contradiction].map(x=>raw(x??null));
 }
 async function nativePlan(before,next,p,admission){
  if(!admission&&JSON.parse(JSON.parse(next).events.at(-1))[6]==='allocate')fail();
  if(!admission&&JSON.parse(JSON.parse(before).events.at(-1))[6]==='allocate')return;
  const lease=await meter.gate();
  const paths=await planGroupBook(before,next,p,admission,null,null,[],sourceCheck,'native');
  if(before!==capture()||!busy)fail();
  await meter.gate(lease);
  meter.forecast(before,p,paths,lease);
 }
 function validateFact(fact,expected){
  if(!Array.isArray(fact)||fact.length!==6||raw(fact.slice(0,5))!==raw(expected)||
   !['complete','abort'].includes(fact[5]))deny('foreign settlement');
 }
 function checkHistory(first){
  if(contradiction)deny('permanent contradiction');
  if(recheck)deny('consumed');
  const q=retained;
  if(!q||busy||q.result!=='blocked'||q.scan!==null||first!==capture())deny('history');
  const events=JSON.parse(first).events;
  if(raw(events.slice(0,-4))!==raw(JSON.parse(q.before).events)||
   raw(events.slice(-4))!==raw(q.events)||q.events.length!==4||
   JSON.parse(events.at(-5))[6]!=='dispatch'||readProof!==evidence())deny('history');
  q.authority.verify(q.ticket,q.subject);
 }
 async function sourceCheck(c,events,objects,proposal,intent,o,step,attempt,kind){
    let observation=null;
    if(mixedHistory&&proposal?.length===19&&['prepare','dispatch','observe'].includes(kind)){
     // Independent controller observations must agree with the captured
     // proposal. A writer-supplied digest alone never establishes recovery.
     const value=h=>JSON.parse(objects.get(h)),id=intent;
     if(step==='admission'){
      const preview=await readSourcePreview(id);
      if(raw(preview)!==objects.get(proposal[9])||raw(preview[0])!==objects.get(proposal[8]))fail();
     }
     const observed=raw(await readSourceMarker(id)),absence=await readPublication(id);
     if(observed!==objects.get(proposal[7])||absence!=='positively-none')fail();
     const reads=[];
     observation=[await mixHash(observed),absence,reads];
     if(step.startsWith('abandon-')){
      const registration=step==='abandon-register'?proposal:events.find(e=>e[9]===id&&e[6]==='prepare'&&e[11]==='abandon-register')?.[13];
      if(!registration)fail();
      const [frontier,marker,recovery,publication]=registration[18];
      if(step==='abandon-register'&&kind==='prepare'&&raw(frontier)!==raw(c.frontier)||marker!==proposal[7])fail();
      const challenge=Object.freeze({id,terminal:value(proposal[2]),epoch:o.epoch,owner:o.sessionId,
       op:value(recovery)[2],step,attempt,kind,frontier:raw(frontier)});
      for(const index of [0,1]){
       const {raw:bytes,proof}=await readRecoveryCopy(challenge);
       if(bytes!==objects.get(recovery)||typeof proof!=='string'||!proof.length)fail();
       const result=await readPublication(id),seen=raw(await readSourceMarker(id));
       if(result!==publication||seen!==objects.get(marker))fail();
       const q=Object.freeze({...challenge,raw:bytes,proof});
       const verified=await verifyRecoveryCopy(q)===q;
       if(!verified)fail();
       reads.push([index,q.id,q.op,q.owner,q.epoch,q.step,q.attempt,q.kind,q.frontier,
        await mixHash(raw(q.terminal)),await mixHash(bytes),proof,verified,await mixHash(seen),result]);
      }
      if(reads[0][11]!==reads[1][11])fail();
     }
    }
    return observation;
 }
}

// D3a/b/c: isolated Node-only group and source transitions. Each permitted transition
// is booked before its allocation, or before prepare when no allocation
// is needed. Earlier settled books remain retained as separate records.
// No native dispatch, retry or interleaving.
const admissionFrame=(capture,prefix)=>({capture,log:'[]',privateRecords:[prefix]});
const localGroupSteps=['stage','promote','remove-artifact'];
const sourceSteps=['source-ack','abandon-register','abandon-delete-intent','abandon-remove-stage','abandon-ack','abandon-retire'];
const groupSteps=['admission','stage','stage-ack','enter-committing','promote','commit-ack','domain-ack','complete','finalize','record-delete-intent','remove-artifact','acknowledge-deletion','retire'];
function admissionBinding(capture){
 const c=JSON.parse(capture),e=JSON.parse(c.events.at(-1));
 return [e[3],e[9],e[12],e[5],'node-busy-guard',c.frontier[2]];
}
function advanceAdmissionBook(book,before,next,prefix){
 const binding=admissionBinding(next),frame=admissionFrame(next,prefix);
 const ticket=book.prepare(binding,frame);
 book.commit(ticket,binding,admissionFrame(before,prefix));
}
function groupContinuation(book,before,event,step){
 const prior=JSON.parse(JSON.parse(before).events.at(-1)),next=JSON.parse(event),s=book.snapshot();
 if(prior[6]!=='observe'||prior[13][1]!=='complete'||prior[11]==='retire'||
  (!groupSteps.includes(step)&&!sourceSteps.includes(step))||step==='admission'||raw(prior.slice(7,11))!==raw(next.slice(7,11))||
  raw(s.live)!==raw(['complete'])||JSON.parse(s.frame).capture!==before)throw Error('MIX capacity: no closed group predecessor');
 return book.seal();
}
async function planGroupBook(before,first,prefix,admission,limitsFor,opts,archive=[],sourceCheck,mode){
 const {createCapacityBook}=await import('./mix-r3.mjs');
 const a=JSON.parse(JSON.parse(first).events.at(-1)),allocated=admission!==null;
 const step=allocated?(admission.step??'admission'):a[11],plan=clone(allocated?admission.payload:a[13]);
 const values=allocated?clone(admission.values):[];
 const source=plan?.length===19,extended=mode==='mixed'||mode==='native';
 const local=localGroupSteps.includes(step)||step==='abandon-remove-stage',cleanup=plan?.length===12;
 if(!Array.isArray(plan)||!Array.isArray(values)||(!groupSteps.includes(step)&&!(source&&sourceSteps.includes(step)))||
  (source?(!extended||a[10].length!==1):!(a[10].length===2||extended&&a[10].length===1))||
  (allocated?(a[6]!=='allocate'||a[11]!=='plan'||local):a[6]!=='prepare'||!local)||
  (step==='admission'?(plan[2]!==null||mode!=='native'&&JSON.parse(before).events.length!==1||!source&&plan.length!==17):
   (cleanup? !['finalize','record-delete-intent','remove-artifact','acknowledge-deletion','retire'].includes(step):!source&&plan.length!==18)))fail();
 // These values only exist on the unpublished allocation candidate.
 if(source&&allocated){
  if(step==='admission')plan[17]=a[12];
  if(step==='abandon-register')plan[18][0]=JSON.parse(first).frontier;
 }
 async function append(capture,kind,body,newValues=[]){
  const c=JSON.parse(capture),map=new Map(c.objects);
  for(const v of newValues){
   const bytes=raw(v);if(typeof bytes!=='string')fail();
   const h=await mixHash(bytes);if(map.has(h)&&map.get(h)!==bytes)fail();map.set(h,bytes);
  }
  c.objects=[...map].sort(([x],[y])=>x<y?-1:x>y?1:0);
  const check=source?await sourceCheck(c,c.events.map(JSON.parse),map,plan,a[9],
   {sessionId:a[8],epoch:plan[16]},step,a[12],kind):null;
  const event=raw(['pwa-core','h1-mix-fixture-event',1,c.frontier[0],c.events.length,c.frontier[2],
   kind,...a.slice(7,11),step,a[12],body]);
  c.events.push(event);c.frontier=[c.frontier[0],c.events.length-1,await mixHash(event),c.events.length];
  if(check)c.checks.push([c.frontier[2],...check]);
  return raw(c);
 }
 const digest=c=>JSON.parse(c).frontier[2];
 const prepared=allocated?await append(first,'prepare',plan,values):first,prep=digest(prepared),epoch=plan[cleanup?10:16];
 const priorJournal=plan[2],registry=plan[3],physical=plan[4],after=plan[cleanup?9:15];
 const journal=cleanup?(step==='retire'?null:priorJournal):plan[12];
 const target=local?a[10][source?0:cleanup?plan[0][0]:plan[0]]:null;
 if(local&&!target)fail();
 const denied=await append(prepared,'approve',[prep,epoch,'deny']);
 const refused=await append(denied,'observe',[prep,'not-dispatched',registry,physical,priorJournal]);
 const allowed=await append(prepared,'approve',[prep,epoch,'allow']);
 const dispatched=await append(allowed,'dispatch',[digest(allowed),local?'pwa-core-h1-v1-vault:'+target:'registry',plan[cleanup?7:13],true]);
 const link=digest(dispatched),aborted=await append(dispatched,'observe',[link,'abort',registry,physical,priorJournal]);
 const complete=await append(dispatched,'observe',[link,'complete',local?registry:after,local?after:physical,journal]);
 const common=allocated?[first,prepared]:[prepared];
 const paths=[['not-dispatched',[...common,denied,refused]],['abort',[...common,allowed,dispatched,aborted]],['complete',[...common,allowed,dispatched,complete]]];
 if(extended)paths.push(['unknown',[...common,allowed,dispatched,
  await append(dispatched,'observe',[link,'unknown',null,null,null])]]);
 if(mode==='native')return paths;
 for(const [,path] of paths){
  const terminal=path.at(-1);
  await verifyMixTransitionEvidence(terminal,terminal,prefix,opts);
 }
 const routes=paths.map(([id,path])=>({id,steps:path.map(c=>({binding:admissionBinding(c),frame:admissionFrame(c,prefix)}))}));
 const initial=admissionFrame(before,prefix),peak=createCapacityBook(initial,routes,undefined,archive).snapshot().peak;
 const bound=limitsFor(peak);if(!Array.isArray(bound))throw Error('MIX capacity: unknown bound');
 return createCapacityBook(initial,routes,bound,archive);
}

import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {capacityPlan,admitNative,boundaryVectors,measureEvidence,requireCapacity} from './mix-r3.mjs';
import {continuation} from '../browser-h1/mix-read.mjs';
import {sessionLockNames} from '../../js/core/h1/profile.js';
const physical=v=>'pwa-core-h1-v1-vault:'+v;
const hash=x=>createHash('sha256').update(raw(x)).digest('hex');
const size=x=>Buffer.byteLength(raw(x));

// Only the sealed synthetic fault writer can change the post-loss image.
// A scan may add one row per physical store and one registry row. The
// additional encoded bytes are limited across the complete scan, not per
// character. Each further JSON string layer at most doubles quotes/slashes.
export const scanGrowth=300000;
export function checkScan(original,changed){
 if(typeof original!=='string'||typeof changed!=='string'||
  Buffer.byteLength(changed)>Buffer.byteLength(original)+scanGrowth)
  throw Error('MIX capacity: unbounded scan');
}
function nativeMeter({inventory,accounting,pressure,gateId},capture,state){
 assert(typeof inventory==='function'&&Array.isArray(accounting),'MIX capacity: missing host binding');
 let book,frozen=false,serial=0;
 const digits=v=>v.map(n=>String(n).padStart(9,'0'));
 const empty=digits([0,0,0,0]);
 async function gate(expected){
  const lease=await gateId();
  assert(Number.isSafeInteger(lease)&&lease>0&&(!expected||lease===expected),'MIX capacity: stale gate');
  return lease;
 }
 function forecast(before,prefix,paths,lease){
  assert(!frozen);
  const {prior,foreign,profile,log,source,model,checks,samples,debt}=inventory();
  assert(prior&&foreign.length&&profile&&typeof source==='string','MIX capacity: unknown inventory');
  const records=[source,model,checks,samples,raw(debt??null)];
  const calculate=()=>nativeForecast(before,prefix,paths,profile,prior,foreign,log,records,debt);
  let next;
  try{next=calculate();}catch(error){frozen=true;throw error;}
  const e=JSON.parse(JSON.parse(next.D).events.at(-1));
  const binding=hash([e[3],e[9],e[12],JSON.parse(before).frontier,++serial,lease,hash(e[13])]);
  const previous=book;
  if(debt)assert(previous&&previous.step==='stage'&&!previous.open,'MIX capacity: missing stale debt');
  book={...next,binding,calculate,points:[],step:e[11],ledger:[binding,empty,empty],
   schedule:debt?'stale':'serial',open:debt?previous.ledger:null};
  try{admit('reserve');}catch(error){book=previous;throw error;}
 }
 function admit(point){
  const {peak}=book.plan,log=inventory().log;
  if(point==='dispatch'){
   try{assert.deepEqual(book.calculate().plan,book.plan);}catch(error){frozen=true;throw error;}
  }
  if(pressure?.point===point){
   pressure.prefix=capture();
   pressure.log=raw(log);
   pressure.peak=peak;
   const {over}=boundaryVectors(peak).find(x=>x.mask===pressure.mask);
   if(pressure.mask===8){
    // Fill the private array with a real, separately retained UTF-8
    // record. The added comma and outer JSON quoting count as well.
    const literal=raw(['é😀','"\\\n']);
    const pad=literal+'x'.repeat(over[3]-size(literal)-1);
    const bytes=Buffer.byteLength(raw([pad]))-1;
    assert.equal(bytes,over[3]);
    pressure.padding=bytes;pressure.retained=pad;
    admitNative(measureEvidence(book.frame(book.D,log)),[0,0,0,bytes]);
   }
   admitNative(peak,over);
   assert.fail('short reservation admitted');
  }
  for(const {held,over} of boundaryVectors(peak)){
   admitNative(peak,held);
   assert.throws(()=>admitNative(peak,over),/capacity/);
  }
  accounting.push({point,schedule:book.schedule,binding:book.binding,step:book.step,peak,masks:15,
   branches:book.plan.branches.map(({id,steps})=>[id,steps[0].remaining]),points:book.points});
 }
 function charge(kind,before,next,candidate='null',stage=false,lease=null){
  assert(!frozen&&book&&capture()===before,'MIX capacity: no live book');
  if(kind==='dispatch'){
   assert(lease,'MIX capacity: no dispatch gate');
   assert.equal(next,book.D);
   admit('dispatch');
  }
  // Sample the live fields independently. Never take a forecast frame,
  // path object, or cached private inventory as the measurement.
  const {log,source,model,checks,samples,pending,debt}=inventory();
  const records=[...state(),source,model,checks,samples,pending,raw(debt??null),
   raw(book.ledger),raw(book.open),candidate,raw([book.binding,empty,empty])];
  if(next!==before)records.push(before);
  const current=measureEvidence({capture:next,log:raw(log),privateRecords:records});
  const peak=book.plan.peak;
  try{requireCapacity(current,peak);}catch(error){frozen=true;throw error;}
  const remaining=peak.map((v,k)=>v-current[k]);
  const cost=Buffer.byteLength(next)-Buffer.byteLength(before);
  const oldBytes=Buffer.byteLength(before),newBytes=Buffer.byteLength(next);
  const previous=book.ledger;
  const commit=()=>{
   assert(!frozen&&capture()===before&&book.ledger===previous,'stale cost ledger');
   book.ledger=[book.binding,digits(current),digits(remaining)];
   book.points.push([kind,current,remaining,cost,hash(before),hash(next),lease,oldBytes,newBytes]);
  };
  if(stage)return commit;
  commit();
 }
 return Object.freeze({forecast,charge,gate,peak:()=>[...book.plan.peak]});
}
// Check each serialized field against its independent origin. Comparing
// only the maximum allows another branch's headroom to hide a lost field.
// Use the actual post-construction array consumed by capacityPlan.
export function checkReadInventory(frame,base,dispatch){
 const records=frame.privateRecords;
 const n=base.privateRecords.length;
 assert.equal(records.length,n+8,'MIX capacity: incomplete read inventory');
 assert.deepEqual(records.slice(0,n),base.privateRecords);
 const [D,h0,h1,description,extension,scan,proof,ticket]=records.slice(n);
 const history=JSON.parse(frame.log);
 assert.deepEqual(history.slice(-3),[description,JSON.parse(scan),extension]);
 assert.equal(D,dispatch);
 const subject=JSON.parse(description);
 assert.equal(h0,subject.prior);
 assert.equal(h1,subject.successor);
 assert.equal(ticket,raw({subject:description,mode:'read-only',decision:'allow'}),
  'MIX capacity: missing or mismatched ticket');
 const part=JSON.parse(extension),after=JSON.parse(frame.capture);
 assert.deepEqual(after.events.slice(-4),part.events);
 assert.equal(proof,raw([subject.link,part.events,subject.session,4,JSON.parse(scan),null]));
 assert.deepEqual(subject.frontier,JSON.parse(D).frontier);
 verifyRead(extension,subject,JSON.parse(scan));
}
// Random IDs and digests have the same encoded width as the placeholders.
function nativeForecast(before,prefix,paths,profile,prior,foreign,log,records,stale){
 const branches=[],fixed=[prefix,...records];
 const frame=(capture,history,extra=[])=>({capture,log:raw(history),privateRecords:[...fixed,...extra]});
 const complete=paths.find(([id])=>id==='complete')[1];
 const D=complete.at(-2),c=JSON.parse(D),dispatch=JSON.parse(c.events.at(-1));
 const [,name,delta]=dispatch[13],link=c.frontier[2],proposal=JSON.parse(c.events.at(-3))[13];
 const objects=new Map(c.objects),post=proposal[proposal.length===12?9:15];
 const target=name==='registry'?post:post.find(([v])=>physical(v)===name)[1];
 const successor={...prior,[name]:JSON.parse(objects.get(target))};
 const base=frame(before,log);
 for(const [id,path] of paths){
  const frames=path.map((capture,i)=>frame(capture,log,[path[i-1]??before]));
  if(id!=='not-dispatched'){
   const tx={image:prior[name],outcome:id==='complete'?'complete':'abort',requests:delta.length,revoked:false};
   const actual=id==='complete'?successor:prior;
   const history=[...log,raw([link,name,tx])];
   frames.push(frame(path.at(-1),[...history,raw([link,actual])],[D,raw(prior),raw(successor)]));
   if(stale&&id==='complete'){
    const last=JSON.parse(path.at(-1)),a=stale.event;
    const event=['pwa-core','h1-mix-fixture-event',1,last.frontier[0],last.events.length,last.frontier[2],
     'observe',...a.slice(7,13),[stale.prep,'not-dispatched',hash(actual.registry),a[13][4],a[13][2]]];
    last.events.push(raw(event));
    last.frontier=[event[3],event[4],hash(event),last.events.length];
    frames.push(frame(raw(last),[...history,raw([link,actual])],[path.at(-1)]));
   }
   if(id==='unknown'){branches.push({id,frames});continue;}
   const scans=new Map([['unproved',null],['read',raw([actual,foreign])]]);
   const drift=structuredClone(foreign);
   drift[0][1]['vault-record']=[];
   scans.set('foreign',raw([actual,drift]));
   const changed=structuredClone(actual),rows=changed.registry['unresolved-index'];
   const key=dispatch[10][0],index=rows.findIndex(([v])=>v===key);
   if(index>=0)rows.splice(index,1);
   else{
    const opposite=id==='complete'?prior:successor;
    const row=opposite.registry['unresolved-index'].find(([v])=>v===key);
    if(row)rows.push(row);
   }
   if(index>=0||rows.some(([v])=>v===key)){
    rows.sort(([a],[b])=>a<b?-1:1);
    scans.set('own-index',raw([changed,foreign]));
   }
   for(const [variant,scan] of scans){
    const subject={frontier:c.frontier,scope:dispatch[7],intent:dispatch[9],vs:dispatch[10],
     attempt:dispatch[12],link,session:dispatch[8],read:dispatch[12],prior:raw(prior),
     successor:raw(successor),profile,locks:sessionLockNames(profile)};

    const {prepare,bytes}=continuation({...subject,foreign:raw(foreign)},c.frontier,scan);
    const description=raw({...subject,prepare,foreign:raw(foreign)});
    const part=JSON.parse(bytes),table=new Map(objects);
    for(const [h,value] of part.objects){
     if(table.has(h))assert.equal(table.get(h),value);
     table.set(h,value);
    }
    const candidate=raw({...c,events:[...c.events,...part.events],objects:[...table].sort(),frontier:part.frontier});
    const readProof=raw([link,part.events,dispatch[8],4,scan,null]);
    const records=[D,subject.prior,subject.successor,description,bytes,raw(scan),readProof,
     raw({subject:description,mode:'read-only',decision:'allow'})];
    const end=frame(candidate,[...history,description,scan,bytes],records);
    branches.push({id:id+'/'+variant,frames:[...frames.slice(0,path.length-1),end]});
   }
  }
  branches.push({id,frames});
 }
 // The terminal scan can change the registry, both owned vaults and
 // foreign evidence. A value already encoded as JSON occupies at most
 // twice its bytes plus quotes at the next layer. Charge two layers per
 // stored copy (object table, extension, log, scan, proof and old/new
 // candidates). The input is canonical JSON, so contains no raw C0.
 for(const branch of branches){
  if(branch.id.includes('/'))checkReadInventory(branch.frames.at(-1),base,D);
 }
 const concrete=capacityPlan(base,branches);
 const bound=concrete.branches.map(({id,steps})=>{
  const peak=steps.reduce((v,s)=>s.current.map((n,k)=>Math.max(n,v[k])),[0,0,0,0]);
  const read=id.includes('/');
  const image=size([prior,successor,foreign]);
  // Old capture and pending dispatch, model before/after, ticket and
  // subject, attempt and log. Include the event envelope and ledger.
  peak[3]+=4*Buffer.byteLength(D)+16*image+size(records)+size(dispatch)+1024;
  if(read){
   peak[2]+=dispatch[10].length+2;
   peak[3]+=8*4*(image+scanGrowth+2);
  }
  requireCapacity(peak);
  return {id,steps:[{remaining:peak.map((n,k)=>n-concrete.base[k])}]};
 });
 const peak=bound.reduce((v,b)=>v.map((n,k)=>Math.max(n,concrete.base[k]+b.steps[0].remaining[k])),[...concrete.base]);
 return {plan:{peak,branches:bound},frame,D};
}
