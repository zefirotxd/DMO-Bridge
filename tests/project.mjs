import {audit,compare} from '../web/audit.js'
async function checkFolder(dir){
 const files=await Promise.all((await fs.readdir(dir)).map(async name=>new File([await fs.readFile(path.join(dir,name))],name)))
 return audit(files)
}
import {workshop} from '../workshop.mjs'
import {catalog} from '../catalog.mjs'
import {kfmEditor} from '../kfm.mjs'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
const db=catalog(),dir=await fs.mkdtemp(path.join(os.tmpdir(),'check-dmo-')),go=kfmEditor(db,dir)
try{for(const id of ['31001','80001']){
 const a=db.items.get(id)
 const request={target:'901102',seconds:.33,swap:true,save:false,previous:[{from:'901102',target:'901101',seconds:.22,swap:false}],project:true}
 const r=await go(a,'901101',request)
 console.log(id,r.project,r.edits.length)
 const report=JSON.parse(await fs.readFile(path.join(r.output,'Proyecto.json'),'utf8'))
 const originalAudit=await checkFolder(r.output)
 assert.equal(originalAudit.incidencias,0)
 assert.equal(report.accionesCargadas,a.clips.length)
 assert.equal(report.edits.length,2)
 assert.equal(r.project.missing,0)
 assert.equal(report.archivos.filter(x=>x.nombre.endsWith('.nif')).length,1+a.parts.length)
 assert.equal(report.archivos.filter(x=>x.nombre.endsWith('.kf')).length,new Set(a.clips.map(c=>c.kf)).size)
 assert.equal(report.archivos.filter(x=>x.nombre.endsWith('.kfm')).length,1)
 if(id==='31001'){
  const lab=workshop(db,dir)
  await lab.actorJob('create',a,'901101')
  await lab.actorJob('exportNIF',a,'901101')
  await lab.actorJob('importKF',a,'901101')
  const kf=await lab.actorJob('exportKF',a,'901101')
  const combined=await go(a,'901101',{...request,useCopies:true})
  assert.equal(combined.project.edited,2)
  const combinedAudit=await checkFolder(combined.output)
  assert.equal(combinedAudit.incidencias,0)
  assert.ok(compare(originalAudit,combinedAudit).every(x=>x.estado!=='Sin verificar'))
  await fs.appendFile(kf.output,'test')
  await assert.rejects(go(a,'901101',{...request,useCopies:true}),/cambió después/)
  console.log('Copias NIF y KF verificadas, alteración rechazada.')
 }
 await fs.appendFile(path.join(r.output,report.archivos[0].nombre),'test')
 assert.equal((await checkFolder(r.output)).incidencias,1)
 await assert.rejects(go(a,'901101',{...request,previous:[{...request.previous[0],swap:true}]}),/dos intercambios/)
}}finally{await fs.rm(dir,{recursive:true,force:true})}
