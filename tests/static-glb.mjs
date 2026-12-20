import {catalog} from '../catalog.mjs'
import {workshop} from '../workshop.mjs'
import {blender} from '../environment.mjs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'

const run=promisify(execFile),db=catalog()
const root=await fs.mkdtemp(path.join(os.tmpdir(),'bridge-glb-'))
const lab=workshop(db,root)
try{
 for(const item of [db.truck,db.items.get('o1227')]){
  const original=db.original(item)
  const {blend,parts}=await lab.job('create',item)
  const out=path.join(root,item.id+'.glb')
  async function exportGLB(change=''){
   const code='import bpy; from mathutils import Vector; obj=bpy.context.active_object; m=obj.data; '+change+
    'bpy.ops.export_scene.gltf(filepath='+JSON.stringify(out)+',export_format="GLB",export_extras=True,export_yup=True,export_animations=False)'
   await run(blender,['-b','--factory-startup','--disable-autoexec',blend,'--python-exit-code','1','--python-expr',code],{windowsHide:true})
   return fs.readFile(out)
  }
  const source=await exportGLB()
  const preview=await lab.job('previewGLB',item,source)
  assert.equal(preview.output,undefined)
  await assert.rejects(lab.job('glb',item,source,'different'),/vista previa/)
  const clean=await lab.job('glb',item,source,preview.digest)
  assert.equal(clean.changed,0)
  assert.deepEqual(await fs.readFile(clean.output),original)
  const edited=await exportGLB('center=Vector('+JSON.stringify(parts[0].center)+'); [setattr(v,"co",center+(v.co-center)*0.96) for v in m.vertices]; ')
  const editedPreview=await lab.job('previewGLB',item,edited)
  const copy=await lab.job('glb',item,edited,editedPreview.digest)
  assert.ok(copy.changed>0)
  assert.equal(copy.changes.slice(1).reduce((a,b)=>a+b,0),0)
  console.log(item.id,parts.length,copy.changed,'vértices editados, copia reabierta.')
  const other=Buffer.from(source)
  const location=other.indexOf((await lab.state(item)).source)
  assert.notEqual(location,-1)
  other[location]=88
  await assert.rejects(lab.job('glb',item,other),/otro NIF/)
  if(item===db.truck){
   const changedUV=await exportGLB('m.uv_layers[0].data[0].uv.x+=0.25; ')
   await assert.rejects(lab.job('glb',item,changedUV),/UV/)
   const dislocated=await exportGLB('obj.location.x+=1; ')
   await assert.rejects(lab.job('glb',item,dislocated),/transformación/)
  }
  assert.deepEqual(db.original(item),original)
  assert.equal((await fs.readdir(path.dirname(copy.output))).filter(f=>f.endsWith('.nif')).length,2)
 }
}finally{await fs.rm(root,{recursive:true,force:true})}
