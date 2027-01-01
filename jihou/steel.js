/* 磁砲の写実（三次元）：夜の鉄工所。台に立てた電磁石に、浮いた鉄板が飛んできて吸い付く。
   抽選・進み方・音・判定は roulette-steel.html のまま。元のプレート（pd）の場所と状態を毎フレーム読んで、同じことを三次元で見せる。
   工場・床・電磁石は Blender で描いた絵（steel/。tools/render-float.py の VAR=arc を広く描いたもの）。明かりの種類ごとに分けてあるので、ここで足し合わせて暗くしたり回したりする。
   鉄板と磁石の面だけをその場で描き、同じ明かりを当てる。影・床の映り込み・さえぎりは、板が長方形なのを使って式で出す（磁浮の float/steel.js と同じ作り方。鉄板の素材も float/steel/ のものを使う）。
   カメラの場所は絵に合わせて動かせないので、寄る・引く・上げ下げは、広く描いた絵のどこを映すか（VIEW）で行う */
import * as T from '../kit/three.module.min.js';
const TAU=Math.PI*2,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,u)=>a+(b-a)*u,io=u=>u*u*(3-2*u),out=u=>1-(1-u)**3,rnd=(a,b)=>a+Math.random()*(b-a);
const M=16,ME=64,OVER=1.4; // 絵の明るさの上限（tools/pack-float.py と同じ）と、画面より広く描いた割合（描いたときの OVER）
const W=2.4,H=1.14,D=.11,K=96,CX=960,CY=462,RX=540,RY=347; // 鉄板の大きさと、画面の px → 三次元の長さ。RX・RY は待機の楕円
const Y=3.15,FZ=.645,ON=.80,G=26,MAX=6; // 磁石の面の高さと奥行き / 付いた鉄板の奥行き / 落ちる速さ / 影を落とす板の数
const SLAM=300; // 磁力反転で、磁石の面が裏返って戻ってくるまで（ms）
const KEY=V(-3.4,12.4,4.2),BCN=[-1,1].map(s=>V(s*6.9,2.84,-4.4)),AMBER=[1,.36,.035],RED=[1,.045,.014];
const PAINT={idle:[.45,.445,.415],atari:[.80,.40,.014],hazure:[.085,.09,.096]},INK={idle:[.009,.009,.010],hazure:[.62,.60,.54]};
/* [どれだけ広く映すか, 磁石の中心を置く画面の高さ]。広さは 1 が元の画角で、OVER まで引ける */
const VIEW={idle:[1.03,462],spin:[.96,462],clash:[.94,470],front:[.86,462],fly:[1.06,452],drop:[1.17,418],sign:[1,362]};

/* ── 共通の式 ── */
const U={N:{value:0},inv:{value:[...Array(MAX)].map(()=>new T.Matrix4())},tint:{value:[...Array(MAX)].map(()=>V())},L:{value:[KEY,...BCN]},lamp:{value:new T.Vector4(1,1,0,0)},beam:{value:new T.Vector4()},bc:{value:V(...AMBER)}};
const LIB=`uniform int N;uniform mat4 inv[${MAX}];uniform vec3 tint[${MAX}],L[3],bc;uniform vec4 lamp,beam; // lamp: 工場・投光器・回転灯 の強さ  bc: 回転灯の色
float lap(float h,float s,float w){return clamp((min(h+w,s)-max(h-w,-s))/(2.*w),0.,1.);}
/* p から q（大きさ size の光源）を見たとき、板 i がさえぎる割合。光源に近い板ほど、影のふちがぼける */
float cover(int i,vec3 p,vec3 q,float size){vec3 a=(inv[i]*vec4(p,1.)).xyz,b=(inv[i]*vec4(q,1.)).xyz;if(a.z*b.z>=0.)return 0.;float s=a.z/(a.z-b.z),w=max(size*s,.006);vec2 h=mix(a.xy,b.xy,s);return lap(h.x,${W/2},w)*lap(h.y,${H/2},w);}
float shade(vec3 p,vec3 q,float size){float v=1.;for(int i=0;i<N;i++)v*=1.-cover(i,p,q,size);return v;}
float sky(vec3 p){float v=1.;for(int i=0;i<N;i++)v*=1.-.82*cover(i,p,p+vec3(-2.,30.,5.),27.);return v;}
float lobe(vec3 p,int k){vec2 d=normalize(p.xz-L[k+1].xz);return smoothstep(.62,.97,dot(d,k==0?beam.xy:beam.zw));}`;
/* その場で描く物の材質。光の当たり方は three の標準のまま、影だけを上の式に替える */
const LIGHTS=T.ShaderChunk.lights_fragment_begin.replace('getSpotLightInfo( spotLight, geometryPosition, directLight );','getSpotLightInfo( spotLight, geometryPosition, directLight );directLight.color*=shade(vW,L[UNROLLED_LOOP_INDEX],UNROLLED_LOOP_INDEX==0?.75:.12);');
if(LIGHTS===T.ShaderChunk.lights_fragment_begin)console.warn('jihou/steel.js: three の光の式が変わり、影が付かない');
let kinds=0;
const real=(own,paint)=>{
  const m=new T.MeshStandardMaterial(),key='jihou'+paint.length+(real[paint]??=kinds++);
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,U,own);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vX,vY,vW,vL,vN;').replace('#include <fog_vertex>','vW=(modelMatrix*vec4(transformed,1.)).xyz;vL=position;vN=normal;vX=normalize(normalMatrix*vec3(1.,0.,0.));vY=normalize(normalMatrix*vec3(0.,1.,0.));');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vX,vY,vW,vL,vN;${LIB}\nfloat pr=.5,pm=0.,pk=0.;vec2 pn=vec2(0.);vec3 pe=vec3(0.);${paint}`)
      .replace('#include <map_fragment>','diffuseColor.rgb=coat();').replace('#include <roughnessmap_fragment>','float roughnessFactor=pr;').replace('#include <metalnessmap_fragment>','float metalnessFactor=pm;')
      .replace('#include <normal_fragment_maps>','normal=normalize(normal+mat3(vX,vY,vec3(0.))*vec3(pn,0.));').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=pe;')
      .replace('#include <lights_fragment_begin>',LIGHTS).replace('#include <aomap_fragment>','{float o=sky(vW);reflectedLight.indirectDiffuse*=o;reflectedLight.indirectSpecular*=o*mix(.38,1.,pm);reflectedLight.directSpecular*=mix(.45,1.,pm);reflectedLight.indirectSpecular*=1.-pk;reflectedLight.directSpecular*=1.-pk;}');
  };
  m.customProgramCacheKey=()=>key;return m;
};
/* 鉄板：塗装・文字・よごれ・はげ・さびを重ねる。A: R よごれ G はげ B さび  B: RG 凹凸 B ざらつき  ink: R 文字 G 判定の印。文字の絵は 640×360 で、鉄板はその中の一部（roulette-steel.html の drawPlate） */
const COAT=`uniform sampler2D A,B,ink;uniform vec2 flip;uniform vec3 paint,letter,stamp,hot;uniform float lit;
vec3 coat(){vec2 q=vL.xy/vec2(${W},${H})+.5,t=(q-.5)*flip+.5;vec4 a=texture2D(A,t),b=texture2D(B,t);float front=step(.6,vN.z);vec2 w=texture2D(ink,vec2(.0437+q.x*.9125,.1444+q.y*.7889)).rg;
  float k=smoothstep(.28,.62,w.r)*front,s=smoothstep(.28,.62,w.g)*front,chip=mix(1.,a.g,front),e=sin(dot(vL,vec3(9.,13.,31.)))*.5+.5,rust=mix(mix(.12,.42,e*texture2D(A,vL.xy*.23+.3).r*2.),a.b,front);
  pn=(b.rg-.5)*flip*-.95*abs(vN.z);vec3 c=mix(mix(paint,letter,k*(1.-smoothstep(.45,.8,a.b)*.7)),stamp,s);k=max(k,s);
  c=mix(c,c*vec3(.30,.25,.19),a.r*.95*(1.-.6*k));c=mix(c,vec3(.17,.066,.026),smoothstep(.12,.5,a.b)*.72*(1.-.7*s));float r=smoothstep(.2,.5,rust);c=mix(c,mix(vec3(.40,.39,.375),vec3(.13,.046,.019),r),chip*(1.-.7*s));
  pr=mix(mix(.46,b.b,front),.62,k);pk=k*.97;pm=chip*(1.-r)*.85;vec2 d=vec2(${W/2},${H/2})-abs(vL.xy);pe=hot*mix(1.,exp(-max(0.,min(d.x,d.y))/.045),step(.6,abs(vN.z)));
  return c*mix(1.,mix(.80,1.06,q.y),front)*(1.+lit);}`; // lit: 暗い中でも読めるように明るくする  hot: 焼けたように光るふち
const FACE=`uniform sampler2D A,B;vec3 coat(){if(abs(vN.z)<.5){pr=.42;pm=.7;return vec3(.42,.40,.38);}vec2 q=vec2(vN.z<0.?-vL.x:vL.x,vL.y)/3.38+.5;vec4 b=texture2D(B,q);pn=(b.rg-.5)*1.3*vN.z;pr=b.b;pm=.22;return pow(texture2D(A,q).rgb,vec3(2.2));}`; // 裏は左右を逆に貼る。縦に裏返したとき、N と S が入れ替わって見える
const IRON=`uniform vec3 c;vec3 coat(){pr=.42;pm=.72;return c;}`;
const COIL=`vec3 coat(){float r=length(vL.xy)/1.29;pr=.42;pm=.8;return mix(vec3(.018),vec3(.30,.10,.035)*(.35+.65*abs(sin(r*48.))),smoothstep(.34,.38,r)*smoothstep(.98,.94,r));}`; // 面が外れたときに見える、中のコイル

/* ── 描いた絵を貼る ── crop: 画面のどこが、絵のどこか（[大きさ, ずれ]） */
const BACK='varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',quad=(f,u,o={})=>{const q=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader:BACK,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false,...o}));q.frustumCulled=false;return q;};
const PIC=`uniform sampler2D amb,key,bcn,amb0,key0,bcn0;uniform vec2 px;uniform vec4 crop;uniform vec3 eye;uniform float turn; // turn: 前の壁から今の壁へ
${LIB}
vec3 pic(sampler2D t,sampler2D o,vec2 u){vec3 c=texture2D(t,u).rgb;c*=c*c;if(turn<1.){vec3 d=texture2D(o,u).rgb;c=mix(d*d*d,c,turn);}return c*${M}.;}
vec3 stage(vec2 u,vec3 p,vec3 n,float on){
  vec3 a=pic(amb,amb0,u)*lamp.x,k=pic(key,key0,u)*lamp.y*.85,b=pic(bcn,bcn0,u);float dark=1.,sun=1.;vec3 r=vec3(0.);
  if(on>0.){dark=sky(p);sun=shade(p,L[0],.75);
    vec3 v=normalize(p-eye),q=p+reflect(v,n)*20.;float f=.16+.5*pow(1.-max(0.,-dot(v,n)),4.);for(int i=0;i<N;i++)r+=tint[i]*cover(i,p,q,3.6);r*=f*on*smoothstep(0.,.35,dot(a+k,vec3(.4))+.06);}
  vec3 c=a*mix(1.,dark,on)+k*mix(1.,sun,on)+r;
  if(lamp.z>0.){vec3 e=vec3(0.);for(int j=0;j<2;j++){float s=on>0.?shade(p,L[j+1],.12):1.;e+=(j==0?b.r:b.g)*(.10+1.5*lobe(p,j))*s;}c+=e*bc*1.5*lamp.z;}
  return c;}`;

/* o: {into: この中のいちばん奥に置く, calm(): 動きを減らす設定か, hit(強さ): 落ちた板が床に当たった} */
export default async function(o){
  const calm=o.calm,cv=document.createElement('canvas');cv.id='gl3';const R=new T.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance'});R.toneMapping=T.NoToneMapping;o.into.prepend(cv);
  const img=(n,f)=>new T.TextureLoader().load(new URL('../'+n+'.webp',import.meta.url).href,f,undefined,f);
  const cam=new T.PerspectiveCamera(33,16/9,.1,80);cam.fov=2*Math.atan(Math.tan(33*Math.PI/360)*OVER)*180/Math.PI;cam.position.set(0,5.5,14.2);cam.lookAt(0,2.42,0);cam.updateProjectionMatrix();cam.updateMatrixWorld();
  const full=cam.clone(),A=new T.Scene(),B=new T.Scene(),S=new T.Scene(),mid=V(0,Y,FZ).project(full).y/2; // full: 絵の全体 / A: 中身 B: ぼかし用 S: 仕上げ / mid: 絵の中での磁石の高さ
  const pic={...U,amb:{value:null},key:{value:null},bcn:{value:null},amb0:{value:null},key0:{value:null},bcn0:{value:null},turn:{value:1},px:{value:new T.Vector2()},crop:{value:new T.Vector4(1,1,0,0)},eye:{value:cam.position}};
  const mesh=(g,m,p=[0,0,0],r=[0,0,0],to=A)=>{const x=new T.Mesh(g,m);x.position.set(...p);x.rotation.set(...r);to.add(x);return x;};
  /* 奥と床。床は、視線が床に当たる所を求めて影を付ける */
  const t0=Math.tan(33*Math.PI/360)*OVER,ax=k=>V().setFromMatrixColumn(cam.matrixWorld,k),back=quad(`varying vec2 uv0;uniform vec3 X,Y,Z;${PIC}
    void main(){vec2 u=uv0*crop.xy+crop.zw,c=u*2.-1.;vec3 d=normalize(X*c.x+Y*c.y-Z);float f=-eye.y/d.y,w=min((-36.-eye.z)/d.z,17./max(abs(d.x),.001));bool on=d.y<0.&&f<w;vec3 p=eye+d*(on?f:w);
      gl_FragColor=vec4(stage(u,p,vec3(0.,1.,0.),on?smoothstep(-9.,-6.5,p.z):0.),1.);}`,{...pic,X:{value:ax(0).multiplyScalar(t0*16/9)},Y:{value:ax(1).multiplyScalar(t0)},Z:{value:ax(2)}});
  back.renderOrder=-2;A.add(back);
  /* 電磁石の形（render-float.py の VAR=arc と同じ寸法）。色は絵のまま、板が後ろを通ると隠れ、影と映り込みも受ける */
  const body=new T.ShaderMaterial({uniforms:pic,vertexShader:'varying vec3 p,n;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:`varying vec3 p,n;${PIC}\nvoid main(){gl_FragColor=vec4(stage(gl_FragCoord.xy*px*crop.xy+crop.zw,p,normalize(n),1.),1.);}`});
  {const to=new T.Group(),cyl=(r,h,y,x=0,z=0)=>mesh(new T.CylinderGeometry(r,r,h,r>1?96:12),body,[x,y,z],undefined,to);A.add(to);
    cyl(2.95,.2,.1);cyl(2.6,.96,.48);cyl(2.52,.2,1.16);for(let k=0;k<16;k++){const a=(11.25+22.5*k)/360*TAU;cyl(.12,.1,1.31,2.27*Math.cos(a),-2.27*Math.sin(a));}
    to.position.set(0,Y,-.30);to.rotation.x=Math.PI/2;to.scale.setScalar(.75);for(const s of[-1,1])mesh(new T.BoxGeometry(.34,3.2,.62),body,[s*2.52,1.6,-.05]);}

  /* 明かり。強さは Blender の絵に合わせてある */
  const spot=(p,i,ang,pen)=>{const l=new T.SpotLight('#fff',i,0,ang,pen,2);l.position.copy(p);A.add(l,l.target);return l;},KEYI=1700,key=spot(KEY,KEYI,.62,.7),turn=BCN.map(p=>spot(p,0,.80,.9));key.color.setRGB(1,.86,.66);key.target.position.set(0,1.2,.2);
  let sky=null;const reflect=im=>{const c=document.createElement('canvas'),w=c.width=im.width,h=c.height=im.height,g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);const s=g.getImageData(0,0,w,h).data,d=new Float32Array(w*h*4);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let k=0;k<4;k++)d[((h-1-y)*w+x)*4+k]=k<3?(s[(y*w+x)*4+k]/255)**3*ME:1;
    const q=new T.DataTexture(d,w,h,T.RGBAFormat,T.FloatType);q.mapping=T.EquirectangularReflectionMapping;q.minFilter=q.magFilter=T.LinearFilter;q.needsUpdate=true;const pm=new T.PMREMGenerator(R);sky?.dispose();sky=pm.fromEquirectangular(q);A.environment=sky.texture;pm.dispose();q.dispose();};
  /* 壁の種類を選ぶ。絵がそろってから入れ替える */
  let want='',shown='';
  async function wall(k,fade){
    want=k;if(k===shown)return;const f=k==='iron'?'':'_'+k,load=n=>new Promise((ok,no)=>{const t=img(`jihou/steel/arc_${n}${f}`,()=>t.image?.width?ok(t):no(new Error('絵を読めない：'+n+f)));t.generateMipmaps=false;t.minFilter=T.LinearFilter;}),env=new Image();env.src=new URL(`../float/steel/env${f}.webp`,import.meta.url).href;
    const l=await Promise.all([...['amb','key','bcn'].map(load),env.decode().catch(()=>{})]);if(k!==want){l.slice(0,3).forEach(t=>t.dispose());return;}
    ['amb','key','bcn'].forEach((n,i)=>{const now=pic[n],old=pic[n+'0'];if(old.value!==now.value)old.value?.dispose();old.value=now.value||l[i];now.value=l[i];});pic.turn.value=fade&&shown&&!calm()?0:1;if(env.width)reflect(env);shown=k;
  }

  /* 磁石の面。裏も同じ絵で、磁力反転では手前に飛び出して縦に裏返る */
  const steel=c=>real({c:{value:V(...c)}},IRON),iron=steel([.48,.46,.43]),dark=steel([.31,.29,.27]),flipM=new T.Group(),disc=new T.Group(),tex={A:{value:img('float/steel/facea')},B:{value:img('float/steel/faceb')}};for(const k in tex)tex[k].value.anisotropy=8;
  A.add(flipM);flipM.add(disc);disc.rotation.x=Math.PI/2;disc.scale.setScalar(.75);
  mesh(new T.CylinderGeometry(1.69,1.69,.12,96).rotateX(Math.PI/2),real(tex,FACE),[0,-.035,0],[-Math.PI/2,0,0],disc);
  for(const s of[1,-1]){const y=h=>s*h-(s<0?.07:0);mesh(new T.BoxGeometry(3.36,.028,.075),iron,[0,y(.03),0],undefined,disc);mesh(new T.CylinderGeometry(.33,.35,.10,48),iron,[0,y(.06),0],[s<0?Math.PI:0,0,0],disc);mesh(new T.CylinderGeometry(.18,.19,.13,6),dark,[0,y(.16),0],[0,.3,0],disc);}
  const pit=mesh(new T.CircleGeometry(1.29,96),real({},COIL),[0,Y,FZ+.004]);

  /* ── 鉄板 ── */
  const tx=[0,1].map(v=>['a','b'].map(k=>{const x=img(`float/steel/plate${v}${k}`);x.anisotropy=8;return{value:x};})),hexG=new T.CylinderGeometry(.052,.054,.05,6),wash=new T.CylinderGeometry(.080,.082,.016,24);for(const g of[hexG,wash])g.rotateX(Math.PI/2);
  const geo=(()=>{const s=new T.Shape(),x=W/2,y=H/2,r=.055,b=.012;s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.absarc(x-r,-y+r,r,-TAU/4,0);s.lineTo(x,y-r);s.absarc(x-r,y-r,r,0,TAU/4);s.lineTo(-x+r,y);s.absarc(-x+r,y-r,r,TAU/4,TAU/2);s.lineTo(-x,-y+r);s.absarc(-x+r,-y+r,r,TAU/2,TAU*3/4);return new T.ExtrudeGeometry(s,{depth:D-b*2,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelOffset:-b,bevelSegments:3,curveSegments:8}).translate(0,0,b-D/2);})();
  let P=[];
  function build(list){
    P.forEach(p=>{p.m.dispose();p.u.ink.value.dispose();p.o.removeFromParent();});
    P=list.map((pd,i)=>{
      const v=tx[i%2],g=new T.Group(),ink=new T.CanvasTexture(pd.face);ink.colorSpace=T.NoColorSpace;ink.anisotropy=8;pd.inked=false;
      const u={A:v[0],B:v[1],ink:{value:ink},lit:{value:0},flip:{value:new T.Vector2(i&2?-1:1,i&4?-1:1)},paint:{value:V(...PAINT.idle)},letter:{value:V(...INK.idle)},stamp:{value:V()},hot:{value:V()}},m=real(u,COAT);
      mesh(geo,m,undefined,undefined,g);for(const s of[-1,1]){mesh(wash,iron,[s*(W/2-.13),0,D/2+.008],undefined,g);mesh(hexG,dark,[s*(W/2-.13),0,D/2+.04],[0,0,rnd(0,1)],g);}A.add(g);
      return{pd,o:g,m,u,h:i*1.7,yaw:rnd(-.35,.35),pos:g.position};
    });
  }
  /* 画面の px → 三次元の位置。u: 0＝付いた所、1＝待機の所。待機では、上の板は奥に、下の板は手前に浮かべ、床と操作盤に掛からない高さにそろえる */
  function at(x,y,v=V()){
    const dx=x-CX,dy=y-CY,u=Math.max(0,(Math.hypot(dx/RX,dy/RY)-.62)/.38),r=Math.hypot(dx,dy)||1,w=Math.min(1,u);
    v.set(dx/K*(1-.13*w),Y-dy/K*(1-(dy>0?.44:.36)*w),ON+(.8*Math.abs(dx)/r+(dy>0?1.9:.5)*Math.abs(dy)/r)*Math.min(u,1.2));v.u=u;return v;
  }

  /* ── 火花・ほこり・電気 ── */
  const NS=900,sp=[...Array(NS)].map(()=>({p:V(0,-9,0),v:V(),l:0,m:1})),line=n=>new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(n*6),3)).setAttribute('color',new T.BufferAttribute(new Float32Array(n*6),3)),glow={vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending},spG=line(NS),sparks=new T.LineSegments(spG,new T.LineBasicMaterial(glow));sparks.frustumCulled=false;sparks.renderOrder=3;A.add(sparks);let ns=0;
  const spray=(p,n,v,z=.7)=>{if(calm())return;for(let i=0;i<n;i++){const s=sp[ns++%NS],a=rnd(0,TAU),k=v*(.2+Math.random()*Math.random()*1.1);s.p.copy(p).add(V(rnd(-.05,.05),rnd(-.05,.05),0));s.v.set(Math.cos(a)*k,Math.sin(a)*k+v*.12,rnd(z<.5?-1:-.25,1)*k*z);s.l=s.m=rnd(.25,.85);}};
  const puffT=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');for(let i=0;i<26;i++){const x=rnd(36,92),y=rnd(40,88),r=rnd(14,34),q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba(255,255,255,.10)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,128,128);}return new T.CanvasTexture(c);})();
  const puffs=[...Array(18)].map(()=>{const s=new T.Sprite(new T.SpriteMaterial({map:puffT,color:'#a99c8c',transparent:true,depthWrite:false,opacity:0}));s.visible=false;s.l=9;A.add(s);return s;});let np=0;
  const dust=(x,z)=>{for(let i=0;i<9;i++){const s=puffs[np++%18],a=i/9*TAU+rnd(0,.6);s.l=0;s.position.set(x+Math.cos(a)*1.05,.12,z+Math.sin(a)*.6);s.v=[Math.cos(a)*rnd(.8,1.8),rnd(.15,.5),Math.sin(a)*rnd(.5,1.2)];s.material.rotation=rnd(0,TAU);s.k=rnd(.8,1.3);}};
  /* 反発の2枚の間に走る電気。カメラを向く帯を、太く淡いものと細く明るいもので重ねる */
  const BN=13,bolts=[[.46,[.10,.22,.85]],[.07,[9,13,24]]].map(([w,c])=>{const g=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(BN*6),3)),uv=new Float32Array(BN*4);for(let i=0;i<BN;i++)uv[i*4+3]=1;g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex([...Array(BN-1)].flatMap((_,i)=>[i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2]));
    const m=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{c:{value:V(...c)},k:{value:1}},vertexShader:'varying float q;void main(){q=uv.y;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',fragmentShader:'varying float q;uniform vec3 c;uniform float k;void main(){float x=abs(q-.5)*2.;gl_FragColor=vec4(c*k*exp(-x*x*7.)*(1.-x),1.);}'}));m.frustumCulled=false;m.renderOrder=5;m.w=w;m.visible=false;A.add(m);return m;});
  const arc=new T.PointLight('#fff',0,0,2);arc.color.setRGB(.42,.62,1);A.add(arc);let beat=-1,zig=[];
  function zap(a,b,k,t){
    const n0=Math.floor(t*(calm()?0:20));if(n0!==beat){beat=n0;zig=[...Array(BN)].map((_,i)=>i&&i<BN-1?[rnd(-.2,.2),rnd(-.2,.2)]:[0,0]);}
    const d=b.clone().sub(a),n=d.clone().cross(full.position.clone().sub(a)).normalize(),f=d.clone().cross(n).normalize();
    bolts.forEach(m=>{const p=m.geometry.attributes.position;m.visible=true;m.material.uniforms.k.value=k*rnd(.75,1);for(let i=0;i<BN;i++){const c=a.clone().addScaledVector(d,i/(BN-1)).addScaledVector(n,zig[i][0]).addScaledVector(f,zig[i][1]);p.setXYZ(i*2,...c.clone().addScaledVector(n,m.w/2));p.setXYZ(i*2+1,...c.addScaledVector(n,-m.w/2));}p.needsUpdate=true;});
    arc.position.copy(a).lerp(b,.5).add(V(0,.3,1));arc.intensity=26*k*rnd(.7,1);
  }

  /* ── 仕上げ：光のにじみ、フィルムの調子、粒子 ── */
  const rt=(o={})=>new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,depthBuffer:false,...o}),main=rt({depthBuffer:true,samples:4}),q1=[rt(),rt()],q2=[rt(),rt()],bu={map:{value:null},dir:{value:new T.Vector2()},cut:{value:0}},flatCam=new T.Camera();
  B.add(quad(`varying vec2 uv0;uniform sampler2D map;uniform vec2 dir;uniform float cut;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-5;i<=5;i++){float g=exp(-float(i*i)/9.);vec3 s=min(texture2D(map,uv0+dir*float(i)).rgb,vec3(30.));c+=(cut>0.?s*smoothstep(.8,2.2,max(s.r,max(s.g,s.b))):s)*g;w+=g;}gl_FragColor=vec4(c/w,1.);}`,bu));
  const pass=(from,to,x,y,cut=0)=>{bu.map.value=from.texture;bu.dir.value.set(x/to.width,y/to.height);bu.cut.value=cut;R.setRenderTarget(to);R.render(B,flatCam);},time={value:0};
  S.add(quad(`varying vec2 uv0;uniform sampler2D map,b1,b2;uniform float time;
    float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    void main(){vec3 c=texture2D(map,uv0).rgb+texture2D(b1,uv0).rgb*.10+texture2D(b2,uv0).rgb*.13;vec2 v=uv0-.5;c*=1.-.62*dot(v,v)*1.5;
      c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
      float g=hash(floor(gl_FragCoord.xy)+fract(time)*vec2(311.,173.))-.5;c+=g*.030*(1.-.6*dot(c,vec3(.33)));gl_FragColor=vec4(c,1.);}`,{map:{value:main.texture},b1:{value:q1[0].texture},b2:{value:q2[0].texture},time}));
  let scale=1,slow=0,size='';
  function draw(ms){
    slow=ms>30?slow+1:Math.max(0,slow-1);if(slow>50&&scale>.5){scale*=.82;slow=0;} // 描く速さが足りない機械では、細かさを下げる
    const k=Math.min(cl(innerWidth*devicePixelRatio/1920,.5,1.5),1440/1080)*scale,w=Math.round(1920*k),h=Math.round(1080*k);
    if(size!==w+'x'+h){size=w+'x'+h;R.setPixelRatio(1);R.setSize(w,h,false);main.setSize(w,h);q1.forEach(r=>r.setSize(w>>2,h>>2));q2.forEach(r=>r.setSize(w>>4,h>>4));pic.px.value.set(1/w,1/h);}
    R.setRenderTarget(main);R.render(A,cam);pass(main,q1[1],1,0,1);pass(q1[1],q1[0],0,1);pass(q1[0],q2[1],1.4,0);pass(q2[1],q2[0],0,1.4);R.setRenderTarget(null);R.render(S,flatCam);
  }

  /* ── 動き ── */
  const eye=[...VIEW.idle],lit=[1,1,0],tmp=V(),e0=new T.Euler();let last=0,jolt=0,was=null,rest=0;
  function aim(view,dt,t){
    const to=[...VIEW[view]];if(view==='sign'){const b=Math.max(...P.filter(p=>!p.pd.dropped).map(p=>Math.abs(p.pd.iy-CY)))/K+H/2+.06;to[0]=cl(b*2*133/690,.92,OVER-.05);} // 看板に隠れないように、付いた枚数に合わせて引く
    const f=calm()?1:1-Math.exp(-dt*(view==='spin'?1.1:view==='idle'?3:4.5));eye[0]=mix(eye[0],to[0],f);eye[1]=mix(eye[1],to[1],f);
    const z=eye[0]/OVER,sway=calm()?0:Math.sin(t*.37)*.0035,room=.5-z/2,x=cl(sway,-room,room),y=cl(mid-(.5-eye[1]/1080)*z,-room,room); // x, y: 映す所の中心の、絵の中心からのずれ（上が正）
    pic.crop.value.set(z,z,.5+x-z/2,.5+y-z/2);cam.setViewOffset(1920,1080,(.5+x-z/2)*1920,(.5-y-z/2)*1080,z*1920,z*1080);
  }
  /* 三次元の位置 → 画面の px */
  const onPage=v=>{const p=v.project(full),c=pic.crop.value;return[((p.x/2+.5-c.z)/c.x)*1920,(1-(p.y/2+.5-c.w)/c.y)*1080];};
  const corners=p=>[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>onPage(p.o.localToWorld(tmp.set(a*W/2,b*H/2,D/2))));
  const rect=p=>{const l=corners(p),x=l.map(c=>c[0]),y=l.map(c=>c[1]);return[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];};
  const low=(x,y,z)=>{const m=new T.Matrix4().makeRotationFromEuler(e0.set(x,y,z)).elements;return Math.abs(m[1])*W/2+Math.abs(m[5])*H/2+Math.abs(m[9])*D/2;};

  const api={SLAM,build,wall,W:W*K,H:H*K/.68,
    /* 磁力反転で飛ばす先 */
    fly:pd=>[CX+(pd.ox-CX)*.88,CY+(pd.oy-CY)*(pd.oy>CY+9?.9:.94)],
    /* 火花。画面側の burst と同じ引数。鉄板から出るものは、文字に掛からないように鉄板の裏から散らす */
    burst(x,y,n,speed,dir,spread,size=1){const p=P.find(p=>!p.pd.dropped&&Math.hypot(p.pd.x-x,p.pd.y-y)<150),v=at(x,y);if(p)v.add(tmp.copy(p.pos).sub(at(p.pd.x,p.pd.y)));v.z+=p?-.1:.1;spray(v,Math.round(n*.9),speed/K*1.05*Math.sqrt(size),p?.12:.7);},
    /* s: {now,angle,speed,tween,dim,lamp,view,covered}
       speed: 回る速さ（0〜1） / tween: 磁力反転 {from,t0} / dim: 結果で暗くする / lamp: 回転灯 {level,turn（0〜1）} / view: VIEW の名前 / covered: 掲示板で隠れている */
    frame(s){
      const now=s.now,ms=now-last,dt=last?Math.min(.05,ms/1000):.016,t=now/1000,still=calm();last=now;if(s.covered){if(rest++%6)return;}else rest=0;
      if(pic.turn.value<1)pic.turn.value=Math.min(1,pic.turn.value+dt/.9);
      aim(s.view,dt,t);
      /* 明かり：決まると工場が暗くなり、回転灯だけが回る */
      const f=still?1:1-Math.exp(-dt*6),L=s.lamp;[s.dim?.44:1,s.dim?.36:1,L?1:0].forEach((v,i)=>{lit[i]=mix(lit[i],v,f);});if(L)U.bc.value.set(...(L.level===3?RED:AMBER));
      const la=(L?.turn??0)*TAU,hum=still?0:.045*s.speed*Math.abs(Math.sin(t*37));U.lamp.value.set(lit[0],lit[1]-hum,lit[2]<.01?0:lit[2]*(L?.level===3?1.35:1),0);U.beam.value.set(Math.sin(la),Math.cos(la),-Math.sin(la),Math.cos(la));A.environmentIntensity=lit[0]*mix(1,lit[1],.25);key.intensity=KEYI*(lit[1]-hum);
      turn.forEach((l,i)=>{const k=i?-1:1;l.color.setRGB(...U.bc.value);l.intensity=lit[2]*150;l.target.position.set(BCN[i].x+Math.sin(la)*k*6,2.8,BCN[i].z+Math.cos(la)*6);});
      /* 磁石の面：回る。磁力反転では、手前に飛び出して縦に裏返り、はまった勢いで1枚を弾く */
      const tw=!still&&s.tween,q=tw?cl((now-tw.t0)/SLAM):0;disc.rotation.y=-(tw?tw.from:s.angle);flipM.rotation.x=tw?-Math.PI*io(cl((q-.18)/.64)):0;if(tw&&q>=1&&was!==tw){was=tw;jolt=now;for(let i=0;i<6;i++)spray(tmp.set(Math.cos(i*TAU/6)*1.3,Y+Math.sin(i*TAU/6)*1.3,FZ+.15).clone(),16,5);}
      flipM.position.set(0,Y,FZ+(tw?1.95*Math.sin(Math.PI*q):0));pit.visible=!!tw&&q<1;

      bolts.forEach(b=>{b.visible=false;});arc.intensity=0;
      P.forEach((p,i)=>{
        const {pd}=p,c=pd.el.classList,v=at(pd.x,pd.y,p.pos),u=v.u,w=Math.min(1,u),dx=(pd.x-CX)/K,dy=(pd.y-CY)/K,r=Math.hypot(dx,dy)||1,ng=c.contains('ng'),fly=pd.fly;
        let rx=-(.10+.10*dy/r)*w,ry=-dx/r*.22*w,rz=0,k=1;
        if(ng)v.z=Math.max(v.z,mix(ON+1.5,v.z,w));                                                           // 反発は、磁石の手前でぶつかる
        if(!still){
          if(pd.state!=='locked'||fly){v.y+=Math.sin(t*1.1+p.h)*.05*w;rz+=Math.sin(t*.8+p.h*2)*.02*w;rx+=Math.sin(t*.9+p.h)*.03*w;ry+=Math.sin(t*.5+p.h)*.05*w;} // 浮いている
          const j=s.speed*w;if(j){v.x+=Math.sin(t*67+p.h)*.012*j;v.y+=Math.cos(t*59+p.h)*.012*j;rz+=Math.sin(t*53+p.h)*.006*j;}                                    // 磁力に引かれて震える
          if(pd.flipT){const a=cl((now-pd.flipT)/300);rx+=TAU*io(a);v.z+=Math.sin(a*Math.PI)*.45;}                                                                // 裏返って塗装面が出る
          if(fly){const a=(now-fly.t0)/1000,g=cl(a/.3);v.z+=.9*g;rx+=(1-out(cl(a/.45)))*TAU*cl(a/.05);if(a>.4){v.x+=Math.sin(t*61+i)*.03;v.y+=Math.cos(t*53)*.03;rz+=Math.sin(t*19)*.03;}if(fly.pop){const b=(now-fly.pop)/1000;k+=.13*Math.exp(-b*7);ry+=(1-out(cl(b/.4)))*TAU;}}
          if(pd.state==='locked'&&!fly&&!pd.move){p.on=p.on||now;const a=(now-p.on)/1000,b=Math.exp(-a*9);if(a<1){rz+=Math.sin(a*34+i)*.035*b;v.z+=Math.abs(Math.sin(a*30))*.07*b;}
            const h=(now-jolt)/1000;if(h<.8)v.z+=Math.abs(Math.sin(h*28))*.06*Math.exp(-h*8);}else p.on=0; // 付いた勢いと、反転の衝撃で、がたつく
        }
        /* 離脱：床に落ち、角から当たって倒れる。そのまま床に残る */
        if(pd.dropped){
          const d=p.fall=p.fall||{t:now,p:p.seen||v.clone(),q:0},a=still?9:(now-d.t)/1000,sd=i%2?1:-1,rI=-.55,zI=sd*.26,tf=Math.sqrt(Math.max(.02,2*(d.p.y-low(rI,0,zI))/G)),b=a-tf,g=out(cl(a/(tf+.5)));
          v.set(mix(d.p.x,d.p.x*1.04,g),0,mix(d.p.z,Math.max(1.7,d.p.z-.2),g));ry=0;
          if(b<0){const e=a/tf;rx=rI*e;rz=zI*e;v.y=d.p.y-G*a*a/2;}
          else{const b1=.32,e=cl(b/b1),dc=Math.exp(-Math.max(0,b-b1)*7.5);rx=b<b1?mix(rI,-Math.PI/2-.10,e*(2-e)):-Math.PI/2-.10*dc*Math.cos((b-b1)*(26+b*22));rz=mix(zI,p.yaw,out(cl(b/.6)));ry=sd*.15*(b<b1?Math.sin(e*Math.PI/2):dc*Math.cos((b-b1)*(21+b*20)));
            v.y=low(rx,ry,rz)+.004+(b<b1?Math.sin(e*Math.PI)*.34:b<b1+.17?Math.sin((b-b1)/.17*Math.PI)*.08:0);if(!d.q){d.q=1;if(!still){spray(tmp.set(v.x,.12,v.z).clone(),34,5.4);dust(v.x,v.z);o.hit?.(.9);}}else if(d.q===1&&b>b1){d.q=2;if(!still)o.hit?.(.35);}}
        }else{
          if(p.fall){p.up={t:now,o:p.o.position.clone(),r:p.o.quaternion.clone()};p.fall=null;p.o.position.copy(p.up.o);}
          p.seen=v.clone();
        }
        p.o.position.copy(v);p.o.rotation.set(rx,ry,rz);p.o.scale.setScalar(k);
        if(p.up){const a=still?1:cl((now-p.up.t)/420);p.o.position.lerpVectors(p.up.o,v.clone(),io(a));p.o.quaternion.slerpQuaternions(p.up.r,p.o.quaternion.clone(),io(a));if(a>=1)p.up=null;} // 床から、待機の場所へ戻る
        p.o.updateMatrixWorld();
        /* 塗装と文字 */
        const kind=pd.shownType==='atari'?'atari':pd.shownType==='hazure'?'hazure':'idle';if(p.kind!==kind){p.kind=kind;p.u.paint.value.set(...PAINT[kind]);p.u.letter.value.set(...(INK[kind]||INK.idle));}
        if(!pd.inked){pd.inked=true;p.u.ink.value.needsUpdate=true;}
        const ok=c.contains('m-clear'),no=c.contains('m-limit'),hot=ng?[5,.55,.08]:c.contains('up')?[4.6,1.7,.2]:ok?[.15,2.2,.5]:no?[3,.25,.08]:[0,0,0];p.u.stamp.value.set(...(kind==='hazure'?(ok?[.05,.42,.13]:[.80,.07,.035]):(ok?[.004,.20,.045]:[.52,.012,.008])));
        p.u.hot.value.lerp(tmp.set(...hot),still?1:1-Math.exp(-dt*14));p.u.lit.value=mix(p.u.lit.value,c.contains('off')?-.62:pd.dropped?.1:s.dim?kind==='hazure'?.6:.75:0,f);
        U.inv.value[i].copy(p.o.matrixWorld).invert();U.tint.value[i].copy(p.u.paint.value).multiplyScalar(.30*lit[0]+.42*lit[1]);
      });
      U.N.value=P.length;
      const pair=P.filter(p=>p.pd.el.classList.contains('ng'));if(pair.length===2){const [a,b]=pair.map(p=>p.pos.clone().add(V(0,0,.1))),d=b.clone().sub(a),l=d.length();d.normalize();const m=Math.min(1.05,l*.3);zap(a.addScaledVector(d,m),b.addScaledVector(d,-m),still?.6:1,t);}

      const pos=spG.attributes.position,col=spG.attributes.color;sp.forEach((s,i)=>{if(s.l>0){s.l-=dt;s.v.y-=11*dt;s.v.multiplyScalar(1-dt*1.3);s.p.addScaledVector(s.v,dt);if(s.p.y<.03){s.p.y=.03;s.v.y*=-.42;}if(s.l<=0)s.p.y=-9;}const h=s.l>0?(s.l/s.m)**1.5*15:0,k=s.l>0?.03:0;col.setXYZ(i*2,h,h*.52,h*.16);col.setXYZ(i*2+1,h*.25,h*.08,h*.01);pos.setXYZ(i*2,s.p.x,s.p.y,s.p.z);pos.setXYZ(i*2+1,s.p.x-s.v.x*k,s.p.y-s.v.y*k,s.p.z-s.v.z*k);});pos.needsUpdate=col.needsUpdate=true;
      puffs.forEach(s=>{s.l+=dt;s.visible=s.l<1.5;if(!s.visible)return;const u=s.l/1.5,o=out(u);s.position.x+=s.v[0]*dt*(1-u);s.position.y+=s.v[1]*dt;s.position.z+=s.v[2]*dt*(1-u);s.scale.setScalar((.5+o*1.5)*s.k);s.material.opacity=.5*(1-u)*cl(u*12)*(.25+.75*lit[1]);});
      time.value=still?0:t*7.13;draw(ms);
    },
    /* 鉄板の、画面の上での範囲 [左, 上, 右, 下] */
    rect:pd=>rect(P.find(p=>p.pd===pd)),rects:()=>P.map(p=>rect(p).map(Math.round))};
  await wall(o.wall);return api;
}
