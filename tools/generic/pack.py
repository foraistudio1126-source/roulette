"""描いた絵を、ページが読む darts/ bingo/ wheel/ generic/ にまとめる。使い方: python pack.py <作業フォルダ>（ffmpeg は imageio-ffmpeg のもの）"""
import glob,os,shutil,subprocess,sys,json
from PIL import Image,ImageChops,ImageFilter
W=os.path.abspath(sys.argv[1])+'/out/';ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))+'/'
def put(src,dst,q=88,alpha=False,soft=False):
    if not os.path.exists(W+src):print('  まだない:',src);return
    if os.path.exists(ROOT+dst) and os.path.getmtime(ROOT+dst)>os.path.getmtime(W+src):return # 絵が新しくなったものだけ
    im=Image.open(W+src).convert('RGBA' if alpha else 'RGB')
    if soft: # 切り抜きのふちで影が切れて見えないよう、外側へ薄くする
        w,h=im.size;m=Image.new('L',(w,h),0);d=max(4,w//9);m.paste(255,(d,d,w-d,h-d));im.putalpha(ImageChops.multiply(im.getchannel('A'),m.filter(ImageFilter.GaussianBlur(d*.42))))
    os.makedirs(os.path.dirname(ROOT+dst),exist_ok=True)
    tmp=ROOT+dst+'.tmp';im.save(tmp,'WEBP',quality=q,method=6);os.replace(tmp,ROOT+dst);print(dst,im.size,os.path.getsize(ROOT+dst)//1024,'KB') # 途中で切れても、壊れた絵を残さない
put('darts/bg.png','darts/bg.webp',90);put('darts/light.png','darts/light.webp',95)
for i in range(24):put(f'darts/dart_{i:02d}.png',f'darts/dart_{i:02d}.webp',84,True,True)
for i in range(18):put(f'darts/fly_{i:02d}.png',f'darts/fly_{i:02d}.webp',76,True)
for a,b in(('rail','rail_throw'),('throw_off','throw_off'),('rail_wide','rail_wide'),('spin_off','spin_off')):put(f'darts/{a}.png',f'generic/{b}.webp',92,True) # generic/rail.webp（SPIN）は、以前に描いたもの
for f in('iron','rust','paint'):put(f'wheel/w_bg_{f}.png',f'wheel/bg-{f}.webp',88)
put('wheel/w_light0.png','wheel/light0.webp',95);put('looks/plain_hub.png','wheel/hub0.webp',90,True)
for f in('wood','brick'):put(f'darts/plain_{f}.png',f'wheel/dart/bg-{f}.webp',88)
put('darts/pin.png','wheel/dart/pin.webp',90,True)
for k,bg in(('cup',('deck','table')),('casino',('green','blue')),('board',('town','desk'))):
    for f in bg:put(f'looks/{k}_bg_{f}.png',f'wheel/{k}/bg-{f}.webp',88)
    for f in('light','spec'):put(f'looks/{k}_{f}.png',f'wheel/{k}/{f}.webp',95)
    if os.path.exists(W+f'looks/{k}_lut.png'):shutil.copy(W+f'looks/{k}_lut.png',ROOT+f'wheel/{k}/lut.png')
for a,b in(('cup_top','cup/cup'),('cup_pin','cup/pin'),('ball','cup/ball'),('board_hub','board/hub'),('board_pin','board/pin'),('casino_ball','casino/ball'),*((f'casino_hub_{i}',f'casino/hub_{i}') for i in range(6)),*((f'car_{i}',f'ferris/car_{i}') for i in range(6))):put(f'looks/{a}.png',f'wheel/{b}.webp',90,True,'cup_top'==a)
put('pong/bg.png','pong/bg.webp',90);put('pong/ball.png','pong/ball.webp',90,True)
for r in range(3):
    for c in range(9):put(f'pong/cup_{r}_{c}.png',f'pong/cup_{r}_{c}.webp',86,True,True)
put('dice/bg.png','dice/bg.webp',78);put('dice/env.png','dice/env.webp',95)
for a,b in(('pong/cam.json','pong/cam.json'),('dice/cam.json','dice/cam.json'),('dice/lut.png','dice/lut.png')):
    if os.path.exists(W+a):shutil.copy(W+a,ROOT+b)
for f in('light','spec'):put(f'wheel/w_{f}.png',f'wheel/{f}.webp',95)
for f in('hub','pin','rail','spin_off',*(f'pegs_{i}' for i in range(6))):put(f'wheel/w_{f}.png',f'wheel/{f}.webp',90,True)
put('bingo/bg.png','bingo/bg.webp',90);put('bingo/full.png','bingo/full.webp',90)
for k in('t30','t80'):put(f'bingo/bg_{k}.png',f'bingo/{k}/bg.webp',90);put(f'bingo/full_{k}.png',f'bingo/{k}/full.webp',90)
put('bingo/bg_free.png','bingo/free/bg.webp',90)
PART=[[W+f'bingo/part_{k}_{i}.png' for i in range(9)] for k in('hole','lid',*'BINGO')]
if all(os.path.exists(f) for r in PART for f in r): # 穴・ふた・玉（自由の盤とふた）。横に盤の9か所、縦に種類で1枚に並べる。1つは 280px で、半径 35px の穴の2倍
    import numpy as np
    S=280;yy,xx=np.mgrid[0:S,0:S];d=np.hypot(xx-S/2+.5,yy-S/2+.5)/70;ring=(d>1.75)&(d<1.95);fade=np.clip((1.95-d)/.6,0,1);fade=fade*fade*(3-2*fade);sheet=Image.new('RGBA',(S*9,S*7));disc=[]
    for j,row in enumerate(PART):
        for i,f in enumerate(row):
            c=np.array(Image.open(f).convert('RGBA')).astype(float)
            a=c[...,3];base=np.median(a[ring]);c[...,3]=np.where(d<1.05,a,np.clip((a-base)/(255-base)*255,0,255)*fade) # まわりの影を、外へ向けて消す
            if j==2:k=(c[...,:3].min(2)>150)&(d<.9);disc.append([round(float((xx[k].mean()+.5-S/2)/70),3),round(float((yy[k].mean()+.5-S/2)/70),3)]) # 玉の白い丸の中心（穴の半径を1とする）
            sheet.paste(Image.fromarray(c.round().astype('uint8')),(i*S,j*S))
    os.makedirs(ROOT+'bingo/free',exist_ok=True);sheet.save(ROOT+'bingo/free/part.webp','WEBP',quality=88,method=6)
    q=json.load(open(W+'bingo/rects_free.json'));q['disc']=disc;json.dump(q,open(ROOT+'bingo/free/rects.json','w'));print('bingo/free/part.webp',sheet.size,disc)
for k in 'BINGO':put(f'bingo/ball_{k}.png',f'bingo/ball_{k}.webp',90,True)
for a,b in(('darts/lut.png','darts/lut.png'),('wheel/w_lut.png','wheel/lut.png'),('bingo/rects.json','bingo/rects.json'),('bingo/rects_t30.json','bingo/t30/rects.json'),('bingo/rects_t80.json','bingo/t80/rects.json')):
    if os.path.exists(W+a):shutil.copy(W+a,ROOT+b)
for e,d in(('',''),('_t30','t30/'),('_t80','t80/'),('_free','free/')): # カゴの動画。色の範囲を絵とそろえる
    a,b=W+f'bingo/spin{e}_%03d.png',ROOT+f'bingo/{d}spin.'
    if len(glob.glob(W+f'bingo/spin{e}_[0-9][0-9][0-9].png'))<130 or os.path.exists(b+'mp4') and os.path.getmtime(b+'mp4')>=os.path.getmtime(a%0):continue
    import imageio_ffmpeg
    F=[imageio_ffmpeg.get_ffmpeg_exe(),'-y','-loglevel','error','-framerate','25','-i',a,'-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv']
    subprocess.run(F+['-c:v','libx264','-crf','17','-preset','slow','-g','25','-movflags','+faststart',b+'mp4'],check=True)
    subprocess.run(F+['-c:v','libvpx-vp9','-crf','26','-b:v','0','-g','25','-row-mt','1',b+'webm'],check=True)
    for f in('mp4','webm'):print(d+'spin.'+f,os.path.getsize(b+f)//1024,'KB')
for t in('day','dusk','night'): # 観覧車（写実）。ゴンドラは、横に場所16・縦に色6で1枚に並べる
    put(f'park/bg_{t}.png',f'wheel/park/bg-{t}.webp',88);put(f'park/pin_{t}.png',f'wheel/park/pin_{t}.webp',90,True)
    for k in range(6):put(f'park/frame_{t}_{k}.png',f'wheel/park/frame_{t}_{k}.webp',84,True)
    F=[[W+f'park/car_{t}_{c}_{q:02d}.png' for q in range(16)] for c in range(6)]
    new=max((os.path.getmtime(f) if os.path.exists(f) else 9e99) for r in F for f in r);sheet=W+f'park/sheet_{t}.png'
    if new<9e99 and not(os.path.exists(sheet) and os.path.getmtime(sheet)>new):   # 変わっていないシートは作り直さない
        im=Image.new('RGBA',(5120,1920))
        for c,r in enumerate(F):
            for q,f in enumerate(r):im.paste(Image.open(f).resize((320,320),Image.LANCZOS),(q*320,c*320))
        im.save(sheet)
    put(f'park/sheet_{t}.png',f'wheel/park/car_{t}.webp',80,True)
