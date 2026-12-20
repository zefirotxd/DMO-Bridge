import {catalog} from '../catalog.mjs'
import {workshop} from '../workshop.mjs'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs/promises'
import os from 'node:os'
import {promisify} from 'node:util'
import {execFile} from 'node:child_process'
const run=promisify(execFile)
const db=catalog(),folder=await fs.mkdtemp(path.join(os.tmpdir(),'bridge-multi-'))
const lab=workshop(db,folder)
async function modify(blend,code){
 await run(process.env.BRIDGE_BLENDER||'C:/Program Files/Blender Foundation/Blender 3.6/blender.exe',['-b','--factory-startup','--disable-autoexec',blend,'--python-exit-code','1','--python-expr','import bpy; from mathutils import Vector; objects=sorted(bpy.context.scene.objects,key=lambda o:o["nif_part"]); '+code+'; bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)'],{windowsHide:true})
}
try{
 for(const id of ['o1227','o1314','o1470','o818']){
  const item=db.items.get(id),original=db.original(item)
  const {blend,parts}=await lab.job('create',item)
  assert(parts.length>1)
  const first=await lab.job('export',item)
  assert(original.equals(await fs.readFile(first.output)))
  const target=parts[1]
  await modify(blend,'center=Vector('+JSON.stringify(target.center)+'); obj=objects[1]; obj.name="Renombrada"; [setattr(v,"co",center+(v.co-center)*0.96) for v in obj.data.vertices]')
  const result=await lab.job('export',item)
  assert(result.changed>0&&result.changed===result.changes[1])
  const edited=await fs.readFile(result.output)
  assert(original.subarray(0,target.start).equals(edited.subarray(0,target.start)))
  assert(original.subarray(target.start+target.n*12).equals(edited.subarray(target.start+target.n*12)))
  console.log(item.name,parts.length,result.changed)
  if(id==='o1227'){
   await modify(blend,'objects[1]["nif_part"]=0')
   await assert.rejects(lab.job('export',item),/duplicadas/)
  }
 }
}finally{await fs.rm(folder,{recursive:true,force:true})}
