"""render-float.py が出した EXR を float/steel/ の WebP にまとめ、鉄板と磁石の面の素材も作る。
使い方: FONTS=<フォントの置き場所> python tools/pack-float.py <EXRのフォルダ> float/steel
必要: numpy, scipy, pillow, OpenEXR
明るさは 0〜M のリニア値を (v/M)^(1/3) で 0〜255 にしてある（steel.js の M と同じ値）。暗い所の段差が目立たず、光源の明るさも残る
"""
import os,sys,numpy as np
from PIL import Image,ImageDraw,ImageFont
from scipy import ndimage as nd
src,dst=sys.argv[1],sys.argv[2];FONTS=os.environ.get('FONTS','fonts')+'/';os.makedirs(dst,exist_ok=True)
def exr(n):
    import OpenEXR
    c=OpenEXR.File(f'{src}/{n}.exr').channels();k=next(iter(c));return (c[k].pixels if len(c)==1 else np.stack([c[x].pixels for x in 'RGB'],-1)).astype('f4')[...,:3]
has=lambda n:os.path.exists(f'{src}/{n}.exr')
def save(n,a,q=90):Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8')).save(f'{dst}/{n}.webp',quality=q,method=6);print(n,a.shape,os.path.getsize(f'{dst}/{n}.webp')//1024,'KB')
enc=lambda a,M:(np.clip(a,0,M)/M)**(1/3)
for v,t in [(v,t) for v in('','void_','arc_') for t in('','_rust','_paint','_furnace')]: # 電磁石の置き方と、床の種類ごと
    for n in('amb','key'):
        if has(v+n+t):save(v+n+t,enc(exr(v+n+t),16),91)
    if has(v+'bcnL'+t): # だいだい色の光だけなので、明るさを R=左 G=右 に入れ、色は画面側で付ける
        l,r=(exr(v+n+t)@np.array([.6,.4,0],'f4') for n in('bcnL','bcnR'));save(v+'bcn'+t,enc(np.stack([l,r,r*0],-1),16),88)
for t in ('','_rust','_paint','_furnace'): # 映り込む景色。向きを three.js の正距円筒に合わせる。投光器の照り返しは少しだけ足す
    if has('env_key'+t):e=exr('env_amb'+t)+exr('env_key'+t)*.8;save('env'+t,enc(np.roll(e,-e.shape[1]//4,1),64),92)

def film(a):a=np.clip(a*(2.51*a+.03)/(a*(2.43*a+.59)+.14),0,1);return np.where(a<.0031308,12.92*a,1.055*np.maximum(a,1e-6)**(1/2.4)-.055)
if has('card_back'): # 結果の全体表示。画面と同じ調子に焼き込み、見出しとお題の板に切り分ける（1cqw = 19.2px）
    cut=lambda a,l,t,w,h:a[round(t*19.2):round((t+h)*19.2),round(l*19.2):round((l+w)*19.2)]
    save('back',cut(film(exr('card_back')),1.25,1.25,97.5,48.3),88)
    for n in('idle','atari','hazure'):a=film(exr('card_'+n));save('card_'+n,cut(a,2.6,8.33,94.8,39.38),88);save('head_'+n,cut(a,12.7,2.08,74.6,5.42),88)

for n in('idle0','idle1','atari0','atari1','hazure0','hazure1'): # 二次元の鉄板（まわりは透明）
    if has('p2_'+n):
        import OpenEXR
        c=next(iter(OpenEXR.File(f'{src}/p2_{n}.exr').channels().values())).pixels.astype('f4');al=c[...,3:];save('p2_'+n,np.concatenate([film(c[...,:3]/np.maximum(al,1e-3)),al],-1),88)
if has('tw_00'): # 二次元の「塔・輪・鎖」の部品。裏返りの途中は1枚に並べる
    import OpenEXR
    def rig(n):c=next(iter(OpenEXR.File(f'{src}/{n}.exr').channels().values())).pixels.astype('f4');al=np.clip(c[...,3:],0,1);return np.concatenate([film(c[...,:3]/np.maximum(al,1e-3)),al],-1)
    for n in('yoke','rod','hook','link0','link1','tx0','tx1','ty0','ty1'):save('rig_'+n,rig(n),88)
    for n,cols in(('tw',6),('bm',2)):
        for j in(0,1):save(f'rig_{n}{j}',rig('%s_%02d'%(n,12*j)),88)
        fr=[rig('%s_%02d'%(n,k)) for k in range(24)];h,w=fr[1].shape[:2];a=np.zeros((h*24//cols,w*cols,4),'f4')
        for k in range(24):
            f=fr[k] if k%12 else np.asarray(Image.fromarray((fr[k]*255+.5).astype('uint8')).resize((w,h),Image.LANCZOS))/255.;a[k//cols*h:(k//cols+1)*h,k%cols*w:(k%cols+1)*w]=f
        save('rig_'+n,a,80)
if os.environ.get('SKIP'):sys.exit() # 絵だけをまとめるとき
# ---------- 鉄板（2種類。画面側で上下左右に裏返して8通りにする）
def fbm(w,h,cell,oct=6,gain=.55,seed=0,ax=1,ay=1):
    """なだらかな乱れ。0〜1、平均はだいたい .5"""
    g=np.random.default_rng(seed);o=np.zeros((h,w),'f4');a=1;t=0
    for _ in range(oct):
        n=g.random((max(2,int(h/cell/ay))+3,max(2,int(w/cell/ax))+3)).astype('f4')
        yy=np.linspace(0,n.shape[0]-3,h)+.5;xx=np.linspace(0,n.shape[1]-3,w)+.5
        o+=a*nd.map_coordinates(n,np.meshgrid(yy,xx,indexing='ij'),order=3,mode='reflect');t+=a;a*=gain;cell=max(1.2,cell/2)
    o/=t;return np.clip((o-o.mean())/(o.std()*5)+.5,0,1)
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def bumps(h,k):gy,gx=np.gradient(h);return np.clip(.5-gx*k,0,1),np.clip(.5+gy*k,0,1)
def scratches(w,h,n,seed,lo=30,hi=260):
    g=np.random.default_rng(seed);im=Image.new('L',(w*2,h*2));d=ImageDraw.Draw(im)
    for _ in range(n):
        x,y,a,l=g.uniform(0,w*2),g.uniform(0,h*2),g.normal(.15,.5),g.uniform(lo,hi)*2;d.line([x,y,x+np.cos(a)*l,y+np.sin(a)*l],fill=int(g.uniform(50,220)),width=int(g.choice([1,1,2])))
    return np.asarray(im.resize((w,h),Image.LANCZOS),'f4')/255
PW,PH=1024,486;u=PW/2.4
for v in(0,1):
    y,x=np.mgrid[0:PH,0:PW].astype('f4');dx,dy=np.minimum(x,PW-x)/u,np.minimum(y,PH-y)/u;ed=np.minimum(dx,dy) # ふちからの距離（1=2.4/2.4 単位）
    big,mid,fine=fbm(PW,PH,300,6,.6,v*9+1),fbm(PW,PH,60,6,.62,v*9+2),fbm(PW,PH,9,4,.7,v*9+3)
    corner=np.exp(-np.hypot(dx,dy)/.09)
    w=np.exp(-ed/.022)*.52+corner*.30+(mid-.5)*.62+(fine-.5)*.42+(big-.5)*.30
    chip=st(w,.395,.43);halo=st(nd.gaussian_filter(w,3),.20,.42)*(1-chip)
    sc=scratches(PW,PH,90,v+20)*st(mid,.35,.6);chip=np.maximum(chip,st(sc,.55,.8)*.8)
    bolt=np.minimum(np.hypot(x/u-.13,(y-PH/2)/u),np.hypot((PW-x)/u-.13,(y-PH/2)/u)) # ボルトのまわりの影とさびだれ
    runx=np.minimum(np.abs(x/u-.13),np.abs((PW-x)/u-.13));below=np.clip((y-PH/2)/u,0,1)
    run=np.exp(-(runx/.028)**2)*st(below,.05,.1)*np.exp(-below/.22)*(.5+fbm(PW,PH,40,4,.6,v+40,.35,4))
    drip=st(fbm(PW,PH,70,5,.6,v+50,.35,5),.70,.90)*.22
    grime=np.clip(st(big,.45,.9)*.30+st(fine*.5+mid*.5,.60,.8)*.14+np.exp(-ed/.09)*.26+np.exp(-np.clip(bolt-.078,0,9)/.014)*.55+drip*.55,0,1)
    rust=np.clip(halo*.9+run*1.0,0,1)
    steelrust=st(fbm(PW,PH,34,5,.65,v+60),.44,.60) # はげた所が鉄の地か、赤さびか
    save(f'plate{v}a',np.stack([grime,np.clip(chip,0,1),np.clip(rust*.5+steelrust*chip*.5,0,1)],-1),90) # R よごれ G はげ B さび
    hgt=-chip*1.6+nd.gaussian_filter(mid,5)*1.3+nd.gaussian_filter(fine,1.2)*.16-sc*.6+fbm(PW,PH,130,3,.5,v+70)*5 # 鉄板のわずかなうねり
    nx,ny=bumps(nd.gaussian_filter(hgt,.7),.55);rough=np.clip(.20+fine*.10+mid*.08+grime*.34+halo*.2+chip*(.12+steelrust*.3)-sc*.06,0,1)
    save(f'plate{v}b',np.stack([nx,ny,rough],-1),92)
# ---------- 磁石の面（N 赤 / S 青）
N=1024;y,x=np.mgrid[0:N,0:N].astype('f4');rr=np.hypot(x-N/2,y-N/2)/(N/2)
im=Image.new('L',(N,N));d=ImageDraw.Draw(im);f=ImageFont.truetype(FONTS+'DelaGothicOne-Regular.ttf',400);d.text((N/2,N*.255),'N',font=f,fill=255,anchor='mm');t=Image.new('L',(N,N));ImageDraw.Draw(t).text((N/2,N*.255),'S',font=f,fill=255,anchor='mm')
ink=np.maximum(np.asarray(im,'f4'),np.asarray(t.rotate(180),'f4'))/255 # 反対側から読むと S が正しい向き。回っても、どちらかが読める
big,mid,fine=fbm(N,N,300,6,.6,101),fbm(N,N,70,6,.62,102),fbm(N,N,9,4,.7,103);sc=scratches(N,N,260,104,20,300)
w=np.exp(-(1-rr).clip(0)/.018)*.46+np.exp(-np.abs(y-N/2)/N/.012)*.24+(mid-.5)*.72+(fine-.5)*.42+(big-.5)*.4;chip=np.maximum(st(w,.45,.49),st(sc*(.5+mid),.62,.85)*.8);halo=st(nd.gaussian_filter(w,4),.24,.46)*(1-chip)
lin=lambda *c:np.array(c,'f4')
col=np.where((y<N/2)[...,None],lin(.46,.020,.016),lin(.012,.060,.27))*(.70+big[...,None]*.6);col=col+(lin(.74,.70,.62)-col)*(ink*(1-st(fine*.5+mid*.5,.66,.74)))[...,None]
gr=np.clip(st(big,.5,.9)*.4+st(mid,.55,.85)*.35+np.exp(-(1-rr).clip(0)/.08)*.4,0,1)[...,None];col=col*(1-gr*.72)+lin(.03,.022,.014)*gr*.72;col=col+(lin(.13,.05,.02)-col)*(halo*.7)[...,None]
sr=st(fbm(N,N,34,5,.65,105),.46,.62)[...,None];col=col+((lin(.40,.39,.38)*(1-sr)+lin(.15,.052,.02)*sr)-col)*chip[...,None]
ring=np.exp(-np.abs(rr-.17)/.03)[...,None];col*=1-ring*.6
srgb=lambda v:np.where(v<.0031308,12.92*v,1.055*np.maximum(v,1e-6)**(1/2.4)-.055)
save('facea',srgb(col),90);nx,ny=bumps(nd.gaussian_filter(-chip*1.6+mid*2+fine*.5-sc*.6,.7),.55);save('faceb',np.stack([nx,ny,np.clip(.26+fine*.14+gr[...,0]*.3+chip*.25,0,1)],-1),90)
# ---------- 三次元で動かす磁石の素材（steel-ways.js の WEAR）：むらの元と、N・S の文字（R に N、G に S）
save('noise',np.stack([fbm(512,512,90,6,.62,201),fbm(512,512,9,4,.7,202),fbm(512,512,260,6,.6,203)],-1),90)
g=[Image.new('L',(256,256)) for _ in 'NS']
for q,ch in zip(g,'NS'):ImageDraw.Draw(q).text((128,128),ch,font=ImageFont.truetype(FONTS+'DelaGothicOne-Regular.ttf',250),fill=255,anchor='mm')
save('ns',np.stack([np.asarray(q,'f4')/255 for q in g]+[np.zeros((256,256),'f4')],-1),92)
