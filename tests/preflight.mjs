import assert from 'node:assert/strict'
import fs from 'node:fs'
import {inspectGLB,repairGLB,matchActions} from '../web/preflight.js'

const data=fs.readFileSync('examples/Baliza.glb')
const buf=data.buffer.slice(data.byteOffset,data.byteOffset+data.length)
const before=inspectGLB(buf)
assert.equal(before.animations.length,1)
assert.equal(before.weighted,0)
const copy=repairGLB(buf,new Map([[0,'901101']]),false)
assert.equal(inspectGLB(copy).animations[0],'901101')
assert.deepEqual(inspectGLB(buf),before)
const clips=[{id:'901101',kf:'idle.kf'},{id:'901202',kf:'run.kf'}]
assert.deepEqual([...matchActions(clips,['run','Action 901101'])],[['901101',1],['901202',0]])
assert.equal(matchActions(clips,['idle','Idle.kf']).size,0)
assert.equal(matchActions(clips,['901101 a 901202']).size,0)
function glb(weights){
 const json={asset:{version:'2.0'},buffers:[{byteLength:20}],bufferViews:[{buffer:0,byteLength:16},{buffer:0,byteOffset:16,byteLength:4}],
  accessors:[{bufferView:0,componentType:5126,type:'VEC4',count:1},{bufferView:1,componentType:5121,type:'VEC4',count:1},{count:1}],
  nodes:[{mesh:0,skin:0},{name:'Root'}],skins:[{joints:[1]}],meshes:[{primitives:[{attributes:{POSITION:2,WEIGHTS_0:0,JOINTS_0:1}}]}]}
 const text=JSON.stringify(json),n=Math.ceil(text.length/4)*4
 const out=Buffer.alloc(20+n+8+20)
 out.write('glTF');out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8)
 out.writeUInt32LE(n,12);out.write('JSON',16);out.write(text.padEnd(n),20)
 out.writeUInt32LE(20,20+n);out.write('BIN',24+n)
 weights.forEach((x,i)=>out.writeFloatLE(x,28+n+i*4))
 return out.buffer
}
const rig=glb([.2,.3,0,0])
assert.deepEqual(inspectGLB(rig).fixable,[0])
const normalized=inspectGLB(repairGLB(rig,new Map(),true))
assert.equal(normalized.normalized,0)
assert.equal(normalized.issues.length,0)
assert.equal(inspectGLB(rig).normalized,1)
for(const weights of [[0,0,0,0],[-1,2,0,0],[NaN,1,0,0]]){
 const result=inspectGLB(glb(weights))
 assert.equal(result.fixable.length,0)
 assert.match(result.issues.join(' '),/inválidos/)
}
console.log('GLB, asignaciones, correcciones y preservación de originales verificadas.')
