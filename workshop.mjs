import {positionsFromGLB} from './static-glb.mjs'
import {exportKF} from './kf-export.mjs'
import {exportActor} from './actor-export.mjs'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {execFile,spawn} from 'node:child_process'
import {promisify} from 'node:util'
import {createHash} from 'node:crypto'
import {decode} from './web/textures.js'
const run=promisify(execFile)
import {blender} from './environment.mjs'
const script=path.resolve('blender/truck.py')
const sdk=path.resolve('native/truck.exe')
const reader=path.resolve('native/reader.exe')
const errors={10:'Hay una malla con esqueleto.',22:'Más de 128 mallas.',23:'El NIF tiene varias raíces.',12:'Estructura del NIF incompatible.',14:'No hay triángulos válidos.',16:'Algún vértice se desplazó más del 15 % del radio original.',17:'La edición supera la esfera envolvente original.',18:'La edición invierte o aplasta una cara.',20:'El SDK no recuperó las posiciones editadas.',21:'Hay nodos ocultos o controladores de animación.'}
const hash=data=>createHash('sha256').update(data).digest('hex')
async function temporary(task){
 const cwd=await fs.mkdtemp(path.join(os.tmpdir(),'dmo-static-'))
 const opts={cwd,windowsHide:true,timeout:60000,maxBuffer:32*1024*1024}
 const save=(name,b)=>fs.writeFile(path.join(cwd,name),b)
 const read=name=>fs.readFile(path.join(cwd,name))
 try{return await task({opts,save,read})}
 catch(e){
  if(e.cmd)throw Error(errors[e.code]||'Falló la comprobación del SDK. No se publicó la copia.')
  throw e
 }finally{await fs.rm(cwd,{recursive:true,force:true}).catch(()=>{})}
}
async function inspect(db,item,{opts,save,read}){
 const original=db.original(item)
 await save('original.nif',original)
 const {stdout}=await run(sdk,[],opts)
 const [collisions,rows]=JSON.parse(stdout)
 if(!original.equals(await read('control.nif')))throw Error('El SDK altera otros datos al guardar este objeto.')
 const mesh=await read('mesh.bin'),parts=[]
 let cursor=0,n=0,faces=0,uv=0
 for(const [count,tris,layers,radius,x,y,z,...matrix] of rows){
  const xyz=mesh.subarray(cursor,cursor+count*12),start=original.indexOf(xyz)
  if(start<0||start!==original.lastIndexOf(xyz)||parts.some(p=>start<p.start+p.n*12&&p.start<start+xyz.length))throw Error('Posiciones compartidas o ambiguas entre mallas.')
  parts.push({n:count,faces:tris,uv:layers,radius,center:[x,y,z],matrix,start,cursor})
  cursor+=count*(12+8*layers)+6*tris;n+=count;faces+=tris;uv=Math.max(uv,layers)
 }
 if(cursor!==mesh.length)throw Error('Geometría incompleta.')
 const meta={n,faces,uv,parts,collisions,radius:parts[0].radius,center:parts[0].center,nif:item.nif,name:item.name,source:hash(original),legacy:item===db.truck&&hash(original)==='b04207fe858e38c1e33c7676ef5f82427d1128c8ee14e36599669621eccba1b5'}
 await save('meta.json',JSON.stringify(meta))
 return {original,meta}
}
export function probe(db,item){
 return temporary(async ctx=>(await inspect(db,item,ctx)).meta)
}
async function saveMaps(b,meta,save){
 let p=20
 const u=()=>{p+=4;return b.readUInt32LE(p-4)}
 const skip=()=>{const len=u();p+=len}
 const budget={pixels:32*1024*1024}
 if(b.readUInt32LE(4)!==meta.parts.length)throw Error('La vista previa no coincide con las piezas.')
 for(const [i,part] of meta.parts.entries()){
  skip();const n=u(),indices=u();p+=indices*4
  if(meta.actor){part.n=n;part.faces=indices/3}
  if(n!==part.n||indices!==part.faces*3)throw Error('Orden de mallas incompatible.')
  skip();p+=8
  const hasUV=u()
  if(hasUV)p+=8*n
  const fmt=u()
  if(fmt===0xffffffff)continue
  if(fmt===102){const ref=u();part.image=meta.parts[ref]?.image;continue}
  const desc=fmt===100||fmt===101?{fmt}:{fmt,w:u(),h:u(),bits:u(),masks:[u(),u(),u(),u()]}
  const length=u()
  desc.bytes=new Uint8Array(b.buffer,b.byteOffset+p,length)
  p+=Math.ceil(length/4)*4
  if(!hasUV)continue
  let image
  try{image=decode(desc,budget).image}catch{continue}
  part.image='base'+i+'.tga'
  await save(part.image,toTga(image))
 }
 await save('meta.json',JSON.stringify(meta))
}
function toTga({data,width,height}){
 const tga=Buffer.alloc(18+data.length)
 tga[2]=2;tga.writeUInt16LE(width,12);tga.writeUInt16LE(height,14);tga[16]=32;tga[17]=40
 for(let i=0;i<data.length;i+=4){tga[i+18]=data[i+2];tga[i+19]=data[i+1];tga[i+20]=data[i];tga[i+21]=data[i+3]}
 return tga
}
export function workshop(db,base){
 let active=false
 const checks=new Map()
 function paths(item){
  if(!item||item.group!=='Objeto'||db.items.get(item.id)!==item)throw Error('Objeto no válido')
  const legacy=item===db.truck
  const stem=legacy?'Camion':'Objeto-'+item.name.replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,40)+'-'+hash(item.nif.toLowerCase()).slice(0,10)
  const root=legacy?(base||path.resolve('proyectos/Camion-19930')):path.join(base||path.resolve('proyectos'),stem)
  return {root,stem,blend:path.join(root,stem+'.blend')}
 }
 async function state(item=db.truck){
  const {blend}=paths(item)
  if(!checks.has(item.id))checks.set(item.id,probe(db,item).catch(e=>({reason:e.message})))
  const meta=await checks.get(item.id)
  const ready=await fs.stat(blend).then(x=>x.isFile(),()=>false)
  return {ready,blend,...meta}
 }
 async function job(action,item=db.truck,glb,expectedHash){
  if(active)throw Error('Ya hay una operación de Blender en curso.')
  const imported=action==='glb'||action==='previewGLB'
  if(!['create','open','export','glb','previewGLB'].includes(action))throw Error('Operación desconocida')
  const {root,stem,blend}=paths(item)
  active=true
  try{
   if(!imported)await fs.access(blender).catch(()=>{throw Error('No se encontró Blender 3.6. Revisá BRIDGE_BLENDER.')})
   const status=await state(item)
   if(status.reason)throw Error(status.reason)
   if(action==='create'&&status.ready)return status
   if(!imported&&action!=='create'&&!status.ready)throw Error('Primero creá el proyecto de Blender.')
   if(action==='open'){
    const child=spawn(blender,['--disable-autoexec',blend],{stdio:'ignore',detached:true})
    await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject)})
    child.unref();return status
   }
   return await temporary(async ctx=>{
    const {opts,read,save}=ctx
    const {original,meta}=await inspect(db,item,ctx)
    if(action==='create'&&meta.uv){
     await saveMaps(await db.preview(item.id,'0'),meta,save)
    }
    if(imported){
     const positions=positionsFromGLB(glb,meta,await read('mesh.bin'))
     await save('positions.bin',positions)
    }else{
     const args=['-b','--factory-startup','--disable-autoexec']
     if(action==='export')args.push(blend)
     try{await run(blender,[...args,'--python-exit-code','1','-P',script,'--',action],opts)}
     catch{throw Error(await read('error.txt').then(b=>b.toString(),()=>'Blender no pudo procesar el proyecto.'))}
    }
    if(action==='create'){
     await fs.mkdir(root,{recursive:true})
     await fs.writeFile(blend,await read('Objeto.blend'),{flag:'wx'})
     return state(item)
    }
    const pos=await read('positions.bin')
    if(pos.length!==meta.n*12)throw Error('Recuento de vértices incompatible.')
    const {stdout}=await run(sdk,['edit'],opts)
    const candidate=await read('candidate.nif'),expected=Buffer.from(original)
    let offset=0
    for(const part of meta.parts){
     pos.copy(expected,part.start,offset,offset+part.n*12)
     offset+=part.n*12
    }
    const [,changes]=JSON.parse(stdout)
    if(!candidate.equals(expected))throw Error('El NIF cambió fuera de las posiciones. Se canceló la salida.')
    const preview=(await run(reader,['candidate.nif','0'],{...opts,encoding:'buffer'})).stdout
    if(preview.readUInt32LE()!==0x324f4d44||preview.readUInt32LE(4)!==meta.parts.length)throw Error('El lector no pudo verificar la copia.')
    const buffer=db.withMaps(preview,item)
    const digest=hash(candidate)
    if(imported&&action==='glb'&&digest!==expectedHash)throw Error('La copia no coincide con la vista previa. Volvé a verificar el GLB.')
    const result={buffer,digest,changes,changed:changes.reduce((a,b)=>a+b,0)}
    if(action==='previewGLB')return result
    await fs.mkdir(root,{recursive:true})
    const output=path.join(root,stem+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.nif')
    await fs.writeFile(output,candidate,{flag:'wx'})
    return {...result,output}
   })
  }finally{active=false}
 }
 function actorPaths(item,clip){
  if(!item||!['Tamer','Digimon'].includes(item.group)||db.items.get(item.id)!==item||!/^\d+$/.test(item.id))throw Error('Actor no válido')
  const root=path.join(base||path.resolve('proyectos'),'Actor-'+item.id)
  if(clip!==undefined&&(!/^\d+$/.test(clip)||!item.clips.some(c=>c.id===clip)))throw Error('Secuencia no válida.')
  const suffix=clip===undefined?'':'-KF-'+clip
  return {root,blend:path.join(root,'Actor-'+item.id+suffix+'.blend'),report:path.join(root,'Verificacion'+suffix+'.json')}
 }
 async function fileState(item,clip){
  const {blend,report}=actorPaths(item,clip)
  const ready=await fs.stat(blend).then(s=>s.isFile(),()=>false)
  const stats=ready?await fs.readFile(report,'utf8').then(JSON.parse).catch(()=>null):null
  return {blend,ready,stats}
 }
 async function actorState(item,clip){
  const state=await fileState(item)
  if(clip!==undefined)state.motion=await fileState(item,clip)
  return state
 }
 async function actorJob(action,item,clip){
  if(active)throw Error('Ya hay una operación de Blender en curso.')
  if(!['create','open','importKF','openKF','exportNIF','exportKF'].includes(action))throw Error('Operación no disponible para actores.')
  const animated=['importKF','openKF','exportKF'].includes(action)
  if(animated&&!clip)throw Error('Seleccioná una acción.')
  const {root,blend,report}=actorPaths(item,animated?clip:undefined)
  active=true
  try{
   await fs.access(blender).catch(()=>{throw Error('No se encontró Blender. Revisá BRIDGE_BLENDER.')})
   const state=await actorState(item,clip)
   const status=animated?state.motion:state
   if(action==='exportNIF'){
    if(!clip||!status.ready)throw Error('Primero creá el proyecto en reposo.')
    return await temporary(async ctx=>exportActor(db,item,status,clip,ctx,async()=>{
     try{await run(blender,['-b','--factory-startup','--disable-autoexec','--python-exit-code','1','-P',path.resolve('blender/actor.py')],ctx.opts)}
     catch{throw Error(await ctx.read('error.txt').then(b=>b.toString(),()=>'Blender no pudo comprobar el proyecto de reposo.'))}
    }))
   }
   if(action==='open'||action==='openKF'){
    if(!status.ready)throw Error('Primero creá el proyecto.')
    const child=spawn(blender,['--disable-autoexec',blend],{stdio:'ignore',detached:true})
    await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject)})
    child.unref();return state
   }
   if(action==='exportKF'&&!status.ready)throw Error('Importá la acción a Blender primero.')
   if(status.ready&&action!=='exportKF')return state
   if(!item.clips.some(c=>c.id===clip))throw Error('Secuencia no válida.')
   return await temporary(async({opts,save,read})=>{
    const data=await db.preview(item.id,clip,animated?'clip':true)
    await save('actor.rig',data)
    const preview=await db.preview(item.id,clip)
    const duration=preview.readFloatLE(16)
    if(animated&&(!duration||duration>120))throw Error('Duración no admitida para esta acción.')
    const kf=path.win32.basename(item.clips.find(c=>c.id===clip).kf)
    const meta={actor:true,animated,duration,kf,name:item.name,id:item.id,action:clip,parts:Array.from({length:data.readUInt32LE(8)},()=>({}))}
    if(action==='exportKF')meta.editedKF=blend
    await saveMaps(preview,meta,save)
    try{await run(blender,['-b','--factory-startup','--disable-autoexec','--python-exit-code','1','-P',path.resolve('blender/actor.py')],opts)}
    catch{throw Error(await read('error.txt').then(b=>b.toString(),()=>'Blender no pudo validar los huesos de este modelo.'))}
    if(action==='exportKF')return exportKF(db,item,meta,{opts,save,read})
    const stats=JSON.parse(await read('stats.json'))
    await fs.mkdir(root,{recursive:true})
    await fs.writeFile(blend,await read('Actor.blend'),{flag:'wx'})
    await fs.writeFile(report,JSON.stringify(stats,null,2))
    return actorState(item,clip)
   })
  }finally{active=false}
 }
 return {state,job,actorState,actorJob}
}
