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
 let state,frame,signature='',active=true,drag=null,loading=false,shape=''
 function redraw(){
  if(!active||frame)return
  frame=requestAnimationFrame(()=>{frame=0;if(active)renderer.render(scene,camera)})
 }
 controls.addEventListener('change',redraw)
 function fit(){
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
  const plane=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}))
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
  const lines=[]
  const vertex=(x,y)=>lines.push(x,elevation(map,x,y)/map.step+.008,-y)
  for(let y=0;y<=h;y++)for(let x=0;x<=w;x++){
   if(x<w){vertex(x,y);vertex(x+1,y)}
   if(y<h){vertex(x,y);vertex(x,y+1)}
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(lines,3))
  grid.add(new T.LineSegments(geo,new T.LineBasicMaterial({color:0x54727d,transparent:true,opacity:.44})))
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
   drawRadius(x,y,item.srcRadius,palette.portal)
   if(item.ref&&item.ref===map.id)drawRadius(item.destX,item.destY,item.destRadius,0xffcf64)
  }
  const path=check.route(item)
  if(path.length>1)grid.add(new T.Line(new T.BufferGeometry().setFromPoints(path.map(([x,y])=>new T.Vector3(x+.5,level(x+.5,y+.5)+.04,-y-.5))),new T.LineBasicMaterial({color:0x72ffca})))
 }
 let batch
 function clearLayer(){
  batch?.dispose();batch=null
  layer.clear();instances.clear()
 }
 function populate(){
  clearLayer()
  const many=state.map.items.length>150
  if(many){
   batch=new T.InstancedMesh(box,materials.prop,state.map.items.length)
   batch.count=0;batch.userData.entries=[];layer.add(batch)
  }
  let models=0,markers=0
  for(const o of state.map.items){
   const group=new T.Group()
   group.userData.item=o
   const cx=o.x+o.w/2+(o.dx||0),cy=o.y+o.h/2+(o.dy||0)
   group.position.set(cx,level(cx,cy),-cy)
   const entry=cache.get(o.nif)
   const src=entry&&((o.kind==='npc'&&entry.item.group==='Npc')||(['prop','portal'].includes(o.kind)&&entry.item.group==='Objeto'))&&entry.doc
   if(many&&o.kind==='prop'&&state.selected!==o.id&&(!src||models>=100)){
    const matrix=new T.Matrix4().makeScale(.22,.32,.22)
    matrix.setPosition(cx,level(cx,cy)+.16+o.z/state.map.step,-cy)
    batch.setMatrixAt(batch.count++,matrix)
    batch.userData.entries.push(o);markers++
    continue
   }
   if(src){
    const model=src.root.clone(true)
    model.scale.setScalar(o.scale/state.map.step)
    if(o.rotation){
     const [a,b,c,d,e,f,g,h,i]=o.rotation
     model.setRotationFromMatrix(new T.Matrix4().set(a,c,-b,0,g,i,-h,0,-d,-f,e,0,0,0,0,1))
    }
    model.rotateOnWorldAxis(new T.Vector3(0,1,0),o.yaw*Math.PI/180)
    model.position.y=o.z/state.map.step
    group.add(model);models++
   }else{
    const mesh=new T.Mesh(({npc:body,portal:circle,spawn:orb})[o.kind]||box,materials[o.kind])
    if(o.kind==='prop'||o.kind==='block'){
     mesh.scale.set(o.w*.98,o.kind==='block'?.6:.85,o.h*.98)
     if(o.kind==='prop'){mesh.scale.multiplyScalar(o.scale);mesh.rotation.y=o.yaw*Math.PI/180}
     mesh.position.y=mesh.scale.y/2+(o.z||0)/state.map.step
     if(o.kind==='prop')markers++
    }else mesh.position.y=o.kind==='spawn'?.35:.52
    if(o.kind==='npc'||o.kind==='portal')markers++
    group.add(mesh)
   }
   if(state.selected===o.id){
    const mark=new T.Mesh(ring,highlight)
    mark.rotation.x=-Math.PI/2;mark.position.y=.035
    mark.scale.set(o.w*1.2,o.h*1.2,1);group.add(mark)
   }
   layer.add(group);instances.set(o.id,group)
  }
  events.status(models,markers,loading)
  redraw()
 }
 async function fill(){
  if(loading||!active)return
  const entry=[...cache.values()].find(v=>!v.started)
  if(!entry)return
  entry.started=true;loading=true
  try{
   const doc=await load(entry.item)
   if(active&&cache.get(entry.item.nif)===entry)entry.doc=doc
   else dispose(doc)
  }catch{entry.failed=true}
  finally{
   loading=false
   if(active){populate();fill()}
  }
 }
 function update(next){
  state=next;active=true;resize()
  const {map,objects}=state
  const dims=map.width+'x'+map.height
  if(dims!==shape){shape=dims;fit()}
  const needed=new Set(map.items.filter(o=>['npc','prop','portal'].includes(o.kind)&&o.nif).map(o=>o.nif))
  const priority=map.items.find(o=>o.id===state.selected)?.nif
  if(priority&&needed.has(priority)&&!cache.has(priority)){
   if(cache.size>=12)needed.delete([...cache.keys()].at(-1))
   const item=objects.find(o=>o.nif===priority)
   if(item)cache.set(priority,{item})
  }
  for(const [key,entry] of cache)if(!needed.has(key)){if(entry.doc)dispose(entry.doc);cache.delete(key)}
  for(const nif of needed){
   if(cache.size>=12)break
   const item=objects.find(o=>o.nif===nif)
   if(item&&!cache.has(nif)&&cache.size<12)cache.set(nif,{item})
  }
  const stamp=JSON.stringify([state.revision,!!state.mask,map.width,map.height,map.step,map.heights,map.colors,map.items.map(o=>[o.x,o.y,o.w,o.h,o.solid,o.kind]),state.reach,state.selected])
  if(signature!==stamp){floor();signature=stamp}
  ghost.visible=false;brushLine.visible=false;populate();fill()
 }
 function point(event){
  const r=canvas.getBoundingClientRect()
  ray.setFromCamera({x:2*(event.clientX-r.left)/r.width-1,y:1-2*(event.clientY-r.top)/r.height},camera)
  const p=ray.intersectObject(ground,false)[0]?.point
  if(!p)return null
  const x=Math.floor(p.x),y=Math.floor(-p.z)
  return x>=0&&y>=0&&x<state.map.width&&y<state.map.height?{x,y,u:p.x,v:-p.z}:null
 }
 canvas.addEventListener('pointerdown',event=>{
  if(event.button!==0)return
  const p=point(event)
  if(state.brush){
   if(p){painting=true;last=p;canvas.setPointerCapture(event.pointerId);events.paint(p,true)}
   return
  }
  if(state.tool!=='select'){
   if(p)events.place(p.x,p.y,p.u,p.v)
   return
  }
  const target=ray.intersectObjects(layer.children,true)[0]
  let hit=target?.object
  const marker=hit?.userData.entries?.[target.instanceId]
  while(hit&&!hit.userData.item)hit=hit.parent
  const o=marker||hit?.userData.item||p&&state.map.items.findLast(v=>p.x>=v.x&&p.y>=v.y&&p.x<v.x+v.w&&p.y<v.y+v.h)
  if(o&&p){
   drag={id:o.id,dx:o.x-p.x,dy:o.y-p.y,w:o.w,h:o.h}
   canvas.setPointerCapture(event.pointerId)
  }
  events.select(o?.id??null)
 })
 canvas.addEventListener('pointermove',event=>{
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
    group.position.set(cx,level(cx,cy),-cy)
   }
   drag.to={x,y}
  }
  redraw()
 })
 canvas.addEventListener('pointerup',()=>{
  painting=false
  if(drag?.to)events.move(drag.id,drag.to)
  drag=null
 })
 canvas.addEventListener('pointercancel',()=>{painting=false;drag=null;populate()})
 canvas.addEventListener('pointerleave',()=>{ghost.visible=false;brushLine.visible=false;redraw()})
 function hide(){
  active=false;painting=false;drag=null;clearLayer()
  for(const entry of cache.values())if(entry.doc)dispose(entry.doc)
  cache.clear()
 }
 function focus(id){
  const instance=instances.get(id)
  if(!instance)return
  const bounds=new T.Box3().setFromObject(instance.children[0])
  if(bounds.isEmpty())return
  const direction=camera.position.clone().sub(controls.target).normalize()
  bounds.getCenter(controls.target)
  const size=bounds.getSize(new T.Vector3()).length()
  controls.minDistance=Math.min(.1,size*.5)
  camera.position.copy(controls.target).addScaledVector(direction,Math.max(.2,size*1.65))
  controls.update();redraw()
 }
 return {update,fit,hide,focus}
}
