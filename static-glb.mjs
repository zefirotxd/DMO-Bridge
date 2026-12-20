import {Matrix4,Quaternion,Vector3} from 'three'

function requireValue(ok,message){
 if(!ok)throw Error(message)
}
const axes=new Matrix4().makeRotationX(-Math.PI/2)
function checkTransform(node,part,multi){
 const matrix=node.matrix?new Matrix4().fromArray(node.matrix):new Matrix4().compose(
  new Vector3(...(node.translation??[0,0,0])),new Quaternion(...(node.rotation??[0,0,0,1])),new Vector3(...(node.scale??[1,1,1])))
 const expected=new Matrix4()
 if(multi)expected.set(...part.matrix,0,0,0,1).premultiply(axes).multiply(axes.clone().invert())
 requireValue(expected.elements.every((n,i)=>Math.abs(n-matrix.elements[i])<=1e-5*Math.max(1,Math.abs(n))),
  'Cambió la transformación de una pieza. Editá los vértices en modo Edición y exportá con +Y arriba.')
}

// Read only the geometry of an uncompressed, self-contained Blender export.
export function positionsFromGLB(bytes,meta,mesh){
 const bad='El archivo no es un GLB 2.0 autocontenido compatible.'
 requireValue(Buffer.isBuffer(bytes)&&bytes.length>=32&&bytes.toString('ascii',0,4)==='glTF'&&
  bytes.readUInt32LE(4)===2&&bytes.readUInt32LE(8)===bytes.length&&bytes.readUInt32LE(16)===0x4e4f534a,bad)
 const end=20+bytes.readUInt32LE(12),base=end+8
 requireValue(base<=bytes.length&&bytes.readUInt32LE(end+4)===0x004e4942&&base+bytes.readUInt32LE(end)===bytes.length,bad)
 const j=JSON.parse(bytes.toString('utf8',20,end))
 const limit=j.buffers?.[0]?.byteLength
 requireValue(j.buffers?.length===1&&!j.buffers[0].uri&&Number.isSafeInteger(limit)&&limit<=bytes.length-base,bad)
 requireValue(!j.animations?.length&&!j.skins?.length&&!j.extensionsRequired?.length,'Solo se admiten objetos estáticos sin animaciones, piel ni extensiones obligatorias.')
 const nodes=j.nodes,parts=meta.parts
 requireValue(nodes?.length===parts.length&&j.meshes?.length===parts.length&&j.scenes?.length===1&&
  j.scenes[0].nodes?.length===parts.length&&nodes.every((_,i)=>j.scenes[0].nodes.includes(i)),
  'La escena debe contener solo las piezas de la plantilla, sin jerarquías ni objetos adicionales.')
 function accessor(index,type,count){
  const a=j.accessors?.[index],v=j.bufferViews?.[a?.bufferView]
  requireValue(a&&v&&a.type===type&&!a.sparse&&!a.normalized&&v.buffer===0&&!v.extensions&&
   (type==='SCALAR'?[5121,5123,5125].includes(a.componentType):a.componentType===5126),bad)
  const size=({5121:1,5123:2,5125:4,5126:4})[a.componentType]
  const width=size*({SCALAR:1,VEC2:2,VEC3:3})[type]
  const start=v.byteOffset??0,offset=a.byteOffset??0,stride=v.byteStride??width
  requireValue([start,offset,stride,v.byteLength,a.count].every(n=>Number.isSafeInteger(n)&&n>=0)&&
    a.count===count&&count>0&&stride>=width&&start+v.byteLength<=limit&&
    offset+stride*(count-1)+width<=v.byteLength,'Recuento de vértices, caras o tamaño del búfer incompatible.')
  return (i,k=0)=>{
   const p=base+start+offset+i*stride+k*size
   return type==='SCALAR'?bytes.readUIntLE(p,size):bytes.readFloatLE(p)
  }
 }
 const ordered=new Map(),used=new Set()
 for(const node of nodes){
  const index=node.extras?.nif_part
  requireValue(node.extras?.nif_source===meta.source,'El GLB pertenece a otro NIF o faltan las propiedades personalizadas de Blender.')
  requireValue(Number.isInteger(index)&&parts[index]&&!ordered.has(index)&&!used.has(node.mesh)&&
   !node.children?.length&&node.skin==null,'Piezas repetidas, anidadas o sin identificar.')
  ordered.set(index,node);used.add(node.mesh)
 }
 const output=Buffer.alloc(meta.n*12)
 let offset=0
 for(const [i,part] of parts.entries()){
  const node=ordered.get(i),primitives=j.meshes[node.mesh]?.primitives,p=primitives?.[0]
  checkTransform(node,part,parts.length>1)
  requireValue(primitives?.length===1&&(p.mode??4)===4&&!p.targets&&!p.extensions,'Cada pieza debe ser una sola superficie de triángulos sin deformadores.')
  const attr=p.attributes,n=j.accessors?.[attr.POSITION]?.count
  requireValue(Number.isInteger(n)&&n>=part.n&&n<=part.faces*3,'La cantidad de vértices no corresponde a la plantilla.')
  const vertex=accessor(attr.POSITION,'VEC3',n),index=accessor(p.indices,'SCALAR',part.faces*3)
  requireValue(Object.keys(attr).filter(k=>k.startsWith('TEXCOORD_')).length===part.uv,'Cambió la cantidad de capas UV.')
  const uv=Array.from({length:part.uv},(_,k)=>accessor(attr['TEXCOORD_'+k],'VEC2',n))
  const faces=part.cursor+part.n*(12+8*part.uv)
  const ids=new Int32Array(n).fill(-1),seen=new Uint8Array(part.n)
  for(let t=0;t<part.faces*3;t++){
   const id=mesh.readUInt16LE(faces+2*t),v=index(t)
   requireValue(id<part.n&&v<n&&(ids[v]===-1||ids[v]===id),'Cambió el orden o la topología de los triángulos.')
   if(ids[v]===id)continue
   ids[v]=id
   for(let layer=0;layer<uv.length;layer++)for(let k=0;k<2;k++){
    const original=mesh.readFloatLE(part.cursor+part.n*12+8*(part.n*layer+id)+4*k)
    requireValue(Math.abs(uv[layer](v,k)-original)<1e-6,'Las UV no coinciden con la plantilla. Conservá el orden de caras y el desplegado original.')
   }
   const xyz=[vertex(v,0),-vertex(v,2),vertex(v,1)]
   for(let k=0;k<3;k++){
    const dest=offset+12*id+4*k
    requireValue(Number.isFinite(xyz[k])&&(!seen[id]||xyz[k]===output.readFloatLE(dest)),'Hay posiciones inválidas o contradictorias en una costura.')
    const original=mesh.readFloatLE(part.cursor+12*id+4*k)
    output.writeFloatLE(original===xyz[k]?original:xyz[k],dest)
   }
   seen[id]=1
  }
  requireValue(!seen.includes(0)&&!ids.includes(-1),'Hay vértices faltantes o sin usar.')
  offset+=12*part.n
 }
 return output
}
