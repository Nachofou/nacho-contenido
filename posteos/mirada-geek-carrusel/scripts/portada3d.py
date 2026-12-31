# Portada 1080x1350: iPhone parado en un estante de madera, fondo desenfocado (Blender/Cycles, módulo bpy).
#   python portada3d.py <pantalla.png> <salida.png> [muestras] [escala_%]
# Pantalla: captura de 402x818 px CSS (la franja de la isla se completa arriba con el color del borde). Madera: oak_veneer_01 de Poly Haven (CC0), diff/rough/nor_gl 2k en cap/tex.
import bpy, sys, math, os
from mathutils import Vector
A = sys.argv[1:]; SCREEN, OUT = os.path.abspath(A[0]), os.path.abspath(A[1]); SPP = int(A[2]) if len(A) > 2 else 256; PCT = int(A[3]) if len(A) > 3 else 100
TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cap', 'tex')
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

# --- mueble: fondo, lateral derecho y estante
def madera(name, tex, tint, val, rough=(.35, .75)):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links.new
    def t(kind, data):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.join(TEX, f'{tex}_{kind}.jpg'))
        if data: n.image.colorspace_settings.name = 'Non-Color'
        return n
    h = nt.nodes.new('ShaderNodeHueSaturation'); h.inputs['Value'].default_value = val; h.inputs['Saturation'].default_value = 1.05
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; mx.inputs[7].default_value = (*tint, 1)
    L(t('diff', 0).outputs[0], h.inputs['Color']); L(h.outputs[0], mx.inputs[6]); L(mx.outputs[2], b.inputs['Base Color'])
    r = nt.nodes.new('ShaderNodeMapRange'); r.inputs[3].default_value, r.inputs[4].default_value = rough; L(t('rough', 1).outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs['Roughness'])
    n = nt.nodes.new('ShaderNodeNormalMap'); n.inputs[0].default_value = .7; L(t('nor_gl', 1).outputs[0], n.inputs[1]); L(n.outputs[0], b.inputs['Normal'])
    return m
def plano(name, vs, uvs, m):
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], [(0, 1, 2, 3)]); L = me.uv_layers.new(name='UVMap')
    for i, u in enumerate(uvs): L.data[i].uv = u
    me.materials.append(m); return link(bpy.data.objects.new(name, me))
pared = madera('pared', 'oak_veneer_01', (.74, .47, .29), .60); mesa = madera('mesa', 'oak_veneer_01', (1, .84, .62), 1.30)
Y, X, E, E2 = 10.5, 6.4, 34., 30.
plano('fondo', [(-60, Y, 0), (X, Y, 0), (X, Y, 60), (-60, Y, 60)], [(-60 / E, 0), (X / E, 0), (X / E, 60 / E), (-60 / E, 60 / E)], pared)
plano('lateral', [(X, Y, 0), (X, -34, 0), (X, -34, 60), (X, Y, 60)], [(.37, 0), (.37 + (Y + 34) / E, 0), (.37 + (Y + 34) / E, 60 / E), (.37, 60 / E)], pared)
plano('estante', [(-60, -44, 0), (60, -44, 0), (60, Y, 0), (-60, Y, 0)], [(0, -60 / E2), (0, 60 / E2), ((Y + 44) / E2, 60 / E2), ((Y + 44) / E2, -60 / E2)], mesa)

# --- luz
def area(loc, to, size, e, col):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = e; l.color = col
    o = link(bpy.data.objects.new('a', l)); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
area((-34, -30, 46), (0, 4, 5), (30, 30), 26000, (1, .88, .74))
area((26, -46, 26), (0, 0, 6), (16, 40), 5200, (1, .86, .74))
area((-30, -14, 10), (0, 0, 8), (8, 34), 3800, (1, .94, .86))  # filo del marco
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, .88, .76, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .24

# --- cámara: apenas por encima, foco en la pantalla
cam = bpy.data.cameras.new('c'); co = link(bpy.data.objects.new('c', cam)); co.location = (-.5, -66, 12.2); alvo = Vector((.0, 0, 7.75))
co.rotation_euler = (alvo - co.location).to_track_quat('-Z', 'Y').to_euler(); cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 36; cam.lens = 36 * 66 / 18.3
cam.dof.use_dof = True; cam.dof.focus_distance = (Vector((0, -PD / 2, 7.5)) - co.location).length; cam.dof.aperture_fstop = .13; cam.clip_end = 500; sc.camera = co

sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = SPP; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.sample_clamp_indirect = 5
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1080, 1350, PCT
sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = OUT; sc.render.threads_mode = 'AUTO'
bpy.ops.render.render(write_still=True)
