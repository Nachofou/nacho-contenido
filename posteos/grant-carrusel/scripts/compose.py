# Slides del carrusel de Grant (1080x1350) con la paleta del sitio.
#   python3 scripts/compose.py video <escena> <bg> <inicio_s> <fin_s|-> <salida.mp4>
#   python3 scripts/compose.py foto  <png> <bg> <salida.jpg>
# bg: olive | beige | sage | tan | paper
import json, sys, bisect, os, shutil, subprocess, random
from PIL import Image, ImageDraw, ImageFilter

W, H, FPS = 1080, 1350, 30
BGS = {'olive': (70, 73, 54), 'beige': (226, 218, 207), 'sage': (183, 183, 157), 'tan': (225, 220, 198), 'paper': (250, 247, 238)}
DESK_W, DESK_R = 960, 16          # ancho y radio de la ventana desktop
MOB_H, MOB_R = 1150, 46           # alto y radio de la pantalla mobile

def background(bg):
    c = Image.new('RGB', (W, H), BGS[bg])
    # grano de papel muy suave
    random.seed(7); n = Image.effect_noise((W, H), 22).convert('L')
    return Image.blend(c, Image.merge('RGB', [n] * 3), 0.035)

def mask(size, r):
    S = 4; m = Image.new('L', (size[0] * S, size[1] * S), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, m.width - 1, m.height - 1], r * S, fill=255)
    return m.resize(size, Image.LANCZOS)

def shadow(size, r, dark):
    pad = 90; sh = Image.new('L', (size[0] + 2 * pad, size[1] + 2 * pad), 0)
    ImageDraw.Draw(sh).rounded_rectangle([pad, pad + 22, pad + size[0], pad + size[1] + 22], r, fill=int(255 * (0.42 if dark else 0.22)))
    return sh.filter(ImageFilter.GaussianBlur(34)), pad

class Frame:
    def __init__(self, bg, fw, fh, mobile):
        self.mobile = mobile; self.base = background(bg)
        if mobile: h = MOB_H; w = round(fw * h / fh); r = MOB_R
        else: w = DESK_W; h = round(fh * w / fw); r = DESK_R
        self.size = (w, h); self.s = w / fw
        self.x, self.y = (W - w) // 2, (H - h) // 2
        self.m = mask(self.size, r)
        sh, pad = shadow(self.size, r, bg == 'olive')
        self.base.paste((20, 20, 14), (self.x - pad, self.y - pad), sh)
    def place(self, fr):
        c = self.base.copy(); c.paste(fr.resize(self.size, Image.LANCZOS), (self.x, self.y), self.m); return c

def cursor(c, x, y):
    S = 4; pts = [(0, 0), (0, 17), (4.2, 13.2), (7, 19.6), (9.6, 18.5), (6.9, 12.3), (12.3, 12.3)]
    im = Image.new('RGBA', (20 * S, 26 * S), (0, 0, 0, 0))
    ImageDraw.Draw(im).polygon([((a + 3) * S, (b + 3) * S) for a, b in pts], fill=(255, 255, 255, 255), outline=(0, 0, 0, 255), width=5)
    im = im.resize((20, 26), Image.LANCZOS); c.paste(im, (round(x) - 3, round(y) - 3), im)

def tapfx(c, x, y, age):
    # toque: círculo que crece y se desvanece en 0.45 s
    if age < 0 or age > 0.45: return c
    k = age / 0.45; r = 26 + 22 * k; a = int(110 * (1 - k))
    o = Image.new('RGBA', c.size, (0, 0, 0, 0)); ImageDraw.Draw(o).ellipse([x - r, y - r, x + r, y + r], fill=(30, 30, 24, a))
    return Image.alpha_composite(c.convert('RGBA'), o).convert('RGB')

def video(scene, bg, t0, t1, out):
    d = f'cap/{scene}'; m = json.load(open(f'{d}/meta.json')); R = m['R']; T0 = m['ts'][0]
    ts = [(t - T0) * R for t in m['ts']]
    mouse = [((t - T0) * R, x, y) for t, x, y in m.get('mouse', [])]; mt = [a[0] for a in mouse]
    taps = [((t - T0) * R, x, y) for t, x, y in m.get('taps', [])]
    t1 = t1 if t1 else ts[-1]
    f0 = Image.open(f'{d}/00000.jpg'); mobile = f0.height > f0.width
    fr_ = Frame(bg, f0.width, f0.height, mobile)
    css = f0.width / (390 if mobile else 1440)   # px de captura por px CSS
    fd = f'frames/{scene}'; shutil.rmtree(fd, ignore_errors=True); os.makedirs(fd)
    n = int((t1 - t0) * FPS)
    for k in range(n):
        t = t0 + k / FPS
        i = max(0, bisect.bisect_right(ts, t) - 1)
        c = fr_.place(Image.open(f'{d}/{i:05d}.jpg').convert('RGB'))
        sc = fr_.s * css
        if mouse:
            j = max(0, bisect.bisect_right(mt, t) - 1); _, mx, my = mouse[j]
            if mx >= 0: cursor(c, fr_.x + mx * sc, fr_.y + my * sc)
        for tt, x, y in taps: c = tapfx(c, fr_.x + x * sc, fr_.y + y * sc, t - tt)
        c.save(f'{fd}/{k:05d}.jpg', quality=93)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-i', f'{fd}/%05d.jpg',
        '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-shortest', '-c:v', 'libx264', '-preset', 'slow',
        '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'aac', out], check=True)
    print(out, n, 'cuadros', round(n / FPS, 1), 's')

def foto(png, bg, out):
    fr = Image.open(png).convert('RGB')
    Frame(bg, fr.width, fr.height, fr.height > fr.width).place(fr).save(out, quality=95); print(out)

os.makedirs('out', exist_ok=True)
if sys.argv[1] == 'video':
    sc, bg, a, b, out = sys.argv[2:7]; video(sc, bg, float(a), None if b == '-' else float(b), out)
else:
    foto(*sys.argv[2:5])
