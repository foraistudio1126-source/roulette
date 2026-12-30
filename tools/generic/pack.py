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
for f in('iron','rust','paint'):put(f'wheel/w_many_{f}.png',f'wheel/many-{f}.webp',84)
put('wheel/w_light0.png','wheel/light0.webp',95);put('looks/plain_hub.png','wheel/hub0.webp',90,True)
for f in('wood','brick'):put(f'darts/plain_{f}.png',f'wheel/dart/bg-{f}.webp',88)
for f in('wood','brick'):put(f'darts/many_{f}.png',f'wheel/dart/many-{f}.webp',84)
put('darts/pin.png','wheel/dart/pin.webp',90,True)
for k,bg in(('cup',('deck','table')),('casino',('green','blue')),('board',('town','desk'))):
    for f in bg:put(f'looks/{k}_bg_{f}.png',f'wheel/{k}/bg-{f}.webp',88);put(f'looks/{k}_many_{f}.png',f'wheel/{k}/many-{f}.webp',84 if k=='cup' else 94)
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
for k in 'BINGO':put(f'bingo/ball_{k}.png',f'bingo/ball_{k}.webp',90,True)
for a,b in(('darts/lut.png','darts/lut.png'),('wheel/w_lut.png','wheel/lut.png'),('bingo/rects.json','bingo/rects.json')):
    if os.path.exists(W+a):shutil.copy(W+a,ROOT+b)
if len(glob.glob(W+'bingo/spin_*.png'))>=130 and os.path.getmtime(ROOT+'bingo/spin.mp4')<os.path.getmtime(W+'bingo/spin_000.png'): # カゴの動画。色の範囲を絵とそろえる
    import imageio_ffmpeg
    F=[imageio_ffmpeg.get_ffmpeg_exe(),'-y','-loglevel','error','-framerate','25','-i',W+'bingo/spin_%03d.png','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv']
    subprocess.run(F+['-c:v','libx264','-crf','17','-preset','slow','-g','25','-movflags','+faststart',ROOT+'bingo/spin.mp4'],check=True)
    subprocess.run(F+['-c:v','libvpx-vp9','-crf','26','-b:v','0','-g','25','-row-mt','1',ROOT+'bingo/spin.webm'],check=True)
    for f in('mp4','webm'):print('spin.'+f,os.path.getsize(ROOT+'bingo/spin.'+f)//1024,'KB')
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
