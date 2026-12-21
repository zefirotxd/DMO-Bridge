import fs from 'node:fs'
import path from 'node:path'
import {location,readMap,integer} from './web/map-model.js'

// A single terrain file may be registered under several map IDs in v487.
export function importTables(result,source,npcRows,portalRows){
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
  Object.assign(create('npc',pos),{ref,yaw:(angle*180/Math.PI)%360})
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
