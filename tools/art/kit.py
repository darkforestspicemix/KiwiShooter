"""Sculpting kit for Kiwi Shooter's art, on top of Blender's Python module (bpy).

Everything is original and generated from code: organic shapes are signed-distance sculpts turned into
meshes, plumage and fur are thousands of oriented cards or strands, hard parts are bevelled primitives.
Conventions: Z up, characters face +X, +Y is their left, feet on Z = 0. Units match the game's 3D view.
"""
import math
import os

import bpy  # must come first: it provides bmesh and mathutils
import bmesh
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from skimage import measure

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.environ.get('ART_CACHE', '/tmp/kiwi-art')
os.makedirs(CACHE, exist_ok=True)

# ---------------------------------------------------------------- scene


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    return s


def link(obj, coll=None):
    (coll or bpy.context.scene.collection).objects.link(obj)
    return obj


def mesh_obj(name, verts, faces, mat=None, smooth=True, uvs=None, cols=None):
    """verts Nx3, faces MxK (uniform K) or list; uvs per vertex Nx2; cols per vertex Nx3 or Nx4."""
    me = bpy.data.meshes.new(name)
    verts = np.asarray(verts, dtype=np.float32)
    faces = np.asarray(faces, dtype=np.int32)
    k = faces.shape[1]
    me.vertices.add(len(verts))
    me.vertices.foreach_set('co', verts.ravel())
    me.loops.add(faces.size)
    me.loops.foreach_set('vertex_index', faces.ravel())
    me.polygons.add(len(faces))
    me.polygons.foreach_set('loop_start', np.arange(0, faces.size, k, dtype=np.int32))
    if smooth:
        me.polygons.foreach_set('use_smooth', np.ones(len(faces), dtype=bool))
    me.update(calc_edges=True)
    if uvs is not None:
        lay = me.uv_layers.new(name='UVMap')
        lay.data.foreach_set('uv', np.asarray(uvs, dtype=np.float32)[faces.ravel()].ravel())
    if cols is not None:
        set_cols(me, cols)
    o = link(bpy.data.objects.new(name, me))
    if mat:
        me.materials.append(mat)
    return o


def set_cols(me, cols, name='Col'):
    cols = np.asarray(cols, dtype=np.float32)
    if cols.shape[1] == 3:
        cols = np.concatenate([cols, np.ones((len(cols), 1), dtype=np.float32)], 1)
    a = me.color_attributes.get(name) or me.color_attributes.new(name, 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', cols.ravel())


def get_mesh(o):
    """World-space triangles of an object with modifiers applied: verts, tris, vertex normals."""
    dg = bpy.context.evaluated_depsgraph_get()
    e = o.evaluated_get(dg)
    me = e.to_mesh()
    me.calc_loop_triangles()
    v = np.empty(len(me.vertices) * 3, dtype=np.float32)
    me.vertices.foreach_get('co', v)
    n = np.empty(len(me.vertices) * 3, dtype=np.float32)
    me.vertices.foreach_get('normal', n)
    t = np.empty(len(me.loop_triangles) * 3, dtype=np.int32)
    me.loop_triangles.foreach_get('vertices', t)
    e.to_mesh_clear()
    m = np.array(o.matrix_world)
    v = v.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
    n = n.reshape(-1, 3) @ np.linalg.inv(m[:3, :3])
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    return v, t.reshape(-1, 3), n


# ---------------------------------------------------------------- signed-distance sculpting


def _rot(e):
    return np.array(Matrix.Rotation(e[2], 3, 'Z') @ Matrix.Rotation(e[1], 3, 'Y') @ Matrix.Rotation(e[0], 3, 'X'))


class Sculpt:
    """Build up a volume from soft shapes: add() blends in, cut() carves out. k is the blend softness."""

    def __init__(self):
        self.ops = []

    def ell(self, c, r, rot=(0, 0, 0), k=0.12, cut=False):
        self.ops.append(('ell', np.array(c, float), np.array(r, float), _rot(rot).T, k, cut))
        return self

    def cap(self, a, b, ra, rb=None, k=0.1, cut=False):
        self.ops.append(('cap', np.array(a, float), np.array(b, float), (ra, ra if rb is None else rb), k, cut))
        return self

    def path(self, pts, radii, k=0.08, cut=False):
        for i in range(len(pts) - 1):
            self.cap(pts[i], pts[i + 1], radii[i], radii[i + 1], k if i == 0 else 0.03, cut)
        return self

    def both(self, fn):
        """fn(sculpt, side) for left (+1) and right (-1)."""
        fn(self, 1)
        fn(self, -1)
        return self

    def bounds(self):
        lo, hi = np.full(3, 1e9), np.full(3, -1e9)
        for op in self.ops:
            if op[5]:
                continue
            if op[0] == 'ell':
                m = np.max(op[2])
                lo, hi = np.minimum(lo, op[1] - m), np.maximum(hi, op[1] + m)
            else:
                m = max(op[3])
                lo = np.minimum(lo, np.minimum(op[1], op[2]) - m)
                hi = np.maximum(hi, np.maximum(op[1], op[2]) + m)
        return lo - 0.1, hi + 0.1

    def field(self, P):
        d = None
        for op in self.ops:
            if op[0] == 'ell':
                q = (P - op[1]) @ op[3].T
                k0 = np.linalg.norm(q / op[2], axis=-1)
                k1 = np.linalg.norm(q / (op[2] ** 2), axis=-1)
                e = k0 * (k0 - 1.0) / np.maximum(k1, 1e-6)
                k, cut = op[4], op[5]
            else:
                a, b = op[1], op[2]
                ab = b - a
                t = np.clip(((P - a) @ ab) / max(ab @ ab, 1e-9), 0, 1)
                e = np.linalg.norm(P - (a + t[..., None] * ab), axis=-1) - (op[3][0] + t * (op[3][1] - op[3][0]))
                k, cut = op[4], op[5]
            e = e.astype(np.float32)
            if d is None:
                d = e
            elif cut:
                h = np.clip(0.5 - 0.5 * (d + e) / k, 0, 1)
                d = d * (1 - h) - e * h + k * h * (1 - h)
            else:
                h = np.clip(0.5 + 0.5 * (d - e) / k, 0, 1)
                d = d * (1 - h) + e * h - k * h * (1 - h)
        return d

    def mesh(self, name, res=0.03, mat=None, noise=None):
        lo, hi = self.bounds()
        n = np.ceil((hi - lo) / res).astype(int) + 1
        ax = [lo[i] + np.arange(n[i]) * res for i in range(3)]
        # Slab by slab keeps memory low.
        vol = np.empty(n, dtype=np.float32)
        step = 16
        for i in range(0, n[0], step):
            X, Y, Z = np.meshgrid(ax[0][i:i + step], ax[1], ax[2], indexing='ij')
            P = np.stack([X, Y, Z], -1).astype(np.float32)
            d = self.field(P)
            if noise is not None:
                d = d + noise(P)
            vol[i:i + step] = d
        v, f, _, _ = measure.marching_cubes(vol, 0.0, spacing=(res,) * 3)
        v = v + lo
        o = mesh_obj(name, v, f[:, ::-1], mat)
        # Tidy: even out marching-cubes ripples.
        bm = bmesh.new()
        bm.from_mesh(o.data)
        for _ in range(3):
            bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(o.data)
        bm.free()
        return o


# ---------------------------------------------------------------- noise


def vnoise(P, freq=1.0, seed=0):
    """Smooth 3D value noise in [-1, 1]."""
    P = np.asarray(P, dtype=np.float32) * freq
    i = np.floor(P).astype(np.int64)
    f = P - i
    f = f * f * (3 - 2 * f)

    def h(a):
        n = a[..., 0] * 374761393 + a[..., 1] * 668265263 + a[..., 2] * 2147483647 + seed * 1274126177
        n = (n ^ (n >> 13)) * 1274126177 & 0x7FFFFFFF
        return ((n ^ (n >> 16)) & 0xFFFFFF) / 0xFFFFFF * 2 - 1

    r = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                r = r + w * h(i + np.array([dx, dy, dz]))
    return r


def fbm(P, freq=1.0, octaves=4, seed=0):
    a, t, s = 1.0, 0.0, 0.0
    for o in range(octaves):
        s = s + a * vnoise(P, freq * 2 ** o, seed + o * 17)
        t += a
        a *= 0.5
    return s / t


# ---------------------------------------------------------------- plumage and fur


def scatter(o, n, rng, density=None):
    """n area-weighted points on an object: positions, normals. density(P, N) -> 0..1 thins regions out."""
    v, t, vn = get_mesh(o)
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    pick = rng.choice(len(t), size=int(n * (2.2 if density else 1)), p=area / area.sum())
    r1, r2 = np.sqrt(rng.random(len(pick))), rng.random(len(pick))
    w = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)[:, :, None]
    P = (v[t[pick]] * w).sum(1)
    N = (vn[t[pick]] * w).sum(1)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    if density:
        keep = rng.random(len(P)) < density(P, N)
        P, N = P[keep][:n], N[keep][:n]
    return P, N


CARD_SEG = 4  # strips per feather or tuft; the game export lowers it


def cards(name, P, N, D, length, width, color, mat, rng, lift=0.25, curl=0.35, seg=None, tile=4, sink=0.008, twist=0.25):
    """Feathers / fur tufts: curved, slightly folded strips rooted at P, lying along D over the surface.

    length, width: per card; color: per card Nx3; tile: how many variants sit side by side in the texture.
    """
    n = len(P)
    seg = seg or CARD_SEG
    D = D - (D * N).sum(1, keepdims=True) * N
    D /= np.linalg.norm(D, axis=1, keepdims=True) + 1e-9
    S = np.cross(N, D)
    tw = (rng.random(n) - 0.5) * 2 * twist
    D2 = D * np.cos(tw)[:, None] + S * np.sin(tw)[:, None]
    S = np.cross(N, D2)
    lf = np.broadcast_to(lift, n) * (0.7 + 0.6 * rng.random(n))
    ts = np.linspace(0, 1, seg + 1)
    rows = []
    for t in ts:
        ang = lf - curl * t  # starts lifted, curls back down to hug the body
        along = D2 * np.cos(ang)[:, None] + N * np.sin(ang)[:, None]
        rows.append(along)
    pos = [P - N * sink]
    for i in range(seg):
        pos.append(pos[-1] + (rows[i] + rows[i + 1]) * 0.5 * (length / seg)[:, None])
    V, U = [], []
    var = rng.integers(0, tile, n)
    for i, t in enumerate(ts):
        up = np.cross(rows[i], S)
        up *= np.sign((up * N).sum(1, keepdims=True) + 1e-9)
        for s in (-1, 0, 1):
            fold = -0.18 * abs(s)
            V.append(pos[i] + S * (s * width * 0.5)[:, None] + up * (fold * width * 0.5)[:, None])
            U.append(np.stack([(var + 0.5 + s * 0.48) / tile, np.full(n, t)], 1))
    k = 3 * (seg + 1)
    V = np.stack(V, 1).reshape(-1, 3)
    U = np.stack(U, 1).reshape(-1, 2)
    quads = []
    for i in range(seg):
        for s in range(2):
            quads.append([i * 3 + s, i * 3 + s + 1, (i + 1) * 3 + s + 1, (i + 1) * 3 + s])
    quads = np.array(quads)
    F = (quads[None] + (np.arange(n) * k)[:, None, None]).reshape(-1, 4)
    C = np.repeat(np.clip(color, 0, 1), k, 0)
    o = mesh_obj(name, V, F, mat, uvs=U, cols=C)
    a = o.data.attributes.new('sn', 'FLOAT_VECTOR', 'POINT')  # the skin's normal: soft shading in the game
    a.data.foreach_set('vector', np.repeat(N, k, 0).astype(np.float32).ravel())
    return o


def strands(name, P, N, D, length, radius, color, mat, rng, lift=0.6, curl=0.5, seg=4, clump=0.0):
    """Fine hair for path-traced renders: real curves, tapered, combed along D."""
    n = len(P)
    D = D - (D * N).sum(1, keepdims=True) * N
    D /= np.linalg.norm(D, axis=1, keepdims=True) + 1e-9
    jit = rng.normal(0, 0.22, (n, 3))
    D = D + jit
    cu = bpy.data.hair_curves.new(name)
    cu.add_curves([seg + 1] * n)
    pts = np.empty((n, seg + 1, 3), dtype=np.float32)
    p = P - N * 0.01
    lf = lift * (0.6 + 0.8 * rng.random(n))
    pts[:, 0] = p
    for i in range(seg):
        ang = lf - curl * (i / seg)
        d = D * np.cos(ang)[:, None] + N * np.sin(ang)[:, None]
        p = p + d * (length / seg)[:, None]
        pts[:, i + 1] = p
    cu.points.foreach_set('position', pts.ravel())
    rad = np.repeat(np.broadcast_to(radius, n), seg + 1) * np.tile(np.linspace(1, 0.15, seg + 1), n)
    cu.points.foreach_set('radius', rad.astype(np.float32))
    a = cu.attributes.new('Col', 'FLOAT_COLOR', 'CURVE')
    c = np.concatenate([np.clip(color, 0, 1), np.ones((n, 1))], 1).astype(np.float32)
    a.data.foreach_set('color', c.ravel())
    o = link(bpy.data.objects.new(name, cu))
    cu.materials.append(mat)
    return o


# ---------------------------------------------------------------- hard-surface helpers


def _apply(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear()
    o.data = me


def bevelled(o, w=0.01, seg=2, sub=0, apply=True):
    m = o.modifiers.new('b', 'BEVEL')
    m.width, m.segments, m.limit_method, m.angle_limit = w, seg, 'ANGLE', math.radians(35)
    if sub:
        s = o.modifiers.new('s', 'SUBSURF')
        s.levels = s.render_levels = sub
    if apply:
        _apply(o)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def box(name, c, size, mat, rot=(0, 0, 0), bevel=0.01):
    s = np.array(size) / 2
    v = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]) * s
    f = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
    o = mesh_obj(name, v, f, mat, smooth=False)
    o.location, o.rotation_euler = c, rot
    return bevelled(o, bevel) if bevel else o


def frame(axis, up=(0, 0, 1)):
    """Rotation whose X axis points along `axis`."""
    x = np.array(axis, float)
    x /= np.linalg.norm(x)
    u = np.array(up, float)
    if abs(x @ u) > 0.95:
        u = np.array([0, 1.0, 0])
    y = np.cross(u, x)
    y /= np.linalg.norm(y)
    return np.stack([x, y, np.cross(x, y)], 1)


def plate(name, c, axis, r0, r1, length, a0, a1, mat, up=(0, 0, 1), thick=0.03, bevel=0.012, nu=14, nv=5, bulge=0.06, flare=0.0):
    """A curved armour plate wrapping part of a limb: radii at both ends, angles a0..a1 around the axis."""
    R = frame(axis, up)
    V = []
    for i in range(nv + 1):
        t = i / nv
        r = r0 + (r1 - r0) * t + bulge * math.sin(math.pi * t) * r0 + flare * t * t
        for j in range(nu + 1):
            a = a0 + (a1 - a0) * j / nu
            V.append(R @ np.array([(t - 0.5) * length, math.cos(a) * r, math.sin(a) * r]) + np.array(c))
    F = [[i * (nu + 1) + j, i * (nu + 1) + j + 1, (i + 1) * (nu + 1) + j + 1, (i + 1) * (nu + 1) + j] for i in range(nv) for j in range(nu)]
    o = mesh_obj(name, V, F, mat)
    m = o.modifiers.new('t', 'SOLIDIFY')
    m.thickness, m.offset = thick, 1
    bevelled(o, bevel, 2)
    return o


def tube(name, pts, radius, mat, res=8, taper=None, flat=1.0, smooth=True, cyclic=False, up=None):
    """A swept tube or strap (flat < 1 squashes it across the surface) through points."""
    pts = np.array(pts, float)
    if len(pts) > 2:
        # Catmull-Rom resample
        q = []
        P = np.concatenate([pts[-1:], pts, pts[:2]]) if cyclic else np.concatenate([2 * pts[:1] - pts[1:2], pts, 2 * pts[-1:] - pts[-2:-1]])
        for i in range(1, len(P) - 2):
            for t in np.linspace(0, 1, 7)[:-1]:
                a, b, c, d = P[i - 1], P[i], P[i + 1], P[i + 2]
                q.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        if not cyclic:
            q.append(pts[-1])
        pts = np.array(q)
    n = len(pts)
    T = np.roll(pts, -1, 0) - np.roll(pts, 1, 0)
    if not cyclic:
        T[0], T[-1] = pts[1] - pts[0], pts[-1] - pts[-2]
    T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
    U = np.array(up if up is not None else [0, 0, 1.0], float)
    U = np.broadcast_to(U, pts.shape)
    S = np.cross(U, T)
    S /= np.linalg.norm(S, axis=1, keepdims=True) + 1e-9
    B = np.cross(T, S)
    rad = np.broadcast_to(radius, n).astype(float).copy()
    if taper is not None:
        rad *= np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(taper)), taper)
    V, UV = [], []
    for j in range(res):
        a = 2 * math.pi * j / res
        V.append(pts + S * (math.cos(a) * rad)[:, None] + B * (math.sin(a) * rad * flat)[:, None])
        UV.append(np.stack([np.full(n, j / res), np.arange(n) / n], 1))
    V = np.stack(V, 1).reshape(-1, 3)
    m = n if cyclic else n - 1
    F = [[i * res + j, i * res + (j + 1) % res, ((i + 1) % n) * res + (j + 1) % res, ((i + 1) % n) * res + j] for i in range(m) for j in range(res)]
    o = mesh_obj(name, V, F, mat, smooth)
    if not cyclic:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=res)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(o.data)
        bm.free()
    return o


def lathe(name, c, axis, profile, mat, seg=24, up=(0, 0, 1), bevel=0):
    """Turned shapes (rivets, drill bits, pots): profile = [(along, radius), ...]."""
    R = frame(axis, up)
    V = [R @ np.array([x, math.cos(2 * math.pi * j / seg) * max(r, 1e-4), math.sin(2 * math.pi * j / seg) * max(r, 1e-4)]) + np.array(c) for x, r in profile for j in range(seg)]
    F = [[i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j] for i in range(len(profile) - 1) for j in range(seg)]
    o = mesh_obj(name, V, F, mat)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=seg)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    return bevelled(o, bevel) if bevel else o


def rivet(c, n, r, mat):
    return lathe('rivet', c, n, [(-0.3 * r, r), (0.15 * r, r), (0.45 * r, r * 0.8), (0.65 * r, r * 0.4), (0.7 * r, 0)], mat, 10)


def join(objs, name):
    objs = [o for o in objs if o is not None]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    objs[0].name = name
    return objs[0]


# ---------------------------------------------------------------- lighting and render


def area(loc, target, size, power, color):
    d = bpy.data.lights.new('l', 'AREA')
    d.size, d.energy, d.color = size, power, color
    o = link(bpy.data.objects.new('l', d))
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o


def camera(loc, target, lens=50, dof=None, fstop=2.8, ortho=None):
    d = bpy.data.cameras.new('cam')
    d.lens = lens
    if ortho:
        d.type, d.ortho_scale = 'ORTHO', ortho
    o = link(bpy.data.objects.new('cam', d))
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if dof:
        d.dof.use_dof, d.dof.focus_distance, d.dof.aperture_fstop = True, dof, fstop
    bpy.context.scene.camera = o
    return o


def world(color, strength):
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (*color, 1)
    bg.inputs[1].default_value = strength
    return w


def render(path, w, h, samples=32, transparent=False, exposure=0.0, look='AgX - Medium High Contrast', view='AgX'):
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = 0.03
    s.cycles.max_bounces, s.cycles.transparent_max_bounces = 6, 12
    s.render.film_transparent = transparent
    s.view_settings.view_transform = view
    try:
        s.view_settings.look = look
    except TypeError:
        pass
    s.view_settings.exposure = exposure
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------- fitting things onto a body


def bvh(objs):
    from mathutils.bvhtree import BVHTree
    V, F, k = [], [], 0
    for o in objs:
        v, t, _ = get_mesh(o)
        V += [Vector(x) for x in v]
        F += [tuple(int(i) + k for i in f) for f in t]
        k += len(v)
    return BVHTree.FromPolygons(V, F)


def wrap(tree, c, normal, n=40, off=0.03, reach=4.0, start=(1, 0, 0), a0=0.0, a1=2 * math.pi):
    """Points around a body where a plane cuts it: the path of a belt, strap or headband."""
    nrm = np.array(normal, float)
    nrm /= np.linalg.norm(nrm)
    x = np.array(start, float)
    x -= (x @ nrm) * nrm
    x /= np.linalg.norm(x)
    y = np.cross(nrm, x)
    out, nr = [], []
    full = abs(a1 - a0 - 2 * math.pi) < 1e-6
    for i in range(n):
        a = a0 + (a1 - a0) * i / (n if full else n - 1)
        d = x * math.cos(a) + y * math.sin(a)
        h = tree.ray_cast(Vector(np.array(c) + d * reach), Vector(-d))
        if h[0] is None:
            continue
        out.append(np.array(h[0]) + d * off)
        nr.append(np.array(h[1]))
    out = np.array(out)
    for _ in range(2):  # relax over bumps
        m = (np.roll(out, 1, 0) + np.roll(out, -1, 0)) / 2
        out = out * 0.5 + m * 0.5 if full else np.concatenate([out[:1], (out * 0.5 + m * 0.5)[1:-1], out[-1:]])
    return out, np.array(nr)


def strap(name, path, normal, width, thick, mat, cyclic=True, bevel=0.008, uv_len=1.0):
    """A flat band following `path`; its width runs along the wrapping plane's normal."""
    p = np.array(path)
    n = len(p)
    w = np.array(normal, float)
    w /= np.linalg.norm(w)
    T = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    if not cyclic:
        T[0], T[-1] = p[1] - p[0], p[-1] - p[-2]
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    O = np.cross(T, w)
    O /= np.linalg.norm(O, axis=1, keepdims=True)
    if ((p - p.mean(0)) * O).sum() < 0:
        O = -O
    W = np.cross(O, T)
    wd = np.broadcast_to(width, n)[:, None] / 2
    rows = [p - W * wd, p - W * wd * 0.5 + O * thick * 0.35, p + O * thick * 0.5, p + W * wd * 0.5 + O * thick * 0.35, p + W * wd]
    k = len(rows)
    V = np.stack(rows, 1).reshape(-1, 3)
    m = n if cyclic else n - 1
    F = [[i * k + j, i * k + j + 1, ((i + 1) % n) * k + j + 1, ((i + 1) % n) * k + j] for i in range(m) for j in range(k - 1)]
    o = mesh_obj(name, V, F, mat)
    s = o.modifiers.new('t', 'SOLIDIFY')
    s.thickness, s.offset = thick, 0
    return bevelled(o, bevel, 2)


def decal(name, tree, c, n, up, w, h, mat, off=0.012, res=16):
    """A small image pressed onto a surface (emblems)."""
    n = np.array(n, float) / np.linalg.norm(n)
    u = np.array(up, float) - (np.array(up, float) @ n) * n
    u /= np.linalg.norm(u)
    r = np.cross(u, n)
    V, U = [], []
    for i in range(res + 1):
        for j in range(res + 1):
            a, b = i / res - 0.5, j / res - 0.5
            q = np.array(c) + r * a * w + u * b * h
            hit = tree.ray_cast(Vector(q + n * 0.5), Vector(-n), 0.62)
            V.append((np.array(hit[0]) if hit[0] is not None else q) + n * off)
            U.append((a + 0.5, b + 0.5))
    F = [[i * (res + 1) + j, (i + 1) * (res + 1) + j, (i + 1) * (res + 1) + j + 1, i * (res + 1) + j + 1] for i in range(res) for j in range(res)]
    return mesh_obj(name, V, F, mat, uvs=U)
