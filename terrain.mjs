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
 if(m.items.some(o=>o.kind!=='spawn'))throw Error('El terreno plano solo admite la aparición. Conservá los demás elementos en el proyecto JSON.')
 const row=resurrectionTSV(m,radius,null,refs)
 const w=m.step*m.width,h=m.step*m.height
 if((w/100+1)*(h/100+1)>4000000)throw Error('La cuadrícula EMR supera cuatro millones de celdas.')
 const {x,y}=location(m,m.items[0])
 if(Math.min(x,y,w-x,h-y)<=radius+100)throw Error('Dejá más de 100 unidades entre el radio y el borde de navegación.')
 return {m,row,w,h,x,y}
}
let busy=false
export async function buildTerrain(data,radius,refs){
 if(!available())throw Error('Falta el generador de terreno local.')
 if(busy)throw Error('Ya se está generando un terreno.')
 const {m,row,w,h,x,y}=validateTerrain(data,radius,refs)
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
  const execute=async(name,args,stage,extra={})=>{
   try{
    await run(path.join(tools(),name+'.exe'),args,{cwd:dir,env:{...process.env,BRIDGE_RUNTIME:'',...extra},windowsHide:true,timeout:45000})
   }catch(e){throw Error(stage+' falló ('+(e.killed?'tiempo agotado':e.code)+').')}
  }
  await execute('ground',[String(w),String(h),'TerrainTest/Bridge.xml','TerrainTest/Bridge.emr'],'Navegación')
  fs.copyFileSync(path.join(terrain,'Bridge.xml'),path.join(dir,'ToolData/Ground_Dummy.xml'))
  for(const stage of ['Creación','Reapertura en editor','Reapertura en motor']){
   await execute('BridgeTerrain',[],stage,stage==='Reapertura en motor'?{BRIDGE_RUNTIME:'1'}:{})
   const log=fs.readFileSync(path.join(dir,'terrain.log'),'utf8').replaceAll('\r','')
   if(!log.includes(stage==='Creación'?'\ncreate\n':'\nreload\n')||!log.includes('dimensions '+(m.width+1)+' '+(m.height+1)+' grid '+m.step+' leaves 4\n')||!log.endsWith('done\n'))throw Error(stage+' sin confirmar.')
  }
  for(const ext of files)if(!fs.statSync(path.join(terrain,'Bridge'+ext)).size)throw Error('Archivo vacío '+ext)
  const emr=fs.readFileSync(path.join(terrain,'Bridge.emr'))
  const cols=w/100+1
  if(![w,h,100,cols].every((n,i)=>emr.readInt32LE(i*4)===n)||emr.length!==16+cols*(h/100+1)||emr[16+Math.floor(y/100)*cols+Math.floor(x/100)]!==1)throw Error('La aparición no es transitable en el EMR.')
  fs.writeFileSync(path.join(terrain,'Mapa.bridge.json'),JSON.stringify(m,null,2))
  fs.writeFileSync(path.join(terrain,'BridgeResurrection.tsv'),row)
  const folder=path.join(root,'Mapa-'+m.id+'-'+path.basename(dir).slice(-6))
  fs.renameSync(terrain,folder)
  return {folder,id:m.id,width:w,height:h}
 }finally{
  busy=false
  if(dir)fs.rmSync(dir,{recursive:true,force:true,maxRetries:3})
 }
}
