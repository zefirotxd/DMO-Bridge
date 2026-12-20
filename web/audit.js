// Project folders are read in the browser. Never resolve a path from the manifest.
const validName=/^[a-z0-9_ .()-]+\.(nif|kfm|kf|dds|tga)$/i
const hex=/^[a-f0-9]{64}$/i
const key=name=>name.toLowerCase()
const MB=1024*1024

async function digest(file){
 const data=await crypto.subtle.digest('SHA-256',await file.arrayBuffer())
 return Array.from(new Uint8Array(data),n=>n.toString(16).padStart(2,'0')).join('')
}

export async function audit(files,progress=()=>{}){
 if(!files.length||files.length>4096)throw Error('Seleccioná un solo proyecto de hasta 4096 archivos.')
 const disk=new Map()
 let folder
 for(const file of files){
  const parts=(file.webkitRelativePath||file.name).split('/')
  if(parts.length>2)throw Error('Elegí la carpeta Proyecto-… que contiene Proyecto.json, sin subcarpetas.')
  const parent=parts.length===2?parts[0]:''
  folder??=parent
  if(folder!==parent||disk.has(key(file.name)))throw Error('Hay carpetas mezcladas o nombres duplicados.')
  disk.set(key(file.name),file)
 }
 const manifest=disk.get('proyecto.json')
 if(!manifest||manifest.size>2*MB)throw Error('Falta Proyecto.json en la carpeta o supera 2 MB.')
 disk.delete('proyecto.json')
 let data
 try{data=JSON.parse(await manifest.text())}catch{throw Error('Proyecto.json no contiene JSON válido.')}
 const entries=data?.archivos
 if(!/^\d{1,12}$/.test(String(data?.actor))||!Array.isArray(entries)||!entries.length||entries.length>4095)
  throw Error('El informe no corresponde a un proyecto de personaje.')
 const names=new Set()
 let total=0
 for(const e of entries){
  if(typeof e?.nombre!=='string'||e.nombre.length>255||!validName.test(e.nombre)||names.has(key(e.nombre))||
     typeof e.sha256!=='string'||!hex.test(e.sha256)||!Number.isSafeInteger(e.bytes)||e.bytes<1||e.bytes>128*MB)
   throw Error('El manifiesto tiene nombres duplicados, rutas o datos de archivo no válidos.')
  total+=e.bytes
  names.add(key(e.nombre))
 }
 if(total>1024*MB)throw Error('El proyecto supera 1 GB.')
 for(const ext of ['nif','kf','kfm']){
  const count=[...names].filter(n=>n.endsWith('.'+ext)).length
  if(!count||(ext==='kfm'&&count!==1))throw Error('Se requiere al menos un NIF, un KF y exactamente un KFM.')
 }
 const rows=[]
 for(const e of entries){
  const name=key(e.nombre),file=disk.get(name)
  const row={nombre:e.nombre,esperado:e.sha256.toLowerCase(),bytes:e.bytes,estado:'Falta'}
  if(file){
   disk.delete(name)
   row.bytesActuales=file.size
   if(file.size!==e.bytes)row.estado='Tamaño distinto'
   else{
    try{
     row.actual=await digest(file)
     row.estado=row.actual===row.esperado?'Coincide':'Modificado'
    }catch{row.estado='Error de lectura'}
   }
  }
  rows.push(row)
  progress(rows.length,entries.length)
 }
 for(const file of disk.values())rows.push({nombre:file.name,estado:'Extra',bytesActuales:file.size})
 const pending=Array.isArray(data.texturasBasePendientes)?data.texturasBasePendientes.filter(s=>typeof s==='string'):[]
 return {actor:String(data.actor),carpeta:folder,archivos:rows,texturasPendientes:pending,
  incidencias:rows.filter(r=>r.estado!=='Coincide').length}
}

export function compare(a,b){
 if(a.actor!==b.actor)throw Error('Elegí dos versiones del mismo personaje.')
 const original=new Map(a.archivos.map(r=>[key(r.nombre),r]))
 const rows=b.archivos.map(row=>{
  const name=key(row.nombre),prior=original.get(name)
  original.delete(name)
  let estado
  if(!prior)estado=row.actual?'Agregado':'Sin verificar'
  else if(!prior.actual||!row.actual)estado='Sin verificar'
  else estado=prior.actual===row.actual?'Sin cambios':'Cambió'
  return {nombre:row.nombre,estado,antes:prior?.actual,despues:row.actual}
 })
 for(const row of original.values())rows.push({nombre:row.nombre,estado:row.actual?'Retirado':'Sin verificar',antes:row.actual})
 return rows
}
