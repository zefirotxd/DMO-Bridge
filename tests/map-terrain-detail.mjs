import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {chromium} from 'playwright-core'
const s=spawn(process.execPath,['server.mjs'],{env:{...process.env,BRIDGE_PORT:'0'}})
s.stderr.on('data',d=>process.stderr.write(d))
let browser
try{
 const [line]=await once(s.stdout,'data',{signal:AbortSignal.timeout(30000)})
 const url=line.toString().trim()
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:1360,height:850}})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url);await page.click('#mapsEditor');await page.uncheck('#includeObjects')
 for(const [id,n] of [[200,5],[110,6],[1100,5]]){
  await page.fill('#terrainSearch','#'+id)
  await page.waitForFunction(id=>document.getElementById('terrainLinks').value===String(id),id)
  const response=page.waitForResponse(r=>r.url().includes('/terrain-import?')&&r.request().method()==='POST')
  await page.click('#terrainCopy')
  const body=await (await response).json()
  assert.equal(body.detailPreview.files.length,n)
  await page.waitForFunction(()=>document.getElementById('mapViewport').dataset.floorDetail==='composed')
  await page.locator('#terrainRead').filter({hasText:'Capas de piso originales combinadas.'}).waitFor()
  await page.screenshot({path:'dist/map-floor-'+id+'.png'})
  console.log('Native terrain layers composed',id,n)
 }
 assert.deepEqual(errors,[])
}finally{await browser?.close();s.kill()}
