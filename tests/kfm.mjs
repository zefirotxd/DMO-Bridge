import {catalog} from '../catalog.mjs'
import {kfmEditor} from '../kfm.mjs'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import os from 'node:os'
import path from 'node:path'
const db=catalog(),base=await fs.mkdtemp(path.join(os.tmpdir(),'bridge-kfm-test-'))
const edit=kfmEditor(db,base)
try{
 for(const [id,actions,total] of [['31001',20,380],['80001',48,2256]]){
  const item=db.items.get(id),from='901101',target='901102'
  const original=db.original(item,-1)
  const state=await edit(item,from),link=state.links.find(x=>x.id===target)
  assert.equal(state.total,total);assert.equal(state.actions,actions)
  const input={target,seconds:link.duration,swap:false,save:false}
  const preview=await edit(item,from,input)
  assert(!preview.output)
  assert.equal(preview.source,preview.copy)
  const copy=await edit(item,from,{...input,save:true})
  assert(original.equals(await fs.readFile(copy.output)))
  const longer=await edit(item,from,{...input,seconds:0.42,save:true})
  assert.notEqual(longer.source,longer.copy)
  assert(Math.abs(longer.buffer.readFloatLE(16)-1.92)<0.0001)
  const swapped=await edit(item,from,{...input,seconds:0.42,save:true,swap:true})
  assert.notEqual(longer.copy,swapped.copy)
  assert(!longer.buffer.equals(swapped.buffer))
  const output=await fs.readFile(swapped.output)
  const second=kfmEditor({...db,original:()=>output},base)
  const changed=await second(item,from)
  assert.equal(changed.links.find(x=>x.id===target).duration,Math.fround(0.42))
  assert.deepEqual(state.links.filter(x=>x.id!==target),changed.links.filter(x=>x.id!==target))
  for(const bad of [{seconds:-1},{seconds:NaN},{seconds:11},{target:from},{target:'../bad'}])await assert.rejects(edit(item,from,{...input,save:true,...bad}))
  assert.equal((await fs.readdir(path.dirname(path.dirname(copy.output)))).length,3)
  assert(original.equals(db.original(item,-1)))
  console.log(id,actions,total,'OK')
 }
}finally{await fs.rm(base,{recursive:true,force:true})}
