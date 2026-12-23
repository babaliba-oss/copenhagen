#!/usr/bin/env python3
"""Small pieces built onto a house: drawn in the house's colours, and the low ones nothing can bump into left out.

The city model (scripts/kk-buildings.py) gives every part its own wall and roof colour. A shed, a stair tower or a
lean-to standing against a house came out in another brick than the house: a red box on an orange house (Daniel,
2026-12-23, of three on Øster Søgade: "some are weird or dont make sense. Like that one glued to a house"). Here a
small part (SMALL m2 of plan, or LOW_AREA under LOW m) takes the colours of the house it stands against: the largest
part within TOUCH of it that has at least OWNER times its plan. Named and photographed parts keep theirs.

And a model-only piece (kk-<x>-<z>: no mapped footprint) under LOW m and HIDE m2 that has no collision footprint (not in
kk-footprints.json, no model-<id>-<k> in city.pack) is not drawn: a plain box by a wall that the car drove straight
through.

Written: public/cities/<city>/annexes.json {"paint": {"<tile file>:<start>": "<owner's key>"}}, read by src/main-parts.js,
and the pieces left out are added to duplicates.json (the list of parts the game does not draw, which road-walls.mjs,
indoor-items.mjs and the collider checks read too). The keys are tile positions: rerun after anything that rewrites
the tiles (kk-buildings.py, kk-demolished.py, building-trim.py) and after building-duplicates.mjs and
building-sweep.mjs, which write duplicates.json; then road-walls.mjs and indoor-items.mjs.

  python3 scripts/building-annexes.py copenhagen [--dry]
"""
import gzip, json, re, sys
import numpy as np, shapely
from shapely.geometry import Polygon

args = [a for a in sys.argv[1:] if not a.startswith('--')]; CID = args[0] if args else 'copenhagen'; DRY = '--dry' in sys.argv
SMALL, LOW, LOW_AREA, TOUCH, OWNER, HIDE = 80.0, 3.5, 200.0, .4, 3.0, 40.0
root = f'public/cities/{CID}/'
def read(p):
    raw = open(p, 'rb').read(); return gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw
idx = json.load(open(root + 'buildings3d-index.json')); city = json.loads(read(root + 'city.pack'))
dup_list = json.load(open(root + 'duplicates.json')); dups = set(dup_list)
feet = {f['id'] for f in json.load(open(root + 'kk-footprints.json'))}
feet |= {re.sub(r'^model-(.*)-\d+$', r'\1', str(b['id'])) for b in city['buildings'] if str(b['id']).startswith('model-')}
ring_of = {str(b['id']): b['rings'] for b in city['buildings'] if b.get('rings') and len(b['rings'][0]) > 2}

parts = []
for t in idx['tiles']:
    v = np.frombuffer(read(root + t['file']), np.float32).reshape(-1, 5)
    for p in t['parts']:
        key = f"{t['file']}:{p['start']}"
        if key in dups: continue
        parts.append({'p': p, 'key': key, 'xz': v[p['start']:p['start'] + p['count'], [0, 2]].astype(np.float64)})
def plan(q):  # the part from above: its mapped footprint where it has one, else its triangles' union
    if 'plan' not in q:
        r = ring_of.get(re.sub(r'^kk-', '', q['p']['id'])) if 'osm' in q['p']['id'] else None
        if r: g = Polygon(r[0], r[1:]).buffer(0)
        else:
            t = q['xz'][:len(q['xz']) // 3 * 3].reshape(-1, 3, 2); g = shapely.polygons(np.concatenate([t, t[:, :1]], axis=1)); g = shapely.union_all(g[shapely.area(g) > 1e-4]).buffer(0)
        q['plan'] = g
    return q['plan']
boxes = shapely.box(*np.array([q['p']['bbox'] for q in parts]).T); tree = shapely.STRtree(boxes)
model_only = lambda i: re.match(r'kk--?\d+--?\d+$', i) is not None
paint, hide, seen = {}, [], 0
for i, q in enumerate(parts):
    p = q['p']; b = p['bbox']; box_area = (b[2] - b[0]) * (b[3] - b[1])
    if box_area > 4 * LOW_AREA: continue
    a = plan(q).area
    if a < .5: continue
    low = p['height'] < LOW
    if model_only(p['id']) and low and a < HIDE and p['id'] not in feet and not p.get('name'): hide.append(q['key']); continue
    if not (a < SMALL or low and a < LOW_AREA) or p.get('name') or p.get('texture') or p.get('facade'): continue
    seen += 1; best = None
    for j in tree.query(boxes[i].buffer(TOUCH)):
        o = parts[j]
        if j == i or not o['p'].get('color'): continue
        ob = o['p']['bbox']
        if (ob[2] - ob[0]) * (ob[3] - ob[1]) < OWNER * a: continue
        g = plan(o)
        if g.area >= OWNER * a and g.distance(q['plan']) <= TOUCH and (best is None or g.area > best[0]): best = (g.area, o)
    if best and (best[1]['p'].get('color') != p.get('color') or best[1]['p'].get('roofColor') != p.get('roofColor')): paint[q['key']] = best[1]['key']
print(f'{CID}: {len(parts)} drawn parts; {seen} small ones looked at, {len(paint)} stand against a larger house in other colours and take its; {len(hide)} low model-only pieces with no collision left out')
if not DRY:
    open(root + 'annexes.json', 'w', encoding='utf8').write(json.dumps({'paint': paint}, separators=(',', ':')))
    if hide: open(root + 'duplicates.json', 'w', encoding='utf8').write(json.dumps(dup_list + sorted(hide), separators=(',', ':')))  # the list as it was, these after it
    print(f'written annexes.json; duplicates.json {len(dups)} -> {len(dups | set(hide))} parts not drawn')
