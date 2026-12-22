import fs from 'node:fs'

// v487 RGB NiPixelData, one mip level per terrain leaf.
export function baseTiles(bytes,side,channels=3){
 const count=side*side
 const fail=()=>{throw Error('Formato de color base CST incompatible.')}
 if(!Number.isInteger(side)||side<1||side>128||bytes.length<85+10*count||
  bytes.toString('ascii',0,38)!=='Gamebryo File Format, Version 20.3.0.9'||
  ![3,4].includes(channels)||bytes.readUInt32LE(48)!==count||bytes.readUInt16LE(52)!==1||
  bytes.toString('ascii',58,69)!=='NiPixelData')fail()
 let p=81+6*count
 const tiles=[]
 for(let i=0;i<count;i++){
  const len=bytes.readUInt32LE(69+count*2+4*i)
  if(len<91||p+len>bytes.length||bytes.readUInt16LE(69+2*i)!==0)fail()
  const size=bytes.readUInt32LE(p+71)
  if(size<1||size>4096||size!==bytes.readUInt32LE(p+75)||len!==91+size*size*channels||
    bytes.readUInt32LE(p+63)!==1||bytes.readUInt32LE(p+67)!==channels||
    bytes.readUInt32LE(p+83)!==size*size*channels||bytes.readUInt32LE(p+87)!==1)fail()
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

// Read the original base pixels for the viewer, independently of the editable color grid.
export function previewBase(bytes,{side,ppg,stride,map},limit=1024){
 const tiles=baseTiles(bytes,side)
 const rawW=map.width*stride,rawH=map.height*stride
 const tileW=rawW/side,tileH=rawH/side
 if(!ppg||!Number.isInteger(tileW)||!Number.isInteger(tileH))throw Error('Dimensiones CST incompatibles.')
 const down=Math.min(1,limit/(Math.max(rawW,rawH)*ppg))
 const width=Math.max(1,Math.floor(rawW*ppg*down)),height=Math.max(1,Math.floor(rawH*ppg*down))
 const pixels=Buffer.alloc(width*height*3)
 for(let y=0;y<height;y++){
  const v=(height-y-.5)*rawH/height,ty=Math.floor(v/tileH)
  for(let x=0;x<width;x++){
   const u=(x+.5)*rawW/width,tx=Math.floor(u/tileW)
   const {size,rgb}=tiles[ty*side+tx]
   const px=Math.floor((u-tx*tileW+1)*ppg),py=size-1-Math.floor((v-ty*tileH+1)*ppg)
   if(px>=size||py<0)throw Error('Vista previa fuera del CST.')
   const dst=3*(y*width+x),src=3*(py*size+px)
   pixels[dst]=rgb[src];pixels[dst+1]=rgb[src+1];pixels[dst+2]=rgb[src+2]
  }
 }
 return {width,height,rgb:pixels.toString('base64')}
}

// Rebuild the v487 high-detail floor, using the same inputs as the native base-map baker.
export function terrainMaterial({map,side,layers},alpha,shadow){
 if(!layers||!side||side>16||layers.leafInfo.length!==side*side)return null
 const {grid,repeat,alphaPPG,shadowPPG}=layers
 if(![grid,repeat].every(n=>Number.isFinite(n)&&n>0)||repeat>100||
    ![alphaPPG,shadowPPG].every(n=>Number.isInteger(n)&&n>0&&n<=32))return null
 const a=baseTiles(alpha,side,4),s=baseTiles(shadow,side,3)
 if(alpha.length+shadow.length>8*1024*1024)return null
 const width=map.width*map.step,height=map.height*map.step,tileWidth=width/side,tileHeight=height/side
 const files=[],leaves=Array(side*side)
 for(const leaf of layers.leafInfo){
  const x=leaf.x/tileWidth,y=leaf.y/tileHeight,idx=y*side+x
  if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=side||y>=side||leaves[idx]||!leaf.layers[0])return null
  const slots=leaf.layers.map(path=>{
   if(!path)return -1
   if(!/^(?:\.\\)?Data\\[a-z0-9_ .()\\-]+\.(dds|tga)$/i.test(path)||path.split('\\').includes('..'))throw Error('Textura de terreno no reconocida.')
   let n=files.findIndex(p=>p.toLowerCase()===path.toLowerCase())
   if(n<0){n=files.length;files.push(path)}
   return n
  })
  leaves[idx]={slots,alpha:{size:a[idx].size,bytes:a[idx].rgb.toString('base64')},shadow:{size:s[idx].size,bytes:s[idx].rgb.toString('base64')}}
 }
 if(files.length>48||leaves.some(t=>!t))return null
 return {side,width,height,grid,repeat,alphaPPG,shadowPPG,leaves,files}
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
