import fs from 'node:fs/promises'
import path from 'node:path'
import {createHash} from 'node:crypto'
const digest=b=>createHash('sha256').update(b).digest('hex')

export async function exportActor(db,item,status,clip,ctx,build){
 const {save,read,opts}=ctx
 const action=status.stats?.action
 if(!action||!item.clips.some(c=>c.id===action))throw Error('Falta el informe de creación del proyecto en reposo.')
 const sources=[item.nif,...item.parts]
 const names=sources.map(s=>path.win32.basename(s))
 if(names.some(s=>!/^[-a-z0-9_ ().]+\.nif$/i.test(s))||new Set(names.map(s=>s.toLowerCase())).size!==names.length)throw Error('Nombres de archivo incompatibles.')
 const originals=sources.map((_,i)=>db.original(item,i))
 const files=originals.map(b=>Buffer.from(b))
 const layout=await db.preview(item.id,action,'layout')
 const count=layout.readUInt32LE(4)
 const meta={actor:true,name:item.name,id:item.id,action,edited:status.blend,parts:Array.from({length:count},()=>({}))}
 await save('actor.rig',await db.preview(item.id,action,true))
 await save('meta.json',JSON.stringify(meta))
 await build()
 const xyz=await read('positions.bin'),expected=Buffer.from(layout)
 const parts=[]
 let cursor=8,at=0
 for(let k=0;k<count;k++){
  const file=layout.readUInt32LE(cursor),n=layout.readUInt32LE(cursor+4)
  const center=[0,1,2].map(i=>layout.readFloatLE(cursor+8+i*4)),r=layout.readFloatLE(cursor+20)
  cursor+=24
  const data=layout.subarray(cursor,cursor+n*12),edited=xyz.subarray(at,at+n*12)
  if(!originals[file]||!n||data.length!==n*12||edited.length!==n*12)throw Error('Tabla de vértices incompleta.')
  let changed=0
  for(let i=0;i<data.length;i+=12){
   if(data.subarray(i,i+12).equals(edited.subarray(i,i+12)))continue
   const p=center.map((_,j)=>edited.readFloatLE(i+j*4))
   const delta=Math.hypot(...p.map((v,j)=>v-data.readFloatLE(i+j*4)))
   if(!Number.isFinite(delta)||r<=0||delta>r*.15)throw Error('Pieza '+(k+1)+' · Desplazamiento superior al 15 % del radio.')
   if(Math.hypot(...p.map((v,j)=>v-center[j]))>r*1.00001)throw Error('Pieza '+(k+1)+' · Se supera la esfera original.')
   changed++
  }
  if(changed){
   const start=originals[file].indexOf(data)
   if(start<0||start!==originals[file].lastIndexOf(data))throw Error('No se pueden aislar las posiciones en '+names[file])
   edited.copy(files[file],start)
   edited.copy(expected,cursor)
  }
  parts.push({pieza:k+1,archivo:names[file],vertices:n,editados:changed})
  cursor+=data.length;at+=data.length
 }
 if(cursor!==layout.length||at!==xyz.length)throw Error('Cantidad de posiciones incompatible.')
 for(const [i,b] of files.entries())await save('part'+i+'.nif',b)
 const reread=await db.preview(item.id,action,'layout',opts.cwd)
 if(!expected.equals(reread))throw Error('El SDK no recuperó exactamente las posiciones de las piezas.')
 await save('actor.rig',await db.preview(item.id,clip,true,opts.cwd))
 delete meta.edited
 meta.action=clip
 await save('meta.json',JSON.stringify(meta))
 await build()
 const stats=JSON.parse(await read('stats.json'))
 const buffer=await db.preview(item.id,clip,false,opts.cwd)
 const changed=parts.reduce((sum,p)=>sum+p.editados,0)
 const output=path.join(path.dirname(status.blend),'NIF-'+new Date().toISOString().replace(/[:.]/g,'-'))
 const report={actor:item.id,accion:clip,verticesEditados:changed,piezas:parts,verificacion:stats,archivos:files.map((b,i)=>({nombre:names[i],origen:sources[i],original:digest(originals[i]),copia:digest(b)}))}
 await fs.mkdir(output)
 try{
  for(const [i,b] of files.entries())await fs.writeFile(path.join(output,names[i]),b,{flag:'wx'})
  await fs.writeFile(path.join(output,'Informe.json'),JSON.stringify(report,null,2),{flag:'wx'})
 }catch(e){await fs.rm(output,{recursive:true,force:true});throw e}
 return {output,changed,buffer,changes:parts.map(p=>p.editados),files:names.length,relative:stats.relative}
}
