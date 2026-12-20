import {catalog} from '../catalog.mjs'
import {workshop} from '../workshop.mjs'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs/promises'
import os from 'node:os'
import {promisify} from 'node:util'
import {execFile} from 'node:child_process'
const run=promisify(execFile)
const db=catalog(),folder=await fs.mkdtemp(path.join(os.tmpdir(),'bridge-static-'))
const lab=workshop(db,folder)
try{
 const files=[]
 for(const id of ['o2671','o828','o1377','o1524','o46']){
  const item=db.items.get(id),original=db.original(item)
  const {blend,center,n,uv,collisions}=await lab.job('create',item)
  const first=await lab.job('export',item)
  assert.equal(first.changed,0)
  assert(original.equals(await fs.readFile(first.output)))
  const code='import bpy; from mathutils import Vector; obj=bpy.context.active_object; center=Vector('+JSON.stringify(center)+'); [setattr(v,"co",center+(v.co-center)*0.96) for v in obj.data.vertices]; bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)'
  await run(process.env.BRIDGE_BLENDER||'C:/Program Files/Blender Foundation/Blender 3.6/blender.exe',['-b','--factory-startup','--disable-autoexec',blend,'--python-exit-code','1','--python-expr',code],{windowsHide:true})
  const after=await lab.job('export',item)
  assert(after.changed>0&&after.changed<=n)
  assert(!first.buffer.equals(after.buffer))
  assert(original.equals(db.original(item)))
  files.push({blend,item})
  console.log(item.name,after.changed,uv,collisions)
 }
 await fs.copyFile(files[0].blend,files[1].blend)
 await assert.rejects(lab.job('export',files[1].item),/otro NIF/)
 await assert.rejects(lab.job('create',db.items.get('80001')),/Objeto no válido/)
 console.log('Proyectos cruzados y actor rechazados')
}finally{await fs.rm(folder,{recursive:true,force:true})}
