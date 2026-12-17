#!/usr/bin/env python3
"""A sweep of the drawn ground for the things that read as broken pavement. The surface chunks are drawn from above as
the game draws them (ground_raster.py: top layer wins, 25 cm a pixel, the paint left out) and every 300 m cell is searched
for:

  blob     paving under 20 m2 with carriageway or cycle track on 80% of its edge: a pale patch in the asphalt
  speck    carriageway under 20 m2 with paving, houses or lawn on 80% of its edge: asphalt on the pavement
  stub     a piece of cycle track under 30 m2
  sliver   paving under 1 m wide with carriageway or track along 60% of its edge (1 m2 and up): a pale line in the road
  spike    carriageway under 1 m wide reaching into the paving (1 m2 and up)
  hole     ground with no surface at all, under 60 m2, shut in by surfaces and houses (90% of its edge) and facing the
           street (half of its edge paving or carriageway): the dark terrain showing in the pavement
  kerb     kerbstones with carriageway drawn 0.6 m to both sides of them: bars lying in the asphalt (metres). The stones
           as the game lays them: city.pack's kerbs (scripts/kerb-rows.py) where it has them, otherwise a pavement
           polygon's edge with a road polygon on one side (street-life.js)

Read-only. Prints the counts; with --spots=<file> also writes every find as [kind, m2 or m, x, z] for a closer look.

  python3 scripts/ground-sweep.py copenhagen [--spots=/tmp/spots.json]
"""
import json, math, os, sys
import numpy as np, cv2, shapely
from scipy import ndimage
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ground_raster as gr
from ground_raster import RES, TILE, PAD, BARE, PAVING, ROAD, TRACK, HOUSE, WATER, SETTS, GREEN

args = [a for a in sys.argv[1:] if not a.startswith('--')]; CID = args[0] if args else 'copenhagen'
SPOTS = next((a[8:] for a in sys.argv[1:] if a.startswith('--spots=')), None)
ground = gr.Ground(CID); city = ground.city; E = ground.extent
# the kerbstones' places, a sample every 1.5 m: [x, z, normal x, normal z, metres]
ks = []
def along(a, b):
    d = b - a; L = float(np.hypot(*d))
    if L < .05: return
    n = max(1, round(L / 1.5)); t = (np.arange(n) + .5) / n
    ks.append(np.column_stack([a[0] + d[0] * t, a[1] + d[1] * t, np.full(n, -d[1] / L), np.full(n, d[0] / L), np.full(n, L / n)]))
if city.get('kerbs'):
    for row in city['kerbs']:
        r = np.cumsum(np.asarray(row, float).reshape(-1, 2), axis=0) / 100  # first point, then steps, in centimetres
        for a, b in zip(r[:-1], r[1:]): along(a, b)
    kerb = np.concatenate(ks)
else:
    def poly(p): return shapely.make_valid(shapely.Polygon(p['rings'][0], [h for h in p['rings'][1:] if len(h) > 2]))
    road_polys = [poly(p) for p in city['roads'] if p.get('rings') and len(p['rings'][0]) > 2]; road_tree = shapely.STRtree(road_polys)
    for p in city['pavement']:
        if p.get('inRoad'): continue
        for ring in p.get('rings', []):
            r = np.asarray(ring, float)
            for a, b in zip(r[:-1], r[1:]):
                if .4 <= np.hypot(*(b - a)) <= 30: along(a, b)
    ks = np.concatenate(ks)
    def on_road(x, z):
        pts = shapely.points(x, z); i, j = road_tree.query(pts, predicate='within'); out = np.zeros(len(pts), bool); out[i] = True; return out
    kerb = ks[on_road(ks[:, 0] + ks[:, 2] * .38, ks[:, 1] + ks[:, 3] * .38) != on_road(ks[:, 0] - ks[:, 2] * .38, ks[:, 1] - ks[:, 3] * .38)]
kerb = kerb[(np.abs(kerb[:, 0]) < E) & (np.abs(kerb[:, 1]) < E)]

disc = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
cross = ndimage.generate_binary_structure(2, 2)
spots, tally = [], {}
def found(kind, amount, px, pz, x0, z0):
    spots.append([kind, round(float(amount), 1), round(x0 + px * RES, 1), round(z0 + pz * RES, 1)])
    t = tally.setdefault(kind, [0, 0.0]); t[0] += 1; t[1] += amount
def pieces(mask, least, most, edge_of, share, kind, core, x0, z0, cls, also=None):
    lab, n = ndimage.label(mask, cross)
    if not n: return
    size = np.bincount(lab.ravel()); cand = np.flatnonzero((size >= least) & (size <= most)); cand = cand[cand > 0]
    for i, sl in zip(cand, [ndimage.find_objects(lab, max_label=int(cand.max()))[c - 1] for c in cand] if len(cand) else []):
        grow = tuple(slice(max(0, s.start - 2), s.stop + 2) for s in sl); m = lab[grow] == i
        ring = cv2.dilate(m.astype(np.uint8), disc(1)).astype(bool) & ~m
        if not ring.any(): continue
        if share and np.isin(cls[grow][ring], edge_of).mean() < share or also and np.isin(cls[grow][ring], also[0]).mean() < also[1]: continue
        cz, cx = ndimage.center_of_mass(m); cx += grow[1].start; cz += grow[0].start
        if core[0] <= cx < core[1] and core[0] <= cz < core[1]: found(kind, size[i] * RES * RES, cx, cz, x0, z0)

for kx, kz, x0, z0, N, cls in ground.cells():
    core = (PAD / RES, (PAD + TILE) / RES)
    paving, road, track = cls == PAVING, cls == ROAD, cls == TRACK
    if not road.any(): continue
    m2 = lambda a: int(a / RES / RES)
    pieces(paving, m2(.5), m2(20), (ROAD, TRACK), .8, 'blob', core, x0, z0, cls)
    pieces(road, m2(.5), m2(20), (PAVING, HOUSE, GREEN, SETTS), .8, 'speck', core, x0, z0, cls)
    pieces(track, m2(.5), m2(30), (), 0, 'stub', core, x0, z0, cls)
    thin = lambda m: m & ~cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, disc(2)).astype(bool)
    pieces(thin(paving), m2(1), 10 ** 9, (ROAD, TRACK), .6, 'sliver', core, x0, z0, cls)
    pieces(thin(road), m2(1), 10 ** 9, (PAVING, GREEN), .6, 'spike', core, x0, z0, cls)
    pieces(cls == BARE, m2(.5), m2(60), (PAVING, ROAD, TRACK, HOUSE, SETTS), .9, 'hole', core, x0, z0, cls, also=((PAVING, ROAD, TRACK, SETTS), .5))
    k = kerb[(kerb[:, 0] >= kx * TILE) & (kerb[:, 0] < (kx + 1) * TILE) & (kerb[:, 1] >= kz * TILE) & (kerb[:, 1] < (kz + 1) * TILE)]
    if len(k):
        at = lambda s: cls[np.clip(((k[:, 1] + k[:, 3] * s - z0) / RES).astype(int), 0, N - 1), np.clip(((k[:, 0] + k[:, 2] * s - x0) / RES).astype(int), 0, N - 1)]
        for q in k[(at(.6) == ROAD) & (at(-.6) == ROAD)]: found('kerb', q[4], (q[0] - x0) / RES, (q[1] - z0) / RES, x0, z0)
unit = {'kerb': 'm'}
for kind in ('blob', 'speck', 'stub', 'sliver', 'spike', 'hole', 'kerb'):
    n, a = tally.get(kind, (0, 0.0)); print(f'{kind:7s} {n:6d}  {a:9.0f} {unit.get(kind, "m2")}')
if SPOTS: json.dump(spots, open(SPOTS, 'w'), separators=(',', ':'))
print(f'kerbstones laid: {kerb[:, 4].sum() / 1000:.0f} km')
