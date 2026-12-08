# Arma las slides del carrusel (1080x1350, fondo negro, la web tal cual).
#   python3 scripts/compose.py video <escena> <inicio_s> [fin_s] <salida.mp4>
#   python3 scripts/compose.py foto  <png> <salida.jpg>
import json, sys, bisect, os, shutil, subprocess
from PIL import Image, ImageDraw

W, H, FPS = 1080, 1350, 30
BG = (0, 0, 0)
MOB_H = 1190           # alto de la pantalla mobile en la slide
MOB_R = 44             # radio de las esquinas (en px de la slide)

def rounded(im, r):
    S = 4
    m = Image.new('L', (im.width * S, im.height * S), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, m.width - 1, m.height - 1], r * S, fill=255)
    im = im.convert('RGBA'); im.putalpha(m.resize(im.size, Image.LANCZOS)); return im

def cursor_img(scale):
    # flecha clásica: blanca con borde negro, dibujada a 4x y reducida
    S = 4 * scale
    pts = [(0, 0), (0, 17), (4.2, 13.2), (7, 19.6), (9.6, 18.5), (6.9, 12.3), (12.3, 12.3)]
    pad = 3
    im = Image.new('RGBA', (int((14 + 2 * pad) * S), int((22 + 2 * pad) * S)), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    P = [((x + pad) * S, (y + pad) * S) for x, y in pts]
    d.polygon(P, fill=(255, 255, 255, 255), outline=(0, 0, 0, 255), width=int(1.3 * S))
    im = im.resize((im.width // 4, im.height // 4), Image.LANCZOS)
    return im, pad * scale

def place(fr, mobile):
    c = Image.new('RGB', (W, H), BG)
    if mobile:
        s = MOB_H / fr.height; im = fr.resize((round(fr.width * s), MOB_H), Image.LANCZOS)
        im = rounded(im, MOB_R); x, y = (W - im.width) // 2, (H - im.height) // 2
        c.paste(im, (x, y), im)
        return c, (x, y, s)
    s = W / fr.width; im = fr.resize((W, round(fr.height * s)), Image.LANCZOS)
    y = (H - im.height) // 2; c.paste(im, (0, y))
    return c, (0, y, s)

def video(scene, t0, t1, out):
    d = f'cap/{scene}'; m = json.load(open(f'{d}/meta.json')); R = m['R']; T0 = m['ts'][0]
    ts = [(t - T0) * R for t in m['ts']]
    mouse = [((t - T0) * R, x, y) for t, x, y in m.get('mouse', [])]
    mt = [a[0] for a in mouse]
    t1 = t1 if t1 else ts[-1]
    mobile = scene == 'v_mobile'
    fd = f'frames/{scene}'; shutil.rmtree(fd, ignore_errors=True); os.makedirs(fd)
    cur = None
    n = int((t1 - t0) * FPS)
    for k in range(n):
        t = t0 + k / FPS
        i = max(0, bisect.bisect_right(ts, t) - 1)
        fr = Image.open(f'{d}/{i:05d}.jpg').convert('RGB')
        c, (ox, oy, s) = place(fr, mobile)
        if mouse and not mobile and t >= mouse[0][0] - 99:
            j = max(0, bisect.bisect_right(mt, t) - 1)
            _, mx, my = mouse[j]
            if cur is None: cur = cursor_img(1.0)
            ci, pad = cur
            c.paste(ci, (round(ox + mx * s - pad), round(oy + my * s - pad)), ci)
        c.save(f'{fd}/{k:05d}.jpg', quality=93)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-i', f'{fd}/%05d.jpg',
        '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-shortest', '-c:v', 'libx264', '-preset', 'slow',
        '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'aac', out], check=True)
    print(out, n, 'cuadros', round(n / FPS, 1), 's')

def foto(png, out):
    fr = Image.open(png).convert('RGB')
    c, _ = place(fr, fr.height > fr.width)
    c.save(out, quality=95); print(out)

os.makedirs('out', exist_ok=True)
if sys.argv[1] == 'video':
    a = sys.argv[2:]
    if len(a) == 3: video(a[0], float(a[1]), None, a[2])
    else: video(a[0], float(a[1]), float(a[2]), a[3])
else:
    foto(sys.argv[2], sys.argv[3])
