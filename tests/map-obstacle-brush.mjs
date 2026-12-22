import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {emptyMap,readMap,addPoint,paintObstacles,analyze,canStand} from '../web/map-model.js'
const m=emptyMap();addPoint(m,'block',1,1)
const bits=new Uint8Array(Math.ceil(m.width*m.height/8))
bits[(1+5*m.width)>>3]|=1<<((1+5*m.width)&7)
const original={step:m.step,bytes:bits}
paintObstacles(m,18.5,5.5,1,true,{x:4.5,y:5.5})
for(let x=4;x<=18;x++)assert.equal(canStand(m,analyze(m).blocked,original,(x+.5)*m.step,5500),false)
paintObstacles(m,10.5,5.5,1,false)
const reloaded=readMap(JSON.parse(JSON.stringify(m))),checked=analyze(reloaded)
assert.equal(canStand(reloaded,checked.blocked,original,10500,5500),true)
assert.equal(canStand(reloaded,checked.blocked,original,1500,5500),false)
assert.equal(reloaded.items.some(o=>o.kind==='block'&&!o.paintBlock&&o.x===1&&o.y===1),true)
const server=spawn(process.execPath,['server.mjs','--demo'],{env:{...process.env,BRIDGE_PORT:'0'},windowsHide:true})
let browser
try{
 const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(15000)})
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:1440,height:950}})
 page.setDefaultTimeout(35000)
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto(line.toString().trim());await page.click('#mapsEditor')
 await page.selectOption('#brushMode','block-paint')
 await page.locator('#brushRadius').fill('1')
 const b=await page.locator('#mapCanvas').boundingBox()
 const pos=(x,y)=>[b.x+(x+.5)*b.width/32,b.y+(23.5-y)*b.height/24]
 await page.mouse.move(...pos(5,9));await page.mouse.down();await page.mouse.move(...pos(18,9));await page.mouse.up()
 const dump=async()=>{const [f]=await Promise.all([page.waitForEvent('download'),page.click('#mapSave')]);return JSON.parse(await fs.readFile(await f.path(),'utf8'))}
 const painted=await dump()
 for(let x=5;x<=18;x++)assert.equal(canStand(painted,analyze(painted).blocked,null,(x+.5)*1000,9500),false)
 await page.selectOption('#brushMode','block-erase')
 const now=await page.locator('#mapCanvas').boundingBox()
 await page.locator('#mapCanvas').click({position:{x:11.5*now.width/32,y:14.5*now.height/24}})
 const erased=await dump()
 assert.equal(canStand(erased,analyze(erased).blocked,null,11500,9500),true,JSON.stringify({items:erased.items,errors}))
 await page.click('#mapUndo')
 const undone=await dump()
 assert.deepEqual(undone.items,painted.items)
 assert.deepEqual(errors,[])
 console.log('Pincel sin huecos, borrador y Deshacer en el navegador. El bloqueo EMR original se conserva.')
}finally{await browser?.close();server.kill()}
