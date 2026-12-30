"""シンプルなルーレットに足した見た目の絵を描く。使い方: python looks.py <作業フォルダ> <見た目> <仕事> [背景] [draft]
  cup    ビアポン風   bg [deck|table] light spec pin cup ball
  casino カジノ風     bg [green|blue] light spec hub（中央の柱。15度を6コマ） ball
  board  ボードゲーム風 bg [town|desk] light spec hub pin
  car    観覧車のゴンドラ（6色）と柱
  plain  写実（鉄工所）の、磁石のない中心
「ダーツの的風」は darts.py の plain / pin。many（背景と同じ場所に書く）は、円盤も小物もない背景。ルーレットをいくつも並べるときに使う。
どれも真上から見た絵で、円盤の中心は画面の 960,478"""
from common import *
from props import *
LOOK,JOB=ARGS[0],(ARGS+['bg'])[1];WALL=ARGS[2] if len(ARGS)>2 and ARGS[2]!='draft' else ''
CY=478;Y=(540-CY)/100;C=(0,Y,0);BOX=[960-460,CY-460,920,920]
s=reset(64);s.cycles.adaptive_threshold=.05;cam=camera(50,CY)
if LOOK in('board','car'):s.view_settings.view_transform='Standard';s.view_settings.look='None' # おもちゃは、色を鮮やかに出す
def plastic(name,col,rough=.32,coat=.5):return M(name).set(col=col,rough=rough,coat=coat,coatr=.08,spec=.45).m
def disc(R,mat):return mesh('face',[(R*math.cos(i*math.pi/128),R*math.sin(i*math.pi/128),0) for i in range(256)],[tuple(range(256))],mat,C)
def common_jobs(R,keep=lambda:None,specmat=None):
    """light / spec は、円盤の面だけを白・黒にして光を取り出す"""
    if JOB=='light':keep();disc(R,M('white').set(col=(.8,.8,.8),rough=1.,spec=0.).m);light(LOOK+'_light',BOX,.5)
    if JOB=='spec':keep();m=M('gl').set(col=(0,0,0),rough=.28,coat=.8,coatr=.1,spec=.5);m.bump(m.noise(2.4,4,.6),.03,.02);disc(R,m.m);light(LOOK+'_spec',BOX,2.)
def catch(*objs):
    for o in objs:o.visible_camera=True;o.is_shadow_catcher=True
def pointer(mat,cap,R,k=1.):
    """上から下がる針"""
    pts=[(0,-.86),(.10,-.70),(.26,-.12),(.29,.10),(.21,.29),(0,.37),(-.21,.29),(-.29,.10),(-.26,-.12),(-.10,-.70)];pts=[(x*k,v*k) for x,v in pts];y=Y+R+(.28 if k==1 else .84*k)
    prism('pin',pts,.14,(0,y,.40),mat,.05,5);lathe('pin',[(.0001,.10*k),(.09*k,.09*k),(.14*k,.04*k),(.15*k,0)],(0,y+.06*k,.54),cap,48)

if LOOK=='plain': # 鉄工所の円盤の、磁石のない中心
    world(.34,60,(.92,.96,1.));area((-6.5,7.5,8.5),(-1,1,0),1.7,1250,(1.,.93,.84));area((7.5,4,8),(1,0,0),2.2,480,(.62,.78,1.));area((0,-9,8),(0,-2,0),4,210,(.78,.86,1.))
    st=M('st');n=st.noise(3,4,.8,(1,60,1));st.set(col=(.34,.35,.36),metal=1.,rough=st.math('ADD',st.math('MULTIPLY',n,.25),.2));gn=M('gn').set(col=(.06,.063,.068),metal=1.,rough=.38).m;zn=M('zn').set(col=(.62,.63,.64),metal=1.,rough=.24).m
    lathe('hub',[(.62,0),(.62,.10),(.58,.14),(.44,.14),(.42,.11)],C,gn);lathe('hub',[(.42,.10),(.40,.20),(.34,.24),(.0001,.25)],C,st.m)
    for k in range(6):a=k*math.pi/3;cyl('hub',.045,.08,(.51*math.cos(a),Y+.51*math.sin(a),.13),zn,.015,6,3,k)
    cyl('hub',.15,.14,(0,Y,.24),zn,.03,6,3,.4);cyl('hub',.09,.19,(0,Y,.24),zn,.03,32,3);f=disc(3.56,M('w').set(col=(.3,.3,.3)).m);hide('hub');catch(f);shot('plain_hub',[960-160,CY-160,320,320],True)

if LOOK=='cup':
    R=3.95;world(.42,40,(1.,.92,.82))
    def lights():area((-6,8,9),(-1,1,0),1.8,1500,(1.,.88,.70));area((8,3,9),(1,0,0),2.4,560,(.80,.88,1.));area((0,-9,9),(0,-2,0),4,300,(1.,.90,.80));spot((0,4,17),(0,Y,0),1500,(1.,.94,.84),34,.8,.7)
    lights();wh=plastic('wh',(.80,.79,.76));rd=plastic('rd',(.62,.012,.014))
    def base():lathe('base',[(R+.30,-.50),(R+.30,.00),(R+.24,.08),(R+.06,.08),(R+.01,.04),(R,.0)],C,wh);return[]
    if JOB in('bg','many'):
        if WALL=='table': # 黒い台に、白い線
            tb=M('tb');n=tb.noise(1.4,6,.6);tb.set(col=tb.mix(n,(.006,.020,.070),(.010,.034,.105)),rough=tb.math('ADD',.42,tb.math('MULTIPLY',tb.noise(6,8,.7),.18)),spec=.25);box('t',24,16,.3,(0,0,-.9),tb.m,0)
            ln=plastic('ln',(.78,.78,.76),.5,.1)
            for x in(-8.9,8.9):box('ln',.10,16,.012,(x,0,-.6),ln,0)
            for y in(-5.05,5.05):box('ln',17.9,.10,.012,(0,y,-.6),ln,0)
            box('ln',.07,16,.011,(0,0,-.6),ln,0)
        else:
            wd=[wood('dk%d'%i,(.050+.012*i,.024+.005*i,.010),(.19+.03*i,.095+.012*i,.040),.8,.12,False,.55) for i in range(3)]
            box('gap',30,20,.1,(0,0,-1.2),M('gap').set(col=(.004,.003,.002),rough=.9).m,0)
            for i in range(-6,7):
                x=-22+rng.uniform(0,6)
                while x<14:w=rng.uniform(6,10);box('pl',w-.04,1.10,.4,(x+w/2,i*1.14,-1.0+rng.uniform(-.02,.02)),wd[rng.randrange(3)],.03,3);x+=w
        if JOB=='many':shot('cup_many_'+(WALL or 'deck'));sys.exit()
        z=-.6
        for x,y,r in((-7.9,3.3,.95),(-6.35,4.15,.95),(-7.2,1.75,.95),(7.6,3.6,.95),(8.35,2.1,.95)):cup((x,y,z),r)
        e=cup((6.6,-3.2,z+.78),.95,beer=False) # 倒れたカップ
        for o in e:o.rotation_euler=(math.radians(-96),0,math.radians(52))
        for x,y in((-6.1,-3.1),(-8.3,-.9),(8.2,-1.0),(5.6,4.5)):pingpong((x,y,z+.33),.33)
        base();disc(R,plastic('f',(.05,.05,.05)));curve('cup_lut');shot('cup_bg_'+(WALL or 'deck'))
    common_jobs(R,base)
    if JOB=='pin':f=disc(R,wh);pointer(rd,wh,R,.68);hide('pin');catch(f);shot('cup_pin',[960-80,0,160,200],True)
    if JOB=='cup': # 真上から見たカップ。どこに置いても同じ向きに見える
        s.render.resolution_percentage=160;f=disc(R,wh);cup((0,Y,0),1.);hide('cup');catch(f);shot('cup_top',[960-160,CY-160,320,320],True)
    if JOB=='ball':s.render.resolution_percentage=250;b=pingpong((0,Y,0),.33);hide('ball');shot('ball',[960-36,CY-36,72,72],True)

if LOOK=='casino':
    R=3.56;world(.30);br=brass();mah=wood('mah',(.070,.018,.006),(.27,.085,.026),.9)
    area((-6,7.5,8.5),(-1,1,0),1.6,1500,(1.,.82,.58));area((7,5,8),(1,0,0),1.6,520,(1.,.80,.56));area((0,-9,9),(0,-2,0),4,240,(.86,.90,1.));spot((0,4,17),(0,Y,0),1700,(1.,.90,.72),32,.8,.6)
    def base():
        lathe('bowl',[(4.75,-.75),(4.78,-.30),(4.74,-.02),(4.60,.20),(4.44,.26),(4.30,.20),(4.24,.06)],C,mah);lathe('bowl',[(4.24,.06),(4.20,-.02),(4.02,-.10),(3.80,-.05),(3.68,.02)],C,wood('mah2',(.10,.032,.010),(.34,.13,.045),1.1))
        lathe('trim',[(4.27,.10),(4.255,.14),(4.225,.13),(4.215,.06)],C,br);lathe('trim',[(3.70,.0),(3.69,.07),(3.64,.09),(3.58,.07),(3.56,.0)],C,br)
        for k in range(8): # 玉よけ
            a=(k+.5)*math.pi/4;v=.20 if k%2 else .13;w=.055;o=mesh('trim',[(-v,0,0),(0,-w,0),(v,0,0),(0,w,0),(0,0,.09)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],br,(3.93*math.cos(a),Y+3.93*math.sin(a),-.08))
            for p in o.data.polygons:p.use_smooth=False
            o.rotation_euler=(0,0,a+(math.pi/2 if k%2 else 0))
    if JOB in('bg','many'):
        fc=dict(green=((.004,.040,.018),(.010,.072,.034)),blue=((.004,.014,.060),(.010,.030,.110)))[WALL or 'green'];fe=M('felt');n=fe.noise(130,3,.7);fe.set(col=fe.mix(fe.noise(.9,5,.6),*fc),rough=.95,sheen=.35,spec=.12);fe.bump(n,.4,.012);box('t',26,18,.3,(0,0,-1.05),fe.m,0)
        if JOB=='many':shot('casino_many_'+(WALL or 'green'));sys.exit()
        iv=(.80,.76,.66);cols=[(.50,.012,.014),(.012,.012,.016),(.010,.045,.22),(.012,.19,.065)]
        def chip(x,y,k,c):
            for i in range(k):
                z=-.75+i*.125;dx,dy=rng.uniform(-.03,.03),rng.uniform(-.03,.03);m=plastic('ch',cols[c],.4,.3);w=plastic('cw',iv,.45,.2);cyl('chip',.50,.115,(x+dx,y+dy,z),m,.02,64,3);a0=rng.uniform(0,1)
                for q in range(6):
                    a=a0+q*math.pi/3;o=box('chip',.12,.20,.119,(x+dx+.415*math.cos(a),y+dy+.415*math.sin(a),z),w,.008,2);o.rotation_euler=(0,0,a+math.pi/2)
                lathe('chip',[(.30,.0),(.30,.119),(.275,.121),(.275,.0)],(x+dx,y+dy,z),w,64)
        for x,y,k,c in((-7.9,3.7,7,0),(-6.8,4.1,4,1),(-7.0,2.9,3,2),(-8.3,2.5,2,3),(-6.1,3.3,1,0),(7.7,3.8,6,1),(6.6,4.2,3,3),(8.4,2.8,4,0),(7.1,2.9,2,2),(8.0,-1.2,1,3),(-8.2,-1.6,1,1)):chip(x,y,k,c)
        base();disc(R,plastic('f',(.02,.02,.02)));curve('casino_lut');shot('casino_bg_'+(WALL or 'green'))
    common_jobs(R,base)
    if JOB=='hub': # 中央の円すいと、真ちゅうの柱（十字の腕）。円盤と一緒に回る
        cone=wood('cn',(.10,.034,.012),(.36,.15,.055),1.2)
        for i in range(6):
            for o in[o for o in bpy.data.objects if o.type in('MESH','CURVE')]:rm(o)
            a0=-i*math.pi/12;f=disc(R,M('w').set(col=(.3,.3,.3)).m)
            o=lathe('hub',[(1.30,.0),(1.30,.06),(1.27,.09),(1.20,.09)],C,br,160);k=lathe('hub',[(1.20,.08),(.95,.17),(.40,.42),(.36,.42)],C,cone,160)
            lathe('hub',[(.40,.40),(.40,.47),(.34,.50),(.24,.52),(.17,.60),(.15,.80),(.20,.86),(.24,.92),(.20,.99),(.12,1.03),(.10,1.10),(.14,1.16),(.13,1.24),(.07,1.29),(.0001,1.30)],C,br,96)
            for q in range(4):
                a=a0+q*math.pi/2;u=Vector((math.cos(a),math.sin(a),0));c=Vector((0,Y,.92));tube('hub',[c+u*.15,c+u*.78],.050,br,res=12);b=lathe('hub',[(.0001,-.13),(.08,-.10),(.13,0),(.08,.10),(.0001,.13)],tuple(c+u*.80),br,32)
            hide('hub');catch(f);shot(f'casino_hub_{i}',[960-160,CY-160,320,320],True)
    if JOB=='ball':
        s.render.resolution_percentage=300;b=pingpong((0,Y,0),.17);b.data.materials[0]=M('iv').set(col=(.90,.87,.80),rough=.12,coat=1.,coatr=.03).m;hide('ball');shot('casino_ball',[960-20,CY-20,40,40],True)

if LOOK=='board':
    R=3.56;world(.36,30,(1.,.97,.92));area((-6,8,10),(-1,1,0),1.6,1150,(1.,.95,.86));area((8,2,9),(1,0,0),3,300,(.84,.92,1.));area((0,-9,9),(0,-2,0),5,190,(1.,.95,.9))
    wh=plastic('wh',(.84,.83,.80));PAL=[(.80,.060,.050),(.85,.33,.020),(.86,.64,.030),(.10,.48,.080),(.035,.26,.70),(.33,.09,.52),(.80,.17,.36)];pl=[plastic('p%d'%i,c,.35,.5) for i,c in enumerate(PAL)]
    def base():
        lathe('base',[(4.42,-.60),(4.42,-.06),(4.34,.06),(4.20,.10),(3.72,.10),(3.60,.06),(3.57,.0)],C,wh)
        for k in range(20):a=k*math.pi/10;lathe('base',[(.12,.0),(.11,.09),(.07,.13),(.0001,.14)],(3.97*math.cos(a),Y+3.97*math.sin(a),.09),pl[k%7],32)
    if JOB in('bg','many'):
        G=-.60
        if WALL=='desk': # 机の上に広げた、箱庭のない盤
            box('t',26,18,.3,(0,0,G-.6),wood('dsk',(.23,.12,.055),(.50,.30,.15),.7,.3,False,.45),0);box('bd',17.6,9.4,.22,(0,-.1,G-.24),plastic('bd',(.55,.75,.86),.6,.1),.05,4,.3)
        else:
            gr=M('gr');k=gr.ramp(gr.noise(.55,5,.55),.44,.56);gr.set(col=gr.mix(k,(.13,.42,.075),(.24,.54,.11)),rough=.75,spec=.2);gr.bump(gr.noise(40,3,.6),.2,.01);box('t',26,18,.3,(0,0,G-.3),gr.m,0)
            if JOB=='many':shot('board_many_town');sys.exit()
            wa=plastic('wa',(.05,.36,.62),.12,.8)
            prism('lake',[(1.75*math.cos(t)*(1+.12*math.sin(3*t)),1.0*math.sin(t)*(1+.1*math.cos(2*t))) for t in[i*math.pi/32 for i in range(64)]],.03,(7.3,-3.0,G),wa,.01)
        if JOB=='many':shot('board_many_desk');sys.exit()
        # マスの道。円盤のまわりを一周して、左右に広がる
        way=[(-9.8,-4.3),(-8.3,-4.2),(-6.9,-3.7),(-6.0,-2.6),(-6.6,-1.3),(-8.0,-.8),(-8.7,.4),(-7.9,1.6),(-6.5,1.7),(-5.7,2.7),(-6.1,3.9),(-7.4,4.5),(-9.8,4.4)]
        wayR=[(9.8,4.3),(8.3,4.3),(6.9,3.9),(5.9,3.0),(6.3,1.8),(7.7,1.4),(8.6,.3),(7.8,-.9),(6.4,-.9),(5.5,-1.9),(5.5,-3.2),(5.4,-4.5),(5.2,-6)]
        def cat(P_,n=16):
            Q=[]
            for i in range(len(P_)-1):
                p=[P_[max(0,i-1)],P_[i],P_[i+1],P_[min(len(P_)-1,i+2)]]
                for k in range(n):t=k/n;Q.append(tuple(.5*((2*p[1][j])+(-p[0][j]+p[2][j])*t+(2*p[0][j]-5*p[1][j]+4*p[2][j]-p[3][j])*t*t+(-p[0][j]+3*p[1][j]-3*p[2][j]+p[3][j])*t**3) for j in(0,1)))
            return Q
        cars=[]
        for W_ in(way,wayR):
            Q=cat(W_);tube('rd',[(x,y,G-.33) for x,y in Q],.52,plastic('road',(.90,.88,.82),.6,.1),res=16);d=0;last=Q[0];k=0
            for a,b in zip(Q,Q[1:]):
                d+=math.dist(a,b)
                if d>.80:
                    d=0;an=math.atan2(b[1]-a[1],b[0]-a[0]);o=box('sq',.70,.74,.05,(*b,G+.17),pl[k%7],.02,3,.08);o.rotation_euler=(0,0,an);k+=1
                    if k in(5,11):cars.append((*b,an,k))
        def car(x,y,a,m):
            e=link(bpy.data.objects.new('car',None));q=[box('car',1.10,.56,.24,(0,0,.06),m,.07,5,.12),box('car',.62,.46,.10,(-.05,0,.30),m,.05,4,.1)]
            for i in range(4):
                X,Y_=-.27+.29*(i%2)+.05,-.12+.24*(i//2)
                if i<3:
                    c=pl[4] if i%2 else pl[6];q.append(cyl('car',.055,.24,(X,Y_,.40),c,.02,24,3));b=lathe('car',[(.0001,-.095),(.06,-.07),(.095,0),(.06,.07),(.0001,.095)],(X,Y_,.70),c,24);q.append(b)
            for sx in(-1,1):
                for sy in(-1,1):w=cyl('car',.13,.08,(sx*.33,sy*.28+(.0 if sy<0 else .08),.13),plastic('ty',(.02,.02,.02),.6,.1),.02,24,3);w.rotation_euler=(math.pi/2,0,0);q.append(w)
            for o in q:o.parent=e
            e.location=(x,y,G+.22);e.rotation_euler=(0,0,a)
        for i,(x,y,a,k) in enumerate(cars):car(x,y,a,[pl[0],pl[4],pl[2],pl[3]][i%4])
        if WALL!='desk':
            def house(x,y,a,w,m,r):
                b=box('hs',.95*w,.80*w,.60*w,(x,y,G),m,.02,3);b.rotation_euler=(0,0,a);h=.42*w;W2,D2=.56*w,.50*w
                o=mesh('hs',[(-W2,-D2,0),(W2,-D2,0),(W2,D2,0),(-W2,D2,0),(-W2,0,h),(W2,0,h)],[(0,1,5,4),(2,3,4,5),(0,4,3),(1,2,5),(3,2,1,0)],r,(x,y,G+.60*w));o.rotation_euler=(0,0,a)
                for p in o.data.polygons:p.use_smooth=False
            for x,y,a,w,i in((-7.6,3.1,.3,.95,0),(-8.9,2.5,-.2,.8,4),(-7.6,-2.4,.15,.95,1),(-9.0,-2.3,-.3,.8,3),(7.7,2.8,-.25,.95,4),(9.0,2.4,.2,.8,0),(7.0,.3,.2,.85,5),(4.9,4.5,.1,.8,2)):house(x,y,a,w,wh,pl[i])
            tr=[plastic('t%d'%i,c,.6,.1) for i,c in enumerate(((.035,.22,.045),(.07,.32,.05),(.02,.16,.05)))]
            for x,y in((-5.2,4.4),(-4.7,3.9),(-9.1,3.5),(-8.6,-3.2),(-5.2,-4.0),(-4.8,-4.6),(-7.2,.3),(-6.9,.7),(-9.3,-.2),(4.9,3.6),(9.2,3.4),(9.3,1.2),(7.2,2.3),(8.9,-1.9),(5.9,-3.9),(9.1,-4.3),(8.6,-4.6),(-5.3,.6),(6.0,.9),(-9.3,1.4)):
                r=rng.uniform(.26,.42);m=tr[rng.randrange(3)]
                for q in range(3):lathe('tree',[(r*(1-.24*q),.18+q*.30),(r*(1-.24*q)*.98,.22+q*.30),(r*(.38-.12*q),.62+q*.30),(.0001,.70+q*.30)],(x,y,G),m,32)
        base();disc(R,plastic('f',(.4,.4,.4)));curve('board_lut');shot('board_bg_'+(WALL or 'town'))
    common_jobs(R,base)
    if JOB in('hub','pin'):
        f=disc(R,wh)
        if JOB=='hub': # つまみ
            lathe('hub',[(.98,.0),(.98,.10),(.92,.15),(.74,.16),(.70,.20),(.66,.62),(.60,.72),(.44,.77),(.0001,.79)],C,wh,160)
            for k in range(24):a=k*math.pi/12;tube('hub',[(.715*math.cos(a),Y+.715*math.sin(a),.20),(.672*math.cos(a),Y+.672*math.sin(a),.62)],.030,wh)
            hide('hub');catch(f);shot('board_hub',[960-160,CY-160,320,320],True)
        else:pointer(pl[0],wh,3.95);hide('pin');catch(f);shot('board_pin',[960-80,0,160,200],True)

if LOOK=='car':
    # 観覧車のゴンドラ。正面から見る。名札の面は白く残し、名前は画面の側で書く
    world(.26,60,(.90,.94,1.));area((-5,6,9),(0,0,0),2.0,560,(1.,.92,.80));area((7,2,8),(0,0,0),3,190,(.70,.80,1.));area((0,-7,6),(0,-1,0),3,130,(1.,.75,.50))
    COL=[(.72,.030,.040),(.030,.20,.66),(.86,.55,.030),(.030,.40,.17),(.42,.10,.55),(.84,.26,.045)];wh=plastic('wh',(.84,.84,.82),.35);mt=M('mt').set(col=(.70,.71,.73),metal=1.,rough=.25).m
    s.render.resolution_percentage=170
    for i,c in enumerate(COL):
        for o in[o for o in bpy.data.objects if o.type in('MESH','CURVE')]:rm(o)
        m=plastic('g',c,.28,.8);y=Y;gl=M('win').set(col=(.05,.035,.02),rough=.10,coat=.6,coatr=.05,emit=(1.,.50,.14),es=.62).m
        # 支点は (0,y+.80)。名札を大きく、屋根と窓は低くする（12台並べても重ならない高さ）
        tube('g',[(0,y+.80,.35),(0,y+.50,.35)],.05,mt);cyl('g',.10,.16,(0,y+.80,.28),mt,.03,32,3)
        prism('g',[(-.94,.0),(-.80,.17),(-.45,.29),(0,.33),(.45,.29),(.80,.17),(.94,.0),(.95,-.07),(-.95,-.07)],.80,(0,y+.24,-.05),m,.05,5) # 屋根
        box('g',1.60,.34,.62,(0,y+.02,.0),gl,.02,3) # 窓
        for x in(-.78,-.27,.27,.78):box('g',.09,.38,.74,(x,y+.02,.0),m,.025,4)
        prism('g',rrect(1.90,.86,.20),.82,(0,y-.56,-.05),m,.07,5) # 胴
        box('g',1.72,.64,.06,(0,y-.55,.76),wh,.03,4,.10) # 名札
        hide('g');shot(f'car_{i}',[960-110,CY-100,220,220],True)
