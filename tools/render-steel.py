"""鉄工所の電磁石 (roulette-steel.html) の画像部品を Blender Cycles で描き出す。
使い方: OUT=steel FONTS=<フォントの置き場所> [THEME=rust|paint|furnace] python tools/render-steel.py [bg bare void face plate sign board panel beam]
THEME は背景違い。描き直すのは bg と bare（磁浮は void も）だけでよい（furnace は光が違うので panel も）
必要: Python 3.11, bpy 4.5, pillow / BIZ UDGothic Bold, Dela Gothic One, Oswald
"""
import bpy,bmesh,math,random,sys,os,tempfile,numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
from PIL import Image,ImageDraw,ImageFont
FONTS=os.environ.get('FONTS','fonts')+'/'
OUT=os.environ.get('OUT','layers')+'/'
TMP=tempfile.mkdtemp()+'/'
HDR=os.path.join(bpy.utils.resource_path('LOCAL'),'datafiles/studiolights/world/')
F=lambda n:FONTS+n
BIZ,DELA,OSW=F('BIZUDGothic-Bold.ttf'),F('DelaGothicOne-Regular.ttf'),F('Oswald%5Bwght%5D.ttf')
CXY=(960,480)
OFF=(0,0,0)
def P(x,y,z=0): return ((x-960)/100,(540-y)/100,z)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'
    c=s.cycles; c.device='CPU'; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'
    c.samples=48; c.use_adaptive_sampling=True; c.adaptive_threshold=.04
    c.max_bounces=8; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=4
    s.render.resolution_x=1920;s.render.resolution_y=1080;s.render.resolution_percentage=100;s.render.use_persistent_data=True
    s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'
    s.render.threads_mode='AUTO'
    return s
def camera(tilt=0,lens=85,dof=None,fstop=4,scale=1.0,target=(0,0,0)):
    cd=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',cd);bpy.context.collection.objects.link(o)
    cd.lens=lens;cd.sensor_width=36
    d=19.2*lens/36*scale;t=math.radians(tilt)
    o.location=(target[0],target[1]-math.sin(t)*d,target[2]+math.cos(t)*d);o.rotation_euler=(t,0,0)
    if dof: cd.dof.use_dof=True;cd.dof.focus_distance=d-dof;cd.dof.aperture_fstop=fstop
    bpy.context.scene.camera=o;return o
def world(hdr,strength,rotz=0,tint=None):
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;n=w.node_tree.nodes;l=w.node_tree.links
    e=n.new('ShaderNodeTexEnvironment');e.image=bpy.data.images.load(HDR+hdr)
    m=n.new('ShaderNodeMapping');tc=n.new('ShaderNodeTexCoord');m.inputs['Rotation'].default_value=(0,0,math.radians(rotz))
    l.new(tc.outputs['Generated'],m.inputs[0]);l.new(m.outputs[0],e.inputs[0])
    bg=n['Background'];bg.inputs[1].default_value=strength
    if tint:
        x=n.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1
        l.new(e.outputs[0],x.inputs[6]);x.inputs[7].default_value=(*tint,1);l.new(x.outputs[2],bg.inputs[0])
    else: l.new(e.outputs[0],bg.inputs[0])
def area(loc,to,size,power,color=(1,1,1),sy=None,spread=None):
    d=bpy.data.lights.new('a','AREA');d.energy=power;d.color=color;d.size=size
    if sy:d.shape='RECTANGLE';d.size_y=sy
    if spread:d.spread=math.radians(spread)
    o=bpy.data.objects.new('a',d);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();bpy.context.collection.objects.link(o);return o
def spot(loc,to,power,color,angle,blend=.5,r=.2):
    d=bpy.data.lights.new('s','SPOT');d.energy=power;d.color=color;d.spot_size=math.radians(angle);d.spot_blend=blend;d.shadow_soft_size=r
    o=bpy.data.objects.new('s',d);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();bpy.context.collection.objects.link(o);return o
def mesh(name,v,f,mat=None,loc=(0,0,0),smooth=True):
    m=bpy.data.meshes.new(name);m.from_pydata([tuple(map(float,a)) for a in v],[],f);m.update()
    o=bpy.data.objects.new(name,m);o.location=loc;bpy.context.collection.objects.link(o)
    if mat:m.materials.append(mat)
    if smooth:
        for p in m.polygons:p.use_smooth=True
    return o
def bev(o,w,seg=4):
    b=o.modifiers.new('b','BEVEL');b.width=w;b.segments=seg;b.limit_method='ANGLE';b.angle_limit=math.radians(40)
    b.harden_normals=True
    return o
def box(name,w,h,d,loc,mat,bv=.03,seg=4,corner=0,rot=0):
    """top face at loc.z+d ; corner = rounded plan corners"""
    if corner:
        pts=[]
        for cx,cy,a0 in((w/2-corner,h/2-corner,0),(-w/2+corner,h/2-corner,90),(-w/2+corner,-h/2+corner,180),(w/2-corner,-h/2+corner,270)):
            for k in range(9):
                a=math.radians(a0+k*90/8);pts.append((cx+corner*math.cos(a),cy+corner*math.sin(a)))
    else: pts=[(w/2,h/2),(-w/2,h/2),(-w/2,-h/2),(w/2,-h/2)]
    n=len(pts);v=[(x,y,0) for x,y in pts]+[(x,y,d) for x,y in pts]
    f=[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    o=mesh(name,v,f,mat,loc);o.rotation_euler[2]=rot
    if bv:bev(o,bv,seg)
    return o
def cyl(name,r,d,loc,mat,bv=.03,n=128,seg=4,rot=0):
    pts=[(r*math.cos(2*math.pi*i/n+rot),r*math.sin(2*math.pi*i/n+rot)) for i in range(n)]
    v=[(x,y,0) for x,y in pts]+[(x,y,d) for x,y in pts]
    f=[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    o=mesh(name,v,f,mat,loc)
    if bv:bev(o,bv,seg)
    return o
def lathe(name,prof,loc,mat,n=256):
    k=len(prof);v=[];f=[]
    for i in range(n):
        a=2*math.pi*i/n
        for r,z in prof:v.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(n):
        j=(i+1)%n
        for q in range(k-1):f.append((i*k+q,j*k+q,j*k+q+1,i*k+q+1))
    o=mesh(name,v,f,mat,loc)
    e=o.modifiers.new('e','EDGE_SPLIT');e.split_angle=math.radians(35)
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free()
    return o
def torus(name,R,r,loc,mat,n=160,k=14):
    return lathe(name,[(R+r*math.cos(2*math.pi*q/k),r*math.sin(2*math.pi*q/k)) for q in range(k+1)],loc,mat,n)
# ---------- textures
def fit(font,txt,size,maxw):
    while size>8:
        f=ImageFont.truetype(font,size)
        if f.getlength(txt)<=maxw:return f
        size-=4
    return f
def tex(name,w,h,items,scale=5,bg=0,fn=None):
    """items: (text,font,size,cx,cy[,maxw,spacing]) coordinates in design px -> grayscale mask"""
    im=Image.new('L',(int(w*scale),int(h*scale)),bg);d=ImageDraw.Draw(im)
    if fn:fn(d,scale,im)
    for it in items:
        t,fo,s,x,y=it[:5];mw=it[5] if len(it)>5 else w*.88;sp=it[6] if len(it)>6 else 0
        if sp:
            f=ImageFont.truetype(fo,int(s*scale));ws=[f.getlength(c) for c in t];tot=sum(ws)+sp*scale*(len(t)-1);cx=x*scale-tot/2
            for c,wc in zip(t,ws):d.text((cx,y*scale),c,font=f,fill=255,anchor='lm');cx+=wc+sp*scale
        else:
            f=fit(fo,t,int(s*scale),mw*scale);d.text((x*scale,y*scale),t,font=f,fill=255,anchor='mm')
    p=TMP+name+'.png';im.save(p);return p
# ---------- node helper
class M:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name);s.m.use_nodes=True;s.n=s.m.node_tree.nodes;s.l=s.m.node_tree.links
        s.b=s.n['Principled BSDF'];s.tc=s.n.new('ShaderNodeTexCoord');s.bumpout=None
    def new(s,t,**k):
        o=s.n.new('ShaderNode'+t)
        for a,b in k.items():setattr(o,a,b)
        return o
    def lk(s,a,b):s.l.new(a,b)
    def set(s,**k):
        mp=dict(col='Base Color',metal='Metallic',rough='Roughness',coat='Coat Weight',coatr='Coat Roughness',spec='Specular IOR Level',sss='Subsurface Weight',emit='Emission Color',es='Emission Strength',aniso='Anisotropic',trans='Transmission Weight',ior='IOR',sheen='Sheen Weight')
        for a,v in k.items():
            i=s.b.inputs[mp[a]]
            if hasattr(v,'is_output'):s.lk(v,i)
            else:i.default_value=(*v,1) if isinstance(v,tuple) else v
        return s
    def noise(s,scale,detail=6,rough=.6,stretch=(1,1,1),dist=0,space='Object',off=None):
        mp=s.new('Mapping');mp.inputs['Scale'].default_value=stretch;mp.inputs['Location'].default_value=off or OFF;s.lk(s.tc.outputs[space],mp.inputs[0])
        t=s.new('TexNoise');t.inputs['Scale'].default_value=scale;t.inputs['Detail'].default_value=detail;t.inputs['Roughness'].default_value=rough;t.inputs['Distortion'].default_value=dist
        s.lk(mp.outputs[0],t.inputs['Vector']);return t.outputs[0]
    def vor(s,scale,feature='F1',rand=1):
        t=s.new('TexVoronoi',feature=feature);t.inputs['Scale'].default_value=scale;s.lk(s.tc.outputs['Object'],t.inputs['Vector']);return t.outputs[0]
    def ramp(s,x,a,b,ca=0.,cb=1.):
        t=s.new('MapRange');t.interpolation_type='SMOOTHSTEP'
        for i,v in((1,a),(2,b),(3,ca),(4,cb)):t.inputs[i].default_value=v
        s.lk(x,t.inputs[0]);return t.outputs[0]
    def math(s,op,a,b=0.,clamp=True):
        t=s.new('Math',operation=op,use_clamp=clamp)
        for i,v in enumerate((a,b)):
            if hasattr(v,'is_output'):s.lk(v,t.inputs[i])
            else:t.inputs[i].default_value=v
        return t.outputs[0]
    def mix(s,f,a,b,blend='MIX'):
        t=s.new('Mix',data_type='RGBA',blend_type=blend)
        for i,v in((0,f),(6,a),(7,b)):
            if hasattr(v,'is_output'):s.lk(v,t.inputs[i])
            else:t.inputs[i].default_value=(*v,1) if isinstance(v,tuple) else v
        return t.outputs[2]
    def img(s,path,space='Generated',color=False,interp='Cubic'):
        t=s.new('TexImage',interpolation=interp,extension='EXTEND');t.image=bpy.data.images.load(path)
        if not color:t.image.colorspace_settings.name='Non-Color'
        s.lk(s.tc.outputs[space],t.inputs[0]);return t.outputs[0]
    def bump(s,h,strength=.3,dist=.02,invert=False):
        t=s.new('Bump',invert=invert);t.inputs['Strength'].default_value=strength;t.inputs['Distance'].default_value=dist
        s.lk(h,t.inputs['Height'])
        if s.bumpout:s.lk(s.bumpout,t.inputs['Normal'])
        s.bumpout=t.outputs[0];s.lk(s.bumpout,s.b.inputs['Normal']);return s
    def edge(s,radius=.05,gain=6):
        """convex/concave edge mask through bevel normal difference"""
        bv=s.new('Bevel',samples=6);bv.inputs[0].default_value=radius;g=s.new('NewGeometry')
        d=s.new('VectorMath',operation='DOT_PRODUCT');s.lk(bv.outputs[0],d.inputs[0]);s.lk(g.outputs['Normal'],d.inputs[1])
        return s.math('MULTIPLY',s.math('SUBTRACT',1.,d.outputs['Value']),gain)
    def topmask(s):
        g=s.new('NewGeometry');x=s.new('SeparateXYZ');s.lk(g.outputs['Normal'],x.inputs[0]);return s.ramp(x.outputs[2],.9,.98)
    def objY(s):
        x=s.new('SeparateXYZ');s.lk(s.tc.outputs['Object'],x.inputs[0]);return x.outputs[1]
def simple(name,**k):return M(name).set(**k).m

# ================= シーン =================
s=reset();rng=random.Random(4);PARTS=sys.argv[1:] or ['bg','face','plate','sign','panel','beam']
camera(tilt=9,lens=70,scale=1.0,target=(0,-.05,0))

def rusty(name,base=(.12,.125,.13),rust=.5,rough=.42,scale=1.,brushed=True):
    m=M(name);n1=m.noise(.7*scale,9,.65);n2=m.noise(5*scale,8,.7)
    r=m.ramp(m.math('ADD',m.math('MULTIPLY',n1,.7),m.math('MULTIPLY',n2,.3)),.62-rust*.22,.72-rust*.16)
    rc=m.mix(m.noise(9*scale,6,.7),(.055,.018,.008),(.30,.10,.032))
    var=m.mix(m.noise(1.7*scale,5,.6),tuple(c*.6 for c in base),tuple(min(1,c*1.7) for c in base))
    m.set(col=m.mix(r,var,rc),metal=m.math('SUBTRACT',1.,m.math('MULTIPLY',r,.95)))
    scr=m.noise(3,4,.8,(1,60,1)) if brushed else n2
    m.set(rough=m.math('ADD',m.math('ADD',m.math('MULTIPLY',scr,.28),rough-.12),m.math('MULTIPLY',r,.4)))
    m.bump(n2,.16,.03);m.bump(m.noise(40*scale,4,.7),.1,.01);return m
def painted(name,colr,mask=None,ink=(.02,.02,.02),chip=.5,rough=.38,split=None,sc=1.,label2=None):
    m=M(name);c=colr
    if split:c=m.mix(m.ramp(m.objY(),-.003,.003),split,colr)
    dirt=m.ramp(m.noise(1.6*sc,8,.7),.42,.75);c=m.mix(m.math('MULTIPLY',dirt,.5),c,m.mix(.75,c,(.03,.02,.012)))
    if mask:
        k=m.img(mask);worn=m.ramp(m.noise(14,6,.75),.30,.38);c=m.mix(m.math('MULTIPLY',k,worn),c,ink)
    e=m.edge(.07,5);ch=m.ramp(m.math('ADD',m.math('MULTIPLY',e,.55),m.math('MULTIPLY',m.noise(7*sc,8,.75),.8)),.70-chip*.12,.74-chip*.12)
    c=m.mix(ch,c,m.mix(m.ramp(m.noise(11,5),.45,.6),(.42,.41,.40),(.13,.045,.018)))
    m.set(col=c,metal=m.math('MULTIPLY',ch,.85),rough=m.math('ADD',m.math('MULTIPLY',m.noise(5,6),.25),rough-.1),coat=.15,coatr=.25)
    m.bump(ch,.35,.012,True);m.bump(m.noise(22,3),.05,.02);return m.m
THEME=os.environ.get('THEME','');SUF='_'+THEME if THEME else ''
if THEME=='rust':                                                        # 赤錆
    floor=M('floor');fl=floor
    big,mid,run=fl.noise(.45,8,.72),fl.noise(3.2,9,.75),fl.noise(1.1,7,.7,(2.6,.28,1),.6)
    old=fl.mix(fl.ramp(mid,.36,.66),(.030,.012,.008),(.155,.050,.020))
    new=fl.mix(fl.ramp(fl.noise(8,7,.75),.35,.7),(.16,.050,.017),(.36,.135,.045))
    c_=fl.mix(fl.ramp(fl.math('ADD',fl.math('MULTIPLY',big,.55),fl.math('MULTIPLY',mid,.45)),.46,.60),old,new)
    c_=fl.mix(fl.math('MULTIPLY',fl.ramp(run,.52,.70),.7),c_,(.030,.014,.010))
    bare=fl.ramp(fl.math('ADD',fl.math('MULTIPLY',fl.noise(.8,9,.7),.6),fl.math('MULTIPLY',mid,.4)),.60,.64)
    fl.set(col=fl.mix(bare,c_,(.17,.165,.165)),metal=fl.math('MULTIPLY',bare,.9),rough=fl.math('SUBTRACT',.86,fl.math('MULTIPLY',bare,.42)))
    fl.bump(mid,.35,.03);fl.bump(fl.noise(30,5,.75),.22,.012)
elif THEME=='paint':                                                     # 塗装のはげた緑の壁
    floor=M('floor');fl=floor
    n1=fl.noise(.9,9,.7);n2=fl.noise(6,8,.72);ch=fl.ramp(fl.math('ADD',fl.math('MULTIPLY',n1,.6),fl.math('MULTIPLY',n2,.4)),.555,.575)
    gr=fl.mix(fl.ramp(fl.noise(1.3,7,.7),.35,.75),(.045,.150,.115),(.020,.070,.055))
    fl.set(col=fl.mix(ch,gr,fl.mix(fl.noise(9,6,.7),(.06,.02,.009),(.26,.10,.036))),metal=fl.math('MULTIPLY',ch,.35),rough=fl.math('ADD',fl.math('MULTIPLY',fl.noise(4,6),.22),.30),coat=.12,coatr=.3)
    fl.bump(ch,.45,.02,True);fl.bump(fl.noise(26,4),.07,.02)
elif THEME=='furnace': floor=rusty('floor',(.060,.056,.056),.35,.40,.8) # 溶鉱炉のそば
else: floor=rusty('floor',(.10,.105,.11),.20,.46,.8)
# 床: 鋼板を継ぎ合わせる
fm=floor.m
for ix in range(-3,3):
    for iy in range(-2,3):
        o=box('fl',6.385,5.585,.3,(ix*6.4+3.2+(0 if iy%2 else 2.1),iy*5.6-.9,-.3+rng.uniform(-.012,.012)),fm,.02,2)
steel=rusty('steel',(.36,.36,.37),.12,.34).m;dark=rusty('dark',(.05,.052,.055),.25,.45,brushed=False).m
bolt=rusty('bolt',(.33,.32,.31),.25,.35,3,False).m
def hexbolt(x,y,z,r=.085):
    cyl('w',r*1.45,.02,(x,y,z),bolt,.006,40);cyl('h',r,.075,(x,y,z+.02),bolt,.014,6,3,rng.uniform(0,1))
for x in(-9.0,9.0):
    for y in(-4.8,-1.9,1.1,4.1):hexbolt(x,y,0,.12)
# 電磁石コア
c=P(*CXY)
def at(z):return(c[0],c[1],z)
lathe('base',[(0,0),(1.98,0),(2.0,.03),(2.0,.12),(1.97,.15),(0,.15)],at(0),dark)
H=.72
lathe('shell',[(1.44,.15),(1.44,H-.03),(1.47,H),(1.68,H),(1.72,H-.04),(1.72,.15)],at(0),steel)
cu=M('cu');cu.set(col=cu.mix(cu.noise(6),(.62,.20,.075),(.83,.36,.17)),metal=1.,rough=.24);cu=cu.m
for k in range(5):torus('cu',1.27+k*.036,.021,at(H-.12),cu,200,10)
cyl('cufill',1.45,.4,at(.15),dark,0)
def nsfn(d,s,im):pass
ns=tex('ns',240,240,[('N',DELA,74,120,62),('S',DELA,74,120,178)],8)
face=painted('face',(.50,.018,.016),ns,(.78,.74,.66),.55,.32,split=(.012,.065,.32))
lathe('groove',[(0,.6),(1.24,.6)],at(0),dark)
cyl('face',1.21,.72,at(.05),face,.035)
box('seam',2.40,.07,.03,(c[0],c[1],.755),steel,.01)
cyl('boss',.24,.09,at(.76),steel,.03);cyl('bosshex',.13,.10,at(.84),bolt,.02,6)
for k in range(12):
    a=math.radians(15+30*k);hexbolt(c[0]+1.58*math.cos(a),c[1]+1.58*math.sin(a),H,.062)
# 端子とケーブル
rub=simple('rub',col=(.012,.012,.013),rough=.55)
def cable(pts,r,mat):
    cu_=bpy.data.curves.new('cb','CURVE');cu_.dimensions='3D';cu_.bevel_depth=r;cu_.bevel_resolution=6;sp=cu_.splines.new('NURBS');sp.points.add(len(pts)-1)
    for p,q in zip(sp.points,pts):p.co=(*q,1)
    sp.use_endpoint_u=True;sp.order_u=4;o=bpy.data.objects.new('cb',cu_);cu_.materials.append(mat);bpy.context.collection.objects.link(o)
b=(c[0]+1.5,c[1]+1.5)
box('term',.62,.42,.34,(b[0]+.02,b[1]+.0,0),dark,.03,rot=math.radians(45))
for k,off in enumerate((-.09,.09)):
    cable([(b[0]+.1+off,b[1]+.1-off,.17),(b[0]+.7+off,b[1]+.75-off,.2),(b[0]+1.5+off*2,b[1]+1.1,.1),(b[0]+2.6,b[1]+1.0+off*2,.09),(b[0]+4.2,b[1]+1.9+off,.09),(b[0]+5.2,b[1]+4+off,.09)],.075,rub)
# 回転灯
frost=M('frost');frost.set(col=(.80,.80,.80),rough=.30,trans=.80,ior=1.35);frost=frost.m
LAMPS=[(-8.35,3.55),(8.35,3.55)]
for X,Y in LAMPS:
    cyl('rb',.50,.18,(X,Y,0),dark,.03)
    lathe('dome',[(0,.72),(.12,.71),(.24,.66),(.33,.56),(.37,.44),(.38,.18)],(X,Y,0),frost)
# 操作盤
yy=P(0,1003)[1];z0=.16;_before=set(s.objects)
box('panel',9.0,.92,z0,(0,yy,0),painted('panel',(.10,.115,.11),tex('panel',900,92,[('プレート数',BIZ,20,102,46)]),(.78,.76,.68),.25,.42),.03,4,.06)
for x in(-4.36,4.36):
    for y in(-.32,.32):hexbolt(x,yy+y,z0,.035)
blk=simple('blk',col=(.02,.02,.021),rough=.35);chrome=simple('chr',col=(.75,.75,.76),metal=1.,rough=.16)
BTN=[]
def btn(key,px,w,h,t,colr,ink,size,em=0,z=0,show=True):
    x=P(px,0)[0];m=M('b_'+key);k=m.img(tex('b_'+key,w,h,[(t,BIZ,size,w/2,h/2,w*.88,3 if len(t)>1 else 0)]))
    c_=m.mix(k,colr,ink);m.set(col=c_,rough=.28,coat=.4,coatr=.1)
    if em:m.set(emit=c_,es=em)
    o=box('bt_'+key,w/100,h/100,.17,(x,yy,z0),m.m,.035,5,.07);BTN.append((key,o))
for px,w,h in((740,52,52),(908,52,52),(1082,216,58),(1306,170,50)):box('bz',w/100+.12,h/100+.12,.05,(P(px,0)[0],yy,z0),chrome,.02,4,.1)
K=(.035,.035,.038);W_=(.8,.8,.78)
btn('minus',740,52,52,'−',K,W_,34);btn('plus',908,52,52,'＋',K,W_,34)
btn('spinon',1082,216,58,'SPIN',(.62,.02,.014),(.95,.88,.82),36,.35);btn('spinoff',1082,216,58,'SPIN',(.16,.010,.008),(.42,.36,.33),36)
btn('toff',1306,170,50,'TIMER START',(.05,.05,.052),(.50,.50,.48),19)
btn('tready',1306,170,50,'TIMER START',(.72,.30,.012),(.03,.02,.01),19,.55);btn('trun',1306,170,50,'STOP',(.62,.02,.014),(.95,.88,.82),24,.5)
x=P(824,0)[0];box('dw',.78,.60,.05,(x,yy,z0),blk,.02,3,.05);box('seg',.62,.46,.06,(x,yy,z0),simple('seg',col=(.008,.006,.006),rough=.1),.01)
def panel(spin='spinon',timer='toff',down=False):
    for k,o in BTN:
        o.hide_render=k not in('minus','plus',spin,timer);o.location[2]=z0-(.085 if down else 0)
panel();PANEL=[o for o in s.objects if o not in _before]
# ---------- 照明
LG={}
def group(n,objs):LG[n]=objs
group('day',[area((-8.5,6.5,6.2),(0,0,0),1.4,1500,(1.,.80,.56)),area((9,-3,8),(0,-1,0),5,260,(.55,.72,1.)),area((-3,-8,7),(0,-3,0),3,160,(1.,.9,.8))])
group('dim',[area((-6,7,9),(0,0,0),2.2,760,(1.,.72,.45)),area((6,-5,9),(0,-2,0),5,340,(.6,.75,1.))])
if THEME=='furnace': # 下から炉の火が照らす
    for v in LG.values():
        for o in v:bpy.data.objects.remove(o)
    group('day',[area((-3.5,-8.6,3.0),(0,1,0),6,1500,(1.,.30,.055),1.2),area((7.5,-7.5,2.6),(1,1,0),3,620,(1.,.22,.03)),area((-6,8,9),(0,1,0),3,330,(.50,.66,1.)),area((0,-2,11),(0,-1,0),4,210,(1.,.78,.58))])
    group('dim',[area((-3.5,-8.6,3.0),(0,1,0),6,900,(1.,.28,.05),1.2),area((7.5,-7.5,2.6),(1,1,0),3,380,(1.,.22,.03)),area((-6,8,9),(0,1,0),3,230,(.50,.62,1.)),area((0,-2,11),(0,-1,0),4,260,(1.,.70,.48))])
spots=[]
for X,Y in LAMPS:
    d=bpy.data.lights.new('bm','SPOT');d.energy=5200;d.spot_size=math.radians(74);d.spot_blend=1.;d.shadow_soft_size=.10
    o=bpy.data.objects.new('bm',d);o.location=(X,Y,1.25);bpy.context.collection.objects.link(o);spots.append(o)
    d2=bpy.data.lights.new('bl','POINT');d2.energy=26;d2.shadow_soft_size=.10;o2=bpy.data.objects.new('bl',d2);o2.location=(X,Y,.42);bpy.context.collection.objects.link(o2);spots.append(o2)
group('beam',spots)
WD={}
world('city.exr',.22,40);WD['day']=s.world;world('night.exr',.10,40);WD['dim']=s.world;WD['beam']=bpy.data.worlds.new('k');WD['beam'].color=(0,0,0)
def light(n):
    for k,v in LG.items():
        for o in v:o.hide_render=k!=n
    s.world=WD[n]
def shoot(name,crop=None,pct=100,spp=48,fmt='PNG'):
    r=s.render;r.resolution_percentage=pct;s.cycles.samples=spp
    r.use_border=bool(crop);r.use_crop_to_border=bool(crop)
    if crop:
        x0,y0,w,h=crop;r.border_min_x=x0/1920;r.border_max_x=(x0+w)/1920;r.border_min_y=1-(y0+h)/1080;r.border_max_y=1-y0/1080
    r.filepath=OUT+name+'.png';r.image_settings.color_mode='RGBA' if r.film_transparent else 'RGB';bpy.ops.render.render(write_still=True);print('DONE',name,flush=True)
def proj(p):
    bpy.context.view_layer.update();q=world_to_camera_view(s,s.camera,Vector(p));return q.x*1920,(1-q.y)*1080
ALL=[o for o in s.objects if o.type in('MESH','CURVE')]
ROT=[o for o in ALL if o.name.split('.')[0] in('face','seam','boss','bosshex')]
os.makedirs(OUT,exist_ok=True)
fx,fy=proj(at(.77));print('face centre',fx,fy)
if 'bg' in PARTS:
    light('day');pc=int(os.environ.get('PCT','100'));shoot('bg_day'+SUF,None,pc);light('dim');shoot('bg_dim'+SUF,None,pc)
if 'bare' in PARTS: # 操作盤のない壁。操作盤を隠したとき、背景の上に重ねる
    hid=[o.hide_render for o in PANEL]
    for o in PANEL:o.hide_render=True
    for k in('day','dim'):light(k);shoot('bare_'+k+SUF,(440,880,1050,200))
    for o,h in zip(PANEL,hid):o.hide_render=h
if 'void' in PARTS: # 電磁石もケーブルもない壁（磁浮の二次元で、磁石を動かす決まり方に使う）。ふちをぼかして、背景の上に重ねる
    hid=[(o,o.hide_render) for o in ALL if o.name.split('.')[0] in('base','shell','cu','cufill','groove','face','seam','boss','bosshex','term','cb') or(o.name.split('.')[0] in('w','h') and (o.location-Vector(at(0))).xy.length<1.9)]
    for o,_ in hid:o.hide_render=True
    VB=os.environ.get('VB') # VB=1: 回転灯の光だけを描く（背景の種類によらない）
    if VB:
        light('beam')
        for k in range(24):
            for q,(X,Y) in enumerate(LAMPS):
                th=math.radians(-90+(1 if q==0 else -1)*15*k);v=Vector((math.cos(th),math.sin(th),-.42));spots[q*2].rotation_euler=v.to_track_quat('-Z','Y').to_euler()
            shoot('vbeam_%02d'%k,(620,0,1080,800),50,16)
    for k in() if VB else('day','dim'):light(k);shoot('void_'+k+SUF,(620,0,1080,800))
    for o,h in hid:o.hide_render=h
if 'panel' in PARTS:
    light('day');pc=(690,950,730,106)
    for n,k in(('p_off',dict(spin='spinoff')),('p_ready',dict(timer='tready')),('p_run',dict(spin='spinoff',timer='trun')),('p_down',dict(down=True,timer='tready')),('p_rundown',dict(down=True,spin='spinoff',timer='trun'))):
        panel(**k);shoot(n+SUF,pc)
    panel()
if 'face' in PARTS:
    light('day')
    # 回転軸の親
    e=bpy.data.objects.new('axis',None);e.location=at(0);bpy.context.collection.objects.link(e);bpy.context.view_layer.update()
    for o in ROT:o.parent=e;o.matrix_parent_inverse=e.matrix_world.inverted()
    for k in range(36):
        e.rotation_euler[2]=-math.radians(10*k);shoot('face_%02d'%k,(round(fx)-136,round(fy)-136,272,272),spp=40)
    e.rotation_euler[2]=0
if 'beam' in PARTS:
    light('beam');panel(spin='spinoff')
    for o in LG['beam']:o.hide_render=False
    for k in range(24):
        for q,(X,Y) in enumerate(LAMPS):
            th=math.radians(-90+(1 if q==0 else -1)*15*k);v=Vector((math.cos(th),math.sin(th),-.42));spots[q*2].rotation_euler=v.to_track_quat('-Z','Y').to_euler()
        shoot('beam_%02d'%k,None,50,16)
if {'plate','sign','board'}&set(PARTS):
    for o in ALL:o.hide_render=True
    s.render.film_transparent=True
if 'plate' in PARTS:
    light('day');cols=dict(idle=(.60,.60,.56),atari=(.80,.40,.012),futsuu=(.62,.63,.60),hazure=(.16,.165,.17));px=P(960,540)
    for n,cl in cols.items():
        if n=='futsuu':continue
        for v in range(2):
            OFF=(v*7.3+.4,v*3.1,0);before=set(s.objects)
            box('plate',2.86,1.36,.13,(px[0],px[1],.02),painted('pl',cl,None,chip=.42,rough=.40,sc=1.3),.022,4,.07)
            OFF=(0,0,0)
            for sx in(-1,1):hexbolt(px[0]+1.27*sx,px[1],.15,.045)
            X,Y=proj((px[0],px[1],.15));print('plate centre',X,Y);shoot(f'plate_{n}{v}',(800,450,320,180),200,40)
            for o in set(s.objects)-before:o.hide_render=True
if 'sign' in PARTS:
    light('dim');W,Hh=1500,182;x,y=P(960,836)[:2];z=.55
    def stripes(d,sc,im):
        yy_,xx=np.mgrid[0:im.height,0:im.width]/sc
        st=(((xx+yy_)%44)<22);b_=(yy_<24)|(yy_>Hh-24);im.paste(Image.fromarray((255*(st&b_)).astype('uint8')))
    def line(d,sc,im):d.rounded_rectangle([14*sc,14*sc,(W-14)*sc,(Hh-14)*sc],radius=6*sc,outline=255,width=int(3*sc))
    for n,cl,fn,ink in(('atari',(.80,.42,.010),stripes,(.012,.011,.010)),('futsuu',(.66,.66,.61),line,(.70,.24,.01)),('hazure',(.13,.135,.14),None,(0,0,0))):
        before=set(s.objects);box('sign',W/100,Hh/100,.1,(x,y,z),painted('sign',cl,tex('sg_'+n,W,Hh,[],4,fn=fn) if fn else None,ink,.38,.36),.02,4,.05)
        for sx in(-7.32,7.32):
            for sy in(-.55,.55):hexbolt(x+sx,y+sy,z+.1,.05)
        print('sign centre',proj((x,y,z+.1)));shoot('sign_'+n,(160,710,1600,240),100,48)
        for o in set(s.objects)-before:o.hide_render=True
if 'board' in PARTS: # 全体表示の板。大きさは画面側で切り貼りして変えるので、隅だけにボルトを置く
    # 正面から均一な光で描く。四角のまま切り貼りでき、明るさのむらは画面側でまとめて付ける
    light('day');camera(0,70);W,Hh=1440,860;x,y=P(960,500)[:2];z=.3
    for o in LG['day']:o.hide_render=True
    area((-4,16,15),(0,0,0),9,2300,(1.,.93,.82));area((3,-3,22),(0,0,0),16,900,(.9,.95,1.))
    for n,cl in(('atari',(.80,.40,.012)),('idle',(.60,.60,.56)),('hazure',(.075,.078,.082))):
        before=set(s.objects);box('board',W/100,Hh/100,.12,(x,y,z),painted('board',cl,None,chip=.36,rough=.42,sc=1.1),.022,4,.08)
        for sx in(-1,1):
            for sy in(-1,1):hexbolt(x+sx*(W/200-.26),y+sy*(Hh/200-.26),z+.12,.06)
        shoot('board_'+n,(200,30,1520,940),100,24)
        for o in set(s.objects)-before:o.hide_render=True
