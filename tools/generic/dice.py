"""サイコロ（写実）の台を描く。使い方: python dice.py <作業フォルダ> <bg|env> [draft]
  bg   木とフェルトのトレイ → bg.png     env 部屋の映り込み（正距円筒） → env.png と、カメラ・光の値 cam.json
サイコロそのものは、転がり方が毎回変わるので dice.html が描く"""
from common import *
import json
JOB=ARGS[0];s=reset(90,133 if JOB=='bg' else 100);EL=math.radians(58);D=21.;TG=Vector((0,-.25,.3));cd=bpy.data.cameras.new('c');cam=link(bpy.data.objects.new('c',cd));cd.lens=50;cd.sensor_width=36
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
