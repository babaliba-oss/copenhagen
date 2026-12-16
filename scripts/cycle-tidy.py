#!/usr/bin/env python3
"""The cycle tracks as one layer. They were drawn three times over: surface-dissolve.mjs lays a 2.2 m strip beside every
OpenStreetMap road tagged cycleway=track (5 cm, off a carriageway as wide as its road class), kk-kerbs.py moves the
track out with the kerb or draws it from the kerb to GeoDanmark's track edge (5.2 cm, paving the old strip over at
5.3 cm where it knows better), and kerb-fit.py draws the carriageway it cuts away as track wherever a track edge lies
beyond the kerb. Side by side that gave two strips with a sliver of paving between them (Gothersgade), track on the
island between a track and the road (Kongens Nytorv's west side), strips left in the carriageway between a road and its
widening, and loose pieces on wide pavements and in junction mouths: 5,400 visible pieces, half of them under 15 m long.

Here the track is taken from the city's kerb lines (Københavns Kommune's WFS k101 vejkant, CC BY 4.0). Each track edge
(vejtype Cykelsti langs vej), sampled every metre, looks across to both sides: another track edge within 4.5 m is the
track's other side (a track set apart from the road has two), failing that the carriageway's kerb (Kørevej) is. The band
between them is the track. Of what was drawn before, this goes:
  - what lies within 3 m of a band (the band replaces it), and the far edge of a second strip left beside it;
  - what lies in a traffic lane (mobility.json), or has carriageway nearly all round it once cut along the kerbs (the
    drawn roads, the lanes, and the holes surface-fill.py filled as road): a junction mouth, a strip inside the road;
  - pieces under 20 m long that these cuts leave, or that the kerb scripts made.
And a sliver of paving under 1 m wide between a track and the carriageway (the kerb line and the drawn road's edge a few
decimetres apart: a pale wedge along the asphalt) is track.
Only where surface-fill.py repaves the ground (5 m round a road, the street areas of k101 vejflade, not over water), so
nothing is left bare: the bridges, the cycle paths through the parks and everything beyond the map's edge stay as drawn,
as do mapped cycle streets wider than 4.5 m and the tracks where the city has no edge (Frederiksberg).

Written:
  surfaces/*.bin.pack  the track triangles of the three scripts and the 5.3 cm paving over them, replaced by one layer at
                       5.2 cm - MARK (inside every other script's layer test; the triangles it replaces are kept in
                       cities/<id>/cycle-tidy-surfaces.npz)
  cycle-marks.json     the painted bicycles no longer on a track moved onto the one beside them, or dropped
Rerunnable: earlier output is undone first (--undo: only that; kerb-fit.py runs it before its own).
Run after kerb-fit.py and a surface-fill.py (its carriageway holes are read here), then surface-fill.py again and
kk-markings.py.

  python3 scripts/cycle-tidy.py <wfs dir> copenhagen [--dry]
  python3 scripts/cycle-tidy.py --undo copenhagen
"""
import gzip, json, math, os, sys
import numpy as np
import shapely
from shapely.geometry import shape, box
from pyproj import Transformer

args = [a for a in sys.argv[1:] if not a.startswith('--')]; DRY = '--dry' in sys.argv; UNDO = '--undo' in sys.argv
SRC, CID = (None, args[0] if args else 'copenhagen') if UNDO else (args[0], args[1] if len(args) > 1 else 'copenhagen')
ROOT = f'public/cities/{CID}/'; SIDE = f'cities/{CID}/cycle-tidy-surfaces.npz'; MARKS = ROOT + 'cycle-marks.json'
MARK, Y_OLD, Y_KK, Y_PAVE, Y_PAINT, Y_ROADFILL = 5e-5, .05, .052, .053, .095, .06795
Y_OUT = Y_KK - MARK
STEP, MIN_W, MAX_W, SELF = 1.0, 1.2, 4.5, 8.0  # edge sampling; a track's width; a line's own bends are not its other side
NEAR, SHORT, THIN, WIDE, TILE, PAD = 3.0, 20.0, .5, 4.5, 300.0, 40.0
SLIVER = 1.0  # paving narrower than this between a track and the carriageway is track
LANE, ROUND, FILLS = 1.0, .7, 4.9  # round a lane (inside kerb-fit.py's LANE_CLEAR); the share of a piece's edge that is carriageway; surface-fill.py's REACH of a road, just short
srgb = lambda h: [((v / 255) / 12.92 if v / 255 <= .04045 else ((v / 255 + .055) / 1.055) ** 2.4) for v in bytes.fromhex(h)]
TRACK = np.array(srgb('c8b8a5'), np.float32)

def read(path):
    raw = open(path, 'rb').read()
    return gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw
def layer(a, y, tol=2e-5): return np.all(np.abs(a[:, :, 1] - y) < tol, axis=1)
def tan(a): return np.all(np.abs(a[:, 0, 3:] - TRACK) < 2e-3, axis=1)  # the cycle-track asphalt (c8b8a5), not the wooden bridges' brown
def parts(g, least=0.0): return [p for p in shapely.get_parts(g) if p.geom_type == 'Polygon' and p.area > least]
def polys(t): return shapely.polygons(np.concatenate([t, t[:, :1]], axis=1)) if len(t) else np.array([], dtype=object)
def union(geoms): return shapely.union_all(np.asarray(geoms, dtype=object)) if len(geoms) else shapely.Polygon()
def areas(g):  # made valid, its polygons only
    g = shapely.make_valid(g)
    return g if g.geom_type in ('Polygon', 'MultiPolygon') else union([p for p in shapely.get_parts(shapely.get_parts(g)) if p.geom_type == 'Polygon'])
def safe(op, a, b):  # on a topology error (slivers where the three track layers meet) once more on a millimetre grid
    try: return op(a, b)
    except shapely.errors.GEOSException: return op(areas(a), areas(b), grid_size=.001)
def plus(a, b): return safe(shapely.union, a, b)
def minus(a, b): return safe(shapely.difference, a, b)
def both(a, b): return safe(shapely.intersection, a, b)
def opened(g, r): return both(g.buffer(-r, quad_segs=2).buffer(r, join_style='mitre'), g)  # what is at least 2 r wide, its corners kept
def closed(g, r): return plus(g.buffer(r, quad_segs=2).buffer(-r, quad_segs=2), g)  # never less than it was (mitred, GEOS dropped whole strips shrinking back)
def length(p):  # the long side of the smallest box round it
    c = np.asarray(p.minimum_rotated_rectangle.exterior.coords)
    return max(np.hypot(*(c[1] - c[0])), np.hypot(*(c[2] - c[1])))
def triangles(ps):
    out = []
    for p in ps:
        for t in shapely.get_parts(shapely.constrained_delaunay_triangles(p)):
            c = np.asarray(t.exterior.coords)[:3]
            if (c[1, 1] - c[0, 1]) * (c[2, 0] - c[0, 0]) - (c[1, 0] - c[0, 0]) * (c[2, 1] - c[0, 1]) < 0: c = c[[0, 2, 1]]  # facing up
            out.append(c)
    return np.asarray(out).reshape(-1, 3, 2)

index = json.load(open(ROOT + 'surface-index.json'))
tiles, changed = {}, set()
for rec in index:
    a = np.frombuffer(read(ROOT + rec['file'] + '.pack'), np.float32).reshape(-1, 6)
    tiles[rec['file']] = a[:len(a) // 3 * 3].reshape(-1, 3, 6)
marks_doc = json.load(open(MARKS, encoding='utf8'))

def write():
    by_file = {rec['file']: rec for rec in index}
    for file in sorted(changed):
        flat = tiles[file].reshape(-1, 6)
        if not len(flat): os.remove(ROOT + file + '.pack'); by_file.pop(file, None); continue
        open(ROOT + file + '.pack', 'wb').write(gzip.compress(flat.astype(np.float32).tobytes(), 9, mtime=0))
        rec = by_file.setdefault(file, {'file': file})
        rec['bbox'] = [int(v) if v == int(v) else v for v in map(float, (flat[:, 0].min(), flat[:, 2].min(), flat[:, 0].max(), flat[:, 2].max()))]
    json.dump(list(by_file.values()), open(ROOT + 'surface-index.json', 'w'), separators=(',', ':'))
    json.dump(marks_doc, open(MARKS, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)

# undo an earlier run: its layer out, the triangles it replaced and the painted bicycles back
had = os.path.exists(SIDE)
if had:
    z = np.load(SIDE); at = 0
    for file, a in tiles.items():
        mine = layer(a, Y_OUT)
        if mine.any(): tiles[file] = a[~mine]; changed.add(file)
    for file, n in zip(z['files'], z['counts']):
        file = str(file); t = z['tris'][at:at + n]; at += n
        tiles[file] = np.concatenate([tiles[file], t]) if file in tiles else t; changed.add(file)
    marks_doc['marks'] = [[float(x), float(zz), float(yaw)] for x, zz, yaw in z['marks']]
if UNDO:
    if had: write(); os.remove(SIDE)
    print(f'{CID}: cycle-tidy undone' if had else f'{CID}: nothing of cycle-tidy to undo'); sys.exit()

city = json.loads(read(ROOT + 'city.pack'))
to_local = Transformer.from_crs('EPSG:4326', city['projection'], always_xy=True)
def ring_polys(items):
    out = []
    for p in items:
        r = p.get('rings')
        if not r or len(r[0]) < 3: continue
        g = shapely.make_valid(shapely.Polygon(r[0], [h for h in r[1:] if len(h) > 2]))
        if not g.is_empty: out.append(g)
    return np.array(out, dtype=object)
houses = ring_polys([b for b in city['buildings'] if b.get('kind') not in ('roof', 'bridge', 'carport', 'construction')]); house_tree = shapely.STRtree(houses)
roads, water = ring_polys(city['roads']), ring_polys(city['water']); road_tree, water_tree = shapely.STRtree(roads), shapely.STRtree(water)
# the street areas (k101 vejflade) less the mapped lawns: with FILLS round the roads, what surface-fill.py paves (as it reads them)
streets = []
for f in json.load(open(f'{SRC}/vejflade.json', encoding='utf8'))['features']:
    st = f['properties'].get('vejstatus') or ''
    if not f['geometry'] or 'sti' in st or st.startswith('Udlagt'): continue
    g = shapely.make_valid(shapely.transform(shape(f['geometry']), lambda c: np.column_stack(to_local.transform(c[:, 0], c[:, 1])) * [1, -1]))
    streets += [p for p in shapely.get_parts(g) if p.geom_type == 'Polygon' and p.area > 1]
streets, lawns = np.array(streets, dtype=object), ring_polys(city.get('parks', [])); street_tree, lawn_tree = shapely.STRtree(streets), shapely.STRtree(lawns)
# the traffic's lanes (mobility.json, each centreline with its lane's offset and a metre): track drawn there lies in a junction mouth
lanes = np.array([shapely.LineString(e['points']).buffer(abs(e.get('lane', 1.6)) + LANE, quad_segs=2) for e in json.load(open(ROOT + 'mobility.json', encoding='utf8'))['roads']['edges'] if len(e['points']) > 1], dtype=object)
lane_tree = shapely.STRtree(lanes)
inside = box(-city['extent'], -city['extent'], city['extent'], city['extent'])  # beyond the map's edge the tracks stay as they are

# what is drawn as track now, and what lies over it
sel = {f: (layer(a, Y_OLD, 1e-4) & tan(a), layer(a, Y_KK, 1e-4) & tan(a), layer(a, Y_PAVE, 1e-4)) for f, a in tiles.items()}
xz = lambda a: a[:, :, [0, 2]].astype(np.float64)
old = polys(np.concatenate([xz(tiles[f][m[0]]) for f, m in sel.items()]))
kk = polys(np.concatenate([xz(tiles[f][m[1]]) for f, m in sel.items()]))
old, kk = old[shapely.area(old) > 1e-4], kk[shapely.area(kk) > 1e-4]
over = polys(np.concatenate([xz(a[(a[:, 0, 1] > Y_PAVE + 5e-4) & ~layer(a, Y_PAINT, 1e-4) & ~layer(a, Y_ROADFILL)]) for a in tiles.values()]))
over = over[shapely.area(over) > 1e-4]  # gravel, carriageway, setts, the ground under the houses: not the paint, nor the fill that follows
road = polys(np.concatenate([xz(a[(layer(a, .07, 1e-4) | layer(a, .068, 1e-4)) & ~layer(a, Y_ROADFILL)]) for a in tiles.values()]))  # the carriageway as drawn
hole = polys(np.concatenate([xz(a[layer(a, Y_ROADFILL)]) for a in tiles.values()]))  # and the holes in it that surface-fill.py found (a run before this one)
road, hole = road[shapely.area(road) > 1e-4], hole[shapely.area(hole) > 1e-4]
old_tree, kk_tree, over_tree, drawn_tree, hole_tree = shapely.STRtree(old), shapely.STRtree(kk), shapely.STRtree(over), shapely.STRtree(road), shapely.STRtree(hole)
x0, z0, x1, z1 = shapely.total_bounds(np.concatenate([old, kk]))
area = box(x0 - PAD, z0 - PAD, x1 + PAD, z1 + PAD)
print(f'{CID}: {len(old)} track triangles from OpenStreetMap ({shapely.area(old).sum():.0f} m2), {len(kk)} from the kerb scripts ({shapely.area(kk).sum():.0f} m2), '
      f'{sum(int(m[2].sum()) for m in sel.values())} of paving over them')

# the city's track edges and kerbs
lines = {'Cykelsti langs vej': [], 'Kørevej': []}
for f in json.load(open(f'{SRC}/vejkant.json', encoding='utf8'))['features']:
    k = f['properties'].get('vejtype')
    if k not in lines or not f['geometry']: continue
    g = shapely.transform(shape(f['geometry']), lambda c: np.column_stack(to_local.transform(c[:, 0], c[:, 1])) * [1, -1])
    if not g.intersects(area): continue
    for part in shapely.get_parts(g):
        c = np.asarray(part.coords)[:, :2]; c = c[np.r_[True, np.hypot(*np.diff(c, axis=0).T) > 1e-6]]
        if len(c) > 1: lines[k].append(c)
def segments(ls):  # every segment with its line and its place along it
    a, b, line, s0, s1 = [], [], [], [], []
    for i, c in enumerate(ls):
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
        a.append(c[:-1]); b.append(c[1:]); line.append(np.full(len(c) - 1, i)); s0.append(s[:-1]); s1.append(s[1:])
    a, b = np.concatenate(a), np.concatenate(b)
    return a, b, np.concatenate(line), np.concatenate(s0), np.concatenate(s1), shapely.STRtree(shapely.linestrings(np.stack([a, b], 1)))
edge, kerb = segments(lines['Cykelsti langs vej']), segments(lines['Kørevej'])

# each edge sample looks MAX_W to both sides: how far to the next track edge, how far to the next kerb
P, N, LINE, S = [], [], [], []
for i, c in enumerate(lines['Cykelsti langs vej']):
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
    t = np.linspace(0, s[-1], max(2, int(math.ceil(s[-1] / STEP)) + 1))
    p = np.column_stack([np.interp(t, s, c[:, 0]), np.interp(t, s, c[:, 1])])
    d = np.gradient(p, axis=0); d /= np.maximum(np.hypot(*d.T), 1e-9)[:, None]
    P.append(p); N.append(np.column_stack([d[:, 1], -d[:, 0]])); LINE.append(np.full(len(p), i)); S.append(t)
P, N, LINE, S = np.concatenate(P), np.concatenate(N), np.concatenate(LINE), np.concatenate(S)
def reach(side, segs, own):
    a, b, line, s0, s1, tree = segs; d = N * side
    ri, si = tree.query(shapely.linestrings(np.stack([P + d * .3, P + d * MAX_W], 1)), predicate='intersects')
    e = b[si] - a[si]; w = a[si] - P[ri]; den = d[ri, 0] * e[:, 1] - d[ri, 1] * e[:, 0]
    ok = np.abs(den) > 1e-9
    if own: ok &= ~((line[si] == LINE[ri]) & (S[ri] > s0[si] - SELF) & (S[ri] < s1[si] + SELF))
    t = np.full(len(ri), np.inf); t[ok] = (w[ok, 0] * e[ok, 1] - w[ok, 1] * e[ok, 0]) / den[ok]
    t[t < .3] = np.inf
    out = np.full(len(P), np.inf); np.minimum.at(out, ri, t); return out
to_edge = np.stack([reach(1, edge, True), reach(-1, edge, True)], 1); to_kerb = np.stack([reach(1, kerb, False), reach(-1, kerb, False)], 1)
fits = lambda w: (w >= MIN_W) & (w <= MAX_W)
by_edge = fits(to_edge) & (to_edge < to_kerb)  # no kerb between the two edges
by_kerb = fits(to_kerb) & (to_kerb < to_edge) & ~by_edge.any(1)[:, None]  # a track with two edges does not reach on to the kerb
by_kerb &= to_kerb <= np.where(by_kerb[:, ::-1], to_kerb[:, ::-1], np.inf)  # a kerb on both sides: the nearer
width = np.where(by_edge, to_edge, np.where(by_kerb, to_kerb, np.nan))
quads = []
for k, side in ((0, 1), (1, -1)):
    w = width[:, k]; far = P + N * side * np.nan_to_num(w)[:, None]
    ok = (LINE[1:] == LINE[:-1]) & ~np.isnan(w[1:]) & ~np.isnan(w[:-1]) & (np.abs(w[1:] - w[:-1]) < 1.0) & (by_edge[1:, k] == by_edge[:-1, k])
    i = np.flatnonzero(ok); quads.append(np.stack([P[i], P[i + 1], far[i + 1], far[i]], 1))
quads = shapely.make_valid(polys(np.concatenate(quads))); quads = quads[shapely.area(quads) > .01]; quad_tree = shapely.STRtree(quads)
print(f'{CID}: {len(lines["Cykelsti langs vej"])} track edges ({S.size} samples), {len(lines["Kørevej"])} kerb lines: '
      f'{int(by_edge.any(1).sum())} samples with a second edge across, {int(by_kerb.any(1).sum())} with the kerb, {int((~by_edge.any(1) & ~by_kerb.any(1)).sum())} with neither')

new, done, n_cells, a_band, a_kept, a_dropped, a_sliver = {}, set(), 0, 0.0, 0.0, 0.0, 0.0
final = []
for kx in range(math.floor(x0 / TILE), math.floor(x1 / TILE) + 1):
    for kz in range(math.floor(z0 / TILE), math.floor(z1 / TILE) + 1):
        cell = box(kx * TILE, kz * TILE, (kx + 1) * TILE, (kz + 1) * TILE); pad = cell.buffer(PAD, join_style='mitre')
        oi, ki = old_tree.query(pad), kk_tree.query(pad)
        if not cell.intersects(inside) or not len(oi) and not len(ki) and not len(quad_tree.query(cell)): continue
        cover = union(list(over[over_tree.query(pad)]) + list(houses[house_tree.query(pad)])).buffer(.02, quad_segs=1)
        wet = union(water[water_tree.query(pad)]).buffer(1, quad_segs=2)  # the bridges stay as they are drawn
        fills = plus(union(roads[road_tree.query(pad)]).buffer(FILLS, quad_segs=2), minus(union(streets[street_tree.query(pad)]), union(lawns[lawn_tree.query(pad)])).buffer(-.1, quad_segs=1))
        fills = minus(both(fills, inside), wet)  # where surface-fill.py paves what is dropped
        band = minus(both(closed(union(quads[quad_tree.query(pad)]).buffer(.01, quad_segs=1), 1.0), inside), plus(cover, wet))
        band = opened(band, THIN)
        from_osm, from_kk = union(old[oi]).buffer(.01, quad_segs=1), union(kk[ki]).buffer(.01, quad_segs=1)
        was = minus(plus(from_osm, from_kk), cover)
        by_band = both(band.buffer(NEAR, quad_segs=3), fills)
        lane = union(lanes[lane_tree.query(pad)])
        zone = minus(both(plus(by_band, lane), fills), opened(from_osm, WIDE / 2).buffer(.3, quad_segs=1))  # not a mapped cycle street's whole width
        asphalt = union(list(road[drawn_tree.query(pad)]) + list(hole[hole_tree.query(pad)])).buffer(.02, quad_segs=1)
        carriage = plus(asphalt, lane).buffer(.25, quad_segs=1)
        rest = minus(was, zone); keep, joins = parts(minus(rest, fills), .05), []  # out of the fill's reach: all of it
        rest = both(rest, fills.buffer(.5, quad_segs=1)); ei = kerb[5].query(pad)
        if len(ei):  # on the traffic's side of a kerb: cut along the kerbs, a piece with carriageway nearly all round it lies in a junction mouth or between a road and its widening
            cut = shapely.union_all(shapely.linestrings(np.stack([kerb[0][ei], kerb[1][ei]], 1))).buffer(.03, cap_style='flat', quad_segs=1)
            inroad = [q for q in parts(minus(rest, cut), .3) if shapely.intersection(q.boundary, carriage).length > ROUND * q.boundary.length]
            if inroad: rest = minus(rest, union(inroad).buffer(.05, quad_segs=1))
        beside = by_band.buffer(1.5, quad_segs=2)
        for p in parts(opened(rest, THIN), .5):
            long = length(p) >= SHORT
            if minus(p, fills).area < .5 and (both(p, beside).area > .5 * p.area or not long and (p.distance(zone) < .3 or both(p, from_kk).area > .5 * p.area)): continue  # the far edge of a second strip beside the band, or a short leftover
            keep.append(p)
            if long: joins.append(p)
        kept = union(keep)
        if joins: kept = plus(kept, both(both(was, minus(both(by_band, zone), lane)), union(joins).buffer(NEAR + .5, quad_segs=3)))  # a track that runs on has its end beside the band back, up to it
        kept = minus(kept, band)
        track = plus(band, kept)
        # a sliver of paving between the track and the carriageway, where the kerb line and the drawn road's edge lie under SLIVER apart, is track
        laid = plus(track, asphalt); slivers = [g for g in parts(minus(minus(closed(laid, SLIVER / 2), laid), plus(cover, wet)), .2) if g.distance(track) < .05 and g.distance(asphalt) < .05]
        if slivers: track = plus(track, union(slivers).buffer(.03, quad_segs=1)); a_sliver += both(union(slivers), cell).area
        out = both(closed(track, .3).simplify(.05), cell)
        ps = parts(shapely.make_valid(out), .5)
        a_band += both(band, cell).area; a_kept += both(kept, cell).area; a_dropped += minus(both(was, cell), out.buffer(.05)).area
        if ps: new[(kx, kz)] = ps; final += ps
        n_cells += 1; done.add(f'surfaces/{kx}_{kz}.bin')
final = np.array(final, dtype=object); final_tree = shapely.STRtree(final) if len(final) else None

# the painted bicycles: on a track still, or moved onto the one beside them
marks, moved, dropped = [], 0, 0
for x, zz, yaw in marks_doc['marks']:
    if f'surfaces/{math.floor(x / TILE)}_{math.floor(zz / TILE)}.bin' not in done: marks.append([x, zz, yaw]); continue  # beyond the map's edge
    pt = shapely.Point(x, zz); i = final_tree.query(pt.buffer(4)) if final_tree is not None else []
    if not len(i): dropped += 1; continue
    g = union(final[i])
    if g.buffer(-.4).contains(pt): marks.append([x, zz, yaw]); continue
    q = np.asarray(shapely.shortest_line(pt, g).coords)[1]; v = q - (x, zz); n = np.hypot(*v)
    t = q + v / n * 1.1 if n > 1e-6 else q
    if n <= 4 and g.contains(shapely.Point(*t)): marks.append([round(float(t[0]), 2), round(float(t[1]), 2), yaw]); moved += 1
    else: dropped += 1

n_old = sum(int((m[0] | m[1] | m[2]).sum()) for f, m in sel.items() if f in done)
n_new = sum(len(shapely.get_parts(shapely.constrained_delaunay_triangles(p))) for ps in new.values() for p in ps) if DRY else 0
if DRY:
    print(f'{CID}: {n_cells} cells: {a_band:.0f} m2 of track from the city\'s edges, {a_kept:.0f} m2 kept as drawn, {a_dropped:.0f} m2 dropped, {a_sliver:.0f} m2 of slivers beside the carriageway made track; '
          f'{n_old} triangles would become {n_new}; painted bicycles: {len(marks) - moved} stay, {moved} moved, {dropped} dropped'); sys.exit()

saved = {}
for f, (m0, m1, m2) in sel.items():
    if f not in done: continue
    m = m0 | m1 | m2
    if m.any(): saved[f] = tiles[f][m]; tiles[f] = tiles[f][~m]; changed.add(f)
for (kx, kz), ps in new.items():
    t = triangles(ps); n_new += len(t)
    v = np.zeros((len(t), 3, 6), np.float32); v[:, :, 0] = t[:, :, 0]; v[:, :, 2] = t[:, :, 1]; v[:, :, 1] = Y_OUT; v[:, :, 3:] = TRACK
    file = f'surfaces/{kx}_{kz}.bin'; tiles[file] = np.concatenate([tiles[file], v]) if file in tiles else v; changed.add(file)
files = sorted(saved)
np.savez_compressed(SIDE, files=np.array(files), counts=np.array([len(saved[f]) for f in files]),
                    tris=np.concatenate([saved[f] for f in files]) if files else np.zeros((0, 3, 6), np.float32),
                    marks=np.array(marks_doc['marks'], float).reshape(-1, 3))
marks_doc['marks'] = marks
write()
print(f'{CID}: {n_cells} cells: {a_band:.0f} m2 of track from the city\'s edges, {a_kept:.0f} m2 kept as drawn, {a_dropped:.0f} m2 dropped, {a_sliver:.0f} m2 of slivers beside the carriageway made track; '
      f'{n_old} triangles replaced by {n_new} in {len(changed)} surface chunks; painted bicycles: {len(marks) - moved} stay, {moved} moved, {dropped} dropped')
