import {chromium} from 'playwright-core'
import {spawn,execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import os from 'node:os'
import path from 'node:path'
import fs from 'node:fs/promises'
import {catalog} from '../catalog.mjs'
import {workshop} from '../workshop.mjs'
import {blender} from '../environment.mjs'

const root=await fs.mkdtemp(path.join(os.tmpdir(),'bridge-ui-static-'))
const cwd=path.resolve(process.argv[2]||'.')
let browser,server
try{
 const db=catalog(),item=db.truck
 const {blend,center}=await workshop(db,root).job('create',item)
 const glb=path.join(root,'cambio.glb')
 const code='import bpy; from mathutils import Vector; m=bpy.context.active_object.data; c=Vector('+JSON.stringify(center)+'); [setattr(v,"co",c+(v.co-c)*0.96) for v in m.vertices]; bpy.ops.export_scene.gltf(filepath='+JSON.stringify(glb)+',export_format="GLB",export_extras=True,export_yup=True,export_animations=False)'
 await promisify(execFile)(blender,['-b','--factory-startup','--disable-autoexec',blend,'--python-exit-code','1','--python-expr',code],{windowsHide:true})
 server=spawn(process.argv[2]?path.join(cwd,'runtime/node.exe'):process.execPath,['server.mjs'],{cwd,env:{...process.env,BRIDGE_PROJECT:root,BRIDGE_PORT:'0'},stdio:['ignore','pipe','inherit']})
 const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(30000)})
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:1440,height:920}})
 page.setDefaultTimeout(45000)
 const errors=[]
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,180))})
 await page.goto(line.toString().trim())
 await page.waitForFunction(()=>document.querySelector('#properties').innerText.includes('Baliza'))
 await page.setInputFiles('#file',glb)
 await page.locator('#staticPreview').waitFor()
 assert.equal(await page.inputValue('#staticTarget'),item.id)
 await page.click('#staticPreview')
 await page.locator('[data-workshop="saveGLB"]').waitFor()
 const copies=async()=> (await fs.readdir(root)).filter(f=>f.endsWith('.nif'))
 assert.equal((await copies()).length,0)
 await page.click('[data-workshop="saveGLB"]')
 await page.waitForFunction(()=>document.querySelector('#state').textContent.includes('Copia verificada'))
 assert.equal((await copies()).length,1)
 const candidate=await fs.readFile(path.join(root,(await copies())[0]))
 assert.notDeepEqual(candidate,db.original(item))
 assert.equal(candidate.length,db.original(item).length)
 await page.click('[data-workshop="returnGLB"]')
 await page.locator('#staticPreview').waitFor()
 assert.deepEqual(errors,[])
 console.log('Chrome: GLB → vista sin escritura → NIF verificado → volver al GLB.')
}finally{
 await browser?.close()
 if(server){const end=once(server,'exit');server.kill();await end}
 await fs.rm(root,{recursive:true,force:true})
}
