"""磁遊の写実（play/steel.js）で使う、作業台・磁石・札の絵を Blender Cycles で描き出す。
使い方: OUT=play/steel [THEME=rust|paint|furnace] [W=1920] [SPP=48] [ONLY=back など] python tools/render-play.py [base] [lamp] [puck] [plate]
  base  … 作業台と床（工場の明かり）。THEME ごとに描く
  lamp  … 盤に埋めた2本の明かりだけを点けた絵。R が上の列、G が下の列。色は画面側で付ける
  puck  … 磁石を真上から見た絵（6色）
  plate … 札を真上から見た絵（表3種と裏）
座標は画面側（three.js）と同じ大きさで、(x,y,z) がこちらの (x,-z,y)。カメラを変えたら play/steel.js も直す
必要: bpy 5.3, numpy, pillow。材質と形の部品は render-steel.py と共通
"""
import os,sys
_p=os.path.join(os.path.dirname(os.path.abspath(__file__)),'render-steel.py');_src=open(_p,encoding='utf8').read()
exec(_src.split('# ================= シーン')[0]);_mat='def rusty'+_src.split('def rusty',1)[1]
import numpy as np
exec(_mat.split('THEME=os')[0]) # 材質 rusty・painted
PARTS=sys.argv[1:] or ['base','lamp','puck','plate'];W=int(os.environ.get('W','1920'));SPP=int(os.environ.get('SPP','48'));OVER=1.05;os.makedirs(OUT,exist_ok=True)
rng=random.Random(4);THEME=os.environ.get('THEME','');SUF='_'+THEME if THEME else ''
def start():
    global s;s=reset();s.cycles.samples=SPP;s.cycles.max_bounces=6;s.view_settings.view_transform='Raw';s.view_settings.look='None'
    s.render.image_settings.file_format='OPEN_EXR';s.render.image_settings.color_depth='16'
def shoot(name,w,h,alpha=False):
    s.render.resolution_x=w;s.render.resolution_y=h;s.render.film_transparent=alpha;s.render.image_settings.color_mode='RGBA' if alpha else 'RGB'
    p=TMP+name+'.exr';s.render.filepath=p;bpy.ops.render.render(write_still=True)
    i=bpy.data.images.load(p);i.colorspace_settings.name='Non-Color';a=np.empty(w*h*4,'f4');i.pixels.foreach_get(a);return a.reshape(h,w,4)[::-1]
def save(name,a,q=88):
    im=Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8'));p=OUT+name+'.webp';im.save(p,quality=q,method=6);print(name,im.size,os.path.getsize(p)//1024,'KB',flush=True)
srgb=lambda a:np.where(a<.0031308,12.92*a,1.055*np.maximum(a,1e-6)**(1/2.4)-.055)
deep=lambda a:srgb(np.clip(a*.86,0,1)**1.22) # 少し濃いめに焼く
def sheet(name,colr,wear=.5,rough=.42,sc=1.):
    """使い込んだ塗装の鉄板。ふちと打ち傷の塗りがはげ、鉄とさびが出る"""
    m=M(name);n1,n2,n3=m.noise(1.3*sc,9,.72),m.noise(6*sc,8,.76),m.noise(30*sc,5,.7);e=m.edge(.05,6)
    h=m.math('ADD',m.math('ADD',m.math('MULTIPLY',e,.5),m.math('MULTIPLY',n1,.5)),m.math('MULTIPLY',n2,.45),False)
    t=.645-wear*.14;ch=m.ramp(h,t,t+.02);halo=m.ramp(h,t-.10,t+.01)
    c=m.mix(m.ramp(n1,.3,.7),tuple(v*.78 for v in colr),tuple(min(1,v*1.14) for v in colr));c=m.mix(m.math('MULTIPLY',m.ramp(n2,.50,.78),.45),c,tuple(v*.36 for v in colr))
    c=m.mix(m.math('MULTIPLY',halo,.6),c,(.15,.06,.026));c=m.mix(ch,c,m.mix(m.ramp(m.noise(11*sc,6,.7),.42,.6),(.38,.37,.36),(.14,.048,.019)))
    m.set(col=c,metal=m.math('MULTIPLY',ch,.75),rough=m.math('ADD',m.math('MULTIPLY',n3,.22),rough-.08),coat=.12,coatr=.3);m.bump(ch,.6,.012,True);m.bump(n2,.10,.02);m.bump(n3,.06,.006);return m.m
def glow(name,e):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;n.remove(n['Principled BSDF']);x=n.new('ShaderNodeEmission');x.inputs[1].default_value=e;m.node_tree.links.new(x.outputs[0],n['Material Output'].inputs[0]);return m,x

def bench():
    """作業台。まわりは床、ふちは削った鉄の枠、真ん中は電磁チャック（細い真ちゅうの線が入った、みがいた鉄の面）"""
    global OFF
    cd=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',cd);bpy.context.collection.objects.link(o);s.camera=o
    o.location=(0,-6.6,16.4);o.rotation_euler=(Vector((0,-.75,0))-Vector(o.location)).to_track_quat('-Z','Y').to_euler();cd.sensor_fit='VERTICAL';cd.angle=2*math.atan(math.tan(math.radians(18))*OVER)
    Z=.18;F=-2.2 # 台の上の面 / 床の高さ
    x=-19
    for i in range(5):
        for j in range(4):
            OFF=(i*3.1,j*5.3,i+j);w=7.6;box('fl',w-.05,6.4-.05,.3,(-15.2+i*w+(j%2)*3.4,-10+j*6.4,F-.3+rng.uniform(-.012,.008)),floor.m,.02,2)
            for a in(-1,1):
                for b in(-1,1):hexbolt(-15.2+i*w+(j%2)*3.4+a*3.45,-10+j*6.4+b*2.85,F,.10)
    OFF=(0,0,0)
    cy=.35;dark=rusty('dark',(.050,.054,.060),.16,.40).m;frame=rusty('frame',(.30,.305,.31),.24,.30).m;inner=sheet('inner',(.055,.066,.080),.42,.40,.6);blk=simple('blk',col=(.012,.012,.013),rough=.5)
    box('leg',16.2,9.0,-F,(0,cy,F-.2),dark,.05,3,.5);box('skirt',17.1,9.9,.34,(0,cy,Z-.42),dark,.06,4,.8)
    # ふち：4本の枠と、角の当て板
    w,h,t=17.0,9.8,.42
    for q in(-1,1):
        box('fr',w-1.5,t,.18,(0,cy+q*(h-t)/2,Z-.09),frame,.035,3);box('fr',t,h-1.5,.18,(q*(w-t)/2,cy,Z-.09),frame,.035,3)
        for i in range(11):hexbolt((i-5)*1.48,cy+q*(h-t)/2,Z+.09,.075)
        for i in range(6):hexbolt(q*(w-t)/2,cy+(i-2.5)*1.55,Z+.09,.075)
    hz=painted('hz',(.62,.34,.012),tex('hz',100,100,[],5,fn=lambda d,sc,im:im.paste(Image.fromarray((255*((((np.mgrid[0:im.height,0:im.width][0]+np.mgrid[0:im.height,0:im.width][1])/sc)%40)<20)).astype('uint8')))),(.015,.015,.015),.7,.42)
    for a in(-1,1):
        for b in(-1,1):box('cn',1.15,1.15,.20,(a*(w/2-.575),cy+b*(h/2-.575),Z-.08),hz,.03,3,.30);hexbolt(a*(w/2-.5),cy+b*(h/2-.5),Z+.12,.11)
    box('inner',w-2*t+.1,h-2*t+.1,.1,(0,cy,Z-.1),inner,0)
    # 電磁チャック
    by=.4;ch=M('ch');br=ch.noise(2.2,5,.75,(46,.8,1));n1=ch.noise(.8,8,.7);n2=ch.noise(5,8,.74)
    sc_=ch.ramp(ch.noise(1.5,3,.5,(1,26,1),.35),.655,.68);c=ch.mix(ch.ramp(n1,.3,.72),(.055,.058,.064),(.125,.13,.138));c=ch.mix(ch.math('MULTIPLY',ch.ramp(n2,.52,.74),.5),c,(.05,.036,.028));c=ch.mix(ch.math('MULTIPLY',sc_,.5),c,(.42,.42,.42))
    ch.set(col=c,metal=.85,rough=ch.math('ADD',ch.math('MULTIPLY',br,.22),.22));ch.bump(br,.10,.006);ch.bump(sc_,.2,.004,True)
    cw=15.7;box('chuck',cw,3.62,.12,(0,by,Z-.11),ch.m,.015,2);brass=M('brass');brass.set(col=brass.mix(brass.noise(4,6,.7),(.36,.20,.05),(.66,.42,.14)),metal=1.,rough=.34)
    for i in range(33):box('pl',.035,3.40,.012,((i-16)*.472,by,Z+.004),brass.m,0)
    for q in(-1,1): # 明かりの溝
        box('gr',cw,.17,.10,(0,by+q*1.93,Z-.10),blk,0);box('ed',cw,.035,.03,(0,by+q*1.825,Z),frame,.01,2);box('ed',cw,.035,.03,(0,by+q*2.035,Z),frame,.01,2)
    L=[]
    for q in(1,-1):m,e=glow('L%d'%q,0);o=cyl('lt',.062,cw-.1,(-(cw-.1)/2,by+q*1.93,Z+.018),m,0,24);o.rotation_euler=(0,math.pi/2,0);L.append(e)
    rub=simple('rub',col=(.018,.018,.019),rough=.52) # 台につながるケーブル
    for k,(x0,y0,s_) in enumerate(((8.4,2.2,1),(8.4,1.7,1),(-8.4,-1.9,-1))):
        cv=bpy.data.curves.new('cb','CURVE');cv.dimensions='3D';cv.bevel_depth=.11;cv.bevel_resolution=8;sp=cv.splines.new('NURBS');P_=[(x0,y0,-.05),(x0+s_*.7,y0+.05,-.2),(x0+s_*1.3,y0+.5*s_,F+.14),(x0+s_*2.4,y0+1.8*s_,F+.12),(x0+s_*2.6,y0+4*s_,F+.12),(x0+s_*4.5,y0+6*s_,F+.12)]
        sp.points.add(len(P_)-1)
        for p,q in zip(sp.points,P_):p.co=(*q,1)
        sp.use_endpoint_u=True;sp.order_u=4;o=bpy.data.objects.new('cb',cv);cv.materials.append(rub);bpy.context.collection.objects.link(o);box('gl',.5,.42,.36,(x0+s_*.1,y0,-.24),frame,.05,3)
    return L

if 'base' in PARTS or 'lamp' in PARTS:
    start();exec('THEME=os'+_mat.split('THEME=os',1)[1].split('for x in(-9.0,9.0)')[0]) # 床の材質 floor と、ボルト hexbolt
    for o in list(bpy.data.objects):bpy.data.objects.remove(o)
    L=bench()
    H=round(W*9/16)
    if 'base' in PARTS:
        fur=THEME=='furnace';world('interior.exr',.15 if not fur else .08,60,(.74,.88,1.2));K=area((-6.5,7,11),(-.6,.4,0),1.8,1650,(1,.88,.72) if not fur else (1,.70,.45));R=area((10,-6,9),(1,0,0),5,260,(.55,.74,1))
        area((-1,13,7),(0,2,0),9,420,(.80,.90,1),1.2)
        if fur:area((13,3,1.5),(3,0,-1),4,2600,(1,.22,.04));area((-13,-2,1.2),(-3,0,-1),3,1500,(1,.24,.05))
        a=shoot('base'+SUF,W,H)[...,:3];save('base'+SUF,(np.clip(a,0,8)/8)**(1/3),86)
        for o in[o for o in bpy.data.objects if o.type=='LIGHT']:bpy.data.objects.remove(o)
    if 'lamp' in PARTS:
        w=bpy.data.worlds.new('k');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[1].default_value=0;r=[]
        for i in(0,1):
            for j in(0,1):L[j].inputs[1].default_value=9. if i==j else 0.
            r.append(shoot('lamp%d'%i,W//2,H//2)[...,:3]@np.array([.3,.5,.2],'f4'))
        save('lamp',(np.clip(np.stack([r[0],r[1],r[1]*0],-1),0,8)/8)**(1/3),90)

def top(w): # 真上からのカメラと、作業台と同じ向きの光
    start();cd=bpy.data.cameras.new('c');cd.type='ORTHO';cd.ortho_scale=w;o=bpy.data.objects.new('c',cd);o.location=(0,0,10);bpy.context.collection.objects.link(o);s.camera=o
    world('interior.exr',.55,60);area((-4.5,4.2,7.2),(0,0,0),1.6,620,(1,.93,.84));area((5,-3,5),(0,0,0),3,130,(.62,.78,1));area((0,6,2.4),(0,0,0),5,150,(1,1,1),.6)
if 'puck' in PARTS:
    COL=[(.60,.030,.022),(.016,.13,.50),(.80,.42,.012),(.022,.26,.085),(.72,.19,.016),(.20,.070,.42)] # 赤・青・黄・緑・橙・紫（play/steel.js の COLOR と同じ順）
    for i,c in enumerate(COL):
        if os.environ.get('ONLY','') not in ('',str(i)):continue
        top(1.6);OFF=(i*4.7,i*2.3,i);k=.74/1.0
        steel=rusty('st',(.44,.44,.45),.12,.24).m;dark=rusty('dk',(.05,.053,.058),.2,.4,2).m;cu=simple('cu',col=(.72,.28,.12),metal=1.,rough=.26);en=sheet('en',c,.42,.34,1.4)
        lathe('body',[(0,0),(.735,0),(.74,.02),(.74,.22),(.71,.26),(.655,.27),(.65,.22)],(0,0,0),steel);lathe('gr',[(.45,.17),(.66,.17)],(0,0,0),dark)
        for q in range(3):torus('co',.632-q*.014,.0085,(0,0,.215-abs(q-1)*.002),cu,160,10)
        lathe('face',[(0,.262),(.555,.262),(.575,.254),(.588,.236),(.59,.18)],(0,0,0),en)
        for q in range(12):
            a=math.radians(15+30*q);cyl('b',.021,.02,(.695*math.cos(a),.695*math.sin(a),.262),dark,.004,6,2,rng.uniform(0,1))
        a=shoot('puck%d'%i,448,448,True);al=a[...,3:];save('puck%d'%i,np.concatenate([deep(a[...,:3]/np.maximum(al,1e-3)),al],-1),90)
if 'plate' in PARTS:
    pw,ph=2.3,1.12
    for name,c,wear in(('idle',(.60,.585,.54),.45),('atari',(.86,.47,.014),.42),('hazure',(.105,.11,.118),.5),('back',(.010,.048,.150),.42)):
        if os.environ.get('ONLY','') not in ('',name):continue
        top(pw);OFF=({'idle':1,'atari':7,'hazure':13,'back':19}[name],2,3);en=sheet('en',c,wear,.40,1.)
        box('p',pw-.012,ph-.012,.1,(0,0,0),en,.022,4,.06);bo=rusty('bo',(.36,.36,.36),.18,.3,3).m
        yy=[(-1,1),(1,1),(-1,-1),(1,-1)] if name=='back' else [(-1,1),(1,1)]
        for a,b in yy:X,Y=a*(pw/2-.10),b*(ph/2-.10);cyl('w',.056,.014,(X,Y,.1),bo,.005,40);cyl('h',.038,.05,(X,Y,.114),bo,.008,6,3,rng.uniform(0,1))
        a=shoot(name,920,448,True)[...,:3];save('plate_'+name,deep(a),88)
