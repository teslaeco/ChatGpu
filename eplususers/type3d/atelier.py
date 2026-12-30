"""Build the eight +USERS Atelier GLBs and self-contained ZIP.

Use the fonts-dejavu-core package plus this directory's requirements.txt.
Run python atelier.py and python -m unittest test_atelier from here.
"""
import argparse
from io import BytesIO
import json
from pathlib import Path
import struct
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from fontTools.ttLib import TTFont
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
import shapely as shp
import trimesh

import build
import glb

OUT = build.HERE.parents[1] / 'blog' / 'letters' / 'models'
SIZE = 512
# File stem, Unicode character, DejaVu family, finish, metalness and roughness.
COLLECTION = (
    ('A', 'A', 'Serif', 'Malachit i złoto', .28, .23),
    ('C', 'Ć', 'Sans', 'Marmur Carrara', .10, .26),
    ('L', 'Ł', 'Serif', 'Czekolada ze złotem', .18, .31),
    ('M', 'M', 'Serif', 'Witraż', .11, .19),
    ('O', 'O', 'Sans', 'Opal', .26, .21),
    ('R', 'R', 'Serif', 'Kuta miedź', .68, .32),
    ('W', 'W', 'Sans', 'Kobaltowa porcelana', .12, .20),
    ('Z', 'Ż', 'SansMono', 'Zorza polarna', .22, .27),
)


def clamp(x):
    return np.clip(x, 0, 1)


def smooth(t):
    t = clamp(t)
    return t*t*(3-2*t)


def tint(base, colour, amount):
    return base + (colour-base)*clamp(amount)[..., None]


def palette(field, *hexes):
    colours = np.array([list(bytes.fromhex(c)) for c in hexes], dtype=np.float32)
    i = clamp(field)*(len(colours)-1)
    ix = np.minimum(i.astype(int), len(colours)-2)
    return tint(colours[ix], colours[ix+1], i-ix)


def band(x, width):
    return np.exp(-(x/width)**2)


def pack_png(pixels):
    # Indexed images keep the individual GLBs small. glTF accepts PNG palette colour.
    image = Image.fromarray(np.clip(pixels, 0, 255).astype('uint8'))
    out = BytesIO()
    image.quantize(256, method=Image.Quantize.MEDIANCUT,
                   dither=Image.Dither.NONE).save(out, 'PNG', compress_level=7)
    return out.getvalue()


def plates(letter, shape):
    rng = np.random.default_rng(ord(letter)*125)
    top = (np.arange(SIZE, dtype=np.float32)+.5)/SIZE
    u, v = np.meshgrid(top, top)
    x0, y0, x1, y1 = shape.bounds
    x, y = u*(x1-x0), v*(y1-y0)
    inside = shp.contains_xy(shape, x0+x, y1-y)
    # Include the exterior along the cap line and baseline, too.
    dist = distance_transform_edt(np.pad(inside,1),
                                  sampling=((y1-y0)/SIZE,(x1-x0)/SIZE))[1:-1,1:-1]
    dist = gaussian_filter(dist, .68)

    def noise(scale, a=x, b=y):
        grid = rng.standard_normal((96,96), dtype=np.float32)
        return map_coordinates(grid, (b*scale, a*scale), order=1, mode='grid-wrap')

    def facets(density):
        sites = rng.uniform(-.15, 1.6, (density,2))
        pts = np.stack([x,y], axis=-1)
        ds, ix = cKDTree(sites).query(pts, k=2)
        return ds[...,1]-ds[...,0], ix[...,0], pts-sites[ix[...,0]]

    grain = rng.standard_normal(u.shape, dtype=np.float32)
    cloud = .55*noise(4)+.29*noise(11)+.13*noise(30)+.06*noise(71)+.025*noise(143)
    shine = np.sin(13*x+16*y+cloud)+.51*np.cos(7*x-4*y)+.16*grain
    gold = palette(.51+.29*shine, '724111', 'c67924', 'f2bd5b', 'fff6c5')
    rim = band(dist-.012,.0046)
    light = .18*gold*rim[...,None]

    if letter == 'A':
        # Concentric growth rings curl around knots of copper carbonate.
        q = np.hypot(x-.21+.085*cloud, y-.67+.053*noise(3))
        w = .7*q+.19*np.sin(5*x-3*y)+.052*cloud
        rings = np.sin(w*106)*.24+np.sin(w*235)*.17+np.sin(w*31)*.18
        face = palette(.45+rings+.035*grain, '011812','003e35','00755a','36b084','bef4c7')
        vein = band(np.sin(w*24+1.2), .075)*(.74+.32*noise(44))
        face = tint(face, gold, vein)
        light += gold*(.28*clamp(vein))[...,None]
    elif letter == 'Ć':
        # Fine branching silver fractures in cool white calcite with rose-gold inlay.
        ridge = np.sin(x*6.4+y*12+2.4*cloud)
        hairs = band(ridge,.044)+.64*band(ridge,.14)+.6*band(np.sin(x*24-y*17+cloud*5),.038)
        face = palette(.74+.2*cloud+.02*grain-.45*hairs,
                       '455069','9aabbc','e7e9ec','fffaf0')
        gold = palette(.5+.23*shine,'974632','dd956c','ffe3ba')
        face = tint(face, gold, band(ridge-.04,.026)*clamp(.58+noise(17)))
        rim += .88*band(dist-.024,.00185)
    elif letter == 'Ł':
        # Molded praline pieces, each with an individual highlight and gold dust.
        a, b = (x+.013)*7.4, (y+.034)*7.4
        dx, dy = a % 1-.5, b % 1-.5
        edge = .49-(dx**8+dy**8)**.125
        relief = np.where(abs(dx)>abs(dy), -dx, -dy)
        value = .34+.12*cloud+.09*noise(8)+.022*grain+.34*band(edge-.12,.075)*relief*2
        face = palette(value-.43*band(edge,.045), '1b0809','4e1a13','813820','c06942','f1ae75')
        foil = band(edge-.205,.012)*.44+smooth((grain-1.42)*2)*clamp(1.35*noise(16))
        face = tint(face, gold, foil)
        light += gold*(.26*clamp(foil))[...,None]
    elif letter == 'M':
        # Jewel mosaics with dark lead borders and thin brass seams.
        edge, site, offset = facets(385)
        jewels = np.array([[9,153,174],[20,93,209],[65,35,176],[178,39,118],
                           [227,68,47],[255,176,24],[7,165,117],[31,51,156]])
        faces = jewels[rng.integers(0,len(jewels),385)[site]]
        glass = clamp(.5+offset[...,0]*3.5-offset[...,1]*4+.13*noise(36)+.18*cloud)
        face = faces*(.54+glass[...,None]*.79)
        face = tint(face, np.array([255,244,202]), glass**6*.6)
        face = tint(face, np.array([17,12,32]), smooth((.009-edge)*460))
        face = tint(face, gold, .88*band(edge,.0027))
        light += face*clamp(.27+.24*glass)[...,None]
    elif letter == 'O':
        # Iridescent opal with small angular flashes visible inside its milky body.
        edge, site, offset = facets(1940)
        shimmer = rng.random(1940)[site]
        warp = noise(6,x+.24*cloud,y+.16*cloud)
        hue = .48+.19*cloud+.13*warp+.35*(shimmer-.5)+.13*np.sin(15*x+8*y)
        face = palette(hue,'4d3387','9786ee','f5b2d9','d9faff','65eccc','17a5cd','684cb3')
        face = tint(face, np.array([255,244,171]), .65*shimmer**6+.5*band(edge,.001))
        stars = clamp((grain-2.2)*1.6)
        face = tint(face, np.full(3,255.), stars)
        light += face*(.12+.28*shimmer**4+.68*stars)[...,None]
        gold = palette(.57+.23*shine,'69728e','dbecff','fff7e5')
    elif letter == 'R':
        # Hammered dimples catch light along a single oblique axis.
        edge, site, offset = facets(3300)
        strike = (offset[...,0]*.82+offset[...,1]) * 17
        value = .5+strike+.163*cloud+.035*grain+.1*rng.standard_normal(3300)[site]
        face = palette(value, '341108','782910','bd5525','ec9d5d','ffdeb1')
        patina = smooth((cloud+.15*grain-.42)*3)*(.7+.3*noise(67))
        face = tint(face, palette(.61+.2*grain,'043833','117164','68be9c'),patina)
        light += face*.09*clamp(value)[...,None]**4
    elif letter == 'W':
        # Alternating cobalt flowers and cutwork on glazed porcelain.
        fx, fy = x*6.65, y*6.65
        px, py = fx % 1-.5, fy % 1-.5
        r, a = np.hypot(px,py), np.arctan2(py,px)
        petal = .30+.113*np.cos(8*a)
        blue = palette(.42+.20*cloud+.08*noise(55),'041039','133981','255dbb','387eda')
        cobalt = band(r-petal,.020)+.8*band(r-petal*.68,.024)+band(r-.114,.027)
        cobalt += .73*band(np.cos(a*4),.26)*smooth((petal-r)*20)
        cobalt += smooth((r-.52)*12)*(.64+.37*np.cos(8*a))
        face = tint(palette(.65+.08*cloud,'bacce0','fffcee','f5faff'),blue,cobalt)
        face = tint(face,gold,smooth((.077-r)*67)+band(r-.49,.01))
        rim = band(dist-.018,.006)+band(dist-.005,.003)
        face = tint(face,blue,band(dist-.010,.006))
    elif letter == 'Ż':
        # Auroral curtains over a deep night sky, with pinprick stars.
        face = palette(.4+.18*cloud+.13*grain,'0b0725','100f3c','1e386b','462582')
        rays = .57+.1*noise(44,x,y*.04)+.12*noise(153,x,y*.02)
        for shift in (.022,.38,.80,1.18):
            h = y-shift+.078*np.sin(x*11+shift*18)+.047*noise(4,x,y*.18)
            curtain = band(np.minimum(0,h),.113)*band(np.maximum(0,h),.011)
            aurora = palette(.47+x*.6+h*3,'8b46db','2965c1','12dcd1','7fffcb','ecffe6')
            face = tint(face,aurora,curtain*(rays+.36*band(h,.024)))
        stars = np.where(grain>2.71,1.,0.)
        face = tint(face,np.full(3,255.),stars)
        light += face*(.36+.64*stars)[...,None]
        gold = palette(.51+.32*shine,'1758ca','4de9ed','f9feff')
    else:
        raise ValueError(letter)

    face = tint(face,gold,rim)
    # Hide unused pixels inside counters, with bleed to protect mip-map boundaries.
    mask = distance_transform_edt(~inside, sampling=((y1-y0)/SIZE, (x1-x0)/SIZE)) > .026
    face[mask] = [24,22,26]
    light[mask] = 0
    return pack_png(face), pack_png(light)


def model(key, fontname, title, metallic, roughness, font_dir):
    with TTFont(font_dir/f'DejaVu{fontname}-Bold.ttf') as font:
        # Use a named variant to select the font path even for R, a logo character.
        shape, advance = build.outline(font,key+'-atelier')
        geometry = build.solid(shape, advance)
        family = font['name'].getDebugName(4)
    vertices = np.array(geometry['v'],dtype='<f4').reshape(-1,3)
    faces = np.array(geometry['f'],dtype='<u2').reshape(-1,3)
    mesh = trimesh.Trimesh(vertices,faces,process=False)
    if not mesh.is_volume or mesh.area_faces.min()<=0:
        raise ValueError('Invalid geometry for '+key)
    normals = mesh.vertex_normals
    x0,y0,x1,y1 = shape.bounds
    uv = np.clip((vertices[:,:2]-[x0,y1])/[x1-x0,y0-y1],0,1)
    side = np.abs(normals[:,2:3])
    tint_side = [.55,.31,.16] if key in 'AŁMR' else [.38,.51,.76]
    color = side + (1-side)*tint_side
    face, emit = plates(key,shape)
    glyph = dict(vertices=vertices,indices=faces,normals=normals,color=color,uv=uv,
                 albedo=face,light=emit,advance=advance)
    blob = glb.encode([(key,glyph,0,0,1)],'Atelier · '+key)
    # Reuse glb.encode's binary layout. Override only the per-edition JSON attributes.
    n, = struct.unpack_from('<I',blob,12)
    doc = json.loads(blob[20:20+n])
    payload = blob[20+n:]
    doc['asset']['copyright'] = f'{family} © 2003 Bitstream, Inc. See LICENSE-DejaVu.txt.'
    doc['nodes'][0]['extras'].update(material=title,font=family,collection='Atelier')
    material = doc['materials'][0]
    material['name'] = title
    material['pbrMetallicRoughness'].update(metallicFactor=metallic,roughnessFactor=roughness)
    header = json.dumps(doc,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()
    header += b' '*(-len(header)%4)
    data = struct.pack('<4sIII4s', b'glTF',2,20+len(header)+len(payload),len(header),b'JSON')+header+payload
    return data, family


def generate(out, font_dir):
    out.mkdir(exist_ok=True,parents=True)
    index = {}
    with ZipFile(out/'atelier.zip','w') as archive:
        def add(name, contents):
            info = ZipInfo(name)
            info.compress_type = ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            archive.writestr(info,contents)

        add('LICENSE-DejaVu.txt',(build.HERE/'LICENSE-DejaVu.txt').read_bytes())
        for stem, key, font, title, metallic, roughness in COLLECTION:
            data, family = model(key,font,title,metallic,roughness,font_dir)
            filename = stem+'.glb'
            (out/filename).write_bytes(data)
            add(filename,data)
            index[key] = dict(file=filename,material=title,font=family)
            print(key, title, family, len(data), flush=True)
        add('index.json',json.dumps(index,ensure_ascii=False,indent=2)+'\n')


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,default=OUT)
    parser.add_argument('--font-dir',type=Path,default=build.FONT.parent)
    args = parser.parse_args()
    generate(args.out,args.font_dir)
