// Optional read-only integration test with a local v487 laboratory.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {tables} from '../environment.mjs'
import {catalog} from '../catalog.mjs'
import {importTerrain} from '../terrain-import.mjs'
import {importTables} from '../terrain-tables.mjs'
import {readMap} from '../web/map-model.js'

const db=catalog()
const rows=name=>fs.readFileSync(path.join(tables,name+'.tsv'),'utf8').trimEnd().split(/\r?\n/).slice(1).map(line=>line.split('\t'))
const npcs=rows('pack03-npc'),portals=rows('pack03-portales')
const totals={maps:0,npcs:0,portals:0,skipped:0,special:0}
const terrains=new Set(),differentSizes=[]
const sizes=new Map(rows('pack01-terrenos').map(([name,w,h])=>[('data\\'+name).toLowerCase(),[Number(w),Number(h)]]))
for(const [id,,name,,width,height] of rows('pack03-mapas')){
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
