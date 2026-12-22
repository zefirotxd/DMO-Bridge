import assert from 'node:assert/strict'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import fs from 'node:fs/promises'
import {chromium} from 'playwright-core'
const s=spawn(process.execPath,['server.mjs'],{env:{...process.env,BRIDGE_PORT:'0'},windowsHide:true})
let browser
try{
 const [line]=await once(s.stdout,'data',{signal:AbortSignal.timeout(15000)})
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:1480,height:980}})
 page.setDefaultTimeout(45000)
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto(line.toString().trim());await page.click('#mapsEditor')
 await page.click('#resourcePanel summary');await page.selectOption('#resourceKind','prop')
 await page.selectOption('#resourceTheme','snow')
 await page.fill('#resourceQuery','Tree04_Snow2')
 await page.waitForFunction(()=>document.querySelector('#resourceResults option')?.textContent.includes('Tree04_Snow2'))
 await page.locator('#resourcePopulateCount').fill('32')
 await page.click('#resourcePopulate')
 const c=page.locator('#mapCanvas')
 const b=await c.boundingBox()
 const click=(x,y)=>c.click({position:{x:(x+.5)*b.width/32,y:(23.5-y)*b.height/24}})
 await click(1,1);await click(30,22)
 await page.waitForFunction(()=>document.getElementById('mapCount').textContent.startsWith('32 '))
 const [out]=await Promise.all([page.waitForEvent('download'),page.click('#mapSave')])
 const plan=JSON.parse(await fs.readFile(await out.path(),'utf8'))
 assert.equal(plan.items.length,32);assert.ok(plan.items.every(o=>o.nif.includes('Tree04_Snow2')))
 await c.focus();await page.keyboard.press('Control+z')
 await page.waitForFunction(()=>document.getElementById('mapCount').textContent.startsWith('0 '))
 await page.keyboard.press('Control+y')
 await page.waitForFunction(()=>document.getElementById('mapCount').textContent.startsWith('32 '))
 await page.click('#mapDimension')
 await page.waitForFunction(()=>document.getElementById('mapWorld').dataset.instancedProps==='32')
 const count=+await page.getAttribute('#mapWorld','data-instance-batches')
 assert.ok(count>0&&count<32)
 assert.deepEqual(errors,[])
 console.log('Bosque 3D: 32 árboles comparten '+count+' tandas de dibujo.')
 console.log('Nieve: bosque real de 32 árboles; Ctrl+Z y Ctrl+Y operan sobre toda la acción.')
}finally{await browser?.close();s.kill()}
