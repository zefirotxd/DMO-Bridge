import {projectBrowser} from './project-browser.mjs'
import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'

const cwd=path.resolve(process.argv[2]||'.')
const server=spawn(process.argv[2]?path.join(cwd,'runtime/node.exe'):process.execPath,
 ['server.mjs','--demo'],{cwd,env:{...process.env,BRIDGE_PORT:'0'},stdio:['ignore','pipe','inherit']})
let browser
try{
 const [url]=await once(server.stdout,'data',{signal:AbortSignal.timeout(15000)})
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--enable-webgl']})
 const page=await browser.newPage({viewport:{width:1400,height:866}})
 page.setDefaultTimeout(90000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 await page.route('**/ui-language',route=>route.fulfill({json:{language:'es'}}))
 await page.goto(url.toString().trim())
 await page.waitForFunction(()=>document.querySelector('#properties').innerText.includes('Baliza'))
 await fs.mkdir('dist',{recursive:true})
 await page.waitForTimeout(600)
 assert.equal(await page.locator('body > header').evaluate(el=>Array.from(el.childNodes).some(n=>n.nodeType===3&&n.textContent.trim())),false)
 await page.screenshot({path:'dist/preview.png'})
 await page.click('#prepare')
 assert.match(await page.innerText('#prepareDetails'),/Conectá el laboratorio/)
 assert.ok(await page.isDisabled('#fixGLB'))
 await page.keyboard.press('Escape')
 await projectBrowser(page)
 await page.click('#dmoTab')
 await page.click('#environment')
 assert.match(await page.innerText('#labDetails'),/Elegir mi cliente de DMO/)
 await page.keyboard.press('Escape')
 await page.click('#sceneTab')
 const frame=page.locator('#frameNumber')
 await page.click('#nextFrame')
 assert.equal(await frame.inputValue(),'1')
 await page.keyboard.press('ArrowLeft')
 assert.equal(await frame.inputValue(),'0')
 await page.selectOption('#fps','24 fps')
 const go=async n=>{await frame.fill(String(n));await frame.press('Enter')}
 await go(6);await page.click('#markA')
 await go(18);await page.click('#markB')
 await page.click('#markA')
 assert.match(await page.innerText('#toast'),/anterior/)
 await page.click('#previous')
 assert.equal(await frame.inputValue(),'6')
 await page.click('#play')
 await page.waitForTimeout(900)
 await page.click('#play')
 assert.ok(+await frame.inputValue()>=6&&+await frame.inputValue()<18)
 await page.click('#loop');await page.click('#play')
 await page.waitForFunction(()=>document.querySelector('#frameNumber').value==='18')
 await page.waitForTimeout(200)
 assert.equal(await frame.inputValue(),'18')
 const download=async id=>{
  const [file]=await Promise.all([page.waitForEvent('download'),page.click(id)])
  return fs.readFile(await file.path())
 }
 const png=await download('#capture')
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
 assert.ok(png.readUInt32BE(16)>300&&png.readUInt32BE(20)>200)
 const review=JSON.parse(await download('#report')).revision
 assert.deepEqual([review.inicio,review.fin,review.cuadro,review.fps,review.repetir],[.25,.75,18,24,false])
 await page.click('#clearRange')
 await page.click('#previous')
 await page.click('#checkTab')
 await page.locator('#restoreReview').waitFor()
 const load=revision=>page.setInputFiles('#reviewFile',{name:'informe.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({revision}))})
 await load({...review,huella:'otra'})
 await page.locator('#toast').filter({hasText:'no corresponde'}).waitFor()
 assert.equal(await frame.inputValue(),'0')
 await load({...review,fin:-1})
 await page.locator('#toast').filter({hasText:'inválidos'}).waitFor()
 assert.equal(await page.isVisible('#interval'),false)
 await load(review)
 await page.locator('#toast').filter({hasText:'restaurada'}).waitFor()
 assert.equal(await frame.inputValue(),'18')
 assert.ok(await page.isVisible('#interval'))
 for(const width of [1400,1050,900,768,390]){
  await page.setViewportSize({width,height:800})
  await page.waitForTimeout(250)
  await page.locator('.timeline').screenshot({path:'dist/review-'+width+'.png'})
  assert.ok(await page.locator('.timeline').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Overflow '+width)
 }
 await page.click('#clearRange')
 assert.equal(await page.isVisible('#interval'),false)
 await page.click('#previous')
 assert.equal(await frame.inputValue(),'0')
 assert.deepEqual(errors,[])
 console.log('Revisión por cuadro, tramo, PNG, informe y cinco anchos verificados.')
}finally{await browser?.close();server.kill()}
