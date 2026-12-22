import fs from 'node:fs'
import path from 'node:path'
import {location,readMap,integer} from './web/map-model.js'

// v487 Pack03 English Npc.bin uses a 1176-byte Unicode CsNpc::sINFO,
// followed by type-specific data and optional quest records.
export function npcDefinitions(bytes,withLayout=false){
 let at=0
 const fail=()=>{throw Error('Npc.bin: estructura v487 no reconocida en '+at)}
 const skip=n=>{if(!Number.isSafeInteger(n)||n<0||at+n>bytes.length)fail();at+=n}
 const uint=()=>{skip(4);return bytes.readUInt32LE(at-4)}
 const array=stride=>{const n=uint();if(n>100000)fail();skip(n*stride)}
 const total=uint(),result=new Map()
 if(!total||total>Math.floor(bytes.length/1180))fail()
 for(let i=0;i<total;i++){
  const start=at,id=uint(),map=uint(),type=uint(),move=uint()
  uint()
  const model=uint()
  if(!id||result.has(id)||type>24||move>1)fail()
  skip(1152)
  const name=bytes.toString('utf16le',start+88,start+152).split('\0',1)[0]
  result.set(id,{id,map,model,name})
  if([1,8,9,12,14,16].includes(type))array(4)
  if(type===3){uint();array(40)}
  if(type===19&&uint()===2)array(4)
  const extras=uint()
  if(extras>1)fail()
  if(extras){
   if(uint()!==0)fail()
   uint()
   const actions=uint()
   if(actions>10000)fail()
   for(let j=0;j<actions;j++){uint();uint();array(4)}
  }
 }
 const tableEnd=at
 array(140) // model offsets and comments are not needed to resolve identity
 const events=uint()
 if(events>10000||(!events&&at!==bytes.length)||(events&&((bytes.length-at)%events!==0||(bytes.length-at)/events<16)))fail()
 return withLayout?{definitions:result,tableEnd}:result
}
export function readPack03(indexFile,packFile,table){
 const header=fs.readFileSync(indexFile),name='data\\bin\\english\\'+table.toLowerCase()+'.bin'
 let wanted=5381
 for(const b of Buffer.from(name))if(b!==46&&b!==92)wanted=(Math.imul(wanted,33)+b)>>>0
 if(header.length<8||header.readUInt32LE(0)!==16||header.length!==8+24*header.readUInt32LE(4))throw Error('Indice Pack03 incompatible.')
 for(let i=8;i<header.length;i+=24){
  if(header[i]!==1||header.readUInt32LE(i+12)!==wanted)continue
  const size=header.readUInt32LE(i+4),offset=Number(header.readBigUInt64LE(i+16))
  if(size!==header.readUInt32LE(i+8)||size<4||size>8*1024*1024||!Number.isSafeInteger(offset)||offset+size>fs.statSync(packFile).size)throw Error(table+'.bin de Pack03 incompatible.')
  const bytes=Buffer.alloc(size),fd=fs.openSync(packFile,'r')
  try{if(fs.readSync(fd,bytes,0,size,offset)!==size)throw Error('Lectura incompleta de '+table+'.bin.')}
  finally{fs.closeSync(fd)}
  return bytes
 }
 throw Error('Falta '+table+'.bin en Pack03.')
}
export function packedNpcDefinitions(indexFile,packFile){
 return npcDefinitions(readPack03(indexFile,packFile,'Npc'))
}

// MapList is field-wise serialized; NPC and portal positions use x86 records.
export function packedMapTables(index,pack){
 return decodeMapTables(name=>readPack03(index,pack,name))
}
export function decodeMapTables(read){
 const parse=(name,fn)=>{
  const bytes=read(name)
  let offset=0
  const fail=()=>{throw Error(name+'.bin: estructura v487 no reconocida en '+offset)}
  const take=n=>{if(!Number.isSafeInteger(n)||n<0||n>bytes.length-offset)fail();const before=offset;offset+=n;return before}
  const int=()=>bytes.readInt32LE(take(4))
  const uint=()=>bytes.readUInt32LE(take(4))
  const float=()=>{const n=bytes.readFloatLE(take(4));if(!Number.isFinite(n))fail();return n}
  const str=(wide=false)=>{
   const n=uint()
   if(n>4096)fail()
   const size=n*(wide?2:1),start=take(size)
   return bytes.toString(wide?'utf16le':'latin1',start,start+size)
  }
  const count=(max,minBytes)=>{
   const n=uint()
   if(n>max||n>Math.floor((bytes.length-offset)/minBytes))fail()
   return n
  }
  const rows=fn({int,uint,float,str,count,take,fail})
  if(offset!==bytes.length)fail()
  return rows
 }
 const maps=parse('MapList',({int,uint,str,count,take,fail})=>{
  const ids=new Set()
  return Array.from({length:count(10000,52)},()=>{
   const id=uint(),code=str(),file=str(),music=str(),width=int(),height=int(),label=str(true),legacyLabel=str(true)
   take(20)
   if(!id||ids.has(id)||!/^Data\\Map\\.+\.nif$/i.test(file)||width<=0||height<=0)fail()
   ids.add(id)
   return [id,code,file,music,width,height,label,legacyLabel]
  })
 })
 const npcs=parse('MapNpc',({uint,int,float,count})=>
  Array.from({length:count(100000,20)},()=>[uint(),uint(),int(),int(),float()]))
 const portals=parse('MapPortal',({uint,int,count})=>{
  const rows=[]
  const groups=count(10000,4)
  for(let i=0;i<groups;i++){
   const n=count(10000,60)
   for(let j=0;j<n;j++)rows.push([uint(),uint(),uint(),int(),int(),int(),uint(),int(),int(),int(),int(),uint(),int(),int(),int()])
  }
  return rows
 })
 return {maps,npcs,portals}
}

// A single terrain file may be registered under several map IDs in v487.
export function importTables(result,source,npcRows,portalRows,definitions,models){
 const {map,placements}=result
 const stats={source,npcs:0,portals:0,skipped:0,special:0}
 const objects=new Map(placements.map((p,i)=>[p.objectId,map.items[i]]))
 let nextId=map.items.length+1
 const position=(X,Y)=>{
  const u=X/map.step,v=Y/map.step,x=Math.floor(u),y=Math.floor(v)
  if(!integer(X,0,map.width*map.step-1)||!integer(Y,0,map.height*map.step-1))return null
  return {x,y,dx:u-x-.5,dy:v-y-.5}
 }
 const create=(kind,pos)=>{
  const o={kind,id:nextId++,w:1,h:1,solid:false,nif:'',destX:0,destY:0,...pos}
  map.items.push(o)
  return o
 }
 const used=new Set()
 for(const row of npcRows){
  const [ref,id,X,Y,angle]=row.map(Number)
  if(id!==source)continue
  const pos=position(X,Y)
  if(!pos||used.has(ref)||!integer(ref,1,2147483647)||!Number.isFinite(angle)){stats.skipped++;continue}
  used.add(ref)
  const npc=Object.assign(create('npc',pos),{ref,yaw:(angle*180/Math.PI)%360})
  if(definitions){
   const def=definitions.get(ref),model=def&&models?.get(String(def.model))
   if(def?.model)Object.assign(npc,{npcModel:def.model,npcName:def.name})
   if(model?.nif)npc.nif=model.nif
   else stats.npcUnresolved=(stats.npcUnresolved||0)+1
  }
  stats.npcs++
 }
 for(const row of portalRows){
  const [,type,id,X,Y,srcRadius,ref,destX,destY,destRadius,kind,objectId]=row.map(Number)
  if(id!==source)continue
  const pos=position(X,Y)
  if(type!==0||kind!==0){stats.special++;stats.skipped++;continue}
  if(!pos||!integer(ref,1,2147483647)||
    ![srcRadius,destRadius].every(n=>integer(n,1,1000000))||![destX,destY].every(n=>integer(n,0,2147483647))){
   stats.skipped++;continue
  }
  const model=objects.get(objectId)
  const o=model?.kind==='portal'?model:create('portal',pos)
  Object.assign(o,pos,{srcRadius,ref,destX,destY,destRadius})
  stats.portals++
 }
 if(map.items.length>8192)throw Error('Las tablas y los objetos superan el límite de 8192 elementos. Desactivá la importación de objetos.')
 result.map=readMap(map)
 result.links=stats
}

function center(map,o){
 const {x,y}=location(map,o)
 const X=Math.round(x),Y=Math.round(y)
 if(X<0||Y<0||X>=map.width*map.step||Y>=map.height*map.step)throw Error('El elemento #'+o.id+' queda fuera del terreno.')
 if(Math.abs(x-X)>.00001||Math.abs(y-Y)>.00001)throw Error('Usá coordenadas enteras para el NPC o portal #'+o.id+'.')
 return [X,Y]
}
export function interactions(map){
 const npcs=[],portals=new Map()
 for(const o of map.items){
  if(o.kind==='npc')npcs.push([o.ref,map.id,...center(map,o),o.yaw*Math.PI/180])
  if(o.kind!=='portal')continue
  if(!o.nif)throw Error('Elegí un modelo de portal para #'+o.id+'.')
  const id=map.id*1000+portals.size+1
  if(id>0xffffffff||portals.size>=999)throw Error('El ID de portal supera el formato v487. Revisá el ID de mapa y el límite de 999 portales.')
  portals.set(o.id,[id,0,map.id,...center(map,o),o.srcRadius,o.ref,o.destX,o.destY,o.destRadius,0,0,0,0,0])
 }
 return {npcs,portals}
}
export function npcBytes(rows){
 const out=Buffer.alloc(4+20*rows.length)
 out.writeUInt32LE(rows.length)
 rows.forEach((row,i)=>{
  const at=4+20*i
  for(let j=0;j<4;j++)out.writeInt32LE(row[j],at+4*j)
  out.writeFloatLE(row[4],at+16)
 })
 return out
}
export function portalBytes(rows,header=true){
 const start=header?8:0
 const out=Buffer.alloc(start+60*rows.length)
 if(header){out.writeUInt32LE(1);out.writeUInt32LE(rows.length,4)}
 rows.forEach((row,i)=>row?.forEach((v,j)=>out.writeUInt32LE(v,start+60*i+4*j)))
 return out
}
export function writeTables(folder,{npcs,portals}){
 if(!npcs.length&&!portals.size)return
 const dir=path.join(folder,'Tables-test')
 fs.mkdirSync(dir)
 const write=(file,bytes)=>fs.writeFileSync(path.join(dir,file),bytes,{flag:'wx'})
 if(npcs.length)write('MapNpc.bin',npcBytes(npcs))
 if(portals.size){
  const rows=[...portals.values()]
  if(rows.some(row=>!row[11])||new Set(rows.map(row=>row[11])).size!==rows.length)throw Error('No se pudo vincular cada portal con un objeto único del NIF.')
  write('MapPortal.bin',portalBytes(rows))
 }
 write('LEEME.txt','Tablas parciales de este mapa para pruebas aisladas. No reemplaces las tablas globales del cliente.\r\nCada ID de NPC necesita una definición y una ubicación única. El servidor y los destinos externos se validan por separado.\r\n')
}

// Use the final collision mask, including contours invisible to the design grid.
export function originalNavigation(map,emr){
 if(emr.length<16)throw Error('EMR original incompleto.')
 const [width,height,step,stride]=[0,4,8,12].map(i=>emr.readUInt32LE(i))
 const x=Math.ceil(width/step),y=Math.ceil(height/step)
 if(width!==map.width*map.step||height!==map.height*map.step||!integer(step,1,10000)||
    x*y>32*1024*1024||stride!==Math.floor(width/step)+1||
    emr.length!==16+stride*(Math.floor(height/step)+1))throw Error('El EMR original no coincide con el terreno.')
 const mask=Buffer.alloc(Math.ceil(x*y/8))
 for(let j=0;j<y;j++)for(let i=0;i<x;i++){
  const value=emr[16+j*stride+i],k=j*x+i
  if(value>1)throw Error('Estado de navegación EMR no reconocido.')
  if(!value)mask[k>>3]|=1<<(k&7)
 }
 return {width,height,step,source:'original',mask:mask.toString('base64')}
}

export function checkAccess(map,emr){
 const targets=map.items.filter(o=>o.kind==='npc'||o.kind==='portal')
 if(!targets.length)return
 const cols=map.width*map.step/100,rows=map.height*map.step/100
 const index=(x,y)=>Math.floor(y/100)*cols+Math.floor(x/100)
 const reached=new Uint8Array(rows*cols),queue=new Int32Array(rows*cols)
 let tail=0
 const visit=k=>{
  if(!reached[k]&&emr[16+k+Math.floor(k/cols)]===1){reached[k]=1;queue[tail++]=k}
 }
 const spawn=location(map,map.items.find(o=>o.kind==='spawn'))
 visit(index(spawn.x,spawn.y))
 for(let i=0;i<tail;i++){
  const k=queue[i]
  if(k%cols)visit(k-1)
  if(k%cols<cols-1)visit(k+1)
  if(k>=cols)visit(k-cols)
  if(k<reached.length-cols)visit(k+cols)
 }
 for(const o of targets){
  if(!reached[index(...center(map,o))])throw Error('No hay camino por el EMR hasta '+(o.kind==='npc'?'el NPC':'el portal')+' #'+o.id+'.')
  if(o.kind==='portal'&&o.ref===map.id&&!reached[index(o.destX,o.destY)])throw Error('La llegada del portal #'+o.id+' no es accesible en el EMR.')
 }
}


export function templeNpcAdditions(original,entries,mapId){
 const {definitions,tableEnd}=npcDefinitions(original,true)
 const seen=new Set(definitions.keys()),pieces=[]
 for(const [id,model,name] of entries){
  if(seen.has(id)||!integer(id,1,2147483647)||!integer(model,1,2147483647)||name.length>31)throw Error('NPC de prueba inválido o repetido.')
  seen.add(id)
  const row=Buffer.alloc(1180)
  row.writeUInt32LE(id,0);row.writeUInt32LE(mapId,4);row.writeUInt32LE(3,16);row.writeUInt32LE(model,20)
  row.write(name,88,62,'utf16le')
  pieces.push(row)
 }
 const prefix=Buffer.from(original.subarray(0,tableEnd))
 prefix.writeUInt32LE(definitions.size+pieces.length)
 const bytes=Buffer.concat([prefix,...pieces,original.subarray(tableEnd)])
 const verified=npcDefinitions(bytes)
 if(verified.size!==seen.size||entries.some(([id,model,name])=>verified.get(id)?.map!==mapId||verified.get(id)?.model!==model||verified.get(id)?.name!==name))
  throw Error('No se pudo reabrir la tabla de NPC de prueba.')
 return bytes
}
export function appendTempleMap(original,{id,code,file,music,width,height,name}){
 let p=4,template=null
 const count=original.readUInt32LE(0)
 if(count<1||count>10000)throw Error('MapList incompatible.')
 const skip=(n)=>{if(p+n>original.length)throw Error('MapList truncado.');p+=n}
 const field=wide=>{const n=original.readUInt32LE(p);if(n>4096)throw Error('Campo MapList inválido.');skip(4+n*(wide?2:1))}
 for(let i=0;i<count;i++){
  const current=original.readUInt32LE(p);skip(4)
  if(current===id)throw Error('El mapa de destino ya existe.')
  field(false);field(false);field(false);skip(8);field(true);field(true)
  if(current===3)template=Buffer.from(original.subarray(p,p+20))
  skip(20)
 }
 if(!template||p!==original.length)throw Error('No se reconoció la plantilla Base DATS.')
 const word=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
 const s=(text,wide=false)=>{const b=Buffer.from(text,wide?'utf16le':'ascii');return Buffer.concat([word(wide?text.length:b.length),b])}
 template.writeUInt32LE(3,0) // Return to Base DATS when resurrection rules allow it.
 return Buffer.concat([word(count+1),original.subarray(4),word(id),s(code),s(file),s(music),word(width),word(height),s(name,true),s(name,true),template])
}
export function mergeTemplePortals(original,additions){
 const pending=new Map(),ids=new Set()
 for(const row of additions){
  const id=row[0],source=row[2],key=source+':'+id
  if(row.length!==15||ids.has(key))throw Error('Portal de prueba inválido o repetido.')
  ids.add(key)
  if(!pending.has(source))pending.set(source,[])
  pending.get(source).push(row)
 }
 const word=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
 const groups=original.readUInt32LE(0),parts=[]
 let p=4
 if(groups>10000)throw Error('MapPortal incompatible.')
 for(let i=0;i<groups;i++){
  const n=original.readUInt32LE(p),start=p+4,end=start+n*60
  if(n>10000||end>original.length)throw Error('MapPortal truncado.')
  for(let k=start;k<end;k+=60){
   const m=original.readUInt32LE(k+8)
   if(ids.has(m+':'+original.readUInt32LE(k)))throw Error('Ya existe ese portal en el mapa de origen.')
  }
  p=end
 }
 if(p!==original.length)throw Error('Sobran datos en MapPortal.')
 // Groups in this file have no map ID of their own. The client calls
 // AddPortal for each record and takes its source ID from that record.
 // Append the two new groups: every original group and row stays byte-for-byte.
 for(const a of pending.values())parts.push(word(a.length),portalBytes(a,false))
 return Buffer.concat([word(groups+pending.size),original.subarray(4),...parts])
}
