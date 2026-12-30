"""カゴの中の玉の動きを計算する。使い方: python bingo_sim.py <作業フォルダ> [玉の数]。数を付けないと75個。結果は <作業フォルダ>/sim.npz、数を付けると sim30.npz のようになる（描く側で使う）。1 = 100px = 5cm くらい"""
import numpy as np,sys
N=int(sys.argv[2]) if len(sys.argv)>2 else 75;R,r=3.0,.40;G=np.array([0,-196.,0]);FPS=25;SUB=28;h=1/FPS/SUB;rng=np.random.default_rng(5)
W=lambda t:-7.6*np.clip(t/.9,0,1)*np.clip((3.6-t)/1.2,0,1)     # カゴの速さ（rad/s）。x 軸のまわり
L=5.2;F=int(L*FPS)
p=rng.normal(size=(N,3));p=p/np.linalg.norm(p,axis=1)[:,None]*(rng.random(N)[:,None]**(1/3))*2.3;v=np.zeros((N,3));w=np.zeros((N,3));q=rng.normal(size=(N,4));q/=np.linalg.norm(q,axis=1)[:,None]
I,J=np.triu_indices(N,1)
def hit(vn,e,mu,n,vrel,ri):
    """ぶつかった面での力積（重さ1）。ri は面までの腕の長さの符号"""
def step(om):
    global p,v,w,q
    v+=G*h;v*=.9995;w*=.9985;p+=v*h
    for _ in range(2):
        d=p[J]-p[I];l=np.linalg.norm(d,axis=1);k=l<2*r
        if k.any():
            i,j=I[k],J[k];n=d[k]/l[k][:,None];pen=2*r-l[k]
            vr=v[j]-v[i]+np.cross(w[j],-n*r)-np.cross(w[i],n*r);vn=(vr*n).sum(1)
            jn=np.maximum(0,-(1+.35*(vn<-6))*vn/2);vt=vr-vn[:,None]*n;s=np.linalg.norm(vt,axis=1)+1e-9
            jt=np.minimum(.25*jn,s/7);im=n*jn[:,None]-vt/s[:,None]*jt[:,None]
            np.add.at(v,j,im*.7);np.add.at(v,i,-im*.7);t=np.cross(n,-vt/s[:,None]*jt[:,None])*2.5/r*.7
            np.add.at(w,j,-t);np.add.at(w,i,-t);c=n*(pen*.3)[:,None];np.add.at(p,j,c);np.add.at(p,i,-c)
        l=np.linalg.norm(p,axis=1);k=l>R-r
        if k.any():
            n=-p[k]/l[k][:,None];pen=l[k]-(R-r);cp=-n*r;wall=np.cross(np.array([om,0,0]),p[k]+cp)
            vr=v[k]+np.cross(w[k],cp)-wall;vn=(vr*n).sum(1);jn=np.maximum(0,-(1+.4*(vn<-6))*vn);vt=vr-vn[:,None]*n;s=np.linalg.norm(vt,axis=1)+1e-9
            jt=np.minimum(.85*jn+.02,s*2/7);im=n*jn[:,None]-vt/s[:,None]*jt[:,None]
            v[k]+=im;w[k]+=np.cross(cp,-vt/s[:,None]*jt[:,None])*2.5/r**2;p[k]+=n*pen[:,None]
    m=np.linalg.norm(w,axis=1);a=m*h/2;ax=w/(m[:,None]+1e-9)*np.sin(a)[:,None];c=np.cos(a);x=q[:,1:];q0=q[:,0].copy() # q = (w,x,y,z)
    q=np.concatenate([(c*q0-(ax*x).sum(1))[:,None],c[:,None]*x+q0[:,None]*ax+np.cross(ax,x)],1);q/=np.linalg.norm(q,axis=1)[:,None]
for _ in range(FPS*SUB*4):step(0.);v*=.9992;w*=.995
Pp,Q,A=[],[],[];a=0.
for f in range(F):
    Pp.append(p.copy());Q.append(q.copy());A.append(a);t=f/FPS
    for k in range(SUB):
        o=W(t+k*h);a+=o*h;step(o)
        if t>3.9:c=min(1,(t-3.9)/.9);v*=1-.02*c;w*=1-.03*c # 最後は早めに落ち着かせる
np.savez(sys.argv[1]+f'/sim{N if N!=75 else ""}.npz',p=np.array(Pp),q=np.array(Q),a=np.array(A),fps=FPS)
Pp=np.array(Pp);print('frames',F,'high ball y',[round(Pp[f,:,1].max(),2) for f in range(0,F,12)],'end speed',np.abs(v).max(),'turn',a,'max r',np.linalg.norm(Pp,axis=2).max())
