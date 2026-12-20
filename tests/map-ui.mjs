import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
const cwd=path.resolve(process.argv[2]||'.')
const server=spawn(process.argv[2]?path.join(cwd,'runtime/node.exe'):process.execPath,['server.mjs','--demo'],{cwd,env:{...process.env,BRIDGE_PORT:'0'}})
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
 await place('block',8,0);await field('Ancho',3);await field('Alto',14)
 await place('block',19,10);await field('Ancho',4);await field('Alto',14)
 await place('npc',5,17);await field('ID de NPC',901)
 await place('portal',28,16);await field('ID destino',905)
 assert.match(await page.innerText('#mapIssues'),/Sin conflictos/)
 await fs.mkdir('dist',{recursive:true})
 await page.screenshot({path:'dist/map-editor.png'})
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
}finally{await browser?.close();server.kill()}
