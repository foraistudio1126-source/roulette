"""render-steel.py が出した PNG を steel/ の WebP にまとめる。
使い方: python tools/pack-steel.py <PNGのフォルダ> steel
設定パネルの見本 th_full / th_part は画面の写しなので、ここでは作らない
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
    elif n.startswith('vbeam_'): # 電磁石のない壁に当たる回転灯の光：steel/ の beam_* に、電磁石の所だけを差し替える
        b=Image.open(os.path.join(dst,n[1:]+'.webp')).convert('RGB');m=Image.new('L',im.size,0);ImageDraw.Draw(m).rectangle([13,-40,im.width-14,im.height-14],fill=255)
        b.paste(im.convert('RGB'),(310,0),m.filter(ImageFilter.GaussianBlur(5)));b.save(os.path.join(dst,n+'.webp'),quality=72,method=6)
    elif n.startswith('board_'): # 全体表示の板。周りの余白を落とす
        im.crop(im.getchannel('A').point(lambda v:255*(v>250)).getbbox()).save(os.path.join(dst,n+'.webp'),quality=84,method=6)
    elif n.startswith('void_'): # 電磁石のない壁。左右と下の端をぼかす
        im=im.convert('RGB');w,h=im.size;m=Image.new('L',(w,h),0);ImageDraw.Draw(m).rectangle([26,-60,w-27,h-27],fill=255)
        im.putalpha(m.filter(ImageFilter.GaussianBlur(9)));im.save(os.path.join(dst,n+'.webp'),quality=88,method=6)
    elif n.startswith('bare_'): # 操作盤のない壁。上と左右の端をぼかして、背景になじませる
        im=im.convert('RGB');w,h=im.size;m=Image.new('L',(w,h),0);ImageDraw.Draw(m).rectangle([20,20,w-21,h+60],fill=255)
        im.putalpha(m.filter(ImageFilter.GaussianBlur(7)));im.save(os.path.join(dst,n+'.webp'),quality=86,method=6)
    else:
        if n.startswith('bg_day'):im.convert('RGB').resize((480,270)).save(os.path.join(dst,'th_'+(n[7:] or 'iron')+'.webp'),quality=80,method=6)
        im.convert('RGBA' if n.startswith(('plate_','sign_')) else 'RGB').save(os.path.join(dst,n+'.webp'),quality=90,method=6)
if not os.path.exists(P('face_00.png')):sys.exit() # 背景や板だけを描き直したとき
s=Image.new('RGB',(272*6,272*6))
for k in range(36):s.paste(Image.open(P('face_%02d.png'%k)).convert('RGB'),((k%6)*272,(k//6)*272))
s.save(os.path.join(dst,'face.webp'),quality=91,method=6)
