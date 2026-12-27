#!/usr/bin/env python3
"""Where the cyclists ride on each street: on the drawn cycle track.

  python3 scripts/bike-lines.py [copenhagen] [--dry]

src/copenhagen/city-cyclists.js rode every street at a guessed distance right of its centreline (the car lane's offset plus
3.9, 3.2 or 1.7 m). On a street with two or three car lanes each way that is the second car lane, with the cycle track
empty beside it (Grønningen, 21 Dec 2026).

For every road edge of mobility.json this looks across the drawn ground (scripts/ground_raster.py, the same picture the
kerb rows are laid from) on the edge's right, every 5 m along it, for the first strip of cycle track at least a metre wide
with no house or water before it. Where most of the edge has one, the track's middle is the edge's riding line: mobility.json
`bikeLine`, one entry per edge, null or the distance right of the centreline in decimetres at every 10 m from the edge's
start (the last value is at its end). Junction mouths, where the track is not drawn, take the value beside them.
A track 3.2 m and wider is ridden both ways: the line is right of its middle.

A street with no track is ridden on its carriageway, 0.9 m in from where the drawn asphalt or setts end on the right
(`bikeKerb`, same form; never less than 0.6 m right of the car lane's line). Before, the guess put the riders on the
pavement of every narrow street. The game moves in beside the parked cars where they fill that strip, and does not ride
a street where that leaves a rider under 1.4 m from the car lane's line (city-cyclists.js).
A piece of street under 25 m whose carriageway's edge is found over 5 m right of the car lane's line gets no kerb line: it
is a piece inside a junction, the look to the right ran along the crossing street, and a rider was sent up to 12 m off
its lane for those few metres (321 pieces; the game's own guess rides them).
An entry is one number where the line is the same along the whole edge (within 30 cm).

Run after the ground pipeline (anything that redraws the cycle tracks: cycle-tidy.py, surface-fill.py). Rerunning replaces
the list.
"""
import json, math, sys
import numpy as np, cv2
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import ground_raster as gr

CID = next((a for a in sys.argv[1:] if not a.startswith('-')), 'copenhagen'); DRY = '--dry' in sys.argv
OUT = f'public/cities/{CID}'
STEP, SCAN, REACH, WIDTH, SHARE, TWO_WAY, EVERY = 5.0, .25, 14.0, 1.0, .6, 3.2, 10.0
SWERVE = .12  # metres sideways per metre ridden, at most
STUB, STUB_OUT = 25.0, 5.0  # an edge under 25 m with its carriageway's edge over 5 m right of the car lane's line gets no kerb line (the game's own guess rides it)
KERB_IN, LANE_OUT = .9, .6  # a street with no track: this far in from the carriageway's edge, and at least this far right of the car lane's line
MOUTH_REACH, MOUTH_MOST = 2.5, 1.2
MOUTH_IN = 1.2  # in a junction mouth, where the track is not drawn: this far in from the carriageway's edge, when the track's own line would be nearer to it
LINK, LINK_TURN = 60.0, 30.0  # a piece ridden along the kerb, up to 60 m, that leads straight (within 30 degrees) into or out of a piece with a track: the riders' lane goes on along it
LANE_CAR, LANE_ROOM = .9, .7  # the painted line keeps this far right of the car lane's middle, and this far left of the riders' line, or is left out
LANE_LEFT, LANE_LEAST, LANE_KERB = 1.25, 5.0, 4.0  # the painted line of the riders' lane through a mouth: this far left of their line; no stretch under 5 m of street; a piece between two tracks gets one only with the kerb within 4 m of their line along most of it
LANE_EDGE, LANE_GAP, LANE_CARS, LANE_STEP, LANE_POINT, LANE_SHORT = (1.75, 5.25), 3.0, .8, .5, 2.5, 6.0  # where a lane line may lie, looked at every half metre: the carriageway's edge this far to its right; a gap in that up to 3 m is bridged; no car's driving line along it within 0.8 m; a point every 2.5 m in the file; nothing under 6 m left
LANE_PAINT, LANE_KINK, LANE_CLOSE = 2.0, 20.0, 3.0  # ...none of the city's own white paint within 2 m to either side (its register has the line there already, or a zebra); a stretch is cut where it turns more than 20 degrees at a point; and it comes within 3 m of the carriageway's edge somewhere, or it is no lane along a kerb
CORNER = 2.5  # mobility.js CORNER_BLEND: the direction turns over the last 2.5 m before and after a bend

text = open(f'{OUT}/mobility.json', encoding='utf8').read()
mob = json.loads(text)
keys = list(mob); mob.pop('bikeLine', None); mob.pop('bikeKerb', None)  # keys: a rerun writes the two lists back where they were in the file
if 'bikeLine' not in text: assert json.dumps(mob, separators=(',', ':'), ensure_ascii=False) == text, 'mobility.json would be rewritten differently'
edges = mob['roads']['edges']

def route_point(pts, cum, s, off):
    """mobility.js routePoint: the point `off` metres right of the centreline at distance s."""
    i = 1
    while i < len(pts) - 1 and cum[i] < s: i += 1
    a, b = pts[i - 1], pts[i]; L = (cum[i] - cum[i - 1]) or 1; t = (s - cum[i - 1]) / L
    dx, dz = (b[0] - a[0]) / L, (b[1] - a[1]) / L; to_next, from_prev = cum[i] - s, s - cum[i - 1]
    if i < len(pts) - 1 and to_next < CORNER:
        c = pts[i + 1]; l = (cum[i + 1] - cum[i]) or 1; k = .5 * (1 - to_next / CORNER); dx += ((c[0] - b[0]) / l - dx) * k; dz += ((c[1] - b[1]) / l - dz) * k
    elif i > 1 and from_prev < CORNER:
        o = pts[i - 2]; l = (cum[i - 1] - cum[i - 2]) or 1; k = .5 * (1 - from_prev / CORNER); dx += ((a[0] - o[0]) / l - dx) * k; dz += ((a[1] - o[1]) / l - dz) * k
    n = math.hypot(dx, dz) or 1; dx /= n; dz /= n
    return a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, -dz, dx  # centreline point, unit vector to the right

# Every sample: which edge, where along it, the centreline point and the way to its right.
rows = []
for ei, e in enumerate(edges):
    pts = e['points']; cum = [0.0]
    for a, b in zip(pts, pts[1:]): cum.append(cum[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    L = cum[-1]; e['_len'] = L
    if e.get('crossing') or L < 4: continue
    n = max(1, round(L / STEP))
    for k in range(n + 1):
        s = L * k / n; x, z, rx, rz = route_point(pts, cum, s, 0); rows.append((ei, s, x, z, rx, rz, e['lane']))
S = np.array(rows, float); print(len(edges), 'edges,', len(S), 'samples')

# The drawn ground under each sample's scan line, cell by cell (a scan stays inside the cell's 20 m margin).
G = gr.Ground(CID, sett_roads=True)  # a cobbled street is carriageway too
offs = np.arange(.5, REACH + 1e-9, SCAN)  # metres right of the car lane's line
found = np.full(len(S), np.nan); width = np.zeros(len(S)); under = np.zeros(len(S), np.uint8); kerb = np.full(len(S), np.nan)
cell_of = np.floor(S[:, 2:4] / gr.TILE).astype(int); order = {}
for i, (kx, kz) in enumerate(map(tuple, cell_of)): order.setdefault((kx, kz), []).append(i)
for kx, kz, x0, z0, N, cls in G.cells():
    idx = order.get((kx, kz))
    if not idx: continue
    idx = np.array(idx); s = S[idx]; o = s[:, 6, None] + offs[None, :]
    px = np.clip(((s[:, 2, None] + s[:, 4, None] * o - x0) / gr.RES).astype(int), 0, N - 1); pz = np.clip(((s[:, 3, None] + s[:, 5, None] * o - z0) / gr.RES).astype(int), 0, N - 1)
    c = cls[pz, px]  # the classes across, from the car lane outwards
    lane_px = np.clip(((s[:, 2] + s[:, 4] * s[:, 6] - x0) / gr.RES).astype(int), 0, N - 1); lane_pz = np.clip(((s[:, 3] + s[:, 5] * s[:, 6] - z0) / gr.RES).astype(int), 0, N - 1)
    under[idx] = cls[lane_pz, lane_px]
    drive = (c == gr.ROAD) | (c == gr.SETTS)
    for j, row in enumerate(c):
        if under[idx[j]] in (gr.ROAD, gr.SETTS):  # where the carriageway ends on the right: the first half metre that is not asphalt or setts
            off = np.flatnonzero(~drive[j, :-1] & ~drive[j, 1:])
            if len(off): kerb[idx[j]] = s[j, 6] + offs[off[0]] - SCAN / 2
        stop = np.flatnonzero((row == gr.HOUSE) | (row == gr.WATER)); end = stop[0] if len(stop) else len(row)
        t = np.flatnonzero(row[:end] == gr.TRACK)
        if not len(t): continue
        runs = np.split(t, np.flatnonzero(np.diff(t) > 2) + 1)  # a 50 cm seam in a track is still the track
        for r in runs:
            w = (r[-1] - r[0] + 1) * SCAN
            if w < WIDTH: continue
            a, b = offs[r[0]] - SCAN / 2, offs[r[-1]] + SCAN / 2
            found[idx[j]] = s[j, 6] + ((a + b) / 2 if w < TWO_WAY else a + w * .72); width[idx[j]] = w; break

# Per edge: a line where most of the edge has a track, else one along the carriageway's right edge.
def line_for(s, f, L, inside=False, limit=None, least=0.0):
    """Values every EVERY m from the samples f at distances s (NaN: nothing found there), or None.
    inside: f is a limit the line must stay under at every sample (the carriageway's edge), not a middle to follow."""
    f = f.copy(); f0 = f.copy(); inner = (s > 6) & (s < L - 6) if L > 24 else np.ones(len(s), bool)  # the junction mouths have no track drawn
    ok = ~np.isnan(f)
    if ok[inner].sum() < max(1, SHARE * inner.sum()): return None
    if not inside: med = np.median(f[ok]); f[ok & (np.abs(f - med) > 4)] = np.nan; ok = ~np.isnan(f)  # another street's strip
    for _ in range(0 if inside else 2):  # a sample well off its neighbours found another strip (a side street's track, a path further out)
        at_ok = np.flatnonzero(ok)
        if len(at_ok) < 3: break
        v = f[at_ok]; pad = np.r_[v[0], v[0], v, v[-1], v[-1]]; run = np.median(np.c_[pad[:-4], pad[1:-3], pad[2:-2], pad[3:-1], pad[4:]], axis=1)
        f[at_ok[np.abs(v - run) > 1.5]] = np.nan; ok = ~np.isnan(f)
    if ok.sum() < 1: return None
    f = np.interp(s, s[ok], f[ok])  # the gaps and the ends take the values beside them
    # No swerving: the line moves sideways by SWERVE at most per metre ridden (a track that steps over does it as a ramp).
    step = np.diff(s) * SWERVE; fw, bw = f.copy(), f.copy()
    for k in range(1, len(f)): fw[k] = min(max(fw[k], fw[k - 1] - step[k - 1]), fw[k - 1] + step[k - 1])
    for k in range(len(f) - 2, -1, -1): bw[k] = min(max(bw[k], bw[k + 1] - step[k]), bw[k + 1] + step[k])
    f = (fw + bw) / 2
    if limit is not None:  # a junction mouth: no track is drawn there and the line took the track's value from beside it. Where the pavement's
        m = np.isnan(f0) & ~np.isnan(limit)  # corner comes nearer than that (a station plaza's kerb), the rider rode along the kerb stones
        over = np.where(m, f - np.where(m, limit, 0), 0); m &= (over > 0) & (over <= MOUTH_REACH)  # further out than that the first kerb is an island's: the track is beyond it
        stats['mouth'] += int(m.sum()); f[m] = np.maximum(f[m] - np.minimum(over[m], MOUTH_MOST), least)  # MOUTH_MOST: no more than the line may swerve in 10 m
        for k in range(1, len(f)):  # and no swerve into it: a held-off sample comes back toward its neighbours where the step would be too steep
            if m[k]: f[k] = max(f[k], f[k - 1] - step[k - 1])
        for k in range(len(f) - 2, -1, -1):
            if m[k]: f[k] = max(f[k], f[k + 1] - step[k])
    if inside:  # the widest line that is inside at every sample and does not swerve: where the street narrows the rider is already in
        f = np.interp(s, s[ok], f0[ok])
        for k in range(1, len(f)): f[k] = min(f[k], f[k - 1] + step[k - 1])
        for k in range(len(f) - 2, -1, -1): f[k] = min(f[k], f[k + 1] + step[k])
    n = max(1, math.ceil(L / EVERY)); at = np.minimum(L, np.arange(n + 1) * EVERY)
    return [int(round(v * 10)) for v in np.interp(at, s, f)]
short = lambda l: l if l is None or max(l) - min(l) > 3 else int(round(float(np.median(l))))  # the same all along: one number

lines = [None] * len(edges); kerbs = [None] * len(edges); mouths = []; stats = dict(mouth=0, edges=0, km=0.0, moved=0, moved_km=0.0, two_way=0, kerb=0, kerb_km=0.0, off=0, off_km=0.0, stub=0)
first = np.r_[0, np.flatnonzero(np.diff(S[:, 0])) + 1]; last = np.r_[first[1:], len(S)]
for a, b in zip(first, last):
    ei = int(S[a, 0]); e = edges[ei]; L = e['_len']; s = S[a:b, 1]; guess = e['lane'] + 3.9  # the old first choice
    line = line_for(s, found[a:b], L, limit=kerb[a:b] - MOUTH_IN, least=e['lane'] + LANE_OUT)
    if line:
        mouths.append((ei, a, b, line))
        lines[ei] = short(line)
        stats['edges'] += 1; stats['km'] += L / 1000; stats['two_way'] += int(np.median(width[a:b][width[a:b] > 0]) >= TWO_WAY)
        if abs(float(np.median(line)) / 10 - guess) > 1.0: stats['moved'] += 1; stats['moved_km'] += L / 1000
        continue
    line = line_for(s, np.maximum(kerb[a:b] - KERB_IN, e['lane'] + LANE_OUT), L, inside=True)
    if line and L < STUB and np.min(short(line)) / 10 - e['lane'] > STUB_OUT: stats['stub'] += 1; line = None  # a short piece in a junction: the look to the right ran along the crossing street
    if line:
        kerbs[ei] = short(line); stats['kerb'] += 1; stats['kerb_km'] += L / 1000
        if float(np.median(line)) / 10 + KERB_IN + .3 < guess: stats['off'] += 1; stats['off_km'] += L / 1000  # the old guess was past the carriageway's edge
total_km = sum(e['_len'] for e in edges if not e.get('crossing')) / 1000
print(f"riding line on the track: {stats['edges']} edges, {stats['km']:.0f} km of {total_km:.0f} km of street (each direction counted); "
      f"{stats['moved']} of them ({stats['moved_km']:.0f} km) more than 1 m from the old guess; {stats['two_way']} on a two-way track")
print(f"riding line along the carriageway's edge: {stats['kerb']} edges, {stats['kerb_km']:.0f} km; on {stats['off']} of them ({stats['off_km']:.0f} km) the old guess was on the pavement; {stats['stub']} short junction pieces left without one")
offsets = np.array([float(np.median(l)) / 10 - edges[i]['lane'] for i, l in enumerate(lines) if l is not None])
print('track middle right of the car lane line, m: median %.1f, 10%% %.1f, 90%% %.1f' % (np.median(offsets), np.percentile(offsets, 10), np.percentile(offsets, 90)))
offsets = np.array([float(np.median(l)) / 10 - edges[i]['lane'] for i, l in enumerate(kerbs) if l is not None])
print('kerb line right of the car lane line, m: median %.1f, 10%% %.1f, 90%% %.1f' % (np.median(offsets), np.percentile(offsets, 10), np.percentile(offsets, 90)))
# The riders' lane through a junction mouth, as paint (cycle-lanes.json; src/copenhagen/cycle-lanes.js draws it). A track is not drawn
# across a mouth, and a rider there was a rider on the carriageway with nothing to say it is his ("bike path is not respected here in
# norreport", Daniel, 27 Dec 2026; street view at Nørre Voldgade 72, Oct 2024: a wide white line along the riders' lane from the plaza's
# corner to the track's start). Every stretch of a track edge where no track was found and the car lane's line is on carriageway gets a
# white line LANE_LEFT left of the riders' line, where the carriageway's edge is on their side of it (the trim below).
# ... and every piece between two tracks: a street's last metres before a junction and the piece across it are edges of their own, ridden
# along the kerb. Where such a piece leads straight into a track or comes straight out of one, the lane goes on along it, and the rider
# keeps MOUTH_IN off the kerb there as in a mouth (Nørre Voldgade's piece along the station plaza's corner, edge 26762).
heading = lambda e, end: (lambda p, q: math.degrees(math.atan2(q[0] - p[0], -(q[1] - p[1]))))(*(e['points'][-2:] if end else e['points'][:2]))
turn = lambda a, b: abs((a - b + 180) % 360 - 180)
leaving, arriving = {}, {}
for i, e in enumerate(edges): leaving.setdefault(e['from'], []).append(i); arriving.setdefault(e['to'], []).append(i)
span = {int(S[a, 0]): (a, b) for a, b in zip(first, last)}; links = 0
for i, e in enumerate(edges):
    if kerbs[i] is None or lines[i] is not None or e['_len'] > LINK or i not in span: continue
    on = any(lines[j] is not None and turn(heading(e, 1), heading(edges[j], 0)) <= LINK_TURN for j in leaving.get(e['to'], []))
    back = any(lines[j] is not None and turn(heading(edges[j], 1), heading(e, 0)) <= LINK_TURN for j in arriving.get(e['from'], []))
    if not (on or back): continue
    least = int(round((e['lane'] + LANE_OUT) * 10)); shift = int(round((MOUTH_IN - KERB_IN) * 10)); k = kerbs[i]
    kerbs[i] = max(least, k - shift) if isinstance(k, int) else short([max(least, v - shift) for v in k]); links += 1
    a, b = span[i]; mouths.append((i, a, b, kerbs[i] if isinstance(kerbs[i], list) else [kerbs[i]] * (max(1, math.ceil(e['_len'] / EVERY)) + 1), True))
lanes = []
for ei, a, b, line, *link in mouths:
    e = edges[ei]; pts = e['points']; cum = [0.0]
    for p, q in zip(pts, pts[1:]): cum.append(cum[-1] + math.hypot(q[0] - p[0], q[1] - p[1]))
    L = e['_len']; s = S[a:b, 1]; n = max(1, math.ceil(L / EVERY)); at = np.minimum(L, np.arange(n + 1) * EVERY); f = np.interp(s, at, np.array(line, float) / 10)
    o = np.maximum(f - LANE_LEFT, e['lane'] + LANE_CAR)  # the painted line: not in the car's own width
    bare = (np.isnan(found[a:b]) | bool(link)) & ((under[a:b] == gr.ROAD) | (under[a:b] == gr.SETTS)) & (f - o >= LANE_ROOM)
    if link and not np.median(np.where(np.isnan(kerb[a:b]), np.inf, kerb[a:b] - f)) < LANE_KERB: continue  # a piece across the open junction gets no line: only one that runs along a kerb for most of its length
    for run in np.split(np.flatnonzero(bare), np.flatnonzero(np.diff(np.flatnonzero(bare)) > 1) + 1):
        if len(run) < 2 or s[run[-1]] - s[run[0]] < LANE_LEAST: continue
        row = []
        for k in run:
            x, z, rx, rz = route_point(pts, cum, s[k], 0); row += [int(round((x + rx * o[k]) * 100)), int(round((z + rz * o[k]) * 100))]
        lanes.append({'p': row})
# Paint lies where a rider's lane is: on carriageway, with the carriageway's edge on the riders' side of it, and in no car's way. Every
# stretch is looked at each half metre on the same picture of the ground, and kept only where
#   the line itself is on asphalt (not on setts, not on a kerb build-out between two samples of the street's middle, not on an island);
#   the carriageway ends LANE_EDGE[0] to LANE_EDGE[1] m to its right. Under 1.75 m is no lane for a rider. Over 5.25 m is the open
#     junction, where nothing is painted, and a stretch that never comes within LANE_CLOSE of the edge is the kerb of a rounded
#     corner seen across a mouth (Nørreport's west corner, 4 to 5 m off), not a lane along a kerb: ship201 drew the lines solid right across Nørreport's junction and across each other (the
#     robot's helper, its pictures #6 and #13 on that build, and its count on the drawn ground: 34 pairs of crossing lines, 133 lines
#     and 1.7 km with no edge near; one sample near a kerb had made a whole stretch solid);
#   that edge is not a drawn cycle track (the riders have their track there; the line would double it);
#   no car's driving line runs along it within LANE_CARS (the street's other lanes, which the edge's own lane does not know);
#   the city's register has no white paint within LANE_PAINT of it (scripts/kk-markings.py paints the register into the ground: where
#     the city has the lane's line, ours lay beside it as a double line: 40 cm from a hatched strip's border at (-318,631), 1.3 m
#     from the city's line along the parked cars at (-1081,546); and no line runs over a zebra).
# A stretch is cut where it turns more than LANE_KINK at a point (one doubled back on itself by 160 degrees at (-797,313)).
# A gap of up to LANE_GAP in the edge rule alone is bridged (a pixel of the picture, a dropped kerb), and nothing under LANE_SHORT is
# left: a few metres of white on their own read as a stray mark. No line is dashed any more.
cars = {}
for e in edges:
    if e.get('crossing'): continue
    for p, q in zip(e['points'], e['points'][1:]):
        dx, dz = q[0] - p[0], q[1] - p[1]; L = math.hypot(dx, dz)
        if L < .01: continue
        rx, rz = -dz / L * e['lane'], dx / L * e['lane']; seg = (p[0] + rx, p[1] + rz, q[0] + rx, q[1] + rz, dx / L, dz / L)
        for cx in range(int(min(seg[0], seg[2]) // 40), int(max(seg[0], seg[2]) // 40) + 1):
            for cz in range(int(min(seg[1], seg[3]) // 40), int(max(seg[1], seg[3]) // 40) + 1): cars.setdefault((cx, cz), []).append(seg)
def car_along(x, z, ux, uz):
    for x0, z0, x1, z1, vx, vz in cars.get((int(x // 40), int(z // 40)), []):
        if abs(vx * ux + vz * uz) < .866: continue  # a car's line that crosses the lane line is no matter
        wx, wz = x1 - x0, z1 - z0; t = max(0.0, min(1.0, ((x - x0) * wx + (z - z0) * wz) / (wx * wx + wz * wz)))
        if math.hypot(x - x0 - wx * t, z - z0 - wz * t) < LANE_CARS: return True
    return False
walk = []  # per stretch: x, z, the way it runs, metres along
for l in lanes:
    p = np.array(l['p'], float).reshape(-1, 2) / 100; d = np.hypot(*np.diff(p, axis=0).T); cum = np.concatenate([[0], np.cumsum(d)])
    t = np.append(np.arange(0, cum[-1], LANE_STEP), cum[-1]); i = np.minimum(len(d) - 1, np.searchsorted(cum, t, side='right') - 1)
    walk.append(np.column_stack([np.interp(t, cum, p[:, 0]), np.interp(t, cum, p[:, 1]), np.diff(p, axis=0)[i] / np.maximum(d[i], 1e-9)[:, None], t]))
spots = {}
for li, w in enumerate(walk):
    for k in range(len(w)): spots.setdefault((int(w[k, 0] // gr.TILE), int(w[k, 1] // gr.TILE)), []).append((li, k))
onroad = [np.zeros(len(w), bool) for w in walk]; edge = [np.full(len(w), 99.0) for w in walk]; edge_is = [np.zeros(len(w), np.uint8) for w in walk]; painted = [np.zeros(len(w), bool) for w in walk]
WHITE = np.array(gr.srgb('dedbcf'), np.float32); paint = {}  # the white paint of each surface chunk: triangles at the paint's height (kk-markings.py Y, PAINT)
for rec in json.load(open(f'{OUT}/surface-index.json')):
    t = np.frombuffer(gr.read(f"{OUT}/{rec['file']}.pack"), np.float32).reshape(-1, 6); t = t[:len(t) // 3 * 3].reshape(-1, 3, 6)
    paint[rec['file']] = t[(np.abs(t[:, 0, 1] - .095) < 1e-4) & np.all(np.abs(t[:, 0, 3:] - WHITE) < 2e-3, axis=1)][:, :, [0, 2]].astype(np.float64)
beside = np.arange(-LANE_PAINT, LANE_PAINT + 1e-9, gr.RES)
across = np.arange(gr.RES, LANE_EDGE[1] + .75 + 1e-9, gr.RES)
for kx, kz, x0, z0, N, cls in G.cells():
    if (kx, kz) not in spots: continue
    at = lambda X, Z: cls[np.clip(((Z - z0) / gr.RES).astype(int), 0, N - 1), np.clip(((X - x0) / gr.RES).astype(int), 0, N - 1)]
    mask = np.zeros((N, N), np.uint8); tris = [paint[f] for f in (f'surfaces/{kx + i}_{kz + j}.bin' for i in (-1, 0, 1) for j in (-1, 0, 1)) if f in paint and len(paint[f])]
    if tris: cv2.fillPoly(mask, list(np.round((np.concatenate(tris) - (x0, z0)) / gr.RES * 16).astype(np.int32)), 1, shift=4)
    for li, k in spots.get((kx, kz), []):
        x, z, ux, uz, _ = walk[li][k]; onroad[li][k] = at(np.array([x]), np.array([z]))[0] == gr.ROAD  # asphalt: no line is painted on setts (one lay along 35 m of a cobbled street, (741,-1195))
        row = at(x - uz * across, z + ux * across); off = np.flatnonzero((row != gr.ROAD) & (row != gr.SETTS))  # to the right of the way it runs: the riders' side
        if len(off): edge[li][k] = across[off[0]]; edge_is[li][k] = row[off[0]]
        painted[li][k] = mask[np.clip(((z + ux * beside - z0) / gr.RES).astype(int), 0, N - 1), np.clip(((x - uz * beside - x0) / gr.RES).astype(int), 0, N - 1)].any()
cut = []; left = {'off the carriageway': 0, "along a car's line": 0, "at the city's own paint": 0, 'in the open': 0, 'no room for a rider': 0, 'beside a drawn track': 0}
for li, w in enumerate(walk):
    car = np.array([car_along(*r[:4]) for r in w]); hard = onroad[li] & ~car & ~painted[li]; room = (edge[li] >= LANE_EDGE[0]) & (edge[li] <= LANE_EDGE[1]); keep = hard & room & (edge_is[li] != gr.TRACK)
    for name, m in (('off the carriageway', ~onroad[li]), ("along a car's line", onroad[li] & car), ("at the city's own paint", onroad[li] & ~car & painted[li]), ('in the open', hard & (edge[li] > LANE_EDGE[1])), ('no room for a rider', hard & (edge[li] < LANE_EDGE[0])), ('beside a drawn track', hard & room & (edge_is[li] == gr.TRACK))): left[name] += int(m.sum())
    idx = np.flatnonzero(keep)
    for i, j in zip(idx, idx[1:]):
        if j - i > 1 and (j - i) * LANE_STEP <= LANE_GAP and hard[i:j].all(): keep[i:j] = True
    kink = np.zeros(len(w), bool); kink[1:] = (w[1:, 2] * w[:-1, 2] + w[1:, 3] * w[:-1, 3]) < math.cos(math.radians(LANE_KINK))
    idx = np.flatnonzero(keep)
    for run in (np.split(idx, np.flatnonzero((np.diff(idx) > 1) | kink[idx[1:]]) + 1) if len(idx) else []):
        if w[run[-1], 4] - w[run[0], 4] < LANE_SHORT or np.min(np.where(room[run], edge[li][run], 99.0)) > LANE_CLOSE: continue
        pick = sorted({int(run[0]), int(run[-1])} | {int(r) for r in run if abs(w[r, 4] / LANE_POINT - round(w[r, 4] / LANE_POINT)) < 1e-6})
        cut.append({'p': [int(round(v * 100)) for r in pick for v in w[r, :2]]})
# ...and no two of them cross: of two that do, the shorter goes.
def crossing(a, b):
    for i in range(0, len(a) - 2, 2):
        for j in range(0, len(b) - 2, 2):
            ax, az, bx, bz, cx, cz, dx, dz = *a[i:i + 4], *b[j:j + 4]; d = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx)
            if d and 0 <= ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / d <= 1 and 0 <= ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / d <= 1: return True
    return False
span_of = lambda p: sum(math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) for i in range(0, len(p) - 2, 2))
box = [(min(l['p'][0::2]), min(l['p'][1::2]), max(l['p'][0::2]), max(l['p'][1::2])) for l in cut]; kept, gone = [], set()
for i in sorted(range(len(cut)), key=lambda i: -span_of(cut[i]['p'])):  # the longest first: it stays
    if any(box[i][0] <= box[j][2] and box[j][0] <= box[i][2] and box[i][1] <= box[j][3] and box[j][1] <= box[i][3] and crossing(cut[i]['p'], cut[j]['p']) for j in kept): gone.add(i)
    else: kept.append(i)
print(len(lanes), 'stretches,', len(cut), 'after the trim; half metres left out:', ', '.join(f'{v} {k}' for k, v in left.items()), ';', len(gone), 'more that crossed a longer one'); lanes = [l for i, l in enumerate(cut) if i not in gone]
print(f"riders' line held off the kerb in a junction mouth at {stats['mouth']} samples and on {links} pieces that lead into or out of a track; {len(lanes)} stretches of lane line, "
      f"{sum(math.hypot(l['p'][i + 2] - l['p'][i], l['p'][i + 3] - l['p'][i + 1]) for l in lanes for i in range(0, len(l['p']) - 2, 2)) / 100000:.1f} km")
for e in edges: del e['_len']
if not DRY:
    mob['bikeLine'] = lines; mob['bikeKerb'] = kerbs; mob = {k: mob[k] for k in keys + [k for k in mob if k not in keys]}
    open(f'{OUT}/mobility.json', 'w', encoding='utf8').write(json.dumps(mob, separators=(',', ':'), ensure_ascii=False))
    print('wrote', f'{OUT}/mobility.json')
    json.dump({'note': "The riders' lane through junction mouths, where no cycle track is drawn: white lines along the carriageway's edge, points in centimetres (x, z, x, z, ...). Written by scripts/bike-lines.py; drawn by src/copenhagen/cycle-lanes.js.", 'lines': lanes}, open(f'{OUT}/cycle-lanes.json', 'w', encoding='utf8'), separators=(',', ':'))
    print('wrote', f'{OUT}/cycle-lanes.json', len(lanes))
