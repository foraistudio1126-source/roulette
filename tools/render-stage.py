"""磁台の写実（stage/steel.js）で使う、工場・台・電磁石・ライトを Blender Cycles で描き出す。
使い方: FONTS=<フォントの置き場所> [THEME=rust|paint|furnace] python tools/render-stage.py [bg tray magnet lamp env]
  bg … 台も磁石も無い工場 / tray … 引き出す台（まわりは透明）。どちらも画面と同じカメラで描く
  magnet・lamp … 動いて回るので、光の当たり方を立体の表面に焼き付ける（形は .bin、色は .webp）
  env … 札に映り込む、まわりの景色
  THEME は背景の種類。描き直すのは bg だけでよい
  W=幅 SPP=サンプル数 OUT=出力先（なし=stage/steel）
どれも、部屋の明かり amb と、真上のライトを白くつけたときの光 key の2枚に分ける。画面側で、色と強さをかけて足し合わせる
明るさは 0〜16 のリニア値を (v/16)^(1/3) にして WebP に入れる（env は 0〜64）
座標は画面側（three.js）と同じ大きさで、(x,y,z) がこちらの (x,-z,y)。必要: bpy, numpy, scipy, pillow, OpenEXR / Dela Gothic One
"""
import os
# 材質と形の部品は render-steel.py と共通（シーンの所は読まない）
_here=os.path.dirname(os.path.abspath(__file__));_a,_b=open(os.path.join(_here,'render-steel.py')).read().split('# ================= シーン')
exec(_a+'def rusty'+_b.split('def rusty',1)[1].split("THEME=os.environ")[0])
import json,struct;from scipy import ndimage as nd
s=reset();rng=random.Random(11);PARTS=sys.argv[1:] or ['bg','tray','magnet','lamp','env']
W=int(os.environ.get('W','1920'));SPP=int(os.environ.get('SPP','28'));DST=os.environ.get('OUT') or os.path.join(_here,'../stage/steel');os.makedirs(DST,exist_ok=True)
THEME=os.environ.get('THEME','');SUF='_'+THEME if THEME else ''
EYE,AIM,FOV=(0,-14.6,8.6),(0,0,2.35),34 # stage/*.js のカメラと同じ
r=s.render;r.resolution_x=W;r.resolution_y=W*9//16;r.image_settings.file_format='OPEN_EXR';r.image_settings.color_depth='16'
cd=bpy.data.cameras.new('c');CAM=bpy.data.objects.new('c',cd);bpy.context.collection.objects.link(CAM);s.camera=CAM
CAM.location=EYE;CAM.rotation_euler=(Vector(AIM)-Vector(EYE)).to_track_quat('-Z','Y').to_euler();cd.sensor_fit='VERTICAL';cd.angle=math.radians(FOV)
cd.dof.use_dof=True;cd.dof.focus_distance=15.6;cd.dof.aperture_fstop=.2;cd.dof.aperture_blades=8 # 奥だけがぼける

# ---------- 材質（steelplate・rustplate・paintplate・enamel は、磁浮の写実 tools/render-float.py と同じ考え方）
def steelplate(name,seed=0,base=(.105,.115,.125)):
    """床の鋼板。黒皮、こすれて光る所、油じみ、赤さび、細かい傷"""
    global OFF;OFF=(seed*7.31,seed*3.17,seed*1.7);m=M(name)
    big,mid,fine=m.noise(.32,7,.62),m.noise(2.1,9,.72),m.noise(17,8,.75)
    c=m.mix(m.ramp(mid,.3,.72),tuple(b*.55 for b in base),tuple(b*1.5 for b in base))
    c=m.mix(m.math('MULTIPLY',m.ramp(big,.42,.66),.5),c,(.045,.05,.06))
    worn=m.ramp(m.math('ADD',m.math('MULTIPLY',m.noise(.55,6,.6,off=(9+seed,4,0)),.62),m.math('MULTIPLY',fine,.38)),.52,.66)
    c=m.mix(m.math('MULTIPLY',worn,.75),c,(.33,.335,.34))
    rust=m.ramp(m.math('ADD',m.math('MULTIPLY',m.noise(.85,10,.74,off=(3,8+seed,0)),.7),m.math('MULTIPLY',fine,.3)),.565,.655)
    rc=m.mix(m.ramp(m.noise(6,8,.75),.35,.68),(.035,.014,.008),(.23,.082,.030));c=m.mix(rust,c,rc)
    oil=m.ramp(m.noise(.42,5,.55,off=(1,2,5+seed),dist=.8),.575,.64);c=m.mix(m.math('MULTIPLY',oil,.72),c,(.012,.012,.013))
    # 傷：向きの違う細い線を2組
    sc=m.math('MAXIMUM',m.ramp(m.noise(1.3,3,.5,(1,34,1),.25),.655,.69),m.ramp(m.noise(1.1,3,.5,(26,1.6,1),.3,off=(5,seed,2)),.665,.70))
    sc=m.math('MULTIPLY',sc,m.ramp(mid,.42,.6));c=m.mix(m.math('MULTIPLY',sc,.55),c,(.50,.50,.50))
    m.set(col=c,metal=m.math('SUBTRACT',.92,m.math('MULTIPLY',rust,.9)))
    ro=m.math('ADD',m.math('MULTIPLY',fine,.26),.26);ro=m.math('SUBTRACT',ro,m.math('MULTIPLY',worn,.08))
    ro=m.math('ADD',ro,m.math('MULTIPLY',rust,.42));ro=m.math('SUBTRACT',ro,m.math('MULTIPLY',oil,.24));m.set(rough=ro)
    m.bump(big,.35,.10);m.bump(mid,.16,.025);m.bump(fine,.13,.008);m.bump(rust,.4,.01);m.bump(sc,.25,.006,True);OFF=(0,0,0);return m.m
def rustplate(name,seed=0):
    """赤さびが一面に回った鋼板。古い黒さびの上に新しい赤さび、所々に鉄の地と水のしみ"""
    global OFF;OFF=(seed*7.31,seed*3.17,seed*1.7);m=M(name)
    big,mid,fine=m.noise(.32,8,.70),m.noise(2.2,9,.76),m.noise(15,8,.76)
    old=m.mix(m.ramp(mid,.34,.68),(.026,.011,.008),(.135,.045,.018));new=m.mix(m.ramp(fine,.32,.7),(.15,.048,.016),(.34,.125,.042))
    c=m.mix(m.ramp(m.math('ADD',m.math('MULTIPLY',big,.55),m.math('MULTIPLY',mid,.45)),.45,.60),old,new)
    wet=m.ramp(m.noise(.5,6,.6,off=(1,2,5+seed),dist=.8),.56,.66);c=m.mix(m.math('MULTIPLY',wet,.72),c,(.022,.012,.009))
    bare=m.ramp(m.math('ADD',m.math('MULTIPLY',m.noise(.7,9,.72,off=(9+seed,4,0)),.6),m.math('MULTIPLY',mid,.4)),.585,.63)
    m.set(col=m.mix(bare,c,(.21,.205,.20)),metal=m.math('MULTIPLY',bare,.9),rough=m.math('SUBTRACT',m.math('SUBTRACT',m.math('ADD',.70,m.math('MULTIPLY',fine,.24)),m.math('MULTIPLY',bare,.42)),m.math('MULTIPLY',wet,.30)))
    m.bump(big,.35,.10);m.bump(mid,.4,.03);m.bump(fine,.35,.012);OFF=(0,0,0);return m.m
def paintplate(name,seed=0):
    """緑の床用塗料。通り道はすり切れて鉄が出て、はげた所からさびている"""
    global OFF;OFF=(seed*7.31,seed*3.17,seed*1.7);m=M(name)
    big,mid,fine=m.noise(.36,8,.68),m.noise(2.2,9,.74),m.noise(16,8,.76)
    w=m.math('ADD',m.math('ADD',m.math('MULTIPLY',big,.45),m.math('MULTIPLY',mid,.35)),m.math('MULTIPLY',fine,.2));ch=m.ramp(w,.545,.565);halo=m.ramp(w,.49,.56)
    c=m.mix(m.ramp(m.noise(1.1,8,.7,off=(4,seed,1)),.35,.72),(.040,.150,.108),(.018,.075,.056));c=m.mix(m.math('MULTIPLY',m.ramp(m.noise(.5,6,.6,off=(1,2,5+seed),dist=.8),.54,.68),.6),c,(.014,.020,.016))
    c=m.mix(m.math('MULTIPLY',halo,.45),c,(.10,.05,.024));r=m.ramp(m.noise(5,8,.74),.44,.58);c=m.mix(ch,c,m.mix(r,(.26,.255,.25),(.17,.056,.020)))
    m.set(col=c,metal=m.math('MULTIPLY',ch,m.math('SUBTRACT',.9,m.math('MULTIPLY',r,.85))),rough=m.math('ADD',m.math('ADD',m.math('MULTIPLY',fine,.22),.20),m.math('MULTIPLY',ch,.18)),coat=.12,coatr=.25)
    m.bump(big,.3,.10);m.bump(ch,.6,.016,True);m.bump(fine,.10,.008);OFF=(0,0,0);return m.m
floorM=[{'rust':rustplate,'paint':paintplate}.get(THEME,steelplate)('fl%d'%i,i,*([(.075,.068,.066)] if THEME=='furnace' else [])) for i in range(4)]
def enamel(name,colr,wear=.5,sc=1.,rough=.34,er=.05,ew=.42,ink=None,low=None):
    """使い込んだ機械の塗装。角と打ち傷で下地の鉄と赤さびが出る。colr は色か、M を受け取って色を返す関数。ink=(絵, 写し方, 色) は型抜きの文字"""
    m=M(name);n1,n2=m.noise(1.1*sc,9,.72),m.noise(8*sc,8,.78);e=m.edge(er,7);S=lambda *a:m.math('ADD',m.math('ADD',m.math('MULTIPLY',e,ew),m.math('MULTIPLY',n1,.55)),m.math('MULTIPLY',n2,.38))
    ch=m.ramp(S(),.69-wear*.16,.71-wear*.16);halo=m.ramp(S(),.60-wear*.16,.70-wear*.16)
    c=colr(m) if callable(colr) else colr;c=m.mix(m.ramp(n1,.3,.7),m.mix(.38,c,(0,0,0)),c)
    if ink:
        q=m.new('Mapping');q.vector_type='POINT';q.inputs['Location'].default_value=(*ink[1][:2],0);q.inputs['Scale'].default_value=(*ink[1][2:4],1);z=m.new('SeparateXYZ');j=m.new('CombineXYZ');m.lk(m.tc.outputs['Object'],z.inputs[0]);m.lk(z.outputs[0],j.inputs[0]);m.lk(z.outputs[2],j.inputs[1]);m.lk(j.outputs[0],q.inputs[0])
        t=m.new('TexImage',interpolation='Cubic',extension='CLIP');t.image=bpy.data.images.load(ink[0]);t.image.colorspace_settings.name='Non-Color';m.lk(q.outputs[0],t.inputs[0])
        g=m.new('NewGeometry');gz=m.new('SeparateXYZ');m.lk(g.outputs['Normal'],gz.inputs[0]);c=m.mix(m.math('MULTIPLY',m.math('MULTIPLY',t.outputs[0],m.ramp(m.math('MULTIPLY',gz.outputs[1],-1.),.6,.8)),m.ramp(n2,.30,.38)),c,ink[2])
    c=m.mix(m.math('MULTIPLY',halo,.5),c,(.10,.045,.022));run=m.ramp(m.noise(2.4*sc,6,.7,(3.4,3.4,.28)),.5,.72);c=m.mix(m.math('MULTIPLY',run,.42),c,(.05,.028,.016))
    if low:z=m.new('SeparateXYZ');m.lk(m.tc.outputs['Object'],z.inputs[0]);c=m.mix(m.math('MULTIPLY',m.ramp(z.outputs[2],low[0],low[1]),.6),c,(.035,.03,.026))
    c=m.mix(ch,c,m.mix(m.ramp(m.noise(6*sc,6,.7),.42,.6),(.36,.35,.34),(.15,.052,.02)))
    m.set(col=c,metal=m.math('MULTIPLY',ch,.6),rough=m.math('ADD',m.math('ADD',m.math('MULTIPLY',n2,.3),rough-.14),m.math('MULTIPLY',ch,.2)),coat=.1,coatr=.3)
    m.bump(ch,.6,.014,True);m.bump(n2,.08,.02);return m.m
steel=rusty('steel',(.40,.40,.41),.10,.30).m;dark=rusty('dark',(.045,.048,.052),.22,.42,brushed=False).m
bolt=rusty('bolt',(.36,.35,.34),.22,.32,3,False).m;gird=rusty('gird',(.09,.10,.11),.30,.55,.6,False).m;blk=simple('blk',col=(.02,.02,.021),rough=.45)
rub=simple('rub',col=(.018,.018,.018),rough=.5)
def hexbolt(x,y,z,r=.085,rot=None):
    l=[cyl('w',r*1.5,.022,(x,y,z),bolt,.007,40),cyl('h',r,.08,(x,y,z+.022),bolt,.016,6,3,rng.uniform(0,1))]
    if rot:
        for o,k in zip(l,(0,.022)):o.rotation_euler=(math.pi/2,0,0);o.location=(x,y-k,z)
    return l
def glow(name,colr,e):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;n.remove(n['Principled BSDF']);x=n.new('ShaderNodeEmission');x.inputs[0].default_value=(*colr,1);x.inputs[1].default_value=e
    m.node_tree.links.new(x.outputs[0],n['Material Output'].inputs[0]);return m,x
def tri(name,w,h,d,loc,mat,bv=.03,rot=(0,0,0),seg=2): # 中心で置く箱
    o=box(name,w,h,d,loc,mat,bv,seg);o.data.transform(__import__('mathutils').Matrix.Translation((0,0,-d/2)));o.rotation_euler=rot;return o
def group(f):b=set(s.objects);f();return [o for o in s.objects if o not in b]

# ---------- 工場
def room():
    y=-13.2;k=0
    while y<11:
        h=rng.choice((3.6,4.4,5.0));x=-17+rng.uniform(0,3)
        while x<17:
            w=rng.choice((5.2,6.6,7.8));a=rng.uniform(-.0016,.0016);o=box('fl',w-.028,h-.028,.3,(x+w/2,y+h/2,-.3+rng.uniform(-.008,.006)),floorM[k%4],.016,2);o.rotation_euler=(a,-a,a*2);k+=1
            if y<7:
                for px in(.24,w/2,w-.24):
                    for py in(.24,h-.24):cyl('cs',.115,.012,(x+px,y+py,-.004),bolt,.006,32);tri('sl',.17,.026,.012,(x+px,y+py,.004),blk,0,(0,0,rng.uniform(0,3)))
            x+=w
        y+=h
    box('under',60,34,.1,(0,0,-.42),blk,0)
    # 台を引き出すレール
    for q in(-5.2,5.2):
        tri('rail',.34,17,.05,(q,-5.2,.02),dark,.01);tri('railh',.12,17,.13,(q,-5.2,.06),steel,.03)
        for i in range(15):hexbolt(q-.12 if i%2 else q+.12,-13+i*1.1,.045,.032)
    # 安全の線（すり切れた黄色）
    yl=M('yl');t_=yl.ramp(yl.noise(3.2,9,.78),.47,.54);yl.set(col=yl.mix(yl.noise(1.2,8,.7),(.10,.062,.016),(.50,.30,.03)),rough=.55);yl.lk(yl.math('SUBTRACT',1.,t_),yl.b.inputs['Alpha'])
    for w,h,x,y in((17.6,.2,0,4.35),(.2,17,-8.7,-4.1),(.2,17,8.7,-4.1)):box('yl',w,h,.002,(x,y,.012),yl.m,0)
    # 奥：鉄骨と波板の壁、炉、積んだ鋼板、鋼のコイル、制御盤
    con=M('con');con.set(col=con.mix(con.ramp(con.noise(.35,9,.7),.3,.7),(.07,.068,.065),(.20,.195,.185)),rough=con.math('ADD',con.math('MULTIPLY',con.noise(1.2,8,.7),.4),.22));con.bump(con.noise(4,8,.7),.1,.02);box('con',60,60,.3,(0,41,-.31),con.m,0)
    for Y in(8.6,16.5,24):
        for X in(-11.2,-3.9,3.9,11.2) if Y>10 else(-11.2,11.2):
            for q in(-1,1):tri('hb',.8,.08,15,(X,Y+q*.45,7.5),gird,.01)
            tri('hw',.06,.9,15,(X,Y,7.5),gird,.01);box('hf',1.3,1.5,.08,(X,Y,0),gird,.01,2)
    wall=M('wall');wv=wall.new('TexWave');wv.inputs['Scale'].default_value=1.6;wall.lk(wall.tc.outputs['Object'],wv.inputs['Vector']);wall.set(col=wall.mix(wall.ramp(wall.noise(.5,8,.7),.35,.7),(.05,.062,.066),(.12,.135,.13)),rough=.6,metal=.3);wall.bump(wv.outputs[0],.8,.12)
    tri('back',60,.3,18,(0,26,9),wall.m,0);tri('front',60,.3,18,(0,-24,9),wall.m,0);tri('roof',60,70,.3,(0,8,16.5),blk,0)
    for q in(-1,1):tri('side',.3,60,18,(q*17,8,9),wall.m,0)
    for X,Y,n in((-7.6,12,7),(8.0,11.4,9),(7.4,17.6,14)):
        for i in range(n):box('stk',4.4+rng.uniform(-.2,.2),2.6,.17,(X+rng.uniform(-.1,.1),Y,.35+i*.21),floorM[i%4],.01,1)
        for q in(-1.4,1.4):box('stb',.3,2.6,.35,(X+q,Y,0),gird,.02,1)
    coilm=rusty('coilm',(.060,.064,.070),.22,.42,.5,False).m
    for X,Y,Z in((-.3,18,1.5),(2.8,18.4,1.5),(1.25,18.2,4.1)):
        o=lathe('coil',[(.55,-1.1),(1.48,-1.1),(1.5,-1.08),(1.5,1.08),(1.48,1.1),(.55,1.1),(.55,-1.1)],(X,Y,Z),coilm,96);o.rotation_euler=(math.pi/2,0,rng.uniform(-.05,.05))
    cab=painted('cab',(.13,.17,.16),None,chip=.35,rough=.42,sc=.8);tri('cab',1.7,1.0,3.5,(-2.9,9.8,1.75),cab,.04)
    for q in(-.42,.42):tri('cabd',.75,.04,3.1,(-2.9+q,9.28,1.75),cab,.02)
    for q,c_ in enumerate(((1,.05,.02),(1,.5,.05),(.1,1,.25))):m_,x_=glow('pl%d'%q,c_,9);EM.append((x_,9));cyl('pilot',.055,.05,(-3.55+q*.24,9.25,2.75),m_,.01,24).rotation_euler=(math.pi/2,0,0)
    gas=[painted('gas%d'%i,c,None,chip=.3,rough=.35) for i,c in enumerate(((.03,.10,.05),(.09,.10,.11),(.22,.02,.015)))]
    for i in range(5):lathe('gas',[(0,2.75),(.10,2.74),(.12,2.5),(.24,2.35),(.31,2.15),(.32,0)],(1.6+i*.7,9.6+rng.uniform(-.1,.1),0),gas[i%3],48)
    brick=rusty('brick',(.10,.06,.045),.4,.7,.6,False).m;FX=-7.4;tri('kiln',6.5,3,6.4,(FX,23.4,3.2),brick,.1)
    for w,h,e,c_,yy in((3.0,3.3,.8,(1.,.17,.015),21.86),(2.4,2.9,1.5,(1.,.22,.022),21.8),(1.6,1.6,2.6,(1.,.33,.05),21.74)):
        m_,x_=glow('furn%d'%e,c_,e);EM.append((x_,e));p=[(-w/2,0),(w/2,0)]+[(w/2*math.cos(a),h-w/2+w/2*math.sin(a)) for a in np.linspace(0,math.pi,24)];mesh('fire',[(FX+x,yy,z+.9) for x,z in p],[tuple(range(len(p)))],m_,smooth=False)

# ---------- 引き出す台：溶接した鋼の浅い箱。内側は鉄板の出し入れで傷だらけ
def tray():
    kw=((.105,.155,.140),.62,.8,.36,.06,.42);plain=enamel('trayb',*kw,None,(.0,-.33));paint=enamel('tray',*kw,(tex('tr',1400,75,[('MAX 3000kg',FONTS+'DelaGothicOne-Regular.ttf',42,700,38,300,4)],3),(.5,.5,1/14.,1/.75),(.62,.58,.48)),(.0,-.33))
    rim=enamel('rim',(.50,.30,.018),.75,.9,.38,.03,.46);inn=steelplate('inn',9,(.125,.130,.135))
    box('tf',14,5.4,.2,(0,0,0),inn,.02,2)
    for q in(-1,1):
        tri('tw',14.2,.12,.73,(0,q*2.7,.375),paint if q<0 else plain,.02);tri('tw',.12,5.4,.73,(q*7,0,.375),plain,.02)
        tri('tr',14.42,.30,.055,(0,q*2.7,.745),rim,.018);tri('tr',.30,5.12,.055,(q*7.06,0,.745),rim,.018)
        tri('ti',13.7,.10,.10,(0,q*2.60,.235),steel,.045);tri('ti',.10,5.1,.10,(q*6.9,0,.235),steel,.045) # 溶接の隅
        for i in range(5):hexbolt(-6.4+i*3.2,q*2.7,.772,.055)
        for i in range(3):hexbolt(q*7.06,-1.9+i*1.9,.772,.055)
    for x in(-6.8,-5.1,-3.4,-2.2,2.2,3.4,5.1,6.8):tri('rib',.09,.14,.62,(x,-2.82,.36),plain,.015)
    for q in(-3.4,3.4): # 取っ手
        c=bpy.data.curves.new('hd','CURVE');c.dimensions='3D';c.bevel_depth=.055;c.bevel_resolution=8;sp=c.splines.new('BEZIER');P_=[(-.62,-2.76),(-.62,-3.06),(.62,-3.06),(.62,-2.76)];sp.bezier_points.add(3)
        for b,(x,y) in zip(sp.bezier_points,P_):b.co=(q+x+.85*0,y,.52);b.handle_left_type=b.handle_right_type='AUTO'
        o=bpy.data.objects.new('hd',c);c.materials.append(steel);bpy.context.collection.objects.link(o)

# ---------- 電磁石：赤と青に塗った鋳物のU字。前に名前の鉄板、足に N と S
def magnet():
    red,blue=(.40,.018,.014),(.010,.055,.25);half=lambda m:(lambda z:(m.lk(m.tc.outputs['Object'],z.inputs[0]),m.mix(m.ramp(z.outputs[0],-.004,.004),red,blue))[1])(m.new('SeparateXYZ'))
    body=enamel('mag',half,.56,1.7,.33,.035,.44,(tex('ns',200,60,[('N',FONTS+'DelaGothicOne-Regular.ttf',40,27.5,30,60),('S',FONTS+'DelaGothicOne-Regular.ttf',40,172.5,30,60)],8),(.5,.5+.44/.6,1/2.,1/.6),(.74,.70,.62)))
    def U(R,r_,leg,d,mat,bv,n=72):
        p=[(R*math.cos(a),R*math.sin(a)) for a in np.linspace(0,math.pi,n)]+[(-R,leg),(-r_,leg)]+[(r_*math.cos(a),r_*math.sin(a)) for a in np.linspace(math.pi,0,n)]+[(r_,leg),(R,leg)];k=len(p)
        o=mesh('U',[(x,-d/2,z) for x,z in p]+[(x,d/2,z) for x,z in p],[tuple(range(k)),tuple(range(2*k-1,k-1,-1))]+[(i,i+k,(i+1)%k+k,(i+1)%k) for i in range(k)],mat,smooth=True);bev(o,bv,3);return o
    U(1.,.45,-.75,.50,body,.045);U(.90,.55,-.70,.56,body,.03) # ふちより一段高い、鋳物の面
    for q in(-1,1):
        box('tip',.60,.56,.36,(q*.725,0,-1.13),steel,.03,3);tri('band',.66,.62,.07,(q*.725,0,-.735),dark,.02)
        for y in(-.31,):hexbolt(q*.725,y,-.735+.0,.028,1)
        tri('gland',.13,.16,.16,(q*.62,.0,.98-.0),dark,.03,(0,q*.62,0))
    tri('seam',.10,.60,.60,(0,0,.73),dark,.02);tri('head',.62,.44,.20,(0,0,1.06),dark,.04) # 継ぎ目の金具とつり金具
    for q in(-1,1):hexbolt(q*.22,0,1.16,.045)
    o=torus('eye',.15,.05,(0,0,1.28),steel,48,12);o.rotation_euler=(math.pi/2,0,0)
    pl=enamel('plate',(.030,.034,.038),.50,1.6,.38,.02,.40);tri('np',2.3,.12,.9,(0,-.35,.28),pl,.022,seg=3);tri('npf',2.10,.03,.02,(0,-.415,.66),steel,.006);tri('npf',2.10,.03,.02,(0,-.415,-.10),steel,.006)
    for q in(-1,1):
        tri('stay',.16,.14,.5,(q*.72,-.27,.28),dark,.02)
        for z in(-.08,.64):hexbolt(q*1.06,-.41,z,.034,1)
# ---------- ライト：ほうろうのかさ
def lamp():
    out=enamel('sh',(.020,.055,.040),.5,3.,.25,.02,.42);inn=simple('in',col=(.86,.84,.78),rough=.3,coat=.4)
    lathe('sh',[(.13,.21),(.15,.17),(.20,.10),(.30,-.02),(.38,-.12),(.42,-.21),(.435,-.215)],(0,0,0),out,72);lathe('si',[(.425,-.217),(.405,-.20),(.365,-.115),(.285,-.01),(.18,.10),(0,.13)],(0,0,0),inn,72)
    lathe('cap',[(0,.42),(.07,.42),(.09,.38),(.09,.32),(.15,.28),(.15,.20)],(0,0,0),steel,48);o=torus('le',.055,.018,(0,0,.45),steel,32,8);o.rotation_euler=(math.pi/2,0,0)

# ---------- 描く・まとめる
EM=[];LG={'amb':[],'key':[]}
def on(n):
    for k,v in LG.items():
        for o in v:o.hide_render=k!=n
    for x,e in EM:x.inputs[1].default_value=e if n=='amb' else 0
def exr(p):
    import OpenEXR
    c=next(iter(OpenEXR.File(p).channels().values()));return np.asarray(c.pixels,'f4')
def save(n,a,M=16,q=90):
    a=(np.clip(a,0,M)/M)**(1/3);Image.fromarray((a*255+.5).astype('uint8')).save(f'{DST}/{n}.webp',quality=q,method=6);print('SAVE',n,a.shape,os.path.getsize(f'{DST}/{n}.webp')//1024,'KB',flush=True)
def shoot(n,k=1.):r.resolution_x,r.resolution_y=int(W*k),int(W*k*9/16);r.filepath=TMP+n+'.exr';bpy.ops.render.render(write_still=True);return exr(TMP+n+'.exr')
def fill(c,hit):i=nd.distance_transform_edt(~hit,return_distances=False,return_indices=True);return c[i[0],i[1]] # すき間に、いちばん近い色を入れる（ふちがにじまないように）
def solid(o): # 変形を確定して、三角形にする
    bpy.context.view_layer.update();d=bpy.context.evaluated_depsgraph_get();m=bpy.data.meshes.new_from_object(o.evaluated_get(d));m.transform(o.matrix_world);n=bpy.data.objects.new(o.name+'_',m);bpy.context.collection.objects.link(n);bpy.data.objects.remove(o);return n
def pack(n,o): # 頂点を int16 にして書き出す。並びは 位置3 法線3 UV2
    m=o.data;m.calc_loop_triangles();L=len(m.loops);p=np.empty(len(m.vertices)*3,'f4');m.vertices.foreach_get('co',p);p=p.reshape(-1,3);v=np.empty(L,'i4');m.loops.foreach_get('vertex_index',v);nn=np.empty(L*3,'f4');m.corner_normals.foreach_get('vector',nn);uv=np.empty(L*2,'f4');m.uv_layers.active.data.foreach_get('uv',uv)
    t=np.empty(len(m.loop_triangles)*3,'i4');m.loop_triangles.foreach_get('loops',t);k=2.;f=lambda a:a[:,[0,2,1]]*np.array([1,1,-1],'f4')
    a=np.round(np.concatenate([f(p[v])/k,f(nn.reshape(-1,3)),uv.reshape(-1,2)],1)*32767).clip(-32767,32767).astype('<i2');q,i=np.unique(a,axis=0,return_inverse=True);i=i.reshape(-1)[t].astype('<u2');assert len(q)<65536
    open(f'{DST}/{n}.bin','wb').write(struct.pack('<2I',len(q),len(i))+q.tobytes()+i.tobytes());print('MESH',n,len(q),len(i)//3,os.path.getsize(f'{DST}/{n}.bin')//1024,'KB',flush=True)
def bake(n,obs,size,at,keep=()):
    """光の当たり方を、立体の表面に焼き付ける"""
    obs=[solid(o) for o in obs]
    for o in s.objects:o.select_set(o in obs)
    bpy.context.view_layer.objects.active=o=obs[0];bpy.ops.object.join();o.name=n
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=.003,area_weight=.3,scale_to_bounds=False);bpy.ops.object.mode_set(mode='OBJECT');pack(n,o)
    o.location=at;im=bpy.data.images.new(n,size,size,alpha=True,float_buffer=True);im.colorspace_settings.name='Non-Color'
    for m in o.data.materials:t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=im;m.node_tree.nodes.active=t
    b=r.bake;b.view_from='ACTIVE_CAMERA';b.margin=0;b.use_clear=True;b.use_pass_direct=b.use_pass_indirect=b.use_pass_diffuse=b.use_pass_glossy=b.use_pass_transmission=b.use_pass_emit=True
    for k in LG:
        on(k);bpy.ops.object.bake(type='COMBINED');a=np.array(im.pixels[:],'f4').reshape(size,size,4)[::-1];save(n+'_'+k,fill(a[...,:3],a[...,3]>.5),16,92)
    o.hide_render=True
def show(l,v=True):
    for o in l:o.visible_camera=v
s.cycles.samples=SPP;s.cycles.adaptive_threshold=.05;s.cycles.max_bounces=5;s.cycles.sample_clamp_indirect=6
wd=bpy.data.worlds.new('w');wd.color=(0,0,0);s.world=wd
RM=group(room)
# 部屋の明かり：左の高窓の月明かり、カメラの後ろの暖かい明かり、奥の水銀灯と炉
A=LG['amb'].append;F_=THEME=='furnace';cool=(1.,.36,.10) if F_ else (.55,.72,1.)
A(area((-15,-5,11.5),(0,1,1.5),7,1500*(.5 if F_ else 1),cool,4));A(area((3,-19,11),(0,0,2.6),9,1100,(1.,.90,.80),4));A(area((9,13,9),(2,2,.5),3,900,cool))
for X,Y in((-6.5,13.5),(0,13.5),(6.5,13.5),(-6.5,20.5),(0,20.5),(6.5,20.5)):A(spot((X,Y,9.7),(X,Y,0),1100,(1.,.70,.40),110,.8,.4))
A(area((-7.4,21.4,2.8),(-3,8,0),2.6,1100*(3 if F_ else 1),(1.,.25,.035)))
if F_:A(area((-13,3,2.6),(0,0,.4),4,2600,(1.,.26,.035),1.6));A(area((13.5,1,2.4),(1,0,.4),4,1700,(1.,.22,.03),1.4))
LG['key'].append(area((0,.5,6.66),(0,.1,0),17,2600,(1.,.97,.92),.5,110))
# もや（奥だけ）
hz=bpy.data.materials.new('haze');hz.use_nodes=True;n_=hz.node_tree.nodes;n_.remove(n_['Principled BSDF']);v_=n_.new('ShaderNodeVolumeScatter');v_.inputs['Color'].default_value=(.86,.90,1,1);v_.inputs['Density'].default_value=.014;v_.inputs['Anisotropy'].default_value=.45
hz.node_tree.links.new(v_.outputs[0],n_['Material Output'].inputs['Volume']);HZ=box('haze',33.5,18,15.8,(0,16.8,.01),hz,0);s.cycles.volume_bounces=0
if 'bg' in PARTS:
    on('amb');save('bg_amb'+SUF,shoot('a')[...,:3]);on('key');HZ.hide_render=True;save('bg_key'+SUF,shoot('k',.5)[...,:3],16,86)
HZ.hide_render=True
if 'env' in PARTS:
    c2=bpy.data.cameras.new('p');c2.type='PANO';c2.panorama_type='EQUIRECTANGULAR';o=bpy.data.objects.new('p',c2);o.location=(0,-.3,2.6);o.rotation_euler=(math.pi/2,0,0);bpy.context.collection.objects.link(o);s.camera=o
    for x in LG['amb']:x.visible_camera=True
    on('amb');r.resolution_x,r.resolution_y=768,384;r.filepath=TMP+'e.exr';bpy.ops.render.render(write_still=True);e=exr(TMP+'e.exr')[...,:3];save('env',np.roll(e,-e.shape[1]//4,1),64,90);s.camera=CAM
    for x in LG['amb']:x.visible_camera=False
if set(PARTS)&{'tray','magnet'}:TR=group(tray)
if 'tray' in PARTS:
    show(RM,False);r.film_transparent=True;r.image_settings.color_mode='RGBA';cd.dof.use_dof=False
    for k in LG:on(k);a=shoot('t',1.);al=a[...,3:];save('tray_'+k,fill(a[...,:3]/np.maximum(al,1e-3),al[...,0]>.97),16,91)
    show(RM);r.film_transparent=False
if 'magnet' in PARTS: # 光は、少し手前の上から
    LG['key']=[area((.6,-3.2,8.4),(0,0,3.9),1.3,520,(1.,.97,.92)),area((0,-8,4.2),(0,0,3.9),4,120,(1.,.97,.92))];bake('magnet',group(magnet),int(os.environ.get('BAKE','1280')),(0,-.35,3.9))
if 'lamp' in PARTS: # 光は、電球から
    d=bpy.data.lights.new('b','POINT');d.energy=9;d.shadow_soft_size=.07;o=bpy.data.objects.new('b',d);bpy.context.collection.objects.link(o);L_=group(lamp);LG['key']=[o];o.location=(0,.5,6.6);bake('lamp',L_,768,(0,.5,6.66))
