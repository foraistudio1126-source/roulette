/* 磁台の写実。夜の鉄工所。電磁石が、鋼の台から鉄板を吸い上げる。
   工場・台・電磁石・ライトは、Blender で描いた絵（stage/steel/。tools/render-stage.py）。部屋の明かり amb と、真上のライトの光 key に分けてあるので、1人ごとのライトの色と強さをここでかけて足し合わせる。
   台は同じカメラの絵を箱に貼り、動いて回る電磁石とライトは、光を焼き付けた立体を置く。
   鉄板だけはその場で描き、同じ景色を映り込ませる。plate*.webp は磁浮の写実と同じ物で、R よごれ G はげ B さび／RG 凹凸 B ざらつき */
import {T,drop,TAU,cl,mix,rnd,put,mark,tex,flat,rr,slab,R3,FONT,NAME} from '../kit/kit.js';
import {light,hang} from './parts.js';
const M=16,ME=64,MAX=6,W=2.3,H=1.12,D=.10; // M・ME: 絵の明るさの上限（render-stage.py と同じ） MAX: 人数の上限
const DIR='stage/steel/',img=(n,f)=>new T.TextureLoader().load(`${DIR}${n}.webp`,f,undefined,f);
/* 鉄板の塗装 [地, 文字]（リニア値）。ジャンルの面は、磁石の赤と青・種別の黄を使わない */
const PAINT={atari:[[.78,.41,.014],[.012,.012,.012]],futsuu:[[.54,.535,.50],[.012,.012,.013]],hazure:[[.052,.056,.062],[.62,.60,.54]]},GENRE=[[.030,.135,.100],[.135,.050,.120],[.030,.105,.150],[.165,.085,.030],[.088,.096,.028],[.105,.110,.120]],CHALK=[.72,.69,.61];

/* ── 明かり ── */
const U={lc:{value:[...Array(MAX)].map(()=>new T.Vector3())},lp:{value:[...Array(MAX)].map(()=>new T.Vector4(0,0,0,1))},N:{value:0},amb0:{value:new T.Vector3(1,1,1)}};
const HUE={value:new T.Vector3(1,1,1)}; // 部屋の明かりの色。溶鉱炉のそばだけ、だいだい色に寄せる
const LIB=`uniform vec3 lc[${MAX}];uniform vec4 lp[${MAX}];uniform int N;uniform vec3 amb0; // lc: ライトの色×強さ / lp: 灯具の位置と、傾き / amb0: 部屋の明かり
vec3 dec(vec3 c){return c*c*c*${M}.;}
/* 灯具から下に開く光の輪の中にいる割合。ふちは少しにじむ */
vec3 pool(vec3 p){vec3 s=vec3(0.);for(int i=0;i<N;i++){vec3 d=p-lp[i].xyz;float h=max(.3,-d.y),r=length(vec2(d.x-h*lp[i].w,(d.z-h*.14)*.9))/h;s+=lc[i]*(exp(-pow(r/.27,3.))+.10*exp(-r*r*3.));}return s;}`;
/* 台の上に落ちる影。鉄板と電磁石の真下を、ぼかして暗くする */
const SH=36,shadow={sp:{value:[...Array(SH)].map(()=>new T.Vector4(0,0,1,1))},sq:{value:[...Array(SH)].map(()=>new T.Vector4(1,0,0,0))},SN:{value:0}};
const SHADE=`uniform vec4 sp[${SH}],sq[${SH}];uniform int SN; // sp: 中心 x,z と半分の幅・奥行き / sq: 向き cos,sin・濃さ・ぼけ
float shade(vec3 p){float v=1.;for(int i=0;i<SN;i++){vec2 d=p.xz-sp[i].xy;d=abs(vec2(d.x*sq[i].x-d.y*sq[i].y,d.x*sq[i].y+d.y*sq[i].x))-sp[i].zw;float b=sq[i].w;if(max(d.x,d.y)<b)v*=1.-sq[i].z*smoothstep(b,-b,d.x)*smoothstep(b,-b,d.y);}return v;}`;

/* ── 鉄板の材質：塗装・文字・よごれ・はげ・さびを重ねる ── */
const COAT=`uniform sampler2D A,B,ink0,ink1;uniform vec2 flip;uniform vec3 p0,p1,t0,t1;float pr=0.,pm=0.;vec2 pn=vec2(0.);
vec3 coat(){float top=step(.6,abs(vN.z)),f=step(0.,vN.z);vec2 q=vL.xy/vec2(${W},${H})+.5,t=(q-.5)*flip*mix(-1.,1.,f)+.5;vec4 a=texture2D(A,t),b=texture2D(B,t);
  float k=(f>.5?texture2D(ink1,q).r:texture2D(ink0,vec2(q.x,1.-q.y)).r),worn=1.-smoothstep(.45,.8,a.b)*.7,chip=mix(1.,a.g,top);k=smoothstep(.28,.62,k)*top;
  float e=sin(dot(vL,vec3(9.,13.,31.)))*.5+.5,rust=mix(mix(.10,.36,e*texture2D(A,vL.xy*.23+.3).r*2.),a.b,top);
  pn=(b.rg-.5)*flip*-.95*abs(vN.z);vec3 c=mix(mix(p0,p1,f),mix(t0,t1,f),k*worn);
  c=mix(c,c*vec3(.30,.25,.19),a.r*.95*(1.-.6*k));c=mix(c,vec3(.17,.066,.026),smoothstep(.12,.5,a.b)*.72*(1.-.5*k));float r=smoothstep(.2,.5,rust);c=mix(c,mix(vec3(.40,.39,.375),vec3(.13,.046,.019),r),chip);
  pr=mix(mix(.46,b.b,top),.62,k);pm=chip*(1.-r)*.85;return c;}`;
const FIND=(s,a,b)=>{if(!s.includes(a))console.warn('stage/steel.js: three の式が変わった',a);return s.replace(a,b)};
function plateMat(own){
  const m=new T.MeshStandardMaterial({color:'#fff'});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,U,own,{hue:HUE});
    let v=s.vertexShader,f=s.fragmentShader;
    v=FIND(v,'#include <common>','#include <common>\nvarying vec3 vP,vL,vN,vX,vY;');v=FIND(v,'#include <fog_vertex>','vP=(modelMatrix*vec4(transformed,1.)).xyz;vL=position;vN=normal;vX=normalize(normalMatrix*vec3(1.,0.,0.));vY=normalize(normalMatrix*vec3(0.,1.,0.));');
    f=FIND(f,'#include <common>',`#include <common>\nvarying vec3 vP,vL,vN,vX,vY;uniform vec3 lit;uniform float amb;uniform vec3 hue;${LIB}${COAT}`);f=FIND(f,'#include <map_fragment>','diffuseColor.rgb=coat();');f=FIND(f,'#include <roughnessmap_fragment>','float roughnessFactor=pr;');f=FIND(f,'#include <metalnessmap_fragment>','float metalnessFactor=pm;');
    f=FIND(f,'#include <normal_fragment_maps>','normal=normalize(normal+mat3(vX,vY,vec3(0.))*vec3(pn,0.));');
    /* 映り込みは部屋の明かり。ライトは、札ごとに決まる色 lit を、真上の少し手前から当てる */
    f=FIND(f,'#include <aomap_fragment>',`reflectedLight.indirectDiffuse*=amb*hue;reflectedLight.indirectSpecular*=amb*hue;
      {vec3 l=normalize((viewMatrix*vec4(-.12,1.,.62,0.)).xyz),h=normalize(l+geometryViewDir);float nl=max(0.,dot(normal,l)),g=pow(max(0.,dot(normal,h)),mix(260.,14.,pr))*mix(1.6,.12,pr);vec3 lt=lit*(1.+.34*vL.y*sign(vN.z+.001))*(1.-.10*vL.x*vL.x);reflectedLight.directDiffuse+=lt*material.diffuseColor*(nl*.86+.14);reflectedLight.directSpecular+=lt*mix(vec3(.05),diffuseColor.rgb,pm)*(g+nl*.35*pm);}`);
    s.vertexShader=v;s.fragmentShader=f;};
  m.customProgramCacheKey=()=>'stage-steel';return m;
}
const VIEW=`varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,quad=(f,u,o={})=>{const q=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader:VIEW,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false,...o}));q.frustumCulled=false;return q};
/* render-stage.py の .bin：位置3 法線3 UV2 の int16 と、三角形の番号 */
const shape=async n=>{const b=await(await fetch(`${DIR}${n}.bin`)).arrayBuffer(),[v,i]=new Uint32Array(b,0,2),q=new T.InterleavedBuffer(new Int16Array(b,8,v*8),8),g=new T.BufferGeometry();[['position',3,0],['normal',3,3],['uv',2,6]].forEach(([k,s,o])=>g.setAttribute(k,new T.InterleavedBufferAttribute(q,s,o,true)));g.setIndex(new T.BufferAttribute(new Uint16Array(b,8+v*16,i),1));return g;};

export default function(){
  R3.toneMapping=T.NoToneMapping;
  const cam=new T.PerspectiveCamera(34,16/9,.1,80);cam.position.set(0,8.6,14.6);cam.lookAt(0,2.35,0);cam.updateMatrixWorld();
  const S=new T.Scene(),out=new T.Scene(),B=new T.Scene(); // S: 中身 out: 仕上げの1枚（kit が描く） B: ぼかし用
  const ready={value:0},far={value:0};let env=null,wait=[],loaded=false;const need=(o,k,n)=>wait.push(new Promise(r=>{o[k]={value:img(n,r)};o[k].value.generateMipmaps=false;o[k].value.minFilter=T.LinearFilter;}));

  /* ── 工場：同じカメラで描いた絵。床にも、ライトの光が落ちる ── */
  const t=Math.tan(17*Math.PI/180),ax=k=>new T.Vector3().setFromMatrixColumn(cam.matrixWorld,k),bg={...U,...shadow,amb:{value:null},key:{value:null},eye:{value:cam.position},X:{value:ax(0).multiplyScalar(t*16/9)},Y:{value:ax(1).multiplyScalar(t)},Z:{value:ax(2)},boxz:{value:0},amb1:{value:1},ready,far};
  const back=quad(`varying vec2 uv0;uniform sampler2D amb,key;uniform vec3 eye,X,Y,Z;uniform float boxz,ready,far,amb1;${LIB}
    vec3 soft(sampler2D t){vec3 c=dec(texture2D(t,uv0,far).rgb);if(far>.05)for(int i=0;i<8;i++){float a=float(i)*.785;c+=dec(texture2D(t,uv0+vec2(cos(a),sin(a)*1.78)*far*.0035,far).rgb);}return far>.05?c/9.:c;} // 結果のときは、奥をぼかす
    void main(){vec2 c=uv0*2.-1.;vec3 d=normalize(X*c.x+Y*c.y-Z),p=eye+d*(-eye.y/min(d.y,-.02));vec2 q=abs(p.xz-vec2(0.,boxz))-vec2(7.,2.75);float s=length(max(q,0.));
      vec3 a=soft(amb),k=soft(key);gl_FragColor=vec4((a*amb1*mix(1.,.18+.82*smoothstep(0.,1.5,s),step(p.z,9.))+k*pool(p)*smoothstep(-.1,.7,s))*ready,1.);}`,bg);back.renderOrder=-2;S.add(back);

  /* ── 引き出す台：箱の形に、描いた絵を投げかける。台が動いても、絵は台に付いて動く ── */
  const box=new T.Group(),tray={...U,...shadow,boxz:bg.boxz,PV:{value:new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)},ready};need(tray,'amb','tray_amb');need(tray,'key','tray_key');S.add(box);
  const trayM=new T.ShaderMaterial({uniforms:tray,vertexShader:'uniform mat4 PV;uniform float boxz;varying vec4 q;varying vec3 p,l,n;void main(){p=(modelMatrix*vec4(position,1.)).xyz;l=p-vec3(0.,0.,boxz);n=normal;q=PV*vec4(l,1.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader:`varying vec4 q;varying vec3 p,l,n;uniform sampler2D amb,key;uniform float ready;${LIB}${SHADE}void main(){vec2 u=q.xy/q.w*.5+.5;float s=l.y<.24&&n.y>.5?shade(l):1.;gl_FragColor=vec4((dec(texture2D(amb,u).rgb)*amb0*mix(1.,s,.75)+dec(texture2D(key,u).rgb)*pool(p)*s)*ready,1.);}`});
  const part=(w,h,d,x,y,z)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),trayM);o.position.set(x,y,z);box.add(o)};
  part(14,.2,5.4,0,.1,0);for(const q of[-1,1]){part(14.2,.73,.12,0,.375,q*2.7);part(.12,.73,5.4,q*7,.375,0);part(14.42,.055,.30,0,.745,q*2.7);part(.30,.055,5.12,q*7.06,.745,0);
    const o=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[-.62,2.76],[-.60,2.98],[-.3,3.06],[.3,3.06],[.60,2.98],[.62,2.76]].map(([x,z])=>new T.Vector3(q*3.4+x,.52,z))),32,.05,8),trayM);box.add(o)}
  for(const i of[0,1,2,3,5,6,7,8])part(.09,.62,.14,-6.8+i*1.7,.36,2.82);

  /* ── 光を焼き付けた立体。amb に部屋の明かり、key にその人のライトをかける ── */
  const baked=n=>{const u={};need(u,'amb',n+'_amb');need(u,'key',n+'_key');const g=new T.BufferGeometry();const ok=shape(n).then(q=>{g.copy(q);});wait.push(ok);return{g,ok,mat:(on={value:new T.Vector3()},a={value:1})=>new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...U,...u,on,a,ready},
    vertexShader:'varying vec2 u;void main(){u=vec2(uv.x,uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position*2.,1.);}',fragmentShader:`varying vec2 u;uniform sampler2D amb,key;uniform vec3 on;uniform float a,ready;${LIB}void main(){gl_FragColor=vec4((dec(texture2D(amb,u).rgb)*amb0*a+dec(texture2D(key,u).rgb)*on)*ready,1.);}`})}};
  const MG=baked('magnet'),LG=baked('lamp');
  /* 磁石は1つの立体なので、つながった部品ごとに、回る磁石（0）・名札（1）・つり具（2）に分ける。座標は絵の半分の大きさ */
  const MP=[0,1,2].map(()=>new T.BufferGeometry());
  MG.ok.then(()=>{
    const P=MG.g.attributes.position,I=MG.g.index.array,key=new Map(),id=new Int32Array(P.count),up=[],top=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i;};
    for(let i=0;i<P.count;i++){const k=[P.getX(i),P.getY(i),P.getZ(i)].map(v=>v.toFixed(3)).join();if(!key.has(k)){key.set(k,up.length);up.push(up.length);}id[i]=key.get(k);}
    for(let t=0;t<I.length;t+=3)for(const j of [1,2])up[top(id[I[t+j]])]=top(id[I[t]]);
    const box=new Map();for(let i=0;i<P.count;i++){const r=top(id[i]),y=P.getY(i),b=box.get(r)||[9,-9,9];box.set(r,[Math.min(b[0],y),Math.max(b[1],y),Math.min(b[2],P.getZ(i))]);}
    const l=[[],[],[]];for(let t=0;t<I.length;t+=3){const [a,b,z]=box.get(top(id[I[t]]));l[a>.43?2:a>-.09&&b<.38&&z>.09?1:0].push(I[t],I[t+1],I[t+2]);}
    MP.forEach((g,i)=>{for(const k in MG.g.attributes)g.setAttribute(k,MG.g.attributes[k]);g.setIndex(l[i]);});
  });
  /* 電磁石をつるすワイヤーと、電気のケーブル */
  const wire=new T.MeshStandardMaterial({color:'#8d8a84',roughness:.42,metalness:.9,normalMap:(()=>{const x=tex(64,64,g=>{const d=g.createImageData(64,64);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const v=Math.cos((x+y)/64*TAU*3),i=(y*64+x)*4;d.data[i]=d.data[i+1]=128+90*v;d.data[i+2]=200;d.data[i+3]=255;}g.putImageData(d,0,0);});x.colorSpace=T.NoColorSpace;x.wrapS=x.wrapT=T.RepeatWrapping;x.repeat.set(1,40);return x})()}),rub=new T.MeshStandardMaterial({color:'#17171a',roughness:.5});
  const wireG=new T.CylinderGeometry(.042,.042,14,12),cabG=new T.TubeGeometry(new T.CatmullRomCurve3([[.30,1.02,-.05],[.46,1.25,-.12],[.40,1.9,-.2],[.20,2.8,-.2],[.16,4,-.15],[.14,14,-.1]].map(p=>new T.Vector3(...p))),60,.05,8);
  const nameG=new T.PlaneGeometry(2.06,.70);
  function magnet(name){
    const on={value:new T.Vector3()},a={value:1},m=MG.mat(on,a),n=tex(824,280,g=>{g.translate(412,144);put(g,name,790,250,220,'#fff');}),f=new T.Mesh(nameG,new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,uniforms:{...U,map:{value:n},A:PT[0].A,on,a,ready},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 u;uniform sampler2D map,A;uniform vec3 on;uniform float a,ready;${LIB}void main(){float w=1.-smoothstep(.25,.75,texture2D(A,u*vec2(.7,.5)+.1).g)*.85;gl_FragColor=vec4(vec3(.80,.77,.69)*(amb0*a*.42+on*.75)*ready,texture2D(map,u).a*w);}`}));
    f.position.set(0,.28,.413);const w=new T.Mesh(wireG,wire);w.position.y=8.4;const [b,p,q]=MP.map(g=>{const b=new T.Mesh(g,m);b.frustumCulled=false;return b;}),o=hang([b],[p,f],[q,w,new T.Mesh(cabG,rub)]);o.on=on;o.a=a;
    o.free=()=>{n.dispose();f.material.dispose();m.dispose();o.removeFromParent()};mags.push(o);return o;}
  let mags=[];

  /* ── 鉄板 ── */
  const PT=[0,1].map(v=>{const o={};for(const [k,n] of[['A','a'],['B','b']]){need(o,k,`plate${v}${n}`);Object.assign(o[k].value,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,anisotropy:8});}return o});
  const body=slab(rr(W,H,.06),D,.013),ink=(draw)=>{const x=tex(1024,498,g=>{g.fillStyle='#000';g.fillRect(0,0,1024,498);draw(g);});x.colorSpace=T.NoColorSpace;return x};
  const boltG=(()=>{const l=[-1,1].flatMap(x=>[-1,1].flatMap(z=>[[.044,.046,.034,6,.026],[.066,.068,.012,20,.006]].map(([a,b,h,n,y])=>new T.CylinderGeometry(a,b,h,n).rotateX(z*TAU/4).translate(x*(W/2-.13),0,z*(D/2+y)).toNonIndexed()))),g=new T.BufferGeometry();for(const k of['position','normal'])g.setAttribute(k,new T.BufferAttribute(Float32Array.from(l.flatMap(q=>[...q.attributes[k].array])),3));return g})(),boltM=new T.MeshStandardMaterial({color:'#77736c',roughness:.4,metalness:.85});
  const blank=ink(()=>{}),glowT=tex(256,168,g=>{g.filter='blur(16px)';g.fillStyle='#fff';g.fillRect(48,44,160,80);}),haloG=new T.PlaneGeometry(3.5,2.3);let backs=[],tiles=[],seed=0;
  const deck=names=>{tiles=[];backs.forEach(x=>x.dispose());backs=names.map(n=>ink(g=>{g.strokeStyle='#fff';g.lineWidth=9;g.strokeRect(108,40,808,418);g.translate(512,256);put(g,n,730,330,240,'#fff');}));};
  const front=x=>ink(g=>{const s=`${NAME[x.type]}・${x.genre}`;let f=60;g.font=`700 ${f}px ${FONT}`;const n=g.measureText(s).width;if(n>720)g.font=`700 ${f*=720/n}px ${FONT}`;const w=Math.min(n,720);g.fillStyle='#fff';g.textAlign='left';g.textBaseline='middle';g.fillText(s,(1024-w)/2+38,420);mark(g,x.type,(1024-w)/2-6,418,25,'#fff');
    g.translate(512,200);put(g,x.text,806,316,216,'#fff');});
  const V=c=>({value:new T.Vector3(...c)});
  function tile(k){
    const o=new T.Group(),turn=o.turn=new T.Group(),i=seed++,v=PT[i%2],own={A:v.A,B:v.B,ink0:{value:backs[k]},ink1:{value:blank},flip:{value:new T.Vector2(i&2?-1:1,i&4?-1:1)},p0:V(GENRE[k%GENRE.length]),t0:V(CHALK),p1:V(PAINT.futsuu[0]),t1:V(PAINT.futsuu[1]),lit:{value:new T.Vector3()},amb:{value:1}},m=plateMat(own),h=new T.Mesh(haloG,flat('#ffab1a',{map:glowT,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0}));let cur=null;
    turn.rotation.x=TAU/2;turn.add(new T.Mesh(body,m),new T.Mesh(boltG,boltM));h.position.z=-.14;h.visible=false;o.add(turn,h);o.own=own;tiles.push(o);
    o.item=x=>{if(x===cur)return;if(cur)own.ink1.value.dispose();cur=x;own.ink1.value=front(x);const [p,l]=PAINT[x.type];own.p1.value.set(...p);own.t1.value.set(...l);};
    o.tint=c=>{o.c=o.c||new T.Color();o.c.copy(c);};
    o.halo=x=>{h.material.opacity=x*.8;h.visible=x>.01;};
    o.free=()=>{if(cur)own.ink1.value.dispose();m.dispose();h.material.dispose();o.removeFromParent();};
    return o;}

  /* ── ライト ── */
  const LIGHT={idle:['#ffd9a0',.55],atari:['#ffb01c',1.25],futsuu:['#fff0dc',.95],hazure:['#5f86d8',.42],off:['#ffd9a0',0]},bulbG=new T.CircleGeometry(.30,40);
  function lamp(){
    const head=new T.Group(),bulb=new T.Mesh(bulbG,flat('#fff')),on={value:new T.Vector3()},m=LG.mat(on,{value:1.2}),b=new T.Mesh(LG.g,m),stem=new T.Mesh(wireG,rub);b.frustumCulled=false;stem.scale.set(.6,1,.6);stem.position.y=7.45;bulb.rotation.x=TAU/4;bulb.position.y=-.13;head.add(b,bulb,stem);
    const L=light(S,{head,bulb,from:LIGHT.idle,glow:.55,haze:.17}),show=L.show,free=L.free;
    L.show=()=>{show();L.front.material.opacity*=.16;L.lin=L.lin||new T.Vector3();L.lin.set(L.c.r,L.c.g,L.c.b).multiplyScalar(Math.max(0,L.v));on.value.copy(L.lin).multiplyScalar(1.5);bulb.material.color.multiplyScalar(mix(.2,7,cl(L.v)));};L.free=()=>{m.dispose();free();};return L;}

  /* ── 火花と、台に当たったときのほこり ── */
  const NS=420,sp=[...Array(NS)].map(()=>({p:new T.Vector3(0,-9,0),v:new T.Vector3(),l:0})),spG=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(new Float32Array(NS*6),3)).setAttribute('color',new T.Float32BufferAttribute(new Float32Array(NS*6),3)),sparks=new T.LineSegments(spG,new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));sparks.frustumCulled=false;sparks.renderOrder=5;S.add(sparks);let ns=0;
  const spray=(p,n,v,up=.4)=>{for(let i=0;i<n;i++){const s=sp[ns++%NS],a=rnd(0,TAU);s.p.copy(p);s.p.x+=rnd(-.8,.8);s.p.z+=.15;s.v.set(Math.cos(a)*rnd(.3,1)*v,rnd(-.3,1)*v*up+.6,Math.sin(a)*rnd(.2,.8)*v+.8);s.l=s.m=rnd(.18,.55);}};
  const fx=(kind,p)=>{if(kind==='win')return;kind==='land'?0:spray(p,{snap:12,clash:34,up:44}[kind]||0,{snap:2.6,clash:4.6,up:4.8}[kind]||3);};

  /* ── 仕上げ：光のにじみ、フィルムの調子、粒子 ── */
  const rt=(o={})=>new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,depthBuffer:false,...o}),main=rt({depthBuffer:true,samples:4}),q1=[rt(),rt()],q2=[rt(),rt()],bu={map:{value:null},dir:{value:new T.Vector2()},cut:{value:0}},flatCam=new T.Camera();
  B.add(quad(`varying vec2 uv0;uniform sampler2D map;uniform vec2 dir;uniform float cut;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-5;i<=5;i++){float g=exp(-float(i*i)/9.);vec3 s=min(texture2D(map,uv0+dir*float(i)).rgb,vec3(20.));c+=(cut>0.?s*smoothstep(.9,2.4,max(s.r,max(s.g,s.b))):s)*g;w+=g;}gl_FragColor=vec4(c/w,1.);}`,bu));
  const pass=(from,to,x,y,cut=0)=>{bu.map.value=from.texture;bu.dir.value.set(x/to.width,y/to.height);bu.cut.value=cut;R3.setRenderTarget(to);R3.render(B,flatCam)};
  const end={map:{value:main.texture},b1:{value:q1[0].texture},b2:{value:q2[0].texture},time:{value:0}};
  out.add(quad(`varying vec2 uv0;uniform sampler2D map,b1,b2;uniform float time;
    float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    void main(){vec2 u=uv0,v=uv0-.5;vec3 c=texture2D(map,u).rgb+texture2D(b1,u).rgb*.10+texture2D(b2,u).rgb*.13;c*=1.-.9*dot(v,v);
      c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
      c+=(hash(floor(gl_FragCoord.xy)+fract(time)*vec2(311.,173.))-.5)*.026*(1.-.6*dot(c,vec3(.33)));gl_FragColor=vec4(c,1.);}`,end));
  let scale=1,slow=0,size='';const ds=new T.Vector2();
  function draw(dt){
    if(dt>0&&!navigator.webdriver){slow=mix(slow,dt>.024?1:0,.03);if(slow>.6&&scale>.6){scale*=.85;slow=0}} // 重い機械では、描く細かさを自動で下げる（tools/ の撮影では下げない）
    R3.getDrawingBufferSize(ds);const k=Math.min(1,1440/ds.y)*scale,w=Math.max(8,Math.round(ds.x*k)),h=Math.max(8,Math.round(ds.y*k));
    if(size!==w+'x'+h){size=w+'x'+h;main.setSize(w,h);q1.forEach(r=>r.setSize(w>>2,h>>2));q2.forEach(r=>r.setSize(w>>4,h>>4));}
    R3.setRenderTarget(main);R3.render(S,cam);pass(main,q1[1],1,0,1);pass(q1[1],q1[0],0,1);pass(q1[0],q2[1],1.4,0);pass(q2[1],q2[0],0,1.4);R3.setRenderTarget(null);
  }
  /* 映り込む景色 */
  const reflect=im=>{const c=document.createElement('canvas'),w=c.width=im.width,h=c.height=im.height,g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);const s=g.getImageData(0,0,w,h).data,d=new Float32Array(w*h*4);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let k=0;k<4;k++)d[((h-1-y)*w+x)*4+k]=k<3?(s[(y*w+x)*4+k]/255)**3*ME:1;
    const q=new T.DataTexture(d,w,h,T.RGBAFormat,T.FloatType);q.mapping=T.EquirectangularReflectionMapping;q.minFilter=q.magFilter=T.LinearFilter;q.needsUpdate=true;const p=new T.PMREMGenerator(R3);env=p.fromEquirectangular(q);S.environment=env.texture;p.dispose();q.dispose()};
  const all=Promise.all([...wait,(async()=>{const e=new Image();e.src=DIR+'env.webp';await e.decode();reflect(e);})()]).catch(e=>console.warn(e));
  /* 背景の種類（kit/look.js の iron rust paint furnace） */
  let floor='';const dress=async k=>{
    floor=k;drop(null,'#0b0c0d');const f=k==='iron'?'':'_'+k,load=(n,mip)=>new Promise(res=>{const x=img(n+f,()=>res(x));x.generateMipmaps=mip;x.minFilter=mip?T.LinearMipmapLinearFilter:T.LinearFilter});
    const [a,b]=await Promise.all([load('bg_amb',true),load('bg_key',true),all]);if(floor!==k){a.dispose();b.dispose();return}
    bg.amb.value?.dispose();bg.key.value?.dispose();HUE.value.set(...(k==='furnace'?[1.35,.74,.46]:[1,1,1]));bg.amb.value=a;bg.key.value=b;loaded=true;};

  const C=new T.Color(),P3=new T.Vector3(),UP=new T.Vector3(),glowV=new T.Vector3();let hs=.62;
  return{S,out,cam,box,waves:[],LIGHT,DIM:['#ffd9a0',.10],tone:{dark:.22,base:.62,max:.5,low:.2},dress,deck,tile,magnet,lamp,fx,look:()=>({ready:ready.value,floor}),
    room(h){hs=h;},reset(){mags=mags.filter(m=>m.parent);sp.forEach(s=>{s.l=0});},
    frame({t,clock,dt,run,fin,L}){
      ready.value=loaded?Math.min(1,ready.value+Math.max(dt,.02)*2.5):0;const on=ready.value>0,house=cl(hs/.62);far.value=fin*3.2;
      bg.amb1.value=mix(.30,1,house)*mix(1,.55,fin);U.amb0.value.copy(HUE.value).multiplyScalar(mix(.30,1,house)*mix(1,.62,fin));S.environmentIntensity=1;
      U.N.value=L.length;L.forEach((l,i)=>{U.lc.value[i].copy(l.lin);U.lp.value[i].set(l.o.position.x,l.o.position.y,l.o.position.z,Math.tan(l.tilt||0));});if(fin>0)U.lc.value.forEach(v=>v.multiplyScalar(1-fin*.8));
      bg.boxz.value=box.visible?box.position.z:99;
      mags.forEach((m,i)=>{m.visible=on;const l=L[i];if(!l)return;m.on.value.copy(l.lin).multiplyScalar(1.05);m.a.value=mix(1,1.3,fin);});L.forEach(l=>l.o.visible=on);
      /* 鉄板に当たる光。札ごとの明るさ（stage.html の tint）を、そのまま光の色にする */
      let n=0;tiles.forEach(o=>{if(!o.parent)return;o.visible=o.visible&&on;if(!o.c)return;const w=o.own;glowV.set(o.c.r,o.c.g,o.c.b);w.lit.value.copy(glowV).multiplyScalar(.95);w.amb.value=mix(.30,1,house)*mix(.35,1,cl(glowV.y*1.6));
        /* 台に落ちる影。浮くほど、うすくぼける */
        if(o.visible&&n<SH-6){const h=o.position.y-.2;if(h<3&&fin<.5){P3.set(1,0,0).applyQuaternion(o.quaternion);const a=Math.atan2(-P3.z,P3.x),s=o.scale.x,flatK=Math.abs(UP.set(0,1,0).applyQuaternion(o.quaternion).z);shadow.sp.value[n].set(o.position.x+h*.06,o.position.z-box.position.z+h*.05,W/2*s,H/2*s*Math.max(.12,flatK));shadow.sq.value[n].set(Math.cos(a),Math.sin(a),.82*Math.exp(-h*.8),.07+h*.34);n++;}}});
      if(fin<.5)mags.forEach(m=>{const h=m.position.y-1.2;shadow.sp.value[n].set(m.position.x,m.position.z-box.position.z+.1,.95,.3);shadow.sq.value[n].set(1,0,.5*Math.exp(-Math.max(0,h)*.35),.35+Math.max(0,h)*.2);n++;});shadow.SN.value=n;
      const pos=spG.attributes.position,col=spG.attributes.color;sp.forEach((s,i)=>{if(s.l>0){s.l-=dt;s.v.y-=12*dt;s.v.multiplyScalar(1-dt*.9);s.p.addScaledVector(s.v,dt);if(s.l<=0)s.p.y=-9;}const h=s.l>0?(s.l/s.m)**1.5*13:0;col.setXYZ(i*2,h,h*.52,h*.16);col.setXYZ(i*2+1,h*.25,h*.08,h*.01);pos.setXYZ(i*2,s.p.x,s.p.y,s.p.z);const k=s.l>0?.03:0;pos.setXYZ(i*2+1,s.p.x-s.v.x*k,s.p.y-s.v.y*k,s.p.z-s.v.z*k)});pos.needsUpdate=col.needsUpdate=true;
      end.time.value=clock*7.13;draw(dt);
    }};
}
