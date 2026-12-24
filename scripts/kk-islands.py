#!/usr/bin/env python3
"""The traffic islands, drawn. The carriageways are drawn from OpenStreetMap's road polygons and the fill's carriageway
holes, and both run straight over the refuges and dividers in the junctions: 1,011 islands in GeoDanmark's register
(Københavns Kommune's WFS k101 helle, CC BY 4.0) and 145 that OpenStreetMap maps as areas (city.pack roads, kind
traffic_island) were asphalt, with their traffic lights, signs and bollards standing in the road (or dropped by the game
for standing on a carriageway polygon).

An island is drawn where the traffic does not drive over it: what lies within LANE of a lane's path (mobility.json, each
edge moved out by its lane offset) is taken off. An island that loses more than 40% that way (the game's lanes do not
follow the real ones there) is drawn as what is left beside the lane, a narrower island, if that is still 30% of it
without its parts under 0.9 m wide (34 islands, since 2026-12-22); otherwise it is left out (179: a lane runs right
over them). Off the houses and the water, and only over drawn carriageway.

A drawn piece under SMALL (4 m2) is left out (since 2026-12-24): a kerb ring round two paving slabs in the middle of a
wide junction, where the game's lanes and paint are not the real ones, reads as rubble and tips the car (Daniel's "weird
slabs in the ground": 2.2 and 2.7 m2 east of Lille Langebro). What stood on one stands in the carriageway again, and
furniture-ground.mjs flags it.

Written:
  surfaces/*.bin.pack  + the islands at 7.09 cm in a pale paving (c8c4ba: over the carriageway at 7 cm, inside the road
                       band, where the ground shader draws pale as small setts), and the road paint (9.5 cm) lying on
                       an island taken away (a rerun of kk-markings.py brings it back: run this after it)
  city.pack roads      + each drawn island (id kk-helle-<n>, kind traffic_island, material Betonikivi): main-furniture.js
                       keeps what stands on an island, kerb-rows.py lays the kerbstones round them
Rerunnable: earlier output (the 7.09 cm triangles, the kk-helle-* roads) is undone first (--undo: only that).
Run after kk-markings.py and before kerb-rows.py (the paint that lay on an island left out since comes back only with
kk-markings.py: 4.7 m2 in all on 2026-12-24, not redone).

  python3 scripts/kk-islands.py <wfs dir> copenhagen [--dry]
  python3 scripts/kk-islands.py --undo copenhagen
"""
import gzip, json, math, os, sys
import numpy as np
import shapely
from shapely.geometry import shape
from shapely.ops import polygonize
from pyproj import Transformer

args = [a for a in sys.argv[1:] if not a.startswith('--')]; DRY = '--dry' in sys.argv; UNDO = '--undo' in sys.argv
SRC, CID = (None, args[0] if args else 'copenhagen') if UNDO else (args[0], args[1] if len(args) > 1 else 'copenhagen')
ROOT = f'public/cities/{CID}/'
Y, Y_PAINT, LANE, LEAST, SHARE, TILE = .0709, .095, 1.2, 1.0, .6, 300.0
SMALL = 4.0  # m2: a drawn piece under this is left out
NARROW, WIDE, PIECE = .3, .45, 2.0  # an island mostly in a lane: drawn if this share is left in pieces of 2 m2 that are 0.9 m wide
srgb = lambda h: [((v / 255) / 12.92 if v / 255 <= .04045 else ((v / 255 + .055) / 1.055) ** 2.4) for v in bytes.fromhex(h)]
PALE = srgb('c8c4ba')

def read(path):
    raw = open(path, 'rb').read()
    return gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw
def level(a, y, tol=2e-5): return np.all(np.abs(a[:, :, 1] - y) < tol, axis=1)
def poly(p):
    r = p.get('rings')
    if not r or len(r[0]) < 3: return None
    g = shapely.make_valid(shapely.Polygon(r[0], [h for h in r[1:] if len(h) > 2]))
    return None if g.is_empty else g
def parts(g, least=0.0): return [p for p in shapely.get_parts(g) if p.geom_type == 'Polygon' and p.area >= least]

index = json.load(open(ROOT + 'surface-index.json')); tiles, changed = {}, set()
for rec in index:
    a = np.frombuffer(read(ROOT + rec['file'] + '.pack'), np.float32).reshape(-1, 6); a = a[:len(a) // 3 * 3].reshape(-1, 3, 6)
    mine = level(a, Y)
    if mine.any(): a = a[~mine]; changed.add(rec['file'])
    tiles[rec['file']] = a
city = json.loads(read(ROOT + 'city.pack')); E = city['extent']
had = sum(1 for r in city['roads'] if str(r.get('id', '')).startswith('kk-helle-'))
city['roads'] = [r for r in city['roads'] if not str(r.get('id', '')).startswith('kk-helle-')]

def write():
    by_file = {rec['file']: rec for rec in index}
    for file in sorted(changed):
        flat = tiles[file].reshape(-1, 6)
        open(ROOT + file + '.pack', 'wb').write(gzip.compress(flat.astype(np.float32).tobytes(), 9, mtime=0))
        rec = by_file.setdefault(file, {'file': file})
        rec['bbox'] = [int(v) if v == int(v) else v for v in map(float, (flat[:, 0].min(), flat[:, 2].min(), flat[:, 0].max(), flat[:, 2].max()))]
    json.dump(list(by_file.values()), open(ROOT + 'surface-index.json', 'w'), separators=(',', ':'))
    open(ROOT + 'city.pack', 'wb').write(gzip.compress(json.dumps(city, separators=(',', ':'), ensure_ascii=False).encode(), 9, mtime=0))
if UNDO:
    if changed or had: write()
    print(f'{CID}: kk-islands undone ({had} islands)' if changed or had else f'{CID}: nothing of kk-islands to undo'); sys.exit()

# the islands: the register's outlines made polygons, and OpenStreetMap's where the register has none
to_local = Transformer.from_crs('EPSG:4326', city['projection'], always_xy=True)
local = lambda g: shapely.transform(g, lambda c: np.column_stack(to_local.transform(c[:, 0], c[:, 1])) * [1, -1])
islands = []
for f in json.load(open(f'{SRC}/helle.json', encoding='utf8'))['features']:
    if not f['geometry']: continue
    for p in polygonize(shapely.get_parts(local(shape(f['geometry'])))):
        c = p.centroid
        if abs(c.x) < E and abs(c.y) < E and p.area >= LEAST: islands.append(shapely.make_valid(p))
registered = len(islands); reg_tree = shapely.STRtree(islands)
for r in city['roads']:
    if r.get('kind') != 'traffic_island': continue
    g = poly(r)
    if g is not None and g.area >= LEAST and not len(reg_tree.query(g, predicate='intersects')): islands.append(g)

paths = []
for e in json.load(open(ROOT + 'mobility.json', encoding='utf8'))['roads']['edges']:
    if len(e['points']) > 1:
        l = shapely.LineString(e['points']).offset_curve(e.get('lane', 1.6))  # routePoint (mobility.js): the lane lies this far to the left of the edge's points
        if not l.is_empty: paths.append(l)
path_tree = shapely.STRtree(paths)
solid = [g for g in (poly(p) for p in city['buildings'] + city['water']) if g is not None]; solid_tree = shapely.STRtree(solid)
# the drawn carriageway: the roads at 7 cm, kk-kerbs.py's strips at 6.8 and the fill's holes just under them, where they are asphalt
asphalt = np.concatenate([a[(a[:, 0, 1] > .0675) & (a[:, 0, 1] < .0702) & (a[:, 0, 3] < .35)][:, :, [0, 2]] for a in tiles.values()]).astype(np.float64)
asphalt = shapely.polygons(np.concatenate([asphalt, asphalt[:, :1]], axis=1)); asphalt = asphalt[shapely.area(asphalt) > 1e-4]; asphalt_tree = shapely.STRtree(asphalt)

drawn, narrowed, tally = [], [], {'whole': 0, 'trimmed': 0, 'narrowed': 0, 'mostly in a lane': 0, 'not on carriageway': 0}
for p in islands:
    g = p; li = path_tree.query(p, predicate='dwithin', distance=LANE)
    if len(li): g = g.difference(shapely.union_all(np.array([paths[i] for i in li], dtype=object)).buffer(LANE, quad_segs=3))
    si = solid_tree.query(p, predicate='intersects')
    if len(si): g = g.difference(shapely.union_all(np.array([solid[i] for i in si], dtype=object)))
    narrow = sum(q.area for q in parts(g, LEAST)) < SHARE * p.area
    if narrow:
        wide = parts(shapely.make_valid(g).buffer(-WIDE, quad_segs=2).buffer(WIDE, quad_segs=2), PIECE)
        if sum(q.area for q in wide) < NARROW * p.area: tally['mostly in a lane'] += 1; continue
        g = shapely.union_all(np.array(wide, dtype=object))
    ai = asphalt_tree.query(g, predicate='intersects')
    if not len(ai): tally['not on carriageway'] += 1; continue
    try: road = shapely.union_all(asphalt[ai])
    except shapely.errors.GEOSException: road = shapely.union_all(shapely.make_valid(asphalt[ai]), grid_size=.001)
    on = parts(shapely.make_valid(g.intersection(road.buffer(.03, quad_segs=1)).buffer(-.02, quad_segs=1).buffer(.02, quad_segs=1)), LEAST)
    if not on: tally['not on carriageway'] += 1; continue
    if narrow: tally['narrowed'] += 1; narrowed += on
    else: tally['trimmed' if len(li) and g.area < p.area - .05 else 'whole'] += 1; drawn += on
drawn += narrowed  # after the others: their ids (kk-helle-<n>) stay as they were
tally['pieces under 4 m2 left out'] = sum(p.area < SMALL for p in drawn); drawn = [p for p in drawn if p.area >= SMALL]

# triangles into their chunks, the paint lying on an island out
def triangles(p):
    out = []
    for t in shapely.get_parts(shapely.constrained_delaunay_triangles(p)):
        c = np.asarray(t.exterior.coords)[:3]
        if (c[1, 1] - c[0, 1]) * (c[2, 0] - c[0, 0]) - (c[1, 0] - c[0, 0]) * (c[2, 1] - c[0, 1]) < 0: c = c[[0, 2, 1]]  # facing up
        out.append(c)
    return np.asarray(out).reshape(-1, 3, 2)
new = {}; n_tri = 0
for p in drawn:
    t = triangles(p)
    if not len(t): continue
    c = t.mean(1)
    for key in set(zip(np.floor(c[:, 0] / TILE).astype(int).tolist(), np.floor(c[:, 1] / TILE).astype(int).tolist())):
        m = (np.floor(c[:, 0] / TILE).astype(int) == key[0]) & (np.floor(c[:, 1] / TILE).astype(int) == key[1])
        v = np.empty((int(m.sum()), 3, 6), np.float32); v[:, :, 0] = t[m][:, :, 0]; v[:, :, 1] = Y; v[:, :, 2] = t[m][:, :, 1]; v[:, :, 3:] = PALE
        new.setdefault(f'surfaces/{key[0]}_{key[1]}.bin', []).append(v); n_tri += len(v)
drawn_tree = shapely.STRtree([p.buffer(-.1) for p in drawn]) if drawn else None; n_paint = 0
for file, a in tiles.items():
    paint = np.flatnonzero(level(a, Y_PAINT, 1e-4))
    if len(paint) and drawn_tree is not None:
        c = a[paint][:, :, [0, 2]].mean(1).astype(np.float64); i, _ = drawn_tree.query(shapely.points(c), predicate='within')
        if len(i): keep = np.ones(len(a), bool); keep[paint[np.unique(i)]] = False; tiles[file] = a = a[keep]; changed.add(file); n_paint += len(np.unique(i))
    if file in new: tiles[file] = np.concatenate([a] + new[file]); changed.add(file)
for file in new:
    if file not in tiles: tiles[file] = np.concatenate(new[file]); changed.add(file)
rnd = lambda c: [[round(float(x), 2), round(float(z), 2)] for x, z in c]
for n, p in enumerate(drawn):
    rings = [rnd(p.exterior.coords)] + [rnd(h.coords) for h in p.interiors]; b = p.bounds
    city['roads'].append({'id': f'kk-helle-{n}', 'name': '', 'address': '', 'rings': rings, 'bbox': [round(v, 2) for v in b], 'kind': 'traffic_island', 'material': 'Betonikivi'})
print(f'{CID}: {registered} registered islands and {len(islands) - registered} of OpenStreetMap\'s beside them: {tally}')
print(f'drawn: {len(drawn)} pieces, {sum(p.area for p in drawn):.0f} m2, {n_tri} triangles; {n_paint} paint triangles on them taken away')
if not DRY: write(); print('written')
