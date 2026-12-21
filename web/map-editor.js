import {readMap,emptyMap,analyze,kinds,addPoint,location,resurrectionTSV,sculpt,reuse,surface,tint} from './map-model.js'

import {createMapView} from './map-3d.js'
export function initMapEditor(catalog,pause,load,dispose){
 const $=id=>document.getElementById(id)
 const dialog=$('mapDialog'),canvas=$('mapCanvas'),ctx=canvas.getContext('2d')
 const palette={select:'#b5c2d0',spawn:'#5ae4c1',npc:'#f1c573',portal:'#b29bff',prop:'#79bcfa',block:'#dc8377'}
 const history=[],future=[],refs={}
 let mask=null,revision=0
 function invalidateMask(){
  mask=null;revision++
  $('maskControl').hidden=true;$('showMask').checked=false
 }
 function setMask(data){
  const columns=data.width/100,rows=data.height/100
  const bits=atob(data.mask)
  const c=document.createElement('canvas')
  c.width=columns;c.height=rows
  const g=c.getContext('2d'),pixels=g.createImageData(columns,rows)
  for(let k=0;k<rows*columns;k++){
   if(!(bits.charCodeAt(k>>3)&(1<<(k&7))))continue
   const offset=((rows-1-Math.floor(k/columns))*columns+k%columns)*4
   pixels.data[offset]=255;pixels.data[offset+1]=46;pixels.data[offset+2]=51;pixels.data[offset+3]=185
  }
  g.putImageData(pixels,0,0)
  mask=c;revision++;$('maskControl').hidden=false;$('showMask').checked=true;draw()
 }
 $('showMask').onchange=draw
 function remember(snapshot){
  invalidateMask()
  history.push(snapshot);future.length=0
  while(history.length>1&&(history.length>50||history.reduce((sum,s)=>sum+s.length,0)>32000000))history.shift()
  $('mapRedo').disabled=true
 }
 let loaded=false,three=false,view
 function mode(on){
  if(!on)$('brushMode').value=''
  three=on
  canvas.hidden=on
  $('mapWorld').hidden=!on
  $('mapFit').hidden=!on
  $('worldStatus').hidden=!on
  $('mapDimension').textContent=on?'Ver 2D':'Editar en 3D'
  if(on&&!view)view=createMapView($('mapWorld'),palette,load,dispose,{
   select(id){selected=id;render()},
   place,
   move(id,pos){change(()=>Object.assign(map.items.find(o=>o.id===id),pos))},
   coords(x,y,z){$('mapCoords').textContent='X '+(x+.5)*map.step+' · Y '+(y+.5)*map.step+' · Z '+z},
   paint(p,first){
    try{
     const before=first?JSON.stringify(map):null
     if($('brushMode').value==='paint')tint(map,p.u,p.v,$('brushRadius').valueAsNumber,parseInt($('brushColor').value.slice(1),16),$('brushOpacity').valueAsNumber)
     else sculpt(map,p.u,p.v,$('brushMode').value,$('brushRadius').valueAsNumber,$('brushStrength').valueAsNumber,$('brushTarget').valueAsNumber)
     if(first){remember(before);$('mapUndo').disabled=false}
     message();range();draw()
    }catch(e){message(e.message)}
   },
   status(n,m,loading){$('worldStatus').textContent=n+' NIF · '+m+(m===1?' marcador':' marcadores')+(loading?' · Cargando…':'')}
  })
  if(!on)view?.hide()
  draw()
 }
 $('mapDimension').onclick=()=>mode(!three)
 $('mapFit').onclick=()=>view?.fit()
 dialog.addEventListener('close',()=>view?.hide())
 let map=emptyMap(),tool='spawn',selected=null,drag=null,scale=1,check,objects=[],saved=JSON.stringify(map)
 const current=()=>map.items.find(o=>o.id===selected)
 function place(x,y,u=x+.5,v=y+.5){
  change(()=>{
   if(tool==='arrival'){
    const o=current()
    if(o?.kind!=='portal'||!map.id)throw Error('Seleccioná un portal y asigná un ID al mapa.')
    o.ref=map.id
    o.destX=Math.min(map.width*map.step-1,Math.round(u*map.step))
    o.destY=Math.min(map.height*map.step-1,Math.round(v*map.step))
   }else selected=addPoint(map,tool,x,y).id
   tool='select'
  })
 }
 function message(text=''){$('mapAlert').textContent=text;$('mapAlert').hidden=!text}
 function button(parent,title,fn){
  const b=document.createElement('button');b.textContent=title;b.onclick=fn;parent.append(b);return b
 }
 function change(fn){
  const previous=JSON.stringify(map),id=selected
  try{
   fn()
   map=readMap(map)
   if(JSON.stringify(map)!==previous){remember(previous)}
   message()
  }catch(e){map=JSON.parse(previous);selected=id;message(e.message)}
  render()
 }
 function field(parent,obj,key,label,type='number'){
  const l=document.createElement('label'),input=document.createElement('input')
  l.textContent=label;input.type=type;input.setAttribute('aria-label',label)
  if(key==='scale')input.step='0.1'
  if(key==='yaw'&&obj.kind==='npc')input.step='any'
  if(type==='checkbox')input.checked=obj[key]
  else input.value=obj[key]
  input.onchange=()=>change(()=>{
   const value=type==='checkbox'?input.checked:type==='number'?input.valueAsNumber:input.value
   if(obj===map&&(map.heights||map.colors)&&['width','height'].includes(key)&&value!==obj[key]){
    if(!Number.isInteger(value)||value<4||value>128)throw Error('Elegí una dimensión de 4 a 128 celdas.')
    const w=key==='width'?value:map.width,h=key==='height'?value:map.height
    if(map.colors){
     const colors=Array(w*h).fill(0xffffff)
     for(let y=0;y<Math.min(h,map.height);y++)for(let x=0;x<Math.min(w,map.width);x++)colors[y*w+x]=map.colors[y*map.width+x]
     map.colors=colors
    }
    const resized=Array((w+1)*(h+1)).fill(0)
    if(map.heights)for(let y=0;y<=Math.min(h,map.height);y++)for(let x=0;x<=Math.min(w,map.width);x++)resized[y*(w+1)+x]=map.heights[y*(map.width+1)+x]
    map.heights=resized
   }
   obj[key]=value
  })
  l.append(input);parent.append(l)
 }
 function range(){
  const values=map.heights||[0]
  $('heightRange').textContent='Altura '+Math.min(...values)+' a '+Math.max(...values)+' u'
 }
 $('brushRadius').onchange=draw
 $('brushMode').onchange=()=>{
  tool='select';selected=null
  if($('brushMode').value&&!three)mode(true)
  render()
 }
 const sourceList=$('terrainSource'),readStatus=$('terrainRead')
 let importing=false
 async function importGround(file,base){
  if(importing)return
  const previous=JSON.stringify(map)
  importing=true
  $('terrainCopy').disabled=$('terrainFileBtn').disabled=true
  readStatus.textContent='Leyendo alturas…'
  try{
   if(file&&file.size>33554432)throw Error('El NIF supera 32 MB.')
   const include=$('includeObjects').checked
   const params=new URLSearchParams()
   if(!file){
    params.set('id',sourceList.value)
    if($('terrainLinks').value)params.set('source',$('terrainLinks').value)
   }
   if(include)params.set('objects','1')
   if(base){
    if(base.size>33554432||base.name.toLowerCase()!==file.name.slice(0,-4).toLowerCase()+'_bm.cst')throw Error('Elegí el _BM.cst del mismo terreno, de hasta 32 MB.')
    params.set('split',file.size)
   }
   const response=await fetch('/terrain-import?'+params,{
    method:'POST',headers:{'X-Bridge':'terrain','Content-Type':'application/octet-stream'},body:base?new Blob([file,base]):file||null
   })
   const data=await response.json()
   if(!response.ok)throw Error(data.error||'No se pudo leer el terreno.')
   if(previous!==JSON.stringify(map))throw Error('El plano cambió durante la lectura. Volvé a importar.')
   const next=readMap(data.map)
   if(file)next.name=file.name.replace(/\.nif$/i,'').slice(0,80)
   const canon=s=>s.toLowerCase().replace(/^\.\\/,'')
   const aliases=new Map(objects.map(o=>[canon(o.nif),o.nif]))
   for(const item of next.items)item.nif=aliases.get(canon(item.nif))||item.nif
   change(()=>{map=next;selected=null;tool='select';$('brushMode').value=''})
   if(dialog.open){mode(true);view.fit()}
   const links=data.links
   const detail=links?(links.warning?links.warning+' ':'')+'Pack03 #'+links.source+' · '+links.npcs+' NPC · '+links.portals+' portales normales · '+links.special+' viajes especiales y '+(links.skipped-links.special)+' registros incompatibles omitidos. ':''
   readStatus.textContent=next.name+' · '+detail+(data.colorWarning||(next.colors?'Color base importado. ':'Sin capa CST. '))+(data.stride===1?'Cuadrícula original.':'Un vértice cada '+data.stride+' por eje.')+' '+next.items.length+' objetos. '+(data.stats.outside+data.stats.invalid+(data.stats.skippedPaths||0))+' registros fuera de límites o incompatibles. Elegí un ID nuevo y colocá la aparición.'
  }catch(error){readStatus.textContent=error.message}
  finally{importing=false;$('terrainCopy').disabled=!sourceList.value;$('terrainFileBtn').disabled=false}
 }
 $('terrainFileBtn').onclick=()=>$('terrainFile').click()
 $('terrainFile').onchange=e=>{
  const files=[...e.target.files];e.target.value=''
  if(!files.length)return
  const file=files.find(f=>/\.nif$/i.test(f.name)),base=files.find(f=>/_bm\.cst$/i.test(f.name))
  if(!file||files.length!==(base?2:1)){readStatus.textContent='Elegí un NIF y opcionalmente su archivo _BM.cst.';return}
  importGround(file,base)
 }
 $('terrainCopy').onclick=()=>importGround(null)
 fetch('/terrain-import').then(r=>r.json()).then(rows=>{
  if(!rows.length)return
  $('packTerrains').hidden=false
  const updateSources=()=>{
   const select=$('terrainLinks')
   const ids=sourceList.value?rows.find(r=>String(r.id)===sourceList.value)?.sources||[]:[]
   select.replaceChildren(new Option('Sin tablas de Pack03',''),...ids.map(id=>new Option('NPC y portales del mapa '+id,id)))
   select.hidden=!ids.length
  }
  sourceList.onchange=updateSources
  const filter=()=>{
   const q=$('terrainSearch').value.trim().toLowerCase()
   const matches=rows.filter(row=>row.name.toLowerCase().includes(q))
   sourceList.replaceChildren(...matches.map(row=>new Option(row.name.split('\\').pop()+' · '+row.width+' × '+row.height+' · '+row.name,row.id)))
   updateSources()
   $('terrainCopy').disabled=importing||!matches.length
  }
  $('terrainSearch').oninput=filter;filter()
 }).catch(()=>{readStatus.textContent='Catálogo no disponible. Podés abrir un NIF local.'})
 let part
 for(const [id,value] of [['importItems','items'],['importRelief','relief']]){
  $(id).onclick=()=>{part=value;$('reuseFile').click()}
 }
 $('reuseFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{
   if(file.size>16777216)throw Error('El proyecto supera 16 MB.')
   const source=JSON.parse(await file.text())
   change(()=>{reuse(map,source,part);selected=null})
  }catch{message('No se pudo leer el proyecto de Bridge. Máximo 16 MB.')}
 }
 function sceneList(){
  const q=$('sceneSearch').value.trim().toLowerCase()
  const options=[]
  for(const o of map.items){
   const label=o.kind==='npc'?'NPC '+o.ref:o.kind==='portal'?'Portal → '+o.ref:kinds[o.kind]
   const title='#'+o.id+' · '+label+(o.nif?' · '+o.nif.split('\\').pop():'')
   if(!title.toLowerCase().includes(q))continue
   options.push(new Option(title,o.id,false,o.id===selected))
   if(options.length===150)break
  }
  $('sceneList').replaceChildren(...options)
  $('sceneFocus').disabled=!options.length
 }
 $('sceneSearch').oninput=sceneList
 $('sceneFocus').onclick=()=>{
  selected=Number($('sceneList').value);tool='select';$('brushMode').value=''
  if(!three)mode(true)
  render();view.focus(selected)
 }
 function render(){
  if(tool==='arrival'&&current()?.kind!=='portal')tool='select'
  sceneList()
  const painting=$('brushMode').value==='paint'
  $('paintSettings').hidden=!painting
  $('brushStrength').parentElement.hidden=painting
  $('brushTarget').parentElement.hidden=painting
  range()
  check=analyze(map,objects.length?new Set(objects.map(o=>o.nif)):null,refs)
  $('mapRefs').textContent=refs.maps?.size||refs.npcs?.size?
   'Referencias v487 · '+refs.maps.size+' mapas · '+refs.npcs.size+' NPC':'Sin tablas de referencia v487'
  $('terrainInfo').textContent=check.terrain.x+' × '+check.terrain.y+' vértices · Niveles compatibles por tamaño: '+(check.terrain.levels.map(v=>v.level).join(', ')||'ninguno')
  $('mapUndo').disabled=!history.length
  $('mapRedo').disabled=!future.length
  $('mapSize').textContent=map.width*map.step+' × '+map.height*map.step+' u'
  $('mapCount').textContent=map.items.length+' elementos'
  const fields=$('mapFields');fields.replaceChildren()
  field(fields,map,'name','Nombre','text')
  for(const [key,label] of [['id','ID de mapa'],['width','Columnas'],['height','Filas'],['step','Paso (u)']])field(fields,map,key,label)
  const tools=$('mapTools');tools.replaceChildren()
  for(const [kind,name] of Object.entries({select:'Seleccionar',...kinds})){
   const b=button(tools,name,()=>{$('brushMode').value='';tool=kind;render()})
   const dot=document.createElement('i');dot.style.background=palette[kind];b.prepend(dot)
   b.classList.toggle('picked',kind===tool&&!$('brushMode').value);b.dataset.kind=kind
  }
  const o=current(),props=$('mapProps')
  props.replaceChildren()
  $('mapSelection').textContent=o?kinds[o.kind]+' #'+o.id:'Selección'
  if(o){
   const pos=location(map,o)
   props.textContent='Centro · X '+pos.x.toFixed(2)+'   Y '+pos.y.toFixed(2)
   if(['prop','npc','portal'].includes(o.kind)){
    for(const axis of ['x','y']){
     const label=document.createElement('label'),input=document.createElement('input')
     label.textContent='Posición '+axis.toUpperCase()+' (u)'
     input.type='number';input.step='any';input.value=pos[axis].toFixed(3)
     input.onchange=()=>change(()=>{
      const size=axis==='x'?o.w:o.h
      const base=input.valueAsNumber/map.step-size/2
      o[axis]=Math.round(base);o['d'+axis]=base-o[axis]
     })
     label.append(input);props.append(label)
    }
   }
   field(props,o,'x','Columna');field(props,o,'y','Fila')
   if(['block','prop'].includes(o.kind)){
    field(props,o,'w','Ancho');field(props,o,'h','Alto')
   }
   if(o.kind==='npc')field(props,o,'ref','ID de NPC')
   if(o.kind==='portal'){
    field(props,o,'srcRadius','Radio de acceso (u)')
    field(props,o,'ref','ID destino')
    const dest=refs.maps?.get(o.ref)
    if(dest&&o.ref!==map.id){
     const hint=document.createElement('p')
     hint.textContent=dest.name+' · '+dest.width+' × '+dest.height+' u'
     props.append(hint)
    }
    field(props,o,'destX','X destino (u)');field(props,o,'destY','Y destino (u)')
    field(props,o,'destRadius','Radio de llegada (u)')
    const picking=tool==='arrival'
    const pick=button(props,picking?'Cancelar selección de llegada':'Marcar llegada en este mapa',()=>{
     tool=picking?'select':'arrival';$('brushMode').value='';render()
    })
    pick.disabled=!map.id
    if(picking)props.append('Hacé clic en el suelo para fijar la llegada. Se usará el ID de este mapa.')
    else if(!map.id)props.append('Asigná un ID al mapa para marcar una llegada local.')
    else if(o.ref===map.id)props.append('Violeta indica el acceso y dorado la llegada.')
   }
   if(['prop','npc','portal'].includes(o.kind)){
    const models=objects.filter(item=>o.kind==='npc'?item.group==='Npc':item.group==='Objeto'&&(o.kind==='portal'?item.portal===true:item.portal===undefined))
    if(o.kind==='portal'&&!models.some(item=>item.nif===o.nif)){
     const hint=document.createElement('p')
     hint.textContent=o.nif?'El modelo importado no está confirmado como portal normal. Elegí otro antes de generar el terreno.':'Elegí un modelo de portal para generar el terreno.'
     props.append(hint)
    }
    const list=document.createElement('select')
    list.setAttribute('aria-label',o.kind==='npc'?'Modelo NPC':o.kind==='portal'?'Modelo de portal':'Objeto NIF')
    list.add(new Option('Elegí un modelo',''))
    for(const item of models)list.add(new Option(item.name+' · '+(item.instance||item.id),item.nif))
    if(o.nif&&!models.some(item=>item.nif===o.nif))list.add(new Option(o.nif,o.nif))
    list.value=o.nif;list.style.maxWidth='100%'
    list.onchange=()=>change(()=>{o.nif=list.value})
    const search=document.createElement('input')
    search.type='search';search.placeholder='Buscar modelo o ID…';search.style.maxWidth='100%'
    search.oninput=()=>{
     const q=search.value.trim().toLowerCase()
     const matches=models.filter(x=>[x.name,x.id,x.instance,x.nif].join(' ').toLowerCase().includes(q))
     list.replaceChildren(new Option(matches.length+' modelos',''),...matches.map(x=>new Option(x.name+' · '+(x.instance||x.id),x.nif)))
     if(matches.some(x=>x.nif===o.nif))list.value=o.nif
    }
    props.append(search,list)
    if(o.kind==='npc')props.append('MapNpc guarda el ID, la posición y el giro. El modelo, la altura y la escala solo afectan la vista previa.')
    if(three&&o.nif)button(props,'Enfocar modelo',()=>view.focus(o.id))
    if(o.rotation)button(props,'Quitar giro importado',()=>change(()=>{delete o.rotation;o.yaw=0}))
    field(props,o,'z','Altura (u)');field(props,o,'yaw','Giro (°)');field(props,o,'scale','Escala')
    if(o.kind==='prop')field(props,o,'solid','Exigir colisión y bloquear en la grilla','checkbox')
    if(!objects.length)props.append('Conectá el catálogo para elegir un NIF.')
   }
   if(o.kind!=='spawn')button(props,'Duplicar elemento',()=>change(()=>{
    const copy={...o,id:1+Math.max(...map.items.map(v=>v.id))}
    if(copy.x+copy.w<map.width)copy.x++
    else if(copy.x>0)copy.x--
    map.items.push(copy);selected=copy.id
   }))
   button(props,'Eliminar elemento',()=>change(()=>{map.items=map.items.filter(v=>v.id!==o.id);selected=null}))
  }else props.textContent='Seleccioná un elemento en el plano para editar sus coordenadas.'
  const issues=$('mapIssues')
  issues.textContent=check.issues.length?'Avisos · '+check.issues.length:'Sin conflictos en la grilla'
  if(check.issues.length>100)issues.append(' · Primeros 100. El diagnóstico incluye todos.')
  for(const issue of check.issues.slice(0,100)){
   const b=button(issues,issue.text,()=>{selected=issue.id;$('brushMode').value='';tool='select';render()})
   if(!issue.id)b.disabled=true
  }
  draw()
 }
 function draw(){
  if(!dialog.open||!check)return
  if(three){view.update({map,check,objects,selected,tool,mask:$('showMask').checked?mask:null,revision,brush:$('brushMode').value,radius:$('brushRadius').valueAsNumber,reach:$('mapReach').checked});return}
  const viewport=$('mapViewport')
  scale=Math.min((viewport.clientWidth-24)/map.width,(viewport.clientHeight-24)/map.height)
  if(scale<=0)return
  const w=map.width*scale,h=map.height*scale,r=Math.min(devicePixelRatio,2)
  canvas.width=Math.round(w*r);canvas.height=Math.round(h*r)
  canvas.style.width=w+'px';canvas.style.height=h+'px'
  ctx.scale(r,r)
  const y=v=>h-v*scale
  ctx.fillStyle='#17212b';ctx.fillRect(0,0,w,h)
  if($('mapReach').checked){
   ctx.fillStyle='#18332f'
   check.prev.forEach((prev,i)=>{if(prev!==-1)ctx.fillRect(i%map.width*scale,y(Math.floor(i/map.width)+1),scale,scale)})
  }
  if(map.colors)map.colors.forEach((color,i)=>{
   ctx.fillStyle='#'+color.toString(16).padStart(6,'0')
   ctx.fillRect(i%map.width*scale,y(Math.floor(i/map.width)+1),scale,scale)
  })
  if(map.heights)for(let j=0;j<map.height;j++)for(let i=0;i<map.width;i++){
   const z=surface(map,i+.5,j+.5)/map.step
   ctx.fillStyle=z>0?'#d3bd82':'#447ae6';ctx.globalAlpha=Math.min(.8,Math.abs(z)*.35)
   ctx.fillRect(i*scale,y(j+1),scale,scale)
  }
  ctx.globalAlpha=1
  if(mask&&$('showMask').checked){ctx.imageSmoothingEnabled=false;ctx.drawImage(mask,0,0,w,h)}
  ctx.beginPath()
  for(let i=0;i<=map.width;i++){ctx.moveTo(i*scale,0);ctx.lineTo(i*scale,h)}
  for(let i=0;i<=map.height;i++){ctx.moveTo(0,y(i));ctx.lineTo(w,y(i))}
  ctx.strokeStyle='#68869942';ctx.lineWidth=1;ctx.stroke()
  const route=check.route(current())
  ctx.beginPath()
  for(const [x0,y0] of route)ctx.lineTo((x0+.5)*scale,y(y0+.5))
  ctx.strokeStyle='#79e7c0';ctx.lineWidth=2;ctx.stroke()
  for(const o of map.items){
   const x=o.x*scale,top=y(o.y+o.h),color=palette[o.kind]
   const width=o.w*scale,height=o.h*scale
   ctx.fillStyle=color;ctx.strokeStyle=color
   if(o.kind==='prop'||o.kind==='block'){
    ctx.fillStyle=color+(o.solid||o.kind==='block'?'8c':'30')
    ctx.fillRect(x,top,width,height);ctx.strokeRect(x,top,width,height)
   }else{
    ctx.beginPath();ctx.arc(x+scale/2,top+scale/2,scale*.38,0,Math.PI*2)
    if(o.kind==='portal')ctx.stroke();else ctx.fill()
   }
   if(o.id===selected&&o.kind==='portal'){
    const center=location(map,o)
    const radius=(px,py,r,color)=>{
     ctx.beginPath();ctx.arc(px*scale/map.step,y(py/map.step),r*scale/map.step,0,Math.PI*2)
     ctx.strokeStyle=color;ctx.stroke()
    }
    radius(center.x,center.y,o.srcRadius,palette.portal)
    if(o.ref&&o.ref===map.id)radius(o.destX,o.destY,o.destRadius,'#ffcf64')
   }
   if(o.id===selected){ctx.strokeStyle='#fff';ctx.strokeRect(x+1,top+1,width-2,height-2)}
  }
 }
 function point(e){
  const b=canvas.getBoundingClientRect()
  return [Math.floor((e.clientX-b.left)*map.width/b.width),map.height-1-Math.floor((e.clientY-b.top)*map.height/b.height)]
 }
 canvas.onpointerdown=e=>{
  if(e.button!==0)return
  const [x,y]=point(e)
  if(tool!=='select'){
   place(x,y)
   return
  }
  const o=map.items.findLast(v=>x>=v.x&&y>=v.y&&x<v.x+v.w&&y<v.y+v.h)
  selected=o?.id??null
  if(o){drag={x,y,id:o.id};canvas.setPointerCapture(e.pointerId)}
  render()
 }
 canvas.onpointermove=e=>{
  const [x,y]=point(e)
  $('mapCoords').textContent='X '+(x+.5)*map.step+' · Y '+(y+.5)*map.step
 }
 canvas.onpointercancel=()=>{drag=null}
 canvas.onpointerup=e=>{
  if(!drag)return
  const [x,y]=point(e),start=drag
  drag=null
  if(selected===start.id&&(x!==start.x||y!==start.y))change(()=>{current().x+=x-start.x;current().y+=y-start.y})
 }
 function download(name,data){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
 $('mapSave').onclick=()=>{download('Mapa-'+map.id+'.bridge.json',map);saved=JSON.stringify(map);message('Descarga solicitada. Conservá el JSON para reabrir el plano.')}
 const build=$('mapBuild'),result=$('mapBuildStatus')
 fetch('/terrain').then(r=>r.json()).then(data=>{
  build.disabled=!data.available
  result.textContent=data.available?'Genera NIF, CST, XML y EMR en una carpeta nueva. Los NPC y portales usan tablas parciales de prueba.':'El generador nativo requiere MapTool adaptado en el laboratorio local.'
 }).catch(()=>{result.textContent='No se pudo comprobar el generador local.'})
 build.onclick=async()=>{
  build.disabled=true
  const snapshot=JSON.stringify(map)
  result.textContent='Creando terreno y comprobando la reapertura en dos modos…'
  try{
   const response=await fetch('/terrain',{method:'POST',headers:{'Content-Type':'application/json','X-Bridge':'terrain'},body:JSON.stringify({map,terrainOnly:$('terrainOnly').checked,radius:$('mapRadius').valueAsNumber})})
   const data=await response.json()
   if(!response.ok)throw Error(data.error||'No se pudo generar el terreno.')
   if(snapshot===JSON.stringify(map))setMask(data)
   result.textContent='Mapa '+data.id+' · '+data.width+' × '+data.height+' · Reapertura verificada. '+(snapshot===JSON.stringify(map)?'':'El plano cambió durante la exportación. ')+(data.objects||data.walls?data.objects+' objetos · '+data.walls+' obstáculos · '+data.collisions+' contornos · '+data.blocked+' celdas EMR bloqueadas. ':'')+(data.npcs||data.portals?data.npcs+' NPC · '+data.portals+' portales. Tablas parciales de prueba. No reemplaces las del cliente. ':'')+(data.omitted?data.omitted+' elementos solo en el JSON. ':'')+'Sin instalar en DMO. Carpeta '+data.folder
  }catch(error){result.textContent=error.message}
  finally{build.disabled=false}
 }
 $('mapResurrection').onclick=()=>{
  try{
   const row=resurrectionTSV(map,$('mapRadius').valueAsNumber,objects.length?new Set(objects.map(o=>o.nif)):null,refs)
   download('BridgeResurrection.tsv',new Blob([row],{type:'text/tab-separated-values'}))
   message(refs.maps?.size?'Punto preparado para probar en MapTool.':'Punto preparado sin verificar el ID contra tablas locales.')
  }catch(error){message(error.message)}
 }
 $('mapReport').onclick=()=>download('Diagnostico-mapa-'+map.id+'.json',{mapa:map.name,id:map.id,terreno:check.terrain,cliente:'pendiente',servidor:'pendiente',mapasConsultados:refs.maps?.size||0,npcConsultados:refs.npcs?.size||0,avisos:check.issues,celdasAccesibles:check.reachable,elementos:map.items.map(o=>({...o,centro:location(map,o)}))})
 function restore(from,to){
  if(!from.length)return
  invalidateMask();to.push(JSON.stringify(map));map=JSON.parse(from.pop());selected=null;message();render()
 }
 $('mapUndo').onclick=()=>restore(history,future)
 $('mapRedo').onclick=()=>restore(future,history)
 $('mapNew').onclick=()=>change(()=>{map=emptyMap();$('brushMode').value='';tool='spawn';selected=null})
 $('mapLoad').onclick=()=>$('mapFile').click()
 $('mapFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{
   if(file.size>16*1024*1024)throw Error('El proyecto supera 16 MB.')
   const loaded=readMap(JSON.parse(await file.text()))
   change(()=>{map=loaded;$('brushMode').value='';selected=null;tool='select'})
   saved=JSON.stringify(loaded)
  }catch{message('No se pudo abrir el plano. Verificá la versión, el formato y los límites de 16 MB y 128 × 128 celdas.')}
 }
 $('mapReach').onchange=draw
 $('mapClose').onclick=()=>dialog.close()
 $('mapsEditor').onclick=async()=>{
  pause();objects=catalog();dialog.showModal();render()
  if(!loaded)try{
   const data=await fetch('/map-references').then(r=>r.json())
   refs.maps=new Map(data.maps.map(m=>[m.id,m]))
   refs.npcs=new Set(data.npcs)
   loaded=true
   if(dialog.open&&!dialog.contains(document.activeElement.closest('input,select')))render()
  }catch{message('No se pudieron consultar las referencias locales.')}
 }
 new ResizeObserver(draw).observe($('mapViewport'))
 window.addEventListener('beforeunload',e=>{if(JSON.stringify(map)!==saved){e.preventDefault();e.returnValue=true}})
}
