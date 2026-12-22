import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {chromium} from 'playwright-core'
const prefs=await fs.mkdtemp(path.join(os.tmpdir(),'bridge-language-'))
let server,browser
const disconnect=async()=>{if(server&&server.exitCode===null&&server.signalCode===null){const p=once(server,'exit');server.kill();await p}}
async function boot(){
 server=spawn(process.execPath,['server.mjs','--demo'],{env:{...process.env,BRIDGE_PORT:'0',BRIDGE_PREFS_DIR:prefs}})
 const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(15000)})
 return line.toString().trim()
}
try{
 const first=await boot()
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:1360,height:850}})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto(first)
 await page.locator('#firstLanguage').waitFor({state:'visible'})
 async function setLocale(button,locale,expected){
  await page.click(button);await page.selectOption('#languageChoice',locale);await page.click('#languageSave')
  await page.locator('#languageDialog').waitFor({state:'hidden'})
  await page.waitForFunction(l=>document.documentElement.lang===l,locale)
  assert.equal(await page.locator('#mapsEditor').innerText(),expected)
 }
 await setLocale('#languagePromptButton','en','Maps')
 async function checkImportError(message){
  await page.locator('#file').setInputFiles({name:'invalid.glb',mimeType:'model/gltf-binary',buffer:Buffer.alloc(24)})
  await page.locator('#toast').filter({hasText:message}).waitFor({state:'visible'})
 }
 await checkImportError('A valid binary GLB from Blender is required.')
 await page.click('#mapsEditor')
 await page.getByLabel('Name',{exact:true}).fill('Unchanged draft')
 await setLocale('#mapLanguage','pt','Mapas')
 assert.equal(await page.locator('#mapDialog').evaluate(el=>el.open),true)
 assert.equal(await page.locator('#mobSpawns').innerText(),'Aparições de mobs')
 assert.equal(await page.getByText('Pintar textura DMO',{exact:true}).count(),1)
 assert.equal(await page.getByLabel('Nome',{exact:true}).inputValue(),'Unchanged draft')
 await page.click('#mapClose')
 await checkImportError("É necessário um GLB binário válido do Blender.")
 for(const [code,label] of [['ko','지도'],['ja','マップ'],['zh-CN','地图'],['ru','Карты'],['ar','الخرائط']])
 { await setLocale('#languageSettings',code,label); await checkImportError(({"pt":"É necessário um GLB binário válido do Blender.","ko":"Blender에서 내보낸 유효한 바이너리 GLB가 필요합니다.","ja":"Blender から出力した有効なバイナリ GLB が必要です。","zh-CN":"需要 Blender 导出的有效二进制 GLB 文件。","ru":"Требуется корректный двоичный GLB из Blender.","ar":"يلزم ملف GLB ثنائي صالح من Blender."})[code]) }
 assert.equal(await page.locator('html').getAttribute('dir'),'rtl')
 await setLocale('#languageSettings','es','Mapas')
 await checkImportError('Se necesita un GLB binario válido de Blender.')
 assert.equal(await page.locator('html').getAttribute('dir'),'ltr')
 await setLocale('#languageSettings','en','Maps')
 assert.deepEqual(JSON.parse(await fs.readFile(path.join(prefs,'language.json'),'utf8')),{language:'en'})
 const rejected=await fetch(first+'/ui-language',{method:'POST',headers:{Origin:'https://example.com','Content-Type':'application/json','x-bridge':'ui-language'},body:'{"language":"es"}'})
 assert.equal(rejected.status,403)
 await disconnect()
 const second=await boot()
 await page.goto(second)
 await page.waitForFunction(()=>document.documentElement.lang==='en')
 assert.equal(await page.locator('#firstLanguage').isHidden(),true)
 assert.deepEqual(errors,[])
 console.log('Ocho idiomas, cambio con mapa abierto, RTL, persistencia tras reinicio y protección del ajuste verificados.')
}finally{
 await browser?.close();await disconnect()
 for(const f of ['language.json']){try{await fs.unlink(path.join(prefs,f))}catch(e){if(e.code!=='ENOENT')throw e}}
 await fs.rmdir(prefs)
}
