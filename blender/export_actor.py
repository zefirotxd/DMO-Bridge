import bpy
import numpy as np
from mathutils import Matrix

def export_positions(folder,meta,rig,parts,objects,check):
    with bpy.data.libraries.load(meta['edited'],link=False) as (src,dst):
        dst.objects=src.objects
    loaded=list(dst.objects)
    arms=[o for o in loaded if o and o.type=='ARMATURE']
    check(len(arms)==1 and len(loaded)==len(parts)+1,'Cambió el número de piezas o esqueletos.')
    arm=arms[0]
    check(arm.get('dmo_id')==meta['id'],'El proyecto corresponde a otro actor.')
    check(not arm.animation_data and not arm.parent and not arm.constraints and arm.matrix_basis==Matrix.Identity(4),'Usá el archivo en reposo, sin animación ni transformaciones de objeto.')
    check(len(rig.data.bones)==len(arm.data.bones),'Cambió la cantidad de huesos.')
    for b in rig.data.bones:
        target=arm.data.bones.get(b.name)
        check(target is not None and (target.parent.name if target.parent else '')==(b.parent.name if b.parent else ''),'Cambió la jerarquía del esqueleto.')
        check(np.allclose(b.matrix_local,target.matrix_local,rtol=0,atol=1e-5) and abs(b.length-target.length)<1e-5 and b.use_deform==target.use_deform,'Cambió el reposo del hueso '+b.name)
        pose=arm.pose.bones[b.name]
        check(np.allclose(pose.matrix_basis,Matrix.Identity(4),rtol=0,atol=1e-5),'Restablecé la pose de '+b.name+' antes de exportar.')
        check([(c.type,c.subtarget if c.type=='COPY_TRANSFORMS' else '') for c in pose.constraints]==[(c.type,c.subtarget) for c in rig.pose.bones[b.name].constraints],'Cambiaron las restricciones de '+b.name)
    pieces={}
    for obj in loaded:
        if obj==arm:continue
        k=obj.get('nif_part',-1)
        check(obj.type=='MESH' and isinstance(k,int) and 0<=k<len(parts) and k not in pieces,'Pieza duplicada o sin identificar.')
        check(obj.parent==arm and obj.matrix_basis==Matrix.Identity(4) and obj.matrix_parent_inverse==Matrix.Identity(4) and not obj.constraints and not obj.animation_data,'Editá solo los vértices en modo Edición.')
        check(len(obj.modifiers)==1 and obj.modifiers[0].type=='ARMATURE' and obj.modifiers[0].object==arm and not obj.data.shape_keys,'Cambió el modificador de esqueleto o hay claves de forma.')
        pieces[k]=obj
    def weights(obj,v):
        return {obj.vertex_groups[g.group].name:g.weight for g in v.groups}
    with (folder/'positions.bin').open('wb') as f:
        for k,p in enumerate(parts):
            obj=pieces[k]
            mesh=obj.data
            original=objects[k].data
            label='Pieza '+str(k+1)+' · '
            check(len(mesh.vertices)==p['n'] and len(mesh.polygons)==len(p['faces']) and len(mesh.edges)==len(original.edges),label+'cambió la topología.')
            attr=mesh.attributes.get('nif_id')
            check(attr and attr.domain=='POINT' and attr.data_type=='INT',label+'falta nif_id.')
            ids=[v.value for v in attr.data]
            check(sorted(ids)==list(range(p['n'])),label+'identificadores de vértices inválidos.')
            check(len(mesh.uv_layers)==len(original.uv_layers),label+'cambió la cantidad de capas UV.')
            for face,ref in zip(mesh.polygons,original.polygons):
                check(tuple(ids[i] for i in face.vertices)==tuple(ref.vertices),label+'cambió el orden o la orientación de las caras.')
            for a,b in zip(mesh.uv_layers,original.uv_layers):
                check(all((x.uv-y.uv).length<1e-6 for x,y in zip(a.data,b.data)),label+'cambiaron las UV.')
            points=p['vertices'].copy()
            inverse=np.linalg.inv(p['model'])
            for v in mesh.vertices:
                i=ids[v.index]
                ref=original.vertices[i]
                check(weights(obj,v)==weights(objects[k],ref),label+'cambiaron los pesos del esqueleto.')
                if tuple(v.co)!=tuple(ref.co):
                    points[i]=(inverse@np.array([*v.co,1]))[:3]
            check(np.isfinite(points).all(),label+'coordenadas no válidas.')
            def normals(x):
                a,b,c=x[p['faces']].transpose((1,0,2))
                return np.cross(b-a,c-a)
            old=normals(p['vertices'])
            new=normals(points)
            check(not np.any(((old*old).sum(axis=1)>1e-10)&((old*new).sum(axis=1)<=0)),label+'la edición aplasta o invierte una cara.')
            f.write(points.tobytes())
