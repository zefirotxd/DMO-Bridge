import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

const lab=process.argv.includes('--lab')
const server=spawn(process.execPath,lab?['server.mjs']:['server.mjs','--demo'],{env:{...process.env,BRIDGE_PORT:'0'}})
let browser
try{
 const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(30000)})
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:1360,height:850}})
 page.setDefaultTimeout(60000)
 const errors=[]
 page.on('pageerror',error=>{console.log(error.message);errors.push(error.message)})
 await page.goto(line.toString().trim())
 await page.click('#mapsEditor')
 await page.click('#giantMap')
 assert.equal(await page.innerText('#mapSize'),'192000 × 192000 u')
 assert.ok(await page.isVisible('#mapMini'))
 assert.equal(await page.getAttribute('#navStatus','data-mode'),'estimate')
 const set=async(label,value)=>{
  const input=page.getByLabel(label,{exact:true})
  await input.fill(String(value));await input.press('Tab')
 }
 await set('ID de mapa',904)
 await set('Radio en unidades del mapa',250)
 await page.click('#mapMini',{position:{x:25,y:35}})
 await page.click('#mapFit')
 await page.click('#mapDimension')
 const b=await page.locator('#mapCanvas').boundingBox()
 const at=(x,y)=>page.mouse.click(b.x+(x+.5)*b.width/128,b.y+(127.5-y)*b.height/128)
 await page.click('[data-kind="spawn"]')
 await at(4,4)
 await page.click('[data-kind="portal"]')
 if(lab)await page.selectOption('#libraryModel',{index:1})
 await at(8,6)
 await page.getByText('Crear portal de regreso',{exact:true}).click()
 await at(118,115)
 assert.equal(await page.innerText('#mapCount'),'3 elementos')
 const save=async()=>{
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('#mapSave')])
  return JSON.parse(await fs.readFile(await file.path(),'utf8'))
 }
 const project=await save()
 const [spawn,a,c]=project.items
 assert.equal(a.ref,904);assert.equal(c.ref,904)
 assert.ok(a.destX>150000&&c.destX<30000)
 if(lab)assert.ok(a.nif&&a.nif===c.nif)
 if(process.argv.includes('--terrain')){
  const [response]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/terrain')&&r.request().method()==='POST',{timeout:240000}),page.click('#mapBuild')])
  const output=await response.json()
  assert.equal(response.status(),200,output.error)
  assert.equal(output.width,192000);assert.equal(output.height,192000);assert.equal(output.portals,2)
  assert.equal(await page.getAttribute('#navStatus','data-mode'),'emr')
  console.log('Terreno verificado',output.folder)
 }
 await page.getByText('Probar desde este portal',{exact:true}).click()
 assert.match(await page.innerText('#walkInfo'),/E para cruzar/)
 await page.keyboard.press('e')
 assert.match(await page.innerText('#mapCoords'),new RegExp('X '+c.destX+' · Y '+c.destY))
 assert.match(await page.innerText('#walkInfo'),/Cruzaste/)
 if(process.argv.includes('--terrain'))assert.match(await page.innerText('#mapCoords'),/EMR/)
 await page.keyboard.down('a')
 await page.waitForFunction(x=>!document.querySelector('#mapCoords').textContent.startsWith('X '+x+' ·'),c.destX)
 await page.keyboard.up('a')
 await page.keyboard.press('Escape')
 assert.ok(await page.isVisible('#mapDialog'))
 assert.equal(await page.innerText('#mapWalk'),'Recorrer')
 await page.click('#mapUndo')
 assert.equal(await page.innerText('#mapCount'),'2 elementos')
 assert.equal(await page.getAttribute('#navStatus','data-mode'),'estimate')
 await page.click('#mapRedo')
 assert.deepEqual(await save(),project)
 await page.click('#mapWalk')
 assert.match(await page.innerText('#mapCoords'),/X 6750 · Y 6750/)
 await page.click('#mapWalk')
 if(lab){
  await page.click('[data-kind="prop"]')
  await page.fill('#libraryQuery','D_public_037(Truck)')
  await page.check('#repeatModel')
  await page.click('#mapDimension')
  await at(20,22);await at(25,22)
  const more=await save()
  assert.equal(more.items.length,5)
  assert.ok(more.items.slice(-2).every(o=>o.nif.includes('Truck')))
 }
 await page.click('#valleyMap')
 if(lab){
  await page.waitForFunction(()=>document.querySelector('#worldStatus').dataset.remaining==='0')
  assert.equal(await page.getAttribute('#worldStatus','data-failed'),'0')
  assert.ok(Number(await page.getAttribute('#worldStatus','data-models'))>100)
 }
 await page.selectOption('#sceneKind','portal')
 assert.match(await page.innerText('#sceneRange'),/de 4/)
 await page.click('#sceneFocus')
 await page.click('#mapFit')
 await fs.mkdir('dist',{recursive:true})
 await page.screenshot({path:'dist/valle-'+(lab?'lab':'demo')+'.png'})
 assert.deepEqual(errors,[])
 console.log('Mapa gigante, minimapa, regreso, recorrido y deshacer verificados.')
}finally{await browser?.close();server.kill()}
