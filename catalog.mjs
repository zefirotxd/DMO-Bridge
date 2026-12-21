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
export function catalog(){
 const data=fs.readFileSync(indexFile)
 const size=fs.statSync(packFile).size
 if(data.readUInt32LE(0)!==16||data.length!==8+data.readUInt32LE(4)*24)throw Error('Índice de Pack01 incompatible')
 const index=new Map()
 for(let i=8;i<data.length;i+=24){
  const offset=Number(data.readBigUInt64LE(i+16)),length=data.readUInt32LE(i+4)
  if(data[i]===1&&offset+length<=size)index.set(data.readUInt32LE(i+12),[offset,length])
 }
 const file=n=>/^[\x20-\x7e]+$/.test(n)&&index.get(key(n))
 const labels=new Map(table('digimon').map(r=>[r[1],r[2]]))
 for(const r of table('fichas-tamer'))labels.set(r[0],r[1])
 const items=new Map()
 for(const [id,group,kfm,,,,nif,,root,,,,complete] of table('pack01-modelos')){
  if(complete!=='1'||!file(kfm)||!file(nif))continue
  const dir=path.win32.dirname(nif)
  const parts=group==='Tamer'?['Head','Up','Hand','Down','Shoes'].map(x=>dir+'\\'+x+'.nif'):[]
  if(!parts.every(file))continue
  items.set(id,{id,group,name:labels.get(id)||path.win32.basename(dir),nif,kfm,root,parts,clips:[]})
 }
 for(const [id,action,kf,slot,ok] of table('pack01-acciones')){
  const item=items.get(id)
  if(item&&ok==='1'&&file(kf))item.clips.push({id:action,kf,slot})
 }
 for(const [id,x] of items){
  if(!x.clips.length)items.delete(id)
  x.clips.sort((a,b)=>Number(a.id)-Number(b.id))
 }
 const map=new Map()
 for(const row of table('pack01-instancias')){
  const [,id,filename,hit]=row
  if(hit!=='1'||!file(filename))continue
  const canon=filename.toLowerCase().replace(/^\.\\/,'')
  if(!map.has(canon)){
   const uid='o'+map.size
   const item={id:uid,group:'Objeto',name:path.win32.basename(filename,'.nif'),nif:filename,clips:[],parts:[],uses:0,instance:id}
   map.set(canon,item);items.set(uid,item)
  }
  const item=map.get(canon);item.uses++
  if(Number(row[10])&0x400)item.portal=true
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
 const list=[...items.values()].map(({id,group,name,nif,clips,instance,uses,portal})=>({id,group,name,nif,count:clips.length,instance,uses,portal}))
 let pending=0
 function preview(id,action,rig=false,copies=null,kfSize=0,kfm=null){
  const item=items.get(id)
  if(!item||!(item.clips.some(x=>x.id===action)||(!item.kfm&&action==='0')))throw Error('Acción o modelo desconocido')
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
   const child=execFile('native/reader.exe',[item.kfm||item.nif,action,...item.parts,...(rig?[rig==='layout'?'--layout':rig==='clip'?'--clip':'--rig']:[])],{env:{...process.env,BRIDGE_PACK:packFile,BRIDGE_COPIES:copies||'',BRIDGE_TARGET:kfm?.target||'',BRIDGE_LENGTH:String(kfm?.duration||0)},encoding:'buffer',timeout:20000,maxBuffer:96*1024*1024,windowsHide:true},(err,buf)=>{
    pending--
    if(err||buf.length<20||buf.readUInt32LE(0)!==(rig==='layout'?0x3159414c:rig?0x31474952:0x324f4d44))return reject(Error(errors[err?.code]||'El SDK no completó la lectura de este recurso'))
    if(rig)return resolve(buf)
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
 return {terrainBytes,collisionFile,items,list,preview,original,truck,mapFiles,withMaps:(buf,item)=>attachMaps(buf,item,file)}
}
