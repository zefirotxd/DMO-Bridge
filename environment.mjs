import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const app=path.dirname(fileURLToPath(import.meta.url))
const demo=process.argv.includes('--demo')
const config=path.join(app,'laboratorio.txt')
const portable=fs.existsSync(path.join(app,'runtime','node.exe'))
let selected=process.env.BRIDGE_ROOT
let invalid=false
if(!demo&&!selected&&fs.existsSync(config)){
 try{
  selected=fs.readFileSync(config,'utf8').trim()
  if(!path.isAbsolute(selected)||selected.includes('\0'))throw Error()
 }catch{invalid=true;selected=undefined}
}
export const root=path.resolve(selected||path.dirname(app))
export const enabled=!demo&&!invalid&&(!portable||Boolean(selected))
export const tables=path.join(root,'Investigacion-DMO-v487')
export const indexFile=path.join(root,'client','Data','pack01.hf')
export const packFile=path.join(root,'client','Data','pack01.pf')
export const blender=process.env.BRIDGE_BLENDER||'C:/Program Files/Blender Foundation/Blender 3.6/blender.exe'
export const sdk=path.join(root,'client-v487-source','Gamebryo2.3')
const file=p=>fs.statSync(p,{throwIfNoEntry:false})?.isFile()===true
const names=['digimon','fichas-tamer','pack01-modelos','pack01-acciones','pack01-instancias']
export function diagnostics(db,scan){
 const checks=[]
 function add(label,ok,hint){checks.push({label,ok:Boolean(ok),hint})}
 if(!enabled)return {mode:'demo',count:0,checks,invalid}
 const missing=names.filter(n=>!file(path.join(tables,n+'.tsv')))
 add('Pack01',file(indexFile)&&file(packFile),'Revisá client/Data y el par HF y PF de v487.')
 add('Tablas v487',!missing.length,'Faltan '+missing.join(', ')+'.tsv en Investigacion-DMO-v487.')
 add('Catálogo',db?.list.length,'Comprobá que el índice sea v16 y las tablas correspondan al paquete.')
 for(const [name,label] of [['reader','Vista 3D'],['truck','Objetos estáticos'],['kf','Acciones KF'],['kfm','Transiciones KFM']])
  add(label,file(path.join(app,'native',name+'.exe')),'Compilá las herramientas locales para generar '+name+'.exe.')
 add('Blender',file(blender),'Instalá Blender 3.6 o definí BRIDGE_BLENDER.')
 add('Índice de edición',scan,'Opcional. Ejecutá Indexar objetos.cmd para habilitar los filtros de candidatos.')
 return {mode:db?.list.length?'catalog':'incomplete',count:db?.list.length||0,checks}
}
