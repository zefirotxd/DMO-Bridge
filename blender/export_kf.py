import bpy, json, struct
import numpy as np
from mathutils import Matrix

def capture(rig,names,count):
    bones=[rig.pose.bones[n] for n in names[:count]]
    return np.array([b.matrix_basis for b in bones],dtype=np.float64),np.array([b.matrix for b in bones],dtype=np.float64)

def export_tracks(folder,meta,rig,objects,joints,names,samples,baseline,check):
    scene=bpy.context.scene
    with bpy.data.libraries.load(meta['editedKF'],link=False) as (src,dst):
        dst.objects=src.objects
    arms=[o for o in dst.objects if o and o.type=='ARMATURE']
    check(len(arms)==1 and arms[0].get('dmo_id')==meta['id'],'El esqueleto no corresponde al actor.')
    source=arms[0]
    anim=source.animation_data
    check(anim and anim.action and not anim.nla_tracks and not anim.drivers,'Usá una sola acción activa, sin NLA ni controladores.')
    action=anim.action
    check(action.get('dmo_kf')==meta['kf'],'La acción activa pertenece a otro KF.')
    check(len(source.data.bones)==len(rig.data.bones) and all(n in source.data.bones and np.allclose(source.data.bones[n].matrix_local,rig.data.bones[n].matrix_local,atol=1e-5,rtol=0) for n in names),'Cambió el esqueleto de referencia.')
    original=rig.animation_data.action
    channels=lambda a:{(f.data_path,f.array_index) for f in a.fcurves}
    check(channels(action)==channels(original),'Se agregaron o quitaron canales. Editá las curvas de la acción importada.')
    check(all(not f.mute and not f.modifiers and all(1<=key.co.x<=len(samples) for key in f.keyframe_points) for f in action.fcurves),'Hay curvas silenciadas, modificadores o claves fuera del intervalo.')
    rig.animation_data.action=action
    rig.update_tag()
    keys=[[] for _ in joints]
    changed=set()
    with (folder/'expected.bin').open('wb') as output:
        for frame,((world,_),(before,old)) in enumerate(zip(samples,baseline),1):
            scene.frame_set(frame)
            basis,pose=capture(rig,names,len(joints))
            check(np.isfinite(pose).all(),'La acción contiene valores no válidos.')
            changed.update(np.flatnonzero(np.max(np.abs(basis-before),axis=(1,2))>1e-6).tolist())
            current=pose@np.linalg.inv(old)@np.asarray(world)
            for i,(_,parent) in enumerate(joints):
                local=current[i] if parent==0xffffffff else np.linalg.solve(current[parent],current[i])
                keys[i].append(local)
            graph=bpy.context.evaluated_depsgraph_get()
            for obj in objects:
                coords=np.empty(len(obj.data.vertices)*3,dtype='<f4')
                obj.evaluated_get(graph).data.vertices.foreach_get('co',coords)
                check(np.isfinite(coords).all(),'La malla contiene coordenadas no válidas.')
                output.write(coords.tobytes())
    labels=[]
    with (folder/'tracks.bin').open('wb') as f:
        f.write(struct.pack('<II',len(samples),len(changed)))
        for i in sorted(changed):
            name=joints[i][0]
            check(name and name.isascii() and not name.startswith('Scene Root'),'Nodo raíz o nombre de pista incompatible.')
            labels.append(name)
            encoded=name.encode('ascii')
            f.write(struct.pack('<I',len(encoded))+encoded)
            previous=None
            for m in keys[i]+[keys[i][-1]]:
                loc,rot,scale=Matrix(m.tolist()).decompose()
                check(min(scale)>0 and max(scale)-min(scale)<0.005,'Gamebryo requiere una escala uniforme y positiva.')
                if previous and rot.dot(previous)<0:rot.negate()
                previous=rot.copy()
                f.write(struct.pack('<8f',*loc,*rot,sum(scale)/3))
    (folder/'tracks.json').write_text(json.dumps(labels),encoding='utf8')
