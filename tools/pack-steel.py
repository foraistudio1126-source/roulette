"""render-steel.py が出した PNG を steel/ の WebP にまとめる。
使い方: python tools/pack-steel.py <PNGのフォルダ> steel
"""
import os,sys
from PIL import Image,ImageDraw,ImageFilter
src,dst=sys.argv[1],sys.argv[2];os.makedirs(dst,exist_ok=True)
P=lambda n:os.path.join(src,n)
# 回転灯の光はプレートの上に重ねるので、磁石の絵柄と SPIN の自己発光は抜いておく（960x540 座標）
mask=Image.new('L',(960,540),0);ImageDraw.Draw(mask).ellipse([480-104,238-104,480+104,238+104],fill=255);mask=mask.filter(ImageFilter.GaussianBlur(5))
spin=Image.new('L',(960,540),0);ImageDraw.Draw(spin).rectangle([478,476,606,524],fill=255);spin=spin.filter(ImageFilter.GaussianBlur(3))
for f in sorted(os.listdir(src)):
    n=f[:-4]
    if not f.endswith('.png') or n.startswith('face_'):continue
    im=Image.open(P(f))
    if n.startswith('beam_'):
        im=im.convert('RGB');soft=im.convert('L').filter(ImageFilter.GaussianBlur(14)).convert('RGB')
        im=Image.composite(soft,im,mask);im.paste((0,0,0),(0,0),spin);im.save(os.path.join(dst,n+'.webp'),quality=72,method=6)
    else:
        im.convert('RGBA' if n.startswith(('plate_','sign_')) else 'RGB').save(os.path.join(dst,n+'.webp'),quality=90,method=6)
s=Image.new('RGB',(272*6,272*6))
for k in range(36):s.paste(Image.open(P('face_%02d.png'%k)).convert('RGB'),((k%6)*272,(k//6)*272))
s.save(os.path.join(dst,'face.webp'),quality=91,method=6)
