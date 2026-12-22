import {readMap,emptyMap,analyze,kinds,addPoint,location,resurrectionTSV,sculpt,reuse,surface,tint,paintTexture,addReturn,canStand,portalAt,crossPortal,valleyMap,floorParts,repeatFloor,paintObstacles,populateObjects,matchesTheme} from './map-model.js'

import {createMapView,createResourcePreview,resourceFootprint} from './map-3d.js'
import {composeTerrain,readPaintTile,previewInventoryIcon} from './map-terrain-detail.js'
import {initMobSpawns} from './mob-spawns.js'
export function initMapEditor(catalog,pause,load,dispose){
 const $=id=>document.getElementById(id)
 const dialog=$('mapDialog'),canvas=$('mapCanvas'),ctx=canvas.getContext('2d')
 const palette={select:'#b5c2d0',spawn:'#5ae4c1',npc:'#f1c573',portal:'#b29bff',prop:'#79bcfa',block:'#dc8377'}
 const history=[],future=[],refs={}
 let mask=null,collisionMask=null,revision=0,mobPoint=null,mobsForMap=()=>[]
 const navStatus=$('navStatus')
 function navigationStatus(mode){
  navStatus.dataset.mode=mode
  navStatus.textContent=mode==='emr-original'?'Colisión: EMR del juego':mode==='emr'?'Colisión: EMR exportado':mode==='partial'?'Colisión: EMR parcial, recorrido estimado':'Colisión: grilla estimada'
  navStatus.title='Una zona sin marcar no garantiza un camino transitable en DMO.'
 }
 navigationStatus('estimate')
 function cellNavigation(x,y){
  if(x<0||y<0||x>=map.width||y>=map.height)return ''
  if(check.blocked.painted?.[y*map.width+x])return ' · Bloqueo pintado'
  const free=canStand(map,check.blocked,collisionMask,(x+.5)*map.step,(y+.5)*map.step)
  if(collisionMask)return free?' · Sin bloqueo EMR':' · Bloqueado (EMR)'
  return free?' · Sin confirmar':' · Obstáculo (grilla)'
 }
 function invalidateMask(){
  mask=null;collisionMask=null;revision++;navigationStatus('estimate')
  $('maskControl').hidden=true;$('showMask').checked=false
 }
 function setMask(data){
  const step=data.step||100,columns=Math.ceil(data.width/step),rows=Math.ceil(data.height/step)
  if(!Number.isInteger(step)||step<1||step>10000||data.width!==map.width*map.step||data.height!==map.height*map.step||
     columns<=0||rows<=0||columns*rows>32*1024*1024){invalidateMask();return}
  const bits=atob(data.mask)
  if(bits.length!==Math.ceil(columns*rows/8)){invalidateMask();return}
  collisionMask=data.omitted?null:{step,bytes:Uint8Array.from(bits,c=>c.charCodeAt(0))}
  navigationStatus(collisionMask?(data.source==='original'?'emr-original':'emr'):'partial')
  const c=document.createElement('canvas'),shrink=Math.max(1,columns/2048,rows/2048)
  c.width=Math.ceil(columns/shrink);c.height=Math.ceil(rows/shrink)
  const g=c.getContext('2d'),pixels=g.createImageData(c.width,c.height)
  for(let j=0;j<c.height;j++)for(let i=0;i<c.width;i++){
   const k=Math.floor(j*rows/c.height)*columns+Math.floor(i*columns/c.width)
   if(!(bits.charCodeAt(k>>3)&(1<<(k&7))))continue
   const offset=((c.height-1-j)*c.width+i)*4
   pixels.data[offset]=255;pixels.data[offset+1]=46;pixels.data[offset+2]=51;pixels.data[offset+3]=185
  }
  g.putImageData(pixels,0,0)
  mask=c;revision++;$('maskControl').hidden=false;$('showMask').checked=data.source!=='original';draw()
 }
 $('showMask').onchange=draw
 function remember(snapshot,changesNavigation=true){
  if(changesNavigation)invalidateMask()
  history.push(snapshot);future.length=0
  while(history.length>1&&(history.length>50||history.reduce((sum,s)=>sum+s.length,0)>32000000))history.shift()
  $('mapRedo').disabled=true
 }

 const blockBrush=()=>['block-paint','block-erase'].includes($('brushMode').value)
 let blockStroke
 function drawBlocked(p,first){
  if(first||!blockStroke)blockStroke={before:JSON.stringify(map),previous:null,recorded:false}
  const prev=blockStroke.previous
  blockStroke.previous={x:p.u,y:p.v}
  try{
   if(!paintObstacles(map,p.u,p.v,$('brushRadius').valueAsNumber,$('brushMode').value==='block-paint',prev))return
   if(!blockStroke.recorded){remember(blockStroke.before,navStatus.dataset.mode==='emr');blockStroke.recorded=true}
   check=analyze(map,objects.length?new Set(objects.map(o=>o.nif)):null,refs)
   $('mapCount').textContent=map.items.length+' elementos'
   $('mapUndo').disabled=false
   overviewStamp=''
   draw()
  }catch(e){message(e.message)}
 }
 let loaded=false,three=false,view
 function mode(on){
  if(!on&&!blockBrush())$('brushMode').value=''
  three=on
  canvas.hidden=on
  $('mapWorld').hidden=!on
  $('mapFit').hidden=!on
  $('worldStatus').hidden=!on
  if(!on)$('mapPreload').hidden=true
  $('markerControl').hidden=!on
  $('mapDimension').textContent=on?'Ver 2D':'Editar en 3D'
  if(on&&!view)view=createMapView($('mapWorld'),palette,load,dispose,{
   target(x,y){updateMini(x,y)},
   select(id){selected=id;render()},
   place,
   enter(p){if(!walk)return startWalk(null,{x:p.u*map.step,y:p.v*map.step})},
   captureChanged(locked){if(!locked){queuedWalk=null;if(walk)stopWalk()}else if(walk)showWalk()},
   move(id,pos){change(()=>Object.assign(map.items.find(o=>o.id===id),pos))},
   coords(x,y,z){$('mapCoords').textContent='X '+(x+.5)*map.step+' · Y '+(y+.5)*map.step+' · Z '+z+cellNavigation(x,y)},
   paintEnd(){if(blockBrush())render()},
   paint(p,first){
    if(blockBrush())return drawBlocked(p,first)
    try{
     const before=first?JSON.stringify(map):null
     if($('brushMode').value==='paint')tint(map,p.u,p.v,$('brushRadius').valueAsNumber,parseInt($('brushColor').value.slice(1),16),$('brushOpacity').valueAsNumber)
     else if(['texture','texture-erase'].includes($('brushMode').value)){
      const file=$('brushMode').value==='texture'?$('terrainPaintTexture').value:null
      if(file==='')throw Error('Elegí una textura de piso primero.')
      if(!paintTexture(map,p.u,p.v,$('brushRadius').valueAsNumber,file,$('brushOpacity').valueAsNumber))return
     }
     else sculpt(map,p.u,p.v,$('brushMode').value,$('brushRadius').valueAsNumber,$('brushStrength').valueAsNumber,$('brushTarget').valueAsNumber)
     if(first){remember(before,!['paint','texture','texture-erase'].includes($('brushMode').value));$('mapUndo').disabled=false}
     overviewStamp=''
     message();range();draw()
    }catch(e){message(e.message)}
   },
   status(n,m,remaining,total,failed,floors,npcHeights,occluders){
    const status=$('worldStatus'),loading=$('mapPreload')
    if(remaining&&total){
     const done=total-remaining,bar=$('mapPreloadProgress')
     bar.max=total;bar.value=done
     $('mapPreloadCount').textContent=done+' / '+total+' modelos'
     loading.style.setProperty('--load-at',Math.round(done*100/total)+'%')
     loading.hidden=false
    }else loading.hidden=true
    status.textContent=(remaining?'Precargando '+(total-remaining)+'/'+total+' modelos':n+' NIF · '+m+(m===1?' marcador':' marcadores'))+(failed?' · '+failed+' sin modelo':'')
    status.dataset.remaining=remaining;status.dataset.models=n;status.dataset.failed=failed
    if(occluders)status.textContent+=' · '+occluders+' auxiliares ocultos'
    status.dataset.occluders=occluders
    status.dataset.floorObjects=floors
    status.dataset.npcGround=JSON.stringify([...npcHeights])
    if(!remaining&&queuedWalk){
     const next=queuedWalk;queuedWalk=null
     queueMicrotask(()=>{if(dialog.open&&three&&!walk&&map===next.map)startWalk(map.items.find(o=>o.id===next.id),next.point)})
    }
   }
  })
  if(!on)view?.hide()
  draw()
 }
 $('markersOnly').onchange=draw
 $('mapDimension').onclick=()=>mode(!three)
 $('mapFit').onclick=()=>view?.fit()
 dialog.addEventListener('close',()=>{if(walk)stopWalk();view?.hide()})
 let map=emptyMap(),tool='spawn',selected=null,drag=null,scale=1,check,objects=[],saved=JSON.stringify(map)
 let baseSource=null,baseStamp='',baseCanvas=null
 function setBasePreview(data,next){
  baseSource=null;baseStamp='';baseCanvas=null
  if(!data||!next.colors)return
  if(data instanceof HTMLCanvasElement){
   baseSource={identity:next.baseTerrain,image:data,width:next.width,height:next.height,step:next.step,colors:next.colors.slice()}
   return
  }
  const {width,height,rgb}=data
  if(!Number.isInteger(width)||width<1||width>1024||!Number.isInteger(height)||height<1||height>1024)return
  const bytes=atob(rgb)
  if(bytes.length!==width*height*3)return
  const image=document.createElement('canvas');image.width=width;image.height=height
  const g=image.getContext('2d'),p=g.createImageData(width,height)
  for(let i=0;i<width*height;i++){
   p.data[4*i]=bytes.charCodeAt(3*i);p.data[4*i+1]=bytes.charCodeAt(3*i+1)
   p.data[4*i+2]=bytes.charCodeAt(3*i+2);p.data[4*i+3]=255
  }
  g.putImageData(p,0,0)
  baseSource={identity:next.baseTerrain,image,width:next.width,height:next.height,step:next.step,colors:next.colors.slice()}
 }

 const paintFiles=new Map()
 let paintCatalogRequest

 let textureRows=[],paintPage=0
 const paintGallery=$('terrainPaintGallery'),paintSearch=$('terrainPaintSearch'),paintSelect=$('terrainPaintTexture')
 function searchPaintTiles(){
  const query=paintSearch.value.trim().toLowerCase()
  const hits=textureRows.filter(t=>{
   const road=/asphalt|road|street|pavement|crosswalk/i.test(t.file)?' asfalto pavimento calle':''
   const grass=/grass/i.test(t.file)?' pasto césped':'',sand=/sand/i.test(t.file)?' arena':''
   const snow=/snow/i.test(t.file)?' nieve':'',rock=/rock|stone/i.test(t.file)?' piedra roca':''
   const dirt=/dirt|mud|soil/i.test(t.file)?' tierra barro':''
   return matchesTheme(t.file,$('terrainPaintTheme').value)&&(t.file.toLowerCase()+road+grass+sand+snow+rock+dirt).includes(query)
  })
  const per=8
  paintPage=Math.min(paintPage,Math.max(0,Math.ceil(hits.length/per)-1))
  paintGallery.replaceChildren()
  for(const t of hits.slice(paintPage*per,(paintPage+1)*per)){
   const button=document.createElement('button'),thumb=document.createElement('canvas'),name=document.createElement('span')
   button.type='button';button.className='paintTile';button.title=t.file
   button.setAttribute('aria-label','Elegir '+t.name)
   thumb.width=thumb.height=48;name.textContent=t.name
   button.append(thumb,name);paintGallery.append(button)
   const current=paintImage(t.file)
   const show=img=>{if(img&&thumb.isConnected)thumb.getContext('2d').drawImage(img,0,0,48,48)}
   if(current)show(current)
   else paintFiles.get(t.file)?.loading.then(()=>show(paintFiles.get(t.file)?.image))
   button.onclick=()=>{
    paintSelect.value=t.file;paintSelect.onchange()
    for(const b of paintGallery.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===button))
   }
   button.setAttribute('aria-pressed',String(paintSelect.value===t.file))
  }
  $('terrainPaintPrev').disabled=paintPage===0;$('terrainPaintNext').disabled=(paintPage+1)*per>=hits.length
  $('terrainPaintRange').textContent=hits.length?(paintPage*per+1)+'–'+Math.min(hits.length,(paintPage+1)*per)+' de '+hits.length:'Sin coincidencias'
 }
 paintSearch.oninput=$('terrainPaintTheme').onchange=()=>{paintPage=0;searchPaintTiles()}
 $('terrainPaintPrev').onclick=()=>{paintPage--;searchPaintTiles()}
 $('terrainPaintNext').onclick=()=>{paintPage++;searchPaintTiles()}
 function fillPaintTextures(){
  if(paintCatalogRequest)return paintCatalogRequest
  const select=$('terrainPaintTexture'),note=$('terrainPaintNote')
  note.textContent='Buscando las texturas originales de piso…'
  paintCatalogRequest=fetch('/terrain-materials').then(r=>{
   if(!r.ok)throw Error('No se pudo leer el catálogo.')
   return r.json()
  }).then(({items})=>{
   select.replaceChildren(new Option('Elegí una textura',''))
   for(const o of items)select.append(new Option(o.name,o.file))
   textureRows=items;searchPaintTiles()
   note.textContent=items.length?items.length+' texturas originales de piso. Se guardan en el plano; exportación DMO pendiente.':'No hay texturas de piso disponibles en el cliente conectado.'
  }).catch(e=>{note.textContent=e.message;paintCatalogRequest=null})
  return paintCatalogRequest
 }
 function paintImage(file){
  if(!paintFiles.has(file)){
   if(paintFiles.size>=48){
    const old=[...paintFiles.keys()].find(p=>!map.texturePaint?.palette.includes(p))
    if(old)paintFiles.delete(old)
   }
   const entry={}
   paintFiles.set(file,entry)
   entry.loading=readPaintTile(file).then(image=>{
    entry.image=image
    const preview=$('terrainPaintPreview')
    if($('terrainPaintTexture').value===file){
     preview.getContext('2d').clearRect(0,0,preview.width,preview.height)
     preview.getContext('2d').drawImage(image,0,0,preview.width,preview.height)
    }
    draw()
   }).catch(e=>{entry.failed=true;if($('terrainPaintTexture').value===file)$('terrainPaintNote').textContent=e.message})
  }
  return paintFiles.get(file).image
 }
 $('terrainPaintTexture').onchange=()=>{
  const canvas=$('terrainPaintPreview'),file=$('terrainPaintTexture').value,g=canvas.getContext('2d')
  g.clearRect(0,0,canvas.width,canvas.height)
  if(!file)return
  const image=paintImage(file)
  if(image)g.drawImage(image,0,0,canvas.width,canvas.height)
 }
 function floorImage(){
  const original=baseSource?.identity===map.baseTerrain&&baseSource?.width===map.width&&baseSource.height===map.height&&baseSource.step===map.step&&map.colors?baseSource:null
  const paint=map.texturePaint?.cells.some(Boolean)?map.texturePaint:null
  if(!original&&!paint){baseStamp='';return null}
  const tiles=paint?.palette.map(paintImage)||[]
  const stamp=JSON.stringify([map.width,map.height,map.colors,paint,tiles.map(Boolean)])
  if(baseCanvas&&stamp===baseStamp)return baseCanvas
  const c=document.createElement('canvas'),image=original?.image
  const unit=1024/Math.max(map.width,map.height)
  c.width=paint?Math.max(image?.width||0,Math.round(map.width*unit)):image.width
  c.height=paint?Math.max(image?.height||0,Math.round(map.height*unit)):image.height
  const g=c.getContext('2d')
  if(image)g.drawImage(image,0,0,c.width,c.height)
  else{g.fillStyle='#20303e';g.fillRect(0,0,c.width,c.height)}
  for(let i=0;i<map.width*map.height;i++){
   const color=map.colors?.[i],code=paint?.cells[i]||0,tile=tiles[(code>>8)-1]
   if(!tile&&(color===undefined||color===original?.colors[i]))continue
   const x=i%map.width,y=map.height-1-Math.floor(i/map.width)
   const x0=Math.floor(x*c.width/map.width),x1=Math.floor((x+1)*c.width/map.width)
   const y0=Math.floor(y*c.height/map.height),y1=Math.floor((y+1)*c.height/map.height)
   if(color!==undefined&&color!==original?.colors[i]){
    g.fillStyle='#'+color.toString(16).padStart(6,'0');g.fillRect(x0,y0,x1-x0,y1-y0)
   }
   if(tile){g.globalAlpha=(code&255)/255;g.drawImage(tile,x0,y0,x1-x0,y1-y0);g.globalAlpha=1}
  }
  baseStamp=stamp;baseCanvas=c
  return c
 }
 const current=()=>map.items.find(o=>o.id===selected)
 function place(x,y,u=x+.5,v=y+.5){
  if(tool==='populate')return placePopulation(x,y)
  change(()=>{
   if(tool==='return'){
    const other=addReturn(map,current(),x,y,check)
    selected=other.id
   }else if(tool==='arrival'){
    const o=current()
    if(o?.kind!=='portal'||!map.id)throw Error('Seleccioná un portal y asigná un ID al mapa.')
    o.ref=map.id
    o.destX=Math.min(map.width*map.step-1,Math.round(u*map.step))
    o.destY=Math.min(map.height*map.step-1,Math.round(v*map.step))
   }else{
    const o=addPoint(map,tool,x,y)
    selected=o.id
    if(!library.hidden)o.nif=libraryModel.value
    if(tool==='prop')configureMapEffect(o)
    if(tool==='npc'&&chosenNpc&&o.nif===chosenNpc.nif)applyNpc(o,chosenNpc.id)
    if(!library.hidden&&$('repeatModel').checked)return
   }
   tool='select'
  })
 }
 function message(text=''){$('mapAlert').textContent=text;$('mapAlert').hidden=!text}
 function button(parent,title,fn){
  const b=document.createElement('button');b.textContent=title;b.onclick=fn;parent.append(b);return b
 }
 function clearStockCopy(){stockImport=null;$('saveOriginalTerrainCopy').hidden=true}
 function deleteSelection(){
  const o=current()
  if(!o||walk||queuedWalk)return
  change(()=>{map.items=map.items.filter(v=>v.id!==o.id);selected=null})
 }
 $('mapDelete').onclick=deleteSelection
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
   if(obj===map&&(map.heights||map.colors||map.texturePaint)&&['width','height'].includes(key)&&value!==obj[key]){
    if(!Number.isInteger(value)||value<4||value>128)throw Error('Elegí una dimensión de 4 a 128 celdas.')
    const w=key==='width'?value:map.width,h=key==='height'?value:map.height
    if(map.texturePaint){
     const cells=Array(w*h).fill(0)
     for(let y=0;y<Math.min(h,map.height);y++)for(let x=0;x<Math.min(w,map.width);x++)cells[y*w+x]=map.texturePaint.cells[y*map.width+x]
     map.texturePaint.cells=cells
    }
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
   if(obj.kind==='npc'&&key==='ref')applyNpc(obj,value)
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
  if($('brushMode').value&&!three&&!blockBrush())mode(true)
  render()
 }
 const sourceList=$('terrainSource'),readStatus=$('terrainRead')
 let importing=false,stockImport=null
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
   const next=readMap(data.terrainOriginal?{...data.map,baseTerrain:data.terrainOriginal}:data.map)
   if(file)next.name=file.name.replace(/\.nif$/i,'').slice(0,80)
   const canon=s=>s.toLowerCase().replace(/^\.\\/,'')
   const aliases=new Map(objects.map(o=>[canon(o.nif),o.nif]))
   for(const item of next.items)item.nif=aliases.get(canon(item.nif))||item.nif
   let floorDetail=null
   if(data.detailPreview&&!file)try{floorDetail=await composeTerrain(data.detailPreview,params.get('id'))}catch{}
   if(previous!==JSON.stringify(map))throw Error('El plano cambió durante la lectura. Volvé a importar.')
   setBasePreview(floorDetail||data.basePreview,next)
   $('mapViewport').dataset.floorDetail=floorDetail?'composed':data.basePreview?'base':'none'
   change(()=>{map=next;selected=null;tool='select';$('brushMode').value=''})
   stockImport=file||!include?null:{terrain:Number(params.get('id')),map:readMap(JSON.parse(JSON.stringify(next))),templates:new Map(data.copyTemplates||[])}
   $('saveOriginalTerrainCopy').hidden=!stockImport
   if(data.navigation)setMask(data.navigation)
   if(dialog.open){mode(true);view.fit()}
   const links=data.links
   const detail=links?(links.warning?links.warning+' ':'')+'Pack03 #'+links.source+' · '+links.npcs+' NPC'+(links.npcUnresolved?' ('+links.npcUnresolved+' sin modelo en el catálogo)':'')+' · '+links.portals+' portales normales · '+links.special+' viajes especiales y '+(links.skipped-links.special)+' registros incompatibles omitidos. ':''
   readStatus.textContent=next.name+' · '+detail+(data.colorWarning||(floorDetail?'Capas de piso originales combinadas. ':data.basePreview?'Solo textura base CST. ':'Sin capa CST. '))+(data.stride===1?'Cuadrícula original.':'Un vértice cada '+data.stride+' por eje.')+' '+next.items.length+' objetos. '+(data.stats.outside+data.stats.invalid+(data.stats.skippedPaths||0))+' registros fuera de límites o incompatibles. Elegí un ID nuevo y colocá la aparición.'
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
  const updateSources=choice=>{
   const select=$('terrainLinks'),row=rows.find(r=>String(r.id)===sourceList.value)
   const ids=row?.sources||[],labels=new Map((row?.sourceLabels||[]).map(s=>[s.id,s.name]))
   select.replaceChildren(new Option('Sin tablas de Pack03',''),...ids.map(id=>new Option((labels.get(id)||'Mapa')+' #'+id+' · NPC y portales',id)))
   if(ids.includes(choice))select.value=String(choice)
   select.hidden=!ids.length
  }
  sourceList.onchange=()=>updateSources()
  const filter=()=>{
   const q=$('terrainSearch').value.trim().toLowerCase()
   const exact=/^#?\d+$/.test(q)?Number(q.replace('#','')):null
   const byId=exact===null?[]:rows.filter(row=>row.sources.includes(exact))
   const matches=byId.length?byId:rows.filter(row=>row.name.toLowerCase().includes(q)||(row.sourceLabels||[]).some(s=>(s.name+' '+s.code).toLowerCase().includes(q)))
   sourceList.replaceChildren(...matches.map(row=>new Option(row.name.split('\\').pop()+' · '+row.width+' x '+row.height+' · '+row.name,row.id)))
   updateSources(exact)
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
 const library=$('mapLibrary'),libraryModel=$('libraryModel'),query=$('libraryQuery')
 let libraryKind='',page=0
 const pageSize=100
 let chosenNpc=null,resourcePage=0,resourceResults=[],resourceVersion=0
 const resourceLimit=60,resourcePanel=$('resourcePanel')
 function applyNpc(o,id){
  const a=refs.npcAssets?.get(id)
  o.ref=id
  delete o.npcModel;delete o.npcName
  if(a?.model)Object.assign(o,{npcModel:a.model,npcName:a.name})
  o.nif=a?.nif||''
 }

 let resourcePreviewVersion=0,previewVisible=true,previewTimer=null,previewBusy=false,previewWanted=null
 const resourceCanvas=$('resourceIcon'),resourceModel=$('resourceModelPreview'),resourceStatus=$('resourcePreviewInfo')
 const previewPanel=$('resourcePreviewPanel'),previewToggle=$('resourcePreview')
 const resourceViewer=createResourcePreview(resourceModel,load,dispose,text=>{resourceStatus.textContent=text})

 const previewLarge=$('resourcePreviewLarge'),previewExpand=$('resourcePreviewExpand')
 $('resourcePreviewReduce').onclick=()=>previewLarge.close()
 previewExpand.onclick=()=>{
  if(!previewVisible||previewLarge.open)return
  $('resourcePreviewLargeBody').append(previewPanel)
  previewLarge.showModal()
 }
 previewLarge.addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation()})
 previewLarge.addEventListener('close',()=>{
  previewExpand.after(previewPanel)
  if(dialog.open&&resourcePanel.open)previewExpand.focus({preventScroll:true})
 })
 dialog.addEventListener('close',()=>{if(previewLarge.open)previewLarge.close()})
 function clearResourcePreview(){
  resourcePreviewVersion++;clearTimeout(previewTimer);previewTimer=null;previewWanted=null
  resourceViewer.clear();resourceCanvas.hidden=true
  delete resourceCanvas.dataset.item
 }
 function updateResourcePreview(){
  clearResourcePreview()
  previewPanel.hidden=!previewVisible
  previewExpand.disabled=!previewVisible
  previewToggle.textContent=previewVisible?'Ocultar vista previa':'Mostrar vista previa'
  previewToggle.setAttribute('aria-expanded',String(previewVisible))
  if(!dialog.open||!resourcePanel.open||!previewVisible)return
  const r=resourceResults[$('resourceResults').selectedIndex]
  resourceStatus.textContent=r?'Preparando vista previa de '+r.name+'…':'Elegí un recurso para verlo acá.'
  if(r){
   previewWanted=r
   previewTimer=setTimeout(()=>{previewTimer=null;showResourcePreview()},150)
  }
 }
 async function showResourcePreview(){
  if(previewBusy||previewTimer||!previewWanted)return
  previewBusy=true
  const r=previewWanted,stamp=resourcePreviewVersion
  previewWanted=null
  try{
   if(r.kind==='inventory'){
    const temp=document.createElement('canvas');temp.width=resourceCanvas.width;temp.height=resourceCanvas.height
    await previewInventoryIcon(r.icon,temp)
    if(stamp!==resourcePreviewVersion)return
    const g=resourceCanvas.getContext('2d');g.clearRect(0,0,resourceCanvas.width,resourceCanvas.height);g.drawImage(temp,0,0)
    resourceCanvas.hidden=false;resourceCanvas.dataset.item=String(r.id);resourceStatus.textContent='Ícono original del inventario.'
   }else{
    const item=objects.find(o=>r.kind==='npc'?String(o.id)===String(r.model):o.nif===r.nif)
    if(item)await resourceViewer.show(r,item)
    else resourceStatus.textContent='Este recurso no tiene un modelo disponible en el cliente conectado.'
   }
  }catch(e){if(stamp===resourcePreviewVersion)resourceStatus.textContent=e.message}
  finally{previewBusy=false;showResourcePreview()}
 }
 dialog.addEventListener('close',clearResourcePreview)
 previewToggle.onclick=()=>{previewVisible=!previewVisible;updateResourcePreview()}

 let population=null

 async function placePopulation(x,y){
  const job=population
  if(!job||job.busy)return
  if(!job.start){
   job.start={x,y};message('Primera esquina: '+x+', '+y+'. Marcá la esquina opuesta.');return
  }
  job.busy=true
  const n=$('resourcePopulateCount').valueAsNumber
  const vary=$('resourcePopulateVariation').checked
  const snapshot=JSON.stringify(map)
  const nativeMask=collisionMask,blocked=check.blocked
  message('Midiendo los objetos para no encimarlos…')
  const allFloor=new Set(map.items.flatMap(o=>o.basePick?floorParts(map,o.id).map(v=>v.id):[]))
  const solidAssets=map.items.filter(o=>(o.kind==='prop'||o.kind==='npc'||o.kind==='portal')&&o.nif&&!allFloor.has(o.id))
  const models=new Map()
  try{
   const files=new Set([job.nif,...solidAssets.map(o=>o.nif)])
   if(files.size>64)throw Error('Hay más de 64 modelos distintos. Usá un plano más liviano para medirlos sin tirones.')
   for(const nif of files){
    if(population!==job||!dialog.open)return
    const item=objects.find(o=>o.nif===nif)
    if(!item)throw Error('No se puede medir '+nif.split('\\').at(-1)+'. No se colocó nada.')
    let d
    try{d=await load(item);models.set(nif,{...resourceFootprint(d),toolScale:item.toolScale||1})}
    catch{throw Error('No se puede medir '+item.name+'. No se colocó nada.')}
    finally{if(d)dispose(d)}
   }
   if(population!==job||tool!=='populate'||!dialog.open)return
   if(snapshot!==JSON.stringify(map))throw Error('El plano cambió mientras se medían los objetos. Volvé a marcar la zona.')
   const existing=solidAssets.map(o=>{
    const bounds=models.get(o.nif),p=location(map,o)
    return {...p,r:(o.rotation?bounds.sphere:bounds.radius)*o.scale*(o.kind==='npc'?bounds.toolScale:1)}
   })
   let added=0
   change(()=>{
    added=populateObjects(map,job.nif,{x0:job.start.x,y0:job.start.y,x1:x,y1:y},n,{vary,existing,
     footprint:models.get(job.nif).radius,free:(i,j)=>canStand(map,blocked,nativeMask,(i+.5)*map.step,(j+.5)*map.step)}).length
    population=null;tool='select';selected=null
   })
   if(added)message('Colocados '+added+' de '+n+' sin encimarlos. Ctrl+Z deshace toda la acción.'+(added>256?' Probá Recorrer y revisá el rendimiento antes de sumar más.':''))
   else job.start=null
  }catch(e){if(population===job){message(e.message);job.start=null}}
  finally{job.busy=false}
 }
 $('resourcePopulate').onclick=()=>{
  const r=resourceResults[$('resourceResults').selectedIndex]
  if(r?.kind!=='prop'||!r.nif||r.mapFloor)return
  const count=$('resourcePopulateCount').valueAsNumber
  if(!Number.isSafeInteger(count)||count<1||count>8192)return message('Elegí entre 1 y 8192 objetos.')
  population={nif:r.nif,start:null}
  tool='populate';selected=null;$('brushMode').value='';render()
  message('Poblar '+r.name+': marcá dos esquinas de la zona sobre el mapa. Escape cancela.')
 }
 function setResourceResults(rows,total,available=true){
  resourceResults=rows
  const list=$('resourceResults'),start=resourcePage*resourceLimit
  list.replaceChildren(...rows.map((r,i)=>new Option(r.name+' #'+r.id+' | '+(r.kind==='inventory'?'Ítem':r.kind==='effect'?(r.mapEffect?'Partículas':'Animación'):kinds[r.kind]),i)))
  if(rows.length)list.selectedIndex=0
  $('resourcePrev').disabled=resourcePage===0;$('resourceNext').disabled=start+rows.length>=total
  function selected(){
   const r=rows[list.selectedIndex]
   updateResourcePreview()
   $('resourcePopulateControls').hidden=!(r?.kind==='prop'&&r.nif&&!r.mapFloor)
   $('resourcePlace').disabled=!r||r.kind==='inventory'||r.kind==='actor'||!r.nif
   $('resourceInfo').textContent=(!available?'ItemList.xml no disponible en el laboratorio.':total?(start+1)+'–'+(start+rows.length)+' de '+total:'Sin resultados')+
    (r?.kind==='inventory'?' | Ícono '+r.icon+'. Consultable; no es un objeto de terreno.':r&&!r.nif?' | Modelo no disponible.':'')
  }
  list.onchange=selected;selected()
 }
 async function searchResources(reset=false){
  if(reset)resourcePage=0
  const version=++resourceVersion,kind=$('resourceKind').value,q=$('resourceQuery').value.trim().toLowerCase(),theme=$('resourceTheme').value
  if(kind==='inventory'){
   setResourceResults([],0)
   try{
    const url=new URLSearchParams({q,theme,offset:String(resourcePage*resourceLimit)})
    const r=await fetch('/map-inventory?'+url).then(r=>r.json())
    if(version===resourceVersion)setResourceResults(r.items.map(item=>({...item,kind:'inventory'})),r.total,r.available)
   }catch{if(version===resourceVersion)setResourceResults([],0,false)}
   return
  }
  const rows=[]
  if(kind==='all'||kind==='npc')for(const n of refs.npcAssets?.values()||[])rows.push({...n,name:n.name||'NPC',kind:'npc'})
  if(kind==='actor')for(const o of objects)if(['Digimon','Tamer'].includes(o.group))rows.push({...o,kind:'actor'})
  for(const o of objects){
   if(o.group!=='Objeto')continue
   const k=o.portal===true?'portal':o.portal===undefined&&(o.mapEffect||o.mapMotion)?'effect':'prop'
   if(kind!=='all'&&kind!==k&&!(kind==='floor'&&k==='prop'&&o.mapFloor))continue
   rows.push({...o,id:o.instance||o.id,kind:k})
  }
  const exact=/^\d+$/.test(q)?rows.filter(r=>String(r.id)===q):[]
  const matches=(exact.length?exact:rows.filter(r=>[r.name,r.id,r.nif,r.model].join(' ').toLowerCase().includes(q))).filter(r=>matchesTheme(r.name+' '+(r.nif||''),theme))
  const start=resourcePage*resourceLimit
  setResourceResults(matches.slice(start,start+resourceLimit),matches.length)
 }
 resourcePanel.ontoggle=()=>{if(resourcePanel.open)searchResources(true);else clearResourcePreview()}
 $('resourceKind').onchange=$('resourceTheme').onchange=$('resourceQuery').oninput=()=>searchResources(true)
 $('resourcePrev').onclick=()=>{resourcePage=Math.max(0,resourcePage-1);searchResources()}
 $('resourceNext').onclick=()=>{resourcePage++;searchResources()}
 $('resourcePlace').onclick=()=>{
  const r=resourceResults[$('resourceResults').selectedIndex]
  if(!r?.nif||r.kind==='inventory'||r.kind==='actor')return
  tool=r.kind==='effect'?'prop':r.kind;chosenNpc=r.kind==='npc'?r:null;$('brushMode').value=''
  if(r.kind==='effect')$('mapAnimate').checked=true
  render()
  if(![...libraryModel.options].some(x=>x.value===r.nif))libraryModel.add(new Option(r.name,r.nif))
  libraryModel.value=r.nif
  $('resourceInfo').textContent='Hacé clic en el suelo para colocar '+r.name+'.'
 }
 $('resourceResults').ondblclick=()=>{if(!$('resourcePlace').disabled)$('resourcePlace').click()}
 libraryModel.onchange=()=>{chosenNpc=null}
 function configureMapEffect(o){
  const asset=objects.find(x=>x.group==='Objeto'&&x.nif===o.nif)
  delete o.mapEffect;delete o.mapMotion;delete o.basePick
  if(asset?.mapFloor)o.basePick=true
  if(asset?.mapEffect)o.mapEffect=true
  if(asset?.mapMotion)o.mapMotion=true
 }
 const candidates=kind=>objects.filter(item=>kind==='npc'?item.group==='Npc':item.group==='Objeto'&&(kind==='portal'?item.portal===true:item.portal===undefined))
 function listLibrary(){
  const q=query.value.trim().toLowerCase()
  const matches=candidates(libraryKind).filter(x=>[x.name,x.id,x.instance,x.nif].join(' ').toLowerCase().includes(q))
  const chosen=libraryModel.value
  libraryModel.replaceChildren(new Option('Marcador sin modelo',''),...matches.map(x=>new Option(x.name+' · '+(x.instance||x.id),x.nif)))
  if(chosen&&matches.some(x=>x.nif===chosen))libraryModel.value=chosen
  else if((q||libraryKind==='portal')&&matches.length)libraryModel.selectedIndex=1
  $('libraryHint').textContent=matches.length+' modelos disponibles. Elegí uno y hacé clic en el suelo.'
 }
 query.oninput=listLibrary
 function updateLibrary(){
  library.hidden=!['prop','portal','npc'].includes(tool)||!objects.length
  if(library.hidden)$('repeatModel').checked=false
  if(!library.hidden&&tool!==libraryKind){
   libraryKind=tool;query.value='';libraryModel.replaceChildren();listLibrary()
  }
 }
 function sceneList(follow=false){
  const q=$('sceneSearch').value.trim().toLowerCase(),kind=$('sceneKind').value
  const rows=[]
  for(const o of map.items){
   if(kind&&kind!==o.kind)continue
   const label=o.kind==='npc'?'NPC '+o.ref+(o.npcName?' '+o.npcName:''):o.kind==='portal'?'Portal → '+o.ref:kinds[o.kind]
   const title='#'+o.id+' · '+label+(o.nif?' · '+o.nif.split('\\').pop():'')
   if(!title.toLowerCase().includes(q))continue
   if(follow&&o.id===selected)page=Math.floor(rows.length/pageSize)
   rows.push({o,title})
  }
  page=Math.min(Math.max(0,page),Math.max(0,Math.ceil(rows.length/pageSize)-1))
  const first=page*pageSize,last=Math.min(first+pageSize,rows.length)
  $('sceneRange').textContent=rows.length?(first+1)+'–'+last+' de '+rows.length:'Sin resultados'
  $('sceneBack').disabled=!page;$('sceneNext').disabled=last>=rows.length
  $('sceneList').replaceChildren(...rows.slice(first,last).map(({o,title})=>new Option(title,o.id,false,o.id===selected)))
  $('sceneFocus').disabled=!rows.length
 }
 $('sceneSearch').oninput=$('sceneKind').onchange=()=>{page=0;sceneList()}
 $('sceneBack').onclick=()=>{page--;sceneList()}
 $('sceneNext').onclick=()=>{page++;sceneList()}
 $('sceneFocus').onclick=()=>{
  selected=Number($('sceneList').value);tool='select';$('brushMode').value=''
  if(!three)mode(true)
  render();view.focus(selected)
 }
 function render(){
  if(['arrival','return'].includes(tool)&&current()?.kind!=='portal')tool='select'
  sceneList(true);updateLibrary()
  const brush=$('brushMode').value,materials=['texture','texture-erase'].includes(brush)
  const painting=brush==='paint'||materials
  $('paintSettings').hidden=!painting
  $('brushColor').parentElement.hidden=materials
  $('terrainPaintControls').hidden=!materials
  if(materials)fillPaintTextures()
  $('brushStrength').parentElement.hidden=painting
  $('brushTarget').parentElement.hidden=painting
  range()
  check=analyze(map,objects.length?new Set(objects.map(o=>o.nif)):null,refs)
  $('mapRefs').textContent=refs.maps?.size||refs.npcs?.size?
   'Referencias v487 · '+refs.maps.size+' mapas · '+refs.npcs.size+' NPC':'Sin tablas de referencia v487'
  $('terrainInfo').textContent=check.terrain.x+' × '+check.terrain.y+' vértices · Niveles compatibles por tamaño: '+(check.terrain.levels.map(v=>v.level).join(', ')||'ninguno')
  $('mapUndo').disabled=!history.length
  $('mapRedo').disabled=!future.length
  $('mapDelete').disabled=!current()||Boolean(walk||queuedWalk)
  const cells=(map.width*map.step/100+1)*(map.height*map.step/100+1)
  if(cells>4000000)$('terrainInfo').textContent+=' · El EMR supera 4 millones de celdas. Reducí el paso o las dimensiones antes de exportar.'
  $('mapSize').textContent=map.width*map.step+' × '+map.height*map.step+' u'
  $('mapCount').textContent=map.items.length+' elementos'
  const fields=$('mapFields');fields.replaceChildren()
  field(fields,map,'name','Nombre','text')
  for(const [key,label] of [['id','ID de mapa'],['width','Columnas'],['height','Filas'],['step','Paso (u)']])field(fields,map,key,label)
  const tools=$('mapTools');tools.replaceChildren()
  for(const [kind,name] of Object.entries({select:'Seleccionar',...kinds})){
   const b=button(tools,name,()=>{$('brushMode').value='';chosenNpc=null;tool=kind;render()})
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
   if(o.kind==='npc'){
    if(o.npcModel){
     const hint=document.createElement('p')
     hint.textContent=(o.npcName||'NPC')+' | modelo de la ficha: '+o.npcModel+(o.nif?'':' (no disponible)')
     props.append(hint)
    }
    field(props,o,'ref','ID de NPC')
   }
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
    const back=button(props,tool==='return'?'Cancelar regreso':'Crear portal de regreso',()=>{
     tool=tool==='return'?'select':'return';$('brushMode').value='';render()
    })
    back.disabled=!map.id
    if(tool==='return')props.append('Hacé clic en una celda libre. Se crearán dos viajes en este mapa y se reemplazará la llegada actual.')
    const others=map.items.filter(item=>item.kind==='portal'&&item!==o)
    if(others.length){
     const partner=document.createElement('select')
     partner.setAttribute('aria-label','Portal B')
     partner.add(new Option('Elegí el portal B',''))
     for(const item of others){
      const {x,y}=location(map,item)
      partner.add(new Option('Portal #'+item.id+' | X '+Math.round(x)+' · Y '+Math.round(y),item.id))
     }
     props.append(partner)
     const link=button(props,'Vincular ida y vuelta',()=>change(()=>{
      const target=others.find(item=>item.id===Number(partner.value))
      if(!target)throw Error('Elegí el portal B.')
      addReturn(map,o,target.x,target.y,check,target)
      tool='select'
     }))
     link.disabled=true;partner.onchange=()=>{link.disabled=!partner.value}
    }
    const test=button(props,'Probar desde este portal',()=>startWalk(o))
    test.disabled=!o.ref
    if(picking)props.append('Hacé clic en el suelo para fijar la llegada. Se usará el ID de este mapa.')
    else if(!map.id)props.append('Asigná un ID al mapa para marcar una llegada local.')
    else if(o.ref===map.id)props.append('Violeta indica el acceso y dorado la llegada.')
   }
   if(['prop','npc','portal'].includes(o.kind)){
    const models=candidates(o.kind)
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
    list.onchange=()=>change(()=>{o.nif=list.value;if(o.kind==='prop')configureMapEffect(o)})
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
    if(o.kind==='prop'&&o.basePick){
     const area=document.createElement('fieldset'),heading=document.createElement('legend')
     heading.textContent='Repetir pieza de piso';area.append(heading)
     const linked=floorParts(map,o.id),pos=location(map,o)
     const local=map.items.filter(p=>p.id!==o.id&&p.basePick&&p.nif===o.nif).map(p=>location(map,p))
     const defaultX=Math.min(...local.filter(p=>Math.abs(pos.y-p.y)<.01&&Math.abs(pos.x-p.x)>.01).map(p=>Math.abs(pos.x-p.x)),Infinity)
     const defaultY=Math.min(...local.filter(p=>Math.abs(pos.y-p.y)>.01).map(p=>Math.abs(pos.y-p.y)),Infinity)
     const input=(label,value,max)=>{
      const l=document.createElement('label'),i=document.createElement('input')
      l.textContent=label;i.type='number';i.min=1;i.max=max;i.value=value;l.append(i);area.append(l);return i
     }
     const columns=input('Columnas de piso',2,24),rows=input('Filas de piso',1,24)
     const dx=input('Separación X (u)',Number.isFinite(defaultX)?Math.round(defaultX):map.step,1280000)
     const dy=input('Separación Y (u)',Number.isFinite(defaultY)?Math.round(defaultY):map.step,1280000)
     const note=document.createElement('p')
     note.textContent=linked.length>1?'Incluye '+linked.length+' capas originales, visibles y de apoyo. No confirma navegación nativa.':'Incluye la pieza de apoyo seleccionada. Verificá las juntas y la navegación.'
     area.append(note)
     button(area,'Repetir piso',()=>change(()=>{
      repeatFloor(map,o.id,{columns:columns.valueAsNumber,rows:rows.valueAsNumber,spaceX:dx.valueAsNumber,spaceY:dy.valueAsNumber})
     }))
     props.append(area)
    }
    if(o.kind==='prop')field(props,o,'solid','Exigir colisión y bloquear en la grilla','checkbox')
    if(!objects.length)props.append('Conectá el catálogo para elegir un NIF.')
   }
   if(o.kind!=='spawn')button(props,'Duplicar elemento',()=>change(()=>{
    const copy={...o,id:1+Math.max(...map.items.map(v=>v.id))}
    if(copy.x+copy.w<map.width)copy.x++
    else if(copy.x>0)copy.x--
    map.items.push(copy);selected=copy.id
   }))
   button(props,'Eliminar elemento',deleteSelection).title='Supr o Retroceso'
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
 const mini=$('mapMini'),overview=document.createElement('canvas')
 overview.width=overview.height=mini.width
 let overviewStamp='',walk=null,walkFrame=0
 const keys=new Set()
 function prepareMini(){
  if(mini.hidden)return
  const stamp=[revision,selected,map.width,map.height,map.items.length].join('/')
  if(overviewStamp===stamp)return
  overviewStamp=stamp
  const g=overview.getContext('2d'),size=overview.width,sx=size/map.width,sy=size/map.height
  g.fillStyle='#172630';g.fillRect(0,0,size,size)
  for(let j=0;j<map.height;j++)for(let i=0;i<map.width;i++){
   const color=map.colors?.[j*map.width+i]
   if(color!=null)g.fillStyle='#'+color.toString(16).padStart(6,'0')
   else g.fillStyle=check.prev[j*map.width+i]>=0?'#24564c':'#203746'
   g.fillRect(i*sx,size-(j+1)*sy,sx+.5,sy+.5)
  }
  for(const layer of [['prop','block'],['spawn','npc','portal']]){
   for(const o of map.items){
    if(!layer.includes(o.kind))continue
    const {x,y}=location(map,o)
    const r=o.id===selected?7:layer[0]==='prop'?2:5
    g.fillStyle=o.id===selected?'#fff':palette[o.kind]
    if(o.kind==='block')g.fillRect(o.x*sx,size-(o.y+o.h)*sy,o.w*sx,o.h*sy)
    else g.fillRect(x/map.step*sx-r,size-y/map.step*sy-r,2*r,2*r)
   }
  }
 }
 function updateMini(x,y){
  if(mini.hidden)return
  const g=mini.getContext('2d'),s=mini.width
  g.drawImage(overview,0,0)
  g.beginPath();g.arc(s*x/map.width,s-s*y/map.height,12,0,2*Math.PI)
  g.lineWidth=7;g.strokeStyle='#0d161e';g.stroke()
  g.lineWidth=4;g.strokeStyle='#ffdb80';g.stroke()
 }
 mini.onclick=e=>{
  if(!walk)view.sector(e.offsetX/mini.clientWidth*map.width,(1-e.offsetY/mini.clientHeight)*map.height)
 }
 function lockEditing(on){
  dialog.classList.toggle('walking',on)
  for(const node of dialog.querySelectorAll('.mapSide, .mapBar button:not(#mapWalk):not(#mapClose), .mapBar input:not(#mapGrid):not(#mapCompanion)'))node.inert=on
  $('mapCompanion').parentElement.hidden=!on
  $('mapCompanion').hidden=!on
  $('walkDistanceLabel').hidden=!on
  $('mapWalk').textContent=on?'Salir del recorrido':'Recorrer'
  $('mapWalk').classList.toggle('picked',on)
  $('walkInfo').hidden=!on
  if(on)$('mapWalk').focus()
 }
 function showWalk(notice=''){
  const pet=$('mapCompanion').checked?companionPoint():null
  view.visit(walk.x/map.step,walk.y/map.step,walk.dx,walk.dy,!!walk.moving,pet&&{x:pet.x/map.step,y:pet.y/map.step,dx:pet.dx,dy:pet.dy,moving:!!walk.moving},Number($('walkDistance').value))
  const gate=portalAt(map,walk.x,walk.y)
  const text=gate?'Portal #'+gate.id+' · E para cruzar':view.locked()?'WASD para caminar · Mouse para mirar · Rueda para zoom':'WASD para caminar · Arrastrá para girar · Rueda para zoom'
  $('walkInfo').textContent=(notice?notice+' · ':'')+text+' · Esc para salir'
  $('mapCoords').textContent='X '+Math.round(walk.x)+' · Y '+Math.round(walk.y)+(walk.mask?' · EMR':' · Grilla')
 }
 function resetTrail(x,y){
  walk.trail=[{x,y}]
  for(let d=10;d<=240;d+=10)if(!canStand(map,check.blocked,walk.mask,x,y-d))return
  walk.trail.unshift({x,y:y-240})
 }
 function breadcrumb(x,y){
  const tail=walk.trail,last=tail.at(-1)
  if(last.x===x&&last.y===y)return
  tail.push({x,y})
  if(tail.length>400)tail.shift()
 }
 function companionPoint(){
  let left=230,trail=walk.trail
  for(let i=trail.length-1;i>0;i--){
   const now=trail[i],prev=trail[i-1],dx=now.x-prev.x,dy=now.y-prev.y,d=Math.hypot(dx,dy)
   if(d>=left){
    const f=left/d
    return {x:now.x-dx*f,y:now.y-dy*f,dx,dy}
   }
   left-=d
  }
  return {...trail[0],dx:walk.dx,dy:walk.dy}
 }
 function walkableStart(){
  const width=map.width*map.step,height=map.height*map.step
  const step=collisionMask?.step||map.step,cx=Math.floor(width/2/step),cy=Math.floor(height/2/step)
  for(let r=0;r<=Math.max(cx,cy)+1;r++){
   for(let d=-r;d<=r;d++){
    for(const [i,j] of [[cx+d,cy-r],[cx+d,cy+r],[cx-r,cy+d],[cx+r,cy+d]]){
     const x=(i+.5)*step,y=(j+.5)*step
     if(canStand(map,check.blocked,collisionMask,x,y))return {x,y}
    }
   }
  }
  return null
 }
 let queuedWalk=null
 function startWalk(start,clicked){
  if(importing)return message('Esperá a que termine la importación.')
  const point=clicked||(start?location(map,start):walkableStart())
  if(!point)return message('No hay punto inicial transitable. Colocá una aparición.')
  const {x,y}=point
  if(!canStand(map,check.blocked,collisionMask,x,y))return message('El punto de inicio está bloqueado.')
  tool='select';$('brushMode').value='';message()
  if(!three)mode(true)
  if($('mapWorld').dataset.preloading==='true'){
   queuedWalk={map,id:start?.id,point:clicked}
   message('El recorrido arranca cuando termine la precarga.')
   return true
  }
  render()
  walk={x,y,dx:0,dy:1,moving:false,mask:collisionMask,last:performance.now(),grid:$('mapGrid').checked}
  resetTrail(x,y);$('mapGrid').checked=false
  lockEditing(true);draw();showWalk();return true
 }
 function stopWalk(){
  const showGrid=walk?.grid;queuedWalk=null
  cancelAnimationFrame(walkFrame);walkFrame=0;keys.clear();walk=null
  if(showGrid!==undefined)$('mapGrid').checked=showGrid
  view?.endVisit();view?.releaseMouse();lockEditing(false);draw();$('mapCoords').textContent='Origen abajo a la izquierda'
 }
 function advance(now){
  walkFrame=0
  if(!walk||!keys.size)return
  const right=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))
  const forward=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))
  const {sin,cos}=view.heading()
  const dx=right*cos+forward*sin,dy=forward*cos-right*sin
  const dist=Math.max(0,Math.min(.1,(now-walk.last)/1000))*560
  walk.last=now
  if(dx||dy){
   const steps=Math.max(1,Math.ceil(dist/Math.min(40,map.step/4,(walk.mask?.step||100)/2)))
   const d=dist/steps/Math.hypot(dx,dy)
   walk.dx=dx;walk.dy=dy
   const beforeX=walk.x,beforeY=walk.y
   for(let i=0;i<steps;i++){
    if(dx&&canStand(map,check.blocked,walk.mask,walk.x+dx*d,walk.y)){walk.x+=dx*d;breadcrumb(walk.x,walk.y)}
    if(dy&&canStand(map,check.blocked,walk.mask,walk.x,walk.y+dy*d)){walk.y+=dy*d;breadcrumb(walk.x,walk.y)}
   }
   walk.moving=walk.x!==beforeX||walk.y!==beforeY
   showWalk()
  }else if(walk.moving){walk.moving=false;showWalk()}
  walkFrame=requestAnimationFrame(advance)
 }
 $('mapWalk').onclick=()=>walk?stopWalk():startWalk(map.items.find(o=>o.kind==='spawn'))
 window.addEventListener('keydown',e=>{
  const editorActive=dialog.open&&!walk&&!queuedWalk&&!document.querySelector('dialog[open]:not(#mapDialog)')
  const target=e.target instanceof Element?e.target:null
  const typing=target?.isContentEditable||target?.closest('input,textarea,[role="textbox"]')
  if(editorActive&&tool==='populate'&&e.key==='Escape'){
   e.preventDefault();population=null;tool='select';message();render();return
  }
  if(editorActive&&!typing&&!e.defaultPrevented&&!e.isComposing&&!e.altKey&&(e.ctrlKey||e.metaKey)){
   const key=e.key.toLowerCase()
   if(key==='z'||key==='y'){
    e.preventDefault()
    if(!e.repeat)(key==='y'||e.shiftKey?$('mapRedo'):$('mapUndo')).click()
    return
   }
  }
  if(['Delete','Backspace'].includes(e.key)&&dialog.open&&!walk&&!queuedWalk&&!e.defaultPrevented&&!e.isComposing&&
     !e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey&&!document.querySelector('dialog[open]:not(#mapDialog)')){
   const target=e.target instanceof Element?e.target:null
   if(target?.isContentEditable||target?.closest('input,textarea,[role="textbox"],select:not(#sceneList)'))return
   if(!current())return
   e.preventDefault()
   if(!e.repeat)deleteSelection()
   return
  }
  if((!walk&&!queuedWalk)||!dialog.open||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.code==='Escape'){e.preventDefault();stopWalk();return}
  if(!walk)return
  if(e.code==='KeyE'){
   e.preventDefault()
   if(e.repeat)return
   const gate=portalAt(map,walk.x,walk.y)
   if(!gate)return showWalk('Acercate a un portal')
   try{
    Object.assign(walk,crossPortal(map,gate,check.blocked,walk.mask));resetTrail(walk.x,walk.y)
    showWalk('Cruzaste el portal #'+gate.id)
   }catch(error){showWalk(error.message)}
  }else if(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){
   e.preventDefault();keys.add(e.code)
   if(!walkFrame){walk.last=performance.now();walkFrame=requestAnimationFrame(advance)}
  }
 })
 function idleWalk(){
  if(walk&&!keys.size&&walk.moving){walk.moving=false;showWalk()}
 }
 window.addEventListener('keyup',e=>{keys.delete(e.code);idleWalk()})
 window.addEventListener('blur',()=>{keys.clear();idleWalk()})
 $('mapAnimate').onchange=$('mapHelpers').onchange=$('portalGuides').onchange=$('mapGrid').onchange=draw
 $('mapCompanion').onchange=$('walkDistance').onchange=()=>{if(walk)showWalk()}
 function draw(){
  if(!dialog.open||!check)return
  $('mapMini').hidden=!three||Math.max(map.width,map.height)<60
  if(three){prepareMini();view.update({map,check,objects,selected,tool,baseImage:floorImage(),floorStamp:baseStamp,animate:$('mapAnimate').checked||!!walk,helpers:$('mapHelpers').checked,portalGuides:$('portalGuides').checked,gridLines:$('mapGrid').checked,markersOnly:$('markersOnly').checked,mask:!walk&&$('showMask').checked?mask:null,revision,brush:$('brushMode').value,radius:$('brushRadius').valueAsNumber,reach:$('mapReach').checked});return}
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
  const base=floorImage()
  if(base)ctx.drawImage(base,0,0,w,h)
  else if(map.colors)map.colors.forEach((color,i)=>{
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
  if($('mapGrid').checked){
   ctx.beginPath()
   for(let i=0;i<=map.width;i++){ctx.moveTo(i*scale,0);ctx.lineTo(i*scale,h)}
   for(let i=0;i<=map.height;i++){ctx.moveTo(0,y(i));ctx.lineTo(w,y(i))}
   ctx.strokeStyle='#68869942';ctx.lineWidth=1;ctx.stroke()
  }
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
  for(const m of mobsForMap(map.id)){
   const px=m.x/map.step*scale,py=canvas.height/r-m.y/map.step*scale;
   ctx.strokeStyle='#e79cfe';ctx.fillStyle='#e79cfe';ctx.beginPath();
   ctx.arc(px,py,Math.max(4,m.radius/map.step*scale),0,Math.PI*2);ctx.stroke();
   ctx.beginPath();ctx.arc(px,py,3,0,Math.PI*2);ctx.fill();
  }
 }
 function point(e){
  const b=canvas.getBoundingClientRect()
  return [Math.floor((e.clientX-b.left)*map.width/b.width),map.height-1-Math.floor((e.clientY-b.top)*map.height/b.height)]
 }
 canvas.onpointerdown=e=>{
  if(e.button!==0)return
  const [x,y]=point(e)
  if(x>=0&&y>=0&&x<map.width&&y<map.height)mobPoint={map,x:(x+.5)*map.step,y:(y+.5)*map.step}
  if(blockBrush()){
   drag={brush:true};canvas.setPointerCapture(e.pointerId)
   drawBlocked({u:x+.5,v:y+.5},true);return
  }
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
  if(drag?.brush&&e.buttons&1){
   const [x,y]=point(e)
   if(x>=0&&y>=0&&x<map.width&&y<map.height)drawBlocked({u:x+.5,v:y+.5},false)
  }
  const [x,y]=point(e)
  $('mapCoords').textContent='X '+(x+.5)*map.step+' · Y '+(y+.5)*map.step+cellNavigation(x,y)
 }
 canvas.onpointercancel=()=>{drag=null}
 canvas.onpointerup=e=>{
  if(!drag)return
  if(drag.brush){drag=null;render();return}
  const [x,y]=point(e),start=drag
  drag=null
  if(selected===start.id&&(x!==start.x||y!==start.y))change(()=>{current().x+=x-start.x;current().y+=y-start.y})
 }
 function download(name,data){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
 mobsForMap=initMobSpawns(()=>{
  const o=current()||map.items.find(row=>row.kind==='spawn')
  const point=mobPoint?.map===map&&!three?mobPoint:o?location(map,o):{x:map.step/2,y:map.step/2}
  return {map,point,walkable:(x,y)=>canStand(map,check.blocked,collisionMask,x,y)}
 },draw)
 $('mapSave').onclick=()=>{download('Mapa-'+map.id+'.bridge.json',map);saved=JSON.stringify(map);message('Descarga solicitada. Conservá el JSON para reabrir el plano.')}

 const nativeCopy=$('saveOriginalTerrainCopy')
 nativeCopy.onclick=async()=>{
  if(!stockImport)return
  nativeCopy.disabled=true
  try{
   const base=stockImport.map
   const a={...map,items:[]},b={...base,items:[]}
   const current=new Map(map.items.map(o=>[o.id,o]))
   const known=new Set(base.items.map(o=>o.id))
   const extra=map.items.filter(o=>!known.has(o.id))
   if(JSON.stringify(a)!==JSON.stringify(b)||extra.length!==1||base.items.some(o=>JSON.stringify(o)!==JSON.stringify(current.get(o.id))))
    throw Error('Para esta copia, agregá un solo objeto decorativo sin editar el resto. Guardá el plano para conservar otros cambios.')
   const o=extra[0]
   const same=(a,b)=>a.kind==='prop'&&b.kind==='prop'&&!a.solid&&!b.solid&&a.nif===b.nif&&a.yaw===b.yaw&&a.scale===b.scale&&JSON.stringify(a.rotation)===JSON.stringify(b.rotation)
   const original=base.items.find(a=>stockImport.templates.has(a.id)&&same(a,o))
   if(!original)throw Error('Duplicá un objeto decorativo del mapa sin cambiar su giro, escala ni modelo.')
   const {x,y}=location(map,o)
   const z=surface(map,x/map.step,y/map.step)+(o.z||0)
   const response=await fetch('/terrain-copy-decoration',{method:'POST',headers:{'X-Bridge':'terrain','Content-Type':'application/json'},body:JSON.stringify({terrain:stockImport.terrain,objectId:stockImport.templates.get(original.id),x,y,z})})
   if(!response.ok)throw Error((await response.json()).error||'No se pudo exportar la copia.')
   download(base.name.replace(/[^a-z0-9_-]/gi,'-')+'-copia.nif',await response.blob())
   message('Copia NIF descargada. El original y sus tablas no se tocaron; todavía no está instalada en DMO.')
  }catch(e){message(e.message)}
  finally{nativeCopy.disabled=false}
 }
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
  const next=JSON.parse(from.pop())
  const nav=m=>JSON.stringify([m.width,m.height,m.step,m.heights,m.items.filter(o=>!o.paintBlock)])
  if(nav(map)!==nav(next))invalidateMask()
  to.push(JSON.stringify(map));map=next;selected=null;message();render()
 }
 $('mapUndo').onclick=()=>restore(history,future)
 $('mapRedo').onclick=()=>restore(future,history)
 function largeMap(example){
  if(importing)return message('Esperá a que termine la importación.')
  change(()=>{
   setBasePreview(null,map)
   map=example?valleyMap(objects,refs):{...emptyMap(),name:'Mapa gigante',width:128,height:128,step:1500}
   $('brushMode').value='';tool=example?'select':'spawn';selected=null
   $('sceneSearch').value='';$('sceneKind').value='';page=0
   if(!$('mapRadius').value)$('mapRadius').value='250'
  })
  if(!three)mode(true)
  view.fit()
 }
 $('giantMap').onclick=()=>largeMap(false)
 $('valleyMap').onclick=()=>largeMap(true)
 $('mapNew').onclick=()=>change(()=>{clearStockCopy();setBasePreview(null,map);map=emptyMap();$('brushMode').value='';tool='spawn';selected=null})

 async function restoreFloorFromSource(next){
  if(!next.baseTerrain)return
  try{
   const rows=await fetch('/terrain-import').then(r=>r.json())
   const src=rows.find(row=>row.name===next.baseTerrain)
   if(!src)return
   const response=await fetch('/terrain-import?id='+src.id,{method:'POST',headers:{'X-Bridge':'terrain','Content-Type':'application/octet-stream'}})
   if(!response.ok)return
   const data=await response.json()
   const baseline=readMap({...data.map,baseTerrain:next.baseTerrain})
   if(baseline.width!==next.width||baseline.height!==next.height||baseline.step!==next.step)return
   let image
   if(data.detailPreview)try{image=await composeTerrain(data.detailPreview,String(src.id))}catch{}
   if(map.baseTerrain!==next.baseTerrain||map.width!==next.width||map.height!==next.height||map.step!==next.step)return
   setBasePreview(image||data.basePreview,baseline)
   $('mapViewport').dataset.floorDetail=image?'composed':data.basePreview?'base':'none'
   draw()
  }catch{}
 }
 $('mapLoad').onclick=()=>$('mapFile').click()
 $('mapFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{
   if(file.size>16*1024*1024)throw Error('El proyecto supera 16 MB.')
   const loaded=readMap(JSON.parse(await file.text()))
   change(()=>{clearStockCopy();setBasePreview(null,map);map=loaded;$('brushMode').value='';selected=null;tool='select'})
   saved=JSON.stringify(loaded)
   restoreFloorFromSource(loaded)
  }catch{message('No se pudo abrir el plano. Verificá la versión, el formato y los límites de 16 MB y 128 × 128 celdas.')}
 }
 $('mapReach').onchange=draw
 $('mapClose').onclick=()=>dialog.close()
 $('mapsEditor').onclick=async()=>{
  pause();objects=[...catalog(),...(refs.staticAssets||[])];libraryKind='';dialog.showModal();render();if(resourcePanel.open)updateResourcePreview()
  if(!loaded)try{
   const data=await fetch('/map-references').then(r=>r.json())
   refs.maps=new Map(data.maps.map(m=>[m.id,m]))
   refs.npcs=new Set(data.npcs)
   refs.npcAssets=new Map(data.npcAssets.map(n=>[n.id,n]))
   refs.staticAssets=data.staticAssets
   objects=[...catalog(),...refs.staticAssets]
   if(resourcePanel.open)searchResources(true)
   loaded=true
   if(dialog.open&&!dialog.contains(document.activeElement.closest('input,select')))render()
  }catch{message('No se pudieron consultar las referencias locales.')}
 }
 new ResizeObserver(draw).observe($('mapViewport'))
 window.addEventListener('beforeunload',e=>{if(JSON.stringify(map)!==saved){e.preventDefault();e.returnValue=true}})
}
