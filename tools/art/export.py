"""Bakes the scenery down to light game models (.glb): python export.py <name> ...

Opaque parts share one baked texture set per model (colour with occlusion, normal, metal/roughness).
Feathers and leaves stay as cards: vertex colours here, their few shared textures are added by the game.
"""
import os
import sys
import time

import numpy as np
from PIL import Image

import kit
from kit import *
import mats as M
import nature as T

OUT = os.environ.get('ART_OUT', CACHE)
C = lambda *v: np.array(v, float)
CARD = {'feather': 'feather', 'leaf_frond': 'frond', 'leaf_leaves': 'leaves', 'leaf_needles': 'needles', 'emblem': 'emblem', 'glow_ember': 'glow', 'glow_lantern': 'glow'}


def is_card(o):
    return o.data.materials and o.data.materials[0].name.split('.')[0] in CARD


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def decimate(objs, budget):
    total = sum(tris(o) for o in objs)
    # Big smooth volumes give up most; small hard parts keep their shape.
    for o in objs:
        t = tris(o)
        r = min(1.0, budget / total * (1.0 if t > 3000 else 1.8))
        if r < 0.98 and t > 60:
            m = o.modifiers.new('d', 'DECIMATE')
            m.ratio = max(r, 40 / t)
        kit._apply(o)
        for p in o.data.polygons:
            p.use_smooth = True


def select(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def project(objs):
    for o in objs:
        for l in list(o.data.uv_layers):
            o.data.uv_layers.remove(l)
        o.data.uv_layers.new(name='UVMap')
        if o.data.users > 1:
            o.data = o.data.copy()
    select(objs)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0025, area_weight=0.3)
    bpy.ops.object.mode_set(mode='OBJECT')


def bake(objs, name, size, samples=12, unwrap=None, paint=None):
    """One shared atlas for all objs. Returns the baked material.

    unwrap(objs) lays out the texture instead of the automatic way; paint(col, nrm, orm) may repaint parts of it
    (display colours, first row at the bottom) before it is saved.
    """
    if unwrap:
        unwrap(objs)
    else:
        project(objs)
    mats = {m for o in objs for m in o.data.materials}
    s = bpy.context.scene
    s.cycles.samples = samples
    s.cycles.use_denoising = False
    s.render.bake.margin = 4
    s.render.bake.use_clear = False

    # What gets repainted anyway only needs its occlusion baked.
    plain = [o for o in objs if not o.get('paint')] if paint else objs

    def run(kind, tag, srgb=False, prep=None, n=3, objs=plain, size=size, **kw):
        s.cycles.samples = n
        im = bpy.data.images.new(f'{name}_{tag}', size, size, float_buffer=False)
        im.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
        undo = []
        for m in mats:
            nt = m.node_tree
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = im
            nt.nodes.active = t
            if prep:
                b = nt.nodes['Principled BSDF']
                undo += prep(nt, b) or []
        select(objs)
        bpy.ops.object.bake(type=kind, **kw)
        for f in undo:
            f()
        a = np.empty(size * size * 4, np.float32)
        im.pixels.foreach_get(a)
        return a.reshape(size, size, 4)[..., :3]

    def swap(nt, b, dst, src=None, val=None):
        """Feed input `dst` from what drives `src` (or a constant) for one bake; returns the undo step."""
        d = b.inputs[dst]
        old = d.links[0].from_socket if d.links else None
        oldv = d.default_value
        if d.links:
            nt.links.remove(d.links[0])
        if src and b.inputs[src].links:
            nt.links.new(b.inputs[src].links[0].from_socket, d)
        else:
            d.default_value = val if val is not None else b.inputs[src].default_value

        def undo():
            for l in list(d.links):
                nt.links.remove(l)
            d.default_value = oldv
            if old:
                nt.links.new(old, d)
        return undo

    col = run('DIFFUSE', 'col', True, lambda nt, b: [swap(nt, b, 'Metallic', val=0.0)], pass_filter={'COLOR'})
    nrm = run('NORMAL', 'nrm')
    rgh = run('ROUGHNESS', 'rgh')
    met = run('ROUGHNESS', 'met', False, lambda nt, b: [swap(nt, b, 'Roughness', src='Metallic')])
    small = size if size <= 1024 else size // 2
    ao = run('AO', 'ao', n=samples, objs=objs, size=small)
    if small < size:
        ao = np.repeat(np.repeat(ao, size // small, 0), size // small, 1)
    ao = 0.35 + 0.65 * np.clip(ao, 0, 1)
    # Occlusion goes into the colour (linear), so it also shows on a sunlit side: grounded and chunky.
    lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - 0.055)
    col = srgb(lin(col) * ao)
    orm = np.dstack([ao[..., 0], rgh[..., 0], met[..., 0]])
    if paint:
        col, nrm, orm = paint(col, nrm, orm)

    def image(tag, a, sr):
        p = os.path.join(CACHE, f'{name}_{tag}.png')
        Image.fromarray((np.clip(a[::-1], 0, 1) * 255 + 0.5).astype(np.uint8)).save(p)
        im = bpy.data.images.load(p)
        im.name = f'{name}_{tag}'
        im.colorspace_settings.name = 'sRGB' if sr else 'Non-Color'
        return im

    m = bpy.data.materials.new('solid')
    m.use_nodes = True
    nt, b = m.node_tree, m.node_tree.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = image('color', col, True)
    nt.links.new(t.outputs[0], b.inputs['Base Color'])
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = image('orm', orm, False)
    sp = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(t.outputs[0], sp.inputs[0])
    nt.links.new(sp.outputs[1], b.inputs['Roughness'])
    nt.links.new(sp.outputs[2], b.inputs['Metallic'])
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = image('normal', nrm, False)
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(t.outputs[0], nm.inputs[1])
    nt.links.new(nm.outputs[0], b.inputs['Normal'])
    for o in objs:
        o.data.materials.clear()
        o.data.materials.append(m)
        for a in list(o.data.color_attributes):
            o.data.color_attributes.remove(a)
    return m


def finish_cards(objs):
    """Skin normals for soft fur shading, and darker undersides baked into the vertex colours."""
    for o in objs:
        me = o.data
        n = len(me.vertices)
        if 'sn' in me.attributes:
            sn = np.empty(n * 3, np.float32)
            me.attributes['sn'].data.foreach_get('vector', sn)
            sn = sn.reshape(-1, 3)
            vn = np.empty(n * 3, np.float32)
            me.vertices.foreach_get('normal', vn)
            vn = vn.reshape(-1, 3)
            vn *= np.sign((vn * sn).sum(1, keepdims=True) + 1e-9)
            nn = sn * 0.72 + vn * 0.28
            nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
            c = np.empty(n * 4, np.float32)
            me.color_attributes['Col'].data.foreach_get('color', c)
            c = c.reshape(-1, 4)
            c[:, :3] *= (0.62 + 0.38 * np.clip(sn[:, 2:3] * 0.9 + 0.55, 0, 1))
            me.color_attributes['Col'].data.foreach_set('color', c.ravel())
            me.attributes.remove(me.attributes['sn'])
            me.normals_split_custom_set_from_vertices(nn.tolist())


def export(name, nodes, pivots=None, size=1024, budget=9000):
    """nodes: {node name: [objects]}."""
    t0 = time.time()
    bpy.context.view_layer.update()
    allo = [o for v in nodes.values() for o in v]
    solid = [o for o in allo if not is_card(o)]
    cards_ = [o for o in allo if is_card(o)]
    for o in solid + cards_:
        if o.modifiers:
            kit._apply(o)
    if solid:
        decimate(solid, budget)
        for o in cards_:
            o.hide_render = True
        bake(solid, name, size)
    finish_cards(cards_)
    plain = {}
    for o in cards_:
        k = CARD[o.data.materials[0].name.split('.')[0]]
        if k not in plain:
            plain[k] = bpy.data.materials.new(k)
            plain[k].use_nodes = True
        o.data.materials.clear()
        o.data.materials.append(plain[k])
    out = []
    count = {}
    for node, objs in nodes.items():
        e = link(bpy.data.objects.new(node, None))
        pv = Vector((pivots or {}).get(node, (0, 0, 0)))
        e.location = pv
        groups = {}
        for o in objs:
            groups.setdefault(o.data.materials[0].name.split('.')[0], []).append(o)
        bpy.context.view_layer.update()
        for mat, g in groups.items():
            select(g)
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
            o = join(g, f'{node}_{mat}') if len(g) > 1 else g[0]
            o.name = f'{node}_{mat}'
            count[mat] = count.get(mat, 0) + tris(o)
            o.data.transform(Matrix.Translation(-pv))
            o.parent = e
            out.append(o)
        out.append(e)
    select(out)
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True, export_apply=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_image_format='AUTO', export_tangents=False, export_animations=False)
    print('exported', name, count, f'{os.path.getsize(path) / 1e6:.2f} MB', f'{time.time() - t0:.0f}s')


def scenery(name):
    r = np.random.default_rng(sum(map(ord, name)))
    one = lambda o, **kw: export(name, {name: o if isinstance(o, list) else [o]}, **kw)
    bare = M.rock(0.5, -1.2, (0.085, 0.078, 0.070), (0.30, 0.275, 0.24))
    if name == 'tree1' or name == 'tree2':
        one(T.tree(r, h=4.4, r=0.44, crown=2.2, n=150, res=0.06, mossy=0.7, bloom=name == 'tree2'), size=512, budget=2600)
    elif name == 'bigtree':
        one(T.tree(r, h=8.5, r=0.62, crown=3.6, n=150, res=0.10, mossy=0.7), size=512, budget=2000)
    elif name == 'ponga':
        one(T.ponga(r, h=3.2, n=18, seg=5, size=2.2), size=256, budget=500)
    elif name == 'pine':
        one(T.pine(r, tiers=10, seg=2), size=128, budget=200)
    elif name == 'fern':
        one(T.fern(r, 1.0, 11, 5))
    elif name in ('rock1', 'rock2', 'rock3'):
        one(T.boulder(4 + ord(name[-1]), 1.0, 0.78, res=0.04), size=512, budget=1300)
    elif name in ('snowrock', 'drift'):
        snow = M.rock(0.1, 3.0 if name == 'drift' else 0.75, (0.10, 0.115, 0.135), (0.30, 0.32, 0.35))
        for n in snow.node_tree.nodes:  # the moss layer becomes settled snow
            if n.type == 'VALTORGB' and len(n.color_ramp.elements) == 3 and n.color_ramp.elements[1].color[1] > n.color_ramp.elements[1].color[0] * 1.2:
                for e, c in zip(n.color_ramp.elements, ((0.70, 0.78, 0.88), (0.82, 0.88, 0.95), (0.90, 0.94, 0.98))):
                    e.color = (*c, 1)
        one(T.boulder(9 if name == 'drift' else 14, 1.0, 0.62 if name == 'drift' else 0.78, snow, res=0.045, sharp=0.1 if name == 'drift' else 0.6), size=512, budget=1300)
    elif name == 'seastack':
        one(T.boulder(17, 1.0, 0.85, bare, res=0.04, sharp=0.8), size=512, budget=1300)
    elif name == 'log':
        one(T.log(2, 3.6, 0.45), size=512, budget=1500)
    elif name == 'driftlog':
        one(T.log(6, 3.6, 0.45, M.wood((0.34, 0.285, 0.225))), size=512, budget=1500)
    elif name == 'crate':
        one(T.crate(), size=512, budget=3000)
    elif name == 'honey':
        one(T.honey(), size=256, budget=2400)
    elif name == 'plume':
        one(T.plume(r), size=64, budget=200)
    elif name == 'portal':
        one(T.portal(r), size=1024, budget=6000)
    elif name == 'grub':
        one(T.grub(), size=256, budget=1100)
    elif name == 'egg':
        one(T.egg(), size=256, budget=900)
    elif name == 'nest':
        one(T.nest(r), size=1024, budget=6500)
    elif name == 'burrow':
        one(T.burrow(r), size=1024, budget=4500)
    elif name in ('beech1', 'beech2', 'beech3'):
        one(T.tree(r, h=4.6, r=0.40, crown=2.3, n=170, res=0.06, mossy=0.45, pal=T.AUTUMN[int(name[-1]) - 1]), size=512, budget=2600)
    elif name == 'bigbeech':
        one(T.tree(r, h=8.5, r=0.60, crown=3.6, n=160, res=0.10, mossy=0.45, pal=T.AUTUMN[0]), size=512, budget=2000)
    elif name == 'leafpile':
        one(T.leafpile(r), size=256, budget=700)
    elif name == 'stump':
        one(T.stump(r), size=512, budget=2200)
    elif name == 'basalt':
        one(T.basalt(r), size=512, budget=1100)
    elif name in ('lavarock1', 'lavarock2'):
        one(T.lavarock(50 + int(name[-1]), 0.85), size=512, budget=1300)
    elif name == 'charred':
        one(T.charred(r), size=512, budget=2600)
    elif name in ('stalagmite1', 'stalagmite2'):
        one(T.stalagmite(r), size=512, budget=2200)
    elif name == 'stalactite':
        one(T.stalactite(), size=256, budget=900)
    elif name == 'mushrooms':
        one(T.mushrooms(r), size=256, budget=900)
    elif name == 'caverock':
        one(T.boulder(27, 1.0, 0.9, T.DRIP(), res=0.04, sharp=0.5), size=512, budget=1300)
    elif name in ('sinter1', 'sinter2'):
        one(T.sinterrock(70 + 3 * int(name[-1]), 0.85 if name == 'sinter1' else 1.0), size=512, budget=1500)
    elif name == 'vent':
        one(T.vent(), size=512, budget=1500)
    elif name == 'deadtree':
        one(T.charred(r, 4.4, M.bark(-1.0, (0.34, 0.30, 0.25))), size=512, budget=2600)
    elif name in ('rimu1', 'rimu2'):
        one(T.tree(r, h=4.7, r=0.42, crown=2.3, n=150, res=0.06, mossy=1.0, weep=True, pal=(C(0.020, 0.048, 0.022), C(0.048, 0.100, 0.036), C(0.105, 0.175, 0.055)) if name == 'rimu1' else (C(0.026, 0.050, 0.014), C(0.066, 0.108, 0.026), C(0.140, 0.180, 0.045))), size=512, budget=2600)
    elif name == 'fiordrock':
        one(T.fiordrock(33), size=512, budget=1300)
    elif name in ('swamptree1', 'swamptree2'):
        one(T.swamptree(r, n=130, pal=None if name == 'swamptree1' else (C(0.020, 0.040, 0.018), C(0.052, 0.088, 0.034), C(0.115, 0.160, 0.060))), size=512, budget=2900)
    elif name == 'bigswamp':
        one(T.swamptree(r, h=7.2, r=0.5, crown=3.4, n=130, res=0.09), size=512, budget=2200)
    elif name == 'swamplog':
        one(T.log(12, 3.6, 0.45, M.bark(1.2, (0.050, 0.036, 0.026))), size=512, budget=1500)
    elif name == 'cattail':
        one(T.cattail(r), size=256, budget=700)
    elif name in ('redrock1', 'redrock2'):
        one(T.redrock(80 + 5 * int(name[-1]), 1.0 if name == 'redrock1' else 1.25), size=512, budget=1500)
    elif name == 'hoodoo':
        one(T.hoodoo(r), size=512, budget=1700)
    elif name == 'arch':
        one(T.arch(r), size=512, budget=2000)
    elif name in ('cactus1', 'cactus2'):
        one(T.cactus(r, int(name[-1])), size=512, budget=1900)
    elif name == 'timber':
        one(T.log(21, 3.6, 0.45, M.wood((0.33, 0.225, 0.145))), size=512, budget=1500)
    elif name == 'wreck':
        one(T.wreck(r), size=1024, budget=6000)
    elif name == 'dune':
        one(T.dune(r), size=256, budget=500)
    elif name == 'cliff':
        one(T.cliff(r), size=1024, budget=3600)


SCEN = ['tree1', 'tree2', 'bigtree', 'ponga', 'pine', 'fern', 'rock1', 'rock2', 'rock3', 'snowrock', 'drift', 'seastack', 'log', 'driftlog', 'crate', 'honey', 'plume', 'portal', 'grub', 'egg', 'nest', 'burrow',
        'beech1', 'beech2', 'beech3', 'bigbeech', 'leafpile', 'stump', 'basalt', 'lavarock1', 'lavarock2', 'charred', 'stalagmite1', 'stalagmite2', 'stalactite', 'mushrooms', 'caverock',
        'sinter1', 'sinter2', 'vent', 'deadtree', 'rimu1', 'rimu2', 'fiordrock', 'cliff']

if __name__ == '__main__':
    for n in sys.argv[1:]:
        reset()
        M._cache.clear()
        bpy.context.scene.render.threads_mode = 'FIXED'
        bpy.context.scene.render.threads = int(os.environ.get('ART_THREADS', '2'))
        scenery(n)
