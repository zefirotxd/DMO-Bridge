"""Escena propia de control. Ejecutar en Blender 3.6 en modo de fondo."""
import bpy, math, os
from math import sin,cos,pi
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.fps=24
scene.frame_start=1
scene.frame_end=97
bpy.context.preferences.filepaths.save_version=0
def material(name,c,m=.32,r=.38,e=0):
 mat=bpy.data.materials.new(name);mat.use_nodes=True
 bs=mat.node_tree.nodes.get("Principled BSDF")
 col=(*c,1);bs.inputs['Base Color'].default_value=col
 bs.inputs['Metallic'].default_value=m;bs.inputs['Roughness'].default_value=r
 if e:bs.inputs['Emission'].default_value=col;bs.inputs['Emission Strength'].default_value=e
 return mat
steel=material('Titanio',(.15,.215,.29),.65)
dark=material('Grafito',(.029,.046,.075),.45)
ivory=material('Cerámica',(.74,.83,.88))
orange=material('Ámbar',(.98,.205,.024),.32)
blue=material('Ion',(.015,.74,1),.1,.2,1.35)
glass=material('Prisma',(.01,.38,.64),.28,.17,.23)
deep=material('Zafiro',(.005,.09,.32),.42,.2,.12)
def group(name):
 o=bpy.data.objects.new(name,None);scene.collection.objects.link(o);return o
def finish(o,name,mat,parent,b=.02):
 o.name=name;o.data.name=name;o.parent=parent;o.data.materials.append(mat)
 if b:
  mod=o.modifiers.new('Bisel','BEVEL');mod.width=b;mod.segments=2
  mod=o.modifiers.new('Normales','WEIGHTED_NORMAL')
 return o
def cyl(name,z,r,h,mat,parent,n=12,b=.025,xy=(0,0)):
 bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=h,location=(*xy,z))
 return finish(bpy.context.object,name,mat,parent,b)
def box(name,a,r,z,dim,mat,parent,b=.02):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(r*cos(a),r*sin(a),z))
 o=bpy.context.object;o.dimensions=dim;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.rotation_euler.z=a;return finish(o,name,mat,parent,b)
base=group('Plataforma')
for i,(z,r,h,m) in enumerate([(.095,1.57,.19,dark),(.22,1.71,.15,steel),(.32,1.60,.055,blue),(.405,1.66,.14,dark),(.5,1.42,.11,steel),(.58,1.17,.08,dark),(.635,.98,.046,blue),(.68,.88,.078,dark),(.732,.57,.03,blue)]):
 cyl('Disco %02d'%(i+1),z,r,h,m,base,24 if i>4 else 12,.012)
panels=group('Blindaje')
for i in range(12):
 a=(i+.5)*pi/6
 box('Panel %02d'%(i+1),a,1.46,.49,(.45,.705,.18),orange if i%3==0 else ivory,panels,.05)
 box('Ranura %02d'%i,a,1.47,.585,(.12,.29,.02),dark,panels,.007)
 box('Indicador %02d'%i,a,1.47,.597,(.055,.18,.01),blue,panels,.004)
 box('Diente %02d'%i,a,.79,.738,(.26,.09,.055),steel,base,.01)
for i in range(3):
 a=pi*.5+i*2*pi/3
 p=group('Estabilizador '+str(i+1))
 box('Anclaje',a,1.61,.34,(.53,.49,.65),dark,p,.07)
 box('Soporte',a,1.6,.91,(.33,.36,1.05),steel,p,.045)
 box('Carcasa',a,1.68,1.17,(.29,.44,.8),orange,p,.055)
 box('Franja',a,1.833,1.2,(.02,.24,.38),dark,p,.01)
 for j in range(3):box('Luz',a,1.85,1.08+j*.115,(.02,.16,.035),blue,p,.004)
 box('Cabezal',a,1.58,1.62,(.53,.43,.20),ivory,p,.04)
 box('Sensor',a,1.32,1.63,(.055,.32,.10),blue,p,.012)
core=group('Núcleo flotante')
def jewel():
 verts=[(0,0,-1.13)];faces=[]
 for z,r,offset in [(-.26,.626,0),(.36,.65,.28),(.68,.46,.08)]:
  for i in range(6):
   a=i*pi/3+offset;verts.append((r*cos(a),r*sin(a),z))
 verts.append((0,0,1.15))
 for i in range(6):
  j=(i+1)%6;faces.extend([(0,j+1,i+1),(13+i,13+j,19)])
  for k in [1,7]:faces.extend([(i+k,j+k,i+k+6),(j+k,j+k+6,i+k+6)])
 mesh=bpy.data.meshes.new('Cristal');mesh.from_pydata(verts,[],faces);mesh.update()
 obj=bpy.data.objects.new('Cristal',mesh);scene.collection.objects.link(obj);finish(obj,'Cristal',glass,core,.012)
 for mat in [deep,blue]:mesh.materials.append(mat)
 for i,f in enumerate(mesh.polygons):f.material_index=[1,0,0,1,0,2,0,2,1,0,0,0][i%12]
jewel()
for i in range(8):
 a=i*pi/4;box('Fragmento',a,.9,.24*sin(a*3),(.082,.082,.14 if i%2 else .25),blue,core,.012)
for f in range(1,98,4):
 t=(f-1)/96;core.rotation_euler.z=t*2*pi;core.location.z=2.25+.16*sin(t*2*pi)
 for k in ['rotation_euler','location']:core.keyframe_insert(data_path=k,frame=f)
core.animation_data.action.name='Levitación'
scene.frame_set(1)
path=os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(path,'Baliza.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(path,'Baliza.glb'),export_format='GLB',export_apply=True,export_animations=True,export_yup=True)
