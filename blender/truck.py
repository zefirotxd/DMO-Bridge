import bpy, struct, sys, json
from pathlib import Path
from mathutils import Matrix, Vector
from mathutils import Euler

folder = Path.cwd()
raw = (folder / 'mesh.bin').read_bytes()
meta = json.loads((folder/'meta.json').read_text(encoding='utf8'))
parts = meta['parts']

def geometry(part):
    n,channels = part['n'],part['uv']
    start = part['cursor']
    data = memoryview(raw)[start:start+n*(12+8*channels)+part['faces']*6]
    points = list(struct.iter_unpack('<3f', data[:12*n]))
    uvs = [list(struct.iter_unpack('<2f', data[k*n:(k+8)*n])) for k in range(12,12+8*channels,8)]
    faces = list(struct.iter_unpack('<3H', data[(12+8*channels)*n:]))
    return n,channels,points,uvs,faces

def transform(part):
    if len(parts)==1:
        return Matrix.Identity(4)
    m=part['matrix']
    return Matrix((m[0:4],m[4:8],m[8:12],[0,0,0,1]))

def require(ok, message):
    if not ok:
        (folder / 'error.txt').write_text(message, encoding='utf8')
        raise ValueError(message)

def add_mesh(index,part):
    N,channels,points,uvs,faces = geometry(part)
    label = meta['name'] if len(parts)==1 else f"{index+1:03d} · {meta['name']}"

    mesh = bpy.data.meshes.new(label)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(label, mesh)
    obj['nif_source'] = meta['source']
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(index==0)
    obj['nif_part'] = index
    obj['nif_path'] = meta['nif']
    obj.matrix_world = transform(part)
    ids = mesh.attributes.new('nif_id', 'INT', 'POINT')
    ids.data.foreach_set('value', list(range(N)))
    for k, layer in enumerate(uvs):
        channel = mesh.uv_layers.new(name='UV'+str(k))
        for loop in mesh.loops:
            u,v = layer[loop.vertex_index]
            channel.data[loop.index].uv = u,1-v
    require(len(mesh.polygons)==len(faces) and not mesh.validate(verbose=False), 'Blender detectó geometría que requiere reparación.')
    texture = folder/part.get('image','')
    if channels and texture.is_file():
        mesh.uv_layers.active_index = 0
        mat = bpy.data.materials.new(label)
        mat.use_nodes = True
        node = mat.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = bpy.data.images.load(str(texture),check_existing=True)
        if not node.image.packed_file:
            node.image.pack()
        node.location = (-550, 300)
        mat.node_tree.links.new(node.outputs['Color'], mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
        mesh.materials.append(mat)
    return obj

def create():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objects = [add_mesh(i,p) for i,p in enumerate(parts)]
    bpy.context.view_layer.objects.active = objects[0]
    bpy.context.view_layer.update()
    corners = [obj.matrix_world @ Vector(v) for obj in objects for v in obj.bound_box]
    lo = Vector(tuple(min(v[i] for v in corners) for i in range(3)))
    hi = Vector(tuple(max(v[i] for v in corners) for i in range(3)))
    radius = max(0.01,(hi-lo).length/2)
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.clip_end = max(1000,radius*50)
            space.clip_start = max(0.001,radius/1000)
            space.shading.color_type = 'TEXTURE'
            space.overlay.show_floor = False
            space.region_3d.view_location = (lo+hi)/2
            space.region_3d.view_distance = radius*2.8
            space.region_3d.view_rotation = Euler((1.14,0,0.6)).to_quaternion()
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/'Objeto.blend'))

def extract_part(obj,part):
    N,channels,points,uvs,faces = geometry(part)
    require(obj.get('nif_source')==meta['source'] or (meta['legacy'] and 'nif_source' not in obj and obj.name=='Camión 19930'), 'El proyecto pertenece a otro NIF o cambió el archivo original.')
    if obj.mode=='EDIT':
        obj.update_from_editmode()
    mesh = obj.data
    expected = transform(part)
    same = all(abs(obj.matrix_world[i][j]-expected[i][j])<=1e-5*max(1,abs(expected[i][j])) for i in range(4) for j in range(4))
    require(same and not obj.parent and not obj.constraints and not obj.modifiers and not mesh.shape_keys and not obj.animation_data, 'Editá solo vértices en modo Edición, sin transformaciones de objeto ni modificadores.')
    require(len(mesh.vertices)==N and len(mesh.polygons)==len(faces) and len(mesh.uv_layers)==channels,'Cambió la topología o la cantidad de capas UV.')
    attr = mesh.attributes.get('nif_id')
    require(attr and attr.domain=='POINT' and attr.data_type=='INT','Falta el atributo nif_id.')
    ids = [v.value for v in attr.data]
    require(sorted(ids)==list(range(N)), 'Hay identificadores de vértice duplicados o faltantes.')
    for face,expected in zip(mesh.polygons,faces):
        require(tuple(ids[i] for i in face.vertices)==expected, 'Cambió el orden o la orientación de las caras.')
    for i,layer in enumerate(mesh.uv_layers):
        for loop in mesh.loops:
            a,b = layer.data[loop.index].uv
            u,v = uvs[i][ids[loop.vertex_index]]
            require(abs(a-u)<1e-6 and abs(b-(1-v))<1e-6,'Las UV cambiaron. El exportador solo admite posiciones.')
    out = bytearray(12*N)
    for vertex in mesh.vertices:
        struct.pack_into('<3f',out,12*ids[vertex.index],*vertex.co)
    return out

def extract():
    objects = list(bpy.context.scene.objects)
    require(len(objects)==len(parts) and all(o.type=='MESH' for o in objects),'La cantidad de mallas cambió.')
    indexed = {}
    for obj in objects:
        key = obj.get('nif_part',0 if len(parts)==1 else -1)
        require(isinstance(key,int) and 0<=key<len(parts) and key not in indexed, 'Hay piezas duplicadas o sin identificador.')
        indexed[key] = obj
    (folder/'positions.bin').write_bytes(b''.join(extract_part(indexed[i],part) for i,part in enumerate(parts)))

if sys.argv[-1]=='create':
    create()
else:
    extract()
