/* サイコロの形（2＝コイン〜20面）。頂点から面を求め、面ごとの文字の向きと、「上を向いたらその目」になる向きを決める。
   奇数の面は両端のとがった n 角柱（n 個の側面のどれかで止まる）で、上に来た辺の値を読む。
   4・6・8・12・20 は正多面体、10・14・18 はたこ形の面を合わせた形、16 は八角すいを2つ合わせた形（向かいの面が平行で、上の面を読める）。
   4面は上に来た頂点の値を読む。ほかは真上を向いた面の値を読む */
window.DiceShape=(function(){
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mulS=(a,k)=>a.map(x=>x*k),len=a=>Math.hypot(...a),unit=a=>mulS(a,1/len(a)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const PH=(1+Math.sqrt(5))/2,sg=[-1,1],cyc=([a,b,c])=>[[a,b,c],[c,a,b],[b,c,a]];
  const COIN=.085; // コインの厚みの半分（半径1に対して）
  const kite=(m,h)=>{const v=[[0,0,h],[0,0,-h]],z=h*Math.tan(Math.PI/2/m)**2;for(let k=0;k<2*m;k++)v.push([Math.cos(k*Math.PI/m),Math.sin(k*Math.PI/m),k%2?z:-z]);return v;};
  /* 5面以上の奇数：半径 a、側面の長さの半分 b、とがった先 c */
  const barrel=n=>({a:1.36+.022*n,b:1.60,c:2.20}),rod=n=>n%2===1&&n>3;
  const RAW={
    2:()=>sg.flatMap(s=>Array.from({length:36},(_,k)=>[Math.cos(k*Math.PI/18),Math.sin(k*Math.PI/18),s*COIN])),
    3:()=>{const v=[[-1.72,0,0],[1.72,0,0]];for(let k=0;k<3;k++)for(const s of sg)v.push([s*1.12,Math.cos(k*2*Math.PI/3),Math.sin(k*2*Math.PI/3)]);return v;},
    4:()=>[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]],
    6:()=>sg.flatMap(x=>sg.flatMap(y=>sg.map(z=>[x,y,z]))),
    8:()=>sg.flatMap(s=>cyc([s,0,0])),
    10:()=>kite(5,1.08),14:()=>kite(7,1.06),18:()=>kite(9,1.04),16:()=>[[0,0,1.02],[0,0,-1.02],...Array.from({length:8},(_,k)=>[Math.cos(k*Math.PI/4),Math.sin(k*Math.PI/4),0])],
    12:()=>[...sg.flatMap(x=>sg.flatMap(y=>sg.map(z=>[x,y,z]))),...sg.flatMap(a=>sg.flatMap(b=>cyc([0,a/PH,b*PH])))],
    20:()=>sg.flatMap(a=>sg.flatMap(b=>cyc([0,a,b*PH])))};
  /* 大きさ（中心から頂点まで）、角の丸み、とがった先を丸める球、カメラに合わせた見た目の調整 */
  const LOOK={2:{r:1.62,k:.05,c:1.02},3:{r:2.42,k:.20,c:.93},4:{r:2.55,k:.22,c:.90},6:{r:2.286,k:.42,c:.885},8:{r:2.20,k:.17,c:.945},10:{r:2.16,k:.12,c:.95},12:{r:2.0,k:.12,c:.98},14:{r:2.12,k:.10,c:.955},16:{r:2.12,k:.10,c:.95},18:{r:2.12,k:.09,c:.955},20:{r:2.05,k:.09,c:.98}},memo={};
  return n=>memo[n]||(memo[n]=(()=>{
    const B=rod(n)?barrel(n):null,L=B?{r:Math.max(B.c,Math.hypot(B.a,B.b)),k:n<9?.11:.07,c:1.02}:LOOK[n],raw=B?[[-B.c,0,0],[B.c,0,0],...Array.from({length:n},(_,k)=>sg.map(s=>[s*B.b,B.a*Math.cos(k*2*Math.PI/n),B.a*Math.sin(k*2*Math.PI/n)])).flat()]:RAW[n](),q=L.r/Math.max(...raw.map(len)),V=raw.map(v=>mulS(v,q)),F=[];
    if(B)for(let k=0;k<n;k++){const w=(2*k+1)*Math.PI/n,N=[0,Math.cos(w),Math.sin(w)],d=B.a*Math.cos(Math.PI/n);F.push({n:N,d,on:V.filter(v=>dot(N,v)>d-1e-4)});}
    else if(n===2)for(const s of[1,-1])F.push({n:[0,0,s],d:raw[36][2]*q,on:V.filter(v=>v[2]*s>0)});
    else for(let i=0;i<V.length;i++)for(let j=i+1;j<V.length;j++)for(let k=j+1;k<V.length;k++){
      let a=cross(sub(V[j],V[i]),sub(V[k],V[i]));if(len(a)<1e-6)continue;a=unit(a);let d=dot(a,V[i]);if(d<0){a=mulS(a,-1);d=-d;}
      if(V.some(v=>dot(a,v)>d+1e-4)||F.some(f=>dot(f.n,a)>.9999))continue;F.push({n:a,d,on:V.filter(v=>dot(a,v)>d-1e-4)});}
    const side=n===3?F.filter(f=>Math.abs(f.n[0])<1e-6):F; // 文字を書く面。3面の両端は無地
    if(n===3)F.sort((a,b)=>Math.abs(a.n[0])-Math.abs(b.n[0]));
    for(const f of F){const c=mulS(f.n,f.d),far=f.on.reduce((a,b)=>len(sub(b,c))>len(sub(a,c))+1e-6?b:a);
      f.up=unit(n===2?[0,1,0]:n===6?(Math.abs(f.n[2])>.5?[0,1,0]:[0,0,1]):n===3||B?cross(f.n,[1,0,0]):sub(far,c));f.rt=cross(f.up,f.n);f.s=Math.max(...f.on.map(v=>len(sub(v,c))));
      const P=f.on.map(v=>[dot(v,f.rt),dot(v,f.up)]);const m=[0,1].map(i=>P.reduce((a,p)=>a+p[i],0)/P.length);f.poly=P.sort((a,b)=>Math.atan2(a[1]-m[1],a[0]-m[0])-Math.atan2(b[1]-m[1],b[0]-m[0]));}
    const s=Math.max(...F.map(f=>f.s));
    /* marks[値]：dir が真上に来たらその目。north は、読む人から見て奥を向くべき向き */
    const wrap=!!B&&n>=9; // 細い面では、字を辺の上にまたがせて大きく書く
    const order=n=>{const s=n===3?1:n===5||n===7?2:n===9?4:n===15?7:[0,0,0,0,0,0,0,0,0,0,0,4,0,5,0,0,0,7,0,7][n],a=Array(n);for(let i=0;i<n;i++)a[i]=i*s%n;return a;}; // 近い数が隣り合わないように散らす（s は n と互いに素）
    let marks;
    if(n===2)marks=F.map((f,i)=>({dir:f.n,north:f.up,face:i}));
    else if(n===4)marks=V.map(v=>{const f=F.find(f=>f.on.includes(v));return{dir:unit(v),north:mulS(f.n,-1)};});
    else if(n===3||B)marks=order(n).map(k=>{const v=[0,Math.cos(k*2*Math.PI/n),Math.sin(k*2*Math.PI/n)],f=side.reduce((a,b)=>dot(b.n,v)>dot(a.n,v)+1e-6?b:a);return{dir:v,north:wrap?cross(v,[1,0,0]):mulS(f.n,-1)};});
    else{const val=Array(n),order=n===6?[[0,0,1],[0,-1,0],[1,0,0]].map(a=>F.findIndex(f=>dot(f.n,a)>.99)):null,free=new Set(F.keys());let was=null;
      for(let v=0;v<n/2;v++){const i=order?order[v]:[...free].sort((a,b)=>was?dot(F[a].n,was)-dot(F[b].n,was):0).find(i=>!was||dot(F[i].n,was)>-.99),o=F.findIndex(f=>dot(f.n,F[i].n)<-.999);val[v]=i;val[n-1-v]=o;free.delete(i);free.delete(o);was=F[i].n;} // 向かい合う面の合計が n+1
      marks=val.map(i=>({dir:F[i].n,north:F[i].up,face:i}));}
    /* 形を変えない回転の一覧（列優先の3×3） */
    const basis=(a,b)=>{const x=unit(a),z=unit(cross(a,b)),y=cross(z,x);return[...x,...y,...z];},T=m=>[m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]],mul=(a,b)=>{const r=[];for(let c=0;c<3;c++)for(let i=0;i<3;i++)r.push(a[i]*b[c*3]+a[3+i]*b[c*3+1]+a[6+i]*b[c*3+2]);return r;},ap=(m,v)=>[0,1,2].map(i=>m[i]*v[0]+m[3+i]*v[1]+m[6+i]*v[2]);
    const a=V[0],b=V.find(v=>len(cross(a,v))>.1),B0=T(basis(a,b)),group=[];
    if(n===2)group.push([1,0,0,0,1,0,0,0,1],[-1,0,0,0,1,0,0,0,-1]);else
    for(const c of V)if(Math.abs(len(c)-len(a))<1e-4)for(const d of V)if(Math.abs(len(d)-len(b))<1e-4&&Math.abs(dot(c,d)-dot(a,b))<1e-4&&len(cross(c,d))>.1){const R=mul(basis(c,d),B0);if(V.every(v=>{const w=ap(R,v);return V.some(u=>len(sub(u,w))<1e-3);}))group.push(R);}
    return{n,V,F,s,coin:n===2?[q,COIN*q]:null,rod:B,wrap,marks,group,r:L.r,k:L.k,clip:L.r*L.c,labels:side.length,mul,ap,T,dot};
  })());
})();
/* 転がり方の計算。頂点が台や壁に当たるたびに、はね返りと摩擦を足していく。1/60秒ごとの位置と向きを返す。
   sides:サイコロごとの面の数、z:大きさの倍率、W・D:台の半分の幅と奥行き、area:止まってよい、だ円の範囲。
   fast=true は、重くてすぐ止まる投げ方（卓）。低く投げて RATE 倍の速さで見せる。重力を RATE の2乗倍（約3倍）にしたのと同じ動きになる */
/* 向き q（w,x,y,z）→ 列優先の3×3 */
window.diceMat=q=>{const [w,x,y,z]=q;return[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)];};
window.rollDice=function(sides,z,W,D,area,tries=60,fast=false){
  const RATE=fast?1.75:1,STEP=Math.round(4*RATE);
  const list=sides.map(n=>DiceShape(n)),n=list.length;
  const R=(a,b)=>a+Math.random()*(b-a),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=list[0].dot,dt=1/240,G=36;
  const mat=diceMat;
  // 形ごとの、重さのかたより・当たる点・止まってよい面
  const own=list.map(S=>{const coin=S.coin,rho=(coin?.05:.10)*z,dm=S.F[0].d*z,sh=z*(1-rho/dm),C=S.V.map(v=>coin?v.map((x,i)=>i<2?x*(z-rho/coin[0]):x*sh):v.map(x=>x*sh)),rc=S.r*z,I=(coin?.27:.2)*rc*rc*(S.n===3?.7:S.rod?.8:1),h=rc*.58,floor=S.F.slice(0,S.labels);return{S,coin,rho,C,rc,I,h,floor,slow:coin?3.2:S.rod?1.2+S.n*.12:S.n>8?2.6:1.2};}),big=Math.max(...own.map(o=>o.rc)),per=n<4?n:n<7?3:4;
  let best=null;
  for(let k=0;k<tries||!best&&k<60;k++){
    const B=Array.from({length:n},(_,i)=>{const q=[R(-1,1),R(-1,1),R(-1,1),R(-1,1)],l=Math.hypot(...q);return{...own[i],p:[(i%per-(Math.min(per,n-(i-i%per))-1)/2)*big*(n<4?1.5:2.05)+R(-.5,.5)*(n<4?1:.3),-D-4.5-(n<4?i*1.3:(i-i%per)/per*big*2.3+i%per*.3),4.2+R(0,1)],v:fast?[R(-2,2),R(12.5,15),R(-1,2)]:[R(-3,3),R(15,19),R(-2,3)],q:q.map(x=>x/l),w:fast?[-R(19,26),R(-4,4),R(-4,4)]:[-R(7,14),R(-6,6),R(-6,6)],in:false};});
    // コイン：手前から真上に近い向きへ弾き、横の軸のまわりに速く回す
    B.forEach((b,i)=>{if(!b.coin)return;const {rc}=b,a=R(-.12,.12),s=Math.random()<.5?1:-1;if(n<4)b.p=[(i-(n-1)/2)*rc*2.15+R(-.2,.2),-D-2.6-i*.5,.6];else b.p[2]=.6;b.v=[R(-.5,.5),R(5.0,6.4)+i*.4,R(17.5,20)];b.q=[Math.cos(.3),Math.sin(.3),a,0].map((x,_,q)=>x/Math.hypot(...q));b.w=[s*R(21,30),R(-1.2,1.2),R(-1.5,1.5)];});
    const F=[],hits=[];let calm=0,ok=false;
    for(let s=0;s<240*4;s++){
      if(s%STEP===0)F.push(B.map(b=>({p:[...b.p],q:[...b.q]})));
      let quiet=true;
      for(const b of B){const {S,coin,rho,C,rc,I,h}=b;
        b.v[2]-=G*dt;for(let k=0;k<3;k++)b.p[k]+=b.v[k]*dt;
        const [w,x,y,zz]=b.q,[a,c,d]=b.w,e=dt/2,q=[w-e*(a*x+c*y+d*zz),x+e*(a*w+c*zz-d*y),y+e*(c*w+d*x-a*zz),zz+e*(d*w+a*y-c*x)],l=Math.hypot(...q);b.q=q.map(v=>v/l);
        if(b.p[1]>-D+rc*.7)b.in=true;const m=mat(b.q),walls=[[0,0,1,0]];if(b.p[1]>-D)walls.push([1,0,0,-W],[-1,0,0,-W],[0,-1,0,-D]);if(b.in)walls.push([0,1,0,-D]);
        for(const [nx,ny,nz,off] of walls){const N=[nx,ny,nz],away=dot(N,b.p)-off;if(away>rc||(nz===1&&b.p[1]<-D-h))continue;let deep=0;
          for(const c of C){const r=S.ap(m,c),g=away+dot(N,r);if(g>=rho)continue;const pen=rho-g;deep=Math.max(deep,pen); // 角の丸みの分だけ手前で当たる
            const v=cross(b.w,r).map((x,i)=>x+b.v[i]),vn=dot(v,N);if(vn>=0)continue;const rn=cross(r,N),el=vn<-2?(nz?.36:.45):0,j=-(1+el)*vn/(1+dot(rn,rn)/I);
            if(-vn>3)hits.push([s*dt,-vn,B.indexOf(b)]);
            const t=v.map((x,i)=>x-vn*N[i]),tl=Math.hypot(...t);let J=N.map(x=>x*j);if(tl>1e-4){const u=t.map(x=>x/tl),ru=cross(r,u),f=Math.min((nz?.42:.2)*j,tl/(1+dot(ru,ru)/I));J=J.map((x,i)=>x-u[i]*f);}
            const wj=cross(r,J);for(let k=0;k<3;k++){b.v[k]+=J[k];b.w[k]+=wj[k]/I;}}
          for(let k=0;k<3;k++)b.p[k]+=N[k]*deep*.4;}
        const V=Math.hypot(...b.v),O=Math.hypot(...b.w);if(b.p[2]<rc*.95){const slow=b.slow,e=O<4?slow+1.4:slow;for(let k=0;k<3;k++){b.w[k]*=1-dt*e;if(k<2)b.v[k]*=1-dt*e*.8;}}if(V>.24||O>.32||!b.in)quiet=false;
      }
      for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const a=B[i],b=B[j],d=b.p.map((x,k)=>x-a.p[k]),l=Math.hypot(...d),q=(a.rc+b.rc)/2*(a.coin||b.coin?2.03:1.56)-l;if(q<=0)continue;const u=d.map(x=>x/l),vr=dot(b.v,u)-dot(a.v,u);for(let k=0;k<3;k++){a.p[k]-=u[k]*q*.25;b.p[k]+=u[k]*q*.25;if(vr<0){a.v[k]+=u[k]*vr*.75;b.v[k]-=u[k]*vr*.75;}}if(vr<-3)hits.push([s*dt,-vr]);}
      calm=quiet?calm+1:0;if(calm>24){ok=true;break;}
    }
    if(!ok)continue;F.push(B.map(b=>({p:[...b.p],q:[...b.q]})));if(fast)for(const h of hits)h[0]/=RATE;
    // 文字のある面を下にして、平らに止まったものだけを使う。area の中で、手前の札に隠れず、短すぎないものを選ぶ
    const last=F[F.length-1];if(!last.every((b,i)=>{const {S,floor}=own[i],m=mat(b.q);return floor.some(f=>S.ap(m,f.n)[2]<-.9995);}))continue;
    const out={F,hits,key:[sides.join(),z,W,fast].join('/')};if((fast?n>3||F.length<=(own.some(o=>o.coin)?90:78):F.length>=100)&&(!own.every(o=>o.coin)||F.length<=186)&&!(out.off=last.filter(({p:[x,y]})=>y<area[2]||Math.hypot(x/area[0],y/area[1])>1).length))return out;
    if(!best||(out.off??n)<(best.off??n))best=out; // 全部は入らないときは、はみ出しがいちばん少ないもの
  }
  return best;
};
