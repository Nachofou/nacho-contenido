# Slides del carrusel de SEAS Golf (1080x1350) con la paleta y las texturas del sitio.
#   python3 scripts/compose.py video <escena> <bg> <corrimiento_s> <dur_s|-> <salida.mp4>   (arranca en la marca de la toma + corrimiento)
#   python3 scripts/compose.py foto  <png> <bg> <salida.jpg>
# bg: petroleo | lima | menta (pelota con hoyuelos, como la tarjeta de contacto) · cesped (césped cortado a rayas)
#     se le puede sumar la esquina de la pelota: petroleo:tl, lima:br, etc.
import json, sys, bisect, os, shutil, subprocess, math
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFilter

W, H, FPS = 1080, 1350, 30
BGS = {'petroleo': (13, 84, 112), 'lima': (157, 189, 26), 'menta': (226, 234, 222), 'cesped': (62, 112, 44)}
DESK_W, DESK_R = 960, 22
MOB_H, MOB_R = 1150, 46

def background(spec):
    bg, _, pos = spec.partition(':'); S = 2
    c = Image.new('RGB', (W * S, H * S), BGS[bg]); d = ImageDraw.Draw(c, 'RGBA')
    if bg == 'cesped':
        n = 8; w = W * S / n
        for i in range(0, n, 2): d.rectangle([i * w, 0, (i + 1) * w, H * S], fill=(78, 134, 54, 255))
    else:
        cx, cy = {'br': (W * .86, H * .98), 'tl': (W * .12, H * .03), 'tr': (W * .9, H * .02), 'bl': (W * .1, H * .99)}[pos or 'br']
        R = 520; ink = (13, 84, 112) if bg == 'menta' else (255, 255, 255)
        d.ellipse([(cx - R) * S, (cy - R) * S, (cx + R) * S, (cy + R) * S], fill=ink + (14,))
        st = 46; row = 0; y = -R
        while y <= R:
            x = -R + (st / 2 if row % 2 else 0)
            while x <= R:
                q = math.hypot(x, y) / R
                if q < .84:
                    # hoyuelos proyectados en esfera: se achican y juntan hacia el borde
                    k = math.sin(q * math.pi / 2) / q if q > .01 else math.pi / 2
                    px, py = cx + x * min(k, 1 / max(q, .01)), cy + y * min(k, 1 / max(q, .01)); r = 15 * math.sqrt(max(0, 1 - q * q)) + 3
                    d.ellipse([(px - r) * S, (py - r) * S, (px + r) * S, (py + r) * S], fill=ink + (20,))
                x += st
            y += st * .866; row += 1
    return c.resize((W, H), Image.LANCZOS)

def mask(size, r):
    S = 4; m = Image.new('L', (size[0] * S, size[1] * S), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, m.width - 1, m.height - 1], r * S, fill=255)
    return m.resize(size, Image.LANCZOS)

class Frame:
    def __init__(self, bg, fw, fh):
        mobile = fh > fw; self.base = background(bg)
        if mobile: h = MOB_H; w = round(fw * h / fh); r = MOB_R
        else: w = DESK_W; h = round(fh * w / fw); r = DESK_R
        self.size = (w, h); self.s = w / fw; self.x, self.y = (W - w) // 2, (H - h) // 2; self.m = mask(self.size, r)
        pad = 90; sh = Image.new('L', (w + 2 * pad, h + 2 * pad), 0)
        ImageDraw.Draw(sh).rounded_rectangle([pad, pad + 22, pad + w, pad + h + 22], r, fill=82)
        sh = sh.filter(ImageFilter.GaussianBlur(34)); self.base.paste((4, 26, 34), (self.x - pad, self.y - pad), sh)
    def place(self, fr):
        c = self.base.copy(); c.paste(fr.resize(self.size, Image.LANCZOS), (self.x, self.y), self.m); return c

def cursor(c, x, y):
    S = 4; pts = [(0, 0), (0, 17), (4.2, 13.2), (7, 19.6), (9.6, 18.5), (6.9, 12.3), (12.3, 12.3)]; z = 1.25
    im = Image.new('RGBA', (26 * S, 34 * S), (0, 0, 0, 0))
    ImageDraw.Draw(im).polygon([((a * z + 3) * S, (b * z + 3) * S) for a, b in pts], fill=(255, 255, 255, 255), outline=(20, 30, 34, 255), width=6)
    im = im.resize((26, 34), Image.LANCZOS); c.paste(im, (round(x) - 3, round(y) - 3), im)

def tapfx(c, x, y, age):
    if age < 0 or age > .45: return c
    k = age / .45; r = 26 + 22 * k; S = 3; b = 54
    o = Image.new('L', (2 * b * S, 2 * b * S), 0); ImageDraw.Draw(o).ellipse([(b - r) * S, (b - r) * S, (b + r) * S, (b + r) * S], fill=int(120 * (1 - k)))
    c.paste((13, 60, 80), (round(x) - b, round(y) - b), o.resize((2 * b, 2 * b), Image.LANCZOS)); return c

def init(*a): global G; G = a
def one(k):
    d, fd, ts, mouse, mt, taps, F, sc, t0 = G; t = t0 + k / FPS
    c = F.place(Image.open(f'{d}/{max(0, bisect.bisect_right(ts, t) - 1):05d}.jpg').convert('RGB'))
    for tt, x, y in taps: c = tapfx(c, F.x + x * sc, F.y + y * sc, t - tt)
    if mouse and t >= mt[0]:
        _, x, y = mouse[bisect.bisect_right(mt, t) - 1]; cursor(c, F.x + x * sc, F.y + y * sc)
    c.save(f'{fd}/{k:05d}.jpg', quality=93)

def video(scene, bg, off, dur, out):
    d = f'cap/{scene}'; m = json.load(open(f'{d}/meta.json')); R = m['R']; T0 = m['ts'][0]; rel = lambda t: (t - T0) * R
    ts = [rel(t) for t in m['ts']]; mouse = [(rel(t), x, y) for t, x, y in m['mouse']]; taps = [(rel(t), x, y) for t, x, y in m['taps']]
    t0 = max(0, rel(m['start'])) + off; n = int((min(ts[-1], t0 + dur) if dur else ts[-1]) * FPS - t0 * FPS)
    f0 = Image.open(f'{d}/{bisect.bisect_right(ts, t0):05d}.jpg'); F = Frame(bg, *f0.size); css = f0.width / (390 if f0.height > f0.width else 1440)
    fd = f'frames/{scene}'; shutil.rmtree(fd, ignore_errors=True); os.makedirs(fd)
    with Pool(4, init, (d, fd, ts, mouse, [a[0] for a in mouse], taps, F, F.s * css, t0)) as p: p.map(one, range(n), chunksize=8)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-i', f'{fd}/%05d.jpg', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-shortest',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'aac', out], check=True)
    print(out, n, 'cuadros', round(n / FPS, 1), 's')

if __name__ == '__main__':
    os.makedirs('out', exist_ok=True); a = sys.argv[2:]
    if sys.argv[1] == 'video': video(a[0], a[1], float(a[2]), None if a[3] == '-' else float(a[3]), a[4])
    else: fr = Image.open(a[0]).convert('RGB'); Frame(a[1], *fr.size).place(fr).save(a[2], quality=95); print(a[2])
