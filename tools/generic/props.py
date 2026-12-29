"""いくつかの絵で共通に使う小物"""
from common import *
def cup(loc,scale=1.,col=(.62,.012,.014),fill=1.62,beer=True,n=96):
    """赤いパーティー用カップ。底が原点、高さ 2.0、口の半径 .80"""
    rd=M('cupr').set(col=col,rough=.30,coat=.35,coatr=.12,spec=.5,sss=.05).m;wh=M('cupw').set(col=(.82,.81,.79),rough=.4,coat=.3,coatr=.15).m;E=[]
    def prof(z):return .52+.25*z/2
    out=[(.0001,.03),(.47,.03),(.50,.0),(.525,.02)]
    for z0,z1,d in((.06,.50,.0),(.52,.56,-.016),(.58,1.10,.0),(1.12,1.16,-.016),(1.18,1.84,.0)):out+=[(prof(z0)+d,z0),(prof(z1)+d,z1)]
    out+=[(prof(1.9),1.90),(.785,1.93),(.815,1.955),(.822,1.985),(.805,2.01),(.780,2.0)]
    E.append(lathe('cup',out,loc,rd,n));E.append(lathe('cup',[(.780,2.0),(.765,1.96),(prof(1.8)-.02,1.8),(prof(.1)-.02,.1),(.0001,.1)],loc,wh,n))
    if beer:
        b=M('beer');bub=b.noise(9,5,.7);foam=b.noise(30,3,.6);r=b.new('SeparateXYZ');b.lk(b.tc.outputs['Object'],r.inputs[0]);rr=b.math('SQRT',b.math('ADD',b.math('MULTIPLY',r.outputs[0],r.outputs[0],False),b.math('MULTIPLY',r.outputs[1],r.outputs[1],False),False),0,False)
        k=b.math('ADD',b.ramp(rr,.52,.70),b.math('MULTIPLY',b.ramp(bub,.50,.62),.75));b.set(col=b.mix(k,(.62,.27,.022),(.86,.76,.55)),rough=b.math('ADD',.06,b.math('MULTIPLY',k,.45)),coat=.7,coatr=.03,emit=(.50,.20,.012),es=.12);b.bump(foam,.12,.01)
        E.append(lathe('cup',[(prof(fill)-.022,fill+.012),(prof(fill)-.05,fill),(.0001,fill)],loc,b.m,n))
    for o in E:o.scale=(scale,)*3
    return E
def pingpong(loc,r):
    m=M('ball').set(col=(.86,.84,.78),rough=.34,coat=.25,coatr=.2,sss=.15);v=[];f=[];a,b=48,24
    for i in range(b+1):
        for j in range(a):t,p=math.pi*i/b,2*math.pi*j/a;v.append((r*math.sin(t)*math.cos(p),r*math.sin(t)*math.sin(p),r*math.cos(t)))
    for i in range(b):
        for j in range(a):f.append((i*a+j,(i+1)*a+j,(i+1)*a+(j+1)%a,i*a+(j+1)%a))
    return mesh('ball',v,f,m.m,loc)
