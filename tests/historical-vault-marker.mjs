// H1-R01: characterise actual historical release modules, never production
// storage. Successful execution does not mean historical writes are safe.
// D34 5a: the current code ('candidate') must refuse every action and keep all
// bytes. Releases that were already published cannot be changed (30 cases).
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const releases=[
 ['1.6.0','3cddf39ff1e145e9b6134449ab55f199d6a1c259','2f68eebcb7215750a7d890ef27c251d78de51ba4',false],
 ['1.8.0','5feed396cb7c96a2afdd6268599d7e39b72c26d2','b6d380579d8cdb67cc36e72832e0d364a9960dc1',true],
 ['1.10.0','2134cc632d3e8c7f7ada8794d785607040f49c05','4773a855715497c303bd6e88d62fe0d483a02baf',true],
 ['1.11.0','373d9587cb36ff03c7bde0dd0182d989de860904','20d91a173c2cd7370d4d6f8c78bc6fbd2dfefe8d',true],
];
const common={'crypto.js':'e7a6ba7e1e9b8fec47a14b314fde00a49299a17a','deletions.js':'256aab312789c74d955fe9bf2a4c3d47cfbd4088'};
const git=(...args)=>execFileSync('git',args,{stdio:['ignore','pipe','pipe'],maxBuffer:1024*1024});
const hashBlob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const dir=await mkdtemp(join(tmpdir(),'d33-historical-marker-'));
function memory(initial={}){
 const m=new Map(Object.entries(initial));
 return {get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,
  setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),capture:()=>Object.fromEntries(m)};
}
const pw='Synthetic historical marker probe';
const data={schema:1,history:[{id:'synthetic-event',value:1}],unknown:{keep:true}};
const prefix='d33-historical-marker';
const vaultKey=prefix+':vault';
const migrationId='11111111-1111-4111-8111-111111111111';
const marker=JSON.stringify({format:'pwa-vault',version:2,kdf:{},wrappedKey:{},payload:{},backend:'indexeddb',migrationId});
const resetMarker=JSON.stringify({format:'pwa-vault',version:2,kdf:{},wrappedKey:{},payload:{},backend:'indexeddb-reset',migrationId,revision:'22222222-2222-4222-8222-222222222222',resetId:'33333333-3333-4333-8333-333333333333'});
const validatePayload=d=>d?.schema===1&&Array.isArray(d.history);
const rows=[];
async function runVersion(version,createVault,supportsReconcile,mustRefuse=false){
 const seedStore=memory(),seed=createVault({storagePrefix:prefix,kdfIterations:100000,storage:seedStore,validatePayload});
 let env,dek;
 try{
  await seed.create(pw,data);
  seed.getDeviceId();await seed.setDeviceSettings({fixture:'historical-marker'});await seed.flush();
  env=seed.getEnvelope();dek=seed.getDataKey();
 }finally{await seed.dispose();}
 const seedState=seedStore.capture();
 for(const mode of supportsReconcile?['legacy','reconcile']:['legacy']){
  for(const [markerKind,value] of [['active',marker],['reset-intent',resetMarker]]){
   const initial={...seedState,[vaultKey]:value,'unrelated:sentinel':'keep'};
   const outcomes={};
   const actions={
    unlockPassword:v=>v.unlockWithPassword(pw),
    unlockKey:v=>v.unlockWithKey(dek),
    create:v=>v.create(pw,data),
    importPassword:v=>v.importEnvelope(env,pw),
    importKey:v=>v.importEnvelopeWithKey(env,dek),
    reset:v=>v.reset(),
   };
   for(const [name,action] of Object.entries(actions)){
    const storage=memory(initial);
    const options={storagePrefix:prefix,kdfIterations:100000,storage,validatePayload};
    if(mode==='reconcile')options.reconcilePayload=(a,b)=>a;
    const vault=createVault(options);
    let refused=false;
    try{await action(vault);await vault.flush();}
    catch{refused=true;}
    finally{await vault.dispose();}
    const final=storage.capture();
    assert.equal(final['unrelated:sentinel'],'keep','unrelated namespace changed');
    const changed=storage.getItem(vaultKey)!==value;
    const preserved=JSON.stringify(final)===JSON.stringify(initial);
    outcomes[name]={refused,markerPreserved:!changed,allBytesPreserved:preserved};
    if(mustRefuse||['unlockPassword','unlockKey','importKey'].includes(name)||mode==='reconcile'&&['create','importPassword'].includes(name)){
     assert.ok(refused&&preserved,version+' '+mode+' '+markerKind+' '+name+' unexpectedly modified marker/source');
    }else{
     // Reproduce the known risk, not a safety assertion. If a release
     // behaves differently from the reviewed source, fail for investigation.
     assert.ok(!refused&&changed,version+' '+mode+' '+markerKind+' '+name+' expected historical risk not reproduced');
    }
   }
   rows.push({version,mode,marker:markerKind,outcomes});
  }
 }
}
try{
 await writeFile(join(dir,'package.json'),'{"type":"module"}');
 for(const [version,commit,vaultBlob,reconcile] of releases){
  assert.equal(git('rev-parse',commit+'^{commit}').toString().trim(),commit);
  const target=join(dir,version);await mkdir(target);
  for(const [name,expected] of Object.entries({...common,'vault-factory.js':vaultBlob})){
   const bytes=git('show',commit+':js/core/'+name);
   assert.equal(hashBlob(bytes),expected,'historical blob drift: '+version+' '+name);
   await writeFile(join(target,name),bytes);
  }
  const {createVault}=await import(pathToFileURL(join(target,'vault-factory.js')).href);
  await runVersion(version,createVault,reconcile);
 }
 const {createVault}=await import('../js/core/vault-factory.js');
 await runVersion('candidate',createVault,true,true);
 const count=rows.reduce((n,r)=>n+Object.keys(r.outcomes).length,0);
 assert.equal(rows.length,18);
 assert.equal(count,108);
 const destructive=rows.reduce((n,r)=>n+Object.values(r.outcomes).filter(v=>!v.markerPreserved).length,0);
 assert.equal(destructive,30);
 assert.ok(rows.filter(r=>r.version==='candidate').every(r=>Object.values(r.outcomes).every(o=>o.refused&&o.allBytesPreserved)));
 console.log('D33_HISTORICAL_MARKER_RISK '+JSON.stringify({status:'published-releases-characterised-not-safe',cases:count,markerChanges:destructive,candidateChanges:0,rows}));
}finally{await rm(dir,{recursive:true,force:true});}
