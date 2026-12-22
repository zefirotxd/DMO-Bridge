import './projects.js'
import {initLanguage} from './i18n.js'
import {initMapEditor} from './map-editor.js'
import {loadMapEffect} from './map-effects.js'
import {inspectGLB} from './preflight.js'
import {prepare,summary} from './prepare.js'
import * as T from 'three'
import {decode} from './textures.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const $=id=>document.getElementById(id)
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const icon=n=>'<i data-lucide="'+n+'"></i>'
const icons=()=>{lucide.createIcons();document.querySelectorAll('svg[data-lucide]').forEach(o=>o.removeAttribute('data-lucide'))}
const fmt=n=>n.toLocaleString('es-UY')
const title=(n,s='')=>'<div class="heading">'+esc(n)+'<small>'+esc(s)+'</small></div>'
const pair=(n,s)=>'<div class="pair">'+esc(n)+'<b>'+esc(s)+'</b></div>'
const filename=s=>s.split(/[\\/]/).pop()
const clipName=c=>c.name||c.id+' · '+filename(c.kf).replace(/\.kf$/i,'')
let timer
function toast(text,stay=false){clearTimeout(timer);$('toast').textContent=text;$('toast').hidden=false;if(!stay)timer=setTimeout(()=>$('toast').hidden=true,4600)}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.01,2000)
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info')
const software=debug&&/SwiftShader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
renderer.setPixelRatio(software?1:Math.min(1.75,devicePixelRatio))
$('screen').append(renderer.domElement)
const controls=new OrbitControls(camera,renderer.domElement)
controls.enableDamping=true;controls.dampingFactor=.12
scene.add(new T.HemisphereLight(0xeaf6ff,0x728394,1.9))
for(const [x,y,z,col,power] of [[4,8,4,0xfff3df,2.25],[-5,4,-4,0x95dcff,2.8],[2,1,-5,0xa9bafd,1.2]]){
 const l=new T.DirectionalLight(col,power);l.position.set(x,y,z);scene.add(l)
}
const grid=new T.GridHelper(120,120,0x738a9a,0x667785)
grid.material.transparent=true;grid.material.opacity=.27;grid.material.depthWrite=false
scene.add(grid)
const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=256
const ctx=shadowCanvas.getContext('2d'),g=ctx.createRadialGradient(128,128,10,128,128,128)
g.addColorStop(0,'#030b13db');g.addColorStop(.53,'#05091199');g.addColorStop(1,'#030a1000');ctx.fillStyle=g;ctx.fillRect(0,0,256,256)
const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}))
shadow.rotation.x=-Math.PI/2;scene.add(shadow)
const boxHelper=new T.BoxHelper(new T.Group(),0x64f2cf);boxHelper.visible=false;scene.add(boxHelper)
let doc,selected,checking=false,library=false,wire=false,withBones=false,db=[],dbError='',busy=false,version=0
let time=0,duration=0,playing=false,repeat=true,clip=0,groups=new Set(),filterLimit=100
const axis=$('axis').getContext('2d')
function drawAxis(){
 axis.clearRect(0,0,176,176)
 const q=camera.quaternion.clone().invert()
 const xyz=[['X',0xff8184,1,0,0],['Y',0x82db96,0,1,0],['Z',0x75b9ff,0,0,1]]
 for(const [name,c,x,y,z] of xyz){
  const v=new T.Vector3(x,y,z).applyQuaternion(q),a=88+v.x*55,b=88-v.y*55
  axis.strokeStyle=axis.fillStyle='#'+c.toString(16);axis.lineWidth=3
  axis.beginPath();axis.moveTo(88,88);axis.lineTo(a,b);axis.stroke()
  axis.beginPath();axis.arc(a,b,14,0,Math.PI*2);axis.fill()
  axis.fillStyle='#17222b';axis.textAlign='center';axis.font='bold 18px Segoe UI';axis.fillText(name,a,b+6)
 }
}
function frame(obj=doc?.root){
 if(!obj)return
 const b=new T.Box3().setFromObject(obj)
 if(b.isEmpty())return
 const center=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3())
 const r=Math.max(size.length()/2,.0001)
 const view=new T.Vector3(.51,.41,1).normalize()
 const distance=Math.max(size.y*1.08,Math.hypot(size.x,size.z)*.81/camera.aspect,r*1.33)*2.04
 controls.target.copy(center);controls.minDistance=r*.03;controls.maxDistance=r*45
 camera.position.copy(center).addScaledVector(view,distance)
 camera.near=r*.001;camera.far=r*250;camera.updateProjectionMatrix();controls.update()
}
new ResizeObserver(()=>{
 const {clientWidth:w,clientHeight:h}=$('screen')
 if(!w||!h)return
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();frame();dirty=true
}).observe($('screen'))
function inspect(root){
 let meshes=0,vertices=0,triangles=0,bones=0,skins=0,uv=0
 const mats=new Set(),textures=new Set(),issues=[]
 root.traverse(o=>{
  if(o.isBone)bones++
  if(!o.isMesh)return
  const geo=o.geometry,p=geo.getAttribute('position')
  if(!p)return
  meshes++;vertices+=p.count;triangles+=Math.floor((geo.index?.count??p.count)/3)
  if(o.isSkinnedMesh)skins++
  if(geo.attributes.uv)uv++
  const mm=[o.baseMaterial||o.material].flat()
  for(const m of mm){
   mats.add(m)
   if(m.userData.mapError)issues.push([o.name,m.userData.mapError])
   for(const value of Object.values(m))if(value?.isTexture)textures.add(value)
   if(m.map&&!geo.attributes.uv)issues.push([o.name,'La textura base requiere coordenadas UV. Revisá el desplegado en Blender.'])
  }
  if(!geo.attributes.normal)issues.push([o.name,'Faltan normales. Recalculalas antes de exportar.'])
  if(o.matrixWorld.determinant()<0)issues.push([o.name,'Escala reflejada. Revisá la orientación de las caras.'])
  if(p.count>65535)issues.push([o.name,'Más de 65.535 vértices. Dividí la malla para índices de 16 bits.'])
 })
 return {meshes,vertices,triangles,bones,skins,uv,materials:[...mats],textures:textures.size,issues}
}
function dispose(d){
 if(!d)return
 if(d.particle){d.dispose();return}
 if(d.clay){d.root.traverse(o=>{if(o.baseMaterial)o.material=o.baseMaterial});d.clay.dispose()}
 d.mixer?.stopAllAction();scene.remove(d.root)
 const resources=new Set()
 d.root.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material)for(const m of [o.material].flat()){resources.add(m);for(const v of Object.values(m))if(v?.isTexture)resources.add(v)}})
 for(const s of d.helpers||[]){scene.remove(s);resources.add(s.geometry);resources.add(s.material)}
 resources.forEach(r=>r?.dispose())
}
function applyView(){
 if(!doc)return
 $('maps').hidden=!doc.item||!doc.stats.textures
 $('maps').classList.toggle('picked',!doc.plain)
 $('maps').setAttribute('aria-pressed',String(!doc.plain))
 if(doc.item){
  doc.clay??=new T.MeshLambertMaterial({color:0xa9c2d3,side:T.DoubleSide})
  doc.clay.wireframe=wire
  doc.root.traverse(o=>{if(o.baseMaterial)o.material=doc.plain?doc.clay:o.baseMaterial})
 }
 for(const m of doc.stats.materials)m.wireframe=wire
 for(const h of doc.helpers)h.visible=withBones
 $('wire').classList.toggle('picked',wire);$('solid').classList.toggle('picked',!wire)
 $('bones').disabled=!doc.helpers.length;$('bones').classList.toggle('picked',withBones&&doc.helpers.length>0)
 $('viewmode').textContent=wire?'Alambre':doc.item?(doc.stats.textures&&!doc.plain?'Texturas DMO':'Geometría DMO'):'Materiales'
}
function activate(d,keep=false){
 d.root.updateMatrixWorld(true)
 const bounds=new T.Box3().setFromObject(d.root)
 const size=bounds.getSize(new T.Vector3())
 if(bounds.isEmpty()||!Number.isFinite(size.length())||!size.length()){dispose(d);throw Error('No se encontró geometría con dimensiones válidas.')}
 d.stats=inspect(d.root)
 if(!d.stats.meshes){dispose(d);throw Error('No se encontraron mallas trianguladas.')}
 d.plain=keep&&doc?.plain
 dispose(doc);doc=d;selected=null;boxHelper.visible=false;groups=new Set()
 scene.add(d.root);d.helpers.forEach(h=>scene.add(h))
 d.root.children.filter(o=>o.children.length&&d.root.children.length<3).forEach(o=>groups.add(o.uuid))
 const c=bounds.getCenter(new T.Vector3()),r=Math.max(size.x,size.z,size.y*.55)
 grid.position.set(c.x,bounds.min.y-r*.01,c.z);grid.scale.setScalar(r/7)
 shadow.position.copy(grid.position);shadow.position.y+=r*.001;shadow.scale.set(r*1.5,r*1.5,1)
 $('filename').textContent=d.title;$('source').textContent=d.item?'Pack01':d.example?'Ejemplos':'Blender'
 if(d.output)$('source').textContent=d.actorCopy?.kind==='KF'?'Copia KF':'Copia NIF'
 $('state').textContent=d.output?'Copia verificada por el SDK':d.item?'Pack01 · Vista previa':'Escena cargada'
 if(!keep){frame();withBones=false;wire=false;checking=false}
 if(d.imported&&!d.output){
  $('source').textContent='GLB → NIF'
  $('state').textContent='Vista verificada · Sin guardar'
 }
 if(d.transition){
  $('source').textContent='KFM'
  $('state').textContent=d.transition.project?'Proyecto verificado':d.transition.output?'Copia KFM verificada':'Prueba KFM · Sin guardar'
 }
 applyView();setClip(d.index||0);renderTree();renderProps();$('toast').hidden=true
}
async function request(task){
 if(busy)return
 const seq=++version;busy=true;toast('Leyendo el recurso…',true)
 try{await task()}catch(err){console.error(err);toast(err.message||'No se pudo abrir el recurso.');if(doc)$('clip').value=clip}
 finally{if(seq===version)busy=false}
}
async function sceneDigest(buffer){
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))
 return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
}
async function openGLB(buf,title,example=false){
 if(buf.byteLength<24||new DataView(buf).getUint32(0,true)!==0x46546c67)throw Error('Se necesita un GLB binario válido de Blender.')
 const check=inspectGLB(buf)
 const mgr=new T.LoadingManager()
 const failures=[]
 mgr.onError=url=>failures.push(url)
 mgr.setURLModifier(url=>{if(!/^(blob:|data:)/.test(url))throw Error('Exportá el GLB con los recursos integrados.');return url})
 const gltf=await new GLTFLoader(mgr).parseAsync(buf,'')
 if(failures.length)throw Error('No se pudieron leer todas las dependencias del GLB. Integrá las texturas en Blender.')
 const root=gltf.scene;root.name=title.replace(/\.glb$/i,'')
 const helpers=[]
 if(root.getObjectByProperty('isBone',true))helpers.push(new T.SkeletonHelper(root))
 const d={check,sourceBuffer:buf,digest:await sceneDigest(buf),root,title,example,helpers,clips:gltf.animations,mixer:new T.AnimationMixer(root),bytes:buf.byteLength,meta:gltf.asset.generator||'glTF 2.0'}
 library=false;$('query').value='';activate(d)
 if(!example){checking=true;renderProps()}
}
async function nativeScene(buf,item,index,mapPreview=false,motion=false){
 const view=new DataView(buf);let at=0
 function u(){const v=view.getUint32(at,true);at+=4;return v}
 function float(){const v=view.getFloat32(at,true);at+=4;return v}
 if(u()!==0x324f4d44)throw Error('Respuesta inválida del lector.')
 const count=u(),frames=u(),boneCount=u(),length=float(),root=new T.Group(),helpers=[]
 root.name=item.name
 let stride=0
 const surfaces=[],maps=[],fallback=new Map(),budget={pixels:32*1024*1024}
 function bytes(){const size=u(),data=new Uint8Array(buf,at,size);at+=Math.ceil(size/4)*4;return data}
 for(let i=0;i<count;i++){
  const len=u(),name=new TextDecoder('euc-kr').decode(new Uint8Array(buf,at,len)).replaceAll('\0','');at+=len
  const n=u(),m=u(),geom=new T.BufferGeometry()
  geom.setIndex(new T.BufferAttribute(new Uint32Array(buf,at,m),1));at+=m*4
  geom.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3))
  const textureName=new TextDecoder('euc-kr').decode(bytes()).replaceAll('\0','')
  const blendFlags=u(),blend=Boolean(blendFlags&1),threshold=u(),hasUV=u()
  const factors=[T.OneFactor,T.ZeroFactor,T.SrcColorFactor,T.OneMinusSrcColorFactor,T.DstColorFactor,T.OneMinusDstColorFactor,T.SrcAlphaFactor,T.OneMinusSrcAlphaFactor,T.DstAlphaFactor,T.OneMinusDstAlphaFactor,T.SrcAlphaSaturateFactor]
  const src=factors[((blendFlags>>>8)&255)-1],dst=factors[((blendFlags>>>16)&255)-1]
  const blendMode=blend&&src!==undefined&&dst!==undefined?{blending:T.CustomBlending,blendSrc:src,blendDst:dst}:{}
  if(hasUV){geom.setAttribute('uv',new T.BufferAttribute(new Float32Array(buf,at,n*2),2));at+=8*n}
  const fmt=u()
  let map=null,problem=''
  if(fmt===102)map=maps[u()]
  else if(fmt!==0xffffffff){
   const desc=fmt===100||fmt===101?{fmt}:{fmt,w:u(),h:u(),bits:u(),masks:[u(),u(),u(),u()]}
   desc.bytes=bytes()
   try{map=decode(desc,budget);map.name=textureName}catch(e){problem=e.message}
  }
  if(!map&&hasUV&&mapPreview&&item.id&&textureName){
   const leaf=textureName.split(/[\\/]/).pop()
   if(/^[a-z0-9_ .()-]{1,128}[.](dds|tga)$/i.test(leaf)){
    if(!fallback.has(leaf.toLowerCase())){
     let external=null
     try{
      const r=await fetch('/map-model-texture?'+new URLSearchParams({id:item.id,name:leaf}))
      if(r.ok){
       external=decode({fmt:r.headers.get('X-Bridge-Texture')==='dds'?100:101,bytes:new Uint8Array(await r.arrayBuffer())},budget)
       external.name=leaf;external.userData.bridgeExternal=true
      }
     }catch(e){problem=e.message}
     fallback.set(leaf.toLowerCase(),external)
    }
    map=fallback.get(leaf.toLowerCase())||null
   }
  }
  maps.push(map)
  const material=map&&hasUV?new T.MeshBasicMaterial({map,side:T.DoubleSide,transparent:blend,...blendMode,depthWrite:!blend,alphaTest:threshold?Math.max(1,threshold-1)/255:0}):new T.MeshLambertMaterial({color:0xa9c2d3,side:T.DoubleSide})
  material.name=textureName||name
  if(textureName&&!material.map)material.userData.mapError=textureName+' · '+(problem||(!hasUV?'Faltan coordenadas UV':'Mapa base no disponible'))
  const mesh=new T.Mesh(geom,material);mesh.baseMaterial=material
  mesh.name=(item.group==='Objeto'&&count>1?String(i+1).padStart(3,'0')+' · ':'')+(name||'Malla '+(i+1));mesh.frustumCulled=false;root.add(mesh)
  surfaces.push({geom,offset:stride,material,originalUV:motion&&hasUV?geom.attributes.uv.array.slice():null});stride+=n*3
 }
 if(boneCount){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(new Float32Array(boneCount*6),3))
  const lines=new T.LineSegments(geo,new T.LineBasicMaterial({color:0x46ffca,depthTest:false,transparent:true}))
  lines.renderOrder=10;lines.frustumCulled=false;helpers.push(lines)
  surfaces.push({geom:geo,offset:stride,bone:true});stride+=boneCount*6
 }
 const strideFrame=stride+(motion?count*7:0)
 if(at+strideFrame*frames*4!==buf.byteLength)throw Error('Muestreo incompleto.')
 const points=new Float32Array(buf,at)
 function sample(t){
  const pos=length?Math.min(frames-1,t/length*frames):0
  const f=Math.floor(pos),frac=pos-f
  for(const {geom,offset,bone} of surfaces){
   const p=geom.attributes.position,a=p.array,l=f*strideFrame+offset,r=Math.min(f+1,frames-1)*strideFrame+offset
   for(let i=0;i<a.length;i++)a[i]=points[l+i]+frac*(points[r+i]-points[l+i])
   p.needsUpdate=true
   if(!bone)geom.computeVertexNormals()
   geom.computeBoundingBox();geom.computeBoundingSphere()
  }
  if(motion)for(let j=0;j<count;j++){
   const {geom,originalUV,material}=surfaces[j],l=f*strideFrame+stride+7*j,r=Math.min(f+1,frames-1)*strideFrame+stride+7*j
   const v=k=>points[l+k]+frac*(points[r+k]-points[l+k])
   material.opacity=v(6)
   if(!originalUV)continue
   const uv=geom.attributes.uv,a=v(0),b=v(1),c=v(2),d=v(3),e=v(4),f0=v(5)
   for(let k=0;k<originalUV.length;k+=2){
    uv.array[k]=a*originalUV[k]+b*originalUV[k+1]+c
    uv.array[k+1]=d*originalUV[k]+e*originalUV[k+1]+f0
   }
   uv.needsUpdate=true
  }
 }
 sample(0)
 if(mapPreview){
  // Keep a static pose. Views into the reader response would retain every animation frame.
  const textures=new Set()
  for(const mesh of root.children){
   const g=mesh.geometry
   if(g.index)g.setIndex(g.index.clone())
   if(g.attributes.uv)g.setAttribute('uv',g.attributes.uv.clone())
   const map=mesh.material.map
   if(!map||textures.has(map))continue
   textures.add(map)
   const {data,width,height}=map.image
   const stride=Math.ceil(Math.max(width,height)/512)
   if(stride<=1)continue
   const w=Math.ceil(width/stride),h=Math.ceil(height/stride)
   const pixels=new Uint8Array(w*h*4)
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const from=(y*width+x)*stride*4,to=(y*w+x)*4
    for(let k=0;k<4;k++)pixels[to+k]=data[from+k]
   }
   map.image={data:pixels,width:w,height:h};map.needsUpdate=true
  }
  const actor=item.group!=='Objeto'||motion
  return {root,item,portalMotion:motion&&frames>1,...(actor&&frames>1&&length>0&&buf.byteLength<=(motion?12:6)*1024*1024?{sample,length}:{})}
 }
 return {digest:await sceneDigest(buf),item,root,title:item.name,index,clips:item.clips,helpers,sample,length,boneCount,frames}
}
const isObject=item=>item?.group==='Objeto'
function choosePair(state,target){
 const link=state.links.find(l=>l.id===target)
 const previous=state.queue.find(x=>x.from===state.from&&x.target===target)
 state.target=target
 state.seconds=String(previous?.seconds??Number(link.duration.toPrecision(7)))
 state.swap=previous?.swap??false
}
function activeChange(state){
 if(state.seconds.trim()===''||!Number.isFinite(+state.seconds)||+state.seconds<0||+state.seconds>10)throw Error('Ingresá una duración entre 0 y 10 segundos.')
 const original=state.links.find(l=>l.id===state.target).duration
 const seconds=state.seconds===String(+original.toPrecision(7))?original:Number(state.seconds)
 return {from:state.from,target:state.target,seconds,swap:state.swap}
}
async function kfmAction(mode,origin){
 if(playing){playing=false;updatePlay()}
 if(mode==='back')return openDMO(doc.item.id,clip)
 const from=origin||doc.kfm?.from||doc.clips[clip].id
 const params=new URLSearchParams({id:doc.item.id,from})
 if(mode==='edit'){
  const r=await fetch('/kfm?'+params),data=await r.json()
  if(!r.ok)throw Error(data.error)
  if(!data.links.length)throw Error('No hay transiciones para esta acción.')
  const link=data.links.find(l=>l.editable)||data.links[0]
  doc.kfm={...data,from,queue:doc.kfm?.queue||[],useCopies:doc.kfm?.useCopies||false}
  choosePair(doc.kfm,link.id)
  renderProps();$('toast').hidden=true;return
 }
 const state=doc.kfm
 if(mode.startsWith('remove-')){
  const removed=state.queue.splice(Number(mode.slice(7)),1)[0]
  if(removed.from===state.from&&removed.target===state.target)choosePair(state,state.target)
  renderProps();$('toast').hidden=true;return
 }
 const current=activeChange(state)
 const previous=state.queue.filter(x=>x.from!==from||x.target!==state.target)
 if(previous.length>=32)throw Error('Se admiten hasta 32 cambios.')
 if(mode==='add'){
  state.queue=[...previous,current];renderProps();toast('Cambio añadido a la lista.');return
 }
 for(const [k,v] of Object.entries(current))params.set(k,v)
 params.set('previous',JSON.stringify(previous));params.set('useCopies',state.useCopies)
 params.set('mode',mode)
 toast(mode==='project'?'Reuniendo archivos y comprobando las acciones…':'Verificando las transiciones con Gamebryo…',true)
 const r=await fetch('/kfm?'+params,{method:'POST',headers:{'X-Bridge':'kfm'}})
 if(!r.ok)throw Error((await r.json()).error)
 const result=JSON.parse(decodeURIComponent(r.headers.get('X-KFM')))
 const d=await nativeScene(await r.arrayBuffer(),doc.item,doc.clips.findIndex(c=>c.id===from))
 d.actor=doc.actor;d.kfm=state;d.transition=result
 d.title=doc.item.name+' · '+result.from+' → '+result.target
 activate(d,true);playing=true;updatePlay()
 toast(result.project?'Proyecto verificado desde su carpeta.':result.output?'Copia KFM verificada y guardada.':'El SDK completó la transición.')
}
function kfmPanel(){
 if(!doc.kfm)return '<div class="workshop"><button data-kfm="edit">'+icon('git-branch')+'Editar transición KFM</button></div>'
 const state=doc.kfm,link=state.links.find(l=>l.id===state.target)
 const disabled=!link.editable||state.groups?' disabled':''
 const option=(id,selected)=>'<option value="'+esc(id)+'"'+(id===selected?' selected':'')+'>'+esc(clipName(doc.clips.find(c=>c.id===id)))+'</option>'
 const project=doc.transition?.project
 return title('Transiciones KFM',fmt(state.total))+'<div class="workshop kfm">'+
  '<label>Origen<select id="kfmFrom">'+doc.clips.map(c=>option(c.id,state.from)).join('')+'</select></label>'+
  '<label>Destino<select id="kfmTarget">'+state.links.map(l=>option(l.id,state.target)).join('')+'</select></label>'+
  pair(link.type,Number(link.duration.toPrecision(7))+' s')+
  '<label>Duración en segundos<input id="kfmSeconds" type="number" min="0" max="10" step="any" value="'+esc(state.seconds)+'"'+disabled+'></label>'+
  '<label class="swap"><input type="checkbox" id="kfmSwap" '+(state.swap?'checked':'')+disabled+'>Intercambiar los KF de ambas acciones</label>'+
  (disabled?'<div class="notice warn">Esta transición solo admite consulta.</div>':'<button data-kfm="add">'+icon('plus')+'Añadir o actualizar par</button>')+
  state.queue.map((x,i)=>'<button class="queued" title="Quitar este cambio" data-kfm="remove-'+i+'">'+esc(x.from+' → '+x.target+' · '+Number(x.seconds.toPrecision(7))+' s'+(x.swap?' ⇄':''))+icon('x')+'</button>').join('')+
  '<div class="notice">Se aplica la lista y el par actual. El visor muestra el par actual a partir de 0,5 s.</div>'+
  '<button data-kfm="preview"'+disabled+'>'+icon('play')+'Probar transición</button><button data-kfm="save"'+disabled+'>'+icon('file-output')+'Guardar copia KFM</button>'+
  '<label class="swap"><input type="checkbox" id="useCopies" '+(state.useCopies?'checked':'')+'>Incluir las últimas copias NIF y KF verificadas al crear el proyecto</label>'+
  '<button data-kfm="project"'+disabled+'>'+icon('folder-plus')+'Crear proyecto</button>'+
  (doc.transition?'<div class="notice">En el visor · '+esc(doc.transition.from)+' → '+esc(doc.transition.target)+' · '+Number(doc.transition.duration.toPrecision(7))+' s'+(doc.transition.swap?' · KF intercambiados':'')+'</div>':'')+
  (project?pair('Archivos',project.count)+pair('Copias editadas',project.edited)+pair('Texturas externas',project.textures)+(project.missing?'<div class="notice warn">Mapas base pendientes · '+project.missing+'</div>':''):'')+
  (doc.transition?.output?'<div class="notice">'+esc(doc.transition.output)+'</div>':'')+
  '<button data-kfm="back">Volver al original</button></div>'
}
async function actorAction(action){
 if(action==='original')return openDMO(doc.item.id,clip)
 toast(action==='exportKF'?'Comprobando el KF con el esqueleto y el KFM originales…':action==='exportNIF'?'Comprobando mallas, pesos y deformación de la copia…':action==='importKF'?'Importando la acción KF y verificando cada muestra…':action==='create'?'Comparando tres poses con el SDK…':'Abriendo Blender…',true)
 const args=new URLSearchParams({id:doc.item.id,clip:doc.item.clips[clip].id,action})
 const r=await fetch('/actor?'+args,{method:'POST',headers:{'X-Bridge':'actor'}})
 if(['exportNIF','exportKF'].includes(action)&&r.ok){
  const copy=JSON.parse(decodeURIComponent(r.headers.get('X-Actor-Copy')))
  const d=await nativeScene(await r.arrayBuffer(),doc.item,clip)
  d.actor=doc.actor;d.actorCopy=copy;d.output=copy.output;d.title=doc.item.name+' · Copia '+(copy.kind||'NIF')
  activate(d,true)
  if(copy.kind==='KF')return toast(copy.tracks.length?copy.tracks.length+' pistas modificadas · KF verificado':'KF idéntico al original')
  toast(copy.changed?fmt(copy.changed)+' vértices editados · Copia verificada':'Copia idéntica al original')
  return
 }
 const result=await r.json()
 if(!r.ok)throw Error(result.error||'No se pudo preparar el esqueleto.')
 doc.actor=result
 renderProps()
 toast(action==='importKF'?'Acción lista en un proyecto independiente.':action==='create'?'Esqueleto y pesos verificados en tres poses.':'Proyecto abierto en Blender.')
}
async function convertStatic(source,item,expected){
 const saving=Boolean(expected)
 toast(saving?'Verificando la copia antes de guardar…':'Comprobando el GLB con Gamebryo…',true)
 const params=new URLSearchParams({id:item.id,action:saving?'glb':'previewGLB'})
 const headers={'X-Bridge':'static','Content-Type':'model/gltf-binary'}
 if(saving)headers['X-Preview-SHA256']=expected
 const res=await fetch('/workshop?'+params,{method:'POST',headers,body:source.bytes})
 if(!res.ok)throw Error((await res.json()).error||'No se pudo verificar la geometría.')
 const d=await nativeScene(await res.arrayBuffer(),item,0)
 d.project=await fetch('/workshop?id='+encodeURIComponent(item.id)).then(r=>r.json())
 d.output=decodeURIComponent(res.headers.get('X-Output'))
 d.candidate=res.headers.get('X-Preview-SHA256')
 d.changed=Number(res.headers.get('X-Changed'))
 d.changes=JSON.parse(res.headers.get('X-Changes'))
 d.imported=source
 d.title=item.name+(saving?' · Copia NIF':' · Vista previa NIF')
 activate(d)
 toast(saving?'Copia NIF guardada y verificada.':fmt(d.changed)+' vértices editados · Todavía no se guardó la copia.')
}
async function objectAction(action){
 if(action==='saveGLB')return convertStatic(doc.imported,doc.item,doc.candidate)
 if(action==='returnGLB')return openGLB(doc.imported.bytes,doc.imported.title,false)
 const item=doc.item
 if(action==='original')return openDMO(item.id)
 toast(action==='export'?'Verificando la edición con Blender y Gamebryo…':'Preparando Blender…',true)
 const r=await fetch('/workshop?id='+item.id+'&action='+action,{method:'POST',headers:{'X-Bridge':'static'}})
 if(!r.ok)throw Error((await r.json()).error||'No se pudo ejecutar la operación.')
 if(action==='export'){
  const d=await nativeScene(await r.arrayBuffer(),item,0)
  d.output=decodeURIComponent(r.headers.get('X-Output'))
  d.changed=Number(r.headers.get('X-Changed'))
  d.changes=JSON.parse(r.headers.get('X-Changes'))
  d.project=doc.project;d.title=item.name+' · Copia NIF'
  activate(d,true)
  toast(d.changed?fmt(d.changed)+' vértices editados · Copia verificada':'Copia idéntica al original · No hubo cambios')
 }else{
  doc.project=await r.json();renderProps()
  toast(action==='open'?'Guardá en Blender antes de generar la copia.':'Proyecto listo para abrir en Blender.')
 }
}
async function openDMO(id,idx){
 const item=await fetch('/item?id='+id).then(r=>r.json())
 if(item.error)throw Error(item.error)

 const index=idx??Math.max(0,item.clips.findIndex(c=>c.id==='901101'))
 const r=await fetch('/view?id='+id+'&action='+(item.clips[index]?.id||'0'))
 if(!r.ok)throw Error((await r.json()).error)
 const d=await nativeScene(await r.arrayBuffer(),item,index)
 if(isObject(item))d.project=await fetch('/workshop?id='+id).then(r=>r.json())
 if(['Digimon','Tamer'].includes(item.group))d.actor=await fetch('/actor?id='+id+'&clip='+item.clips[index].id).then(r=>r.json())
 activate(d,idx!=null)
}

let rangeStart=0,rangeEnd=0
const reviewRate=()=>parseInt($('fps').value,10)

function showRange(){
 const active=rangeStart>0||rangeEnd<duration
 $('markA').querySelector('span').textContent=rangeStart.toFixed(2)
 $('markB').querySelector('span').textContent=rangeEnd.toFixed(2)
 $('clearRange').disabled=!active
 $('interval').hidden=!active
 $('interval').style.left=duration?100*rangeStart/duration+'%':'0'
 $('interval').style.right=duration?100*(1-rangeEnd/duration)+'%':'0'
}
function pauseReview(){
 if(playing){playing=false;updatePlay()}
}
function setBoundary(start){
 if(!duration)return
 pauseReview()
 if(start?time>=rangeEnd:time<=rangeStart)return toast('El inicio A debe ser anterior al final B.')
 if(start)rangeStart=time
 else rangeEnd=time
 showRange()
}
function stepFrame(direction){
 if(!duration)return
 pauseReview()
 const position=time*reviewRate()
 const index=direction>0?Math.floor(position+1e-7)+1:Math.ceil(position-1e-7)-1
 seek(index/reviewRate())
}
function captureView(){
 if(!doc)return
 pauseReview()
 const name=doc.title.replace(/[^a-z0-9_-]/gi,'_')+'-'+Math.round(time*1000)+'ms.png'
 if(boxHelper.visible)boxHelper.update()
 renderer.render(scene,camera)
 renderer.domElement.toBlob(blob=>{
  if(!blob)return toast('No se pudo generar la captura.')
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob);link.download=name;link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),3000)
 },'image/png')
}
function setClip(i){
 clip=i;playing=false;time=0
 const a=doc.clips[i]
 duration=doc.length??a?.duration??0
 rangeStart=0;rangeEnd=duration;showRange()
 for(const input of $('review').querySelectorAll('button:not(#clearRange),select,input'))input.disabled=!duration
 if(doc.mixer&&a){doc.mixer.stopAllAction();const act=doc.mixer.clipAction(a);act.setLoop(T.LoopOnce,1);act.clampWhenFinished=true;act.reset().play();doc.mixer.update(0)}
 const list=$('clip');list.replaceChildren()
 doc.clips.forEach((c,k)=>list.add(new Option(clipName(c),k)))
 if(!a)list.add(new Option('Sin animación',0))
 list.value=i
 for(const id of ['clip','play','previous','loop','seek','speed'])$(id).disabled=!duration
 if(doc.actorCopy||doc.transition)$('clip').disabled=true
 if(doc.transition)list.options[clip].textContent=doc.transition.from+' → '+doc.transition.target
 $('marks').innerHTML=Array.from({length:6},(_,j)=>'<span style="left:'+j*20+'%">'+(duration*j/5).toFixed(1)+'</span>').join('')
 updatePlay();seek(0)
}
function seek(t){
 time=Math.min(duration,Math.max(0,t))
 if(doc?.mixer&&doc.clips[clip]){
  const act=doc.mixer.clipAction(doc.clips[clip]);act.paused=false;doc.mixer.setTime(time)
 }
 doc?.sample?.(time)
 $('seek').value=duration?time/duration*10000:0;$('ruler').style.setProperty('--pct',$('seek').value/100+'%')
 $('frameNumber').max=Math.ceil(duration*reviewRate()-1e-6)
 $('frameNumber').value=time===duration?Math.ceil(duration*reviewRate()-1e-6):Math.floor(time*reviewRate()+1e-6)
 $('time').textContent=time.toFixed(2)+' / '+duration.toFixed(2)+' s'
}
function updatePlay(){$('play').innerHTML=icon(playing?'pause':'play');icons()}
function toggle(){if(!duration)return;if(!playing&&(time<rangeStart||time>=rangeEnd))seek(rangeStart);playing=!playing;updatePlay()}
function select(obj){
 selected=obj===doc.root?null:obj;checking=false
 boxHelper.visible=!!selected&&selected.visible&&!new T.Box3().setFromObject(selected).isEmpty()
 if(boxHelper.visible)boxHelper.setFromObject(selected)
 renderTree();renderProps()
}
function renderTree(){
 $('sceneTab').classList.toggle('on',!library);$('dmoTab').classList.toggle('on',library)
 $('groups').hidden=!library;$('query').placeholder=library?'Nombre, ID o ruta…':'Buscar objeto…'
 const tree=$('tree'),q=$('query').value.toLowerCase().trim(),root=doc?.root
 const scroll=tree.scrollTop;tree.replaceChildren()
 if(library){
  const list=db.filter(x=>(!$('group').value||x.group===$('group').value||($('group').value==='candidates'&&x.candidate)||($('group').value==='multi'&&x.candidate>1))&&[x.id,x.name,x.nif,x.instance].join(' ').toLowerCase().includes(q))
  tree.innerHTML=title('Pack01',fmt(list.length))
  for(const x of list.slice(0,filterLimit)){
   const el=document.createElement('div');el.className='row'+(doc?.item?.id===x.id?' active':'')
   el.title=x.nif;el.innerHTML=icon(x.group==='Objeto'?'box':x.group==='Tamer'?'user-round':'hexagon')+'<span>'+esc(x.name)+'</span><small>'+esc(x.instance||x.id)+'</small>'
   el.onclick=()=>{
    if(environment?.checks.find(c=>c.label==='Vista 3D')?.ok===false)return $('environment').click()
    request(()=>openDMO(x.id))
   };tree.append(el)
  }
  if(list.length>filterLimit){const more=document.createElement('button');more.textContent='Mostrar más';more.onclick=()=>{filterLimit+=100;renderTree()};tree.append(more)}
  if(!list.length)tree.innerHTML+='<div class="empty">'+esc(dbError||'Sin coincidencias')+'</div>'
  $('treefoot').textContent=fmt(db.length)+' recursos · Pack01'
 }else if(root){
  tree.innerHTML=title('Jerarquía')
  function add(o,depth){
   const kids=o.children.length,open=o===root||groups.has(o.uuid),name=o.name||o.type
   if(q&&!name.toLowerCase().includes(q)){o.children.forEach(x=>add(x,0));return}
   const row=document.createElement('div')
   row.className='row'+((selected||root)===o?' active':'')+(!o.visible?' dim':'')
   row.style.paddingLeft=5+Math.min(5,depth)*13+'px';row.title=name
   row.innerHTML='<button class="caret" title="Desplegar" style="visibility:'+(kids&&o!==root&&!q?'visible':'hidden')+'">'+icon(open?'chevron-down':'chevron-right')+'</button>'+icon(o.isMesh?'box':o.isBone?'bone':o===root?'boxes':'folder')+'<span>'+esc(name)+'</span>'+(kids?'<small>'+kids+'</small>':'')+'<button class="eye '+(o.visible?'':'off')+'" title="Mostrar u ocultar">'+icon(o.visible?'eye':'eye-off')+'</button>'
   row.onclick=()=>select(o)
   row.ondblclick=()=>frame(o)
   row.querySelector('.caret').onclick=e=>{e.stopPropagation();if(open)groups.delete(o.uuid);else groups.add(o.uuid);renderTree()}
   row.querySelector('.eye').onclick=e=>{e.stopPropagation();o.visible=!o.visible;boxHelper.visible=false;renderTree()}
   tree.append(row)
   if(open||q)o.children.forEach(x=>add(x,q?0:depth+1))
  }
  add(root,0)
  if(!tree.querySelector('.row'))tree.innerHTML+='<div class="empty">Sin coincidencias</div>'
  $('treefoot').textContent=fmt(doc.stats.meshes)+' mallas · '+fmt(doc.stats.triangles)+' triángulos'
 }
 tree.scrollTop=scroll;icons()
}
function renderProps(){
 if(!doc)return
 const props=$('properties'),s=doc.stats,item=doc.item,issues=s.issues
 $('propsTab').classList.toggle('on',!checking);$('checkTab').classList.toggle('on',checking)
 $('issuecount').textContent=(issues.length+(doc.check?.issues.length||0))||''
 const section=html=>'<section>'+html+'</section>'
 const note=(t,p,w=false)=>section('<div class="notice '+(w?'warn':'')+'"><strong>'+icon(w?'triangle-alert':'circle-check')+esc(t)+'</strong>'+esc(p)+'</div>')
 let html=''
 if(!item)html+=section('<div class="workshop"><button id="prepare"><i data-lucide="clipboard-check"></i>Preparar para DMO</button></div>')
 if(doc.check&&!doc.check.template&&!doc.example&&!doc.check.bones.length&&!doc.clips.length)
  html+=note('Sin plantilla NIF','Para exportar posiciones, creá el proyecto desde un objeto de DMO y activá Propiedades personalizadas al exportar el GLB desde Blender.',true)
 if(doc.check?.template){
  const options=db.filter(isObject)
  const found=options.find(x=>x.nif===doc.check.template.path)||options.find(x=>x.name===doc.check.template.name)
  const selection=options.map(x=>'<option value="'+esc(x.id)+'" '+(found===x?'selected':'')+'>'+esc(x.name)+' · '+esc(x.instance||x.id)+'</option>').join('')
  html+=section(title('Objeto estático → NIF')+'<div class="workshop">'+
   (options.length?'<select id="staticTarget" aria-label="Plantilla NIF"><option value="">Elegí el objeto original</option>'+selection+'</select>'+
   '<div class="notice">Compara la geometría con Pack01 en este equipo. Solo se transfieren posiciones. No se guarda hasta que confirmes.</div>'+
   '<button id="staticPreview">'+icon('scan')+'Verificar y previsualizar NIF</button>':
   '<div class="notice">Conectá el laboratorio con las herramientas nativas para verificar este GLB.</div>')+'</div>')
 }
 if(checking){
  if(doc.check){
   html+=section(title('Control de Blender')+pair('Imágenes',doc.check.images)+pair('Huesos en piel',doc.check.bones.length)+pair('Vértices con pesos',fmt(doc.check.weighted))+pair('Acciones',doc.check.animations.length))
   for(const issue of doc.check.issues)html+=note('Revisar en Blender',issue,true)
  }
  if(duration)html+=section(title('Revisión de animación')+
   '<div class="workshop"><button id="restoreReview"><i data-lucide="file-input"></i>Abrir informe JSON</button></div>'+
   '<div class="notice">Recuperá el tramo, cuadro y velocidad de esta misma acción.</div>')
  html+=note('Lectura completada',fmt(s.meshes)+' mallas y '+fmt(s.triangles)+' triángulos en la vista previa.')
  html+=note('Alcance de la prueba',item?'Se muestran los mapas base disponibles y las transformaciones del actor. Faltan efectos, iluminación del cliente y mapas secundarios.':'Usá Preparar para DMO para comparar huesos y animaciones con un actor. El GLB aún no se ha exportado a NIF.',true)
  for(const [name,issue] of issues)html+=note(name||'Malla',issue,true)
  html+=section(title('Etapas de validación')+pair('GLB',item?'No aplica':'Inspeccionado')+pair('Gamebryo',item?(doc.output?'Copia leída':'Vista leída'):'Sin exportar')+pair('Cliente DMO','Pendiente'))
  html+=section('<div class="notice">El informe JSON guarda las mediciones de la escena y las advertencias para revisarlas fuera del visor.</div>')
 }else{
  const o=selected||doc.root,info=selected?inspect(o):s
  const size=new T.Box3().setFromObject(o).getSize(new T.Vector3())
  const sub=selected?o.type:item?item.group+' · '+(item.instance?'Instancia '+item.instance:'ID '+item.id):'Escena · GLB'
  html+=section('<div class="headline">'+icon(selected?'box':'boxes')+'<div><h2>'+esc(selected?o.name||o.type:o.name)+'</h2><div class="caption">'+esc(sub)+'</div></div></div>'+pair('Mallas',fmt(info.meshes))+pair('Vértices',fmt(info.vertices))+pair('Triángulos',fmt(info.triangles))+pair('Animaciones',doc.clips.length)+(info.bones||doc.boneCount?pair('Huesos',doc.boneCount||info.bones):''))
  if(doc.actor&&!doc.actorCopy)html+=section(kfmPanel())
  if(doc.actor&&!doc.kfm){
   const {ready,stats,blend,motion}=doc.actor
   const current=item.clips[clip]
   if(doc.actorCopy){
    const copy=doc.actorCopy
    html+=section(title('Copia '+(copy.kind||'NIF'),current.id)+'<div class="workshop">'+
     (copy.kind==='KF'?pair('Fotogramas',copy.frames)+pair('Pistas modificadas',copy.tracks.length)+'<div class="notice">'+esc(copy.tracks.join(' · '))+'</div>':pair('Archivos NIF',copy.files)+pair('Vértices editados',fmt(copy.changed)))+pair('Error máximo',(100*copy.relative).toFixed(4)+' %')+
     '<div class="notice">'+esc(copy.output)+'</div><button data-actor="original">'+icon('undo-2')+'Ver original</button>'+
     '<div class="notice">Reproducí la acción para revisar la copia. Volvé al original para cambiar de acción.</div></div>')
   }
   if(motion&&!doc.actorCopy){
    const s=motion.stats
    html+=section(title('Acción en Blender',current.id)+'<div class="workshop">'+
     '<div class="notice">'+esc(filename(current.kf))+'</div>'+
     (motion.ready?'<button data-actor="openKF">'+icon('external-link')+'Abrir acción en Blender</button><button data-actor="exportKF">'+icon('file-output')+'Generar copia KF</button><div class="notice">Guardá la acción activa en Blender. Se comprueba cada fotograma con el KFM original.</div>':
      '<button data-actor="importKF">'+icon('film')+'Importar KF a Blender</button>')+
     (s?pair('Fotogramas',s.frames)+pair('Duración',s.duration.toFixed(3)+' s')+pair('Error máximo',(s.relative*100).toFixed(4)+' %'):'')+
     (motion.ready?'<div class="notice">'+esc(motion.blend)+'</div>':
      '<div class="notice">Crea un .blend separado con el modelo original y la acción seleccionada. Conserva el proyecto en reposo.</div>')+'</div>')
   }
   const btn=ready?['open','Abrir en Blender','external-link']:['create','Crear esqueleto .blend','bone']
   html+=section(title('Esqueleto en Blender','Experimental')+'<div class="workshop">'+
    '<button data-actor="'+btn[0]+'">'+icon(btn[2])+btn[1]+'</button>'+
    (stats?pair('Huesos y nodos',stats.joints)+pair('Piezas rígidas',stats.rigid)+(stats.helpers?pair('Huesos auxiliares',stats.helpers):'')+
    pair('Acción de prueba',stats.action)+pair('Error máximo',(stats.relative*100).toFixed(4)+' %')+
    '<div class="notice">Tres poses comparadas al crear el archivo. El porcentaje se calcula sobre la diagonal del modelo.</div>':
    '<div class="notice">Crea las mallas con pesos y comprueba tres poses de la acción seleccionada.</div>')+
    (ready?'<div class="notice">'+esc(blend)+'</div>':'')+
    (ready?'<div class="notice">Mové vértices en modo Edición y guardá el proyecto en reposo. Se conservan los pesos originales.</div><button data-actor="exportNIF">'+icon('file-output')+'Generar copia NIF</button>':'')+
    '<div class="notice warn">Solo posiciones. No se actualizan normales ni límites de los huesos.</div></div>')
  }
  const project=doc.project
  if(doc.imported){
   html+=section(title('GLB → NIF',doc.output?'Guardado':'Vista previa')+'<div class="workshop">'+
    pair('Vértices editados',fmt(doc.changed))+pair('Piezas',doc.changes.length)+
    '<div class="notice">'+esc(doc.imported.title)+'</div>'+
    '<div class="notice warn">Se conservan las texturas, normales y colisiones del NIF original. Revisá la alineación antes de usarlo.</div>'+
    (doc.output?'<div class="notice">'+esc(doc.output)+'</div>':'<button data-workshop="saveGLB">'+icon('save')+'Guardar copia NIF</button>')+
    '<button data-workshop="returnGLB">'+icon('undo-2')+'Volver al GLB</button></div>')
  }
  else if(project?.reason)html+=note('Solo visualización',project.reason,true)
  else if(project){
   const button=(action,label,symbol)=>'<button data-workshop="'+action+'">'+icon(symbol)+label+'</button>'
   html+=section(title('Edición en Blender','Experimental')+'<div class="workshop">'+(project.ready?
    button('open','Abrir en Blender','external-link')+'<div class="notice">Mové vértices en modo Edición y guardá con Ctrl + S. Para volver por GLB, exportá con Propiedades personalizadas, UV y +Y arriba.</div>'+button('export','Generar copia NIF','file-output'):
    button('create','Crear proyecto .blend','box'))+
    (doc.output?button('original','Ver original','undo-2')+pair('Vértices editados',fmt(doc.changed))+'<div class="notice">'+esc(doc.output)+'</div>':'<div class="notice">'+esc(project.blend)+'</div>')+
    (project.parts.length>1?pair('Piezas del proyecto',project.parts.length)+(selected?pair('Pieza en Blender',String(doc.root.children.indexOf(selected)+1).padStart(3,'0')):'')+(doc.output?pair('Piezas modificadas',doc.changes.filter(Boolean).length):''):'')+
    pair('Capas UV',selected?project.parts[doc.root.children.indexOf(selected)]?.uv:project.parts.length>1?[...new Set(project.parts.map(p=>p.uv))].sort().join(' / '):project.uv)+pair('Colisiones NiCollisionData',project.collisions)+
    (project.collisions?'<div class="notice warn">La colisión conserva su forma original. Revisá la alineación.</div>':'')+'</div>')
  }
  html+=section(title('Dimensiones',item?'DMO':'glTF')+['X','Y','Z'].map((k,i)=>pair(k,size.getComponent(i).toFixed(3))).join(''))
  if(item){
   html+=section(title('Recurso original')+'<div class="notice">'+esc(item.nif)+'</div>'+(item.root?pair('Raíz',item.root):'')+(item.uses?pair('Instancias',item.uses):'')+(item.parts.length?pair('Piezas leídas',item.parts.length):''))
   if(item.clips.length)html+=section(title('Secuencia',item.clips[clip].id)+'<div class="notice">'+esc(item.clips[clip].kf)+'</div>'+pair('Índice KF',item.clips[clip].slot)+pair('Muestras',doc.frames))
   const mapped=info.materials.filter(m=>m.map).length
   html+=section(title('Mapas base',mapped+' / '+info.materials.length)+[...new Set(info.materials.map(m=>'<div class="notice">'+esc(m.name||'Sin referencia')+'<br>'+esc(m.map?m.map.userData.source+' · '+m.map.image.width+' × '+m.map.image.height:'Sin mapa visible')+'</div>'))].join(''))
  }else{
   html+=section(title('Materiales',info.materials.length)+info.materials.map(m=>'<div class="material"><span class="swatch" style="background:#'+(m.color?.getHexString()||'aaaaaa')+'"></span><span>'+esc(m.name||'Sin nombre')+'</span><small>'+(m.map?'Mapa':'#'+(m.color?.getHexString()||'aaaaaa').toUpperCase())+'</small></div>').join('')+pair('Texturas',info.textures))
   html+=section(title('Origen')+'<div class="notice">'+esc(doc.meta)+'</div>'+pair('Tamaño',fmt(Math.round(doc.bytes/1024))+' KB'))
  }
 }
 props.innerHTML=html;icons()
 if($('staticPreview'))$('staticPreview').onclick=()=>{
  const item=db.find(x=>x.id===$('staticTarget').value&&isObject(x))
  if(!item)return toast('Elegí el objeto de origen.')
  const source={bytes:doc.sourceBuffer,title:doc.title,hash:doc.digest}
  request(async()=>{
   const full=await fetch('/item?id='+encodeURIComponent(item.id)).then(r=>r.json())
   if(!isObject(full))throw Error('No se pudo consultar la plantilla.')
   return convertStatic(source,full)
  })
 }
 if($('prepare'))$('prepare').onclick=()=>{pauseReview();prepare(doc,db)}
 if($('restoreReview'))$('restoreReview').onclick=()=>$('reviewFile').click()
 for(const b of props.querySelectorAll('[data-kfm]'))b.onclick=()=>request(()=>kfmAction(b.dataset.kfm))
 if($('kfmTarget')){
  $('kfmFrom').onchange=e=>{const origin=e.target.value;e.target.value=doc.kfm.from;request(()=>kfmAction('edit',origin))}
  $('kfmTarget').onchange=e=>{choosePair(doc.kfm,e.target.value);renderProps()}
  $('useCopies').onchange=e=>doc.kfm.useCopies=e.target.checked
  $('kfmSeconds').oninput=e=>doc.kfm.seconds=e.target.value
  $('kfmSwap').onchange=e=>doc.kfm.swap=e.target.checked
 }
 for(const b of props.querySelectorAll('[data-actor]'))b.onclick=()=>request(()=>actorAction(b.dataset.actor))
 for(const b of props.querySelectorAll('[data-workshop]'))b.onclick=()=>request(()=>objectAction(b.dataset.workshop))
}
async function restoreReview(file){
 if(!file||!duration)return
 const current=doc,index=clip
 if(file.size>16*1024*1024)return toast('El informe supera 16 MB.')
 let r
 try{r=JSON.parse(await file.text())?.revision}
 catch{return toast('El archivo no contiene JSON válido.')}
 if(current!==doc||index!==clip||!r||r.huella!==doc.digest||r.indice!==clip||r.duracion!==duration)
  return toast('El informe no corresponde a esta escena y acción.')
 const {inicio,fin,segundos,fps,velocidad,repetir}=r
 if(![inicio,fin,segundos].every(Number.isFinite)||inicio<0||inicio>=fin||fin>duration||
    segundos<0||segundos>duration||![24,25,30,60].includes(fps)||
    ![.25,.5,1,2].includes(velocidad)||typeof repetir!=='boolean')
  return toast('El informe contiene valores de revisión inválidos.')
 pauseReview()
 rangeStart=inicio;rangeEnd=fin;repeat=repetir
 $('fps').value=fps+' fps'
 $('speed').value=Array.from($('speed').options).find(o=>Number(o.value)===velocidad).value
 $('loop').classList.toggle('picked',repeat)
 showRange();seek(segundos);dirty=true
 toast('Revisión restaurada.')
}
$('reviewFile').onchange=e=>{
 const file=e.target.files[0]
 e.target.value=''
 restoreReview(file)
}
function report(){
 if(!doc)return
 const nodes=[]
 doc.root.traverse(o=>nodes.push({name:o.name,type:o.type,parent:o.parent===scene?null:o.parent?.name,visible:o.visible,vertices:o.geometry?.attributes.position?.count,mapaBase:o.baseMaterial?.map?{nombre:o.baseMaterial.map.name,origen:o.baseMaterial.map.userData.source,ancho:o.baseMaterial.map.image.width,alto:o.baseMaterial.map.image.height}:undefined,materials:[o.baseMaterial||o.material].flat().filter(Boolean).map(m=>m.name)}))
 const data={archivo:doc.title,origen:doc.item||doc.meta,validacionCliente:'pendiente',mediciones:{...doc.stats,materials:doc.stats.materials.map(m=>m.name),bones:doc.boneCount||doc.stats.bones},animaciones:doc.clips.map(c=>({nombre:clipName(c),duracion:c.duration})),nodos:nodes}
 if(doc.check)data.blender=summary(doc)
 if(doc.imported)data.conversion={entrada:doc.imported.title,glb:doc.imported.hash,nif:doc.candidate,estado:doc.output?'guardado':'vista previa',verticesEditados:doc.changed}
 if(duration)data.revision={huella:doc.digest,indice:clip,duracion:duration,accion:$('clip').selectedOptions[0]?.textContent,segundos:time,cuadro:Number($('frameNumber').value),fps:reviewRate(),inicio:rangeStart,fin:rangeEnd,repetir:repeat,velocidad:Number($('speed').value)}
 if(doc.transition)data.transicionKFM=doc.transition
 if(doc.actor?.motion?.stats)data.accionBlender=doc.actor.motion.stats
 if(doc.actor?.stats)data.esqueletoBlender=doc.actor.stats
 if(doc.actorCopy?.kind==='KF')data.copia={archivo:doc.output,accion:doc.clips[clip].id,pistas:doc.actorCopy.tracks,fotogramas:doc.actorCopy.frames,errorRelativo:doc.actorCopy.relative}
 else if(doc.actorCopy)data.copia={carpeta:doc.output,accion:doc.clips[clip].id,archivos:doc.actorCopy.files,verticesEditados:doc.actorCopy.changed,cambiosPorMalla:doc.actorCopy.changes,errorRelativo:doc.actorCopy.relative}
 if(doc.output&&doc.project)data.copia={archivo:doc.output,verticesEditados:doc.changed,piezas:doc.changes.map((cantidad,i)=>({pieza:i+1,nombre:doc.root.children[i].name,verticesEditados:cantidad})),colisiones:doc.project.collisions,origenSHA256:doc.project.source,alineacion:doc.project.collisions?'pendiente':'sin NiCollisionData'}
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));link.download=doc.title+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
function loadExample(){return request(async()=>openGLB(await fetch('/Baliza.glb').then(r=>r.arrayBuffer()),'Baliza.glb',true))}
function fromFile(file){
 if(!file)return
 if(!/\.glb$/i.test(file.name))return toast('En Blender elegí Archivo → Exportar → glTF 2.0 → glTF binario (.glb).')
 if(file.size>150*1024*1024)return toast('El límite de importación es 150 MB.')
 request(async()=>openGLB(await file.arrayBuffer(),file.name))
}
$('open').onclick=()=>$('file').click()
$('file').onchange=e=>{fromFile(e.target.files[0]);e.target.value=''}
$('report').onclick=report;$('example').onclick=loadExample
window.ondragover=e=>{e.preventDefault();$('drop').hidden=false}
window.ondragleave=e=>{if(!e.relatedTarget)$('drop').hidden=true}
window.ondrop=e=>{e.preventDefault();$('drop').hidden=true;fromFile(e.dataTransfer.files[0])}
$('play').onclick=toggle;$('previous').onclick=()=>{pauseReview();seek(rangeStart)}
$('capture').onclick=captureView
$('backFrame').onclick=()=>stepFrame(-1)
$('nextFrame').onclick=()=>stepFrame(1)
$('markA').onclick=()=>setBoundary(true)
$('markB').onclick=()=>setBoundary(false)
$('clearRange').onclick=()=>{rangeStart=0;rangeEnd=duration;showRange()}
$('fps').onchange=()=>seek(time)
$('frameNumber').onfocus=pauseReview
$('frameNumber').onchange=e=>{
 pauseReview()
 const frame=e.target.valueAsNumber
 seek(Number.isFinite(frame)?Math.round(frame)/reviewRate():time)
}
$('frameNumber').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
$('loop').onclick=()=>{repeat=!repeat;$('loop').classList.toggle('picked',repeat)}
$('clip').onchange=e=>{const i=+e.target.value;if(doc.item){e.target.value=clip;request(()=>openDMO(doc.item.id,i))}else setClip(i);renderProps()}
$('seek').oninput=e=>{pauseReview();seek(duration*e.target.value/10000)}
$('fit').onclick=()=>frame(selected||doc?.root)
$('full').onclick=()=>document.querySelector('.work').classList.toggle('wide')
$('grid').onclick=()=>{$('grid').classList.toggle('picked',grid.visible=!grid.visible)}
$('maps').onclick=()=>{doc.plain=!doc.plain;applyView()}
$('bones').onclick=()=>{withBones=!withBones;applyView()}
$('wire').onclick=()=>{wire=true;applyView()};$('solid').onclick=()=>{wire=false;applyView()}
function tab(lib){library=lib;$('query').value='';filterLimit=100;renderTree();$('tree').scrollTop=0}
$('sceneTab').onclick=()=>tab(false);$('dmoTab').onclick=()=>tab(true)
$('query').oninput=$('group').onchange=()=>{filterLimit=100;renderTree();$('tree').scrollTop=0}
$('propsTab').onclick=()=>{checking=false;renderProps()};$('checkTab').onclick=()=>{checking=true;renderProps()}
window.onkeydown=e=>{
 if(document.querySelector('dialog[open]'))return
 if(e.target.matches('input,select,textarea')||e.ctrlKey||e.altKey||e.metaKey)return
 const k=e.key.toLowerCase()
 if(k===' '){e.preventDefault();if(!e.repeat)toggle()}
 if(k==='arrowleft'||k==='arrowright'){e.preventDefault();stepFrame(k==='arrowleft'?-1:1)}
 if(k==='i'||k==='o')setBoundary(k==='i')
 if(k==='p'&&!e.repeat)captureView()
 if(k==='f')$('fit').click()
 if(k==='w')$(wire?'solid':'wire').click()
 if(k==='g')$('grid').click()
 if(k==='/'){e.preventDefault();$('query').focus()}
 if(k==='escape'){document.querySelector('.work').classList.remove('wide');if(doc)select(null)}
}
let start
renderer.domElement.addEventListener('pointerdown',e=>{start=[e.clientX,e.clientY]})
renderer.domElement.addEventListener('click',e=>{
 if(!doc||!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>4)return
 const b=renderer.domElement.getBoundingClientRect(),ray=new T.Raycaster()
 ray.setFromCamera(new T.Vector2(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height),camera)
 const hit=ray.intersectObject(doc.root,true).find(x=>{for(let o=x.object;o;o=o.parent)if(!o.visible)return false;return x.object.isMesh})
 if(hit){for(let o=hit.object.parent;o;o=o.parent)groups.add(o.uuid);if(library)tab(false)}
 select(hit?.object||null)
})
let last=performance.now(),dirty=true
controls.addEventListener('change',()=>dirty=true)
for(const ev of ['click','input','change','resize','keydown'])window.addEventListener(ev,()=>dirty=true,true)
new MutationObserver(()=>dirty=true).observe($('properties'),{childList:true})
function tick(now){
 if(!playing&&!dirty){last=now;requestAnimationFrame(tick);return}
 if(playing&&!dirty&&now-last<(software?66:16)){requestAnimationFrame(tick);return}
 dirty=false
 const dt=Math.min(.25,(now-last)/1000);last=now
 if(playing){let next=time+dt*Number($('speed').value);if(next>=rangeEnd){if(repeat&&rangeEnd>rangeStart)next=rangeStart+(next-rangeStart)%(rangeEnd-rangeStart);else{next=rangeEnd;pauseReview()}}seek(next)}
 controls.update();if(boxHelper.visible)boxHelper.update()
 drawAxis();renderer.render(scene,camera);requestAnimationFrame(tick)
}
initMapEditor(()=>db,pauseReview,async (item,support=false,effect=false,preferred,portalMotion=false)=>{
 if(effect)return loadMapEffect(item)
 let action='0'
 if(!isObject(item)&&!item.staticModel){
  const details=await fetch('/item?id='+encodeURIComponent(item.id)).then(r=>r.json())
  action=(details.clips.find(c=>c.id===(preferred||'901101'))||details.clips.find(c=>c.id==='901101')||details.clips[0]).id
 }
 const response=await fetch((support?'/map-support?':portalMotion?'/map-portal-motion?':'/view?')+new URLSearchParams({id:item.id,action,map:'1'}))
 if(!response.ok)throw Error('Objeto no disponible')
 return nativeScene(await response.arrayBuffer(),{...item,clips:[]},0,true,portalMotion)
},dispose)
icons();initLanguage();requestAnimationFrame(tick)
let environment
$('environment').onclick=async()=>{
 const body=$('labDetails')
 body.textContent='Consultando el estado…'
 $('labDialog').showModal()
 try{
  const state=environment||await fetch('/environment').then(r=>r.json())
  const checks=state.checks.map(c=>'<div class="check"><div class="line">'+esc(c.label)+
   (c.ok?'<span>Detectado</span>':'<span class="missing">Pendiente</span>')+'</div>'+
   (c.ok&&c.label!=='Modelos y animaciones'?'':'<p>'+esc(c.hint)+'</p>')+'</div>').join('')
  const connected=state.mode==='catalog'
  body.innerHTML='<strong>'+(connected?fmt(state.count)+' recursos en el catálogo':'Editor independiente')+'</strong>'+
   '<p>Podés editar y guardar mapas sin conectar el juego. Para usar sus recursos, elegí tu propia carpeta de DMO o su subcarpeta Data.</p>'+
   '<button type="button" id="pickDmoClient">'+(connected?'Cambiar mi cliente de DMO':'Elegir mi cliente de DMO')+'</button><p id="clientPickerMessage" aria-live="polite"></p>'+
   (state.mode!=='demo'?'<details><summary>Estado de los recursos</summary>'+checks+'</details>':'')
  $('pickDmoClient').onclick=async()=>{
   const last=$('clientPickerMessage')
   try{
    const reply=await fetch('/connect-client',{method:'POST',headers:{'x-bridge':'pick-client'}})
    const result=await reply.json()
    last.textContent=reply.ok?'Si guardás otra carpeta, cerrá y volvé a abrir Bridge.':result.error||'No se pudo abrir el selector.'
   }catch{last.textContent='No se pudo abrir el selector.'}
  }

 }catch{body.textContent='No se pudo consultar el servicio local.'}
}
fetch('/environment').then(r=>r.json()).then(state=>{
 environment=state
 $('environment').querySelector('span').textContent=state.mode==='catalog'?'Cliente de DMO':'Conectar mi cliente de DMO'
}).catch(()=>{})
fetch('/list').then(r=>r.json()).then(r=>{db=r.items;dbError=r.error;if(library)renderTree()})
setInterval(()=>fetch('/ping').catch(()=>{$('state').textContent='Sin conexión local'}),20000)
loadExample()
