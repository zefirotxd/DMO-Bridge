import {catalog} from '../catalog.mjs'
import {workshop} from '../workshop.mjs'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const db=catalog(),base=await fs.mkdtemp(path.join(os.tmpdir(),'bridge-copy-'))
const lab=workshop(db,base)
try{
 for(const [id,clip,index,file] of [['31001','901311',0,0],['80001','901202',3,2],['80021','901222',3,2],['31028','901212',2,0]]){
  const item=db.items.get(id)
  const {blend}=await lab.actorJob('create',item,'901101')
  async function edit(code){
   await promisify(execFile)(process.env.BRIDGE_BLENDER||'C:/Program Files/Blender Foundation/Blender 3.6/blender.exe',['-b','--factory-startup','--disable-autoexec',blend,'--python-exit-code','1','--python-expr','import bpy; from mathutils import Vector; obj=next(o for o in bpy.context.scene.objects if o.get("nif_part")=='+index+'); '+code+'; bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)'],{windowsHide:true})
  }
  const original=await lab.actorJob('exportNIF',item,clip)
  assert.equal(original.changed,0)
  const names=[item.nif,...item.parts].map(x=>path.win32.basename(x))
  for(const [i,name] of names.entries())assert(db.original(item,i).equals(await fs.readFile(path.join(original.output,name))))
  await edit('v=obj.data.vertices; center=sum((x.co for x in v),Vector())/len(v); [setattr(x,"co",center+(x.co-center)*0.99) for x in v]')
  const result=await lab.actorJob('exportNIF',item,clip)
  assert(result.changed>0&&result.changed===result.changes[index])
  assert(result.relative<0.0005)
  for(const [i,name] of names.entries())assert.equal(db.original(item,i).equals(await fs.readFile(path.join(result.output,name))),i!==file)
  console.log(id,names[file],result.changed,result.relative)
  await edit('obj.vertex_groups.new(name="Invalido").add([0],0.25,"REPLACE")')
  await assert.rejects(lab.actorJob('exportNIF',item,clip),/pesos/)
  assert.equal((await fs.readdir(path.dirname(blend))).filter(x=>x.startsWith('NIF-')).length,2)
 }
}finally{await fs.rm(base,{recursive:true,force:true})}
