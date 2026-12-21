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
 const blocks=new Map(),layers=[]
 for(let i=0;i<count;i++){
  const length=bytes.readUInt32LE(sizes+4*i),at=take(length)
  const type=types[bytes.readUInt16LE(indexes+2*i)]
  if(!type)fail()
  if(type!=='NiBinaryExtraData')continue
  if(length<8)fail()
  const key=strings[bytes.readUInt32LE(at)]
  if(includeObjects&&/^_5(?:_\d+)+_object$/.test(key)){
   if(bytes.readUInt32LE(at+4)!==length-8)fail()
   layers.push(bytes.subarray(at+8,at+length))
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
   const isPortal=!!(record.readUInt32LE(340)&0x400)
   const start=record.length-32
   const portal=isPortal&&start>=368?[record.readUInt32LE(start),record.readUInt32LE(start+4),...Array.from({length:6},(_,i)=>record.readFloatLE(start+8+4*i))]:null
   const whole=(n,max=2147483647)=>Number.isFinite(n)&&n>=0&&n<=max?Math.round(n):0
   const link=isPortal?{kind:'portal',ref:whole(portal?.[1]),srcRadius:whole(portal?.[4],1000000)||500,
    destX:whole(portal?.[5]),destY:whole(portal?.[6]),destRadius:whole(portal?.[7],1000000)||500}:{kind:'prop',ref:0,destX:0,destY:0}
   placements.push({nif,objectId:id,portal,values:[...rotation,X,Y,Z,scale],groups:record.readUInt32LE(348)})
   map.items.push({...link,id:map.items.length+1,x,y,w:1,h:1,solid:false,nif,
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
 Object.defineProperty(result,'placements',{value:placements})
 return result
}
