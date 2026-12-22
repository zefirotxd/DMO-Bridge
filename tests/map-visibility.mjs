import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'

const server=spawn(process.execPath,['server.mjs'],{env:{...process.env,BRIDGE_PORT:'0'}})
let browser
try{
 const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(30000)})
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:1360,height:850}})
 page.setDefaultTimeout(120000)
 const errors=[]
 page.on('pageerror',error=>{console.log(error.message);errors.push(error.message)})
 page.on('response',r=>{if(r.url().includes('/view?')&&!r.ok())console.log('Vista no disponible',r.url(),r.status())})
 await page.goto(line.toString().trim())
 await page.click('#mapsEditor')
 const large=process.argv.includes('--large'),name=large?'1901':'DATS_001'
 await page.fill('#terrainSearch',name+'.nif')
 await page.click('#terrainCopy')
 await page.locator('#terrainRead').filter({hasText:name+' ·'}).waitFor()
 if(large){
  await page.click('#sceneNext')
  assert.match(await page.innerText('#sceneRange'),/101–200 de 6155/)
  await page.selectOption('#sceneKind','prop')
  assert.match(await page.innerText('#sceneRange'),/de 6151/)
  await page.selectOption('#sceneKind','portal')
  assert.match(await page.innerText('#sceneRange'),/de 4/)
  await page.selectOption('#sceneKind','')
 }
 const status=page.locator('#worldStatus')
 await page.waitForFunction(()=>document.querySelector('#worldStatus').dataset.remaining==='0',null,{timeout:300000})
 console.log(name,await status.innerText())
 assert.equal(Number(await status.getAttribute('data-models'))+Number(await status.getAttribute('data-failed'))+Number(await status.getAttribute('data-occluders')),large?6155:36)
 assert.ok(Number(await status.getAttribute('data-models'))>(large?100:12))
 await page.screenshot({path:'dist/full-'+name+'.png'})
 await page.click('#sceneFocus')
 await page.check('#markersOnly')
 assert.equal(await status.getAttribute('data-models'),'0')
 assert.deepEqual(errors,[])
}finally{await browser?.close();server.kill()}
