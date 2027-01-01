/* ビンゴのカゴ。中の玉の動きを計算し、その場で3Dで描く。残っている番号の玉だけが入っているので、1つ出るごとに中身も1つ減る。
   座標はカゴの真ん中が原点で、1 = 画面の 100px = 5cm くらい。x は右（回る軸）、y は上、z は手前。カゴの半径 3、玉の半径 .4（tools/generic/bingo.py と同じ）。
   部屋の光・映り込み・カメラは bingo.py の env で Blender から取り出したもの（cam.json、env.webp）。明るさの曲線はサイコロと同じ（dice/lut.png） */
window.Cage=(function(){
  const R=3,r=.4,G=-196,H=1/700,MAX=120,ROLL=.16,REST=.5,STOP=1.1; // ROLL：転がりにくさ。REST・STOP：カゴが止まって（玉が入って）から、この秒数で玉をゆるめ始め、止める
  const COL={B:[.010,.075,.46],I:[.50,.010,.014],N:[.27,.27,.29],G:[.010,.19,.060],O:[.80,.25,.085]},KEYS='BINGO';
  const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),rnd=(a,b)=>a+Math.random()*(b-a);
  /* カゴの速さ（rad/s）。3.6秒でちょうど3回転し、取っ手が元の向きに戻る */
  const speed=t=>-6*Math.PI/2.55*cl(t/.9)*cl((3.6-t)/1.2);

  // ── 玉の動き ──
  let B=[],angle=0,time=0,left=0,rest=0,spinning=false,out=null,queue=[],age=9,slow=0,rub=0,peak=0,side=0; // rub：前に聞かれてからの、こすれの強さの合計。side：いちばん強くこすれた所の左右
  // B：{n,色,p 位置,v 速さ,w 回転の速さ,q 向き,fall 底から抜ける途中}
  function make(n,key,x,y,z){
    let q=[rnd(-1,1),rnd(-1,1),rnd(-1,1),rnd(-1,1)];const l=Math.hypot(...q)||1;q=q.map(c=>c/l);
    return{n,key,x,y,z,a:0,b:0,c:0,i:0,j:0,k:0,q,fall:false};
  }
  /* こすれの強さ（すべった速さ×押しつけた力）を、音のために覚える */
  const scrape=(f,x)=>{rub+=f;if(f>peak){peak=f;side=x;}};
  /* 2つの面がぶつかったときの力。n は面の向き、e ははね返り、mu はすべりにくさ。重さは玉どうしで同じ。out（引いた玉）だけは重く、すべりやすくして、まわりを押しのけて沈ませる */
  function pair(A,C){
    let x=C.x-A.x,y=C.y-A.y,z=C.z-A.z,d=x*x+y*y+z*z;if(d>=4*r*r||d<1e-9)return;
    d=Math.sqrt(d);x/=d;y/=d;z/=d;const ma=A===out?.12:1,mc=C===out?.12:1,s=ma+mc,pen=(2*r-d)*.6/s;
    A.x-=x*pen*ma;A.y-=y*pen*ma;A.z-=z*pen*ma;C.x+=x*pen*mc;C.y+=y*pen*mc;C.z+=z*pen*mc;
    const wx=A.i+C.i,wy=A.j+C.j,wz=A.k+C.k; // 触れている点での速さの差
    let vx=C.a-A.a-(wy*z-wz*y)*r,vy=C.b-A.b-(wz*x-wx*z)*r,vz=C.c-A.c-(wx*y-wy*x)*r;const vn=vx*x+vy*y+vz*z;if(vn>=0)return;
    const J=-(1+(vn<-6?.35:0))*vn/s;vx-=vn*x;vy-=vn*y;vz-=vn*z;const t=Math.hypot(vx,vy,vz)+1e-9,P=Math.min((A===out||C===out?.1:.45)*J,t/(3.5*s)),F=-P/t;scrape(P*t,A.x);vx*=F;vy*=F;vz*=F;
    A.a-=(J*x+vx)*ma;A.b-=(J*y+vy)*ma;A.c-=(J*z+vz)*ma;C.a+=(J*x+vx)*mc;C.b+=(J*y+vy)*mc;C.c+=(J*z+vz)*mc;
    const k=2.5/r,tx=(y*vz-z*vy)*k,ty=(z*vx-x*vz)*k,tz=(x*vy-y*vx)*k;A.i-=tx*ma;A.j-=ty*ma;A.k-=tz*ma;C.i-=tx*mc;C.j-=ty*mc;C.k-=tz*mc;
    const di=A.i-C.i,dj=A.j-C.j,dk=A.k-C.k,W=Math.min(.5/s,ROLL*J*k/(Math.hypot(di,dj,dk)+1e-9));A.i-=di*W*ma;A.j-=dj*W*ma;A.k-=dk*W*ma;C.i+=di*W*mc;C.j+=dj*W*mc;C.k+=dk*W*mc; // 転がりにくさ
  }
  function wall(A,om){
    let d=Math.hypot(A.x,A.y,A.z);if(d<=R-r)return;const x=-A.x/d,y=-A.y/d,z=-A.z/d,pen=d-(R-r);A.x+=x*pen;A.y+=y*pen;A.z+=z*pen;
    let vx=A.a-r*(A.j*z-A.k*y),vy=A.b-r*(A.k*x-A.i*z)+om*A.z*R/(R-r),vz=A.c-r*(A.i*y-A.j*x)-om*A.y*R/(R-r);const vn=vx*x+vy*y+vz*z;if(vn>=0)return;
    const J=-(1+(vn<-6?.4:0))*vn;vx-=vn*x;vy-=vn*y;vz-=vn*z;const t=Math.hypot(vx,vy,vz)+1e-9,grip=A===out?.2:om?.7+.9*cl(.5+2*Math.sin(3*(Math.atan2(A.z,A.y)-angle))):.85,P=Math.min(grip*J+.02,t*2/7),F=-P/t;scrape(P*t,A.x);vx*=F;vy*=F;vz*=F;
    A.a+=J*x+vx;A.b+=J*y+vy;A.c+=J*z+vz;const k=2.5/r;A.i-=(y*vz-z*vy)*k;A.j-=(z*vx-x*vz)*k;A.k-=(x*vy-y*vx)*k;
    const W=Math.min(1,(om?1.5:ROLL)*J*k/(Math.hypot(A.i-om,A.j,A.k)+1e-9));A.i-=(A.i-om)*W;A.j-=A.j*W;A.k-=A.k*W; // 針金に引っかかって、カゴと一緒に回ろうとする。grip：引っかかりやすい所が3か所あり、そこで玉が持ち上がって崩れる
  }
  function step(om,calm){
    const n=B.length;
    for(const A of B){
      A.b+=G*H;A.a*=.9995;A.b*=.9995;A.c*=.9995;const s=calm?.996:.9985;A.i*=s;A.j*=s;A.k*=s;if(calm){A.a*=.997;A.c*=.997;A.b*=.997;}
      if(A===out&&!A.fall){A.a-=A.x*900*H;A.c-=A.z*900*H;A.b-=(time>1.5?520:260)*H;}
      if(A.fall){A.a=-A.x*14;A.c=-A.z*14;}
      A.x+=A.a*H;A.y+=A.b*H;A.z+=A.c*H;
      const q=A.q,h=H/2,[a,b,c,d]=q;q[0]=a-h*(A.i*b+A.j*c+A.k*d);q[1]=b+h*(A.i*a+A.j*d-A.k*c);q[2]=c+h*(A.j*a+A.k*b-A.i*d);q[3]=d+h*(A.k*a+A.i*c-A.j*b);
      const l=1/Math.hypot(q[0],q[1],q[2],q[3]);q[0]*=l;q[1]*=l;q[2]*=l;q[3]*=l;
    }
    for(let k=0;k<2;k++){for(let i=0;i<n;i++)if(!B[i].fall)for(let j=i+1;j<n;j++)if(!B[j].fall){const u=B[i].x-B[j].x;if(u<.8&&u>-.8)pair(B[i],B[j]);}for(const A of B)if(!A.fall)wall(A,om);}
  }
  const low=A=>A.y<-(R-r)+.12&&Math.hypot(A.x,A.z)<.45;
  /* dt 秒進める */
  function run(dt){
    left=Math.min(left+dt,.08);
    while(left>=H){
      left-=H;time+=H;const om=spinning?speed(time):0;angle+=om*H;
      if(queue.length&&(rest+=H)>.02){rest=0;const [n,key]=queue.shift();B.push(Object.assign(make(n,key,rnd(-.7,.7),R-r-.05,rnd(-.7,.7)),{a:rnd(-3,3),c:rnd(-3,3),b:-6}));} // 戻った玉は、上から入れる
      if(out&&!out.fall&&spinning&&(time>3.72&&low(out)||time>3.98)){out.fall=true;out.b=Math.min(out.b,-6);}
      const calm=time>3.7||!spinning;if(!calm||queue.length||B.some(A=>A.fall))age=0;else age+=H;
      slow+=cl((STOP-age)/(STOP-REST));if(slow>=1){slow-=1;step(om,calm);} // 最後は時間をゆっくりにして、止める
      if(age>=STOP){spinning=false;rub=peak=0;for(const A of B)A.a=A.b=A.c=A.i=A.j=A.k=0;}
      for(let i=B.length;i--;)if(B[i].fall&&B[i].y<-R-1.1){if(B[i]===out)out=null;B.splice(i,1);}
      if(spinning&&time>=3.6)angle=Math.round(angle/(2*Math.PI))*2*Math.PI;
    }
  }
  const quiet=()=>!spinning&&age>=STOP;
  /* 中身を list（[番号,色の名前]…）にそろえる。soon：動きを見せずに、すぐ積んでおく */
  function fill(list,soon){
    const want=new Map(list);
    if(soon){
      B=[];queue=[];out=null;spinning=false;time=0;angle=0;age=9;let i=0;
      for(const [n,key] of list){let x,y,z;do{x=rnd(-R,R);y=rnd(-R,R);z=rnd(-R,R);}while(x*x+y*y+z*z>(R-r)**2);B.push(make(n,key,x,y*.9,z));i++;}
      for(let k=0;k<900;k++)step(0,k>450);for(const A of B)A.a=A.b=A.c=A.i=A.j=A.k=0;rub=peak=0;return;
    }
    age=0;queue=queue.filter(([n])=>want.has(n));for(const A of B)if(!want.has(A.n)&&A!==out)A.fall=true;
    const have=new Set([...B.filter(A=>!A.fall).map(A=>A.n),...queue.map(q=>q[0])]);for(const q of list)if(!have.has(q[0]))queue.push(q);
    for(let i=queue.length;i-->1;){const j=Math.floor(Math.random()*(i+1));[queue[i],queue[j]]=[queue[j],queue[i]];}
  }
  function spin(n){spinning=true;time=age=slow=0;angle=0;if(queue.length){B.push(...queue.map(([m,key])=>make(m,key,rnd(-1,1),rnd(0,2),rnd(-1,1))));queue=[];}out=B.find(A=>A.n===n&&!A.fall)||null;}

  // ── 描く ──
  const HEAD=`#version 300 es
  precision highp float;precision highp int;
  uniform sampler2D env,lut,art,data;uniform vec3 CAM,SH[9],LP[4],LK[4];uniform mat3 ROT;uniform float FOC,LS[4],ANG;uniform vec4 RECT;uniform int N;
  vec4 see(vec3 p){vec3 v=ROT*(p-CAM);vec2 s=vec2(960.+FOC*v.x/-v.z,540.-FOC*v.y/-v.z);return vec4((s.x-RECT.x)/RECT.z*2.-1.,1.-(s.y-RECT.y)/RECT.w*2.,0.,1.);}
  vec3 irr(vec3 n){return max(vec3(0),SH[0]*.282095+.488603*(SH[1]*n.y+SH[2]*n.z+SH[3]*n.x)+1.092548*(SH[4]*n.x*n.y+SH[5]*n.y*n.z+SH[7]*n.x*n.z)+SH[6]*.315392*(3.*n.z*n.z-1.)+SH[8]*.546274*(n.x*n.x-n.y*n.y));}
  vec3 sky(vec3 d,float l){vec3 e=textureLod(env,vec2(.5+atan(d.x,-d.z)/6.2831853,.5-asin(clamp(d.y,-1.,1.))/3.14159265),l).rgb;e*=e;return e*e*16.;}
  vec3 tone(vec3 v){v=clamp((log2(max(v,1e-5))+10.)/16.,0.,1.);return vec3(texture(lut,vec2(v.r,.5)).r,texture(lut,vec2(v.g,.5)).g,texture(lut,vec2(v.b,.5)).b);}
  // 光そのものの映り込み。soft が大きいほど、ぼけて広がる
  vec3 glint(vec3 p,vec3 d,int i,float soft){vec3 l=LP[i]-p;float s=dot(l,l),a=LS[i]/sqrt(s),w=soft+.012,c=acos(clamp(dot(d,l/sqrt(s)),-1.,1.));float u=clamp((a+w-c)/(min(a,w)+w),0.,1.);return LK[i]/(LS[i]*LS[i])*.8*u*u*(3.-2.*u)*min(1.,a*a/(w*w));}
  `;
  const BV=HEAD+`out vec3 P;flat out int id;const vec2 Q[4]=vec2[4](vec2(-1,-1),vec2(1,-1),vec2(-1,1),vec2(1,1));
  void main(){id=gl_InstanceID;vec3 c=texelFetch(data,ivec2(id,0),0).xyz,f=normalize(CAM-c),x=normalize(cross(vec3(0,1,0),f)),y=cross(f,x);vec2 q=Q[gl_VertexID];P=c+(x*q.x+y*q.y)*${(r*1.06).toFixed(4)}+f*${(r*.2).toFixed(4)};gl_Position=see(P);}`;
  const BF=HEAD+`in vec3 P;flat in int id;out vec4 o;uniform float PX;uniform vec3 COL[5];const float r=${r.toFixed(2)},R=${R.toFixed(2)};
  int near(int k){vec4 v=texelFetch(data,ivec2(id,2+k/4),0);return int(v[k%4]);}
  float wire(vec3 q,vec3 l){float b=dot(q,l),t=-b+sqrt(max(0.,b*b-dot(q,q)+R*R));vec3 s=q+l*t;float w=.017+t*.035,g=length(s.yz),a=(atan(s.z,s.y)-ANG)/.17453293,m=abs(fract(a+.5)-.5)*.17453293*g,h=acos(clamp(s.x/R,-1.,1.))/.31415927,k=abs(fract(h+.5)-.5)*.31415927*R;return(1.-.017/w*.8*smoothstep(w*1.6,0.,m))*(1.-.017/w*.8*smoothstep(w*1.6,0.,k));} // 針金の影
  void main(){
    vec4 D=texelFetch(data,ivec2(id,0),0),K=texelFetch(data,ivec2(id,1),0);vec3 c=D.xyz,rd=normalize(P-CAM),oc=CAM-c;float b=dot(oc,rd),h=b*b-dot(oc,oc)+r*r,gap=sqrt(max(0.,dot(oc,oc)-b*b));
    float a=clamp((r-gap)/PX+.5,0.,1.);if(a<=0.)discard;vec3 q=CAM+rd*(-b-sqrt(max(h,0.))),n=normalize(q-c);
    // 玉の向きに合わせた模様：両側に白い丸と数字
    vec3 u=n+2.*cross(-K.yzw,cross(-K.yzw,n)+K.x*n);int e=int(D.w)%8,num=int(D.w)/8;vec3 alb=COL[e];
    float g=length(u.xy),w=PX/r*1.2;if(num>0){alb=mix(alb,vec3(.86,.82,.72),smoothstep(.62+w,.62-w,g));vec2 t=vec2(u.x*sign(u.z),-u.y)*.5/.70+.5,at=(vec2((num-1)%12,(num-1)/12)+clamp(t,.02,.98))/vec2(12,10);alb=mix(alb,vec3(.012,.011,.012),textureGrad(art,at,dFdx(u.xy).xy*.06,dFdy(u.xy).xy*.07).r*step(g,.62));}
    // まわりの玉でさえぎられる分
    float ao=1.,s0=1.,s1=1.;vec3 l0=LP[0]-q,l3=LP[3]-q;float d0=length(l0),d3=length(l3);l0/=d0;l3/=d3;vec3 rf=reflect(rd,n);float hit=1e9;int who=-1;
    for(int i=0;i<20;i++){int k=near(i);if(k<0)continue;vec3 v=texelFetch(data,ivec2(k,0),0).xyz-q;float dd=dot(v,v),l=sqrt(dd);
      ao*=1.-clamp(.5+.5*dot(n,v)/l,0.,1.)*clamp(dot(n,v)/l+.35,0.,1.)*r*r/dd*.80;
      float t=dot(v,l0);if(t>0.){float p=sqrt(max(0.,dd-t*t)),z=.02+t*.065;s0*=smoothstep(-z,z,p-r);}
      t=dot(v,l3);if(t>0.){float p=sqrt(max(0.,dd-t*t)),z=.02+t*.04;s1*=smoothstep(-z,z,p-r);}
      t=dot(v,rf);float m=t*t-dd+r*r;if(t>0.&&m>0.){t-=sqrt(m);if(t<hit){hit=t;who=k;}}}
    float under=mix(.45,1.,smoothstep(-R,-.5,q.y+q.z*.35)); // 積まれた山の下のほうは、部屋の光が届きにくい
    vec3 dif=irr(n)*ao*under;s0*=wire(q,l0);s1*=wire(q,l3);
    dif+=LK[0]*max(0.,dot(n,l0))/(d0*d0)*s0+LK[3]*max(0.,dot(n,l3))/(d3*d3)*s1;for(int i=1;i<3;i++){vec3 l=LP[i]-q;float d=length(l);dif+=LK[i]*max(0.,dot(n,l/d)*.85+.15)/(d*d)*ao;}
    float F=.04+.96*pow(1.-max(0.,-dot(rd,n)),5.);vec3 sp;
    if(who>=0){vec3 m=(q+rf*hit-texelFetch(data,ivec2(who,0),0).xyz)/r;sp=COL[int(texelFetch(data,ivec2(who,0),0).w)%8]*(irr(m)*.5+LK[0]*max(0.,dot(m,l0))/(d0*d0)*.6);}
    else{sp=sky(rf,2.2)*under;sp+=glint(q,rf,0,.02)*wire(q,rf)+glint(q,rf,1,.02)+glint(q,rf,2,.05)+glint(q,rf,3,.02);}
    vec3 col=alb*dif*(1.-F)+sp*F*.8+(sky(rf,5.)*ao+(glint(q,rf,0,.22)*s0+glint(q,rf,3,.22)*s1)*.7)*.03;
    o=vec4(tone(col),1.)*a;}`;
  /* 針金と取っ手。いつもカメラを向く帯に、丸い棒の明るさを付ける。速く回っている間は、動いた幅だけ広げて薄くする */
  const WV=HEAD+`layout(location=0)in vec3 p;layout(location=1)in vec3 t;layout(location=2)in vec4 k;out vec3 P,X,Y;out vec2 v;out float hw,thin,lean;flat out int mat;uniform float BLUR;uniform float PX;
  void main(){float c=cos(ANG),s=sin(ANG);mat3 A=mat3(1,0,0,0,c,s,0,-s,c);vec3 q=A*p,T=A*t,f=normalize(CAM-q);X=normalize(cross(T,f));Y=cross(X,T);float w=k.x+abs(dot(vec3(0,-q.z,q.y),X))*BLUR*.5;thin=k.x/w;hw=w/PX;float e=1.+1./hw;v=vec2(k.y*e,0);mat=int(k.z);lean=k.w;P=q;gl_Position=see(q+X*k.y*e*w);}`;
  const WF=HEAD+`in vec3 P,X,Y;in vec2 v;in float hw,thin,lean;flat in int mat;out vec4 o;uniform float SIDE;
  void main(){if(mat==0&&SIDE*dot(P,CAM-P)<0.||mat>0&&SIDE<0.)discard;float a=clamp((1.-abs(v.x))*hw+.5,0.,1.),x=clamp(v.x,-1.,1.);vec3 n=normalize(X*x+Y*sqrt(max(0.,1.-x*x))-cross(Y,X)*lean),rd=normalize(P-CAM),rf=reflect(rd,n),c=vec3(0);
    if(mat<2){int m=mat==0?7:1;for(int i=0;i<m;i++){float u=mat==0?mix((float(i)-3.)*.3,x,.2):x;vec3 N=mat==0?X*u+Y*sqrt(1.-u*u*.999):n,f=reflect(rd,N);c+=sky(f,2.5)+glint(P,f,0,.13)+glint(P,f,1,.13)+glint(P,f,2,.13)+glint(P,f,3,.13)+irr(N)*.30;}c*=(mat==0?vec3(.88,.62,.26):vec3(.86,.60,.24))/float(m);} // 針金は細いので、幅の中をならした明るさにする（点線に見えないように）
    else{vec3 d=irr(n);for(int i=0;i<4;i++){vec3 l=LP[i]-P;d+=LK[i]*max(0.,dot(n,normalize(l)))/dot(l,l);}float g=.5+.5*sin(P.x*9.+sin(P.x*23.)*1.3+n.y*3.);c=mix(vec3(.060,.014,.006),vec3(.215,.060,.022),g)*d+(sky(rf,3.5)+glint(P,rf,0,.25)+glint(P,rf,3,.25))*(.04+.96*pow(1.-max(0.,-dot(rd,n)),5.))*.9;}
    a*=mat==0?thin:1.;o=vec4(tone(c),1.)*a;}`;
  const MV=`#version 300 es
  out vec2 u;void main(){u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(u*2.-1.,0,1);}`,MF=`#version 300 es
  precision highp float;in vec2 u;out vec4 o;uniform sampler2D pic;uniform float K;void main(){o=texture(pic,u)*K;}`;

  /* o: {cam, env, lut, font(n)→番号の表記の描き方} */
  function view(canvas,o){
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:true});if(!gl)return flat(canvas,o);
    const [X0,Y0,W0,H0]=o.cam.rect,lamp=o.cam.lamp,prog=(v,f)=>{const p=gl.createProgram();for(const [t,s] of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);gl.attachShader(p,x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS)&&!gl.isContextLost())throw new Error(gl.getShaderInfoLog(x));}gl.linkProgram(p);const c={};return{p,u:n=>c[n]??=gl.getUniformLocation(p,n)};};
    const balls=prog(BV,BF),wires=prog(WV,WF),mixer=prog(MV,MF);
    const tex=(unit,img,mip)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);if(img)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);if(mip)gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;};
    tex(0,o.env,true);tex(1,o.lut);tex(2,null);const an=gl.getExtension('EXT_texture_filter_anisotropic');
    const data=gl.createTexture();gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,data);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,MAX+8,7,0,gl.RGBA,gl.FLOAT,null);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
    const pic=tex(4,null),fbo=gl.createFramebuffer();
    for(const g of[balls,wires]){gl.useProgram(g.p);['env','lut','art','data'].forEach((n,i)=>gl.uniform1i(g.u(n),i));gl.uniform3fv(g.u('CAM'),o.cam.pos);gl.uniform3fv(g.u('SH'),o.cam.sh.flat());gl.uniform3fv(g.u('LP'),lamp.flatMap(l=>l.pos));gl.uniform3fv(g.u('LK'),lamp.flatMap(l=>l.k));gl.uniform1fv(g.u('LS'),lamp.map(l=>l.size));gl.uniformMatrix3fv(g.u('ROT'),true,o.cam.rot.flat());gl.uniform1f(g.u('FOC'),o.cam.f);gl.uniform4f(g.u('RECT'),X0,Y0,W0,H0);}
    gl.useProgram(balls.p);gl.uniform3fv(balls.u('COL'),[...KEYS].flatMap(k=>COL[k]));gl.useProgram(mixer.p);gl.uniform1i(mixer.u('pic'),4);
    // 帯の形：[点…] と、それぞれの太さ → 三角形の並び
    const slope=(w,P,i)=>{const a=Math.max(0,i-1),b=Math.min(P.length-1,i+1);return cl((w[b]-w[a])/Math.hypot(P[b][0]-P[a][0],P[b][1]-P[a][1],P[b][2]-P[a][2]),-3,3);}; // 太さの変わり方（面の傾き）
    const V=[],ribbon=(P,w,m)=>{const T=P.map((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);return[0,1,2].map(j=>(b[j]-a[j])/l);}),at=(i,s)=>V.push(...P[i],...T[i],Array.isArray(w)?w[i]:w,s,m,Array.isArray(w)?slope(w,P,i):0);for(let i=0;i<P.length-1;i++){at(i,-1);at(i,1);at(i+1,-1);at(i+1,-1);at(i,1);at(i+1,1);}};
    for(let i=0;i<36;i++){const a=i*Math.PI/18;ribbon(Array.from({length:45},(_,k)=>{const t=.13+(Math.PI-.26)*k/44;return[-R*Math.cos(t),R*Math.sin(t)*Math.cos(a),R*Math.sin(t)*Math.sin(a)];}),.017,0);}
    for(let k=1;k<10;k++){const t=Math.PI*k/10,q=R*Math.sin(t);ribbon(Array.from({length:97},(_,j)=>[-R*Math.cos(t),q*Math.cos(j*Math.PI/48),q*Math.sin(j*Math.PI/48)]),k===3||k===7?.032:.017,0);}
    const hx=R+.72,DOT=Array.from({length:25},(_,i)=>-Math.cos(i*Math.PI/24)),knob=[[-.02,.02],[0,.10],[.06,.12],[.16,.09],[.36,.15],[.50,.16],[.58,.14],[.62,.11],[.66,.01]];ribbon([[hx,.03,0],[hx,-1.05,0]],.07,1);ribbon(DOT.map(u=>[hx+u*.13,0,0]),DOT.map(u=>.13*Math.sqrt(1-u*u)+.001),1);
    ribbon(Array.from({length:35},(_,i)=>[hx-.02+.68*i/34,-1.05,0]),Array.from({length:35},(_,i)=>{const x=-.02+.68*i/34,j=Math.max(1,knob.findIndex(k=>k[0]>=x-1e-6)),[a,p]=knob[j-1],[b,q]=knob[j],u=(x-a)/(b-a);return p+(q-p)*u*u*(3-2*u);}),2);
    const vao=gl.createVertexArray(),none=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(V),gl.STATIC_DRAW);[[0,3,0],[1,3,12],[2,4,24]].forEach(([i,n,at])=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,40,at);});
    gl.enable(gl.BLEND);const D=new Float32Array((MAX+8)*7*4);let w=0,h=0,lost=false;canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;});canvas.addEventListener('webglcontextrestored',()=>location.reload());
    /* 番号の文字を1枚に並べる（12×10） */
    function letters(max){const S=128,c=document.createElement('canvas');c.width=S*12;c.height=S*10;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';for(let n=1;n<=max;n++){g.save();g.translate(((n-1)%12+.5)*S,(Math.floor((n-1)/12)+.5)*S);o.font(g,n,S);g.restore();}
      gl.activeTexture(gl.TEXTURE2);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,4);}
    function size(k){const a=Math.round(W0*k),b=Math.round(H0*k);if(a===w&&b===h)return;w=canvas.width=a;h=canvas.height=b;gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,pic);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,pic,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);}
    /* 奥の玉から順に並べ、それぞれに、光や映り込みをさえぎりそうな玉を20個まで付ける */
    const cam=o.cam.pos,l0=lamp[0].pos,cost=new Float32Array(MAX+8),idx=[];
    function pack(L){
      const S=L.map(b=>[b,(b.x-cam[0])**2+(b.y-cam[1])**2+(b.z-cam[2])**2]).sort((a,b)=>b[1]-a[1]).map(a=>a[0]),n=S.length;D.fill(-1);
      for(let i=0;i<n;i++){const b=S[i],at=i*4;D.set([b.x,b.y,b.z,b.n*8+KEYS.indexOf(b.key)],at);D.set(b.q,(MAX+8)*4+at);
        const lx=l0[0]-b.x,ly=l0[1]-b.y,lz=l0[2]-b.z,ll=Math.hypot(lx,ly,lz);idx.length=0;
        for(let j=0;j<n;j++)if(j!==i){const c=S[j],x=c.x-b.x,y=c.y-b.y,z=c.z-b.z,d=Math.hypot(x,y,z),t=(x*lx+y*ly+z*lz)/ll,p=Math.sqrt(Math.max(0,d*d-t*t));cost[j]=t>0&&p<2.3*r?Math.min(d,.7+d*.25+p*.3):d;if(d<2.2||cost[j]<1.6)idx.push(j);}
        idx.sort((a,c)=>cost[a]-cost[c]);for(let k=0;k<20&&k<idx.length;k++)D[(MAX+8)*4*(2+(k>>2))+at+(k&3)]=idx[k];}
      gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,data);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,MAX+8,7,gl.RGBA,gl.FLOAT,D);return n;
    }
    function layer(L,ang,blur){
      gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);const px=W0/w/100;
      const rib=s=>{gl.useProgram(wires.p);gl.bindVertexArray(vao);gl.uniform1f(wires.u('ANG'),ang);gl.uniform1f(wires.u('BLUR'),blur);gl.uniform1f(wires.u('PX'),px);gl.uniform1f(wires.u('SIDE'),s);gl.drawArrays(gl.TRIANGLES,0,V.length/10);};
      rib(-1);const n=pack(L);if(n){gl.useProgram(balls.p);gl.bindVertexArray(none);gl.uniform1f(balls.u('ANG'),ang);gl.uniform1f(balls.u('PX'),px);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);}rib(1);
    }
    /* shots：1コマの間の [玉の並び, カゴの角度]。2つ以上あれば、重ねてぶれにする */
    function draw(shots,blur){
      if(lost||!w)return;gl.bindFramebuffer(gl.FRAMEBUFFER,null);if(shots.length===1){layer(shots[0][0],shots[0][1],blur);return;}
      gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
      for(const [L,a] of shots){gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);layer(L,a,blur);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.blendFunc(gl.ONE,gl.ONE);gl.useProgram(mixer.p);gl.bindVertexArray(none);gl.uniform1f(mixer.u('K'),1/shots.length);gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,pic);gl.drawArrays(gl.TRIANGLES,0,3);}
    }
    return{letters,size,draw};
  }
  /* WebGL2 が使えないとき：玉の絵と線だけで描く */
  function flat(canvas,o){
    const g=canvas.getContext('2d'),[X0,Y0,W0,H0]=o.cam.rect,C=o.cam.pos,M=o.cam.rot;let k=1;
    const see=(x,y,z)=>{const v=[x-C[0],y-C[1],z-C[2]],[a,b,c]=M.map(m=>m[0]*v[0]+m[1]*v[1]+m[2]*v[2]);return[960+o.cam.f*a/-c-X0,540-o.cam.f*b/-c-Y0,o.cam.f/-c];};
    return{letters(){},size(s){k=s;canvas.width=W0*k;canvas.height=H0*k;},draw(shots){
      const [L,ang]=shots[0];g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,W0,H0);
      const net=s=>{g.strokeStyle=s<0?'#7a5620':'#d8a850';g.lineWidth=2.6;g.beginPath();for(let i=0;i<36;i++){const a=i*Math.PI/18+ang;if(Math.sin(a)*s<0)continue;for(let j=0;j<=24;j++){const t=.13+(Math.PI-.26)*j/24,[x,y]=see(-R*Math.cos(t),R*Math.sin(t)*Math.cos(a),R*Math.sin(t)*Math.sin(a));j?g.lineTo(x,y):g.moveTo(x,y);}}g.stroke();};
      net(-1);for(const b of[...L].sort((a,c)=>a.z-c.z)){const [x,y,q]=see(b.x,b.y,b.z),s=q*r;g.drawImage(o.ball[b.key],x-s*1.024,y-s*1.024,s*2.048,s*2.048);g.save();g.translate(x,y);g.fillStyle='#17110f';g.textAlign='center';g.textBaseline='middle';o.font(g,b.n,s*1.4);g.restore();}
      net(1);const c=Math.cos(ang),s=Math.sin(ang),a=see(R+.72,0,0),b=see(R+.72,-1.05*c,-1.05*s),e=see(R+1.36,-1.05*c,-1.05*s);g.lineCap='round';g.lineWidth=14;g.strokeStyle='#c8953c';g.beginPath();g.moveTo(...a.slice(0,2));g.lineTo(...b.slice(0,2));g.stroke();g.lineWidth=28;g.strokeStyle='#6d2f18';g.beginPath();g.moveTo(...b.slice(0,2));g.lineTo(...e.slice(0,2));g.stroke();
    }};
  }
  /* 1コマ分進めて描く。速く動いている間は、コマの間を細かく分けて重ねる */
  let eye=null,dirty=true;const copy=()=>B.map(b=>({...b,q:[...b.q]}));
  function tick(dt){
    if(!eye)return;const still=quiet();if(still&&!dirty)return;
    const om=spinning?Math.abs(speed(time)):0,n=om>1.5?4:1,shots=[];for(let i=0;i<n;i++){run(dt/n);shots.push([n>1?copy():B,angle]);}
    eye.draw(shots,n>1?Math.min(.1745,om/60)*1.0:om*.004);dirty=!still;
  }
  return{R,r,fill(l,s){fill(l,s);dirty=true;},spin(n){spin(n);dirty=true;},tick,
    init(canvas,o){eye=view(canvas,o);},letters(m){eye.letters(m);dirty=true;},size(k){if(eye){eye.size(k);dirty=true;}},
    /* 途中を飛ばす（「動きを減らす」設定や、確認のとき）。引いた玉はもう抜けたことにする */
    skip(){if(out){B.splice(B.indexOf(out),1);out=null;}B=B.filter(b=>!b.fall);spinning=false;angle=0;for(const [n,k] of queue)B.push(make(n,k,rnd(-1,1),rnd(0,2),rnd(-1,1)));queue=[];for(let i=0;i<500;i++)step(0,true);for(const A of B)A.a=A.b=A.c=A.i=A.j=A.k=0;rub=peak=0;age=9;dirty=true;},
    /* 前に呼んでからの、玉のこすれ方：e 強さの合計、x いちばん強くこすれた所（-1 左 〜 1 右） */
    rub(){const o={e:rub,x:side/R};rub=peak=0;return o;},
    get quiet(){return quiet()&&!dirty;},
    get list(){return B.filter(b=>!b.fall).map(b=>b.n).concat(queue.map(q=>q[0]));},get state(){return{time,spinning,out:out&&{y:out.y,x:out.x,z:out.z,fall:out.fall},n:B.length};}};
})();
