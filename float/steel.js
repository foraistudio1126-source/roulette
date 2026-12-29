/* 磁浮の写実。夜の鉄工所の電磁石が鉄板を浮かせ、力の抜けた板から重く落ちる。最後の1枚に回転灯が当たる。
   工場・床・電磁石は、Blender で描いた絵（float/steel/。tools/render-float.py）。明かりの種類ごとに分けてあるので、ここで足し合わせて、暗くしたり回したりする。
   鉄板と磁石の面だけをその場で描き、同じ明かりを当てる。影・床の映り込み・板どうしのさえぎりは、板が長方形なのを使って式で出す（cover） */
import {T,drop,TAU,cl,mix,out,io,rnd,put,tex,std,flat,mesh,rr,slab,facing,R3,se,once,pull,pullSound} from '../kit/kit.js';
const M=16,ME=64,OVER=1.04; // 絵の明るさの上限（pack-float.py と同じ）と、揺れてもふちが見えないように広く描いた割合（render-float.py と同じ）
const W=2.4,H=1.14,D=.11,TOP=1.26,KEY=new T.Vector3(-3.4,12.4,4.2),BCN=[-1,1].map(s=>new T.Vector3(s*6.9,2.84,-4.4)),MAX=8,G=34;
const PAINT={idle:[.56,.555,.52],atari:[.80,.40,.014],hazure:[.085,.09,.096]};
const img=(n,f)=>new T.TextureLoader().load(`float/steel/${n}.webp`,f,undefined,f);

/* ── 共通の式 ── */
const U={N:{value:0},inv:{value:[...Array(MAX)].map(()=>new T.Matrix4())},tint:{value:[...Array(MAX)].map(()=>new T.Vector3())},L:{value:[KEY,...BCN]},lamp:{value:new T.Vector4(1,1,0,0)},beam:{value:new T.Vector4()}};
const LIB=`uniform int N;uniform mat4 inv[${MAX}];uniform vec3 tint[${MAX}];uniform vec3 L[3];uniform vec4 lamp,beam; // lamp: 工場・投光器・回転灯 の強さ
float lap(float h,float s,float w){return clamp((min(h+w,s)-max(h-w,-s))/(2.*w),0.,1.);}
/* p から q（大きさ size の光源）を見たとき、板 i がさえぎる割合。光源に近い板ほど、影のふちがぼける */
float cover(int i,vec3 p,vec3 q,float size){vec3 a=(inv[i]*vec4(p,1.)).xyz,b=(inv[i]*vec4(q,1.)).xyz;if(a.z*b.z>=0.)return 0.;float s=a.z/(a.z-b.z),w=max(size*s,.006);vec2 h=mix(a.xy,b.xy,s);return lap(h.x,${W/2},w)*lap(h.y,${H/2},w);}
float shade(vec3 p,vec3 q,float size){float v=1.;for(int i=0;i<N;i++)v*=1.-cover(i,p,q,size);return v;}
float sky(vec3 p){float v=1.;for(int i=0;i<N;i++)v*=1.-.82*cover(i,p,p+vec3(-2.,30.,5.),27.);return v;}
float lobe(vec3 p,int k){vec2 d=normalize(p.xz-L[k+1].xz);return smoothstep(.62,.97,dot(d,k==0?beam.xy:beam.zw));}`;

/* ── その場で描く物の材質。光の当たり方は three の標準のまま、影だけを上の式に替える ── */
const LIGHTS=T.ShaderChunk.lights_fragment_begin.replace('getSpotLightInfo( spotLight, geometryPosition, directLight );','getSpotLightInfo( spotLight, geometryPosition, directLight );directLight.color*=shade(vW,L[UNROLLED_LOOP_INDEX],UNROLLED_LOOP_INDEX==0?.75:.12);');
if(LIGHTS===T.ShaderChunk.lights_fragment_begin)console.warn('float/steel.js: three の光の式が変わり、影が付かない');
function real(m,own={},paint=''){
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,U,own);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW,vL,vN;').replace('#include <fog_vertex>','vW=(modelMatrix*vec4(transformed,1.)).xyz;vL=position;vN=normal;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vW,vL,vN;${LIB}\nfloat pr=0.,pm=0.;vec2 pn=vec2(0.);${paint}`)
      .replace('#include <map_fragment>',paint?'diffuseColor.rgb=coat();':'').replace('#include <roughnessmap_fragment>',`float roughnessFactor=${paint?'pr':'roughness'};`).replace('#include <metalnessmap_fragment>',`float metalnessFactor=${paint?'pm':'metalness'};`)
      .replace('#include <normal_fragment_maps>',paint?'normal=normalize(normal+mat3(vX,vY,vec3(0.))*vec3(pn,0.));':'').replace('#include <lights_fragment_begin>',LIGHTS).replace('#include <aomap_fragment>','{float o=sky(vW);reflectedLight.indirectDiffuse*=o;reflectedLight.indirectSpecular*=o;}');
    if(paint){s.vertexShader=s.vertexShader.replace('varying vec3 vW,vL','varying vec3 vX,vY,vW,vL').replace('vL=position;','vL=position;vX=normalize(normalMatrix*vec3(1.,0.,0.));vY=normalize(normalMatrix*vec3(0.,1.,0.));');s.fragmentShader=s.fragmentShader.replace('varying vec3 vW,vL','varying vec3 vX,vY,vW,vL')}
  };
  m.customProgramCacheKey=()=>'steel'+paint.length;return m;
}
/* 鉄板：塗装・文字・よごれ・はげ・さびを重ねる。A: R よごれ G はげ B さび  B: RG 凹凸 B ざらつき */
const COAT=`uniform sampler2D A,B,ink;uniform vec2 flip;uniform vec3 paint,letter;uniform float lit;
vec3 coat(){vec2 q=vL.xy/vec2(${W},${H})+.5,t=(q-.5)*flip+.5;vec4 a=texture2D(A,t),b=texture2D(B,t);float front=step(.6,vN.z),k=smoothstep(.28,.62,texture2D(ink,q).r)*front,chip=mix(1.,a.g,front),e=sin(dot(vL,vec3(9.,13.,31.)))*.5+.5,rust=mix(mix(.12,.42,e*texture2D(A,vL.xy*.23+.3).r*2.),a.b,front);
  pn=(b.rg-.5)*flip*-.95*abs(vN.z);vec3 c=mix(paint,letter,k*(1.-smoothstep(.45,.8,a.b)*.7));
  c=mix(c,c*vec3(.30,.25,.19),a.r*.95*(1.-.6*k));c=mix(c,vec3(.17,.066,.026),smoothstep(.12,.5,a.b)*.72);float r=smoothstep(.2,.5,rust);c=mix(c,mix(vec3(.40,.39,.375),vec3(.13,.046,.019),r),chip);
  pr=mix(mix(.46,b.b,front),.62,k);pm=chip*(1.-r)*.85;return c;}`;
const FACE=`uniform sampler2D A,B;uniform vec2 turn;
vec3 coat(){vec2 q=vL.xy/3.38+.5;vec4 b=texture2D(B,q);pn=(b.rg-.5)*1.3*vN.z;pr=b.b;pm=.22;return pow(texture2D(A,q).rgb,vec3(2.2));}`;

/* ── 描いた絵を貼る ── */
const VIEW=`varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,quad=(f,u,o={})=>{const q=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader:VIEW,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false,...o}));q.frustumCulled=false;return q};
const PIC=`uniform sampler2D amb,key,bcn;uniform vec2 px;uniform vec3 eye;uniform float ready;${LIB}
vec3 pic(sampler2D t,vec2 u){vec3 c=texture2D(t,u).rgb;return c*c*c*${M}.;}
vec3 stage(vec2 u,vec3 p,vec3 n,float on){
  vec3 a=pic(amb,u)*lamp.x,k=pic(key,u)*lamp.y*.85,b=pic(bcn,u);float dark=1.,sun=1.;vec3 r=vec3(0.);
  if(on>0.){dark=sky(p);sun=shade(p,L[0],.75);
    /* 板の映り込み。鋼板のざらつきの分だけ、離れるほどぼける。明るくみがかれた所ほど強く映る */
    vec3 v=normalize(p-eye),q=p+reflect(v,n)*20.;float f=.16+.5*pow(1.-max(0.,-dot(v,n)),4.);for(int i=0;i<N;i++)r+=tint[i]*cover(i,p,q,3.6);r*=f*on*smoothstep(0.,.35,dot(a+k,vec3(.4))+.06);}
  vec3 c=a*mix(1.,dark,on)+k*mix(1.,sun,on)+r;
  if(lamp.z>0.){vec3 e=vec3(0.);for(int j=0;j<2;j++){float s=on>0.?shade(p,L[j+1],.12):1.;e+=(j==0?b.r:b.g)*(.10+1.5*lobe(p,j))*s;}c+=e*vec3(1.,.36,.035)*1.5*lamp.z;}
  return c*ready;}`;

/* 結果の全体表示の板。先に読み込んでおき、広がるときに間に合わせる */
document.head.append(Object.assign(document.createElement('link'),{rel:'stylesheet',href:'float/steel.css'}));
for(const n of['back',...['idle','atari','hazure'].flatMap(k=>['card_'+k,'head_'+k])])new Image().src=`float/steel/${n}.webp`;

export default function(){
  R3.toneMapping=T.NoToneMapping;
  const cam=new T.PerspectiveCamera(33,16/9,.1,80);cam.position.set(0,5.5,14.2);cam.lookAt(0,2.42,0);cam.updateMatrixWorld();
  const wide=cam.clone();wide.fov=2*Math.atan(Math.tan(33*Math.PI/360)*OVER)*180/Math.PI;wide.updateProjectionMatrix();wide.updateMatrixWorld();
  const S=new T.Scene(),A=new T.Scene(),B=new T.Scene(); // S: 仕上げの1枚（kit が描く） A: 中身 B: ぼかし用
  const ready={value:0};
  const pic={...U,amb:{value:null},key:{value:null},bcn:{value:null},px:{value:new T.Vector2()},eye:{value:cam.position},ready};
  /* 奥と床。床は、視線が床に当たる所を求めて影を付ける */
  const t=Math.tan(33*Math.PI/360)*OVER,ax=k=>new T.Vector3().setFromMatrixColumn(cam.matrixWorld,k),back=quad(`varying vec2 uv0;uniform vec3 X,Y,Z;${PIC}
    void main(){vec2 c=uv0*2.-1.;vec3 d=normalize(X*c.x+Y*c.y-Z);float f=-eye.y/d.y,w=min((-36.-eye.z)/d.z,17./max(abs(d.x),.001));bool on=d.y<0.&&f<w;vec3 p=eye+d*(on?f:w);
      gl_FragColor=vec4(stage(uv0,p,vec3(0.,1.,0.),on?smoothstep(-9.,-6.5,p.z):0.),1.);}`,{...pic,X:{value:ax(0).multiplyScalar(t*16/9)},Y:{value:ax(1).multiplyScalar(t)},Z:{value:ax(2)}});
  back.renderOrder=-2;A.add(back);
  /* 電磁石の形。色は絵のまま、板が後ろを通ると隠れ、影と映り込みも受ける */
  const body=new T.ShaderMaterial({uniforms:pic,vertexShader:'varying vec3 p,n;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:`varying vec3 p,n;${PIC}\nvoid main(){gl_FragColor=vec4(stage(gl_FragCoord.xy*px,p,normalize(n),1.),1.);}`});
  const add=(g,m,p,r,to=A)=>{const o=mesh(g,m,p,r);to.add(o);return o},cyl=(r,h,y,x=0,z=0)=>add(new T.CylinderGeometry(r,r,h,r>1?96:12),body,[x,y,z]);
  cyl(2.95,.2,.1);cyl(2.6,TOP-.3,(TOP-.3)/2);cyl(2.52,.2,TOP-.1);for(let k=0;k<16;k++){const a=(11.25+22.5*k)/360*TAU;cyl(.12,.1,TOP+.05,2.27*Math.cos(a),-2.27*Math.sin(a))}
  {const a=38/360*TAU;add(new T.BoxGeometry(.66,.66,.80),body,[2.86*Math.cos(a),.52,-2.86*Math.sin(a)],[0,a,0])}

  /* 明かり。強さは Blender の絵に合わせてある */
  const spot=(p,c,i,ang,pen)=>{const l=new T.SpotLight(c,i,0,ang,pen,2);l.position.copy(p);A.add(l,l.target);return l},KEYI=1700,key=spot(KEY,new T.Color(1,.86,.66),KEYI,.62,.7),turn=BCN.map(p=>spot(p,new T.Color(1,.36,.035),0,.80,.9));key.target.position.set(0,.6,.2);
  /* 映り込む景色 */
  const reflect=im=>{const c=document.createElement('canvas'),w=c.width=im.width,h=c.height=im.height,g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);const s=g.getImageData(0,0,w,h).data,d=new Float32Array(w*h*4);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let k=0;k<4;k++)d[((h-1-y)*w+x)*4+k]=k<3?(s[(y*w+x)*4+k]/255)**3*ME:1;
    const q=new T.DataTexture(d,w,h,T.RGBAFormat,T.FloatType);q.mapping=T.EquirectangularReflectionMapping;q.minFilter=q.magFilter=T.LinearFilter;q.needsUpdate=true;const pm=new T.PMREMGenerator(R3);sky?.dispose();sky=pm.fromEquirectangular(q);A.environment=sky.texture;pm.dispose();q.dispose()};
  /* 床の種類（kit/look.js の iron rust paint furnace）を選ぶ。絵がそろってから入れ替える */
  let sky=null,floor='';const dress=async k=>{
    floor=k;drop(null,'#0b0c0d');const f=k==='iron'?'':'_'+k,load=n=>new Promise(res=>{const t=img(n+f,()=>res(t));t.generateMipmaps=false;t.minFilter=T.LinearFilter}),env=new Image();env.src=`float/steel/env${f}.webp`;
    const [amb,key,bcn]=await Promise.all([...['amb','key','bcn'].map(load),env.decode().catch(()=>{})]);if(floor!==k){[amb,key,bcn].forEach(t=>t.dispose());return}
    for(const [n,t] of Object.entries({amb,key,bcn})){pic[n].value?.dispose();pic[n].value=t}if(env.width)reflect(env);loaded=true};let loaded=false;

  /* 磁石の面。鉄板をいっしょに引き回して回る */
  const faceT={A:{value:img('facea')},B:{value:img('faceb')}},disc=new T.Group(),iron=real(std('#8f8c87',.36,.9)),darkI=real(std('#5a5753',.45,.85));disc.position.y=TOP;A.add(disc);for(const k in faceT)faceT[k].value.anisotropy=8;
  {const g=new T.CylinderGeometry(1.69,1.69,.12,96);g.rotateX(Math.PI/2);const f=add(g,real(std('#fff',.4,.2),faceT,FACE),[0,-.035,0],[-Math.PI/2,0,0],disc);f.name='face';
    add(new T.BoxGeometry(3.36,.028,.075),iron,[0,.03,0],[0,0,0],disc);add(new T.CylinderGeometry(.33,.35,.10,48),iron,[0,.06,0],[0,0,0],disc);add(new T.CylinderGeometry(.18,.19,.13,6),darkI,[0,.16,0],[0,.3,0],disc)}

  /* 鉄板 */
  const mat2=[0,1].map(v=>['a','b'].map(k=>{const x=img(`plate${v}${k}`);x.anisotropy=8;return{value:x}})),geo=slab(rr(W,H,.055),D,.012),hexG=new T.CylinderGeometry(.052,.054,.05,6),wash=new T.CylinderGeometry(.080,.082,.016,24);for(const g of[hexG,wash])g.rotateX(Math.PI/2);
  const write=x=>{const m=tex(1024,486,g=>{g.fillStyle='#000';g.fillRect(0,0,1024,486);g.translate(512,246);put(g,x,806,404,236,'#fff')});m.colorSpace=T.NoColorSpace;return m};
  function plate(x,i){
    const v=mat2[i%2],o=new T.Group(),u={A:v[0],B:v[1],ink:{value:write(x.text)},flip:{value:new T.Vector2(i&2?-1:1,i&4?-1:1)},paint:{value:new T.Vector3(...PAINT.idle)},letter:{value:new T.Vector3(.013,.013,.014)}},m=real(std('#fff'),u,COAT);
    o.add(mesh(geo,m));for(const s of[-1,1]){o.add(mesh(wash,iron,[s*(W/2-.13),0,D/2+.008]),mesh(hexG,darkI,[s*(W/2-.13),0,D/2+.04],[0,0,rnd(0,1)]))}A.add(o);
    return{o,m,u,x,h:rnd(0,9),yaw:rnd(-.5,.5),
      paint(k){u.paint.value.set(...PAINT[k]);if(k==='hazure')u.letter.value.set(.62,.60,.54)},text(y){this.x=y;u.ink.value.dispose();u.ink.value=write(y.text)},
      free(){u.ink.value.dispose();m.dispose();o.removeFromParent()}};
  }
  /* 火花と、落ちたときのほこり */
  const NS=320,sp=[...Array(NS)].map(()=>({p:new T.Vector3(0,-9,0),v:new T.Vector3(),l:0})),spG=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(new Float32Array(NS*6),3)).setAttribute('color',new T.Float32BufferAttribute(new Float32Array(NS*6),3)),sparks=new T.LineSegments(spG,new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));sparks.frustumCulled=false;A.add(sparks);let ns=0,shake=0;
  const spray=(p,n,v)=>{for(let i=0;i<n;i++){const s=sp[ns++%NS],a=rnd(0,TAU);s.p.copy(p);s.v.set(Math.cos(a)*rnd(.3,1)*v,rnd(.15,1)*v,Math.sin(a)*rnd(.3,1)*v);s.l=s.m=rnd(.2,.65)}};
  const puffT=tex(128,128,g=>{for(let i=0;i<26;i++){const x=rnd(36,92),y=rnd(40,88),r=rnd(14,34),q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba(255,255,255,.10)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,128,128)}}),puffs=[...Array(36)].map(()=>{const s=new T.Sprite(new T.SpriteMaterial({map:puffT,color:'#a99c8c',transparent:true,depthWrite:false,opacity:0}));s.visible=false;s.l=9;A.add(s);return s});let np=0;
  const dust=(x,z)=>{for(let i=0;i<9;i++){const s=puffs[np++%36],a=i/9*TAU+rnd(0,.6);s.l=0;s.position.set(x+Math.cos(a)*1.05,.12,z+Math.sin(a)*.6);s.v=[Math.cos(a)*rnd(.8,1.8),rnd(.15,.5),Math.sin(a)*rnd(.5,1.2)];s.material.rotation=rnd(0,TAU);s.k=rnd(.8,1.3)}};

  /* ── 仕上げ：光のにじみ、フィルムの調子、粒子 ── */
  const rt=(o={})=>new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,depthBuffer:false,...o}),main=rt({depthBuffer:true,samples:4}),q1=[rt(),rt()],q2=[rt(),rt()],bu={map:{value:null},dir:{value:new T.Vector2()},cut:{value:0}};
  const blur=quad(`varying vec2 uv0;uniform sampler2D map;uniform vec2 dir;uniform float cut;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-5;i<=5;i++){float g=exp(-float(i*i)/9.);vec3 s=min(texture2D(map,uv0+dir*float(i)).rgb,vec3(30.));c+=(cut>0.?s*smoothstep(.8,2.2,max(s.r,max(s.g,s.b))):s)*g;w+=g;}gl_FragColor=vec4(c/w,1.);}`,bu);B.add(blur);const flatCam=new T.Camera();
  const pass=(from,to,x,y,cut=0)=>{bu.map.value=from.texture;bu.dir.value.set(x/to.width,y/to.height);bu.cut.value=cut;R3.setRenderTarget(to);R3.render(B,flatCam)};
  const fin2={map:{value:main.texture},b1:{value:q1[0].texture},b2:{value:q2[0].texture},off:{value:new T.Vector2()},time:{value:0}};
  S.add(quad(`varying vec2 uv0;uniform sampler2D map,b1,b2;uniform vec2 off;uniform float time;
    float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    void main(){vec2 u=(uv0-.5)/${OVER}+.5+off;vec3 c=texture2D(map,u).rgb+texture2D(b1,u).rgb*.10+texture2D(b2,u).rgb*.13;vec2 v=uv0-.5;c*=1.-.62*dot(v,v)*1.5;
      c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
      float g=hash(floor(gl_FragCoord.xy)+fract(time)*vec2(311.,173.))-.5;c+=g*.030*(1.-.6*dot(c,vec3(.33)));gl_FragColor=vec4(c,1.);}`,fin2));
  /* 重い機械では、描く細かさを自動で下げる */
  let scale=1,slow=0,size='';const ds=new T.Vector2();
  function draw(dt){
    if(dt>0){slow=mix(slow,dt>.024?1:0,.03);if(slow>.6&&scale>.5){scale*=.82;slow=0}}
    R3.getDrawingBufferSize(ds);const k=Math.min(1,1440/ds.y)*scale*OVER,w=Math.max(8,Math.round(ds.x*k)),h=Math.max(8,Math.round(ds.y*k));
    if(size!==w+'x'+h){size=w+'x'+h;main.setSize(w,h);q1.forEach(r=>r.setSize(w>>2,h>>2));q2.forEach(r=>r.setSize(w>>4,h>>4));pic.px.value.set(1/w,1/h)}
    ready.value=loaded?Math.min(1,ready.value+Math.max(dt,.02)*2.5):0;disc.visible=ready.value>0;P.forEach(p=>p.o.visible=ready.value>0);
    R3.setRenderTarget(main);R3.render(A,wide);pass(main,q1[1],1,0,1);pass(q1[1],q1[0],0,1);pass(q1[0],q2[1],1.4,0);pass(q2[1],q2[0],0,1.4);R3.setRenderTarget(null);
  }

  /* ── 動き ── */
  let P=[],win=0,order=[],falls=[],lie=[],end=0,fin=0,up=null,rev=1,off=rnd(0,TAU),k0=0;const tmp=new T.Vector3(),e=new T.Euler(),mq=new T.Matrix4(),HIT=-.82;
  /* 傾いた板の、中心からいちばん低い角までの高さ */
  const low=(x,y,z)=>{const m=mq.makeRotationFromEuler(e.set(x,y,z)).elements;return Math.abs(m[1])*W/2+Math.abs(m[5])*H/2+Math.abs(m[9])*D/2};
  const turnAt=x=>8.4*rev*out(cl(x/(end+.6)))*cl(x/.5),angle=(t,c)=>off+c*.07+(t>0?turnAt(t):0);
  const orbit=(i,a,c,n)=>{const p=P[i];return{x:Math.cos(a)*5.05,z:Math.sin(a)*3.5,y:3.1-Math.sin(a)*1.15+Math.sin(c*1.1+p.h)*.06+Math.sin(c*2.3+p.h*3)*.018,
    rx:-.13+Math.sin(c*.9+p.h)*.03,ry:-Math.cos(a)*.20+Math.sin(c*.5+p.h)*.07,rz:Math.sin(c*.8+p.h*2)*.028}};
  return{S,cam,dress,look:()=>({ready:ready.value,floor}),card:()=>({el:P[win].o,w:W,h:H}),
    build(items,w){win=w;P.forEach(p=>p.free());P=items.map(plate)},
    plan(p){({order,falls,end,fin,up,rev}=p);k0=null;return fin+1.9},
    step({t,clock,state,dt}){
      const n=P.length,run=state!=='idle',done=run?cl((t-fin-.5)/.8):0,q=run&&up&&t>end?pull(t-end):null;k0??=clock-t;
      if(run&&lie.of!==falls){lie=[];lie.of=falls; // 落ちる場所：電磁石をよけ、手前に出すぎず、なるべく重ならない所
        order.forEach(i=>{const a=angle(falls[i],k0+falls[i])+i/n*TAU,o=orbit(i,a,0,n);let best=null;for(const k of[1,1.1,1.2,.95]){let x=o.x*k,z=cl(o.z*k,-9,3.0);const r=Math.hypot(x,z);if(r<4.2){const s=x<0?-1:1;x=s*Math.sqrt(Math.max(x*x,17.6-z*z))}x=cl(x,-6.3,6.3);const c=lie.filter(Boolean).filter(b=>Math.abs(b.x-x)<2.3&&Math.abs(b.z-z)<1.25).length;if(!best||c<best.c)best={x,z,c}}lie[i]=best})}
      if(run){once('thud',fin+2.45,()=>se('snap',.9,.55)); // 結果の鉄板が、台板に付く
        once('on',0,()=>{shake=.12;for(let i=0;i<4;i++)spray(tmp.set(Math.cos(i*1.6)*2.3,1.35,Math.sin(i*1.6)*2.3).clone(),12,3.4)})}
      /* 電磁石のうなりで、明かりが少し揺れる。決まると暗くなり、回転灯だけが回る */
      let lk=run?mix(1-.045*Math.abs(Math.sin(t*37))*(t<end?1:0),.34,done):1;
      /* 磁力反転：磁石の面が半回転して、火花が散り、明かりが落ちる */
      if(q){pullSound(end);lk*=mix(1,.35,Math.sin(cl((t-end-.3)/1.5)*Math.PI));[[.35,.2],[1,.45],[1.65,.5]].forEach(([a,s],i)=>once('z'+i,end+a,()=>{shake=s;for(let j=0;j<8;j++)spray(tmp.set(Math.cos(j*.8)*2.3,1.4,Math.sin(j*.8)*2.3).clone(),12,4+i*2)}))}
      const la=clock*4.4,am=run?mix(1,.42,done):1,ang=angle(run?t:0,clock);U.lamp.value.set(am,lk,done,0);U.beam.value.set(Math.sin(la),Math.cos(la),-Math.sin(la),Math.cos(la));A.environmentIntensity=am*mix(1,lk,.25);key.intensity=KEYI*lk;
      turn.forEach((l,i)=>{const s=i?-1:1;l.intensity=done*150;l.target.position.set(BCN[i].x+Math.sin(la)*s*6,2.4,BCN[i].z+Math.cos(la)*6)});
      disc.rotation.y=-(ang-off)-(q?q.roll:0)+.35;
      P.forEach((p,i)=>{
        const w=run&&i===win,f=run&&i!==win?falls[i]:1e9,tt=run?Math.min(t,f):0,a=angle(tt,run?k0+tt:clock)+i/n*TAU,c=run?k0+tt:clock;let {x,y,z,rx,ry,rz}=orbit(i,a,c,n),s=1;
        if(run){const v=cl((turnAt(tt)-turnAt(Math.max(0,tt-.05)))/.05/4);rz+=Math.sin(a)*v*.10;y+=v*.12+(tt<end?Math.sin(tt*61+p.h)*.008:0);rz+=tt<end?Math.sin(tt*53+p.h)*.004:0} // 速く回るほど、外へ振られて傾く
        const pre=cl((t-(f-.5))/.5);if(run&&pre>0){y-=pre*.3;rz+=Math.sin(Math.min(t,f)*44)*.06*pre;rx-=pre*.1}
        if(run&&t>f){ // 落ちる：角から当たり、2回はね、がたついて止まる
          const u=t-f,L=lie[i],sd=i%2?1:-1,rI=HIT,zI=rz+sd*.24,tf=Math.sqrt(Math.max(.02,2*(y-low(rI,ry,zI))/G)),v=u-tf,g=out(cl(u/(tf+.55))),fl=.004+L.c*D*1.05;x=mix(x,L.x,g);z=mix(z,L.z,g);
          if(v<0){const k=u/tf;rx=mix(rx,rI,k);rz=mix(rz,zI,k);y-=G*u*u/2}
          else{const b1=.34,b2=.17,k=cl(v/b1),dc=Math.exp(-Math.max(0,v-b1)*7.5);rx=v<b1?mix(rI,-Math.PI/2-.12,k*(2-k)):-Math.PI/2+.12*dc*-Math.cos((v-b1)*(26+v*22));ry=mix(ry,0,k);rz=mix(zI,p.yaw,out(cl(v/.6)))+0;
            const roll=v<b1?sd*.16*Math.sin(k*Math.PI*.5):sd*.16*dc*Math.cos((v-b1)*(21+v*20));ry=mix(ry,0,k)+roll;
            const hop=v<b1?Math.sin(k*Math.PI)*.40:v<b1+b2?Math.sin((v-b1)/b2*Math.PI)*.09:0;y=low(rx,ry,rz)+fl+hop;
            once('hit'+i,f+tf,()=>{shake=Math.max(shake,.3);spray(tmp.set(x,.12,z).clone(),30,5.2);dust(x,z);se('snap',.9,rnd(.5,.62))});once('hop'+i,f+tf+b1,()=>{shake=Math.max(shake,.1);se('snap',.35,rnd(.62,.75))})}}
        if(w&&q&&t<fin+.5){x=mix(x,0,q.k)*q.near;z=mix(z,.2,q.k);y=mix(y,TOP+.29,q.k)+q.lift;rx=mix(rx,-Math.PI/2,cl(q.k))+q.spin;ry*=1-cl(q.k);rz=mix(rz,q.shake,cl(q.k))}
        if(w&&q?.up&&p.x!==up){p.text(up)}
        p.o.position.set(x,y,z);p.o.rotation.set(rx,ry,rz);
        if(w&&t>fin+.5){const u=io(cl((t-fin-.5)/1));p.o.position.lerp(facing(cam,0,.02,7.7),u);p.o.quaternion.slerp(cam.quaternion,u);p.o.rotateX(u*TAU);s=mix(1,1.55,u);if(u>.5)once('paint',fin,()=>{if(p.x.type!=='futsuu')p.paint(p.x.type)})}
        p.o.scale.setScalar(s);p.o.updateMatrixWorld();U.inv.value[i].copy(p.o.matrixWorld).invert();U.tint.value[i].copy(p.u.paint.value).multiplyScalar(.30*am+.42*lk);
        if(run&&i!==win){const last=order.at(-1)===i;once('f'+i,f-.02,()=>se(last?'last':'reveal',.45,.8))}
      });U.N.value=n;
      const pos=spG.attributes.position,col=spG.attributes.color;sp.forEach((s,i)=>{if(s.l>0){s.l-=dt;s.v.y-=14*dt;s.v.multiplyScalar(1-dt*.8);s.p.addScaledVector(s.v,dt);if(s.p.y<.03){s.p.y=.03;s.v.y*=-.42}if(s.l<=0)s.p.y=-9}const h=s.l>0?(s.l/s.m)**1.5*14:0;col.setXYZ(i*2,h,h*.52,h*.16);col.setXYZ(i*2+1,h*.25,h*.08,h*.01);pos.setXYZ(i*2,s.p.x,s.p.y,s.p.z);const k=s.l>0?.028:0;pos.setXYZ(i*2+1,s.p.x-s.v.x*k,s.p.y-s.v.y*k,s.p.z-s.v.z*k)});pos.needsUpdate=col.needsUpdate=true;
      puffs.forEach(s=>{s.l+=dt;s.visible=s.l<1.5;if(!s.visible)return;const u=s.l/1.5,o=out(u);s.position.x+=s.v[0]*dt*(1-u);s.position.y+=s.v[1]*dt;s.position.z+=s.v[2]*dt*(1-u);s.scale.setScalar((.5+o*1.5)*s.k);s.material.opacity=.55*(1-u)*cl(u*12)*(.25+.75*lk)});
      shake=Math.max(0,shake-dt*.9);const sh=run&&t>fin+.5?0:shake*.018;fin2.off.value.set(Math.sin(clock*71)*sh,Math.sin(clock*83)*sh);fin2.time.value=clock*7.13;draw(dt);
    }};
}
