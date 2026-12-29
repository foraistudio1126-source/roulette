/* サイコロを描く。角を丸めた立方体に光線を当てて描くので、どの向きでも正しい形・映り込み・影になる。
   mode 0=写実（Blender で描いた部屋の映り込みと、同じ明るさの曲線を使う）、1=アニメ調（色の段を分けて、太い線で囲む） */
window.DiceView=function(canvas,o){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true});if(!gl)throw new Error('WebGL2');
  const V=`#version 300 es
  in vec2 p;void main(){gl_Position=vec4(p,0,1);}`;
  const F=`#version 300 es
  precision highp float;out vec4 o;
  uniform sampler2D art,dent,env,lut;uniform vec2 res,tray;uniform vec3 cam;uniform float el,foc,H,mode;uniform int N;uniform mat3 M[3];uniform vec3 P[3];
  const vec3 K1=vec3(-6.,5.,11.),K2=vec3(8.,3.,9.),K3=vec3(0.,-10.,8.),C1=vec3(1.,.86,.66)*2.05,C2=vec3(.76,.86,1.)*.62,C3=vec3(1.,.90,.78)*.62,AM=vec3(.30,.27,.25);
  vec3 lin(vec3 v){return pow(v,vec3(2.2));}
  float sd(vec3 p){float r=H*(mode>.5?.17:.15);vec3 q=abs(p)-(H-r);float b=length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r,s=length(p)-H*1.52,k=.10*H,h=max(k-abs(b-s),0.)/k;return max(b,s)+h*h*k*.25;}
  vec3 nor(vec3 p){vec2 e=vec2(.004*H,-.004*H);return normalize(e.xyy*sd(p+e.xyy)+e.yyx*sd(p+e.yyx)+e.yxy*sd(p+e.yxy)+e.xxx*sd(p+e.xxx));}
  // 面の絵：6面を 3×2 に並べた画像。1,2,3 / 4,5,6
  vec2 face(vec3 p,out vec3 U,out vec3 R){
    vec3 a=abs(p);float f;vec3 N_;
    if(a.z>=a.x&&a.z>=a.y){f=p.z>0.?0.:5.;N_=vec3(0,0,sign(p.z));U=vec3(0,1,0);}
    else if(a.y>=a.x){f=p.y<0.?1.:4.;N_=vec3(0,sign(p.y),0);U=vec3(0,0,1);}
    else{f=p.x>0.?2.:3.;N_=vec3(sign(p.x),0,0);U=vec3(0,0,1);}
    R=cross(U,N_);vec2 u=clamp(vec2(dot(p,R),-dot(p,U))/H*.5+.5,.004,.996);return(vec2(mod(f,3.),floor(f/3.))+u)/vec2(3.,2.);}
  float slab(vec3 ro,vec3 rd,float h){vec3 m=1./rd,a=-m*ro,b=abs(m)*h,c=a-b,d=a+b;float n=max(max(c.x,c.y),c.z),f=min(min(d.x,d.y),d.z);return n>f||f<0.?0.:1.;}
  float hit(vec3 g,vec3 l,int skip){for(int i=0;i<N;i++){if(i==skip)continue;if(slab(transpose(M[i])*(g-P[i]),transpose(M[i])*l,H*.955)>0.)return 0.;}return 1.;}
  vec3 sky(vec3 d,float l){vec3 e=textureLod(env,vec2(.5+atan(d.x,d.y)/6.2831853,.5-asin(clamp(d.z,-1.,1.))/3.14159265),l).rgb;e*=e;return e*e*16.;}
  vec3 tone(vec3 v){v=clamp((log2(max(v,1e-5))+10.)/16.,0.,1.);return vec3(texture(lut,vec2(v.r,.5)).r,texture(lut,vec2(v.g,.5)).g,texture(lut,vec2(v.b,.5)).b);}
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  vec3 side(vec3 l){return normalize(cross(l,vec3(0,1,0)));}
  void main(){
    vec2 s=vec2(gl_FragCoord.x-res.x*.5,gl_FragCoord.y-res.y*.5)*(1920./res.x);float S=sin(el),C=cos(el),px=1920./res.x/foc;
    vec3 rd=normalize(vec3(s.x,foc*C+s.y*S,-foc*S+s.y*C));
    // いちばん手前のサイコロ
    float best=1e9,cov=0.,line=0.;int id=-1;vec3 hp;float near=1e9;
    for(int i=0;i<N;i++){
      vec3 ro=transpose(M[i])*(cam-P[i]),d=transpose(M[i])*rd;float b=dot(ro,d),c=dot(ro,ro)-H*H*2.6;if(b*b-c<0.)continue;
      float t=-b-sqrt(b*b-c),m=1e9,tm=t;bool ok=false;
      for(int k=0;k<48;k++){float e=sd(ro+d*t);if(e<m){m=e;tm=t;}if(e<.0006*H){ok=true;break;}t+=e;if(t>-b+H*1.7)break;}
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
      vec3 n=nor(hp),U,R;vec2 uv=face(hp,U,R);float w=px*best*1.3/H/6./max(.25,abs(dot(M[id]*n,rd)));
      vec3 al=textureGrad(art,uv,vec2(w,0),vec2(0,w*1.5)).rgb,q=M[id]*hp+P[id],col;float flat_=smoothstep(.80,.96,max(abs(n.x),max(abs(n.y),abs(n.z))));
      if(mode<.5){
        vec2 e=vec2(.0028,.0042);float a0=textureLod(dent,uv-vec2(e.x,0),1.).r,a1=textureLod(dent,uv+vec2(e.x,0),1.).r,b0=textureLod(dent,uv-vec2(0,e.y),1.).r,b1=textureLod(dent,uv+vec2(0,e.y),1.).r;
        n=normalize(n+flat_*1.15*(R*(a1-a0)-U*(b1-b0)));vec3 W=M[id]*n,r=reflect(rd,W);al=lin(al);
        vec3 l1=normalize(K1-q),l2=normalize(K2-q),l3=normalize(K3-q);float s1=0.;for(int i=0;i<4;i++){float t=float(i)*1.5708+ign(gl_FragCoord.xy)*1.57;s1+=hit(q+W*.03,normalize(K1-q+vec3(cos(t),sin(t),0.)*.9),id)*.25;}
        float ao=mix(.42,1.,smoothstep(-.1,H*1.5,q.z+W.z*H*.6))*mix(.6,1.,.5+.5*W.z);for(int i=0;i<N;i++)if(i!=id){vec3 v=P[i]-q;ao*=1.-.35*smoothstep(H*2.6,H*1.0,length(v))*max(0.,dot(W,normalize(v)));}
        vec3 L=C1*s1*max(0.,dot(W,l1))+C2*max(0.,dot(W,l2))+C3*max(0.,dot(W,l3))+AM*ao+vec3(.085,.010,.014)*3.*max(0.,.55-W.z)*smoothstep(H*2.4,0.,q.z); // 最後は、布の赤い照り返し
        L+=vec3(.05,.035,.02); // 樹脂の中を通る光
        float fr=.045+.955*pow(1.-max(0.,dot(W,-rd)),5.),oc=r.z<0.?.35:1.;
        col=al*L*.52+mix(sky(r,1.2),sky(r,4.),.35)*fr*oc*1.15*mix(.3,1.,smoothstep(.02,.4,dot(al,vec3(.333))));col=tone(col);
      }else{
        vec3 W=M[id]*n;float d=dot(W,normalize(vec3(-.36,.30,1.))),h=hit(q+W*.03,normalize(vec3(-.42,.36,1.)),id);
        vec3 sh=d>.62&&h>.5?vec3(1.):d>.16?vec3(.80,.80,1.):vec3(.60,.56,.90);col=al*sh; // 明るい面・横の面・影の面の3段
        float e=1.-flat_;col=mix(col,vec3(1.),step(.5,e)*step(.30,d)*.92);col=mix(col,vec3(.42,.34,.78),step(.5,e)*step(d,-.05)*.6); // 角の光
        vec3 a=abs(hp)/H;float mx=max(a.x,max(a.y,a.z)),md=a.x+a.y+a.z-mx-min(a.x,min(a.y,a.z));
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
  const L={};for(const n of['res','H','mode','N','M','P','tray'])L[n]=U(n);
  return{size(w,h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);},faces(a,d){put(0,'art',a,true);put(1,'dent',d,true);},
    /* list:[{p:[x,y,z], m:[列優先の回転行列9個]}]、h:半分の大きさ */
    draw(list,h,mode,tray){gl.uniform2f(L.res,canvas.width,canvas.height);gl.uniform2f(L.tray,...tray);gl.uniform1f(L.H,h);gl.uniform1f(L.mode,mode);gl.uniform1i(L.N,list.length);if(list.length){gl.uniformMatrix3fv(L.M,false,new Float32Array(list.flatMap(d=>d.m)));gl.uniform3fv(L.P,new Float32Array(list.flatMap(d=>d.p)));}gl.drawArrays(gl.TRIANGLES,0,3);}};
};
/* 転がり方の計算。8つの角が台や壁に当たるたびに、はね返りと摩擦を足していく。1/60秒ごとの位置と向きを返す */
window.rollDice=function(n,h,W,D,straight,area){
  const R=(a,b)=>a+Math.random()*(b-a),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const mat=q=>{const [w,x,y,z]=q;return[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)];};
  const C=[];for(const x of[-1,1])for(const y of[-1,1])for(const z of[-1,1])C.push([x*h*.93,y*h*.93,z*h*.93]);
  const I=2/3*h*h,dt=1/240,G=36;
  for(let tries=0;tries<120;tries++){
    const B=Array.from({length:n},(_,i)=>{const q=[R(-1,1),R(-1,1),R(-1,1),R(-1,1)],l=Math.hypot(...q);return{p:[(i-(n-1)/2)*h*2.5+R(-.5,.5),-D-4.5-i*1.3,4.2+R(0,1)],v:[R(-3,3),R(15,19),R(-2,3)],q:q.map(x=>x/l),w:[-R(7,14),R(-6,6),R(-6,6)],in:false};});
    const F=[],hits=[];let calm=0,ok=false;
    for(let s=0;s<240*4.6;s++){
      if(s%4===0)F.push(B.map(b=>({p:[...b.p],q:[...b.q]})));
      let quiet=true;
      for(const b of B){
        b.v[2]-=G*dt;for(let k=0;k<3;k++)b.p[k]+=b.v[k]*dt;
        const [w,x,y,z]=b.q,[a,c,d]=b.w,e=dt/2;let q=[w-e*(a*x+c*y+d*z),x+e*(a*w+c*z-d*y),y+e*(c*w+d*x-a*z),z+e*(d*w+a*y-c*x)];const l=Math.hypot(...q);b.q=q.map(v=>v/l);
        if(b.p[1]>-D+h*1.2)b.in=true;const m=mat(b.q),walls=[[0,0,1,0]];if(b.in||b.p[1]>-D)walls.push([1,0,0,-W],[-1,0,0,-W],[0,-1,0,-D]);if(b.in)walls.push([0,1,0,-D]);
        for(const [nx,ny,nz,off] of walls){if(nz===1&&b.p[1]<-D-h)continue;const N=[nx,ny,nz];let deep=0;
          for(const c of C){const r=[m[0]*c[0]+m[3]*c[1]+m[6]*c[2],m[1]*c[0]+m[4]*c[1]+m[7]*c[2],m[2]*c[0]+m[5]*c[1]+m[8]*c[2]],g=dot(N,b.p)+dot(N,r)-off;if(g>=h*.07)continue;const pen=h*.07-g;deep=Math.max(deep,pen); // 角の丸みの分だけ手前で当たる
            const v=cross(b.w,r).map((x,i)=>x+b.v[i]),vn=dot(v,N);if(vn>=0)continue;const rn=cross(r,N),el=vn<-2?(nz?.36:.45):0,j=-(1+el)*vn/(1+dot(rn,rn)/I);
            if(-vn>3)hits.push([s*dt,-vn]);
            const t=v.map((x,i)=>x-vn*N[i]),tl=Math.hypot(...t);let J=N.map(x=>x*j);if(tl>1e-4){const u=t.map(x=>x/tl),ru=cross(r,u),f=Math.min((nz?.42:.2)*j,tl/(1+dot(ru,ru)/I));J=J.map((x,i)=>x-u[i]*f);}
            const wj=cross(r,J);for(let k=0;k<3;k++){b.v[k]+=J[k];b.w[k]+=wj[k]/I;}}
          for(let k=0;k<3;k++)b.p[k]+=N[k]*deep*.4;}
        const V=Math.hypot(...b.v),O=Math.hypot(...b.w);if(b.p[2]<h*1.15&&O<4){for(let k=0;k<3;k++){b.w[k]*=1-dt*2.2;if(k<2)b.v[k]*=1-dt*2.2;}}if(V>.22||O>.3||!b.in)quiet=false;
      }
      for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const a=B[i],b=B[j],d=b.p.map((x,k)=>x-a.p[k]),l=Math.hypot(...d),q=h*2.62-l;if(q<=0)continue;const u=d.map(x=>x/l),vr=dot(b.v,u)-dot(a.v,u);for(let k=0;k<3;k++){a.p[k]-=u[k]*q*.25;b.p[k]+=u[k]*q*.25;if(vr<0){a.v[k]+=u[k]*vr*.75;b.v[k]-=u[k]*vr*.75;}}if(vr<-3)hits.push([s*dt,-vr]);}
      calm=quiet?calm+1:0;if(calm>24){ok=true;break;}
    }
    if(!ok||F.length<(tries<60?105:70))continue;
    // 平らに止まり、area（だ円）の中で、手前の札に隠れず、置いた向きが見やすいものだけを使う
    const end=B.map(b=>mat(b.q)),fine=end.every((m,i)=>{const z=[m[2],m[5],m[8]],k=z.findIndex(v=>Math.abs(v)>.997);const [x,y]=B[i].p;if(k<0||Math.abs(y)>D-h||Math.abs(x)>W-h*1.1||(tries<70&&(y<-1.1||Math.hypot(x/area[0],y/area[1])>1)))return false;if(!straight)return true;const o=(k+1)%3,a=Math.atan2(m[o*3+1],m[o*3]),r=((a%(Math.PI/2))+Math.PI/2)%(Math.PI/2);return Math.min(r,Math.PI/2-r)<.26;});
    if(fine||tries>110)return{F,hits,mat};
  }
  return null;
};
