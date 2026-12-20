import {catalog} from '../catalog.mjs'
import {workshop} from '../workshop.mjs'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const base=await fs.mkdtemp(path.join(os.tmpdir(),'bridge-export-kf-')),db=catalog(),lab=workshop(db,base)
try{
 for(const [id,clip] of [['31001','901101'],['80001','901101']]){
  const item=db.items.get(id)
  const {motion}=await lab.actorJob('importKF',item,clip)
  const clean=await lab.actorJob('exportKF',item,clip)
  assert.equal(clean.tracks.length,0)
  assert(db.original(item,0,clip).equals(await fs.readFile(clean.output)))
  console.log(id,'sin cambios',clean.frames,clean.relative)
  async function edit(body){
  const code=`import bpy
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
action=arm.animation_data.action
bone=arm.pose.bones['Bip01 Head']
${body}
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)`
  await promisify(execFile)(process.env.BRIDGE_BLENDER||'C:/Program Files/Blender Foundation/Blender 3.6/blender.exe',['-b','--factory-startup','--disable-autoexec',motion.blend,'--python-exit-code','1','--python-expr',code],{windowsHide:true})
  }
  await edit(`curve=action.fcurves.find(bone.path_from_id('location'),index=0)
curve.keyframe_points[len(curve.keyframe_points)//2].co.y+=0.25
curve.update()
rot=action.fcurves.find(arm.pose.bones['Bip01 Neck'].path_from_id('rotation_quaternion'),index=2)
rot.keyframe_points[len(rot.keyframe_points)//2].co.y+=0.01
rot.update()`)
  const changed=await lab.actorJob('exportKF',item,clip)
  assert.deepEqual(changed.tracks.sort(),['Bip01 Head','Bip01 Neck'])
  assert(!db.original(item,0,clip).equals(await fs.readFile(changed.output)))
  assert(changed.relative<0.0005)
  console.log(id,changed.tracks,changed.frames,changed.relative)
  const points=motion.stats.vertices*12
  const stride=points+clean.buffer.readUInt32LE(12)*24
  const offset=clean.buffer.length-stride*(clean.frames-Math.floor(clean.frames/2))
  assert(!clean.buffer.subarray(offset,offset+points).equals(changed.buffer.subarray(offset,offset+points)))
  await edit(`scale=action.fcurves.find(bone.path_from_id('scale'),index=0)
scale.keyframe_points[2].co.y+=0.2
scale.update()`)
  await assert.rejects(lab.actorJob('exportKF',item,clip),/escala uniforme/)
  assert.equal((await fs.readdir(path.dirname(motion.blend))).filter(n=>n.startsWith('KF-')).length,2)
 }
}finally{await fs.rm(base,{recursive:true,force:true})}
