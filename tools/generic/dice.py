"""サイコロ（写実）の台を描く。使い方: python dice.py <作業フォルダ> <bg|env> [draft]
  bg   TRPG の卓（木とフェルトのトレイ、地図、ろうそく、本、コマ、金貨、羊皮紙） → bg.png     env 部屋の映り込み（正距円筒） → env.png と、カメラ・光の値 cam.json
サイコロそのものは、転がり方が毎回変わるので dice.html が描く"""
from common import *
import json
JOB=ARGS[0];s=reset(80,133 if JOB=='bg' else 100);EL=math.radians(58);D=30.;TG=Vector((-2.35,-.35,.3));cd=bpy.data.cameras.new('c');cam=link(bpy.data.objects.new('c',cd));cd.lens=50;cd.sensor_width=36
cam.location=TG+Vector((0,-math.cos(EL)*D,math.sin(EL)*D));cam.rotation_euler=(math.pi/2-EL,0,0);s.camera=cam
CJ=json.load(open(OUT+'cam.json')) if os.path.exists(OUT+'cam.json') else {};CJ.update(pos=list(cam.location),el=EL,f=50/36*1920);json.dump(CJ,open(OUT+'cam.json','w'))
# 光は、部屋の HDRI（弱く全体を照らす）と、左ななめ上の主光源1つだけ
KEY,HUE=(-8.5,2.2,8.),(1.,.86,.68);world(.55,60,(1.,.90,.78));key=area(KEY,(0,0,0),1.5,3600,HUE);key.visible_camera=False
def tray():
    ft=M('felt');ob=ft.tc.outputs['Object'];v=ft.new('VectorMath',operation='ADD');ft.lk(ob,v.inputs[0]);w=ft.new('TexNoise');w.inputs['Scale'].default_value=5.;ft.lk(ob,w.inputs['Vector']);k=ft.new('VectorMath',operation='SCALE');k.inputs['Scale'].default_value=.35;ft.lk(w.outputs[1],k.inputs[0]);ft.lk(k.outputs[0],v.inputs[1]);v=v.outputs[0]
    # フェルト：からんだ短い毛。向きの違う細長い模様を3つ重ね、もつれとむらを足す
    h=None
    for a,sc in((.3,(1,7,1)),(1.4,(1,8,1)),(2.4,(1,6,1))):
        r=ft.new('Mapping');r.inputs['Rotation'].default_value=(0,0,a);ft.lk(v,r.inputs[0]);n=ft.ramp(ft.noise(10,3,.6,sc,.5,r.outputs[0]),.46,.68);h=n if h is None else ft.math('MAXIMUM',h,n)
    c=ft.noise(17,5,.65);g=ft.math('ADD',ft.math('MULTIPLY',h,.65),ft.math('MULTIPLY',c,.35));big=ft.noise(.9,4,.6)
    col=ft.mix(ft.math('ADD',ft.math('MULTIPLY',g,.8),ft.math('MULTIPLY',big,.35)),(.040,.0028,.006),(.185,.018,.028));ft.set(col=col,rough=1.,sheen=.10,spec=.03);ft.bump(g,.75,.022)
    box('in',12.4,7.6,.1,(0,0,-.1),ft.m,0)
    wn=wood('wn',(.050,.018,.008),(.20,.080,.032),.9);wv=wood('wv',(.050,.018,.008),(.20,.080,.032),.9,vertical=True);br=brass()
    for y in(-1,1):box('fr',13.9,.75,1.25,(0,y*4.17,-.2),wn,.12,6)
    for x in(-1,1):box('fr',.75,7.62,1.25,(x*6.57,0,-.2),wv,.12,6)
    for y in(-1,1):box('br',12.4,.035,.02,(0,y*4.17,1.052),br,.008,2)
    for x in(-1,1):box('br',.035,8.3,.02,(x*6.57,0,1.053),br,.008,2)
    for x in(-1,1):
        for y in(-1,1):box('bc',1.0,1.0,.06,(x*6.52,y*4.12,1.05),br,.02,3,.1);cyl('bc',.09,.05,(x*6.52,y*4.12,1.11),br,.02,24,3)
    box('tb',40,30,.3,(0,0,-.5),wood('tb',(.022,.010,.006),(.075,.034,.018),.6,.5),0)
def paper(name,w,h,dpi=100,seed=3,fn=None):
    """古い羊皮紙の絵（ふちは不ぞろい）。fn(描く道具, 倍率) で書き込む"""
    import numpy as np
    from PIL import ImageFilter
    W_,H_=int(w*dpi),int(h*dpi);r=np.random.default_rng(seed)
    def cloud(a):
        z=np.zeros((H_,W_));
        for k in(3,7,18,60):z+=np.array(Image.fromarray(r.random((max(2,H_*k//W_)+1,k+1)).astype('float32')).resize((W_,H_),Image.BICUBIC))/k**.55
        z-=z.min();return z/z.max()
    c=cloud(0);y,x=np.mgrid[0:H_,0:W_];e=np.minimum(np.minimum(x,W_-1-x),np.minimum(y,H_-1-y))/dpi;edge=np.clip(1-e/.9,0,1)**2
    col=np.array([.66,.47,.255])*(1-.30*c[...,None]-.42*edge[...,None])*np.array([1,.97-.0,.92])
    ink=Image.new('L',(W_,H_),0)
    if fn:fn(ImageDraw.Draw(ink),dpi,W_,H_)
    k=np.array(ink.filter(ImageFilter.GaussianBlur(dpi*.006)))/255*(.62+.38*cloud(1));col=col*(1-k[...,None])+np.array([.085,.038,.016])*k[...,None]
    al=(e+(cloud(2)-.5)*.16>.035)
    a=np.dstack([np.clip(col,0,1)**(1/2.2),al]);p=ROOT+f'tex/dice_{name}.png';Image.fromarray((a*255+.5).astype('uint8'),'RGBA').save(p)
    m=M(name);t=m.new('TexImage',extension='CLIP');t.image=bpy.data.images.load(p);m.lk(m.tc.outputs['UV'],t.inputs[0]);m.set(col=t.outputs[0],rough=.82,spec=.2);m.lk(t.outputs[1],m.b.inputs['Alpha']);m.bump(m.noise(6,8,.7),.35,.02);return m.m
def sheet(name,w,h,loc,rot,mat,wave=.05,seed=1):
    """紙を置く。ふちが少し浮いて波打つ"""
    r=random.Random(seed);a=[(r.uniform(.4,1.2),r.uniform(.4,1.2),r.uniform(0,6)) for _ in range(4)];N=48;V=[];uv=[]
    for j in range(N+1):
        for i in range(N+1):
            u,v=i/N,j/N;x,y=(u-.5)*w,(v-.5)*h;e=max(abs(u-.5),abs(v-.5))*2;V.append((x,y,.012+wave*(.35+e**3*1.3)*(1+sum(math.sin(p*x+q*y+f) for p,q,f in a)/4)));uv.append((u,v))
    o=mesh(name,V,[(j*(N+1)+i,j*(N+1)+i+1,(j+1)*(N+1)+i+1,(j+1)*(N+1)+i) for j in range(N) for i in range(N)],mat,loc);l=o.data.uv_layers.new()
    for q in o.data.loops:l.data[q.index].uv=uv[q.vertex_index]
    o.rotation_euler=(0,0,math.radians(rot));return o
def chart(d,s,W_,H_):
    """冒険の地図：海岸線、山、森、川、道、町、方位"""
    r=random.Random(12);ln=lambda p,w:d.line(p,fill=255,width=max(1,int(w*s)),joint='curve')
    for k in(.0,.10,.19):
        p=[];ph=[r.uniform(0,6) for _ in range(5)] if not k else ph
        for i in range(181):
            a=i*math.pi/90;q=1+sum(math.sin((n+2)*a+ph[n])*.09/(n*.5+1) for n in range(5))+.02*math.sin(23*a+ph[0]);p.append((W_/2+W_*(.36+k*.10)*q*math.cos(a),H_/2+H_*(.36+k*.14)*q*math.sin(a)))
        ln(p,.045 if not k else .014)
    for _ in range(26):
        x,y=W_*r.uniform(.27,.50),H_*r.uniform(.26,.48);h=s*r.uniform(.22,.42);ln([(x-h*.7,y),(x,y-h),(x+h*.7,y)],.026);[ln([(x+h*(.10+.13*k),y-h*(.80-.20*k)),(x+h*(.02+.13*k),y-h*(.42-.20*k))],.013) for k in range(3)]
    for _ in range(46):
        x,y=W_*r.uniform(.54,.74),H_*r.uniform(.28,.52);h=s*.10;d.ellipse((x-h,y-h*1.4,x+h,y+h*.6),outline=255,width=int(.016*s));ln([(x,y+h*.6),(x,y+h*1.5)],.016)
    p=[(W_*(.44+.05*math.sin(i*.35)+i*.0035),H_*(.44+i*.0095)) for i in range(40)];ln(p,.03)
    T=[(.33,.60),(.52,.66),(.68,.60),(.60,.40)]
    for (a,b),(c,e) in zip(T,T[1:]):
        for i in range(0,20,2):f=lambda u:(W_*(a+(c-a)*u),H_*(b+(e-b)*u+.02*math.sin(u*7)));ln([f(i/20),f((i+1)/20)],.022)
    for x,y in T:h=s*.12;x*=W_;y*=H_;d.rectangle((x-h,y-h*.6,x+h,y+h*.8),fill=255);d.polygon([(x-h*1.3,y-h*.6),(x,y-h*1.8),(x+h*1.3,y-h*.6)],fill=255)
    x,y,q=W_*.86,H_*.80,s*.62
    for i in range(8):
        a=i*math.pi/4;l=q if i%2==0 else q*.6;b=.16*q;d.polygon([(x+l*math.sin(a),y-l*math.cos(a)),(x+b*math.sin(a+.8),y-b*math.cos(a+.8)),(x,y)],fill=255);ln([(x,y),(x+b*math.sin(a-.8),y-b*math.cos(a-.8)),(x+l*math.sin(a),y-l*math.cos(a))],.014)
    d.ellipse((x-q*.72,y-q*.72,x+q*.72,y+q*.72),outline=255,width=int(.016*s))
    for i in range(1,12):ln([(W_*i/12,H_*.05),(W_*i/12,H_*.95)],.005)
    for i in range(1,8):ln([(W_*.04,H_*i/8),(W_*.96,H_*i/8)],.005)
    m=s*.16;d.rectangle((m,m,W_-m,H_-m),outline=255,width=int(.03*s));d.rectangle((m*1.5,m*1.5,W_-m*1.5,H_-m*1.5),outline=255,width=int(.012*s))
def table():
    """トレイのまわりに置くもの。左の羊皮紙には、ページがデッキの一覧を書く"""
    Z=-.2;br=brass('ob',.24,(.80,.52,.18))
    sheet('map',11.5,8.2,(6.4,5.6,Z),-9,paper('map',11.5,8.2,150,5,chart),.05,2);sheet('map2',9.5,7.,(-5.6,6.6,Z+.02),14,paper('map2',9.5,7.,150,9,chart),.05,5)
    sheet('ls',5.9,10.85,(-10.0,.42,Z+.16),0,paper('ls',5.9,10.85,170,21),.02,8)
    # ろうそく：受け皿、とけたろう、しん、炎
    def candle(x,y,h,r=.42,seed=1):
        q=random.Random(seed);wx=M('wx'+str(seed)).set(col=(.80,.66,.42),rough=.45,sss=.5,spec=.4);wx.b.inputs['Subsurface Radius'].default_value=(.6,.25,.08);wx.b.inputs['Subsurface Scale'].default_value=.35
        lathe('dish',[(0,.0),(.72,.0),(.98,.10),(1.05,.17),(1.0,.19),(.72,.07),(0,.07)],(x,y,Z),br,96);lathe('wax',[(0,.07),(r*1.25,.07),(r*1.06,.16),(r,.4),(r*.98,h-.08),(r*.90,h),(r*.72,h-.05),(r*.4,h-.12),(0,h-.13)],(x,y,Z),wx.m,96)
        for i in range(6):a=q.uniform(0,6.28);l=q.uniform(.3,.8)*h;tube('drip',[(x+r*.97*math.cos(a),y+r*.97*math.sin(a),Z+h-.05-l*k/6) for k in range(7)],.055,wx.m)
        tube('wick',[(x,y,Z+h-.14),(x+.01,y,Z+h),(x+.04,y,Z+h+.12)],.022,M('wk').set(col=(.01,.008,.006),rough=.9).m)
        fl=M('fl'+str(seed));fl.set(col=(0.,0.,0.),emit=(1.,.50,.12),es=26.);lathe('flame',[(0,0),(.07,.05),(.105,.15),(.085,.28),(.045,.42),(.012,.54),(0,.57)],(x+.04,y,Z+h+.06),fl.m,48)
        d=bpy.data.lights.new('cd','POINT');d.energy=90;d.color=(1.,.50,.18);d.shadow_soft_size=.16;o=link(bpy.data.objects.new('cd',d));o.location=(x+.04,y,Z+h+.9)
    candle(-6.0,5.75,1.5,.42,1);candle(-4.35,6.5,.95,.36,2)
    # 革の本：金の枠と留め金
    lt=M('lt');h=lt.noise(9,8,.7);lt.set(col=lt.mix(lt.noise(1.4,5),(.028,.050,.034),(.050,.085,.058)),rough=.5,spec=.35);lt.bump(h,.5,.03);pg=M('pg');pg.set(col=pg.mix(pg.ramp(pg.noise(14,3,.6,(.2,.2,9)),.4,.6),(.36,.25,.13),(.60,.45,.26)),rough=.8)
    def book(x,y,w,h_,d,a,z=Z):
        P_=[box('bk',w-.16,h_-.2,d,(0,0,.08),pg.m,.02),box('bk',w,h_,.09,(0,0,0),lt.m,.035,4,.1),box('bk',w,h_,.09,(0,0,.08+d),lt.m,.035,4,.1),box('bk',.16,h_,d+.17,(-w/2+.05,0,0),lt.m,.07,6,.05)]
        for u,v,p,q in((0,1,w-.6,.045),(0,-1,w-.6,.045)):P_.append(box('bk',p,q,.02,(u,v*(h_/2-.3),d+.165),br,.006,2))
        for u in(-1,1):P_.append(box('bk',.045,h_-.6,.02,(u*(w/2-.3),0,d+.165),br,.006,2))
        P_.append(box('bk',.62,.62,.03,(0,0,d+.165),br,.012,3,.31));P_+=[cyl('bk',.10,.05,(i*(w/2-.3),j*(h_/2-.3),d+.165),br,.02,24,3) for i in(-1,1) for j in(-1,1)]
        for o in P_:o.location=(x+o.location.x*math.cos(a)-o.location.y*math.sin(a),y+o.location.x*math.sin(a)+o.location.y*math.cos(a),z+o.location.z);o.rotation_euler=(0,0,a)
    book(6.0,6.5,3.1,2.5,.55,-.16)
    # コマ：戦士・魔法使い・僧侶の形にひいた、木の駒
    def pawn(x,y,col,kind,s=1.):
        m=M('pw'+kind);m.set(col=m.mix(m.ramp(m.noise(5,5,.6,(3,3,.4)),.35,.65),tuple(c*.55 for c in col),col),rough=.32,coat=.6,coatr=.12)
        body=[(0,0),(.36,0),(.38,.05),(.36,.11),(.27,.15),(.20,.26),(.15,.50),(.17,.62),(.21,.66),(.17,.70),(.10,.72)]
        head={'a':[(.10,.72),(.18,.80),(.205,.92),(.17,1.05),(.08,1.12),(0,1.13)],'b':[(.10,.72),(.17,.80),(.18,.88),(.34,.90),(.33,.93),(.17,.97),(.10,1.18),(.03,1.38),(0,1.40)],'c':[(.10,.72),(.16,.78),(.22,.92),(.24,1.08),(.21,1.10),(.18,1.0),(0,.98)]}[kind]
        lathe('pawn',[(r*s,z*s) for r,z in body+head],(x,y,Z+.04),m.m,64)
    pawn(1.3,5.75,(.42,.030,.022),'a');pawn(2.5,6.15,(.030,.085,.32),'b');pawn(3.6,5.65,(.55,.36,.10),'c')
    # 金貨
    q=random.Random(4);co=brass('co',.26,(.86,.58,.20));rim=lambda x,y,z,a=0,t=0:lathe('coin',[(0,.0),(.27,.0),(.29,.015),(.29,.045),(.27,.06),(.235,.06),(.225,.048),(0,.048)],(x,y,z),co,48)
    for i in range(4):rim(9.35+q.uniform(-.05,.05),4.0+q.uniform(-.05,.05),Z+.04+i*.062)
    for x,y in((8.75,4.55),(8.3,5.1),(8.55,3.6),(9.25,3.15),(2.3,-5.85),(2.75,-6.25),(-1.6,5.7)):rim(x,y,Z+.05)
    # 鉛筆：手前の右に
    a=math.radians(7);yl=M('yl').set(col=(.36,.030,.018),rough=.3,coat=.7).m;wd_=M('pw').set(col=(.55,.34,.17),rough=.7).m;ld=M('ld').set(col=(.02,.02,.02),rough=.4).m
    def rod(name,r0,r1,l,at,mat,n=6):o=lathe(name,[(0,0),(r0,0),(r1,l),(0,l)],(3.6+at*math.cos(a),-6.15+at*math.sin(a),Z+.14),mat,n);o.rotation_euler=(0,math.pi/2,a);return o
    rod('pc',.12,.12,3.4,0,yl);rod('pc',.12,.035,.38,3.4,wd_,24);rod('pc',.035,.004,.11,3.78,ld,16);rod('pc',.122,.122,.22,-.22,br,24);rod('pc',.115,.10,.24,-.46,M('er').set(col=(.45,.11,.10),rough=.9).m,24)
if JOB=='bg':table()
tray()
if JOB=='env':
    """env.png：台の中から見た部屋（主光源は写さない）。cam.json：主光源の位置と強さ、部屋の光をならした9つの係数（球面調和）"""
    import numpy as np
    r=s.render;f=r.image_settings;f.file_format='OPEN_EXR';f.color_mode='RGB';r.resolution_percentage=100
    def grab(w,h):
        r.resolution_x,r.resolution_y=w,h;r.filepath=OUT+'t.exr';bpy.ops.render.render(write_still=True);im=bpy.data.images.load(OUT+'t.exr');a=np.array(im.pixels[:]).reshape(h,w,-1)[::-1,:,:3].copy();bpy.data.images.remove(im);os.remove(OUT+'t.exr');return a
    cd.type='PANO'
    try:cd.panorama_type='EQUIRECTANGULAR'
    except Exception:cd.cycles.panorama_type='EQUIRECTANGULAR'
    cam.location=(0,0,.9);cam.rotation_euler=(math.pi/2,0,0);a=grab(1024,512);print('LIGHT env',a.max(),a.mean(axis=(0,1)));Image.fromarray((np.clip(a/16,0,1)**.25*255+.5).astype('uint8')).save(OUT+'env.png')
    th=(.5-(np.arange(512)+.5)/512)*math.pi;ph=((np.arange(1024)+.5)/1024-.5)*2*math.pi;ph,th=np.meshgrid(ph,th);x,y,z=np.sin(ph)*np.cos(th),np.cos(ph)*np.cos(th),np.sin(th);dw=np.cos(th)*(math.pi/512)*(2*math.pi/1024)
    Y=[.282095+0*x,.488603*y,.488603*z,.488603*x,1.092548*x*y,1.092548*y*z,.315392*(3*z*z-1),1.092548*x*z,.546274*(x*x-y*y)];A=[1,2/3,2/3,2/3,.25,.25,.25,.25,.25] # すでに π で割ってある
    sh=[[round(float((a[...,c]*q*dw).sum()*k),5) for c in range(3)] for q,k in zip(Y,A)]
    for o in list(bpy.data.objects):
        if o.type=='MESH':rm(o)
    s.world.node_tree.nodes['Background'].inputs[1].default_value=0;box('w',2,2,.1,(0,0,-.1),M('w').set(col=(1.,1.,1.),rough=1.,spec=0.).m,0);cd.type='ORTHO';cd.ortho_scale=.2;cam.location=(0,0,5);cam.rotation_euler=(0,0,0);v=grab(32,18).mean(axis=(0,1));print('LIGHT key',v)
    q=json.load(open(OUT+'cam.json'));L=math.hypot(*KEY);q.update(key=list(KEY),kc=[round(float(c)*L/KEY[2]*L*L,3) for c in v],sh=sh);json.dump(q,open(OUT+'cam.json','w'))
if JOB=='bg':curve();shot('bg')
