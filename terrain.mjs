import {interactions,writeTables,checkAccess} from './terrain-tables.mjs'
import {stageProps,verifyProps} from './terrain-objects.mjs'
import {writeBase} from './terrain-color.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {readMap,resurrectionTSV,location} from './web/map-model.js'

const run=promisify(execFile)
const tools=()=>path.resolve('dist/maptool-sln')
const files=['.nif','.xml','.emr','_AM.cst','_BM.cst','_EM.cst','_SM.cst','_SMorg.cst']
export function available(){
 return process.platform==='win32'&&['BridgeTerrain.exe','ground.exe','PathEngine.dll','ToolData','Data/Shaders'].every(f=>fs.existsSync(path.join(tools(),f)))
}
export function validateTerrain(data,radius,refs){
 const m=readMap(data)
 if(m.heights){
  for(let i=0;i<m.heights.length;i++){
   const z=m.heights[i]
   if((i%(m.width+1)&&Math.abs(z-m.heights[i-1])>m.step)||(i>m.width&&Math.abs(z-m.heights[i-m.width-1])>m.step))throw Error('Hay pendientes mayores a 45°. Suavizá el relieve antes de exportar.')
  }
 }
 const row=resurrectionTSV(m,radius,null,refs)
 if(m.items.some(o=>o.kind==='npc')&&refs?.npcs&&!refs.npcs.size)throw Error('Faltan las ubicaciones de referencia para verificar los NPC.')
 const tables=interactions(m)
 const w=m.step*m.width,h=m.step*m.height
 if((w/100+1)*(h/100+1)>4000000)throw Error('La cuadrícula EMR supera cuatro millones de celdas.')
 const {x,y}=location(m,m.items.find(o=>o.kind==='spawn'))
 if(Math.min(x,y,w-x,h-y)<=radius+100)throw Error('Dejá más de 100 unidades entre el radio y el borde de navegación.')
 return {m,row,w,h,x,y,tables}
}
let busy=false
export async function buildTerrain(data,radius,refs,terrainOnly=false,db){
 if(!available())throw Error('Falta el generador de terreno local.')
 if(busy)throw Error('Ya se está generando un terreno.')
 const project=readMap(data)
 if(project.texturePaint)throw Error('Las texturas pintadas se conservan en el plano y la vista previa; todavía no se exportan a las capas nativas de DMO.')
 const source=terrainOnly?{...project,items:project.items.filter(o=>o.kind==='spawn')}:project
 const {m,row,w,h,x,y,tables}=validateTerrain(source,radius,refs)
 if(m.heights&&!['GroundRelief.exe','BridgeRelief.exe'].every(f=>fs.existsSync(path.join(tools(),f))))throw Error('Falta el generador de relieve local.')
 busy=true
 let dir
 try{
  const root=path.resolve('dist/mapas')
  fs.mkdirSync(root,{recursive:true})
  dir=fs.mkdtempSync(path.join(root,'.trabajo-'))
  const terrain=path.join(dir,'TerrainTest')
  fs.mkdirSync(terrain)
  fs.mkdirSync(path.join(dir,'Data/Map'),{recursive:true})
  for(const f of ['ToolData','Data/Shaders'])fs.cpSync(path.join(tools(),f),path.join(dir,f),{recursive:true})
  fs.writeFileSync(path.join(dir,'terrain.in'),[m.width,m.height,m.step,m.id].join(' '))
  fs.writeFileSync(path.join(dir,'BridgeResurrection.tsv'),row)
  const props=stageProps(m,dir,db,tables.portals)
  const walls=m.items.filter(o=>o.kind==='block')
  const scene=props.length+walls.length
  const linked=tables.npcs.length+tables.portals.size
  if(linked&&!fs.existsSync(path.join(tools(),'BridgeInteractions.exe')))throw Error('Falta el adaptador local de NPC y portales.')
  if(scene&&!linked&&!fs.existsSync(path.join(tools(),'BridgeObjects.exe')))throw Error('Falta el adaptador de objetos local.')
  const worker=linked?'BridgeInteractions':scene?'BridgeObjects':m.heights?'BridgeRelief':'BridgeTerrain'
  let collisions=0,blocked=0
  const execute=async(name,args,stage,extra={})=>{
   try{
    await run(path.join(tools(),name+'.exe'),args,{cwd:dir,env:{...process.env,BRIDGE_RUNTIME:'',...extra},windowsHide:true,timeout:scene?120000:45000})
   }catch(e){
    const log=path.join(dir,'terrain.log')
    const last=fs.existsSync(log)?fs.readFileSync(log,'utf8').trim().split('\n').at(-1):''
    const item=last.startsWith('object ')?props[Number(last.slice(7))]:null
    const reason={43:'modelo ilegible',44:'tipo de portal incompatible',55:'registro incompleto de portal',56:'objeto de portal inválido',57:'tabla de NPC inválida',58:'portal sin vínculo',45:'modelo sin nodo',46:'sin límites de geometría'}[e.code]
    throw Error(stage+' falló'+(item?' en el objeto #'+item.id:'')+' ('+(e.killed?'tiempo agotado':reason||e.code)+').')
   }
  }
  const extra=[]
  if(m.heights){
   const bytes=Buffer.alloc(m.heights.length*4)
   m.heights.forEach((z,i)=>bytes.writeInt32LE(z,i*4))
   fs.writeFileSync(path.join(dir,'heights.bin'),bytes)
   extra.push(String(m.step),'heights.bin')
  }
  await execute(m.heights?'GroundRelief':'ground',[String(w),String(h),'TerrainTest/Bridge.xml','TerrainTest/Bridge.emr',...extra],'Navegación')
  fs.copyFileSync(path.join(terrain,'Bridge.xml'),path.join(dir,'ToolData/Ground_Dummy.xml'))
  for(const stage of ['Creación','Reapertura en editor','Reapertura en motor']){
   await execute(worker,[],stage,stage==='Reapertura en motor'?{BRIDGE_RUNTIME:'1'}:{})
   if(stage==='Creación'&&m.colors)writeBase(path.join(terrain,'Bridge_BM.cst'),m)
   const log=fs.readFileSync(path.join(dir,'terrain.log'),'utf8').replaceAll('\r','')
   if(scene&&stage==='Creación'){
    const match=log.match(/blocked (\d+)\nemr\n/)
    if(!match)throw Error('No se pudo confirmar la actualización de colisiones.')
    blocked=Number(match[1])
    collisions=verifyProps(fs.readFileSync(path.join(terrain,'Bridge.nif')),props,walls)
   }
   if(stage==='Creación')writeTables(terrain,tables)
   else if(linked){
    const lines=log.split('\n')
    if((tables.npcs.length&&!lines.includes('npcs '+tables.npcs.length))||(tables.portals.size&&!lines.includes('portals '+tables.portals.size)))throw Error(stage+' no confirmó las tablas de NPC y portales.')
   }
   if((m.heights&&!log.includes('relief'))||!log.includes(stage==='Creación'?'\ncreate\n':'\nreload\n')||!log.includes('dimensions '+(m.width+1)+' '+(m.height+1)+' grid '+m.step+' leaves 4\n')||!log.endsWith('done\n'))throw Error(stage+' sin confirmar.')
  }
  for(const ext of files)if(!fs.statSync(path.join(terrain,'Bridge'+ext)).size)throw Error('Archivo vacío '+ext)
  const emr=fs.readFileSync(path.join(terrain,'Bridge.emr'))
  const cols=w/100+1
  if(![w,h,100,cols].every((n,i)=>emr.readInt32LE(i*4)===n)||emr.length!==16+cols*(h/100+1)||emr[16+Math.floor(y/100)*cols+Math.floor(x/100)]!==1)throw Error('La aparición no es transitable en el EMR.')
  if(scene){
   for(const o of walls){
    const center=location(m,o)
    if(emr[16+Math.floor(center.y/100)*cols+Math.floor(center.x/100)]!==0)throw Error('El obstáculo #'+o.id+' no bloqueó el EMR.')
   }
   for(let j=Math.floor((y-radius)/100);j<=Math.floor((y+radius)/100);j++){
    for(let i=Math.floor((x-radius)/100);i<=Math.floor((x+radius)/100);i++){
     const dx=Math.max(0,i*100-x,x-(i+1)*100),dy=Math.max(0,j*100-y,y-(j+1)*100)
     if(dx*dx+dy*dy<=radius*radius&&!emr[16+j*cols+i])throw Error('El radio de aparición invade una zona bloqueada en el EMR.')
    }
   }
  }
  checkAccess(m,emr)
  fs.writeFileSync(path.join(terrain,'Mapa.bridge.json'),JSON.stringify(project,null,2))
  fs.writeFileSync(path.join(terrain,'BridgeResurrection.tsv'),row)
  const folder=path.join(root,'Mapa-'+m.id+'-'+path.basename(dir).slice(-6))
  fs.renameSync(terrain,folder)
  const rows=h/100,columns=w/100
  const mask=Buffer.alloc(Math.ceil(rows*columns/8))
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
   const k=j*columns+i
   if(!emr[16+j*cols+i])mask[k>>3]|=1<<(k&7)
  }
  return {mask:mask.toString('base64'),folder,id:m.id,width:w,height:h,objects:props.length-tables.portals.size,npcs:tables.npcs.length,portals:tables.portals.size,walls:walls.length,collisions,blocked,omitted:project.items.length-m.items.length}
 }finally{
  busy=false
  if(dir)fs.rmSync(dir,{recursive:true,force:true,maxRetries:3})
 }
}
