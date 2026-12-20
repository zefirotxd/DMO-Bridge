import {catalog} from '../catalog.mjs'
import {workshop} from '../workshop.mjs'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs/promises'
import os from 'node:os'
import {promisify} from 'node:util'
import {execFile} from 'node:child_process'
const run=promisify(execFile)
const db=catalog(),original=db.original(db.truck)
const folder=await fs.mkdtemp(path.join(os.tmpdir(),'bridge-test-'))
const lab=workshop(db,folder)
try{
 const {blend}=await lab.job('create')
 async function change(code){
  await run(process.env.BRIDGE_BLENDER||'C:/Program Files/Blender Foundation/Blender 3.6/blender.exe',['-b','--factory-startup','--disable-autoexec',blend,'--python-exit-code','1','--python-expr','import bpy; from mathutils import Vector; m=bpy.context.active_object.data; '+code+'; bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)'],{windowsHide:true})
 }
 const before=await lab.job('export')
 assert.equal(before.changed,0)
 assert(original.equals(await fs.readFile(before.output)))
 await change('center=Vector((0,385.216,208.814)); [setattr(v,"co",center+(v.co-center)*0.92) for v in m.vertices]')
 const after=await lab.job('export')
 assert.equal(after.changed,1840)
 assert(!before.buffer.equals(after.buffer))
 const edited=await fs.readFile(after.output)
 assert.equal(original.length,edited.length)
 assert(original.subarray(0,973).equals(edited.subarray(0,973)))
 assert(original.subarray(973+1840*12).equals(edited.subarray(973+1840*12)))
 console.log('Ida y vuelta idéntica. Escala 92 %, 1840 posiciones modificadas. Colisión y demás bytes intactos.')
 if(process.argv.includes('--example')){
  await fs.mkdir('examples/Prueba-19930',{recursive:true})
  await fs.copyFile(blend,'examples/Prueba-19930/Escala92.blend')
  await fs.writeFile('examples/Prueba-19930/Escala92.nif',edited)
 }
 await change('m.uv_layers[0].data[0].uv.x+=0.1')
 await assert.rejects(lab.job('export'),/UV cambiaron/)
 await change('m.vertices.add(1)')
 await assert.rejects(lab.job('export'),/topología/)
 assert.equal((await fs.readdir(folder)).filter(f=>f.endsWith('.nif')).length,2)
 assert(original.equals(db.original(db.truck)))
 console.log('UV y topología rechazadas sin publicar copias.')
}finally{await fs.rm(folder,{recursive:true,force:true})}
