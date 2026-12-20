import fs from 'node:fs/promises'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const run=promisify(execFile),reader=path.resolve('native/reader.exe')
const hash=b=>createHash('sha256').update(b).digest('hex')
function safe(name){
 if(!/^[a-z0-9_ .()-]+\.(nif|kfm|kf|dds|tga)$/i.test(name)||/^(con|prn|aux|nul|com\d|lpt\d)\./i.test(name))throw Error('Nombre no admitido en el proyecto.')
 return name
}
export async function assemble(db,item,base,data,candidate,report,useCopies){
 const parent=path.join(base,'Actor-'+item.id)
 await fs.mkdir(parent,{recursive:true})
 const folder=await fs.mkdtemp(path.join(parent,'Proyecto-'))
 const sources=new Map(),files=[],missing=[]
 const root=path.win32.dirname(item.kfm).toLowerCase()
 const nameOf=p=>{
  if(path.win32.dirname(p).toLowerCase()!==root)throw Error('El actor usa rutas externas a su carpeta.')
  return safe(path.win32.basename(p))
 }
 const decode=hex=>Buffer.from(hex,'hex').toString('latin1').replace(/^\.([\\/])/,'').toLowerCase()
 const idMap=new Map(item.clips.map(c=>[c.id,c]))
 async function write(name,bytes,origin){
  safe(name)
  const key=name.toLowerCase(),digest=hash(bytes)
  if(sources.has(key)){
   if(sources.get(key)!==digest)throw Error('Dos archivos distintos comparten el nombre '+name)
   return
  }
  sources.set(key,digest)
  await fs.writeFile(path.join(folder,name),bytes,{flag:'wx'})
  files.push({nombre:name,bytes:bytes.length,origen:origin,sha256:digest})
 }
 try{
  const kfm=nameOf(item.kfm)
  if(decode(data.header.split(' ')[6])!==nameOf(item.nif).toLowerCase())throw Error('El modelo no coincide con la ruta del KFM.')
  if(Object.keys(data.actions).length!==idMap.size)throw Error('El catálogo no contiene todas las acciones del KFM.')
  const latest=new Map()
  if(useCopies){
   const versions=(await fs.readdir(parent,{withFileTypes:true})).filter(x=>x.isDirectory()&&/^(NIF-|KF-\d+-)\d{4}-/.test(x.name)).map(x=>x.name).sort().reverse()
   for(const dir of versions){
    const group=dir.startsWith('NIF-')?'NIF':dir.split('-')[1]
    if(latest.has(group))continue
    const info=JSON.parse(await fs.readFile(path.join(parent,dir,'Informe.json'),'utf8'))
    if(info.actor!==item.id)throw Error('El informe de '+dir+' pertenece a otro actor.')
    latest.set(group,{info,dir})
   }
  }
  async function resource(name,original,group){
   const record=latest.get(group)
   if(!record)return write(name,original,'Pack01')
   const {info,dir}=record
   const source=group==='NIF'?info.archivos.find(x=>x.nombre===name):info
   if(!source||(source.original||source.origen)!==hash(original)||(group!=='NIF'&&(info.accion!==group||info.archivo!==name)))throw Error('La copia '+dir+' no corresponde al original.')
   const location=path.join(parent,dir,name)
   const stat=await fs.lstat(location)
   if(!stat.isFile()||stat.size>32*1024*1024)throw Error('Copia no válida en '+dir)
   const edited=await fs.readFile(location)
   if(hash(edited)!==source.copia)throw Error('La copia de '+name+' cambió después de su verificación.')
   await write(name,edited,dir)
  }
  await write(kfm,candidate,'Editor KFM')
  for(const [i,src] of [item.nif,...item.parts].entries())await resource(nameOf(src),db.original(item,i),'NIF')
  for(const c of item.clips)await resource(nameOf(c.kf),db.original(item,0,c.id),c.id)
  for(const [id,value] of Object.entries(data.actions)){
   const [slot,hex]=value.split(' '),name=decode(hex)
   if(!idMap.has(id)||!sources.has(name)||!item.clips.some(c=>nameOf(c.kf).toLowerCase()===name&&Number(c.slot)===Number(slot)))throw Error('Falta la referencia KF de '+id)
  }
  const args=['.\\'+kfm,report.from,...item.parts.map(p=>'.\\'+nameOf(p)),'--folder']
  const opts={cwd:folder,encoding:'buffer',windowsHide:true,timeout:45000,maxBuffer:96*1024*1024,env:{...process.env,BRIDGE_PROJECT_IDS:[...idMap.keys()].join(','),BRIDGE_TARGET:report.target,BRIDGE_LENGTH:String(report.duration)}}
  let raw
  try{raw=(await run(reader,args,opts)).stdout}catch(e){throw Error('El SDK no pudo abrir el proyecto aislado o completar su transición. Código '+e.code)}
  if(raw.readUInt32LE()!==0x324f4d44)throw Error('Vista del proyecto incompleta.')
  for(const {name,bytes} of db.mapFiles(item,raw)){
   if(bytes)await write(name,bytes,'Pack01')
   else missing.push(name)
  }
  const summary={folder,count:files.length,edited:files.filter(x=>/^(NIF-|KF-)/.test(x.origen)).length,textures:files.filter(x=>/\.(dds|tga)$/i.test(x.nombre)).length,missing:missing.length}
  await fs.writeFile(path.join(folder,'Proyecto.json'),JSON.stringify({...report,archivos:files,texturasBasePendientes:missing,accionesCargadas:idMap.size},null,2),{flag:'wx'})
  return {summary,buffer:db.withMaps(raw,item)}
 }catch(e){await fs.rm(folder,{recursive:true,force:true});throw e}
}
