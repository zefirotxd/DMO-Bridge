import {attachMaps} from './maps.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {execFile} from 'node:child_process'
import {tables,indexFile,packFile} from './environment.mjs'
function table(name) {
 return fs.readFileSync(path.join(tables,name+'.tsv'),'utf8').trimEnd().split(/\r?\n/).slice(1).map(x=>x.split('\t'))
}
function key(name){
 let h=5381
 for(const b of Buffer.from(name.toLowerCase())) if(b!==46&&b!==92) h=(Math.imul(h,33)+b)>>>0
 return h
}
// v487 x86 CsModelData records. Preserve KFM selection independently of event lists.
export function modelDefinitions(bytes){
 let offset=0
 const fail=()=>{throw Error('Model.dat: estructura v487 no reconocida en '+offset)}
 const take=n=>{if(!Number.isSafeInteger(n)||n<0||n>bytes.length-offset)fail();const start=offset;offset+=n;return start}
 const count=(n,max,min)=>{if(n<0||n>max||n>Math.floor((bytes.length-offset)/min))fail();return n}
 const models=new Map()
 const total=count(bytes.readUInt32LE(take(4)),50000,196)
 for(let i=0;i<total;i++){
  const at=take(196),id=bytes.readUInt32LE(at)
  const kfm=bytes.toString('latin1',at+4,at+164).split('\0',1)[0]
  const scale=bytes.readFloatLE(at+164),height=bytes.readFloatLE(at+168),width=bytes.readFloatLE(at+172)
  const sequences=count(bytes.readInt32LE(at+176),10000,16)
  if(!id||models.has(id)||![scale,height,width].every(Number.isFinite))fail()
  const actions=[],sequenceStats=[]
  for(let j=0;j<sequences;j++){
   const at=take(16),action=bytes.readUInt32LE(at)
   const events=count(bytes.readInt32LE(at+4),10000,192),loops=bytes.readInt32LE(at+8)
   take(events*192)
   const shaders=count(bytes.readInt32LE(at+12),10000,68)
   take(shaders*68)
   actions.push(action);sequenceStats.push({id:action,events,loops,shaders})
  }
  models.set(String(id),{id,kfm,scale,height,width,actions,sequenceStats})
 }
 if(offset!==bytes.length)fail()
 return models
}
// Resolve only against the client the user selected; never ask for a separate file.
export function clientModelData(indexPath,readPacked){
 const limit=16*1024*1024
 try{
  const packed=readPacked(limit)
  if(packed!==null)return {definitions:modelDefinitions(packed),source:'Pack01',issue:null}
  const loose=path.join(path.dirname(indexPath),'Model.dat')
  const info=fs.lstatSync(loose,{throwIfNoEntry:false})
  if(!info)return {definitions:new Map(),source:null,issue:'missing'}
  if(!info.isFile()||info.size<4||info.size>limit)return {definitions:new Map(),source:null,issue:'incompatible'}
  const fd=fs.openSync(loose,'r')
  try{
   const measured=fs.fstatSync(fd)
   if(!measured.isFile()||measured.size!==info.size)return {definitions:new Map(),source:null,issue:'incompatible'}
   const bytes=Buffer.alloc(measured.size)
   if(fs.readSync(fd,bytes,0,bytes.length,0)!==bytes.length)throw Error('Lectura incompleta')
   return {definitions:modelDefinitions(bytes),source:'Data',issue:null}
  }finally{fs.closeSync(fd)}
 }catch{return {definitions:new Map(),source:null,issue:'incompatible'}}
}

// Metadata only, from the little-endian binary KFM used by the v487 package.
export function indexedKfm(bytes){
 const header=';Gamebryo KFM File Version 2.2.0.0b\n'
 let p=header.length
 const fail=()=>{throw Error('KFM: estructura no reconocida en '+p)}
 const take=n=>{if(!Number.isSafeInteger(n)||n<0||n>bytes.length-p)fail();const at=p;p+=n;return at}
 const u=()=>bytes.readUInt32LE(take(4))
 const string=()=>{const n=u();if(n>4096)fail();const at=take(n);return bytes.toString('latin1',at,at+n)}
 const count=max=>{const n=u();if(n>max)fail();return n}
 if(bytes.subarray(0,p).toString('ascii')!==header||bytes[take(1)]!==1)fail()
 const nif=string(),root=string()
 take(16)
 const n=count(10000),clips=[]
 for(let i=0;i<n;i++){
  const id=String(u()),kf=string(),slot=String(u())
  const transitions=count(20000)
  for(let j=0;j<transitions;j++){
   take(4);const type=u();if(type>6)fail();if(type>=4)continue
   take(4)
   const pairs=count(10000)
   for(let k=0;k<pairs;k++){string();string()}
   take(count(10000)*8)
  }
  clips.push({id,kf,slot})
 }
 if(bytes.length-p<4)fail()
 return {nif,root,clips}
}
export function catalog(){
 if(!indexFile||!packFile)throw Error('No hay un par Pack01 configurado.')
 const data=fs.readFileSync(indexFile)
 const size=fs.statSync(packFile).size
 if(data.readUInt32LE(0)!==16||data.length!==8+data.readUInt32LE(4)*24)throw Error('Índice de Pack01 incompatible')
 const index=new Map()
 for(let i=8;i<data.length;i+=24){
  const offset=Number(data.readBigUInt64LE(i+16)),length=data.readUInt32LE(i+4)
  if(data[i]===1&&offset+length<=size)index.set(data.readUInt32LE(i+12),[offset,length])
 }
 const file=n=>/^[\x20-\x7e]+$/.test(n)&&index.get(key(n))

 let definitions
 const fileReader=(name,fd,limit)=>{
  const entry=file(name)
  if(!entry||entry[1]>limit)throw Error('Recurso de catálogo no disponible.')
  const [offset,len]=entry,bytes=Buffer.alloc(len)
  if(fs.readSync(fd,bytes,0,len,offset)!==len)throw Error('Recurso de catálogo incompleto.')
  return bytes
 }
 const actorNames=new Map(),items=new Map(),modelIndex={native:0,legacy:0,unsupported:0}
 for(const [name,n,label] of [['digimon',1,2],['fichas-tamer',0,1]])try{
  for(const row of table(name))actorNames.set(row[n],row[label])
 }catch{}
 const fd=fs.openSync(packFile,'r')
 try{
  const resolved=clientModelData(indexFile,limit=>file('Data\\Model.dat')?fileReader('Data\\Model.dat',fd,limit):null)
  definitions=resolved.definitions
  modelIndex.source=resolved.source
  modelIndex.issue=resolved.issue
  for(const [id,def] of definitions){
   const kfm=def.kfm
   const kind=/^data\\(digimon|tamer|npc)\\/i.exec(kfm)?.[1]?.toLowerCase()
   if(!kind||!file(kfm))continue
   const dir=path.win32.dirname(kfm),group={digimon:'Digimon',tamer:'Tamer',npc:'Npc'}[kind]
   try{
    const data=indexedKfm(fileReader(kfm,fd,16*1024*1024))
    const resolve=p=>path.win32.join(dir,p.replace(/^\.[\\/]/,''))
    const nif=resolve(data.nif)
    const parts=group==='Tamer'?['Head','Up','Hand','Down','Shoes'].map(x=>path.win32.join(path.win32.dirname(nif),x+'.nif')):[]
    if(!/^data\\/i.test(nif)||!file(nif)||!parts.every(file))continue
    const clips=data.clips.map(c=>({...c,kf:resolve(c.kf)})).filter(c=>/^data\\/i.test(c.kf)&&file(c.kf)).sort((a,b)=>Number(a.id)-Number(b.id))
    const staticModel=group==='Npc'&&!data.clips.length
    if(!clips.length&&!staticModel)continue
    items.set(id,{id,group,name:actorNames.get(id)||path.win32.basename(dir),nif,kfm,root:data.root,parts,clips,staticModel,...profile(def)})
    modelIndex.native++
   }catch{modelIndex.unsupported++}
  }
 }finally{fs.closeSync(fd)}
 function profile(def){
  if(def?.scale>0&&def.scale<=100&&def.height>0&&def.height<=100)return {toolScale:def.scale,toolHeight:def.height*100}
 }
 // Legacy fallback only for KFM layouts the direct reader does not support,
 // and only when the KFM path matches this client's Model.dat.
 let legacy=[]
 if(modelIndex.unsupported)try{legacy=table('pack01-modelos')}catch{}
 const legacyIds=new Set()
 for(const [id,group,kfm,,,,nif,,root,declared,,,complete] of legacy){
  const def=definitions.get(id)
  if(items.has(id)||!def||def.kfm.toLowerCase()!==kfm.toLowerCase()||complete!=='1'||!file(kfm)||!file(nif))continue
  const dir=path.win32.dirname(nif)
  const parts=group==='Tamer'?['Head','Up','Hand','Down','Shoes'].map(x=>dir+'\\'+x+'.nif'):[]
  if(!parts.every(file))continue
  legacyIds.add(id)
  items.set(id,{id,group,name:actorNames.get(id)||path.win32.basename(dir),nif,kfm,root,parts,clips:[],staticModel:group==='Npc'&&declared==='0',...profile(def)})
 }
 let legacyClips=[]
 if(legacyIds.size)try{legacyClips=table('pack01-acciones')}catch{}
 for(const [id,action,kf,slot,ok] of legacyClips){
  if(legacyIds.has(id)&&ok==='1'&&file(kf))items.get(id).clips.push({id:action,kf,slot})
 }
 for(const id of legacyIds){
  const x=items.get(id)
  if(!x.clips.length&&!x.staticModel)items.delete(id)
  else{modelIndex.legacy++;x.clips.sort((a,b)=>Number(a.id)-Number(b.id))}
 }
 const map=new Map()
 let placements=[]
 try{placements=table('pack01-instancias')}catch(e){if(e.code!=='ENOENT')throw e}
 for(const row of placements){
  const [,id,filename,hit]=row
  if(hit!=='1'||!file(filename))continue
  const canon=filename.toLowerCase().replace(/^\.\\/,'')
  if(!map.has(canon)){
   const uid='o'+map.size
   const item={id:uid,group:'Objeto',name:path.win32.basename(filename,'.nif'),nif:filename,clips:[],parts:[],uses:0,instance:id}
   map.set(canon,item);items.set(uid,item)
  }
  const item=map.get(canon);item.uses++
  const flags=Number(row[10])
  if(flags&0x400)item.portal=true
  if(flags&0x800)item.mapFloor=true
  if(flags&0x10000000)item.mapEffect=true
  if(flags&0x140002)item.mapMotion=true
  if(id==='19930'&&filename.includes('Truck'))item.instance=id
 }
 // Older instances can refer to a newer NIF that no longer carries the portal property.
 for(const item of map.values())if(item.portal){
  try{
   const data=original(item)
   const pos=data.indexOf('UserPropBuffer')
   const props=data.toString('latin1',pos+18,pos+274)
   if(pos<0||!/(?:^|[,\s])pt(?:[,\s]|\0|$)/.test(props)||/(?:^|[,\s])actor(?:[,\s]|\0|$)/.test(props))item.portal=false
  }catch{item.portal=false}
 }
 const list=[...items.values()].map(({id,group,name,nif,clips,instance,uses,portal,staticModel,toolScale,toolHeight,mapEffect,mapMotion,mapFloor})=>({id,group,name,nif,count:clips.length,instance,uses,portal,staticModel,toolScale,toolHeight,mapEffect,mapMotion,mapFloor}))
 let pending=0
 function preview(id,action,rig=false,copies=null,kfSize=0,kfm=null,support=false,particles=false,motion=false){
  const item=items.get(id)
  if(!item||!(item.clips.some(x=>x.id===action)||((!item.kfm||item.staticModel)&&action==='0'&&!rig)))throw Error('Acción o modelo desconocido')
  if(pending>=3)throw Error('Hay tres lecturas en curso. Esperá un momento.')
  const paths=new Set([item.nif,item.kfm,...item.parts,...item.clips.map(c=>c.kf)].filter(Boolean))
  const sources=[item.nif,...item.parts]
  const input=[...paths].map(p=>{
   const [offset,length]=file(p),index=sources.indexOf(p)
   if(kfm&&p===item.kfm)return "-8 "+kfm.size+" "+p+"\n"
   if(kfSize&&p===item.clips.find(c=>c.id===action).kf)return '-7 '+kfSize+' '+p+'\n'
   return [copies&&!kfSize&&!kfm&&index>=0?-index-1:offset,length].join(' ')+' '+p+'\n'}).join('')
  const errors={3:'No se pudo leer Pack01',5:'No se pudo cargar el modelo',6:'La acción no pudo activarse',7:'No se pudo abrir una pieza',8:'No hay triángulos visibles',9:'Modelo demasiado grande para la vista previa',11:'Particiones de piel incompatibles',24:'El SDK no completó la transición seleccionada.'}
  pending++
  return new Promise((resolve,reject)=>{
   const child=execFile('native/reader.exe',[item.staticModel?item.nif:item.kfm||item.nif,action,...item.parts,...(rig?[rig==='layout'?'--layout':rig==='clip'?'--clip':'--rig']:[]),...(support?['--support']:[]),...(particles?['--particles']:[]),...(motion?['--motion']:[])],{env:{...process.env,BRIDGE_PACK:packFile,BRIDGE_COPIES:copies||'',BRIDGE_TARGET:kfm?.target||'',BRIDGE_LENGTH:String(kfm?.duration||0)},encoding:'buffer',timeout:20000,maxBuffer:96*1024*1024,windowsHide:true},(err,buf)=>{
    pending--
    if(err||buf.length<20||buf.readUInt32LE(0)!==(rig==='layout'?0x3159414c:rig?0x31474952:particles?0x31584650:0x324f4d44))return reject(Error(errors[err?.code]||'El SDK no completó la lectura de este recurso'))
    if(rig||support||particles)return resolve(buf)
    try{resolve(attachMaps(buf,item,file))}catch(e){reject(e)}
   })
   child.stdin.on('error',()=>{});child.stdin.end(input)
  })
 }
 function original(item,index=0,kf=null){
  if(!item||items.get(item.id)!==item)throw Error('Seleccioná un objeto del catálogo.')
  const [offset,length]=file(index===-1?item.kfm:kf?item.clips.find(c=>c.id===kf).kf:[item.nif,...item.parts][index])
  if(length>16777216)throw Error('El NIF supera los 16 MB.')
  const bytes=Buffer.alloc(length),fd=fs.openSync(packFile,'r')
  try{if(fs.readSync(fd,bytes,0,length,offset)!==length)throw Error('Lectura incompleta')}finally{fs.closeSync(fd)}
  return bytes
 }
 const truck=[...items.values()].find(x=>x.instance==='19930'&&x.name==='D_public_037(Truck)')
 function mapFiles(item,raw){
  const maps=new Map()
  attachMaps(raw,item,()=>null,name=>{
   const key=name.toLowerCase()
   if(maps.has(key))return
   const entry=/^[a-z0-9_ .()-]+\.(dds|tga)$/i.test(name)&&file(path.win32.join(path.win32.dirname(item.nif),name))
   if(!entry||entry[1]>16777216){maps.set(key,{name});return}
   const [offset,length]=entry,bytes=Buffer.alloc(length),fd=fs.openSync(packFile,'r')
   try{if(fs.readSync(fd,bytes,0,length,offset)!==length)throw Error('Textura incompleta.')}finally{fs.closeSync(fd)}
   maps.set(key,{name,bytes})
  })
  return [...maps.values()]
 }
 function terrainBytes(name){
  const entry=file(name)
  if(!entry||entry[1]>80*1024*1024)throw Error('Terreno no disponible o mayor de 80 MB.')
  const [offset,length]=entry,bytes=Buffer.alloc(length),fd=fs.openSync(packFile,'r')
  try{if(fs.readSync(fd,bytes,0,length,offset)!==length)throw Error('Terreno incompleto.')}finally{fs.closeSync(fd)}
  return bytes
 }
 function collisionFile(item){
  if(!item||items.get(item.id)!==item||item.group!=='Objeto')throw Error('Objeto local no disponible.')
  const name=item.nif.slice(0,-3)+'csp'
  return file(name)?terrainBytes(name):null
 }
 return {terrainBytes,hasTerrainTexture:name=>{const entry=file(name);return !!entry&&entry[1]>=18&&entry[1]<=8*1024*1024},collisionFile,items,list,modelIndex,preview,original,truck,mapFiles,withMaps:(buf,item)=>attachMaps(buf,item,file)}
}
