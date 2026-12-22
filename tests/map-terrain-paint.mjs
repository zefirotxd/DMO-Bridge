import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {emptyMap,readMap,paintTexture} from '../web/map-model.js'
const child=spawn(process.execPath,['server.mjs'],{windowsHide:true,env:{...process.env,BRIDGE_PORT:'0'}})
let browser
try{
 const [line]=await once(child.stdout,'data',{signal:AbortSignal.timeout(15000)})
 const url=line.toString().trim()
 const {items}=await(await fetch(url+'/terrain-materials')).json()
 assert.ok(items.length>50,'No se indexó el conjunto completo de superficies del cliente')
 const texture=items.find(x=>/ground_002\.dds$/i.test(x.name))??items.find(x=>/ground|snow/i.test(x.name))
 assert.ok(texture)
 const a=emptyMap()
 assert.equal(paintTexture(a,3.5,3.5,2,texture.file,100),true)
 assert.deepEqual(readMap(JSON.parse(JSON.stringify(a))).texturePaint,a.texturePaint)
 for(let i=0;i<3;i++)paintTexture(a,3.5,3.5,2,null,100)
 assert.equal(readMap(a).texturePaint,undefined)
 const materials=await fetch(url+'/terrain-material?'+new URLSearchParams({file:texture.file}))
 assert.equal(materials.status,200)
 assert.ok((await materials.arrayBuffer()).byteLength>128)
 const bad=await fetch(url+'/terrain-material?'+new URLSearchParams({file:'Data\\Map\\..\\bad.dds'}))
 assert.equal(bad.status,404)
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:1440,height:960}})
 page.setDefaultTimeout(45000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url)
 await page.click('#mapsEditor')
 await page.selectOption('#brushMode','texture')
 await page.waitForFunction(file=>Array.from(document.querySelector('#terrainPaintTexture').options).some(o=>o.value===file),texture.file)
 await page.selectOption('#terrainPaintTexture',texture.file)
 await page.waitForFunction(()=>document.querySelector('#terrainPaintPreview').getContext('2d').getImageData(10,10,1,1).data[3]>0)
 const world=page.locator('#mapWorld').first(),bounds=await world.boundingBox()
 await page.mouse.click(bounds.x+bounds.width/2,bounds.y+bounds.height/2)
 const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#mapSave')])
 const plan=JSON.parse(await fs.readFile(await dl.path(),'utf8'))
 assert.ok(plan.texturePaint?.cells.some(Boolean))
 assert.deepEqual(plan.texturePaint.palette,[texture.file])
 await page.click('#mapUndo')
 const [undone]=await Promise.all([page.waitForEvent('download'),page.click('#mapSave')])
 assert.equal(JSON.parse(await fs.readFile(await undone.path(),'utf8')).texturePaint,undefined)
 await page.locator('#mapFile').setInputFiles({name:'Pintura.bridge.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(plan))})
 const [reopened]=await Promise.all([page.waitForEvent('download'),page.click('#mapSave')])
 const actual=JSON.parse(await fs.readFile(await reopened.path(),'utf8'))
 assert.deepEqual(actual.texturePaint,plan.texturePaint)
 assert.deepEqual(errors,[])
 console.log(items.length+' texturas de piso; textura original '+texture.name+' previsualizada, pintada, deshecha y reabierta desde el plano.')
}finally{await browser?.close();child.kill()}
