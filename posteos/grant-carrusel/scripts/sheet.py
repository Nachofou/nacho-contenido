# Hoja de contacto de una captura: python3 scripts/sheet.py cap/<escena> salida.jpg [cada_seg]
import json, sys, bisect
from PIL import Image
d = sys.argv[1]; out = sys.argv[2]; step = float(sys.argv[3]) if len(sys.argv) > 3 else 0.75
m = json.load(open(f'{d}/meta.json')); R = m['R']; ts = [(t - m['ts'][0]) * R for t in m['ts']]
times = [i * step for i in range(int(ts[-1] / step) + 1)]
idx = [max(0, bisect.bisect_right(ts, t) - 1) for t in times]
im0 = Image.open(f'{d}/{idx[0]:05d}.jpg'); w, h = im0.size; s = 330 / max(w, h); w, h = int(w * s), int(h * s)
cols = 6; rows = (len(idx) + cols - 1) // cols
G = 8; sh = Image.new('RGB', ((w + G) * cols, (h + G) * rows), (255, 0, 120))
for k, i in enumerate(idx): sh.paste(Image.open(f'{d}/{i:05d}.jpg').resize((w, h)), ((k % cols) * (w + G), (k // cols) * (h + G)))
sh.save(out, quality=80); print(len(idx), 'cuadros', ts[-1])
