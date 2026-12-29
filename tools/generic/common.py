"""ダーツ・ビンゴ・シンプル（写実）の絵を描くための共通部品。Blender の Python モジュール bpy が必要。
質感と形の作り方は tools/render-casino.py（カジノ）と同じ。1 = 100px、画面の中央が原点。
作業フォルダの fonts/ に ShipporiMinchoB1-ExtraBold.ttf・PlayfairDisplay[wght].ttf・MPLUS1p-Black.ttf（Google Fonts）を置く"""
import bpy,math,os,random,sys
from mathutils import Vector
from PIL import Image,ImageDraw,ImageFont
ROOT=os.path.abspath(sys.argv[1])+'/';ARGS=sys.argv[2:];DRAFT='draft' in ARGS
NAME=os.path.splitext(os.path.basename(sys.argv[0]))[0];OUT=ROOT+'out/'+NAME+'/';HDR=bpy.utils.resource_path('LOCAL')+'/datafiles/studiolights/world/'
MIN=ROOT+'fonts/ShipporiMinchoB1-ExtraBold.ttf';MP=ROOT+'fonts/MPLUS1p-Black.ttf';PLAY=ROOT+'fonts/PlayfairDisplay[wght].ttf'
for d in(ROOT+'tex',OUT):os.makedirs(d,exist_ok=True)
rng=random.Random(7)
def P(x,y,z=0):return((x-960)/100,(540-y)/100,z)
def reset(spp=90,pct=100):
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles;c.device='CPU'
    c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.samples=int(os.environ.get('SPP',14 if DRAFT else spp));c.use_adaptive_sampling=True;c.adaptive_threshold=.1 if DRAFT else .025
    c.max_bounces=7;c.caustics_reflective=c.caustics_refractive=False;c.sample_clamp_indirect=4
    s.render.resolution_x,s.render.resolution_y=1920,1080;s.render.resolution_percentage=50 if DRAFT else pct
    s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.render.use_persistent_data=True;return s
def link(o):bpy.context.collection.objects.link(o);return o
def rm(o):bpy.data.objects.remove(o,do_unlink=True)
def camera(lens=50,cy=540,tilt=0,target=(0,0,0)):
    """z=0 の面で 1 = 100px。cy の高さが光軸に来るように、画角をずらす（盤を回しても形が変わらない）"""
    cd=bpy.data.cameras.new('c');o=link(bpy.data.objects.new('c',cd));cd.lens=lens;cd.sensor_width=36;d=19.2*lens/36;t=math.radians(tilt);y=(540-cy)/100
    o.location=(target[0],target[1]+y-math.sin(t)*d,target[2]+math.cos(t)*d);o.rotation_euler=(t,0,0);cd.shift_y=-y/19.2;bpy.context.scene.camera=o;return o
def world(strength,rotz=60,tint=(1.,.86,.70),hdr='interior'):
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;n=w.node_tree.nodes;l=w.node_tree.links
    e=n.new('ShaderNodeTexEnvironment');e.image=bpy.data.images.load(HDR+hdr+'.exr');m=n.new('ShaderNodeMapping');tc=n.new('ShaderNodeTexCoord');m.inputs['Rotation'].default_value=(0,0,math.radians(rotz))
    l.new(tc.outputs['Generated'],m.inputs[0]);l.new(m.outputs[0],e.inputs[0]);bg=n['Background'];bg.inputs[1].default_value=strength
    x=n.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;l.new(e.outputs[0],x.inputs[6]);x.inputs[7].default_value=(*tint,1);l.new(x.outputs[2],bg.inputs[0])
def aim(o,loc,to):o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return link(o)
def area(loc,to,size,power,color,sy=None):
    d=bpy.data.lights.new('a','AREA');d.energy=power;d.color=color;d.size=size
    if sy:d.shape='RECTANGLE';d.size_y=sy
    return aim(bpy.data.objects.new('a',d),loc,to)
def spot(loc,to,power,color,angle,blend=.5,r=.2):d=bpy.data.lights.new('s','SPOT');d.energy=power;d.color=color;d.spot_size=math.radians(angle);d.spot_blend=blend;d.shadow_soft_size=r;return aim(bpy.data.objects.new('s',d),loc,to)
def mesh(name,v,f,mat=None,loc=(0,0,0)):
    m=bpy.data.meshes.new(name);m.from_pydata([tuple(map(float,a)) for a in v],[],f);m.update();o=link(bpy.data.objects.new(name,m));o.location=loc
    if mat:m.materials.append(mat)
    for p in m.polygons:p.use_smooth=True
    return o
def bev(o,w,seg=4):b=o.modifiers.new('b','BEVEL');b.width=w;b.segments=seg;b.limit_method='ANGLE';b.angle_limit=math.radians(40);b.harden_normals=True;return o
def prism(name,pts,d,loc,mat,bv,seg=4):
    n=len(pts);o=mesh(name,[(x,y,0) for x,y in pts]+[(x,y,d) for x,y in pts],[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],mat,loc)
    return bev(o,bv,seg) if bv else o
def rrect(w,h,c):return[(cx+c*math.cos(math.radians(a0+k*90/8)),cy+c*math.sin(math.radians(a0+k*90/8))) for cx,cy,a0 in((w/2-c,h/2-c,0),(-w/2+c,h/2-c,90),(-w/2+c,-h/2+c,180),(w/2-c,-h/2+c,270)) for k in range(9)]
def box(name,w,h,d,loc,mat,bv=.03,seg=4,corner=0):return prism(name,rrect(w,h,corner) if corner else [(w/2,h/2),(-w/2,h/2),(-w/2,-h/2),(w/2,-h/2)],d,loc,mat,bv,seg)
def cyl(name,r,d,loc,mat,bv=.03,n=128,seg=4,a=0):return prism(name,[(r*math.cos(2*math.pi*i/n+a),r*math.sin(2*math.pi*i/n+a)) for i in range(n)],d,loc,mat,bv,seg)
def lathe(name,prof,loc,mat,n=256):
    """回転体"""
    k=len(prof);v=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z) for i in range(n) for r,z in prof]
    f=[(i*k+q,i*k+q+1,(i+1)%n*k+q+1,(i+1)%n*k+q) for i in range(n) for q in range(k-1)]
    o=mesh(name,v,f,mat,loc);e=o.modifiers.new('e','EDGE_SPLIT');e.split_angle=math.radians(35);return o
def tube(name,pts,r,mat,cyclic=False,res=8):
    """針金・管"""
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=res//2;c.use_fill_caps=True;sp=c.splines.new('POLY');sp.points.add(len(pts)-1)
    for p,q in zip(sp.points,pts):p.co=(*q,1)
    sp.use_cyclic_u=cyclic;sp.use_smooth=True;c.materials.append(mat);return link(bpy.data.objects.new(name,c))
def tex(name,w,h,items,scale=5,fn=None):
    """items: (文字,書体,大きさ,x,y[,字間])"""
    im=Image.new('L',(int(w*scale),int(h*scale)),0);d=ImageDraw.Draw(im)
    if fn:fn(d,scale,im)
    for it in items:
        t,fo,s,x,y=it[:5];sp=it[5] if len(it)>5 else 0;f=ImageFont.truetype(fo,int(s*scale))
        if fo==PLAY:f.set_variation_by_axes([800])
        ws=[f.getlength(c) for c in t];cx=x*scale-(sum(ws)+sp*scale*(len(t)-1))/2
        for c,wc in zip(t,ws):d.text((cx,y*scale),c,font=f,fill=255,anchor='lm');cx+=wc+sp*scale
    p=ROOT+f'tex/{NAME}_{name}.png';im.save(p);return p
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
        mp=dict(col='Base Color',metal='Metallic',rough='Roughness',coat='Coat Weight',coatr='Coat Roughness',spec='Specular IOR Level',emit='Emission Color',es='Emission Strength',sheen='Sheen Weight',sss='Subsurface Weight',aniso='Anisotropic')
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
    def img(s,path,vec=None,color=False):
        t=s.new('TexImage',interpolation='Cubic',extension='EXTEND');t.image=bpy.data.images.load(path)
        if not color:t.image.colorspace_settings.name='Non-Color'
        s.lk(vec or s.tc.outputs['Generated'],t.inputs[0]);return t.outputs[0]
    def bump(s,h,strength=.3,dist=.02,invert=False):
        t=s.new('Bump',invert=invert);t.inputs['Strength'].default_value=strength;t.inputs['Distance'].default_value=dist;s.lk(h,t.inputs['Height'])
        if s.bo:s.lk(s.bo,t.inputs['Normal'])
        s.bo=t.outputs[0];s.lk(s.bo,s.b.inputs['Normal']);return s
def wood(name,a,b,scale=1.,coat=.9,vertical=False,rough=.38):
    m=M(name);st=(2.6,.22,2.6) if vertical else (.22,2.6,2.6)
    ob=m.new('ObjectInfo');v=m.new('VectorMath',operation='ADD');m.lk(m.tc.outputs['Object'],v.inputs[0]);k=m.new('VectorMath',operation='SCALE');m.lk(ob.outputs['Location'],k.inputs[0]);k.inputs['Scale'].default_value=3.7;m.lk(k.outputs[0],v.inputs[1]) # 板ごとに木目を変える
    n=m.noise(3.2*scale,8,.62,st,1.1,v.outputs[0]);fine=m.noise(26*scale,4,.7,tuple(x*(.35 if x<1 else 1) for x in st),0,v.outputs[0]);g=m.math('ADD',m.math('MULTIPLY',n,.75),m.math('MULTIPLY',fine,.25))
    c=m.mix(m.ramp(g,.36,.64),a,b);c=m.mix(m.math('MULTIPLY',m.ramp(fine,.52,.7),.55),c,tuple(v*.35 for v in a));m.set(col=c,rough=rough,coat=coat,coatr=.08);m.bump(fine,.08,.01);return m.m
def brass(name='br',rough=.16,col=(.86,.60,.24)):
    m=M(name);c=m.mix(m.noise(1.8,6,.6),tuple(x*.82 for x in col),col);c=m.mix(m.math('MULTIPLY',m.ramp(m.noise(4.5,8,.7),.55,.78),.30),c,(.30,.15,.05))
    m.set(col=c,metal=1.,rough=m.math('ADD',m.math('MULTIPLY',m.noise(7,8,.75),.12),rough-.06));return m.m
def inlay(name,mask,base,ink):m=M(name);k=m.ramp(m.img(mask),.25,.6);m.set(col=m.mix(k,m.mix(m.noise(2.2,5,.6),tuple(x*.88 for x in base),base),ink),rough=.42,coat=.12,coatr=.15,spec=.3);m.bump(k,.12,.012,True);return m.m
def shot(name,rect=None,alpha=False):
    s=bpy.context.scene;r=s.render;r.film_transparent=alpha;r.image_settings.file_format='PNG';r.image_settings.color_mode='RGBA' if alpha else 'RGB';r.use_border=r.use_crop_to_border=bool(rect)
    if rect:x,y,w,h=rect;r.border_min_x,r.border_max_x=x/1920,(x+w)/1920;r.border_min_y,r.border_max_y=1-(y+h)/1080,1-y/1080
    r.filepath=OUT+name+'.png';bpy.ops.render.render(write_still=True)
def curve(name='lut'):
    """AgX の明るさの曲線。画面の側で同じ色にするため、灰色 2^-10〜2^6 を変換して書き出す"""
    im=bpy.data.images.new('l',256,1,float_buffer=True,alpha=False);im.pixels=[v for i in range(256) for v in((2**(-10+16*i/255),)*3+(1,))];p=OUT+name+'.png';s=bpy.context.scene;s.render.image_settings.file_format='PNG';im.save_render(p,scene=s)
    print('LUT',list(Image.open(p).convert('L').getdata()))
def light(name,rect,gain=1.):
    """白い板に当たる光だけを取り出す。画面の側で盤の絵に掛ける。暗い所が粗くならないよう、平方根で書き出す"""
    import numpy as np
    s=bpy.context.scene;f=s.render.image_settings;shot_=OUT+name+'.exr';x,y,w,h=rect;r=s.render;r.film_transparent=False;r.use_border=r.use_crop_to_border=True
    r.border_min_x,r.border_max_x=x/1920,(x+w)/1920;r.border_min_y,r.border_max_y=1-(y+h)/1080,1-y/1080
    f.file_format='OPEN_EXR';f.color_mode='RGB';r.filepath=shot_;bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load(shot_);a=np.array(im.pixels[:]).reshape(im.size[1],im.size[0],-1)[::-1,:,:3]*gain;print('LIGHT',name,'max',a.max(),'mean',a.mean(axis=(0,1)))
    Image.fromarray((np.sqrt(np.clip(a,0,1))*255+.5).astype('uint8')).save(OUT+name+'.png');os.remove(shot_)
def hide(*keep):
    """写さないが、光と映り込みには残す"""
    for o in bpy.data.objects:
        if o.type in('MESH','CURVE'):o.visible_camera=o.name.split('.')[0] in keep
