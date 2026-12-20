// Inspect original GLB bytes before a renderer can normalize the weights.
function layout(buf){
 const view=new DataView(buf)
 if(buf.byteLength<24||view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||
    view.getUint32(8,true)!==buf.byteLength||view.getUint32(16,true)!==0x4e4f534a)
  throw Error('Se necesita un GLB binario válido de Blender.')
 const end=20+view.getUint32(12,true)
 const json=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,end-20)))
 const bin=end+8
 const length=bin<=buf.byteLength&&view.getUint32(end+4,true)===0x004e4942?view.getUint32(end,true):0
 if(length&&bin+length>buf.byteLength)throw Error('El bloque binario está incompleto.')
 return {view,json,end,bin,length}
}
function attribute(ctx,index){
 const a=ctx.json.accessors?.[index],b=ctx.json.bufferViews?.[a?.bufferView]
 const size=({5121:1,5123:2,5126:4})[a?.componentType]
 if(!b||!size||a.type!=='VEC4'||a.sparse||b.buffer!==0||b.extensions||!ctx.length)return
 const start=(b.byteOffset??0)+(a.byteOffset??0),stride=b.byteStride??4*size
 const limit=start+(a.count-1)*stride+4*size
 if(![start,stride,a.count,b.byteLength].every(Number.isSafeInteger)||a.count<1||start<0||stride<4*size||
    limit>ctx.length||limit>(b.byteOffset??0)+b.byteLength)return
 const get=(i,j)=>{
  const p=ctx.bin+start+i*stride+j*size
  const n=size===4?ctx.view.getFloat32(p,true):size===2?ctx.view.getUint16(p,true):ctx.view.getUint8(p)
  return size!==4&&a.normalized?n/(size===1?255:65535):n
 }
 return {get,count:a.count,size}
}

export function inspectGLB(buf){
 const ctx=layout(buf),j=ctx.json,issues=[],fixable=new Set(),blocked=new Set()
 const names=new Set(),duplicates=new Set(),parents=new Map()
 const nodes=j.nodes||[]
 for(const [i,n] of nodes.entries()){
  if(n.name){
   if(names.has(n.name))duplicates.add(n.name)
   names.add(n.name)
  }
  for(const c of n.children||[])parents.set(c,i)
 }
 const bones=new Set()
 for(const skin of j.skins||[])for(const id of skin.joints){
  const name=nodes[id]?.name
  if(!name||duplicates.has(name))issues.push('Hueso sin nombre único en el nodo '+id+'. Renombralo en Blender.')
  else bones.add(name)
 }
 const noBaseNames=new Set(),unbound=new Set()
 let weighted=0,normalized=0,noBase=0
 for(const node of nodes){
  const mesh=j.meshes?.[node.mesh]
  if(!mesh)continue
  for(const prim of mesh.primitives){
   const attr=prim.attributes,label=node.name||mesh.name||'Malla'
   const warn=text=>issues.push(label+' · '+text)
   if((prim.mode??4)!==4)warn('Exportá las caras trianguladas.')
   const mat=j.materials?.[prim.material],pbr=mat?.pbrMetallicRoughness
   if(!pbr?.baseColorTexture){noBase++;noBaseNames.add(mat?.name||label)}
   for(const [slot,ref] of [['color',pbr?.baseColorTexture],['normal',mat?.normalTexture],['emisión',mat?.emissiveTexture],['oclusión',mat?.occlusionTexture],['metal y rugosidad',pbr?.metallicRoughnessTexture]]){
    if(!ref)continue
    const uv=ref.extensions?.KHR_texture_transform?.texCoord??ref.texCoord??0
    if(attr['TEXCOORD_'+uv]==null)warn('Falta UV '+uv+' para el mapa de '+slot+'. Revisá el desplegado en Blender.')
   }
   if(node.skin==null){unbound.add(label);continue}
   const joints=j.skins?.[node.skin]?.joints||[]
   const id=attr.WEIGHTS_0,w=attribute(ctx,id),b=attribute(ctx,attr.JOINTS_0)
   if(!w||!b||w.count!==b.count||w.count!==j.accessors[attr.POSITION]?.count||attr.WEIGHTS_1!=null||attr.JOINTS_1!=null){
    blocked.add(id);warn('Pesos ausentes o formato no comprobable. Revisá los grupos y limitá a cuatro influencias para esta comprobación.');continue
   }
   let bad=0,off=0
   for(let i=0;i<w.count;i++){
    let sum=0,ok=true
    for(let k=0;k<4;k++){
     const value=w.get(i,k),index=b.get(i,k)
     if(!Number.isFinite(value)||value<0||!Number.isInteger(index)||index<0||index>=joints.length)ok=false
     sum+=value
    }
    if(!ok||sum<=0)bad++
    else if(Math.abs(sum-1)>0.0001)off++
   }
   weighted+=w.count
   if(bad){blocked.add(id);warn(bad+' vértices con pesos o índices de huesos inválidos. Reasigná esos vértices en Blender.')}
   if(off){
    normalized+=off
    warn(off+' vértices con pesos sin normalizar.')
    if(!bad&&w.size===4)fixable.add(id)
    else warn('Usá Normalizar todo en Blender y volvé a exportar.')
   }
  }
 }
 const hierarchy=[]
 for(const [id,n] of nodes.entries())if(n.name)hierarchy.push([n.name,nodes[parents.get(id)]?.name||''])
 const template=nodes.find(n=>n.mesh!=null&&typeof n.extras?.nif_source==='string')
 return {template:template?{path:template.extras.nif_path,name:template.name}:null,issues,bones:[...bones],hierarchy,weighted,normalized,noBase,noBaseNames:[...noBaseNames],unbound:[...unbound],images:j.images?.length||0,
  animations:(j.animations||[]).map(a=>a.name||''),fixable:[...fixable].filter(id=>!blocked.has(id))}
}

const stem=name=>name.split(/[\\/]/).pop().replace(/\.kf$/i,'').toLowerCase()
export function matchActions(clips,animations){
 const assigned=new Map(),used=new Set()
 for(const c of clips){
  const ids=animations.flatMap((name,i)=>name.split(/\D+/).includes(c.id)?[i]:[])
  const byName=animations.flatMap((name,i)=>stem(name)===stem(c.kf)?[i]:[])
  const candidates=ids.length?ids:byName
  if(candidates.length===1&&animations[candidates[0]].split(/\D+/).filter(n=>clips.some(x=>x.id===n)).length>1)continue
  if(candidates.length===1&&!used.has(candidates[0])&&(ids.length||clips.filter(x=>stem(x.kf)===stem(c.kf)).length===1)){
   assigned.set(c.id,candidates[0]);used.add(candidates[0])
  }
 }
 return assigned
}

export function repairGLB(buf,rename,weights){
 const ctx=layout(buf),j=ctx.json
 for(const [index,name] of rename){
  if(!j.animations?.[index]||!/^\d+$/.test(name))throw Error('Asignación de acción no válida.')
  j.animations[index].name=name
 }
 // Append private accessors, leaving shared or interleaved source bytes untouched.
 const extra=[]
 if(weights){
  const allowed=inspectGLB(buf).fixable
  for(const index of allowed){
   const w=attribute(ctx,index),values=new Float32Array(w.count*4)
   for(let i=0;i<w.count;i++){
    let sum=0
    for(let k=0;k<4;k++)sum+=w.get(i,k)
    for(let k=0;k<4;k++)values[i*4+k]=w.get(i,k)/sum
   }
   const offset=ctx.length+extra.reduce((n,a)=>n+a.byteLength,0)
   if(offset+values.byteLength>150*1024*1024)throw Error('La copia supera el límite de 150 MB.')
   extra.push(values)
   const bufferView=j.bufferViews.push({buffer:0,byteOffset:offset,byteLength:values.byteLength,target:34962})-1
   const accessor=j.accessors.push({bufferView,componentType:5126,count:w.count,type:'VEC4'})-1
   for(const mesh of j.meshes)for(const p of mesh.primitives)if(p.attributes.WEIGHTS_0===index)p.attributes.WEIGHTS_0=accessor
   j.buffers[0].byteLength=offset+values.byteLength
  }
 }
 const json=new TextEncoder().encode(JSON.stringify(j)),n=Math.ceil(json.length/4)*4
 const length=20+n+buf.byteLength-ctx.end+extra.reduce((sum,a)=>sum+a.byteLength,0)
 if(length>150*1024*1024||extra.length&&ctx.bin+ctx.length!==buf.byteLength)throw Error('No se puede reescribir este contenedor GLB.')
 const out=new Uint8Array(length),v=new DataView(out.buffer)
 out.set(new Uint8Array(buf,0,20));out.fill(32,20,20+n);out.set(json,20)
 v.setUint32(8,length,true);v.setUint32(12,n,true)
 out.set(new Uint8Array(buf,ctx.end),20+n)
 if(extra.length){
  v.setUint32(20+n,j.buffers[0].byteLength,true)
  let pos=20+n+8+ctx.length
  for(const a of extra){out.set(new Uint8Array(a.buffer),pos);pos+=a.byteLength}
 }
 inspectGLB(out.buffer)
 return out.buffer
}
