import {elevation,surface,location} from './map-model.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'

export function createMapView(canvas,palette,load,dispose,events){
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.02,1600)
 scene.background=new T.Color(0x101921)
 const controls=new OrbitControls(camera,canvas)
 controls.mouseButtons.LEFT=null
 controls.mouseButtons.RIGHT=T.MOUSE.ROTATE
 controls.mouseButtons.MIDDLE=T.MOUSE.PAN
 controls.minDistance=1;controls.maxDistance=460
 controls.maxPolarAngle=Math.PI*.485
 controls.screenSpacePanning=false
 const light=new T.DirectionalLight(0xfff1d8,2.2)
 light.position.set(6,12,3)
 scene.add(light,new T.HemisphereLight(0xd9eeff,0x56766e,1.65))
 const grid=new T.Group(),layer=new T.Group(),cache=new Map(),instances=new Map()
 scene.add(grid,layer)
 const box=new T.BoxGeometry(),orb=new T.SphereGeometry(.32,18,12)
 const circle=new T.TorusGeometry(.39,.075,8,32)
 const body=new T.CapsuleGeometry(.2,.48,5,12)
 const ring=new T.RingGeometry(.46,.51,40)
 const materials={}
 for(const [key,color] of Object.entries(palette))materials[key]=new T.MeshStandardMaterial({color,roughness:.8})
 const highlight=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide})
 const ghost=new T.Mesh(box,new T.MeshBasicMaterial({color:0x63ffdc,transparent:true,opacity:.45,depthWrite:false}))
 ghost.visible=false;scene.add(ghost)
 const ray=new T.Raycaster()
 const brushLine=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffdb80,depthTest:false,transparent:true}))
 brushLine.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(65*3),3))
 brushLine.visible=false;brushLine.frustumCulled=false;brushLine.renderOrder=5;scene.add(brushLine)
 let ground,painting=false,last
 const level=(x,y)=>surface(state.map,x,y)/state.map.step
 let state,frame,signature='',active=true,drag=null,shape=''
 let motionTimer=0,lastMotion=0
 function animateNearby(now){
  const counter=canvas.dataset
  if(!state?.animate){
   if(counter.moving!=='0'){
    counter.moving='0'
    for(const {doc} of cache.values())if(doc?.sample)doc.sample(0)
   }
   return
  }
  const candidates=[]
  for(const group of instances.values()){
   const o=group.userData.item
   const doc=o&&(['npc','portal'].includes(o.kind)||o.mapMotion||o.mapEffect)?cache.get(o.nif)?.doc:null
   const d=o?.id===state.selected?-1:group.position.distanceToSquared(controls.target)
   if(doc?.sample)candidates.push({doc,d,kind:o.kind})
   if(group.userData.effect)candidates.push({doc:group.userData.effect,d})
  }
  candidates.sort((a,b)=>a.d-b.d)
  const docs=new Set()
  for(const {doc} of candidates){docs.add(doc);if(docs.size===5)break}
  counter.moving=String(docs.size)
  counter.effects=String([...docs].filter(doc=>doc.particle).length)
  counter.portalMotions=String(candidates.filter(c=>c.kind==='portal'&&docs.has(c.doc)&&c.doc.portalMotion).length)
  counter.textureMotions=String(candidates.filter(c=>c.kind==='prop'&&docs.has(c.doc)&&c.doc.portalMotion).length)
  if(docs.size&&now-lastMotion>=55){
   lastMotion=now
   for(const doc of docs)doc.sample(now/1000%doc.length,canvas.height)
   counter.motionFrame=String(Number(counter.motionFrame||0)+1)
  }
  if(docs.size&&!motionTimer)motionTimer=setTimeout(()=>{motionTimer=0;if(state?.animate)redraw()},65)
 }
 function redraw(){
  if(!active||frame)return
  frame=requestAnimationFrame(now=>{
   frame=0
   if(active){
    animateNearby(now)
    animateWalker(now)
    events.target(controls.target.x,-controls.target.z)
    renderer.render(scene,camera)
   }
  })
 }
 controls.addEventListener('change',redraw)
 function fit(){
  focusAfterLoad=null
  const {width:w,height:h}=state.map
  const heights=state.map.heights||[0],lo=Math.min(...heights)/state.map.step,hi=Math.max(...heights)/state.map.step
  controls.target.set(w/2,(lo+hi)/2,-h/2)
  const d=Math.max(w/camera.aspect,h)*1.35+Math.min(w,h)*.36+(hi-lo)*1.4
  camera.position.copy(controls.target).add(new T.Vector3(.27,.78,.6).normalize().multiplyScalar(d))
  controls.maxDistance=Math.max(460,d*2)
  camera.far=Math.max(1600,d*4);camera.updateProjectionMatrix();controls.update();redraw()
 }
 function resize(){
  const w=canvas.parentElement.clientWidth,h=canvas.parentElement.clientHeight
  if(!w||!h)return
  if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();redraw()
 }
 const observer=new ResizeObserver(resize)
 observer.observe(canvas.parentElement)
 function floor(){
  for(const obj of [...grid.children]){obj.geometry.dispose();obj.material.map?.dispose();obj.material.dispose();grid.remove(obj)}
  const {map,check,reach,selected}=state,{width:w,height:h}=map
  const geometry=new T.PlaneGeometry(w,h,w,h).toNonIndexed()
  const pos=geometry.attributes.position
  for(let i=0;i<pos.count;i++)pos.setZ(i,elevation(map,Math.round(pos.getX(i)+w/2),Math.round(pos.getY(i)+h/2))/map.step)
  geometry.computeVertexNormals()
  const colors=[]
  for(let y=h-1;y>=0;y--)for(let x=0;x<w;x++){
   const color=new T.Color(map.colors?.[y*w+x]??(reach&&check.prev[y*w+x]>=0?0x21423d:0x20303e))
   for(let i=0;i<6;i++)colors.push(color.r,color.g,color.b)
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const texture=state.baseImage?new T.CanvasTexture(state.baseImage):null
  if(texture)texture.colorSpace=T.SRGBColorSpace
  const plane=new T.Mesh(geometry,new T.MeshStandardMaterial({map:texture,vertexColors:!texture,side:T.DoubleSide}))
  plane.rotation.x=-Math.PI/2;plane.position.set(w/2,0,-h/2);grid.add(plane);ground=plane;ground.updateMatrixWorld()
  if(state.mask){
   const texture=new T.CanvasTexture(state.mask)
   texture.colorSpace=T.SRGBColorSpace
   texture.magFilter=texture.minFilter=T.NearestFilter
   texture.generateMipmaps=false
   const overlay=new T.Mesh(geometry.clone(),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}))
   overlay.rotation.copy(plane.rotation);overlay.position.copy(plane.position)
   grid.add(overlay)
  }
  if(state.gridLines){
  const lines=[]
  const vertex=(x,y)=>lines.push(x,elevation(map,x,y)/map.step+.008,-y)
  for(let y=0;y<=h;y++)for(let x=0;x<=w;x++){
   if(x<w){vertex(x,y);vertex(x+1,y)}
   if(y<h){vertex(x,y);vertex(x,y+1)}
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(lines,3))
  grid.add(new T.LineSegments(geo,new T.LineBasicMaterial({color:0x54727d,transparent:true,opacity:.44})))
  }
  canvas.dataset.gridLines=String(state.gridLines)
  const item=map.items.find(o=>o.id===selected)
  if(item?.kind==='portal'){
   const {x,y}=location(map,item)
   const drawRadius=(cx,cy,r,color)=>{
    const vertices=[]
    for(let k=0;k<=80;k++){
     const a=k*Math.PI/40
     const px=(cx+r*Math.cos(a))/map.step,py=(cy+r*Math.sin(a))/map.step
     vertices.push(new T.Vector3(px,level(Math.min(w,Math.max(0,px)),Math.min(h,Math.max(0,py)))+.06,-py))
    }
    const line=new T.Line(new T.BufferGeometry().setFromPoints(vertices),new T.LineBasicMaterial({color,transparent:true,depthTest:false,depthWrite:false}))
    line.renderOrder=4;grid.add(line)
   }
   if(state.portalGuides){
    drawRadius(x,y,item.srcRadius,palette.portal)
    if(item.ref&&item.ref===map.id)drawRadius(item.destX,item.destY,item.destRadius,0xffcf64)
   }
  }
  const path=check.route(item)
  if(path.length>1)grid.add(new T.Line(new T.BufferGeometry().setFromPoints(path.map(([x,y])=>new T.Vector3(x+.5,level(x+.5,y+.5)+.04,-y-.5))),new T.LineBasicMaterial({color:0x72ffca})))
 }
 const batches=[]
 const supportRay=new T.Raycaster(),supportDown=new T.Vector3(0,-1,0),supports=[]
 const heightsForNpc=new Map()
 function supportHeight(x,y){
  let h=level(x,y)
  supportRay.set(new T.Vector3(x,1000000/state.map.step,-y),supportDown)
  for(const {model,bounds} of supports){
   if(x<bounds.min.x||x>bounds.max.x||-y<bounds.min.z||-y>bounds.max.z)continue
   const hit=supportRay.intersectObject(model,true)[0]
   if(hit)h=Math.max(h,hit.point.y)
  }
  return h
 }
 function refreshSupports(){
  supports.length=0;heightsForNpc.clear()
  for(const o of state.map.items){
   if(!o.basePick)continue
   const doc=cache.get(o.nif)?.support
   if(!doc)continue
   const model=doc.root.clone(true),p=location(state.map,o),step=state.map.step
   const x=p.x/step,y=p.y/step
   transform(model,o)
   model.position.set(x,level(x,y)+o.z/step,-y)
   model.updateMatrixWorld(true)
   supports.push({model,bounds:new T.Box3().setFromObject(model)})
  }
 }
 let pending=0,focusAfterLoad=null
 function clearLayer(){
  for(const mesh of batches)mesh.dispose()
  batches.length=0;layer.clear();instances.clear()
 }
 const isOccluder=o=>o.kind==='prop'&&/(?:^|[\\/])PlanarOccluder\.nif$/i.test(o.nif)
 const up=new T.Vector3(0,1,0)
 function transform(model,o,profile){
  // DMO applies the Model.dat scale to characters, not to terrain props.
  const toolScale=o.kind==='npc'?(profile?.toolScale??1):1
  model.scale.setScalar(o.scale*toolScale/state.map.step)
  model.quaternion.identity()
  if(o.rotation){
   const [a,b,c,d,e,f,g,h,i]=o.rotation
   model.setRotationFromMatrix(new T.Matrix4().set(a,c,-b,0,g,i,-h,0,-d,-f,e,0,0,0,0,1))
  }
  // MapNpc angles use Gamebryo MakeZRotation, clockwise in the source basis.
  // Prop yaw and exported matrices already use the editor convention.
  model.rotateOnWorldAxis(up,(o.kind==='npc'?-o.yaw:o.yaw)*Math.PI/180)
 }
 function drawCopies(source,entries){
  const temp=new T.Object3D(),step=state.map.step
  const matrices=entries.map(o=>{
   const p=location(state.map,o),x=p.x/step,y=p.y/step
   if(source)transform(temp,o)
   else temp.scale.set(.22,.32,.22)
   temp.position.set(x,level(x,y)+o.z/step+(source?0:.16),-y)
   temp.updateMatrix()
   return temp.matrix.clone()
  })
  const parts=source?source.root.children:[{geometry:box,material:materials.prop}]
  for(const part of parts){
   const mesh=new T.InstancedMesh(part.geometry,part.material,entries.length)
   mesh.userData.entries=entries
   for(let i=0;i<entries.length;i++)mesh.setMatrixAt(i,matrices[i])
   batches.push(mesh);layer.add(mesh)
  }
 }
 function populate(){
  layer.visible=true
  canvas.dataset.preloading='false'
  clearLayer();refreshSupports()
  const copies=new Map(),missing=[],npcScales=[],npcFacing=[],npcTextures=[]
  let models=0,markers=0,failed=0,occluders=0
  for(const o of state.map.items){
   if(!state.helpers&&isOccluder(o)&&o.id!==state.selected){occluders++;continue}
   const entry=cache.get(o.nif),fx=state.animate&&o.mapEffect?entry?.effect:null
   const normal=entry&&((o.kind==='npc'&&entry.item.group!=='Objeto')||(['prop','portal'].includes(o.kind)&&entry.item.group==='Objeto'))&&entry.doc
   const src=normal||fx
   if(o.kind==='prop'||o.kind==='npc'||o.kind==='portal'){
    if(src)models++
    else{
     markers++
     if(o.nif&&!state.markersOnly&&(!entry||entry.failed))failed++
    }
   }
   if(o.kind==='prop'&&!fx&&!(state.animate&&src?.portalMotion)&&state.selected!==o.id&&(src||state.map.items.length>150)){
    if(src){
     // Spatial batches let the camera cull distant sectors when zoomed in.
     const key=state.map.items.length>500?Math.floor(o.x/24)+','+Math.floor(o.y/24):'all'
     if(!copies.has(src))copies.set(src,new Map())
     const sectors=copies.get(src)
     if(!sectors.has(key))sectors.set(key,[])
     sectors.get(key).push(o)
    }else missing.push(o)
    continue
   }
   const group=new T.Group()
   group.userData.item=o;group.userData.effect=fx
   const cx=o.x+o.w/2+(o.dx||0),cy=o.y+o.h/2+(o.dy||0)
   const z=o.kind==='npc'&&o.z===0?supportHeight(cx,cy):level(cx,cy)
   if(o.kind==='npc')heightsForNpc.set(o.id,z*state.map.step)
   group.position.set(cx,z,-cy)
   if(src){
    const model=src.root.clone(true)
    transform(model,o,entry?.item);model.position.y=o.z/state.map.step
    if(o.kind==='npc'){
     npcScales.push([o.id,model.scale.x*state.map.step])
     const materials=model.children.map(mesh=>mesh.material).filter(Boolean)
     npcTextures.push([o.id,materials.filter(m=>m.map).length,materials.filter(m=>m.map?.userData.bridgeExternal).length])
     const front=new T.Vector3(0,0,1).applyQuaternion(model.quaternion)
     npcFacing.push([o.id,[front.x,front.z]])
    }
    group.add(model)
    if(fx&&normal){
     const cloud=fx.root.clone(true);transform(cloud,o);cloud.position.y=o.z/state.map.step;group.add(cloud)
    }
   }else{
    const mesh=new T.Mesh(({npc:body,portal:circle,spawn:orb})[o.kind]||box,materials[o.kind])
    if(o.kind==='prop'||o.kind==='block'){
     mesh.scale.set(o.w*.98,o.kind==='block'?.6:.85,o.h*.98)
     if(o.kind==='prop'){mesh.scale.multiplyScalar(o.scale);mesh.rotation.y=o.yaw*Math.PI/180}
     mesh.position.y=mesh.scale.y/2+(o.z||0)/state.map.step
    }else mesh.position.y=o.kind==='spawn'?.35:.52
    group.add(mesh)
   }
   if(state.selected===o.id){
    const mark=new T.Mesh(ring,highlight)
    mark.rotation.x=-Math.PI/2;mark.position.y=.035
    mark.scale.set(o.w*1.2,o.h*1.2,1);group.add(mark)
   }
   layer.add(group);instances.set(o.id,group)
  }
  for(const [source,sectors] of copies)for(const entries of sectors.values())drawCopies(source,entries)
  if(missing.length)drawCopies(null,missing)
  canvas.dataset.instancedProps=String([...copies.values()].reduce((n,sectors)=>n+[...sectors.values()].reduce((s,items)=>s+items.length,0),0))
  canvas.dataset.instanceBatches=String(batches.length)
  canvas.dataset.npcScales=JSON.stringify(npcScales)
  canvas.dataset.npcFacing=JSON.stringify(npcFacing)
  canvas.dataset.npcTextures=JSON.stringify(npcTextures)
  const remaining=[...cache.values()].filter(e=>!e.settled).length
  events.status(models,markers,remaining,cache.size,failed,supports.length,heightsForNpc,occluders)
  if(focusAfterLoad!==null){
   const item=instances.get(focusAfterLoad)?.userData.item
   if(!item)focusAfterLoad=null
   else if(cache.get(item.nif)?.doc)focus(item.id)
  }
  redraw()
 }
 function preloadScene(){
  const entries=[...cache.values()],remaining=entries.filter(e=>!e.settled).length
  if(!remaining){populate();return}
  if(layer.visible){
   clearLayer();supports.length=0;heightsForNpc.clear()
   layer.visible=false
  }
  canvas.dataset.preloading='true'
  events.status(0,0,remaining,entries.length,entries.filter(e=>e.failed&&!e.effect).length,0,new Map(),0)
  redraw()
 }
 function fill(){
  if(!active)return
  while(pending<2){
   const priority=cache.get(state.map.items.find(o=>o.id===state.selected)?.nif)
   const entries=[...cache.values()]
   const entry=priority&&!priority.started?priority:entries.find(e=>e.supportNeeded&&!e.started)||entries.find(e=>!e.started)
   if(!entry)break
   entry.started=true;pending++
   ;(async()=>{
    try{
     const doc=await (entry.portalMotion?load(entry.item,false,false,undefined,true).catch(()=>load(entry.item)):load(entry.item))
     if(active&&cache.get(entry.item.nif)===entry)entry.doc=doc
     else {dispose(doc);return}
    }catch{entry.failed=true}
    if(entry.supportNeeded&&active&&cache.get(entry.item.nif)===entry)try{
     const support=await load(entry.item,true)
     if(active&&cache.get(entry.item.nif)===entry)entry.support=support
     else dispose(support)
    }catch{}
    if(entry.effectNeeded&&active&&cache.get(entry.item.nif)===entry)try{
     const effect=await load(entry.item,false,true)
     if(active&&cache.get(entry.item.nif)===entry)entry.effect=effect
     else dispose(effect)
    }catch{}
   })().finally(()=>{
    entry.settled=true
    pending--
    if(!active)return
    fill()
    if(cache.get(entry.item.nif)===entry)preloadScene()
   })
  }
 }
 let catalogSource,catalogIndex
 function update(next){
  state=next;active=true;resize()
  const {map,objects}=state
  const dims=map.width+'x'+map.height
  if(dims!==shape){shape=dims;fit()}
  if(catalogSource!==objects){
   catalogSource=objects;catalogIndex=new Map(objects.map(item=>[item.nif,item]))
  }
  const needed=new Map()
  if(!state.markersOnly)for(const o of map.items){
   if(o.nif&&['npc','prop','portal'].includes(o.kind)&&(state.helpers||!isOccluder(o)))needed.set(o.nif,1+(needed.get(o.nif)||0))
  }
  const floorFiles=new Set(map.items.filter(o=>o.basePick).map(o=>o.nif))
  const portalFiles=new Set(map.items.filter(o=>o.kind==='portal').map(o=>o.nif))
  const movingProps=new Set()
  const effects=new Set()
  // Prefer the selected emitter and nearby emitters; bound the initial preview budget.
  if(state.animate){
   const selected=map.items.find(o=>o.id===state.selected)
   const center=selected?location(map,selected):{x:controls.target.x*map.step,y:-controls.target.z*map.step}
   const list=map.items.filter(o=>o.mapEffect||o.mapMotion).map(o=>({o,p:location(map,o)}))
   list.sort((a,b)=>Math.hypot(a.p.x-center.x,a.p.y-center.y)-Math.hypot(b.p.x-center.x,b.p.y-center.y))
   for(const {o} of list){
    if(o.mapEffect&&effects.size<8)effects.add(o.nif)
    if((o.mapMotion||o.mapEffect)&&movingProps.size<12)movingProps.add(o.nif)
   }
  }
  for(const [key,entry] of cache)if(!needed.has(key)||entry.supportNeeded!==floorFiles.has(key)||entry.effectNeeded!==effects.has(key)||entry.portalMotion!==(portalFiles.has(key)||movingProps.has(key))){
   if(entry.doc)dispose(entry.doc)
   if(entry.support)dispose(entry.support)
   if(entry.effect)dispose(entry.effect)
   cache.delete(key)
  }
  for(const [nif] of [...needed].sort((a,b)=>b[1]-a[1])){
   const item=catalogIndex.get(nif)
   if(item&&!cache.has(nif))cache.set(nif,{item,supportNeeded:floorFiles.has(nif),effectNeeded:effects.has(nif),portalMotion:portalFiles.has(nif)||movingProps.has(nif)})
  }
  const stamp=JSON.stringify([state.revision,!!state.mask,!!state.baseImage,state.floorStamp,map.width,map.height,map.step,map.heights,map.colors,map.items.map(o=>[o.x,o.y,o.w,o.h,o.solid,o.kind]),state.reach,state.selected,state.portalGuides,state.gridLines])
  if(signature!==stamp){floor();signature=stamp}
  ghost.visible=false;brushLine.visible=false;preloadScene();fill()
 }
 function point(event){
  const r=canvas.getBoundingClientRect()
  ray.setFromCamera({x:2*(event.clientX-r.left)/r.width-1,y:1-2*(event.clientY-r.top)/r.height},camera)
  const p=ray.intersectObject(ground,false)[0]?.point
  if(!p)return null
  const x=Math.floor(p.x),y=Math.floor(-p.z)
  return x>=0&&y>=0&&x<state.map.width&&y<state.map.height?{x,y,u:p.x,v:-p.z}:null
 }
 canvas.addEventListener('dblclick',event=>{
  if(!state||visitCamera||state.brush||state.tool!=='select'||event.button!==0)return
  const p=point(event)
  if(p){event.preventDefault();if(events.enter?.(p))captureMouse()}
 })
 canvas.addEventListener('pointerdown',event=>{
  if(event.button!==0)return
  if(visitCamera){if(!locked()){lookDrag=event.pointerId;canvas.setPointerCapture(event.pointerId)}return}
  const p=point(event)
  if(state.brush){
   if(p){painting=true;last=p;canvas.setPointerCapture(event.pointerId);events.paint(p,true)}
   return
  }
  if(state.tool!=='select'){
   if(p)events.place(p.x,p.y,p.u,p.v)
   return
  }
  layer.updateMatrixWorld()
  const target=ray.intersectObjects(layer.children,true)[0]
  let hit=target?.object
  const marker=hit?.userData.entries?.[target.instanceId]
  while(hit&&!hit.userData.item)hit=hit.parent
  const o=marker||hit?.userData.item||p&&state.map.items.findLast(v=>p.x>=v.x&&p.y>=v.y&&p.x<v.x+v.w&&p.y<v.y+v.h)
  if(o&&p){
   drag={id:o.id,dx:o.x-p.x,dy:o.y-p.y,w:o.w,h:o.h}
   canvas.setPointerCapture(event.pointerId)
  }
  focusAfterLoad=null;events.select(o?.id??null)
 })
 canvas.addEventListener('pointermove',event=>{
  if(visitCamera){
   if((locked()||lookDrag===event.pointerId)&&visitState&&(event.movementX||event.movementY)){
    orbitYaw-=event.movementX*.008
    orbitPitch=Math.max(-.48,Math.min(.82,orbitPitch+event.movementY*.005))
    visit(...visitState.args)
   }
   return
  }
  const p=point(event)
  if(p)events.coords(p.x,p.y,Math.round(surface(state.map,p.u,p.v)))
  if(painting&&p&&Math.hypot(p.u-last.u,p.v-last.v)>.38){
   last=p;events.paint(p,false)
  }
  brushLine.visible=Boolean(p&&state.brush&&state.radius>0&&state.radius<=24)
  if(brushLine.visible){
   const pos=brushLine.geometry.attributes.position
   for(let i=0;i<=64;i++){
    const angle=i*Math.PI/32
    const x=Math.max(0,Math.min(state.map.width,p.u+state.radius*Math.cos(angle)))
    const y=Math.max(0,Math.min(state.map.height,p.v+state.radius*Math.sin(angle)))
    pos.setXYZ(i,x,level(x,y)+.03,-y)
   }
   pos.needsUpdate=true
  }
  ghost.visible=Boolean(p&&!drag&&!state.brush&&state.tool!=='select')
  if(ghost.visible){
   const arrival=state.tool==='arrival',x=arrival?p.u:p.x+.5,y=arrival?p.v:p.y+.5
   ghost.material.color.setHex(arrival?0xffcf64:0x63ffdc)
   ghost.position.set(x,level(x,y)+.25,-y)
  }
  if(drag&&p){
   const group=instances.get(drag.id)
   const x=Math.max(0,Math.min(state.map.width-drag.w,p.x+drag.dx))
   const y=Math.max(0,Math.min(state.map.height-drag.h,p.y+drag.dy))
   if(group){
    const o=group.userData.item,cx=x+drag.w/2+(o.dx||0),cy=y+drag.h/2+(o.dy||0)
    group.position.set(cx,o.kind==='npc'&&o.z===0?supportHeight(cx,cy):level(cx,cy),-cy)
   }
   drag.to={x,y}
  }
  redraw()
 })
 canvas.addEventListener('lostpointercapture',()=>{lookDrag=null})
 canvas.addEventListener('pointerup',()=>{
  lookDrag=null
  if(painting)events.paintEnd?.()
  painting=false
  if(drag?.to)events.move(drag.id,drag.to)
  drag=null
 })
 canvas.addEventListener('pointercancel',()=>{painting=false;drag=null;populate()})
 canvas.addEventListener('pointerleave',()=>{ghost.visible=false;brushLine.visible=false;redraw()})
 function hide(){
  releaseMouse();active=false;painting=false;drag=null;focusAfterLoad=null;clearLayer()
  for(const entry of cache.values()){if(entry.doc)dispose(entry.doc);if(entry.support)dispose(entry.support);if(entry.effect)dispose(entry.effect)}
  cache.clear()
 }
 function focus(id){
  const instance=instances.get(id)
  if(!instance){if(canvas.dataset.preloading==='true')focusAfterLoad=id;return}
  const entry=cache.get(instance.userData.item.nif)
  focusAfterLoad=entry&&!entry.doc&&!entry.failed?id:null
  const bounds=new T.Box3().setFromObject(instance.children[0])
  if(bounds.isEmpty())return
  const direction=camera.position.clone().sub(controls.target).normalize()
  bounds.getCenter(controls.target)
  const size=bounds.getSize(new T.Vector3()).length()
  controls.minDistance=Math.min(.1,size*.5)
  camera.position.copy(controls.target).addScaledVector(direction,Math.max(.2,size*1.65))
  controls.update();redraw()
 }
 const walker=new T.Group(),companion=new T.Group()
 companion.visible=false;scene.add(companion)
 let petIdle=null,petMove=null,petBusy=false,petRoot=null,petDoc=null,petFloor=0
 const proxy=new T.Mesh(body,new T.MeshBasicMaterial({color:0xffd46e}))
 walker.add(proxy);walker.visible=false;scene.add(walker)
 let orbitYaw=0,orbitPitch=0,orbitZoom=1,lookDrag=null,mouseCaptured=false,wantCapture=false
 const locked=()=>document.pointerLockElement===canvas
 function captureMouse(){
  if(!canvas.requestPointerLock)return
  wantCapture=true
  try{canvas.requestPointerLock()?.catch(()=>{wantCapture=false})}catch{wantCapture=false}
 }
 function releaseMouse(){wantCapture=false;if(locked())document.exitPointerLock()}
 document.addEventListener('pointerlockchange',()=>{
  if(locked()&&!wantCapture){document.exitPointerLock();return}
  if(!locked()&&!mouseCaptured)return
  mouseCaptured=locked();canvas.dataset.walkMouse=mouseCaptured?'locked':'free'
  if(!mouseCaptured)wantCapture=false
  events.captureChanged?.(mouseCaptured)
 })
 canvas.addEventListener('wheel',event=>{
  if(!visitState||!event.deltaY)return
  event.preventDefault()
  const factor=event.deltaMode===1?16:event.deltaMode===2?200:1
  orbitZoom=Math.max(.48,Math.min(3,orbitZoom*Math.exp(Math.max(-240,Math.min(240,event.deltaY*factor))*.002)))
  visit(...visitState.args)
 },{passive:false})
 const heading=()=>({sin:Math.sin(orbitYaw),cos:Math.cos(orbitYaw)})
 let visitCamera=null,visitState=null,walkerIdle=null,walkerMove=null,walkerBusy=false,walkerRoot=null,walkerDoc=null,walkerBox=null,walkTimer=0
 function sector(x,y){
  focusAfterLoad=null
  controls.target.set(x,level(x,y),-y)
  camera.position.copy(controls.target).add(new T.Vector3(0,12,8))
  controls.update();redraw()
 }
 function selectWalker(moving){
  const next=moving&&walkerMove||walkerIdle
  if(next===walkerDoc)return
  if(walkerRoot)walker.remove(walkerRoot)
  walkerDoc=next
  walkerRoot=next?.root.clone(true)||null
  if(walkerRoot)walker.add(walkerRoot)
  proxy.visible=!walkerRoot
 }
 async function prepareWalker(){
  if(walkerIdle||walkerBusy)return
  const tamer=state.objects.find(o=>o.group==='Tamer'&&String(o.id)==='80001')
  if(!tamer)return
  walkerBusy=true
  try{
   walkerIdle=await load(tamer,false,false,'901101')
   walkerBox=new T.Box3().setFromObject(walkerIdle.root)
   if(visitState)visit(...visitState.args)
   try{walkerMove=await load(tamer,false,false,'901202')}catch{}
   if(visitState)visit(...visitState.args)
  }catch{}finally{walkerBusy=false;if(visitState?.args[5])preparePet()}
 }
 async function preparePet(){
  if(petIdle||petBusy||walkerBusy||!walkerIdle)return
  const agumon=state.objects.find(o=>o.group==='Digimon'&&String(o.id)==='31001')
  if(!agumon)return
  petBusy=true
  try{
   petIdle=await load(agumon,false,false,'901101')
   petFloor=new T.Box3().setFromObject(petIdle.root).min.y
   if(visitState)visit(...visitState.args)
   try{petMove=await load(agumon,false,false,'901202')}catch{}
   if(visitState)visit(...visitState.args)
  }catch{}finally{petBusy=false}
 }
 function showPet(pet,step){
  if(pet&&!petIdle)preparePet()
  companion.visible=Boolean(pet&&petIdle)
  canvas.dataset.companion=companion.visible?'Agumon':''
  canvas.dataset.companionPos=companion.visible?JSON.stringify([Math.round(pet.x*step),Math.round(pet.y*step)]):''
  if(!companion.visible)return
  const doc=pet.moving&&petMove||petIdle
  if(doc!==petDoc){
   if(petRoot)companion.remove(petRoot)
   petDoc=doc;petRoot=doc.root.clone(true);companion.add(petRoot)
  }
  const scale=petIdle.item.toolScale||1
  petRoot.scale.setScalar(scale/step);petRoot.position.y=Number.isFinite(petFloor)?-petFloor*scale/step:0
  canvas.dataset.companionHeight=String((petIdle.item.toolHeight||117)*scale)
  companion.position.set(pet.x,supportHeight(pet.x,pet.y),-pet.y)
  companion.rotation.y=Math.PI-Math.atan2(pet.dx,pet.dy)
 }
 function animateWalker(now){
  if(!visitState)return
  if(walkerDoc?.sample)walkerDoc.sample(now/1000%walkerDoc.length)
  if(companion.visible&&petDoc?.sample)petDoc.sample(now/1000%petDoc.length)
  if((walkerDoc?.sample||petDoc?.sample)&&!walkTimer)walkTimer=setTimeout(()=>{walkTimer=0;if(visitState)redraw()},65)
 }
 function visit(x,y,dx=0,dy=1,moving=false,pet=null,distance=2.5){
  if(!visitCamera)visitCamera={position:camera.position.clone(),target:controls.target.clone(),near:camera.near}
  visitState={args:[x,y,dx,dy,moving,pet,distance]}
  focusAfterLoad=null;controls.enabled=false;ghost.visible=brushLine.visible=false
  selectWalker(moving)
  const step=state.map.step,l=Math.hypot(dx,dy)||1,fx=dx/l,fy=dy/l
  const real=!!walkerBox&&!walkerBox.isEmpty(),sc=walkerIdle?.item.toolScale||1
  const units=(walkerIdle?.item.toolHeight||(real?walkerBox.max.y-walkerBox.min.y:170))*sc
  const height=units/step,z=supportHeight(x,y)
  walker.visible=true;walker.position.set(x,z,-y);walker.rotation.y=Math.PI-Math.atan2(fx,fy)
  proxy.scale.setScalar(height/.88);proxy.position.y=height/2
  if(walkerRoot){walkerRoot.scale.setScalar(sc/step);walkerRoot.position.y=real?-walkerBox.min.y*sc/step:0}
  canvas.dataset.walkAvatar=real?'Marcus Damon':'Marcador de escala'
  canvas.dataset.walkHeight=String(units)
  canvas.dataset.walkAction=walkerDoc&&walkerMove===walkerDoc?'run':'idle'
  showPet(pet,step)
  const {sin,cos}=heading(),zoom=Math.max(1.4,Math.min(8,distance*orbitZoom)),radius=zoom*Math.cos(orbitPitch)
  controls.target.set(x-height*.43*sin,z+height*.72,-y-height*.43*cos)
  camera.position.set(x-height*radius*sin,z+height*(1.42+zoom*Math.sin(orbitPitch)),-y+height*radius*cos)
  canvas.dataset.walkCameraYaw=String(orbitYaw)
  canvas.dataset.walkCameraZoom=String(zoom)
  canvas.dataset.walkDistance=String(distance)
  const worldY=-camera.position.z
  if(camera.position.x>=0&&camera.position.x<state.map.width&&worldY>=0&&worldY<state.map.height)
   camera.position.y=Math.max(camera.position.y,supportHeight(camera.position.x,worldY)+height*.65)
  camera.near=Math.max(.0001,height*.07);camera.updateProjectionMatrix()
  camera.lookAt(controls.target);redraw()
  const face=new T.Vector3(0,0,1).applyQuaternion(walker.quaternion)
  const forward=camera.getWorldDirection(new T.Vector3())
  canvas.dataset.walkFacing=String(face.x*fx-face.z*fy)
  canvas.dataset.cameraFacing=String(-forward.z)
  prepareWalker()
 }
 function endVisit(){
  if(!visitCamera)return
  orbitYaw=orbitPitch=0;orbitZoom=1;lookDrag=null
  visitState=null;clearTimeout(walkTimer);walkTimer=0
  walker.visible=false;companion.visible=false;canvas.dataset.companion='';controls.enabled=true
  camera.position.copy(visitCamera.position);controls.target.copy(visitCamera.target)
  camera.near=visitCamera.near;camera.updateProjectionMatrix()
  visitCamera=null;controls.update();redraw()
 }
 return {update,fit,hide,focus,sector,visit,endVisit,heading,locked,releaseMouse}
}

export function createResourcePreview(canvas,load,dispose,status){
 let renderer,controls,doc,timer,version=0,viewportW=0,viewportH=0
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1.5,.1,10000)
 scene.background=new T.Color(0x111e28)
 scene.add(new T.HemisphereLight(0xe6f5ff,0x797264,2))
 const sun=new T.DirectionalLight(0xffffff,1.5);sun.position.set(1,3,2);scene.add(sun)
 const clear=()=>{
  version++;clearTimeout(timer)
  if(doc){scene.remove(doc.root);dispose(doc);doc=null}
  canvas.hidden=true;delete canvas.dataset.resource;delete canvas.dataset.animated
 }
 function render(){
  if(!doc||canvas.hidden)return
  const w=Math.max(1,Math.round(canvas.clientWidth)),h=Math.max(1,Math.round(canvas.clientHeight))
  if(w!==viewportW||h!==viewportH){
   viewportW=w;viewportH=h
   renderer.setSize(w,h,false)
   camera.aspect=w/h;camera.updateProjectionMatrix()
  }
  renderer.render(scene,camera)
 }
 new ResizeObserver(render).observe(canvas)
 function setup(){
  if(renderer)return
  renderer=new T.WebGLRenderer({canvas,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));renderer.setSize(300,200,false)
  controls=new OrbitControls(camera,canvas);controls.enablePan=false;controls.addEventListener('change',render)
 }
 async function show(row,item){
  clear()
  const stamp=version
  status('Preparando el recurso original…')
  try{
   let next
   if(row.mapEffect)try{next=await load(item,false,true)}catch{}
   if(!next&&(row.kind==='portal'||row.mapMotion))try{next=await load(item,false,false,undefined,true)}catch{}
   if(!next)next=await load(item)
   if(stamp!==version){dispose(next);return}
   doc=next;setup()
   const box=new T.Box3()
   if(doc.particle){
    const v=new T.Vector3()
    for(const ratio of [.05,.25,.5,.75,.95]){
     doc.sample(doc.length*ratio,canvas.height)
     doc.root.traverse(o=>{
      const a=o.geometry?.attributes.position
      if(a)for(let i=0;i<Math.min(a.count,o.geometry.drawRange.count);i++)box.expandByPoint(v.fromBufferAttribute(a,i))
     })
    }
   }else box.setFromObject(doc.root)
   const center=box.isEmpty()?new T.Vector3():box.getCenter(new T.Vector3())
   const span=box.isEmpty()?100:Math.max(1,box.getSize(new T.Vector3()).length())
   camera.near=Math.max(.01,span/1000);camera.far=span*30
   camera.position.copy(center).addScaledVector(new T.Vector3(.8,.5,1).normalize(),span*1.6)
   camera.updateProjectionMatrix();controls.target.copy(center);controls.minDistance=span*.25;controls.maxDistance=span*8
   canvas.hidden=false;scene.add(doc.root);controls.update()
   canvas.dataset.resource=String(row.id)
   canvas.dataset.animated=String(!!doc.sample)
   status(doc.particle?'Partículas originales · arrastrá para girar.':doc.sample?'Animación original en bucle · arrastrá para girar.':'Modelo original · arrastrá para girar.')
   const began=performance.now()
   const tick=()=>{
    if(stamp!==version||!doc||canvas.hidden)return
    if(doc.sample){doc.sample(((performance.now()-began)/1000+doc.length*.15)%doc.length,canvas.height);timer=setTimeout(tick,67)}
    render()
   }
   tick()
  }catch{
   if(stamp===version){clear();status('Este recurso no tiene una vista previa compatible. No se cambió el mapa.')}
  }
 }
 return {show,clear}
}


export function resourceFootprint(doc){
 const b=new T.Box3().setFromObject(doc.root)
 if(b.isEmpty())throw Error('Modelo sin geometría medible.')
 const [x,y,z]=['x','y','z'].map(k=>Math.max(Math.abs(b.min[k]),Math.abs(b.max[k])))
 const radius=Math.hypot(x,z),sphere=Math.hypot(x,y,z)
 if(!(radius>0&&Number.isFinite(sphere)))throw Error('Modelo sin volumen válido.')
 return {radius,sphere}
}
