import {portalBytes} from './terrain-tables.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {location,surface} from './web/map-model.js'
import {importTerrain} from './terrain-import.mjs'

const canonical=s=>s.replace(/^\.\\/,'').toLowerCase()
export function placement(map,o){
 const {x,y}=location(map,o)
 if(x<0||y<0||x>=map.width*map.step||y>=map.height*map.step)throw Error('Objeto #'+o.id+' fuera del terreno.')
 const z=o.z+surface(map,x/map.step,y/map.step)
 const a=o.yaw*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
 const r=o.rotation??[1,0,0,0,1,0,0,0,1]
 for(let i=0;i<3;i++)for(let j=i;j<3;j++){
  let dot=0
  for(let k=0;k<3;k++)dot+=r[i*3+k]*r[j*3+k]
  if(Math.abs(dot-Number(i===j))>.005)throw Error('Orientación inválida en objeto #'+o.id+'.')
 }
 const matrix=r.map((v,i)=>i<3?c*v-s*r[i+3]:i<6?s*r[i-3]+c*v:v)
 return [...matrix,x,y,z,o.scale].map(Math.fround)
}

// The native editor expects v1.1 planar contours. Check lengths before staging.
export function checkCsp(bytes){
 const fail=()=>{throw Error('Contorno CSP incompatible o incompleto.')}
 if(bytes.length<12||bytes.readUInt32LE(0)!==0x10001)fail()
 const count=bytes.readUInt32LE(4),total=bytes.readUInt32LE(8)
 if(count>65535||bytes.length!==12+10*count+8*total)fail()
 let p=12,points=0
 for(let i=0;i<count;i++){
  if(p+10>bytes.length)fail()
  const n=bytes.readUInt16LE(p+8)
  if(n<3||p+10+n*8>bytes.length)fail()
  for(let j=0;j<=n;j++){
   const offset=p+(j===0?0:10+(j-1)*8)
   for(const k of [offset,offset+4])if(!Number.isFinite(bytes.readFloatLE(k)))fail()
  }
  points+=n;p+=10+n*8
 }
 if(points!==total||p!==bytes.length)fail()
 return count
}

export function stageProps(map,dir,db,portals=new Map()){
 const items=map.items.filter(o=>o.kind==='prop'||o.kind==='portal')
 const walls=map.items.filter(o=>o.kind==='block')
 if(!items.length&&!walls.length){
  if(map.items.some(o=>o.kind==='npc'))fs.writeFileSync(path.join(dir,'objects.bin'),Buffer.alloc(4),{flag:'wx'})
  return []
 }
 if(walls.length){
  const bytes=Buffer.alloc(4+16*walls.length)
  bytes.writeUInt32LE(walls.length)
  walls.forEach((o,i)=>[o.x,o.y,o.w,o.h].forEach((v,k)=>bytes.writeInt32LE(v*map.step,4+16*i+4*k)))
  fs.writeFileSync(path.join(dir,'blocks.bin'),bytes,{flag:'wx'})
 }
 if(!db)throw Error('Necesitás el catálogo de objetos local.')
 const known=new Map([...db.items.values()].filter(i=>i.group==='Objeto').map(i=>[canonical(i.nif),i]))
 const staged=new Map(),records=Buffer.alloc(4+212*items.length)
 records.writeUInt32LE(items.length)
 let budget=384*1024*1024
 const entries=items.map((o,i)=>{
  const item=known.get(canonical(o.nif))
  if(!item)throw Error('El modelo del objeto #'+o.id+' no figura en Pack01.')
  if(item.portal===false)throw Error('El objeto #'+o.id+' usa un portal especial o incompatible. Elegí otro modelo.')
  if(!!item.portal!==(o.kind==='portal'))throw Error('El modelo de #'+o.id+' no corresponde a la herramienta elegida. Revisá Objeto y Portal.')
  const name=item.nif.replace(/^\.\\/,'')
  if(!/^Data\\Map\\[\x20-\x7e]+\.nif$/i.test(name)||name.length>=160||
    name.split('\\').some(part=>!part||/[. ]$|[:/<>?"*|]/.test(part)))throw Error('Ruta incompatible en objeto #'+o.id+'.')
  if(!staged.has(name)){
   const file=path.join(dir,name)
   const nif=db.original(item),csp=db.collisionFile(item)
   budget-=nif.length+(csp?.length||0)
   if(budget<0)throw Error('Los modelos superan 384 MiB de trabajo. Dividí la escena.')
   const groups=csp?checkCsp(csp):0
   fs.mkdirSync(path.dirname(file),{recursive:true})
   fs.writeFileSync(file,nif,{flag:'wx'})
   if(csp)fs.writeFileSync(file.slice(0,-3)+'csp',csp,{flag:'wx'})
   staged.set(name,groups)
  }
  const offset=4+212*i,values=placement(map,o)
  records.write(name,offset,159,'ascii')
  values.forEach((n,k)=>records.writeFloatLE(n,offset+160+4*k))
  return {id:o.id,portal:portals.get(o.id),name,values,groups:staged.get(name),solid:o.solid}
 })
 if(portals.size)fs.writeFileSync(path.join(dir,'portals.in'),portalBytes(entries.map(e=>e.portal),false),{flag:'wx'})
 fs.writeFileSync(path.join(dir,'objects.bin'),records,{flag:'wx'})
 return entries
}

export function verifyProps(bytes,entries,walls){
 const {placements,map}=importTerrain(bytes,'Verificación',true)
 const blocks=map.items.filter(o=>o.kind==='block')
 if(blocks.length!==walls.length||blocks.some((b,i)=>['x','y','w','h'].some(k=>b[k]!==walls[i][k])))throw Error('El NIF no conserva los bloqueos del terreno.')
 if(placements.length!==entries.length)throw Error('El NIF no conserva todas las instancias.')
 const byModel=new Map()
 for(const p of placements){
  const key=canonical(p.nif)
  if(!byModel.has(key))byModel.set(key,[])
  byModel.get(key).push(p)
 }
 let groups=0
 for(const e of entries){
  const list=byModel.get(canonical(e.name))
  const index=list?.findIndex(p=>p.values.every((n,i)=>Math.abs(n-e.values[i])<=(i>=9&&i<=11?.05:.0001)))??-1
  if(index<0)throw Error('Cambió la transformación del objeto #'+e.id+'.')
  const [p]=list.splice(index,1)
  if((e.groups&&p.groups!==e.groups)||(e.solid&&!p.groups))throw Error('No se pudo confirmar la colisión del objeto #'+e.id+'.')
  if(e.portal){
   const expected=[0,6,3,4,5,7,8,9].map(k=>e.portal[k])
   if(!p.portal||expected.some((value,k)=>p.portal[k]!==value))throw Error('El NIF no conserva el destino o los radios del portal #'+e.id+'.')
   e.portal[11]=p.objectId
  }
  groups+=p.groups
 }
 return groups
}
