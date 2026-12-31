# Slides del carrusel de Mirada Geek (1080x1350) con los fondos y la vitrina de la web.
#   python3 scripts/compose.py video <escena> <bg> <corrimiento_s> <dur_s|-> <salida.mp4>   (arranca en la marca de la toma + corrimiento)
#   python3 scripts/compose.py foto  <png> <bg> <salida.jpg>
# bg: violeta | naranja | rojo | azul | verde  → rayos de historieta con trama de puntos, marco blanco y sombra dura
#     vitrina[:r,g,b]                          → vitrina con neón y estante; en video, el neón copia el color y el parpadeo de la web
import json, sys, bisect, os, shutil, subprocess
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H, FPS = 1080, 1350, 30
INK = (13, 3, 24)
RAYOS = {'violeta': ((138, 43, 224), (53, 16, 107)), 'naranja': ((255, 140, 26), (214, 84, 8)), 'rojo': ((222, 32, 48), (120, 10, 36)),
         'azul': ((28, 122, 232), (10, 48, 140)), 'verde': ((24, 168, 104), (6, 78, 56))}
DESK_W, MOB_H, CSS_DESK = 980, 1140, 1280

def rayos(bg):
    a, b = (np.array(c, float) for c in RAYOS[bg]); S = 2
    y, x = np.mgrid[0:H * S, 0:W * S] / S; cx, cy = W * .5, H * .46
    ang = (np.degrees(np.arctan2(y - cy, x - cx)) + 4) % 20; k = (ang < 10).astype(float)[..., None]
    im = a * k + b * (1 - k); d = np.hypot(x - cx, y - cy)[..., None] / 860
    im = im * (1 - .28 * np.clip(d, 0, 1)) + a * .28 * np.clip(1 - d, 0, 1)
    p = 18; gx, gy = (x % p) - p / 2, (y % p) - p / 2; fade = np.clip(np.abs(y / H - .5) * 2.6 - .35, 0, 1)
    dots = (np.hypot(gx, gy) < 4.2 * fade)[..., None]
    im = np.where(dots, im * .62 + np.array(INK) * .38, im)
    return Image.fromarray(np.clip(im, 0, 255).astype('uint8')).resize((W, H), Image.LANCZOS)

def mask(size, r):
    S = 4; m = Image.new('L', (size[0] * S, size[1] * S), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, m.width - 1, m.height - 1], r * S, fill=255)
    return m.resize(size, Image.LANCZOS)

class Frame:
    def __init__(self, spec, fw, fh):
        bg, _, col = spec.partition(':'); mob = fh > fw; self.vit = bg == 'vitrina'
        if mob: h = MOB_H - (40 if self.vit else 0); w = round(fw * h / fh); r = 44
        else: w = DESK_W; h = round(fh * w / fw); r = 18
        self.size = (w, h); self.s = w / fw; self.x, self.y = (W - w) // 2, (H - h) // 2; self.m = mask(self.size, r); x, y = self.x, self.y
        if not self.vit:
            self.base = rayos(bg); b = 7
            for dx, dy, c in ((14, 14, INK), (0, 0, (255, 255, 255))):
                m = mask((w + 2 * b, h + 2 * b), r + b); self.base.paste(c, (x - b + dx, y - b + dy), m)
            return
        self.col = tuple(map(int, col.split(','))) if col else (225, 60, 255)
        gy = np.linspace(0, 1, H)[:, None, None]; self.dark = np.repeat(np.array((29, 8, 53)) * (1 - gy) + np.array((16, 3, 25)) * gy, W, 1)
        yy, xx = np.mgrid[0:H, 0:W].astype(float); ty = self.ty = y - 34; self.tw = min(w + 20, W - 90); L = (W - self.tw) / 2
        # luz: resplandor alrededor del tubo + cono que baja + reflejo sobre el estante
        dx = np.maximum(0, np.abs(xx - W / 2) - self.tw / 2); d = np.hypot(dx, yy - ty)
        halo = np.exp(-d / 34) * 1.0 + np.exp(-d / 150) * .5
        t = np.clip((yy - ty) / (H - ty), 0, 1); half = self.tw / 2 + t * 150; cone = np.clip((half - np.abs(xx - W / 2)) / 3, 0, 1) * (yy > ty) * (.42 * (1 - t) + .07)
        amb = .16 * np.exp(-np.abs(yy - H / 2) / 700)
        self.luz = np.clip(halo + cone + amb, 0, 1.25)[..., None]
        self.sy = y + h; self.estante = self._estante(w, mob)
        t = Image.new('L', (W, H), 0); ImageDraw.Draw(t).rounded_rectangle([L, ty - 4, W - L, ty + 4], 4, fill=255); self.tubo = np.asarray(t.filter(ImageFilter.GaussianBlur(.8)), float)[..., None] / 255
        sh = Image.new('L', (W, H), 0); ImageDraw.Draw(sh).rounded_rectangle([x, y + 10, x + w, y + h], r, fill=150); self.sombra = np.asarray(sh.filter(ImageFilter.GaussianBlur(20)), float)[..., None] / 255
        self.cache = {}
    def _estante(self, w, mob):
        ew = min(W, w + (90 if mob else 60)); g = np.linspace(0, 1, 30)[:, None, None]
        im = np.repeat(np.array((165, 101, 207)) * (1 - g) + np.array((74, 26, 114)) * g, ew, 1).astype('uint8'); return Image.fromarray(im), mask((ew, 30), 4)
    def fondo(self, col, on):
        if not self.vit: return self.base.copy()
        k = (tuple(int(c // 3) for c in col), round(on * 40))
        if k not in self.cache:
            if len(self.cache) > 60: self.cache.clear()
            im = self.dark + self.luz * np.array(col, float) * (.05 + .95 * on); im = im * (1 - self.sombra * .6)
            im = im * (1 - self.tubo) + np.array((253, 240, 255)) * (.16 + .84 * on) * self.tubo
            self.cache[k] = Image.fromarray(np.clip(im, 0, 255).astype('uint8'))
        c = self.cache[k].copy(); e, m = self.estante; c.paste(e, ((W - e.width) // 2, self.sy - 3), m); return c
    def place(self, fr, col=None, on=1):
        c = self.fondo(col or getattr(self, 'col', None), on); c.paste(fr.resize(self.size, Image.LANCZOS), (self.x, self.y), self.m)
        return c

def cursor(c, x, y):
    S = 4; pts = [(0, 0), (0, 17), (4.2, 13.2), (7, 19.6), (9.6, 18.5), (6.9, 12.3), (12.3, 12.3)]; z = 1.4
    im = Image.new('RGBA', (28 * S, 36 * S), (0, 0, 0, 0))
    ImageDraw.Draw(im).polygon([((a * z + 3) * S, (b * z + 3) * S) for a, b in pts], fill=(255, 255, 255, 255), outline=INK + (255,), width=7)
    im = im.resize((28, 36), Image.LANCZOS); c.paste(im, (round(x) - 3, round(y) - 3), im)

def tapfx(c, x, y, age):
    if age < 0 or age > .45: return
    k = age / .45; r = 24 + 24 * k; S = 3; b = 54
    o = Image.new('L', (2 * b * S, 2 * b * S), 0); ImageDraw.Draw(o).ellipse([(b - r) * S, (b - r) * S, (b + r) * S, (b + r) * S], fill=int(150 * (1 - k)))
    c.paste((255, 255, 255), (round(x) - b, round(y) - b), o.resize((2 * b, 2 * b), Image.LANCZOS))

def init(*a): global G; G = a
def neon(nl, nt, t):
    if not nl: return None, 1
    i = max(0, bisect.bisect_right(nt, t) - 1); col, on = nl[i][2], nl[i][1]
    # el color pasa de una luz a la otra en un cuarto de segundo
    j = i
    while j > 0 and nl[j - 1][2] == col: j -= 1
    if j > 0 and t - nt[j] < .25: q = (t - nt[j]) / .25; col = tuple(a + (b - a) * q for a, b in zip(nl[j - 1][2], col))
    return col, on
def one(k):
    d, fd, ts, mouse, mt, taps, F, sc, t0, nl, nt = G; t = t0 + k / FPS
    col, on = neon(nl, nt, t)
    c = F.place(Image.open(f'{d}/{max(0, bisect.bisect_right(ts, t) - 1):05d}.jpg').convert('RGB'), col, on)
    for tt, x, y in taps: tapfx(c, F.x + x * sc, F.y + y * sc, t - tt)
    if mouse and t >= mt[0]: _, x, y = mouse[bisect.bisect_right(mt, t) - 1]; cursor(c, F.x + x * sc, F.y + y * sc)
    c.save(f'{fd}/{k:05d}.jpg', quality=93)

def video(scene, bg, off, dur, out):
    d = f'cap/{scene}'; m = json.load(open(f'{d}/meta.json')); R = m['R']; T0 = m['ts'][0]; rel = lambda t: (t - T0) * R
    ts = [rel(t) for t in m['ts']]; mouse = [(rel(t), x, y) for t, x, y in m['mouse']]; taps = [(rel(t), x, y) for t, x, y in m['taps']]
    nl, nt = [], []
    if bg.startswith('vitrina') and m.get('neon'):
        r0, p0 = rel(m['neon0'][0]), m['neon0'][1]; nl = [(t, o, tuple(map(int, n.split()))) for t, o, n in m['neon']]; nt = [r0 + (t - p0) / 1000 for t, _, _ in nl]
    t0 = max(0, rel(m['start'])) + off; n = int(((min(ts[-1], t0 + dur) if dur else ts[-1]) - t0) * FPS)
    f0 = Image.open(f'{d}/{bisect.bisect_right(ts, t0):05d}.jpg'); F = Frame(bg, *f0.size); css = f0.width / (390 if f0.height > f0.width else CSS_DESK)
    fd = f'frames/{scene}'; shutil.rmtree(fd, ignore_errors=True); os.makedirs(fd)
    with Pool(4, init, (d, fd, ts, mouse, [a[0] for a in mouse], taps, F, F.s * css, t0, nl, nt)) as p: p.map(one, range(n), chunksize=8)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-i', f'{fd}/%05d.jpg', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-shortest',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'aac', out], check=True)
    print(out, n, 'cuadros', round(n / FPS, 1), 's')

if __name__ == '__main__':
    os.makedirs('out', exist_ok=True); a = sys.argv[2:]
    if sys.argv[1] == 'video': video(a[0], a[1], float(a[2]), None if a[3] == '-' else float(a[3]), a[4])
    else: fr = Image.open(a[0]).convert('RGB'); Frame(a[1], *fr.size).place(fr).save(a[2], quality=95, subsampling=0); print(a[2])
