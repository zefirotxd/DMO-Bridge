import * as T from 'three'
import {decode} from './textures.js'
const blends=[T.OneFactor,T.ZeroFactor,T.SrcColorFactor,T.OneMinusSrcColorFactor,T.DstColorFactor,T.OneMinusDstColorFactor,T.SrcAlphaFactor,T.OneMinusSrcAlphaFactor,T.DstAlphaFactor,T.OneMinusDstAlphaFactor,T.SrcAlphaSaturateFactor]
export async function loadMapEffect(item){
 const query=new URLSearchParams({id:item.id})
 const response=await fetch('/map-effect?'+query)
 if(!response.ok)throw Error('Partículas no disponibles')
 const raw=await response.arrayBuffer(),v=new DataView(raw),root=new T.Group(),maps=new Map()
 let p=0
 const u=()=>{const n=v.getUint32(p,true);p+=4;return n}
 const text=()=>{const n=u();if(n>1024||p+n>v.byteLength)throw Error('Etiqueta inválida')
  const s=new TextDecoder('euc-kr').decode(new Uint8Array(raw,p,n)).replaceAll('\0','');p+=n;return s}
 if(u()!==0x31584650)throw Error('Formato de partículas no reconocido')
 const count=u(),frames=u(),fps=u(),systems=[]
 if(!count||count>24||!frames||frames>240||!fps||fps>60)throw Error('Límites de partículas excedidos')
 try{
  for(let i=0;i<count;i++){
   const name=text(),texture=text(),max=u(),src=u(),dest=u()
   if(!max||max>5000||!texture)throw Error('Falta textura original de partículas')
   if(!maps.has(texture)){
    const q=new URLSearchParams({id:item.id,name:texture.split(/[\\/]/).at(-1)})
    const r=await fetch('/map-effect-texture?'+q)
    if(!r.ok)throw Error('Textura de partículas no encontrada: '+texture)
    maps.set(texture,decode({fmt:/[.]dds$/i.test(texture)?100:101,bytes:new Uint8Array(await r.arrayBuffer())},{pixels:1024*1024}))
   }
   const g=new T.BufferGeometry(),pos=new Float32Array(3*max),shape=new Float32Array(2*max),rgba=new Float32Array(4*max)
   g.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage))
   g.setAttribute('shape',new T.BufferAttribute(shape,2).setUsage(T.DynamicDrawUsage))
   g.setAttribute('rgba',new T.BufferAttribute(rgba,4).setUsage(T.DynamicDrawUsage))
   g.setDrawRange(0,0)
   const material=new T.ShaderMaterial({
    uniforms:{sprite:{value:maps.get(texture)},viewport:{value:720}},
    transparent:true,depthWrite:false,depthTest:true,
    blending:src?T.CustomBlending:T.NormalBlending,blendSrc:blends[src-1],blendDst:blends[dest-1],
    vertexShader:'attribute vec2 shape; attribute vec4 rgba; uniform float viewport; varying vec4 tint; varying vec2 rot; void main(){tint=rgba; rot=vec2(cos(shape.y),sin(shape.y)); vec4 pos=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*pos; gl_PointSize=clamp(shape.x*length(modelMatrix[0].xyz)*viewport*projectionMatrix[1][1]/max(0.01,-pos.z),1.0,256.0);}',
    fragmentShader:'uniform sampler2D sprite; varying vec4 tint; varying vec2 rot; void main(){vec2 p=gl_PointCoord-0.5;vec2 uv=vec2(rot.x*p.x-rot.y*p.y,rot.y*p.x+rot.x*p.y)+0.5;if(any(lessThan(uv,vec2(0.0)))||any(greaterThan(uv,vec2(1.0))))discard;gl_FragColor=texture2D(sprite,uv)*tint; if(gl_FragColor.a<=0.004)discard; #include <colorspace_fragment>\n}'.replace('; #include',';\n#include')
   })
   const points=new T.Points(g,material);points.name=name;points.frustumCulled=false;root.add(points)
   systems.push({max,g,pos,shape,rgba,material})
  }
  const packets=[]
  for(let f=0;f<frames;f++)packets.push(systems.map(s=>{
   const n=u(),at=p;p+=36*n
   if(n>s.max||p>v.byteLength)throw Error('Muestra de partículas inválida')
   return {n,at}
  }))
  if(p!==v.byteLength||!packets.some(f=>f.some(p=>p.n)))throw Error('No hay partículas activas en el clip de prueba')
  function sample(time,viewport=720){
   const frame=packets[Math.min(frames-1,Math.floor(time*fps))]
   systems.forEach((s,i)=>{
    const {n,at}=frame[i];let j=at
    for(let k=0;k<n;k++,j+=36){
     for(let l=0;l<3;l++)s.pos[3*k+l]=v.getFloat32(j+4*l,true)
     s.shape[2*k]=v.getFloat32(j+12,true);s.shape[2*k+1]=v.getFloat32(j+32,true)
     for(let l=0;l<4;l++)s.rgba[4*k+l]=v.getFloat32(j+16+4*l,true)
    }
    for(const attr of Object.values(s.g.attributes))attr.needsUpdate=true
    s.g.setDrawRange(0,n);s.material.uniforms.viewport.value=viewport
   })
  }
  return {root,item,particle:true,sample,length:frames/fps,dispose}
 }catch(e){dispose();throw e}
 function dispose(){for(const s of systems){s.g.dispose();s.material.dispose()}for(const t of maps.values())t.dispose()}
}
