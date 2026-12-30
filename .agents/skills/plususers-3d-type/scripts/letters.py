"""Jedno- lub dwuwierszowy tytuł 3D z fazowanymi literami i wspólnym materiałem."""
import argparse
from io import BytesIO
import json
from pathlib import Path
import re
import struct
import sys
import unicodedata

import numpy as np
from PIL import Image, ImageOps
from fontTools.ttLib import TTFont
import trimesh

TYPE3D = Path(__file__).resolve().parents[4] / 'eplususers' / 'type3d'
sys.dont_write_bytecode = True
sys.path.insert(0, str(TYPE3D))
import build
import glb
from appearance import png

FONTS = {'sans': 'DejaVuSans-Bold', 'serif': 'DejaVuSerif-Bold', 'mono': 'DejaVuSansMono-Bold'}
# Metallic factor, roughness, default sRGB swatch.
FINISHES = {
    'matte': (0, .82, '#2AABA0'),
    'lacquer': (.05, .19, '#EF394F'),
    'metal': (.94, .27, '#E0AB54'),
    'chocolate': (0, .32, '#793619'),
    'neon': (0, .21, '#24FADD'),
}


def title_lines(args):
    title = args.title + ('' if args.line2 is None else '\n' + args.line2)
    lines = [s.strip(' ') for s in unicodedata.normalize('NFC', title).replace('\r\n', '\n').split('\n')]
    if len(lines) > 2 or any(not s or len(s) > 48 for s in lines):
        raise ValueError('Użyj jednego lub dwóch wierszy po 1–48 znaków.')
    return lines


def texture(path):
    if not path:
        return None
    if not path.is_file() or path.stat().st_size > 16 * 1024**2:
        raise ValueError('Wybierz lokalny plik obrazu do 16 MB.')
    with Image.open(path, formats=['PNG', 'JPEG', 'WEBP']) as src:
        if src.width * src.height > 24_000_000 or getattr(src, 'is_animated', False):
            raise ValueError('Wybierz nieruchomy obraz do 24 megapikseli.')
        img = ImageOps.exif_transpose(src).convert('RGBA')
        img.thumbnail((2048, 2048), Image.Resampling.LANCZOS)
        # Flatten onto an opaque backing and omit the input file's metadata.
        rgb = Image.new('RGB', img.size, 'white')
        rgb.paste(img, mask=img.getchannel('A'))
        return png(rgb)


def glyph(font, key):
    # build.outline recognises exact logo keys and uses key[0] for font
    # variants. Keep U, S, E, R and + in the requested face outside +USERS.
    shape, advance = build.outline(font, key)
    mesh = build.solid(shape, advance)
    xyz = np.asarray(mesh['v'], dtype='<f4').reshape(-1, 3)
    faces = np.asarray(mesh['f']).reshape(-1, 3)
    solid = trimesh.Trimesh(xyz, faces, process=False)
    if len(xyz) >= 65536 or not solid.is_volume or np.any(solid.area_faces <= 0):
        raise ValueError('Błąd geometrii znaku ' + key[0])
    normals = solid.vertex_normals
    tint = .48 + .52 * np.abs(normals[:, 2])
    x0, y0, x1, y1 = shape.bounds
    uv = np.clip((xyz[:, :2] - [x0, y1]) / [x1-x0, y0-y1], 0, 1)
    return dict(vertices=xyz, indices=faces, normals=normals, color=np.repeat(tint[:, None], 3, axis=1),
                uv=uv, advance=advance)


def arrange(font, lines):
    cmap = font.getBestCmap()
    space = font['hmtx'][cmap[32]][0] / font['glyf'][cmap[ord('H')]].yMax
    models = {}
    nodes = []
    top = 0
    for row, line in enumerate(lines):
        cursor = 0
        current = []
        for token in re.findall(r'\+USERS|.', line):
            if token == ' ':
                cursor += space
                continue
            keys = ['+', 'U', 'S', 'E', 'R', 'S2'] if token == '+USERS' else [token + '.font']
            for key in keys:
                if ord(key[0]) not in cmap or key[0] not in build.CHARS:
                    raise ValueError(f'Nieobsługiwany znak U+{ord(key[0]):04X} dla wybranego kroju.')
                if key not in models:
                    models[key] = glyph(font, key)
                item = models[key]
                half = item['advance'] / 2
                current.append((key, cursor + half, item['vertices'][:, :2]))
                cursor += 2 * half
        left = min(x + xyz[:, 0].min() for _, x, xyz in current)
        right = max(x + xyz[:, 0].max() for _, x, xyz in current)
        bottom = min(xyz[:, 1].min() for _, _, xyz in current)
        baseline = float(top - max(xyz[:, 1].max() for _, _, xyz in current))
        for key, x, _ in current:
            nodes.append((key, float(x - (left+right)/2), baseline, row))
        floor = float(baseline + bottom)
        top = floor - .25
    return models, [(key, x, y - floor/2, row) for key,x,y,row in nodes]


def encode(models, placements, lines, args, image):
    # Use the repo's indexed GLB writer once per unique mesh. The title shares
    # one material and one optional PNG, even when there are repeated letters.
    white = png(Image.new('RGB', (1, 1), 'white'))
    items = [(key, dict(g, albedo=image if i == 0 and image else white, light=white), 0, 0, 1)
             for i, (key, g) in enumerate(models.items())]
    raw = glb.encode(items, '\n'.join(lines))
    end = 20 + struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:end])
    doc['asset']['copyright'] = ('DejaVu, © 2003 Bitstream, Inc. '
                                  'Original +USERS logo outlines by the project author.')
    doc['asset']['extras'] = {'font': FONTS[args.font],
                              'license': (TYPE3D/'LICENSE-DejaVu.txt').read_text(encoding='utf8')}
    metallic, roughness, swatch = FINISHES[args.material]
    color = args.color or ('#FFFFFF' if image else swatch)
    srgb = np.array(list(bytes.fromhex(color[1:]))) / 255
    linear = np.where(srgb <= .04045, srgb/12.92, ((srgb+.055)/1.055)**2.4).tolist()
    pbr = dict(baseColorFactor=linear+[1], metallicFactor=metallic, roughnessFactor=roughness)
    material = {'name': args.material + ' ' + color, 'pbrMetallicRoughness': pbr}
    if args.material == 'neon':
        material['emissiveFactor'] = linear
    if image:
        pbr['baseColorTexture'] = {'index': 0}
        if args.material == 'neon':
            material['emissiveTexture'] = {'index': 0}
        doc['images'] = doc['images'][:1]
        doc['textures'] = doc['textures'][:1]
    else:
        for name in ('images', 'textures', 'samplers'):
            del doc[name]
    doc['materials'] = [material]
    indices = {key: i for i, key in enumerate(models)}
    doc['nodes'] = []
    for i, (key, x, y, row) in enumerate(placements):
        symbol = key.removesuffix('.font')
        doc['nodes'].append(dict(name=f'{i+1:02d} · {symbol}', mesh=indices[key], translation=[x,y,0],
                                 extras={'glyph':symbol,'line':row+1}))
    doc['scenes'][0]['nodes'] = list(range(len(placements)))
    for mesh, key in zip(doc['meshes'], models):
        mesh['name'] = key
        mesh['primitives'][0]['material'] = 0

    # Drop the writer's unused per-letter texture placeholders.
    refs = doc['accessors'] + doc.get('images', [])
    views = doc['bufferViews']
    doc['bufferViews'] = []
    for ref in refs:
        doc['bufferViews'].append(views[ref['bufferView']])
        ref['bufferView'] = len(doc['bufferViews']) - 1
    header = json.dumps(doc, ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    return struct.pack('<4sIII4s', b'glTF', 2, 20+len(header)+len(raw)-end, len(header), b'JSON') + header + raw[end:]


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('title', help='Tytuł, maksymalnie 48 znaków w wierszu')
    p.add_argument('--line2', help='Drugi wiersz')
    p.add_argument('--font', choices=FONTS, default='sans')
    p.add_argument('--fonts-dir', type=Path, default=build.FONT.parent)
    p.add_argument('--material', choices=FINISHES, default='lacquer')
    p.add_argument('--color', help='Kolor sRGB, np. "#E4B721"')
    p.add_argument('--texture', type=Path, help='Własna tekstura PNG, JPG lub WebP')
    p.add_argument('--out', type=Path, required=True)
    args = p.parse_args()
    if args.color and not re.fullmatch(r'#[0-9a-fA-F]{6}', args.color):
        p.error('Podaj kolor w formacie #RRGGBB.')
    if args.out.suffix.lower() != '.glb' or args.out.exists():
        p.error('Wybierz nowy plik z rozszerzeniem .glb.')
    try:
        lines = title_lines(args)
        image = texture(args.texture)
        with TTFont(args.fonts_dir / (FONTS[args.font] + '.ttf')) as font:
            models, nodes = arrange(font, lines)
        data = encode(models, nodes, lines, args, image)
        check = trimesh.load_scene(BytesIO(data), file_type='glb', process=False)
        if len(check.graph.nodes_geometry) != len(nodes) or not all(m.is_volume for m in check.geometry.values()):
            raise ValueError('Weryfikacja zapisanego modelu nie powiodła się.')
        args.out.parent.mkdir(parents=True, exist_ok=True)
        with args.out.open('xb') as output:
            output.write(data)
        print(f'{args.out} · {len(nodes)} znaków · {len(models)} siatek · {len(data)} B')
    except (OSError, ValueError, Image.DecompressionBombError) as error:
        p.error(str(error))


if __name__ == '__main__':
    main()
