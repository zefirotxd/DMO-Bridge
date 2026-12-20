import {catalog} from '../catalog.mjs'
import {probe} from '../workshop.mjs'
import fs from 'node:fs'
const db=catalog()
const queue=[...db.items.values()].filter(x=>x.group==='Objeto')
const results=[]
async function worker(){
 while(queue.length){
  const item=queue.shift()
  const info=await probe(db,item).catch(e=>({reason:e.message}))
  if(info.parts){info.meshes=info.parts.length;delete info.parts}
  results.push({id:item.id,nif:item.nif,instance:item.instance,...info})
  if(results.length%250===0)console.log(results.length)
 }
}
await Promise.all(Array.from({length:4},worker))
results.sort((a,b)=>a.nif.localeCompare(b.nif))
fs.writeFileSync('objetos.json',JSON.stringify(results,null,1))
console.log(Object.entries(Object.groupBy(results,x=>x.reason||'OK')).map(([k,v])=>[k,v.length]))
