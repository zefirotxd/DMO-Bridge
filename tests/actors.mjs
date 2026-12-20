import {catalog} from '../catalog.mjs'
import {workshop} from '../workshop.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const db=catalog(),keep=process.argv.includes('--keep')
const base=keep?undefined:await fs.mkdtemp(path.join(os.tmpdir(),'bridge-rig-'))
const lab=workshop(db,base)
try{
 for(const id of ['31001','80001','31028','80021']){
  const item=db.items.get(id)
  const action=keep?'901101':({'31001':'901311','80001':'901202','31028':'901212','80021':'901222'})[id]
  const {stats,blend}=await lab.actorJob('create',item,action)
  console.log(id,stats)
  assert(stats.relative<0.0005&&stats.errors.length===3)
  assert(stats.vertices>0&&stats.rigid>0&&stats.joints>0)
  if(id==='80021')assert(stats.helpers>0)
  const script='import bpy; objs=list(bpy.context.scene.objects); arm,=[o for o in objs if o.type=="ARMATURE"]; meshes=[o for o in objs if o.type=="MESH"]; assert len(meshes)=='+stats.meshes+' and len(arm.data.bones)=='+(stats.joints+stats.helpers)+'; assert all(o.modifiers[0].object==arm and all(v.groups for v in o.data.vertices) for o in meshes); assert any(i.packed_file for i in bpy.data.images)'
  await promisify(execFile)(process.env.BRIDGE_BLENDER||'C:/Program Files/Blender Foundation/Blender 3.6/blender.exe',['-b','--factory-startup','--disable-autoexec',blend,'--python-exit-code','1','--python-expr',script],{windowsHide:true})
 }
 await assert.rejects(lab.actorJob('export',db.items.get('31001'),'901101'),/no disponible/)
 await assert.rejects(lab.actorState(db.truck),/Actor no válido/)
}finally{if(base)await fs.rm(base,{recursive:true,force:true})}
