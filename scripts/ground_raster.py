"""The drawn ground from above, as the game shows it: the surface chunks painted top layer last at 25 cm a pixel, the paint
left out, water and houses over them. Shared by ground-sweep.py (which counts what reads as broken pavement) and
kerb-rows.py (which lays the kerbstones where the drawn ground changes).

  ground = Ground('copenhagen')
  for kx, kz, x0, z0, n, cls in ground.cells(): ...   # 300 m cells with 20 m of margin; cls[row = z, column = x]
"""
import gzip, json, math
import numpy as np, cv2, shapely

RES, TILE, PAD = .25, 300.0, 20.0
BARE, PAVING, ROAD, TRACK, HOUSE, WATER, SETTS, GREEN = range(8)
srgb = lambda h: [((v / 255) / 12.92 if v / 255 <= .04045 else ((v / 255 + .055) / 1.055) ** 2.4) for v in bytes.fromhex(h)]
TRACK_RGB = np.array(srgb('c8b8a5'), np.float32)

def read(path):
    raw = open(path, 'rb').read()
    return gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw

def rings(items, skip=()):
    out = []
    for p in items:
        r = p.get('rings')
        if r and len(r[0]) > 2 and p.get('kind') not in skip: out.append(np.asarray(r[0], float))
    return out

class Ground:
    def __init__(self, cid, sett_roads=False):  # sett_roads: a carriageway drawn as setts in the road layer counts as SETTS (bike-lines.py); kerb-rows.py and ground-sweep.py leave it PAVING, as before
        self.root = f'public/cities/{cid}/'
        self.city = city = json.loads(read(self.root + 'city.pack')); self.extent = city['extent']
        self.tiles = {}
        for rec in json.load(open(self.root + 'surface-index.json')):
            a = np.frombuffer(read(self.root + rec['file'] + '.pack'), np.float32).reshape(-1, 6); a = a[:len(a) // 3 * 3].reshape(-1, 3, 6)
            y = a[:, 0, 1]; a = a[np.abs(y - .095) > 1e-4]; y = a[:, 0, 1]  # not the paint
            cls = np.full(len(a), PAVING, np.uint8)
            cls[y < .04] = GREEN
            cls[(y > .065) & (y < .0715) & (a[:, 0, 3] < .35)] = ROAD  # the ground shader's asphalt; pale in that band is an island
            cls[(y > .0715) & (y < .075)] = SETTS
            if sett_roads: cls[(y > .065) & (y < .0715) & (a[:, 0, 3] >= .35) & (a[:, 0, 3] < .55)] = SETTS  # the ground shader's setts in the road band
            cls[y > .08] = HOUSE  # the ground under a house
            cls[np.all(np.abs(a[:, 0, 3:] - TRACK_RGB) < 2e-3, axis=1) & (y > .049) & (y < .0525)] = TRACK
            self.tiles[rec['file']] = (a[:, :, [0, 2]].astype(np.float64), y, cls)
        self.houses, self.water = rings(city['buildings'], ('roof', 'bridge', 'carport', 'construction')), rings(city['water'])
        boxes = lambda rs: shapely.STRtree([shapely.box(*r.min(0), *r.max(0)) for r in rs])
        self.house_tree, self.water_tree = boxes(self.houses), boxes(self.water)

    def cells(self):
        n_side = math.ceil(self.extent / TILE)
        for kx in range(-n_side, n_side):
            for kz in range(-n_side, n_side):
                x0, z0 = kx * TILE - PAD, kz * TILE - PAD; N = int((TILE + 2 * PAD) / RES)
                near = [self.tiles[f] for f in (f'surfaces/{kx + i}_{kz + j}.bin' for i in (-1, 0, 1) for j in (-1, 0, 1)) if f in self.tiles]
                if not near: continue
                cls = np.zeros((N, N), np.uint8)
                frame = shapely.box(x0, z0, x0 + N * RES, z0 + N * RES)
                px = lambda r: np.round((r - (x0, z0)) / RES * 16).astype(np.int32)  # cv2: sub-pixel corners, shift 4
                for i in self.water_tree.query(frame):  # clipped to the frame: cv2 loses a polygon that runs kilometres past the picture (the harbour)
                    for g in shapely.get_parts(shapely.make_valid(shapely.Polygon(self.water[i])).intersection(frame)):
                        if g.geom_type == 'Polygon' and g.area > .1: cv2.fillPoly(cls, [px(np.asarray(g.exterior.coords))], WATER, shift=4)
                t = np.concatenate([n[0] for n in near]); y = np.concatenate([n[1] for n in near]); c = np.concatenate([n[2] for n in near])
                inb = (t[:, :, 0].max(1) > x0) & (t[:, :, 0].min(1) < x0 + N * RES) & (t[:, :, 1].max(1) > z0) & (t[:, :, 1].min(1) < z0 + N * RES)
                t, y, c = t[inb], y[inb], c[inb]
                if not len(t): continue
                for level in np.unique(np.round(y, 5)):  # lowest first: the top layer is what shows
                    at = np.round(y, 5) == level
                    for k in np.unique(c[at]): cv2.fillPoly(cls, list(px(t[at & (c == k)])), int(k), shift=4)
                hi = self.house_tree.query(frame)
                if len(hi): cv2.fillPoly(cls, [px(self.houses[i]) for i in hi], HOUSE, shift=4)
                yield kx, kz, x0, z0, N, cls
