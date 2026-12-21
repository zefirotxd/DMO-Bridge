import fs from 'node:fs'

// v487 RGB NiPixelData, one mip level per terrain leaf.
export function baseTiles(bytes,side){
 const count=side*side
 const fail=()=>{throw Error('Formato de color base CST incompatible.')}
 if(!Number.isInteger(side)||side<1||side>128||bytes.length<85+10*count||
  bytes.toString('ascii',0,38)!=='Gamebryo File Format, Version 20.3.0.9'||
  bytes.readUInt32LE(48)!==count||bytes.readUInt16LE(52)!==1||
  bytes.toString('ascii',58,69)!=='NiPixelData')fail()
 let p=81+6*count
 const tiles=[]
 for(let i=0;i<count;i++){
  const len=bytes.readUInt32LE(69+count*2+4*i)
  if(len<91||p+len>bytes.length||bytes.readUInt16LE(69+2*i)!==0)fail()
  const size=bytes.readUInt32LE(p+71)
  if(size<1||size>4096||size!==bytes.readUInt32LE(p+75)||len!==91+size*size*3||
    bytes.readUInt32LE(p+63)!==1||bytes.readUInt32LE(p+67)!==3||
    bytes.readUInt32LE(p+83)!==size*size*3||bytes.readUInt32LE(p+87)!==1)fail()
  tiles.push({size,rgb:bytes.subarray(p+91,p+len)})
  p+=len
 }
 if(p+4+count*4!==bytes.length||bytes.readUInt32LE(p)!==count)fail()
 const order=tiles.map((_,i)=>tiles[bytes.readUInt32LE(p+4+i*4)])
 if(new Set(order).size!==count||order.includes(undefined))fail()
 return order
}

export function sampleBase(bytes,{side,ppg,stride,map}){
 const tiles=baseTiles(bytes,side),colors=[]
 const tileW=map.width*stride/side,tileH=map.height*stride/side
 if(!ppg||!Number.isInteger(tileW)||!Number.isInteger(tileH))throw Error('Dimensiones CST inválidas.')
 for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
  const u=(x+.5)*stride,v=(y+.5)*stride
  const {size,rgb}=tiles[Math.floor(v/tileH)*side+Math.floor(u/tileW)]
  const px=Math.floor((u%tileW+1)*ppg),py=size-1-Math.floor((v%tileH+1)*ppg)
  if(px>=size||py<0)throw Error('Muestreo fuera del CST.')
  colors.push(rgb.readUIntBE(3*(py*size+px),3))
 }
 return colors
}

export function writeBase(file,map){
 const data=fs.readFileSync(file),tiles=baseTiles(data,2)
 const width=map.width/2,height=map.height/2
 for(const [index,{size,rgb}] of tiles.entries()){
  if(size<Math.max(width,height)+2)throw Error('La capa base es demasiado pequeña.')
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   const x=Math.max(0,Math.min(map.width-1,index%2*width+i-1))
   const y=Math.max(0,Math.min(map.height-1,Math.floor(index/2)*height+size-2-j))
   rgb.writeUIntBE(map.colors[y*map.width+x],3*(j*size+i),3)
  }
 }
 const check=sampleBase(data,{side:2,ppg:1,stride:1,map})
 if(check.some((v,i)=>v!==map.colors[i]))throw Error('No se pudo verificar el color base.')
 fs.writeFileSync(file,data)
}
