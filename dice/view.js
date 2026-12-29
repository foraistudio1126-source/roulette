/* サイコロを描く。角を丸めた多面体（形は shapes.js）に光線を当てて描くので、どの向きでも正しい形・映り込み・影になる。
   mode 0=写実（Blender で描いた部屋の映り込みと、同じ明るさの曲線を使う）、1=アニメ調（色の段を分けて、太い線で囲む） */
window.DiceView=function(canvas,o){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true});if(!gl)throw new Error('WebGL2');
  const V=`#version 300 es
  in vec2 p;void main(){gl_Position=vec4(p,0,1);}`;
  const F=`#version 300 es
  precision highp float;out vec4 o;
  uniform sampler2D art,dent,env,lut;uniform vec2 res,tray;uniform vec3 cam;uniform float el,foc,H,mode,KK,CLIP,FS;uniform int N,FN,LB;uniform vec4 PL[20];uniform vec3 UP[20];uniform vec2 GRID;uniform mat3 M[3];uniform vec3 P[3],PLAIN;
  const vec3 K1=vec3(-6.,5.,11.),K2=vec3(8.,3.,9.),K3=vec3(0.,-10.,8.),C1=vec3(1.,.86,.66)*2.05,C2=vec3(.76,.86,1.)*.62,C3=vec3(1.,.90,.78)*.62,AM=vec3(.30,.27,.25);
  vec3 lin(vec3 v){return pow(v,vec3(2.2));}
  // 面までの距離の大きいほうから2つ。差が小さい所は、辺の近く
  vec2 top2(vec3 p,out int id){float a=-1e9,b=-1e9;id=0;for(int i=0;i<FN;i++){float d=dot(p,PL[i].xyz)-PL[i].w;if(d>a){b=a;a=d;id=i;}else b=max(b,d);}return vec2(a,b);}
  float sd(vec3 p){int i;vec2 m=top2(p,i);float h=max(KK-(m.x-m.y),0.)/KK,b=m.x+h*h*KK*.25,s=length(p)-CLIP,q=KK*.7;h=max(q-abs(b-s),0.)/q;return max(b,s)+h*h*q*.25;}
  vec3 nor(vec3 p){vec2 e=vec2(.004*H,-.004*H);return normalize(e.xyy*sd(p+e.xyy)+e.yyx*sd(p+e.yyx)+e.yxy*sd(p+e.yxy)+e.xxx*sd(p+e.xxx));}
  // 面の絵：面の数だけ、GRID の升に並べた画像
  vec2 face(vec3 p,out vec3 U,out vec3 R,out float w,out bool ok){int i;vec2 m=top2(p,i);w=m.x-m.y;ok=i<LB;U=UP[i];R=cross(U,PL[i].xyz);vec2 u=clamp(vec2(dot(p,R),-dot(p,U))/FS*.5+.5,.004,.996);float f=float(i);return(vec2(mod(f,GRID.x),floor(f/GRID.x))+u)/GRID;}
  float hit(vec3 g,vec3 l,int skip){for(int i=0;i<N;i++){if(i==skip)continue;vec3 v=g-P[i];float b=dot(v,l),c=dot(v,v)-CLIP*CLIP;if(b*b<c)continue;vec3 ro=v*M[i],d=l*M[i];float n=-1e9,f=1e9;
    for(int k=0;k<FN;k++){float e=dot(d,PL[k].xyz),t=(PL[k].w*.965-dot(ro,PL[k].xyz))/e;if(e<0.)n=max(n,t);else f=min(f,t);}if(n<f&&f>0.)return 0.;}return 1.;}
  vec3 sky(vec3 d,float l){vec3 e=textureLod(env,vec2(.5+atan(d.x,d.y)/6.2831853,.5-asin(clamp(d.z,-1.,1.))/3.14159265),l).rgb;e*=e;return e*e*16.;}
  vec3 tone(vec3 v){v=clamp((log2(max(v,1e-5))+10.)/16.,0.,1.);return vec3(texture(lut,vec2(v.r,.5)).r,texture(lut,vec2(v.g,.5)).g,texture(lut,vec2(v.b,.5)).b);}
  // 木：丸太から削り出したように、年輪と繊維を立体の座標で決める。面をまたいで木目がつながる
  float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
  float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
  const mat3 LOG=mat3(.87,.33,-.37,-.40,.90,-.14,.29,.27,.92); // 丸太の軸を、面から少し傾ける
  /* rgb=色、a=でこぼこの高さ */
  vec4 wood(vec3 p,float seed){
    p=LOG*p+seed*vec3(7.3,1.9,3.1);vec3 c=vec3(p.x,p.y-1.7,p.z+2.3);
    float w=vn(p*vec3(.35,.9,.9))*1.0+vn(p*vec3(.8,2.2,2.2))*.34,r=(length(c.yz)+w*.55)*4.6,g=fract(r),y=floor(r);
    float late=smoothstep(.35,.93,g)*(1.-smoothstep(.93,1.,g)); // 年輪：だんだん濃くなって、急に薄くなる
    float fib=vn(p*vec3(2.2,46.,46.))*.6+vn(p*vec3(5.,95.,95.))*.4,pore=smoothstep(.70,.80,vn(p*vec3(3.2,60.,60.)+9.))*(.35+.65*(1.-late)),blot=vn(p*vec3(.7,1.6,1.6)+20.);
    vec3 k=mix(vec3(.64,.37,.155),vec3(.36,.155,.048),late*(.55+.45*h3(vec3(y,3.,seed))));k*=.80+.40*fib;k*=.84+.30*blot;k=mix(k,vec3(.13,.050,.018),pore*.62);
    return vec4(k,fib*.5-pore*.9-late*.25);}
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  vec3 side(vec3 l){return normalize(cross(l,vec3(0,1,0)));}
  void main(){
    vec2 s=vec2(gl_FragCoord.x-res.x*.5,gl_FragCoord.y-res.y*.5)*(1920./res.x);float S=sin(el),C=cos(el),px=1920./res.x/foc;
    vec3 rd=normalize(vec3(s.x,foc*C+s.y*S,-foc*S+s.y*C));
    // いちばん手前のサイコロ
    float best=1e9,cov=0.,line=0.;int id=-1;vec3 hp;float near=1e9;
    for(int i=0;i<N;i++){
      vec3 ro=transpose(M[i])*(cam-P[i]),d=transpose(M[i])*rd;float b=dot(ro,d),c=dot(ro,ro)-CLIP*CLIP*1.04;if(b*b-c<0.)continue;
      float t=-b-sqrt(b*b-c),m=1e9,tm=t;bool ok=false;
      for(int k=0;k<44;k++){float e=sd(ro+d*t);if(e<m){m=e;tm=t;}if(e<.0006*H){ok=true;break;}t+=e;if(t>-b+CLIP)break;}
      if(ok){if(t<best){best=t;id=i;hp=ro+d*t;cov=1.;}}else{float w=px*tm;near=min(near,m/w);if(best>1e8&&m<w){if(cov<1.-m/w){cov=1.-m/w;id=i;hp=ro+d*tm;}}}
    }
    float ink=mode>.5?1.-smoothstep(foc*.0021,foc*.0021+1.5,near):0.; // 外側の太い線
    vec4 dst=vec4(0);
    // 台に落ちる影
    vec3 g=cam-rd*(cam.z/rd.z);bool in_=abs(g.x)<tray.x&&abs(g.y)<tray.y;float nd=1e9;for(int i=0;i<N;i++)nd=min(nd,length(g.xy-P[i].xy)-P[i].z*.9);
    if(cov<1.&&in_&&nd<H*4.2){
      if(mode>.5){float v=hit(g+vec3(0,0,.01),normalize(vec3(-.42,.36,1.)),-1);dst=vec4(vec3(.17,.05,.38)*.42,.42)*(1.-v);}
      else{
        float n=ign(gl_FragCoord.xy),a=0.,b=0.,c=0.,q=0.;vec3 l=normalize(K1-g),x=side(l),y=cross(l,x);
        for(int i=0;i<14;i++){float r=sqrt((float(i)+n)/14.),t=float(i)*2.399963+n*6.283;a+=hit(g,normalize(K1-g+(x*cos(t)+y*sin(t))*r*1.5),-1);}a/=14.;
        l=normalize(K2-g);x=side(l);y=cross(l,x);for(int i=0;i<6;i++){float r=sqrt((float(i)+n)/6.),t=float(i)*2.399963+n*6.283;b+=hit(g,normalize(K2-g+(x*cos(t)+y*sin(t))*r*1.7),-1);c+=hit(g,normalize(K3-g+(vec3(1,0,0)*cos(t)+vec3(0,.6,.8)*sin(t))*r*2.4),-1);}b/=6.;c/=6.;
        for(int i=0;i<10;i++){float z=sqrt(1.-(float(i)+n)/10.),t=float(i)*2.399963+n*6.283,r=sqrt(1.-z*z);q+=hit(g,vec3(r*cos(t),r*sin(t),z),-1);}q/=10.;
        vec3 w1=C1*.85,w2=C2*.8,w3=C3*.6,w4=AM*1.1;float f=dot(w1*a+w2*b+w3*c+w4*q,vec3(.6,.3,.1))/dot(w1+w2+w3+w4,vec3(.6,.3,.1));dst=vec4(0,0,0,(1.-pow(f,.62))*(1.-smoothstep(H*3.4,H*4.2,nd)));}
    }
    if(ink>0.)dst=mix(dst,vec4(.085,.05,.20,1.),ink);
    if(cov>0.){
      vec3 n=nor(hp),U,R;float gap;bool ok;vec2 uv=face(hp,U,R,gap,ok);float w=px*min(best,40.)*.65/FS/GRID.x/max(.25,abs(dot(M[id]*n,rd)));
      vec3 al=ok?textureGrad(art,uv,vec2(w,0),vec2(0,w*GRID.x/GRID.y)).rgb:PLAIN,q=M[id]*hp+P[id],col;float flat_=smoothstep(KK*.2,KK*.85,gap)*(ok?1.:.999);
      if(mode<.5){
        vec2 e=vec2(.0084/GRID.x,.0084/GRID.y);float a0=textureLod(dent,uv-vec2(e.x,0),1.).r,a1=textureLod(dent,uv+vec2(e.x,0),1.).r,b0=textureLod(dent,uv-vec2(0,e.y),1.).r,b1=textureLod(dent,uv+vec2(0,e.y),1.).r;
        n=normalize(n+flat_*1.5*(R*(a1-a0)-U*(b1-b0)));float sd_=float(id)+1.;vec4 wd=wood(hp,sd_);float eps=.012,ink_=1.-dot(al,vec3(.333));
        vec3 bg=vec3(wood(hp+vec3(eps,0,0),sd_).a,wood(hp+vec3(0,eps,0),sd_).a,wood(hp+vec3(0,0,eps),sd_).a)-wd.a;bg-=n*dot(bg,n);n=normalize(n-bg*.42*(1.-.6*ink_)); // 繊維のざらつき
        vec3 W=M[id]*n,r=reflect(rd,W);float edge=1.-flat_;wd.rgb=mix(wd.rgb,wd.rgb*1.5+vec3(.07,.045,.02),edge*(.55+.45*vn(hp*5.)));al=lin(al)*wd.rgb*1.12; // 角は、すれて少し明るい
        vec3 l1=normalize(K1-q),l2=normalize(K2-q),l3=normalize(K3-q);float s1=0.;for(int i=0;i<4;i++){float t=float(i)*1.5708+ign(gl_FragCoord.xy)*1.57;s1+=hit(q+W*.03,normalize(K1-q+vec3(cos(t),sin(t),0.)*.9),id)*.25;}
        float ao=mix(.42,1.,smoothstep(-.1,H*1.5,q.z+W.z*H*.6))*mix(.6,1.,.5+.5*W.z);for(int i=0;i<N;i++)if(i!=id){vec3 v=P[i]-q;ao*=1.-.35*smoothstep(H*2.6,H*1.0,length(v))*max(0.,dot(W,normalize(v)));}
        vec3 L=C1*1.12*s1*max(0.,dot(W,l1))*(.55+.45*smoothstep(.1,.8,dot(W,l1)))+C2*max(0.,dot(W,l2))+C3*max(0.,dot(W,l3))+AM*.8*ao+vec3(.085,.010,.014)*3.*max(0.,.55-W.z)*smoothstep(H*2.4,0.,q.z); // 最後は、布の赤い照り返し
        float fr=.03+.30*pow(1.-max(0.,dot(W,-rd)),5.),oc=r.z<0.?.3:1.; // 油で仕上げた、つやの弱い面
        col=al*L*.78+sky(r,4.6)*fr*oc*(.55+.5*wd.a)*mix(.25,1.,smoothstep(.0,.25,dot(al,vec3(.333))));col=tone(col);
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
  const put=(k,n,src,mip,wrap)=>{const t=T[n]||(T[n]=gl.createTexture());gl.activeTexture(gl.TEXTURE0+k);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap?gl.REPEAT:gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);if(mip){gl.generateMipmap(gl.TEXTURE_2D);if(an&&!wrap)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,8);}gl.uniform1i(U(n),k);};
  put(2,'env',o.env,true,true);put(3,'lut',o.lut);gl.uniform3f(U('cam'),...o.cam.pos);gl.uniform1f(U('el'),o.cam.el);gl.uniform1f(U('foc'),o.cam.f);
  const L={};for(const n of['res','H','mode','N','M','P','tray','KK','CLIP','FS','FN','LB','PL','UP','GRID','PLAIN'])L[n]=U(n);
  return{size(w,h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);},faces(a,d){put(0,'art',a,true);put(1,'dent',d,true);},
    /* S:形（DiceShape）、z:大きさの倍率、grid:面の絵の升の数、plain:文字のない面の色 */
    shape(S,z,grid,plain){gl.uniform1i(L.FN,S.F.length);gl.uniform1i(L.LB,S.labels);gl.uniform4fv(L.PL,new Float32Array(S.F.flatMap(f=>[...f.n,f.d*z])));gl.uniform3fv(L.UP,new Float32Array(S.F.flatMap(f=>f.up)));gl.uniform1f(L.KK,S.k*z);gl.uniform1f(L.CLIP,S.clip*z);gl.uniform1f(L.FS,S.s*z);gl.uniform1f(L.H,S.r*z*.577);gl.uniform2f(L.GRID,...grid);gl.uniform3f(L.PLAIN,...plain);},
    /* list:[{p:[x,y,z], m:[列優先の回転行列9個]}] */
    draw(list,mode,tray){gl.uniform2f(L.res,canvas.width,canvas.height);gl.uniform2f(L.tray,...tray);gl.uniform1f(L.mode,mode);gl.uniform1i(L.N,list.length);if(list.length){gl.uniformMatrix3fv(L.M,false,new Float32Array(list.flatMap(d=>d.m)));gl.uniform3fv(L.P,new Float32Array(list.flatMap(d=>d.p)));}gl.drawArrays(gl.TRIANGLES,0,3);}};
};
