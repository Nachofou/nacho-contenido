# Portada 1080x1350: iPhone apoyado contra una pared con los rayos y la trama de la web (Blender/Cycles, módulo bpy).
#   python portada3d.py <pantalla.png> <salida.png> [muestras] [escala_%]
# Pantalla: captura de 402x818 px CSS (la franja de la isla se completa arriba con el color del borde). La pared se pinta acá mismo.
import bpy, sys, math, os
from mathutils import Vector
A = sys.argv[1:]; SCREEN, OUT = os.path.abspath(A[0]), os.path.abspath(A[1]); SPP = int(A[2]) if len(A) > 2 else 256; PCT = int(A[3]) if len(A) > 3 else 100
import numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
# 1 unidad = 1 cm
def link(o): sc.collection.objects.link(o); return o
def mat(name, **k):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    for n, v in k.items(): b.inputs[n.replace('_', ' ')].default_value = v
    return m, b
def rr(w, h, r, n=24, cx=0, cz=0):
    p = []
    for sx, sz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n); c, s = math.cos(a), math.sin(a); e = 2 / 2.35  # esquina continua tipo iOS
            p.append((cx + sx * (w / 2 - r) + r * math.copysign(abs(c) ** e, c), cz + sz * (h / 2 - r) + r * math.copysign(abs(s) ** e, s)))
    return p
def slab(name, pts, y0, y1, m, bevel=0, uv=None):
    n = len(pts); v = [(x, y0, z) for x, z in pts] + [(x, y1, z) for x, z in pts]
    f = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.validate(); me.update()
    o = link(bpy.data.objects.new(name, me)); me.materials.append(m)
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if uv:
        L = bm.loops.layers.uv.new('UVMap'); x0, z0, w, h = uv
        for fa in bm.faces:
            for l in fa.loops: l[L].uv = ((l.vert.co.x - x0) / w, (l.vert.co.z - z0) / h)
    bm.to_mesh(me); bm.free()
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 6; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(50)
    for p in me.polygons: p.use_smooth = True
    s = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); s.keep_sharp = True
    return o

# --- teléfono (iPhone 16 Pro: 71,5 x 149,6 x 8,25 mm)
PW, PH, PD, R = 7.15, 14.96, .825, 1.24; SW = 6.66; SH = SW * 874 / 402; Z = PH / 2
titanio, _ = mat('titanio', Base_Color=(.84, .83, .84, 1), Metallic=1, Roughness=.34)
negro, _ = mat('negro', Base_Color=(.002, .002, .002, 1), Roughness=.08, Specular_IOR_Level=.12)
cuerpo = slab('cuerpo', rr(PW, PH, R, cz=Z), -PD / 2, PD / 2, titanio, .13)
vidrio = slab('vidrio', rr(PW - .2, PH - .2, R - .1, cz=Z), -PD / 2 - .012, -PD / 2 + .1, negro, .01)
pant = bpy.data.materials.new('pantalla'); pant.use_nodes = True; nt = pant.node_tree; b = nt.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Roughness'].default_value = .05; b.inputs["Specular IOR Level"].default_value = .12
im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(SCREEN); im.extension = 'EXTEND'; im.interpolation = 'Cubic'
nt.links.new(im.outputs['Color'], b.inputs['Emission Color']); b.inputs["Emission Strength"].default_value = 1.04
sup = SH * 818 / 874
slab('pantalla', rr(SW, SH, R - .24, cz=Z), -PD / 2 - .015, -PD / 2 - .005, pant, 0, (-SW / 2, Z - SH / 2, SW, sup))
slab('isla', rr(2.08, .61, .3, cz=Z + SH / 2 - .53), -PD / 2 - .018, -PD / 2 - .008, negro)
for s, z, h in ((-1, 11.75, .62), (-1, 10.35, 1.1), (-1, 8.95, 1.1), (1, 9.85, 1.75)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(s * (PW / 2 + .015), 0, z)); o = bpy.context.object; o.scale = (.09, .3, h); bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(titanio); m = o.modifiers.new('b', 'BEVEL'); m.width = .04; m.segments = 4

# el teléfono se inclina hacia atrás y toca la pared con el borde de arriba
INC = math.radians(7); eje = link(bpy.data.objects.new('eje', None))
for o in list(sc.collection.objects):
    if o.type == 'MESH': o.parent = eje
eje.rotation_euler = (-INC, 0, 0); eje.location = (0, 0, PD / 2 * math.sin(INC)); Y = PH * math.sin(INC) + PD / 2 * math.cos(INC) + .02

# --- pared: rayos de historieta violetas + trama de puntos, como el inicio de la web
def lin(h): return tuple(((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 3294.6 for c in bytes.fromhex(h)) + (1,)
def pared(px=3200, lado=32.):
    y, x = np.mgrid[0:px, 0:px].astype('f4') / px * lado; x -= lado / 2; cz = 9.2  # z crece hacia arriba (Blender guarda de abajo hacia arriba)
    a, b, o = (np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255 for h in ('8a2be0', '4a1791', '1d0835'))
    g = (np.degrees(np.arctan2(y - cz, x)) + 3.5) % 15; aa = .5 + (np.abs(g - 7.5) - 3.75) * np.radians(1) * np.hypot(x, y - cz) * px / lado
    k = np.clip(aa, 0, 1)[..., None]; im = a * k + b * (1 - k)
    p = .62; f = np.clip((np.abs(x) - 1.5) / 7, 0, 1) * np.clip(1.15 - y / 15, 0, 1)  # puntos más grandes abajo y a los costados
    d = np.hypot((x + p / 4) % p - p / 2, y % p - p / 2); q = np.clip((.20 * f - d) * px / lado + .5, 0, 1)[..., None] * .6
    im = im * (1 - q) + o * q
    t = bpy.data.images.new('pared', px, px); t.pixels.foreach_set(np.dstack([im, np.ones((px, px))]).astype('f4').ravel()); t.pack(); return t
def plano(name, vs, m):
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], [(0, 1, 2, 3)]); L = me.uv_layers.new(name='UVMap')
    for i, u in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): L.data[i].uv = u
    me.materials.append(m); return link(bpy.data.objects.new(name, me))
mp, b = mat('pared', Roughness=.62, Specular_IOR_Level=.3); n = mp.node_tree.nodes.new('ShaderNodeTexImage'); n.image = pared(); mp.node_tree.links.new(n.outputs[0], b.inputs['Base Color'])
plano('pared', [(-16, Y, 0), (16, Y, 0), (16, Y, 32), (-16, Y, 32)], mp)
mm, _ = mat('mesa', Base_Color=lin('ff8c1a'), Roughness=.32, Specular_IOR_Level=.45)
plano('mesa', [(-60, -44, 0), (60, -44, 0), (60, Y, 0), (-60, Y, 0)], mm)

# --- luz
def area(loc, to, size, e, col):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = e; l.color = col
    o = link(bpy.data.objects.new('a', l)); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
area((-30, -34, 40), (0, 2, 6), (14, 14), 24000, (1, .97, .94))
area((34, -40, 20), (0, 0, 7), (20, 40), 5000, (.86, .74, 1))
area((-32, -12, 9), (0, 0, 8), (6, 30), 2600, (1, .95, .9))  # filo del marco
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.80, .70, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .30

# --- cámara: apenas por encima, foco en la pantalla
cam = bpy.data.cameras.new('c'); co = link(bpy.data.objects.new('c', cam)); co.location = (-.5, -66, 12.2); alvo = Vector((.0, 0, 7.75))
co.rotation_euler = (alvo - co.location).to_track_quat('-Z', 'Y').to_euler(); cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 36; cam.lens = 36 * 66 / 18.3
cam.dof.use_dof = True; cam.dof.focus_distance = (Vector((0, -PD / 2, 7.5)) - co.location).length; cam.dof.aperture_fstop = .45; cam.clip_end = 500; sc.camera = co

sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = SPP; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.sample_clamp_indirect = 5
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1080, 1350, PCT
sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = OUT; sc.render.threads_mode = 'AUTO'
bpy.ops.render.render(write_still=True)
