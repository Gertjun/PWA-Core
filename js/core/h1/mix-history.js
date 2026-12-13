// Only called on inventories derived from the verified genesis and exact observed deltas.
import {mixHash} from './mix-evidence-prefix.js';
import {decodeMixedWitness} from './completion-witness.js';
import {snapshotDigest} from './snapshot-codec.js';
const raw=JSON.stringify;
const fail=()=>{throw new Error('H1 MIX-historie niet bevestigd.');};
const check=(x,y)=>{if(raw(x)!==raw(y))fail();};
const order=([a],[b])=>raw(a)<raw(b)?-1:1;
export const lookup=(rows,key)=>rows.find(([k])=>raw(k)===raw(key))?.[1]??null;
export const pointer=anchor=>anchor===null?null:JSON.parse(anchor).slice(-3);
export const anchorsFor=(reg,scope,vaults)=>[lookup(reg['scope-anchor'],scope),vaults.map(v=>[v,lookup(reg['vault-anchor'],v)])];

// Check both directions before any kind-specific inspection, even with live B.
export function checkLive(reg,live,read){
 const rows={journal:[],'source-intent':[],'unresolved-index':[]},owners=new Set(),vaults=new Set();
 for(const [id,x] of live){
  const scope=x.binding[0][0];
  if(owners.has(scope))fail();owners.add(scope);
  rows[x.source?'source-intent':'journal'].push([id,read(x.currentJournalHash)]);
  for(const [v,value] of x.index){
   if(vaults.has(v))fail();vaults.add(v);rows['unresolved-index'].push([v,value]);
  }
 }
 for(const k of Object.keys(rows))check(reg[k],rows[k].sort(order));
}
export function admitPlan(admission,reg,live,read,store,plan,p){
 checkLive(reg,live,read);
 if([...live.values()].some(x=>x.binding[0][0]===p.scopeId))fail();
 // The existing parser checks only the incoming prepared tuple. Progressed
 // intents have already been replayed and never masquerade as prepared.
 const q=admission.check({journal:[],'source-intent':[],'unresolved-index':[],'abandon-progress':[]},store,plan,p);
 if(q.rows.some(([v])=>lookup(reg['unresolved-index'],v)!==null))fail();
 return q;
}

// Fold committed finalizations in their original observation order. Requiring
// both incoming pointers to equal their independently derived heads also
// excludes forward references, forks, cycles and disconnected predecessors.
export async function auditHistory({reg,live,read,profiles,genesis,physical,finalized,abandoned}){
 checkLive(reg,live,read);
 const catalog=new Map(profiles.map(p=>[raw([p.scopeId,p.profileId,p.roleId]),p]));
 const scopes=new Map(),vaults=new Map(),receipts=new Map(),cursors=new Map(),records=new Map();
 for(const [v,h] of genesis[3]){
  const record=read(h)['vault-record'][0][1];
  records.set(v,[record.revision,await snapshotDigest(record.snapshot),record.migrationId]);
  receipts.set(v,[]);
 }
 const ids=new Set();
 for(const id of finalized){
  const bytes=lookup(reg['completion-witness'],id),w=decodeMixedWitness(bytes,catalog);
  const scope=w.slice(3,6),key=raw(scope),digest=await mixHash(bytes);
  if(ids.has(id)||w[6]!==id)fail();ids.add(id);
  check(w[10],scopes.get(key)??null);scopes.set(key,[w[11],id,digest]);
  const g=JSON.parse(lookup(reg['completion-progress'],id));
  if(g[5]!==digest||(g[6]==='retired')===live.has(id))fail();
  for(const d of w[12]){
   const v=d[1],[old,prev,migration]=records.get(v);
   check(d[11],vaults.get(v)??null);
   if(d[3]!==old||d[3]===d[4]&&d[6]!==prev)fail();
   records.set(v,[d[4],d[6],migration]);vaults.set(v,[d[12],id,digest]);
   if(w[7]==='source-import'){
    receipts.get(v).push([d[2],d[9]]);cursors.set(v,d[10]);
   }
  }
 }
 for(const k of ['completion-progress','completion-witness'])check(reg[k].map(r=>r[0]),[...ids].sort());
 for(const [k,map] of [['scope-anchor',scopes],['vault-anchor',vaults]]){
  if(reg[k].length!==map.size)fail();
  for(const [key,value] of reg[k])check(pointer(value),map.get(k==='scope-anchor'?raw(key):key));
 }
 for(const k of ['abandon-progress','abandon-witness'])check(reg[k].map(r=>r[0]),[...abandoned].sort());
 check(reg['abandon-archive'].map(r=>r[0]),abandoned.filter(id=>!live.has(id)).sort());
 for(const [id,x] of live){
  if(ids.has(id))continue;
  const j=JSON.parse(read(x.currentJournalHash));
  for(const [i,v] of x.binding[3].entries()){
   const [old,prior,migration]=records.get(v);
   if(x.source){
    check([j[19],j[21],j[20]],[old,prior,migration]);
    if(x.promoted){
     records.set(v,[j[23],j[24],migration]);receipts.get(v).push([j[5],await mixHash(x.sourceReceipt)]);
     cursors.set(v,await mixHash(x.cursor));
    }
   }else{
    const d=j[10][i];
    check([d[4],await snapshotDigest(read(x.baselines[i][1])),d[5]],[old,prior,migration]);
    if(x.promotedDomains?.has(i))records.set(v,[d[7],d[11],migration]);
   }
  }
 }
 for(const [v,h] of physical){
  const inv=read(h),r=inv['vault-record'][0][1];
  check([r.revision,await snapshotDigest(r.snapshot),r.migrationId],records.get(v));
  check(await Promise.all(inv['source-receipt'].map(async([op,s])=>[op,await mixHash(s)])),receipts.get(v).sort(order));
  check(await Promise.all(inv['source-cursor'].map(([,s])=>mixHash(s))),cursors.has(v)?[cursors.get(v)]:[]);
 }
 return Object.freeze({completionOrder:Object.freeze([...finalized]),abandonOrder:Object.freeze([...abandoned]),liveCount:live.size});
}
