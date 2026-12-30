"""Scalable interpretation of the six GIMP faces, using the traced outlines.

Run python detail.py from this folder with the type3d dependencies.
All coordinates are in the original 1920 x 1080 reference frame. Patterns,
including the binary writing, are vector paths and require no installed fonts.
"""
from collections import defaultdict
from math import cos, sin, tau
from pathlib import Path
from random import Random

from contours import PATHS

rng = Random(20230312)
rand, pick = rng.uniform, rng.choice
out = []
emit = out.append


def n(x):
    return f'{x:.2f}'.rstrip('0').rstrip('.')


def xy(x, y):
    return f'{n(x)} {n(y)}'


def rect(x, y, w, h, paint, opacity=1):
    emit(f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}" fill="{paint}" opacity="{opacity}"/>')


def circle(x, y, r, paint, opacity=1):
    emit(f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}" fill="{paint}" opacity="{opacity}"/>')


def path(d, paint, opacity=1):
    emit(f'<path d="{d}" fill="{paint}" opacity="{opacity}"/>')


def poly(points):
    return 'M' + ' '.join(xy(*p) for p in points) + 'Z'


def stroke(d, color, width=1, alpha=1, dash=None):
    dots = f' stroke-dasharray="{dash}"' if dash else ''
    emit(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{n(width)}" opacity="{alpha}"{dots}/>')


def gradient(name, stops, direction='x'):
    tag = 'radialGradient' if direction == 'r' else 'linearGradient'
    turn = ' x2="0" y2="1"' if direction == 'y' else ''
    emit(f'<{tag} id="{name}"{turn}>')
    for t, c in stops:
        emit(f'<stop offset="{t}" stop-color="{c}"/>')
    emit(f'</{tag}>')


def dots(x0, y0, w, h, count, palette, step=1):
    colors = defaultdict(list)
    for _ in range(count):
        x = x0 + rng.randrange(int(w/step))*step
        y = y0 + rng.randrange(int(h/step))*step
        colors[pick(palette)].append(f'M{xy(x,y)}h{step}v{step}h-{step}Z')
    for paint, parts in colors.items():
        path(''.join(parts), paint)


def pattern(name, width, height):
    emit(f'<pattern id="{name}" patternUnits="userSpaceOnUse" width="{width}" height="{height}">')


def use(symbol, x=0, y=0, extra=''):
    emit(f'<use xlink:href="#{symbol}" x="{x}" y="{y}" {extra}/>')


def outline(key):
    d = ''
    for start, *pieces in PATHS[key]:
        d += 'M'+xy(*start)
        for segment in pieces:
            d += ('L' if len(segment) == 2 else 'C')+' '.join(map(str,segment))
        d += 'Z'
    return d


def begin(key, paint):
    emit(f'<g id="face{key}" clip-path="url(#mask{key})">')
    emit(f'<path fill-rule="evenodd" fill="{paint}" d="{outlines[key]}"/>')


def end(key, rim, width=.9):
    stroke(outlines[key], rim, width)
    emit('</g>')


def define_patterns():
    # Very small pixels, staircases, broken buses and gaps in the original traces.
    pattern('chip', 33, 42)
    rect(0, 0, 33, 42, '#030121')
    for x in range(0, 33, 3):
        rect(x, 0, 2, 42, pick(['#111084','#031667','#100447','#1313ad']))
    for c, d in [('#050522','M0 9h26v4h7M3 0v23h8v12h19v7'),
                 ('#0373aa','M0 28h15v-5h9v7h9M0 38h4v-7h3v-8'),
                 ('#24c9de','M3 3h4v6h-4ZM15 2h4v3h-4ZM26 17h3v4h-3Z'),
                 ('#3118ea','M0 16h15v-5h4v2h13M10 0v15h-1v26')]:
        stroke(d, c, .75)
    dots(0,0,33,42,334,['#03011d','#02022b','#000','#1806c9','#281ef8','#14389a','#006690'])
    emit('</pattern>')
    pattern('rail', 7, 37)
    rect(0,0,7,37,'#020112')
    stroke('M.5 0v37M5.5 0v37', '#76fc35', 1)
    stroke('M2 0v37M4 0v37', '#2a7d16', .95, 1, '2 2 1 3')
    stroke('M3.5 2v4h-2v3h2v2h-1v4h3v5h-3v2h2v4h1v6h-2v2h-3', '#00d4ee', .85)
    dots(0,0,7,37,38,['#28eb0a','#baee00','#050548','#010100'])
    emit('</pattern>')
    pattern('tape', 34, 39)
    rect(0,0,34,39,'#2e1827')
    for x in range(0,34,2):
        rect(x,0,2,39,pick(['#eece31','#e8b40f','#d57c7b','#562bb7','#fae831','#16195b']))
    dots(0,0,34,39,702,['#000','#0d0e3f','#1710d7','#62f7fc','#f60e10','#b5dc06','#f9ed28','#6f294d'])
    stroke('M.5 0v39M8 0v39M24 0v39M33.5 0v39','#fcdb00',1,1,'3 2 3 4')
    stroke('M0 7.5h34M0 17.5h34M0 28.5h34','#20dad9',.6,1,'5 1 1 3')
    emit('</pattern>')
    pattern('bars', 57, 36)
    rect(0,0,57,36,'#000023')
    for x in range(1,57,5):
        for y in range(rng.randint(-1,5),36,7):
            if rand(0,1)>.8:
                continue
            color = pick(['#08f7ef','#00a8f9','#0110fd','#2c36ce','#00da9c','#0435ad'])
            d = pick(['h3v4h-3Z','h3v2h-3v2h3','v4h2v-2h-2','h3v4h-2','v2h3v2h-3'])
            stroke('M'+xy(x,y)+d, color, .9)
    dots(0,0,57,36,302,['#04019e','#02064d','#0b03fb','#000','#00d9cd'])
    emit('</pattern>')
    pattern('blue', 35, 31)
    rect(0,0,35,31,'#07005d')
    for y in range(31):
        stroke(f'M0 {y+.5}h35',pick(['#0c02b4','#000026','#0000af','#171499','#04016b']),1,1,'5 2 7 1 1 3')
    dots(0,0,35,31,242,['#000','#121aea','#001667','#000040','#0508a9'])
    emit('</pattern>')
    pattern('smoke', 29, 42)
    for x in range(0,29,3):
        y=rand(2,18)
        d=f'M{x} 0v{n(y)}l2 2V42'
        stroke(d,pick(['#02b538','#009444','#2a32e1','#1319c1']),.52,1,'2 1 1 1 4 1')
    dots(0,0,29,42,106,['#318a20','#0931ff','#190f8e','#299372','#07921b'],.65)
    emit('</pattern>')
    pattern('fleck', 29, 42)
    dots(0,0,29,42,402,['#15107a','#15116a','#06030b','#000','#dffb0c','#010116','#13ecff'],.78)
    emit('</pattern>')


def cross():
    begin('plus','#0d098d')
    rect(945,10,33,165,'url(#tape)',.91)
    rect(945,10,33,165,'url(#fleck)',.68)
    rect(936,226,51,170,'#333458')
    rect(940,226,43,166,'url(#tape)',.51)
    rect(940,226,43,166,'#514b61',.32)
    stroke('M937 227v164M942 227v164M982 227v164M986 227v164','#8aa2c7',1,1,'2 1')
    rect(762,184,184,32,'url(#rays)')
    for x in [804,869,925]:
        rays=defaultdict(list)
        for i in range(72):
            a=i*tau/72
            r=rand(10,63)
            rays[pick([.2,.4,.65])].append('M'+xy(x,200)+'l'+xy(cos(a)*r, sin(a)*min(16,r)))
        for op, d in rays.items():
            stroke(''.join(d),'#e2f4ff',.47,op)
        circle(x,200,3.2,'white',.8)
        circle(x,200,1.4,'white')
    circle(763,199.8,27.5,'url(#pearl)')
    rect(936,174,222,52,'#000169')
    rect(936,185,222,33,'url(#bars)')
    stroke('M986 191H1157M986 206H1157','#00c8ff',1.2,1,'5 2 1 1 2 3 2 7')
    for x in [944,949,958,974,980,993,1026,1034,1042,1070,1077]:
        rect(x,191,5,pick([27,31,34,35]),'url(#bars)')
    rect(937,174,51,52,'#000',.86)
    rect(938,174,48,29,'url(#tape)',.57)
    rect(966,206,21,20,'url(#aqua)')
    path('M945 226l4-9 -3-4 3-5 6 2 -2 6 2 4 -4 6Z','#f8fded')
    stroke('M923 199h84M936 202h65M960 172v56M963 172v56','#e8e5ba',.85,.85)
    dots(938,175,48,50,304,['#f0e3b5','#383338','#010100','#918067'],.6)
    circle(961,5,25,'#e2e2eb',.78)
    circle(1156,201,25.5,'#d3d4ec',.79)
    circle(962,389,26.5,'url(#agate)')
    emit('<g clip-path="url(#orb)">')
    for i in range(16):
        x=962+cos(i*2.4)*6.6*i**.5
        y=389+sin(i*2.4)*6.6*i**.5
        curve=[]
        for j in range(25):
            a=j*.36+i
            r=.2+j*.3
            curve.append(xy(x+r*cos(a),y+r*sin(a)))
        stroke('M'+' '.join(curve), pick(['#9172b4','#acbf28','#472256','#9e9cc7','#7799c1','#689419','#94b8ae']),2.65,.88)
    emit('</g>')
    end('plus','#382977',.35)


def upright():
    begin('U','url(#chip)')
    for x in [495, 503, 537, 613, 622, 656]:
        rect(x,434,6,216,'url(#rail)')
    for x in [500,537,620,657]:
        stroke(f'M{x} 432V650','#fff632',.9,1,'4 1 3 3')
    for x in [506,626]:
        for i in [0,1,2]:
            stroke(f'M{x+i} 437V623',pick(['#222ad9','#28faf7','#00b9fb']),.9,1,'16 1 7 2')
        for y in [439,448,484,501,549,588]:
            d=f'M{x} {y}h17v5h-7v-4h22'
            stroke(d,'#051221',2.6)
            stroke(d,'#62ccdc',.95)
    stroke('M491 434h175M491 437h175M491 598h175M491 644h175','#03040a',3)
    stroke('M492 437h173M492 598h173M492 644h173','#fbe831',1,1,'6 1 2 2')
    for x in range(518,643,8):
        rect(x,602,6,45,'url(#rail)')
    rect(492,433,175,217,'url(#fleck)',.52)
    rect(507,603,144,47,'url(#chip)',.47)
    stroke('M492 604h174M492 615h174M492 631h174M492 638h174','#0e1004',3)
    stroke('M492 604h174M492 615h174M492 631h174M492 638h174','#57d3ef',.85,1,'2 2 6 1')
    stroke(outlines['U'],'#03030c',8)
    stroke(outlines['U'],'#e8d62c',8,1,'2.6 1.8 .9 1.7')
    stroke(outlines['U'],'#070535',6)
    stroke(outlines['U'],'#f6e346',1.5)
    end('U','#082b12',.6)


def mosaic():
    begin('S','#0d112e')
    # Separate clusters of teal, peridot, lapis and charcoal crystal facets.
    gems = [(725,468,'667c4b'),(748,458,'2cbed1'),(787,445,'3e8e6f'),(810,454,'5eb83d'),
            (834,462,'444563'),(714,489,'405710'),(711,519,'0f1e2e'),(727,535,'63b24a'),
            (752,535,'68cb47'),(771,530,'39e4b6'),(788,545,'131336'),(818,544,'0a1046'),
            (835,563,'5bbc30'),(843,577,'409716'),(826,603,'2d4524'),(818,618,'38989a'),
            (780,624,'213848'),(746,622,'143521'),(716,610,'164c8d'),(742,633,'83bb63')]
    for _ in range(375):
        x,y=rand(690,860),rand(430,653)
        base=min(gems,key=lambda g:(g[0]-x)**2+(g[1]-y)**2)[2]
        c=[int(base[i:i+2],16) for i in (0,2,4)]
        gain=rand(.55,1.65)
        color='#'+''.join(f'{max(0,min(255,int(ch*gain+rand(-26,22)))):02x}' for ch in c)
        if rand(0,1)<.15:
            color=pick(['#070633','#b2bcef','#000421','#555ca2','#040b0c'])
        a,r=rand(0,tau),rand(6,18)
        points=[(x+r*cos(a+i*tau/4),y+r*sin(a+i*tau/4)) for i in range(pick([3,4,4]))]
        path(poly(points),color,round(rand(.44,.91),2))
    stroke(outlines['S'],'#080a57',9)
    stroke(outlines['S'],'#4047da',7,1,'12 7 5 16 3 8')
    stroke(outlines['S'],'#efeb19',5.4,1,'3 6 8 7 1 11')
    stroke(outlines['S'],'#d4d5e4',3.9)
    end('S','#6f6c98',1.2)


def chalk():
    begin('E','#000')
    # Ragged white chalk cuts in the vertical stem, smaller repeats in each arm.
    blocks = [(x,450,193,4.4) for x in range(901,990,12)]
    blocks += [(x,y,h,3.8) for x in range(949,1033,12) for y,h in [(451,25),(526,24),(618,25)]]
    emit('<g clip-path="url(#stem)">')
    for x,y,h,w in blocks:
        if x==949 and y==451:
            emit('</g>')
        def edge(dy, side):
            base=x - .252*dy
            return base+side*rand(.25,w), y+dy
        step=0
        while step<h:
            length=min(rng.randint(6,22), h-step)
            sides=range(step,step+length)
            shape=[edge(t,1) for t in sides]+[edge(t,-1) for t in reversed(sides)]
            path(poly(shape),'#fff')
            step+=length+rng.choice([0,0,1,2])
        breaks=[]
        for _ in range(int(h*.46)):
            t=rand(0,h)
            p=x-.25*t+rand(-3,1)
            breaks.append('M'+xy(p,y+t)+'l'+xy(rand(.6,4),rand(-1,1)))
        stroke(''.join(breaks),'#000',.92)
    stroke(outlines['E'],'#000',12)
    end('E','#000',.65)


def binary():
    for row in range(14):
        y=456+row*14
        d=''
        for j in range(5):
            x=1073+j*6
            if (j+row)%2:
                d+=f'M{x} {y+1}l3-2 -1.2 5m-1.6 0h4.4'
            else:
                d+=f'M{x+1} {y}c4-2 5 1 2 3.5 -4 2.2 -5-.5 -2-3.5Z'
        stroke(d,'#fafaf1',1.08)
        stroke(d,'#333',.4,.68,'1 4 2 6 1 3')


def routed():
    begin('R','#000')
    rect(1145,452,75,111,'url(#smoke)')
    rect(1159,563,96,88,'url(#smoke)',.81)
    emit('<g transform="rotate(-38 1192 592)">')
    rect(1181,526,38,176,'url(#smoke)',.96)
    emit('</g>')
    for i in range(16):
        x=1140+4.65*i
        y=451+rng.randrange(4)
        z=rng.choice([511,522,537,542])+rng.randrange(9)
        d=f'M{xy(x,y)}v{n(z-y)}l3 3v6h-7v-3h4v-4'
        stroke(d,pick(['#1ab73b','#072ec3','#008441','#015497']),.55,1,'8 1 2 3')
    # Hand-cut circuit branches around the counter and down the diagonal leg.
    for i in range(6):
        a=3*i
        d=f'M1067 {546+a}h53l4-3h21l10 -4h21l-6 5h-4l-4 7 7 4h9l14 17v9l7 7h5l3 6'
        stroke(d,pick(['#15641b','#11af25','#0a56c8']),.55,.92)
        d=f'M{1120+a} 556v5l12 12h14l4 4h9l17 19-3 1 6 7 9 1 23 28h14l20 20'
        stroke(d,pick(['#268417','#00a120','#102ab7']),.65,.94)
    for x in [1192,1211,1225,1242]:
        stroke(f'M{x} 652v-3l-7-8h-4l-6-7v-9l-18-22v-7l-9-10','#a9b600',.9,.82,'2 1 1 6 4 9')
    for i in range(5):
        x=1105+i*8
        d=f'M{x} 475l2-3 -1-3 4-5 -2-1 3-5 -2-3 5-4 3 3 -3 4 1 2 -5 7 1 2 -3 4 2 2 -5 1Z'
        stroke(d,'#aaa8a5',.49,.88,'2 1 1 1 5 2')
    rect(1065,448,41,200,'black')
    stroke('M1106 452V644','#bbb',.8,1,'7 3 1 2')
    stroke('M1108 452V644','#ffed58',.45)
    binary()
    stroke(outlines['R'],'#070707',2.1)
    end('R','#d6c744',1.35)


def matrix():
    begin('S2','url(#blue)')
    # Densely etched upper and lower terminals, broken by a diagonal navy channel.
    for top in [True,False]:
        for x in range(1275,1445,7):
            if top:
                y=442
                end_y=496+(x-1275)*.19+rand(-4,4)
            else:
                y=577+(x-1275)*.22+rand(-4,7)
                end_y=649
            rect(x,y,6.8,end_y-y,'url(#rail)',pick([.68,.97,.85]))
            stroke(f'M{x+.5} {n(y)}V{n(end_y)}',pick(['#e4ec37','#09bdff','#13def0','#002379']),1.13)
            if rng.random()<.52:
                rect(x+1,y+rand(0,4),5,rand(6,26),'url(#bars)')
    for x in range(1274,1444,4):
        y=516+(x-1275)*.24+rand(-1,1)
        height=29 + (max(0,x-1401)*.81)
        rect(x,y,3.5,height,'#02011e')
        stroke('M'+xy(x+1,y)+'v'+n(height), pick(['#32ce0c','#70ff0a','#a8eb03','#19aa10']),1.35,1,'5 1 3 1 8 1')
        stroke('M'+xy(x+2,y)+'v'+n(height-2),'#88ec17',.7,1,'1 1 1 3 5 2')
    rect(1275,443,164,47,'url(#fleck)',.82)
    rect(1285,602,148,50,'url(#fleck)',.85)
    rect(1276,516,165,91,'url(#valley)',.94)
    for y in [450,459,466,482,486,618,636,644]:
        stroke(f'M1272 {y}h175','#081362',2.2,1,'13 1 7 2 19 1')
        stroke(f'M1272 {y}h175','#0cd1d3',.85,1,'4 3 8 4 2 1')
    stroke(outlines['S2'],'#080363',7.4)
    stroke(outlines['S2'],'#e8e111',5,1,'4 2 2 1 8 5 1 7')
    stroke(outlines['S2'],'#0000b1',3.6)
    end('S2','#05014a',1)


def form():
    for x,y in [(38,738),(527,736),(1011,738),(1493,741)]:
        for z in [y,y+59]:
            stroke(f'M{x} {z}h379v44h-379Z','black',2)
    for x,y,count in [(191,862,1),(692,863,2),(1160,863,3),(1649,865,4)]:
        for i,(a,b) in enumerate([(511,449),(740,529),(899,476),(1320,442)][:count]):
            x0,y0=x+i%2*43,y+i//2*42
            emit(f'<svg x="{x0}" y="{y0}" width="35" height="35" viewBox="{a} {b} 35 35" overflow="hidden">')
            use('face'+['U','S','E','S2'][i])
            emit('</svg>')
    use('faceplus',extra='transform="translate(44 1037) rotate(90) scale(.19) translate(-947 -208)"')


outlines = {('plus' if k=='+' else k):outline(k) for k in PATHS}
emit('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1920" height="1080" viewBox="0 0 1920 1080">')
emit('<title>+USERS · rekonstrukcja wektorowa na podstawie rysunku autora</title>')
emit('<defs>')
for key,d in outlines.items():
    emit(f'<clipPath id="mask{key}"><path clip-rule="evenodd" d="{d}"/></clipPath>')
emit('<clipPath id="orb"><circle cx="962" cy="389" r="26.5"/></clipPath>')
emit('<clipPath id="stem"><rect x="897" y="450" width="40" height="193"/></clipPath>')
emit('<linearGradient id="valley"><stop offset=".26" stop-color="#05057a" stop-opacity="0"/><stop offset=".48" stop-color="#08056f"/><stop offset=".71" stop-color="#020161" stop-opacity="0"/></linearGradient>')
gradient('rays',[(0,'#251cf6'),(.24,'#6063ff'),(.39,'#160ec1'),(.6,'#5452fa'),(.95,'#271ae6')])
gradient('pearl',[(0,'#fff'),(.54,'#fff'),(.73,'#f7f8f3'),(.93,'#b9b6be'),(1,'#e5ebcd')],'r')
gradient('agate',[(0,'#391950'),(.3,'#643485'),(.62,'#6d6c9b'),(.85,'#6fb7bd'),(1,'#aec642')],'y')
gradient('aqua',[(0,'#068772'),(.72,'#02cad3'),(1,'#06678f')])
define_patterns()
emit('</defs>')
rect(0,0,1920,1080,'white')
cross()
upright()
mosaic()
chalk()
routed()
matrix()
form()
emit('</svg>')
Path(__file__).resolve().parents[1].joinpath('public/plususers-detail.svg').write_text('\n'.join(out)+'\n',encoding='utf8')
