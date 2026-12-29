"""シンプルなルーレットの「観覧車（写実）」の絵を描く。使い方: python park.py <作業フォルダ> <仕事> <day|dusk|night> [draft]
  sky    空と雲（numpy だけで描く。bg の前に実行する）
  bg     遊園地と、観覧車を支える柱・乗り場
  frame  回る骨組み。24回対称なので、15度を6コマに分けて描く（光の向きが変わらないように）
  car    ゴンドラ。6色 × 円の上の16か所（見る角度が変わるので、場所ごとに描く）
  pin    てっぺんを指す、電球の矢印
ほかの絵と違い、横が x、上が y、手前が z。1 = 100px。観覧車の軸は画面の 960,400、支点の円の半径は 3.15"""
from common import *
import numpy as np
JOB,T=ARGS[0],ARGS[1];D=45.;R=3.15;HUB=400;G=-6.35;HORIZON=720 # D=カメラまでの距離、G=地面の高さ（軸が 0）
SUN={'day':((-6,8,6),5.4,(1.,.94,.84),.012),'dusk':((-9,2.6,5),2.5,(1.,.52,.24),.03),'night':((-4,9,5),.10,(.55,.68,1.),.05)}[T]
SKY={'day':((.17,.36,.80),(.62,.78,.95),(.30,.29,.26),.72),'dusk':((.14,.15,.36),(.95,.46,.28),(.10,.075,.075),.62),'night':((.010,.014,.045),(.075,.055,.095),(.06,.042,.03),.8)}[T] # 真上・地平・地面・強さ
HAZE={'day':((.50,.66,.86),170.),'dusk':((.62,.30,.24),190.),'night':((.030,.026,.060),260.)}[T]
LIT={'day':0.,'dusk':.55,'night':1.}[T]
warm=(1.,.62,.28)

# ── 空 ──
def noise3(sh,beta,seed,st=(1,1,1)):
    """1/f の雑音。-1〜1 くらい"""
    r=np.random.default_rng(seed);f=np.fft.rfftn(r.standard_normal(sh).astype('f4'))
    q=np.sqrt((np.fft.fftfreq(sh[0])[:,None,None]*st[0])**2+(np.fft.fftfreq(sh[1])[None,:,None]*st[1])**2+(np.fft.rfftfreq(sh[2])[None,None,:]*st[2])**2);q[0,0,0]=1
    a=np.fft.irfftn(f*np.maximum(q,.004)**(-beta/2),s=sh,axes=(0,1,2)).astype('f4');return a/a.std()/2.2
def sky():
    H,W,N=540,960,72;yy,xx=np.mgrid[0:H,0:W].astype('f4');v=yy/H;h=np.clip(yy*2/HORIZON,0,1)
    def grad(L):p=[a for a,_ in L];return np.stack([np.interp(h,p,[c[i] for _,c in L]) for i in range(3)],-1)
    if T=='day':base=grad([(0,(58,108,172)),(.45,(104,156,206)),(.8,(164,198,224)),(1,(208,222,230))])
    elif T=='dusk':base=grad([(0,(58,70,112)),(.3,(108,100,138)),(.55,(182,130,134)),(.78,(232,164,120)),(1,(250,206,150))])
    else:base=grad([(0,(10,15,36)),(.5,(20,27,60)),(.85,(48,44,84)),(1,(82,64,92))])
    base=base/255.
    if T=='dusk':
        g=np.exp(-(((xx-200)/330)**2+((yy-440)/150)**2))[...,None];base=base+(np.array((1.,.86,.55))-base)*g*.75
    # 雲。濃さの箱を作り、太陽の向きに光を通してから、手前から奥へ重ねる
    r=np.random.default_rng(5);den=np.full((N,H,W),-9.,'f4');zz=np.arange(N,dtype='f4')[:,None,None]
    if T=='day':
        n=noise3((N,H,W),3.75,3)
        for X,Y,S in((110,190,1.7),(255,330,1.0),(815,150,2.0),(905,335,1.25),(520,345,.9),(690,372,.8),(40,392,.9),(330,372,.7),(800,398,.9)):
            for _ in range(34):
                u=r.uniform(-1,1);cx=X+u*108*S;top=(1-u*u)**1.4*56*S*r.uniform(.15,1);rr=(8+22*(1-abs(u))*r.uniform(.35,1))*S;cy=Y-top*.8;cz=36+r.uniform(-14,14)*S
                y0,y1,x0,x1=[int(q) for q in(max(0,cy-2.4*rr),min(H,Y+14*S),max(0,cx-2.6*rr),min(W,cx+2.6*rr))]
                if y1<=y0 or x1<=x0:continue
                d=1-np.sqrt(((xx[y0:y1,x0:x1]-cx)/rr)**2+((yy[y0:y1,x0:x1]-cy)/rr)**2+((zz-cz)/rr)**2)
                d=np.minimum(d,(Y+4*S-yy[y0:y1,x0:x1])/(16*S)) # 底は平ら
                den[:,y0:y1,x0:x1]=np.maximum(den[:,y0:y1,x0:x1],d)
        den=np.clip((den+n*.75-.10)*1.25,0,1)*.15;sun=(-.55,-.72,-.42);lc,sc=np.array((1.02,.995,.95)),np.array((.50,.60,.74));amb=.95
    else:
        n=noise3((N,H,W),3.2,8 if T=='dusk' else 12,(1,.8,3.4));band=np.exp(-((v-.40)/.22)**2)*.55+np.exp(-((v-.16)/.10)**2)*.25-.55
        den=np.clip((n+band)*1.5,0,1)*(1-np.abs(zz-36)/40)*.055
        sun=(-.80,.42,-.30);lc,sc=(np.array((1.08,.68,.50)),np.array((.42,.34,.46))) if T=='dusk' else (np.array((.20,.15,.20)),np.array((.045,.045,.095)));amb=.9
    tau=np.zeros_like(den);st=2.
    for k in range(18): # 太陽の側にある雲の厚み
        o=[int(round(c*sum(st*1.16**j for j in range(k+1)))) for c in(sun[2],sun[1],sun[0])];s=np.roll(den,(-o[0],-o[1],-o[2]),(0,1,2))
        if o[0]:s[(0 if o[0]<0 else -o[0]):(-o[0] if o[0]<0 else None)]=0
        tau+=s*st*1.16**k
    li=np.exp(-tau*.85)*.78+np.exp(-tau*.18)*.22;tr=np.exp(-np.cumsum(den,0));w=np.concatenate([np.ones((1,H,W),'f4'),tr[:-1]])-tr;al=1-tr[-1]
    L=(w*li).sum(0)/np.maximum(al,1e-4);c=lc*L[...,None]+sc*amb*(1-L[...,None]*.75);far=np.clip((v-.25)*1.1,0,.75)[...,None]*(1. if T=='day' else .5);c=c*(1-far)+base*1.02*far
    im=base*(1-al[...,None])+np.clip(c,0,1)*al[...,None]
    im=Image.fromarray((np.clip(im,0,1)*255).astype('uint8')).resize((1920,1080),Image.BICUBIC);a=np.asarray(im).astype('f4')
    if T=='night': # 星
        A=np.asarray(Image.fromarray((al*255).astype('uint8')).resize((1920,1080)))/255.
        for _ in range(420):
            x,y=r.integers(2,1918),int(r.random()**1.4*760)+2;b=(r.random()**5*200+34)*(1-y/900)*(1-A[y,x])
            a[y,x]+=b*np.array((.9,.95,1.1));a[y,x+1]+=b*.35;a[y+1,x]+=b*.35
    a+=np.random.default_rng(1).uniform(-1,1,a.shape) # 色の段差を目立たなくする
    Image.fromarray(np.clip(a,0,255).astype('uint8')).save(OUT+f'sky_{T}.png')
if JOB=='sky':sky();sys.exit()

# ── 光とカメラ ──
s=reset({'bg':40,'car':24}.get(JOB,32));s.cycles.adaptive_threshold=.05 if DRAFT else .035
def env():
    w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;n=w.node_tree.nodes;l=w.node_tree.links;tc=n.new('ShaderNodeTexCoord');x=n.new('ShaderNodeSeparateXYZ');l.new(tc.outputs['Generated'],x.inputs[0])
    m=n.new('ShaderNodeMapRange');m.inputs[1].default_value=-1;l.new(x.outputs[1],m.inputs[0]);r=n.new('ShaderNodeValToRGB');l.new(m.outputs[0],r.inputs[0]);e=r.color_ramp.elements
    while len(e)<5:e.new(.5)
    for q,(p,c) in zip(e,((0,SKY[2]),(.485,tuple(v*.8 for v in SKY[2])),(.51,SKY[1]),(.66,tuple((a+b)/2 for a,b in zip(SKY[0],SKY[1]))),(1,SKY[0]))):q.position=p;q.color=(*c,1)
    # 映り込みに、雲と木の影の濃淡を足す
    t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=3.2;t.inputs['Detail'].default_value=5;l.new(tc.outputs['Generated'],t.inputs['Vector']);k=n.new('ShaderNodeMapRange');[setattr(k.inputs[i],'default_value',v) for i,v in((1,.38),(2,.66),(3,.72),(4,1.5))];l.new(t.outputs[0],k.inputs[0])
    y=n.new('ShaderNodeVectorMath');y.operation='SCALE';l.new(r.outputs[0],y.inputs[0]);l.new(k.outputs[0],y.inputs['Scale']);l.new(y.outputs[0],n['Background'].inputs[0]);n['Background'].inputs[1].default_value=SKY[3]
    d=bpy.data.lights.new('sun','SUN');d.energy=SUN[1];d.color=SUN[2];d.angle=SUN[3]*2;aim(bpy.data.objects.new('sun',d),SUN[0],(0,0,0))
env()
def view(w,px,cx,cy,ax=0.,ay=0.):
    """z=0 の面で 幅w の正方形を px×px に写す。中心は cx,cy。カメラは軸 (ax,ay) の正面から動かさず、画角だけずらす"""
    cd=bpy.data.cameras.new('c');o=link(bpy.data.objects.new('c',cd));cd.sensor_width=36;cd.lens=36*D/w;cd.clip_end=500;o.location=(ax,ay,D);cd.shift_x=(cx-ax)/w;cd.shift_y=(cy-ay)/w;s.camera=o
    s.render.resolution_x=s.render.resolution_y=px;return o
def paint(name,col,rough=.34,coat=.45,dirt=.25,scale=2.2):
    m=M(name);n=m.noise(scale,8,.68);st=m.noise(scale*1.6,6,.7,(3.,.25,3.));k=m.math('MULTIPLY',m.ramp(m.math('ADD',m.math('MULTIPLY',n,.5),m.math('MULTIPLY',st,.5)),.46,.70),dirt)
    m.set(col=m.mix(k,col,tuple(v*.42+.02 for v in col)),rough=m.math('ADD',rough,m.math('MULTIPLY',k,.5)),coat=coat,coatr=.10,spec=.5);m.bump(m.noise(14,3,.5),.03,.01);return m.m
SEED=[]
def aged(name,col,rust=.5,wear=.6,rough=.50,coat=.10,dirt=.5,metal=0.,ref=None,fold=0,drip=()):
    """雨風にさらされた塗装。角の削れ、継ぎ目とボルトのまわりのさび、さびから下がる雨だれ、色あせ、くぼみの汚れ。
    rust・wear・dirt は量。drip は、さび汁が下がり始める高さ。fold=n で、模様を n 回対称にする（骨組みは 15 度ごとに同じ絵を使うため）。ref は模様の座標の元"""
    m=M(name);v=m.tc.outputs['Object']
    if ref:m.tc.object=ref
    if fold:
        x=m.new('SeparateXYZ');m.lk(v,x.inputs[0]);f=lambda o,a,b=0.:m.math(o,a,b,False);X,Y,Zv=x.outputs;rr=f('SQRT',f('ADD',f('MULTIPLY',X,X),f('MULTIPLY',Y,Y)));p=2*math.pi/fold;a=f('SUBTRACT',f('FLOORED_MODULO',f('ADD',f('ARCTAN2',X,Y),p/2),p),p/2)
        k=m.new('CombineXYZ')
        for i,q in enumerate((f('MULTIPLY',rr,f('SINE',a)),f('MULTIPLY',rr,f('COSINE',a)),Zv)):m.lk(q,k.inputs[i])
        v=k.outputs[0]
    sd=m.new('VectorMath',operation='ADD');m.lk(v,sd.inputs[0]);sd.inputs[1].default_value=(hash_(name)*7.3,hash_(name+'y')*5.1,1.7);SEED.append(sd);v=sd.outputs[0]
    big,mid,fine=m.noise(1.3,5,.6,vec=v),m.noise(6.5,8,.72,vec=v),m.noise(34,5,.7,vec=v);run=m.noise(2.2,5,.62,(9.,.45,9.),vec=v);mul=lambda a,b:m.math('MULTIPLY',a,b);add=lambda a,b:m.math('ADD',a,b,False)
    bv=m.new('Bevel');bv.samples=4;bv.inputs['Radius'].default_value=.030;ge=m.new('NewGeometry');dt=m.new('VectorMath',operation='DOT_PRODUCT');m.lk(bv.outputs[0],dt.inputs[0]);m.lk(ge.outputs['Normal'],dt.inputs[1]);edge=m.math('SUBTRACT',1.,dt.outputs['Value'])
    ao=m.new('AmbientOcclusion');ao.samples=6;ao.inputs['Distance'].default_value=.085;cre=m.ramp(ao.outputs['AO'],.80,.30)
    n=m.ramp(add(mul(mid,.62),mul(fine,.38)),.37,.63);bg=m.ramp(big,.36,.64);sub=lambda a:m.math('SUBTRACT',a,.5,False);ms=lambda a,b:m.math('MULTIPLY',a,b,False)
    chip=mul(m.ramp(add(mul(edge,3.2),ms(sub(n),.55)),.27,.34),m.ramp(bg,.62-.55*wear,.74-.55*wear)) # 角の削れ
    spot=m.ramp(add(mul(n,.62),add(mul(cre,.30),ms(sub(bg),.26))),.83-.27*rust,.87-.27*rust) # 点のさび。くぼみに多い
    stain=mul(m.ramp(add(run,add(mul(cre,.10),ms(sub(bg),.10))),.47,.68),.95*rust) # 雨だれ
    if drip:
        yy=m.new('SeparateXYZ');m.lk(m.tc.outputs['Object'],yy.inputs[0]);dn=m.ramp(add(run,mul(n,.10)),.50,.60)
        for y,l in drip:t=m.math('DIVIDE',m.math('SUBTRACT',y,yy.outputs[1],False),l,False);on=m.math('GREATER_THAN',t,0.);stain=m.math('MAXIMUM',stain,mul(mul(dn,on),m.math('SUBTRACT',1.,t)))
    grime=mul(add(mul(cre,.75),mul(n,.30)),dirt);fade=mul(m.ramp(big,.38,.66),.45)
    g=sum(col)/3;c=m.mix(fade,col,tuple(q*.62+g*.22+.045 for q in col));c=m.mix(grime,c,tuple(q*.22+.018 for q in col));c=m.mix(stain,c,(.17,.075,.030))
    rc=m.mix(m.ramp(fine,.36,.62),(.050,.018,.009),(.235,.080,.022));c=m.mix(m.math('MULTIPLY',chip,.92),c,m.mix(m.ramp(mid,.42,.56),(.30,.29,.28),(.12,.050,.022)));c=m.mix(spot,c,rc)
    bad=m.math('MAXIMUM',mul(chip,.8),spot);ro=add(rough,add(mul(grime,.25),mul(m.math('SUBTRACT',mid,.5,False),.22)));m.set(col=c,rough=m.math('ADD',m.math('MULTIPLY',m.math('SUBTRACT',1.,bad),ro),m.math('MULTIPLY',bad,.90)),coat=mul(m.math('SUBTRACT',1.,add(bad,grime)),coat),coatr=.22,spec=.38,metal=mul(m.math('SUBTRACT',1.,bad),metal))
    m.bump(m.noise(9,3,.5,vec=v),.05,.012);m.bump(bad,.35,.008,True);m.bump(mul(fine,spot),.5,.010);return m
def hash_(t):return random.Random(t).random()
def glow(name,col,st):m=M(name).set(col=(.02,.02,.02),emit=col,es=st);m.m.cycles.emission_sampling='NONE';return m.m
def steel(name='mt',v=.55,rough=.34):m=M(name);n=m.noise(6,6,.7);m.set(col=(v,v*1.01,v*1.03),metal=1.,rough=m.math('ADD',rough-.08,m.math('MULTIPLY',n,.22)));return m.m
def rods(name,L,mat,seg=10,parent=None):
    """たくさんの管を1つの形にまとめる。L: [(始点,終点,半径)]"""
    V=[];F=[]
    for p,q,r in L:
        p,q=Vector(p),Vector(q);d=(q-p).normalized();a=d.orthogonal().normalized();b=d.cross(a);o=len(V)
        for c in(p,q):V+=[c+(a*math.cos(2*math.pi*i/seg)+b*math.sin(2*math.pi*i/seg))*r for i in range(seg)]
        F+=[(o+i,o+(i+1)%seg,o+seg+(i+1)%seg,o+seg+i) for i in range(seg)]+[tuple(range(o,o+seg))[::-1],tuple(range(o+seg,o+2*seg))]
    m=mesh(name,V,F,mat);e=m.modifiers.new('e','EDGE_SPLIT');e.split_angle=math.radians(50);m.parent=parent;return m
def balls(name,P,r,mat,parent=None,a=8,b=5):
    V=[];F=[]
    for c in P:
        o=len(V);V+=[(c[0]+r*math.sin(math.pi*i/b)*math.cos(2*math.pi*j/a),c[1]+r*math.cos(math.pi*i/b),c[2]+r*math.sin(math.pi*i/b)*math.sin(2*math.pi*j/a)) for i in range(b+1) for j in range(a)]
        F+=[(o+i*a+j,o+i*a+(j+1)%a,o+(i+1)*a+(j+1)%a,o+(i+1)*a+j) for i in range(b) for j in range(a)]
    m=mesh(name,V,F,mat);m.parent=parent;return m
def bx(name,x0,x1,y0,y1,z0,z1,mat,bv=.015,corner=0):return box(name,x1-x0,y1-y0,z1-z0,((x0+x1)/2,(y0+y1)/2,z0),mat,bv,3,corner)
def loft(name,secs,mat,caps=(True,True),zc=0.):
    """上から見た角の丸い四角を、高さごとに重ねる。secs: [(高さ,幅,奥行き,角の丸み)]"""
    V=[];n=36
    for y,w,d,c in secs:V+=[(x,y,zc+z) for x,z in rrect(w,d,c)]
    F=[(i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n) for i in range(len(secs)-1) for j in range(n)]
    if caps[0]:F.append(tuple(range(n)))
    if caps[1]:F.append(tuple(range((len(secs)-1)*n,len(secs)*n))[::-1])
    o=mesh(name,V,F,mat);e=o.modifiers.new('e','EDGE_SPLIT');e.split_angle=math.radians(38);return o
def render(name,alpha=True):
    r=s.render;r.film_transparent=alpha;r.image_settings.file_format='PNG';r.image_settings.color_mode='RGBA' if alpha else 'RGB';r.filepath=OUT+name+'.png';bpy.ops.render.render(write_still=True)
def point(p,e,c,r=.1):d=bpy.data.lights.new('p','POINT');d.energy=e;d.color=c;d.shadow_soft_size=r;o=link(bpy.data.objects.new('p',d));o.location=p;return o

# ── 回る骨組み ──
if JOB=='frame':
    S=24;view(6.8,612 if DRAFT else 1224,0,0);root=link(bpy.data.objects.new('root',None));k_=dict(ref=root,fold=S);wt=aged('wt',(.58,.58,.55),.66,.75,.52,.08,.5,**k_).m;gy=aged('gy',(.36,.36,.36),.75,.3,.42,0.,.6,.9,**k_).m;rd=aged('rd',(.40,.022,.022),.45,.9,.48,.12,.5,**k_).m
    pt=lambda r,a,z:(r*math.sin(a),r*math.cos(a),z);L=[];th=[];z0,z1=-.15,-1.15;RO,RI,RM=R,2.76,1.55
    for z in(z0,z1):
        for r,w,m in((RO,.040,96),(RI,.032,96),(RM,.020,72)):L+=[(pt(r,i*2*math.pi/m,z),pt(r,(i+1.04)*2*math.pi/m,z),w) for i in range(m)]
        for i in range(S*2):a=i*math.pi/S;L+=[(pt(RI,a,z),pt(RO,a+math.pi/S/2,z),.017),(pt(RO,a+math.pi/S/2,z),pt(RI,a+math.pi/S,z),.017)]
        for i in range(S):a=i*2*math.pi/S;L.append((pt(.42,a,z),pt(RI,a,z),.028));th+=[(pt(.40,a+1.1,z),pt(RI,a,z),.0075),(pt(.40,a-1.1,z),pt(RI,a,z),.0075)] # 太い骨と、斜めに張った細い棒
    for i in range(S):
        a=i*2*math.pi/S;b=a+2*math.pi/S;L+=[(pt(r,a,z0),pt(r,a,z1),w) for r,w in((RO,.030),(RI,.026),(RM,.018))];L+=[(pt(RI,a,z0),pt(RI,b,z1),.013),(pt(RO,a,z1),pt(RO,b,z0),.013)]
    rods('fr',L,wt,10,root);rods('th',th,gy,6,root)
    for i in range(S): # 継ぎ目の板とボルト
        a=i*2*math.pi/S
        for r,q in((RI,.085),(RM,.05)):
            o=cyl('pl',q,.022,pt(r,a,z0+.022),wt,.004,24,2);o.parent=root
            for k in range(4):o=cyl('bt',q*.13,.014,(pt(r,a,0)[0]+q*.6*math.cos(k*math.pi/2+a),pt(r,a,0)[1]+q*.6*math.sin(k*math.pi/2+a),z0+.044),gy,.002,6,2);o.parent=root
    P=[pt(r,(i+.5*(r==RO))*math.pi/S,z0+w) for r,w in((RO,.046),(RI,.038)) for i in range(S*2)]+[pt(RM+.0+(RI-RM)*k/7,i*2*math.pi/S,z0+.034) for i in range(S) for k in range(1,7)]
    balls('led',P,.021,M('led').set(col=(.86,.86,.84),rough=.12,coat=1.,coatr=.03,emit=(1.,.9,.7),es=.25*LIT).m,root) # 電球。光は画面の側で描く
    for z,r,d,m in((z1-.1,.46,.07,wt),(z0-.02,.46,.07,wt),(z1,.26,1.05,gy),(z0+.05,.34,.10,rd),(z0+.15,.20,.10,wt),(z0+.25,.10,.06,gy)):o=cyl('hub',r,d,(0,0,z),m,.014,96,3);o.parent=root
    for k in range(S):a=k*2*math.pi/S;o=cyl('bt',.018,.02,pt(.405,a,z0+.05),gy,.003,6,2);o.parent=root
    for k in range(8):a=k*math.pi/4;o=cyl('bt',.022,.03,pt(.27,a,z0+.15),gy,.004,6,2);o.parent=root
    if T=='night':point((0,-5.5,5),620,(1.,.74,.52),1.5);point((-5,-1,5),330,(.50,.60,1.),1.5);point((5,2,5),260,(1.,.55,.80),1.5)
    if T=='dusk':point((0,-6,5),90,(1.,.74,.55),1.5)
    for k in range(6):root.rotation_euler=(0,0,-math.radians(15*k/6));render(f'frame_{T}_{k}')

# ── ゴンドラ。支点が原点 ──
if JOB=='car':
    COL=[(.43,.022,.022),(.022,.105,.29),(.62,.33,.035),(.030,.18,.085),(.58,.135,.025),(.40,.085,.15)];Z=.68;W,DP=1.42,1.20
    wt=aged('wt',(.60,.59,.55),.60,.8,.5,.08,.5).m;mt=aged('mt',(.48,.48,.48),.6,.3,.36,0.,.5,1.).m;dk=paint('dk',(.045,.048,.055),.6,.05,.4);seat=paint('seat',(.05,.07,.13),.55,.1,.1);board=M('board')
    bn=board.noise(3,8,.7);bf=board.noise(22,5,.7);bs=board.noise(2.4,5,.6,(8.,.5,8.));bz=board.new('AmbientOcclusion');bz.samples=6;bz.inputs['Distance'].default_value=.07;bk=board.math('ADD',board.math('MULTIPLY',board.ramp(bz.outputs['AO'],.95,.45),.55),board.math('MULTIPLY',board.ramp(bs,.52,.74),.22));bx_=board.ramp(board.math('ADD',board.math('MULTIPLY',bn,.6),board.math('MULTIPLY',bf,.4)),.63,.67)
    bcol=board.mix(bx_,board.mix(bk,(.80,.77,.69),(.36,.24,.13)),(.17,.075,.030));
    bq=board.new('SeparateXYZ');board.lk(board.tc.outputs['Object'],bq.inputs[0]);ab=lambda o:board.math('ABSOLUTE',o,0.,False);rim=board.math('MAXIMUM',board.ramp(ab(bq.outputs[0]),.55,.68),board.ramp(ab(bq.outputs[1]),.145,.235));bcol=board.mix(board.math('MULTIPLY',board.math('MULTIPLY',rim,board.ramp(board.math('ADD',board.math('MULTIPLY',bs,.6),board.math('MULTIPLY',bn,.4)),.40,.58)),.85),bcol,(.26,.15,.075))
    board.set(col=bcol,rough=.52,coat=.10,coatr=.25,emit=bcol,es=(0,.42,.80)[('day','dusk','night').index(T)]);board=board.m
    g=M('glass');out=g.n['Material Output'];tr=g.new('BsdfTransparent');tr.inputs[0].default_value=(.70,.80,.80,1);gl=g.new('BsdfGlossy');gl.inputs['Roughness'].default_value=.02;fr=g.new('Fresnel');fr.inputs[0].default_value=1.75;mx=g.new('MixShader');g.lk(fr.outputs[0],mx.inputs[0]);g.lk(tr.outputs[0],mx.inputs[1]);g.lk(gl.outputs[0],mx.inputs[2]);df=g.new('BsdfDiffuse');df.inputs[0].default_value=(.46,.43,.37,1);m2=g.new('MixShader');gn=g.noise(3.5,7,.7,(3.,.7,3.));g.lk(g.math('MULTIPLY',g.ramp(gn,.42,.72),.30),m2.inputs[0]);g.lk(mx.outputs[0],m2.inputs[1]);g.lk(df.outputs[0],m2.inputs[2]);g.lk(m2.outputs[0],out.inputs[0])
    bodies=[aged(f'body{i}',c,.58,1.,.50,.12,.65,drip=((-.20,.22),(-.41,.36),(-.86,.55),(-1.42,.17))).m for i,c in enumerate(COL)];b=bodies[0]
    # つり手：支点の軸と、屋根につながる腕
    rods('g',[((0,0,-.15),(0,0,Z+.70),.042)],mt,20);bar=lambda x0,y0,x1,y1,z,w=.032:rods('g',[((x0,y0,z),(x1,y1,z),w)],wt,12)
    for z in(Z-.52,Z+.58):
        for sx in(-1,1):bar(0,0,sx*.50,-.27,z);bar(sx*.50,-.27,sx*.66,-.36,z,.026)
        cyl('g',.085,.05,(0,0,z-.025),wt,.01,32,3);cyl('g',.045,.03,(0,0,z+.025),mt,.008,6,2)
    # 屋根
    loft('g',[(-.405,W-.02,DP-.02,.16),(-.40,W+.10,DP+.10,.19),(-.36,W+.11,DP+.11,.19),(-.335,W+.07,DP+.07,.20),(-.27,W-.10,DP-.08,.24),(-.215,W-.36,DP-.30,.30),(-.18,W-.66,DP-.56,.28),(-.165,.42,.34,.16)],b,zc=Z)
    loft('g',[(-.435,W+.02,DP+.02,.16),(-.40,W+.045,DP+.045,.17)],wt,zc=Z)
    # 柱と窓
    y0,y1=-.86,-.42;e=.03
    for sx in(-1,1):
        for sz in(-1,1):
            c=.07;p=[(W/2,DP/2-c-e)]+[(W/2-c+c*math.cos(t*math.pi/16),DP/2-c+c*math.sin(t*math.pi/16)) for t in range(9)]+[(W/2-c-e,DP/2)];p=[(sx*x,Z+sz*z) for x,z in p];n=len(p)
            o=mesh('g',[(x,y0,z) for x,z in p]+[(x,y1,z) for x,z in p],[(i,i+1,i+1+n,i+n) for i in range(n-1)],b);m=o.modifiers.new('s','SOLIDIFY');m.thickness=.045;m.offset=0
    for sz in(-1,1):
        for x in(-.235,.235):bx('g',x-.022,x+.022,y0,y1,Z+sz*(DP/2-.022)-.022,Z+sz*(DP/2-.022)+.022,b,.008)
    for sx in(-1,1):bx('g',sx*(W/2-.022)-.022,sx*(W/2-.022)+.022,y0,y1,Z-.022,Z+.022,b,.008)
    for y in(y0+.012,y1-.012):loft('g',[(y-.014,W-.02,DP-.02,.10),(y+.014,W-.02,DP-.02,.07)],dk,(False,False),Z)
    loft('g',[(y0,W-.05,DP-.05,.09),(y1,W-.05,DP-.05,.09)],g.m,(False,False),Z)
    # 胴
    loft('g',[(-1.555,W-.42,DP-.36,.12),(-1.535,W-.26,DP-.22,.14),(-1.47,W-.10,DP-.08,.16),(-1.40,W-.01,DP-.01,.16),(-1.30,W,DP,.16),(y0-.01,W,DP,.16)],b,zc=Z)
    loft('g',[(y0-.035,W+.035,DP+.035,.175),(y0+.005,W+.035,DP+.035,.175)],wt,zc=Z);loft('g',[(-1.585,W-.46,DP-.40,.10),(-1.55,W-.40,DP-.34,.10)],dk,zc=Z)
    rv=[(x*.115,y,Z+DP/2+w) for x in range(-5,6) for y,w in((y0-.015,.019),(-.417,.030))]+[(sx*(W/2-.012),-.90-k*.10,Z+DP/2-.005) for sx in(-1,1) for k in range(5)];balls('g',rv,.0105,mt,None,8,5)
    for x in(-.30,0,.30):bx('g',x-.09,x+.09,-1.478,-1.462,Z+DP/2-.07,Z+DP/2-.028,dk,.003) # 換気口
    for k in range(2):bx('g',W/2-.01,W/2+.03,-1.00-k*.22,-.94-k*.22,Z+.10,Z+.24,mt,.005);bx('g',-W/2-.03,-W/2+.01,-1.00-k*.22,-.94-k*.22,Z+.10,Z+.24,mt,.005)
    # 名札。名前は画面の側で書く
    f=Z+DP/2;bx('g',-.69,.69,-1.425,-.925,f-.01,f+.030,mt,.010,.06);bx('g',-.665,.665,-1.40,-.95,f+.012,f+.042,board,.006,.045)
    for x in(-.675,.675):
        for y in(-.955,-1.395):cyl('g',.011,.012,(x*.985,y,f+.040),mt,.003,12,2)
    # 中：いす、床、天井の明かり
    for sx in(-1,1):bx('g',sx*.56-.05,sx*.56+.05,-.98,-.60,Z-.46,Z+.46,seat,.03);bx('g',sx*.40-.18,sx*.40+.18,-1.02,-.94,Z-.46,Z+.46,seat,.03)
    loft('g',[(-.445,W-.1,DP-.1,.13),(-.44,W-.1,DP-.1,.13)],wt,zc=Z);bx('g',-.34,.34,-.462,-.446,Z-.12,Z+.12,glow('lamp',(1.,.74,.42),(0.,4.5,6.)[('day','dusk','night').index(T)]) if LIT else wt,.004)
    if LIT:a=area((0,-.48,Z),(0,-2,Z),.5,(0,3.2,3.6)[('day','dusk','night').index(T)],(1.,.72,.42));point((0,-1.1,f+1.6),(0,2.,5.)[('day','dusk','night').index(T)],(1.,.80,.58),.5)
    if T=='night':area((-4,3,6),(0,-.8,Z),3.,75,(.50,.60,1.));area((4,-3,6),(0,-.8,Z),3.,95,(1.,.58,.40))
    if T=='dusk':area((3,-3,7),(0,-.8,Z),4.,60,(.62,.55,.95))
    one=os.environ.get('CAR') # 試しに1つだけ描く: CAR=色,場所
    for i,c in enumerate(COL):
        for o in bpy.data.objects:
            if o.type=='MESH' and o.data.materials and o.data.materials[0] in bodies:o.data.materials[0]=bodies[i]
        for q in SEED[:2]:q.inputs[1].default_value=(i*3.7,i*2.3,1.7) # 白い所と金具のさびも、1台ごとに変える
        for q in range(16):
            if one and one!=f'{i},{q}':continue
            t=q*math.pi/8;cam=view(2.04,176 if DRAFT and not one else 352,0,-.74,-R*math.sin(t),-R*math.cos(t));render(f'car_{T}_{i}_{q:02d}');rm(cam)

# ── てっぺんを指す矢印 ──
if JOB=='pin':
    view(1.,240,0,0);A=[(0,-.40),(.32,-.05),(.155,-.05),(.155,.62),(-.155,.62),(-.155,-.05),(-.32,-.05)];sc=lambda k,dy:[(x*k if abs(x)>.2 else x*(k-.06),(y-dy)*k+dy) for x,y in A]
    prism('p',A,.10,(0,0,0),aged('wt',(.70,.67,.59),.6,.9,.5,.1,.5).m,.012,3);prism('p',[(0,-.335),(.225,-.09),(.11,-.09),(.11,.60),(-.11,.60),(-.11,-.09),(-.225,-.09)],.02,(0,0,.095),aged('rd',(.44,.020,.020),.45,.6,.46,.15,.5).m,.006,3)
    B=[(0,-.255),(.075,-.165),(-.075,-.165),(.148,-.118),(-.148,-.118),(0,-.09),(0,.02),(0,.13),(0,.24),(0,.35),(0,.46)]
    for x,y in B:cyl('p',.030,.02,(x,y,.112),steel('mt',.7,.2),.004,24,2)
    balls('p',[(x,y,.140) for x,y in B],.026,glow('bl',(1.,.70,.32),(1.6,5.,7.)[('day','dusk','night').index(T)]),None,16,10)
    if T=='night':area((0,-3,5),(0,0,0),3,60,(1.,.7,.5));area((-3,3,5),(0,0,0),3,40,(.6,.7,1.))
    if T=='dusk':area((2,-2,5),(0,0,0),3,40,(1.,.75,.6))
    render(f'pin_{T}')

# ── 遊園地 ──
if JOB=='bg':
    camera(36*D/19.2,HORIZON);c=s.camera.data;c.clip_end=600;c.shift_y=(HORIZON-540)/1920;s.camera.location=(0,(HUB-HORIZON)/100,D);c.dof.use_dof=True;c.dof.focus_distance=D;c.dof.aperture_fstop=c.lens/1000/{'day':.12,'dusk':.14,'night':.20}[T];c.dof.aperture_blades=0
    # 1 = 約2m。画面の高さ 400 が軸なので、カメラの光軸（地平線）は軸より 5.3 下
    wt=aged('wt',(.58,.58,.55),.66,.8,.52,.08,.55).m;bl=aged('bl',(.040,.115,.26),.5,.9,.50,.10,.5).m;gy=aged('gy',(.38,.38,.38),.7,.3,.42,0.,.5,.9).m;rd=aged('rd',(.38,.026,.024),.45,.7,.5,.1,.5).m;dk=paint('dk',(.05,.052,.058),.6,.05,.4);yl=aged('yl',(.58,.33,.03),.45,1.,.52,.08,.5).m;cream=aged('cr',(.60,.52,.40),.35,.5,.62,.03,.55).m
    bulb=glow('bulb',(1.,.66,.30),(1.2,5.,8.)[('day','dusk','night').index(T)]);bulbs=[glow(f'b{i}',c,(.8,4.,7.)[('day','dusk','night').index(T)]) for i,c in enumerate(((1.,.10,.16),(.10,.42,1.),(1.,.55,.08),(.15,1.,.35)))]
    def roof(name,col):
        m=aged(name,col,.45,.6,.72,0.,.8);t=m.new('TexBrick');q=m.new('Mapping');q.inputs['Scale'].default_value=(1.,1.6,1.);m.lk(m.tc.outputs['Object'],q.inputs[0]);m.lk(q.outputs[0],t.inputs[0]);t.inputs['Scale'].default_value=3.4;t.inputs['Mortar Size'].default_value=.018;t.inputs['Mortar Smooth'].default_value=.6
        for i,v in((1,(1.,1.,1.,1)),(2,(.62,.60,.58,1)),(3,(.16,.15,.14,1))):t.inputs[i].default_value=v
        l=m.b.inputs['Base Color'].links[0].from_socket;k=m.new('Mix',data_type='RGBA',blend_type='MULTIPLY');k.inputs[0].default_value=.85;m.lk(l,k.inputs[6]);m.lk(t.outputs[0],k.inputs[7]);m.lk(k.outputs[2],m.b.inputs['Base Color']);m.bump(t.outputs[1],.8,.03,True);return m.m
    aw=[aged('awr',(.30,.040,.035),.10,.2,.82,0.,.85).m,aged('aww',(.50,.46,.37),.10,.2,.82,0.,.85).m]
    # 広場の床：観覧車を中心にした、色違いの敷石の輪と星の模様
    def plaza():
        n=4096;q=np.random.default_rng(4);X,Zv=np.meshgrid((np.arange(n)+.5)/n*40-20,12-(np.arange(n)+.5)/n*40);cz=-1.;rr=np.hypot(X,Zv-cz);an=(np.arctan2(X,Zv-cz)/(2*math.pi))%1
        TER,CRE,SLA,OCH,ROS,GRY=[np.array(c,'f4') for c in((.33,.105,.055),(.62,.51,.36),(.045,.125,.20),(.56,.31,.06),(.42,.20,.13),(.33,.30,.26))]
        k=np.zeros((n,n),'i1')+5;tri=lambda m,o=0:np.abs(((an*m+o)%1)-.5)*2 # 0〜1の山
        def put(m,c):k[m]=c
        sec=(an*24).astype(int)%2;put((sec==0),4)                                                    # 外：放射状の帯
        for a,b,c in((5.4,6.0,2),(6.0,6.35,1),(8.75,9.05,1),(9.05,9.6,2),(12.4,12.7,1),(12.7,13.3,2),(17.5,18.1,2)):put((rr>=a)&(rr<b),c)
        z=(rr>=6.35)&(rr<8.75);t=(rr-6.35)/2.4;put(z,1);put(z&(tri(16)>t),0);put(z&(tri(16)>t+.42),3)   # 内：星の光
        z=(rr>=9.6)&(rr<12.4);t=np.abs((rr-11.)/1.4);put(z,0);put(z&(tri(18)>t),1);put(z&(tri(18)>t+.34),2);put(z&(tri(18)>t+.70),3) # 外：ひし形
        z=(rr>=13.3)&(rr<17.5);t=(rr-13.3)/4.2;put(z&(tri(12)>t*1.05),0)
        put(rr<5.4,5);col=np.stack([TER,CRE,SLA,OCH,ROS,GRY])[k]
        h=.30;row=(rr/h).astype(int);cnt=np.maximum(8,np.round(2*math.pi*(row+.5)*h/.46/8)*8);u=an*cnt+.5*(row%2);b=np.floor(u).astype(int)%cnt.astype(int) # 敷石。輪に沿って並べる
        tint=q.uniform(.74,1.20,(200,4096))[row%200,(b*7+row*13)%4096];col=col*tint[...,None]
        fr=np.minimum(np.minimum(u%1,1-u%1)*2*math.pi*rr/cnt,np.minimum(rr/h%1,1-rr/h%1)*h);jo=np.clip((fr-.008)/.014,0,1)
        p=ROOT+'tex/plaza.png';Image.fromarray((np.clip(col*(.30+.70*jo[...,None]),0,1)**(1/2.2)*255).astype('uint8')).save(p);pj=ROOT+'tex/plaza_h.png';Image.fromarray((jo*255).astype('uint8')).save(pj);return p,pj
    a,b=plaza();pv=M('pv');mp=pv.new('SeparateXYZ');pv.lk(pv.tc.outputs['Object'],mp.inputs[0]);uv=pv.new('CombineXYZ');pv.lk(pv.math('DIVIDE',pv.math('ADD',mp.outputs[0],20.,False),40.,False),uv.inputs[0]);pv.lk(pv.math('DIVIDE',pv.math('ADD',pv.math('MULTIPLY',mp.outputs[2],1.,False),28.,False),40.,False),uv.inputs[1])
    ci=pv.img(a,uv.outputs[0],True);hi=pv.img(b,uv.outputs[0]);flat=(1.,.0,1.);n1=pv.noise(.45,8,.68,flat);n2=pv.noise(5.,7,.7,flat);tr_=pv.ramp(pv.noise(.8,4,.6,(1.,0.,.35)),.42,.66)
    c=pv.mix(pv.math('MULTIPLY',tr_,.20),ci,(.34,.30,.25));c=pv.mix(pv.math('MULTIPLY',pv.ramp(n1,.48,.70),.42),c,(.060,.050,.042));c=pv.mix(pv.math('MULTIPLY',pv.ramp(n2,.60,.70),.5),c,(.045,.038,.032)) # 人の通るすり減り、汚れ、しみ
    pv.set(col=c,rough=pv.math('SUBTRACT',.66,pv.math('ADD',pv.math('MULTIPLY',tr_,.22),pv.math('MULTIPLY',pv.ramp(n1,.40,.62),.12))),spec=.45);pv.bump(hi,.45,.012);pv.bump(n2,.12,.01)
    mesh('gd',[(-150,G,-260),(150,G,-260),(150,G,30),(-150,G,30)],[(0,3,2,1)],pv.m)
    gr=M('gr');gr.set(col=gr.mix(gr.noise(3,8,.7),(.035,.075,.016),(.10,.16,.035)),rough=.9)
    for x0,x1,z0,z1 in((-60,-3,-90,-26),(4,60,-90,-24)):mesh('gs',[(x0,G+.02,z0),(x1,G+.02,z0),(x1,G+.02,z1),(x0,G+.02,z1)],[(0,3,2,1)],gr.m)
    # 柱（観覧車のうしろ）
    zb=-1.75;L=[];LT=[]
    for z in(zb,zb-1.3):
        for sx in(-1,1):
            f,t=(sx*2.55,G+.1,z),(sx*.10,.05,z);L.append((f,t,.115));at=lambda u,f=f,t=t:tuple(a+(b-a)*u for a,b in zip(f,t))
            L.append((at(0),(at(0)[0],G-.1,z),.15))
        for u in(.20,.42,.62,.79):w=2.55-2.45*u;y=G+.1+(-.05-G)*u;L.append(((-w,y,z),(w,y,z),.055))
        for u,v in((.20,.42),(.42,.62),(.62,.79)):a,b=2.55-2.45*u,2.55-2.45*v;ya,yb=G+.1+(-.05-G)*u,G+.1+(-.05-G)*v;L+=[((-a,ya,z),(b,yb,z),.032),((a,ya,z),(-b,yb,z),.032)]
    for sx in(-1,1):
        for u in(.20,.42,.62,.79):w=2.55-2.45*u;y=G+.1+(-.05-G)*u;L.append(((sx*w,y,zb),(sx*w,y,zb-1.3),.045))
        for k in range(60):u=.04+k*.0155;w=2.55-2.45*u;y=G+.1+(-.05-G)*u;LT.append(((sx*w+sx*.15,y,zb+.02),(sx*w+sx*.36,y,zb+.02),.010)) # はしご
        for o in(.15,.36):LT.append(((sx*(2.55+o),G+.1,zb+.02),(sx*(.18+o),-.2,zb+.02),.014))
    rods('leg',L,wt,20);rods('lad',LT,gy,6);rods('ax',[((0,0,-.3),(0,0,zb-1.6),.20)],gy,40);cyl('ax',.42,.30,(0,0,zb-.15),bl,.03,64,3)
    for u in(.20,.42,.62,.79):
        for sx in(-1,1):cyl('fl',.17,.05,(sx*(2.55-2.45*u),G+.1+(-.05-G)*u,zb+.09),wt,.01,32,3)
    # 乗り場：台、階段、手すり
    dy=-5.33;bx('dk',-4.7,4.7,G,dy-.06,-2.2,1.5,wt,.02);dp=M('dp');w1=dp.new('TexWave',wave_type='BANDS',bands_direction='X');w1.inputs['Scale'].default_value=7;dp.lk(dp.tc.outputs['Object'],w1.inputs[0]);dp.set(col=(.20,.21,.22),metal=.9,rough=.42);dp.bump(w1.outputs[0],.5,.02);bx('dk',-4.75,4.75,dy-.06,dy,-2.25,1.55,dp.m,.01);bx('dk',-4.75,4.75,dy-.058,dy+.004,1.50,1.56,yl,.004)
    for i in range(38):bx('pn',-4.6+i*.245,-4.6+i*.245+.225,G+.05,dy-.12,1.49,1.515,bl if i%2 else wt,.004)
    H=[]
    def fence(x0,x1,y,z,h=.58,st=.62,bars=True):
        n=max(1,round((x1-x0)/st));[H.append(((x0+(x1-x0)*i/n,y,z),(x0+(x1-x0)*i/n,y+h,z),.020)) for i in range(n+1)];H.append(((x0,y+h,z),(x1,y+h,z),.024));H.append(((x0,y+.10,z),(x1,y+.10,z),.013))
        if bars:m=round((x1-x0)/.105);[H.append(((x0+(x1-x0)*i/m,y+.10,z),(x0+(x1-x0)*i/m,y+h,z),.0075)) for i in range(m+1)]
    fence(-4.7,-2.3,dy,1.4);fence(2.3,4.7,dy,1.4);fence(-4.7,4.7,dy,-2.1);fence(4.9,7.4,G,1.2)
    for i in range(5):bx('st',-6.2+i*.3,-4.7,G,G+(i+1)*.17,-.6+i*.01,1.0-i*.01,wt,.01);bx('st',-6.21+i*.3,-6.13+i*.3,G+(i+1)*.17-.02,G+(i+1)*.17+.006,-.6,1.0,yl,.003)
    for z in(-.6,1.0):H+=[((-6.15,G,z),(-6.15,G+.75,z),.022),((-6.15,G+.75,z),(-4.7,dy+.58,z),.024)]
    rods('fence',H,wt,10)
    # 係の人の小屋
    bx('bo',5.35,7.15,G,-4.05,-1.6,-.1,cream,.02);bx('bo',5.30,7.20,G,G+.62,-1.65,-.05,bl,.02)
    gw=M('gw').set(col=(.03,.04,.05),rough=.06,coat=1.,coatr=.02,emit=(1.,.66,.34),es=(.02,.7,1.1)[('day','dusk','night').index(T)]).m;bx('wn',5.62,6.88,-5.42,-4.58,-.12,-.085,gw,.01)
    for x in(5.62,6.25,6.88):bx('fr',x-.03,x+.03,-5.45,-4.55,-.10,-.05,wt,.006)
    for y in(-5.45,-4.55):bx('fr',5.56,6.94,y-.03,y+.03,-.10,-.05,wt,.006)
    bx('fr',5.50,7.00,-5.52,-5.47,-.10,.12,wt,.01)
    for i in range(12):x=5.32+i*.157;mesh('aw',[(x,-4.36,-.10),(x+.157,-4.36,-.10),(x+.157,-4.58,.36),(x,-4.58,.36),(x+.157,-4.70,.37),(x+.0785,-4.73,.37),(x,-4.70,.37)],[(0,3,2,1),(3,6,5,4,2)],aw[i%2])
    loft('rf',[(-4.05,2.2,1.9,.05),(-3.98,2.2,1.9,.05),(-3.50,.5,.3,.05)],roof('rfb',(.27,.055,.040)),zc=-.85).location.x=6.25;balls('b',[(5.2+i*.15,-4.02,.12) for i in range(15)],.030,bulb)
    # 街灯と、渡した電球
    lamp=glow('lamp',(1.,.72,.42),(.5,3.4,5.)[('day','dusk','night').index(T)]);PL=[]
    for x,z in((-8.6,-3),(8.9,-3),(-13.5,-11),(13.8,-11),(-6.5,-17),(7.2,-18)):
        PL+=[((x,G,z),(x,G+.5,z),.085),((x,G+.5,z),(x,G+2.7,z),.045),((x-.42,G+2.45,z),(x+.42,G+2.45,z),.026)];balls('l',[(x-.42,G+2.66,z),(x+.42,G+2.66,z),(x,G+2.92,z)],.17,lamp,None,20,12)
        if LIT:point((x,G+2.7,z+.5),(0,70,190)[('day','dusk','night').index(T)],(1.,.66,.36),.3)
    rods('lp',PL,dk,14)
    def garland(p,q,sag,n,r=.045,mats=(bulb,)):
        P=[tuple(a+(b-a)*i/n+(-sag*4*(i/n)*(1-i/n) if k==1 else 0) for k,(a,b) in enumerate(zip(p,q))) for i in range(n+1)];rods('w',[(a,b,.010) for a,b in zip(P,P[1:])],dk,5);[balls('b',[(x,y-.05,z) for x,y,z in P[k::len(mats)]],r,m) for k,m in enumerate(mats)]
    garland((-8.6,G+2.9,-3),(-13.5,G+2.9,-11),.5,26);garland((8.9,G+2.9,-3),(13.8,G+2.9,-11),.5,26);garland((-13.5,G+2.9,-11),(-6.5,G+2.9,-17),.7,26);garland((13.8,G+2.9,-11),(7.2,G+2.9,-18),.7,26);garland((-6.5,G+2.9,-17),(7.2,G+2.9,-18),1.,44)
    # メリーゴーランド（左）
    def tent(cx,cz,r,h,top,A,B,n=20):
        for k,(r0,y0,r1,y1) in enumerate(((r,h,r*.52,h+top*.42),(r*.52,h+top*.42,.05,h+top))):
            V=[];[V.extend([(cx+q*math.sin(i*math.pi/n),G+y,cz+q*math.cos(i*math.pi/n)) for i in range(2*n)]) for q,y in((r0,y0),(r1,y1))]
            o=mesh('tn',V,[(i,(i+1)%(2*n),(i+1)%(2*n)+2*n,i+2*n) for i in range(2*n)],A);o.data.materials.append(B)
            for i,p in enumerate(o.data.polygons):p.material_index=(i//2)%2
        for i in range(2*n):a=(i+.5)*math.pi/n;o=cyl('sc',r*math.pi/n/2*1.02,.03,(cx+r*math.sin(a),G+h-.02,cz+r*math.cos(a)),A if (i//2)%2==0 else B,.005,24,2);o.rotation_euler=(0,a,0)
        P=[(cx+(r+.05)*math.sin(i*math.pi/n),G+h+.12,cz+(r+.05)*math.cos(i*math.pi/n)) for i in range(2*n)]+[(cx+(r+.03)*(1-u*.96)*math.sin(i*2*math.pi/n),G+h+.12+top*(.42*u/.48 if u<.48 else .42+.58*(u-.48)/.52),cz+(r+.03)*(1-u*.96)*math.cos(i*2*math.pi/n)) for i in range(n) for u in(.12,.24,.36,.48,.62,.76,.9)];balls('b',P,.055,bulb)
    red,crm=aged('tr',(.36,.030,.030),.15,.4,.74,0.,.7).m,aged('tc',(.62,.56,.44),.18,.4,.74,0.,.7).m;tent(-10.8,-16,3.3,3.1,2.5,red,crm);cx,cz=-10.8,-16
    cyl('c',3.2,.35,(cx,G+.17,cz),bl,.03).rotation_euler=(math.pi/2,0,0);cyl('c',1.0,3.1,(cx,G+3.1,cz),paint('gd',(.66,.46,.16),.35,.4,.2),.03).rotation_euler=(math.pi/2,0,0)
    HP=[(cx+q*math.sin(i*2*math.pi/14+q),cz+q*math.cos(i*2*math.pi/14+q),i) for q in(2.75,1.9) for i in range(14)];rods('c',[((x,G+.35,z),(x,G+3.1,z),.03) for x,z,_ in HP],brass('br'),8)
    for x,z,i in HP: # 馬
        y=G+1.15+.28*math.sin(i*2.1);m=(wt,cream,dk)[i%3];o=balls('h',[(0,0,0)],.30,m,None,14,8);o.location=(x,y,z);o.scale=(1.25,.62,.5);rods('h',[((x+.28,y+.05,z),(x+.48,y+.42,z),.09),((x+.46,y+.42,z),(x+.66,y+.30,z),.07)]+[((x+u,y-.1,z+v),(x+u*1.5,y-.5,z+v),.035) for u in(-.25,.25) for v in(-.08,.08)],m,8)
    if LIT:point((cx,G+2.8,cz+2.1),(0,160,420)[('day','dusk','night').index(T)],(1.,.62,.30),.4);point((cx-1.5,G+2.6,cz+2.6),(0,110,300)[('day','dusk','night').index(T)],(1.,.62,.30),.4)
    # ジェットコースター（右）
    zc=-42
    K=[(3,1.2,-6),(6,1.6,-3),(9.5,4.5,0),(12.5,9.6,0),(14.6,11.2,0),(16.6,9.2,0),(19,3.2,1),(22,2.0,2),(26,5.5,1),(30,7.0,-3),(27,5.6,-8),(22,6.8,-9),(17.5,4.2,-9),(13,5.8,-8),(9,3.4,-8),(5,2.2,-8)]
    def cr(P,m=26):
        n=len(P);o=[]
        for i in range(n):
            a,b,c_,d=[Vector(P[(i+k)%n]) for k in(-1,0,1,2)]
            for j in range(m):t=j/m;o.append(.5*((2*b)+(c_-a)*t+(2*a-5*b+4*c_-d)*t*t+(3*b-a-3*c_+d)*t**3))
        return o
    C=[Vector((p.x,p.y+G,p.z+zc)) for p in cr(K)];n=len(C);TR=[];SP=[];LD=[]
    for i in range(n):
        a,b=C[i],C[(i+1)%n];d=(b-a).normalized();e2=C[(i+2)%n]-2*b+a;side=d.cross(Vector((0,1,0))).normalized();up=side.cross(d);bank=max(-.9,min(.9,e2.dot(side)*16));side=(side*math.cos(bank)-up*math.sin(bank)).normalized();up=side.cross(d)
        C[i]=(a,side,up)if False else a
        if i:TR+=[(pr[0],a+side*.26,.045),(pr[1],a-side*.26,.045),(pr[2],a-up*.24,.085)];TR+=[(a+side*.26,a-up*.24,.026),(a-side*.26,a-up*.24,.026)] if i%2 else []
        pr=(a+side*.26,a-side*.26,a-up*.24)
        if i%13==4 and a.y-G>.8:SP+=[((a.x,a.y-.3,a.z),(a.x,G,a.z),.075)]+([((a.x,a.y-1.,a.z),(a.x+(a.y-G)*.16,G,a.z-(a.y-G)*.12),.06)] if a.y-G>4 else [])
        if i%3==0:LD.append(tuple(a+up*.02+side*.32))
    rods('ct',TR,rd,8);rods('cs',SP,wt,10);balls('b',LD,.075,bulbs[2])
    for k in range(5): # 車両
        i=70+k*3;a,b=C[i],C[i+1];o=box('cv',.60,.42,.62,(0,0,0),bl if k else yl,.08,4,.08);o.location=a+Vector((0,.30,-.31));o.rotation_euler=(0,0,math.atan2(b.y-a.y,b.x-a.x))
    # 塔の乗り物（左の奥）
    x0,z0,hh=-15.5,-46,15.;L=[((x0+a*.45,G,z0+b*.45),(x0+a*.45,G+hh,z0+b*.45),.07) for a in(-1,1) for b in(-1,1)]
    for i in range(24):y,y2=G+i*hh/24,G+(i+1)*hh/24;L+=[((x0-.45*q,y,z0+.45*b),(x0+.45*q,y2,z0+.45*b),.035) for b in(-1,1) for q in((1 if i%2 else -1),)]+[((x0+.45*b,y,z0-.45),(x0+.45*b,y2,z0+.45),.035) for b in(-1,1)]
    rods('tw',L,wt,8);cyl('tw',1.0,.55,(x0,G+hh*.66,z0),yl,.06,48).rotation_euler=(math.pi/2,0,0);cyl('tw',.75,.5,(x0,G+hh+.4,z0),rd,.06,48).rotation_euler=(math.pi/2,0,0)
    for k,m in enumerate(bulbs):balls('b',[(x0+a*.52,G+.6+i*.42,z0+.5) for a in(-1,1) for i in range(34) if i%4==k],.075,m)
    # 店の並び
    def shop(x,z,w,h,wall,roof,seed):
        q=random.Random(seed);bx('sh',x-w/2,x+w/2,G,G+h,z-2.4,z,wall,.02);o=prism('sr',[(-w/2-.2,0),(w/2+.2,0),(0,w*.34)],2.9,(x,G+h,z-2.6),roof,.03,2)
        for i in range(max(2,int(w/1.1))):u=x-w/2+(i+.5)*w/max(2,int(w/1.1));bx('sw',u-.26,u+.26,G+h*.56,G+h*.86,z-.02,z+.03,gw,.01);bx('sf',u-.31,u+.31,G+h*.53,G+h*.56,z,z+.07,wt,.01)
        bx('sw',x-w/2+.25,x+w/2-.25,G+.45,G+h*.38,z-.02,z+.03,gw,.01);m=int(w/.24);A,B=q.choice([(red,crm),(bl,crm),(yl,crm)])
        for i in range(m):a=x-w/2+i*w/m;b=a+w/m;mesh('sa',[(a,G+h*.50,z),(b,G+h*.50,z),(b,G+h*.42,z+.75),(a,G+h*.42,z+.75),(b,G+h*.37,z+.76),(a,G+h*.37,z+.76)],[(0,3,2,1),(3,5,4,2)],A if i%2 else B)
        balls('b',[(x-w/2+i*w/14,G+h+.05,z+.12) for i in range(15)],.05,bulb)
        if LIT:point((x,G+h*.34,z+1.0),(0,40,110)[('day','dusk','night').index(T)],(1.,.66,.36),.3)
    W_=[aged(f'w{i}',tuple(v*.8 for v in c),.22,.5,.85,0.,.8).m for i,c in enumerate(((.62,.48,.32),(.46,.52,.50),(.66,.36,.26),(.70,.62,.46)))];RF=[roof(f'r{i}',c) for i,c in enumerate(((.24,.075,.05),(.09,.11,.15),(.16,.09,.06)))]
    for i,(x,w,h) in enumerate(((-17.5,3.6,3.0),(-3.6,3.0,2.7),(-.3,3.2,3.3),(3.2,3.0,2.8),(6.9,3.6,3.1),(11.0,3.6,2.8),(15.2,4.0,3.3))):shop(x,-21-(i%3)*.5,w,h,W_[i%4],RF[i%3],i)
    # 木。枝の先に葉をたくさん付ける
    lf=M('leaf');oi=lf.new('ObjectInfo');v=lf.math('ADD',lf.math('MULTIPLY',lf.noise(2.2,3,.6),.7),lf.math('MULTIPLY',oi.outputs['Random'],.3));col=lf.mix(v,(.022,.060,.010),(.120,.185,.030));lf.set(col=col,rough=.5,spec=.3);tl=lf.new('BsdfTranslucent');lf.lk(col,tl.inputs[0]);mx=lf.new('MixShader');mx.inputs[0].default_value=.35;o=lf.n['Material Output'];lf.lk(lf.b.outputs[0],mx.inputs[1]);lf.lk(tl.outputs[0],mx.inputs[2]);lf.lk(mx.outputs[0],o.inputs[0])
    bark=M('bark');bark.set(col=bark.mix(bark.noise(5,8,.7,(3,.5,3)),(.045,.030,.020),(.14,.10,.07)),rough=.9)
    def tree(seed,h,spread,N):
        q=np.random.default_rng(seed);L=[];tips=[]
        def grow(p,d,l,r,k):
            e=p+d*l;L.append((tuple(p),tuple(e),r))
            if k==0 or k==1:tips.append(e)
            if k:
                for _ in range(4 if k>2 else 3):n=d+q.normal(0,.52,3)*spread;n[1]=abs(n[1])*.8+.18;n/=np.linalg.norm(n);grow(e-d*l*q.uniform(0,.3),n,l*q.uniform(.62,.82),r*.6,k-1)
        grow(np.array((0.,0.,0.)),np.array((0.,1.,0.)),h*.30,h*.030,4);t=np.array(tips);k=len(t);c=t[q.integers(0,k,N)]+q.normal(0,h*.045,(N,3));a=q.normal(size=(N,3));a/=np.linalg.norm(a,axis=1)[:,None];b=np.cross(a,q.normal(size=(N,3)));b/=np.linalg.norm(b,axis=1)[:,None];z=q.uniform(.045,.085,(N,1))*h/5
        V=np.stack([c-a*z,c+b*z*.55,c+a*z,c-b*z*.55],1).reshape(-1,3);o=mesh('tl',V,[tuple(range(i*4,i*4+4)) for i in range(N)],lf.m);w=rods('tk',L,bark.m,7);e=o.location;return o,w
    TS=[tree(i,5.,1.+.15*i,14000 if DRAFT else 34000) for i in range(4)]
    def plant(x,z,k,i,sy=1.):
        for o in TS[i]:c_=link(o.copy());c_.location=(x,G,z);c_.scale=(k,k*sy,k);c_.rotation_euler=(0,rng.uniform(0,6),0)
    for i in range(64):x=-30+i*.95+rng.uniform(-.5,.5);plant(x,-30-rng.uniform(0,26),rng.uniform(.75,1.35),i%4)
    for x,z,k in((-15.6,-13,.85),(-7.2,-19.5,.8),(12.2,-13.5,.78),(16.2,-9,.95),(9.6,-16.5,.7),(-17.5,-8,1.),(18.4,-15,1.1),(-13.6,-24,1.1)):plant(x,z,k,int(abs(x)*3)%4)
    for o in[a for t in TS for a in t]:o.hide_render=True
    for i in range(46): # 植え込み
        x=rng.uniform(-14,14);z=-19.3-(i%2)*.4
        o=link(TS[i%4][0].copy());o.hide_render=False;o.location=(x,G-.55,z);o.scale=(.30,.27,.30);o.rotation_euler=(0,rng.uniform(0,6),0)
    # 遠くの丘
    hm=paint('hl',(.050,.085,.030),.95,0.,.5,.12)
    for z,h,sd in((-150,9,1),(-215,17,2)):q=random.Random(sd);f=[q.uniform(0,6) for _ in range(4)];X=[-130+i*2 for i in range(131)];Y=[h*(.55+.25*math.sin(x*.035+f[0])+.14*math.sin(x*.09+f[1])+.05*math.sin(x*.27+f[2])+.025*math.sin(x*.8+f[3])) for x in X];mesh('hill',[(x,G,z) for x in X]+[(x,G+y,z-12) for x,y in zip(X,Y)],[(i,i+1,i+132,i+131) for i in range(130)],hm)
    if T=='night':balls('b',[(rng.uniform(-110,110),G+rng.uniform(.5,5),-140) for _ in range(150)],.16,bulb)
    if LIT:point((0,G+.6,4.5),(0,60,170)[('day','dusk','night').index(T)],(1.,.72,.46),.6);[point((x,dy+.5,-1.),(0,25,70)[('day','dusk','night').index(T)],c_,.3) for x,c_ in((-1.6,(.35,.5,1.)),(1.6,(1.,.35,.6)))]
    # 遠いほど、空の色にかすむ
    for m in bpy.data.materials:
        if not m.node_tree:continue
        t=m.node_tree;o=t.nodes.get('Material Output')
        if not o or not o.inputs[0].links:continue
        src=o.inputs[0].links[0].from_socket;cd=t.nodes.new('ShaderNodeCameraData');a=t.nodes.new('ShaderNodeMath');a.operation='SUBTRACT';a.inputs[1].default_value=D+2;b=t.nodes.new('ShaderNodeMath');b.operation='MULTIPLY';b.inputs[1].default_value=-1/HAZE[1];e=t.nodes.new('ShaderNodeMath');e.operation='EXPONENT';e_=t.nodes.new('ShaderNodeMath');e_.operation='SUBTRACT';e_.use_clamp=True;e_.inputs[0].default_value=1
        lp=t.nodes.new('ShaderNodeLightPath');mu=t.nodes.new('ShaderNodeMath');mu.operation='MULTIPLY';em=t.nodes.new('ShaderNodeEmission');em.inputs[0].default_value=(*HAZE[0],1);mx=t.nodes.new('ShaderNodeMixShader');e.operation='EXPONENT'
        for p,q in((cd.outputs['View Z Depth'],a.inputs[0]),(a.outputs[0],b.inputs[0]),(b.outputs[0],e.inputs[0]),(e.outputs[0],e_.inputs[1]),(e_.outputs[0],mu.inputs[0]),(lp.outputs['Is Camera Ray'],mu.inputs[1]),(mu.outputs[0],mx.inputs[0]),(src,mx.inputs[1]),(em.outputs[0],mx.inputs[2]),(mx.outputs[0],o.inputs[0])):t.links.new(p,q)
    render(f'park_{T}')
    # 空に重ねる。夜は、明るい所のまわりをにじませる
    from PIL import ImageFilter
    a=Image.open(OUT+f'park_{T}.png').convert('RGBA');k=Image.open(OUT+f'sky_{T}.png').convert('RGB').resize(a.size,Image.LANCZOS).convert('RGBA');im=Image.alpha_composite(k,a).convert('RGB');x=np.asarray(im).astype('f4')/255
    if LIT:
        hi=np.clip(x-.62,0,1)/.38*x
        for r,w in((5,.35),(18,.30),(60,.28)):x=1-(1-x)*(1-np.clip(np.asarray(Image.fromarray((hi*255).astype('uint8')).filter(ImageFilter.GaussianBlur(r*a.size[0]/1920))).astype('f4')/255*w*(.6+.4*LIT),0,1))
    yy,xx=np.mgrid[-1:1:x.shape[0]*1j,-1:1:x.shape[1]*1j];g_=x.mean(-1,keepdims=True);x=g_+(x-g_)*{'day':.86,'dusk':.90,'night':1.}[T];x*=(1-{'day':.12}.get(T,.20)*np.clip((xx**2*.8+yy**2*.6),0,1)**1.5)[...,None]
    Image.fromarray((np.clip(x,0,1)*255+.5).astype('uint8')).save(OUT+f'bg_{T}.png')
