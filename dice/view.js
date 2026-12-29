/* サイコロを描く。角を丸めた多面体（形は shapes.js）に光線を当てて描くので、どの向きでも正しい形・映り込み・影になる。
   mode 0=写実（木。コインは金属。Blender で描いた台と同じ光：部屋の HDRI と、左ななめ上の主光源1つ。明るさの曲線も同じ）、1=アニメ調（色の段を分けて、太い線で囲む） */
window.DiceView=function(canvas,o){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true});if(!gl)throw new Error('WebGL2');
  const V=`#version 300 es
  in vec2 p;void main(){gl_Position=vec4(p,0,1);}`;
  const F=`#version 300 es
  precision highp float;out vec4 o;
  uniform sampler2D art,dent,env,lut;uniform vec2 res,tray;uniform vec3 cam;uniform float el,foc,H,mode,KK,CLIP,FS;uniform int N,FN,LB;uniform vec4 PL[20];uniform vec3 UP[20];uniform vec2 GRID,CO;uniform vec4 WIN[3],CN;uniform float CUT,WRAP,ID,ONLY;uniform vec4 OV;uniform vec3 WD[3];uniform mat3 M[3];uniform vec3 P[3],PLAIN,KEY,KC,SH[9];
  vec3 lin(vec3 v){return pow(v,vec3(2.2));}
  // 面までの距離の大きいほうから2つ。差が小さい所は、辺の近く
  vec2 top2(vec3 p,out int id){float a=-1e9,b=-1e9;id=0;for(int i=0;i<FN;i++){float d=dot(p,PL[i].xyz)-PL[i].w;if(d>a){b=a;a=d;id=i;}else b=max(b,d);}if(CN.w>0.){float d=abs(p.x)*CN.x+length(p.yz)*CN.y-CN.z;if(d>a){b=a;a=d;id=FN;}else b=max(b,d);}return vec2(a,b);} // CN：細長い形の、とがった両端（円すい）
  float SD=1.; // サイコロごとの違い
  // コイン：CO=(半径,厚みの半分)。角の丸みは KK
  float cd(vec3 p){vec2 d=vec2(length(p.xy)-CO.x,abs(p.z)-CO.y)+KK;return min(max(d.x,d.y),0.)+length(max(d,0.))-KK;}
  /* 出た目を、上から朱色に染める。x=染まった割合、y=境目の光。WIN=(面の番号。3面・4面は -2,文字の上端,下端,進み) */
  vec2 dye(vec3 p,int id,int fi,vec3 U,vec3 nf){vec4 w=WIN[id];if(w.w<=0.||w.x>-1.&&int(w.x+.5)!=fi)return vec2(0);
    if(w.x<-1.){float a=dot(p,WD[id]);for(int k=0;k<LB;k++)if(-dot(p,PL[k].xyz)>a+.001)return vec2(0);U=WRAP>.5?normalize(cross(WD[id],vec3(1,0,0))):normalize(WD[id]-nf*dot(WD[id],nf));}
    float d=dot(p,U)-mix(w.y+.05,w.z-.05,w.w);return vec2(smoothstep(-.014,.014,d),exp(-d*d/.0016)*smoothstep(0.,.06,w.w)*smoothstep(1.,.90,w.w));}
  const vec3 SHU=vec3(.50,.006,.010); // 濃い朱色。明るい木の上でも読める濃さ
  // 手で磨いた角：丸みの大きさが、場所によって少し違う
  float rk(vec3 p){return mode>.5?KK:KK*(1.+.17*sin(p.x*2.3+SD)*sin(p.y*2.9+SD*1.7)+.12*sin(p.z*3.7+p.x*1.9+SD*2.3)+.09*sin(p.y*8.1-p.z*6.7+SD));}
  float sd(vec3 p){if(CO.x>0.)return cd(p);int i;vec2 m=top2(p,i);float k=rk(p),h=max(k-(m.x-m.y),0.)/k,b=m.x+h*h*k*.25,s=length(p)-CLIP,q=KK*.7;h=max(q-abs(b-s),0.)/q;if(CN.w>0.)s=max(s,abs(p.x)-CUT);h=max(q-abs(b-s),0.)/q;return max(b,s)+h*h*q*.25;}
  vec3 nor(vec3 p){vec2 e=vec2(.004*H,-.004*H);return normalize(e.xyy*sd(p+e.xyy)+e.yyx*sd(p+e.yyx)+e.yxy*sd(p+e.yxy)+e.xxx*sd(p+e.xxx));}
  // 面の絵：面の数だけ、GRID の升に並べた画像
  vec2 face(vec3 p,out int id,out vec3 U,out vec3 R,out float w,out bool ok){int i;vec2 m=top2(p,i);w=m.x-m.y;ok=i<LB;if(CN.w>0.){if(WRAP>.5&&ok)w=m.x-abs(p.x)*CN.x-length(p.yz)*CN.y+CN.z;if(i>=FN)i=0;}if(CO.x>0.){float r=length(p.xy);ok=r<CO.x-KK*.6&&abs(p.z)>CO.y-KK*.6;w=ok?CO.x-r:KK*2.;}id=i;U=UP[i];R=cross(U,PL[i].xyz);vec2 u=clamp(vec2(dot(p,R),-dot(p,U))/FS*.5+.5,.004,.996);float f=float(i);return(vec2(mod(f,GRID.x),floor(f/GRID.x))+u)/GRID;}
  float hit(vec3 g,vec3 l,int skip){for(int i=0;i<N;i++){if(i==skip)continue;vec3 v=g-P[i];float b=dot(v,l),c=dot(v,v)-CLIP*CLIP;if(b*b<c)continue;vec3 ro=v*M[i],d=l*M[i];float h=sqrt(b*b-c),n=mode>.5?-1e9:-b-h,f=mode>.5?1e9:-b+h;
    for(int k=0;k<FN;k++){float e=dot(d,PL[k].xyz),t=(PL[k].w*(mode>.5?.965:.978)-dot(ro,PL[k].xyz))/e;if(e<0.)n=max(n,t);else f=min(f,t);}if(CN.w>0.){float t0=(-CN.w-ro.x)/d.x,t1=(CN.w-ro.x)/d.x;n=max(n,min(t0,t1));f=min(f,max(t0,t1));}if(CO.x>0.){float a=dot(d.xy,d.xy),e=dot(ro.xy,d.xy),q=e*e-a*(dot(ro.xy,ro.xy)-CO.x*CO.x*.96);if(q<0.)continue;q=sqrt(q);n=max(n,(-e-q)/a);f=min(f,(-e+q)/a);}if(n<f&&f>0.)return 0.;}return 1.;}
  vec3 sky(vec3 d,float l){vec3 e=textureLod(env,vec2(.5+atan(d.x,d.y)/6.2831853,.5-asin(clamp(d.z,-1.,1.))/3.14159265),l).rgb;e*=e;return e*e*16.;}
  vec3 tone(vec3 v){v=clamp((log2(max(v,1e-5))+10.)/16.,0.,1.);return vec3(texture(lut,vec2(v.r,.5)).r,texture(lut,vec2(v.g,.5)).g,texture(lut,vec2(v.b,.5)).b);}
  // 木：丸太から削り出したように、年輪と繊維を立体の座標で決める。面をまたいで木目がつながる
  float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
  float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
  const mat3 LOG=mat3(0.9829,0.1381,-0.1219,-0.1392,0.9903,0.0000,0.1207,0.0170,0.9925); // 丸太の軸を、サイコロの軸から少し傾ける。導管が、面では短い線、木口では点になる
  // 導管：木目の向きに長い、細い管。SC=(長さ,太さ) の逆数
  float tubes(vec3 p,vec2 SC,float dens){vec3 q=vec3(p.x*SC.x,p.yz*SC.y),i;i.yz=floor(q.yz);q.x+=h3(vec3(i.yz,7.))*9.;i.x=floor(q.x);vec3 f=vec3(q.x-i.x,q.yz-i.yz);float r=h3(i+31.),a=h3(i+57.),b=h3(i+83.);if(r>dens)return 0.;
    vec2 c=vec2(.3+.4*a,.3+.4*b);float l=.5-abs(f.x-.5),w=mix(.10,.20,h3(i+11.))*smoothstep(.02,.22,l);return 1.-smoothstep(w*.6,w*1.25+.02,length(f.yz-c));}
  /* 一つのかたまりとしての木。立体の座標だけで決まるので、角をまたいで木目が続く。rgb=色、a=でこぼこの高さ */
  vec4 wood(vec3 p,float cut){
    p=LOG*p+vec3(SD*7.3,0,0);vec2 c=p.yz-vec2(2.1+.3*sin(SD*3.),-1.7);
    float d=length(c)+.13*(vn(vec3(p.x*.30,p.yz*.75))-.5)+.030*(vn(vec3(p.x*.9,p.yz*3.))-.5),u=d*10.5+.9*vn(vec3(d*3.2,SD,4.)),g=fract(u),y=floor(u); // 年輪の間は約0.9ミリ
    float late=smoothstep(.15,.88,g)*(1.-smoothstep(.88,1.,g))*(.55+.45*h3(vec3(y,3.,SD))); // だんだん濃くなって、急に薄くなる
    float fib=vn(vec3(p.x*1.4,p.yz*24.))*.6+vn(vec3(p.x*3.,p.yz*58.))*.4,blot=vn(vec3(p.x*.5,p.yz*1.3)+20.);
    float por=max(tubes(p,vec2(1.3,16.),.50-.36*late),.75*tubes(p+3.7,vec2(2.,24.),.46-.32*late))*cut;
    vec3 k=mix(vec3(.60,.355,.165),vec3(.375,.185,.068),late);k*=.90+.20*fib;k*=.86+.28*blot;k=mix(k,k*vec3(.34,.27,.22),por*.8);
    return vec4(k,fib*.22-por-late*.10);}
  vec3 irr(vec3 n){return max(vec3(0),SH[0]*.282095+.488603*(SH[1]*n.y+SH[2]*n.z+SH[3]*n.x)+1.092548*(SH[4]*n.x*n.y+SH[5]*n.y*n.z+SH[7]*n.x*n.z)+SH[6]*.315392*(3.*n.z*n.z-1.)+SH[8]*.546274*(n.x*n.x-n.y*n.y));} // 部屋の光（ならしたもの）
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  vec3 side(vec3 l){return normalize(cross(l,vec3(0,1,0)));}
  void main(){
    vec2 s=vec2(gl_FragCoord.x-res.x*.5,gl_FragCoord.y-res.y*.5)*(1920./res.x);float S=sin(el),C=cos(el),px=1920./res.x/foc;
    vec3 rd=normalize(vec3(s.x,foc*C+s.y*S,-foc*S+s.y*C));
    // いちばん手前のサイコロ
    float best=1e9,cov=0.,line=0.;int id=-1;vec3 hp;float near=1e9;
    if(ONLY!=1.)for(int i=0;i<N;i++){
      vec3 ro=transpose(M[i])*(cam-P[i]),d=transpose(M[i])*rd;float b=dot(ro,d),c=dot(ro,ro)-CLIP*CLIP*1.04;if(b*b-c<0.)continue;
      SD=(float(i)+ID)*2.1+1.;float t=-b-sqrt(b*b-c),m=1e9,tm=t;bool ok=false;
      for(int k=0;k<44;k++){float e=sd(ro+d*t);if(e<m){m=e;tm=t;}if(e<.0006*H){ok=true;break;}t+=e;if(t>-b+CLIP)break;}
      if(ok){if(t<best){best=t;id=i;hp=ro+d*t;cov=1.;}}else{float w=px*tm;near=min(near,m/w);if(best>1e8&&m<w){if(cov<1.-m/w){cov=1.-m/w;id=i;hp=ro+d*tm;}}}
    }
    float ink=mode>.5?1.-smoothstep(foc*.0021,foc*.0021+1.5,near):0.; // 外側の太い線
    vec4 dst=vec4(0);
    // 台に落ちる影
    vec3 g=cam-rd*(cam.z/rd.z);bool in_=abs(g.x)<tray.x&&abs(g.y)<tray.y;float nd=1e9;for(int i=0;i<N;i++)nd=min(nd,length(g.xy-P[i].xy)-P[i].z*(mode>.5?.9:1.2));
    bool off_=false; // アニメ調の台は丸いので、外には影を落とさない
    if(ONLY<2.&&cov<1.&&in_&&nd<H*4.2){
      if(mode>.5){if(length((s-OV.xy)/OV.zw)>1.)off_=true;float v=off_?1.:hit(g+vec3(0,0,.01),normalize(vec3(-.42,.36,1.)),-1);dst=vec4(vec3(.17,.05,.38)*.42,.42)*(1.-v);}
      else{
        // 主光源の影（離れるほどぼける）＋ 部屋の光が届きにくい所（広く淡い）＋ 接している所（細く濃い）
        float n=ign(gl_FragCoord.xy),a=0.,q=1.,near_=1.;vec3 l=normalize(KEY-g),x=side(l),y=cross(l,x);
        for(int i=0;i<24;i++){float r=sqrt((float(i)+n)/24.),t=float(i)*2.399963+n*6.283;a+=hit(g,normalize(KEY-g+(x*cos(t)+y*sin(t))*r*.95),-1);}a/=24.;
        for(int i=0;i<N;i++){vec3 v=P[i]-g;float e=dot(v,v),z=max(v.z,0.)/sqrt(e);SD=(float(i)+ID)*2.1+1.;q*=1.-min(.85,z*H*H*1.5/e);float d=max(0.,length(v)>CLIP*1.6?9.:sd((g-P[i])*M[i]));near_*=(1.-.72*exp(-d/.045))*(1.-.42*exp(-d/.20));}
        float key=dot(KC,vec3(.6,.3,.1))*l.z/dot(KEY-g,KEY-g),en=dot(irr(vec3(0,0,1)),vec3(.6,.3,.1));float f=(key*a+en*q)/(key+en)*near_;dst=vec4(0,0,0,(1.-pow(f,.60))*(1.-smoothstep(H*3.4,H*4.2,nd)));}
    }
    if(ink>0.)dst=mix(dst,vec4(.085,.05,.20,1.),ink);
    if(cov>0.){
      SD=(float(id)+ID)*2.1+1.;vec3 n=nor(hp),U,R;float gap;bool ok;int fi;vec2 uv=face(hp,fi,U,R,gap,ok);float w=px*min(best,40.)*.65/FS/GRID.x/max(.25,abs(dot(M[id]*n,rd)));
      vec3 al=ok?textureGrad(art,uv,vec2(w,0),vec2(0,w*GRID.x/GRID.y)).rgb:PLAIN,q=M[id]*hp+P[id],col;float flat_=smoothstep(rk(hp)*.2,rk(hp)*.85,gap)*(ok?1.:.999);
      if(mode<.5){
        // 彫り込み：面の下へ視線を進め、溝の底や壁に当たる所を探す。深さは文字で約0.25ミリ、目のくぼみで約0.5ミリ
        const float DEEP=.10;vec2 G=vec2(1.,-1.)/(2.*FS)/GRID,gx=vec2(w,0),gy=vec2(0,w*GRID.x/GRID.y);vec3 v=rd*M[id],Nf=PL[fi].xyz,lk=normalize(KEY-q)*M[id];
        float dn=max(.12,-dot(v,Nf)),deep=0.,cs=1.,s0=0.;vec2 tv=vec2(dot(v,R),dot(v,U))/dn*G,uv0=uv;vec2 lb=(vec2(mod(float(fi),GRID.x),floor(float(fi)/GRID.x))+.004)/GRID,ub=lb+.992/GRID;
        if(ok){float pr=0.;for(int i=0;i<12;i++){float h=textureGrad(dent,clamp(uv0+tv*deep,lb,ub),gx,gy).r*DEEP;if(h<=deep+.0002){if(i>0){float o0=deep-pr,k=clamp((s0-pr)/max(1e-5,(s0-pr)+(deep-h)),0.,1.);deep=pr+o0*k;}break;}s0=h;pr=deep;deep+=DEEP/12.;}
          uv=clamp(uv0+tv*deep,lb,ub);float up=max(.15,dot(lk,Nf));vec2 tl=vec2(dot(lk,R),dot(lk,U))/up*G;for(int i=1;i<=6;i++){float r=deep*(1.-float(i)/6.5),h=textureGrad(dent,clamp(uv+tl*(deep-r),lb,ub),gx,gy).r*DEEP;cs=min(cs,1.-smoothstep(.001,.009,r-h));}}
        if(CO.x>0.){ // コイン：使いこんだ金色の金属。字と縁が高く、低い所に汚れがたまる
          vec2 e=vec2(.0050)/GRID;float a0=textureGrad(dent,uv-vec2(e.x,0),gx,gy).r,a1=textureGrad(dent,uv+vec2(e.x,0),gx,gy).r,b0=textureGrad(dent,uv-vec2(0,e.y),gx,gy).r,b1=textureGrad(dent,uv+vec2(0,e.y),gx,gy).r,own=textureGrad(dent,uv,gx,gy).r*4.,avg=textureLod(dent,uv,4.5).r*4.;
          vec3 wq=vec3(hp.xy*mat2(.8,-.6,.6,.8),SD);float s1=vn(vec3(wq.x*2.5,wq.y*95.,SD))-.5,s2=vn(vec3(wq.x*80.,wq.y*3.,SD+5.))-.5,bl=vn(vec3(hp.xy*2.2,SD*3.))*.6+vn(vec3(hp.xy*7.,SD*5.))*.4,grime=0.,fd=0.;
          if(ok){n=normalize(n+1.35*DEEP/(2.*.0050*2.*FS)*(R*(a1-a0)-U*(b1-b0))+(R*(s1*.05+(bl-.5)*.03)+U*(s2*.05)));fd=clamp(own,0.,1.);grime=fd*clamp(.42+1.9*(1.-avg),0.,1.)*(.60+.75*bl);}
          else if(abs(hp.z)<CO.y-KK*.5){float a=atan(hp.y,hp.x)*84.,k=smoothstep(1.4,.5,84./CO.x*px*best/max(.2,abs(dot(M[id]*n,rd))));n=normalize(n+vec3(-hp.y,hp.x,0.)/CO.x*.75*cos(a)*k);grime=.45*(.5-.5*sin(a))*k;} // 縁のぎざぎざ
          grime=clamp(grime,0.,1.);vec3 W=M[id]*n,Wf=M[id]*nor(hp),l=normalize(KEY-q),r=reflect(rd,W);
          float sh=0.,n0=ign(gl_FragCoord.xy);vec3 x=side(l),y=cross(l,x);for(int i=0;i<6;i++){float t=(float(i)+n0)*2.513,k=sqrt((float(i)+n0)/6.);sh+=hit(q+Wf*.03,normalize(KEY-q+(x*cos(t)+y*sin(t))*k*.95),id)/6.;}sh*=mix(1.,cs,.8)*smoothstep(-.02,.12,dot(Wf,l));
          vec3 F0=mix(vec3(1.,.70,.30),vec3(.86,.52,.19),bl*.6)*mix(1.12,.50,fd)*mix(vec3(1.),vec3(.20,.14,.09),grime);float ro=.30+.10*bl+.35*grime,a2=ro*ro*ro*ro,nl=max(0.,dot(W,l)),nv=max(.05,dot(W,-rd));vec3 h=normalize(l-rd);float nh=max(0.,dot(W,h)),dd=nh*nh*(a2-1.)+1.,gg=.5/mix(2.*nl*nv,nl+nv,ro);
          vec3 kl=KC*sh/dot(KEY-q,KEY-q),F=F0+(1.-F0)*pow(1.-nv,5.)*(1.-grime);float ao=1.;for(int i=0;i<N;i++)if(i!=id){vec3 v=P[i]-q;ao*=1.-.4*smoothstep(H*2.8,H*1.2,length(v))*max(0.,dot(Wf,normalize(v)));}
          float low=mix(1.,.30,smoothstep(.05,-.25,r.z)*exp(-max(q.z,0.)/(H*.8)))*(1.-.7*exp(-max(q.z,0.)/.06)*step(Wf.z,.5));
          vec3 E=sky(r,4.2+ro*2.)*.75+irr(r)*.55,C=(E*F*ao*low+kl*nl*(a2/dd/dd*gg*F+F0*.30))*1.08;
          if(ok){float en=smoothstep(.45,.85,1.-textureGrad(art,uv,gx,gy).g);vec2 dy=dye(hp,id,fi,U,Nf);vec3 e=mix(vec3(.012,.010,.009),SHU,dy.x);C=mix(C,e*(kl*nl+irr(W)*ao*low)+(kl*nl*a2/dd/dd*gg*.05+E*.04*low)+SHU*.07*dy.x+vec3(1.,.62,.22)*.55*dy.y,en);} // 字は、つやのある黒の塗り
          col=tone(C);
          dst=vec4(col*cov,cov)+dst*(1.-cov);o=dst;return;}
        vec3 hq=hp+v/dn*deep; // 溝の中でも、木は続いている
        vec3 lp=LOG*hq;float cut=mix(1.,.40,smoothstep(.15,.65,abs((LOG*Nf).x)));vec4 wd=wood(hq,cut);float bl=vn(vec3(lp.x*7.,lp.yz*46.)+SD)-.5,bm=vn(hq*13.+SD)-.5; // インクは、繊維にそって少しにじむ
        vec2 jit=(vec2(bl*.018+bm*.010,bm*.016-bl*.008))*G;al=ok?textureGrad(art,clamp(uv+jit,lb,ub),gx,gy).rgb:PLAIN;float ink_=smoothstep(.12,.75,1.-min(al.g,al.b)),wear=smoothstep(.30,.46,bl+.35*bm)*.55;vec2 dy=dye(hp,id,fi,U,Nf);wear*=1.-.85*dy.x;
        vec2 e=vec2(.0062)/GRID;float a0=textureGrad(dent,uv-vec2(e.x,0),gx,gy).r,a1=textureGrad(dent,uv+vec2(e.x,0),gx,gy).r,b0=textureGrad(dent,uv-vec2(0,e.y),gx,gy).r,b1=textureGrad(dent,uv+vec2(0,e.y),gx,gy).r;
        float sl=DEEP/(2.*.0062*2.*FS);n=normalize(n+flat_*sl*1.25*(R*(a1-a0)-U*(b1-b0)));
        float eps=.009;vec3 bg=vec3(wood(hq+vec3(eps,0,0),cut).a,wood(hq+vec3(0,eps,0),cut).a,wood(hq+vec3(0,0,eps),cut).a)-wd.a;bg-=n*dot(bg,n);n=normalize(n-bg*mix(.34,.50,ink_)); // 導管のくぼみと繊維。溝の中は少し粗い
        vec3 W=M[id]*n,Wf=M[id]*nor(hp),r=reflect(rd,W),l=normalize(KEY-q);float edge=(1.-flat_)*(.25+.75*vn(hp*4.+SD));wd.rgb*=1.+.22*edge; // 角は、すれて少し明るい
        vec3 base=wd.rgb*vec3(.80,.74,.66)*(.96+.10*sin(SD*5.)),inkc=lin(al)*(.5+.4*wd.rgb/.45)*.8+vec3(.004,.002,.001);inkc=mix(inkc,SHU*(.90+.20*wd.rgb.r),dy.x);al=mix(base,mix(inkc,base*.42,wear),ink_);al*=1.-.35*smoothstep(0.,.025,deep)*(1.-.75*dy.x*ink_); // 溝の中は暗い
        float s1=0.,n0=ign(gl_FragCoord.xy);vec3 x=side(l),y=cross(l,x);for(int i=0;i<6;i++){float t=(float(i)+n0)*1.0472*2.4,k=sqrt((float(i)+n0)/6.);s1+=hit(q+Wf*.03,normalize(KEY-q+(x*cos(t)+y*sin(t))*k*.95),id)/6.;}s1*=cs*smoothstep(-.02,.12,dot(Wf,l));
        float low=1.-.62*exp(-max(q.z,0.)/(H*.55))*(1.-.75*max(Wf.z,0.)),ao=low*(1.-.80*exp(-max(q.z,0.)/.07)*step(Wf.z,.5));for(int i=0;i<N;i++)if(i!=id){vec3 v=P[i]-q;ao*=1.-.40*smoothstep(H*2.8,H*1.0,length(v))*max(0.,dot(Wf,normalize(v)));}
        float nl=max(0.,dot(W,l));vec3 kl=KC*s1/dot(KEY-q,KEY-q);
        // つや：油で仕上げた木。溝の中は、つやがない
        float ro=mix(.44,.80,ink_)+.12*(.5-wd.a*.5)*(1.-ink_),a2=ro*ro*ro*ro,nv=max(.05,dot(W,-rd));vec3 h=normalize(l-rd);float nh=max(0.,dot(W,h)),dd=nh*nh*(a2-1.)+1.,gg=.5/mix(2.*nl*nv,nl+nv,ro),fk=(.04+.96*pow(1.-max(0.,dot(h,-rd)),5.))*mix(1.,.30,ink_),fe=(.04+.45*pow(1.-nv,5.))*mix(1.,.35,ink_);
        vec3 E=sky(r,6.)*fe*mix(.55,1.,flat_)*ao*mix(1.,.35,smoothstep(.1,-.3,r.z)*step(q.z,H*1.6));
        col=al*(kl*nl+irr(W)*ao)+kl*nl*a2/dd/dd*gg*fk+E+(SHU*.07*dy.x+vec3(1.,.62,.22)*.55*dy.y)*ink_;col=tone(col);
      }else{
        vec3 W=M[id]*n;float d=dot(W,normalize(FN==4||LB==3?vec3(-.25,-.95,1.):vec3(-.36,.30,1.))),h=hit(q+W*.03,normalize(vec3(-.42,.36,1.)),id);
        vec3 sh=d>.62&&h>.5?vec3(1.):d>.16?vec3(.80,.80,1.):vec3(.60,.56,.90);col=al*sh; // 明るい面・横の面・影の面の3段
        float e=1.-flat_;col=mix(col,vec3(1.),step(.5,e)*step(.30,d)*.92);col=mix(col,vec3(.42,.34,.78),step(.5,e)*step(d,-.05)*.6); // 角の光
        if(d>.62&&dot(al,vec3(.333))>.72){vec2 c=vec2(dot(q-P[id],vec3(.78,-.62,0)),0.)/H;float b=c.x+.0;if(b<-.62&&b>-.74||b<-.80&&b>-.84)col=mix(col,vec3(1.),.75);}
      }
      dst=vec4(col*cov,cov)+dst*(1.-cov);
    }
    o=dst;}`;
  const Q=gl.createProgram();for(const [t,s] of[[gl.VERTEX_SHADER,V],[gl.FRAGMENT_SHADER,F]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));gl.attachShader(Q,h);}
  gl.bindAttribLocation(Q,0,'p');gl.linkProgram(Q);if(!gl.getProgramParameter(Q,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(Q));gl.useProgram(Q);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const U=n=>gl.getUniformLocation(Q,n),an=gl.getExtension('EXT_texture_filter_anisotropic'),T={};
  const put=(k,n,src,mip,wrap,own)=>{const t=own||T[n]||(T[n]=gl.createTexture());gl.activeTexture(gl.TEXTURE0+k);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap?gl.REPEAT:gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);if(mip){gl.generateMipmap(gl.TEXTURE_2D);if(an&&!wrap)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,8);}gl.uniform1i(U(n),k);return t;};
  put(2,'env',o.env,true,true);put(3,'lut',o.lut);gl.uniform3f(U('cam'),...o.cam.pos);gl.uniform1f(U('el'),o.cam.el);gl.uniform1f(U('foc'),o.cam.f);gl.uniform4f(U('OV'),o.oval[0]-960,540-o.oval[1],o.oval[2],o.oval[3]);gl.uniform3f(U('KEY'),...o.cam.key);gl.uniform3f(U('KC'),...o.cam.kc);gl.uniform3fv(U('SH'),new Float32Array(o.cam.sh.flat()));
  const L={};for(const n of['res','H','mode','N','M','P','tray','KK','CLIP','FS','FN','LB','PL','UP','GRID','PLAIN','CO','WIN','WD','CN','CUT','WRAP','ID','ONLY'])L[n]=U(n);
  const kinds=new Map(),[cx,cy,cz]=o.cam.pos,sn=Math.sin(o.cam.el),cs=Math.cos(o.cam.el);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const see=(x,y,z)=>{const Y=y-cy,H=z-cz,d=Y*cs-H*sn;return[960+o.cam.f*(x-cx)/d,540-o.cam.f*(Y*sn+H*cs)/d];}; // 1920×1080 の画面の位置
  /* S:形（DiceShape）、z:大きさの倍率、grid:面の絵の升の数、plain:文字のない面の色 */
  function shape({S,grid,plain,art,dent},z){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,art);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,dent);gl.uniform1i(L.FN,S.F.length);gl.uniform1i(L.LB,S.labels);gl.uniform4fv(L.PL,new Float32Array(S.F.flatMap(f=>[...f.n,f.d*z])));gl.uniform3fv(L.UP,new Float32Array(S.F.flatMap(f=>f.up)));gl.uniform1f(L.KK,S.k*z);gl.uniform1f(L.CLIP,S.clip*z);gl.uniform1f(L.FS,S.s*z);gl.uniform1f(L.H,S.r*z*.577);gl.uniform2f(L.GRID,...grid);gl.uniform3f(L.PLAIN,...plain);{const b=S.rod,c=b&&[b.a,b.c-b.b],l=b&&Math.hypot(...c);gl.uniform4fv(L.CN,b?[c[0]/l,c[1]/l,b.c*c[0]/l*z,(b.b+(b.c-b.b)*.55)*z]:[0,0,0,0]);gl.uniform1f(L.CUT,b?(b.c-.12)*z:0);gl.uniform1f(L.WRAP,S.wrap?1:0);}gl.uniform2f(L.CO,...(S.coin?S.coin.map(x=>x*z):[0,0]));}
  function pass(list,mode){gl.uniform4fv(L.WIN,new Float32Array([0,1,2].flatMap(i=>list[i]?.win?.v||[0,0,0,0])));gl.uniform3fv(L.WD,new Float32Array([0,1,2].flatMap(i=>list[i]?.win?.d||[0,0,1])));gl.uniform1f(L.ID,list[0]?.id||0);gl.uniform1i(L.N,list.length);if(list.length){gl.uniformMatrix3fv(L.M,false,new Float32Array(list.flatMap(d=>d.m)));gl.uniform3fv(L.P,new Float32Array(list.flatMap(({p:[x,y,z]})=>[x,y,mode?z:z-.02])));}gl.drawArrays(gl.TRIANGLES,0,3);}
  return{size(w,h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);},
    /* 1種類のサイコロの、形と面の絵を用意する。key で覚えておき、draw で使う */
    make(key,S,grid,plain,a,d){kinds.set(key,{S,grid,plain,art:put(0,'art',a,true,false,gl.createTexture()),dent:put(1,'dent',d,true,false,gl.createTexture())});},
    drop(key){const k=kinds.get(key);if(k){gl.deleteTexture(k.art);gl.deleteTexture(k.dent);kinds.delete(key);}},
    /* list:[{key, p:[x,y,z], m:[列優先の回転行列9個], win:{v,d} 出た目を染める所}]、z:大きさ。
       同じ種類が3個までなら1回で描く（影や映り込みも重なる）。ほかは、奥から1個ずつ、まわりだけを描いて重ねる */
    draw(list,z,mode,tray){
      const W=canvas.width,H=canvas.height;gl.uniform2f(L.res,W,H);gl.uniform2f(L.tray,...tray);gl.uniform1f(L.mode,mode);list=list.map((d,id)=>({...d,id}));
      if(list.length<4&&list.every(d=>d.key===list[0].key)){gl.uniform1f(L.ONLY,0);gl.disable(gl.BLEND);if(list.length)shape(kinds.get(list[0].key),z);pass(list,mode);return;}
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.enable(gl.SCISSOR_TEST);
      list.sort((a,b)=>b.p[1]-a.p[1]);for(const only of[1,2]){gl.uniform1f(L.ONLY,only);for(const d of list){ // 先に影を全部、そのあとサイコロ
        const k=kinds.get(d.key),r=k.S.r*z*1.1,g=k.S.r*z*2.45+d.p[2]*1.2,[x,y,h]=d.p,Q=[];for(const i of[-1,1])for(const j of[-1,1])Q.push(...only<2?[see(x+i*g,y+j*g,0)]:[see(x+i*r,y+j*r,h+r),see(x+i*r,y+j*r,Math.max(0,h-r))]);
        const X=Q.map(q=>q[0]*W/1920),Y=Q.map(q=>H-q[1]*H/1080),x0=Math.max(0,Math.floor(Math.min(...X))),y0=Math.max(0,Math.floor(Math.min(...Y))),w=Math.min(W,Math.ceil(Math.max(...X)))-x0,v=Math.min(H,Math.ceil(Math.max(...Y)))-y0;if(w<=0||v<=0)continue;
        gl.scissor(x0,y0,w,v);shape(k,z);pass([d],mode);
      }}
      gl.disable(gl.SCISSOR_TEST);}};
};
