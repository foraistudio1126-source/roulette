"""カジノルーレットの台と盤を描く（Blender の Python モジュール bpy が必要）
使い方: python render-casino.py <作業フォルダ> <bg|rail|ring|inner> [draft] [from to]
  bg    台・盤・チップ                       → bg.png
  rail  操作盤と、ボタンの状態違い（透過）     → rail.png spin_off.png timer_ready.png timer_run.png rects.json
  ring  数字の輪とポケット。色4種 × 6コマ      → ring_<red|black|green|ivory>_<0-5>.png
  inner 中央の円すいと取っ手。90度ぶん24コマ   → inner_<00-23>.png
作業フォルダの fonts/ に mincho.ttf・playfair.ttf・mplus.ttf（casino/ と steel/ の woff2 を変換したもの）を置く。
まとめるのは pack-casino.py。盤の寸法は roulette-casino.html の PROFILE と同じ値なので、変えるときは両方を直す"""
import bpy,bmesh,math,random,sys,os,json
from mathutils import Vector
from PIL import Image,ImageDraw,ImageFont
from bpy_extras.object_utils import world_to_camera_view
ROOT=os.path.abspath(sys.argv[1])+'/';JOB=sys.argv[2];DRAFT='draft' in sys.argv;SPAN=[int(a) for a in sys.argv[3:] if a.isdigit()]
OUT=ROOT+'out/';HDR=bpy.utils.resource_path('LOCAL')+'/datafiles/studiolights/world/'
MIN,PLAY,MP=(ROOT+'fonts/'+n+'.ttf' for n in('mincho','playfair','mplus'))
SCALE=175;K=6;KI=24;N=37                       # 画面の1.75倍で描く（盤に寄るため）
CY=.55;Z0=.06;R1,R2=2.40,1.50                        # 盤の中心 / 回る部分の外と内の境
IV=(.80,.73,.58);INK=(.012,.009,.008);GOLD=(.72,.60,.34)
rng=random.Random(7)

def P(x,y,z=0):return((x-960)/100,(540-y)/100,z)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles;c.device='CPU'
    c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.samples=int(os.environ.get('SPP',12 if DRAFT else 90));c.use_adaptive_sampling=True;c.adaptive_threshold=.1 if DRAFT else .025
    c.max_bounces=7;c.caustics_reflective=c.caustics_refractive=False;c.sample_clamp_indirect=4
    s.render.resolution_x,s.render.resolution_y=1920,1080;s.render.resolution_percentage=60 if DRAFT else SCALE
    s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.render.use_persistent_data=True;return s
def link(o):bpy.context.collection.objects.link(o);return o
def camera(tilt=24,lens=70,target=(0,-.22,0)):
    cd=bpy.data.cameras.new('c');o=link(bpy.data.objects.new('c',cd));cd.lens=lens;cd.sensor_width=36;d=19.2*lens/36;t=math.radians(tilt)
    o.location=(target[0],target[1]-math.sin(t)*d,target[2]+math.cos(t)*d);o.rotation_euler=(t,0,0);bpy.context.scene.camera=o;return o
def world(strength,rotz=60,tint=(1.,.86,.70)):
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;n=w.node_tree.nodes;l=w.node_tree.links
    e=n.new('ShaderNodeTexEnvironment');e.image=bpy.data.images.load(HDR+'interior.exr');m=n.new('ShaderNodeMapping');tc=n.new('ShaderNodeTexCoord');m.inputs['Rotation'].default_value=(0,0,math.radians(rotz))
    l.new(tc.outputs['Generated'],m.inputs[0]);l.new(m.outputs[0],e.inputs[0]);bg=n['Background'];bg.inputs[1].default_value=strength
    x=n.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;l.new(e.outputs[0],x.inputs[6]);x.inputs[7].default_value=(*tint,1);l.new(x.outputs[2],bg.inputs[0])
def aim(o,loc,to):o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return link(o)
def area(loc,to,size,power,color):d=bpy.data.lights.new('a','AREA');d.energy=power;d.color=color;d.size=size;return aim(bpy.data.objects.new('a',d),loc,to)
def spot(loc,to,power,color,angle,blend=.5,r=.2):d=bpy.data.lights.new('s','SPOT');d.energy=power;d.color=color;d.spot_size=math.radians(angle);d.spot_blend=blend;d.shadow_soft_size=r;return aim(bpy.data.objects.new('s',d),loc,to)
def mesh(name,v,f,mat=None,loc=(0,0,0)):
    m=bpy.data.meshes.new(name);m.from_pydata([tuple(map(float,a)) for a in v],[],f);m.update();o=link(bpy.data.objects.new(name,m));o.location=loc
    if mat:m.materials.append(mat)
    for p in m.polygons:p.use_smooth=True
    return o
def bev(o,w,seg=4):b=o.modifiers.new('b','BEVEL');b.width=w;b.segments=seg;b.limit_method='ANGLE';b.angle_limit=math.radians(40);b.harden_normals=True;return o
def prism(name,pts,d,loc,mat,bv,seg):
    n=len(pts);o=mesh(name,[(x,y,0) for x,y in pts]+[(x,y,d) for x,y in pts],[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],mat,loc)
    return bev(o,bv,seg) if bv else o
def box(name,w,h,d,loc,mat,bv=.03,seg=4,corner=0):
    pts=[(w/2,h/2),(-w/2,h/2),(-w/2,-h/2),(w/2,-h/2)]
    if corner:pts=[(cx+corner*math.cos(math.radians(a0+k*90/8)),cy+corner*math.sin(math.radians(a0+k*90/8))) for cx,cy,a0 in((w/2-corner,h/2-corner,0),(-w/2+corner,h/2-corner,90),(-w/2+corner,-h/2+corner,180),(w/2-corner,-h/2+corner,270)) for k in range(9)]
    return prism(name,pts,d,loc,mat,bv,seg)
def cyl(name,r,d,loc,mat,bv=.03,n=128,seg=4):return prism(name,[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n)) for i in range(n)],d,loc,mat,bv,seg)
def lathe(name,prof,loc,mat,n=296,a0=0,a1=2*math.pi):
    """回転体。a0〜a1 だけの扇形も作れる"""
    k=len(prof);full=a1-a0>6.28;m=n if full else n+1;v=[];f=[]
    for i in range(m):
        a=a0+(a1-a0)*i/n
        for r,z in prof:v.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(n):
        j=(i+1)%m
        for q in range(k-1):f.append((i*k+q,i*k+q+1,j*k+q+1,j*k+q))
    o=mesh(name,v,f,mat,loc);e=o.modifiers.new('e','EDGE_SPLIT');e.split_angle=math.radians(35);return o
def tex(name,w,h,items,scale=5,fn=None):
    """items: (文字,書体,大きさ,x,y[,最大幅,字間])"""
    im=Image.new('L',(int(w*scale),int(h*scale)),0);d=ImageDraw.Draw(im)
    if fn:fn(d,scale,im)
    for it in items:
        t,fo,s,x,y=it[:5];mw=it[5] if len(it)>5 else w*.88;sp=it[6] if len(it)>6 else 0;s=int(s*scale)
        while ImageFont.truetype(fo,s).getlength(t)+sp*scale*(len(t)-1)>mw*scale:s-=2
        f=ImageFont.truetype(fo,s);ws=[f.getlength(c) for c in t];cx=x*scale-(sum(ws)+sp*scale*(len(t)-1))/2
        for c,wc in zip(t,ws):d.text((cx,y*scale),c,font=f,fill=255,anchor='lm');cx+=wc+sp*scale
    p=ROOT+f'tex/{JOB}_{name}.png';im.save(p);return p
class M:
    """質感の組み立て"""
    def __init__(s,name):
        s.m=bpy.data.materials.new(name);s.m.use_nodes=True;s.n=s.m.node_tree.nodes;s.l=s.m.node_tree.links;s.b=s.n['Principled BSDF'];s.tc=s.n.new('ShaderNodeTexCoord');s.bo=None
    def new(s,t,**k):
        o=s.n.new('ShaderNode'+t)
        for a,b in k.items():setattr(o,a,b)
        return o
    def lk(s,a,b):s.l.new(a,b)
    def set(s,**k):
        mp=dict(col='Base Color',metal='Metallic',rough='Roughness',coat='Coat Weight',coatr='Coat Roughness',spec='Specular IOR Level',emit='Emission Color',es='Emission Strength',sheen='Sheen Weight')
        for a,v in k.items():
            i=s.b.inputs[mp[a]]
            if hasattr(v,'is_output'):s.lk(v,i)
            else:i.default_value=(*v,1) if isinstance(v,tuple) else v
        return s
    def noise(s,scale,detail=6,rough=.6,stretch=(1,1,1),dist=0,vec=None):
        mp=s.new('Mapping');mp.inputs['Scale'].default_value=stretch;s.lk(vec or s.tc.outputs['Object'],mp.inputs[0]);t=s.new('TexNoise')
        for a,b in(('Scale',scale),('Detail',detail),('Roughness',rough),('Distortion',dist)):t.inputs[a].default_value=b
        s.lk(mp.outputs[0],t.inputs['Vector']);return t.outputs[0]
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
    def mix(s,f,a,b):
        t=s.new('Mix',data_type='RGBA')
        for i,v in((0,f),(6,a),(7,b)):
            if hasattr(v,'is_output'):s.lk(v,t.inputs[i])
            else:t.inputs[i].default_value=(*v,1) if isinstance(v,tuple) else v
        return t.outputs[2]
    def img(s,path):
        t=s.new('TexImage',interpolation='Cubic',extension='EXTEND');t.image=bpy.data.images.load(path);t.image.colorspace_settings.name='Non-Color';s.lk(s.tc.outputs['Generated'],t.inputs[0]);return t.outputs[0]
    def bump(s,h,strength=.3,dist=.02,invert=False):
        t=s.new('Bump',invert=invert);t.inputs['Strength'].default_value=strength;t.inputs['Distance'].default_value=dist;s.lk(h,t.inputs['Height'])
        if s.bo:s.lk(s.bo,t.inputs['Normal'])
        s.bo=t.outputs[0];s.lk(s.bo,s.b.inputs['Normal']);return s
def wood(name,a,b,scale=1.,polar=False,coat=.9):
    """polar: 木目を盤の円周に沿わせる"""
    m=M(name);vec=None;st=(.22,2.6,2.6)
    if polar:
        x=m.new('SeparateXYZ');m.lk(m.tc.outputs['Object'],x.inputs[0])
        r=m.math('SQRT',m.math('ADD',m.math('MULTIPLY',x.outputs[0],x.outputs[0],False),m.math('MULTIPLY',x.outputs[1],x.outputs[1],False),False),0.,False)
        c=m.new('CombineXYZ');m.lk(m.math('MULTIPLY',m.math('DIVIDE',x.outputs[0],r,False),2.6,False),c.inputs[0]);m.lk(m.math('MULTIPLY',m.math('DIVIDE',x.outputs[1],r,False),.22,False),c.inputs[1]);m.lk(r,c.inputs[2]);vec=c.outputs[0] # 角度を円の上の点で表すと、継ぎ目が出ない
    n=m.noise(3.2*scale,8,.62,st,1.1,vec);fine=m.noise(26*scale,4,.7,(st[0]*.35,st[1],st[2]),0,vec);g=m.math('ADD',m.math('MULTIPLY',n,.75),m.math('MULTIPLY',fine,.25))
    c=m.mix(m.ramp(g,.36,.64),a,b);c=m.mix(m.math('MULTIPLY',m.ramp(fine,.52,.7),.55),c,tuple(v*.35 for v in a));m.set(col=c,rough=.38,coat=coat,coatr=.05);m.bump(fine,.05,.01);return m.m
def brass(name='br',rough=.16,col=(.86,.60,.24)):
    m=M(name);c=m.mix(m.noise(1.8,6,.6),tuple(x*.82 for x in col),col);c=m.mix(m.math('MULTIPLY',m.ramp(m.noise(4.5,8,.7),.55,.78),.30),c,(.30,.15,.05))
    m.set(col=c,metal=1.,rough=m.math('ADD',m.math('MULTIPLY',m.noise(7,8,.75),.12),rough-.06));return m.m
def paint(name,col,rough=.24):return M(name).set(col=col,rough=rough,coat=.7,coatr=.06).m
def inlay(name,mask,base,ink):m=M(name);k=m.ramp(m.img(mask),.25,.6);m.set(col=m.mix(k,m.mix(m.noise(2.2,5,.6),tuple(x*.88 for x in base),base),ink),rough=.42,coat=.12,coatr=.15,spec=.3);m.bump(k,.12,.012,True);return m.m
def shot(name,rect=None):
    r=s.render;r.use_border=r.use_crop_to_border=bool(rect)
    if rect:x,y,w,h=rect;r.border_min_x,r.border_max_x=x/1920,(x+w)/1920;r.border_min_y,r.border_max_y=1-(y+h)/1080,1-y/1080
    r.filepath=OUT+name+'.png';bpy.ops.render.render(write_still=True)

s=reset();cam=camera()
mah=wood('mah',(.075,.017,.007),(.27,.075,.026));br=brass()

# ══ 操作盤（透過で描き、画面の下に重ねる） ══
if JOB=='rail':
    world(.22);s.render.film_transparent=True;s.render.image_settings.color_mode='RGBA'
    yy=P(0,1006)[1]-.02;box('rail',9.6,1.02,.16,(0,yy,0),mah,.05,5,.14)
    box('lb',1.3,.40,.03,(P(577,0)[0],yy,.155),inlay('lb',tex('lb',130,40,[('玉の数',MIN,23,65,20,122,3)],8),IV,INK),.01,3,.05)
    def btn(px,w,h,t,colr,ink,size,font=MIN,hh=.15,spc=0,glow=0,plate=True):
        x=P(px,0)[0]
        if plate:box('bz',w/100+.12,h/100+.12,.05,(x,yy,.15),br,.02,4,.12)
        m=M('b');k=m.img(tex('b%d'%px+t.replace(' ',''),w,h,[(t,font,size,w/2,h/2,w*.86,spc)] if t else []));m.set(col=m.mix(k,colr,ink),rough=.22,coat=1.,coatr=.04)
        if glow:m.set(emit=m.mix(k,colr,ink),es=glow)
        return box('bt',w/100,h/100,hh,(x,yy,.15),m.m,.04,5,.09)
    iv=(.74,.66,.50);bk=(.03,.018,.012);btn(740,52,52,'−',iv,bk,34,MP);btn(908,52,52,'＋',iv,bk,34,MP);btn(824,66,54,'',(.02,.018,.016),bk,38,MIN,.06)
    a=btn(1082,216,60,'SPIN',(.42,.008,.010),(.95,.80,.50),38,PLAY,.18,8);TIME=lambda t,c,i,g=0,p=False:btn(1312,184,52,t,c,i,20 if t!='STOP' else 26,PLAY,.12,1,g,p)
    t=TIME('TIMER START',(.045,.028,.02),(.50,.38,.22),0,True)
    area((-4.5,4.8,7.5),(0,0,0),1.8,950,(1.,.78,.50));area((5,5.5,7),(1,0,0),1.2,330,(1.,.70,.42));area((0,-8,7),(0,-4,0),4,260,(1.,.84,.64))
    bpy.context.view_layer.update()
    def rect(px,w,h,z):
        x=P(px,0)[0];q=[world_to_camera_view(s,cam,Vector((x+a_*w/200,yy+b_*h/200,z))) for a_ in(-1,1) for b_ in(-1,1)];X=[v.x*1920 for v in q];Y=[(1-v.y)*1080 for v in q];return[round(min(X)),round(min(Y)),round(max(X)-min(X)),round(max(Y)-min(Y))]
    R=dict(minus=rect(740,64,64,.3),plus=rect(908,64,64,.3),count=rect(824,66,54,.21),spin=rect(1082,240,84,.25),timer=rect(1312,208,76,.22),rail=[440,900,1040,130]);json.dump(R,open(OUT+'rects.json','w'));print(R)
    shot('rail',R['rail'])
    rm=lambda o:bpy.data.objects.remove(o,do_unlink=True)
    rm(a);a=btn(1082,216,60,'SPIN',(.10,.012,.012),(.40,.26,.16),38,PLAY,.10,8,0,False);shot('spin_off',R['spin'])
    rm(t);t=TIME('TIMER START',(.55,.34,.10),(.03,.015,.005),.35);shot('timer_ready',R['timer'])
    rm(t);t=TIME('STOP',(.42,.008,.010),(.95,.80,.50),.3);shot('timer_run',R['timer']);sys.exit()

# ══ 台 ══
world(.17)
f=M('felt');n1=f.noise(140,3,.7);pile=f.mix(f.noise(1.1,5,.6),(.006,.075,.040),(.011,.115,.062))
def suit(d,k,x,y,r):
    if k=='d':d.polygon([(x,y-r*1.15),(x+r*.85,y),(x,y+r*1.15),(x-r*.85,y)],fill=235);return
    if k=='h':d.ellipse([x-r,y-r*.95,x,y+r*.05],fill=235);d.ellipse([x,y-r*.95,x+r,y+r*.05],fill=235);d.polygon([(x-r*.95,y-r*.25),(x+r*.95,y-r*.25),(x,y+r)],fill=235);return
    if k=='s':d.ellipse([x-r,y-r*.25,x,y+r*.7],fill=235);d.ellipse([x,y-r*.25,x+r,y+r*.7],fill=235);d.polygon([(x-r*.93,y+r*.05),(x+r*.93,y+r*.05),(x,y-r*1.1)],fill=235)
    if k=='c':
        for a,b in((0,-.5),(-.5,.2),(.5,.2)):d.ellipse([x+a*r-r*.48,y+b*r-r*.48,x+a*r+r*.48,y+b*r+r*.48],fill=235)
    d.polygon([(x-r*.35,y+r*1.1),(x+r*.35,y+r*1.1),(x,y)],fill=235)
def layout(d,q,im):
    """盤を囲む線と TV MAGNET の文字"""
    cx,cy=960,540-CY*100
    for r,w in((452,4),(443,1.5)):d.arc([(cx-r)*q,(cy-r)*q,(cx+r)*q,(cy+r)*q],180+38,360-38,fill=235,width=int(w*q))
    ft=ImageFont.truetype(PLAY,int(50*q));tx='TV MAGNET';ws=[ft.getlength(c)+15*q for c in tx];p=-(sum(ws)-15*q)/2;R=(402)*q
    for c,w in zip(tx,ws):
        a=(p+(w-15*q)/2)/R;p+=w;t=Image.new('L',(int(100*q),)*2,0);ImageDraw.Draw(t).text((t.width/2,t.height/2),c,font=ft,fill=235,anchor='ms',)
        t=t.rotate(-math.degrees(a),resample=Image.BICUBIC);z=Image.new('L',im.size,0);z.paste(t,(int(cx*q+(R-q*4)*math.sin(a)-t.width/2),int(cy*q-(R-q*4)*math.cos(a)-t.height/2)));im.paste(235,(0,0),z)
    for a,k in((-41,'s'),(-35.5,'h'),(35.5,'d'),(41,'c')):a=math.radians(a);suit(d,k,(cx+413*math.sin(a))*q,(cy-413*math.cos(a))*q,14*q)
g=f.new('TexCoord');mp=f.new('Mapping');mp.inputs['Scale'].default_value=(1/19.2,1/10.8,1);mp.inputs['Location'].default_value=(.5,.5,0);f.lk(g.outputs['Object'],mp.inputs[0])
ti=f.new('TexImage',extension='CLIP');ti.image=bpy.data.images.load(tex('felt',1920,1080,[],2.2,layout));ti.image.colorspace_settings.name='Non-Color';f.lk(mp.outputs[0],ti.inputs[0])
k=f.math('MULTIPLY',ti.outputs[0],f.ramp(n1,.30,.5,.55,.95));f.set(col=f.mix(k,f.mix(f.math('MULTIPLY',n1,.55),pile,(.002,.03,.016)),GOLD),rough=.95,sheen=.35,spec=.15);f.bump(n1,.35,.012);f.bump(f.noise(300,2),.3,.006)
box('felt',60,40,.2,(0,0,-.2),f.m,0)
def chipmat(col):
    m=M('chip');g=m.new('TexGradient',gradient_type='RADIAL');m.lk(m.tc.outputs['Object'],g.inputs[0]);st=m.math('LESS_THAN',m.math('FRACT',m.math('MULTIPLY',g.outputs[1],6.,False)),.34)
    ln=m.new('VectorMath',operation='LENGTH');sx=m.new('Mapping');sx.inputs['Scale'].default_value=(1,1,0);m.lk(m.tc.outputs['Object'],sx.inputs[0]);m.lk(sx.outputs[0],ln.inputs[0]);R=ln.outputs['Value'];w=(.80,.77,.68)
    c=m.mix(m.math('MULTIPLY',st,m.math('GREATER_THAN',R,.285)),col,w);c=m.mix(m.math('LESS_THAN',R,.235),c,w);c=m.mix(m.math('LESS_THAN',R,.215),c,tuple(x*.55 for x in col));m.set(col=c,rough=.42,coat=.15,coatr=.2);return m.m
CH=[chipmat(c) for c in((.42,.012,.014),(.012,.05,.26),(.016,.015,.017),(.03,.20,.09))]
for x,y,q,c in((-8.5,4.75,8,0),(-7.6,4.95,5,2),(-6.75,4.7,2,1),(8.55,4.75,6,1),(7.65,4.95,9,2),(6.8,4.75,3,0),(6.0,5.0,1,3),(-6.0,5.05,1,3)):
    for i in range(q):o=cyl('chip',.37,.075,(x+rng.uniform(-.018,.018),y+rng.uniform(-.018,.018),i*.077),CH[c],.012,72,2);o.rotation_euler[2]=rng.uniform(0,6)

# ══ 盤：動かない器 ══
C=(0,CY,Z0)
rim=wood('rim',(.060,.014,.006),(.235,.062,.022),1.3,True);apron=wood('apron',(.10,.030,.010),(.36,.125,.042),1.6,True)
lathe('rim',[(3.52,0),(3.60,.10),(3.62,.40),(3.60,.50),(3.54,.565),(3.44,.59),(3.34,.575),(3.27,.54)],C,rim)
lathe('lip',[(3.28,.545),(3.255,.565),(3.225,.555),(3.21,.52),(3.20,.46)],C,br)
lathe('track',[(3.20,.46),(3.17,.425),(3.11,.405),(3.04,.40),(2.98,.395)],C,rim)
lathe('apron',[(2.98,.395),(2.70,.275),(2.46,.172)],C,apron)
lathe('ringout',[(2.462,.172),(2.45,.192),(2.425,.192),(2.405,.165),(2.402,.05)],C,br)
for i in range(8): # 玉をはじく菱形の金具
    a=(i+.5)*math.pi/4;L,W=(.17,.055) if i%2 else (.055,.17)
    r=2.74;z=.292+Z0;v=[(L,0,0),(0,W,0),(-L,0,0),(0,-W,0),(0,0,.055)];o=mesh('df',v,[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],br,(r*math.cos(a),CY+r*math.sin(a),z))
    for p in o.data.polygons:p.use_smooth=False
    o.rotation_euler=(0,-math.atan(.43),a)

# ══ 盤：回る部分 ══
rot=link(bpy.data.objects.new('rot',None));rot.location=C;inn=link(bpy.data.objects.new('inn',None));inn.location=C
def child(o,p):o.parent=p;o.location=(0,0,0);return o
PAINT={'red':(.40,.010,.012),'black':(.010,.009,.009),'green':(.008,.135,.050),'ivory':(.80,.68,.44)}
pt=paint('pt',PAINT['red']);pb=pt.node_tree.nodes['Principled BSDF'].inputs['Base Color']
child(lathe('num',[(2.385,.05),(2.385,.150),(2.375,.156),(2.02,.105),(2.0,.10)],C,pt),rot)
child(lathe('lip2',[(2.004,.098),(1.997,.110),(1.982,.110),(1.975,.098),(1.972,.0)],C,br),rot)
child(lathe('pocket',[(1.975,.02),(1.94,-.002),(1.60,-.012),(1.545,.0)],C,pt),rot)
child(lathe('lip3',[(1.548,-.01),(1.540,.098),(1.532,.112),(1.512,.112),(1.500,.10)],C,br),rot)
A=2*math.pi/N;src=None
for i in range(N):
    if not src:src=box('fret',.44,.018,.105,(0,0,0),br,.006,2);me=src.data
    o=src if i==0 else link(bpy.data.objects.new('fret',me))
    if i:bev(o,.006,2)
    o.parent=rot;a=i*A;o.location=(1.762*math.cos(a),1.762*math.sin(a),-.01);o.rotation_euler=(0,0,a)
dk=wood('dk',(.045,.011,.005),(.17,.045,.018),2.,False);lt=wood('lt',(.16,.055,.018),(.48,.19,.066),2.,False);seg={}
cone=[(1.502,.10),(1.36,.128),(.98,.205),(.62,.292),(.50,.33)]
for q in range(4): # 4回同じ形にして、90度ぶんのコマで一周させる
    for j,m in((0,dk),(1,lt)):
        if q==0:seg[j]=child(lathe('seg%d'%j,cone,C,m,24,j*math.pi/4,(j+1)*math.pi/4),inn)
        else:
            o=child(bpy.data.objects.new('seg',seg[j].data),inn);link(o);e=o.modifiers.new('e','EDGE_SPLIT');e.split_angle=math.radians(35);o.rotation_euler=(0,0,q*math.pi/2)
    for j in(0,1):
        b=box('st',.98,.016,.012,(0,0,0),br,.004,2);b.parent=inn;a=q*math.pi/2+j*math.pi/4;b.location=(1.0*math.cos(a),1.0*math.sin(a),.202);b.rotation_euler=(0,math.atan(.229),a)
plain=M('pb').set(col=(.86,.60,.24),metal=1.,rough=.13).m
child(lathe('turret',[(.52,.325),(.52,.36),(.47,.385),(.40,.39),(.30,.42),(.20,.50),(.15,.62),(.145,.74),(.19,.79),(.215,.85),(.19,.91),(.12,.95),(.085,1.0),(.10,1.05),(.115,1.10),(.09,1.155),(.04,1.18),(0,1.185)],C,plain,128),inn)
for q in range(4):
    a=q*math.pi/2;arm=lathe('arm',[(.038,0),(.032,.20),(.030,.40),(.045,.43),(.045,.45),(.03,.47)],(0,0,0),plain,40);arm.parent=inn;arm.location=(.17*math.cos(a),.17*math.sin(a),.85);arm.rotation_euler=(0,math.pi/2,a)
    b=lathe('knob',[(.0001,-.085)]+[(.085*math.cos(t),.085*math.sin(t)) for t in[math.radians(x) for x in range(-75,90,15)]]+[(.0001,.085)],(0,0,0),plain,40);b.parent=inn;b.location=(.70*math.cos(a),.70*math.sin(a),.85)

# ══ 照明（盤に光が集まる） ══
area((-4.5,5.2,7.5),(0,CY,0),1.8,900,(1.,.78,.50));area((5,5.8,7),(1,0,0),1.2,320,(1.,.70,.42));area((0,-8,7),(0,-4,0),4,190,(1.,.84,.64));spot((-1.2,-1.5,12),(0,CY,0),1500,(1.,.84,.60),40,.8,.5)
bpy.context.view_layer.update()
def around(r,z0,z1,pad=4):
    q=[world_to_camera_view(s,cam,Vector((r*math.cos(i*math.pi/90),CY+r*math.sin(i*math.pi/90),z+Z0))) for i in range(180) for z in(z0,z1)];X=[v.x*1920 for v in q];Y=[(1-v.y)*1080 for v in q]
    x,y=math.floor(min(X)/4)*4-pad,math.floor(min(Y)/4)*4-pad;return[x,y,math.ceil((max(X)+pad-x)/8)*8,math.ceil((max(Y)+pad-y)/8)*8]
RECT={'ring':around(R1,.0,.17),'inner':around(R2,.0,.12)}
json.dump({**RECT,'scale':SCALE/100,'cy':CY},open(OUT+'wheel.json','w'));print(RECT)
if JOB=='bg':shot('bg')
if JOB=='ring':
    for i in range(*(SPAN or [0,4*K])):
        c,p=list(PAINT)[i//K],i%K;pb.default_value=(*PAINT[c],1);rot.rotation_euler[2]=p*A/K;shot(f'ring_{c}_{p}',RECT['ring'])
if JOB=='inner':
    pb.default_value=(.10,.012,.012,1)
    for i in range(*(SPAN or [0,KI])):inn.rotation_euler[2]=i*math.pi/2/KI;shot(f'inner_{i:02d}',RECT['inner'])
