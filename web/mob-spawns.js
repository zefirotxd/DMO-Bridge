const fields=['mapId','mobId','x','y','radius','count','respawnSeconds']
const max=[2147483647,2147483647,2147483647,2147483647,1000000,5000,604800]
const min=[1,1,0,0,0,1,0]
function safeRow(input){
 const src=Array.isArray(input)?input:fields.map(k=>input?.[k])
 if(src.length!==fields.length)throw Error('Cada fila necesita los siete campos.')
 const values=src.map((val,i)=>{
  const n=typeof val==='number'?val:/^\d+$/.test(val??'')?Number(val):NaN
  if(!Number.isSafeInteger(n)||n<min[i]||n>max[i])throw Error('Valor inválido para '+fields[i]+'.')
  return n
 })
 return Object.fromEntries(fields.map((k,i)=>[k,values[i]]))
}
function checkedRows(rows){
 if(!Array.isArray(rows)||rows.length>4096)throw Error('La tabla admite hasta 4.096 apariciones.')
 return rows.map(safeRow)
}
export function readSpawns(text){
 if(typeof text!=='string'||text.length>1048576)throw Error('La tabla supera 1 MB.')
 const content=text.replace(/^\uFEFF/,'').trim()
 if(content.startsWith('{')){
  const data=JSON.parse(content)
  if(data.format!=='DMO-Bridge-Spawns'||data.version!==1)throw Error('No es una tabla de apariciones de Bridge.')
  return checkedRows(data.rows)
 }
 const [header,...body]=content.split(/\r?\n/)
 if(header!==fields.join('\t'))throw Error('Formato no reconocido. Usá una plantilla TSV de Bridge o un adaptador de tu servidor.')
 return checkedRows(body.filter(Boolean).map(row=>row.split('\t')))
}
export function formatSpawns(rows){
 return fields.join('\t')+'\n'+checkedRows(rows).map(row=>fields.map(k=>row[k]).join('\t')).join('\n')+(rows.length?'\n':'')
}
export function validateSpawn(input,map,walkable){
 const row=safeRow(input)
 if(!map.id||row.mapId!==map.id)throw Error('Elegí el ID del mapa actual antes de colocar mobs.')
 if(row.x>=map.width*map.step||row.y>=map.height*map.step)throw Error('El punto de aparición queda fuera del mapa.')
 if(!walkable(row.x,row.y))throw Error('El centro de la aparición está en una zona bloqueada.')
 return row
}
export function initMobSpawns(context,update){
 const $=id=>document.getElementById(id),dialog=$('mobSpawnsDialog'),list=$('mobRows'),feedback=$('mobFeedback')
 const labels=['Mapa','Mob','X','Y','Radio','Cantidad','Reaparición (s)']
 let rows=[],editing=-1
 const message=(value)=>{feedback.textContent=value}
 function field(k){return $('mob-'+k)}
 function selectRow(i){
  editing=i
  if(i>=0)for(const key of fields)field(key).value=rows[i][key]
  else{
   const {map,point}=context()
   field('mapId').value=map.id||''
   field('mobId').value=''
   field('x').value=Math.round(point.x);field('y').value=Math.round(point.y)
   field('radius').value=500;field('count').value=1;field('respawnSeconds').value=30
  }
  $('mobRemove').disabled=i<0
  $('mobApply').textContent=i<0?'Agregar aparición':'Guardar aparición'
 }
 function render(){
  const {map}=context()
  list.replaceChildren()
  rows.forEach((row,i)=>{
   if(row.mapId!==map.id)return
   const option=document.createElement('option')
   option.value=i
   option.textContent='Mob '+row.mobId+' · '+row.count+' un. · ('+row.x+', '+row.y+') · '+row.respawnSeconds+' s'
   list.append(option)
  })
  list.value=editing<0?'':String(editing)
  $('mobSummary').textContent=list.options.length+' apariciones en este mapa; '+rows.length+' en la tabla'
  update()
 }
 const panel=$('mobFields')
 for(const [i,key] of fields.entries()){
  const label=document.createElement('label'), input=document.createElement('input')
  label.textContent=labels[i]+' '
  input.id='mob-'+key;input.type='number';input.min=min[i];input.max=max[i];input.step=1
  if(key==='mapId')input.readOnly=true
  label.append(input);panel.append(label)
 }
 $('mobSpawns').onclick=()=>{
  selectRow(-1);render();message('Abrí una copia de tu tabla, o empezá con una aparición nueva.')
  dialog.showModal()
 }
 list.onchange=()=>{if(list.value!=='')selectRow(Number(list.value))}
 $('mobNew').onclick=()=>{selectRow(-1);render();message('Nueva aparición.')}
 $('mobUsePoint').onclick=()=>{const {point}=context();field('x').value=Math.round(point.x);field('y').value=Math.round(point.y)}
 $('mobApply').onclick=()=>{
  try{
   const {map,walkable}=context(),row=validateSpawn(fields.map(k=>field(k).value),map,walkable)
   if(editing<0){
    if(rows.length>=4096)throw Error('La tabla admite hasta 4.096 apariciones.')
    rows.push(row);editing=rows.length-1
   }else rows[editing]=row
   selectRow(editing);render();message('Guardado en la copia de trabajo. Descargá la tabla para conservarla.')
  }catch(e){message(e.message)}
 }
 $('mobRemove').onclick=()=>{
  if(editing<0)return
  rows.splice(editing,1);selectRow(-1);render();message('Fila quitada de la copia de trabajo.')
 }
 $('mobRead').onclick=()=>$('mobFile').click()
 $('mobFile').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return
  try{
   if(f.size>1048576)throw Error('La tabla supera 1 MB.')
   const parsed=readSpawns(await f.text())
   if(rows.length&&!window.confirm('¿Querés reemplazar la copia de trabajo actual por esta tabla?'))return
   rows=parsed;selectRow(-1);render();message('Copia de tabla cargada. El archivo original no se modificó.')
  }catch(e){message(e.message)}
 }
 $('mobWrite').onclick=()=>{
  try{
   const {map,walkable}=context()
   for(const r of rows)if(r.mapId===map.id)validateSpawn(r,map,walkable)
   const a=document.createElement('a'),url=URL.createObjectURL(new Blob([formatSpawns(rows)],{type:'text/tab-separated-values'}))
   a.href=url;a.download='Apariciones.bridge.tsv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
   message('Descarga solicitada. Importala primero a una copia de prueba con el adaptador de tu servidor.')
  }catch(e){message(e.message)}
 }
 return (id)=>rows.filter(r=>r.mapId===id)
}
