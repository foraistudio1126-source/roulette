"""render-casino.py の絵を、ページが読む casino/*.webp にまとめる
使い方: python pack-casino.py <作業フォルダ>   （描き終わっていないコマは、ある絵で埋める）"""
import glob,os,sys
from PIL import Image
W=os.path.abspath(sys.argv[1])+'/out/';OUT=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'casino/')
def save(im,name,q):im.save(OUT+name+'.webp',quality=q,method=6);print(name,im.size,os.path.getsize(OUT+name+'.webp')//1024,'KB')
def sheet(name,files,nx,q):
    have=[f for f in files if os.path.exists(W+f)] or [os.path.basename(sorted(glob.glob(W+files[0].split('_')[0]+'_*.png'))[0])]
    miss=len(files)-len([f for f in files if os.path.exists(W+f)]);t=[Image.open(W+(f if os.path.exists(W+f) else have[0])).convert('RGB') for f in files];w,h=t[0].size
    im=Image.new('RGB',(w*nx,h*(len(t)//nx)))
    for i,p in enumerate(t):im.paste(p.resize((w,h)),(i%nx*w,i//nx*h))
    save(im,name,q)
    if miss:print('  足りないコマ:',miss)
save(Image.open(W+'bg.png').convert('RGB'),'bg',88)
for c in('red','black','green','ivory'):sheet('ring_'+c,[f'ring_{c}_{i}.png' for i in range(6)],3,86)
sheet('inner',[f'inner_{i:02d}.png' for i in range(24)],6,84)
rail=Image.open(W+'rail.png').convert('RGBA');save(rail.resize((1820,round(1820*rail.height/rail.width))),'rail',90)
for f in('spin_off','timer_ready','timer_run'):save(Image.open(W+f+'.png').convert('RGB'),f,90)
