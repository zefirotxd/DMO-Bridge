import fs from 'node:fs'
import {packFile} from './environment.mjs'
import path from 'node:path'

// Adjunta únicamente imágenes citadas por las superficies del NIF cargado.
export function attachMaps(buf,item,file,collect){
 let p=20,start=0,budget=32*1024*1024
 const parts=[],seen=new Map()
 const read=()=>{p+=4;return buf.readUInt32LE(p-4)}
 const label=()=>{const n=read();p+=n;return buf.toString('latin1',p-n,p).replaceAll('\0','')}
 const dir=path.win32.dirname(item.nif)
 let fd
 try{
  for(let i=0;i<buf.readUInt32LE(4);i++){
   label()
   const n=read(),m=read();p+=4*m
   const name=path.win32.basename(label())
   p+=8
   if(read())p+=8*n
   const at=p,fmt=read()
   if(fmt!==0xffffffff){p+=28;const size=read();p+=Math.ceil(size/4)*4;continue}
   if(collect&&name)collect(name)
   if(!/^[\x20-\x7e]+\.(dds|tga)$/i.test(name))continue
   const entry=file(path.win32.join(dir,name))
   if(!entry)continue
   const [offset,size]=entry
   if(seen.has(offset)){
    const ref=Buffer.alloc(8);ref.writeUInt32LE(102);ref.writeUInt32LE(seen.get(offset),4)
    parts.push(buf.subarray(start,at),ref);start=p;continue
   }
   if(size<18||size>budget||size>16777216)continue
   const bytes=Buffer.alloc(8+Math.ceil(size/4)*4)
   fd??=fs.openSync(packFile,'r')
   if(fs.readSync(fd,bytes,8,size,offset)!==size)continue
   const dds=/\.dds$/i.test(name)
   if(dds&&(size<128||bytes.toString('ascii',8,12)!=='DDS '))continue
   bytes.writeUInt32LE(dds?100:101);bytes.writeUInt32LE(size,4)
   parts.push(buf.subarray(start,at),bytes);start=p;budget-=size;seen.set(offset,i)
  }
  return parts.length?Buffer.concat([...parts,buf.subarray(start)]):buf
 }finally{if(fd!==undefined)fs.closeSync(fd)}
}
