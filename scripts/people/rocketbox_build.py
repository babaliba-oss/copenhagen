# People from the Microsoft Rocketbox avatar library (MIT, Copyright (c) 2020 Microsoft,
# github.com/microsoft/Microsoft-Rocketbox) as walkers: X_F01 ... X_M20 (thirty of its forty adults) and their clips.
#   1. FBX2glTF --binary (npm fbx2gltf) on Assets/Avatars/Adults/<A>/Export/<A>.fbx      -> <raw>/<A>.glb
#      and on Assets/Animations/all_animations_max_motextr_{xy,static}/<clip>.max.fbx      -> <raw>/anim/<clip>.glb
#   2. python3 -I scripts/people/rocketbox_build.py <raw> <Assets> <out>
#   3. gzip -9 -n each <out>/*.glb into public/models/people
# A character: the avatar's own skeleton (3ds Max Biped, 80 bones, names "Bip01 ..."), its three parts (body, head,
# and the hair cards and lashes with see-through texels) as ONE skinned mesh with ONE picture: the three 2048 px
# colour pictures laid into a 1024 px sheet (WebP with alpha, EXT_texture_webp), the texture coordinates moved to
# match. Nothing else is changed: no vertex is moved, no bone renamed.
# The clips (anims_xf.glb for the women, anims_xm.glb for the men: every woman has one skeleton, every man another):
# Walk, Run, Idle, Wave from the library's own motion capture, on a fixed time grid. Walk and Run are made to play in
# place (the library's files carry the walker forward on Bip01) and to last as long as the game's speed for them
# takes (1.25 m/s walking, 3.4 m/s running: skinned-people.js timeScale), so the feet do not slide.
import sys, os, json, struct, io, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ppl_glb as G
from PIL import Image
RAW, ASSETS, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/', sys.argv[3].rstrip('/') + '/'
os.makedirs(OUT, exist_ok=True)
SHEET, PAD = 1024, 2
RECT = {'body': (0, 0, 704, 1024), 'head': (704, 0, 320, 512), 'opacity': (704, 512, 320, 512)}  # x, y, w, h in the sheet
PEOPLE = [('X_F01', 'Female_Adult_01'), ('X_F04', 'Female_Adult_04'), ('X_F07', 'Female_Adult_07'), ('X_F09', 'Female_Adult_09'),
          ('X_F14', 'Female_Adult_14'), ('X_M03', 'Male_Adult_03'), ('X_M04', 'Male_Adult_04'), ('X_M07', 'Male_Adult_07'),
          ('X_M12', 'Male_Adult_12'), ('X_M17', 'Male_Adult_17')]
# Twenty more (round 80; "Twenty more people from the same Microsoft library: yes", Daniel, 29 Dec 2026): thirty in all.
PEOPLE += [('X_F%02d' % n, 'Female_Adult_%02d' % n) for n in (2, 3, 5, 6, 8, 11, 12, 13, 15, 17)] + [('X_M%02d' % n, 'Male_Adult_%02d' % n) for n in (2, 5, 6, 8, 10, 11, 13, 14, 18, 20)]
CLIPS = [('Walk', 'walk_neutral', 30, 1.25), ('Run', 'run_neutral', 30, 3.4), ('Idle', 'idle_neutral_01', 10, None), ('Wave', 'wave_01', 15, None)]
MOVES = ('Bip01', 'Bip01 Spine', 'Bip01 L Thigh', 'Bip01 R Thigh', 'Bip01 L Clavicle', 'Bip01 R Clavicle')  # bones whose place moves in a clip (the rest only turn)
COPYRIGHT = 'Microsoft Rocketbox avatar library, Copyright (c) 2020 Microsoft, MIT License. Rebuilt for Grand Tour Copenhagen (scripts/people/rocketbox_build.py).'

class Glb:
    def __init__(s):
        s.j = {'asset': {'version': '2.0', 'generator': 'rocketbox_build.py', 'copyright': COPYRIGHT}, 'accessors': [], 'bufferViews': [], 'buffers': [{}]}
        s.bin = bytearray(); s.seen = {}
    def view(s, data, target=None):
        while len(s.bin) % 4: s.bin.append(0)
        bv = {'buffer': 0, 'byteOffset': len(s.bin), 'byteLength': len(data)}
        if target: bv['target'] = target
        s.bin += data; s.j['bufferViews'].append(bv); return len(s.j['bufferViews']) - 1
    def acc(s, arr, typ, normalized=False, target=None, minmax=False, share=False):
        arr = np.ascontiguousarray(arr); key = (arr.tobytes(), typ, arr.dtype.str) if share else None
        if share and key in s.seen: return s.seen[key]
        ct = {'f4': 5126, 'u1': 5121, 'u2': 5123, 'u4': 5125}[arr.dtype.str[1:]]
        a = {'bufferView': s.view(arr.tobytes(), target), 'componentType': ct, 'count': int(arr.shape[0]), 'type': typ}
        if normalized: a['normalized'] = True
        if minmax: a['min'] = np.atleast_1d(arr.min(0)).astype(float).tolist(); a['max'] = np.atleast_1d(arr.max(0)).astype(float).tolist()
        s.j['accessors'].append(a); i = len(s.j['accessors']) - 1
        if share: s.seen[key] = i
        return i
    def write(s, path):
        while len(s.bin) % 4: s.bin.append(0)
        s.j['buffers'][0]['byteLength'] = len(s.bin)
        js = json.dumps(s.j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
        with open(path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(s.bin)))
            f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
            f.write(struct.pack('<II', len(s.bin), 0x004E4942)); f.write(bytes(s.bin))

def skeleton_nodes(j):  # the file's nodes without its mesh: names, places, turns, children (indices kept)
    out = []
    for n in j['nodes']:
        m = {k: n[k] for k in ('name', 'translation', 'rotation', 'scale', 'children') if k in n}
        out.append(m)
    return out

def inside(P, N, I, reach=.05):
    # Which vertices of the head sit in a hollow (the mouth behind the lips, the nostrils, the back of an eyeball): nine
    # rays, the normal and eight around it, all stopped by the head itself within `reach`. Their triangles are put last
    # and counted (the primitive's extras.inner): the far version of a baked figure leaves them out, or a thinned-out
    # lip lets the dark of the mouth show on the face (skinned-people.js farVersion).
    a, b, c = P[I[:, 0]].astype('f8'), P[I[:, 1]].astype('f8'), P[I[:, 2]].astype('f8'); e1, e2 = b - a, c - a
    n = N.astype('f8'); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    t1 = np.cross(n, np.where(np.abs(n[:, :1]) < .9, [[1., 0, 0]], [[0, 1., 0]])); t1 /= np.linalg.norm(t1, axis=1, keepdims=True); t2 = np.cross(n, t1)
    dirs = [n] + [n * .64 + (t1 * np.cos(k * np.pi / 4) + t2 * np.sin(k * np.pi / 4)) * .77 for k in range(8)]
    hit_all = np.ones(len(P), bool)
    for d in dirs:
        d = d / np.linalg.norm(d, axis=1, keepdims=True); o = P.astype('f8') + n * 4e-4; hit = np.zeros(len(P), bool)
        for s0 in range(0, len(P), 400):
            O, D = o[s0:s0 + 400, None, :], d[s0:s0 + 400, None, :]
            pv = np.cross(D, e2[None]); det = (e1[None] * pv).sum(2); ok = np.abs(det) > 1e-12; inv = np.where(ok, 1 / np.where(ok, det, 1), 0)
            tv = O - a[None]; u = (tv * pv).sum(2) * inv; qv = np.cross(tv, e1[None]); v = (D * qv).sum(2) * inv; t = (e2[None] * qv).sum(2) * inv
            hit[s0:s0 + 400] = (ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 1e-4) & (t < reach)).any(1)
        hit_all &= hit
    return hit_all

def part_of(material_name):
    for k in RECT:
        if material_name.endswith('_' + k): return k
    raise SystemExit('unknown part: ' + material_name)

def character(name, avatar):
    j, b = G.load(RAW + avatar + '.glb')
    assert len(j['meshes']) == 1 and len(j['skins']) == 1, avatar
    tex = ASSETS + 'Avatars/Adults/' + avatar + '/Textures/'
    code = [f for f in os.listdir(tex) if f.endswith('_body_color.tga')][0][:-len('_body_color.tga')]
    sheet = Image.new('RGBA', (SHEET, SHEET), (0, 0, 0, 255)); P, N, UV, J, W, I = [], [], [], [], [], []; base = 0; looks = {}; inner = 0
    for pr in sorted(j['meshes'][0]['primitives'], key=lambda pr: part_of(j['materials'][pr['material']]['name']) == 'head'):  # the head last: its hollows end the list
        part = part_of(j['materials'][pr['material']]['name']); x0, y0, w, h = RECT[part]
        im = Image.open(tex + code + '_' + part + '_color.tga')
        im = im.convert('RGBA') if part == 'opacity' else im.convert('RGB').convert('RGBA')
        small = im.resize((w, h), Image.LANCZOS); sheet.paste(small, (x0, y0))
        p = G.acc(j, b, pr['attributes']['POSITION']).astype('f4'); n = G.acc(j, b, pr['attributes']['NORMAL']).astype('f4')
        uv = G.acc(j, b, pr['attributes']['TEXCOORD_0']).astype('f8'); jo = G.acc(j, b, pr['attributes']['JOINTS_0'], dequant=False)
        we = G.acc(j, b, pr['attributes']['WEIGHTS_0']).astype('f8'); idx = G.acc(j, b, pr['indices'], dequant=False).reshape(-1)
        uv = np.clip(uv, 0, 1); u = (x0 + PAD + uv[:, 0] * (w - 2 * PAD)) / SHEET; v = (y0 + PAD + uv[:, 1] * (h - 2 * PAD)) / SHEET
        we = we / np.maximum(we.sum(1, keepdims=True), 1e-9); w8 = np.floor(we * 255 + .5).astype(int)
        w8[np.arange(len(w8)), we.argmax(1)] += 255 - w8.sum(1)  # the four add up to 255 exactly
        jo = np.where(w8 > 0, jo, 0)
        if part == 'head':
            tri = idx.reshape(-1, 3); hollow = inside(p, n, tri); deep = hollow[tri].all(1); inner = int(deep.sum()); idx = np.concatenate([tri[~deep], tri[deep]]).reshape(-1)
        P.append(p); N.append(n); UV.append(np.stack([u, v], 1)); J.append(jo.astype('u1')); W.append(w8.astype('u1')); I.append(idx + base); base += len(p)
        px = np.asarray(small.convert('RGB'), 'f4'); a = np.asarray(small)[:, :, 3]
        cu = np.clip((uv[:, 0] * (w - 1)).astype(int), 0, w - 1); cv = np.clip((uv[:, 1] * (h - 1)).astype(int), 0, h - 1)
        looks[part] = (p, px[cv, cu], a[cv, cu])
    P, N, UV, J, W, I = np.concatenate(P), np.concatenate(N), np.concatenate(UV), np.concatenate(J), np.concatenate(W), np.concatenate(I)
    buf = io.BytesIO(); sheet.save(buf, 'WEBP', quality=84, method=6); webp = buf.getvalue()
    g = Glb(); g.j['extensionsUsed'] = ['EXT_texture_webp']; g.j['extensionsRequired'] = ['EXT_texture_webp']
    g.j['images'] = [{'bufferView': g.view(webp), 'mimeType': 'image/webp'}]
    g.j['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}]
    g.j['textures'] = [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': 0}}}]
    g.j['materials'] = [{'name': name, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': .86}, 'alphaMode': 'MASK', 'alphaCutoff': .5, 'doubleSided': True}]
    attrs = {'POSITION': g.acc(P, 'VEC3', target=34962, minmax=True), 'NORMAL': g.acc(N, 'VEC3', target=34962),
             'TEXCOORD_0': g.acc(np.floor(UV * 65535 + .5).astype('u2'), 'VEC2', normalized=True, target=34962),
             'JOINTS_0': g.acc(J, 'VEC4', target=34962), 'WEIGHTS_0': g.acc(W, 'VEC4', normalized=True, target=34962)}
    g.j['meshes'] = [{'name': name, 'primitives': [{'attributes': attrs, 'indices': g.acc(I.astype('u2' if len(P) < 65536 else 'u4'), 'SCALAR', target=34963), 'material': 0, 'extras': {'inner': inner, 'head': [RECT['head'][0] / SHEET, RECT['head'][1] / SHEET, (RECT['head'][0] + RECT['head'][2]) / SHEET, (RECT['head'][1] + RECT['head'][3]) / SHEET]}}]}]  # head: where the head is drawn in the sheet (u0, v0, u1, v1)
    nodes = skeleton_nodes(j); mi = [i for i, n in enumerate(j['nodes']) if 'mesh' in n][0]
    nodes[mi]['mesh'] = 0; nodes[mi]['skin'] = 0; nodes[mi]['name'] = name
    sk = j['skins'][0]; ibm = G.acc(j, b, sk['inverseBindMatrices']).astype('f4')
    g.j['skins'] = [{'joints': sk['joints'], 'inverseBindMatrices': g.acc(ibm, 'MAT4')}]
    g.j['nodes'] = nodes; g.j['scenes'] = [{'nodes': j['scenes'][0]['nodes']}]; g.j['scene'] = 0
    g.write(OUT + name + '.glb')
    # the look of the plain figure that stands in for this character when it runs or falls (people-looks.js MODEL_LOOKS):
    # the picture's colours at the vertices, by height (the mesh is z up, in metres)
    hexc = lambda c: '#%02x%02x%02x' % tuple(int(round(x)) for x in c)
    bp, bc, _ = looks['body']; hp, hc, _ = looks['head']; top = max(bp[:, 2].max(), hp[:, 2].max())
    band = lambda p, c, lo, hi, keep=None: np.median(c[(p[:, 2] >= lo * top) & (p[:, 2] < hi * top) & (True if keep is None else keep)], 0)
    hair = np.median(looks['opacity'][1][looks['opacity'][2] > 128], 0) if 'opacity' in looks and (looks['opacity'][2] > 128).sum() > 20 else band(hp, hc, .955, 1.01)
    look = {'hair': hexc(hair), 'shirt': hexc(band(bp, bc, .62, .78, np.abs(bp[:, 0]) < .16)), 'trousers': hexc(band(bp, bc, .22, .42)), 'shoes': hexc(band(bp, bc, 0, .035)),
            'skin': hexc(band(hp, hc, .885, .93, hp[:, 1] < np.median(hp[:, 1])))}
    print(f"{name}: {len(P)} vertices, {len(I) // 3} triangles ({inner} in the head's hollows), {len(sk['joints'])} bones, sheet {len(webp) // 1024} kB, file {os.path.getsize(OUT + name + '.glb') // 1024} kB, {top:.2f} m  look {json.dumps(look)}")
    return j

def sample_quat(t, q, grid):
    q = q.copy()
    for i in range(1, len(q)):
        if np.dot(q[i], q[i - 1]) < 0: q[i] = -q[i]
    out = np.stack([np.interp(grid, t, q[:, k]) for k in range(4)], 1)
    return (out / np.linalg.norm(out, axis=1, keepdims=True)).astype('f4')

def clips(sex, ref):
    names = [n.get('name') for n in ref['nodes']]; rest = {n.get('name'): np.array(n.get('rotation', [0, 0, 0, 1.]), 'f8') for n in ref['nodes']}
    g = Glb(); g.j['nodes'] = [n for n in skeleton_nodes(ref)]; g.j['scenes'] = [{'nodes': ref['scenes'][0]['nodes']}]; g.j['scene'] = 0; g.j['animations'] = []
    for cname, src, fps, speed in CLIPS:
        j, b = G.load(RAW + 'anim/' + sex + '_' + src + '.glb'); an = j['animations'][0]; cn = [n.get('name') for n in j['nodes']]
        rot, tra = {}, {}; T = 0
        for c in an['channels']:
            nm = cn[c['target']['node']]; s = an['samplers'][c['sampler']]
            t = G.acc(j, b, s['input']).reshape(-1).astype('f8'); v = G.acc(j, b, s['output']).astype('f8'); T = max(T, t[-1])
            if c['target']['path'] == 'rotation': rot[nm] = (t, v)
            elif c['target']['path'] == 'translation': tra[nm] = (t, v)
        n = max(2, int(round(T * fps)) + 1); grid = np.linspace(0, T, n); scale = 1.; dist = 0
        if speed:  # in place, and as long as the game's speed for it takes
            t, v = tra['Bip01']; d = v[-1] - v[0]; dist = float(np.hypot(d[0], d[2])); scale = (dist / speed) / T
        times = (grid * scale).astype('f4'); ti = g.acc(times, 'SCALAR', minmax=True, share=True); t0 = g.acc(times[:1], 'SCALAR', minmax=True, share=True)
        samplers, channels = [], []
        def add(node, path, vals, typ):
            const = np.abs(vals - vals[0]).max() < 2e-4
            samplers.append({'input': t0 if const else ti, 'output': g.acc(vals[:1] if const else vals, typ), 'interpolation': 'LINEAR'})
            channels.append({'sampler': len(samplers) - 1, 'target': {'node': node, 'path': path}})
        for ni, nm in enumerate(names):
            if nm not in cn or 'mesh' in ref['nodes'][ni] or nm in ('RootNode', 'Bip01 Footsteps'): continue
            if nm in rot: add(ni, 'rotation', sample_quat(rot[nm][0], rot[nm][1], grid), 'VEC4')
            else:
                q = np.array(j['nodes'][cn.index(nm)].get('rotation', [0, 0, 0, 1.]), 'f8')
                if min(np.abs(q - rest[nm]).max(), np.abs(q + rest[nm]).max()) > 1e-3: add(ni, 'rotation', q[None].astype('f4'), 'VEC4')  # held in the clip, and not as the character stands (the fingers)
            if nm in MOVES and nm in tra and np.abs(tra[nm][1] - tra[nm][1][0]).max() > .003:
                t, v = tra[nm]; p = np.stack([np.interp(grid, t, v[:, k]) for k in range(3)], 1)
                if speed and nm == 'Bip01': p[:, 0] -= (p[-1, 0] - p[0, 0]) * grid / T; p[:, 2] -= (p[-1, 2] - p[0, 2]) * grid / T
                add(ni, 'translation', p.astype('f4'), 'VEC3')
        g.j['animations'].append({'name': cname, 'samplers': samplers, 'channels': channels})
        print(f"  {sex} {cname}: {src}, {T:.2f} s" + (f", {dist:.2f} m forward, played in {T * scale:.2f} s" if speed else '') + f", {n} keys, {len(channels)} tracks")
    g.write(OUT + 'anims_x' + sex + '.glb'); print(f"anims_x{sex}.glb {os.path.getsize(OUT + 'anims_x' + sex + '.glb') // 1024} kB")

refs = {}
for name, avatar in PEOPLE:
    j = character(name, avatar); refs.setdefault(name[2].lower(), j)
for sex in ('f', 'm'): clips(sex, refs[sex])
