"""Generate the +USERS 3D letter set. See README.md for setup and reproduction."""
import argparse
import json
from pathlib import Path
import string

from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
import numpy as np
import shapely as shp
from shapely import Polygon

HERE = Path(__file__).resolve().parent
FONT = Path('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf')
POLISH = 'ĄĆĘŁŃÓŚŹŻ'
EXTRAS = '€£§©®°±×÷…—„”→♥★'
CHARS = list(string.ascii_uppercase + POLISH + string.ascii_lowercase + POLISH.lower()
             + string.digits + string.punctuation + EXTRAS) + ['S2']
HALF = 0.09


class Contours(BasePen):
    """Read decomposed quadratic contours and flatten to <0.00035 cap heights."""
    def __init__(self, glyphset):
        super().__init__(glyphset)
        self.rings = []

    def _moveTo(self, p):
        self.rings.append([p])

    def _lineTo(self, p):
        self.rings[-1].append(p)

    def _qCurveToOne(self, ctrl, end):
        a, b, c = np.array([self.rings[-1][-1], ctrl, end])
        count = max(2, int(np.ceil(np.sqrt(np.linalg.norm(a - 2*b + c) / 1.8))))
        for t in np.arange(1, count + 1) / count:
            self._lineTo(tuple((1-t)**2*a + 2*t*(1-t)*b + t**2*c))


def outline(font, key):
    gs = font.getGlyphSet()
    cmap = font.getBestCmap()
    cap = font['glyf'][cmap[ord('H')]].yMax
    name = cmap[ord(key[0])]
    pen = Contours(gs)
    gs[name].draw(pen)
    # Font contours have clockwise positive shells and anticlockwise counters.
    outer, inner = [], []
    for ring in pen.rings:
        poly = Polygon(np.asarray(ring) / cap)
        (inner if poly.exterior.is_ccw else outer).append(poly)
    result = shp.build_area(shp.union_all([p.boundary for p in outer + inner]))
    if key == '+':
        # Narrow equal arms, aligned to the centre of the capital letters.
        result = shp.union(shp.box(-0.5, -.062, .5, .062), shp.box(-.062, -.5, .062, .5))
    result = shp.set_precision(result, .000001).simplify(.00013)
    x0, _, x1, _ = result.bounds
    result = shp.transform(result, lambda a: a - [(x0+x1)/2, 0 if key == '+' else .5])
    advance = max(font['hmtx'][name][0] / cap, x1-x0 + .075)
    return shp.orient_polygons(result), round(advance, 6)


def solid(shape, advance):
    vertices, faces, indices = [], [], {}
    def vertex(x, y, z):
        p = (round(float(x), 7), round(float(y), 7), round(float(z), 7))
        if p not in indices:
            indices[p] = len(indices)
            vertices.extend(p)
        return indices[p]

    def top_bottom(region, heights):
        for tri in shp.constrained_delaunay_triangles(region).geoms:
            coords = list(tri.exterior.coords)[:3]
            if not tri.exterior.is_ccw:
                coords.reverse()
            faces.extend(vertex(x, y, heights[x,y]) for x,y in coords)
            faces.extend(vertex(x, y, -heights[x,y]) for x,y in reversed(coords))

    for part in shp.get_parts(shape):
        radius = .014
        while True:
            rings = [part]
            for angle in np.linspace(0, np.pi/2, 4)[1:]:
                inset = part.buffer(-radius * (1 - np.cos(angle)), join_style='mitre')
                if (not isinstance(inset, Polygon) or inset.is_empty or
                        len(inset.interiors) != len(part.interiors) or
                        not rings[-1].contains_properly(inset)):
                    break
                rings.append(inset)
            if len(rings) == 4:
                break
            radius *= .68
            if radius < .0001:
                raise ValueError('No safe bevel radius')
        heights = {}
        for level, current in enumerate(rings):
            depth = HALF - radius * (1 - np.sin(level*np.pi/6))
            for ring in [current.exterior, *current.interiors]:
                coords = list(ring.coords)
                for p, q in zip(coords, coords[1:]):
                    heights[p] = depth
                    if level == 0:
                        a, b = vertex(*p, -depth), vertex(*q, -depth)
                        c, d = vertex(*q, depth), vertex(*p, depth)
                        faces.extend([a,b,c, a,c,d])
            if level:
                top_bottom(rings[level-1].difference(current), heights)
        top_bottom(rings[-1], heights)

    return dict(v=vertices, f=faces, advance=advance)


def generate(font_path):
    font = TTFont(font_path)
    scene = {}
    for key in CHARS:
        try:
            scene[key] = solid(*outline(font, key))
        except Exception:
            print('Error at', repr(key))
            raise
    return scene


def logo(glyphs):
    keys = ['U','S','E','R','S2']
    widths = [float(np.ptp(glyphs[k]['vertices'][:,0])) for k in keys]
    gap = .133
    cursor = -(sum(widths)+gap*(len(keys)-1))/2
    result = [('+', glyphs['+'],0,.995,1.85)]
    for key, width in zip(keys,widths):
        result.append((key,glyphs[key],cursor+width/2,-.53,1))
        cursor += width+gap
    return result


def table(glyphs):
    upper = string.ascii_uppercase
    rows = [upper[:13],upper[13:],POLISH,upper[:13].lower(),upper[13:].lower(),
            POLISH.lower(),string.digits]
    symbols = string.punctuation + EXTRAS
    rows.extend([symbols[i:i+12] for i in range(0,len(symbols),12)])
    rows[-1] = [*rows[-1],'S2']
    return [(key,glyphs[key],(j-(len(row)-1)/2)*1.65,((len(rows)-1)/2-i)*1.88,1)
            for i,row in enumerate(rows) for j,key in enumerate(row)]


def export(scene, font_path, out):
    from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
    from glb import encode, prepare
    from appearance import FEATURES
    out.mkdir(parents=True,exist_ok=True)
    font = TTFont(font_path)
    glyphs = {}
    def info(name):
        z = ZipInfo(name)
        z.compress_type = ZIP_DEFLATED
        z.external_attr = 0o644 << 16
        return z

    with ZipFile(out/'glyphs.zip','w') as archive:
        archive.writestr(info('LICENSE-DejaVu.txt'), (HERE/'LICENSE-DejaVu.txt').read_bytes())
        index = []
        for key in scene:
            shape, _ = outline(font,key)
            glyph = prepare(key,scene[key],shape,1024 if key in FEATURES else 384)
            code = 'U+%04X' % ord(key[0]) + ('-2' if key=='S2' else '')
            name = code+'.glb'
            archive.writestr(info(name),encode([(key,glyph,0,0,1)],code))
            index.append((key,name))
            glyphs[key] = glyph
        archive.writestr(info('index.json'),json.dumps(dict(index),ensure_ascii=False,indent=2))
    (out/'plus-users.glb').write_bytes(encode(logo(glyphs),'+USERS'))
    (out/'alphabet.glb').write_bytes(encode(table(glyphs),'+USERS · 129'))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--font', type=Path, default=FONT)
    parser.add_argument('--mesh', type=Path)
    parser.add_argument('--only-mesh', action='store_true')
    parser.add_argument('--out', type=Path, default=HERE)
    args = parser.parse_args()
    scene = generate(args.font)
    if args.mesh:
        args.mesh.write_text(json.dumps(scene, separators=(',',':'), ensure_ascii=False), 'utf-8')
    if not args.only_mesh:
        export(scene, args.font, args.out)
    print(len(scene), 'characters;', sum(len(m['f'])//3 for m in scene.values()), 'triangles')


if __name__ == '__main__':
    main()
