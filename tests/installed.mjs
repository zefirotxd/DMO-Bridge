// Run against a configured distribution, outside the source tree.
import fs from 'node:fs/promises'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const cwd=path.resolve(process.argv[2]||'.')
const server=spawn(process.argv[2]?path.join(cwd,'runtime','node.exe'):process.execPath,['server.mjs'],{
 cwd,env:{...process.env,BRIDGE_PORT:'0',BRIDGE_ROOT:''},stdio:['ignore','pipe','inherit']
})
let browser
try{
 const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(30000)})
 const url=line.toString().trim()
 const status=await (await fetch(url+'/environment')).json()
 assert.equal(status.mode,'catalog')
 assert.ok(status.count>0)
 assert.ok(status.checks.find(c=>c.label==='Vista 3D').ok)
 assert.equal((await fetch(url+'/laboratorio.txt')).status,404)
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:1350,height:840}})
 page.setDefaultTimeout(90000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url)
 await page.waitForFunction(()=>document.querySelector('#properties').innerText.includes('Baliza'))
 await page.click('#prepare')
 for(const [id,count] of [['80001',48],['31001',20]]){
  await page.selectOption('#targetActor',id)
  await page.waitForFunction(n=>document.querySelectorAll('.mapping').length===n,count)
  assert.match(await page.innerText('#prepareDetails'),/nodos de referencia/)
  assert.match(await page.innerText('#prepareDetails'),new RegExp('Sin asignar .'+count+' de '+count))
 }
 await page.locator('.mapping select').first().selectOption('0')
 await page.locator('#prepareDetails input').last().check()
 const [download]=await Promise.all([page.waitForEvent('download'),page.click('#fixGLB')])
 const copy=await fs.readFile(await download.path())
 await fs.mkdir('dist',{recursive:true})
 await page.locator('#prepareDialog').screenshot({path:'dist/prepare.png'})
 await page.keyboard.press('Escape')
 await page.setInputFiles('#file',{name:'revisado.glb',mimeType:'model/gltf-binary',buffer:copy})
 await page.waitForFunction(()=>document.querySelector('#filename').textContent==='revisado.glb')
 assert.equal(await page.locator('#clip option').first().innerText(),'901101')
 await page.click('#prepare')
 await page.selectOption('#targetActor','31001')
 await page.locator('#prepareDetails').filter({hasText:'Sin asignar (19 de 20)'}).waitFor()
 const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#auditGLB')])
 const report=JSON.parse(await fs.readFile(await dl.path(),'utf8'))
 assert.equal(report.destino.sinAsignar.length,19)
 assert.equal(report.destino.esqueleto,'Comparado por nombre')
 await page.keyboard.press('Escape')
 await page.click('#dmoTab')
 await page.click('#environment')
 await page.locator('#labDetails').filter({hasText:'Vista 3D'}).waitFor()
 await page.keyboard.press('Escape')
 await page.fill('#query','31001')
 await page.locator('#tree .row').filter({hasText:'Agumon'}).first().click()
 await page.waitForFunction(()=>document.querySelector('#filename').textContent==='Agumon')
 await page.click('#nextFrame')
 assert.equal(await page.inputValue('#frameNumber'),'1')
 assert.deepEqual(errors,[])
 console.log(status.count,'recursos. Diagnóstico, lector nativo y avance por cuadro verificados.')
}finally{
 await browser?.close()
 server.kill()
}
