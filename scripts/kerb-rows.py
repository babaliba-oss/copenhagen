#!/usr/bin/env python3
"""The kerbstones' rows, laid along the city's own kerb lines where the drawn ground changes across them.

Until 2026-12 street-life.js laid the stones along city.pack's pavement polygons (an edge with a road polygon on one
side). Those polygons exist where OpenStreetMap maps a sidewalk, 126 km of kerb in a map with 990 km of registered kerb
line, and they no longer match the ground the city's surface data draws: rows lay in the asphalt, most streets had none,
and half the length was in runs under 20 m.

Now the rows are data. Every metre of GeoDanmark's kerb lines (Københavns Kommune's WFS k101 vejkant, CC BY 4.0, already
credited: vejtype Kørevej, the carriageway's edge, and Cykelsti langs vej, a cycle track's outer edge), and of the drawn
traffic islands' outlines (kk-islands.py; the register keeps the islands in a layer of their own), is looked up in the
drawn ground (ground_raster.py: the surface chunks from above, 25 cm a pixel) half a metre to either side. A stone goes
where the two sides differ and one of them is carriageway or cycle track: asphalt against paving, track, setts or lawn,
a track against its pavement. Not against a house or water, and not where the line runs through paving (pedestrian
streets, private roads). Gaps of up to 2 m in a row are closed, rows under 5 m dropped.

Where the line runs through drawn asphalt, the drawn road is wider than the register's (kerb-fit.py leaves it so where a
traffic lane runs within 1.2 m of the kerb, and a lay-by is drawn as road): 95 km of kerb line that got no stones until
2026-12-22, so a row stopped and started again along one street. There the row is moved to the drawn road's own edge: the
ground is looked up every 25 cm out to 3 m on both sides, and the stones go where the asphalt ends on one side while it
runs on for 1.5 m more on the other (so not in a strip of road with an edge on both sides, and not across a junction).
Not where a row already lies within 0.9 m.

Written: city.pack `kerbs`, one list per row in whole centimetres: the first point, then the step to each next one
[x, z, dx, dz, dx, dz, ...] (and `kerbSkip`, the stopgap list of 2026-12-16, is removed). street-life.js lays the stones along them and lowers them at crossings as before.
Frederiksberg has no lines in this copy of the register and so no kerbstones (the old rule laid 0.3 km there and along
the map's rim: OpenStreetMap maps hardly any sidewalk polygons in it).
Run last of the ground steps, after everything that changes the surface chunks.

  python3 scripts/kerb-rows.py <wfs dir> copenhagen [--dry]
"""
import gzip, json, os, sys
import numpy as np, shapely
from shapely.geometry import shape
from pyproj import Transformer
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ground_raster as gr
from ground_raster import ROAD, TRACK, HOUSE, WATER

args = [a for a in sys.argv[1:] if not a.startswith('--')]; DRY = '--dry' in sys.argv
SRC, CID = args[0], (args[1] if len(args) > 1 else 'copenhagen')
STEP, SIDE, BRIDGE, SHORT, SIMPLIFY = 1.0, .5, 2, 5.0, .03
MOVE, PROBE, FAR, JUMP, NEAR, SMOOTH = 3.0, .25, 1.5, .6, .9, .08  # a row through drawn asphalt: moved up to MOVE to the drawn edge; see the last block
DS = np.arange(SIDE + PROBE, MOVE + FAR + PROBE / 2, PROBE)

G = gr.Ground(CID); city = G.city; E = G.extent
to_local = Transformer.from_crs('EPSG:4326', city['projection'], always_xy=True)
local = lambda g: shapely.transform(g, lambda c: np.column_stack(to_local.transform(c[:, 0], c[:, 1])) * [1, -1])

# the register's lines inside the map (none in Frederiksberg: Københavns Kommune's copy stops at the border)
lines = []
for f in json.load(open(f'{SRC}/vejkant.json', encoding='utf8'))['features']:
    if f['properties'].get('vejtype') not in ('Kørevej', 'Cykelsti langs vej') or not f['geometry']: continue
    for part in shapely.get_parts(local(shape(f['geometry']))):
        c = np.asarray(part.coords)[:, :2]
        if len(c) > 1 and (np.abs(c) < E).all(1).any(): lines.append(c)
# and the outlines of the drawn traffic islands (scripts/kk-islands.py): the register keeps those in a layer of their own
n_reg = len(lines)
for r in city['roads']:
    if r.get('kind') == 'traffic_island' and str(r.get('id', '')).startswith('kk-helle-'):
        for ring in r['rings']:
            c = np.asarray(ring, float)[:, :2]
            if len(c) > 2: lines.append(c)

# every metre of every line, and the drawn ground half a metre to either side
S = []
for li, c in enumerate(lines):
    a, b = c[:-1], c[1:]; d = b - a; L = np.hypot(*d.T)
    for si in np.flatnonzero(L > .02):
        n = max(1, int(np.ceil(L[si] / STEP))); t = (np.arange(n) + .5) / n
        S.append(np.column_stack([a[si, 0] + d[si, 0] * t, a[si, 1] + d[si, 1] * t, np.full(n, -d[si, 1] / L[si]), np.full(n, d[si, 0] / L[si]),
                                  np.full(n, li), np.full(n, si), np.arange(n), np.full(n, n)]))
S = np.concatenate(S); left = np.full(len(S), 255, np.uint8); right = left.copy()
out_l = np.full((len(S), len(DS)), 255, np.uint8); out_r = out_l.copy()  # and further out, for the lines that run through asphalt
cell = np.floor(S[:, 0] / gr.TILE).astype(int) * 10000 + np.floor(S[:, 1] / gr.TILE).astype(int)
order = np.argsort(cell, kind='stable'); starts = np.searchsorted(cell[order], np.unique(cell)); groups = dict(zip(np.unique(cell).tolist(), np.split(order, starts[1:])))
for kx, kz, x0, z0, N, cls in G.cells():
    m = groups.get(kx * 10000 + kz)
    if m is None: continue
    k = S[m]; at = lambda s: cls[np.clip(((k[:, 1] + k[:, 3] * s - z0) / gr.RES).astype(int), 0, N - 1), np.clip(((k[:, 0] + k[:, 2] * s - x0) / gr.RES).astype(int), 0, N - 1)]
    left[m], right[m] = at(-SIDE), at(SIDE)
    for j, off in enumerate(DS): out_l[m, j], out_r[m, j] = at(-off), at(off)
solid = lambda c: np.isin(c, (HOUSE, WATER, 255))
valid = (left != right) & ~solid(left) & ~solid(right) & (np.isin(left, (ROAD, TRACK)) | np.isin(right, (ROAD, TRACK))) & (np.abs(S[:, :2]) < E).all(1)

# rows: runs of valid metres along each line (short gaps closed), as pieces of the line itself
rows = []
first = np.flatnonzero(np.r_[True, S[1:, 4] != S[:-1, 4]]); last = np.r_[first[1:], len(S)]
for f0, f1 in zip(first, last):
    v = valid[f0:f1].copy()
    if not v.any(): continue
    idx = np.flatnonzero(v)
    for g0, g1 in zip(idx[:-1], idx[1:]):
        if 1 < g1 - g0 <= BRIDGE + 1: v[g0:g1] = True
    c = lines[int(S[f0, 4])]; edge = np.flatnonzero(np.diff(np.r_[0, v.astype(np.int8), 0]))
    for r0, r1 in zip(edge[::2], edge[1::2]):  # samples r0..r1-1
        s0, s1 = S[f0 + r0], S[f0 + r1 - 1]
        pos = lambda s, end: (int(s[5]), (s[6] + end) / s[7])  # (segment, share of it)
        (i0, t0), (i1, t1) = pos(s0, 0), pos(s1, 1)
        pts = [c[i0] + (c[i0 + 1] - c[i0]) * t0] + [c[j] for j in range(i0 + 1, i1 + 1)] + [c[i1] + (c[i1 + 1] - c[i1]) * t1]
        pts = [p for j, p in enumerate(pts) if j == 0 or np.hypot(*(p - pts[j - 1])) > 1e-6]
        if len(pts) > 1: rows.append(shapely.LineString(pts))
merged = shapely.get_parts(shapely.line_merge(shapely.MultiLineString(rows)))
kept = [g for g in merged if g.length >= SHORT]

# a line through drawn asphalt: its row goes to the drawn road's edge, where that is within MOVE on one side only
through = (left == ROAD) & (right == ROAD) & (S[:, 4] < n_reg) & (np.abs(S[:, :2]) < E).all(1)
def drawn_edge(o):  # how far out the asphalt ends (two probes in a row of something else: not a speck), and what begins there
    off = o != ROAD; off[:, :-1] &= off[:, 1:]
    j = off.argmax(1); has = off.any(1)
    return np.where(has, DS[j] - PROBE / 2, np.inf), np.where(has, o[np.arange(len(o)), j], 255)
(dl, cl), (dr, cr) = drawn_edge(out_l), drawn_edge(out_r)
sign = np.where(dl <= dr, -1.0, 1.0); dist = np.minimum(dl, dr); beyond = np.where(dl <= dr, cl, cr)
ok = through & (dist <= MOVE) & (np.maximum(dl, dr) >= dist + FAR) & ~solid(beyond)
idx = np.flatnonzero(ok); moved = []
def unhook(c):  # an end piece under 1.5 m that turns off the row (the edge stepping away in the run's last metre) is left off
    for _ in range(2):
        while len(c) > 2:
            u, v = c[1] - c[0], c[2] - c[1]
            if np.hypot(*u) < 1.5 and abs(np.arctan2(u[0] * v[1] - u[1] * v[0], u @ v)) > .5: c = c[1:]
            else: break
        c = c[::-1]
    return shapely.LineString(c)
if len(idx):
    # a run: neighbouring metres of one line, moved to the same side, the edge within JUMP of the metre before
    cut = np.flatnonzero((np.diff(idx) != 1) | (S[idx[1:], 4] != S[idx[:-1], 4]) | (sign[idx[1:]] != sign[idx[:-1]]) | (np.abs(np.diff(dist[idx])) > JUMP)) + 1
    runs = [r for r in np.split(idx, cut) if len(r) >= SHORT / STEP]
    tree = shapely.STRtree(kept); taken = set(); CELL = .45; reach = int(np.ceil(NEAR / CELL))
    for r in sorted(runs, key=len, reverse=True):  # the longest first: a shorter one beside it gives way
        dd = np.convolve(np.pad(dist[r], 2, mode='edge'), np.ones(5) / 5, mode='valid')  # the lookup's 25 cm steps evened out
        P = S[r, :2] + S[r, 2:4] * (sign[r] * dd)[:, None]
        free = np.ones(len(P), bool); free[tree.query(shapely.points(P), predicate='dwithin', distance=NEAR)[0]] = False
        cells = np.floor(P / CELL).astype(int); free &= np.array([(int(a), int(b)) not in taken for a, b in cells])
        free &= (np.abs(P) < E).all(1)
        edge = np.flatnonzero(np.diff(np.r_[0, free.astype(np.int8), 0]))
        for r0, r1 in zip(edge[::2], edge[1::2]):
            if r1 - r0 < 2: continue
            g = unhook(np.asarray(shapely.LineString(P[r0:r1]).simplify(SMOOTH).coords))
            if g.length < SHORT: continue
            moved.append(g)
            for a, b in cells[r0:r1]:
                for i in range(-reach, reach + 1):
                    for j in range(-reach, reach + 1): taken.add((int(a) + i, int(b) + j))

# The drawn road's own edge where no row lies (2026-12-23). The register covers the public streets of Københavns Kommune: private
# common roads (the Potato Rows had stones for the first 15 m of a street), yards and all of Frederiksberg had none, 38% of
# the drawn road edge, so a kerb stopped part-way along a street. There the row is the edge itself: the outline of the
# drawn carriageway against cycle track, paving, setts or lawn, and of a cycle track against those, read from the ground
# raster (25 cm a pixel), where no row lies within EDGE_NEAR. Strips and specks under about a metre wide are passed over
# (opened away) on both sides, so a sliver of asphalt gets no stones on either side of it.
EDGE_NEAR, EDGE_GAP, EDGE_SMOOTH, EDGE_TOL = 1.0, 1.0, 7, .1
edge = []; looked, changed, n_through, n_ok = len(S), int(valid.sum()), int(through.sum()), int(ok.sum())
if '--no-edges' not in sys.argv:
    import cv2
    R = gr.RES; half = int(np.ceil((E + 2) / R)); W = 2 * half; g0 = -half * R  # one picture of the whole map: pixel (i, j) is the square from g0 + j R, g0 + i R
    del S, out_l, out_r, left, right, valid, through  # half a gigabyte each from here on: the lookups above are done
    kind = np.zeros((W, W), np.uint8); lut = np.full(256, 3, np.uint8); lut[[HOUSE, WATER, 255]] = 0; lut[ROAD] = 1; lut[TRACK] = 2  # 0 nothing to lay against, 1 carriageway, 2 cycle track, 3 paving, setts, lawn
    for kx, kz, x0, z0, N, cls in G.cells():
        pad = int(gr.PAD / R); j0 = int(round((x0 - g0) / R)) + pad; i0 = int(round((z0 - g0) / R)) + pad; n = N - 2 * pad
        a0, a1, b0, b1 = max(i0, 0), min(i0 + n, W), max(j0, 0), min(j0 + n, W)
        if a0 < a1 and b0 < b1: kind[a0:a1, b0:b1] = lut[cls[pad + a0 - i0:pad + a1 - i0, pad + b0 - j0:pad + b1 - j0]]
    G.tiles.clear()
    free = np.zeros((W, W), np.uint8)
    for g in kept + moved: cv2.polylines(free, [np.round((np.asarray(g.coords) - g0) / R - .5).astype(np.int32)], False, 255, 1)
    r = int(round(EDGE_NEAR / R)); cv2.dilate(free, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)), dst=free); cv2.bitwise_not(free, dst=free)  # 255 where no row lies near
    k5 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    def opened(lo, hi): m = cv2.inRange(kind, lo, hi); cv2.morphologyEx(m, cv2.MORPH_OPEN, k5, dst=m); return m
    gap = int(round(EDGE_GAP / R)); chains = 0
    for mask, other in (((1, 1), (2, 3)), ((2, 2), (3, 3))):  # the carriageway against track and soft ground, a track against soft ground
        beside = opened(*other); cv2.dilate(beside, k5, dst=beside); cv2.bitwise_and(beside, free, dst=beside)
        m = opened(*mask); found = cv2.findContours(m, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0]; del m
        for c in found:
            c = c[:, 0, :]
            if len(c) < SHORT / R * .7: continue
            v = beside[c[:, 1], c[:, 0]] > 0
            if not v.any(): continue
            if v.all(): runs = [np.r_[c, c[:1]]]
            else:
                s = int(np.flatnonzero(~v)[0]); c = np.roll(c, -s, 0); v = np.roll(v, -s)  # starts on a pixel that is not part of a row
                idx = np.flatnonzero(v)
                for a, b in zip(idx[:-1], idx[1:]):  # a short gap that is not another row's ground is closed
                    if 1 < b - a <= gap and free[c[a:b, 1], c[a:b, 0]].all(): v[a:b] = True
                e = np.flatnonzero(np.diff(np.r_[0, v.astype(np.int8), 0])); runs = [c[a:b] for a, b in zip(e[::2], e[1::2])]
            for run in runs:
                if len(run) < SHORT / R * .7: continue
                P = g0 + (run + .5) * R; closed = len(run) > 2 and (run[0] == run[-1]).all()
                w = EDGE_SMOOTH; Q = np.pad(P, ((w // 2, w // 2), (0, 0)), mode='wrap' if closed else 'edge')  # the pixels' stairs evened out
                Q = np.column_stack([np.convolve(Q[:, 0], np.ones(w) / w, 'valid'), np.convolve(Q[:, 1], np.ones(w) / w, 'valid')])
                if closed: Q[-1] = Q[0]
                g = shapely.LineString(Q).simplify(EDGE_TOL); chains += 1
                if g.length >= SHORT and (np.abs(np.asarray(g.coords)) < E).all(): edge.append(g)
        del found, beside
    del kind, free
    print(f'the drawn edge where no row lay within {EDGE_NEAR} m: {chains} runs, {len(edge)} rows of 5 m and more, {sum(g.length for g in edge) / 1000:.1f} km')

# No stones across a street: where a traffic lane's path (mobility.json, at its lane offset) crosses a row, the row is open
# for LANE_CUT to either side. A pavement drawn across a side street's mouth, or asphalt meeting a sett-paved carriageway,
# put a raised row across the way in (129 rows before the edge rows; Daniel, 2026-12-23, of one in the Potato Rows).
LANE_CUT = 1.7
def open_for_lanes(rows):
    mob_path = G.root + 'mobility.json'
    if not os.path.exists(mob_path): return rows, 0
    paths = []
    for e in json.load(open(mob_path))['roads']['edges']:
        if e.get('crossing') or len(e['points']) < 2: continue
        pts = np.asarray(e['points'], float)[:, :2]; d = np.diff(pts, axis=0); L = np.hypot(*d.T)
        if not (L > .05).any(): continue
        nn = np.column_stack([-d[:, 1], d[:, 0]]) / np.maximum(L, 1e-9)[:, None]; n = np.zeros_like(pts); n[:-1] += nn; n[1:] += nn
        n /= np.maximum(np.hypot(*n.T), 1e-9)[:, None]; paths.append(shapely.LineString(pts + n * (e.get('lane') or 0)))
    tree = shapely.STRtree(paths); out = []; cuts = 0
    for g in rows:
        at = []
        for i in tree.query(g, predicate='intersects'):
            for p in shapely.get_parts(g.intersection(paths[i])): at.append(g.project(p.centroid))
        if not at: out.append(g); continue
        cuts += 1; at.sort(); spans = []; s = 0.
        for a in at:
            if a - LANE_CUT > s: spans.append((s, a - LANE_CUT))
            s = max(s, a + LANE_CUT)
        if s < g.length: spans.append((s, g.length))
        for a, b in spans:
            if b - a >= SHORT: out.append(shapely.ops.substring(g, a, b))
    return out, cuts
import shapely.ops
all_rows, opened_rows = open_for_lanes(kept + moved + edge)
print(f'opened where a traffic lane crosses: {opened_rows} rows; {len(all_rows)} rows after')
out = []
for k, g in enumerate(all_rows):
    c = np.round(np.asarray(g.simplify(SIMPLIFY).coords) * 100).astype(int)
    c = c[np.r_[True, np.any(c[1:] != c[:-1], axis=1)]]
    if len(c) > 1: out.append(np.concatenate([c[0], np.diff(c, axis=0).ravel()]).tolist())  # the first point, then steps: a third smaller zipped
total = sum(g.length for g in kept); added = sum(g.length for g in moved); segs = sum(len(r) // 2 - 1 for r in out); laid = sum(g.length for g in all_rows)
print(f'kerb lines: {n_reg} of the register inside the map and {len(lines) - n_reg} island outlines; {looked} m looked up, {changed} with a change of surface across them')
print(f'rows: {len(rows)} runs, {len(merged)} after joining, {len(kept)} of 5 m and more: {total / 1000:.1f} km')
print(f'through drawn asphalt: {n_through} m of line, {n_ok} with the drawn edge within {MOVE} m on one side; moved to it: {len(moved)} rows, {added / 1000:.1f} km')
print(f'in all {len(out)} rows, {laid / 1000:.1f} km in {segs} straight pieces')
if not DRY:
    city.pop('kerbSkip', None); city['kerbs'] = out
    open(G.root + 'city.pack', 'wb').write(gzip.compress(json.dumps(city, separators=(',', ':'), ensure_ascii=False).encode(), 9, mtime=0))
    print('city.pack: kerbs written')
