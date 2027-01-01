"""render-stage-2d.py が出した PNG を steel/stage/ の WebP にまとめる。使い方: python tools/pack-stage.py <PNGのフォルダ> steel/stage
影は絵の端で切れて見えないように、薄い下駄を引いて端をぼかす。回る磁石は 6×6 枚、裏返る磁石は 6×3 枚を1枚に並べる"""
import os,sys
import numpy as np
from PIL import Image,ImageFilter
src,dst=sys.argv[1:3];os.makedirs(dst,exist_ok=True)
def soft(im,m=.05):
    a=np.asarray(im.convert('RGBA')).astype('f4');h,w=a.shape[:2];k=a[...,3]/255
    edge=np.concatenate([k[0],k[-1],k[:,0],k[:,-1]]);b=np.percentile(edge,20);k=np.clip((k-b)/max(1e-3,1-b),0,1)
    q=int(min(w,h)*m);fx=np.clip(np.minimum(np.arange(w),np.arange(w)[::-1])/q,0,1);fy=np.clip(np.minimum(np.arange(h),np.arange(h)[::-1])/q,0,1);k*=fx[None]*fy[:,None]
    a[...,3]=k*255;a[k<=0]=0;return Image.fromarray(a.round().clip(0,255).astype('u1'),'RGBA')
def save(im,n,q=88,aq=90):p=os.path.join(dst,n+'.webp');im.save(p,quality=q,alpha_quality=aq,method=6);print(n,im.size,os.path.getsize(p)//1024,'KB')
op=lambda n:Image.open(os.path.join(src,n+'.png'));have=lambda n:os.path.exists(os.path.join(src,n+'.png'))
for n in ['rest0','rest1','mount0','mount1','tag']+[f'btn_{t}{d}' for t in('dark','red','amber') for d in(0,1)]+[f'plate_{t}{v}' for t in('idle','atari','hazure') for v in(0,1)]:
    if have(n):save(soft(op(n)),n)
for n,first,cnt in(('spin',0,36),('flip',1,17)):
    l=[f'{n}_{i:02d}' for i in range(first,first+cnt)]
    if not all(map(have,l)):continue
    c=464;o=Image.new('RGBA',(c*6,c*(-(-cnt//6))))
    for i,f in enumerate(l):o.paste(soft(op(f).resize((c,c),Image.LANCZOS)),(i%6*c,i//6*c))
    save(o,n,84,80)
if have('beam_23'): # 回転灯の光：明るさを透明度にして、色は画面で付ける。960×540 を4分の1の大きさで 6×4 枚。壁の継ぎ目が写らないようにぼかす
    w,h=480,270;o=np.zeros((h*4,w*6,4),'u1');o[...,:3]=255
    for i in range(24):y,x=i//6*h,i%6*w;o[y:y+h,x:x+w,3]=np.asarray(op(f'beam_{i:02d}').convert('L').resize((w,h)).filter(ImageFilter.GaussianBlur(9)))*.88
    save(Image.fromarray(o,'RGBA'),'beam',60,100)
