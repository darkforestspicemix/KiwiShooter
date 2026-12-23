"""Coats painted into textures: big, stylised, overlapping clumps of feathers or fur, on one smooth body.

A coat is a set of leaf-shaped clumps laid over a surface like roof tiles. Every point of the body can ask for the
clump on top of it, so the same clumps shape the mesh a little, and paint the colour and normal textures in full.
"""
import numpy as np
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree

import kit
from kit import *

unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
smooth = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))


class Coat:
    """size(P) -> length of the clumps; flow(P, N) -> which way they lie; high(P) -> how far they stand out."""

    def __init__(self, obj, rng, size, flow, high, aspect=0.62, lay=0.36):
        v, t, vn = get_mesh(obj)
        a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
        area = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
        L0 = size((a + b + c) / 3)
        want = int((area / (L0 * aspect * lay) ** 2 / 0.8).sum() * 7)
        p = area / L0 ** 2
        pick = rng.choice(len(t), size=want, p=p / p.sum())
        r1, r2 = np.sqrt(rng.random(want)), rng.random(want)
        w = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)[:, :, None]
        P = (v[t[pick]] * w).sum(1)
        N = unit((vn[t[pick]] * w).sum(1))
        L = size(P)
        # Keep them evenly apart: walk through and drop whatever is too close to one already kept.
        tree = cKDTree(P)
        alive = np.ones(want, bool)
        keep = []
        for i in range(want):
            if alive[i]:
                keep.append(i)
                near = tree.query_ball_point(P[i], L[i] * aspect * lay * 1.12)
                alive[near] = False
        P, N, L = P[keep], N[keep], L[keep]
        n = len(P)
        D = flow(P, N)
        D = unit(D - (D * N).sum(1, keepdims=True) * N)
        S = np.cross(N, D)
        tw = rng.normal(0, 0.16, n)[:, None]
        self.D = D * np.cos(tw) + S * np.sin(tw)
        self.S = np.cross(N, self.D)
        self.L = L * rng.uniform(0.85, 1.25, n)
        self.W = L * aspect * rng.uniform(0.85, 1.2, n)
        self.N, self.P = N, P
        self.bend = rng.normal(0, 0.22, n)
        self.tone = rng.normal(0, 1, n)
        self.up = rng.uniform(0.82, 1.12, n)
        self.phase = rng.uniform(0, 6.28, n)
        self.high = high
        self.tree = cKDTree(P + self.D * self.L[:, None] * 0.45)
        self.n = n

    def at(self, P, N, k=14):
        """For each point: height (scene units), place along its clump 0..1, across it -1..1, and which clump."""
        out = [np.empty(len(P), np.float32) for _ in range(3)] + [np.empty(len(P), np.int32)]
        for s in range(0, len(P), 150000):
            p, nn = P[s:s + 150000], N[s:s + 150000]
            _, j = self.tree.query(p, k=min(k, self.n), workers=-1)
            d = p[:, None] - self.P[j]
            a = (d * self.D[j]).sum(-1) / self.L[j]
            c = (d * self.S[j]).sum(-1) / (self.W[j] * 0.5) - self.bend[j] * a * a
            ac = np.clip(a, 0, 1)
            w = np.where(ac < 0.42, np.sqrt(np.clip(ac / 0.42, 0, 1)), np.clip((1 - ac) / 0.58, 0, 1) ** 0.72) + 1e-3
            x = np.abs(c) / w
            facing = (nn[:, None] * self.N[j]).sum(-1)
            ok = (a > 0) & (a < 1) & (x < 1) & (facing > 0.1)
            h = (0.18 + 0.82 * ac ** 0.9) * (1 - 0.42 * np.clip(x, 0, 1) ** 2.2) * self.up[j]
            # Where no clump reaches, the nearest one shows its root.
            h = np.where(ok, h, 0.05 - 0.004 * np.sqrt((ac - a) ** 2 + (np.maximum(x, 1) - 1) ** 2).clip(0, 10) - 0.02 * (facing < 0.1))
            b = h.argmax(1)
            r = np.arange(len(p))
            jb = j[r, b]
            cb = np.clip((c / w)[r, b], -1, 1)
            ab = np.where(ok[r, b], ac[r, b], 0.12)
            # Fine grooves run along the clump and meet at its tip.
            strand = np.sin(cb * 8.5 + self.phase[jb]) * 0.5 + np.sin(cb * 19 + 2 * self.phase[jb]) * 0.28
            hh = h[r, b] + 0.055 * strand * np.clip(ab * 4, 0, 1)
            out[0][s:s + len(p)] = hh * self.high(p)
            out[1][s:s + len(p)] = ab
            out[2][s:s + len(p)] = cb
            out[3][s:s + len(p)] = jb
        return out

    def shape(self, obj, amount=0.6, fluff=0.0):
        """Presses the clumps into the mesh itself, so they show in the outline."""
        v, _, n = get_mesh(obj)
        h = self.at(v, n)[0]
        f = fluff(v) if callable(fluff) else fluff
        v = v + n * (h * amount + f)[:, None]
        obj.data.vertices.foreach_set('co', v.astype(np.float32).ravel())
        obj.data.update()
        bm = bmesh.new()  # soft swells only: the crisp edges belong to the texture
        bm.from_mesh(obj.data)
        for _ in range(4):
            bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.to_mesh(obj.data)
        bm.free()


def lock(P, N, D, L, W, rng, lift=0.6, curl=0.6, seg=4, ring=5, flat=0.45):
    """Solid pointed tufts for the outline: crest, cheeks, nape. Returns one object with 'lock' data (along, id)."""
    n = len(P)
    D = unit(D - (D * N).sum(1, keepdims=True) * N)
    S = np.cross(N, D)
    lf = np.broadcast_to(lift, n) * rng.uniform(0.8, 1.2, n)
    V, A, F, UV = [], [], [], []
    ts = np.linspace(0, 1, seg + 1)
    k = 0
    for i in range(n):
        p = P[i] - N[i] * W[i] * 0.35 - D[i] * W[i] * 0.2
        side = rng.normal(0, 0.18)
        for q, t in enumerate(ts):
            ang = lf[i] - curl * t
            along = unit(D[i] * np.cos(ang) + N[i] * np.sin(ang) + S[i] * side * t)
            up = unit(np.cross(along, S[i]) * -1)
            if up @ N[i] < 0:
                up = -up
            if q:
                p = p + along * L[i] / seg
            r = W[i] * 0.5 * (min(1, 0.72 + t * 1.4) if t < 0.25 else (1 - ((t - 0.25) / 0.75) ** 1.35)) + 0.002
            for j in range(ring + 1):  # the last repeats the first: the seam lies underneath
                a = 2 * np.pi * j / ring - np.pi / 2
                V.append(p + S[i] * np.cos(a) * r + up * np.sin(a) * r * flat)
                A.append((t, i, np.cos(a)))
                UV.append(((j / ring - 0.5) * 2 * np.pi * r * 0.8, t * L[i]))
        for q in range(seg):
            for j in range(ring):
                F.append([k + q * (ring + 1) + j, k + q * (ring + 1) + j + 1, k + (q + 1) * (ring + 1) + j + 1, k + (q + 1) * (ring + 1) + j])
        k += (seg + 1) * (ring + 1)
    o = mesh_obj('locks', np.array(V), F)
    set_attr(o, 'lock', np.array(A))
    lay = o.data.uv_layers.new(name='UVMap')
    uv = np.array(UV) + np.repeat(np.stack([np.arange(n) % 40, np.arange(n) // 40], 1) * 3.0, (seg + 1) * (ring + 1), 0)
    lay.data.foreach_set('uv', uv[np.array(F).ravel()].astype(np.float32).ravel())
    # Smooth across the seam.
    vn = np.empty(len(V) * 3, np.float32)
    o.data.vertices.foreach_get('normal', vn)
    vn = vn.reshape(-1, ring + 1, 3)
    vn[:, 0] = vn[:, -1] = unit(vn[:, 0] + vn[:, -1])
    o.data.normals_split_custom_set_from_vertices(vn.reshape(-1, 3).tolist())
    return o


def set_attr(o, name, a):
    at = o.data.attributes.get(name) or o.data.attributes.new(name, 'FLOAT_VECTOR', 'POINT')
    at.data.foreach_set('vector', np.asarray(a, np.float32).ravel())


def get_attr(me, name):
    a = np.zeros(len(me.vertices) * 3, np.float32)
    if name in me.attributes:
        me.attributes[name].data.foreach_get('vector', a)
    return a.reshape(-1, 3)


# ---------------------------------------------------------------- from surface to texture


def raster(o, size, names=()):
    """Every texel this object covers: its position, normal, tangents and extra per-vertex data."""
    me = o.data
    me.calc_loop_triangles()
    nt = len(me.loop_triangles)
    tl = np.empty(nt * 3, np.int32)
    me.loop_triangles.foreach_get('loops', tl)
    lv = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('vertex_index', lv)
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    cn = np.empty(len(me.loops) * 3, np.float32)
    me.corner_normals.foreach_get('vector', cn)
    cn = cn.reshape(-1, 3)
    uv = np.empty(len(me.loops) * 2, np.float32)
    me.uv_layers[0].data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2) * size
    m = np.array(o.matrix_world)
    co = co @ m[:3, :3].T + m[:3, 3]
    cn = unit(cn @ np.linalg.inv(m[:3, :3]))
    extra = [get_attr(me, n) for n in names]
    tl = tl.reshape(-1, 3)
    U = uv[tl]
    ix, bc, ti = [], [], []
    e1, e2 = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]
    det = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]
    lo = np.clip(np.floor(U.min(1) - 0.5).astype(int), 0, size - 1)
    hi = np.clip(np.ceil(U.max(1) + 0.5).astype(int), 0, size - 1)
    for t in np.nonzero(np.abs(det) > 1e-9)[0]:
        x = np.arange(lo[t, 0], hi[t, 0] + 1)
        y = np.arange(lo[t, 1], hi[t, 1] + 1)
        X, Y = np.meshgrid(x, y)
        dx, dy = X + 0.5 - U[t, 0, 0], Y + 0.5 - U[t, 0, 1]
        b = (dx * e2[t, 1] - dy * e2[t, 0]) / det[t]
        c = (dy * e1[t, 0] - dx * e1[t, 1]) / det[t]
        pad = 0.6 / np.sqrt(abs(det[t]))
        ins = (b > -pad) & (c > -pad) & (b + c < 1 + pad)
        if ins.any():
            ix.append((Y * size + X)[ins])
            bc.append(np.stack([1 - b[ins] - c[ins], b[ins], c[ins]], 1))
            ti.append(np.full(ins.sum(), t))
    ix, bc, ti = np.concatenate(ix), np.clip(np.concatenate(bc), 0, 1), np.concatenate(ti)
    bc /= bc.sum(1, keepdims=True)
    vi = lv[tl[ti]]
    mix = lambda A: (A * bc[..., None]).sum(1)
    V = co[lv[tl]]
    d1, d2 = V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]
    dt = np.where(np.abs(det) < 1e-9, 1, det)[:, None]
    T = (d1 * e2[:, 1:] - d2 * e1[:, 1:]) / dt
    B = (d2 * e1[:, :1] - d1 * e2[:, :1]) / dt
    N = unit(mix(cn[tl[ti]]))
    t = T[ti]
    t = unit(t - (t * N).sum(1, keepdims=True) * N)
    b = B[ti]
    b = unit(b - (b * N).sum(1, keepdims=True) * N - (b * t).sum(1, keepdims=True) * t)
    return dict(ix=ix, P=mix(co[vi]), N=N, T=t, B=b, extra=[mix(e[vi]) for e in extra])


def relief(h, r, eps=0.004, limit=1.25):
    """Normal-map colours for a height function h(P, N) over rastered texels."""
    h0 = h(r['P'], r['N'])
    sx = np.clip((h(r['P'] + r['T'] * eps, r['N']) - h0) / eps, -limit, limit)
    sy = np.clip((h(r['P'] + r['B'] * eps, r['N']) - h0) / eps, -limit, limit)
    return unit(np.stack([-sx, -sy, np.ones(len(sx))], 1)) * 0.5 + 0.5


def spread(img, mask, px=8):
    """Grows painted areas over the gaps between them, so nothing bleeds in at a distance."""
    d, (i, j) = distance_transform_edt(~mask, return_indices=True)
    out = img.copy()
    g = (~mask) & (d <= px)
    out[g] = img[i[g], j[g]]
    return out
