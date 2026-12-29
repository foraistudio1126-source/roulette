"""ダーツの絵を描く。使い方: python darts.py <作業フォルダ> <bg|light|dart|fly|rail> [draft] [from to]
  bg    キャビネットと盤の台 → bg.png     light 盤の面に当たる光 → light.png（盤の色と文字は darts.html が描く）
  dart  刺さった矢。盤と一緒に回るので、15度ごとの24コマ → dart_00〜23.png     fly 飛んでくる矢 → fly_00〜09.png
  rail  操作盤 → rail.png spin_off.png（wide を付けると、−＋ のないビンゴ用 rail_wide.png）
まとめるのは pack.py"""
from common import *
JOB=ARGS[0];SPAN=[int(a) for a in ARGS if a.isdigit()]
CY=478;Y=(540-CY)/100;R=3.95;HIT=2.94       # 盤の中心と半径、矢の刺さる半径（darts.html と同じ値）
s=reset(110);cam=camera(50,CY)
mah=wood('mah',(.060,.014,.006),(.215,.060,.022));mahv=wood('mahv',(.060,.014,.006),(.215,.060,.022),vertical=True);br=brass()

if JOB=='rail':
    world(.22);yy=P(0,1000)[1];box('rail',5.48,1.0,.16,(0,yy,0),mah,.05,5,.14)
    IV=(.80,.73,.58)
    box('lb',.98,.42,.03,(P(751,0)[0],yy,.155),M('lb').set(col=IV,rough=.42,coat=.12,coatr=.15,spec=.3).m,.01,3,.05)
    def btn(px,w,h,t,colr,ink,size,font=MIN,hh=.15,spc=0,glow=0,plate=True):
        x=P(px,0)[0]
        if plate:box('bz',w/100+.12,h/100+.12,.05,(x,yy,.15),br,.02,4,.12)
        m=M('b');k=m.img(tex('b%d'%px+t.replace(' ',''),w,h,[(t,font,size,w/2,h/2,spc)] if t else [],8));m.set(col=m.mix(k,colr,ink),rough=.22,coat=1.,coatr=.04)
        if glow:m.set(emit=m.mix(k,colr,ink),es=glow)
        return box('bt',w/100,h/100,hh,(x,yy,.15),m.m,.04,5,.09)
    iv=(.74,.66,.50);bk=(.03,.018,.012);WIDE='wide' in ARGS
    if WIDE:btn(888,150,50,'',(.02,.018,.016),bk,38,MIN,.06)
    else:btn(834,46,50,'−',iv,bk,32,MP);btn(942,46,50,'＋',iv,bk,32,MP);btn(888,48,50,'',(.02,.018,.016),bk,38,MIN,.06)
    a=btn(1096,220,60,'SPIN',(.42,.008,.010),(.95,.80,.50),38,PLAY,.18,8)
    area((-4.5,4.8,7.5),(0,-3,0),1.8,950,(1.,.78,.50));area((5,5.5,7),(1,-3,0),1.2,330,(1.,.70,.42));area((0,-9,7),(0,-4.5,0),4,260,(1.,.84,.64))
    shot('rail_wide' if WIDE else 'rail',[676,936,568,128],True);rm(a);btn(1096,220,60,'SPIN',(.10,.012,.012),(.40,.26,.16),38,PLAY,.10,8,0,False);shot('spin_off',[972,960,248,84],True);sys.exit()

world(.10)
# ══ 壁とキャビネット ══
wall=wood('wall',(.006,.016,.011),(.016,.042,.028),.8,.5,True)
for i in range(-9,10):box('w',1.17,14,.2,(i*1.2,0,-1.15),wall,.045,3)
felt=M('felt');n=felt.noise(150,3,.7);felt.set(col=felt.mix(felt.noise(1.3,5,.6),(.008,.060,.034),(.014,.092,.052)),rough=.95,sheen=.3,spec=.15);felt.bump(n,.4,.012)
yb=Y;HH=4.42;FW=.34
box('back',9.3,HH*2,.1,(0,yb,-.62),felt.m,0)
def frame(cx,w,h,z,d,fw):
    for sx in(-1,1):box('fr',fw,h,d,(cx+sx*(w-fw)/2,yb,z),mahv,.05,5)
    for sy in(-1,1):box('fr',w-2*fw+.01,fw,d,(cx,yb+sy*(h-fw)/2,z),mah,.05,5)
frame(0,9.42,HH*2,-.55,.62,FW)
sl=M('slate');d=sl.noise(.55,5,.55,(1,.7,1),.3);d2=sl.noise(3.2,7,.72,(3.2,.35,1),.25)
dust=sl.math('MULTIPLY',sl.ramp(sl.math('ADD',sl.math('MULTIPLY',d,.75),sl.math('MULTIPLY',d2,.25)),.36,.74),.075);sl.set(col=sl.mix(dust,(.016,.019,.018),(.75,.76,.70)),rough=.82,spec=.25);sl.bump(sl.noise(60,4,.6),.08,.01)
for sx in(-1,1):
    cx=sx*7.02;frame(cx,4.5,HH*2,-.60,.42,.40);box('slate',3.75,8.1,.05,(cx,yb,-.5),sl.m,0)
    box('bead',3.78,.05,.10,(cx,yb+4.0,-.45),br,.02,3);box('bead',3.78,.05,.10,(cx,yb-4.0,-.45),br,.02,3)
    for sy in(-1,1):box('bead',.05,8.05,.10,(cx+sy*1.865,yb,-.45),br,.02,3)
    for hy in(-3.1,3.1): # ちょうつがい
        q=tube('hg',[(sx*4.74,yb+hy-.42,-.10),(sx*4.74,yb+hy+.42,-.10)],.075,br)
        for e in(-.45,.45):b=lathe('hk',[(.0001,-.08),(.06,-.06),(.085,0),(.06,.06),(.0001,.08)],(sx*4.74,yb+hy+e,-.10),br,32)
        for ex in(-1,1):
            box('hp',.26,.7,.03,(sx*4.74+ex*.19,yb+hy,-.17 if ex==sx else .065),br,.01,2,.04)
# ══ 矢 ══
def dart(flightcol=(.55,.012,.016)):
    """先が原点、尾が +z。長さ 2.75"""
    st=M('tung');g=st.new('SeparateXYZ');st.lk(st.tc.outputs['Object'],g.inputs[0]);st.set(col=(.50,.49,.47),metal=1.,rough=.24)
    pin=M('pin').set(col=(.75,.75,.76),metal=1.,rough=.12).m;gold=M('gold').set(col=(.90,.60,.20),metal=1.,rough=.18).m
    k=[lathe('dart',[(.0001,-.02),(.018,.06),(.026,.40),(.030,.62)],(0,0,0),pin,40)]
    pr=[(.030,.60),(.062,.64),(.082,.74)];z=.78
    for i in range(20):pr+=[(.094,z),(.094,z+.022),(.080,z+.026),(.080,z+.040)];z+=.043
    pr+=[(.090,z+.02),(.066,z+.10),(.050,z+.12)];k.append(lathe('dart',pr,(0,0,0),st.m,56))
    k.append(lathe('dart',[(.0955,.92),(.1,.93),(.1,.99),(.0955,1.0)],(0,0,0),gold,56));k.append(lathe('dart',[(.0955,1.40),(.1,1.41),(.1,1.47),(.0955,1.48)],(0,0,0),gold,56))
    sh=M('shaft').set(col=(.02,.02,.022),rough=.2,coat=1.,coatr=.05).m;k.append(lathe('dart',[(.050,z+.1),(.058,z+.14),(.042,z+.22),(.040,2.2),(.030,2.65),(.0001,2.67)],(0,0,0),sh,40))
    f=M('flight');gx=f.new('SeparateXYZ');f.lk(f.tc.outputs['Object'],gx.inputs[0]);w=f.math('MULTIPLY',f.math('GREATER_THAN',gx.outputs[2],2.42),f.math('LESS_THAN',gx.outputs[2],2.54))
    f.set(col=f.mix(w,flightcol,(.82,.76,.62)),rough=.28,coat=.6,coatr=.1)
    o=[(.035,1.94),(.20,2.08),(.40,2.34),(.44,2.50),(.42,2.68),(.34,2.74),(.035,2.70)]
    for q in range(4):
        a=math.radians(45+q*90);t=.007;v=[(r*math.cos(a)-e*t*math.sin(a),r*math.sin(a)+e*t*math.cos(a),z_) for e in(-1,1) for r,z_ in o];n=len(o)
        k.append(mesh('dart',v,[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],f.m))
        for p in k[-1].data.polygons:p.use_smooth=False
    e=link(bpy.data.objects.new('dartroot',None))
    for x in k:x.parent=e
    return e
if JOB in('bg','light'):
    for sx in(-1,1): # 扉の下の矢立て
        cx=sx*7.02;box('rk',2.6,.26,.46,(cx,yb-3.30,-.45),mah,.04,5,.06)
        for i in(-1,0,1):
            for p in[(cx+i*.8,yb-3.30,-.10)]:lathe('rr',[(.10,-.03),(.125,-.02),(.125,.02),(.10,.03)],(p[0],p[1]+.145,p[2]),br,40).rotation_euler=(math.pi/2,0,0)
            e=dart((.55,.012,.016) if sx<0 else (.02,.05,.30));e.location=(cx+i*.8,yb-3.30-.62,-.10);e.rotation_euler=(-math.pi/2,rng.uniform(0,1.5),0);e.scale=(.86,)*3
# ══ 盤 ══
C=(0,Y,0);sis=M('sis');n1=sis.noise(70,3,.7);sis.set(col=sis.mix(n1,(.010,.009,.008),(.030,.027,.024)),rough=.9,spec=.2);sis.bump(n1,.5,.02)
steel=M('steel').set(col=(.60,.60,.60),metal=1.,rough=.25).m
lathe('body',[(R-.02,-.46),(R+.03,-.44),(R+.03,-.04),(R+.01,-.005),(R-.03,-.001)],C,sis.m)
for z in(-.36,-.1):lathe('band',[(R+.03,z-.05),(R+.055,z-.045),(R+.055,z+.045),(R+.03,z+.05)],C,steel)
white=M('white').set(col=(.8,.8,.8),rough=1.,spec=0.).m
face=mesh('face',[(R*math.cos(i*math.pi/128),R*math.sin(i*math.pi/128),0) for i in range(256)],[tuple(range(256))],white if JOB=='light' else sis.m,C)
# ══ 照明：上から盤を照らす ══
KEY=dict(loc=(-2.2,8.2,8.5),to=(0,Y,0));L=[area(KEY['loc'],KEY['to'],1.5,1700,(1.,.80,.56)),area((6.5,7,9),(2,0,0),1.4,330,(1.,.72,.46)),area((0,-9,9),(0,-2,0),5,230,(.80,.88,1.)),spot((0,4,17),(0,Y,0),1900,(1.,.88,.68),32,.8,.6)]
for sx in(-1,1):L.append(spot((sx*5.6,8,6),(sx*7,yb+.5,-.5),900,(1.,.82,.58),62,.9,.4))
if JOB=='bg':curve();shot('bg')
if JOB=='light':light('light',[960-416,CY-416,832,832],.5)
if JOB in('dart','fly'):
    hide('dart');face.visible_camera=True;face.is_shadow_catcher=True;e=dart();e.scale=(1.35,)*3
    if JOB=='dart':
        base=cam.data.shift_y
        s.cycles.samples=min(s.cycles.samples,40);s.cycles.adaptive_threshold=.05;s.render.resolution_percentage=50 if DRAFT else 130
        T=[math.radians(-20),math.radians(-5)]
        for i in range(*(SPAN or [0,24])):
            a=-i*math.pi/12;e.rotation_mode='XYZ' # 尾は外側（上）へ傾ける。a だけ時計回りに回した位置
            from mathutils import Matrix
            m=Matrix.Translation(C)@Matrix.Rotation(a,4,'Z')@Matrix.Translation((0,HIT,-.10))@Matrix.Rotation(T[0],4,'X')@Matrix.Rotation(T[1],4,'Y')@Matrix.Rotation(.3,4,'Z')@Matrix.Scale(1.35,4);e.matrix_world=m
            cx,cy=960+3.18*100*math.sin(-a),CY-3.18*100*math.cos(a);up=300 if cy<500 else 0 # 盤の上のほうの矢は画面からはみ出すので、カメラを 300px ずらして描く
            cam.data.shift_y=base+up/1920;shot(f'dart_{i:02d}',[round(cx)-270,round(cy)-270+up,540,540],True)
    else:
        s.render.use_motion_blur=True;s.render.motion_blur_shutter=.5;s.cycles.samples=min(s.cycles.samples,48);s.render.resolution_percentage=50
        N=10;hit=Vector((0,Y+HIT,-.10));ax=Vector((math.sin(math.radians(-5)),math.sin(math.radians(20)),math.cos(math.radians(20)))).normalized()
        for f in range(N+1): # 手前の下から、少し山なりに飛んでくる
            u=1-f/N;d=20.5*u;e.location=hit+Vector((1.6*u,-4.6*u+1.5*u*(1-u),d));e.rotation_mode='XYZ'
            tilt=math.radians(-20+14*u);e.rotation_euler=(tilt,math.radians(-5),.3+u*2.);e.keyframe_insert('location',frame=f);e.keyframe_insert('rotation_euler',frame=f)
        for f in range(*(SPAN or [0,N])):s.frame_set(f);shot(f'fly_{f:02d}',None,True)
