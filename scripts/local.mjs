import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {enabled,root,sdk} from '../environment.mjs'

const app=fileURLToPath(new URL('../',import.meta.url))
process.chdir(app)
function run(cmd,args,env=process.env){
 const result=spawnSync(cmd,args,{stdio:'inherit',env})
 if(result.error)throw result.error
 if(result.status!==0)throw Error('La herramienta terminó con un error.')
}
function install(testFolder){
 const manifest=JSON.parse(fs.readFileSync('distribucion.json','utf8'))
 if(!/^\d+\.\d+\.\d+$/.test(manifest.version))throw Error('Versión no válida.')
 const base=path.join(testFolder||process.env.LOCALAPPDATA,'Programs','DMO Bridge')
 const dest=path.join(base,manifest.version)
 const files=Object.entries(manifest.files)
 for(const [name,digest] of files){
  if(!/^[a-z0-9_. /-]+$/i.test(name)||name.startsWith('/')||name.split('/').includes('..')||
     createHash('sha256').update(fs.readFileSync(name)).digest('hex')!==digest)
   throw Error('El paquete está incompleto o alterado. Extraé el ZIP de nuevo.')
 }
 fs.mkdirSync(base,{recursive:true})
 if(fs.existsSync(dest))throw Error('Esta versión ya está instalada en '+dest+'. Se conservaron los archivos.')
 const stage=fs.mkdtempSync(path.join(base,'.instalacion-'))
 for(const name of [...Object.keys(manifest.files),'distribucion.json']){
  const out=path.join(stage,name)
  fs.mkdirSync(path.dirname(out),{recursive:true})
  fs.copyFileSync(name,out,fs.constants.COPYFILE_EXCL)
 }
 fs.renameSync(stage,dest)
 console.log('Aplicación instalada en '+dest)
 const command=`$ErrorActionPreference='Stop'
 $dir=if($env:DMO_TEST_DIR){$env:DMO_TEST_DIR}else{[Environment]::GetFolderPath('Programs')}
 $link=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $dir ("DMO Bridge "+$env:DMO_VERSION+".lnk")))
 $link.TargetPath=Join-Path $env:DMO_DEST "DMO-Bridge.exe"
 $link.WorkingDirectory=$env:DMO_DEST
 $link.Save()`
 run(path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),
  ['-NoProfile','-NonInteractive','-Command',command],{...process.env,DMO_DEST:dest,DMO_VERSION:manifest.version,DMO_TEST_DIR:testFolder||''})
 console.log('Acceso creado en Inicio. Configurá el laboratorio en la carpeta instalada.')
}
try{
 const action=process.argv[2]
 if(action==='check-install'){
  const folder=fs.mkdtempSync(path.join(app,'prueba-'))
  install(folder)
  console.log('Prueba en '+folder)
 }else if(action==='install')install()
 else{
  if(!enabled)throw Error('Primero ejecutá Configurar laboratorio.cmd.')
  if(action==='build'){
   if(!fs.existsSync(path.join(sdk,'GB_Include')))throw Error('Falta Gamebryo2.3 en client-v487-source.')
   run(process.env.ComSpec||'cmd.exe',['/d','/c','native\\build.cmd'],{...process.env,BRIDGE_ROOT:root})
  }else if(action==='scan'){
   if(!fs.existsSync('native/truck.exe')||!fs.existsSync('native/reader.exe'))throw Error('Primero compilá las herramientas nativas.')
   run(process.execPath,['tests/scan.mjs'])
  }else throw Error('Operación desconocida.')
 }
}catch(e){console.error(e.message);process.exitCode=1}
