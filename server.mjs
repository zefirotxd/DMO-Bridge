import {matchesTheme} from './web/map-model.js'
import {sampleBase,previewBase,terrainMaterial} from './terrain-color.mjs'
import {importTerrain,duplicateTerrainDecoration} from './terrain-import.mjs'
import {importTables,packedNpcDefinitions,packedMapTables,originalNavigation} from './terrain-tables.mjs'
import {available,buildTerrain} from './terrain.mjs'
import {kfmEditor} from './kfm.mjs'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
import {enabled,diagnostics,tables,pack03} from './environment.mjs'
import {catalog} from './catalog.mjs'
import {workshop} from './workshop.mjs'
process.chdir(path.dirname(fileURLToPath(import.meta.url)))
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.glb':'model/gltf-binary'}
const routes={'/i18n.js':'web/i18n.js','/mob-spawns.js':'web/mob-spawns.js','/map-terrain-detail.js':'web/map-terrain-detail.js','/map-effects.js':'web/map-effects.js','/map-3d.js':'web/map-3d.js','/map-model.js':'web/map-model.js','/map-editor.js':'web/map-editor.js','/preflight.js':'web/preflight.js','/prepare.js':'web/prepare.js','/projects.js':'web/projects.js','/audit.js':'web/audit.js','/textures.js':'web/textures.js','/':'web/index.html','/app.js':'web/app.js','/style.css':'web/style.css','/Baliza.glb':'examples/Baliza.glb','/icons.js':'node_modules/lucide/dist/umd/lucide.min.js'}
for(const name of ['three.module.js','three.core.js'])routes['/'+name]='node_modules/three/build/'+name
for(const name of ['controls/OrbitControls.js','loaders/GLTFLoader.js','loaders/TGALoader.js','utils/BufferGeometryUtils.js'])routes['/addons/'+name]='node_modules/three/examples/jsm/'+name
let db,why,heartbeat=Date.now()
if(!enabled)why='Modo de demostración. Importá un GLB o usá Baliza.'
else try{db=catalog()}catch(e){why='No se pudo abrir el catálogo local. Revisá que sea un cliente de DMO compatible.';console.error(e.message)}
let scanned=false
if(db&&fs.existsSync('objetos.json'))try{
 const checked=new Map(JSON.parse(fs.readFileSync('objetos.json','utf8')).filter(x=>!x.reason).map(x=>[x.nif,x.meshes]))
 for(const x of db.list)if(x.group==='Objeto')x.candidate=checked.get(x.nif)||0
 scanned=true
}catch{console.warn('Índice de objetos inválido. Volvé a indexar para activar los filtros.')}
const status=diagnostics(db,scanned)
function referenceRows(name){
 if(!enabled)return []
 try{
  const file=path.join(tables,name+'.tsv')
  if(fs.statSync(file).size>8*1024*1024)return []
  return fs.readFileSync(file,'utf8').trimEnd().split(/\r?\n/).slice(1).map(row=>row.split('\t'))
 }catch{return []}
}
let nativeMapRows=null,mapTableError
if(db&&pack03)try{nativeMapRows=packedMapTables(pack03.index,pack03.pack)}
catch(e){mapTableError=e.message;console.warn('Tablas de mapas: '+mapTableError)}
const mapRows=kind=>nativeMapRows?.[kind]??(pack03?[]:referenceRows({
 maps:'pack03-mapas',npcs:'pack03-npc',portals:'pack03-portales'
}[kind]))
if(db)status.checks.push({label:'Tablas de mapas',ok:Boolean(nativeMapRows),
 hint:mapTableError||(nativeMapRows?'MapList, MapNpc y MapPortal leídas desde Pack03.':'Pack03 ausente. Se puede usar la referencia local si está disponible.')})
function mapReferences(){
 const maps=mapRows('maps').map(([id,name,,,width,height])=>({
  id:Number(id),name,width:Number(width),height:Number(height)
 })).filter(m=>[m.id,m.width,m.height].every(n=>Number.isSafeInteger(n)&&n>0))
 const rows=mapRows('npcs')
 const npcs=[...new Set((rows.length?rows:referenceRows('npc-en-mapas')).map(row=>Number(row[0])).filter(n=>Number.isSafeInteger(n)&&n>0))]
 return {maps,npcs,staticAssets:db?.list.filter(x=>x.staticModel)||[],npcAssets:db?[...(placedNpcDefinitions()?.values()||[])].map(n=>({...n,nif:db.items.get(String(n.model))?.nif||''})):[]}
}
const indexedTerrains=db?referenceRows('pack01-terrenos').filter(([p])=>/^Map\\.+\.nif$/i.test(p)):[]
const terrains=indexedTerrains.length?indexedTerrains:[...new Map((nativeMapRows?.maps||[])
 .filter(([, , name])=>/^Data\\Map\\.+\.nif$/i.test(name)&&db.hasTerrainTexture(name))
 .map(([, , name,,width,height])=>[name.toLowerCase(),[name.slice(5),width,height]])).values()]

const mapIDs=new Map(),mapNames=new Map()
if(db)for(const [id,label,name,,,,description] of mapRows('maps')){
 const key=name?.toLowerCase().replace(/^\.\\/,'')
 if(!key||!Number.isSafeInteger(+id)||+id<=0)continue
 if(!mapIDs.has(key))mapIDs.set(key,[])
 mapIDs.get(key).push(+id)
 mapNames.set(+id,{id:+id,name:description||label,code:label})
}

let paintCatalog
function terrainPaintFiles(){
 if(paintCatalog)return paintCatalog
 const paths=new Map()
 if(db)for(const [name] of terrains)try{
  const {layers}=importTerrain(db.terrainBytes('Data\\'+name),name)
  for(const leaf of layers.leafInfo)for(const p of leaf.layers){
   const file=p.replace(/^\.\\/,'')
   if(!/^Data\\Map\\[a-z0-9_ .()\\-]+\.(dds|tga)$/i.test(file)||file.split('\\').includes('..')||!db.hasTerrainTexture(file))continue
   const key=file.toLowerCase(),entry=paths.get(key)
   if(entry)entry.uses++
   else paths.set(key,{name:path.win32.basename(file),file,uses:1})
  }
 }catch{}
 paintCatalog=new Map([...paths.values()].sort((a,b)=>a.name.localeCompare(b.name)||a.file.localeCompare(b.file)).map(row=>[row.file,row]))
 return paintCatalog
}
const terrainTextureRefs=new Map()
const sourcesFor=name=>mapIDs.get(('data\\'+name).toLowerCase())||[]
let npcDefs
function placedNpcDefinitions(){
 if(npcDefs!==undefined)return npcDefs
 if(!pack03)return (npcDefs=null)
 try{npcDefs=packedNpcDefinitions(pack03.index,pack03.pack)}
 catch(e){npcDefs=null;console.warn('NPC de Pack03: '+e.message)}
 return npcDefs
}
let inventoryPromise
async function inventoryCatalog(){
 const file=path.join(path.dirname(tables),'BinXmlConverter','XML','ItemList','ItemList.xml')
 return inventoryPromise??=(async()=>{
  try{
   if((await fs.promises.stat(file)).size>64*1024*1024)throw Error('ItemList.xml supera 64 MB.')
   const xml=await fs.promises.readFile(file,'utf8')
   const decode=text=>text.replace(/&(?:amp|lt|gt|quot|apos|#\d{1,7}|#x[0-9a-f]{1,6});/gi,entity=>{
    const named={'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'"}
    if(named[entity])return named[entity]
    if(entity[1]!=='#')return entity
    const n=entity[2]?.toLowerCase()==='x'?parseInt(entity.slice(3,-1),16):Number(entity.slice(2,-1))
    return Number.isInteger(n)&&n>0&&n<=0x10ffff?String.fromCodePoint(n):'\uFFFD'
   })
   const items=new Map()
   for(const m of xml.matchAll(/<s_dwItemID>(\d+)<\/s_dwItemID>\s*<s_szName>([^<]{0,512})<\/s_szName>\s*<s_nIcon>(-?\d+)<\/s_nIcon>/g)){
    const id=Number(m[1])
    if(id>0&&Number.isSafeInteger(id)&&!items.has(id))items.set(id,{id,name:decode(m[2].trim())||'Item #'+id,icon:+m[3]})
   }
   if(!items.size)throw Error('No se reconocieron los registros.')
   return {items:[...items.values()],available:true}
  }catch{return {items:[],available:false}}
 })()
}
const lab=db&&workshop(db,process.env.BRIDGE_PROJECT||undefined)
const manager=db&&kfmEditor(db,process.env.BRIDGE_PROJECT||undefined)
// Deduplicate native work between concurrent requests and revisits to the same model.
const mapPreviewCache=new Map(),mapPreviewPending=new Map()
let mapPreviewBytes=0
const mapPreviewLimit=96*1024*1024
async function mapPreview(key,read,res){
 if(mapPreviewCache.has(key)){
  const resource=mapPreviewCache.get(key)
  mapPreviewCache.delete(key);mapPreviewCache.set(key,resource)
  res.setHeader('Server-Timing','bridge-preview;desc="hit"')
  return resource
 }
 if(mapPreviewPending.has(key)){
  res.setHeader('Server-Timing','bridge-preview;desc="shared"')
  return mapPreviewPending.get(key)
 }
 res.setHeader('Server-Timing','bridge-preview;desc="miss"')
 const pending=Promise.resolve().then(read)
 mapPreviewPending.set(key,pending)
 try{
  const bytes=await pending
  if(bytes.length<=mapPreviewLimit/4){
   while(mapPreviewCache.size&&(mapPreviewBytes+bytes.length>mapPreviewLimit||mapPreviewCache.size>=800)){
    const old=mapPreviewCache.keys().next().value
    mapPreviewBytes-=mapPreviewCache.get(old).length;mapPreviewCache.delete(old)
   }
   mapPreviewBytes+=bytes.length;mapPreviewCache.set(key,bytes)
  }
  return bytes
 }finally{mapPreviewPending.delete(key)}
}
const supportedLanguages=new Set(['es','en','pt','ko','ja','zh-CN','ru','ar'])
const prefsDir=path.resolve(process.env.BRIDGE_PREFS_DIR||path.join(process.env.LOCALAPPDATA||os.homedir(),'DMO-Bridge'))
const langFile=path.join(prefsDir,'language.json')
function savedLang(){
 try{const lang=JSON.parse(fs.readFileSync(langFile,'utf8')).language;return supportedLanguages.has(lang)?lang:null}catch{return null}
}
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cross-Origin-Resource-Policy','same-origin')
 res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self' blob: data:; img-src 'self' blob: data:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'")
 res.setHeader('Cache-Control','no-store')
 const json=(data,code=200)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))}
 if(req.headers.host!==server.address().address+':'+server.address().port||req.headers['sec-fetch-site']==='cross-site')return json({},403)
 try{
  const url=new URL(req.url,'http://127.0.0.1')
  if(url.pathname==='/ui-language'){
   if(req.method==='GET')return json({language:savedLang()})
   if(req.method!=='POST')return json({},405)
   if(req.headers.origin!=='http://'+req.headers.host||req.headers['x-bridge']!=='ui-language')return json({},403)
   const size=Number(req.headers['content-length'])
   if(!Number.isInteger(size)||size<1||size>128||req.headers['content-type']!=='application/json')return json({},400)
   let body='';for await(const b of req){body+=b.toString('utf8');if(body.length>128)return json({},400)}
   const {language}=JSON.parse(body)
   if(!supportedLanguages.has(language))return json({},400)
   fs.mkdirSync(prefsDir,{recursive:true})
   fs.writeFileSync(langFile,JSON.stringify({language})+'\n')
   return json({language})
  }
  if(url.pathname==='/connect-client'){
   if(req.method!=='POST')return json({},405)
   if(req.headers.origin!=='http://'+req.headers.host||req.headers['x-bridge']!=='pick-client')return json({},403)
   const launcher=path.resolve('DMO-Bridge.exe')
   if(!process.argv.includes('--app')||process.platform!=='win32'||!fs.existsSync(launcher))return json({error:'Abrí DMO Bridge.exe o Conectar mi cliente de DMO.cmd para elegir la carpeta.'},409)
   const child=spawn(launcher,['--configure'],{stdio:'ignore',detached:true})
   await new Promise((ok,fail)=>{child.once('spawn',ok);child.once('error',fail)})
   child.unref()
   return json({ok:true})
  }
  const object=db?.items.get(url.searchParams.get('id'))
  if(url.pathname==='/terrain-materials'&&req.method==='GET'){
   return json({items:[...terrainPaintFiles().values()]})
  }
  if(url.pathname==='/terrain-material'&&req.method==='GET'){
   const entry=terrainPaintFiles().get(url.searchParams.get('file'))
   if(!entry||!db)return json({},404)
   const bytes=db.terrainBytes(entry.file)
   res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':bytes.length})
   return res.end(bytes)
  }
  if(url.pathname==='/terrain-detail-texture'&&db){
   const terrain=url.searchParams.get('terrain'),slot=url.searchParams.get('slot')
   if(!/^\d+$/.test(terrain||'')||!/^\d+$/.test(slot||''))return json({},404)
   const file=terrainTextureRefs.get(terrain)?.[+slot]
   if(!file)return json({},404)
   const bytes=db.terrainBytes(file)
   if(bytes.length>8*1024*1024)return json({},413)
   res.writeHead(200,{'Content-Type':'application/octet-stream'});return res.end(bytes)
  }
  if(url.pathname==='/terrain-import'){
   if(req.method==='GET')return json(terrains.map(([name,width,height],id)=>({id,name,width,height,sources:sourcesFor(name),sourceLabels:sourcesFor(name).map(id=>mapNames.get(id))})))
   if(req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host||req.headers['x-bridge']!=='terrain')return json({},403)
   const objects=url.searchParams.get('objects')==='1'
   const key=url.searchParams.get('id')
   if(key!==null){
    if(!/^\d+$/.test(key)||!terrains[key])return json({error:'Mapa desconocido.'},404)
    const [name,width,height]=terrains[key]
    const result=importTerrain(db.terrainBytes('Data\\'+name),path.win32.basename(name,'.nif'),objects)
    if(indexedTerrains.length&&(result.map.width*result.map.step!==Number(width)||result.map.height*result.map.step!==Number(height)))throw Error('Las dimensiones no coinciden con el catálogo.')
    try{
     const base=db.terrainBytes('Data\\'+name.slice(0,-4)+'_BM.cst')
     result.map.colors=sampleBase(base,result)
     result.basePreview=previewBase(base,result)
    }catch{result.colorWarning='No se pudo leer la capa de color base.'}
    try{
     const p='Data\\'+name.slice(0,-4)
     const material=terrainMaterial(result,db.terrainBytes(p+'_AM.cst'),db.terrainBytes(p+'_SM.cst'))
     if(material){terrainTextureRefs.set(key,material.files);result.detailPreview=material}
    }catch{}
    try{result.navigation=originalNavigation(result.map,db.terrainBytes('Data\\'+name.slice(0,-4)+'.emr'))}
    catch{result.navigation=null}
    result.terrainOriginal=name
    if(objects)result.copyTemplates=result.placements.map((o,i)=>[i+1,o.objectId])
    if(url.searchParams.has('source')){
     const source=Number(url.searchParams.get('source'))
     if(!sourcesFor(name).includes(source))throw Error('El ID de origen no corresponde a este terreno.')
     const npcs=mapRows('npcs'),portals=mapRows('portals')
     if(!npcs.length||!portals.length)throw Error('No se pudieron leer las tablas de mapas de Pack03. Elegí la copia sin tablas.')
     const defs=placedNpcDefinitions()
     importTables(result,source,npcs,portals,defs,db.items)
     if(!defs)result.links.npcUnresolved=result.links.npcs
     const ref=mapReferences().maps.find(m=>m.id===source)
     if(!ref||ref.width!==Number(width)||ref.height!==Number(height)){
      result.links.warning='Las dimensiones de Pack03 difieren del NIF. Se conservan las del terreno sin reescalar posiciones. Revisá los destinos.'
     }
    }
    return json(result)
   }
   const size=Number(req.headers['content-length'])
   if(req.headers['content-type']!=='application/octet-stream'||!Number.isSafeInteger(size)||size<1||size>67108864)return json({error:'Elegí un NIF de hasta 32 MB y su CST opcional.'},413)
   const split=Number(url.searchParams.get('split')??size)
   if(!Number.isInteger(split)||split<1||split>size||split>33554432||size-split>33554432)return json({error:'Límite de 32 MB por archivo.'},413)
   const chunks=[]
   for await(const chunk of req)chunks.push(chunk)
   const bytes=Buffer.concat(chunks)
   const result=importTerrain(bytes.subarray(0,split),'Terreno importado',objects)
   if(split<size){
    const base=bytes.subarray(split)
    result.map.colors=sampleBase(base,result)
    result.basePreview=previewBase(base,result)
   }
   return json(result)
  }
  if(url.pathname==='/terrain-copy-decoration'){
   if(req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host||req.headers['x-bridge']!=='terrain')return json({},403)
   const size=Number(req.headers['content-length'])
   if(req.headers['content-type']!=='application/json'||!Number.isSafeInteger(size)||size<2||size>1024)return json({},413)
   const chunks=[]
   for await(const chunk of req)chunks.push(chunk)
   const {terrain,objectId,x,y,z}=JSON.parse(Buffer.concat(chunks).toString())
   if(!Number.isSafeInteger(terrain)||!db||!terrains[terrain])return json({error:'No hay terreno original seleccionado.'},404)
   const name=terrains[terrain][0],source='Data\\'+name
   const output=duplicateTerrainDecoration(db.terrainBytes(source),path.win32.basename(name),{objectId,x,y,z})
   res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':output.bytes.length,'X-Bridge-Object':String(output.objectId)})
   return res.end(output.bytes)
  }
  if(url.pathname==='/terrain'){
   if(req.method==='GET')return json({available:enabled&&available()})
   if(req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host||req.headers['x-bridge']!=='terrain')return json({},403)
   if(!enabled||!available())return json({error:'Generador local no disponible.'},503)
   const size=Number(req.headers['content-length'])
   if(req.headers['content-type']!=='application/json'||!Number.isSafeInteger(size)||size<2||size>16777216)return json({},413)
   const chunks=[]
   for await(const chunk of req)chunks.push(chunk)
   const {map,radius,terrainOnly}=JSON.parse(Buffer.concat(chunks).toString())
   const references=mapReferences(),maps=new Map(references.maps.map(m=>[m.id,m]))
   if(!maps.size)return json({error:'Se necesitan las referencias de mapas para comprobar el ID.'},422)
   return json(await buildTerrain(map,radius,{maps,npcs:new Set(references.npcs)},terrainOnly===true,db))
  }
  if(url.pathname==='/kfm'&&manager){
   const from=url.searchParams.get('from')
   if(req.method==='GET')return json(await manager(object,from))
   if(req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host||req.headers['x-bridge']!=='kfm')return json({},403)
   const param=k=>url.searchParams.get(k)
   if(!param('seconds')||!['preview','save','project'].includes(param('mode')))return json({error:'Faltan parámetros.'},422)
   const {buffer,...details}=await manager(object,from,{target:param('target'),seconds:Number(param('seconds')),swap:param('swap')==='true',save:param('mode')==='save',previous:JSON.parse(param('previous')||'[]'),project:param('mode')==='project',useCopies:param('useCopies')==='true'})
   res.writeHead(200,{'Content-Type':'application/octet-stream','X-KFM':encodeURIComponent(JSON.stringify(details))})
   return res.end(buffer)
  }
  if(url.pathname==='/actor'&&lab){
   if(req.method==='GET')return json(await lab.actorState(object,url.searchParams.get('clip')??undefined))
   if(req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host||req.headers['x-bridge']!=='actor')return json({},403)
   const result=await lab.actorJob(url.searchParams.get('action'),object,url.searchParams.get('clip'))
   if(!result.buffer)return json(result)
   const {buffer,...details}=result
   res.writeHead(200,{'Content-Type':'application/octet-stream','X-Actor-Copy':encodeURIComponent(JSON.stringify(details))})
   return res.end(buffer)
  }
  if(url.pathname==='/workshop'&&object?.group!=='Objeto')return json({error:'Objeto no válido'},422)
  if(req.method==='POST'&&url.pathname==='/workshop'&&lab){
   if(req.headers.origin!=='http://'+req.headers.host||req.headers['x-bridge']!=='static')return json({},403)
   const action=url.searchParams.get('action')
   let glb
   if(action==='glb'||action==='previewGLB'){
    const size=Number(req.headers['content-length'])
    if(req.headers['content-type']!=='model/gltf-binary'||!Number.isSafeInteger(size)||size<32||size>150*1024*1024)
     return json({error:'Se requiere un GLB de hasta 150 MB.'},413)
    const chunks=[]
    for await(const block of req)chunks.push(block)
    glb=Buffer.concat(chunks)
    if(glb.length!==size)return json({error:'Archivo incompleto.'},422)
   }
   const result=await lab.job(action,object,glb,req.headers['x-preview-sha256'])
   if(!result.buffer)return json(result)
   res.writeHead(200,{'Content-Type':'application/octet-stream','X-Output':encodeURIComponent(result.output||''),'X-Preview-SHA256':result.digest,'X-Changed':result.changed,'X-Changes':JSON.stringify(result.changes)})
   return res.end(result.buffer)
  }
  if(req.method!=='GET')return json({},405)
  if(url.pathname==='/workshop'&&lab)return json(await lab.state(object))
  if(url.pathname==='/ping'){heartbeat=Date.now();return json({ok:true})}
  if(url.pathname==='/map-references')return json(mapReferences())
  if(url.pathname==='/map-item-sheet'&&req.method==='GET'&&db){
   const sheet=url.searchParams.get('sheet')
   if(!/^(?:[1-9]|10|47|48|49)$/.test(sheet||''))return json({},404)
   const file='Data\\Interface\\Icon\\Icon'+sheet.padStart(2,'0')+'.dds'
   if(!db.hasTerrainTexture(file))return json({},404)
   const bytes=db.terrainBytes(file)
   if(bytes.length>2*1024*1024)return json({},404)
   res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':bytes.length})
   return res.end(bytes)
  }
  if(url.pathname==='/map-inventory'){
   if(!db)return json({items:[],total:0,available:false})
   const {items,available}=await inventoryCatalog()
   const q=(url.searchParams.get('q')||'').trim().toLowerCase().slice(0,128)
   const matches=items.filter(x=>(x.id+' '+x.name).toLowerCase().includes(q)&&matchesTheme(x.name,url.searchParams.get('theme')))
   const offset=Math.min(matches.length,Math.max(0,parseInt(url.searchParams.get('offset'),10)||0))
   return json({items:matches.slice(offset,offset+60),total:matches.length,available})
  }
  if(url.pathname==='/environment')return json(status)
  if(url.pathname==='/list')return json({items:db?.list.filter(x=>!x.staticModel)||[],error:why})
  const id=url.searchParams.get('id')
  if(url.pathname==='/skeleton'&&object&&['Tamer','Digimon'].includes(object.group)){
   const rig=await db.preview(id,object.clips[0].id,true)
   const count=rig.readUInt32LE(4),decoder=new TextDecoder('euc-kr')
   let offset=12
   const nodes=[]
   if(count>2049)throw Error('Demasiados nodos.')
   for(let i=0;i<count;i++){
    const n=rig.readUInt32LE(offset);offset+=4
    const name=decoder.decode(rig.subarray(offset,offset+n)).replace(/\\0+$/,'');offset+=n
    const parent=rig.readUInt32LE(offset);offset+=4
    nodes.push({name,parent:nodes[parent]?.name||''})
   }
   return json(nodes)
  }
  if(url.pathname==='/item'&&db?.items.has(id))return json(db.items.get(id))
  if(url.pathname==='/map-model-texture'&&db){
   const name=url.searchParams.get('name')||''
   if(!object||!/^[a-z0-9_ .()-]{1,128}[.](dds|tga)$/i.test(name))return json({},404)
   const dir=path.win32.dirname(object.nif),ext=path.win32.extname(name),stem=name.slice(0,-ext.length)
   for(const candidate of [name,stem+(ext.toLowerCase()==='.dds'?'.tga':'.dds')]){
    let tex
    try{tex=db.terrainBytes(path.win32.join(dir,candidate))}catch{continue}
    if(tex.length<18||tex.length>20*1024*1024)continue
    const dds=tex.subarray(0,4).toString()==='DDS '
    if(!dds&&!/\.tga$/i.test(candidate))continue
    res.writeHead(200,{'Content-Type':'application/octet-stream','X-Bridge-Texture':dds?'dds':'tga'})
    return res.end(tex)
   }
   return json({},404)
  }
  if(url.pathname==='/map-effect-texture'&&db){
   const name=url.searchParams.get('name')||''
   if(!object||object.group!=='Objeto'||!/^[a-z0-9_ .()-]{1,128}[.](dds|tga)$/i.test(name))return json({},404)
   const resource=path.win32.join(path.win32.dirname(object.nif),name)
   let tex
   try{tex=db.terrainBytes(resource)}catch{return json({},404)}
   if(tex.length>4*1024*1024)return json({},413)
   res.writeHead(200,{'Content-Type':'application/octet-stream'});return res.end(tex)
  }
  if(url.pathname==='/map-effect'&&db){
   if(!object||object.group!=='Objeto')return json({error:'Efecto local no disponible.'},404)
   const buffer=await mapPreview('particle:'+object.id,()=>db.preview(object.id,'0',false,null,0,null,false,true),res)
   res.writeHead(200,{'Content-Type':'application/octet-stream'});return res.end(buffer)
  }
  if(url.pathname==='/map-support'&&db){
   if(!object||object.group!=='Objeto')return json({error:'Objeto de apoyo no disponible.'},404)
   const buffer=await mapPreview('floor:'+object.id,()=>db.preview(object.id,'0',false,null,0,null,true),res)
   res.writeHead(200,{'Content-Type':'application/octet-stream'});return res.end(buffer)
  }
  if(url.pathname==='/map-portal-motion'&&db){
   if(!object||object.group!=='Objeto')return json({},404)
   const buffer=await mapPreview('portal-motion:'+object.id,()=>db.preview(object.id,'0',false,null,0,null,false,false,true),res)
   res.writeHead(200,{'Content-Type':'application/octet-stream'});return res.end(buffer)
  }
  if(url.pathname==='/view'&&db){
   const action=url.searchParams.get('action')
   const read=()=>db.preview(id,action)
   const buffer=url.searchParams.get('map')==='1'?await mapPreview('view:'+id+':'+action,read,res):await read()
   res.writeHead(200,{'Content-Type':'application/octet-stream'});return res.end(buffer)
  }
  const file=routes[url.pathname]
  if(!Object.hasOwn(routes,url.pathname)||!fs.existsSync(file))return json({error:'No encontrado'},404)
  res.writeHead(200,{'Content-Type':types[path.extname(file)]});fs.createReadStream(file).pipe(res)
 }catch(e){json({error:e.message},422)}
})
server.listen(Number(process.env.BRIDGE_PORT||0),'127.0.0.1',()=>{
 const url='http://127.0.0.1:'+server.address().port
 console.log(url)
 if(process.argv.includes('--app')){
  const chrome=[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA].flatMap(p=>['Google/Chrome/Application/chrome.exe','Microsoft/Edge/Application/msedge.exe'].map(c=>path.join(p||'',c))).find(x=>fs.existsSync(x))
  if(chrome)spawn(chrome,['--app='+url,'--window-size=1460,940','--no-first-run','--no-default-browser-check','--user-data-dir='+path.join(process.env.LOCALAPPDATA,'DMO-Bridge','Visor')],{stdio:'ignore',detached:true}).unref()
  else spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{stdio:'ignore'}).unref()
  setInterval(()=>{if(Date.now()-heartbeat>180000)process.exit(0)},30000)
 }
})
