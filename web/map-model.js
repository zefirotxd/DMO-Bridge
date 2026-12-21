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
 return {...emptyMap(),...(colors?{colors:colors.slice()}:{}),...(heights?.some(Boolean)?{heights:heights.slice()}:{}),name:data.name,id:data.id,width:data.width,height:data.height,step:data.step,items}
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
export function analyze(m,catalog,refs={}){
 const {width:w,height:h,items}=m
 const blocked=new Uint8Array(w*h),prev=new Int32Array(w*h).fill(-1)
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
   for(let y=o.y;y<o.y+o.h;y++)blocked.fill(1,key(o.x,y),key(o.x+o.w,y))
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
