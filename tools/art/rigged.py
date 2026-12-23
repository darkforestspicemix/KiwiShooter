"""One-piece characters: a smooth body with a painted coat, on a skeleton. python rigged.py kiwi cat

Unlike the older models (kiwi.py and critters.py through export.py: rigid parts covered in thousands of cards), these are
a single mesh and a single material. The coat lives in the textures (coat.py) plus a few solid tufts for the outline,
and the mesh bends with its bones. The game moves the bones (src/view3d/motion.ts).
"""
import os
import sys
import time

import bpy
import numpy as np

import export as X
import kit
import kiwi as K
import mats as M
import robot
from coat import Coat, get_attr, lock, raster, relief, set_attr, smooth, spread, unit
from kit import *
from scipy.spatial import cKDTree

A = lambda *v: np.array(v, float)
lin2s = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - 0.055)


def merged(shapes):
    """One sculpt from several: [(sculpt, blend softness where it joins)]."""
    s = Sculpt()
    for sh, k in shapes:
        for i, op in enumerate(sh.ops):
            s.ops.append((*op[:4], k, op[5]) if i == 0 else op)
    return s


def capsule_dist(P, a, b, r):
    ab = b - a
    t = np.clip(((P - a) @ ab) / max(ab @ ab, 1e-9), 0, 1)
    return np.linalg.norm(P - (a + t[:, None] * ab), axis=1) - r


class Rig:
    """bones: {name: (parent, pivot)}; reach: {name: [(from, to, radius)]} says which part of the body each bone moves."""

    def __init__(self, bones, reach, soft=0.07):
        self.bones, self.reach, self.soft = bones, reach, soft
        self.names = list(bones)

    def weights(self, P, only=None):
        w = np.zeros((len(P), len(self.names)))
        use = only or list(self.reach)
        d = np.stack([np.min([capsule_dist(P, A(*a), A(*b), r) for a, b, r in self.reach[n]], 0) for n in use], 1)
        e = np.exp(-(d - d.min(1, keepdims=True)) / self.soft)
        for i, n in enumerate(use):
            w[:, self.names.index(n)] = e[:, i]
        return self.top(w)

    def rigid(self, n, bone):
        w = np.zeros((n, len(self.names)))
        w[:, self.names.index(bone)] = 1
        return w

    @staticmethod
    def top(w, k=4):
        cut = np.sort(w, 1)[:, -k][:, None]
        w = np.where(w >= cut, w, 0)
        w[w < 0.02 * w.max(1, keepdims=True)] = 0
        return w / w.sum(1, keepdims=True)


def lid(c, r, yaw, up=30, slant=0.0, side=1):
    """Upper eyelid: half a shell around the eye. Turning it forward about the eye closes it."""
    V, F = [], []
    nu, nv = 14, 5
    for i in range(nv + 1):
        th = math.pi / 2 * i / nv
        for j in range(nu):
            a = 2 * math.pi * j / nu
            V.append((math.sin(th) * math.cos(a), math.sin(th) * math.sin(a), math.cos(th)))
    V = np.array(V) * r
    F = [[i * nu + j, i * nu + (j + 1) % nu, (i + 1) * nu + (j + 1) % nu, (i + 1) * nu + j] for i in range(nv) for j in range(nu)]
    R = Matrix.Rotation(yaw * side, 3, 'Z') @ Matrix.Rotation(slant * side, 3, 'X') @ Matrix.Rotation(-math.radians(up), 3, 'Y')
    o = mesh_obj('lid', V @ np.array(R).T + np.array(c), F)
    m = o.modifiers.new('t', 'SOLIDIFY')
    m.thickness, m.offset = r * 0.10, 1
    kit._apply(o)
    return o


def unwrap(objs):
    """The tufts bring their own layout; the rest is laid out by angle. Everything is then packed at one scale."""
    t = time.time()
    rest = [o for o in objs if 'lock' not in o.data.attributes]
    X.project(rest)
    print(f'  unwrapped {time.time() - t:.0f}s', flush=True)
    X.select(objs)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in objs:  # some parts deserve more detail
        k = o.get('detail', 1.0)
        if k != 1.0:
            lay = o.data.uv_layers[0].data
            uv = np.empty(len(lay) * 2, np.float32)
            lay.foreach_get('uv', uv)
            lay.foreach_set('uv', uv * k)
    X.select(objs)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, margin=0.0015, shape_method='AABB')
    bpy.ops.object.mode_set(mode='OBJECT')
    print(f'  packed {time.time() - t:.0f}s', flush=True)


def finish(name, items, rig, painter, size):
    """items: [(object, weights)]. painter(object, texels) -> colour (linear), relief or None (smooth), roughness."""
    t0 = time.time()
    for o, w in items:
        gs = [o.vertex_groups.new(name=n) for n in rig.names]
        for g, col in zip(gs, w.T):
            q = np.round(col, 3)
            for val in np.unique(q[q > 0]):
                g.add(np.nonzero(q == val)[0].tolist(), float(val), 'REPLACE')
    # Baking goes object by object, so the many small parts become one first (eyes stay: their pattern is in their own space).
    small = [o for o, _ in items if not o.get('paint') and not o.get('mesh') and not o.name.startswith('eye') and not o.data.materials[0].name.startswith('glow')]
    items = [(o, w) for o, w in items if o not in small[1:]]
    if small:
        X.select(small)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        join(small, 'hard')
    glow = [o for o, _ in items if o.data.materials[0].name.startswith('glow')]
    copies = [o for o, _ in items if o.get('copies')]  # share the texture of the object they name
    objs = [o for o, _ in items if o not in glow and o not in copies]
    bpy.context.view_layer.update()

    def paint(col, nrm, orm):
        for o in objs:
            if not o.get('paint'):
                continue
            tx = raster(o, size, ('lock', 'side'))
            c, n, rough = painter(o, tx)
            j, i = np.divmod(tx['ix'], size)
            if o['paint'] == 'spine':  # drawn once, used by hundreds: no shadows of its own
                orm[j, i, 0] = 1
            ao = orm[j, i, :1]
            col[j, i] = lin2s(c * ao)
            nrm[j, i] = (0.5, 0.5, 1.0) if n is None else n
            orm[j, i, 1], orm[j, i, 2] = rough, 0
            m = np.zeros((size, size), bool)
            m[j, i] = True
            done.append(m)
        m = np.any(done, 0)
        for a in (col, nrm, orm):
            keep = a.copy()
            a[:] = np.where((spread(m[..., None].astype(float), m, 8)[..., 0] > 0)[..., None] & (keep.max(2, keepdims=True) == 0), spread(a, m, 8), keep)
        return col, nrm, orm

    done = []
    print('  layout+bake', name, sum(X.tris(o) for o in objs), 'triangles', flush=True)
    mat = X.bake(objs, name, size, 10, unwrap, paint)
    for o in copies:
        src = next(s for s in objs if s.name == o['copies'])
        one, all_ = (np.empty(len(q.data.loops) * 2, np.float32) for q in (src, o))
        src.data.uv_layers[0].data.foreach_get('uv', one)
        o.data.uv_layers[0].data.foreach_set('uv', np.resize(one, len(all_)))
        o.data.uv_layers[0].name = src.data.uv_layers[0].name
        o.data.materials.clear()
        o.data.materials.append(mat)
    objs += glow + copies
    print(f'  baked {time.time() - t0:.0f}s', flush=True)
    arm = bpy.data.armatures.new('rig')
    ao = link(bpy.data.objects.new('rig', arm))
    X.select([ao])
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for n, (par, p) in rig.bones.items():
        b = arm.edit_bones.new(n)
        b.head, b.tail = Vector(p), Vector(p) + Vector((0, 0, 0.12))  # all bones point up: every joint shares the model's axes
        b.roll = 0
        b.use_deform = True
        if par:
            b.parent = eb[par]
        eb[n] = b
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in objs:
        for a in ('lock', 'side'):
            if a in o.data.attributes:
                o.data.attributes.remove(o.data.attributes[a])
    X.select(objs)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    apart = {}
    for q in objs:
        apart.setdefault(q.get('mesh', 'skin'), []).append(q)
    skins = [join(v, k) for k, v in apart.items()]  # the curled-up ball is a mesh of its own
    for o in skins:
        o.parent = ao
        md = o.modifiers.new('rig', 'ARMATURE')
        md.object = ao
    X.select([*skins, ao])
    path = os.path.join(X.OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True, export_image_format='AUTO', export_tangents=False, export_animations=False, export_skins=True, export_def_bones=False, export_vertex_color='NONE')
    print('exported', name, [X.tris(o) for o in skins], 'triangles', sum(len(o.data.vertices) for o in skins), 'points', f'{os.path.getsize(path) / 1e6:.2f} MB {time.time() - t0:.0f}s', flush=True)


def thin(obj, budget):
    t = X.tris(obj)
    if t > budget:
        m = obj.modifiers.new('d', 'DECIMATE')
        m.ratio = budget / t
        kit._apply(obj)
    for p in obj.data.polygons:
        p.use_smooth = True


def spots(obj, rng, n, where, gap):
    """Evenly spread places for tufts where where(P, N) says so (0..1)."""
    P, N = scatter(obj, n * 30, rng)
    ok = rng.random(len(P)) < where(P, N)
    P, N = P[ok], N[ok]
    keep = []
    for i in range(len(P)):
        if all(np.linalg.norm(P[i] - P[j]) > gap for j in keep):
            keep.append(i)
        if len(keep) >= n:
            break
    return P[keep], N[keep]


# ---------------------------------------------------------------- the kiwi


def kiwi(size=2048):
    rng = np.random.default_rng(11)
    log = lambda m, t=time.time(): print(f'  {time.time() - t:.0f}s {m}', flush=True)
    parts = K.build(0.1, 0.05, plumage=False)
    sh = K.SHAPES
    skinmat = M.vcol(0.8, 0.0, 40.0, 'skin')
    elL, haL, elR, haR = (0.08, 1.02, 1.22), (0.58, 0.98, 1.12), tuple(robot.E), tuple(robot.H)
    knee = lambda y: (0.16, 0.45 * y, 0.60)
    bones = {
        'hips': (None, (-0.03, 0, 1.02)), 'chest': ('hips', (0, 0, 1.32)), 'neck': ('chest', (0.10, 0, 1.88)), 'head': ('neck', (0.20, 0, 2.10)),
        'jaw': ('head', (0.84, 0, 2.15)), 'crest': ('head', (0.15, 0, 2.62)), 'lidL': ('head', (0.735, 0.262, 2.305)), 'lidR': ('head', (0.735, -0.262, 2.305)),
        'ribL1': ('head', (-0.14, 0.02, 2.56)), 'ribL2': ('ribL1', (-0.42, 0.13, 2.60)), 'ribR1': ('head', (-0.14, -0.02, 2.56)), 'ribR2': ('ribR1', (-0.40, -0.13, 2.60)),
        'armL': ('chest', (0.02, 0.60, 1.70)), 'foreL': ('armL', elL), 'handL': ('foreL', haL),
        'armR': ('chest', tuple(robot.S)), 'foreR': ('armR', elR), 'handR': ('foreR', haR),
    }
    for s, y in (('L', 1), ('R', -1)):
        bones['thigh' + s] = ('hips', (-0.05, 0.36 * y, 0.95))
        bones['shin' + s] = ('thigh' + s, knee(y))
        bones['foot' + s] = ('shin' + s, (-0.04, 0.48 * y, 0.22))
    reach = {
        'hips': [((-0.05, 0, 0.95), (-0.12, 0, 1.12), 0.60)], 'chest': [((0.02, 0, 1.55), (0.08, 0, 1.72), 0.56)], 'neck': [((0.14, 0, 2.02), (0.16, 0, 2.05), 0.46)],
        'head': [((0.35, 0, 2.30), (0.40, 0, 2.36), 0.46)],
        'armL': [((0.02, 0.66, 1.66), elL, 0.22)], 'foreL': [(elL, haL, 0.17)],
    }
    rig = Rig(bones, reach)

    log('parts')
    # Everything worn close to the body presses the plumage flat around it.
    worn = [o for o in parts['body'] if o.name.startswith(('bandolier', 'belt', 'strap2'))] + [o for o in parts['head'] if o.name.startswith('band')]
    worn_pts = cKDTree(np.concatenate([get_mesh(o)[0] for o in worn]))
    gap = lambda P: worn_pts.query(P, workers=-1)[0]
    eye_c = A(0.755, 0.262, 2.31)
    eye_d = lambda P: np.linalg.norm(np.stack([P[:, 0] - eye_c[0], np.abs(P[:, 1]) - eye_c[1], P[:, 2] - eye_c[2]], 1), axis=1)
    beak_d = lambda P: np.linalg.norm((P - A(0.98, 0, 2.17)) * A(1, 1, 1), axis=1)
    arm_t = lambda P: np.where(np.abs(P[:, 1]) > 0.80, np.clip((P[:, 0] - 0.10) / 0.45, 0, 1), 0)  # along the forearm
    onhead = lambda P: smooth(P[:, 2], 1.95, 2.15) * (np.abs(P[:, 1]) < 0.62)
    back = lambda P: smooth(P[:, 0], 0.55, 0.0)

    body = merged([(sh['body'], 0.12), (sh['head'], 0.24), (sh['armL'], 0.13)]).mesh('coat', 0.026, skinmat)

    log('body')

    def length(P):
        h = onhead(P)
        face = np.minimum(eye_d(P), beak_d(P))
        lh = 0.13 + 0.15 * smooth(face, 0.10, 0.55)
        lb = 0.30 + 0.06 * back(P) * (P[:, 2] < 1.5)
        lb = np.where(np.abs(P[:, 1]) > 0.72, 0.22, lb)
        return lh * h + lb * (1 - h)

    def flow(P, N):
        h = onhead(P)[:, None]
        fh = unit(P - A(1.30, 0, 2.22)) + A(0, 0, -0.25) * (P[:, 2:3] < 2.45)
        fb = np.stack([-0.30 - 0.30 * (P[:, 0] < 0.2), 0.22 * np.sign(P[:, 1]) * (np.abs(P[:, 1]) > 0.1), -np.ones(len(P))], 1)
        return unit(fh) * h + unit(fb) * (1 - h)

    def high(P):
        flat = smooth(gap(P), 0.02, 0.13) * smooth(eye_d(P), 0.10, 0.20) * smooth(beak_d(P), 0.10, 0.24)
        return (0.026 + 0.17 * length(P)) * (0.18 + 0.82 * flat) * (1 - 0.8 * arm_t(P))

    coat = Coat(body, rng, length, flow, high, aspect=0.66)
    coat.shape(body, 0.6, lambda P: 0.030 * smooth(gap(P), 0.03, 0.18) * smooth(eye_d(P), 0.12, 0.25) * smooth(beak_d(P), 0.12, 0.3))
    log(f'{coat.n} clumps')
    skin_v, _, skin_n = get_mesh(body)
    near = cKDTree(skin_v)
    thin(body, 9000)

    # Solid tufts where the outline needs them.
    tufts = []

    def tuft(P, N, D, L, W, **kw):
        o = lock(P, N, D, L, W, rng, **kw)
        o.data.materials.append(skinmat)
        tufts.append((o, P))
        return o
    # crest, over and behind the headband
    P, N = spots(body, rng, 70, lambda P, N: (P[:, 2] > 2.66) * (N[:, 2] > 0.2) * (gap(P) > 0.07), 0.085)
    k = smooth(P[:, 0], 0.75, -0.05)
    crest = tuft(P, N, np.stack([-1 + 0 * P[:, 0], P[:, 1] * 0.7, 0.25 + 0 * P[:, 0]], 1), 0.22 + 0.16 * k * rng.random(len(P)) + 0.08 * k, 0.15 + 0.03 * k, lift=0.85 + 0.0 * k, curl=0.75)
    # nape and cheeks
    P, N = spots(body, rng, 44, lambda P, N: (P[:, 2] > 1.98) * (P[:, 2] < 2.36) * (P[:, 0] < 0.42) * (np.abs(P[:, 1]) < 0.6) * (gap(P) > 0.10), 0.115)
    tuft(P, N, np.stack([-0.7 + 0 * P[:, 0], P[:, 1] * 0.5, -0.8 + 0 * P[:, 0]], 1), 0.26 + 0.10 * rng.random(len(P)), np.full(len(P), 0.17), lift=0.24, curl=0.16)
    # shoulders and elbows
    P, N = spots(body, rng, 34, lambda P, N: (np.abs(P[:, 1]) > 0.74) * (P[:, 0] < 0.22) * (N[:, 0] < 0.35) * (P[:, 2] > 1.05) * (gap(P) > 0.08) * (np.linalg.norm(P - robot.S, axis=1) > 0.42), 0.12)
    tuft(P, N, np.stack([-0.45 + 0 * P[:, 0], np.sign(P[:, 1]) * 0.25, -np.ones(len(P))], 1), 0.24 + 0.08 * rng.random(len(P)), np.full(len(P), 0.16), lift=0.24, curl=0.18)
    # rump and hem, over the trousers
    P, N = spots(body, rng, 40, lambda P, N: (P[:, 2] < 1.00) * (P[:, 2] > 0.70) * (np.abs(P[:, 1]) < 0.7) * (N[:, 2] > -0.75), 0.15)
    tuft(P, N, np.stack([-0.35 * (P[:, 0] < 0.1) + 0.0, 0 * P[:, 0], -np.ones(len(P))], 1), 0.24 + 0.10 * rng.random(len(P)), np.full(len(P), 0.18), lift=0.30, curl=0.35)

    dark, mid, warm, tip, cream = A(0.040, 0.018, 0.009), A(0.150, 0.064, 0.024), A(0.300, 0.140, 0.050), A(0.46, 0.26, 0.11), A(0.74, 0.55, 0.34)

    def belly(P):
        a = np.abs(np.arctan2(P[:, 1], P[:, 0] - 0.02))
        chest = smooth(a, 1.00, 0.72) * (P[:, 0] > 0.1) * (np.abs(P[:, 1]) < 0.66) * smooth(P[:, 2], 2.06, 1.98)
        throat = smooth(P[:, 2], 2.18, 2.08) * smooth(P[:, 0], 0.15, 0.40) * (np.abs(P[:, 1]) < 0.6)
        return np.maximum(chest, throat)

    def plumage(P, root, a, c, tone, base):
        """root: where the clump grows (one clump, one colour); a, c: place along and across it."""
        m = 0.50 + 0.42 * fbm(root, 1.7, 2, 5) + 0.17 * tone - 0.16 * smooth(root[:, 2], 1.9, 1.0) * (root[:, 0] < 0.2) + 0.12 * onhead(root)
        m = np.clip(m, 0, 1)[:, None]
        col = np.where(m < 0.5, dark + (mid - dark) * m * 2, mid + (warm - mid) * (m - 0.5) * 2)
        w = smooth(belly(root) + 0.10 * tone, 0.35, 0.65)[:, None]
        cr = cream * (0.84 + 0.14 * np.clip(tone, -1.5, 1.5))[:, None] * A(1, 0.97, 0.92)
        col = col * (1 - w) + cr * w
        brow = smooth(np.abs(P[:, 2] - (2.36 + 0.36 * np.abs(P[:, 1]))), 0.085, 0.04) * smooth(P[:, 0], 0.50, 0.62) * smooth(np.abs(P[:, 1]), 0.05, 0.10)
        col = col * (1 - 0.72 * brow[:, None])
        # Shade into the overlap at the root, light catching the tips, a fine dark outline along the sides.
        deep = 0.36 + 0.64 * smooth(a, 0.02, 0.50)
        edge = 1 - 0.38 * smooth(np.abs(c), 0.62, 1.0) * smooth(a, 0.1, 0.5)
        tipc = np.where(w > 0.5, cream * 1.18, tip)
        t = (smooth(a, 0.62, 1.0) * (0.42 + 0.12 * tone).clip(0, 0.8) * (1 - 0.6 * np.abs(c)))[:, None]
        streak = 1 + 0.11 * np.sin(c * 11 + base * 7) + 0.06 * np.sin(c * 23 + base * 3)
        col = col * (deep * edge * streak)[:, None]
        return np.clip(col * (1 - t) + tipc * t, 0, 1)

    def painter(o, tx):
        P, N = tx['P'], tx['N']
        if o['paint'] == 'coat':
            _, a, c, j = coat.at(P, N)
            col = plumage(P, coat.P[j], a, c, coat.tone[j], coat.phase[j])
            bare = smooth(arm_t(P), 0.35, 0.55)[:, None]
            col = col * (1 - bare) + A(0.17, 0.095, 0.06) * bare
            n = relief(lambda p, q: coat.at(p, q)[0], tx)
            return col, n, 0.86
        if o['paint'] == 'lid':
            return np.tile(A(0.085, 0.040, 0.020), (len(P), 1)) * (0.8 + 0.3 * fbm(P, 30, 2, 3))[:, None], None, 0.6
        roots, tones = extra[o.name]
        a, i, c = tx['extra'][0].T
        i = np.clip(np.round(i).astype(int), 0, len(roots) - 1)
        col = plumage(P * 0 + roots[i], roots[i], 0.25 + 0.75 * a, c * 0.8, tones[i], tones[i])
        f = lambda c: 0.5 + 0.5 * np.sin(c * 10 + tones[i] * 3)
        quill = 1 - 0.25 * smooth(np.abs(c), 0.16, 0.05)
        return col * ((0.80 + 0.30 * f(c)) * quill)[:, None], None, 0.86

    log('tufts')
    items = []
    body['paint'] = 'coat'
    items.append((body, rig.weights(get_mesh(body)[0])))
    extra = {}
    for o, roots in tufts:
        o['paint'] = 'lock'
        extra[o.name] = (roots, rng.normal(0, 0.9, len(roots)))
        lk = get_attr(o.data, 'lock')
        w = rig.weights(roots)[lk[:, 1].astype(int)]
        if o is crest:
            f = (0.75 * smooth(lk[:, 0], 0.1, 0.9))[:, None]
            w = w * (1 - f) + rig.rigid(len(w), 'crest') * f
        items.append((o, w))
    for y, s in ((1, 'L'), (-1, 'R')):
        l = lid((0.735, 0.262 * y, 2.305), 0.112 * 1.07, 0.72, 26, 0.42, y)
        l.data.materials.append(skinmat)
        l['paint'], l['detail'] = 'lid', 0.8
        items.append((l, rig.rigid(len(l.data.vertices), 'lid' + s)))

    # Hard and worn parts keep their materials and follow a bone (or the skin beneath them).
    drop = {id(body)}
    hard = []
    beaks, tails, lids = 0, 0, 0
    for node, objs in parts.items():
        for o in objs:
            nm = o.name.split('.')[0]
            if nm in ('body', 'head', 'arm', 'fern') or node == 'armR':
                bpy.data.objects.remove(o)
                continue
            if nm == 'lid':
                lids += 1
                if lids % 2 == 1:  # the new upper lid replaces it
                    bpy.data.objects.remove(o)
                    continue
            if o.modifiers:
                kit._apply(o)
            hard.append((node, nm, o))
    X.decimate([o for _, nm, o in hard if nm == 'fist'], 1600)  # or the fingers melt together
    X.decimate([o for _, nm, o in hard if nm != 'fist'], 7400)
    metal = robot.arm()
    X.decimate([o for v in metal.values() for o in v], 6000)
    for bone, objs in metal.items():
        for o in objs:
            if o.modifiers:
                kit._apply(o)
            hard.append(('robot', bone, o))
    for node, nm, o in hard:
        v = get_mesh(o)[0]
        n = len(v)
        side = node[-1]
        if node == 'robot':
            w = rig.rigid(n, nm)
        elif node == 'body':
            q = v if nm in ('bandolier', 'belt', 'strap2') else np.tile(v.mean(0), (n, 1))
            w = rig.weights(skin_v[near.query(q)[1]])
        elif node == 'head':
            if nm == 'beak':
                beaks += 1
                w = rig.rigid(n, 'head' if beaks == 1 else 'jaw')
            elif nm == 'tail':
                s = 'L' if tails == 0 else 'R'
                tails += 1
                d = np.linalg.norm(v - A(*bones['rib%s1' % s][1]), axis=1)
                f1, f2 = smooth(d, 0.0, 0.12)[:, None], smooth(d, 0.18, 0.40)[:, None]
                w = rig.rigid(n, 'head') * (1 - f1) + (rig.rigid(n, f'rib{s}1') * (1 - f2) + rig.rigid(n, f'rib{s}2') * f2) * f1
            else:
                w = rig.rigid(n, 'head')
        elif node == 'armL':
            w = rig.rigid(n, 'handL' if nm == 'fist' else 'foreL')
        else:
            y = 1 if side == 'L' else -1
            if nm == 'trouser':
                f = smooth(v[:, 2] - 0.12 * (v[:, 0] - 0.1), 0.72, 0.48)[:, None]
                w = rig.rigid(n, 'thigh' + side) * (1 - f) + rig.rigid(n, 'shin' + side) * f
            elif nm == 'foot':
                f = smooth(v[:, 2], 0.30, 0.17)[:, None]
                w = rig.rigid(n, 'shin' + side) * (1 - f) + rig.rigid(n, 'foot' + side) * f
            elif nm == 'claw':
                w = rig.rigid(n, 'foot' + side)
            elif nm == 'cuff':
                w = rig.rigid(n, 'shin' + side)
            else:  # knee pads ride between thigh and shin
                w = rig.rigid(n, 'thigh' + side) * 0.5 + rig.rigid(n, 'shin' + side) * 0.5
        if nm == 'eye':
            o['detail'] = 1.5
        items.append((o, w))
    finish('kiwi', items, rig, painter, size)


# ---------------------------------------------------------------- four legs


def four_legs(name, p, size, seed=3):
    """Any animal on four paws, from its measurements. All share one set of bone names, so the game animates them alike."""
    rng = np.random.default_rng(seed)
    log = lambda m, t=time.time(): print(f'  {time.time() - t:.0f}s {m}', flush=True)
    skinmat = M.vcol(0.8, 0.0, 40.0, 'skin')
    hc, hr = A(*p['head']), p['hr']
    J = {k: A(*v) for k, v in p['joints'].items()}
    flip = A(1, -1, 1)
    sides = (('L', A(1, 1, 1)), ('R', flip))
    tailp = [A(*q) for q in p['tail']]
    bones = {'hips': (None, J['hips']), 'spine': ('hips', J['spine']), 'chest': ('spine', J['chest']), 'neck': ('chest', J['neck']), 'head': ('neck', J['skull']), 'jaw': ('head', J['jaw'])}
    for i, q in enumerate(tailp[:4]):
        bones[f'tail{i + 1}'] = ('hips' if i == 0 else f'tail{i}', q)
    for s, m in sides:
        bones['ear' + s] = ('head', J['ear'] * m)
        bones['lid' + s] = ('head', J['eye'] * m)
        for par, chain in (('chest', ('upper', 'lower', 'paw')), ('hips', ('thigh', 'shin', 'hock', 'toes'))):
            for k in chain:
                bones[k + s] = (par, J[k] * m)
                par = k + s
    bones.update(p.get('bones', {}))
    toes, claws = p.get('toes', (-0.6, -0.2, 0.2, 0.6)), p.get('claws', 0.12)
    # Standing on its hind legs: the forepaws are hands, held up instead of planted on the ground.
    hands, legz, arm = p.get('hands'), p.get('legz', J['lower'][2]), p.get('arm', 1.0)
    foot = lambda k, c, z: c if hands and k == 'paw' else A(c[0], c[1], z)
    size_of = lambda k: p['paw'] * (hands or 1.0) if k == 'paw' else p['paw']

    # --- one sculpt for the whole animal ---
    b = Sculpt()
    for c, r in p['torso']:
        b.ell(c, r, k=0.22)
    b.cap(J['neck'], hc - A(hr * 0.35, 0, 0.05), p['neck'][0], p['neck'][1], 0.16)
    b.ell(hc, (hr * 1.0, hr * 1.02, hr * 0.92), k=0.12)
    p['face'](b, hc, hr)
    er = p['er']
    for y in (1, -1):
        e = J['eye'] * A(1, y, 1)
        b.ell(e, (er * 1.02,) * 3, k=0.025, cut=True)
    lr = p['lr']
    for s, m in sides:
        q = lambda k: J[k] * m
        la = lr * arm
        b.ell((q('upper') + q('lower')) / 2 + A(0, 0, 0.06), (la * 1.45, la * 1.15, la * 2.3), k=0.12)
        b.cap(q('upper'), q('lower'), la * 1.35, la * 1.05, 0.08)
        b.cap(q('lower'), q('paw'), la * 1.0, la * 0.80, 0.04)
        b.ell((q('thigh') + q('shin')) / 2 + A(-0.02, 0, 0.05), (lr * 2.1, lr * 1.35, lr * 2.4), k=0.12)
        b.cap(q('thigh'), q('shin'), lr * 1.7, lr * 1.15, 0.08)
        b.cap(q('shin'), q('hock'), lr * 1.0, lr * 0.70, 0.04)
        b.cap(q('hock'), q('toes'), lr * 0.72, lr * 0.75, 0.03)
        for k in ('paw', 'toes'):
            w = size_of(k)
            c = foot(k, q(k), w * 0.62)
            b.ell(c + A(w * 0.40, 0, 0), (w * 1.10, w * 0.92, w * 0.66), k=0.05)
            for t in toes:
                b.ell(c + A(w * (1.22 - 0.30 * abs(t)), w * t, -w * 0.10), (w * 0.42, w * 1.08 / len(toes), w * 0.42), k=0.018)
    if p.get('tailr'):
        b.path(tailp, p['tailr'], 0.07)
    body = b.mesh('coat', p.get('res', 0.021), skinmat)
    log('body')

    reach = {
        'hips': [(J['hips'] + A(-0.10, 0, 0), J['hips'] + A(0.05, 0, 0), p['girth'])], 'spine': [(J['spine'], (J['spine'] + J['chest']) / 2, p['girth'])],
        'chest': [(J['chest'], J['neck'] + A(-0.12, 0, -0.08), p['girth'])], 'neck': [(J['neck'], (J['neck'] + J['skull']) / 2, p['neck'][0] * 0.95)], 'head': [(hc - A(hr * 0.2, 0, 0), hc + A(hr * 0.5, 0, 0), hr * 0.98)],
    }
    legw = {}
    for s, m in sides:
        q = lambda k: J[k] * m
        legw.update({'upper' + s: [(q('upper') + A(0, 0, -0.10), q('lower'), lr * 1.15)], 'lower' + s: [(q('lower'), q('paw'), lr * 0.85)], 'paw' + s: [(foot('paw', q('paw'), J['paw'][2] * 0.6), foot('paw', q('paw'), J['paw'][2] * 0.6) + A(size_of('paw') * 1.2, 0, 0), size_of('paw') * 0.75)],
                     'thigh' + s: [(q('thigh') + A(0, 0, -0.10), q('shin'), lr * 1.35)], 'shin' + s: [(q('shin'), q('hock'), lr * 0.85)], 'hock' + s: [(q('hock'), q('toes'), lr * 0.7)], 'toes' + s: [(q('toes') * A(1, 1, 0.6), q('toes') * A(1, 1, 0.6) + A(p['paw'] * 1.2, 0, 0), p['paw'] * 0.75)]})
    reach.update(legw)
    if p.get('jawline'):
        reach['jaw'] = [p['jawline']]
        reach['head'].append(p['snoutline'])  # or an opening jaw would pull the nose down with it
    for i in range(4):
        reach[f'tail{i + 1}'] = [(tailp[i] + (A(-0.10, 0, 0.0) if i == 0 else 0), tailp[i + 1], p['tailr'][i])]
    rig = Rig(bones, reach, 0.045)

    eye_d = lambda P: np.linalg.norm(P * A(1, 0, 1) + np.abs(P) * A(0, 1, 0) - J['eye'], axis=1)
    nose = A(*p['nose'])
    nose_d = lambda P: np.linalg.norm(P - nose, axis=1)
    headness = lambda P: smooth(np.linalg.norm((P - hc) * A(0.85, 1, 1), axis=1), hr * 1.75, hr * 1.25)
    ax = np.stack(tailp)
    mids, segs = (ax[:-1] + ax[1:]) / 2, unit(np.diff(ax, axis=0))
    tail_d = lambda P: np.linalg.norm(P[:, None] - mids[None], axis=2)
    tailness = lambda P: (P[:, 0] < tailp[0][0] - 0.02).astype(float)
    legness = lambda P: smooth(P[:, 2], legz + 0.10, legz - 0.08) * (1 - tailness(P))
    F = p['fur']

    def length(P):
        h, t, l = headness(P), tailness(P), legness(P)
        L = F * (1 - h) + F * (0.36 + 0.50 * smooth(np.minimum(eye_d(P), nose_d(P)), er * 1.1, hr * 1.2)) * h
        return L * (1 - 0.30 * l) * (1 - t + p.get('taillen', 0.85) * t)

    def flow(P, N):
        h = headness(P)[:, None]
        t = tailness(P)[:, None]
        body_ = np.stack([-np.ones(len(P)), 0.12 * np.sign(P[:, 1]), -0.55 * (P[:, 2] < p['ridge']) - 0.9 * legness(P)], 1)
        head_ = unit(P - (nose + A(hr * 0.7, 0, 0.02)))
        return unit(body_ * (1 - h) + head_ * h) * (1 - t) + segs[tail_d(P).argmin(1)] * t

    def high(P):
        calm = smooth(eye_d(P), er * 1.05, er * 1.9) * smooth(nose_d(P), 0.05, 0.16) * smooth(P[:, 2], p['paw'] * 0.9, p['paw'] * 1.9)
        return (0.010 + p.get('relief', 0.16) * length(P)) * (0.15 + 0.85 * calm)

    coat = Coat(body, rng, length, flow, high, aspect=p.get('aspect', 0.56))
    coat.shape(body, 0.45, lambda P: 0.012 * smooth(eye_d(P), er * 1.1, er * 2) * smooth(nose_d(P), 0.06, 0.2))
    log(f'{coat.n} clumps')
    thin(body, p.get('budget', 7500))

    tufts = []
    for where, n, gap, L, W, D, lift, curl in p['tufts'](hc, hr, J, tailp):
        P, N = spots(body, rng, n, where, gap)
        if not len(P):
            continue
        o = lock(P, N, np.tile(D, (len(P), 1)) if np.ndim(D) == 1 else D(P), L * rng.uniform(0.8, 1.25, len(P)), np.full(len(P), W), rng, lift=lift, curl=curl)
        o.data.materials.append(skinmat)
        tufts.append((o, P))
    log('tufts')

    def fur(root, a, c, tone, base, N):
        col = p['colour'](root, tone, N, headness(root), tailness(root), legness(root))
        deep = 0.44 + 0.56 * smooth(a, 0.02, 0.50)
        edge = 1 - 0.32 * smooth(np.abs(c), 0.62, 1.0) * smooth(a, 0.1, 0.5)
        streak = 1 + 0.15 * np.sin(c * 11 + base * 7) + 0.10 * np.sin(c * 21 + base * 3)
        t = (smooth(a, 0.60, 1.0) * (0.30 + 0.10 * tone).clip(0, 0.7) * (1 - 0.6 * np.abs(c)))[:, None]
        light = np.clip(col * 1.55 + 0.03, 0, 1)
        return np.clip(col * (deep * edge * streak)[:, None] * (1 - t) + light * t, 0, 1)

    extra = {}

    def painter(o, tx):
        P, N = tx['P'], tx['N']
        if o['paint'] == 'coat':
            _, a, c, j = coat.at(P, N)
            col = fur(coat.P[j], a, c, coat.tone[j], coat.phase[j], N)
            col = p['marks'](P, N, col, hc, hr, J)
            n = relief(lambda p_, q: coat.at(p_, q)[0], tx)
            wet = smooth(nose_d(P), p['nosesize'] * 1.5, p['nosesize'])
            return col, n, 0.94 - 0.55 * wet
        if o['paint'] == 'ear':
            inner = smooth(tx['extra'][1][:, 0], 0.4, 0.6)[:, None]
            back = (np.tile(A(*p['earcol']), (len(P), 1)) if 'earcol' in p else p['colour'](P * 0 + J['ear'], np.zeros(len(P)), N, np.ones(len(P)), np.zeros(len(P)), np.zeros(len(P)))) * (0.75 + 0.35 * fbm(P, 14, 2, 3))[:, None]
            tip = smooth(P[:, 2], J['ear'][2] + p['ear'][1] * 0.62, J['ear'][2] + p['ear'][1] * 1.0)[:, None]
            pink = A(*p['pink']) * (0.55 + 0.6 * smooth(P[:, 2], J['ear'][2], J['ear'][2] + p['ear'][1] * 0.8))[:, None]
            tip = tip * (p.get('earkind', 'point') == 'point')
            return (back * (1 - 0.65 * tip)) * (1 - inner) + pink * inner, None, 0.75
        if o['paint'] == 'lid':
            return np.tile(A(*p['lidcol']), (len(P), 1)) * (0.8 + 0.3 * fbm(P, 30, 2, 3))[:, None], None, 0.6
        a, i, c = tx['extra'][0].T
        if o['paint'] == 'spine':
            return spinecol(a, i, c, p.get('spinetint', (1, 1, 1))), None, 0.55
        roots, tones = extra[o.name]
        i = np.clip(np.round(i).astype(int), 0, len(roots) - 1)
        return fur(roots[i], 0.25 + 0.65 * a, c * 0.8, tones[i], tones[i], N), None, 0.94

    items = []
    body['paint'], body['detail'] = 'coat', 1.0
    w = rig.weights(get_mesh(body)[0])
    items.append((body, w))
    for o, roots in tufts:
        o['paint'] = 'lock'
        extra[o.name] = (roots, rng.normal(0, 0.9, len(roots)))
        items.append((o, rig.weights(roots)[get_attr(o.data, 'lock')[:, 1].astype(int)]))
    for s, m in sides:
        y = m[1]
        items.append((ear(J['ear'] * m, p['ear'], y, skinmat, p.get('earkind', 'point')), 'ear' + s))
        l = lid(J['eye'] * m, er * 1.10, p['eyaw'], p.get('lidup', 38), p.get('slant', -0.38), y)
        l.data.materials.append(skinmat)
        l['paint'] = 'lid'
        items.append((l, 'lid' + s))
        e = lathe('eye', (0, 0, 0), (1, 0, 0), [(math.cos(a) * er, math.sin(a) * er) for a in np.linspace(math.pi, 0, 16)], p['eye'](), 26)
        e.location, e.rotation_euler, e['detail'] = J['eye'] * m, (0, 0.06, p['eyaw'] * y), 1.7
        items.append((e, 'head'))
        for k in ('paw', 'toes'):
            wd = size_of(k)
            c = foot(k, J[k] * m, wd * 0.62)
            for t in toes if claws else ():
                q = A(c[0] + wd * (1.50 - 0.30 * abs(t)), c[1] + wd * t, c[2] - wd * 0.07)
                items.append((tube('claw', [q, q + A(wd * 0.28, 0, 0.0), q + A(wd * 0.48, 0, -wd * 0.24)], wd * claws, M.horn((0.80, 0.74, 0.62), (0.30, 0.24, 0.18), 0, -9, -8), 6, taper=[1, 0.75, 0.1]), k + s))
    items += p['mouth'](hc, hr, J, rng)
    if p.get('extra'):
        items += p['extra'](body, rig, rng)
    items = [(o, rig.rigid(len(get_mesh(o)[0]), w_) if isinstance(w_, str) else w_) for o, w_ in items]
    finish(name, items, rig, painter, size)


def ear(root, dims, y, mat, kind='point'):
    """A cupped ear, pointed, round or folded over: outside furred, inside bare. The 'side' attribute tells them apart."""
    w, h, out, back = dims
    nu, nv = (10, 16) if kind == 'flop' else (10, 8)
    V, S = [], []
    ts = np.linspace(0, 1, 121)  # a folded ear follows an arc: up, over and down in front
    bend = 2.75 * smooth(ts, 0.22, 0.62)
    fx, fz = (np.concatenate([[0], np.cumsum(f(bend))[:-1]]) * h / 120 for f in (np.sin, np.cos))
    for side in (0, 1):
        for i in range(nv + 1):
            t = i / nv
            wd = w * (1 - t ** 1.7) ** 0.75 * (0.86 + 0.30 * math.sin(math.pi * min(1, t * 1.5)))
            if kind == 'round':
                wd = w * math.sin(math.pi * (0.20 + 0.79 * t)) ** 0.60
            for j in range(nu + 1):
                a = (j / nu - 0.5) * 2
                x = -0.42 * w * (1 - a * a) * (1 - t * 0.55) * (1 if side == 0 else 0.72) - back * t * t
                z = t * h - (0.10 * h * a * a) * (1 - t)
                if kind == 'flop':
                    q = int(round(t * 120))
                    cup = -0.30 * w * (1 - a * a) * (1 - t) ** 1.5 - 0.022 * side * math.sin(math.pi * min(1, t + 0.15))
                    x, z = fx[q] + cup * math.cos(bend[q]), fz[q] - cup * math.sin(bend[q]) - 0.06 * h * a * a * (1 - t)
                V.append((x, a * wd * 0.5, z))
                S.append((side, 0, 0))
    n = (nu + 1) * (nv + 1)
    F = []
    for side in (0, 1):
        for i in range(nv):
            for j in range(nu):
                q = [side * n + i * (nu + 1) + j, side * n + i * (nu + 1) + j + 1, side * n + (i + 1) * (nu + 1) + j + 1, side * n + (i + 1) * (nu + 1) + j]
                F.append(q if side else q[::-1])
    R = np.array(Matrix.Rotation(0.50 * y, 3, 'Z') @ Matrix.Rotation(-out * y, 3, 'X') @ Matrix.Rotation(-0.10, 3, 'Y'))
    o = mesh_obj('ear', np.array(V) @ R.T + root, F, mat)
    set_attr(o, 'side', np.array(S))
    o['paint'], o['detail'] = 'ear', 1.2
    return o


def spines(P, N, D, L, r, rng, lift=0.95, k=3, kinds=12, waist=True):
    """Solid spines. A dozen are painted, the rest share their texture. Returns [the dozen, the rest]."""
    D = unit(D - (D * N).sum(1, keepdims=True) * N)
    d = unit(N * np.sin(lift) + D * np.cos(lift) + rng.normal(0, 0.14, P.shape))
    u1 = unit(np.cross(d, A(0.3, 0.5, 0.81)))
    u2 = np.cross(d, u1)
    prof = ((0.0, 0.85), (0.5, 1.12), (1.0, 0.04)) if waist else ((0.0, 1.0), (1.0, 0.04))  # plain cones for the many small ones
    out = []
    for a, b in ((0, kinds), (kinds, len(P))):
        m = b - a
        V, K, UV = [], [], []
        for t, w in prof:
            for j in range(k + 1):
                an = 2 * np.pi * j / k
                V.append(P[a:b] + d[a:b] * (L[a:b] * t)[:, None] + (u1[a:b] * np.cos(an) + u2[a:b] * np.sin(an)) * r * w)
                K.append(np.stack([np.full(m, t), np.arange(m) % kinds, np.full(m, np.cos(an))], 1))
                UV.append(np.stack([(np.arange(m) % kinds) * 0.5 + (j / k) * 0.16, np.full(m, t * 0.40)], 1))
        V, K, UV = (np.stack(q, 1).reshape(m * len(prof) * (k + 1), -1) for q in (V, K, UV))
        f = np.array([[i * (k + 1) + j, i * (k + 1) + j + 1, (i + 1) * (k + 1) + j + 1, (i + 1) * (k + 1) + j] for i in range(len(prof) - 1) for j in range(k)])
        F = (f[None] + (np.arange(m) * len(prof) * (k + 1))[:, None, None]).reshape(-1, 4)
        o = mesh_obj('spines', V, F, M.vcol(0.8, 0.0, 40.0, 'skin'))
        o['paint'] = 'spine'
        o.data.uv_layers.new(name='UVMap').data.foreach_set('uv', UV[F.ravel()].astype(np.float32).ravel())
        set_attr(o, 'lock', K)
        out.append(o)
    out[1]['copies'] = out[0].name
    return out


def spinecol(a, i, c, tint):
    """Dark at the root, a pale band, a worn tip; every kind a little different."""
    v = np.sin(np.round(i) * 2.4)
    stops = A(0, 0.22, 0.50, 0.72, 0.90, 1.0)
    cols = np.stack([A(0.022, 0.014, 0.010), A(0.060, 0.036, 0.022), A(0.19, 0.115, 0.066), A(0.62, 0.47, 0.30), A(0.74, 0.61, 0.43), A(0.34, 0.22, 0.13)])
    q = np.clip(a + 0.07 * v, 0, 1)
    return np.stack([np.interp(q, stops, cols[:, k]) for k in range(3)], 1) * (0.86 + 0.16 * v)[:, None] * (0.9 + 0.1 * c)[:, None] * A(*tint)


def cat(size=1024):
    stripe, dark, mid, light, cream = A(0.026, 0.013, 0.008), A(0.13, 0.060, 0.024), A(0.31, 0.155, 0.058), A(0.47, 0.27, 0.115), A(0.80, 0.64, 0.45)

    def colour(P, tone, N, h, t, l):
        m = np.clip(0.55 + 0.35 * fbm(P, 1.8, 2, 9) + 0.12 * tone, 0, 1)[:, None]
        c = np.where(m < 0.5, dark + (mid - dark) * m * 2, mid + (light - mid) * (m - 0.5) * 2)
        belly = np.maximum(smooth(P[:, 2], 0.70, 0.58) * (1 - l) * (1 - h) * (1 - t), l * smooth(P[:, 2], 0.26, 0.18))
        belly = np.maximum(belly, smooth(P[:, 0], 0.60, 0.74) * smooth(P[:, 2], 0.98, 0.86) * (1 - h) * (1 - l) * (np.abs(P[:, 1]) < 0.25))
        belly = np.maximum(belly, h * smooth(P[:, 2], 1.19, 1.11) * smooth(P[:, 0], 1.10, 1.24))[:, None]
        w = fbm(P, 1.6, 2, 4)
        s = np.sin((P[:, 0] + 0.20 * np.abs(P[:, 1]) + 0.10 * w) * 17.5) * (1 - h) * (1 - l)
        ring = np.sin((P[:, 2] * 1.3 - P[:, 0]) * 14) * t
        s = np.where(t > 0.5, ring, s)
        s = np.where(l > 0.5, np.sin(P[:, 2] * 34 + 1), s)
        top = smooth(P[:, 2], 1.36, 1.44) * h
        s = np.where(h > 0.5, np.maximum(np.sin(np.abs(P[:, 1]) * 40 + 1.6) * top, np.sin((P[:, 2] + 0.35 * P[:, 0]) * 40) * (np.abs(P[:, 1]) > 0.24) * (1 - top)), s)
        spine = smooth(np.abs(P[:, 1]), 0.09, 0.04) * smooth(P[:, 2], 1.10, 1.18) * (1 - h) * (1 - t)
        k = np.maximum(smooth(s + 0.12 * tone, 0.22, 0.52), spine)[:, None]
        k = np.maximum(k, (t * smooth(P[:, 2], 1.55, 1.64))[:, None])
        c = c * (1 - 0.90 * k) + stripe * 0.90 * k
        return c * (1 - belly) + cream * (0.88 + 0.10 * tone)[:, None] * belly

    def face(b, c, r):
        for y in (1, -1):
            b.ell(c + A(r * 0.42, r * 0.56 * y, -r * 0.28), (r * 0.50, r * 0.46, r * 0.44), k=0.10)  # cheeks
            b.ell(c + A(r * 1.02, r * 0.20 * y, -r * 0.26), (r * 0.29, r * 0.27, r * 0.22), k=0.05)  # whisker pads
            b.cap(c + A(r * 1.00, r * 0.14 * y, r * 0.20), c + A(r * 0.72, r * 0.66 * y, r * 0.52), r * 0.17, r * 0.12, 0.08)  # brow, scowling
        b.cap(c + A(r * 0.70, 0, r * 0.18), c + A(r * 1.12, 0, -r * 0.08), r * 0.20, r * 0.13, 0.08)  # bridge of the nose
        b.ell(c + A(r * 0.84, 0, -r * 0.52), (r * 0.30, r * 0.26, r * 0.16), k=0.05)  # chin

    hc, hr = A(1.06, 0, 1.24), 0.45

    def marks(P, N, col, c, r, J):
        n = np.linalg.norm((P - (c + A(r * 1.24, 0, -r * 0.03))) * A(1, 0.85, 1.25), axis=1)
        k = smooth(n, 0.060, 0.045)[:, None]
        col = col * (1 - k) + A(0.42, 0.13, 0.11) * k
        # Mouth line, and dark liner around the eyes.
        front = P[:, 0] > c[0] + r * 0.72
        yy = np.abs(P[:, 1]) / r
        line = np.minimum(np.abs(P[:, 2] - (c[2] - r * (0.30 + 0.20 * np.sin(np.clip(yy / 0.42, 0, 1) * np.pi / 2)))) + 0.6 * np.clip(yy - 0.42, 0, 1), np.hypot(P[:, 1], 0 * yy) + np.clip(P[:, 2] - (c[2] - r * 0.16), 0, 1) + np.clip((c[2] - r * 0.32) - P[:, 2], 0, 1))
        k = (smooth(line, 0.014, 0.006) * front)[:, None]
        col = col * (1 - 0.85 * k) + A(0.03, 0.012, 0.010) * 0.85 * k
        d = np.linalg.norm(P * A(1, 0, 1) + np.abs(P) * A(0, 1, 0) - J['eye'], axis=1)
        k = smooth(d, 0.150, 0.118)[:, None]
        return col * (1 - 0.9 * k) + A(0.022, 0.012, 0.010) * 0.9 * k

    def mouth(c, r, J, rng):
        out = []
        for y in (1, -1):
            a = c + A(r * 1.13, r * 0.19 * y, -r * 0.39)
            out.append((tube('fang', [a, a + A(0.014, 0, -0.065), a + A(0.0, 0, -0.125)], 0.022, M.horn((0.92, 0.88, 0.74), (0.75, 0.66, 0.46), 2, -9, -8), 7, taper=[1, 0.8, 0.12], up=(1, 0, 0)), 'head'))
            for i in range(3):
                q = c + A(r * 1.05, r * 0.34 * y, -r * (0.18 + 0.08 * i))
                d = A(-0.12, 1.0 * y, 0.22 - 0.22 * i)
                o = tube('whisker', [q, q + d * 0.16, q + d * 0.34 + A(0, 0, -0.03)], 0.0060, M.vcol(0.5, 0.0, 10.0, 'whisker'), 4, taper=[1, 0.7, 0.15])
                set_cols(o.data, np.tile((0.75, 0.70, 0.62), (len(o.data.vertices), 1)))
                out.append((o, 'head'))
        return out

    def tufts(c, r, J, tail):
        return [
            (lambda P, N: (P[:, 0] > 0.62) * (P[:, 0] < 0.98) * (np.abs(P[:, 1]) < 0.22) * (P[:, 2] < 1.02) * (P[:, 2] > 0.68) * (N[:, 0] > 0.35), 16, 0.075, 0.22, 0.13, A(-0.25, 0, -1), 0.20, 0.14),
            (lambda P, N: (P[:, 0] > 0.0) * (P[:, 0] < 0.72) * (N[:, 2] > 0.90) * (np.abs(P[:, 1]) < 0.07), 12, 0.055, 0.17, 0.10, A(-1, 0, 0.1), 0.34, 0.22),
            (lambda P, N: (np.abs(P[:, 1]) > 0.18) * (P[:, 0] < -0.58) * (P[:, 0] > -0.98) * (P[:, 2] > 0.42) * (P[:, 2] < 0.72) * (N[:, 0] < -0.2), 12, 0.08, 0.20, 0.12, A(-0.7, 0, -1), 0.18, 0.12),
        ]
    four_legs('cat', dict(budget=9000,
        torso=[((0.46, 0, 0.94), (0.42, 0.36, 0.40)), ((0.02, 0, 0.92), (0.50, 0.30, 0.31)), ((-0.55, 0, 0.91), (0.40, 0.33, 0.35))], girth=0.32, ridge=1.02,
        head=tuple(hc), hr=hr, neck=(0.23, 0.25), er=0.106, eyaw=0.40, face=face, marks=marks, mouth=mouth, tufts=tufts, colour=colour,
        eye=lambda: M.cateye(), nose=tuple(hc + A(hr * 1.24, 0, -hr * 0.03)), nosesize=0.05, ear=(0.33, 0.36, 0.40, 0.05), pink=(0.52, 0.22, 0.17), lidcol=(0.16, 0.070, 0.026), slant=0.55, lidup=20,
        lr=0.125, paw=0.165, fur=0.165, aspect=0.44, relief=0.075, tailr=[0.12, 0.12, 0.13, 0.14, 0.07],
        tail=[(-0.90, 0, 1.00), (-1.24, 0, 0.96), (-1.52, 0, 1.12), (-1.66, 0, 1.40), (-1.62, 0, 1.74)],
        joints=dict(hips=(-0.55, 0, 0.98), spine=(-0.12, 0, 0.98), chest=(0.28, 0, 0.98), neck=(0.68, 0, 1.06), skull=(0.86, 0, 1.16), jaw=(1.16, 0, 1.06), ear=(0.98, 0.25, 1.55), eye=(hc[0] + hr * 0.78, hr * 0.42, hc[2] + hr * 0.12),
                    upper=(0.52, 0.21, 0.84), lower=(0.42, 0.23, 0.48), paw=(0.50, 0.23, 0.13), thigh=(-0.58, 0.20, 0.86), shin=(-0.42, 0.24, 0.55), hock=(-0.76, 0.24, 0.32), toes=(-0.66, 0.24, 0.11)),
    ), size)


def main(table):
    for n in sys.argv[1:]:
        name, _, sz = n.partition(':')
        reset()
        M._cache.clear()
        bpy.context.scene.render.threads_mode = 'FIXED'
        bpy.context.scene.render.threads = int(os.environ.get('ART_THREADS', '4'))
        t = time.time()
        table[name](int(sz or 2048))
        print(name, f'{time.time() - t:.0f}s')


if __name__ == '__main__':
    main(globals())
