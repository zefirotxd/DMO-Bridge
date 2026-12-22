import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {chromium} from 'playwright-core'
import {emptyMap,addPoint} from '../web/map-model.js'
const server=spawn(process.execPath,['server.mjs'],{env:{...process.env,BRIDGE_PORT:'0'}})
let browser
try{
 const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(30000)})
 const url=line.toString().trim(),origin=new URL(url).origin
 const {items}=await fetch(origin+'/list').then(r=>r.json())
 const prop=items.find(o=>o.name==='3_DatsInside_ComEff')
 assert.ok(prop)
 const m=emptyMap(),placed=addPoint(m,'prop',15,11);Object.assign(placed,{nif:prop.nif,mapMotion:true})
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:1360,height:850}})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url);await page.click('#mapsEditor')
 await page.setInputFiles('#mapFile',{name:'dats-textura-animada.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(m))})
 await page.click('#mapDimension')
 await page.waitForFunction(()=>document.getElementById('mapWorld').dataset.preloading==='false')
 await page.check('#mapAnimate')
 await page.waitForFunction(()=>Number(document.getElementById('mapWorld').dataset.textureMotions)>0&&Number(document.getElementById('mapWorld').dataset.motionFrame)>2,null,{timeout:12000})
 assert.deepEqual(errors,[])
 console.log('Real non-portal texture animation verified after preload')
}finally{await browser?.close();server.kill()}
