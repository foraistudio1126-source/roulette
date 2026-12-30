"""磁台の二次元版・写実（stage-2d/steel.js）の画像を Blender Cycles で描き出す。材質・照明・カメラは磁砲の写実（render-steel.py）と同じ。
使い方: OUT=<PNGのフォルダ> FONTS=<フォントの置き場所> python tools/render-stage-2d.py [magnet flip spin mount plate tag btn beam]
  → python tools/pack-stage.py <PNGのフォルダ> steel/stage で WebP にまとめる
必要: Python 3.13, bpy 5.3, pillow / BIZ UDGothic Bold, Dela Gothic One, Oswald。PCT=50 のように付けると小さく試し描きする
磁石の半径は 1.5（画面で 150px）。影は、見えない壁（shadow catcher）に落として、絵といっしょに透過 PNG に入れる"""
import os,sys
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'render-steel.py')).read()
exec(src[:src.index("THEME=os.environ")]) # 部品・材質の関数と、カメラの設定
PARTS=sys.argv[1:] or ['magnet','flip','spin','mount','plate','tag','btn','beam'];PCT=int(os.environ.get('PCT','100'));os.makedirs(OUT,exist_ok=True)
R=1.5;AY=.07*R;IN=.44*R;LEG=(.78-.07)*R;END=(.78+.36-.07)*R # U字の寸法は stage-2d.html の U と同じ
r=s.render;r.film_transparent=True;r.image_settings.color_mode='RGBA'
area((-8.5,6.5,6.2),(0,0,0),1.4,1500,(1.,.80,.56));area((9,-3,8),(0,-1,0),5,260,(.55,.72,1.));area((-3,-8,7),(0,-3,0),3,160,(1.,.9,.8));world('city.exr',.22,40);DAY=[o for o in s.objects if o.type=='LIGHT']
wall=box('wall',40,30,.2,(0,0,-.2),simple('wall',col=(.10,.105,.11),rough=.9,spec=0.),0);wall.is_shadow_catcher=True
steel=rusty('steel',(.36,.36,.37),.12,.34).m;dark=rusty('dark',(.05,.052,.055),.25,.45,brushed=False).m;bolt=rusty('bolt',(.33,.32,.31),.25,.35,3,False).m
def hexbolt(x,y,z,q=.085,par=None):
    l=[cyl('w',q*1.45,.02,(x,y,z),bolt,.006,40),cyl('h',q,.075*q/.085,(x,y,z+.02),bolt,.014*q/.085,6,3,rng.uniform(0,1))]
    if par:
        for o in l:o.parent=par
    return l
def proj(p):
    bpy.context.view_layer.update();q=world_to_camera_view(s,s.camera,Vector(p));return q.x*1920,(1-q.y)*1080
def shoot(name,cx,cy,w,h,pct=100,spp=64,z=0):
    """高さ z の点 (cx,cy) が真ん中に来るように、w×h（1920 幅の px）を描く"""
    x,y=proj((cx,cy,z));k=(proj((cx+1,cy,z))[0]-x)/100;print('SCALE',name,round(k,4));w,h=w*k,h*k # どの高さの物も、1 = 100px の倍率にそろえる
    x0,y0=x-w/2,y-h/2;r.resolution_percentage=max(10,round(pct*PCT/100));s.cycles.samples=max(12,spp*PCT//100)
    r.use_border=r.use_crop_to_border=True;r.border_min_x=x0/1920;r.border_max_x=(x0+w)/1920;r.border_min_y=1-(y0+h)/1080;r.border_max_y=1-y0/1080
    r.filepath=OUT+name+'.png';bpy.ops.render.render(write_still=True);print('DONE',name,flush=True)
def hide(l,v=True):
    for o in l:o.hide_render=v
if {'magnet','flip','spin'}&set(PARTS):
    # ---------- U字の磁石
    N=64;T=.46;pts=[(R*math.cos(math.pi*k/N),AY+R*math.sin(math.pi*k/N)) for k in range(N+1)]+[(-R,-END),(-IN,-END)]+[(-IN*math.cos(math.pi*k/N),AY+IN*math.sin(math.pi*k/N)) for k in range(N+1)]+[(IN,-END),(R,-END)]
    # 塗りの境目で面を分けたいので、赤・青・鉄を材質の中で塗り分ける
    W=2*R;Hh=R+AY+END;U=600/W
    def letters(back):
        im=Image.new('L',(int(W*U),int(Hh*U)));d=ImageDraw.Draw(im);f=ImageFont.truetype(DELA,int(.62*U));y=(R+AY+LEG*.68)*U
        for t,x in(('N',-.72*R),('S',.72*R)):
            g=Image.new('L',(int(.9*U),int(.9*U)));ImageDraw.Draw(g).text((.45*U,.45*U),t,font=f,fill=255,anchor='mm')
            if back:g=g.transpose(Image.FLIP_LEFT_RIGHT)
            im.paste(g,(int((x+W/2-.45)*U),int(y-.45*U)))
        p=TMP+('b' if back else 'f')+'.png';im.save(p);return p
    m=M('mag');xyz=m.new('SeparateXYZ');m.lk(m.tc.outputs['Object'],xyz.inputs[0]);nz=m.new('SeparateXYZ');m.lk(m.tc.outputs['Normal'],nz.inputs[0])
    c=m.mix(m.ramp(xyz.outputs[0],-.004,.004),(.50,.018,.016),(.012,.065,.32))
    dirt=m.ramp(m.noise(1.8,8,.7),.42,.75);c=m.mix(m.math('MULTIPLY',dirt,.5),c,m.mix(.75,c,(.03,.02,.012)))
    k=m.mix(m.ramp(nz.outputs[2],-.1,.1),m.img(letters(True)),m.img(letters(False)));k=m.math('MULTIPLY',k,m.ramp(m.math('ABSOLUTE',nz.outputs[2],0,False),.8,.95))
    c=m.mix(m.math('MULTIPLY',k,m.ramp(m.noise(14,6,.75),.30,.38)),c,(.78,.74,.66))
    e=m.edge(.07,5);ch=m.ramp(m.math('ADD',m.math('MULTIPLY',e,.55),m.math('MULTIPLY',m.noise(7,8,.75),.8)),.63,.67)
    c=m.mix(ch,c,m.mix(m.ramp(m.noise(11,5),.45,.6),(.42,.41,.40),(.13,.045,.018)))
    tip=m.ramp(xyz.outputs[1],-LEG-.012,-LEG+.012,1,0) # 先は磨いた鉄
    sc=m.noise(4,4,.8,(60,1,1));bare=m.mix(m.noise(3,6,.6),(.42,.42,.43),(.66,.66,.66));st=m.ramp(m.noise(4,8,.75),.60,.72);bare=m.mix(m.math('MULTIPLY',st,.8),bare,(.16,.06,.025))
    lip=m.math('MULTIPLY',m.ramp(xyz.outputs[1],-LEG-.05,-LEG-.02),m.ramp(xyz.outputs[1],-LEG+.0,-LEG+.03,1,0))
    m.set(col=m.mix(m.math('MULTIPLY',lip,.8),m.mix(tip,c,bare),(.02,.018,.016)),metal=m.mix(tip,m.math('MULTIPLY',ch,.85),m.math('SUBTRACT',1.,m.math('MULTIPLY',st,.8))),rough=m.mix(tip,m.math('ADD',m.math('MULTIPLY',m.noise(5,6),.25),.24),m.math('ADD',m.math('MULTIPLY',sc,.3),.18)),coat=m.math('MULTIPLY',m.math('SUBTRACT',1.,tip),.18),coatr=.22)
    m.bump(ch,.35,.012,True);m.bump(m.noise(22,3),.06,.02);m.bump(lip,.5,.02,True)
    n=len(pts);v=[(x,y,-T/2) for x,y in pts]+[(x,y,T/2) for x,y in pts];f=[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mag=bev(mesh('mag',v,f,m.m),.05,5)
    ax=bpy.data.objects.new('axis',None);bpy.context.collection.objects.link(ax);mag.parent=ax;Z0=.86
    BO=[]
    for a in(-38,38):
        BO+=hexbolt(.72*R*math.sin(math.radians(a)),AY+.72*R*math.cos(math.radians(a)),T/2,.085,ax);l=hexbolt(.72*R*math.sin(math.radians(a)),AY+.72*R*math.cos(math.radians(a)),0,.085,ax)
        for o in l:o.rotation_euler=(0,math.pi,0);o.location[2]=-T/2-(.02 if o.name[0]=='h' else 0)
        BO+=l
    def pose(z=0,flip=0):
        ax.rotation_euler=(0,math.radians(flip),-math.radians(z));ax.location=(0,0,Z0+abs(math.sin(math.radians(flip)))*1.15)
    if 'magnet' in PARTS:
        pose();shoot('rest0',0,0,580,580,150,64,Z0);pose(0,180);shoot('rest1',0,0,580,580,150,64,Z0)
    if 'flip' in PARTS:
        for i in range(1,18):pose(0,10*i);shoot('flip_%02d'%i,0,0,580,580,80,32,Z0)
    if 'spin' in PARTS:
        for i in range(36):pose(10*i);shoot('spin_%02d'%i,0,0,580,580,80,32,Z0)
    hide([mag]+BO)
if 'mount' in PARTS:
    # ---------- 磁石を支える電磁石の胴と、上へ伸びるケーブル
    lathe('base',[(0,0),(1.40,0),(1.42,.03),(1.42,.10),(1.39,.13),(0,.13)],(0,0,0),dark)
    lathe('shell',[(.98,.13),(.98,.47),(1.0,.50),(1.22,.50),(1.25,.47),(1.25,.13)],(0,0,0),steel)
    cu=M('cu');cu.set(col=cu.mix(cu.noise(6),(.62,.20,.075),(.83,.36,.17)),metal=1.,rough=.24);cu=cu.m
    for k in range(5):torus('cu',.80+k*.037,.021,(0,0,.44),cu,200,10)
    cyl('cufill',.98,.30,(0,0,.13),dark,0);cyl('hub',.72,.50,(0,0,.05),dark,.03)
    for k in range(12):
        a=math.radians(15+30*k);hexbolt(1.115*math.cos(a),1.115*math.sin(a),.50,.05)
    rub=simple('rub',col=(.012,.012,.013),rough=.55)
    def cable(pts,q,mat):
        cu_=bpy.data.curves.new('cb','CURVE');cu_.dimensions='3D';cu_.bevel_depth=q;cu_.bevel_resolution=6;sp=cu_.splines.new('NURBS');sp.points.add(len(pts)-1)
        for p,w in zip(sp.points,pts):p.co=(*w,1)
        sp.use_endpoint_u=True;sp.order_u=4;o=bpy.data.objects.new('cb',cu_);cu_.materials.append(mat);bpy.context.collection.objects.link(o);return o
    keep=[o for o in s.objects if o.type=='MESH']
    for i,d in enumerate((1,-1)):
        l=[box('term',.56,.42,.32,(d*.55,1.36,0),dark,.03,rot=-d*.38)]
        for off in(-.09,.09):l.append(cable([(d*.58+off,1.45,.17),(d*.75+off,1.95,.2),(d*1.15+off*1.6,2.5,.1),(d*.95-off*1.2,3.2,.09),(d*.62+off,3.9,.09),(d*.7+off,5.2,.09)],.075,rub))
        shoot('mount%d'%i,0,1.35,560,700,130,48,.3);hide(l)
    hide([o for o in s.objects if o.type in('MESH','CURVE') and o is not wall])
if 'plate' in PARTS:
    # ---------- お題の鉄板。横に長く描いて、画面側で大きさに合わせて切り貼りする
    for n_,cl in(('idle',(.60,.60,.56)),('atari',(.80,.40,.012)),('hazure',(.16,.165,.17))):
        for v_ in range(2):
            OFF=(v_*7.3+.4,v_*3.1,0);b4=set(s.objects);box('plate',6.0,2.6,.13,(0,0,.06),painted('pl',cl,None,chip=.42,rough=.40,sc=1.3),.022,4,.07);OFF=(0,0,0)
            for sx in(-1,1):
                for sy in(-1,1):hexbolt(2.82*sx,1.12*sy,.19,.05)
            shoot(f'plate_{n_}{v_}',0,0,680,340,160,48,.19);hide(set(s.objects)-b4)
if 'tag' in PARTS:
    # ---------- 名前の札。磁石の上に浮いているので、影は少し離れて落ちる
    b4=set(s.objects);box('tag',3.7,.90,.1,(0,0,.22),painted('tag',(.075,.080,.086),tex('tg',370,90,[],6,fn=lambda d,sc,im:d.rounded_rectangle([7*sc,7*sc,363*sc,83*sc],radius=4*sc,outline=255,width=int(1.6*sc))),(.70,.68,.60),.40,.36),.02,4,.05)
    for sx in(-1.66,1.66):hexbolt(sx,0,.32,.05)
    shoot('tag',0,0,450,170,200,48,.32);hide(set(s.objects)-b4)
if 'btn' in PARTS:
    # ---------- 画面のボタン（磁砲の操作盤の釦と同じ）。kit.css で四隅を残して引き伸ばす
    blk=simple('blk',col=(.02,.02,.021),rough=.35);chrome=simple('chr',col=(.75,.75,.76),metal=1.,rough=.16)
    for n_,cl_,em in(('dark',(.035,.035,.038),0),('red',(.62,.02,.014),.35),('amber',(.80,.40,.012),.3)):
        for d in(0,1):
            b4=set(s.objects);box('bz',2.4,.9,.06,(0,0,0),chrome,.02,4,.1);m=simple('b_'+n_,col=cl_,rough=.28,coat=.4,coatr=.1)
            if em:m.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=(*cl_,1);m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=em
            box('bt',2.28,.78,.17,(0,0,-.085 if d else 0),m,.035,5,.07);shoot(f'btn_{n_}{d}',0,0,280,130,100,64,.1);hide(set(s.objects)-b4)
if 'beam' in PARTS:
    # ---------- 回転灯の光だけを当てた壁（加算で重ねる）。ランプは画面の外の左上・右上
    r.film_transparent=False;r.image_settings.color_mode='RGB';wall.hide_render=True;hide(DAY);wk=bpy.data.worlds.new('k');wk.color=(0,0,0);s.world=wk;fm=rusty('floor2',(.10,.105,.11),.20,.46,.8).m
    for ix in range(-3,3):
        for iy in range(-2,3):box('fl',6.385,5.585,.3,(ix*6.4+3.2+(0 if iy%2 else 2.1),iy*5.6-.9,-.3+rng.uniform(-.012,.012)),fm,.02,2)
    sp=[]
    for X in(-9.9,9.9):
        d=bpy.data.lights.new('bm','SPOT');d.energy=5200;d.spot_size=math.radians(74);d.spot_blend=1.;d.shadow_soft_size=.1;o=bpy.data.objects.new('bm',d);o.location=(X,5.9,1.25);bpy.context.collection.objects.link(o);sp.append(o)
    for k in range(24):
        for q_,o in enumerate(sp):
            th=math.radians(-90+(1 if q_==0 else -1)*15*k);o.rotation_euler=Vector((math.cos(th),math.sin(th),-.42)).to_track_quat('-Z','Y').to_euler()
        r.resolution_percentage=25;s.cycles.samples=24;r.use_border=False;r.filepath=OUT+'beam_%02d.png'%k;bpy.ops.render.render(write_still=True)
