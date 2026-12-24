import {bindReader,readAuthority,readIds,verifyRead} from '../browser-h1/mix-read.mjs';
import {createMixEvidenceHost} from './mix-evidence-host.js';
import {createMixAllocationReplay,mixHash,MIX_PREFIX_BOUNDS,verifyMixAllocationPrefix} from '../../js/core/h1/mix-evidence-prefix.js';
import {verifyMixTransitionEvidence} from '../../js/core/h1/mix-transition-evidence.js';
const raw=JSON.stringify,clone=x=>JSON.parse(raw(x));
const fail=()=>{throw new Error('H1 MIX-testhost weigert overgang.');};
async function transitionHost(inputs,allocation,{genesis,profiles},{interleaved=false,groupStage=false,groupStageAck=false,groupPromote=false,groupComplete=false,groupCleanup=false,mixedHistory=false}){
 const {readSourcePreview,readSourceMarker,readRecoveryCopy,verifyRecoveryCopy,readPublication,capacityAdmission,capacityGroup=false}=inputs;
 const owners=new WeakMap(),{acquire,foreign,transient,ticketState,route,flight=[]}=inputs.environment??{};
 if(acquire&&!['proof','regression'].includes(route))fail();
 const meter=route==='proof'?nativeMeter(inputs.environment,()=>capture(),()=>privateState(),()=>!!recheck):null;
 let investigation,retained,successor,readProof=null,recheck=null,contradiction=null,recheckReader;
 const deny=reason=>{throw Error('MIX recovery: '+reason);};
 const generation=s=>Promise.resolve(s.handle.evaluate(api=>api.generation())).then(v=>{inputs.environment.witness?.push({generation:v});answered('generation',s);return v;});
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
   const identity=Object.freeze([o.sessionId,o.epoch,c.frontier[2],...readIds(c,proof)]);
   const index=profiles.findIndex(p=>raw([p.scopeId,p.profileId,p.roleId])===raw(o.scope));
   const q=investigation={index,before,nextOwner,binding:null,identity,d,physical:proof.physicalDigests};
   q.reader=await acquire(index,null,true,clone(identity));answered('acquire',q.reader);
   q.binding=await bindReader(q.reader,profiles,index,identity);answered('bind',q.reader);
   q.live=Object.freeze({...q.reader});return {reader:q.reader,identity,binding:q.binding};
  }catch(error){investigation=null;throw error;}finally{busy=false;}
 }
 function authorize(description,owner=investigation.identity[0],epoch=investigation.identity[1]){
  const q=investigation;
  if(contradiction||!q||q.authority||capture()!==q.before)fail();
  const subject=clone(description),{binding,d,live}=q;
  if(owner!==q.identity[0]||epoch!==q.identity[1]||subject.session!==q.identity[3]||subject.read!==q.identity[4])fail();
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
  q.subject=subject; // Listed before the authority reports its first state.
  const authority=readAuthority(binding,subject,()=>{
   if(capture()!==q.before)fail();
   return raw(subject);
  },holding(q));
  q.authority=authority;
  meter?.charge('authority',q.before,q.before);
  return Object.freeze({...authority,
   async settle(candidate,ticket,withhold){
    await authority.consume(candidate,ticket);answered('consume',live);
    const lease=await generation(live);
    if(!lease)fail();
    q.scan=null;
    if(!withhold){
     const captureScan=()=>scanPage(live,async image=>raw([image,await foreign(q.index,true)]));
     q.scan=await captureScan();meter?.intermediate('scan',null);
     const repeat=await captureScan();meter?.intermediate('repeat',repeat);if(repeat!==q.scan)fail();
    }
    await authority.finish(candidate,ticket);answered('finish',live);
    authority.verify(ticket,subject);
    if(await generation(live)!==lease)deny('stale gate');
    q.ticket=ticket;q.lease=lease;
    meter?.charge('settle',q.before,q.before);
    checkTerminal(q);return q.scan;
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
   successor={binding:null,credential};const s=await acquire(retained.index,null,false,clone(credential));answered('renew',s);
   if(s.page===retained.live.page)fail();
   successor.binding=await bindReader(s,profiles,retained.index,credential);answered('rebind',s);
   Object.assign(successor,{s,live:Object.freeze({...s})});
   [s.session,s.epoch]=identity;
   return s;
  }finally{busy=false;}
 }
 async function checkAck(owner,gate,inventory=true){
  if(!successor||meter&&!successor.inspected||retained.source||owner!==retained.nextOwner||retained.result!=='successor'||
   !['stage','promote'].includes(retained.d[11]))deny('owner');
  const {s,binding,live}=successor,{identity,subject,scan}=retained;
  if(s.session!==identity[0]||s.epoch!==identity[1])deny('identity');
  await binding.check(s,gate);
  if(inventory){
   const same=await scanPage(live,async image=>raw([image,await foreign(retained.index)])===scan&&
    await scanPage(live,repeat=>raw(repeat)===raw(image)));
   if(!same)deny('inventory');
   await binding.check(s,gate);
  }
  readProof=evidence([s.session,s.epoch,identity[2],subject.session,subject.scope,subject.vs]);
 }
 let prefix=null,original=null,busy=false,capacityBook=null,granted=null;
 const sessions=[],reserved=new Set([genesis.frontier[0]]);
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
    if(contradiction)fail();const g=kind==='prepare'?grant(owner):null;
    if(retained&&!g)await checkAck(owner,kind!=='approve',kind==='prepare'||kind==='dispatch');const lease=g?.lease??(meter&&kind!=='approve'?await meter.gate():null);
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
    if(kind==='prepare'&&meter)await nativePlan(before,raw(c),p,null,lease);
    if(mixedHistory&&kind==='dispatch'){
     const maximum=raw(['pwa-core','h1-mix-fixture-event',1,c.frontier[0],c.events.length,c.frontier[2],
      'observe',...a.slice(7,11),step,attempt,[c.frontier[2],'complete',c.frontier[2],
       a[10].map(v=>[v,c.frontier[2]]),c.frontier[2]]]);
     if(c.events.length+1>MIX_PREFIX_BOUNDS.events||
      new TextEncoder().encode(raw(c)).length+new TextEncoder().encode(raw(maximum)).length+4+
       (observation?new TextEncoder().encode(raw(c.checks.at(-1))).length+1:0)>MIX_PREFIX_BOUNDS.bytes)fail();
    }
    const next=raw(c);
    const commitCost=meter?.charge(kind,before,next,undefined,true,lease);transient?.(kind,next,{before,c,events,bytes,body,values,e,observation});
    let checked=await verifyMixTransitionEvidence(next,next,p,{interleaved,groupStage,groupStageAck,groupPromote,groupComplete,groupCleanup,mixedHistory,readProof});if(meter)checked=null;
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
    if(lease)await meter.gate(lease);if(capture()!==before)fail();commitCost?.();publish?.();prefix=p;original=next;
    return checked;
   }catch(error){meter?.discard();throw error;}finally{busy=false;}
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
    if(contradiction)fail();
    const g=grant(owner);if(meter&&!g)fail();if(retained&&!g)await checkAck(owner,true);
    if(!prefix&&!mixedHistory){await allocation.reserve(owner,intentId,allocations,step);return JSON.parse(allocation.snapshot().events.at(-1))[12];}
    const lease=g?.lease??null;
    const before=capture(),p=prefix??before,c=JSON.parse(before),attempt=globalThis.crypto.randomUUID(),seq=c.events.length;
    const event=raw(['pwa-core','h1-mix-fixture-event',1,c.frontier[0],seq,c.frontier[2],'allocate',o.scope,o.sessionId,intentId,o.vaults,step,attempt,[clone(allocations),c.frontier]]);
    c.events.push(event);c.frontier=[c.frontier[0],seq,await mixHash(event),seq+1];
    const next=raw(c);
    transient?.('reserve',next,{before,c,event,allocations});
    let commitCost;
    if(meter){
     await nativePlan(before,next,p,admission,lease);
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
   }catch(error){meter?.discard();throw error;}finally{busy=false;}
  },
  begin,investigate,authorize,acquireSuccessor,
  async freezeStatus(){
   const q=investigation;
   if(!q||retained||capture()!==q.before)fail();
   const proof=await verifyMixTransitionEvidence(q.before,q.before,prefix,{interleaved,groupStage,groupStageAck,
    groupPromote,groupComplete,groupCleanup,mixedHistory});
   if(proof.outstanding!==q.d[12])fail();
   return {result:'blocked',consumed:!!q.ticket,contradiction};
  },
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
   inputs.environment.witness?.push({recheck:true});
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
     current.handle=reader.handle;recheckReader=reader;
     current.binding=await bindReader(reader,profiles,q.index,id);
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
   if(contradiction||busy||!mixedHistory||!prefix)fail();
   if(retained)deny('consumed');
   if(before!==capture())deny('stale frontier');
   busy=true;
   try{
    if(JSON.parse(bytes).events.length!==4||JSON.parse(JSON.parse(before).events.at(-1))[6]!=='dispatch')fail();
    const q=investigation;
    if(!q||!q.ticket||ticket!==q.ticket)deny('approval');
    if(q.before!==before||nextOwner!==q.nextOwner)deny('reservation');
    await q.binding.check(q.reader,true);
    if(await generation(q.live)!==q.lease)deny('stale gate');
    q.authority.verify(ticket,q.subject);
    const result=verifyRead(bytes,q.subject,q.scan);
    checkTerminal(q);
    // Parsed only after the last answer before the append.
    const c=JSON.parse(before),extension=JSON.parse(bytes);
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
    // Not kept while the reader answers: the caller gets a fresh result.
    const verified=()=>verifyMixTransitionEvidence(next,next,prefix,{interleaved,groupStage,groupStageAck,
     groupPromote,groupComplete,groupCleanup,mixedHistory,readProof});
    await verified();
    await q.binding.check(q.reader,true);
    if(await generation(q.live)!==q.lease)deny('stale gate');
    commitCost?.();original=next;
    // Only a blocked read is ever compared with its dispatch again.
    if(result!=='blocked')q.before=retained.before=null;
    return await verified();
   }catch(error){meter?.discard();retained=null;readProof=null;throw error;}finally{busy=false;}
  },
  diagnoseSource,
  capacityStatus:()=>capacityBook?.snapshot()??null,
  capacityEvidence:()=>capacityBook?.evidence()??Object.freeze([]),
  snapshot:capture,
  async inspectCurrent(offered,reader){
   if(!meter||!retained||contradiction)deny('inspection');
   const later=retained.result==='blocked';
   const q=later?recheck:successor;
   if(!q||later&&!['prior','successor'].includes(q.result))deny('inspection');
   if(reader!==(later?recheckReader:q.s))deny('inspection owner');
   const binding=later?q.binding:q.binding;
   const live=later?reader:q.live;
   const frontier=JSON.parse(later?q.proof.candidate:capture()).frontier;
   await binding.check(reader,true);
   const [owner,epoch]=later?q.id:retained.identity;
   const result=later?q.result:retained.result;
   const lease=await scanPage(live,async image=>{
   const lease=await generation(live);
   const wanted=retained.subject[result];
   if(raw(image)!==wanted||raw(await foreign(retained.index,true))!==retained.subject.foreign)deny('inspection inventory');
   const expected={owner,gate:lease,inventory:image,
    approval:retained.d[13][0],epoch,schema:Object.entries(image).map(([k,v])=>[k,Object.keys(v)]),
    locks:binding.locks,catalog:profiles,frontier,index:image.registry['unresolved-index'],
    anchors:Object.entries(image.registry).filter(([k])=>k.includes('anchor')),
    capacity:meter.peak()};
   if(!lease)deny('inspection gate');
   // The offer is built at this comparison, not kept while pages answer.
   const given=offered();
   for(const key of Object.keys(expected)){
    if(raw(given[key])!==raw(expected[key]))deny('incomplete inspection '+key);
   }
   return lease;
   });
   await binding.check(reader,true);
   if(await generation(live)!==lease||raw(JSON.parse(later?q.proof.candidate:capture()).frontier)!==raw(frontier))deny('stale inspection');
   if(!later)successor.inspected=true;
   return result;
  },
  verifyWithoutOriginal:supplied=>verifyMixTransitionEvidence(supplied,undefined,prefix,{mixedHistory}),
  meter:kind=>meter.charge(kind,capture(),capture()),
  scanAdmission:(...args)=>meter.scanAdmission(...args),
  ledger:()=>meter.ledger(),
  genesis:line=>meter.genesis(line),
  // For the separate book of a second reading.
  retained(){const {catalog,reader,successor}=privateState();return [catalog,reader,successor,meter.book()];},
  validate:()=>meter?.validate(true),
  frozen:()=>!!meter?.frozen(),
  intermediate:(label,slot)=>meter?.intermediate(label,slot),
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
 // V-1. Settlement is necessary but never supplies a positive result.
 function checkTerminal(q){
  if(contradiction)deny('permanent contradiction');
  if(!q.scan)return;
  const [image,other]=JSON.parse(q.scan),s=q.subject;
  if(raw(other)!==s.foreign)return;
  const [link,name,tx]=JSON.parse(inputs.environment.nativeTerminal(true));
  if(link!==s.link||name!==q.d[13][1]||raw(tx.image)!==raw(JSON.parse(s.prior)[name])||
   tx.requests!==q.d[13][2].length)fail();
  if(tx.outcome==='unknown')return;
  if(!['abort','complete'].includes(tx.outcome))fail();
  if(raw(image)===(tx.outcome==='complete'?s.prior:s.successor)){
   contradiction=raw([link,tx.outcome,tx.outcome==='complete'?'prior':'successor']);
   meter?.charge('contradiction',q.before,q.before);
   deny('contradictory settlement');
  }
 }
 function privateState(){
  const q=retained??investigation;
  // Handles and functions carry no evidence. Everything else that the
  // host keeps besides the original is listed here.
  return {prefix:prefix??capture(),catalog:raw([genesis,sessions,profiles]),
   reader:raw(q?[q.index,q.physical,q.source??null,q.lease??null,q.result??null,q.binding?.profile??null,q.binding?.locks??null]:null),
   successor:raw(successor?[successor.binding?.profile??null,successor.binding?.locks??null,!!successor.inspected,successor.credential]:null),
   identity:raw(q?.identity??null),dispatch:raw(q?.d??null),
   subject:raw(q?.subject??null),scan:raw(q?.scan??null),ticket:raw(q?.held??null),
   events:raw(q?.events??null),proof:raw(readProof),investigation:raw(recheck??null),
   conflict:raw(contradiction)};
 }
 // One owner check and gate for the next booking, taken before the driver
 // builds its proposal. It only serves the unchanged original.
 async function begin(owner,step){
  if(!meter)return;
  const o=owners.get(owner);if(!o||busy)fail();busy=true;granted=null;
  try{
   if(contradiction)fail();if(retained)await checkAck(owner,true);
   const lease=await meter.gate(),before=capture();
   meter.overtaking(before,step);
   granted={owner,lease,before};
  }finally{busy=false;}
 }
 function grant(owner){
  const g=granted;granted=null;
  return g&&g.owner===owner&&g.before===capture()?g:null;
 }
 // Report one native answer and measure it before anything else happens.
 function answered(key,s){
  if(meter)inputs.environment.witness?.push({answer:[key,s.i]});
  meter?.validate(true);
 }
 // The authority keeps the text of its subject, and the ticket once it is
 // issued. Measure that from the first moment, also between two points.
 function holding(q){
  return (state,text,ticket)=>{
   if(!state.startsWith('rejected-'))q.held=ticket??text;
   ticketState?.(state,text,ticket);
  };
 }
 // The controller and the host share one list of scans in hand: received
 // from a page and not yet kept elsewhere. Hold one scan until its reader
 // has compared or adopted it.
 async function scanPage(s,use){
  const value=await s.handle.evaluate(api=>api.scan());
  inputs.environment.pressure?.arrived?.(value);
  if(meter)flight.push(value);
  try{answered('scanPage',s);return await use(value);}
  finally{if(meter)flight.splice(flight.indexOf(value),1);}
 }
 // No native answer arrives while the predicted originals are not yet in
 // the cost book. The gate is asked again inside the swap, when the new book
 // already prices them. Only then does the new book replace the old one.
 async function nativePlan(before,next,p,admission,lease){
  if(!admission&&JSON.parse(JSON.parse(next).events.at(-1))[6]==='allocate')fail();
  if(!admission&&JSON.parse(JSON.parse(before).events.at(-1))[6]==='allocate')return;
  const paths=await planGroupBook(before,next,p,admission,null,null,[],sourceCheck,'native');
  if(before!==capture()||!busy)fail();
  await meter.forecast(before,p,paths,lease);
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

export async function createMixTransitionHost(inputs,options={}){
 const allocation=await createMixEvidenceHost(inputs);
 if(inputs.allocationOnly)return allocationPrefixHost(allocation,inputs);
 // The original registry, databases and static IDs live on in genesis
 // alone. The host does not keep the objects it was created with.
 const {registry:_registry,vaults:_vaults,staticIds:_ids,profiles:_profiles,...rest}=inputs;
 return transitionHost(rest,allocation,options.mixedHistory?allocation.handover():
  {genesis:allocation.snapshot(),profiles:clone(inputs.profiles)},options);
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
import {admitNative,boundaryVectors,measureEvidence,requireCapacity} from './mix-r3.mjs';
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
// The verifier permits one suspended group stage, overtaken by one
// disjoint allocation + registry transition. No second suspension.
export function interleavings(){
 const registry=[...new Set([...groupSteps,...sourceSteps])].filter(s=>
  !localGroupSteps.includes(s)&&s!=='abandon-remove-stage');
 return ['AB','BA',...registry.map(step=>'stage/registry/'+step+'/stale')];
}
const fields=['capture','log','prefix','catalog','identity','reader','dispatch','subject','scan','ticket','events','proof',
 'investigation','successor','conflict','source','model','checks','samples','pending','draft','debt','ledger','open','book','plan',
 'candidate','replacement','previous','tickets','temporary','before','current','readback','target','flight','proposal'];
export const evidenceFields=Object.freeze([...fields]);
const length=s=>Buffer.byteLength(s);
export function compareCategories(limits,actual){
 for(const k of fields){
  assert(Number.isSafeInteger(limits[k])&&Number.isSafeInteger(actual[k])&&
   actual[k]>0&&actual[k]<=limits[k],'MIX capacity: '+k+' '+actual[k]+' / '+limits[k]);
 }
 assert.equal(Object.keys(actual).length,fields.length);
 assert.equal(Object.keys(limits).length,fields.length);
}
// The next commitment must fit the last private reservation, even when
// a more expensive branch was discarded and the initial peak still fits.
export function remainingCeiling(ceiling,current,remaining){
 requireCapacity(current,ceiling);
 requireCapacity(remaining);
 return requireCapacity(current.map((n,i)=>n+remaining[i]),ceiling);
}
const top=(a,b)=>a.map((v,i)=>Math.max(v,b[i]));
const zero=[0,0,0,0];
// Every branch keeps its own ordered points and its own costs per field.
// Only the reservation takes the maximum per dimension, afterwards.
export function branchBooking(base,branches,gaps=[]){
 const between=new Map(gaps);
 const costs=branches.map(({id,points})=>{
  const peak=(between.get(id)??[]).reduce((v,[,n])=>top(v,[0,0,0,n]),points.reduce((v,p)=>top(v,p.vector),base));
  const limits=Object.fromEntries(fields.map(k=>[k,Math.max(...points.map(p=>p.cost[k]))]));
  return {id,peak,remaining:peak.map((v,k)=>v-base[k]),limits};
 });
 const peak=costs.reduce((v,b)=>top(v,b.peak),base);
 const limits=Object.fromEntries(fields.map(k=>[k,Math.max(...costs.map(b=>b.limits[k]))]));
 return {base,peak,limits,costs};
}
// A measurement must fit completely inside at least one still possible
// branch. Headroom from different branches is never combined.
export function coveringBranches(points,actual,current){
 return points.filter(({point})=>fields.every(k=>actual[k]<=point.cost[k])&&
  [0,1,2].every(k=>current[k]<=point.vector[k]));
}
// All retained counters have a fixed width. The cost book can therefore
// contain its own length without changing it.
const digits=v=>v.map(n=>{
 assert(Number.isSafeInteger(n)&&n>=0&&n<1e9,'MIX capacity: counter');
 return String(n).padStart(9,'0');
});
const empty=digits(zero),blank=digits(fields.map(()=>0)).join('');
const pack=v=>digits(v).join('');
const unpack=s=>s.match(/.{9}/g).map(Number);
const packCost=cost=>pack(fields.map(k=>cost[k]));
const unpackCost=s=>Object.fromEntries(unpack(s).map((n,i)=>[fields[i],n]));
const total=cost=>fields.reduce((n,k)=>n+cost[k],fields.length-1);
// A gap holds what may exist just before its point: the scans in hand and
// the highest total. The other fields are bounded by both neighbours.
export function sealForecast({branches,windows,gaps=[]}){
 return raw([branches.map(({id,points})=>[id,points.map(p=>[p.kind,Number(p.mid),p.digest,packCost(p.cost),pack(p.vector)])]),
  windows.map(([id,cost])=>[id,packCost(cost)]),gaps.map(([id,list])=>[id,list.map(pack)])]);
}
export function openForecast(sealed){
 const [branches,windows,gaps]=JSON.parse(sealed);
 return {branches:branches.map(([id,points])=>({id,points:points.map(([kind,mid,digest,cost,vector])=>
  ({kind,mid:!!mid,digest,cost:unpackCost(cost),vector:unpack(vector)}))})),
  windows:new Map(windows.map(([id,cost])=>[id,unpackCost(cost)])),gaps:new Map(gaps.map(([id,list])=>[id,list.map(unpack)]))};
}
function nativeMeter(environment,capture,state,rechecking){
 const {inventory,accounting,pressure,gateId,witness}=environment;
 assert(typeof inventory==='function'&&Array.isArray(accounting),'MIX capacity: missing host binding');
 let book,frozen=false,serial=0,staged=null;
 // Everything the cost book retains, with the counters of a suspended
 // book. Exported measurements belong to the external recorder.
 const marks=b=>b.marks.map(([,at])=>at===null?'--':String(at+1).padStart(2,'0')).join('');
 const bookState=b=>[b.binding,b.sealed,b.seal,...digits(b.peak),...digits(b.ceiling),b.near,marks(b),
  b.attempt,b.step,b.route,b.window??null,b.digest,Number(!!b.scanning),b.fixed,b.staged];
 // A closed book that is about to be replaced, with its last entry.
 const closedBook=b=>raw([bookState(b),b.stale?bookState(b.stale):null,b.ledger,b.open]);
 const bookSlot=b=>raw([bookState(b),b.stale?bookState(b.stale):null]);
 // Always from the retained captures themselves, never from a copy.
 const planSlot=b=>raw([b?.plan??null,b?.stale?.plan??null]);
 // The external recorder keeps every distinct text once.
 const texts=new Map(),once=s=>texts.get(s)??(texts.set(s,s),s);
 function tell(point){
  if(!witness)return;
  point.capture=once(point.capture);point.log=once(point.log);
  for(const k of Object.keys(point.slots))point.slots[k]=once(point.slots[k]);
  witness.push({point});
 }
 const ledger=()=>raw(book?[book.binding,book.ledger,book.open,marks(book)]:null);
 function failBudget(field){throw Error('MIX capacity: '+field);}
 function forecastOf(b){
  assert.equal(hash(b.sealed),b.seal,'MIX capacity: changed forecast');
  return openForecast(b.sealed);
 }
 const live=b=>b.marks.filter(([,at])=>at!==null).map(([id,at])=>({id,at}));
 function place(b,list,forecast=forecastOf(b)){
  const at=new Map(list.map(x=>[x.id,x.at]));
  b.marks=b.marks.map(([id])=>[id,at.has(id)?at.get(id):null]);
  // Between two points only the last and the next priced contents may
  // exist. Keep their maximum per field, not that of the whole branch.
  const near=list.flatMap(({id,at})=>{
   const {points}=forecast.branches.find(x=>x.id===id);
   return points.slice(Math.max(0,at),at+2);
  });
  if(!near.length)return;
  // After its last point a branch may stay open. Then that point is the price.
  const gaps=list.map(({id,at})=>forecast.gaps.get(id)[at+1]??(({cost,vector})=>[cost.flight,vector[3]])(forecast.branches.find(x=>x.id===id).points[at]));
  const cost=Object.fromEntries(fields.map(k=>[k,Math.max(...near.map(p=>p.cost[k]))]));
  // Scans in hand never exist at a point, only in the gap before it.
  cost.flight=Math.max(cost.flight,...gaps.map(([n])=>n));
  b.near=packCost(cost)+pack([Math.max(0,...gaps.map(([,n])=>n))]);
 }
 function contents(given){
  const {source,model,checks,samples,pending,draft,debt,tickets,temporary,before,current,readback,target,flight,proposal}=inventory();
  return {...state(),source,model,checks,samples,pending,draft,debt:raw(debt??null),
   ledger:raw(book.ledger),open:raw(book.open),book:bookSlot(book),plan:planSlot(book),
   tickets,temporary,before,current,readback,target,flight,proposal,...(given.replacing?{candidate:'null',previous:'null',replacement:closedBook(given.replacing)}:given)};
 }
 function sizes(next,log,slots){
  const actual={capture:length(next),log:size(log)};
  for(const [key,value] of Object.entries(slots))actual[key]=size(value);
  return actual;
 }
 // A native answer is always reported to the witness. The host checks the
 // same limits again on its own, just before it measures a point.
 function running(){
  if(environment.signal?.aborted)frozen=true;
  assert(!frozen,'MIX capacity: interrupted booking');
 }
 function validate(answer=false){
  if(!book)return;
  running();
  // The second reading prices this same evidence in its own ten points.
  if(rechecking())return;
  const waiting=inventory().debt&&!book.stale;
  const none={candidate:'null',replacement:'null',previous:'null'};
  if(!live(book).length||waiting){window(waiting?'suspended':book.window,none,answer);return;}
  // An append under verification is retained next to the last original.
  // It must still be exactly what its point measured.
  const near=unpackCost(book.near),next=staged?.next??capture();
  const {actual}=observed('answer',next,staged?.given??none,answer);
  const wanted=staged?unpackCost(book.staged):near;
  for(const key of fields)if(staged?actual[key]!==wanted[key]:actual[key]>wanted[key]){
   frozen=true;failBudget('retained '+key+' '+actual[key]+' / '+wanted[key]);
  }
  // Contents of two neighbouring points may coexist per field. Their sum
  // has its own price, and stays inside what was reserved.
  const own=total(actual),sum=own+(pressure?.held?.[3]??0),room=Number(book.near.slice(-9));
  if(!staged&&own>room){frozen=true;failBudget('retained total '+own+' / '+room);}
  if(sum>book.ceiling[3]){frozen=true;failBudget('retained total '+sum+' / '+book.ceiling[3]);}
 }
 // Measure and report one native answer, whether anything changed or not.
 function observed(label,next,given,report){
  const log=inventory().log,slots=contents(given),actual=sizes(next,log,slots);
  // The internal repetition needs the lengths per category only.
  if(!report)return {slots,actual,current:null};
  const current=measureEvidence({capture:next,log:raw(log),privateRecords:Object.values(slots)});
  tell({label,window:true,attempt:book.attempt,binding:book.binding,capture:next,log:raw(log),slots:{...slots},actual,current});
  return {slots,actual,current};
 }
 // Outside a live obligation evidence may still arise and disappear. It
 // is measured at every answer, before it can be released.
 function window(id,none,report){
  const cost=forecastOf(book).windows.get(id);
  assert(cost,'MIX capacity: no window '+id);
  const {actual,current}=observed(id,capture(),none,report);
  try{
   if(current)requireCapacity(current);
   for(const key of fields)if(actual[key]>cost[key])failBudget('window '+id+' '+key+' '+actual[key]+' / '+cost[key]);
  }catch(error){frozen=true;throw error;}
  if(!current)return;
  // The external table shows each change once.
  const row=[id,current,actual];
  if(raw(book.trace.windows.at(-1))!==raw(row))book.trace.windows.push(row);
 }
 function scanAdmission(base,changed,bound=scanGrowth,fieldLimit){
  validate();
  assert(book&&hash(capture())===book.digest&&!book.scanning,'MIX capacity: scan window');
  checkScan(base,changed);
  const [own,foreign]=JSON.parse(base),[next,other]=JSON.parse(changed);
  if(fieldLimit!==undefined){
   const candidates=[...next.registry['unresolved-index'],...other[0][1]['vault-record']];
   const initial=[...own.registry['unresolved-index'],...foreign[0][1]['vault-record']];
   assert(candidates.every((r,i)=>raw(r)===raw(initial[i])||size(r[1])<=fieldLimit),'MIX capacity: scan length');
  }
  const growth=(a,b)=>Math.max(0,size(b)-size(a));
  const added=growth(own.registry,next.registry)+growth(foreign,other)+
   Object.keys(own).filter(k=>k!=='registry').reduce((n,k)=>n+growth(own[k],next[k]),0);
  assert(Number.isSafeInteger(bound)&&bound>=0&&bound<=scanGrowth&&added<=bound,'MIX capacity: scan field');
  assert(scanRowGrowth([own,foreign],[next,other])<=scanRows,'MIX capacity: scan rows');
  return added;
 }
 async function gate(expected){
  const lease=await gateId();validate();
  assert(Number.isSafeInteger(lease)&&lease>0&&(!expected||lease===expected),'MIX capacity: stale gate');
  return lease;
 }
 // Price genesis and binding before the first session opens a database.
 function genesis(line){
  assert(!book&&!frozen&&!inventory().log.length,'MIX capacity: late genesis');
  const next=genesisForecast(capture(),line,{...inventory(),state:state()}),e=JSON.parse(JSON.parse(capture()).events[0]);
  open(next,hash([e[3],null,null,JSON.parse(capture()).frontier,++serial,0,hash(e[13])]),
   {attempt:null,step:'genesis',route:null,stale:null,plan:null,digest:null,fixed:pack([0,0,...next.booking.base])});
  accounting.push(admit('reserve'));
  charge('genesis',capture(),capture());
 }
 function open(next,binding,more){
  requireCapacity(next.booking.peak);
  for(const [,cost] of next.windows)requireCapacity([...next.booking.peak.slice(0,3),total(cost)]);
  // Freeze the complete prediction as bytes before the first append.
  const sealed=sealForecast(next);
  book={sealed,seal:hash(sealed),peak:next.booking.peak,ceiling:next.booking.peak,binding,ledger:[binding,empty,empty],
   marks:next.branches.map(b=>[b.id,-1]),near:packCost(next.booking.limits)+pack([0]),window:null,open:null,staged:blank,...more};
  Object.defineProperty(book,'trace',{value:{points:[],intermediate:[],windows:[]},enumerable:false});
  place(book,live(book));
 }
 // An append that was refused after its measurement. Its booking stays.
 function discard(){
  if(!staged)return;
  staged=null;book.staged=blank;
  if(!frozen)witness?.push({refused:true});
 }
 async function forecast(before,prefix,paths,lease){
  assert(!frozen);
  const {prior,foreign,profile,source,debt,checks}=inventory();
  assert(book&&prior&&foreign.length&&profile&&typeof source==='string','MIX capacity: unknown inventory');
  const previous=book;
  overtaking(before,JSON.parse(JSON.parse(paths[0][1].at(-1)).events.at(-1))[11]);
  // Only these two lengths serve the second calculation. The replaced
  // book itself is gone as soon as the swap has been measured.
  const fixed=[size(checks),debt?0:size(closedBook(previous))];
  let next;
  try{next=nativeForecast(before,prefix,paths,{...inventory(),state:state()},waitingCosts(debt?previous:null,fixed));}catch(error){frozen=true;throw error;}
  const e=JSON.parse(JSON.parse(next.D).events.at(-1));
  const binding=hash([e[3],e[9],e[12],JSON.parse(before).frontier,++serial,lease,hash(e[13])]);
  const route=debt?'stage/registry/'+e[11]+'/stale':null;
  open(next,binding,{attempt:e[12],step:e[11],route,stale:debt?previous:null,open:debt?previous.ledger:null,
   plan:next.plan,digest:hash(next.D),fixed:pack([...fixed,...next.booking.base])});
  let row,commit;
  try{
   if(debt&&pressure?.point==='stale'){
    const alone=nativeForecast(before,prefix,paths,{...inventory(),debt:null,state:state()},waitingCosts(null,[fixed[0],0])).booking.peak;
    const held=134217728-book.peak[3]+1;
    assert(held>=0&&book.peak[3]>alone[3]);
    admitNative(alone,[0,0,0,held]);
    pressure.test={withoutTail:alone,withTail:book.peak,held};
    admitNative(book.peak,[0,0,0,held]);
   }
   row=admit('reserve');
   commit=charge('swap',before,before,'null',true,lease,debt?null:previous);
  }catch(error){staged=null;book=previous;throw error;}
  // The booking only counts under the gate it is bound to. Both books and
  // the predicted originals exist while the gate answers, at the price of
  // the swap. Without that gate the previous book stays, unchanged.
  try{await gate(lease);}
  catch(error){staged=null;if(frozen)throw error;book=previous;witness?.push({withdrawn:binding});throw error;}
  commit();
  accounting.push(row);
 }
 function overtaking(before,step){
  const {debt}=inventory();
  if(debt)assert(suspendable(book,debt,before,step),'MIX capacity: missing stale debt');
 }
 // The verifier permits one approved group stage to wait, never a source
 // stage. Refuse before the overtaking step replaces the cost book.
 function suspendable(previous,debt,before,step){
  return previous.step==='stage'&&!previous.open&&debt.event[13].length!==19&&
   interleavings().includes('stage/registry/'+step+'/stale')&&debt.event[12]===previous.attempt&&
   debt.approval===JSON.parse(before).frontier[2];
 }
 // What a suspended book adds to the next one, and the two kept lengths.
 function waitingCosts(stale,fixed){
  return {ledger:stale?.ledger??null,book:stale?bookState(stale):null,plan:stale?.plan??null,fixed};
 }
 // Dispatch prices the live inventory again, from the retained paths.
 // Controller notes added in between are measured at every point.
 function repeated(){
  const [first,captures,routes]=book.plan,table=new Map(captures.map(s=>[hash(s),s]));
  return sealForecast(nativeForecast(first,state().prefix,routes.map(([id,list])=>[id,list.map(h=>table.get(h))]),
   {...inventory(),current:'null',target:'null',state:state()},waitingCosts(book.stale,unpack(book.fixed))))===book.sealed;
 }
 function admit(point){
  const {peak}=book,log=inventory().log;
  if(point==='dispatch'){
   try{assert(repeated(),'MIX capacity: changed forecast');}catch(error){frozen=true;throw error;}
  }
  if(pressure?.point===point&&book.step!=='genesis'){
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
    // The dispatch itself, without its obligations, would still fit.
    const at=forecastOf(book).branches.find(b=>b.id==='complete').points.find(p=>p.kind==='dispatch');
    admitNative(at.vector,[0,0,0,bytes]);
   }
   admitNative(peak,over);
   assert.fail('short reservation admitted');
  }
  for(const {held,over} of boundaryVectors(peak)){
   admitNative(peak,held);
   assert.throws(()=>admitNative(peak,over),/capacity/);
  }
  const {branches,gaps}=forecastOf(book),booking=branchBooking(unpack(book.fixed).slice(2),branches,[...gaps]);
  const row={point,intermediate:book.trace.intermediate,windows:book.trace.windows,route:book.route,limits:booking.limits,
   schedule:book.stale?'stale':'serial',binding:book.binding,
   attempt:book.attempt,step:book.step,base:booking.base,peak,masks:15,seal:book.seal,
   branches:booking.costs.map(({id,remaining})=>[id,remaining]),
   costs:booking.costs.map(({id,peak,limits},i)=>({id,peak,limits,
    points:branches[i].points.map(p=>[p.kind,p.vector,p.cost.capture])})),points:book.trace.points};
  witness?.push({forecast:{point,binding:book.binding,attempt:book.attempt,step:book.step,seal:book.seal,sealed:book.sealed,
   plan:book.plan,row}});
  return row;
 }
 // The next point of each live branch, without skipping any. An append
 // must also match the exact capture that was priced, unless only the
 // scan was unknown.
 function advance(kind,next,mid){
  const {branches,gaps}=forecastOf(book);
  return live(book).flatMap(({id,at})=>{
   const {points}=branches.find(b=>b.id===id),point=points[at+1];
   if(!point||point.mid!==mid||point.kind!==kind||point.digest!==null&&point.digest!==hash(next))return [];
   return [{id,at:at+1,point,tail:points.slice(at+2),gaps:gaps.get(id).slice(at+2)}];
  });
 }
 function chosen(options,candidate){
  const [,,observe,resolve]=JSON.parse(candidate).events.map(JSON.parse);
  const result=resolve[13].at(-1);
  const wanted=observe[13][4]==='unproved'?/\/unproved$/:result==='prior'?/^abort\/read$/:
   result==='successor'?/^complete\/read$/:/\/drift$/;
  return options.filter(({id})=>wanted.test(id));
 }
 function sample(label,next,options,given,mid=false){
  const {log}=inventory(),slots=contents(given),actual=sizes(next,log,slots);
  const extra=pressure?.record===undefined?[]:[pressure.record];
  const current=measureEvidence({capture:next,log:raw(log),privateRecords:[...Object.values(slots),...extra]});
  assert.equal(current[3],total(actual)+extra.reduce((n,s)=>n+size(s)+1,0));
  tell({label,mid,attempt:book.attempt,binding:book.binding,capture:next,log:raw(log),slots:{...slots},actual,current});
  // Other retained obligations are priced together with this evidence.
  const held=pressure?.held??zero,sum=current.map((v,k)=>v+held[k]);
  try{requireCapacity(sum,book.ceiling);}
  catch{
   frozen=true;
   if(pressure)pressure.refused={label,total:sum,ceiling:book.ceiling,peak:book.peak};
   failBudget('remaining ceiling '+label);
  }
  const fits=coveringBranches(options,actual,current);
  if(!fits.length){
   frozen=true;
   const {point}=options[0];
   const short=fields.filter(k=>actual[k]>point.cost[k]).map(k=>k+' '+actual[k]+' / '+point.cost[k]);
   failBudget('underestimated '+label+' '+options[0].id+' '+(short.join(', ')||current));
  }
  const fit=fits.reduce((a,b)=>b.point.vector[3]<a.point.vector[3]?b:a);
  return {current,actual,fit};
 }
 function charge(kind,before,next,candidate='null',stage=false,lease=null,replacing=null){
  assert(!frozen&&book&&capture()===before,'MIX capacity: no live book');
  if(kind==='dispatch'){
   assert(lease,'MIX capacity: no dispatch gate');
   assert.equal(hash(next),book.digest);
   accounting.push(admit('dispatch'));
  }
  if(!['swap','genesis'].includes(kind))validate();
  if(kind==='investigate')book.scanning=true;
  const previous=book.ledger,last=JSON.parse(JSON.parse(next).events.at(-1));
  const stale=kind==='observe'&&book.stale&&last[12]===book.stale.attempt;
  // Always from the sealed forecast. No opened copy survives an answer.
  const applicable=()=>{
   const options=advance(stale?'stale-observe':kind,next,false);
   if(kind!=='integrate')return options;
   const wanted=chosen(options,candidate);
   assert(wanted.length,'MIX capacity: no applicable read');
   return wanted;
  };
  const options=applicable();
  if(!options.length)failBudget('unplanned append '+kind);
  // Calculate the append difference from the serialized component changes,
  // independently of the measured lengths of the two complete captures.
  const [delta,oldRows,newRows]=(()=>{
   const a=JSON.parse(before),b=JSON.parse(next);
   return [Object.keys(b).reduce((n,k)=>n+size(b[k])-size(a[k]),0),a.objects.length,b.objects.length];
  })();
  const oldBytes=length(before),newBytes=length(next);
  assert.equal(delta,newBytes-oldBytes);
  // While a new book replaces a closed one, both exist.
  const given=replacing?{replacing}:{candidate,replacement:raw([book.binding,empty,empty]),previous:next===before?'null':before};
  const take=options=>sample(kind,next,options,given);
  function initial(){try{return take(options);}catch(e){frozen=true;throw e;}}
  // The pending append keeps its measured lengths inside the cost book.
  const settle=({current,actual,fit},options)=>{
   assert(capture()===before&&book.ledger===previous,'stale cost ledger');
   const rest=options.map(({id,tail,gaps})=>[id,gaps.reduce((v,[,n])=>top(v,[0,0,0,n]),tail.reduce((v,p)=>top(v,p.vector),current)).map((x,k)=>x-current[k])]);
   const remaining=rest.reduce((v,[,r])=>top(v,r),zero);
   const peak=book.ceiling;
   let ceiling;
   try{ceiling=remainingCeiling(peak,current,remaining);}
   catch(error){frozen=true;throw error;}
   const {cost,vector}=fit.point;
   // The prediction was sealed at reservation. No value measured here
   // contributes to it.
   const predicted=vector[3],predictedAppend=cost.capture-oldBytes,predictedRows=vector[2]-oldRows;
   const measured=current[3],rows=newRows-oldRows;
   assert(measured<=predicted&&delta<=predictedAppend&&rows<=predictedRows,'MIX capacity: underestimated append');
   const exact=raw(actual)===raw(Object.fromEntries(Object.keys(actual).map(k=>[k,cost[k]])))&&raw(current)===raw(vector);
   const row=[kind,current,remaining,delta,hash(before),hash(next),lease,oldBytes,newBytes,
    {actual,rest,delta,measured,predicted,predictedAppend,predictedRows,branch:fit.id,exact,seal:book.seal,
     ceilingBefore:peak,ceilingAfter:ceiling,remeasured:stage,rows}];
   book.ledger=[book.binding,digits(current),digits(remaining)];
   book.ceiling=ceiling;
   const open=options.filter(o=>o.tail.length);
   place(book,open);
   // The paths served the second calculation at dispatch, or the exit.
   if(kind==='dispatch'||!open.length)book.plan=null;
   if(!open.length)book.window=fit.id;
   book.trace.points.push(row);
   witness?.push({booked:{binding:book.binding,attempt:stale?book.stale.attempt:book.attempt,kind,current,remaining,ceiling,seal:book.seal}});
   if(stale){
    row[9].closes=book.stale.binding;
    place(book.stale,[]);
    book.stale.plan=null;
    book.stale.ledger=[book.stale.binding,digits(current),empty];
   }
  };
  if(!stage)return settle(initial(),options);
  const lengths=packCost(initial().actual);
  staged={next,given};book.staged=lengths;
  return ()=>{
   validate();
   const measured=book.staged,options=applicable();
   staged=null;book.staged=blank;
   const now=take(options);
   assert.equal(packCost(now.actual),measured,'MIX capacity: evidence changed during await');
   settle(now,options);
  };
 }
 function intermediate(label,value){
  validate();
  const options=advance(label,capture(),true);
  if(!options.length){frozen=true;failBudget('unplanned intermediate '+label);}
  try{
   const {current,actual,fit}=sample(label,capture(),options,
    {candidate:'null',replacement:'null',previous:'null',temporary:raw(value)},true);
   book.trace.intermediate.push([label,current,actual,fit.id,fit.point.vector]);
   place(book,options);
  }catch(error){frozen=true;throw error;}
 }
 return Object.freeze({genesis,forecast,charge,gate,overtaking,frozen:()=>frozen,discard,ledger,validate,intermediate,scanAdmission,
  book:()=>raw([bookSlot(book),planSlot(book),raw(book.ledger),raw(book.open)]),peak:()=>[...book.peak]});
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
// Sequence of ticket transitions in one read, including both refused
// offers and the refused reuse. An extra transition does not fit.
const ticketStates=['prepared','issued','rejected-issued','rejected-issued','received','rejected-issued',
 'locking','scanning','consumed','rejected-locking'];
// A deviating scan may add bytes and rows. Both are bounded before the
// cooperative writer can install it, because every row costs its labels.
export const scanRows=256;
// Added rows per store. A row removed elsewhere is no compensation.
export function scanRowGrowth([own,foreign],[next,others]){
 const stores=([own,foreign])=>[...Object.entries(own),...foreign.map(([v,db])=>[physical(v),db])]
  .flatMap(([name,db])=>Object.entries(db).map(([store,rows])=>[raw([name,store]),rows.length]));
 const before=new Map(stores([own,foreign])),after=stores([next,others]);
 assert.deepEqual(after.map(([k])=>k),[...before.keys()],'MIX capacity: scan catalog');
 return after.reduce((n,[k,rows])=>n+Math.max(0,rows-before.get(k)),0);
}
// Upper bound of the read mismatch labels inside the notes, which are one
// JSON string within the private array. Each row has at most three labels.
export function labelBound(own,foreign,extra=0){
 const databases=[...Object.entries(own),...foreign.map(([v,db])=>[physical(v),db])],kinds=['missing','wrong key','swapped value'];
 const width=Math.max(...databases.flatMap(([,db])=>Object.values(db).map(r=>r.length)))+extra;
 const cost=(name,store)=>kinds.reduce((n,kind)=>n+size(raw([name==='registry'?name:name.slice(-4),store,width,kind]))-2+1,0);
 let bytes=0,most=0;
 for(const [name,db] of databases)for(const [store,rows] of Object.entries(db)){
  const one=cost(name,store);
  bytes+=rows.length*one;most=Math.max(most,one);
 }
 return bytes+extra*most;
}
// The encoded length a value adds inside a string that is encoded again.
const inner=x=>size(raw(x))-2;
// Append notes to a retained list of which only the length is known.
const listed=(bytes,notes)=>notes.reduce((n,x)=>n+inner(x)+Number(n>size('[]')),bytes);
const uuid='0'.repeat(36),digest='0'.repeat(64),wide=Number.MAX_SAFE_INTEGER;
// Every note of the controller that can appear next to a booking, with the
// widest value of each field. Epochs have the width of a safe integer.
export const longestSetup='retained-artifact-original/receipt';
const notes={
 setup:kind=>['synthetic setup',kind,'complete',1,digest,digest],
 refusedAck:['ACK denied: wrong journal, epoch, session, lost gate',uuid],
 burned:['stale approval burned',uuid,digest,digest],
 bound:['F3 bound read / copy, foreign, reuse and rehashed owner rejected',uuid,uuid],
 fresh:(epoch,result)=>['fresh full P',uuid,epoch,result],
 settled:['settled blocked / exact before and after',digest]
};
const modelRows=model=>{const [registry,...vaults]=JSON.parse(model);return {registry,vaults:new Map(vaults)};};
// First scan of one step: all databases of one owner, with every catalogued
// owner considered and each possible model.
function ownerScan(profiles,models){
 return Math.max(...models.flatMap(model=>{
  const {registry,vaults}=modelRows(model);
  return profiles.map(p=>size(raw({registry,...Object.fromEntries(p.domains.map(d=>[physical(d.vaultId),vaults.get(d.vaultId)]))})));
 }));
}
function counting(){
 const counted=new Map();
 return capture=>{
  if(!counted.has(capture)){
   const x=JSON.parse(capture);
   counted.set(capture,{length:length(capture),digest:hash(capture),vector:[x.events.reduce((n,s)=>{
    const e=JSON.parse(s);
    return n+(e[6]==='allocate'?e[13][0].filter(r=>r[1]==='intent').length:0);
   },0),x.events.length,x.objects.length]});
  }
  return counted.get(capture);
 };
}
const counterBytes=size(raw(['0'.repeat(64),empty,empty]));
const inventoried=['source','model','checks','samples','pending','draft','tickets','before','current','readback','target','flight','proposal'];
function commonCosts(now){
 const cost={debt:size(raw(now.debt??null)),ledger:counterBytes,open:size('null'),candidate:size('null'),
  replacement:counterBytes,previous:size('null'),temporary:size('null'),book:0,plan:0,log:size(now.log)};
 for(const k of inventoried)cost[k]=size(now[k]);
 for(const [k,v] of Object.entries(now.state))cost[k]=size(v);
 return cost;
}
const nothing=size('null'),inHand=scans=>size(raw(scans)),emptyHand=inHand([]);
// Contents between two points: the last original, whatever either point
// retains, no append in progress, and the scans in hand.
function gapCost(from,to,flight=emptyHand,change={}){
 const cost=Object.fromEntries(fields.map(k=>[k,Math.max(from.cost[k],to.cost[k])]));
 return {...cost,capture:from.cost.capture,candidate:nothing,replacement:nothing,previous:nothing,temporary:nothing,flight,...change};
}
// Fill in the length of the cost book itself. All its counters have a
// fixed width, so the second serialization has the same length.
function priceBook(result,attempt,step,route,suspended){
 result.gaps=result.branches.map(({id,points})=>[id,points.map(()=>[0,0])]);
 const sealed=sealForecast(result),nearest=pack(fields.map(()=>0))+pack([0]);
 // A window name is retained once the obligation is closed.
 const text=window=>size(raw([['0'.repeat(64),sealed,'0'.repeat(64),...empty,...empty,nearest,'--'.repeat(result.branches.length),
  attempt,step,route,window,step==='genesis'?null:'0'.repeat(64),0,pack([0,0,0,0,0,0]),blank],suspended]));
 const open=text(null);
 for(const {points} of result.branches)for(const p of points){p.cost.book=open;p.vector[3]=total(p.cost);}
 for(const [id,cost] of result.windows)cost.book=text(id==='suspended'?null:id);
 result.gaps=result.branches.map(({id,points})=>[id,points.map((p,i)=>{
  if(!i)return [emptyHand,0];
  const {gap={}}=p,cost=gapCost(points[i-1],p,gap.flight,gap.change);
  return [cost.flight,total({...cost,book:open})];
 })]);
 for(const {points} of result.branches)for(const p of points)delete p.gap;
 assert.equal(sealForecast(result).length,sealed.length);
 return result;
}
// Stock of genesis and binding. Nothing was opened, so the first line of
// the native log is predicted from the synthetic catalog.
function genesisForecast(capture,line,now){
 const known=counting()(capture),common={capture:known.length,...commonCosts(now),plan:size(raw([null,null]))};
 const catalog=JSON.parse(now.state.catalog),[,,profiles]=catalog;
 const at=(kind,change,gap)=>({kind,mid:false,digest:known.digest,cost:{...common,...change},vector:[...known.vector,0],gap});
 // Each owner compares its first scan. Then the next step begins.
 const own=ownerScan(profiles,[now.model]),scans=stepScans(profiles,[now.model]);
 const result=priceBook({branches:[{id:'bound',points:[at('genesis',{}),at('binding',{log:size([line])},{flight:own+2})]}],
  windows:[['bound',{...common,log:size([line]),replacement:nothing,before:own,flight:scans}]]},null,'genesis',null,null);
 return {...result,booking:branchBooking(result.branches[0].points[0].vector,result.branches,result.gaps)};
}
// A step holds its own scan while each other owner is compared. The two
// live owners divide the catalog, so together they hold every database.
function stepScans(profiles,models){
 return Math.max(...models.flatMap(model=>{
  const {registry,vaults}=modelRows(model);
  const scan=p=>({registry,...Object.fromEntries(p.domains.map(d=>[physical(d.vaultId),vaults.get(d.vaultId)]))});
  return profiles.flatMap((p,i)=>profiles.filter((q,j)=>j!==i&&!q.domains.some(d=>p.domains.some(e=>e.vaultId===d.vaultId)))
   .map(q=>inHand([scan(p),scan(q)])));
 }));
}
// Costs per branch, point and field. Known values are serialized. Random
// IDs and digests have the same encoded width as their placeholders.
// Unknown scans use a proven bound: canonical JSON contains no raw C0, so
// each further JSON string layer costs at most 2*n+2 for n encoded bytes.
function nativeForecast(before,prefix,paths,now,old){
 const {prior,foreign,profile,log,model,tickets,state,debt}=now,[noted0]=old.fixed,catalog=JSON.parse(state.catalog),[,,profiles]=catalog;
 const routes=new Map(paths),q=n=>2*n+2,count=counting();
 const D=routes.get('complete').at(-2),c=JSON.parse(D),dispatch=JSON.parse(c.events.at(-1));
 const [approval,name,delta]=dispatch[13],link=c.frontier[2],preparation=JSON.parse(c.events.at(-3)),proposal=preparation[13];
 const objects=new Map(c.objects),post=proposal[proposal.length===12?9:15];
 const target=name==='registry'?post:post.find(([v])=>physical(v)===name)[1];
 const successor={...prior,[name]:JSON.parse(objects.get(target))};
 const h0=raw(prior),h1=raw(successor);
 const recovered=state.identity!=='null';
 // Unique predicted captures, retained until the second calculation.
 const unique=[...new Set(paths.flatMap(([,list])=>list))];
 const plan=[before,unique,paths.map(([id,list])=>[id,list.map(s=>hash(s))])];
 for(const x of [unique,...plan[2].flatMap(r=>[r[1],r]),plan[2],plan])Object.freeze(x);
 const planned=size(raw([plan,old.plan])),spent=size(raw([null,old.plan])),closed=size(raw([null,null]));
 // The own proposal gets its attempt once it is allocated, and with it the
 // two fields of its payload that refer to it. Both forms are priced from
 // the predicted original, whichever form the driver holds right now.
 const [kept,running]=JSON.parse(now.proposal),own=running.at(-1),others=running.slice(0,-1);
 assert(own&&own[0]===dispatch[11],'MIX capacity: unknown proposal');
 const allocated=JSON.parse(JSON.parse(routes.get('complete')[0]).events.at(-1))[6]==='allocate',early=clone(proposal);
 if(allocated&&proposal.length===19){
  if(dispatch[11]==='admission')early[17]=null;
  if(dispatch[11]==='abandon-register')early[18][0]=JSON.parse(before).frontier;
 }
 const offered=(payload,attempt)=>size(raw([kept,[...others,[own[0],payload,own[2],attempt,own[4],own[5]]]]));
 const planned0={proposal:offered(early,null)},working={proposal:offered(proposal,allocated?dispatch[12]:null)};
 const left=size(raw([kept,others])),idle=size(raw([kept,[]]));
 const common={...commonCosts(now),...working,checks:noted0,open:debt?size(raw(old.ledger)):nothing,plan:planned};
 // The other live owner scans its own vaults with the shared registry.
 const other=registry=>({...Object.fromEntries(foreign.map(([v,db])=>[physical(v),db])),registry});
 // digest null means that only the scan inside this capture is unknown.
 function point(kind,capture,change,{exact=true,mid=false,rows=0,gap}={}){
  const known=count(capture),cost={capture:known.length,...common,...change};
  assert.deepEqual(Object.keys(cost).sort(),[...fields].sort(),'MIX capacity: incomplete forecast');
  const [i,e,o]=known.vector;
  return {kind,mid,digest:exact?known.digest:null,cost,vector:[i,e,o+rows,0],gap};
 }
 // After a completed recovery the controller records its refused ACK
 // variants once, between allocation and prepare. Each of them scans the
 // inventory again, as does the acknowledgement itself.
 const refused=recovered?{checks:listed(noted0,[notes.refusedAck])}:{};
 const again=recovered?{flight:Math.max(inHand([prior,other(prior.registry)]),inHand([prior,prior]))}:undefined;
 // The computed target of the controller is a candidate from the prepare
 // until its bytes are part of the pending record.
 const aimed={target:size(h1)},current={current:size(h0)};
 const swap=point('swap',before,{...planned0,...(old.fixed[1]?{replacement:old.fixed[1]}:{})});
 const appended=(path,denied=false)=>[swap,...path.map((capture,i)=>{
  const e=JSON.parse(JSON.parse(capture).events.at(-1)),kind=e[6]==='allocate'?'reserve':e[6];
  return point(kind,capture,{previous:size(path[i-1]??before),...(kind==='reserve'?planned0:{}),
   ...(kind!=='reserve'?refused:{}),...(['approve','dispatch'].includes(kind)&&!denied?aimed:{}),...(kind==='dispatch'?current:{})},
   {gap:kind==='prepare'?again:kind==='dispatch'?again??{flight:inHand([prior,other(prior.registry)])}:undefined});
 })];
 const waiting=(terminal,classification=null,unproved=null,subject=null)=>
  size(raw([D,preparation,h0,h1,link,terminal,classification,unproved,subject]));
 // Dispatch releases the paths and moves the target into pending.
 const sent={plan:spent,target:nothing};
 const branches=[],windows=[],[,...vaults]=JSON.parse(model);
 const after=raw([name==='registry'?successor.registry:JSON.parse(model)[0],...vaults.map(([v,db])=>[v,physical(v)===name?successor[name]:db])]);
 const models=[model,after],firstScan=ownerScan(profiles,models),scans=stepScans(profiles,models);
 // A suspended owner resumes after every exit of the overtaking step. Its
 // first scan returns and it scans once more before it is refused.
 const waited=registry=>({...debt.before,registry});
 const resumed=registry=>debt?{before:size(raw(debt.before)),current:size(raw(waited(registry)))}:{};
 const resuming=registry=>debt?inHand([waited(registry),{...prior,registry}]):0;
 // Between two bookings the controller may adopt the committed model,
 // add its named notes and start the next operation.
 function settle(id,{cost},change={},added=[]){
  windows.push([id,{...cost,model:Math.max(size(model),size(after)),before:Math.max(firstScan,resumed(prior.registry).before??0),
   current:Math.max(resumed(prior.registry).current??0,resumed(successor.registry).current??0,nothing),readback:nothing,target:nothing,
   flight:Math.max(scans,resuming(prior.registry),resuming(successor.registry)),checks:listed(cost.checks,added),proposal:Math.min(cost.proposal,left),
   candidate:nothing,previous:nothing,replacement:nothing,temporary:nothing,draft:nothing,plan:spent,...change}]);
 }
 const done={pending:nothing};
 for(const [id,path] of paths){
  const denied=id==='not-dispatched',points=appended(path,denied);
  if(denied){branches.push({id,points});settle(id,points.at(-1),{...done,...working});continue;}
  points.pop();
  const known={...current,plan:spent,...refused};
  const write=terminal=>[...log,raw([link,name,{image:prior[name],outcome:terminal,requests:delta.length,revoked:false}])];
  // The answer of the write, the readback and the other owner. The write
  // is in hand until its line is part of the log.
  const answers=(terminal,actual)=>({change:sent,flight:Math.max(inHand([{image:prior[name],outcome:terminal,requests:delta.length,revoked:false}]),
   inHand([actual]),inHand([other(actual.registry)]))});
  if(id==='unknown'){
   // The event stays silent about the terminal. The retained native log
   // and the readback scan do not, so both terminals have their own costs.
   for(const terminal of ['abort','complete']){
    const actual=terminal==='complete'?successor:prior;
    const last=point('observe',path.at(-1),{...known,previous:size(D),pending:waiting(null),log:size(write(terminal)),
     readback:size(raw(actual))},{gap:answers(terminal,actual)});
    branches.push({id:id+'-'+terminal,points:[...points,last]});settle(id+'-'+terminal,last,done);
   }
   continue;
  }
  const complete=id==='complete',actual=complete?successor:prior,written=write(id),read=[...written,raw([link,actual])];
  const both={...known,pending:waiting(null),readback:size(raw(actual))};
  points.push(point('observe',path.at(-1),{...both,log:size(written),previous:size(D)},{gap:answers(id,actual)}));
  points.push(point('readback',path.at(-1),{...both,log:size(read)}));
  const change={...done},burned=[];
  if(complete)change.plan=closed;
  if(debt&&complete){
   const last=JSON.parse(path.at(-1)),a=debt.event;
   const event=['pwa-core','h1-mix-fixture-event',1,last.frontier[0],last.events.length,last.frontier[2],
    'observe',...a.slice(7,13),[debt.prep,'not-dispatched',hash(successor.registry),a[13][4],a[13][2]]];
   last.events.push(raw(event));
   last.frontier=[event[3],event[4],hash(event),last.events.length];
   points.push(point('stale-observe',raw(last),{log:size(read),previous:size(path.at(-1)),plan:spent,proposal:left,
    model:size(raw([successor.registry,...vaults])),...resumed(successor.registry)},{gap:{flight:resuming(successor.registry),change:{pending:nothing,readback:nothing}}}));
   burned.push(notes.burned);
  }
  branches.push({id,points});settle(id,points.at(-1),change,burned);
 }
 // One lost answer per terminal. The exact reads, the unproved read, a
 // bounded deviation, the contradiction of V-1 and a refused request are
 // separate branches with their own costs and their own intermediates.
 const start=appended(routes.get('complete').slice(0,-1));
 for(const terminal of ['abort','complete']){
  const actual=terminal==='complete'?successor:prior,opposite=terminal==='complete'?h0:h1;
  // A lost abort is always the revoked writer.
  const tx={image:prior[name],outcome:terminal,requests:delta.length,revoked:terminal==='abort'},written=[...log,raw([link,name,tx])];
  const own={frontier:c.frontier,scope:dispatch[7],intent:dispatch[9],vs:dispatch[10],
   attempt:dispatch[12],link,session:dispatch[8],read:dispatch[12],prior:h0,
   successor:h1,profile,locks:sessionLockNames(profile)};
  const lost={plan:spent,pending:waiting(terminal),log:size(written),before:nothing,current:nothing,proposal:idle};
  const ids=[dispatch[8],wide,link,dispatch[8],dispatch[12]];
  const rows=[...foreign.map(([v,db])=>[v,hash(db)]),...dispatch[10].map(v=>[v,hash(prior[physical(v)])])];
  const reader=(source,lease,result)=>size(raw([9,rows,source,lease,result,profile,own.locks]));
  const identified={...lost,identity:size(raw(ids)),dispatch:size(raw(dispatch)),reader:reader(null,null,null)};
  // The write answer, and a suspended owner that first resumes in vain.
  const lostGap={gap:{change:sent,flight:Math.max(inHand([tx]),resuming(actual.registry))}};
  const investigated=change=>point('investigate',D,{...lost,...change,...resumed(actual.registry)},lostGap);
  function reading(scan,bounded,setup){
   const {prepare,bytes}=continuation({...own,foreign:raw(foreign)},c.frontier,scan);
   const subject={...own,prepare,foreign:raw(foreign)},description=raw(subject),part=JSON.parse(bytes),table=new Map(objects);
   for(const [h,value] of part.objects){
    if(table.has(h))assert.equal(table.get(h),value);
    table.set(h,value);
   }
   const candidate=raw({...c,events:[...c.events,...part.events],objects:[...table].sort(([x],[y])=>x<y?-1:1),frontier:part.frontier});
   const ticket={subject:description,mode:'read-only',decision:'allow'},result=JSON.parse(part.events[3])[13].at(-1);
   const readProof=raw([link,part.events,dispatch[8],wide,scan,null]);
   checkReadInventory({capture:candidate,log:raw([...written,description,scan,bytes]),privateRecords:[prefix,
    D,h0,h1,description,bytes,raw(scan),raw([link,part.events,dispatch[8],4,scan,null]),raw(ticket)]},{privateRecords:[prefix]},D);
   // Only a deviating scan is unknown. Its bytes are bounded before the
   // cooperative writer can install it, then once per string layer.
   const s0=bounded?length(raw([actual,foreign]))+scanGrowth:0,one=bounded?q(s0):0,two=bounded?q(one):0,three=bounded?q(two):0;
   const more=bounded?dispatch[10].length+2:0;
   // Escaped bytes of a string add up over its parts. Each further row
   // costs its own encoding plus one comma.
   const added=ticketStates.map(s=>size(raw(raw([s,description,s==='prepared'?null:ticket])))-2+1);
   const ticketRows=n=>size(tickets)+added.slice(0,n).reduce((a,b)=>a+b,0)-Number(tickets==='[]');
   const draft=n=>size(raw([subject,part.events.slice(0,n),n===4?part.objects:part.objects.slice(0,2)]))+(n===4?two:0);
   const before=listed(noted0,setup),base={...identified,checks:before};
   const held=size(raw(ticket)),text=size(raw(description));
   // The scans in hand while the read compares both owners. The registry
   // is part of each scan, so a deviation can be in hand twice.
   const inventory=inHand([actual,other(actual.registry)])+2*one,comparing={gap:{flight:inventory}};
   const mid=(kind,n,cost,more)=>point(kind,D,{...base,draft:draft(n),...cost},{mid:true,...more});
   const allowed={subject:size(raw(subject)),reader:reader(proposal.length===19,null,null),ticket:held};
   const seen={...allowed,scan:size(raw(scan))+two};
   const passed={...seen,reader:reader(proposal.length===19,wide,null)};
   const ticketAt=(i,n,cost)=>mid('ticket '+ticketStates[i],n,{...cost,tickets:ticketRows(i+1)});
   // Exact notes for a known scan, one bound per row for a deviation.
   const denial=['integration denied: missing, copied, substituted, forged, foreign, stale frontier',result];
   const integrated=['integrated '+dispatch[11],result,link,link];
   const labels=scan===null?[]:[['M12 read proof mismatches',bounded?[]:readLabels(...JSON.parse(scan))]];
   const noted=rows=>listed(before,[...labels,denial,...rows])+(bounded?labelBound(actual,foreign,scanRows):0);
   const done={...passed,draft:nothing,capture:length(candidate)+one,tickets:ticketRows(10),events:size(raw(part.events)),
    proof:size(raw(readProof))+three,reader:reader(proposal.length===19,wide,result)};
   // The candidate stays with the controller until the read is closed.
   const holding={flight:scan===null?emptyHand:inventory,change:{temporary:size(raw(bytes))+three}};
   const later={exact:false,rows:more,gap:holding};
   const last=point('read',candidate,{...lost,...identified,...done,log:size([...written,description,scan,bytes])+one+two,
    pending:waiting(terminal,result,scan===null?description:null,subject),checks:noted([integrated])},later);
   // A fresh owner may add its own attestation to the retained proof.
   const attest=[dispatch[8],wide,link,dispatch[8],dispatch[7],dispatch[10]];
   const exits=result==='blocked'?{change:{},added:[notes.bound,...(scan===null?[]:[notes.settled])]}:
    {change:{proof:size(raw(raw([link,part.events,dispatch[8],wide,scan,attest]))),successor:size(raw([profile,own.locks,false,[...ids,uuid]])),
     flight:inHand([actual,actual,other(actual.registry)])},added:[notes.bound,notes.fresh(wide,result)]};
   return {last,exits,
    until:[...start,investigated({checks:before}),
     ticketAt(0,1,{...allowed,ticket:text}),
     point('authority',D,{...base,...allowed,ticket:text,draft:draft(1),tickets:ticketRows(1)}),
     ...[1,2,3,4,5].map(i=>ticketAt(i,1,allowed)),
     ...[6,7].map(i=>ticketAt(i,2,allowed)),
     ...(scan===null?[]:[mid('scan',2,{...seen,tickets:ticketRows(8)},comparing),
      mid('repeat',2,{...seen,tickets:ticketRows(8),temporary:size(raw(scan))+two},comparing)]),
     ticketAt(8,2,seen),
     point('settle',D,{...base,...passed,draft:draft(2),tickets:ticketRows(9)})],
    published:[ticketAt(9,2,passed),
     mid('quartet',4,{...passed,tickets:ticketRows(10),temporary:size(raw([part.events,scan,bytes]))+two+three},{gap:{change:holding.change}}),
     point('integrate',candidate,{...base,...done,draft:draft(4),previous:size(D),candidate:size(bytes)+two,
      temporary:size(raw(bytes))+three,checks:noted([])},later),last],
    conflict(contradiction){
     const known={...passed,conflict:size(raw(contradiction))};
     return [point('contradiction',D,{...base,...known,draft:draft(2),tickets:ticketRows(9)}),ticketAt(9,2,known)];
    }};
  }
  const prepared=reading(null,false,[]);
  const refusal=[...start,investigated({}),point('refusal',D,{...identified,
   draft:prepared.until.find(p=>p.kind==='authority').cost.draft})];
  branches.push({id:terminal+'/refusal',points:refusal});settle(terminal+'/refusal',refusal.at(-1));
  const drift=structuredClone(foreign);
  drift[0][1]['vault-record']=[];
  for(const [kind,scan,bounded] of [['unproved',null,false],['read',raw([actual,foreign]),false],['drift',raw([actual,drift]),true]]){
   const {until,published,last,exits}=reading(scan,bounded,bounded?[notes.setup(longestSetup)]:[]);
   branches.push({id:terminal+'/'+kind,points:[...until,...published]});settle(terminal+'/'+kind,last,exits.change,exits.added);
  }
  const {until,conflict}=reading(raw([JSON.parse(opposite),foreign]),false,[notes.setup('opposite')]);
  const points=[...until,...conflict(raw([link,terminal,terminal==='complete'?'prior':'successor']))];
  branches.push({id:terminal+'/contradiction',points});settle(terminal+'/contradiction',points.at(-1));
 }
 // An approved group stage may wait for one booking of the other owner.
 const allowed=branches.find(b=>b.id==='complete').points.find(p=>p.kind==='approve');
 settle('suspended',allowed,{...working,plan:planned,debt:size(raw({event:preparation,prep:hash(preparation),before:prior,after:successor,
  approval,delta}))});
 const e=dispatch,result=priceBook({branches,windows},e[12],e[11],debt?'stage/registry/'+e[11]+'/stale':null,old.book);
 const base=point('base',before,planned0);
 delete base.gap;
 base.cost.book=branches[0].points[0].cost.book;base.vector[3]=total(base.cost);
 return {D,plan,...result,booking:branchBooking(base.vector,branches,result.gaps)};
}
// Labels of the controller's mismatch probe for one known scan.
export function readLabels(own,foreign){
 const labels=[];
 for(const [name,db] of [...Object.entries(own),...foreign.map(([v,x])=>[physical(v),x])])
  for(const [store,rows] of Object.entries(db))rows.forEach((row,i)=>{
   for(const kind of ['missing','wrong key',...(rows.some(r=>r[1]!==row[1])?['swapped value']:[])])
    labels.push([name==='registry'?name:name.slice(-4),store,i,kind]);
  });
 return labels;
}

// Allocation-only host. No transition or storage capabilities. Every append
// passes the same genesis and semantic replay as verifyMixAllocationPrefix.
// After replay rejection discard the tracker (accept mutates private sets).
async function allocationPrefixHost(base,inputs){
 if(inputs.environment||inputs.capacityAdmission)fail();
 const original=base.snapshot(),owners=new WeakMap(),profiles=clone(inputs.profiles);
 const genesis=await verifyMixAllocationPrefix(base.snapshot(),original);
 const replay=createMixAllocationReplay(profiles,genesis.excludedIds);
 const length=x=>Buffer.byteLength(raw(x));
 let vector=requireCapacity([0,1,original.objects.length,length(original)+4]);
 let locked=false,failed=false;
 return Object.freeze({
  bindOwner(profile,session){
   const owner=base.bindOwner(profile,session);
   owners.set(owner,clone([session,[profile.scopeId,profile.profileId,profile.roleId],
    profile.required.map(ref=>profile.domains.find(d=>d.domainRef===ref).vaultId)]));
   return owner;
  },
  snapshot:()=>raw(original),
  vector:()=>[...vector],
  async verify(supplied){
   if(locked)fail();
   locked=true;
   try{
    const proof=await verifyMixAllocationPrefix(JSON.parse(supplied),original);
    assert.deepEqual(replay.proof().allocations,proof.allocations);
    assert.deepEqual(vector,[proof.intentCount,proof.eventCount,original.objects.length,Buffer.byteLength(supplied)+4]);
    return proof;
   }finally{locked=false;}
  },
  async reserve(owner,intent,batch,step='plan'){
   if(locked||failed||!owners.has(owner))fail();
   locked=true;
   try{
    const [session,scope,vs]=owners.get(owner),prev=original.frontier,seq=prev[3];
    const attempt=crypto.randomUUID(),list=clone(batch);
    assert.deepEqual(list,batch);
    const tuple=['pwa-core','h1-mix-fixture-event',1,prev[0],seq,prev[2],'allocate',
     scope,session,intent,vs,step,attempt,[list,prev]];
    const event=raw(tuple),frontier=[prev[0],seq,await mixHash(event),seq+1];
    const next=requireCapacity([vector[0]+Number(list.some(x=>x[1]==='intent')),seq+1,vector[2],
     vector[3]+1+length(event)+length(frontier)-length(prev)]);
    try{replay.accept(tuple,prev);}catch(error){failed=true;throw error;}
    original.events.push(event);
    original.frontier=frontier;
    vector=next;
    return attempt;
   }finally{locked=false;}
  }
 });
}
