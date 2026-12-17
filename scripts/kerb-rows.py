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
a track against its pavement. Not where the line runs through one surface (the drawn road is wider or narrower than the
register there), not against a house or water. Gaps of up to 2 m in a row are closed, rows under 5 m dropped.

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
cell = np.floor(S[:, 0] / gr.TILE).astype(int) * 10000 + np.floor(S[:, 1] / gr.TILE).astype(int)
order = np.argsort(cell, kind='stable'); starts = np.searchsorted(cell[order], np.unique(cell)); groups = dict(zip(np.unique(cell).tolist(), np.split(order, starts[1:])))
for kx, kz, x0, z0, N, cls in G.cells():
    m = groups.get(kx * 10000 + kz)
    if m is None: continue
    k = S[m]; at = lambda s: cls[np.clip(((k[:, 1] + k[:, 3] * s - z0) / gr.RES).astype(int), 0, N - 1), np.clip(((k[:, 0] + k[:, 2] * s - x0) / gr.RES).astype(int), 0, N - 1)]
    left[m], right[m] = at(-SIDE), at(SIDE)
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
out = []
for g in kept:
    c = np.round(np.asarray(g.simplify(SIMPLIFY).coords) * 100).astype(int)
    c = c[np.r_[True, np.any(c[1:] != c[:-1], axis=1)]]
    if len(c) > 1: out.append(np.concatenate([c[0], np.diff(c, axis=0).ravel()]).tolist())  # the first point, then steps: a third smaller zipped
total = sum(g.length for g in kept); segs = sum(len(r) // 2 - 1 for r in out)
print(f'kerb lines: {n_reg} of the register inside the map and {len(lines) - n_reg} island outlines; {len(S)} m looked up, {valid.sum()} with a change of surface across them')
print(f'rows: {len(rows)} runs, {len(merged)} after joining, {len(kept)} of 5 m and more: {total / 1000:.1f} km in {segs} straight pieces')
if not DRY:
    city.pop('kerbSkip', None); city['kerbs'] = out
    open(G.root + 'city.pack', 'wb').write(gzip.compress(json.dumps(city, separators=(',', ':'), ensure_ascii=False).encode(), 9, mtime=0))
    print('city.pack: kerbs written')
