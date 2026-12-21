import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
const packaged=process.argv[2]&&process.argv[2]!=='--lab'
const cwd=path.resolve(packaged?process.argv[2]:'.')
const server=spawn(packaged?path.join(cwd,'runtime/node.exe'):process.execPath,process.argv.includes('--lab')?['server.mjs']:['server.mjs','--demo'],{cwd,env:{...process.env,BRIDGE_PORT:'0'}})
let browser
try{
 const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(30000)})
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:1360,height:850}})
 page.setDefaultTimeout(60000)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await page.goto(line.toString().trim())
 await page.click('#mapsEditor')
 const field=async(label,v)=>{
  const input=page.getByLabel(label,{exact:true})
  await input.fill(String(v));await input.press('Tab')
 }
 await field('ID de mapa',904)
 await field('Nombre','Costa Norte')
 const place=async(kind,x,y)=>{
  await page.click('[data-kind="'+kind+'"]')
  const b=await page.locator('#mapCanvas').boundingBox()
  await page.mouse.click(b.x+(x+.5)*b.width/32,b.y+(23.5-y)*b.height/24)
 }
 await place('spawn',3,4)
 await field('Radio en unidades del mapa',250)
 const [point]=await Promise.all([page.waitForEvent('download'),page.click('#mapResurrection')])
 assert.equal(point.suggestedFilename(),'BridgeResurrection.tsv')
 assert.equal(await fs.readFile(await point.path(),'utf8'),'904\t3500\t4500\t250\r\n')
 await page.selectOption('#brushMode','raise')
 const surfaceBox=await page.locator('#mapWorld').boundingBox()
 const cx=surfaceBox.x+surfaceBox.width/2,cy=surfaceBox.y+surfaceBox.height/2
 await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx+55,cy,{steps:4});await page.mouse.up()
 assert.doesNotMatch(await page.innerText('#heightRange'),/0 a 0 u/)
 const [relief]=await Promise.all([page.waitForEvent('download'),page.click('#mapSave')])
 const reliefData=await fs.readFile(await relief.path())
 assert.ok(JSON.parse(reliefData).heights.some(v=>v>0))
 await page.click('#mapUndo')
 assert.match(await page.innerText('#heightRange'),/0 a 0 u/)
 const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.click('#importRelief')])
 await chooser.setFiles({name:'relieve.json',mimeType:'application/json',buffer:reliefData})
 await page.waitForFunction(()=>!document.querySelector('#heightRange').textContent.includes('0 a 0 u'))
 if(process.argv.includes('--terrain')){
  const [response]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/terrain')&&r.request().method()==='POST'),page.click('#mapBuild')])
  const output=await response.json()
  assert.equal(response.status(),200,output.error)
  assert.equal(output.id,904)
  assert.equal(output.width,32000)
  assert.equal(output.height,24000)
  assert.equal((await fs.readdir(output.folder)).length,10)
  await page.getByText(/Reapertura verificada/).waitFor()
  console.log(output.folder)
 }
 await page.click('#mapUndo')
 await page.click('#mapDimension')
 await place('block',8,0);await field('Ancho',3);await field('Alto',14)
 await place('block',19,10);await field('Ancho',4);await field('Alto',14)
 await place('npc',5,17);await field('ID de NPC',90003)
 await place('portal',28,16);await field('ID destino',1)
 assert.match(await page.innerText('#mapIssues'),/Sin conflictos/)
 await fs.mkdir('dist',{recursive:true})
 await page.screenshot({path:'dist/map-editor.png'})
 await page.click('#mapDimension')
 const world=page.locator('#mapWorld')
 await world.waitFor()
 await page.click('[data-kind="prop"]')
 const rect=await world.boundingBox(),x=rect.x+rect.width/2,y=rect.y+rect.height/2
 await page.mouse.click(x,y)
 await field('Giro (°)',45)
 await field('Escala',1.5)
 const old=await page.getByLabel('Columna',{exact:true}).inputValue()
 await page.mouse.move(x,y);await page.mouse.down()
 await page.mouse.move(x+80,y+20,{steps:6});await page.mouse.up()
 assert.notEqual(await page.getByLabel('Columna',{exact:true}).inputValue(),old)
 await page.waitForTimeout(600)
 await page.screenshot({path:'dist/map-3d.png'})
 if(process.argv.includes('--lab')){
  async function choose(label,q){
   await page.getByPlaceholder('Buscar modelo o ID…').fill(q)
   await page.getByLabel(label,{exact:true}).selectOption({index:1})
  }
  await choose('Objeto NIF','D_public_037(Truck)')
  await page.locator('#worldStatus').filter({hasText:'1 NIF'}).waitFor()
  await page.click('[data-kind="npc"]')
  await page.mouse.click(x-50,y+30)
  await choose('Modelo NPC','VendingMachine')
  await page.locator('#worldStatus').filter({hasText:'2 NIF'}).waitFor()
  await page.getByText('Enfocar modelo',{exact:true}).click()
  await page.waitForTimeout(600)
  await page.screenshot({path:'dist/map-real.png'})
  console.log('Dos modelos reales verificados en la misma escena.')
  assert.deepEqual(errors,[])
  assert.match(await page.innerText("#worldStatus"),/2 NIF/)
 }else{
 await page.click('#mapDimension')
 assert.equal(await page.getByLabel('Giro (°)').inputValue(),'45')
 await page.getByText('Eliminar elemento',{exact:true}).click()
 await place('block',13,0);await field('Alto',24)
 assert.match(await page.innerText('#mapIssues'),/No hay camino/)
 await page.click('#mapUndo');await page.click('#mapUndo')
 const [download]=await Promise.all([page.waitForEvent('download'),page.click('#mapSave')])
 const buffer=await fs.readFile(await download.path())
 const saved=JSON.parse(buffer)
 assert.equal(saved.items.length,5)
 await page.click('#mapNew')
 await page.setInputFiles('#mapFile',{name:'proyecto.json',mimeType:'application/json',buffer})
 await page.locator('#mapCount').filter({hasText:'5 elementos'}).waitFor()
 assert.equal(await page.getByLabel('Nombre',{exact:true}).inputValue(),'Costa Norte')
 assert.deepEqual(errors,[])
 console.log('Plano en Chrome: creación, ruta, barrera, deshacer, descarga y reapertura OK.')
 }
}finally{await browser?.close();server.kill()}
