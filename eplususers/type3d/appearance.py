"""Procedural face plates and emissive traces for the +USERS alphabet."""
from io import BytesIO
from math import cos, sin
from random import Random

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
import shapely as shp

FEATURES = {'+': 5, 'U': 0, 'S': 1, 'E': 2, 'R': 3, 'S2': 4}
PALETTES = [
    ('#071342', '#40fff1', '#95ff65', '#d6b85f'),
    ('#102247', '#43ebd2', '#c4b5ff', '#dfcd8a'),
    ('#0a0b10', '#f7f6ef', '#bbd2df', '#899498'),
    ('#050d15', '#adf7c9', '#4ca6ca', '#52675a'),
    ('#0c0a57', '#79fa58', '#72ffff', '#86b8aa'),
    ('#070b3d', '#76fbff', '#c1d0ff', '#d5b071'),
    ('#21113b', '#bfa4ff', '#4ccbeb', '#d576ca'),
    ('#132317', '#caff64', '#70fee2', '#efa949'),
    ('#34122c', '#ff8189', '#ffe596', '#fa8361'),
]


def png(image):
    stream = BytesIO()
    image.save(stream, 'PNG', compress_level=6)
    return stream.getvalue()


def artwork(key, shape, vertices, size):
    """Return UVs and two independent embedded sRGB PNGs. No external assets."""
    seed = 9876 if key == 'S2' else ord(key)
    rng = Random(seed)
    motif = FEATURES.get(key, seed % 5)
    palette = motif if key in FEATURES else rng.randrange(len(PALETTES))
    base, led, accent, alloy = PALETTES[palette]
    x0, y0, x1, y1 = shape.bounds
    span = max(x1-x0, y1-y0) * 1.06
    center = np.array([(x0+x1)/2, (y0+y1)/2])
    uv = (vertices[:,:2]-center) / [span, -span] + .5
    face = Image.new('RGB', (size, size), base)
    light = Image.new('RGB', (size, size))
    ink, glow = ImageDraw.Draw(face), ImageDraw.Draw(light)
    def px(amount):
        return max(1, round(amount * size))

    def line(points, color, weight=.0025, lit=False):
        coords = [(round(x*size),round(y*size)) for x,y in points]
        ink.line(coords, fill=color, width=px(weight), joint='curve')
        if lit:
            glow.line(coords, fill=color, width=px(weight), joint='curve')

    def dot(x,y,r,color,lit=False):
        a,b = x*size, y*size
        radius = r*size
        bbox = (a-radius,b-radius,a+radius,b+radius)
        ink.ellipse(bbox, fill=color)
        if lit:
            glow.ellipse(bbox, fill=color)

    def trace(inset, color, thickness, lit=False):
        for p in shp.get_parts(shape.buffer(-inset)):
            for ring in (p.exterior, *p.interiors):
                points = (np.array(ring.coords)-center) / [span,-span] + .5
                line(points, color, thickness, lit)

    def circuits(left, right, stride, bright=True):
        for i, x in enumerate(np.arange(left,right,stride)):
            color = rng.choice([alloy, '#33496d', '#38688a' if bright else '#233439'])
            bend = rng.uniform(.1,.82)
            sign = rng.choice([-1,1])
            dx = sign * stride * rng.uniform(.9,2.2)
            line([(x,0),(x,bend),(x+dx,bend+abs(dx)),(x+dx,1)], color, .0028)
            for j in range(rng.randint(3,7)):
                y = rng.random()
                u = x if y < bend else x+dx
                dot(u,y,.0055,alloy)
                dot(u,y,.0035,rng.choice([led, accent]) if bright else '#438076',
                    bright and j % 2 == 0)
            if i%3 == 0 and bright:
                line([(x,.13),(x,.19)],accent,.003,True)

    if motif in (0,3):
        circuits(0 if motif==0 else .3, 1, rng.uniform(.016,.026), motif == 0)
        if motif==3:
            for i in range(47):
                y = .02 + i*.021
                for j in range(11):
                    x = .096 + .015*j
                    if rng.random() > .23:
                        line([(x,y),(x+.009,y)], '#b2c0ba' if j%3 else '#f0f2ee',.003,
                             i%7==0 and j%4==0)
    elif motif == 1:
        # Triangular, independently tinted crystal facets.
        cells = rng.randint(9,14)
        grid = [[((x+rng.uniform(-.4,.4))/cells, (y+rng.uniform(-.4,.4))/cells)
                 for x in range(-1,cells+2)] for y in range(-1,cells+2)]
        for row, below in zip(grid,grid[1:]):
            for a,b,c,d in zip(row,row[1:],below,below[1:]):
                for tri in ((a,b,c),(c,b,d)):
                    color = rng.choice([led, accent, '#757acb', '#57c293', '#6991c7', '#4b9cdd'])
                    gain = rng.uniform(.32,1.1)
                    rgb = tuple(min(255,round(int(color[i:i+2],16)*gain)) for i in [1,3,5])
                    ink.polygon([(x*size,y*size) for x,y in tri],fill=rgb)
                if rng.random()<.32:
                    line([a,b], '#dff4ff',.002, True)
                    dot(*a,.005,led,True)
    elif motif == 2:
        for x in np.arange(-.18,1.3,.047):
            line([(x,0),(x-.26,1)],'#3b414a', .014)
            for i in range(34):
                y = i / 34
                u = x -.26*y
                line([(u,y),(u-.0046,y+.0177)],led,.0056,i%5 == 1)
                line([(u+.009,y),(u+.006,y+.0115)],alloy,.002)
    elif motif == 4:
        for i in range(58):
            x = i / 57
            line([(x,0),(x,1)],'#313682',.006)
            y = rng.uniform(-.12,.04)
            while y<1:
                hue = rng.choice([accent,led,'#395bc2','#268694'])
                for j in range(rng.randrange(3,10)):
                    line([(x,y),(x,y+.009)],hue,.004,j%4==1)
                    y += .014
                dot(x,y,.004,accent,True)
                y += rng.uniform(.005,.041)
    else:
        circuits(.437,.565,.01)
        for y in [.453,.468,.482,.498,.515,.531,.546]:
            line([(0,y),(.435,y)],'#2a3fc7',.008)
            line([(.565,y),(1,y)],'#183570',.008)
        for _ in range(180):
            dot(rng.uniform(.57,.98),rng.uniform(.447,.553),rng.uniform(.001,.004),
                rng.choice([led,accent,'#3570ef']),True)
        for x in [.045,.124,.291,.94]:
            for i in range(8):
                r=.041 if i%2==0 else .019
                line([(x,.5),(x+r*cos(i*.7854),.5+r*sin(i*.7854))],accent,.003,True)
            dot(x,.5,.011,'#ffffff',True)
        dot(.046,.5,.043,'#fafcff', True)

    # Conductive rim, insulating channel, thin LED line and scattered lens flares.
    trace(.005, alloy, .009)
    trace(.013, '#0b101c', .004)
    trace(.019, alloy if motif in (2,3) else led, .0024, motif not in (2,3))
    if motif in (0,4):
        trace(.029, accent,.0025)
    bloom = light.filter(ImageFilter.GaussianBlur(px(.005)))
    face = ImageChops.screen(face,bloom)
    light = ImageChops.screen(light, bloom.point(lambda c: c*.45))
    return uv, png(face), png(light)
