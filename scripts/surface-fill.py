#!/usr/bin/env python3
"""Paving for the unmapped strips between the streets and the houses.

Where no pavement polygon is mapped (much of Nyhavn), the rendered ground stopped at the carriageway's edge and the bare
terrain, half a metre below street level (terrain-mesh.js), showed between the road and the facades: a dark trench along
the foot of the houses, with the ground under each building (its mapped outline, surfaceChunks) as a pale line beyond it.
This fills what lies within 5 m of a road (or, on a quay, within 12 m of the water and 30 m of a road) and is covered by nothing else (no surface, building or water) with pavement,
appended to the existing surface chunks at 4.5 cm: in the pavement band (the ground shader's slab texture) and under
the mapped pavement (5 cm), so it never covers a mapped surface. Rerunnable: earlier fill (y = 4.5 cm) is dropped first.

  python3 scripts/surface-fill.py copenhagen [<wfs dir>] [--dry]        (after scripts/surface-dissolve.mjs and kerb-fit.py)

With <wfs dir> (vejflade.json, Københavns Kommune's street areas), all of a street's area that nothing else covers is
paved too, facade to facade. Without it that part of the fill is dropped by a rerun.

Last, a small piece of paving left in the carriageway (mapped or filled, nothing standing on it) is drawn as carriageway and
its polygon in city.pack marked inRoad (below).
"""
import gzip, json, math, os, sys
import numpy as np
import shapely
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

_args = [a for a in sys.argv[1:] if not a.startswith('--')]
CID = _args[0] if _args else 'copenhagen'; DRY = '--dry' in sys.argv  # --dry: report only
SRC = _args[1] if len(_args) > 1 else None  # <wfs dir> with vejflade.json: the street areas (below)
ROOT = f'public/cities/{CID}/'
FILL_Y, REACH, CELL = .045, 5.0, 300.0
ROAD_Y, ROAD_NEAR, KERB_NEAR, KERB_BEYOND, KERB_SIDE = .06795, 4.5, 15.0, 12.0, 8.0  # carriageway holes (below): 6.8 cm less a mark, the road band
WALL = 3.0  # a piece of carriageway fill mostly this close to a house is its pavement (along_houses, below)
ISLAND, ISLAND_LONG, ISLAND_ROUND = 20.0, 10.0, .8  # a piece of paving in the carriageway that is carriageway (below): under 20 m2 and 10 m long, 80% of its edge on asphalt
THIN = .7  # or under this wide
HOLE = 60.0  # bare ground under this, shut in by surfaces, is paved (below)
QUAY, QUAY_REACH = 12.0, 30.0  # quays: land within QUAY of the water and QUAY_REACH of a street
srgb = lambda h: [((v / 255) / 12.92 if v / 255 <= .04045 else ((v / 255 + .055) / 1.055) ** 2.4) for v in bytes.fromhex(h)]
COLOR = np.array(srgb('dfdcd1'), np.float32)  # the mapped pavement's colour (world-formats.mjs)
ASPHALT = np.array(srgb('919d98'), np.float32)  # the carriageway's (kk-kerbs.py)
TRACK = np.array(srgb('c8b8a5'), np.float32)  # the cycle tracks' (world-formats.mjs, cycle-tidy.py)

def read(path):
    raw = open(path, 'rb').read()
    return gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw

def polygons(items):
    out = []
    for p in items:
        r = p.get('rings')
        if not r or len(r[0]) < 3: continue
        g = shapely.make_valid(Polygon(r[0], [h for h in r[1:] if len(h) > 2]))
        if not g.is_empty: out.append(g)
    return out

city = json.loads(read(ROOT + 'city.pack'))
index = json.load(open(ROOT + 'surface-index.json'))
tiles, changed = {}, set()
for rec in index:
    a = np.frombuffer(read(ROOT + rec['file'] + '.pack'), np.float32).reshape(-1, 6)
    a = a[:len(a) // 3 * 3].reshape(-1, 3, 6)
    keep = ~(np.all(np.abs(a[:, :, 1] - FILL_Y) < 1e-4, axis=1) | np.all(np.abs(a[:, :, 1] - ROAD_Y) < 2e-5, axis=1))  # earlier fill out
    if not keep.all(): changed.add(rec['file'])
    tiles[rec['file']] = a[keep]
print(CID, len(tiles), 'surface chunks,', sum(len(t) for t in tiles.values()), 'triangles')

roads = polygons(city['roads']); houses = polygons(city['buildings']); solid = houses + polygons(city['water'])
house_tree = shapely.STRtree(houses)
water = polygons(city['water']); water_tree = shapely.STRtree(water)
road_tree, solid_tree = shapely.STRtree(roads), shapely.STRtree(solid)
# The street areas, facade to facade: Københavns Kommune's vejflade (k101, CC BY 4.0), the public and private streets
# (not the paths, nor streets only laid out on paper). All of a street's area that nothing else covers is pavement, however
# far from the carriageway: 5 m did not reach across the wide pavements (Kongens Nytorv's east side, Bredgade), and once
# kerb-fit.py had cut the carriageway back to its kerb the pavement was a pale strip along the road with bare ground
# between it and the houses. Mapped lawns stay (city.pack parks: drawn as their own mesh, not in the surface chunks).
streets, lawns = [], []
if SRC:
    from shapely.geometry import shape
    from pyproj import Transformer
    to_local = Transformer.from_crs('EPSG:4326', city['projection'], always_xy=True)
if SRC and os.path.exists(f'{SRC}/vejflade.json'):
    for f in json.load(open(f'{SRC}/vejflade.json', encoding='utf8'))['features']:
        st = f['properties'].get('vejstatus') or ''
        if not f['geometry'] or 'sti' in st or st.startswith('Udlagt'): continue
        g = shapely.make_valid(shapely.transform(shape(f['geometry']), lambda c: np.column_stack(to_local.transform(c[:, 0], c[:, 1])) * [1, -1]))
        streets += [p for p in shapely.get_parts(g) if p.geom_type == 'Polygon' and p.area > 1]
    lawns = polygons([p for p in city.get('parks', []) if p.get('rings')])
    print(CID, len(streets), 'street areas (vejflade),', len(lawns), 'mapped parks kept clear')
elif SRC: print(CID, 'no vejflade.json in', SRC, ': the street areas are not filled')
street_tree = shapely.STRtree(streets) if streets else None; lawn_tree = shapely.STRtree(lawns) if lawns else None
inside = box(-city['extent'], -city['extent'], city['extent'], city['extent'])  # the street areas run on past the map's edge: nothing is built there
# Bare ground inside the carriageway is road, not pavement: where two road polygons leave a gap in a junction mouth, the
# fill laid a pale slab of paving in the middle of the asphalt (Nyhavn's first side street). With the city's kerb lines
# (vejkant.json, Kørevej) and the traffic's centrelines (mobility.json) the fill is split along the kerbs, and a piece is
# carriageway when nothing but road lies between it and its nearest centreline (no kerb on the way) and a lane runs
# within ROAD_NEAR of it, or it lies on the traffic's side of its nearest kerb (within KERB_SIDE), or a kerb follows within
# KERB_BEYOND on the far side. Only where the kerbs are mapped (one
# within KERB_NEAR): elsewhere (Frederiksberg, private roads) everything stays pavement, as before.
kerb_tree = None
if SRC and os.path.exists(f'{SRC}/vejkant.json') and os.path.exists(ROOT + 'mobility.json'):
    ks = []
    for f in json.load(open(f'{SRC}/vejkant.json', encoding='utf8'))['features']:
        if f['properties'].get('vejtype') != 'Kørevej' or not f['geometry']: continue
        g = shapely.transform(shape(f['geometry']), lambda c: np.column_stack(to_local.transform(c[:, 0], c[:, 1])) * [1, -1])
        for part in shapely.get_parts(g):
            c = np.asarray(part.coords)[:, :2]
            if len(c) > 1: ks.append(np.stack([c[:-1], c[1:]], 1))
    kerb_segs = shapely.linestrings(np.concatenate(ks)); kerb_tree = shapely.STRtree(kerb_segs)
    ca = []
    for e in json.load(open(ROOT + 'mobility.json', encoding='utf8'))['roads']['edges']:
        q = np.asarray(e['points'], float)
        if len(q) > 1: ca.append(np.stack([q[:-1], q[1:]], 1))
    centre = shapely.linestrings(np.concatenate(ca)); centre_tree = shapely.STRtree(centre)
    print(CID, len(kerb_segs), 'kerb segments,', len(centre), 'centreline segments: carriageway holes are filled as road')
def carriageway(g):
    p = g.representative_point(); k = centre_tree.nearest(p); q = shapely.shortest_line(p, centre[k]); d = q.length
    if d > 14: return False
    if not len(kerb_tree.query(p.buffer(KERB_NEAR), predicate='intersects')): return False  # no kerbs mapped here
    if d > .05 and len(kerb_tree.query(q, predicate='intersects')): return False  # a kerb between it and the traffic
    if d <= ROAD_NEAR: return True
    (x, z), (cx, cz) = q.coords[0], q.coords[1]
    kn = kerb_tree.nearest(p)  # on the traffic's side of its nearest kerb (a junction mouth, where no kerb lies beyond)
    if kerb_segs[kn].distance(p) <= KERB_SIDE:
        (ax, az), (bx, bz) = kerb_segs[kn].coords; side = lambda u, v: (bx - ax) * (v - az) - (bz - az) * (u - ax)
        if side(x, z) * side(cx, cz) > 0: return True
    beyond = shapely.LineString([(x, z), (x + (x - cx) / d * KERB_BEYOND, z + (z - cz) / d * KERB_BEYOND)])
    return bool(len(kerb_tree.query(beyond, predicate='intersects')))
# Not a strip along the house fronts, though: where a narrow street has no kerb mapped on one side, the strip between the
# carriageway and the wall passed for carriageway (a lane within 4.5 m, no kerb between) and the asphalt ran up to the
# houses (the south side of Lille Kongensgade for 130 m). A piece with most of its area within WALL of a house is the
# pavement there. Whole pieces, not cut along the houses: cutting them added 100,000 triangles of fill and paint.
def minus(a, parts):  # a less the union of parts; on a topology error (one cell at Vesterbro once the paint no longer counted as cover) on a millimetre grid
    try: return a.difference(unary_union(parts))
    except shapely.errors.GEOSException:
        cover = shapely.union_all(np.array([shapely.make_valid(g) for g in parts], dtype=object), grid_size=.001)
        return shapely.difference(shapely.make_valid(a), cover, grid_size=.001)
def safe(op, a, b):  # the same for one geometry against another (a cell by Rigshospitalet once cycle-tidy.py had redrawn the tracks)
    try: return op(a, b)
    except shapely.errors.GEOSException: return op(shapely.make_valid(a), shapely.make_valid(b), grid_size=.001)
def along_houses(g):
    hi = house_tree.query(g.buffer(WALL))
    if not len(hi): return False
    return g.intersection(unary_union([houses[i] for i in hi]).buffer(WALL, quad_segs=2)).area > .6 * g.area
# What covers the ground: every surface triangle but the paint (kk-markings.py, 9.5 cm). Paint lies on the fill too (the
# zebras over a filled junction mouth), and a rerun that counted it as cover left holes in the fill under it: 49,000
# more triangles each time, and bare ground wherever the paint was later redrawn.
PAINT_Y = .095
tri_all = np.concatenate([t[~np.all(np.abs(t[:, :, 1] - PAINT_Y) < 1e-4, axis=1)][:, :, [0, 2]] for t in tiles.values()])
tri_y = np.concatenate([t[~np.all(np.abs(t[:, :, 1] - PAINT_Y) < 1e-4, axis=1)][:, 0, 1] for t in tiles.values()])
tri_geoms = shapely.polygons(np.concatenate([tri_all, tri_all[:, :1]], axis=1))
tri_tree = shapely.STRtree(tri_geoms)

x0, z0, x1, z1 = shapely.total_bounds(roads)
added, area, street_area, road_area = {}, 0.0, 0.0, 0.0
cells, pack_changed, n_holes, hole_area = {}, False, 0, 0.0
for kx in range(math.floor(x0 / CELL), math.floor(x1 / CELL) + 1):
    for kz in range(math.floor(z0 / CELL), math.floor(z1 / CELL) + 1):
        cell = box(kx * CELL, kz * CELL, (kx + 1) * CELL, (kz + 1) * CELL)
        near = road_tree.query(cell.buffer(QUAY_REACH))
        si = street_tree.query(cell) if street_tree is not None else []
        if not len(near) and not len(si): continue
        rd = unary_union([roads[i] for i in near]) if len(near) else Polygon()
        corridor = rd.buffer(REACH, quad_segs=2).intersection(cell)
        if len(si):
            area_ = unary_union([streets[i] for i in si]).intersection(cell).intersection(inside)
            li = lawn_tree.query(area_) if lawn_tree is not None else []
            if len(li): area_ = area_.difference(unary_union([lawns[i] for i in li]))
            street_area += area_.area; corridor = corridor.union(area_)
        wi = water_tree.query(cell.buffer(QUAY))
        if len(wi):  # a quay: the land between a street and the water within QUAY of it (Nyhavn's canal head was bare terrain
            # sloping down to the water, a dark drop between the road and the canal)
            wet = unary_union([water[i] for i in wi])
            corridor = corridor.union(rd.buffer(QUAY_REACH, quad_segs=2).intersection(wet.buffer(QUAY, quad_segs=2)).intersection(cell))
        if corridor.is_empty: continue
        covered = [tri_geoms[i] for i in tri_tree.query(corridor)] + [solid[i] for i in solid_tree.query(corridor)]
        fill = minus(corridor, covered) if covered else corridor
        fill = fill.buffer(-.02, quad_segs=1).buffer(.02, quad_segs=1)  # numerical slivers along shared edges
        road_fill = Polygon()
        if kerb_tree is not None and not fill.is_empty:
            ki = kerb_tree.query(cell.buffer(1))
            pieces = safe(shapely.difference, fill, unary_union(kerb_segs[ki]).buffer(.03, cap_style='flat', quad_segs=1)) if len(ki) else fill
            roadish = [g for g in shapely.get_parts(pieces) if g.geom_type == 'Polygon' and g.area > .3 and carriageway(g) and not along_houses(g)]
            if roadish:
                road_fill = safe(shapely.intersection, unary_union(roadish).buffer(.04, join_style='mitre', mitre_limit=2), fill)  # back up to the kerb line
                fill = safe(shapely.difference, fill, road_fill)
        # Holes: bare ground under HOLE m2 beyond the corridor, shut in by surfaces and houses and with paving or road along half
        # its edge (a strip between a mapped pavement and a house front, a forecourt): the terrain showed there, a dark dip
        # in the pavement, 2,450 of them. Paved.
        beyond = safe(shapely.difference, cell, corridor)
        ti = tri_tree.query(beyond) if not beyond.is_empty else []
        if len(ti):
            try: laid_here = unary_union([tri_geoms[i] for i in ti])
            except shapely.errors.GEOSException: laid_here = shapely.union_all(np.array([shapely.make_valid(tri_geoms[i]) for i in ti], dtype=object), grid_size=.001)
            rest = safe(shapely.difference, safe(shapely.difference, beyond, laid_here), unary_union([solid[i] for i in solid_tree.query(beyond)]))
            rest = rest.buffer(-.02, quad_segs=1).buffer(.02, quad_segs=1)
            street = safe(shapely.union, unary_union([tri_geoms[i] for i in ti if tri_y[i] > .04]), corridor).buffer(.3, quad_segs=1); rim = cell.exterior  # not the lawns: a pond or a bed in a park stays
            holes = [g for g in shapely.get_parts(rest) if g.geom_type == 'Polygon' and .5 < g.area < HOLE and g.distance(rim) > .05 and shapely.intersection(g.boundary, street).length > .5 * g.boundary.length]
            if holes: fill = safe(shapely.union, fill, unary_union(holes).buffer(.03, quad_segs=1)); n_holes += len(holes); hole_area += sum(g.area for g in holes)
        cells[(kx, kz)] = [cell, fill, road_fill]

# A small piece of paving with carriageway or cycle track nearly all round it and nothing standing on it is carriageway.
# 2,800 such pieces lay in the roads, 16 of them where the city registers a traffic island (k101 helle): the rest is
# what kerb-fit.py cut off a road polygon that overran a kerb by a metre (1,950 of them), the ends of thin dividers, the
# fill's own leftovers. Pale blobs in the asphalt, each with a few kerbstones. Mapped paving among them is covered at the
# carriageway's height and its polygon in city.pack is marked inRoad, so no kerbstones are laid round it (street-life.js).
def geoms_of(mask_of):
    t = np.concatenate([a[mask_of(a)][:, :, [0, 2]] for a in tiles.values()]).astype(np.float64)
    g = shapely.polygons(np.concatenate([t, t[:, :1]], axis=1)); return g[shapely.area(g) > 1e-4]
level = lambda a, y, tol=1e-4: np.all(np.abs(a[:, :, 1] - y) < tol, axis=1)
is_track = lambda a: np.all(np.abs(a[:, 0, 3:] - TRACK) < 2e-3, axis=1) & (level(a, .05) | level(a, .052, 1.2e-4))
mapped = geoms_of(lambda a: level(a, .05) & ~is_track(a)); laid = geoms_of(lambda a: level(a, .07, 1.2e-4) | level(a, .068, 1.2e-4) | is_track(a))
above = geoms_of(lambda a: (a[:, 0, 1] > .055) & ~level(a, .07, 1.2e-4) & ~level(a, .068, 1.2e-4) & ~level(a, PAINT_Y))  # gravel, setts, the ground under the houses
mapped_tree, laid_tree, above_tree = shapely.STRtree(mapped), shapely.STRtree(laid), shapely.STRtree(above)
keys = list(cells); cell_tree = shapely.STRtree([cells[k][0] for k in keys])
fills = [(g, k) for k in keys for g in shapely.get_parts(cells[k][1]) if g.geom_type == 'Polygon' and g.area > .05]
holes = [g for k in keys for g in shapely.get_parts(cells[k][2]) if g.geom_type == 'Polygon' and g.area > .05]
fill_tree, hole_tree = shapely.STRtree([g for g, _ in fills]), shapely.STRtree(holes)
# What stands on a piece keeps it paving, except what a script put there: the roadworks' barriers and cones (kk-roadworks.py
# stands them just inside a kerb: one on a thin strip kept the whole strip pale, and the strips changed with every rebuild),
# and anything moved to the nearest paving (kk-signs.py moves a sign up to 1.5 m off the asphalt: at Søtorvet a no-left-turn
# sign went onto a 3 m2 gap between road polygons in the middle of the junction and so kept it, "that circulation sign is
# sitting on a concrete square", Daniel 2026-12-23). furniture-ground.mjs then flags what is left standing in asphalt.
stands = shapely.STRtree(shapely.points([(i['x'], i['z']) for i in json.load(open(ROOT + 'furniture.json', encoding='utf8'))['items'] if i.get('src') != 'kk-roadworks' and not i.get('moved')] + [tuple(t['p']) for t in city.get('trees', [])]))
u = lambda gs: shapely.union_all(np.asarray(gs, dtype=object)) if len(gs) else Polygon()
islands, n_thin = [], 0
for k in keys:
    cell = cells[k][0]; pad = cell.buffer(15, join_style='mitre')
    mi, fi = mapped_tree.query(pad), fill_tree.query(pad)
    li, hi = laid_tree.query(pad), hole_tree.query(pad)
    if not len(li) and not len(hi) or not len(mi) and not len(fi): continue
    asphalt = u(list(laid[li]) + [holes[i] for i in hi]).buffer(.02, quad_segs=1)
    paving = safe(shapely.difference, u(list(shapely.buffer(mapped[mi], .02, quad_segs=1)) + [fills[i][0] for i in fi]), safe(shapely.union, asphalt, u(list(above[above_tree.query(pad)]) + [solid[i] for i in solid_tree.query(pad)])))
    edge = asphalt.buffer(.25, quad_segs=1)
    for g in shapely.get_parts(paving):
        if g.geom_type != 'Polygon' or not .3 < g.area < ISLAND or not cell.contains(g.representative_point()): continue
        c = np.asarray(g.minimum_rotated_rectangle.exterior.coords)
        if max(np.hypot(*(c[1] - c[0])), np.hypot(*(c[2] - c[1]))) > ISLAND_LONG: continue  # a thin divider along a lane stays whole
        if shapely.intersection(g.boundary, edge).length < ISLAND_ROUND * g.boundary.length or len(stands.query(g.buffer(.3), predicate='intersects')): continue
        islands.append(g.buffer(.06, join_style='mitre', mitre_limit=2))
    # and paving under THIN wide with asphalt along both sides, whatever its length: a pale line in the road, with a row of
    # kerbstones lying along it (12 km of them: the rim of a road polygon cut back to a kerb, the edge of a lay-by)
    for g in shapely.get_parts(safe(shapely.difference, paving, paving.buffer(-THIN / 2, quad_segs=2).buffer(THIN / 2 + .02, quad_segs=2))):
        if g.geom_type != 'Polygon' or g.area < .3 or not cell.contains(g.representative_point()): continue
        if shapely.intersection(g.boundary, edge).length < ISLAND_ROUND * g.boundary.length or len(stands.query(g.buffer(.3), predicate='intersects')): continue
        islands.append(g.buffer(.06, join_style='mitre', mitre_limit=2)); n_thin += 1
n_marked, was_marked = 0, [p.pop('inRoad', None) for p in city['pavement']]
for g in islands:
    for i in cell_tree.query(g, predicate='intersects'):
        c = cells[keys[i]]; c[2] = safe(shapely.union, c[2], g.intersection(c[0])); c[1] = safe(shapely.difference, c[1], g)
# No kerbstones round a pavement polygon that is drawn as carriageway: one of these pieces, or what kerb-fit.py cut off a
# road polygon as pavement where the fill then finds carriageway (a lay-by behind the lane's kerb line: 9 km of
# kerbstones lay in the asphalt along those).
asphalted = [g for k in keys for g in shapely.get_parts(cells[k][2]) if g.geom_type == 'Polygon' and g.area > .05]
if asphalted:
    asphalted_tree = shapely.STRtree(asphalted)
    for p_ in city['pavement']:
        g = polygons([p_])
        if not g: continue
        ii = asphalted_tree.query(g[0], predicate='intersects')
        if len(ii) and g[0].buffer(0).intersection(u([asphalted[i] for i in ii]).buffer(.05, quad_segs=1)).area > .6 * g[0].area: p_['inRoad'] = 1; n_marked += 1
pack_changed = was_marked != [p.get('inRoad') for p in city['pavement']]

for (kx, kz), (cell, fill, road_fill) in cells.items():
        v_all = []
        for geom, y, colour in ((fill, FILL_Y, COLOR), (road_fill, ROAD_Y, ASPHALT)):
            if geom.is_empty: continue
            geom = shapely.make_valid(geom.buffer(.04, join_style='mitre', mitre_limit=2).simplify(.04)).intersection(cell)  # the kerbs' 1 m samples thinned (half the triangles); 4 cm over its neighbours, never short of them
            parts = [g for g in shapely.get_parts(geom) if g.geom_type == 'Polygon' and g.area > .05]
            tris = []
            for g in parts:
                for t in shapely.get_parts(shapely.constrained_delaunay_triangles(g)):
                    c = np.asarray(t.exterior.coords)[:3]
                    if (c[1, 1] - c[0, 1]) * (c[2, 0] - c[0, 0]) - (c[1, 0] - c[0, 0]) * (c[2, 1] - c[0, 1]) < 0: c = c[[0, 2, 1]]  # facing up
                    tris.append(c)
                if y == FILL_Y: area += g.area
                else: road_area += g.area
            if not tris: continue
            v = np.zeros((len(tris), 3, 6), np.float32)
            v[:, :, 0] = [[p[0] for p in t] for t in tris]; v[:, :, 2] = [[p[1] for p in t] for t in tris]
            v[:, :, 1] = y; v[:, :, 3:] = colour; v_all.append(v)
        if v_all: added[f'surfaces/{kx}_{kz}.bin'] = np.concatenate(v_all)

if DRY: print(f'{CID}: {area:.0f} m2 would be paved and {road_area:.0f} m2 of carriageway holes filled as road ({sum(len(v) for v in added.values())} triangles in {len(added)} chunks); {len(islands)} small pieces of paving in the carriageway would be carriageway'); sys.exit()
for file, v in added.items():
    tiles[file] = np.concatenate([tiles[file], v]) if file in tiles else v
    changed.add(file)
by_file = {rec['file']: rec for rec in index}
for file in sorted(changed):
    flat = tiles[file].reshape(-1, 6)
    if not len(flat):  # a chunk that held nothing but earlier fill
        os.remove(ROOT + file + '.pack'); by_file.pop(file, None); continue
    open(ROOT + file + '.pack', 'wb').write(gzip.compress(flat.astype(np.float32).tobytes(), 9, mtime=0))
    rec = by_file.setdefault(file, {'file': file})
    rec['bbox'] = [int(v) if v == int(v) else v for v in map(float, (flat[:, 0].min(), flat[:, 2].min(), flat[:, 0].max(), flat[:, 2].max()))]  # as surfaceBounds writes them
json.dump(list(by_file.values()), open(ROOT + 'surface-index.json', 'w'), separators=(',', ':'))
if pack_changed: open(ROOT + 'city.pack', 'wb').write(gzip.compress(json.dumps(city, separators=(',', ':'), ensure_ascii=False).encode(), 9, mtime=0))  # as kerb-fit.py writes it
print(f'{CID}: {area:.0f} m2 of unmapped street edge paved, {road_area:.0f} m2 of carriageway holes filled as road, {sum(len(v) for v in added.values())} triangles in {len(added)} chunks; '
      f'{len(islands)} small or thin pieces of paving in the carriageway made carriageway ({n_thin} of them thin, {sum(g.area for g in islands):.0f} m2), {n_marked} pavement polygons marked inRoad; {n_holes} holes in the pavement paved ({hole_area:.0f} m2)')
