# v4 and v5 against the original gtadb tiles, same areas: a random sample of v4 images per zoom (all below zoom 4)
import sys, random; from pathlib import Path; from PIL import Image, ImageChops; from concurrent.futures import ProcessPoolExecutor
R=Path(__file__).resolve().parents[3]/"map"; SEA=(47,144,176); DAY=R/'fuentes/gtadb/maps/tiles/6/day'
def stats(a,b):
    d=ImageChops.difference(a,b); r,g,bl=d.split(); h=ImageChops.lighter(ImageChops.lighter(r,g),bl).histogram(); return h
def one(t):
    z,x,y=t; src=Image.new('RGB',(1024,1024),SEA)
    for i in range(4):
        for j in range(4):
            p=DAY/str(z)/f"{z},{4*y+j},{4*x+i}.jpg"
            if p.exists(): src.paste(Image.open(p).convert('RGB'),(i*256,j*256))
    v4=Image.open(R/f'teselas-gtadb/v4/{z}/{x}/{y}.webp').convert('RGB'); v5=Image.new('RGB',(1024,1024),SEA)
    for i in range(2):
        for j in range(2):
            p=R/f'teselas-gtadb/v5/{z}/{2*x+i}/{2*y+j}.webp'
            if p.exists(): v5.paste(Image.open(p).convert('RGB'),(i*512,j*512))
    return stats(src,v4),stats(src,v5),stats(v4,v5)
def rep(n,hs):
    h=[sum(c) for c in zip(*hs)]; t=sum(h); m=sum(i*c for i,c in enumerate(h))/t; c=0
    for i,k in enumerate(h):
        c+=k
        if c>=.99*t: break
    print(n,'media',round(m,3),'p99',i,'max',max(j for j,k in enumerate(h) if k))
if __name__=='__main__':
    ts=[tuple(int(v) for v in (p.parts[-3],p.parts[-2],p.stem)) for p in (R/'teselas-gtadb/v4').rglob('*.webp')]
    random.seed(20261224); s=[t for t in ts if t[0]<4]; big=[t for t in ts if t[0]>=4]; s+=random.sample(big,260)
    with ProcessPoolExecutor(5) as e: r=list(e.map(one,s,chunksize=8))
    print(len(s),'zonas de 1024 px'); rep('v4 vs original',[a for a,_,_ in r]); rep('v5 vs original',[b for _,b,_ in r]); rep('v4 vs v5     ',[c for *_,c in r])
