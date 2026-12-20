import assert from 'node:assert/strict'
import {catalog} from '../catalog.mjs'
const c=catalog()
const truck=c.list.find(o=>o.instance==='19930'&&o.name.includes('Truck'))
assert(truck)
assert.throws(()=>c.preview('31001','../invalid'))
const cases=[['31001','901311'],['80001','901101'],[truck.id,'0'],['31028','901212']]
for(const [id,action] of cases){
 const data=await c.preview(id,action)
 let pos=0
 const read=()=>{pos+=4;return data.readUInt32LE(pos-4)}
 assert.equal(read(),0x324f4d44)
 const meshes=read(),frames=read(),bones=read()
 const duration=data.readFloatLE(pos);pos+=4
 let count=0,tris=0
 for(let i=0;i<meshes;i++){
  const len=read();pos+=len
  const vertices=read(),size=read();count+=vertices;tris+=size/3
  for(let j=0;j<size;j++)assert(read()<vertices)
  const nameSize=read();assert(nameSize>0);pos+=nameSize
  read();read();assert.equal(read(),1)
  for(let j=0;j<vertices*2;j++){assert(Number.isFinite(data.readFloatLE(pos)));pos+=4}
  const fmt=read()
  if(fmt===102){assert(read()<i);continue}
  if(id==='31001')assert.equal(fmt,101)
  else if(id===truck.id)assert.equal(fmt,100)
  else{assert.equal(fmt,4);pos+=28}
  const lenMap=read();assert(lenMap>0);pos+=Math.ceil(lenMap/4)*4
 }
 const stride=(count+2*bones)*3
 assert.equal(pos+stride*frames*4,data.length)
 assert(tris>0)
 const points=new Float32Array(data.buffer,data.byteOffset+pos,stride*frames)
 assert(points.every(Number.isFinite))
 if(action==='0'){assert.equal(count,1840);assert.equal(tris,1215)}
 else{
  assert(frames>1&&duration>0&&bones>0)
  assert(points.subarray(0,count*3).some((v,i)=>Math.abs(v-points[stride*Math.floor(frames/2)+i])>.0001))
 }
 console.log(id,action,{meshes,count,tris,frames,bones,duration})
}
