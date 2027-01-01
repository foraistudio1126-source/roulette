"""磁浮の写実（float/steel.js）で使う、工場・電磁石・床の絵を Blender Cycles で描き出す。
使い方: OUT=<出力先> FONTS=<フォントの置き場所> python tools/render-float.py [amb key bcnL bcnR] [env] [card] [plate] [rig]
  amb / key / bcnL / bcnR … 明かりの種類ごとの絵（リニア EXR）。画面側で足し合わせるので、別々に暗くしたり回したりできる
  env … 鉄板に映り込む、まわりの景色（正距円筒の EXR）
  card … 結果の全体表示の、台板と鉄板
  plate … 二次元版（float/steel-2.js）で浮かべる鉄板。磁砲の写実の壁と同じ向きから光を当てる
  rig … 二次元版の「塔・輪・鎖」で動かす部品（磁石、受け台、フック、鎖）
  OVER=広さ … 画面より広く描く割合。磁砲の三次元（jihou/steel.js）は、カメラが引くので VAR=arc OVER=1.4 で描き、jihou/steel/ にまとめる
  card は W=1920 で描く（pack-float.py の切り分けが、その大きさのため）
  VAR=void … 電磁石を外した工場（塔・鎖） VAR=arc … 台に立てた電磁石（放電）。amb key bcnL bcnR を描き、名前の頭に付く
  W=幅 SPP=サンプル数 THEME=床の種類（なし=鉄板 rust paint furnace。amb key bcnL bcnR env を描き直す）。そのあと tools/pack-float.py で float/steel/ の WebP にまとめる
座標は画面側（three.js）と同じ大きさで、(x,y,z) がこちらの (x,-z,y)。カメラを変えたら float/steel.js の CAM も直す
"""
import os
# 材質と形の部品は render-steel.py と共通（床の材質 THEME より前の、部品の所だけを読む）
_src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'render-steel.py')).read();_a,_b=_src.split('# ================= シーン')
exec(_a+'def rusty'+_b.split('def rusty',1)[1].split("THEME=os.environ")[0])
s=reset();rng=random.Random(7);PARTS=sys.argv[1:] or ['amb','key','bcnL','bcnR','env','card','plate']
W=int(os.environ.get('W','2560'));SPP=int(os.environ.get('SPP','160'));os.makedirs(OUT,exist_ok=True)
EYE,AIM,FOV,OVER=(0,-14.2,5.5),(0,0,2.42),33,float(os.environ.get('OVER','1.04')) # OVER: 画面が揺れてもふちが見えないよう、少し広く描く
r=s.render;r.resolution_x=W;r.resolution_y=round(W*9/16);s.view_settings.view_transform='Standard'
r.image_settings.file_format='OPEN_EXR';r.image_settings.color_depth='16';r.image_settings.color_mode='RGB'
cd=bpy.data.cameras.new('c');CAM=bpy.data.objects.new('c',cd);bpy.context.collection.objects.link(CAM);s.camera=CAM
CAM.location=EYE;CAM.rotation_euler=(Vector(AIM)-Vector(EYE)).to_track_quat('-Z','Y').to_euler()
cd.sensor_fit='VERTICAL';cd.angle=2*math.atan(math.tan(math.radians(FOV/2))*OVER)
cd.dof.use_dof=True;cd.dof.focus_distance=13.4;cd.dof.aperture_fstop=.085*2;cd.dof.aperture_blades=8 # 1単位=約25cm。奥だけがぼける

# ---------- 材質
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
THEME=os.environ.get('THEME','');SUF='_'+THEME if THEME else '' # 床の種類。rust=赤錆 paint=緑の塗装 furnace=溶鉱炉
floorM=[{'rust':rustplate,'paint':paintplate}.get(THEME,steelplate)('fl%d'%i,i,*([(.075,.068,.066)] if THEME=='furnace' else [])) for i in range(5)]
steel=rusty('steel',(.40,.40,.41),.10,.30).m;dark=rusty('dark',(.045,.048,.052),.22,.42,brushed=False).m
bolt=rusty('bolt',(.36,.35,.34),.22,.32,3,False).m;gird=rusty('gird',(.09,.10,.11),.30,.55,.6,False).m
blk=simple('blk',col=(.02,.02,.021),rough=.45);rub=M('rub');rub.set(col=rub.mix(rub.noise(3,6,.7),(.010,.010,.011),(.035,.033,.031)),rough=.5);rub=rub.m
def hexbolt(x,y,z,r=.085,m=None):
    cyl('w',r*1.5,.022,(x,y,z),m or bolt,.007,40);cyl('h',r,.08,(x,y,z+.022),m or bolt,.016,6,3,rng.uniform(0,1))
def glow(name,colr,e):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;n.remove(n['Principled BSDF']);x=n.new('ShaderNodeEmission');x.inputs[0].default_value=(*colr,1);x.inputs[1].default_value=e
    m.node_tree.links.new(x.outputs[0],n['Material Output'].inputs[0]);return m,x
def tri(name,w,h,d,loc,mat,bv=.03,rot=(0,0,0)): # 中心で置く箱
    o=box(name,w,h,d,loc,mat,bv,2);o.data.transform(__import__('mathutils').Matrix.Translation((0,0,-d/2)));o.rotation_euler=rot;return o

# ---------- 床：大きさの違う鋼板を敷き詰め、皿ボルトで留める
y=-13.2;k=0
while y<13:
    h=rng.choice((3.6,4.4,5.0));x=-19+rng.uniform(0,3)
    while x<19:
        w=rng.choice((5.2,6.6,7.8));a=rng.uniform(-.0016,.0016)
        o=box('fl',w-.028,h-.028,.3,(x+w/2,y+h/2,-.3+rng.uniform(-.008,.006)),floorM[k%5],.016,2);o.rotation_euler=(a,-a,a*2);k+=1
        if abs(x+w/2)<13 and y<9:
            for px in(.24,w/2,w-.24):
                for py in(.24,h-.24):
                    cyl('cs',.115,.012,(x+px,y+py,-.004),bolt,.006,32);tri('sl',.17,.026,.012,(x+px,y+py,.004),blk,0,(0,0,rng.uniform(0,3)))
        x+=w
    y+=h
box('under',60,34,.1,(0,0,-.42),blk,0)
# 奥の床はコンクリート
con=M('con');con.set(col=con.mix(con.ramp(con.noise(.35,9,.7),.3,.7),(.07,.068,.065),(.20,.195,.185)),rough=con.math('ADD',con.math('MULTIPLY',con.noise(1.2,8,.7),.4),.22));con.bump(con.noise(4,8,.7),.1,.02)
box('con',60,60,.3,(0,43,-.31),con.m,0)
# 安全の線（すり切れた黄色）
yl=M('yl');t_=yl.ramp(yl.noise(3.2,9,.78),.47,.54);yl.set(col=yl.mix(yl.noise(1.2,8,.7),(.10,.062,.016),(.50,.30,.03)),rough=.55);al=yl.b.inputs['Alpha'];yl.lk(yl.math('SUBTRACT',1.,t_),al)
def ring(R0,R1,n=200,z=.0135):
    v=[];f=[]
    for i in range(n):
        a=2*math.pi*i/n
        for R in(R0,R1):v.append((R*math.cos(a),R*math.sin(a),z))
    for i in range(n):j=(i+1)%n;f.append((2*i,2*i+1,2*j+1,2*j))
    return mesh('ring',v,f,yl.m,smooth=False)
ring(3.62,3.78)

# ---------- 電磁石（磁砲の写実と同じ物を、立体にしたもの）
def at(z):return(0,0,z)
_pre=set(s.objects)
H=1.26
lathe('foot',[(0,0),(2.92,0),(2.96,.03),(2.96,.15),(2.92,.19),(2.62,.20),(2.58,.24),(2.58,.30),(0,.30)],at(0),dark)
def enamel(name,colr,wear=.5,sc=1.,rough=.34,er=.05,low=.55,ew=.42):
    """使い込んだ機械の塗装。角と打ち傷で下地の鉄と赤さびが出て、下のほうほど汚れる"""
    m=M(name);n1,n2=m.noise(1.1*sc,9,.72),m.noise(8*sc,8,.78);e=m.edge(er,7)
    ch=m.ramp(m.math('ADD',m.math('ADD',m.math('MULTIPLY',e,ew),m.math('MULTIPLY',n1,.55)),m.math('MULTIPLY',n2,.38)),.69-wear*.16,.71-wear*.16)
    halo=m.ramp(m.math('ADD',m.math('ADD',m.math('MULTIPLY',e,ew),m.math('MULTIPLY',n1,.55)),m.math('MULTIPLY',n2,.38)),.60-wear*.16,.70-wear*.16)
    c=m.mix(m.ramp(n1,.3,.7),tuple(x*.62 for x in colr),tuple(min(1,x*1.25) for x in colr))
    c=m.mix(m.math('MULTIPLY',halo,.5),c,(.10,.045,.022));run=m.ramp(m.noise(2.4*sc,6,.7,(3.4,3.4,.28)),.5,.72);c=m.mix(m.math('MULTIPLY',run,.42),c,(.05,.028,.016))
    z=m.new('SeparateXYZ');m.lk(m.tc.outputs['Object'],z.inputs[0]);c=m.mix(m.math('MULTIPLY',m.ramp(z.outputs[2],.75,.05),low),c,(.035,.03,.026))
    c=m.mix(ch,c,m.mix(m.ramp(m.noise(6*sc,6,.7),.42,.6),(.36,.35,.34),(.15,.052,.02)))
    m.set(col=c,metal=m.math('MULTIPLY',ch,.6),rough=m.math('ADD',m.math('ADD',m.math('MULTIPLY',n2,.3),rough-.14),m.math('MULTIPLY',ch,.2)),coat=.1,coatr=.3)
    m.bump(ch,.6,.014,True);m.bump(n2,.08,.02);return m.m
def sheet(name,colr,hx,hy,k=1.,bx=None,wear=0.):
    """塗った鉄板。ふち・角・打ち傷の塗装がはげ、鉄の地と赤さびが出る。hx,hy: 半分の幅と高さ k: 模様の大きさ（1＝幅2.88の板） bx: ボルトの位置"""
    m=M(name);mt=lambda o,a,b=0.:m.math(o,a,b,False);X=lambda a,b:mt('MULTIPLY',a,b);A=lambda a,b:mt('ADD',a,b);ex=lambda d,w:mt('POWER',math.e,X(d,-1/w/k))
    z=m.new('SeparateXYZ');m.lk(m.tc.outputs['Object'],z.inputs[0]);x,y=(mt('ABSOLUTE',z.outputs[i],0) for i in(0,1));dx,dy=mt('SUBTRACT',hx,x),mt('SUBTRACT',hy,y)
    n=lambda sc,d=8,r=.72,st=(1,1,1),o=0:X(mt('SUBTRACT',m.noise(sc/k,d,r,st,off=(OFF[0]+o,OFF[1],OFF[2])),.5),1.75)
    big,mid,fine=n(.9),n(4.2,8,.72,o=3),n(24,6,.75,o=5);ed=mt('MINIMUM',dx,dy);co=ex(mt('SQRT',A(X(dx,dx),X(dy,dy)),0),.11)
    w=A(A(A(X(ex(ed,.026),.52),X(co,.32)),X(mid,.60)),A(X(fine,.38),A(X(big,.30),wear)))
    ch=m.ramp(w,.35,.375);halo=m.ramp(w,.14,.375);sc_=m.ramp(m.noise(1.6/k,3,.5,(1,30,1),.3,off=(OFF[0]+7,OFF[1],1)),.69,.71);ch=mt('MAXIMUM',ch,X(X(sc_,m.ramp(mid,-.0,.25)),.8))
    c=m.mix(m.ramp(big,-.35,.35),tuple(v*.80 for v in colr),tuple(min(1,v*1.10) for v in colr));dk=lambda f,c,t:m.mix(f,c,t)
    c=dk(X(m.ramp(A(X(mid,.6),X(fine,.5)),.10,.42),.50),c,tuple(v*.34 for v in colr))           # しみついたよごれ
    c=dk(X(ex(ed,.10),.40),c,(.05,.04,.03));c=dk(X(m.ramp(n(3.2,6,.65,(3.2,.22,1),9),.10,.42),.30),c,(.07,.048,.03)) # ふちの黒ずみ、水だれ
    c=dk(X(halo,.62),c,(.17,.066,.026))
    if bx: # ボルトからのさびだれ
        b=mt('ABSOLUTE',mt('SUBTRACT',x,bx),0);dn=mt('MAXIMUM',X(z.outputs[1],-1),0);c=dk(X(X(ex(X(b,b),.0014*k),ex(dn,.30)),X(m.ramp(X(z.outputs[1],-1),.02*k,.10*k),m.ramp(n(9,6,.7,(3,.3,1),4),-.3,.3))),c,(.15,.055,.020))
    ru=m.ramp(n(7,7,.72,o=11),-.10,.14);c=m.mix(ch,c,m.mix(ru,(.34,.335,.32),(.13,.046,.019)))
    m.set(col=c,metal=X(ch,mt('SUBTRACT',.85,X(ru,.85))),rough=A(A(X(fine,.12),.44),A(X(ch,X(ru,.25)),X(halo,.12))))
    m.bump(ch,.8,.016*k,True);m.bump(mid,.10,.03*k);m.bump(fine,.10,.006*k);return m.m
yel=enamel('body',(.052,.066,.078),.5);finm=enamel('fin',(.052,.066,.078),.42,er=.02)
lathe('body',[(2.40,.28),(2.40,H-.20),(2.44,H-.17)],at(0),yel)
for i in range(28): # 放熱のひれ
    a=math.radians(360/28*(i+.5));tri('fin',.24,.07,H-.52,(2.50*math.cos(a),2.50*math.sin(a),.29+(H-.52)/2),finm,.018,(0,0,a))
lathe('shell',[(2.02,.3),(2.02,H-.035),(2.055,H),(2.48,H),(2.525,H-.04),(2.525,H-.17),(2.49,H-.205),(2.36,H-.205)],at(0),steel)
cu=M('cu');cu.set(col=cu.mix(cu.noise(2.2,7,.7),(.50,.145,.05),(.80,.33,.15)),metal=1.,rough=cu.math('ADD',cu.math('MULTIPLY',cu.noise(9,5),.2),.14));cu=cu.m
for k in range(7):torus('cu',1.735+k*.042,.0225,at(H-.10-abs(k-3)*.004),cu,220,10)
lathe('cufill',[(1.6,H-.15),(2.03,H-.15)],at(0),dark);lathe('groove',[(0,H-.3),(1.72,H-.3)],at(0),dark)
for k in range(16):
    a=math.radians(11.25+22.5*k);hexbolt(2.27*math.cos(a),2.27*math.sin(a),H,.082)
for sx in(-1,1): # つり金具
    a=math.radians(90-sx*127);p=(2.78*math.cos(a),2.78*math.sin(a));
    o=torus('lug',.20,.062,(p[0],p[1],.55),steel,64,12);o.rotation_euler=(math.pi/2,0,a+math.pi/2)
    tri('lugb',.30,.34,.12,(p[0]*.95,p[1]*.95,.36),dark,.02,(0,0,a))
# 銘板
np_=M('np');k_=np_.img(tex('np',300,96,[('ELECTROMAGNET',FONTS+'BIZUDGothic-Bold.ttf',26,150,28),('DC 220V   48A   MAX 3000kg',FONTS+'BIZUDGothic-Bold.ttf',15,150,64)],6));np_.set(col=np_.mix(k_,(.62,.60,.55),(.02,.02,.02)),metal=.7,rough=.34)
# 端子箱とケーブル
a=math.radians(38);bx,by=2.86*math.cos(a),2.86*math.sin(a);tri('term',.62,.80,.66,(bx,by,.52),dark,.05,(0,0,a));tri('lid',.05,.66,.52,(bx+.33*math.cos(a),by+.33*math.sin(a),.52),steel,.02,(0,0,a))
def cable(pts,r,mat):
    c=bpy.data.curves.new('cb','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=8;c.resolution_u=24;sp=c.splines.new('NURBS');sp.points.add(len(pts)-1)
    for p,q in zip(sp.points,pts):p.co=(*q,1)
    sp.use_endpoint_u=True;sp.order_u=4;o=bpy.data.objects.new('cb',c);c.materials.append(mat);bpy.context.collection.objects.link(o)
for q in(-.12,.12):
    cable([(bx+.2,by+.1+q,.5),(bx+.75,by+.55+q,.5),(bx+1.2,by+.8+q,.10),(bx+2.3,by+.3+q*2.2,.10),(bx+3.6,by+1.6+q*1.6,.10),(bx+4.3,by+3.6+q*2,.10),(bx+5.4,by+4.6+q,.10),(bx+5.7,by+5.2+q,.3),(bx+5.7,by+5.3+q,1.4)],.098,rub)

VAR=os.environ.get('VAR','') # 電磁石の置き方。なし=床に寝かせる（落ちる・輪） void=外す（塔・鎖） arc=台に立てて正面を向ける（放電）
if VAR:
    mag=[o for o in s.objects if o not in _pre];cut=[o for o in mag if VAR=='void' or o.name.startswith(('cb','term','lid'))]
    for o in cut:mag.remove(o);bpy.data.objects.remove(o,do_unlink=True)
if VAR=='arc': # 大きさ .75、中心の高さ AZ、面は手前。両側の腕と、床の台で支える
    K,AZ,AY=.75,3.15,.30;e=bpy.data.objects.new('stand',None);bpy.context.collection.objects.link(e)
    for o in mag:o.parent=e
    e.scale=(K,)*3;e.rotation_euler=(math.pi/2,0,0);e.location=(0,AY,AZ)
    st=enamel('stand',(.34,.175,.012),.85,.8,.42,.05,.4)
    for q in(-1,1):
        tri('leg',.34,.62,AZ-.06,(q*2.52,AY-.25,AZ/2+.03),st,.05);tri('gus',.14,1.5,1.1,(q*2.52,AY-.25,.62),st,.03)
        tri('sole',.62,2.7,.14,(q*2.52,AY-.25,.07),dark,.03)
        for yy in(-1.15,1.15):hexbolt(q*2.52,AY-.25+yy,.14,.10)
        for x,rr_,ww,mm in((2.52,.42,.46,dark),(2.52,.20,.60,bolt)):o=cyl('piv',rr_,ww,(q*x-ww/2,AY-.25,AZ),mm,.03,48 if rr_>.3 else 6);o.rotation_euler=(0,math.pi/2,0)
        o=cyl('pin',.17,.9,(q*2.0-.45,AY-.25,AZ),steel,.01,40);o.rotation_euler=(0,math.pi/2,0)
    tri('beam',4.8,.40,.36,(0,AY+.35,.36),st,.04);tri('box',.62,.42,.80,(1.55,AY+.36,.92),dark,.04)
    for q in(-.1,.1):cable([(1.35+q,AY+.36,1.2),(1.35+q,AY+.36,1.75),(1.0+q,AY+.30,2.0),(.9+q,AY+.12,2.1)],.055,rub);cable([(1.75,AY+.4+q,.6),(2.0,AY+.9+q,.3),(3.0,AY+1.3+q,.10),(4.6,AY+1.0+q*1.8,.10),(5.6,AY+2.6+q*2,.10),(7.4,AY+4.4+q*2,.10)],.085,rub)
# ---------- 回転灯の柱（左右）
ybk=painted('ybk',(.42,.235,.014),tex('ybk',100,100,[],5,fn=lambda d,sc,im:im.paste(Image.fromarray((255*((((np.mgrid[0:im.height,0:im.width][0]*1.0+np.mgrid[0:im.height,0:im.width][1]*.0)/sc)%33)<16)).astype('uint8')))),(.015,.015,.015),.5,.4)
dome=M('dome');dome.set(col=(1.,.30,.02),rough=.22,trans=.75,ior=1.35,coat=.6,coatr=.05);dome=dome.m;BCN=[(-6.9,4.4),(6.9,4.4)];BZ=2.62
for X,Y in BCN:
    cyl('pb',.46,.10,(X,Y,0),dark,.03,48);cyl('post',.155,BZ-.35,(X,Y,.08),ybk,.01,48)
    cyl('cap',.40,.14,(X,Y,BZ-.30),dark,.03,64);cyl('cap2',.33,.12,(X,Y,BZ-.17),steel,.02,64)
    lathe('dome',[(0,.70),(.10,.69),(.20,.645),(.27,.56),(.30,.44),(.31,.0)],(X,Y,BZ-.06),dome)
    for b in range(4):hexbolt(X+.33*math.cos(b*math.pi/2+.7),Y+.33*math.sin(b*math.pi/2+.7),.10,.05)

# ---------- 奥の工場（ぼけるので、形は大づかみ）
def hbeam(x,y,h,m,w=.8,d=.9):
    for q in(-1,1):tri('hb',w,.08,h,(x,y+q*d/2,h/2),m,.01)
    tri('hw',.06,d,h,(x,y,h/2),m,.01)
    box('hf',w*1.6,d*1.6,.08,(x,y,0),m,.01,2)
for Y in(9.5,17,24.5,32):
    for X in(-10.6,10.6):
        hbeam(X,Y,15,gird)
        if Y<30:tri('br',.10,.10,10.6,(X,Y+3.75,5.2),gird,.01,(math.radians(45),0,0))
    tri('tr',21,.3,.5,(0,Y,12.5),gird,.02);tri('tr',21,.3,.3,(0,Y,10.6),gird,.02)
wall=M('wall');wv=wall.new('TexWave');wv.inputs['Scale'].default_value=1.6;wall.lk(wall.tc.outputs['Object'],wv.inputs['Vector'])
wall.set(col=wall.mix(wall.ramp(wall.noise(.5,8,.7),.35,.7),(.05,.062,.066),(.12,.135,.13)),rough=.6,metal=.3);wall.bump(wv.outputs[0],.8,.12)
tri('back',60,.3,18,(0,39,9),wall.m,0)
for q in(-1,1):tri('side',.3,60,18,(q*17,12,9),wall.m,0)
tri('front',60,.3,18,(0,-24,9),wall.m,0);tri('roof',60,70,.3,(0,8,16.5),blk,0)
crane=painted('crane',(.30,.15,.012),None,chip=.4,rough=.45,sc=.5)
tri('girder',21,1.0,1.1,(0,21,8.55),crane,.03);tri('trolley',2.6,1.8,.9,(3.4,21,9.5),dark,.05)
for q in(-.18,.18):cyl('rope',.035,3.4,(3.4+q,21,5.3),steel,0,12)
tri('hookb',.8,.5,1.0,(3.4,21,5.0),crane,.08);o=torus('hook',.42,.11,(3.4,21,4.15),steel,48,10);o.rotation_euler=(math.pi/2,0,0)
for j,(X,Y,n) in enumerate(((-7.4,12.5,7),(-6.6,19,11),(7.6,15,8))): # 積んだ鋼板
    for i in range(n):box('stk',4.2+rng.uniform(-.2,.2),2.6,.17,(X+rng.uniform(-.1,.1),Y,.35+i*.21),floorM[i%5],.01,1)
    for q in(-1.4,1.4):box('stb',.3,2.6,.35,(X+q,Y,0),gird,.02,1)
coilm=rusty('coilm',(.060,.064,.070),.22,.42,.5,False).m
for X,Y,Z in((-1.7,26,1.5),(1.4,26.4,1.5),(4.5,26,1.5),(-.15,26.2,4.1),(2.95,26.2,4.1)): # 鋼のコイル
    prof=[(.55,-1.1)]+[(R,-1.1) for R in(1.48,)]+[(1.5,-1.08),(1.5,1.08),(1.48,1.1),(.55,1.1),(.55,-1.1)]
    o=lathe('coil',prof,(X,Y,Z),coilm,96);o.rotation_euler=(math.pi/2,0,rng.uniform(-.05,.05))
cab=painted('cab',(.13,.17,.16),None,chip=.35,rough=.42,sc=.8) # 制御盤
tri('cab',1.7,1.0,3.5,(8.7,8.6,1.75),cab,.04);tri('cabd',.75,.04,3.1,(8.28,8.09,1.75),cab,.02);tri('cabd',.75,.04,3.1,(9.12,8.09,1.75),cab,.02)
for q,c_ in enumerate(((1,.05,.02),(1,.5,.05),(.1,1,.25))):
    m_,_=glow('pl%d'%q,c_,9);cyl('pilot',.055,.05,(8.02+q*.24,8.06,2.75),m_,.01,24).rotation_euler=(math.pi/2,0,0)
gas=[painted('gas%d'%i,c,None,chip=.3,rough=.35) for i,c in enumerate(((.03,.10,.05),(.09,.10,.11),(.22,.02,.015)))]
for i in range(5):lathe('gas',[(0,2.75),(.10,2.74),(.12,2.5),(.24,2.35),(.31,2.15),(.32,0)],(-9.5+i*.7,8.3+rng.uniform(-.1,.1),0),gas[i%3],48)
for z in(1.1,2.2):tri('rail',8,.07,.07,(0,29,z),crane,.02)

# ---------- 照明：種類ごとに分けて描く
LG={k:[] for k in('amb','key','bcnL','bcnR')};EM=[]
def lamp(g,o):LG[g].append(o);return o
def shine(g,name,colr,e,w,h,d,loc,rot=(0,0,0)): # 光って見える面（窓、灯具）
    m,x=glow(name,colr,e);o=tri('em',w,h,d,loc,m,0,rot);EM.append((g,x,e));return o
# 夕方の窓の光（左の高窓と、奥の明かり取り）
for i in range(5):shine('amb','win%d'%i,(.42,.62,1.),1.5,.05,4.6,3.0,(-16.7,-8+i*8,10.2))
for i in range(4):
    for j in range(2):shine('amb','bw%d%d'%(i,j),(.40,.60,1.),.55,2.7,.05,1.15,(-9+i*3.0+(8.6 if i>1 else 0),38.7,6.4+j*1.3))
lamp('amb',area((-15,-5,11.5),(0,1,1.5),7,1900,(.55,.72,1.),4))
lamp('amb',area((3,-19,11),(0,0,2.6),9,1500,(1.,.90,.80),4))      # カメラの後ろの明かり：文字の面を照らす
shine('amb','soft',(1.,.90,.80),3.0,8,.05,2.6,(3,-23,10.5))
lamp('amb',area((9,14,9),(2,2,.5),3,900,(.62,.76,1.)))              # 奥からの縁取りの光
# 天井の水銀灯（奥）と、炉のだいだい色
for X,Y in((-5.2,14),(5.2,14),(-5.2,22),(5.2,22),(-5.2,30),(5.2,30)):
    shine('amb','hb',(1.,.72,.42),26,.8,.8,.05,(X,Y,9.9));lamp('amb',spot((X,Y,9.7),(X,Y,0),1500,(1.,.70,.40),110,.8,.4))
brick=rusty('brick',(.10,.06,.045),.4,.7,.6,False).m;FX=-6.2
def arch(name,w,h,y,mat,d=.05):
    p=[(-w/2,0),(w/2,0)]+[(w/2*math.cos(a),h-w/2+w/2*math.sin(a)) for a in np.linspace(0,math.pi,24)];n=len(p)
    return mesh(name,[(FX+x,y,z+.9) for x,z in p]+[(FX+x,y+d,z+.9) for x,z in p],[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)],mat,smooth=False)
tri('kiln',6.5,3,6.4,(FX,35.6,3.2),brick,.1)
for w,h,e,c_,yy in((3.0,3.3,5,(1.,.20,.02),34.06),(2.4,2.9,12,(1.,.27,.035),34.0),(1.6,1.6,24,(1.,.45,.10),33.94)):
    m_,x_=glow('furn%d'%e,c_,e);arch('fire',w,h,yy,m_);EM.append(('amb',x_,e))
lamp('amb',area((-6.2,33.6,2.8),(-3,18,0),2.6,3600,(1.,.27,.04)))
if THEME=='furnace': # 溶鉱炉のそば：窓の青い光を落とし、炉の火で左右から照らす
    for g,x,e in EM:
        if g=='amb' and x.inputs[0].default_value[2]>x.inputs[0].default_value[0]:x.inputs[0].default_value=(1.,.30,.07,1)
    for o in LG['amb']:
        if o.data.color[2]>.9:o.data.energy*=.30
    lamp('amb',area((-13,5,2.6),(0,0,.4),4,3600,(1.,.26,.035),1.6));lamp('amb',area((13.5,2,2.4),(1,0,.4),4,2300,(1.,.22,.03),1.4));lamp('amb',area((2,13,7),(0,0,1),5,1500,(1.,.34,.06)))
# 工場のもや（奥だけ）。明かりのまわりがにじみ、奥ほど白っぽくなる
hz=bpy.data.materials.new('haze');hz.use_nodes=True;n_=hz.node_tree.nodes;n_.remove(n_['Principled BSDF']);v_=n_.new('ShaderNodeVolumeScatter');v_.inputs['Color'].default_value=(.86,.90,1,1);v_.inputs['Density'].default_value=.012;v_.inputs['Anisotropy'].default_value=.45
hz.node_tree.links.new(v_.outputs[0],n_['Material Output'].inputs['Volume']);box('haze',33.5,30,15.8,(0,23.5,.01),hz,0);s.cycles.volume_bounces=0
# 真上の投光器
KEY=(-3.4,-4.2,12.4);lamp('key',area(KEY,(0,-.2,.6),1.5,3400,(1.,.86,.66),spread=70))
# 回転灯：全方向に光らせておき、向きは画面側で付ける
for g_,(X,Y) in zip(('bcnL','bcnR'),BCN):
    d=bpy.data.lights.new('bl','POINT');d.energy=900;d.color=(1.,.34,.03);d.shadow_soft_size=.12;o=bpy.data.objects.new('bl',d);o.location=(X,Y,BZ+.22);bpy.context.collection.objects.link(o);lamp(g_,o)
for o in s.objects:
    if o.name.startswith('dome'):o.visible_shadow=False
wd=bpy.data.worlds.new('w');wd.color=(.0,.0,.0);s.world=wd
def light(n):
    for k,v in LG.items():
        for o in v:o.hide_render=k!=n
    for g,x,e in EM:x.inputs[1].default_value=e if g==n else 0
    for m in bpy.data.materials:
        if m.name.startswith('pl') and m.name[2:].isdigit():m.node_tree.nodes['Emission'].inputs[1].default_value=9 if n=='amb' else 0
s.cycles.samples=SPP;s.cycles.adaptive_threshold=.02;s.cycles.max_bounces=6;s.cycles.sample_clamp_indirect=6
def shoot(n):r.filepath=OUT+(VAR+'_' if VAR else '')+n+SUF+'.exr';bpy.ops.render.render(write_still=True);print('DONE',n,flush=True)
for n in LG:
    if n in PARTS:
        if n[:3]=='bcn':r.resolution_x,r.resolution_y=W//2,round(W*9/32) # 光が柔らかいので、半分の大きさで足りる
        light(n);shoot(n);r.resolution_x,r.resolution_y=W,round(W*9/16)
if 'env' in PARTS: # 鉄板が浮く高さから見た景色。投光器は画面側で別に当てるので、照り返しだけを入れる
    c2=bpy.data.cameras.new('p');c2.type='PANO';c2.panorama_type='EQUIRECTANGULAR';o=bpy.data.objects.new('p',c2);o.location=(0,0,3.05);o.rotation_euler=(math.pi/2,0,0);bpy.context.collection.objects.link(o);s.camera=o
    r.resolution_x,r.resolution_y=1024,512
    for o in LG['amb']:o.visible_camera=True # 面の明かりも、景色として写す
    for n in('amb','key'):light(n);shoot('env_'+n)
if 'card' in PARTS: # 結果の全体表示：黒い台板と、見出し・お題の鉄板。真正面から、画面と同じ割りつけで描く（1cqw = .2）
    for o in list(s.objects):
        if o.type!='CAMERA':o.hide_render=True
    c2=bpy.data.cameras.new('o');c2.type='ORTHO';c2.ortho_scale=20;o=bpy.data.objects.new('o',c2);o.location=(0,0,30);bpy.context.collection.objects.link(o);s.camera=o;r.resolution_x,r.resolution_y=W,W*9//16
    area((-7,13,9),(0,-.5,0),5,2300,(1.,.95,.88),2.5);area((5,3,20),(0,0,0),12,1500,(.90,.95,1.))
    for q in(-1,1):area((q*12,6.5,1.7),(q*4,2,.3),1.6,260,(1.,.40,.06))
    OFF=(3.1,8.2,0);bk=enamel('bk',(.030,.033,.037),.42,.7,.40,.05,.1);bk2=box('back2',19.5,9.66,.3,(0,.545,-.3),bk,.05,3,.10);OFF=(0,0,0)
    for x in(-9.62,9.62):
        for y in(5.2,-4.1):hexbolt(x*.985,y,0,.05)
    shoot('card_back')
    for n,c_,w_ in(('idle',(.60,.595,.56),.30),('atari',(.80,.42,.016),.32),('hazure',(.080,.085,.092),.34)):
        before=set(s.objects);OFF=(len(n)*2.3,len(n)*1.1,0);mm=sheet('cd'+n,c_,9.48,3.938,3.4,9.12);mh=sheet('hd'+n,c_,7.46,.542,2.2,7.22);OFF=(0,0,0)
        box('card',18.96,7.876,.24,(0,.021,.02),mm,.03,4,.09);box('head',14.92,1.084,.16,(0,4.667,.02),mh,.024,4,.06)
        for x in(-9.12,9.12):
            for y in(3.58,-3.54):hexbolt(x,y,.26,.12)
        for x in(-7.22,7.22):hexbolt(x,4.667,.18,.085)
        shoot('card_'+n)
        for o in set(s.objects)-before:o.hide_render=True
if 'plate' in PARTS: # 二次元の鉄板：1単位=100px、320×180 の範囲を4倍の細かさで
    for o in list(s.objects):
        if o.type!='CAMERA':o.hide_render=True
    c2=bpy.data.cameras.new('o');c2.type='ORTHO';c2.ortho_scale=3.2;o=bpy.data.objects.new('o',c2);o.location=(0,0,20);bpy.context.collection.objects.link(o);s.camera=o
    r.resolution_x,r.resolution_y=W//2,W*9//32;r.film_transparent=True;r.image_settings.color_mode='RGBA'
    area((-8.5,6.5,6.2),(0,0,0),1.4,1150,(1.,.84,.64));area((9,-3,8),(0,-1,0),5,300,(.60,.75,1.));area((-1,-4,12),(0,0,0),6,260,(1.,.96,.9))
    for n,c_,w_ in(('idle',(.58,.575,.54),.33),('atari',(.80,.42,.016),.35),('hazure',(.085,.09,.097),.36)):
        for v in map(int,os.environ.get('V','01')):
            before=set(s.objects);OFF=(v*7.3+.4+len(n),v*3.1,0);mm=sheet('p%s%d'%(n,v),c_,1.44,.69,1.,1.27);OFF=(0,0,0);box('plate',2.88,1.38,.13,(0,0,0),mm,.022,4,.05)
            for sx in(-1,1):hexbolt(1.27*sx,0,.13,.047)
            shoot('p2_%s%d'%(n,v))
            for o in set(s.objects)-before:o.hide_render=True
if 'rig' in PARTS: # 二次元の「塔・輪・鎖」で動かす部品。1単位=100px。少しだけ遠近を付け、裏返りを15°ごとに描く
    for o in list(s.objects):
        if o.type!='CAMERA':o.hide_render=True
    c2=bpy.data.cameras.new('o');c2.sensor_fit='HORIZONTAL';o=bpy.data.objects.new('o',c2);o.location=(0,0,20);bpy.context.collection.objects.link(o);s.camera=o
    r.film_transparent=True;r.image_settings.color_mode='RGBA';RIG=os.environ.get('RIG','').split(',') if os.environ.get('RIG') else None
    area((-8.5,6.5,6.2),(0,0,0),1.6,1150,(1.,.84,.64));area((9,-3,8),(0,-1,0),5,340,(.60,.75,1.));area((-1,-4,12),(0,0,0),6,240,(1.,.96,.9));area((-11,0,1.5),(0,0,.5),4,240,(1.,.9,.8),9);area((11,0,1.5),(0,0,.5),4,200,(.6,.75,1.),9)
    wd.use_nodes=True;wd.node_tree.nodes['Background'].inputs[0].default_value=(.030,.034,.042,1)
    red=lambda k:enamel('rd%d'%k,(.32,.013,.011),1.15,1.,.40,.05,0,.34);blu=lambda k:enamel('bl%d'%k,(.009,.042,.19),1.15,1.,.40,.05,0,.34)
    ink=enamel('ink',(.74,.70,.62),.30,1.6,.45,.02,0,.15);bodyM=enamel('yk',(.050,.064,.076),.5,1.,.36,.05,0);yelM=enamel('yl2',(.40,.21,.015),.55,1.,.40,.04,0);hzM=painted('hz',(.44,.24,.014),tex('hz',150,24,[],6,fn=lambda d,sc,im:im.paste(Image.fromarray((255*((((np.mgrid[0:im.height,0:im.width][0]+np.mgrid[0:im.height,0:im.width][1])/sc)%24)<12)).astype('uint8')))),(.015,.015,.015),.6,.42);DEL=bpy.data.fonts.load(FONTS+'DelaGothicOne-Regular.ttf')
    def shoot2(n,w,h,px): # w,h: 写す範囲（中心が原点）
        if RIG and not any(n.startswith(q) for q in RIG):return
        c2.angle=2*math.atan(w/2/19.3);r.resolution_x,r.resolution_y=round(w*px),round(h*px);shoot(n)
    def letter(t,size,loc,back=''): # back: 裏の面。裏返ったときに正しく読める向きに付ける
        d=bpy.data.curves.new('t','FONT');d.body=t;d.font=DEL;d.size=size;d.align_x='CENTER';d.align_y='CENTER';d.extrude=.012;d.bevel_depth=.004;d.materials.append(ink);q=bpy.data.objects.new('t',d);bpy.context.collection.objects.link(q)
        M4=__import__('mathutils').Matrix;q.matrix_world=(M4.Rotation(math.pi,4,back) if back else M4())@M4.Translation(loc);return q
    def turn(objs,n,ax,w,h,px,px2): # 回る物：0° と 180° は細かく、途中は粗く
        e=bpy.data.objects.new('ax',None);bpy.context.collection.objects.link(e)
        for q in objs:q.parent=e
        for k in range(24):e.rotation_euler['XYZ'.index(ax)]=math.radians(15*k);bpy.context.view_layer.update();shoot2('%s_%02d'%(n,k),w,h,px if k%12==0 else px2)
        for q in objs:q.hide_render=True
    def new(f):b=set(s.objects);f();return [q for q in s.objects if q not in b]
    # 塔の磁石：赤と青の胴、上下は札がくっつく鉄の面、まん中に鉄の帯
    def block():
        D_=.72
        tri('bN',2.92,.90,D_*2,(0,.53,0),red(1),.05);tri('bS',2.92,.90,D_*2,(0,-.53,0),blu(1),.05);tri('band',3.0,.16,D_*2+.08,(0,0,0),steel,.03)
        for q in(-1,1):
            tri('pole',3.0,.14,D_*2+.08,(0,q*1.03,0),steel,.035);o=cyl('axle',.30,.30,(q*1.48,0,0),steel,.03,48);o.rotation_euler=(0,q*math.pi/2,0)
            for x in(-1.2,-.4,.4,1.2):hexbolt(x,0,D_+.045,.05)
            for y in(.53,-.53):
                hexbolt(q*1.30,y+.30,D_,.045);hexbolt(q*1.30,y-.30,D_,.045)
        letter('N',.88,(0,.53,D_+.004));letter('S',.88,(0,-.53,D_+.004));letter('S',.88,(0,.53,D_+.004),'X');letter('N',.88,(0,-.53,D_+.004),'X')
    turn(new(block),'tw','X',3.5,2.9,150,80)
    # 磁石をはさんで支える受け台と、せり上がる軸
    def yoke():
        for q in(-1,1):
            tri('arm',.30,2.05,.86,(q*1.76,-.72,0),bodyM,.05);cyl('cap',.40,.10,(q*1.76,0,.40),steel,.03,64);cyl('nut',.17,.12,(q*1.76,0,.50),bolt,.02,6)
            for y in(-.62,-1.05):hexbolt(q*1.76,y,.43,.055)
        tri('bar',3.86,.44,.98,(0,-1.66,0),bodyM,.05);tri('plq',1.5,.24,.03,(0,-1.66,.50),hzM,.01)
        for x in(-1.55,-1.05,1.05,1.55):hexbolt(x,-1.66,.49,.055)
        o=cyl('col',.74,.26,(0,-2.12,0),steel,.03,96);o.rotation_euler=(math.pi/2,0,0);o.location=(0,-1.86,0)
    y_=new(yoke);[setattr(q,'location',(q.location[0],q.location[1]+.75,q.location[2])) for q in y_];shoot2('yoke',4.3,3.2,150) # 磁石の中心は、絵の中心より .75 上
    for q in y_:q.hide_render=True
    chr2=M('chr2');chr2.set(col=(.62,.62,.62),metal=1.,rough=chr2.math('ADD',chr2.math('MULTIPLY',chr2.noise(3,5,.7,(1,30,1)),.18),.13));o=cyl('rod',.55,4.2,(0,2.1,0),chr2.m,.01,128);o.rotation_euler=(math.pi/2,0,0);shoot2('rod',1.3,3.2,120);o.hide_render=True
    # 鎖の棒磁石：クレーンのフックに、まん中でつる
    def beam():
        D_=.42
        tri('mN',5.46,.60,D_*2,(-2.78,.02,0),red(2),.045);tri('mS',5.46,.60,D_*2,(2.78,.02,0),blu(2),.045);tri('sole',11.2,.12,D_*2+.06,(0,-.32,0),steel,.03)
        for q in(-1,1):tri('end',.16,.72,D_*2+.08,(q*5.54,0,0),steel,.03)
        tri('clamp',.62,.80,D_*2+.14,(0,0,0),bodyM,.04)
        for x in(-.18,.18):
            for y in(-.24,.24):hexbolt(x,y,D_+.07,.042)
        o=torus('lug',.15,.055,(0,.52,0),steel,64,14)
        for x in(-5.2,-4.0,-1.5,1.5,4.0,5.2):hexbolt(x,.02,D_,.045)
        letter('N',.52,(-2.78,.02,D_+.004));letter('S',.52,(2.78,.02,D_+.004));letter('S',.52,(-2.78,.02,D_+.004),'Y');letter('N',.52,(2.78,.02,D_+.004),'Y')
    turn(new(beam),'bm','Y',11.6,1.5,150,75)
    def hook(): # 滑車とフック。絵の下のふちが、つり輪の中心
        tri('sh',.86,.62,.60,(0,.62,0),yelM,.10);tri('shs',.90,.10,.62,(0,.50,0),blk,.02);tri('shs',.90,.10,.62,(0,.74,0),blk,.02)
        o=cyl('pin',.13,.08,(0,.62,.30),steel,.02,6);o=cyl('stem',.10,.36,(0,.36,0),steel,.02,40);o.rotation_euler=(math.pi/2,0,0)
        for q in(-.24,.24):o=cyl('rp',.034,1.2,(q,2.1,.1),steel,0,16);o.rotation_euler=(math.pi/2,0,0)
        pts=[(0,.10)]+[(.21*math.cos(a),-.16+.21*math.sin(a)) for a in np.linspace(math.pi/2,-math.pi*.80,22)];c=bpy.data.curves.new('hk','CURVE');c.dimensions='3D';c.bevel_depth=.075;c.bevel_resolution=8;sp=c.splines.new('POLY');sp.points.add(len(pts)-1)
        for i,(p,q) in enumerate(zip(sp.points,pts)):p.co=(*q,0,1);p.radius=1.1-.6*max(0,i-10)/12
        c.materials.append(steel);bpy.context.collection.objects.link(bpy.data.objects.new('hk',c))
    h_=new(hook);shoot2('hook',1.3,3.0,150)
    for q in h_:q.hide_render=True
    # 鎖の輪（正面と真横）：縦向き。内のりの長さ .28 ずつ重なる
    def link(rot):
        a_,b_,w_=.10,.14,.042;n=64;v=[];pth=[]
        for i in range(n):
            t=2*math.pi*i/n;pth.append((a_*math.cos(t),a_*math.sin(t)+(b_-.02 if math.sin(t)>=0 else -b_+.02)))
        c=bpy.data.curves.new('lk','CURVE');c.dimensions='3D';c.bevel_depth=w_;c.bevel_resolution=8;sp=c.splines.new('POLY');sp.points.add(n-1)
        for p,q in zip(sp.points,pth):p.co=(*q,0,1)
        sp.use_cyclic_u=True;o=bpy.data.objects.new('lk',c);c.materials.append(rusty('lkm%d'%rot,(.30,.30,.31),.16,.30,2.,False).m);bpy.context.collection.objects.link(o);o.rotation_euler=(0,rot*math.pi/2,0)
    for q in(0,1):
        l_=new(lambda:link(q));shoot2('link%d'%q,.44,.60,300)
        for o in l_:o.hide_render=True
    # 札に付ける、赤と青の磁極
    for n,w,h in(('tx',.16,.66),('ty',1.24,.10)):
        for q,m in enumerate((red(3+(n=='ty')),blu(3+(n=='ty')))):
            o=tri('tab',w,h,.16,(0,0,0),m,.018);shoot2('%s%d'%(n,q),w+.12,h+.12,300);o.hide_render=True
