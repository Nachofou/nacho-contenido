import json, sys, bisect
from PIL import Image, ImageDraw
name, step = sys.argv[1], float(sys.argv[2])
d = f'../cap/{name}'
ts = json.load(open(f'{d}/ts.json')); t0 = ts[0]
times = [t - t0 for t in ts]
picks = []
t = 0
while t <= times[-1]:
    i = max(0, bisect.bisect_right(times, t) - 1); picks.append((t, i)); t += step
ims = [Image.open(f'{d}/{i:05d}.jpg') for _, i in picks]
w, h = ims[0].size
sc = 160 / w
tw, th = int(w*sc), int(h*sc)
cols = 10
rows = (len(ims) + cols - 1) // cols
s = Image.new('RGB', (tw*cols, (th+14)*rows), 'white')
dr = ImageDraw.Draw(s)
for k, ((t, i), im) in enumerate(zip(picks, ims)):
    x, y = (k % cols) * tw, (k // cols) * (th + 14)
    s.paste(im.resize((tw, th)), (x, y + 14)); dr.text((x + 3, y + 1), f'{t:.1f}s', fill='black')
s.save(f'../cap/{name}_sheet.jpg', quality=82)
print(len(ims))
