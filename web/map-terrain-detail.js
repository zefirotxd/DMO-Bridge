import {decode} from './textures.js'
const fract=n=>n-Math.floor(n)
function bytes(value){
 const s=atob(value),out=new Uint8Array(s.length)
 for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i)
 return out
}
function mask(input,channels){
 if(!Number.isInteger(input.size)||input.size<1||input.size>1024)throw Error('Máscara inválida')
 const data=bytes(input.bytes)
 if(data.length!==input.size*input.size*channels)throw Error('Máscara incompleta')
 return {size:input.size,data,channels}
}
function filter(tile,u,v,c){
 const x=Math.max(0,Math.min(tile.size-1,u)),y=Math.max(0,Math.min(tile.size-1,v))
 const i=Math.floor(x),j=Math.floor(y),q=x-i,r=y-j,s=tile.size,t=tile.channels,d=tile.data
 const ix=Math.min(i+1,s-1),jy=Math.min(j+1,s-1)
 return (1-r)*((1-q)*d[(j*s+i)*t+c]+q*d[(j*s+ix)*t+c])+
        r*((1-q)*d[(jy*s+i)*t+c]+q*d[(jy*s+ix)*t+c])
}
export async function composeTerrain(meta,id){
 const {side,width,height,grid,repeat,alphaPPG,shadowPPG,leaves,files}=meta
 if(!id||!files.length||files.length>48||leaves.length!==side*side)throw Error('Faltan capas de detalle')
 const textures=[],budget={pixels:16*1024*1024}
 try{
  for(let i=0;i<files.length;i++){
   const query=new URLSearchParams({terrain:id,slot:String(i)})
   const r=await fetch('/terrain-detail-texture?'+query)
   if(!r.ok)throw Error('Falta '+files[i])
   textures.push(decode({fmt:/[.]dds$/i.test(files[i])?100:101,bytes:new Uint8Array(await r.arrayBuffer())},budget))
  }
  const tiles=leaves.map(l=>({a:mask(l.alpha,4),s:mask(l.shadow,3),maps:l.slots.map(i=>textures[i]?.image||null)}))
  const tw=width/side,th=height/side
  const canvas=document.createElement('canvas'),s=1024/Math.max(width,height)
  canvas.width=Math.max(1,Math.round(width*s));canvas.height=Math.max(1,Math.round(height*s))
  const ctx=canvas.getContext('2d'),out=ctx.createImageData(canvas.width,canvas.height)
  const weights=new Float32Array(5)
  for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
   const wx=(x+.5)*width/canvas.width,wy=(canvas.height-y-.5)*height/canvas.height
   const tx=Math.floor(wx/tw),ty=Math.floor(wy/th),tile=tiles[ty*side+tx]
   const u=(wx-tx*tw)/grid,v=(wy-ty*th)/grid
   const au=(u+1)*alphaPPG-.5,av=tile.a.size-.5-(v+1)*alphaPPG
   const su=(u+1)*shadowPPG-.5,sv=tile.s.size-.5-(v+1)*shadowPPG
   const tu=fract(u*repeat),tv=fract(-v*repeat)
   let rest=1
   for(let j=4;j>=1;j--){
    weights[j]=tile.maps[j]?rest*filter(tile.a,au,av,j-1)/255:0
    rest-=weights[j]
   }
   weights[0]=rest
   const p=4*(y*canvas.width+x)
   for(let c=0;c<3;c++){
    let color=0
    for(let j=0;j<5;j++){
     const t=tile.maps[j]
     if(!t||!weights[j])continue
     color+=t.data[(Math.floor(tv*t.height)*t.width+Math.floor(tu*t.width))*4+c]*weights[j]
    }
    out.data[p+c]=Math.min(255,color*filter(tile.s,su,sv,c)*2/255)
   }
   out.data[p+3]=255
  }
  ctx.putImageData(out,0,0)
  return canvas
 }finally{for(const texture of textures)texture.dispose()}
}


export async function readPaintTile(file){
 const response=await fetch('/terrain-material?'+new URLSearchParams({file}))
 if(!response.ok)throw Error('Falta la textura original: '+file)
 const bytes=new Uint8Array(await response.arrayBuffer())
 const texture=decode({fmt:/\.dds$/i.test(file)?100:101,bytes},{pixels:16*1024*1024})
 try{
  const {width,height,data}=texture.image
  const image=document.createElement('canvas');image.width=width;image.height=height
  image.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data),width,height),0,0)
  if(Math.max(width,height)<=256)return image
  const tile=document.createElement('canvas'),scale=256/Math.max(width,height)
  tile.width=Math.max(1,Math.round(width*scale));tile.height=Math.max(1,Math.round(height*scale))
  tile.getContext('2d').drawImage(image,0,0,tile.width,tile.height)
  return tile
 }finally{texture.dispose()}
}


const iconSheets=new Map()
export async function previewInventoryIcon(icon,canvas){
 const sheet=Math.floor(icon/1000),index=icon%1000
 if(!Number.isSafeInteger(icon)||icon<=0||!([1,2,3,4,5,6,7,8,9,10,47,48,49].includes(sheet)))throw Error('Ícono sin hoja compatible.')
 if(!iconSheets.has(sheet)){
  iconSheets.set(sheet,(async()=>{
   const r=await fetch('/map-item-sheet?'+new URLSearchParams({sheet:String(sheet)}))
   if(!r.ok)throw Error('Falta el ícono original.')
   const t=decode({fmt:100,bytes:new Uint8Array(await r.arrayBuffer())},{pixels:1024*1024})
   try{
    const {width,height,data}=t.image,img=document.createElement('canvas')
    img.width=width;img.height=height
    img.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data),width,height),0,0)
    return img
   }finally{t.dispose()}
  })().catch(e=>{iconSheets.delete(sheet);throw e}))
 }
 const atlas=await iconSheets.get(sheet),cols=atlas.width/32
 const x=index%cols*32,y=Math.floor(index/cols)*32
 if(!Number.isInteger(cols)||index<0||y+32>atlas.height)throw Error('El ícono cae fuera de su hoja original.')
 const g=canvas.getContext('2d')
 g.imageSmoothingEnabled=false;g.clearRect(0,0,canvas.width,canvas.height)
 g.drawImage(atlas,x,y,32,32,0,0,canvas.width,canvas.height)
}
