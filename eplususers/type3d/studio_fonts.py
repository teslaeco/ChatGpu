"""Build three geometry-only GLBs for the +USERS lettering studio.

Run python3 -B studio_fonts.py with requirements.txt and DejaVu 2.37 installed.
The browser supplies its own materials and projects them onto the front face.
"""
from contextlib import ExitStack
import json
from struct import pack

import numpy as np
import trimesh

import build


OUTPUT = build.HERE.parents[1] / 'blog' / 'letters' / 'fonts'
FONTS = {
    'sans': build.FONT,
    'serif': build.FONT.with_name('DejaVuSerif-Bold.ttf'),
    'mono': build.FONT.with_name('DejaVuSansMono-Bold.ttf'),
}


def outlines(family, font, fallback):
    shapes = {}
    cmap = font.getBestCmap()
    for key in build.CHARS:
        # Serif Bold lacks the black star in DejaVu 2.37.
        source = font if ord(key[0]) in cmap else fallback
        # build.outline matches the complete key for the six hand-drawn
        # outlines, or reads its first code point for regular text glyphs.
        text_key = key if family == 'sans' else key[0] + '\N{VARIATION SELECTOR-15}'
        shape, advance = build.outline(source, text_key)
        if text_key not in build.contours.PATHS:
            # Under half a pixel at a 240 px cap height. Preserve the original
            # logo contours and the three bevel segments from build.solid.
            shape = shape.simplify(.002, preserve_topology=True)
        shapes[key] = shape, advance
    if family == 'mono':
        # Include the small safety margin even for the widest symbols.
        cell = max(advance for _, advance in shapes.values())
        shapes = {key: (shape, cell) for key, (shape, _) in shapes.items()}
    return shapes


def geometry(key, shape, advance):
    data = build.solid(shape, advance)
    xyz = np.asarray(data['v'], dtype='<f4').reshape(-1, 3)
    if len(xyz) > 65535 or min(data['f']) < 0 or max(data['f']) >= len(xyz):
        raise ValueError(f'Invalid uint16 indices for {key}')
    indices = np.asarray(data['f'], dtype='<u2')
    mesh = trimesh.Trimesh(xyz, indices.reshape(-1, 3), process=False)
    if not mesh.is_volume or mesh.area_faces.min() <= 0:
        raise ValueError(f'Invalid geometry for {key}')
    normals = np.asarray(mesh.vertex_normals, dtype='<f4')
    if not np.allclose(np.linalg.norm(normals, axis=1), 1, atol=1e-5):
        raise ValueError(f'Invalid normals for {key}')
    xy = xyz[:, :2]
    uv = (xy - xy.min(axis=0)) / np.ptp(xy, axis=0)
    uv[:, 1] = 1 - uv[:, 1]
    return xyz, normals, uv, indices


def encode(family, shapes):
    binary = bytearray()
    nodes, meshes, views, accessors = [], [], [], []

    def accessor(data, kind, bounds=False):
        index = len(views)
        scalar = kind == 'SCALAR'
        views.append(dict(buffer=0, byteOffset=len(binary), byteLength=data.nbytes,
                          target=34963 if scalar else 34962))
        binary.extend(data.tobytes())
        binary.extend(bytes(-len(binary) % 4))
        item = dict(bufferView=index, count=len(data), type=kind,
                    componentType=5123 if scalar else 5126)
        if bounds:
            item.update(min=data.min(axis=0).tolist(), max=data.max(axis=0).tolist())
        accessors.append(item)
        return index

    for key, (shape, advance), x, y, _ in build.table(shapes):
        label = '+USERS / ' + key
        if family != 'sans' and key == 'S2':
            # Both public keys are available, sharing the regular S geometry.
            primitive = meshes[build.CHARS.index('S')]['primitives'][0]
        else:
            xyz, normals, uv, indices = geometry(key, shape, advance)
            attrs = dict(POSITION=accessor(xyz, 'VEC3', True),
                         NORMAL=accessor(normals, 'VEC3'),
                         TEXCOORD_0=accessor(uv, 'VEC2'))
            primitive = dict(attributes=attrs, indices=accessor(indices, 'SCALAR'), mode=4)
        nodes.append(dict(name=label, mesh=len(meshes), translation=[x, y, 0],
                          extras=dict(glyph=key, advance=advance)))
        meshes.append(dict(name=label, primitives=[primitive]))

    notice = (build.HERE / 'LICENSE-DejaVu.txt').read_text('utf-8')
    if family == 'sans':
        notice = '+USERS logo outlines by the project author.\n' + notice
    doc = dict(asset=dict(version='2.0', generator='+USERS Studio / ' + family, copyright=notice),
               scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes,
               bufferViews=views, buffers=[dict(byteLength=len(binary))], accessors=accessors)
    header = json.dumps(doc, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode()
    header += b' ' * (-len(header) % 4)
    return (pack('<4sIII4s', b'glTF', 2, 28 + len(header) + len(binary), len(header), b'JSON')
            + header + pack('<I4s', len(binary), b'BIN\0') + binary)


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with ExitStack() as stack:
        fonts = {k: stack.enter_context(build.TTFont(path)) for k, path in FONTS.items()}
        for family, font in fonts.items():
            shapes = outlines(family, font, fonts['sans'])
            payload = encode(family, shapes)
            path = OUTPUT / (family + '.glb')
            path.write_bytes(payload)
            print(path.name, len(shapes), 'glyphs,', len(payload), 'bytes')


if __name__ == '__main__':
    main()
