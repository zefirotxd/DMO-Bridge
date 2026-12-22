import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {chromium} from 'playwright-core'
import {formatSpawns,readSpawns} from '../web/mob-spawns.js'
import {emptyMap,addPoint} from '../web/map-model.js'
const map={...emptyMap(),id:123,name:'Mapa de prueba'}
addPoint(map,'spawn',1,2)
addPoint(map,'block',4,4)
const rows=[{mapId:456,mobId:7,x:200,y:300,radius:50,count:4,respawnSeconds:25}]
assert.deepEqual(readSpawns(formatSpawns(rows)),rows)
assert.throws(()=>readSpawns('dbId\tPosition\n10\t2'))
assert.throws(()=>formatSpawns([{...rows[0],count:-1}]))
const server=spawn(process.execPath,['server.mjs','--demo'],{env:{...process.env,BRIDGE_PORT:'0'}})
let browser
try{
 const [address]=await once(server.stdout,'data',{signal:AbortSignal.timeout(20000)})
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:1360,height:850}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e))
 await page.goto(address.toString().trim())
 await page.click('#mapsEditor')
 await page.setInputFiles('#mapFile',{name:'test.bridge.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(map))})
 await page.locator('#mapCount').filter({hasText:'2 elementos'}).waitFor()
 await page.click('#mobSpawns')
 await page.setInputFiles('#mobFile',{name:'initial.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(formatSpawns(rows))})
 await page.locator('#mobSummary').filter({hasText:'1 en la tabla'}).waitFor()
 await page.fill('#mob-mobId','42')
 await page.fill('#mob-x','4500')
 await page.fill('#mob-y','4500')
 await page.click('#mobApply')
 await page.locator('#mobFeedback').filter({hasText:'zona bloqueada'}).waitFor()
 await page.click('#mobUsePoint')
 await page.fill('#mob-count','8')
 await page.fill('#mob-respawnSeconds','45')
 await page.click('#mobApply')
 await page.locator('#mobRows option').filter({hasText:'Mob 42'}).waitFor()
 const [file]=await Promise.all([page.waitForEvent('download'),page.click('#mobWrite')])
 assert.deepEqual(readSpawns(await fs.readFile(await file.path(),'utf8')),[rows[0],{mapId:123,mobId:42,x:1500,y:2500,radius:500,count:8,respawnSeconds:45}])
 assert.deepEqual(errors,[])
 console.log('Mobs: importación, bloqueo, nueva aparición, TSV y preservación de otros mapas verificados.')
}finally{await browser?.close();server.kill()}
