import json,bisect,sys
from PIL import Image, ImageDraw
name, step = sys.argv[1], float(sys.argv[2])
d=f'../cap/{name}'; ts=json.load(open(f'{d}/ts.json')); R=json.load(open(f'{d}/rate.json'))['R']; t0=ts[0]; times=[(t-t0)*R for t in ts]
picks=[]; t=0
while t<=times[-1]: picks.append((t,max(0,bisect.bisect_right(times,t)-1))); t+=step
tw,th,cols=135,240,14
ims=[Image.open(f'{d}/{i:05d}.jpg') for _,i in picks]; rows=(len(ims)+cols-1)//cols
s=Image.new('RGB',(tw*cols,(th+14)*rows),'white'); dr=ImageDraw.Draw(s)
for k,((t,i),im) in enumerate(zip(picks,ims)):
    x,y=(k%cols)*tw,(k//cols)*(th+14); s.paste(im.resize((tw,th)),(x,y+14)); dr.text((x+3,y+1),f'{t:.1f}s',fill='black')
s.save(f'../cap/{name}_sheet.jpg',quality=82); print(name,len(ims), ims[0].size)
