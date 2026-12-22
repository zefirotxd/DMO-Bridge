import assert from 'node:assert/strict'
import {once} from 'node:events'
import {spawn,spawnSync} from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {catalog} from '../catalog.mjs'
import {importTerrain} from '../terrain-import.mjs'
const source='Map\\RealWorld_R\\02_DatsBase\\3\\Map_Data\\3.nif'
const db=catalog(),original=db.terrainBytes('Data\\'+source)
const emr=db.terrainBytes('Data\\'+source.replace(/\.nif$/i,'.emr'))
const server=spawn(process.execPath,['server.mjs'],{env:{...process.env,BRIDGE_PORT:'0'},windowsHide:true})
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'bridge-native-copy-'))
try{
 const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(15000)})
 const url=line.toString().trim()
 const listing=await(await fetch(url+'/terrain-import')).json()
 const terrain=listing.find(x=>x.sources.includes(3))
 assert.equal(terrain.name,source)
 const edit={terrain:terrain.id,objectId:11104,x:19500,y:22900,z:4500}
 const send=async(data)=>fetch(url+'/terrain-copy-decoration',{method:'POST',headers:{origin:url,'x-bridge':'terrain','content-type':'application/json'},body:JSON.stringify(data)})
 const refused=await send({...edit,x:-1})
 assert.ok(!refused.ok)
 const result=await send(edit)
 assert.equal(result.status,200,result.ok?'':await result.text())
 const id=+result.headers.get('x-bridge-object'),copy=Buffer.from(await result.arrayBuffer())
 const before=importTerrain(original,source,true),after=importTerrain(copy,source,true)
 const added=after.placements.find(o=>o.objectId===id)
 assert.ok(added.nif.includes('Tree04_Snow2'))
 assert.deepEqual(added.values.slice(9,12),[edit.x,edit.y,edit.z])
 assert.deepEqual(after.placements.filter(o=>o.objectId!==id),before.placements)
 assert.deepEqual(after.map.heights,before.map.heights)
 assert.deepEqual(after.stats,before.stats)
 assert.ok(original.equals(db.terrainBytes('Data\\'+source)))
 assert.ok(emr.equals(db.terrainBytes('Data\\'+source.replace(/\.nif$/i,'.emr'))))
 const blockEntry=[...after.objectBlocks].find(([key,b])=>key.endsWith('_object')&&b&&b.length===before.objectBlocks.get(key)?.length+368)
 assert.ok(blockEntry)
 const [key,block]=blockEntry,old=before.objectBlocks.get(key)
 const meta=before.objectBlocks.get(key.replace('_object','_data'))
 const start=block.at+block.length-368
 const restored=Buffer.concat([copy.subarray(0,start),copy.subarray(start+368)])
 for(const pos of [old.sizeAt,old.at+4,meta.at+32])restored.writeUInt32LE(original.readUInt32LE(pos),pos)
 assert.ok(restored.equals(original),'Cambió algo más que el registro nuevo, sus tamaños o el contador.')
 const sdk=path.resolve('native/terrain-stream.exe')
 let native='SDK no instalado'
 if(fs.existsSync(sdk)){
  for(const [b,n] of [[original,'original.nif'],[copy,'candidate.nif']])fs.writeFileSync(path.join(tmp,n),b)
  const read=name=>spawnSync(sdk,[name],{cwd:tmp,windowsHide:true,timeout:15000,encoding:'utf8'})
  const control=read('original.nif'),changed=read('candidate.nif')
  assert.equal(control.status,0,'El control original no abrió en NiStream: '+control.stderr)
  assert.equal(changed.status,0,'La copia no abrió en NiStream: '+changed.stderr)
  assert.equal(changed.stdout,control.stdout)
  native='NiStream reabrió ambos archivos con la misma cantidad de bloques'
 }
 console.log('Base DATS: copia HTTP con árbol',id,'y',before.placements.length,'objetos originales. '+native)
}finally{
 server.kill()
 for(const n of ['original.nif','candidate.nif']){const f=path.join(tmp,n);if(fs.existsSync(f))fs.unlinkSync(f)}
 fs.rmdirSync(tmp)
}
