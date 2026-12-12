import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeSnapshot,snapshotDigest} from '../js/core/h1/snapshot-codec.js';
import {U} from './h1/fixtures.js';
const fixture=()=>({envelope:'{"fixture":"é"}',sync:null,device:'{"synthetic":true}',deviceId:U(1)});
test('exact accepted UTF8 snapshot frame and SHA256 vector',async()=>{
 const s=fixture();
 assert.equal(Buffer.from(encodeSnapshot(s)).toString('hex'),'5057412d434f52452d48312d534e415053484f542d56310001000000107b2266697874757265223a22c3a9227d0001000000127b2273796e746865746963223a747275657d010000002430303030303030302d303030302d343030302d383030302d303030303030303030303031');
 assert.equal(await snapshotDigest(s),'cc06654d08a3c6227f98b7d4a04de900e2fc4b183deafd76a52dd377b0d2d8f5');
});
test('byte identity distinguishes null, empty, Unicode forms and field ordering',async()=>{
 const s=fixture(),base=await snapshotDigest(s);
 for(const other of [{...s,sync:''},{...s,envelope:s.envelope.normalize('NFD')},{...s,device:s.envelope,envelope:s.device},{...s,deviceId:null},{...s,envelope:s.envelope+' '}])
  assert.notEqual(await snapshotDigest(other),base);
 assert.equal(await snapshotDigest({...s,envelope:s.envelope}),base);
});
test('strict snapshot shape and lone-surrogate rejection without invoking getters',()=>{
 const s=fixture();
 for(const bad of [{...s,envelope:null},{...s,sync:undefined},{...s,extra:true},{...s,sync:5},{...s,envelope:'\ud800'},{...s,envelope:'\udc00'},{...s,envelope:'\ud800x'},Object.defineProperty({...s},'envelope',{enumerable:true,get(){throw Error('getter executed')}})])
  assert.throws(()=>encodeSnapshot(bad),/Ongeldige H1/);
 assert.doesNotThrow(()=>encodeSnapshot({...s,envelope:'😀'}));
});
