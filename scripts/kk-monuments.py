#!/usr/bin/env python3
"""The city's monuments: Københavns Kommune's register of monuments and sculptures in public space (k101 monumenter,
CC BY 4.0, GeoJSON in EPSG:4326 from wfs-kbhkort.kk.dk), as points with their names, for src/copenhagen/monuments.js.

  python3 -I scripts/kk-monuments.py <monumenter.json> copenhagen     -> public/cities/copenhagen/monuments.json

"in the park there's some statues and stuff, pls make accurate" (Daniel, 27 Dec 2026). The register says where a
monument stands and what it is called, not what it looks like. A monument is drawn only when it has been looked at:
KINDS below names, by the register's own id, what stands there (docs/places/<place>.md says how it was seen). Every
other monument is kept in the file with its name and place and no kind, and is not drawn.

Kinds (src/copenhagen/monuments.js): figure (a standing bronze on a stone pedestal; `pose` says what its arms do),
seated (on a block), ground (seated on the ground), crouching, lying, group (two figures locked together), boy (a small
figure with a jar before it), bust (a head and shoulders on a pillar), bust-group (a bust on a pillar, a seated woman
and a child at its foot), monument (a figure on a high plinth with three seated figures round its foot).

A drawn monument faces the nearest footpath of the pack (`yaw`, the turn about the upright axis that brings the figure's
front, +z, toward it): the register does not say which way a figure looks, and they stand along the park's paths.
"""
import json, sys

SRC, CID = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else 'copenhagen')
OUT = f'public/cities/{CID}/monuments.json'
import gzip, math
from pyproj import Transformer

OUT = f'public/cities/{CID}/monuments.json'
raw = open(f'public/cities/{CID}/city.pack', 'rb').read()
city = json.loads(gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw)
to_local = Transformer.from_crs('EPSG:4326', city['projection'], always_xy=True)
EXTENT, REACH = city.get('extent', 2750), 40

# Ørstedsparken (docs/places/ørstedsparken.md): bronze casts of antique statues and four monuments to people.
# Not given a kind, because its form was not seen: Bertel Thorvaldsen (61680, Utzon-Frank 1954).
KINDS = {
    50058: ('figure', 'up'),       # Satyr med bacchusbarn: the child on his shoulder, an arm up to it
    50104: ('bust', None),         # L.N. Hvidt
    50140: ('boy', None),          # Vinsugende satyrdreng: a small boy drinking from a jar through a tube
    61616: ('monument', None),     # H.C. Ørsted: standing on a high plinth, three seated women round its foot
    61629: ('bust', None, 0.91),   # Tycho Brahe at the Round Tower's foot: his back to the tower's wall
    61623: ('group', None),        # Bryderne: two wrestlers
    61627: ('figure', 'up'),       # Firbensdræberen: a youth, a hand raised at a tree trunk
    61637: ('figure', 'cymbals'),  # Satyr med klangbækkener
    61646: ('ground', None),       # Jeanne d'Arc: seated on the ground, hands clasped
    61647: ('figure', 'hip'),      # Hvilende satyr
    61676: ('figure', 'cradle'),   # Silen med bacchusbarn: the child in his arms
    61677: ('lying', None),        # Den døende galler
    61678: ('figure', 'out'),      # Den belvederiske Apollon: an arm stretched out
    61679: ('crouching', None),    # Sliberen
    61691: ('figure', 'flute'),    # Fløjtespillende satyr
    61695: ('seated', None),       # Hvilende Hermes: seated on a rock
    64979: ('seated', 'high'),     # Anders Sandøe Ørsted: seated on a chair, in a toga, chin on his hand; on a high plinth
    64980: ('bust-group', None),   # Natalie Zahle: her bust, a teacher seated below it with a girl by the hand
    64984: ('bench', None, 0.167), # Hyldemor on Kultorvet (Hanne Varming, 1980): an old couple seated on a bench, room for one more beside them;
                                   # it stands against the square's north wall and looks out over the square (the wall's own direction)
}

paths = [f for f in city['pavement'] if (f.get('kind') or '').startswith('Jalkak') and f.get('rings') and f['rings'][0]]
def bbox(r): xs = [p[0] for p in r]; zs = [p[1] for p in r]; return min(xs), min(zs), max(xs), max(zs)
BOX = [bbox(f['rings'][0]) for f in paths]
def inside(x, z, r):
    c = False; j = len(r) - 1
    for i in range(len(r)):
        (xi, zi), (xj, zj) = r[i][:2], r[j][:2]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi: c = not c
        j = i
    return c
def yaw_to_path(x, z):
    """The turn that faces the nearest footpath's edge; a monument standing on a path's paving faces that paving's middle."""
    best = None
    for f, b in zip(paths, BOX):
        if x < b[0] - REACH or x > b[2] + REACH or z < b[1] - REACH or z > b[3] + REACH: continue
        r = f['rings'][0]
        if inside(x, z, r):
            cx, cz = sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r)
            return round(math.atan2(cx - x, cz - z), 2)
        for i in range(len(r)):
            (ax, az), (bx, bz) = r[i][:2], r[(i + 1) % len(r)][:2]
            dx, dz = bx - ax, bz - az; l = dx * dx + dz * dz
            t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / l)) if l else 0
            px, pz = ax + dx * t, az + dz * t; d = math.hypot(px - x, pz - z)
            if best is None or d < best[0]: best = (d, px, pz)
    return round(math.atan2(best[1] - x, best[2] - z), 2) if best and best[0] <= REACH else None

features = json.load(open(SRC, encoding='utf8'))['features']
items, seen = [], set()
for f in features:
    g, p = f.get('geometry'), f.get('properties') or {}
    if not g:
        continue
    c = g['coordinates']
    while isinstance(c[0], list):
        c = c[0]
    e, n = to_local.transform(c[0], c[1])
    x, z = round(e, 1), round(-n, 1)
    if abs(x) > EXTENT or abs(z) > EXTENT:
        continue
    name, rid = (p.get('navn') or '').strip(), p.get('id')
    key = (rid, x, z)
    if key in seen:
        continue
    seen.add(key)
    it = {'x': x, 'z': z}
    if rid is not None:
        it['id'] = rid
    if name:
        it['name'] = name
    if rid in KINDS:
        it['kind'], pose = KINDS[rid][:2]
        if pose:
            it['pose'] = pose
        yaw = KINDS[rid][2] if len(KINDS[rid]) > 2 else yaw_to_path(x, z)
        if yaw is not None:
            it['yaw'] = yaw
    items.append(it)
items.sort(key=lambda i: (i.get('id') is None, i.get('id') or 0, i['x'], i['z']))
missing = sorted(k for k in KINDS if not any(i.get('id') == k for i in items))
if missing:
    sys.exit(f'KINDS names monuments the register does not have: {missing}')
out = {'source': 'Københavns Kommune, monumenter (k101), CC BY 4.0, wfs-kbhkort.kk.dk', 'note': 'Written by scripts/kk-monuments.py. A monument with a kind is drawn (src/copenhagen/monuments.js); the others are named and placed only.', 'items': items}
with open(OUT, 'w', encoding='utf8') as fh:
    fh.write(json.dumps(out, ensure_ascii=False, separators=(',', ':')).replace('},{', '},\n{') + '\n')
print(len(items), 'monuments in the map,', sum(1 for i in items if 'kind' in i), 'with a kind ->', OUT)
