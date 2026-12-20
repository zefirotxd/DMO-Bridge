import fs from 'node:fs/promises'
import path from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createHash} from 'node:crypto'
const run=promisify(execFile)
const hash=b=>createHash('sha256').update(b).digest('hex')
export async function exportKF(db,item,meta,ctx){
 const {save,read,opts}=ctx
 const source=db.original(item,0,meta.action)
 const tracks=JSON.parse(await read('tracks.json'))
 const stats=JSON.parse(await read('stats.json'))
 if(!/^[A-Za-z0-9_ ().-]+\.kf$/i.test(meta.kf))throw Error('Nombre de KF incompatible.')
 await save('source.kf',source)
 if(!tracks.length)await save('candidate.kf',source)
 else{
  try{await run(path.resolve('native/kf.exe'),[],opts)}
  catch(e){throw Error(({31:'Datos de curvas no válidos.',32:'Se requiere un KF con una secuencia y frecuencia 1.',33:'Falta una pista de transformación única para uno de los huesos editados.',34:'El SDK detectó cambios en la secuencia, los destinos o los eventos.'})[e.code]||'El SDK no pudo escribir esta acción.')}
 }
 const candidate=await read('candidate.kf')
 const rig=await db.preview(item.id,meta.action,'clip',opts.cwd,candidate.length)
 const expected=await read('expected.bin')
 const {frames,joints,vertices,extent}=stats
 const stride=48*joints+12*vertices,offset=rig.length-frames*stride
 if(offset<16||rig.readUInt32LE(offset-4)!==frames||rig.readUInt32LE(4)!==joints||expected.length!==frames*vertices*12)throw Error('Cambió la estructura de la acción.')
 let worst=0
 for(let frame=0;frame<frames;frame++){
  let a=offset+frame*stride+48*joints,b=frame*vertices*12
  for(let i=0;i<vertices;i++,a+=12,b+=12){
   const d=k=>rig.readFloatLE(a+k)-expected.readFloatLE(b+k)
   worst=Math.max(worst,Math.hypot(d(0),d(4),d(8)))
  }
 }
 const relative=worst/extent
 if(!Number.isFinite(relative)||relative>=0.0005)throw Error('El KF no coincide con Blender. Error máximo '+(relative*100).toFixed(4)+' %. No se guardó la copia.')
 const buffer=await db.preview(item.id,meta.action,false,opts.cwd,candidate.length)
 if(buffer.readUInt32LE(8)!==frames||Math.abs(buffer.readFloatLE(16)-meta.duration)>0.00001)throw Error('Cambió la duración del KF.')
 const folder=path.join(path.dirname(meta.editedKF),'KF-'+meta.action+'-'+new Date().toISOString().replace(/[:.]/g,'-'))
 const output=path.join(folder,meta.kf)
 const report={actor:item.id,accion:meta.action,archivo:meta.kf,pistas:tracks,fotogramas:frames,duracion:meta.duration,errorMaximo:worst,errorRelativo:relative,origen:hash(source),copia:hash(candidate)}
 await fs.mkdir(folder)
 try{
  await fs.writeFile(output,candidate,{flag:'wx'})
  await fs.writeFile(path.join(folder,'Informe.json'),JSON.stringify(report,null,2),{flag:'wx'})
 }catch(e){await fs.rm(folder,{recursive:true,force:true});throw e}
 return {buffer,output,relative,tracks,frames,kind:'KF'}
}
