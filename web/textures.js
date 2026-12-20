import * as T from 'three'
import {TGALoader} from 'three/addons/loaders/TGALoader.js'

function valid(w,h){
 if(!w||!h||w>4096||h>4096)throw Error('Dimensiones de textura no admitidas')
}
function rgb565(c){
 return [Math.round((c>>11)*255/31),Math.round(((c>>5)&63)*255/63),Math.round((c&31)*255/31),255]
}
// Decodificación por CPU para equipos sin la extensión S3TC de WebGL.
export function blocks(bytes,w,h,fmt){
 valid(w,h)
 const size=fmt===4?8:16
 if(bytes.byteLength<Math.ceil(w/4)*Math.ceil(h/4)*size)throw Error('DXT incompleto')
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 const out=new Uint8Array(w*h*4)
 let p=0
 for(let y=0;y<h;y+=4)for(let x=0;x<w;x+=4,p+=size){
  const q=p+size-8,a=v.getUint16(q,true),b=v.getUint16(q+2,true)
  const c=[rgb565(a),rgb565(b),[0,0,0,255],[0,0,0,255]],short=fmt===4&&a<=b
  if(short)c[3][3]=0
  for(let k=0;k<3;k++){
   const l=c[0][k],r=c[1][k]
   c[2][k]=short?(l+r)>>1:Math.floor((2*l+r)/3)
   if(!short)c[3][k]=Math.floor((l+2*r)/3)
  }
  const bits=v.getUint32(q+4,true),alpha=[bytes[p],bytes[p+1]]
  if(fmt===6){
   const n=alpha[0]>alpha[1]?7:5
   for(let i=1;i<n;i++)alpha.push(Math.floor(((n-i)*alpha[0]+i*alpha[1])/n))
   if(n===5)alpha.push(0,255)
  }
  for(let j=0;j<16;j++){
   const xx=x+(j&3),yy=y+(j>>2)
   if(xx>=w||yy>=h)continue
   const t=(yy*w+xx)*4
   out.set(c[(bits>>>(2*j))&3],t)
   if(fmt===5)out[t+3]=((bytes[p+(j>>1)]>>((j&1)*4))&15)*17
   if(fmt===6)out[t+3]=alpha[(v.getUint16(p+2+((j*3)>>3),true)>>((j*3)&7))&7]
  }
 }
 return out
}
function raw(bytes,w,h,bits,masks){
 const step=bits/8
 if(![2,3,4].includes(step)||bytes.length<w*h*step||!masks[0])throw Error('Formato RGB no admitido')
 const out=new Uint8Array(w*h*4),shifts=masks.map(m=>31-Math.clz32(m&-m))
 for(let i=0;i<w*h;i++){
  let pixel=0
  for(let k=0;k<step;k++)pixel|=bytes[i*step+k]<<(8*k)
  for(let k=0;k<4;k++){
   const m=masks[k],shift=shifts[k]
   out[4*i+k]=m?Math.round(((pixel&m)>>>shift)*255/(m>>>shift)):255
  }
 }
 return out
}
export function decode({bytes,fmt,w,h,bits,masks},budget){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 const external=fmt>=100
 if(fmt===100){
  w=v.getUint32(16,true);h=v.getUint32(12,true)
  const code=String.fromCharCode(...bytes.subarray(84,88))
  fmt=({DXT1:4,DXT3:5,DXT5:6})[code]??(v.getUint32(80,true)&64?1:-1)
  bits=v.getUint32(88,true);masks=[92,96,100,104].map(i=>v.getUint32(i,true))
  bytes=bytes.subarray(128)
 }else if(fmt===101){w=v.getUint16(12,true);h=v.getUint16(14,true)}
 valid(w,h)
 if(w*h>budget.pixels)throw Error('Límite de memoria de texturas')
 let data
 if(fmt===101){
  if(![2,10].includes(bytes[2])||![24,32].includes(bytes[16]))throw Error('TGA no admitido')
  data=new TGALoader().parse(bytes.slice().buffer).data
 }else if([4,5,6].includes(fmt))data=blocks(bytes,w,h,fmt)
 else if(fmt===0||fmt===1)data=raw(bytes,w,h,bits,masks)
 else throw Error('Formato de textura no admitido')
 budget.pixels-=w*h
 const map=new T.DataTexture(data,w,h)
 map.userData.source=external?'Pack01':'NIF'
 map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true
 map.needsUpdate=true
 return map
}
