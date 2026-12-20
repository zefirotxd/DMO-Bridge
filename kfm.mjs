import {assemble} from './project.mjs'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {execFile} from 'node:child_process'
import {createHash} from 'node:crypto'
const sdk=path.resolve('native/kfm.exe')
const hash=b=>createHash('sha256').update(b).digest('hex')
const err={41:'No se pudo leer el KFM.',42:'Acciones incompatibles.',43:'Esta transición no permite editar la duración.',44:'El SDK rechazó el intercambio de acciones.',45:'El SDK no pudo guardar y reabrir el KFM.'}
function inspect(cwd,commands){
 return new Promise((resolve,reject)=>{
  const child=execFile(sdk,commands?['edit']:[],{cwd,windowsHide:true,timeout:45000,maxBuffer:16*1024*1024},(e,out)=>{
   if(e)return reject(Error(e.killed?'La lectura del KFM superó 45 segundos.':err[e.code]||'No se completó la lectura del KFM. Código '+e.code))
   const lines=out.trimEnd().split(/\r?\n/),header=lines.shift(),actions={},links={}
   for(const line of lines){
    const [kind,a,b,...rest]=line.split(' ')
    if(kind==='S')actions[a]=[b,...rest].join(' ')
    if(kind==='T')links[a+'-'+b]=rest.join(' ')
   }
   resolve({header,actions,links})
  })
  child.stdin.on('error',()=>{});child.stdin.end(commands||'')
 })
}
const types=['Mezcla','Morph','Fundido cruzado','Cadena']
function describe(data,from,allowed){
 const links=[]
 for(const id of allowed){
  const line=data.links[from+'-'+id]
  if(!line||id===from)continue
  const [stored,type,seconds,pairs,chain]=line.split(' ').map(Number)
  links.push({id,type:types[type]||'Especial',inherited:stored!==type,duration:Math.fround(seconds),editable:type<=2&&!pairs&&!chain})
 }
 return {actions:Object.keys(data.actions).length,total:Object.keys(data.links).length,links,groups:Number(data.header.split(' ')[1])}
}
export function kfmEditor(db,base=path.resolve('proyectos')){
 let active=0
 return async function processKFM(item,from,edit){
  if(!item||!['Digimon','Tamer'].includes(item.group)||db.items.get(item.id)!==item||!/^\d+$/.test(item.id))throw Error('Actor no válido.')
  const allowed=item.clips.map(c=>c.id)
  if(!allowed.includes(from)||!/^\d+$/.test(from))throw Error('Acción de origen no válida.')
  if(active>=2)throw Error('Hay dos lecturas KFM activas.')
  const cwd=await fs.mkdtemp(path.join(os.tmpdir(),'dmo-kfm-'))
  active++
  try{
   const original=db.original(item,-1)
   await fs.writeFile(path.join(cwd,'original.kfm'),original)
   const data=await inspect(cwd),summary=describe(data,from,allowed)
   if(!edit)return summary
   const {target,swap,save,previous=[],project=false,useCopies=false}=edit
   if(!Array.isArray(previous)||previous.length>31||typeof save!=='boolean'||typeof project!=='boolean'||typeof useCopies!=='boolean')throw Error('Se admiten hasta 32 cambios por copia.')
   const edits=[],seen=new Set(),swapped=new Set()
   let commands=''
   for(const row of [...previous,{...edit,from}]){
    const {from:a,target:b,seconds,swap:x}=row
    if(!allowed.includes(a)||!allowed.includes(b)||!/^\d+$/.test(a)||!/^\d+$/.test(b)||seen.has(a+'-'+b))throw Error('Par de acciones repetido o desconocido.')
    seen.add(a+'-'+b)
    const link=describe(data,a,allowed).links.find(l=>l.id===b)
    if(!link?.editable||summary.groups)throw Error('Elegí una transición directa sin grupos, cadenas ni pares de mezcla.')
    if(typeof x!=='boolean'||!Number.isFinite(seconds)||seconds<0||seconds>10)throw Error('La duración debe estar entre 0 y 10 segundos.')
    const d=Math.fround(seconds)
    if(x){
     if(swapped.has(a)||swapped.has(b))throw Error('Una acción no puede participar en dos intercambios.')
     swapped.add(a);swapped.add(b)
     commands+='X '+a+' '+b+' 0\n'
     ;[data.actions[a],data.actions[b]]=[data.actions[b],data.actions[a]]
    }
    if(d!==link.duration)commands+='T '+a+' '+b+' '+d+'\n'
    edits.push({from:a,target:b,duration:d,originalDuration:link.duration,type:link.type,swap:x})
   }
   const {duration,originalDuration,type}=edits.at(-1)
   const file=path.join(cwd,'candidate.kfm')
   if(commands){
    const after=await inspect(cwd,commands)
    for(const row of edits){
     if(row.duration===row.originalDuration)continue
     const key=row.from+'-'+row.target
     const [,kind,,...extra]=data.links[key].split(' ')
     const [s,t,d,...rest]=after.links[key]?.split(' ')||[]
     if(s!==kind||t!==kind||Math.fround(Number(d))!==row.duration||extra.join(' ')!==rest.join(' '))throw Error('La duración no se conservó al guardar.')
     data.links[key]=after.links[key]
    }
    if(JSON.stringify(data)!==JSON.stringify(after))throw Error('El SDK modificó otras acciones o transiciones. No se guardó la copia.')
   }else await fs.writeFile(file,original)
   const candidate=await fs.readFile(file)
   let buffer
   for(const row of edits){
    buffer=await db.preview(item.id,row.from,false,cwd,0,{size:candidate.length,target:row.target,duration:row.duration})
   }
   const name=path.win32.basename(item.kfm)
   if(!/^[A-Za-z0-9_ ().-]+\.kfm$/i.test(name))throw Error('Nombre KFM no admitido.')
   const report={actor:item.id,from,target,swap,duration,originalDuration,type,edits,actions:summary.actions,total:summary.total,source:hash(original),copy:hash(candidate)}
   if(project){
    const pack=await assemble(db,item,base,data,candidate,report,useCopies)
    return {buffer:pack.buffer,output:pack.summary.folder,project:pack.summary,...report}
   }
   let output=null
   if(save){
    const parent=path.join(base,'Actor-'+item.id)
    await fs.mkdir(parent,{recursive:true})
    const folder=await fs.mkdtemp(path.join(parent,'KFM-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'))
    output=path.join(folder,name)
    try{
     await fs.writeFile(output,candidate,{flag:'wx'})
     await fs.writeFile(path.join(folder,'Informe.json'),JSON.stringify(report,null,2),{flag:'wx'})
    }catch(e){await fs.rm(folder,{recursive:true,force:true});throw e}
   }
   return {buffer,output,...report}
  }finally{active--;await fs.rm(cwd,{recursive:true,force:true}).catch(()=>{})}
 }
}
