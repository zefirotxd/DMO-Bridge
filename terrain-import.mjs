import {emptyMap,readMap,surface} from './web/map-model.js'

// Only read the terrain metadata. Never load models or follow paths from a NIF.
export function importTerrain(bytes,name,includeObjects=false){
 const fail=()=>{throw Error('NIF de terreno incompatible o incompleto. Se requiere Gamebryo 20.3.0.9 de v487.')}
 let pos=0
 function take(n){
  if(n<0||pos+n>bytes.length)fail()
  const start=pos;pos+=n
  return start
 }
 const u32=()=>bytes.readUInt32LE(take(4))
 const u16=()=>bytes.readUInt16LE(take(2))
 function label(){
  const n=u32()
  if(n>65536)fail()
  return bytes.toString('latin1',take(n),pos)
 }
 const header='Gamebryo File Format, Version 20.3.0.9\n'
 if(bytes.toString('ascii',0,header.length)!==header)fail()
 pos=header.length
 if(u32()!==0x14030009||bytes[take(1)]!==1||u32()!==0)fail()
 const count=u32(),typeCount=u16()
 if(count>200000||typeCount>1024)fail()
 const types=Array.from({length:typeCount},label)
 const indexes=take(count*2),sizes=take(count*4)
 const names=u32()
 if(names>200000)fail()
 u32()
 const strings=Array.from({length:names},label)
 take(u32()*4)
 const blocks=new Map(),layers=[],leafInfo=[],objectBlocks=new Map()
 for(let i=0;i<count;i++){
  const length=bytes.readUInt32LE(sizes+4*i),at=take(length)
  const type=types[bytes.readUInt16LE(indexes+2*i)]
  if(!type)fail()
  if(type!=='NiBinaryExtraData')continue
  if(length<8)fail()
  const key=strings[bytes.readUInt32LE(at)]
  if(includeObjects&&/^_5(?:_\d+)+_(?:object|data)$/.test(key)){
   if(objectBlocks.has(key))objectBlocks.set(key,null)
   else if(bytes.readUInt32LE(at+4)===length-8)objectBlocks.set(key,{at,length,sizeAt:sizes+4*i})
  }
  if(includeObjects&&/^_5(?:_\d+)+_object$/.test(key)){
   if(bytes.readUInt32LE(at+4)!==length-8)fail()
   layers.push(bytes.subarray(at+8,at+length))
  }
  if(/^_5(?:_\d+)+_data$/.test(key)&&length>=1344&&bytes.readUInt32LE(at+4)===length-8){
   const off=at+8,verts=bytes.readUInt32LE(off+8)
   if(length===8+1336+4*verts){
    const layers=Array.from({length:5},(_,j)=>bytes.toString('latin1',off+28+260*j,off+28+260*(j+1)).split('\0',1)[0])
    leafInfo.push({x:bytes.readFloatLE(off),y:bytes.readFloatLE(off+4),layers})
   }
  }
  if(key!=='RootInfo'&&key!=='FieldExtra'&&key!=='PathExtra')continue
  if(blocks.has(key)||bytes.readUInt32LE(at+4)!==length-8)fail()
  blocks.set(key,bytes.subarray(at+8,at+length))
 }
 const roots=u32()
 if(!roots||roots>count)fail()
 for(let i=0;i<roots;i++)if(u32()>=count)fail()
 const info=blocks.get('RootInfo'),field=blocks.get('FieldExtra')
 if(info?.length!==700||info.readUInt32LE(0)!==0x10013||!field)fail()
 const width=info.readUInt32LE(4)-1,height=info.readUInt32LE(12)-1,step=info.readUInt32LE(24)
 if(width<4||height<4||width>8192||height>8192||!step)fail()
 let stride=1
 while(stride<=1024&&(width/stride>128||height/stride>128||width%stride||height%stride))stride*=2
 if(stride>1024||step*stride>10000)throw Error('El terreno no cabe en la cuadrícula del editor.')
 const n=(width+1)*(height+1)
 if(field.length!==n*4)fail()
 const heights=[]
 for(let y=0;y<=height;y+=stride)for(let x=0;x<=width;x+=stride){
  heights.push(Math.round(field.readFloatLE(4*(y*(width+1)+x))))
 }
 const map=readMap({...emptyMap(),name:name.slice(0,80),width:width/stride,height:height/stride,step:step*stride,heights})
 const stats={outside:0,invalid:0,duplicates:0}
 const seen=new Set(),placements=[]
 for(const layer of layers){
  for(let p=0;p<layer.length;){
   if(layer.length-p<12){stats.invalid++;break}
   const type=layer.readUInt32LE(p),length=layer.readUInt32LE(p+4),id=layer.readUInt32LE(p+8)
   if(type===101){p+=12;continue}
   if(type!==100||length<368||length>layer.length-p){stats.invalid++;break}
   const record=layer.subarray(p,p+length)
   p+=length
   if(seen.has(id)){stats.duplicates++;continue}
   seen.add(id)
   const nif=record.toString('latin1',12,172).split('\0')[0]
   const rotation=Array.from({length:9},(_,i)=>record.readFloatLE(272+i*4))
   const [X,Y,Z,scale]=[308,312,316,320].map(offset=>record.readFloatLE(offset))
   if(![X,Y,Z,scale,...rotation].every(Number.isFinite)||!nif||scale<=0||scale>100||
      rotation.some(v=>Math.abs(v)>1.001)||Math.abs(Z)>900000){stats.invalid++;continue}
   const u=X/map.step,v=Y/map.step,x=Math.floor(u),y=Math.floor(v)
   if(x<0||y<0||x>=map.width||y>=map.height){stats.outside++;continue}
   if(map.items.length>=8192)throw Error('Más de 8192 objetos. Importá solo el relieve.')
   const flags=record.readUInt32LE(340),isPortal=!!(flags&0x400)
   const start=record.length-32
   const portal=isPortal&&start>=368?[record.readUInt32LE(start),record.readUInt32LE(start+4),...Array.from({length:6},(_,i)=>record.readFloatLE(start+8+4*i))]:null
   const whole=(n,max=2147483647)=>Number.isFinite(n)&&n>=0&&n<=max?Math.round(n):0
   const link=isPortal?{kind:'portal',ref:whole(portal?.[1]),srcRadius:whole(portal?.[4],1000000)||500,
    destX:whole(portal?.[5]),destY:whole(portal?.[6]),destRadius:whole(portal?.[7],1000000)||500}:{kind:'prop',ref:0,destX:0,destY:0}
   placements.push({nif,objectId:id,portal,values:[...rotation,X,Y,Z,scale],groups:record.readUInt32LE(348)})
   map.items.push({...link,...(!isPortal&&(flags&0x20800)?{basePick:true}:{}),...(!isPortal&&(flags&0x10000000)?{mapEffect:true}:{}),...(!isPortal&&(flags&0x140002)?{mapMotion:true}:{}),id:map.items.length+1,x,y,w:1,h:1,solid:false,nif,
    dx:u-x-.5,dy:v-y-.5,z:Math.round(Z-surface(map,u,v)),yaw:0,scale,rotation})
  }
 }
 const paths=blocks.get('PathExtra')
 if(includeObjects&&paths?.length>=28){
  const count=paths.readUInt32LE(0)
  let offset=28+9*count
  if(count>65536||offset>paths.length)fail()
  for(let i=0;i<count;i++){
   const sides=4+2*paths[28+i]
   if(sides>8||offset+8*sides>paths.length)fail()
   const center=28+count+i*8,cx=paths.readFloatLE(center),cy=paths.readFloatLE(center+4)
   const xs=new Set(),ys=new Set(),points=new Set()
   for(let j=0;j<sides;j++){
    const x=(cx+paths.readInt32LE(offset))/map.step,y=(cy+paths.readInt32LE(offset+4))/map.step
    offset+=8;xs.add(x);ys.add(y);points.add(x+','+y)
   }
   const x=Math.min(...xs),y=Math.min(...ys),right=Math.max(...xs),top=Math.max(...ys)
   if(sides!==4||xs.size!==2||ys.size!==2||points.size!==4||![x,y,right,top].every(Number.isInteger)||x<0||y<0||right>map.width||top>map.height){
    stats.skippedPaths=(stats.skippedPaths||0)+1
    continue
   }
   map.items.push({kind:'block',id:map.items.length+1,x,y,w:right-x,h:top-y,ref:0,destX:0,destY:0,solid:true,nif:''})
  }
 }
 const result={map:readMap(map),stride,stats,side:info.readUInt32LE(32),ppg:info.readUInt32LE(572)}
 Object.defineProperty(result,'objectBlocks',{value:objectBlocks})
 Object.defineProperty(result,'placements',{value:placements})
 Object.defineProperty(result,'layers',{value:{
  leafInfo,grid:step,repeat:info.readFloatLE(568),alphaPPG:info.readUInt32LE(576),shadowPPG:info.readUInt32LE(580)
 }})
 return result
}


// Write a copy of the NIF with a single plain decorative object appended to
// an existing leaf. Never rewrite the pack or regenerate terrain/navigation.
export function duplicateTerrainDecoration(bytes,name,options){
 return duplicateTerrainInstance(bytes,name,options)
}
export function duplicateTerrainPortal(bytes,name,options){
 const {portalId,destMap,destX,destY,srcRadius,destRadius}=options
 if(![portalId,destMap,destX,destY,srcRadius,destRadius].every(Number.isSafeInteger)||portalId<=0||portalId>0xffffffff||destMap<=0||destMap>0xffffffff||destX<0||destY<0||destX>1000000||destY>1000000||
    ![srcRadius,destRadius].every(x=>x>=100&&x<=2000))throw Error('Enlace de portal inválido.')
 return duplicateTerrainInstance(bytes,name,options,true)
}
function duplicateTerrainInstance(bytes,name,{objectId,x,y,z,portalId,destMap,destX,destY,srcRadius,destRadius},portal=false){
 if(![x,y,z].every(Number.isFinite)||!Number.isSafeInteger(objectId)||objectId<=0)throw Error('Objeto o coordenadas inválidos.')
 const before=importTerrain(bytes,name,true)
 const {side,map,objectBlocks}=before
 const boxes=[map.width*map.step/side,map.height*map.step/side]
 const reject=()=>{throw Error('Esta copia solo admite objetos decorativos simples dentro de un solo sector.') }
 if(!boxes.every(v=>v>0)||x<0||y<0||x>=map.width*map.step||y>=map.height*map.step||Math.abs(z)>900000)reject()
 let maxId=0,source=null
 const ids=new Set(),counts=new Map()
 for(const [key,block] of objectBlocks)if(block&&key.endsWith('_object')){
  let count=0,valid=true,template
  const found=[]
  for(let p=block.at+8;p<block.at+block.length;){
   if(p+12>block.at+block.length){valid=false;break}
   const type=bytes.readUInt32LE(p),len=bytes.readUInt32LE(p+4),id=bytes.readUInt32LE(p+8)
   if(p+len>block.at+block.length||(type===101?len!==12:type!==100||len<368)){valid=false;break}
   if(type===100){
    found.push(id)
    if(id===objectId)template=bytes.subarray(p,p+len)
   }
   maxId=Math.max(maxId,id);p+=len;count++
  }
  // Older sectors can contain unknown records. Preserve them verbatim and
  // never use them as templates or insertion targets.
  if(!valid)continue
  for(const id of found){if(ids.has(id))reject();ids.add(id)}
  if(template)source=template
  counts.set(key,count)
 }
 // Allow only flags that do not create portals, collision, scripts, or children.

 if(!source||source.length!==(portal?400:368)||source.readUInt32LE(348)||source.readUInt32LE(352)||maxId>=0x7ffffffe)reject()
 const flags=source.readUInt32LE(340)
 if(portal?!(flags&0x400)||Boolean(flags&~0x100047bb):Boolean(flags&~0x3bb))reject()
 const clone=Buffer.from(source)
 let id=maxId+1
 for(;;id++){
  if(id>=0x7fffffff)reject()
  clone.writeUInt32LE(id,8)
  // Also guard against references hidden in untouched, unsupported sectors.
  if(bytes.indexOf(clone.subarray(8,12))===-1)break
 }
 const shift=[x-source.readFloatLE(308),y-source.readFloatLE(312)]
 clone.writeUInt32LE(id,8)
 for(const [i,value] of [x,y,z].entries())clone.writeFloatLE(value,308+4*i)
 const bounds=[324,328,332,336].map((at,i)=>{
  const v=source.readFloatLE(at)+shift[i%2]
  if(!Number.isFinite(v))reject()
  clone.writeFloatLE(v,at)
  return v
 })
 if(bounds[0]>bounds[2]||bounds[1]>bounds[3])reject()
 let target=null
 for(const [key,meta] of objectBlocks)if(meta&&key.endsWith('_data')){
  const left=bytes.readFloatLE(meta.at+8),top=bytes.readFloatLE(meta.at+12)
  if(bounds[0]<left||bounds[1]<top||bounds[2]>=left+boxes[0]||bounds[3]>=top+boxes[1]||
     x<left||y<top||x>=left+boxes[0]||y>=top+boxes[1])continue
  const objKey=key.replace(/_data$/,'_object'),block=objectBlocks.get(objKey),count=counts.get(objKey)
  if(!block||count===undefined||bytes.readUInt32LE(meta.at+32)!==count||target)reject()
  target={block,meta,count}
 }
 if(!target)reject()
 if(portal){
  const at=clone.length-32
  clone.writeUInt32LE(portalId,at);clone.writeUInt32LE(destMap,at+4)
  for(const [i,v] of [x,y,srcRadius,destX,destY,destRadius].entries())clone.writeFloatLE(v,at+8+i*4)
 }
 const {block,meta,count}=target
 const base=Buffer.from(bytes),end=block.at+block.length
 base.writeUInt32LE(block.length+clone.length,block.sizeAt)
 base.writeUInt32LE(block.length-8+clone.length,block.at+4)
 base.writeUInt32LE(count+1,meta.at+32)
 const copy=Buffer.concat([base.subarray(0,end),clone,base.subarray(end)])
 const after=importTerrain(copy,name,true)
 const placed=after.placements.find(o=>o.objectId===id)
 if(after.placements.length!==before.placements.length+1||!placed||placed.values.slice(9,12).some((v,i)=>v!==Math.fround([x,y,z][i])))
  throw Error('No se pudo verificar la copia. El original quedó intacto.')
 if(portal&&!placed.portal?.every((v,i)=>v===[portalId,destMap,x,y,srcRadius,destX,destY,destRadius][i]))
  throw Error('El portal no se pudo volver a leer.')
 return {bytes:copy,objectId:id,nif:placed.nif,position:placed.values.slice(9,12),portal:placed.portal}
}
