import assert from 'node:assert/strict'
import {importTerrain} from '../terrain-import.mjs'

function fixture(width,height){
 const chunks=[]
 const word=(value,n=4)=>{
  const bytes=Buffer.alloc(n)
  bytes.writeUIntLE(value,0,n)
  chunks.push(bytes)
 }
 const label=value=>{word(value.length);chunks.push(Buffer.from(value))}
 chunks.push(Buffer.from('Gamebryo File Format, Version 20.3.0.9\n'))
 word(0x14030009);word(1,1);word(0);word(2);word(1,2)
 label('NiBinaryExtraData')
 word(0,2);word(0,2)
 const info=Buffer.alloc(700),field=Buffer.alloc(4*(width+1)*(height+1))
 info.writeUInt32LE(0x10013);info.writeUInt32LE(width+1,4);info.writeUInt32LE(height+1,12)
 info.writeUInt32LE(500,24)
 field.writeFloatLE(-12.75,0);field.writeFloatLE(150,field.length-4)
 word(info.length+8);word(field.length+8)
 word(2);word(10);label('RootInfo');label('FieldExtra');word(0)
 word(0);word(info.length);chunks.push(info)
 word(1);word(field.length);chunks.push(field)
 word(1);word(0)
 return Buffer.concat(chunks)
}
const bytes=fixture(8,6)
const {map,stride}=importTerrain(bytes,'Prueba')
assert.equal(stride,1)
assert.equal(map.heights.length,63)
assert.equal(map.heights[0],-13)
assert.equal(map.heights.at(-1),150)
assert.deepEqual(map.items,[])
assert.equal(map.id,0)
for(const n of [0,42,90,bytes.length-1])assert.throws(()=>importTerrain(bytes.subarray(0,n),'Truncado'),/incompatible/)
const large=importTerrain(fixture(452,452),'Grande')
assert.equal(large.stride,4)
assert.equal(large.map.width*large.map.step,226000)
assert.equal(large.map.heights.at(-1),150)
assert.throws(()=>importTerrain(fixture(129,129),'Impar'),/no cabe/)
console.log('Terrenos NIF: orientación, límites, muestreo y truncamiento verificados.')
