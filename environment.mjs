import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const app=path.dirname(fileURLToPath(import.meta.url))
const demo=process.argv.includes('--demo')
const config=path.join(app,'laboratorio.txt')
const portable=fs.existsSync(path.join(app,'runtime','node.exe'))
const clientConfig=path.join(app,'cliente.txt')
const explicitClient=!demo&&Boolean(process.env.BRIDGE_CLIENT||fs.existsSync(clientConfig))
let selected=process.env.BRIDGE_ROOT
let invalid=false
if(!demo&&!selected&&fs.existsSync(config)){
 try{
  selected=fs.readFileSync(config,'utf8').trim()
  if(!path.isAbsolute(selected)||selected.includes('\0'))throw Error()
 }catch{invalid=true;selected=undefined}
}
export const root=path.resolve(selected||path.dirname(app))
export const enabled=!demo&&(explicitClient||(!invalid&&(!portable||Boolean(selected))))
export const tables=path.join(root,'Investigacion-DMO-v487')
const absolute=value=>path.isAbsolute(value)&&!value.includes('\0')&&!/[\r\n]/.test(value)
const file=p=>Boolean(p&&fs.statSync(p,{throwIfNoEntry:false})?.isFile())
export function findClientPacks(client){
 if(!absolute(client))throw Error('La ruta del cliente tiene que ser absoluta.')
 for(const data of [path.join(client,'Data'),client]){
  let entries
  try{entries=fs.readdirSync(data)}catch(e){if(['ENOENT','ENOTDIR'].includes(e.code))continue;throw e}
  const pair=n=>{
   const match=extension=>{
    const names=entries.filter(name=>name.toLowerCase()===('pack'+n+'.'+extension))
    return names.length===1?path.join(data,names[0]):null
   }
   const index=match('hf'),pack=match('pf')
   return file(index)&&file(pack)?{index,pack}:null
  }
  const one=pair('01')
  if(one)return {one,three:pair('03')}
 }
 throw Error('No se encontró un par Pack01.hf y Pack01.pf en la carpeta del cliente.')
}
let packs,clientError
if(enabled)try{
 const client=process.env.BRIDGE_CLIENT||(file(clientConfig)?fs.readFileSync(clientConfig,'utf8').replace(/^\uFEFF/,'').trim():null)
 packs=findClientPacks(client??path.join(root,'client'))
}catch(e){clientError=e.message}
export const indexFile=packs?.one.index
export const packFile=packs?.one.pack
export const pack03=packs?.three
export const blender=process.env.BRIDGE_BLENDER||'C:/Program Files/Blender Foundation/Blender 3.6/blender.exe'
export const sdk=path.join(root,'client-v487-source','Gamebryo2.3')
const names=['pack01-instancias','pack01-terrenos']
export function diagnostics(db,scan){
 const checks=[]
 function add(label,ok,hint){checks.push({label,ok:Boolean(ok),hint})}
 if(!enabled)return {mode:'demo',count:0,checks,invalid}
 const missing=names.filter(n=>!file(path.join(tables,n+'.tsv')))
 add('Pack01',packs?.one,clientError||'Paquete original, en modo solo lectura.')
 add('Pack03',pack03,'Opcional para el visor; necesario para leer la apariencia original de los NPC.')
 add('Catálogo avanzado de objetos',!missing.length,'Opcional. Requiere índices adicionales compatibles con este cliente.')
 add('Catálogo',db?.list.length,'Comprobá que el índice sea v16 y las tablas correspondan al paquete.')
 const models=db?.modelIndex
 add('Modelos y animaciones',models?.native||models?.legacy,models?.issue==='missing'?'El cliente seleccionado no incluye la tabla de modelos. El editor y los mapas siguen disponibles.':models?.issue==='incompatible'?'No se pudo leer la tabla de modelos de ese cliente. El editor y los mapas siguen disponibles.':models?.source?models.native+' modelos directos; '+models.legacy+' desde índices de compatibilidad. Tabla detectada automáticamente en '+models.source+'.':'No se pudo abrir el catálogo del cliente seleccionado.')
 for(const [name,label] of [['reader','Vista 3D'],['truck','Objetos estáticos'],['kf','Acciones KF'],['kfm','Transiciones KFM']])
  add(label,file(path.join(app,'native',name+'.exe')),'Compilá las herramientas locales para generar '+name+'.exe.')
 add('Blender',file(blender),'Instalá Blender 3.6 o definí BRIDGE_BLENDER.')
 add('Índice de edición',scan,'Opcional. Ejecutá Indexar objetos.cmd para habilitar los filtros de candidatos.')
 return {mode:db?.list.length?'catalog':'incomplete',count:db?.list.length||0,checks}
}
