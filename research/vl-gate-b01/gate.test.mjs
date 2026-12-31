// Disposable model. Claims stand for verified external inputs. No network or keys.
import test from 'node:test'
import assert from 'node:assert/strict'

const scope = { app:'A', vault:'V', identity:'owner', resource:'R', policy:'personal', protocol:2 }
const request = { ...scope, device:'D', epoch:1, generation:1, id:'op1', route:'get' }
const read = ['get','pair','restore','settings','conflict','history']
function fixture() {
  // Fault controls and snapshots belong to the test driver alone.
  let data = { generation:1, value:'fixture' }
  const witness = { expected:data.value, generation:1, epoch:1, frozen:false, devices:new Set(['D']), receipts:new Map() }
  let online = true, local = 'local'
  function freeze() { witness.frozen = true; return 'FROZEN' }
  function begin(input) {
    const q = structuredClone(input)
    return (fault = '') => { // one indivisible authority decision, including read release
      if (!online) return 'UNAVAILABLE'
      if (witness.frozen || data?.generation !== witness.generation || data.value !== witness.expected) return freeze()
      if (Object.entries(scope).some(([k,v]) => q[k] !== v) ||
          !witness.devices.has(q.device) || q.epoch !== witness.epoch ||
          typeof q.id !== 'string' || !/^[a-z0-9]{1,32}$/.test(q.id) ||
          !Number.isSafeInteger(q.generation)) return 'DENY'
      const write = q.route === 'put'
      if (!write && !read.includes(q.route)) return 'DENY'
      if (write && typeof q.value !== 'string') return 'DENY'
      if (write && Buffer.byteLength(q.value)>8*1024**2) return 'TOO_LARGE'
      const key = JSON.stringify([q.device,q.epoch,q.route,q.generation,write?q.value:null])
      const prior = witness.receipts.get(q.id)
      if (prior) {
        if (key !== prior.key) return 'REUSE'
        if (write && prior.result) return prior.result
      }
      if (q.generation !== witness.generation) return 'STALE'
      if (!write) {
        witness.receipts.set(q.id,{key})
        return {payload:data.value}
      }
      witness.receipts.set(q.id,{key}) // bind before staging, including uncertain attempts
      const staged = {generation:data.generation+1, value:q.value}
      if (fault === 'abort') return 'ABORT'
      const back = structuredClone(staged)
      if (fault === 'bad-readback') back.value += '!'
      if (back.value !== q.value || back.generation !== staged.generation) return freeze()
      if (fault === 'lost-stage') return 'UNKNOWN'
      data = staged
      witness.expected = data.value
      witness.generation = data.generation
      const result = 'COMMITTED@'+data.generation
      witness.receipts.set(q.id,{key,result})
      return fault === 'lost-ack' ? 'UNKNOWN' : result
    }
  }
  return {begin, freeze, backup:()=>structuredClone(data), inject:b=>{data=b},
    outage:()=>{online=false}, offline:v=>(local=v??local),
    // Trusted control-plane event, no client endpoint.
    rotate:devices=>{if(online && !witness.frozen){witness.epoch++; witness.devices=new Set(devices)}}}
}
const put = {...request,route:'put',value:'new'}
for (const route of [...read,'put']) test(route+' checks at release',()=>{
  const f=fixture(), q={...put,route}
  for(const field of Object.keys(request).filter(k=>k!=='route' && k!=='generation'))
    assert.equal(f.begin({...q,[field]:null})(),'DENY')
  assert.equal(f.begin({...q,generation:0})(),'STALE')
  const pending=f.begin(q)
  f.rotate(['E'])
  assert.equal(pending(),'DENY')
  assert.equal(f.begin({...q,epoch:2})(),'DENY')
  assert.deepEqual(f.begin({...q,device:'E',epoch:2})(),route==='put'?'COMMITTED@2':{payload:'fixture'})
})
test('no alternate path',()=>{
  const f=fixture()
  for(const route of ['direct','admin','retry','raw','GET','constructor',undefined])
    assert.equal(f.begin({...put,route})(),'DENY')
})
test('both writer orders',()=>{
  for(const first of ['a','b']){
    const f=fixture(), run=id=>f.begin({...put,id,value:id})
    const a=run(first), b=run(first==='a'?'b':'a')
    assert.equal(a(),'COMMITTED@2')
    assert.equal(b(),'STALE')
    assert.deepEqual(f.begin({...request,id:'verify',generation:2})(),{payload:first})
  }
})
test('retry after uncertain commit, mutation and revocation',()=>{
  const f=fixture(), retry=f.begin(put)
  assert.equal(retry('lost-ack'),'UNKNOWN')
  assert.equal(retry(),'COMMITTED@2')
  assert.equal(f.begin({...put,value:'other'})(),'REUSE')
  f.rotate([])
  assert.equal(retry(),'DENY')
  assert.equal(f.backup().generation,2)
})
test('retained device still needs current epoch',()=>{
  const f=fixture()
  f.rotate(['D'])
  assert.equal(f.begin(put)(),'DENY')
  assert.equal(f.begin({...put,epoch:2})(),'COMMITTED@2')
})
test('ordinary restore cannot reset witness or thaw',()=>{
  const f=fixture(), old=f.backup()
  f.begin(put)()
  const current=f.backup()
  f.inject(old)
  assert.equal(f.begin(request)(),'FROZEN')
  f.inject(current)
  assert.equal(f.begin(put)(),'FROZEN')
})
test('stage faults leave old state',()=>{
  for(const [fault,result] of [['abort','ABORT'],['lost-stage','UNKNOWN'],['bad-readback','FROZEN']]){
    const f=fixture()
    assert.equal(f.begin(put)(fault),result)
    assert.equal(f.backup().generation,1)
    assert.deepEqual(f.begin({...request,id:'verify'})(),result==='FROZEN'?'FROZEN':{payload:'fixture'})
  }
})
test('freeze and outage preserve independent offline edits',()=>{
  for(const action of ['freeze','outage']){
    const f=fixture(), pending=f.begin(put)
    f[action]()
    assert.equal(pending(),action==='freeze'?'FROZEN':'UNAVAILABLE')
    f.offline('edited')
    assert.equal(f.offline(),'edited')
  }
})
test('five years, binary units, synthetic envelope budget',()=>{
  for(let year=1;year<=5;year++){
    const bytes=Math.ceil((262144+365*year*4*512)*4/3)+4096
    console.log({year,bytes,versions31:31*bytes})
    assert.ok(bytes<8*1024**2)
  }
})
test('same generation cannot hide replacement',()=>{
  const f=fixture()
  f.inject({...f.backup(),value:'replacement'})
  assert.equal(f.begin(request)(),'FROZEN')
})
test('uncertain staging binds the id before publication',()=>{
  const f=fixture(), retry=f.begin(put)
  assert.equal(retry('lost-stage'),'UNKNOWN')
  assert.equal(f.begin({...put,value:'changed'})(),'REUSE')
  assert.equal(retry(),'COMMITTED@2')
  assert.equal(retry(),'COMMITTED@2')
})
test('object limit counts UTF-8 bytes',()=>{
  const f=fixture(), value='ü'.repeat(4*1024**2)
  assert.equal(f.begin({...put,value:value+'x'})(),'TOO_LARGE')
  assert.equal(f.begin({...put,value})(),'COMMITTED@2')
})
