import assert from 'node:assert/strict'
import {positionsFromGLB} from '../static-glb.mjs'

const meta={source:'test',n:3,parts:[{n:3,uv:1,faces:1,cursor:0}]}
const mesh=Buffer.alloc(66)
const xyz=[0,0,0,1,0,0,0,1,0],uv=[0,0,1,0,0,1]
;[...xyz,...uv].forEach((v,i)=>mesh.writeFloatLE(v,4*i))
for(let k=0;k<3;k++)mesh.writeUInt16LE(k,60+2*k)
const data=Buffer.from(mesh)
for(let i=0;i<3;i++){
 data.writeFloatLE(xyz[3*i+2],12*i+4)
 data.writeFloatLE(-xyz[3*i+1],12*i+8)
}
const json={asset:{version:'2.0'},buffers:[{byteLength:66}],scenes:[{nodes:[0]}],
 nodes:[{mesh:0,extras:{nif_source:'test',nif_part:0}}],
 meshes:[{primitives:[{attributes:{POSITION:0,TEXCOORD_0:1},indices:2}]}],
 bufferViews:[[0,36],[36,24],[60,6]].map(([byteOffset,byteLength])=>({buffer:0,byteOffset,byteLength})),
 accessors:['VEC3','VEC2','SCALAR'].map((type,bufferView)=>({type,bufferView,count:3,componentType:bufferView===2?5123:5126}))}
function run(){
 const text=JSON.stringify(json),n=Math.ceil(text.length/4)*4
 const b=Buffer.alloc(28+n+68)
 b.write('glTF');b.writeUInt32LE(2,4);b.writeUInt32LE(b.length,8)
 b.writeUInt32LE(n,12);b.write('JSON',16);b.write(text.padEnd(n),20)
 b.writeUInt32LE(68,20+n);b.write('BIN',24+n);data.copy(b,28+n)
 return positionsFromGLB(b,meta,mesh)
}
assert.deepEqual(run(),mesh.subarray(0,36))
data.writeFloatLE(.95,12)
assert.equal(run().readFloatLE(12),Math.fround(.95))
data.writeUInt16LE(0,62)
assert.throws(run,/topología/)
data.writeUInt16LE(1,62)
data.writeFloatLE(NaN,12)
assert.throws(run,/inválidas/)
data.writeFloatLE(1,12)
json.bufferViews[0].byteLength=24
assert.throws(run,/búfer/)
json.bufferViews[0].byteLength=36
json.nodes[0].extras.nif_source='different'
assert.throws(run,/otro NIF/)
console.log('GLB estático: ejes, índices, límites, valores no finitos y plantilla verificados.')
