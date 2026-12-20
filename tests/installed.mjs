// Run against a configured distribution, outside the source tree.
import path from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

assert.ok(process.argv[2],'Indicá la carpeta instalada.')
const cwd=path.resolve(process.argv[2])
const server=spawn(path.join(cwd,'runtime','node.exe'),['server.mjs'],{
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
