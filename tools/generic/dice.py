"""サイコロ（写実）の台を描く。使い方: python dice.py <作業フォルダ> <bg|env> [draft]
  bg   木と布のトレイ → bg.png と、カメラの値 cam.json     env 部屋の映り込み（正距円筒） → env.png
サイコロそのものは、転がり方が毎回変わるので dice.html が描く"""
from common import *
import json
JOB=ARGS[0];s=reset(90);EL=math.radians(58);D=21.;TG=Vector((0,-.25,.3));cd=bpy.data.cameras.new('c');cam=link(bpy.data.objects.new('c',cd));cd.lens=50;cd.sensor_width=36
cam.location=TG+Vector((0,-math.cos(EL)*D,math.sin(EL)*D));cam.rotation_euler=(math.pi/2-EL,0,0);s.camera=cam
json.dump(dict(pos=list(cam.location),el=EL,f=50/36*1920),open(OUT+'cam.json','w'))
world(.38,60,(1.,.88,.74))
area((-6,5,11),(0,0,0),2.0,2100,(1.,.86,.66));area((8,3,9),(0,0,0),2.4,620,(.76,.86,1.));area((0,-10,8),(0,-1,0),4,420,(1.,.90,.78))
if JOB=='env': # 鏡の玉ではなく、原点に置いた全天カメラで、照明ごと写す
    cd.type='PANO'
    try:cd.panorama_type='EQUIRECTANGULAR'
    except Exception:cd.cycles.panorama_type='EQUIRECTANGULAR'
    cam.location=(0,0,.9);cam.rotation_euler=(math.pi/2,0,0);s.render.resolution_x,s.render.resolution_y=1024,512
    # 面の照明はカメラに写らないので、同じ場所に光る板を置く
    for o in[o for o in bpy.data.objects if o.type=='LIGHT']:
        d=o.data;e=d.energy/(math.pi*d.size**2)*.32;m=M('em').set(col=(0,0,0),emit=tuple(d.color),es=e).m;h=d.size/2;q=mesh('em',[(-h,-h,0),(h,-h,0),(h,h,0),(-h,h,0)],[(0,1,2,3)],m);q.matrix_world=o.matrix_world.copy()
    fe=M('fe').set(col=(.10,.012,.016),rough=1.).m;box('fl',60,60,.1,(0,0,-.1),fe,0)
    import numpy as np
    r=s.render;f=r.image_settings;f.file_format='OPEN_EXR';f.color_mode='RGB';r.resolution_percentage=100;r.filepath=OUT+'env.exr';bpy.ops.render.render(write_still=True);im=bpy.data.images.load(OUT+'env.exr');a=np.array(im.pixels[:]).reshape(im.size[1],im.size[0],-1)[::-1,:,:3];print('LIGHT env',a.max(),a.mean(axis=(0,1)))
    Image.fromarray((np.clip(a/16,0,1)**.25*255+.5).astype('uint8')).save(OUT+'env.png');os.remove(OUT+'env.exr')
if JOB=='bg':
    ft=M('felt');n=ft.noise(120,3,.7);ft.set(col=ft.mix(ft.noise(.8,5,.6),(.075,.005,.010),(.130,.010,.018)),rough=1.,sheen=.06,spec=.04);ft.bump(n,.4,.012);box('in',12.4,7.6,.1,(0,0,-.1),ft.m,0)
    wn=wood('wn',(.050,.018,.008),(.20,.080,.032),.9);wv=wood('wv',(.050,.018,.008),(.20,.080,.032),.9,vertical=True);br=brass()
    for y in(-1,1):box('fr',13.9,.75,1.25,(0,y*4.17,-.2),wn,.12,6)
    for x in(-1,1):box('fr',.75,7.62,1.25,(x*6.57,0,-.2),wv,.12,6)
    for y in(-1,1):box('br',12.4,.035,.02,(0,y*4.17,1.052),br,.008,2)
    for x in(-1,1):box('br',.035,8.3,.02,(x*6.57,0,1.053),br,.008,2)
    for x in(-1,1):
        for y in(-1,1):box('bc',1.0,1.0,.06,(x*6.52,y*4.12,1.05),br,.02,3,.1);cyl('bc',.09,.05,(x*6.52,y*4.12,1.11),br,.02,24,3)
    box('tb',40,30,.3,(0,0,-.5),wood('tb',(.022,.010,.006),(.075,.034,.018),.6,.5),0)
    curve();shot('bg')
