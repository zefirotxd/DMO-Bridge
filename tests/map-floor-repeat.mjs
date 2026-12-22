import assert from 'node:assert/strict'
import {catalog} from '../catalog.mjs'
import {importTerrain} from '../terrain-import.mjs'
import {floorParts,location,readMap,repeatFloor} from '../web/map-model.js'
const name='Data\\Map\\DigitalWorld\\A04_Xevolution\\Map_Data\\1702\\1702.nif'
const r=importTerrain(catalog().terrainBytes(name),name,true)
const start=r.placements.findIndex(o=>o.objectId===10003),o=r.map.items[start]
const parts=floorParts(r.map,o.id)
assert.equal(parts.length,4)
assert.equal(parts.filter(p=>p.basePick).length,1)
const inserted=repeatFloor(r.map,o.id,{columns:3,rows:2,spaceX:4500,spaceY:4800})
assert.equal(inserted.length,20)
assert.equal(inserted.filter(p=>p.basePick).length,5)
for(let j=0;j<2;j++)for(let i=0;i<3;i++)if(i||j){
 const same=inserted.filter(o=>{const p=location(r.map,o);return p.x===24000+4500*i&&p.y===12000+4800*j})
 assert.deepEqual(same.map(x=>x.nif),parts.map(x=>x.nif))
 assert.deepEqual(same.map(x=>x.z),parts.map(x=>x.z))
}
assert.equal(readMap(JSON.parse(JSON.stringify(r.map))).items.length,r.map.items.length)
const previous=r.map.items.length
assert.throws(()=>repeatFloor(r.map,o.id,{columns:2,rows:1,spaceX:400000,spaceY:100}))
assert.equal(r.map.items.length,previous)
console.log('Royal Base #1702: piso real de cuatro capas, cinco copias nuevas y ninguna edición fuera del mapa.')
