export const kinds={spawn:'Aparición',block:'Obstáculo',npc:'NPC',portal:'Portal',prop:'Objeto'}
export const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max
export function emptyMap(){
 return {format:'DMO-Bridge-Map',version:1,name:'Mapa nuevo',id:0,width:32,height:24,step:1000,items:[]}
}
export function readMap(data){
 const fail=()=>{throw Error('Proyecto de mapa inválido. Revisá versión, dimensiones, identificadores y coordenadas.')}
 if(data?.format!=='DMO-Bridge-Map'||data.version!==1||typeof data.name!=='string'||data.name.length>80||
  !integer(data.id,0,2147483647)||!integer(data.width,4,128)||!integer(data.height,4,128)||!integer(data.step,1,10000)||
  !Array.isArray(data.items)||data.items.length>8192)fail()
 const ids=new Set()
 const items=data.items.map(v=>{
  if(!v||!Object.hasOwn(kinds,v.kind)||!integer(v.id,1,2147483647)||ids.has(v.id)||
   !integer(v.x,0,data.width-1)||!integer(v.y,0,data.height-1)||!integer(v.w,1,data.width-v.x)||!integer(v.h,1,data.height-v.y)||
   (!['block','prop'].includes(v.kind)&&(v.w!==1||v.h!==1))||!integer(v.ref,0,2147483647)||
   !integer(v.destX,0,2147483647)||!integer(v.destY,0,2147483647)||typeof v.solid!=='boolean'||
   typeof v.nif!=='string'||v.nif.length>512)fail()
  ids.add(v.id)
  const {id,kind,x,y,w,h,ref,destX,destY,solid,nif}=v
  const item={id,kind,x,y,w,h,ref,destX,destY,solid,nif}
  if(['prop','npc','portal'].includes(kind)){
   const {z=0,yaw=0,scale=1}=v
   const validYaw=Number.isFinite(yaw)&&Math.abs(yaw)<=360&&(kind==='npc'||Number.isInteger(yaw))
   if(!integer(z,-1000000,1000000)||!validYaw||!Number.isFinite(scale)||scale<=0||scale>100)fail()
   Object.assign(item,{z,yaw,scale})
   if(v.rotation!==undefined){
    if(!Array.isArray(v.rotation)||v.rotation.length!==9||v.rotation.some(n=>!Number.isFinite(n)||Math.abs(n)>1.001))fail()
    item.rotation=v.rotation.slice()
   }
   for(const key of ['dx','dy'])if(v[key]!==undefined){
    if(!Number.isFinite(v[key])||Math.abs(v[key])>.5)fail()
    item[key]=v[key]
   }
  }
  if(kind==='block'&&v.paintBlock===true)item.paintBlock=true
  if(kind==='prop'&&v.mapMotion!==undefined){if(typeof v.mapMotion!=='boolean')fail();item.mapMotion=v.mapMotion}
  if(kind==='prop'&&v.mapEffect!==undefined){if(typeof v.mapEffect!=='boolean')fail();item.mapEffect=v.mapEffect}
  if(kind==='prop'&&v.basePick!==undefined){if(typeof v.basePick!=='boolean')fail();item.basePick=v.basePick}
  if(kind==='npc'&&v.npcModel!==undefined){
   if(!integer(v.npcModel,1,2147483647)||typeof v.npcName!=='string'||v.npcName.length>64)fail()
   Object.assign(item,{npcModel:v.npcModel,npcName:v.npcName})
  }
  if(kind==='portal'){
   const {srcRadius=500,destRadius=500}=v
   if(![srcRadius,destRadius].every(n=>integer(n,1,1000000)))fail()
   Object.assign(item,{srcRadius,destRadius})
  }
  return item
 })
 const {heights}=data
 if(heights!==undefined&&(!Array.isArray(heights)||heights.length!==(data.width+1)*(data.height+1)||heights.some(z=>!integer(z,-1000000,1000000))))fail()
 const {colors}=data
 if(colors!==undefined&&(!Array.isArray(colors)||colors.length!==data.width*data.height||colors.some(c=>!integer(c,0,0xffffff))))fail()
 const baseTerrain=data.baseTerrain
 if(baseTerrain!==undefined&&(typeof baseTerrain!=='string'||baseTerrain.length>512||!/^Map\\[a-z0-9_ .()\\-]+\.nif$/i.test(baseTerrain)||baseTerrain.split('\\').includes('..')))fail()
 const painted=data.texturePaint
 if(painted!==undefined&&(!painted||!Array.isArray(painted.palette)||painted.palette.length>32||
   painted.palette.some(p=>!terrainTexturePath(p))||new Set(painted.palette.map(p=>p.toLowerCase())).size!==painted.palette.length||
   !Array.isArray(painted.cells)||painted.cells.length!==data.width*data.height||
   painted.cells.some(v=>!integer(v,0,painted.palette.length*256+255)||(v!==0&&((v>>8)===0||(v&255)===0)))))fail()
 return {...emptyMap(),...(baseTerrain?{baseTerrain}:{}),...(painted?.cells.some(Boolean)?{texturePaint:{palette:painted.palette.slice(),cells:painted.cells.slice()}}:{}),...(colors?{colors:colors.slice()}:{}),...(heights?.some(Boolean)?{heights:heights.slice()}:{}),name:data.name,id:data.id,width:data.width,height:data.height,step:data.step,items}
}
export function addPoint(m,kind,x,y){
 if(kind==='spawn')m.items=m.items.filter(o=>o.kind!=='spawn')
 const id=1+Math.max(0,...m.items.map(o=>o.id))
 const item={id,kind,x,y,w:1,h:1,ref:0,destX:0,destY:0,nif:'',solid:kind==='block'}
 if(['prop','npc','portal'].includes(kind))Object.assign(item,{z:0,yaw:0,scale:1})
 if(kind==='portal')Object.assign(item,{srcRadius:500,destRadius:500})
 m.items.push(item)
 return item
}
export function location(m,o){
 return {x:(o.x+o.w/2+(o.dx||0))*m.step,y:(o.y+o.h/2+(o.dy||0))*m.step}
}
// A floor can have separate visible panels and one base-pick support NIF.
export function floorParts(m,selected){
 const chosen=m.items.find(o=>o.id===selected&&o.kind==='prop'&&o.basePick&&o.nif)
 if(!chosen)return []
 const center=location(m,chosen),name=chosen.nif.split(/[\\/]/).at(-1)
 const family=/_tbp\.nif$/i.test(name)?name.replace(/_tbp\.nif$/i,'').toLowerCase():null
 return [chosen,...(!family?[]:m.items.filter(o=>{
  if(o.id===chosen.id||o.kind!=='prop'||o.basePick||o.mapEffect||o.mapMotion||!o.nif)return false
  const p=location(m,o),leaf=o.nif.split(/[\\/]/).at(-1).toLowerCase()
  return Math.abs(p.x-center.x)<.01&&Math.abs(p.y-center.y)<.01&&
    ['_tile.nif','_ground.nif','_alpha_tile.nif'].some(suffix=>leaf===family+suffix)
 }))]
}
export function repeatFloor(m,id,{columns,rows,spaceX,spaceY,layered=true}){
 const parts=floorParts(m,id).slice(0,layered?Infinity:1)
 if(!parts.length||!integer(columns,1,24)||!integer(rows,1,24)||columns*rows<2||columns*rows>144||
    !integer(spaceX,1,1280000)||!integer(spaceY,1,1280000))throw Error('Revisá cantidades y separación del piso.')
 const pending=[],used=new Set(m.items.filter(o=>o.kind==='prop').map(o=>{
  const {x,y}=location(m,o);return [o.nif,Math.round(x*100),Math.round(y*100),o.z,o.scale,o.yaw].join('|')
 }))
 let next=Math.max(0,...m.items.map(o=>o.id))+1
 for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
  if(!i&&!j)continue
  for(const o of parts){
   const p=location(m,o),X=p.x+i*spaceX,Y=p.y+j*spaceY
   const u=X/m.step-o.w/2,v=Y/m.step-o.h/2,x=Math.round(u),y=Math.round(v)
   if(!integer(x,0,m.width-o.w)||!integer(y,0,m.height-o.h))throw Error('La repetición sale del mapa. Reducí la cantidad o la separación.')
   const key=[o.nif,Math.round(X*100),Math.round(Y*100),o.z,o.scale,o.yaw].join('|')
   if(used.has(key))continue
   used.add(key)
   pending.push({...o,id:next++,x,y,dx:u-x,dy:v-y})
  }
 }
 if(m.items.length+pending.length>8192)throw Error('El mapa supera el límite de objetos.')
 if(!pending.length)throw Error('Ese piso ya ocupa las posiciones elegidas.')
 m.items.push(...pending)
 return pending
}



export function matchesTheme(value,theme){
 const text=String(value??'').toLowerCase()
 switch(theme){
  case 'snow':return /snow|winter|frozen|glacier|ice[_ .-]|(?:^|[\\/_ .-])ice(?:[\\/_ .-]|$)|nieve|invierno/.test(text)
  case 'christmas':return /christmas|xmas|santa|navidad/.test(text)
  case 'halloween':return /halloween|pumpkin|jack[_ .-]?o[_ .-]?lantern|calabaza/.test(text)
  case 'spring':return /easter|spring|cherry[_ .-]?blossom|sakura|pascua|primavera/.test(text)
  default:return true
 }
}
export function populateObjects(m,nif,area,count,{vary=true,free=()=>true,footprint,existing=[]}={}){
 if(typeof nif!=='string'||nif.length>512||!/^(?:\.\\)?Data\\Map\\[a-z0-9_ .()\\-]+\.(nif)$/i.test(nif)||nif.split('\\').includes('..')||
    !integer(count,1,8192)||!Number.isFinite(footprint)||footprint<=0)throw Error('Elegí un objeto medible y una cantidad entre 1 y 8192.')
 const {x0,x1,y0,y1}=area
 if(![x0,x1].every(x=>integer(x,0,m.width-1))||![y0,y1].every(y=>integer(y,0,m.height-1)))throw Error('La zona queda fuera del mapa.')
 if(!existing.every(o=>[o.x,o.y,o.r].every(Number.isFinite)&&o.r>0))throw Error('No se pudo medir todo lo que ocupa la zona.')
 const left=Math.min(x0,x1),right=Math.max(x0,x1),bottom=Math.min(y0,y1),top=Math.max(y0,y1),step=m.step
 const cells=[],reserved=new Uint8Array(m.width*m.height)
 for(const o of m.items)if(o.kind!=='prop'||o.solid)
  for(let y=o.y;y<o.y+o.h;y++)reserved.fill(1,y*m.width+o.x,y*m.width+o.x+o.w)
 for(let y=bottom;y<=top;y++)for(let x=left;x<=right;x++){
  if(!free(x,y))reserved[y*m.width+x]=1
  cells.push([x,y])
 }
 let seed=2166136261
 for(const c of [m.id,x0,x1,y0,y1,count,nif].join('|'))seed=Math.imul(seed^c.charCodeAt(0),16777619)
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const objects=[],circles=existing.slice()
 const target=Math.min(count,8192-m.items.length)
 let id=1+Math.max(0,...m.items.map(o=>o.id))
 if(id+target>2147483647)throw Error('El plano supera el límite de identificadores.')
 function touchesBlocked(X,Y,r){
  for(let y=Math.floor((Y-r)/step);y<=Math.floor((Y+r)/step);y++)
   for(let x=Math.floor((X-r)/step);x<=Math.floor((X+r)/step);x++){
    if(!reserved[y*m.width+x])continue
    const a=Math.max(x*step-X,0,X-(x+1)*step),b=Math.max(y*step-Y,0,Y-(y+1)*step)
    if(a*a+b*b<r*r)return true
   }
  return false
 }
 for(let i=0;i<cells.length&&objects.length<target;i++){
  const pick=i+Math.floor(random()*(cells.length-i))
  ;[cells[i],cells[pick]]=[cells[pick],cells[i]]
  const [x,y]=cells[i],scale=vary?Math.round((.85+.3*random())*100)/100:1
  const X=(x+.5)*step,Y=(y+.5)*step,r=footprint*scale+Math.max(1,step*.02)
  if(X-r<left*step||X+r>=(right+1)*step||Y-r<bottom*step||Y+r>=(top+1)*step||touchesBlocked(X,Y,r))continue
  if(circles.some(c=>(X-c.x)**2+(Y-c.y)**2<(r+c.r)**2))continue
  circles.push({x:X,y:Y,r})
  objects.push({id:id++,kind:'prop',x,y,w:1,h:1,nif,ref:0,destX:0,destY:0,z:0,yaw:vary?Math.floor(random()*360):0,scale,solid:false})
 }
 if(!objects.length)throw Error('No caben objetos sin superponerlos. Marcá una zona más grande.')
 m.items.push(...objects)
 return objects
}
export function elevation(m,x,y){
 return m.heights?.[y*(m.width+1)+x]??0
}
export function surface(m,x,y){
 const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
 const a=elevation(m,i,j),b=elevation(m,i+1,j),c=elevation(m,i,j+1),d=elevation(m,i+1,j+1)
 return u>=v?a*(1-u)+b*(u-v)+d*v:a*(1-v)+c*(v-u)+d*u
}
export function tint(m,x,y,radius,color,opacity){
 if(!integer(radius,1,24)||!integer(color,0,0xffffff)||!integer(opacity,1,100))throw Error('Revisá el radio, el color y la intensidad.')
 m.colors??=Array(m.width*m.height).fill(0xffffff)
 for(let j=Math.max(0,Math.floor(y-radius));j<Math.min(m.height,y+radius);j++){
  for(let i=Math.max(0,Math.floor(x-radius));i<Math.min(m.width,x+radius);i++){
   const weight=Math.min(1,2*(1-Math.hypot(i+.5-x,j+.5-y)/radius))*opacity/100
   if(weight<=0)continue
   const k=j*m.width+i,old=m.colors[k]
   let next=0
   for(const shift of [0,8,16])next|=Math.round((old>>shift&255)*(1-weight)+(color>>shift&255)*weight)<<shift
   m.colors[k]=next
  }
 }
}
export const terrainTexturePath=p=>typeof p==='string'&&p.length<=256&&/^Data\\Map\\[a-z0-9_ .()\\-]+\.(dds|tga)$/i.test(p)&&!p.split('\\').includes('..')
export function paintTexture(m,x,y,radius,file,opacity){
 if(!Number.isFinite(x)||!Number.isFinite(y)||!integer(radius,1,24)||!integer(opacity,1,100)||(file!==null&&!terrainTexturePath(file)))throw Error('Elegí una textura válida, radio e intensidad.')
 if(!m.texturePaint&&file===null)return false
 const paint=m.texturePaint??={palette:[],cells:Array(m.width*m.height).fill(0)}
 let slot=paint.palette.indexOf(file)
 if(file!==null&&slot<0){
  slot=paint.palette.length
  if(slot>=32)throw Error('Un plano admite hasta 32 texturas pintadas.')
  paint.palette.push(file)
 }
 let changed=false
 for(let j=Math.max(0,Math.floor(y-radius));j<Math.min(m.height,y+radius);j++)for(let i=Math.max(0,Math.floor(x-radius));i<Math.min(m.width,x+radius);i++){
  const a=Math.max(0,Math.round(Math.min(1,2*(1-Math.hypot(i+.5-x,j+.5-y)/radius))*opacity*2.55))
  if(!a)continue
  const at=j*m.width+i,old=paint.cells[at]
  const oldSlot=(old>>8)-1,oldAlpha=old&255
  const alpha=file===null?Math.max(0,oldAlpha-a):oldSlot===slot?Math.min(255,oldAlpha+a):a
  const next=alpha?((file===null?oldSlot:slot)+1)*256+alpha:0
  if(old!==next){paint.cells[at]=next;changed=true}
 }
 return changed
}
export function sculpt(m,x,y,mode,radius,strength,target){
 if(!integer(radius,1,24)||!integer(strength,1,10000)||!integer(target,-1000000,1000000))throw Error('Revisá el radio, la fuerza y la altura objetivo.')
 const w=m.width+1,old=m.heights??Array(w*(m.height+1)).fill(0)
 const next=old.slice()
 for(let j=Math.max(0,Math.floor(y-radius));j<=Math.min(m.height,y+radius);j++){
  for(let i=Math.max(0,Math.floor(x-radius));i<=Math.min(m.width,x+radius);i++){
   const weight=1-Math.hypot(i-x,j-y)/radius
   if(weight<=0)continue
   const k=j*w+i,z=old[k]
   let delta=mode==='raise'?strength:-strength
   if(mode==='level')delta=target-z
   if(mode==='smooth'){
    const n=[i>0?k-1:k,i<m.width?k+1:k,j>0?k-w:k,j<m.height?k+w:k]
    delta=n.reduce((sum,index)=>sum+old[index],0)/4-z
   }
   next[k]=Math.max(-1000000,Math.min(1000000,z+Math.round(weight*Math.max(-strength,Math.min(strength,delta)))))
  }
 }
 m.heights=next
}
export function reuse(m,source,part){
 const other=readMap(source)
 if(other.step!==m.step)throw Error('Los dos mapas deben tener el mismo paso.')
 if(part==='relief'){
  if(other.width!==m.width||other.height!==m.height||!other.heights)throw Error('Se necesita un relieve con las mismas dimensiones.')
  m.heights=other.heights
  return
 }
 const incoming=other.items.filter(o=>o.kind!=='spawn')
 if(!incoming.length)throw Error('No hay elementos para importar.')
 let id=Math.max(0,...m.items.map(o=>o.id))
 const items=incoming.map(o=>({...o,id:++id,ref:o.kind==='portal'&&o.ref===other.id&&other.id?m.id:o.ref}))
 m.items=readMap({...m,items:[...m.items,...items]}).items
}
export function terrainLayout(m){
 // Only propose subdivisions that preserve both dimensions without rounding.
 const levels=[]
 if(m.step%100===0)for(let level=1;level<=7;level++){
  const side=2**level
  if(m.width%side||m.height%side||Math.min(m.width,m.height)<2*side)continue
  levels.push({level,side,leaves:side*side,xNode:m.width/side+1,yNode:m.height/side+1})
 }
 return {x:m.width+1,y:m.height+1,grid:m.step,width:m.width*m.step,height:m.height*m.step,levels}
}
export function resurrectionTSV(data,radius,catalog,refs){
 const m=readMap(data)
 if(!integer(radius,1,2147483647))throw Error('Indicá un radio entero positivo en unidades del mapa.')
 const {issues,terrain,blocked}=analyze(m,catalog,refs)
 if(issues.length)throw Error(issues[0].text)
 const {x,y}=location(m,m.items.find(o=>o.kind==='spawn'))
 if(radius>=Math.min(x,y,terrain.width-x,terrain.height-y))throw Error('El radio toca el límite del terreno.')
 // Distance to the closest point of each occupied cell, including corners.
 for(let i=0;i<blocked.length;i++){
  if(!blocked[i])continue
  const left=i%m.width*m.step,bottom=Math.floor(i/m.width)*m.step
  const dx=Math.max(left-x,0,x-left-m.step),dy=Math.max(bottom-y,0,y-bottom-m.step)
  if(dx*dx+dy*dy<=radius*radius)throw Error('El radio toca un obstáculo. Reducilo o mové la aparición.')
 }
 return [m.id,x,y,radius].join('\t')+'\r\n'
}

export function paintObstacles(m,x,y,radius,on,previous=null){
 if(![x,y].every(Number.isFinite)||!integer(radius,1,24)||typeof on!=='boolean')throw Error('El radio del pincel de obstáculos tiene que estar entre 1 y 24.')
 const cells=new Uint8Array(m.width*m.height),keep=m.items.filter(o=>!o.paintBlock)
 for(const o of m.items)if(o.paintBlock)for(let j=o.y;j<o.y+o.h;j++)cells.fill(1,j*m.width+o.x,j*m.width+o.x+o.w)
 let changed=false
 const a=previous||{x,y},steps=Math.min(1024,Math.max(1,Math.ceil(Math.hypot(x-a.x,y-a.y)*2)))
 for(let s=0;s<=steps;s++){
  const u=a.x+(x-a.x)*s/steps,v=a.y+(y-a.y)*s/steps
  for(let j=Math.max(0,Math.floor(v-radius));j<Math.min(m.height,Math.ceil(v+radius));j++)for(let i=Math.max(0,Math.floor(u-radius));i<Math.min(m.width,Math.ceil(u+radius));i++){
   const k=j*m.width+i
   if(Math.hypot(i+.5-u,j+.5-v)<radius&&cells[k]!==+on){cells[k]=+on;changed=true}
  }
 }
 if(!changed)return false
 const rectangles=[]
 let prev=new Map()
 for(let y=0;y<m.height;y++){
  const next=new Map()
  for(let x=0;x<m.width;){
   if(!cells[y*m.width+x]){x++;continue}
   const start=x
   while(x<m.width&&cells[y*m.width+x])x++
   const key=start+':'+x,old=prev.get(key)
   if(old){old.h++;next.set(key,old)}
   else{const rect={x:start,y,w:x-start,h:1};rectangles.push(rect);next.set(key,rect)}
  }
  prev=next
 }
 if(keep.length+rectangles.length>8192)throw Error('El plano supera el límite de obstáculos.')
 let id=1+Math.max(0,...keep.map(o=>o.id))
 if(id+rectangles.length>2147483647)throw Error('El plano supera el límite de identificadores.')
 m.items=[...keep,...rectangles.map(r=>({...r,id:id++,kind:'block',solid:true,nif:'',ref:0,destX:0,destY:0,paintBlock:true}))]
 return true
}
export function analyze(m,catalog,refs={}){
 const {width:w,height:h,items}=m
 const blocked=new Uint8Array(w*h),prev=new Int32Array(w*h).fill(-1)
 blocked.painted=new Uint8Array(w*h)
 const issues=[],key=(x,y)=>y*w+x
 const mark=(o,text)=>issues.push({id:o?.id??null,text:(o?kinds[o.kind]+' #'+o.id+' · ':'')+text})
 const terrain=terrainLayout(m)
 if(!terrain.levels.length)mark(null,'MapTool requiere filas y columnas pares y un paso múltiplo de 100 para conservar estas dimensiones.')
 if(!m.name.trim())mark(null,'Falta el nombre del mapa.')
 if(refs.maps?.has(m.id))mark(null,'El ID ya pertenece a '+refs.maps.get(m.id).name+' en v487. Elegí otro para tu mapa nuevo.')
 if(!m.id)mark(null,'Asigná un ID de mapa para revisar los destinos.')
 const points=new Set(),npcIds=new Set()
 for(const o of items){
  if(o.kind==='block'||o.kind==='prop'&&o.solid){
   for(let y=o.y;y<o.y+o.h;y++){
    blocked.fill(1,key(o.x,y),key(o.x+o.w,y))
    if(o.paintBlock)blocked.painted.fill(1,key(o.x,y),key(o.x+o.w,y))
   }
  }
  if(o.kind==='prop'&&(!o.nif||catalog&&!catalog.has(o.nif)))mark(o,'Elegí un NIF del catálogo local.')
  if(o.kind==='npc'&&o.ref){
   if(npcIds.has(o.ref))mark(o,'El ID de NPC ya se usa en otra ubicación.')
   npcIds.add(o.ref)
  }
  if(o.kind==='npc'&&!o.ref)mark(o,'Falta el ID del NPC.')
  if(o.kind==='npc'&&o.ref&&refs.npcs?.size&&!refs.npcs.has(o.ref))mark(o,'El ID no figura en las ubicaciones NPC locales. Revisá la ficha.')
  if(o.kind==='portal'&&o.ref&&o.ref!==m.id&&refs.maps?.size){
   const dest=refs.maps.get(o.ref)
   if(!dest)mark(o,'El mapa de destino no figura en la tabla local.')
   else if(o.destX>=dest.width||o.destY>=dest.height)mark(o,'El destino queda fuera de '+dest.name+'.')
  }
  if(o.kind==='portal'&&!o.ref)mark(o,'Falta el ID del mapa de destino.')
  if(['npc','spawn','portal'].includes(o.kind)){
   const k=key(o.x,o.y)
   if(points.has(k))mark(o,'Comparte celda con otro punto interactivo.')
   points.add(k)
  }
 }
 const starts=items.filter(o=>o.kind==='spawn')
 if(starts.length!==1)mark(null,'Se requiere exactamente un punto de aparición.')
 const start=starts[0],queue=[]
 if(starts.length===1&&!blocked[key(start.x,start.y)]){
  const k=key(start.x,start.y)
  prev[k]=k;queue.push(k)
 }
 for(let i=0;i<queue.length;i++){
  const k=queue[i],x=k%w
  for(const n of [x?k-1:-1,x<w-1?k+1:-1,k-w,k+w]){
   if(n>=0&&n<w*h&&!blocked[n]&&prev[n]===-1){prev[n]=k;queue.push(n)}
  }
 }
 for(const o of items){
  if(!['npc','spawn','portal'].includes(o.kind))continue
  const k=key(o.x,o.y)
  if(blocked[k])mark(o,'Está dentro de un obstáculo.')
  else if(queue.length&&prev[k]===-1)mark(o,'No hay camino desde la aparición.')
  if(o.kind==='portal'&&o.ref&&o.ref===m.id){
   const x=Math.floor(o.destX/m.step),y=Math.floor(o.destY/m.step)
   if(x>=w||y>=h)mark(o,'El destino queda fuera del plano.')
   else if(blocked[key(x,y)])mark(o,'El destino está bloqueado.')
  }
 }
 function route(o){
  const path=[]
  if(!o)return path
  let k=key(o.x,o.y)
  while(prev[k]>=0){
   path.push([k%w,Math.floor(k/w)])
   if(prev[k]===k)break
   k=prev[k]
  }
  return path.reverse()
 }
 return {issues,route,blocked,prev,terrain,reachable:queue.length}
}

// Preview in world coordinates. The EMR uses bottom-up rows with one bit per 100 units.
export function canStand(m,blocked,mask,x,y){
 if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>=m.width*m.step||y>=m.height*m.step)return false
 if(blocked.painted?.[Math.floor(y/m.step)*m.width+Math.floor(x/m.step)])return false
 if(mask){
  const step=mask.step||100,bytes=mask.bytes||mask
  const k=Math.floor(y/step)*Math.ceil(m.width*m.step/step)+Math.floor(x/step)
  return k>=0&&(k>>3)<bytes.length&&!(bytes[k>>3]&(1<<(k&7)))
 }
 return !blocked[Math.floor(y/m.step)*m.width+Math.floor(x/m.step)]
}
export function portalAt(m,x,y){
 let nearest=null,distance=Infinity
 for(const o of m.items){
  if(o.kind!=='portal')continue
  const p=location(m,o),d=Math.hypot(p.x-x,p.y-y)
  if(d<=o.srcRadius&&d<distance){nearest=o;distance=d}
 }
 return nearest
}
export function crossPortal(m,portal,blocked,mask){
 if(!portal?.ref)throw Error('Falta configurar el destino del portal.')
 if(portal.ref!==m.id)throw Error('Destino externo · mapa '+portal.ref+' · X '+portal.destX+' · Y '+portal.destY+'. La prueba se limita a este mapa.')
 if(!canStand(m,blocked,mask,portal.destX,portal.destY))throw Error('La llegada está bloqueada o fuera del terreno.')
 return {x:portal.destX,y:portal.destY}
}

// Compute both arrivals before editing. Keep them outside every trigger, including their radii.
export function addReturn(m,source,x,y,check,target=null){
 if(!m.id||source?.kind!=='portal'||!m.items.includes(source))throw Error('Elegí un portal y asigná el ID del mapa.')
 const occupied=new Set(m.items.filter(o=>['npc','portal','spawn'].includes(o.kind)).map(o=>o.x+o.y*m.width))
 const free=(i,j)=>integer(i,0,m.width-1)&&integer(j,0,m.height-1)&&!occupied.has(i+j*m.width)&&!check.blocked[i+j*m.width]
 if(target){
  if(target===source||target.kind!=='portal'||!m.items.includes(target))throw Error('Elegí dos portales distintos.')
  if(check.blocked[target.x+target.y*m.width])throw Error('El portal B está en un obstáculo.')
 }else if(!free(x,y))throw Error('Elegí una celda libre para el portal de regreso.')
 const other=target||{...source,x,y,dx:0,dy:0}
 const a=location(m,source),b=location(m,other)
 if(Math.hypot(a.x-b.x,a.y-b.y)<=source.srcRadius+other.srcRadius)throw Error('Separá los portales para que sus accesos no se superpongan.')
 const triggers=[...m.items.filter(o=>o.kind==='portal'),...(target?[]:[other])].map(o=>({...location(m,o),r:o.srcRadius}))
 const used=new Set()
 function landing(p,r){
  const w=m.width,h=m.height,step=m.step
  const start=p.x+p.y*w
  if(check.reachable&&check.prev[start]<0)throw Error('El portal no es accesible desde la aparición.')
  const queue=[start],seen=new Set(queue)
  for(let i=0;i<queue.length;i++){
   const k=queue[i],cx=k%w,cy=Math.floor(k/w)
   const X=Math.round((cx+.5)*step),Y=Math.round((cy+.5)*step)
   if(free(cx,cy)&&!used.has(k)&&Math.min(X,Y,w*step-X,h*step-Y)>r&&
     triggers.every(t=>Math.hypot(X-t.x,Y-t.y)>r+t.r)){
    let clear=true
    for(let j=Math.floor((Y-r)/step);j<=Math.floor((Y+r)/step)&&clear;j++)
     for(let l=Math.floor((X-r)/step);l<=Math.floor((X+r)/step);l++)if(check.blocked[j*w+l]){clear=false;break}
    if(clear){used.add(k);return {ref:m.id,destX:X,destY:Y}}
   }
   for(const n of [cx+1<w?k+1:-1,cx?k-1:-1,k+w,k-w]){
    if(n>=0&&n<w*h&&!check.blocked[n]&&!seen.has(n)){seen.add(n);queue.push(n)}
   }
  }
  throw Error('Falta espacio para una llegada libre. Probá con radios menores.')
 }
 const there=landing(other,source.destRadius),back=landing(source,other.destRadius)
 const partner=target||addPoint(m,'portal',x,y)
 if(!target)Object.assign(partner,{nif:source.nif,scale:source.scale,z:source.z,yaw:source.yaw,srcRadius:source.srcRadius,destRadius:source.destRadius})
 Object.assign(partner,back)
 Object.assign(source,there)
 return partner
}

// Original example terrain. Only reference scenery available in the user's catalog.
export function valleyMap(objects=[],refs={}){
 let id=904
 while(refs.maps?.has(id))id++
 const m={...emptyMap(),name:'Valle de los cuatro pasos',id,width:128,height:128,step:1500,heights:[],colors:[]}
 const hill=(x,y,cx,cy,r)=>Math.exp(-((x-cx)**2+(y-cy)**2)/(2*r*r))
 const pathY=x=>64+23*Math.sin((x-64)/24)
 const pathX=y=>64-14*Math.sin((y-64)/15)
 const distance=(x,y)=>Math.min(Math.abs(y-pathY(x)),Math.abs(x-pathX(y)))
 const height=(x,y)=>{
  const ridge=hill(x,y,27,92,14)+hill(x,y,92,25,14)+hill(x,y,94,109,10)+hill(x,y,27,16,11)
  const wave=520*Math.sin(x/8)*Math.cos(y/6)+260*Math.sin(x/5+y/4)
  return Math.round((ridge*10300+wave+1050)*(1-Math.exp(-.5*(distance(x,y)/15)**2)))
 }
 for(let y=0;y<=128;y++)for(let x=0;x<=128;x++)m.heights.push(height(x,y))
 let seed=904
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const gates=[[14,Math.floor(pathY(14))],[113,Math.floor(pathY(113))],[Math.floor(pathX(14)),14],[Math.floor(pathX(113)),113]]
 const plaza=(x,y)=>Math.min(Math.hypot(x-64,y-64),...gates.map(([i,j])=>Math.hypot(x-i,y-j)))
 const trees=objects.filter(o=>o.group==='Objeto'&&/^1500_Tree_0[12]$/i.test(o.name))
 const rocks=objects.filter(o=>o.group==='Objeto'&&/^256_(Stone_0[67]|Rock_03)$/i.test(o.name))
 const model=objects.find(o=>o.portal===true)?.nif||''
 addPoint(m,'spawn',64,64)
 for(let i=0;i<4;i+=2){
  const gate=addPoint(m,'portal',...gates[i])
  Object.assign(gate,{nif:model,srcRadius:850,destRadius:350,scale:1.5})
  addReturn(m,gate,...gates[i+1],analyze(m))
 }
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  const z=height(x+.5,y+.5),d=distance(x+.5,y+.5),p=plaza(x,y)
  const trail=d<1.45||p<4
  const moss=Math.sin(x/6)+Math.cos(y/5)+Math.sin((x+y)/7)
  const color=trail?[194,162,109]:z>8700?[171,177,164]:z>6100?[112,124,106]:[83+moss*6,131+moss*7,78+moss*4]
  const noise=rand()*12-6
  m.colors.push(color.reduce((n,c)=>n*256+Math.round(c+noise),0))
  if(d<4||p<7||x<3||x>124||y<3||y>124||rand()>(moss>.5?.062:.016))continue
  const pool=z>5600||rand()<.17?rocks:trees
  if(!pool.length)continue
  const nif=pool[Math.floor(rand()*pool.length)].nif
  Object.assign(addPoint(m,'prop',x,y),{nif,scale:1.2+rand()*1.4,yaw:Math.floor(rand()*360)})
 }
 return readMap(m)
}
