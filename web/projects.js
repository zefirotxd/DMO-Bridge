import {audit,compare} from './audit.js'

const $=id=>document.getElementById(id)
const dialog=$('projectsDialog')
let first,second,diff,busy=false
const good=state=>['Coincide','Sin cambios'].includes(state)
function render(){
 const comparing=$('projectView').value==='diff'
 const project=$('projectView').value==='second'?second:first
 const rows=comparing?diff:project.archivos
 const issues=rows.filter(row=>!good(row.estado))
 $('projectHeading').textContent='Actor '+first.actor+' · '+(comparing?first.carpeta+' → '+second.carpeta:project.carpeta)
 $('projectSummary').textContent=comparing?
  (rows.length-issues.length)+' sin cambios · Cambios o archivos sin verificar ('+issues.length+')':
  (rows.length-issues.length)+' coinciden · Incidencias ('+issues.length+') · Texturas pendientes ('+project.texturasPendientes.length+')'
 const warning=$('projectWarning')
 warning.textContent=comparing?(first.incidencias||second.incidencias||first.texturasPendientes.length||second.texturasPendientes.length?
  'Incidencias en A ('+first.incidencias+') y B ('+second.incidencias+'). Texturas pendientes en A ('+first.texturasPendientes.length+') y B ('+second.texturasPendientes.length+').':''):
  project.texturasPendientes.join(', ')
 warning.hidden=!warning.textContent
 const needle=$('fileQuery').value.trim().toLowerCase()
 const filtered=rows.filter(row=>row.nombre.toLowerCase().includes(needle)&&(!$('onlyIssues').checked||!good(row.estado)))
 const table=$('projectRows')
 table.replaceChildren()
 for(const row of filtered){
  const tr=table.insertRow()
  tr.insertCell().textContent=row.nombre
  const state=tr.insertCell()
  state.textContent=row.estado
  state.className=good(row.estado)?'match':'issue'
  const digest=tr.insertCell()
  const value=comparing?row.despues:row.actual
  digest.textContent=value?.slice(0,12)||'—'
  digest.title=value||''
 }
 $('noRows').hidden=filtered.length>0
 $('projectResults').hidden=false
 $('projectView').hidden=!second
 $('compareProject').hidden=false
 $('saveAudit').hidden=false
}
async function selectFolder(files,asSecond){
 if(busy||!files.length)return
 busy=true
 $('projectNotice').classList.remove('issue')
 $('projectNotice').textContent='Leyendo el manifiesto…'
 for(const id of ['openProject','compareProject','saveAudit'])$(id).disabled=true
 try{
  const result=await audit(files,(done,total)=>$('projectNotice').textContent='Verificando '+done+' de '+total)
  if(asSecond){
   const changes=compare(first,result)
   second=result;diff=changes
  }else{first=result;second=null;diff=null}
  $('projectView').value=asSecond?'diff':'first'
  $('onlyIssues').checked=false
  $('fileQuery').value=''
  $('projectNotice').textContent='La revisión compara los archivos con su manifiesto local. La compatibilidad en el juego sigue pendiente.'
  render()
 }catch(e){
  $('projectNotice').textContent=e.message+(first?' Se conserva la revisión anterior.':'')
  $('projectNotice').classList.add('issue')
 }finally{
  busy=false
  for(const id of ['openProject','compareProject','saveAudit'])$(id).disabled=false
 }
}
$('projects').onclick=()=>dialog.showModal()
for(const [button,input,asSecond] of [['openProject','folderA',false],['compareProject','folderB',true]]){
 $(button).onclick=()=>$(input).click()
 $(input).onchange=e=>{
  const files=Array.from(e.target.files)
  e.target.value=''
  selectFolder(files,asSecond)
 }
}
$('projectView').onchange=render
$('fileQuery').oninput=render
$('onlyIssues').onchange=render
$('saveAudit').onclick=()=>{
 const a=document.createElement('a')
 const data={version:1,proyectoA:first,proyectoB:second,comparacion:diff}
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 a.download='Revision-'+first.actor+'.json'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
