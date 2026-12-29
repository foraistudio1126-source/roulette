"""ビアポンの絵を描く。使い方: python pong.py <作業フォルダ> <bg|cup|ball> [draft] [from to]
  bg   台と部屋 → bg.png     cup  台の上のカップ。置く場所ごとに見え方が変わるので、3列×横9か所の27枚 → cup_<列>_<横>.png
  ball 玉 → ball.png          どれでも、画面の側で位置を計算するためのカメラの値と切り抜きの場所を cam.json に書く
1 = カップの口の半径 .80。奥の列から 0,1,2。横は、カップ1個分の半分ずつ -4〜4"""
from common import *
from props import *
from bpy_extras.object_utils import world_to_camera_view
import json
JOB=ARGS[0];SPAN=[int(a) for a in ARGS[1:] if a.isdigit()]
s=reset(80);s.cycles.adaptive_threshold=.04;EL=math.radians(42);D=20.3;TG=Vector((0,-.1,1.15));cd=bpy.data.cameras.new('c');cam=link(bpy.data.objects.new('c',cd));cd.lens=50;cd.sensor_width=36
cam.location=TG+Vector((0,-math.cos(EL)*D,math.sin(EL)*D));cam.rotation_euler=(math.pi/2-EL,0,0);s.camera=cam;bpy.context.view_layer.update()
def scr(v):q=world_to_camera_view(s,cam,Vector(v));return[q.x*1920,(1-q.y)*1080]
ROW=[2.5,0,-2.5];PX=1.0;rects={}
for r in range(3):
    for i in range(-4,5):x,y=scr((i*PX,ROW[r],1.0));k=1.+.07*(r-1);rects[f'{r}_{i+4}']=[round(x-250*k),round(y-250*k),round(500*k),round(500*k)]
json.dump(dict(pos=list(cam.location),el=EL,f=50/36*1920,row=ROW,pitch=PX,rects=rects),open(OUT+'cam.json','w'))
world(.32,30,(1.,.84,.66))
def lights():area((-7,1,12),(0,0,1),2.2,2300,(1.,.84,.62));area((8,3,10),(0,0,1),2.6,900,(.70,.80,1.));area((0,-10,9),(0,-1,1),4,620,(1.,.88,.74));area((0,9,6),(0,1,1),5,500,(1.,.62,.34))
lights()
tb=M('tb');n=tb.noise(1.1,6,.6);tb.set(col=tb.mix(n,(.006,.022,.075),(.010,.036,.115)),rough=tb.math('ADD',.46,tb.math('MULTIPLY',tb.noise(5,8,.7),.18)),coat=.0,spec=.22);top=box('top',19,30,.35,(0,-9.4,-.35),tb.m,.05)
if JOB=='bg':
    wh=M('ln').set(col=(.78,.78,.75),rough=.5).m
    for x in(-8.9,8.9):box('ln',.12,29,.006,(x,-9.4,0),wh,0)
    box('ln',17.9,.12,.006,(0,5.0,0),wh,0);box('ln',.09,29,.005,(0,-9.4,0),wh,0)
    lathe('ln',[(2.3,.0),(2.3,.006),(2.2,.006),(2.2,.0)],(0,-9.2,0),wh)
    al=M('al').set(col=(.70,.71,.73),metal=1.,rough=.28).m;box('rim',19.25,.14,.42,(0,5.67,-.38),al,.03,3)
    # 奥の部屋：木の壁と、ぼけた電球
    box('wall',60,.3,30,(0,19,-14),wood('wl',(.030,.014,.008),(.10,.045,.022),.4,.1),0);box('fl',60,60,.2,(0,0,-9),wood('fl',(.04,.02,.01),(.13,.065,.03),.4,.2),0)
    cols=[(1.,.56,.20),(1.,.72,.38),(1.,.40,.14),(.40,.62,1.),(1.,.30,.34)]
    for j in range(5):
        for i in range(-16,17):
            x=i*1.15+rng.uniform(-.2,.2);z=-4.2+j*1.75+.55*math.cos(i*.42+j*1.3)
            m=M('bl');c=cols[rng.choice([0,0,1,1,2,3,4])];m.set(col=c,emit=c,es=rng.uniform(10,26));lathe('bl',[(.0001,-.10),(.07,-.07),(.10,0),(.07,.07),(.0001,.10)],(x,16+j*.4,z),m.m,16)
    cd.dof.use_dof=True;cd.dof.focus_distance=D+.3;cd.dof.aperture_fstop=.12
    curve();shot('bg')
if JOB=='cup':
    s.cycles.samples=min(s.cycles.samples,64);s.render.resolution_percentage=100 if DRAFT else 150;E=cup((0,0,0),1.,n=160);hide('cup');top.visible_camera=True;top.is_shadow_catcher=True;i=0
    for k,R_ in rects.items():
        if SPAN and not SPAN[0]<=i<SPAN[1]:i+=1;continue
        i+=1;r,c=map(int,k.split('_'))
        for o in E:o.location=((c-4)*PX,ROW[r],0)
        shot('cup_'+k,R_,True)
if JOB=='ball':
    s.render.resolution_percentage=200;b=pingpong((0,0,1.6),.34);hide('ball');x,y=scr((0,0,1.6));shot('ball',[round(x)-60,round(y)-60,120,120],True)
