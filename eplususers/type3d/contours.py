"""Hand-traced +USERS outlines, in the artist's 1920 × 1080 GIMP coordinates.

The two S shapes are separate drawings. Each ring begins at an (x, y) point,
followed by lines (x, y) or cubics (cx1, cy1, cx2, cy2, x, y). The first ring
is the silhouette and any remaining rings are holes.
"""
import numpy as np
import shapely as shp


PATHS = {
    '+': [[
        (936, 2), (987, 2), (987, 174), (1158, 174), (1158, 226),
        (987, 226), (987, 389),
        (987, 403, 976, 414, 962, 414),
        (947, 414, 936, 403, 936, 389),
        (936, 226), (763, 226),
        (748, 226, 736, 214, 736, 200),
        (736, 186, 748, 174, 763, 174),
        (936, 174),
    ]],
    'U': [[
        (492, 432), (546, 432), (546, 568),
        (546, 595, 557, 605, 579, 605),
        (601, 605, 612, 595, 612, 568),
        (612, 432), (665, 432), (665, 573),
        (665, 629, 642, 649, 579, 649),
        (515, 649, 492, 629, 492, 573),
    ]],
    'S': [[
        (777, 431),
        (804, 431, 829, 435, 849, 443),
        (849, 492),
        (828, 478, 803, 469, 780, 469),
        (757, 469, 743, 477, 743, 491),
        (743, 505, 756, 509, 789, 516),
        (837, 526, 859, 542, 859, 584),
        (859, 625, 825, 651, 771, 651),
        (743, 651, 718, 644, 701, 634),
        (701, 585),
        (722, 601, 747, 612, 772, 612),
        (793, 612, 805, 605, 805, 590),
        (805, 576, 792, 572, 758, 565),
        (711, 555, 693, 537, 693, 500),
        (693, 457, 725, 431, 777, 431),
    ]],
    'E': [[
        (890, 443), (1032, 443), (1032, 482), (943, 482),
        (943, 519), (1025, 519), (1025, 558), (943, 558),
        (943, 613), (1032, 613), (1032, 651), (890, 651),
    ]],
    'R': [[
        (1063, 443), (1149, 443),
        (1203, 443, 1226, 466, 1226, 504),
        (1226, 534, 1213, 553, 1186, 564),
        (1255, 652), (1193, 652), (1135, 575), (1115, 575),
        (1115, 652), (1063, 652),
    ], [
        (1115, 481), (1115, 537), (1136, 537),
        (1161, 537, 1172, 529, 1172, 508),
        (1172, 488, 1161, 481, 1139, 481),
    ]],
    'S2': [[
        (1362, 438),
        (1386, 438, 1410, 444, 1431, 454),
        (1431, 501),
        (1414, 487, 1390, 476, 1366, 476),
        (1343, 476, 1328, 484, 1328, 500),
        (1328, 514, 1341, 519, 1373, 525),
        (1420, 534, 1442, 551, 1442, 589),
        (1442, 629, 1412, 653, 1354, 653),
        (1327, 653, 1301, 649, 1285, 642),
        (1285, 596),
        (1306, 610, 1330, 620, 1354, 620),
        (1375, 620, 1388, 613, 1388, 598),
        (1388, 583, 1377, 580, 1344, 573),
        (1295, 563, 1274, 544, 1274, 507),
        (1274, 466, 1309, 438, 1362, 438),
    ]],
}


def sample(path):
    points = [path[0]]
    t = np.linspace(0, 1, 33)[1:, None]
    for segment in path[1:]:
        if len(segment) == 2:
            points.append(segment)
        else:
            a = np.asarray(points[-1])
            b, c, d = np.reshape(segment, (3, 2))
            points.extend((1-t)**3*a + 3*(1-t)**2*t*b + 3*(1-t)*t**2*c + t**3*d)
    return points


def drawing(key):
    shell, *holes = map(sample, PATHS[key])
    return shp.Polygon(shell, holes)


def normalized(key):
    shape = drawing(key)
    left, top, right, bottom = shape.bounds
    center = [(left + right)/2, (top + bottom)/2]
    height = bottom - top
    return shp.transform(shape, lambda xy: (xy - center) / [height, -height])


def placement(key):
    """Keep the original offsets and uneven spacing in the grouped GLB."""
    left, top, right, bottom = drawing(key).bounds
    # Group bounds in the source are (492, 2) to (1442, 653).
    unit = 220  # height of the first S
    return ((left + right - 1934)/(2*unit), (655 - top - bottom)/(2*unit),
            (bottom - top)/unit)
