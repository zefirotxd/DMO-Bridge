import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {emptyMap,addPoint} from '../web/map-model.js'
const srv=spawn(process.execPath,['server.mjs'],{env:{...process.env,BRIDGE_PORT:'0'}})
srv.stderr.on('data',d=>process.stderr.write(d))
let browser
try{
 const [line]=await once(srv.stdout,'data',{signal:AbortSignal.timeout(30000)})
 const url=line.toString().trim(),origin=new URL(url).origin
 const {items}=await fetch(origin+'/list').then(r=>r.json())
 const smoke=items.find(i=>i.name==='DT_smoke_black')
 assert.ok(smoke?.mapEffect)
 assert.ok(items.find(i=>i.name==='3_DatsInside_ComEff')?.mapMotion)
 const tex=await fetch(origin+'/map-effect-texture?'+new URLSearchParams({id:smoke.id,name:'Smoke_011.dds'}))
 assert.equal(tex.status,200)
 assert.equal(Buffer.from(await tex.arrayBuffer()).subarray(0,4).toString(),'DDS ')
 const m=emptyMap();m.name='Escena de humo'
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:1360,height:850}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/THREE|shader/i.test(m.text()))errors.push(m.text())})
 await page.goto(url);await page.click('#mapsEditor')
 await page.setInputFiles('#mapFile',{name:'efecto-original.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(m))})
 await page.click('#resourcePanel summary');await page.selectOption('#resourceKind','effect');await page.fill('#resourceQuery','DT_smoke_black')
 await page.locator('#resourceResults option').filter({hasText:'DT_smoke_black'}).waitFor({state:'attached'})
 await page.click('#resourcePlace')
 await page.locator('#mapCanvas').click()
 assert.equal(await page.locator('#mapAnimate').isChecked(),true)
 const [download]=await Promise.all([page.waitForEvent('download'),page.click('#mapSave')])
 const copy=JSON.parse(await fs.readFile(await download.path(),'utf8'))
 const added=copy.items.find(o=>o.nif===smoke.nif)
 assert.equal(added?.mapEffect,true);assert.equal(added.solid,false)
 await page.setInputFiles('#mapFile',{name:'efecto-reutilizado.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...copy,name:'Otro mapa',id:22}))})
 const shader=page.waitForResponse(r=>r.url().includes('/map-effect-texture')&&r.ok())
 await page.click('#mapDimension');await shader
 await page.waitForFunction(()=>+document.getElementById('mapWorld').dataset.effects===1&&+document.getElementById('mapWorld').dataset.motionFrame>3,null,{timeout:12000})
 assert.deepEqual(errors,[])
 await page.screenshot({path:'dist/map-effect-smoke.png'})
 const texOmega=await fetch(origin+'/map-model-texture?id=71072&name=OMEGAMON.dds')
 assert.equal(texOmega.status,200);assert.equal(texOmega.headers.get('x-bridge-texture'),'tga')
 const invalid=await fetch(origin+'/map-model-texture?'+new URLSearchParams({id:'71072',name:'../omegamon.tga'}))
 assert.equal(invalid.status,404)
 const omega=items.find(x=>x.id==='71072')
 const next=emptyMap();const npc=addPoint(next,'npc',15,11);Object.assign(npc,{id:14,ref:94094,nif:omega.nif,npcModel:71072,npcName:'Omegamon'})
 page.on('response',r=>{if(/71072|map-model-texture/.test(r.url()))console.log('NPC fetch',r.status(),new URL(r.url()).pathname,new URL(r.url()).search)})
 await page.setInputFiles('#mapFile',{name:'omegamon.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(next))})
 if(!(await page.locator('#mapWorld').isVisible()))await page.click('#mapDimension')
 await page.waitForFunction(()=>JSON.parse(document.getElementById('mapWorld').dataset.npcTextures||'[]').some(row=>row[0]===14&&row[1]===4&&row[2]===4),null,{timeout:20000}).catch(async e=>{console.error(await page.evaluate(()=>Object.fromEntries(['mapAlert','worldStatus','mapWorld'].map(id=>{const n=document.getElementById(id);return [id,{text:n.textContent,data:{...n.dataset}}]}))),errors);throw e})
 console.log('Omegamon: texture resolves from Pack01 and appears on NPC surfaces',await page.getAttribute('#mapWorld','data-npc-textures'))
 console.log('Original Smoke_011 DDS, Gamebryo particle frames, and browser shader verified')
}finally{await browser?.close();srv.kill()}
