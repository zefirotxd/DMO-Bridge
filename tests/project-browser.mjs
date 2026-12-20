import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'

export async function projectBrowser(page){
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'bridge-ui-audit-'))
 try{
  for(const version of ['A','B']){
   const dir=path.join(temp,'Proyecto-'+version)
   await fs.mkdir(dir)
   const archivos=[]
   for(const nombre of ['Cuerpo.nif','Modelo.kfm','Inicio.kf']){
    const content=nombre.endsWith('.kf')?version:'abc'
    await fs.writeFile(path.join(dir,nombre),content)
    archivos.push({nombre,bytes:content.length,sha256:createHash('sha256').update(content).digest('hex')})
   }
   await fs.writeFile(path.join(dir,'Proyecto.json'),JSON.stringify({actor:'10001',archivos}))
  }
  await page.click('#projects')
  await page.setInputFiles('#folderA',path.join(temp,'Proyecto-A'))
  await page.locator('#projectSummary').filter({hasText:'3 coinciden'}).waitFor()
  await page.setInputFiles('#folderB',path.join(temp,'Proyecto-B'))
  await page.locator('#projectSummary').filter({hasText:'2 sin cambios'}).waitFor()
  await page.check('#onlyIssues')
  assert.equal(await page.locator('#projectRows tr').count(),1)
  assert.match(await page.innerText('#projectRows'),/Inicio.kf/)
  await page.locator('#projectsDialog').screenshot({path:'dist/projects.png'})
  const [download]=await Promise.all([page.waitForEvent('download'),page.click('#saveAudit')])
  const report=JSON.parse(await fs.readFile(await download.path(),'utf8'))
  assert.equal(report.comparacion.filter(r=>r.estado==='Cambió').length,1)
  assert.ok(!JSON.stringify(report).includes(temp))
  await page.setViewportSize({width:390,height:800})
  assert.ok(await page.locator('#projectsDialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  await page.keyboard.press('Escape')
  await page.setViewportSize({width:1400,height:866})
 }finally{await fs.rm(temp,{recursive:true,force:true})}
}
