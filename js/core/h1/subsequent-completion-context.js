// Shared subsequent-completion context for the isolated synthetic path.
// Exact trusted pre-admission snapshot is fixture provenance, not actual
// independent authority, process-loss dispatch proof or rollback protection.
import {verifyRetiredInventory} from './retired-history.js';
import {projectCompletionWitness} from './completion-witness.js';
import {requireVerifiedProfile} from './profile.js';
const stores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=()=>{throw new Error('H1-vervolgafsluiting geblokkeerd; expliciete controle vereist.');};
const ordered=rows=>[...rows].sort(([a],[b])=>JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0);
function put(rows,k,v){return ordered([...rows.filter(([a])=>!eq(a,k)),[k,v]]);}
export function createSubsequentCompletionContext({profile,profiles,preparedJournal,terminalJournal,baselineRaw,
 retiredSnapshotRaw,expectedScopeAnchor,expectedVaultAnchors,firstScope}){
 const p=requireVerifiedProfile(profile);
 if(typeof retiredSnapshotRaw!=='string'||typeof firstScope!=='boolean'||(expectedScopeAnchor===null)!==firstScope||
  (!firstScope&&typeof expectedScopeAnchor!=='string')||!Array.isArray(expectedVaultAnchors)||
  expectedVaultAnchors.length!==p.required.length||Array.from(expectedVaultAnchors).some(a=>typeof a!=='string'))fail();
 const prior=JSON.parse(retiredSnapshotRaw),catalog=Object.freeze([...profiles]);
 if(!prior||Object.getPrototypeOf(prior)!==Object.prototype||!eq(Object.keys(prior),stores)||
  JSON.stringify(prior)!==retiredSnapshotRaw||stores.some(n=>!Array.isArray(prior[n])))fail();
 const j=JSON.parse(preparedJournal),terminal=JSON.parse(terminalJournal),baseline=JSON.parse(baselineRaw),intentId=j[3],
  scope=[p.scopeId,p.profileId,p.roleId],vaultIds=p.required.map(ref=>p.domains.find(d=>d.domainRef===ref).vaultId);
 const vaultAnchors=[...expectedVaultAnchors];
 const historicalIds=new Set(),planIds=[j[3],j[4],terminal[4],...j[10].flatMap(d=>[d[1],d[6],d[7]])];
 for(const [,raw] of prior['completion-witness']){
  const w=JSON.parse(raw);
  for(const id of [w[6],w[8],w[11],...w[12].flatMap(d=>[d[2],d[3],d[4],d[12]])])historicalIds.add(id);
 }
 for(const [,raw] of prior['completion-progress'])historicalIds.add(JSON.parse(raw)[4]);
 function freshRevision(rev,...others){
  if(historicalIds.has(rev)||planIds.includes(rev)||j[10].some(d=>rev===d[4]||rev===d[5])||others.includes(rev))fail();
 }
 async function verifyPrior(){
  await verifyRetiredInventory(prior,catalog);
  if(prior['completion-witness'].length>=256||
   (prior['scope-anchor'].find(([k])=>eq(k,scope))?.[1]??null)!==expectedScopeAnchor||
   new Set(planIds).size!==planIds.length||planIds.some(k=>historicalIds.has(k)||j[10].some(d=>k===d[4]||k===d[5])))fail();
  for(const [i,vault] of vaultIds.entries()){
   const raw=prior['vault-anchor'].find(([k])=>k===vault)?.[1];
   if(raw!==vaultAnchors[i])fail();
   const anchor=JSON.parse(raw),w=JSON.parse(prior['completion-witness'].find(([k])=>k===anchor[5])?.[1]??'null');
   const row=w?.[12].find(d=>d[1]===vault);
   if(!row||row[4]!==j[10][i][4]||row[6]!==baseline[i][4])fail();
  }
 }
 async function project(observedRaw,revs){
  await verifyPrior();
  const allocated=[revs.newScopeRevision,...revs.newVaultRevisions,revs.progressRevision];
  for(const rev of allocated)freshRevision(rev);
  return projectCompletionWitness({profile:p,profiles:catalog,preparedJournal,terminalJournal,baselineRaw,observedRaw,
   historyRaw:prior['completion-witness'].map(r=>r[1]),scopeAnchorRaw:expectedScopeAnchor,vaultAnchorRaws:vaultAnchors,
   firstScope,firstVaults:vaultIds.map(()=>false),...revs});
 }
 function priorAtTerminal(journal,index){return {...prior,journal,'unresolved-index':index};}
 function projection(base,q,progress=q.progress){
  return {...base,'completion-witness':put(prior['completion-witness'],intentId,q.witness),
   'completion-progress':put(prior['completion-progress'],intentId,progress),
   'scope-anchor':put(prior['scope-anchor'],scope,q.scopeAnchor),
   'vault-anchor':vaultIds.reduce((rows,id,i)=>put(rows,id,q.vaultAnchors[i]),prior['vault-anchor'])};
 }
 function progressRows(raw){return put(prior['completion-progress'],intentId,raw);}
 return Object.freeze({verifyPrior,project,priorAtTerminal,projection,progressRows,freshRevision,
  scopeExists:!firstScope,async verifyRetired(s){await verifyRetiredInventory(s,catalog);}});
}
