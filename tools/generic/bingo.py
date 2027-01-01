"""ビンゴの絵を描く。カゴの針金・取っ手・中の玉は、残りの数に合わせて変わるので、画面の側（bingo/cage.js）で描く。
使い方: python bingo.py <作業フォルダ> <bg|full|env|ball|part|rects> [t30|t80|free] [draft]
  bg   空の番号盤と、針金と玉のないカゴの台 → bg.png と rects.json（番号の穴の位置）    full 玉が全部入った番号盤 → full.png
  env  カゴの手前に来る部分 → front.png、カゴの真ん中から見た部屋の映り込み → env.png、カメラと光の値 → cam.json     ball 大きく見せる玉。文字は bingo.html が書く → ball_B〜O.png
  rects 位置（rects.json）だけを書き出す
  part 番号の数が変わる「自由」の盤のための、穴・ふた・玉 → part_穴の種類_場所.png（位置で見え方が変わるので、盤の9か所で描く。pack.py で part.webp にまとめる）
種類を付けないと75ボール（5×5）。t30 は30ボール（3×3）、t80 は80ボール（4×4）、free は自由（穴のない盤と、数字のない玉）。付けたときのファイル名は bg_t30.png のようになり、bg は番号盤のまわりだけを描く"""
import json
import numpy as np
from common import *
from bpy_extras.object_utils import world_to_camera_view
CAGE=[148,96,804,664]                     # カゴを描く範囲（bingo.html の #cage と同じ値）
KIND=next((a for a in ARGS if a in('t30','t80','free')),'');END='_'+KIND if KIND else ''
KEYS,PER,COLS=dict(t30=('BIG',10,5),t80=('BIGO',20,10)).get(KIND,('BINGO',15,8));key=lambda n:KEYS[(n-1)//PER] # 組の色、1組の数、横に並べる数
BOARD=[1040,80,880,1000]                  # 種類ごとに差し替える、番号盤のまわり（bingo.html と同じ値）
JOB=ARGS[0]
s=reset(110);cam=camera(50,540,-7);bpy.context.view_layer.update()
def P3(px,py,z):
    """画面の px,py に写る、奥行き z の点"""
    k=36/50/1920;d=cam.matrix_world.to_3x3()@Vector(((px-960)*k,-(py-540)*k,-1));o=cam.matrix_world.translation;return o+d*((z-o.z)/d.z)
def scr(v):q=world_to_camera_view(s,cam,Vector(v));return q.x*1920,(1-q.y)*1080
COL=dict(B=(.010,.075,.46),I=(.50,.010,.014),N=(.27,.27,.29),G=(.010,.19,.060),O=(.80,.27,.008));WH=(.86,.82,.72);INK=(.012,.011,.012)
def label(n):
    """玉の文字：上に B・I・N・G・O、下に数字"""
    def fn(d,q,im):
        d.ellipse([6*q,6*q,94*q,94*q],fill=110)
    return tex(f'n{KIND}{n}',100,100,[(str(n),MP,56,50,50)] if KIND else [(key(n),MP,24,50,24),(str(n),MP,46,50,59)],3,fn)
def ballmat(k,mask=None):
    m=M('ball'+k);c=COL[k]
    if mask: # z の向きの両面に丸い白地と数字
        x=m.new('SeparateXYZ');m.lk(m.tc.outputs['Object'],x.inputs[0]);X,Y,Z=x.outputs
        sg=m.math('SUBTRACT',m.math('MULTIPLY',m.math('GREATER_THAN',Z,0.),2.,False),1.,False);v=m.new('CombineXYZ');sc=.5/.70
        m.lk(m.math('ADD',m.math('MULTIPLY',m.math('MULTIPLY',X,sg,False),sc,False),.5,False),v.inputs[0]);m.lk(m.math('ADD',m.math('MULTIPLY',Y,sc,False),.5,False),v.inputs[1])
        t=m.img(mask,v.outputs[0]);c=m.mix(m.ramp(t,.25,.40),c,WH);c=m.mix(m.ramp(t,.60,.80),c,INK)
    elif mask is not None:
        x=m.new('SeparateXYZ');m.lk(m.tc.outputs['Object'],x.inputs[0]);r2=m.math('ADD',m.math('MULTIPLY',x.outputs[0],x.outputs[0],False),m.math('MULTIPLY',x.outputs[1],x.outputs[1],False),False)
        c=m.mix(m.ramp(r2,.375,.392),WH,c)
    m.set(col=c,rough=.20,coat=.8,coatr=.04,spec=.45);return m.m
def sphere(name,mat,r=1.,n=48):
    v=[];f=[];k=n//2
    for i in range(k+1):
        for j in range(n):a=math.pi*i/k;b=2*math.pi*j/n;v.append((math.sin(a)*math.cos(b),math.sin(a)*math.sin(b),math.cos(a)))
    for i in range(k):
        for j in range(n):f.append((i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n))
    o=mesh(name,v,f,mat);o.scale=(r,)*3;return o

if JOB=='ball':
    world(.35,60);area((-5,6,9),(0,0,0),2.4,900,(1.,.88,.70));area((6,3,8),(0,0,0),1.2,260,(1.,.76,.52));area((0,-7,5),(0,0,0),4,160,(1.,.55,.42));rm(cam);camera(50,540,0)
    o=sphere('b',None,2.5,160);o.data.materials.clear();o.data.materials.append(ballmat('B',False))
    for k in 'BINGO':o.data.materials[0]=ballmat(k,False);shot('ball_'+k,[704,284,512,512],True)
    sys.exit()

world(.10,60,(1.,.82,.66))
br=brass();walnut=wood('wal',(.040,.014,.006),(.155,.060,.024),.9);mah=wood('mah',(.060,.014,.006),(.215,.060,.022));mahv=wood('mahv',(.060,.014,.006),(.215,.060,.022),vertical=True)
# ══ 幕と台 ══
vel=M('velvet');n=vel.noise(2.,5,.6);vel.set(col=vel.mix(n,(.095,.004,.008),(.21,.010,.018)),rough=.85,sheen=.55,spec=.15);vel.b.inputs['Sheen Tint'].default_value=(1,.35,.30,1)
v=[];f=[];NX=900
for i in range(NX+1):
    x=-14+28*i/NX;z=-6.6+.42*math.sin(x*2.35+.7*math.sin(x*.9))+.13*math.sin(x*5.3+1.3)
    for y in(-9,10):v.append((x,y,z+(.12*math.sin(x*1.7) if y<0 else 0)))
for i in range(NX):f.append((2*i,2*i+2,2*i+3,2*i+1))
mesh('curtain',v,f,vel.m)
TY=P3(960,893,0).y
def slab(name,w,h,d,c,mat,bv=.04,corner=0):
    """横に寝かせた板。c は上の面の中心"""
    o=box(name,w,d,h,(c[0],c[1]-h,c[2]),mat,bv,5,corner);o.rotation_euler=(-math.pi/2,0,0);return o
slab('table',40,.5,16,(0,TY,2.4),walnut,.06)
# ══ カゴ ══
C=P3(478,430,0);RC=3.0;cage=link(bpy.data.objects.new('cageroot',None));cage.location=C
def onc(o):o.parent=cage;o.name='turn';return o  # 回る部分
wire=M('wire').set(col=(.88,.62,.26),metal=1.,rough=.14).m
for i in range(36):
    a=i*math.pi/18;onc(tube('cage',[(-RC*math.cos(t),RC*math.sin(t)*math.cos(a),RC*math.sin(t)*math.sin(a)) for t in[.13+(math.pi-.26)*k/44 for k in range(45)]],.017,wire))
for k in range(1,10):
    t=math.pi*k/10;rr=RC*math.sin(t);onc(tube('cage',[(-RC*math.cos(t),rr*math.cos(b),rr*math.sin(b)) for b in[2*math.pi*j/96 for j in range(96)]],.032 if k in(3,7) else .017,wire,True))
for sx in(-1,1):
    o=lathe('cap',[(.0001,.16),(.18,.14),(.30,.05),(.44,-.02),(.45,-.07),(.40,-.10),(.16,-.12),(.13,-.2),(.13,-.75),(.0001,-.75)],(sx*(RC+.02),0,0),br,64);o.parent=cage;o.rotation_euler=(0,-sx*math.pi/2,0)
# 取っ手
hx=RC+.72;onc(tube('cage',[(hx,0,0),(hx,-1.05,0)],.07,br));k=onc(lathe('cage',[(.0001,-.02),(.10,0),(.12,.06),(.09,.16),(.15,.36),(.16,.50),(.11,.62),(.0001,.66)],(hx,-1.05,0),mah,40));k.rotation_euler=(0,math.pi/2,0)
onc(sphere('cage',br,.13,32)).location=(hx,0,0)
# 支柱と台座
base=(C.x,TY,0)
slab('base',7.7,.30,2.7,(C.x,TY+.30,0),mah,.07,.3);slab('base2',7.1,.16,2.1,(C.x,TY+.46,0),mah,.05,.25)
for sx in(-1,1):
    x=C.x+sx*(RC+.42);h=C.y-TY-.46;o=lathe('post',[(.36,0),(.36,.07),(.24,.13),(.13,.28),(.115,.6),(.15,.72),(.115,.84),(.095,h*.5),(.13,h*.5+.09),(.095,h*.5+.18),(.09,h-.42),(.13,h-.32),(.10,h-.22),(.0001,h-.2)],(x,TY+.46,0),br,64);o.rotation_euler=(-math.pi/2,0,0)
    q=lathe('ringp',[(.24,-.11),(.27,-.08),(.27,.08),(.24,.11),(.16,.11),(.16,-.11),(.24,-.11)],(x,C.y,0),br,64);q.rotation_euler=(0,math.pi/2,0)
# ══ 玉の出口と、玉の転がるレール ══
BR=.40;Z=.95;m0=P3(596,806,Z);m1=P3(1000,856,Z)       # 筒の口 / 受け皿
tb=lathe('tube',[(.44,-2.2),(.44,0),(.47,.0),(.53,-.01),(.54,-.05),(.54,-.13),(.50,-.16),(.50,-2.2)],m0,br,72);ang=math.atan2(m1.y-m0.y,m1.x-m0.x);tb.rotation_mode='QUATERNION';dr=(m1-m0).normalized();tb.rotation_quaternion=dr.to_track_quat('Z','Y')
fn=lathe('funnel',[(.44,-.1),(.50,.1),(1.05,.62),(1.10,.62),(.56,.05),(.52,-.1)],(m0.x-1.35,m0.y+.55,Z-.45),br,72);fn.rotation_euler=(-math.pi/2+.25,0,0)
for dz in(-.23,.23):
    e=[m0+dr*(-.05)+Vector((0,-.36,dz)),m1+Vector((-.05,-.36,dz)),m1+Vector((.30,-.33,dz)),m1+Vector((.46,-.05,dz*.8)),m1+Vector((.49,.22,dz*.5))];tube('rail',e,.038,br)
for u in(.18,.62,1.):
    q=m0.lerp(m1,u);y0=q.y-.36;o=lathe('leg',[(.17,0),(.17,.05),(.07,.10),(.05,.2),(.05,y0-TY)],(q.x,TY,Z),br,40);o.rotation_euler=(-math.pi/2,0,0);tube('leg2',[(q.x,y0-.02,Z-.25),(q.x,y0-.02,Z+.25)],.045,br)
# ══ 番号盤 ══
BZ=.4;tl=P3(1090,122,BZ);bb=P3(1846,866,BZ);W,H=bb.x-tl.x,tl.y-bb.y;bc=((tl.x+bb.x)/2,(tl.y+bb.y)/2,BZ)
box('panel',W,H,.22,(bc[0],bc[1],BZ-.22),wood('pn',(.050,.018,.008),(.19,.078,.030),.8),.05,5,.12)
for sx in(-1,1):box('pf',.24,H-.24,.42,(bc[0]+sx*W/2,bc[1],BZ-.24),mahv,.05,5)
for sy in(-1,1):box('pf',W+.24,.24,.42,(bc[0],bc[1]+sy*H/2,BZ-.24),mah,.05,5)
for sx in(-1,1):slab('foot',.5,bc[1]-H/2-TY+.1,1.3,(bc[0]+sx*(W/2-.9),bc[1]-H/2+.1,BZ-.1),mah,.05)
K=len(KEYS);ROWS=math.ceil(PER/COLS);pw=(W-.24)/9;gx=(W-.24-pw)/COLS;gy=(H-.24)/(K*ROWS);x0=bc[0]-W/2+.12;y0=bc[1]+H/2-.12;cells={};r0=min(gx,gy)*.435
def dishmat(n):
    m=M('dish');k=m.ramp(m.img(tex(f'd{n}',100,100,[(str(n) if n else '',MP,54,50,51)],3)),.3,.6);m.set(col=m.mix(k,(.022,.009,.006),(.74,.56,.30)),rough=.85,spec=.2);return m.m
def hole(n,x,y,r0):
    cyl('dish',r0*.99,.012,(x,y,BZ),dishmat(n),0,64);lathe('rim',[(r0*.96,.0),(r0*.955,.15),(r0*.97,.18),(r0*1.02,.19),(r0*1.07,.17),(r0*1.09,.0)],(x,y,BZ),br,64)
def span(a,b):
    """札の文字：組の最初と最後の数"""
    def fn(d,q,im):d.rectangle([49*q,84*q,51*q,116*q],fill=255)
    return tex(f'S{a}-{b}',100,200,[(str(a),MP,46,50,52),(str(b),MP,46,50,148)],3,fn)
for i,L in enumerate(KEYS):
    gh=(H-.24)/K;cy=y0-(i+.5)*gh;mk=M('L'+L);t=mk.ramp(mk.img(tex('L'+L,100,200,[(L,PLAY,84,50,100)],3) if not KIND else tex('blank',100,200,[],3) if KIND=='free' else span(i*PER+1,(i+1)*PER)),.3,.6);mk.set(col=mk.mix(t,tuple(c*.8 for c in COL[L]),(.90,.72,.40) ),rough=.25,coat=1.,coatr=.05)
    if JOB!='part':box('lz',pw*.90,gh*.94,.05,(x0+pw*.5,cy,BZ),br,.02,4,.1);box('lp',pw*.80,gh*.88,.07,(x0+pw*.5,cy,BZ),mk.m,.02,4,.08)
    if KIND=='free' or JOB=='part':continue
    for j in range(PER):
        n=i*PER+j+1;x=x0+pw+gx*(j%COLS+.5);y=y0-gh*i-gy*(j//COLS+.5);hole(n,x,y,r0)
        a,b=scr((x,y,BZ+.05)),scr((x+r0*1.12,y,BZ+.05));cells[n]=[round(a[0],1),round(a[1],1),round(b[0]-a[0],1)]
if KIND=='free': # 穴の数は画面の側で決めるので、穴を置ける範囲の四すみと大きさ、色の札の中心だけを書き出す
    X,Y=x0+pw,y0;w,h=W-.24-pw,H-.24
    cells=dict(quad=[scr((X+a*w,Y-b*h,BZ+.05)) for a,b in((0,0),(1,0),(1,1),(0,1))],size=[w,h],tags=[scr((x0+pw*.5,y0-(i+.5)*h/K,BZ+.07)) for i in range(K)])
if JOB in('bg','full','rects'):json.dump(dict(**(cells if KIND=='free' else dict(cells=cells)),mouth=scr(m0),cup=scr(m1),r=scr(m0+Vector((BR,0,0)))[0]-scr(m0)[0]),open(OUT+f'rects{END}.json','w'))
if JOB=='full':
    for n,(a,b,_) in cells.items():p=P3(a,b,BZ+.05);o=sphere('mb',ballmat(key(n),label(n)),r0*.90,48);o.location=(p.x,p.y,BZ+.22);o.rotation_euler=(rng.uniform(-.08,.08),rng.uniform(-.08,.08),rng.uniform(-.22,.22))
if JOB=='rects':sys.exit()
# ══ 照明 ══
LAMP=[area((-7,8,8),(C.x,C.y,0),1.8,1900,(1.,.80,.54)),area((9,7,8),(5,0,0),1.6,900,(1.,.78,.52)),area((0,-3,12),(0,0,0),6,300,(1.,.70,.52))];LAMP.append(spot((-1,9,7),(C.x,C.y-1,0),1500,(1.,.86,.64),50,.8,.5));spot((5,10,9),(bc[0],bc[1],BZ),2300,(1.,.84,.60),46,.8,.6)
for x in(-8,-2.5,3,8.5):spot((x,8.5,-3.6),(x*1.02,-2,-6.6),380,(1.,.42,.30),70,.9,.4)
if JOB in('bg','full'):
    for o in bpy.data.objects: # 針金と取っ手は、影と映り込みだけを残す
        if o.name.startswith('turn'):o.visible_camera=False
    shot(JOB+END,[1070,100,832,832] if JOB=='full' else BOARD if KIND else None)
if JOB=='part':
    # 盤の9か所（左右3×上下3）に、半径 35px の穴を置く。盤の板は、影だけを受ける面にする。2倍の大きさで描く
    s.render.resolution_percentage=200;bpy.data.objects['panel'].is_shadow_catcher=True
    for o in bpy.data.objects: # 枠やカゴの影は番号盤の絵のほうにあるので、ここでは落とさない
        if o.type in('MESH','CURVE') and o.name!='panel':o.visible_shadow=False
    pr=.35/1.12;Q=[];s.cycles.samples=min(s.cycles.samples,70);XY=[(x,y) for y in(172,494,812) for x in(1229,1510,1790)]
    for u,v in XY:p=P3(u,v,BZ+.05);hole(0,p.x,p.y,pr);Q.append(p)
    def put(make):
        L=[make(p) for p in Q];hide('panel',*KEEP);[shot(f'part_{NAME_}_{i}',[x-70,y-70,140,140],True) for i,(x,y) in enumerate(XY)];[rm(o) for o in L]
    KEEP=('dish','rim');NAME_='hole';put(lambda p:cyl('none',.001,.001,(p.x,p.y,-3),br,0,8))
    KEEP=('dish','rim','lid');NAME_='lid';put(lambda p:lathe('lid',[(.0001,.13),(pr*.55,.125),(pr*.84,.10),(pr*.93,.06),(pr*.955,.0)],(p.x,p.y,BZ),mah,64))
    KEEP=('dish','rim','mb')
    for NAME_ in 'BINGO':
        def mb(p,k=NAME_):o=sphere('mb',ballmat(k,False),pr*.90,64);o.location=(p.x,p.y,BZ+.22*pr/.32);return o
        put(mb)
if JOB=='env':
    import numpy as np
    for o in [o for o in bpy.data.objects if o.name.startswith('turn')]:rm(o)
    ball=sphere('core',br,RC,96);ball.location=C;ball.is_holdout=True;hide('core','funnel','tube');shot('front',CAGE,True);rm(ball) # 中身の詰まった球で隠し、その手前に来る筒だけを残す
    for o in bpy.data.objects:o.visible_camera=True
    R=[list(map(float,r)) for r in cam.matrix_world.to_3x3().transposed()];q=dict(pos=[round(v,4) for v in cam.matrix_world.translation-C],rot=[[round(v,6) for v in r] for r in R],f=1920*50/36,rect=CAGE)
    r=s.render;f=r.image_settings;f.file_format='OPEN_EXR';f.color_mode='RGB';r.resolution_percentage=100;r.film_transparent=False;r.use_border=r.use_crop_to_border=False;cd=cam.data;cd.shift_y=0
    def grab(w,h):
        r.resolution_x,r.resolution_y=w,h;r.filepath=OUT+'t.exr';bpy.ops.render.render(write_still=True);im=bpy.data.images.load(OUT+'t.exr');a=np.array(im.pixels[:]).reshape(h,w,-1)[::-1,:,:3].copy();bpy.data.images.remove(im);os.remove(OUT+'t.exr');return a
    for o in bpy.data.objects: # 光そのものは映り込みの絵に入れず、カゴに当たる4つの位置と強さを画面の側に渡す
        if o.type=='LIGHT':o.visible_camera=False
    cd.type='PANO'
    try:cd.panorama_type='EQUIRECTANGULAR'
    except Exception:cd.cycles.panorama_type='EQUIRECTANGULAR'
    cam.location=C;cam.rotation_euler=(0,0,0);a=grab(1024,512);print('LIGHT env',a.max(),a.mean(axis=(0,1)));Image.fromarray((np.clip(a/16,0,1)**.25*255+.5).astype('uint8')).save(OUT+'env.png')
    th=(.5-(np.arange(512)+.5)/512)*math.pi;ph=((np.arange(1024)+.5)/1024-.5)*2*math.pi;ph,th=np.meshgrid(ph,th);x,y,z=np.sin(ph)*np.cos(th),np.sin(th),-np.cos(ph)*np.cos(th);dw=np.cos(th)*(math.pi/512)*(2*math.pi/1024) # 右 x・上 y・手前 z
    Y=lambda x,y,z:[.282095+0*x,.488603*y,.488603*z,.488603*x,1.092548*x*y,1.092548*y*z,.315392*(3*z*z-1),1.092548*x*z,.546274*(x*x-y*y)];A=[1,2/3,2/3,2/3,.25,.25,.25,.25,.25] # すでに π で割ってある
    q['sh']=[[round(float((a[...,c]*u*dw).sum()*k),5) for c in range(3)] for u,k in zip(Y(x,y,z),A)]
    # 主な光4つ：白い紙を光に向けて置き、明るさを測る。k は、距離の2乗で割る前の値
    for o in list(bpy.data.objects):
        if o.type in('MESH','CURVE'):rm(o)
    s.world.node_tree.nodes['Background'].inputs[1].default_value=0;w=box('w',2,2,.01,(0,0,0),M('w').set(col=(1.,1.,1.),rough=1.,spec=0.).m,0);cd.type='ORTHO';cd.ortho_scale=.1;q['lamp']=[]
    for o in [o for o in bpy.data.objects if o.type=='LIGHT']:o.hide_render=True
    for o in LAMP:
        d=o.location-C;e=d.to_track_quat('Z','Y').to_euler();w.location=C;w.rotation_euler=e;cam.location=C+d.normalized()*2;cam.rotation_euler=e;o.hide_render=False;v=grab(32,18).mean(axis=(0,1));o.hide_render=True
        q['lamp'].append(dict(pos=[round(float(c),4) for c in d],k=[round(float(c)*d.length_squared,3) for c in v],size=round(o.data.size/2 if o.data.type=='AREA' else o.data.shadow_soft_size,3)))
    print('LAMP',q['lamp']);json.dump(q,open(OUT+'cam.json','w'))
