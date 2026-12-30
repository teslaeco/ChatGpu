"""Compact glTF 2.0 writer. Each glyph stays one indexed, watertight primitive."""
import json
from struct import pack

import numpy as np
import trimesh

from appearance import artwork

COPYRIGHT = '+USERS art by the project author. Other outlines from DejaVu Sans Bold © 2003 Bitstream, Inc. See LICENSE-DejaVu.txt.'


def prepare(key, geometry, shape, resolution):
    vertices = np.asarray(geometry['v'], dtype='<f4').reshape(-1,3)
    indices = np.asarray(geometry['f'], dtype='<u2').reshape(-1,3)
    mesh = trimesh.Trimesh(vertices, indices, process=False)
    if not mesh.is_volume or mesh.area_faces.min() <= 0:
        raise ValueError('Invalid solid for ' + key)
    uv, albedo, light = artwork(key, shape, vertices, resolution)
    # Keep a single vertex at each edge. Tint the barrel as dark anodized metal.
    normals = mesh.vertex_normals
    side = np.abs(normals[:,2])[:,None]
    color = np.power(.36 + .64 * side, 1.25) * np.array([.87,.94,1.0])
    return dict(vertices=vertices, indices=indices, uv=uv, normals=normals, color=color,
                albedo=albedo, light=light, advance=geometry['advance'])


def encode(items, name):
    binary = bytearray()
    doc = {key: [] for key in ('nodes','meshes','accessors','bufferViews','images',
                               'textures','materials')}
    doc['asset'] = {'version':'2.0', 'generator':'+USERS / type3d','copyright':COPYRIGHT}
    doc['scene'] = 0
    doc['scenes'] = [{'name':name, 'nodes':list(range(len(items)))}]
    doc['samplers'] = [dict(wrapS=33071, wrapT=33071, minFilter=9987, magFilter=9729)]

    def append(field, data):
        doc[field].append(data)
        return len(doc[field])-1

    def view(blob, target=None):
        desc = dict(buffer=0, byteOffset=len(binary), byteLength=len(blob))
        if target:
            desc['target'] = target
        binary.extend(blob)
        binary.extend(bytes(-len(binary) % 4))
        return append('bufferViews', desc)

    def accessor(array, kind, bounds=False):
        index = kind=='SCALAR'
        array = np.asarray(array, dtype='<u2' if index else '<f4')
        desc = dict(type=kind, count=len(array), componentType=5123 if index else 5126,
                    bufferView=view(array.tobytes(),34963 if index else 34962))
        if bounds:
            desc.update(min=array.min(axis=0).tolist(),max=array.max(axis=0).tolist())
        return append('accessors', desc)

    def texture(blob):
        source = append('images', dict(mimeType='image/png', bufferView=view(blob)))
        return dict(index=append('textures', dict(source=source,sampler=0)))

    for key, glyph, x, y, scale in items:
        label = '+USERS / ' + key
        material = append('materials', dict(
            name=label,
            pbrMetallicRoughness=dict(baseColorTexture=texture(glyph['albedo']),
                                     metallicFactor=.26, roughnessFactor=.31),
            emissiveTexture=texture(glyph['light']), emissiveFactor=[.62,.62,.62]))
        attributes = dict(POSITION=accessor(glyph['vertices'],'VEC3',True),
                          NORMAL=accessor(glyph['normals'],'VEC3'),
                          COLOR_0=accessor(glyph['color'],'VEC3'),
                          TEXCOORD_0=accessor(glyph['uv'],'VEC2'))
        primitive = dict(attributes=attributes, indices=accessor(glyph['indices'].ravel(),'SCALAR'),
                         material=material, mode=4)
        mesh = append('meshes',dict(name=label,primitives=[primitive]))
        append('nodes',dict(name=label,mesh=mesh,translation=[x,y,0],scale=[scale]*3,
                            extras=dict(glyph=key,advance=glyph['advance'])))
    doc['buffers'] = [dict(byteLength=len(binary))]
    header = json.dumps(doc, ensure_ascii=False, separators=(',',':'), allow_nan=False).encode()
    header += b' ' * (-len(header) % 4)
    return (pack('<4sIII4s', b'glTF', 2, 28+len(header)+len(binary), len(header), b'JSON') + header + pack('<I4s',len(binary),b'BIN\0') + binary)
