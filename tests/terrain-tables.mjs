import assert from 'node:assert/strict'
import {addPoint,emptyMap,readMap} from '../web/map-model.js'
import {validateTerrain} from '../terrain.mjs'
import {importTables,npcBytes,portalBytes,checkAccess,interactions} from '../terrain-tables.mjs'

const map=emptyMap()
map.id=901
addPoint(map,'spawn',2,2)
const npc=addPoint(map,'npc',4,6)
Object.assign(npc,{ref:17,yaw:90})
const portal=addPoint(map,'portal',7,3)
Object.assign(portal,{ref:901,destX:8500,destY:8500,nif:'Gate.nif',srcRadius:300,destRadius:400})
const {tables}=validateTerrain(map,250)
const npcTable=npcBytes(tables.npcs)
assert.equal(npcTable.length,24)
assert.deepEqual([0,4,8,12,16].map(i=>npcTable.readUInt32LE(i)),[1,17,901,4500,6500])
assert.equal(npcTable.readFloatLE(20),Math.fround(Math.PI/2))
const link=tables.portals.get(portal.id)
link[11]=105
const binary=portalBytes([link])
assert.equal(binary.length,68)
assert.deepEqual(Array.from({length:17},(_,k)=>binary.readUInt32LE(4*k)),[1,1,901001,0,901,7500,3500,300,901,8500,8500,400,0,105,0,0,0])
assert.deepEqual(portalBytes([null,link],false).subarray(60),binary.subarray(8))
const emr=Buffer.alloc(16+321*241,1)
checkAccess(map,emr)
emr[16+321*85+85]=0
assert.throws(()=>checkAccess(map,emr),/llegada/)
emr.fill(1)
for(let y=0;y<240;y++)emr[16+321*y+35]=0
assert.throws(()=>checkAccess(map,emr),/NPC/)
const duplicate=addPoint(map,'npc',5,5)
duplicate.ref=npc.ref
assert.throws(()=>validateTerrain(map,250),/ya se usa/)
map.items.pop()
assert.throws(()=>validateTerrain(map,250,{npcs:new Set([18])}),/no figura/)
assert.throws(()=>validateTerrain(map,250,{npcs:new Set()}),/Faltan las ubicaciones/)
portal.nif=''
assert.throws(()=>validateTerrain(map,250),/modelo de portal/)
portal.nif='Gate.nif'
assert.throws(()=>interactions({...map,id:5000000}),/ID de portal/)
npc.dx=.0005
assert.throws(()=>interactions(map),/enteras/)
portal.srcRadius=0
assert.throws(()=>readMap(map))
delete portal.srcRadius
assert.equal(readMap(map).items[2].srcRadius,500)

const result={map:emptyMap(),placements:[{objectId:105}]}
addPoint(result.map,'portal',2,2).nif='Gate.nif'
importTables(result,901,[[17,901,4501,6509,1.1],[18,902,500,500,1],[20,901,-1,200,0]],[link,[...link.slice(0,10),1,100]])
assert.deepEqual(result.links,{source:901,npcs:1,portals:1,skipped:2,special:1})
assert.equal(result.map.items.length,2)
assert.equal(result.map.items[0].destX,8500)
assert.equal(result.map.items[0].nif,'Gate.nif')
assert.equal(result.map.items[1].ref,17)
assert.deepEqual(interactions(result.map).npcs[0].slice(2,4),[4501,6509])
console.log('NPC y portales verificados en tablas, importación y navegación EMR.')
