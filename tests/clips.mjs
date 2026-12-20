import {catalog} from '../catalog.mjs'
import {workshop} from '../workshop.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const db=catalog(),base=await fs.mkdtemp(path.join(os.tmpdir(),'bridge-kf-'))
const lab=workshop(db,base)
try{
 for(const [id,clip] of [['31001','901311'],['80001','901202'],['31028','901212'],['80021','901222']]){
  const item=db.items.get(id)
  const {motion,ready}=await lab.actorJob('importKF',item,clip)
  assert(!ready)
  const {stats,blend}=motion
  assert(stats.frames===stats.errors.length&&stats.relative<0.0005)
  assert.equal(stats.action,clip)
  console.log(id,clip,stats.frames,stats.duration,stats.relative)
  const rigFile=path.join(base,'reference.rig')
  await fs.writeFile(rigFile,await db.preview(id,clip,'clip'))
  const script=`import bpy,sys
sys.path.insert(0,${JSON.stringify(path.resolve('blender'))})
from skin_data import read_rig,np
_,parts,samples=read_rig(${JSON.stringify(rigFile)})
s=bpy.context.scene
rig,=[o for o in s.objects if o.type=='ARMATURE']
assert rig.animation_data.action.name.startswith('${clip}')
assert s.frame_end==${stats.frames}
assert abs(s.frame_end*s.render.fps_base/s.render.fps-${stats.duration})<0.0001
def sample(frame):
 s.frame_set(frame)
 graph=bpy.context.evaluated_depsgraph_get()
 return [v.co.copy() for o in s.objects if o.type=='MESH' for v in o.evaluated_get(graph).data.vertices]
a=sample(1)
b=sample(1+s.frame_end//2)
assert max((u-v).length for u,v in zip(a,b))>0.001
objects=sorted([o for o in s.objects if o.type=='MESH'],key=lambda o:o['nif_part'])
assert len(objects)==len(parts)
for frame,(_,reference) in enumerate(samples,1):
 s.frame_set(frame)
 graph=bpy.context.evaluated_depsgraph_get()
 for obj,expected in zip(objects,reference):
  coords=np.empty(expected.size,dtype=np.float32)
  obj.evaluated_get(graph).data.vertices.foreach_get('co',coords)
  assert np.max(np.linalg.norm(coords.reshape(-1,3)-expected,axis=1))<${stats.extent}*0.0005`
  await promisify(execFile)(process.env.BRIDGE_BLENDER||'C:/Program Files/Blender Foundation/Blender 3.6/blender.exe',['-b','--factory-startup','--disable-autoexec',blend,'--python-exit-code','1','--python-expr',script],{windowsHide:true})
  const first=(await fs.stat(blend)).mtimeMs
  await lab.actorJob('importKF',item,clip)
  assert.equal((await fs.stat(blend)).mtimeMs,first)
 }
 await assert.rejects(lab.actorJob('importKF',db.items.get('31001'),'../invalid'),/Secuencia/)
}finally{await fs.rm(base,{recursive:true,force:true})}
