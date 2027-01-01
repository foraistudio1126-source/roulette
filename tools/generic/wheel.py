"""シンプルなルーレットの「写実」（鉄工所の円盤）を描く。
使い方: python wheel.py <作業フォルダ> <bg|light|spec|over|pegs|rail> [iron|rust|paint] [draft]
  bg    鉄の壁と円盤の台 → w_bg_<壁>.png     many 円盤のない壁（ルーレットをいくつも並べるとき） → w_many_<壁>.png
           light / spec 円盤の面に当たる光と、つやの映り込み（色と文字は wheel.html が描く）
  over  真ん中の輪とボルト → w_hub.png、針 → w_pin.png（light に bare を付けると、磁石なしの光 → w_light0.png）     pegs 縁のくぎ24本。15度を6コマ → w_pegs_0〜5.png     rail 操作盤 → w_rail.png w_spin_off.png"""
from common import *
JOB=ARGS[0];BARE='bare' in ARGS;WALL=next((a for a in ARGS if a in('iron','rust','paint')),'iron')
CY=478;Y=(540-CY)/100;C=(0,Y,0);R=3.56;RIM=4.02;PEG=3.79;HUB=1.02      # wheel.html と同じ値
s=reset(100);camera(50,CY)
def steel(name,base=(.12,.125,.13),rust=.35,rough=.40,scale=1.,brushed=True):
    m=M(name);n1=m.noise(.7*scale,9,.65);n2=m.noise(5*scale,8,.7);r=m.ramp(m.math('ADD',m.math('MULTIPLY',n1,.7),m.math('MULTIPLY',n2,.3)),.62-rust*.22,.72-rust*.16)
    rc=m.mix(m.noise(9*scale,6,.7),(.055,.018,.008),(.30,.10,.032));var=m.mix(m.noise(1.7*scale,5,.6),tuple(c*.6 for c in base),tuple(min(1,c*1.7) for c in base))
    m.set(col=m.mix(r,var,rc),metal=m.math('SUBTRACT',1.,m.math('MULTIPLY',r,.95)));sc=m.noise(3,4,.8,(1,60,1)) if brushed else n2
    m.set(rough=m.math('ADD',m.math('ADD',m.math('MULTIPLY',sc,.28),rough-.12),m.math('MULTIPLY',r,.4)));m.bump(n2,.16,.03);m.bump(m.noise(40*scale,4,.7),.1,.01);return m.m
def painted(name,col,chip=.35):
    m=M(name);n=m.math('ADD',m.math('MULTIPLY',m.noise(1.1,9,.7),.65),m.math('MULTIPLY',m.noise(7,8,.75),.35));k=m.ramp(n,.64-chip*.1,.66-chip*.1);e=m.ramp(n,.60-chip*.1,.65-chip*.1)
    b=m.mix(m.noise(1.6,6,.6),tuple(c*.72 for c in col),tuple(c*1.15 for c in col));b=m.mix(m.math('MULTIPLY',e,.7),b,(.09,.035,.015));m.set(col=m.mix(k,b,m.mix(m.noise(9,6,.7),(.055,.020,.010),(.22,.085,.03))),rough=m.math('ADD',.42,m.math('MULTIPLY',k,.4)),spec=.4);m.bump(k,.25,.02,True);m.bump(m.noise(30,4,.6),.06,.01);return m.m
zinc=M('zinc').set(col=(.62,.63,.64),metal=1.,rough=.24).m;gun=steel('gun',(.045,.048,.052),.15,.42);bright=steel('bright',(.34,.35,.36),.12,.30)
copper=M('cu').set(col=(.80,.30,.10),metal=1.,rough=.26).m
def bolt(x,y,z,r=.12,mat=None,name='bolt'):
    cyl(name,r*1.35,.03,(x,y,z),mat or zinc,.01,48,2);cyl(name,r,.12,(x,y,z+.03),mat or zinc,.025,6,3,rng.uniform(0,1));cyl(name,r*.55,.16,(x,y,z+.03),mat or zinc,.02,32,2)
def lights():
    area((-6.5,7.5,8.5),(-1,1,0),1.7,1250,(1.,.93,.84));area((7.5,4,8),(1,0,0),2.2,480,(.62,.78,1.));area((0,-9,8),(0,-2,0),4,210,(.78,.86,1.));spot((0,5,17),(0,Y,0),1500,(1.,.95,.88),32,.8,.7)

if JOB=='rail':
    world(.4,60,(.95,.97,1.));yy=P(0,1000)[1];box('rail',5.48,1.0,.14,(0,yy,0),steel('rl',(.17,.175,.18),.18,.38),.03,4,.06)
    for sx in(-1,1):
        for sy in(-1,1):bolt(sx*2.62,yy+sy*.38,.14,.05)
    def btn(px,w,h,t,c,ink,size,hh=.15,spc=0,glow=0,plate=True):
        x=P(px,0)[0]
        if plate:box('bz',w/100+.13,h/100+.13,.06,(x,yy,.13),bright,.02,4,.09)
        m=M('b');k=m.img(tex('w%d'%px+t,w,h,[(t,MP,size,w/2,h/2,spc)] if t else [],8));m.set(col=m.mix(k,c,ink),rough=.34,coat=.4,coatr=.15)
        if glow:m.set(emit=m.mix(k,c,ink),es=glow)
        return box('bt',w/100,h/100,hh,(x,yy,.13),m.m,.035,5,.06)
    dk=(.03,.032,.036);wt=(.80,.80,.76);btn(834,46,50,'−',dk,wt,32);btn(942,46,50,'＋',dk,wt,32);btn(888,48,50,'',(.006,.006,.007),wt,38,.06)
    a=btn(1096,220,60,'SPIN',(.62,.020,.012),(.94,.90,.80),40,.18,7)
    area((-4.5,3,7.5),(0,-4,0),1.8,900,(1.,.93,.84));area((5,4,7),(1,-4,0),1.6,380,(.70,.82,1.));area((0,-9,7),(0,-4.5,0),4,240,(.85,.9,1.))
    shot('w_rail',[676,936,568,128],True);rm(a);btn(1096,220,60,'SPIN',(.09,.008,.006),(.36,.30,.24),40,.10,7,0,False);shot('w_spin_off',[972,960,248,84],True);sys.exit()

world(.34,60,(.92,.96,1.));lights()
# ══ 壁 ══
WM=dict(iron=lambda i:steel('pl%d'%i,(.075+.02*(i%3),.080+.02*(i%3),.086+.02*(i%3)),.30+.1*(i%2),.42),rust=lambda i:steel('pl%d'%i,(.05,.04,.035),1.05,.55),paint=lambda i:painted('pl%d'%i,(.050,.125,.120) if i%4 else (.060,.145,.135),.45))[WALL]
gap=box('gap',40,30,.1,(0,0,-1.0),M('gap').set(col=(.004,.004,.004),rough=.9).m,0);i=0
for y0,y1,xs in((2.05,6.2,(-10.5,-6.1,-.4,5.2,10.5)),(-3.25,2.02,(-10.5,-7.4,-2.6,3.3,7.9,10.5)),(-7,-3.28,(-10.5,-5.0,1.2,6.6,10.5))):
    for a,b in zip(xs,xs[1:]):
        box('plate',b-a-.03,y1-y0-.03,.28,((a+b)/2,(y0+y1)/2,-.92+rng.uniform(-.03,.03)),WM(i),.035,4);i+=1
        for px in(a+.35,b-.35):
            for py in(y0+.35,y1-.35):
                if abs(px)<9.4 and abs(py)<5.2 and (JOB=='many' or math.hypot(px,py-Y)>4.7):bolt(px,py,-.64,.12)
if JOB=='many':shot('w_many_'+WALL);sys.exit()
# ══ 円盤の台（動かない） ══
lathe('drum',[(4.45,-.70),(4.45,-.42),(4.38,-.35),(4.12,-.35),(4.10,-.60)],C,gun)
for k in range(12):a=(k+.5)*math.pi/6;bolt(4.28*math.cos(a),Y+4.28*math.sin(a),-.35,.075)
rim=lathe('rimw',[(RIM,-.45),(RIM,.06),(RIM-.05,.11),(R+.05,.11),(R+.01,.07),(R,.0)],C,bright)
def disc(mat):return mesh('face',[(R*math.cos(i*math.pi/128),R*math.sin(i*math.pi/128),0) for i in range(256)],[tuple(range(256))],mat,C)
def hub():
    lathe('hub',[(1.44,.0),(1.44,.16),(1.40,.20),(1.27,.20),(1.25,.17)],C,gun)
    for k in range(4):lathe('hub',[(1.25-.055*k-.0275+.0275*math.cos(t),.14+.0275*math.sin(t)) for t in[math.pi*2*q/12 for q in range(13)]],C,copper,200)
    for k in range(8):a=(k+.5)*math.pi/4;bolt(1.345*math.cos(a),Y+1.345*math.sin(a),.20,.045,None,'hub')
    bolt(0,Y,.0,.17,None,'hub')
def pin():
    """上から下がる針"""
    pts=[(0,-.92),(.10,-.74),(.27,-.12),(.30,.10),(.22,.30),(0,.38),(-.22,.30),(-.30,.10),(-.27,-.12),(-.10,-.74)];y=Y+RIM+.30
    m=painted('pinp',(.66,.30,.008),.1);prism('pin',pts,.12,(0,y,.34),m,.035,4);bolt(0,y+.06,.46,.11,None,'pin')
def pegs(off=0.):
    for k in range(24):
        a=k*math.pi/12+off;o=lathe('peg',[(.085,0),(.085,.05),(.052,.07),(.052,.30),(.066,.34),(.060,.40),(.03,.43),(.0001,.435)],(PEG*math.cos(a),Y+PEG*math.sin(a),.11),zinc,40)
BOX=[960-460,CY-460,920,920]
if JOB=='bg':disc(M('d').set(col=(.02,.02,.02),rough=.5).m);curve('w_lut');shot('w_bg_'+WALL)
if JOB=='light':
    if not BARE:hub()
    disc(M('white').set(col=(.8,.8,.8),rough=1.,spec=0.).m);light('w_light0' if BARE else 'w_light',BOX,.5)
if JOB=='spec':
    m=M('gl').set(col=(0,0,0),rough=.30,coat=.7,coatr=.12,spec=.5);m.bump(m.noise(3.2,6,.65),.05,.02);disc(m.m);light('w_spec',BOX,2.)
if JOB in('over','pegs'):
    f=disc(M('white').set(col=(.3,.3,.3)).m);hub()
    if JOB=='over':
        hide('hub');f.visible_camera=True;f.is_shadow_catcher=True;shot('w_hub',[960-160,CY-160,320,320],True)
        pegs();pin();hide('pin');f.visible_camera=rim.visible_camera=True;f.is_shadow_catcher=rim.is_shadow_catcher=True;shot('w_pin',[960-80,0,160,200],True)
    else:
        for i in range(6):
            for o in[o for o in bpy.data.objects if o.name.startswith('peg')]:rm(o)
            pegs(-i*math.pi/72);hide('peg');f.visible_camera=rim.visible_camera=True;f.is_shadow_catcher=rim.is_shadow_catcher=True;shot(f'w_pegs_{i}',BOX,True)
