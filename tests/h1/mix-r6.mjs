import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compareCategories} from './mix-transition-host.js';
import {requireCapacity} from './mix-r3.mjs';

export const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const orders=Object.freeze(['AB','BA','stale']);
export const applicable=pos=>pos.phase==='admission'?['BA']:orders;
const digest=x=>assert.match(x,/^[a-f0-9]{64}$/);

// Missing observations can never promote a row. A malformed observation
// fails separately, even if another order has not yet been supplied.
export function classify(pos,row,records){
 const missing=new Set(applicable(pos));
 const key=row.key,baseline=pos.id+'/'+row.outcome+'/intact';
 const evidence=[];
 for(const {trial:r,control:c,controlHash} of records){
  assert(missing.delete(r.order),'duplicate or impossible order');
  assert.equal(r.key,key);
  assert.equal(c.key,baseline);
  assert.equal(sha(c),controlHash);
  assert.notEqual(c.context,r.context);
  assert.equal(c.refusal,false);
  assert.equal(c.originalDB,true);
  assert.equal(c.after,c.baseline);
  assert.equal(c.baseline,c.final);
  assert.equal(c.recoveryWrites,0);
  assert.equal(c.unauthorizedWrites,0);
  assert.equal(c.recoveryDispatches,0);
  if(r.unreachable){
   assert.equal(r.after,c.after);
   assert.equal(r.originalDB,true);
   assert.equal(r.order,c.order);
   assert.equal(r.dispatches,c.dispatches);
   assert.equal(r.recoveryWrites,0);
   const {rows,unreachable}=r.unreachable;
   const index=['own-index','foreign-index'].includes(row.challenge);
   assert(index||['missing-artifact','retained-artifact'].includes(row.challenge),'invalid N/A');
   const present=index?row.control==='unexpected':row.challenge==='retained-artifact';
   assert.equal(unreachable,present?'present':'absent');
   if(index){
    const absent=row.challenge==='own-index'&&(row.outcome==='abort'?pos.phase==='admission':
     ['retire','abandon-retire'].includes(pos.phase));
    assert.equal(present,!absent);
    assert(row.control);
   }
   const stores=index?['unresolved-index']:row.control?[row.control==='stage'?'staged-candidate':'receipt']:
    ['staged-candidate','receipt'];
   assert.equal(rows.length,stores.length*(index||pos.mode!=='group2'?1:2));
   for(const [db,k,count,key] of rows){
    assert(stores.includes(k)&&Number.isSafeInteger(count)&&count>=0);
    assert.equal(count>0,present);
    const image=c.inventory.find(([n,s])=>db===n&&s===k);
    assert.equal(index?Number(image[2].includes(key)):image[2],count);
   }
   evidence.push({order:r.order,na:unreachable,trial:sha(r),controlHash});
   continue;
  }
  for(const name of ['order','before','after','seed','lead','dispatches','targetEvent','delta','writes'])
   assert.deepEqual(r[name],c[name],name);
  for(const x of [c,r]){
   digest(x.context);
   for(const k of ['before','after','baseline','final'])digest(x[k]);
   assert.equal(x.originalDB,true);
   assert.equal(x.seed,3);
   assert.equal(x.dispatches,pos.at+pos.prefix.length+2);
   assert.equal(x.stale.length,Number(x.order==='stale'));
   assert.equal(x.before===x.after,row.outcome==='abort');
   assert.equal(x.delta.length===0,row.outcome==='abort');
   assert(x.targetEvent>0&&x.writes.length>0);
   assert.equal(x.measuredWrites,x.writes.length);
   assert.deepEqual(x.dbDiff,{target:x.delta,intervention:x.intervention,recovery:[]});
   assert.equal(x.final,x.baseline);
   assert.equal(x.recoveryDispatches,0);
   assert.equal(x.recoveryWrites,0);
   assert.equal(x.unauthorizedWrites,0);
   const blocked=row.outcome==='unproved'||(x===r&&row.challenge!=='intact');
   assert.equal(x.first,blocked?'blocked':row.outcome==='abort'?'prior':'successor');
   assert.equal(x.firstDeviation,blocked?x.resolveEvent:null);
   const refusal=x===r&&['original','attestation','owner','gate','frontier','target'].includes(row.challenge);
   assert.equal(x.refusal,refusal);
   if(x.contradiction){
    assert(blocked&&!refusal&&row.outcome!=='unproved');
    assert.deepEqual(JSON.parse(x.contradiction).slice(1),row.outcome==='abort'?['abort','successor']:['complete','prior']);
   }
   assert.equal(x.resolveEvent,x.targetEvent+(refusal||x.contradiction?0:4));
   assert(x.accounting.every(b=>['reserve','dispatch'].includes(b.point)));
   assert.equal(x.accounting.filter(b=>b.point==='dispatch').length,x.dispatches);
   assert.equal(x.accounting.filter(b=>b.point==='reserve').length,x.dispatches+x.stale.length);
   const attempts=new Map(),dispatched=new Set();
   for(const b of x.accounting){
    digest(b.binding);
    assert.equal(b.masks,15);
    assert(b.branches.length>=8&&b.points.length);
    requireCapacity(b.peak);
    if(b.point==='reserve'){
     assert(!attempts.has(b.binding));
     attempts.set(b.binding,b);
    }else{
     assert(!dispatched.has(b.binding));
     dispatched.add(b.binding);
     const reservation=attempts.get(b.binding);
     assert(reservation);
     assert.deepEqual(b.peak,reservation.peak);
     assert.deepEqual(b.points,reservation.points);
     assert.deepEqual(b.branches,reservation.branches);
     assert(b.points.some(p=>p[0]==='dispatch'));
    }
    for(const [kind,actual,remaining,delta,from,to,gate,oldBytes,newBytes,detail] of b.points){
     digest(from);digest(to);
     assert(Number.isSafeInteger(oldBytes)&&Number.isSafeInteger(newBytes)&&oldBytes>0&&newBytes>0);
     assert.equal(delta,newBytes-oldBytes);
     if(['reserve','prepare','dispatch','observe','integrate'].includes(kind))
      assert(Number.isSafeInteger(gate)&&gate>0);
     requireCapacity(actual,b.peak);
     if(detail){
      assert.equal(detail.delta,delta);
      assert.equal(detail.measured,detail.predicted);
      compareCategories(b.limits,detail.actual);
      assert.deepEqual(remaining,detail.rest.reduce((v,[,r])=>v.map((x,k)=>Math.max(x,r[k])),[0,0,0,0]));
      requireCapacity(actual.map((x,k)=>x+remaining[k]),b.peak);
     }else assert.deepEqual(remaining,b.peak.map((v,i)=>v-actual[i]));
    }
   }
   const terminal=x.accounting.at(-1).points.map(p=>p[0]);
   const suffix=x.contradiction?['dispatch','investigate','authority','settle','contradiction']:refusal?['dispatch','investigate','refusal']:
    ['dispatch','investigate','authority','settle','integrate','read'];
   assert.deepEqual(terminal.slice(-suffix.length),suffix);
  }
  assert.equal(c.baseline,c.after);
  assert.deepEqual(c.intervention,[]);
  if(row.challenge==='intact'&&!row.control)assert.equal(r.after,r.baseline);
  else assert.equal(r.probe,row.control??row.challenge);
  if(['own','foreign','mixed','own-index','foreign-index','retained-artifact','missing-artifact'].includes(row.challenge)){
   assert.equal(r.intervention.length,row.challenge==='mixed'?2:1);
   assert.notEqual(r.after,r.baseline);
  }
  evidence.push({order:r.order,trial:sha(r),controlHash,firstDeviation:r.firstDeviation,
   dbDiff:r.dbDiff,dispatches:r.dispatches,measuredWrites:r.measuredWrites});
 }
 return missing.size?{status:'NOT RUN',reason:'missing trial/control '+[...missing].join(','),evidence}:
  evidence.every(e=>e.na)?{status:'N/A',reason:evidence[0].na,evidence}:
  {status:'PASS',reason:null,evidence};
}
