#!/usr/bin/env python3
"""A sweep of the drawn ground for the things that read as broken pavement. The surface chunks are drawn from above as
the game draws them (top layer wins, 25 cm a pixel, the paint left out) and every 300 m cell is searched for:

  blob     paving under 20 m2 with carriageway or cycle track on 80% of its edge: a pale patch in the asphalt
  speck    carriageway under 20 m2 with paving, houses or lawn on 80% of its edge: asphalt on the pavement
  stub     a piece of cycle track under 30 m2
  sliver   paving under 1 m wide with carriageway or track along 60% of its edge (1 m2 and up): a pale line in the road
  spike    carriageway under 1 m wide reaching into the paving (1 m2 and up)
  hole     ground with no surface at all, under 60 m2, shut in by surfaces and houses (90% of its edge) and facing the
           street (half of its edge paving or carriageway): the dark terrain showing in the pavement
  kerb     kerbstones (as street-life.js lays them: a pavement polygon's edge with a road polygon on one side, not at a
           place in city.pack's kerbSkip) with carriageway drawn on both sides of them: bars lying in the asphalt (metres)

Read-only. Prints the counts; with --spots=<file> also writes every find as [kind, m2 or m, x, z] for a closer look.

With --mark-kerbs it writes one thing: city.pack's kerbSkip, the kerbstone places that lie inside one surface (carriageway
0.6 m to both sides, or cycle track to both), in decimetres [x, z, x, z, ...]. street-life.js lays no stone within 0.4 m of
one. The kerbstones follow the pavement polygons of city.pack, the ground the city's own surface data: where the two
disagree (a cycle track redrawn by cycle-tidy.py, a strip the fill made carriageway) a row of stones lay in the asphalt, up
to metres from any pavement. Run it last, after everything that changes the surface chunks.

  python3 scripts/ground-sweep.py copenhagen [--spots=/tmp/spots.json] [--mark-kerbs]
"""
import gzip, json, math, sys
import numpy as np, cv2, shapely
from scipy import ndimage

args = [a for a in sys.argv[1:] if not a.startswith('--')]; CID = args[0] if args else 'copenhagen'
SPOTS = next((a[8:] for a in sys.argv[1:] if a.startswith('--spots=')), None)
MARK = '--mark-kerbs' in sys.argv
ROOT = f'public/cities/{CID}/'; RES, TILE, PAD = .25, 300.0, 20.0
BARE, PAVING, ROAD, TRACK, HOUSE, WATER, SETTS, GREEN = range(8)
srgb = lambda h: [((v / 255) / 12.92 if v / 255 <= .04045 else ((v / 255 + .055) / 1.055) ** 2.4) for v in bytes.fromhex(h)]
TRACK_RGB = np.array(srgb('c8b8a5'), np.float32)

def read(path):
    raw = open(path, 'rb').read()
    return gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw
city = json.loads(read(ROOT + 'city.pack')); E = city['extent']
tiles = {}
for rec in json.load(open(ROOT + 'surface-index.json')):
    a = np.frombuffer(read(ROOT + rec['file'] + '.pack'), np.float32).reshape(-1, 6); a = a[:len(a) // 3 * 3].reshape(-1, 3, 6)
    y = a[:, 0, 1]; a = a[np.abs(y - .095) > 1e-4]; y = a[:, 0, 1]  # not the paint
    cls = np.full(len(a), PAVING, np.uint8)
    cls[y < .04] = GREEN
    cls[(y > .065) & (y < .0715) & (a[:, 0, 3] < .35)] = ROAD  # the ground shader's asphalt; pale in that band is an island
    cls[(y > .0715) & (y < .075)] = SETTS
    cls[y > .08] = HOUSE  # the ground under a house
    cls[np.all(np.abs(a[:, 0, 3:] - TRACK_RGB) < 2e-3, axis=1) & (y > .049) & (y < .0525)] = TRACK
    tiles[rec['file']] = (a[:, :, [0, 2]].astype(np.float64), y, cls)
def rings(items, skip=()):
    out = []
    for p in items:
        r = p.get('rings')
        if r and len(r[0]) > 2 and p.get('kind') not in skip: out.append(np.asarray(r[0], float))
    return out
houses, water = rings(city['buildings'], ('roof', 'bridge', 'carport', 'construction')), rings(city['water'])
def boxes(rs): return shapely.STRtree([shapely.box(*r.min(0), *r.max(0)) for r in rs])
house_tree, water_tree = boxes(houses), boxes(water)
# the kerbstones' places: each pavement edge, sampled as street-life.js samples it, with a road polygon on exactly one side
def poly(p): return shapely.make_valid(shapely.Polygon(p['rings'][0], [h for h in p['rings'][1:] if len(h) > 2]))
road_polys = [poly(p) for p in city['roads'] if p.get('rings') and len(p['rings'][0]) > 2]; road_tree = shapely.STRtree(road_polys)
ks = []
for p in city['pavement']:
    if p.get('inRoad'): continue
    for ring in p.get('rings', []):
        r = np.asarray(ring, float); a, b = r[:-1], r[1:]; d = b - a; L = np.hypot(*d.T); ok = (L >= .4) & (L <= 30)
        for a_, d_, L_ in zip(a[ok], d[ok], L[ok]):
            n = max(1, round(L_ / 1.5)); t = (np.arange(n) + .5) / n
            ks.append(np.column_stack([a_[0] + d_[0] * t, a_[1] + d_[1] * t, np.full(n, -d_[1] / L_), np.full(n, d_[0] / L_), np.full(n, L_ / n)]))
ks = np.concatenate(ks); ks = ks[(np.abs(ks[:, 0]) < E) & (np.abs(ks[:, 1]) < E)]
def on_road(x, z):
    pts = shapely.points(x, z); i, j = road_tree.query(pts, predicate='within'); out = np.zeros(len(pts), bool); out[i] = True; return out
kerb = ks[on_road(ks[:, 0] + ks[:, 2] * .38, ks[:, 1] + ks[:, 3] * .38) != on_road(ks[:, 0] - ks[:, 2] * .38, ks[:, 1] - ks[:, 3] * .38)]

disc = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
cross = ndimage.generate_binary_structure(2, 2)
spots, tally, skip, deep_m = [], {}, [], {}
dm = lambda v: int(math.floor(round(v, 1) * 10 + .5))  # decimetres, as kerbSkip holds them
marked = set(zip(city.get('kerbSkip', [])[::2], city.get('kerbSkip', [])[1::2]))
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

n_side = math.ceil(E / TILE)
for kx in range(-n_side, n_side):
    for kz in range(-n_side, n_side):
        x0, z0 = kx * TILE - PAD, kz * TILE - PAD; N = int((TILE + 2 * PAD) / RES); core = (PAD / RES, (PAD + TILE) / RES)
        near = [tiles[f] for f in (f'surfaces/{kx + i}_{kz + j}.bin' for i in (-1, 0, 1) for j in (-1, 0, 1)) if f in tiles]
        if not near: continue
        cls = np.zeros((N, N), np.uint8)
        frame = shapely.box(x0, z0, x0 + N * RES, z0 + N * RES)
        px = lambda r: np.round((r - (x0, z0)) / RES * 16).astype(np.int32)  # cv2: sub-pixel corners, shift 4
        wi = water_tree.query(frame)
        for i in wi:  # clipped to the frame: cv2 loses a polygon that runs kilometres past the picture (the harbour)
            for g in shapely.get_parts(shapely.make_valid(shapely.Polygon(water[i])).intersection(frame)):
                if g.geom_type == 'Polygon' and g.area > .1: cv2.fillPoly(cls, [px(np.asarray(g.exterior.coords))], WATER, shift=4)
        t = np.concatenate([n[0] for n in near]); y = np.concatenate([n[1] for n in near]); c = np.concatenate([n[2] for n in near])
        inb = (t[:, :, 0].max(1) > x0) & (t[:, :, 0].min(1) < x0 + N * RES) & (t[:, :, 1].max(1) > z0) & (t[:, :, 1].min(1) < z0 + N * RES)
        t, y, c = t[inb], y[inb], c[inb]
        if not len(t): continue
        for level in np.unique(np.round(y, 5)):  # lowest first: the top layer is what shows
            at = np.round(y, 5) == level
            for k in np.unique(c[at]): cv2.fillPoly(cls, list(px(t[at & (c == k)])), int(k), shift=4)
        hi = house_tree.query(frame)
        if len(hi): cv2.fillPoly(cls, [px(houses[i]) for i in hi], HOUSE, shift=4)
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
            c = at(.6); deep = (at(-.6) == c) & np.isin(c, (ROAD, TRACK))  # not paving: its class holds many surfaces (slabs, pale plazas, gravel) with real kerbs between them
            for q in k[deep & (c == ROAD)]:
                if (dm(q[0]), dm(q[1])) not in marked: found('kerb', q[4], (q[0] - x0) / RES, (q[1] - z0) / RES, x0, z0)
            skip.extend(zip(k[deep][:, 0].tolist(), k[deep][:, 1].tolist(), c[deep].tolist()))
            for name, v in (('carriageway', ROAD), ('track', TRACK)): deep_m[name] = deep_m.get(name, 0) + float(k[deep & (c == v)][:, 4].sum())
unit = {'kerb': 'm'}
for kind in ('blob', 'speck', 'stub', 'sliver', 'spike', 'hole', 'kerb'):
    n, a = tally.get(kind, (0, 0.0)); print(f'{kind:7s} {n:6d}  {a:9.0f} {unit.get(kind, "m2")}')
if SPOTS: json.dump(spots, open(SPOTS, 'w'), separators=(',', ':'))
print('kerbstones with one surface on both sides:', ', '.join(f'{k} {v:.0f} m' for k, v in deep_m.items()), f'({len(skip)} places of {len(kerb)}, {kerb[:, 4].sum() / 1000:.0f} km of kerb)')
if MARK:
    flat = [v for pair in sorted(set((dm(x), dm(z)) for x, z, _ in skip)) for v in pair]
    if city.get('kerbSkip') != flat:
        city['kerbSkip'] = flat
        open(ROOT + 'city.pack', 'wb').write(gzip.compress(json.dumps(city, separators=(',', ':'), ensure_ascii=False).encode(), 9, mtime=0))
        print(f'city.pack: kerbSkip, {len(flat) // 2} places')
    else: print('city.pack: kerbSkip unchanged')
