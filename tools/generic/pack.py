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
    os.makedirs(os.path.dirname(ROOT+dst),exist_ok=True);im.save(ROOT+dst,quality=q,method=6);print(dst,im.size,os.path.getsize(ROOT+dst)//1024,'KB')
put('darts/bg.png','darts/bg.webp',90);put('darts/light.png','darts/light.webp',95)
for i in range(24):put(f'darts/dart_{i:02d}.png',f'darts/dart_{i:02d}.webp',84,True,True)
for i in range(18):put(f'darts/fly_{i:02d}.png',f'darts/fly_{i:02d}.webp',76,True)
for f in('rail','throw_off','rail_wide','spin_off'):put(f'darts/{f}.png',f'generic/{f}.webp',92,True)
for f in('iron','rust','paint'):put(f'wheel/w_bg_{f}.png',f'wheel/bg-{f}.webp',88)
for f in('light','spec'):put(f'wheel/w_{f}.png',f'wheel/{f}.webp',95)
for f in('hub','pin','rail','spin_off',*(f'pegs_{i}' for i in range(6))):put(f'wheel/w_{f}.png',f'wheel/{f}.webp',90,True)
put('bingo/bg.png','bingo/bg.webp',90);put('bingo/full.png','bingo/full.webp',90)
for k in 'BINGO':put(f'bingo/ball_{k}.png',f'bingo/ball_{k}.webp',90,True)
for a,b in(('darts/lut.png','darts/lut.png'),('wheel/w_lut.png','wheel/lut.png'),('bingo/rects.json','bingo/rects.json')):
    if os.path.exists(W+a):shutil.copy(W+a,ROOT+b)
if len(glob.glob(W+'bingo/spin_*.png'))>=130: # カゴの動画。色の範囲を絵とそろえる
    import imageio_ffmpeg
    F=[imageio_ffmpeg.get_ffmpeg_exe(),'-y','-loglevel','error','-framerate','25','-i',W+'bingo/spin_%03d.png','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv']
    subprocess.run(F+['-c:v','libx264','-crf','17','-preset','slow','-g','25','-movflags','+faststart',ROOT+'bingo/spin.mp4'],check=True)
    subprocess.run(F+['-c:v','libvpx-vp9','-crf','26','-b:v','0','-g','25','-row-mt','1',ROOT+'bingo/spin.webm'],check=True)
    for f in('mp4','webm'):print('spin.'+f,os.path.getsize(ROOT+'bingo/spin.'+f)//1024,'KB')
