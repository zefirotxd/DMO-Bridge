import bpy, sys, json
from pathlib import Path
from mathutils import Matrix, Vector, Euler
sys.path.insert(0,str(Path(__file__).parent))
from skin_data import read_rig, np

folder=Path.cwd()
meta=json.loads((folder/'meta.json').read_text(encoding='utf8'))
joints,parts,samples=read_rig(folder/'actor.rig')
def check(ok,msg):
    if not ok:
        (folder/'error.txt').write_text(msg,encoding='utf8')
        raise ValueError(msg)

bpy.ops.wm.read_factory_settings(use_empty=True)
arm=bpy.data.armatures.new(meta['name'])
rig=bpy.data.objects.new(meta['name'],arm)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
rig.select_set(True)
arm.display_type='STICK'
rig.show_in_front=True
bind={}
extra=[]
for k,p in enumerate(parts):
    p['groups']={}
    for i,link in p['links'].items():
        rest=p['model']@np.linalg.inv(link)
        base=bind.setdefault(i,rest)
        if np.max(np.abs(base-rest))>0.0005:
            p['groups'][i]=len(joints)+len(extra)
            extra.append((i,rest,k))
        else:
            p['groups'][i]=i
for i,(label,parent) in enumerate(joints):
    if i not in bind:
        bind[i]=samples[0][0][i] if parent==0xffffffff else bind[parent]@np.linalg.inv(samples[0][0][parent])@samples[0][0][i]
for p in parts:
    i=p['rigid']
    if i is not None:
        p['model']=bind[i]
        p['groups'][i]=i

bpy.ops.object.mode_set(mode='EDIT')
names=[]
def add_bone(name,rest,parent):
    bone=arm.edit_bones.new(name or 'Nodo')
    bone.head=(0,0,0)
    bone.tail=(0,1,0)
    bone.matrix=Matrix(rest.tolist()).normalized()
    bone.length=2.0
    if parent!=0xffffffff:
        bone.parent=arm.edit_bones[names[parent]]
    names.append(bone.name)
for i,(label,parent) in enumerate(joints):
    add_bone(label,bind[i],parent)
for i,rest,k in extra:
    add_bone(f'P{k+1:02d} {names[i]}',rest,0xffffffff)
bpy.ops.object.mode_set(mode='POSE')
for idx,(i,rest,k) in enumerate(extra):
    bone=rig.pose.bones[names[len(joints)+idx]]
    constraint=bone.constraints.new('COPY_TRANSFORMS')
    constraint.target=rig
    constraint.subtarget=names[i]
    constraint.owner_space='POSE'
    constraint.target_space='POSE'
bpy.ops.object.mode_set(mode='OBJECT')
objects=[]
for k,p in enumerate(parts):
    mesh=bpy.data.meshes.new(p['name'])
    points=p['vertices']@p['model'][:3,:3].T+p['model'][:3,3]
    mesh.from_pydata(points.tolist(),[],p['faces'].tolist())
    mesh.update()
    obj=bpy.data.objects.new(f"{k+1:03d} · {p['name']}",mesh)
    bpy.context.collection.objects.link(obj)
    objects.append(obj)
    obj.parent=rig
    obj['nif_part']=k
    obj['rigid']=p['rigid'] is not None
    ids=mesh.attributes.new('nif_id','INT','POINT')
    ids.data.foreach_set('value',list(range(p['n'])))
    for layer,coords in enumerate(p['layers']):
        uv=mesh.uv_layers.new(name='UV'+str(layer))
        for loop in mesh.loops:
            u,v=coords[loop.vertex_index]
            uv.data[loop.index].uv=u,1-v
    if p['layers']:
        mesh.uv_layers.active_index=0
    image=meta['parts'][k].get('image')
    if image:
        mat=bpy.data.materials.new(p['name'])
        mat.use_nodes=True
        tex=mat.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image=bpy.data.images.load(str(folder/image),check_existing=True)
        if not tex.image.packed_file:tex.image.pack()
        tex.location=(-540,260)
        mat.node_tree.links.new(tex.outputs['Color'],mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
        mesh.materials.append(mat)
    groups={}
    for v,row in enumerate(p['weights']):
        check(abs(sum(row.values())-1)<0.0001,'Hay vértices sin peso o con pesos sin normalizar.')
        for i,w in row.items():
            if i not in groups:groups[i]=obj.vertex_groups.new(name=names[p['groups'][i]])
            groups[i].add([v],w,'REPLACE')
    obj.modifiers.new('Esqueleto','ARMATURE').object=rig

bpy.context.view_layer.update()
if meta.get('edited'):
    from export_actor import export_positions
    export_positions(folder,meta,rig,parts,objects,check)
animated=meta.get('animated',False)
scene=bpy.context.scene
if animated:
    check(meta['duration']>0 and len(samples)>1,'La acción seleccionada no tiene duración.')
    scene.frame_start=1
    scene.frame_end=len(samples)
    scene.render.fps=24
    scene.render.fps_base=24*meta['duration']/len(samples)
    clip=bpy.data.actions.new(meta['action']+' · '+meta['kf'])
    clip['dmo_kf']=meta['kf']
    clip['duration_seconds']=meta['duration']
    rig.animation_data_create()
    rig.animation_data.action=clip
    curves={}
    previous={}
    corrections=[Matrix(np.linalg.inv(bind[i]).tolist())@rig.pose.bones[names[i]].bone.matrix_local for i in range(len(joints))]
    for frame,(pose,_) in enumerate(samples,1):
        actual=[]
        for i,(_,parent) in enumerate(joints):
            bone=rig.pose.bones[names[i]]
            target=Matrix(pose[i].tolist())@corrections[i]
            local=bone.bone.matrix_local
            if parent!=0xffffffff:
                local=bone.parent.bone.matrix_local.inverted()@local
                basis=(actual[parent]@local).inverted()@target
            else:
                basis=local.inverted()@target
            pos,rot,scale=basis.decompose()
            if i in previous and previous[i].dot(rot)<0:
                rot.negate()
            previous[i]=rot.copy()
            actual.append((actual[parent]@local if parent!=0xffffffff else local)@Matrix.LocRotScale(pos,rot,scale))
            for prop,values in [('location',pos),('rotation_quaternion',rot),('scale',scale)]:
                for channel,value in enumerate(values):
                    curves.setdefault((i,prop,channel),[]).extend([frame,value])
    for (i,prop,channel),values in curves.items():
        bone=rig.pose.bones[names[i]]
        bone.rotation_mode='QUATERNION'
        curve=clip.fcurves.new(bone.path_from_id(prop),index=channel,action_group=bone.name)
        curve.keyframe_points.add(len(samples))
        curve.keyframe_points.foreach_set('co',values)
        for key in curve.keyframe_points:
            key.interpolation='LINEAR'
        curve.update()
    rig.update_tag()
baseline=[]
if meta.get('editedKF'):
    from export_kf import capture, export_tracks
errors=[]
for frame,(pose,reference) in enumerate(samples,1):
    if animated:
        scene.frame_set(frame)
    else:
        for i,(label,parent) in enumerate(joints):
            bone=rig.pose.bones[names[i]]
            target=Matrix((pose[i]@np.linalg.inv(bind[i])).tolist())@bone.bone.matrix_local
            bone.matrix=target
            bpy.context.view_layer.update()
    if meta.get('editedKF'):
        baseline.append(capture(rig,names,len(joints)))
    graph=bpy.context.evaluated_depsgraph_get()
    maxerr=0
    for obj,expected in zip(objects,reference):
        evaluated=obj.evaluated_get(graph)
        coords=np.empty(expected.size,dtype=np.float32)
        evaluated.data.vertices.foreach_get('co',coords)
        dist=np.linalg.norm(coords.reshape(-1,3)-expected,axis=1)
        check(np.all(np.isfinite(dist)),'Deformación no válida.')
        maxerr=max(maxerr,float(np.max(dist)))
    errors.append(maxerr)
print('ERROR',errors,flush=True)
extent=float(np.linalg.norm(np.ptp(np.vstack(samples[0][1]),axis=0)))
check(extent>0 and max(errors)/extent<0.0005,'La deformación no coincide con el SDK. Desvío máximo '+str(round(max(errors),5)))
if animated:
    scene.frame_set(1)
else:
    for b in rig.pose.bones:b.matrix_basis=Matrix.Identity(4)
bpy.context.view_layer.update()
corners=[Vector(v) for o in objects for v in o.bound_box]
lo=Vector(tuple(min(v[i] for v in corners) for i in range(3)))
hi=Vector(tuple(max(v[i] for v in corners) for i in range(3)))
radius=max(0.01,(hi-lo).length/2)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.clip_end=max(1000,radius*50)
        space.clip_start=max(0.001,radius/1000)
        space.shading.color_type='TEXTURE'
        space.overlay.show_floor=False
        space.region_3d.view_location=(lo+hi)/2
        space.region_3d.view_distance=radius*2.8
        space.region_3d.view_rotation=Euler((1.38,0,0.4)).to_quaternion()
stats=dict(extent=extent,relative=max(errors)/extent,joints=len(joints),helpers=len(extra),rigid=sum(p['rigid'] is not None for p in parts),vertices=sum(p['n'] for p in parts),meshes=len(parts),errors=errors,action=meta['action'])
if animated:
    stats.update(frames=len(samples),duration=meta['duration'],kf=meta['kf'],fps=scene.render.fps/scene.render.fps_base)
rig['dmo_id']=meta['id']
rig['dmo_validation']=json.dumps(stats)
(folder/'stats.json').write_text(json.dumps(stats),encoding='utf8')
if meta.get('editedKF'):
    export_tracks(folder,meta,rig,objects,joints,names,samples,baseline,check)
else:
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/'Actor.blend'))
