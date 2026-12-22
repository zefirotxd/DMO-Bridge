// Optional read-only integration test with a local v487 laboratory.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {tables,findClientPacks,pack03} from '../environment.mjs'
import {catalog} from '../catalog.mjs'
import {importTerrain} from '../terrain-import.mjs'
import {importTables,packedMapTables} from '../terrain-tables.mjs'
import {readMap} from '../web/map-model.js'

// Point at an existing client without copying any game resources or requiring Pack02.
const clientRoot=fs.mkdtempSync(path.join(os.tmpdir(),'dmo-bridge-client-'))
try{
 const data=path.join(clientRoot,'Data')
 fs.mkdirSync(data)
 for(const name of ['Pack01.HF','pack01.pf','pack03.Hf','Pack03.pF'])fs.writeFileSync(path.join(data,name),'fixture')
 const packs=findClientPacks(clientRoot)
 assert.equal(packs.one.index,path.join(data,'Pack01.HF'))
 assert.equal(packs.three.pack,path.join(data,'Pack03.pF'))
 assert.deepEqual(findClientPacks(data),packs)
 fs.unlinkSync(packs.three.pack)
 assert.equal(findClientPacks(clientRoot).three,null)
 fs.unlinkSync(packs.one.pack)
 assert.throws(()=>findClientPacks(clientRoot),/Pack01/)
 assert.throws(()=>findClientPacks('relative'),/absoluta/)
}finally{
 // The only possible entries here were created just above, never real archives.
 const data=path.join(clientRoot,'Data')
 if(fs.existsSync(data)){
  for(const name of fs.readdirSync(data))fs.unlinkSync(path.join(data,name))
  fs.rmdirSync(data)
 }
 fs.rmdirSync(clientRoot)
}

const db=catalog()
const rows=name=>fs.readFileSync(path.join(tables,name+'.tsv'),'utf8').trimEnd().split(/\r?\n/).slice(1).map(line=>line.split('\t'))
const {maps,npcs,portals}=packedMapTables(pack03.index,pack03.pack)
const sorted=(rows)=>rows.map(row=>JSON.stringify(row)).sort()
assert.deepEqual(sorted(npcs),sorted(rows('pack03-npc').map(row=>row.map(Number))))
assert.deepEqual(sorted(portals),sorted(rows('pack03-portales').map(row=>row.map(Number))))
assert.deepEqual(sorted(maps.map(row=>row.slice(0,6).map(String))),sorted(rows('pack03-mapas').map(row=>row.slice(0,6))))
const totals={maps:0,npcs:0,portals:0,skipped:0,special:0}
const terrains=new Set(),differentSizes=[]
const sizes=new Map(rows('pack01-terrenos').map(([name,w,h])=>[('data\\'+name).toLowerCase(),[Number(w),Number(h)]]))
for(const [id,,name,,width,height] of maps){
 const result=importTerrain(db.terrainBytes(name),name,true)
 importTables(result,Number(id),npcs,portals)
 const {map,links}=result
 const w=map.width*map.step,h=map.height*map.step
 assert.deepEqual([w,h],sizes.get(name.toLowerCase()),id)
 if(w!==Number(width)||h!==Number(height))differentSizes.push(id)
 assert.equal(map.items.filter(o=>o.kind==='npc').length,links.npcs)
 assert.equal(map.items.length,readMap(JSON.parse(JSON.stringify(map))).items.length)
 assert.equal(links.npcs+links.portals+links.skipped,npcs.filter(r=>r[1]===id).length+portals.filter(r=>r[2]===id).length)
 terrains.add(name.toLowerCase())
 for(const key of ['npcs','portals','skipped','special'])totals[key]+=links[key]
 totals.maps++
}
assert.ok(totals.maps&&totals.npcs&&totals.portals)
console.log({...totals,terrains:terrains.size,differentSizes})
