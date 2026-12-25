// Isolated H1 snapshot byte codec, not envelope validation or authentication.
const keys=['envelope','sync','device','deviceId'];
const encoder=new TextEncoder();
const header=encoder.encode('PWA-CORE-H1-SNAPSHOT-V1\0');
const fail=()=>{throw new TypeError('Ongeldige H1-snapshotcodering.');};
function strictUtf8(value){
 if(typeof value!=='string')fail();
 for(let i=0;i<value.length;i++){
  const c=value.charCodeAt(i);
  if(c>=0xd800&&c<=0xdbff){
   if(++i>=value.length)fail();
   const d=value.charCodeAt(i);if(d<0xdc00||d>0xdfff)fail();
  }else if(c>=0xdc00&&c<=0xdfff)fail();
 }
 return encoder.encode(value);
}
export function encodeSnapshot(snapshot){
 if(!snapshot||Object.getPrototypeOf(snapshot)!==Object.prototype||Reflect.ownKeys(snapshot).length!==keys.length)fail();
 const parts=keys.map((key,i)=>{
  const d=Object.getOwnPropertyDescriptor(snapshot,key);
  if(!d||!d.enumerable||!Object.hasOwn(d,'value'))fail();
  if(d.value===null){if(i===0)fail();return null;}
  const bytes=strictUtf8(d.value);if(bytes.length>0xffffffff)fail();return bytes;
 });
 const length=header.length+parts.reduce((n,p)=>n+(p===null?1:5+p.length),0);
 if(!Number.isSafeInteger(length))fail();
 const frame=new Uint8Array(length),view=new DataView(frame.buffer);
 frame.set(header);let offset=header.length;
 for(const p of parts){
  if(p===null){frame[offset++]=0;continue;}
  frame[offset++]=1;view.setUint32(offset,p.length,false);offset+=4;
  frame.set(p,offset);offset+=p.length;
 }
 return frame;
}
export async function snapshotDigest(snapshot){
 const frame=encodeSnapshot(snapshot);
 if(!globalThis.crypto?.subtle)fail();
 const hash=new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',frame));
 return Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('');
}
