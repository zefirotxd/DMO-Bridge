import {matchActions,repairGLB} from './preflight.js'
const $=id=>document.getElementById(id)
const add=(parent,tag,text,cls)=>{
 const node=document.createElement(tag)
 if(text)node.textContent=text
 if(cls)node.className=cls
 parent.append(node)
 return node
}
function download(name,data,type){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type}))
 a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
export function summary(doc){
 const {issues,bones,weighted,normalized,images,animations,noBase}=doc.check
 return {archivo:doc.title,sha256:doc.digest,imagenes:images,sinMapaBase:noBase,huesos:bones,
  materialesSinMapa:doc.check.noBaseNames,mallasSinPiel:doc.check.unbound,verticesRevisados:weighted,pesosDesnormalizados:normalized,animaciones:animations,
  observaciones:[...issues,...doc.stats.issues.map(x=>x.join(' · '))],destino:doc.comparison||null,
  gamebryo:'Sin exportar',cliente:'Pendiente'}
}

export function prepare(doc,db){
 const dialog=$('prepareDialog'),target=$('targetActor'),body=$('prepareDetails')
 const check=doc.check,base=doc.title.replace(/\.glb$/i,'')
 target.replaceChildren(new Option('Solo comprobar el GLB',''))
 for(const item of db)if(['Digimon','Tamer'].includes(item.group))target.add(new Option(item.group+' · '+item.id+' · '+item.name,item.id))
 target.value=doc.comparison?.id||''
 let request=0
 const reset=()=>{
  body.replaceChildren()
  $('fixGLB').disabled=true
  $('prepareStatus').textContent=''
  $('auditGLB').disabled=true
 }
 dialog.onclose=()=>{request++;reset();target.onchange=null;dialog.onclose=null;$('fixGLB').onclick=null;$('auditGLB').onclick=null}
 async function show(){
  const seq=++request,id=target.value
  reset()
  const old=doc.comparison
  doc.comparison=null
  let ref,nodes
  if(id){
   $('prepareStatus').textContent='Consultando acciones y esqueleto del destino…'
   try{
    const response=await fetch('/item?id='+encodeURIComponent(id))
    if(!response.ok)throw Error()
    ref=await response.json()
    try{
     const rig=await fetch('/skeleton?id='+encodeURIComponent(id))
     if(rig.ok)nodes=await rig.json()
    }catch{}
   }catch{
    if(seq===request)$('prepareStatus').textContent='No se pudo consultar ese personaje.'
    return
   }
  }
  if(seq!==request)return
  const info=summary(doc),warnings=[...info.observaciones]
  if(ref&&!check.bones.length)warnings.push('Falta una piel con huesos. En Blender vinculá la malla al esqueleto del destino y revisá los grupos de vértices.')
  if(ref&&check.bones.length&&check.unbound.length)warnings.push('Mallas sin piel: '+check.unbound.join(', ')+'. Verificá si son accesorios rígidos antes de asignar pesos.')
  if(check.noBase)warnings.push(check.noBase+' superficies sin textura base. Si usan color plano es válido para el visor. Para texturizarlas conectá la imagen a Color base y exportá con UV.')
  if(ref&&!nodes)warnings.push('No se pudo comprobar el esqueleto. Revisá el lector nativo en Estado del laboratorio.')
  const hierarchy=new Map(check.hierarchy)
  const missing=[],parents=[]
  for(const n of nodes||[]){
   if(!hierarchy.has(n.name))missing.push(n.name)
   else if(n.parent&&hierarchy.get(n.name)!==n.parent)parents.push(n.name+' → '+n.parent)
  }
  add(body,'h3','1 · Modelo de Blender')
  add(body,'p',doc.title+' · '+doc.stats.meshes+' mallas · '+check.images+' imágenes · '+check.bones.length+' huesos en piel · '+check.animations.length+' animaciones')
  if(warnings.length){
   const details=add(body,'details')
   details.open=true
   add(details,'summary','Revisar ('+warnings.length+')','unmatched')
   for(const text of warnings)add(details,'p',text)
  }else add(body,'p','Sin advertencias en los controles de geometría y pesos aplicados.')
  if(check.noBase){
   const materials=add(body,'details')
   add(materials,'summary','Materiales o mallas sin mapa base ('+check.noBaseNames.length+')')
   add(materials,'p',check.noBaseNames.join(', '))
  }
  if(nodes){
   const tree=add(body,'details')
   add(tree,'summary',nodes.length+' nodos de referencia · Sin coincidencia ('+missing.length+') · Padre distinto ('+parents.length+')')
   add(tree,'p','Comparación por nombre exacto, incluidos nodos auxiliares. Revisá la jerarquía antes de cambiar el rig.')
   if(missing.length)add(tree,'p','Sin coincidencia: '+missing.join(', '))
   if(parents.length)add(tree,'p','Padre esperado: '+parents.join(', '))
  }
  add(body,'h3','2 · Acciones del destino')
  const options=[],clips=ref?.clips||[]
  const matches=matchActions(clips,check.animations)
  if(old?.id===id)for(const row of old.acciones){
   if(row.indice===null)matches.delete(row.id)
   else matches.set(row.id,row.indice)
  }
  const counts=add(body,'p')
  if(!ref)counts.textContent=target.options.length>1?'Elegí un Digimon o Tamer para identificar acciones sin correspondencia.':'Conectá el laboratorio v487 para consultar las acciones KF del destino.'
  else{
   add(body,'p','Las coincidencias usan el ID o el nombre del KF. Asigná manualmente las acciones con otro nombre. La equivalencia de movimiento no se verifica por el nombre.')
   const list=add(body,'div',null,'fileList')
   for(const c of clips){
    const line=add(list,'label',null,'mapping')
    const name=c.kf.split(/[\\/]/).pop()
    const text=add(line,'span',c.id+' · '+name)
    const select=add(line,'select')
    select.add(new Option('Sin asignar',''))
    check.animations.forEach((n,i)=>select.add(new Option((i+1)+' · '+(n||'Sin nombre'),i)))
    select.value=matches.get(c.id)??''
    options.push({c,name,select,text})
   }
  }
  add(body,'h3','3 · Corregir en una copia')
  add(body,'p','Para generar NIF y KF hoy se necesita el proyecto de Blender creado desde DMO Bridge. Este control de GLB no convierte el modelo ni instala archivos en el cliente.')
  const choice=text=>{
   const label=add(body,'label'),box=add(label,'input')
   box.type='checkbox';add(label,'span',text)
   return box
  }
  const weights=check.fixable.length?choice('Normalizar los grupos de pesos flotantes que admiten corrección'):null
  const rename=ref?choice('Renombrar las animaciones asignadas con sus ID de destino'):null
  const changes=new Map()
  function update(){
   const used=new Set()
   let duplicate=false
   changes.clear()
   const actions=options.map(({c,name,select,text})=>{
    const index=select.value===''?null:Number(select.value)
    text.className=index===null?'unmatched':''
    if(index!==null){
     if(used.has(index))duplicate=true
     used.add(index)
     if(check.animations[index]!==c.id)changes.set(index,c.id)
    }
    return {id:c.id,kf:name,indice:index,animacion:index===null?null:check.animations[index]}
   })
   const unassigned=actions.filter(x=>x.indice===null).map(x=>x.id)
   if(ref){
    counts.textContent='Sin asignar ('+unassigned.length+' de '+actions.length+')'+(unassigned.length?' · '+unassigned.join(', '):'')
    doc.comparison={id,nombre:ref.name,tipo:ref.group,acciones:actions,sinAsignar:unassigned,
     esqueleto:nodes?'Comparado por nombre':'Pendiente',nodosSinCoincidencia:missing,padresDistintos:parents,asignacionDuplicada:duplicate}
   }
   const names=check.animations.map((n,i)=>changes.get(i)??n).filter(Boolean)
   const conflict=rename?.checked&&new Set(names).size!==names.length
   $('fixGLB').disabled=duplicate||conflict||!(weights?.checked||rename?.checked&&changes.size)
   $('auditGLB').disabled=false
   $('prepareStatus').textContent=duplicate||conflict?'Hay asignaciones o nombres duplicados. Usá una animación distinta para cada ID.':
    'La copia conserva el original. No crea movimientos, huesos ni texturas. Exportación NIF/KF y prueba en DMO pendientes.'
  }
  for(const {select} of options)select.onchange=update
  if(weights)weights.onchange=update
  if(rename)rename.onchange=update
  if(!weights&&!rename)add(body,'p','No hay cambios automáticos disponibles para esta selección.')
  update()
  $('auditGLB').onclick=()=>download(base+'-DMO.json',JSON.stringify(summary(doc),null,2),'application/json')
  $('fixGLB').onclick=()=>{
   try{
    const copy=repairGLB(doc.sourceBuffer,rename?.checked?changes:new Map(),weights?.checked)
    download(base+'-revisado.glb',copy,'model/gltf-binary')
    $('prepareStatus').textContent='Copia generada. Importala de nuevo para revisar el resultado antes de exportar a Gamebryo.'
   }catch(e){$('prepareStatus').textContent=e.message}
  }
 }
 target.onchange=show
 dialog.showModal()
 show()
}
