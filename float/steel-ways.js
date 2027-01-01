/* 磁浮の写実（三次元）の「塔・放電・輪・鎖」。工場と板と仕上げは steel.js（「落ちる」もそちら）、名前と時刻表は ways.js。
   工場の絵は決まり方で替わる：輪は床の電磁石、放電は台に立てた電磁石（arc_*）、塔と鎖は電磁石のない工場（void_*）。
   動く物（せり上がる磁石、クレーンの棒磁石、鎖、札の磁極、電気）は、ここで立体として描き、板と同じ明かりを当てる。
   original.js と同じく、すべて時刻 t の関数。札の置き方は {p 場所, q 向き, s 大きさ} */
import {T,RoundedBoxGeometry,TAU,cl,mix,out,io,rnd,std,once,se,pull,pullSound} from '../kit/kit.js';
import {hash,toss,tossSound} from './ways.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),RED=[.32,.013,.011],BLUE=[.009,.042,.19],DARK=[.050,.064,.076],YEL=[.36,.19,.013],STEEL=[.40,.40,.41],CHROME=[.66,.66,.67];
const P=(x,y,z,rx=0,ry=0,rz=0,s=1)=>({p:V(x,y,z),q:new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),s});
const lerp=(a,b,u)=>({p:a.p.clone().lerp(b.p,u),q:a.q.clone().slerp(b.q,u),s:mix(a.s,b.s,u)});
const turned=(a,x,y,z)=>{a.q.multiply(new T.Quaternion().setFromEuler(new T.Euler(x,y,z)));return a};

/* 使い込んだ塗装と鉄。角とふちからはげ、さびと油じみが付く。hs: 半分の大きさ  mode: x 塗装0/鉄1/みがいた軸2, y 円柱の半径（箱は0）, z はげやすさ  let4: 文字（N 0 / S 1 / なし -1）と大きさ, zw は裏の面の文字の向き */
const WEAR=`uniform sampler2D NZ,NS;uniform vec3 hs,paint,mode;uniform vec4 let4;uniform vec2 seed;
vec3 coat(){vec3 an=abs(vN);vec2 u,e;bool cap=mode.y>0.&&an.y>.6;
  if(mode.y>0.&&!cap){u=vec2(atan(vL.x,vL.z)*mode.y,vL.y);e=vec2(9.,hs.y);}else if(cap){u=vL.xz;e=vec2(9.);}else if(an.z>.6){u=vL.xy;e=hs.xy;}else if(an.x>.6){u=vL.zy;e=hs.zy;}else{u=vL.xz;e=hs.xz;}
  float ed=max(0.,min(e.x-abs(u.x),e.y-abs(u.y)));if(cap)ed=max(0.,mode.y-length(u));vec2 s=seed+an.zx*.37;
  vec3 a=texture2D(NZ,u*.21+s).rgb,b=texture2D(NZ,u*.83+s.yx).rgb;float drip=texture2D(NZ,vec2(u.x*.9,u.y*.07)+s).r;
  float w=exp(-ed/.030)*.44+(a.r-.5)*.95+(b.r-.5)*.40+(b.g-.5)*.55+mode.z,chip=smoothstep(.36,.40,w),halo=smoothstep(.12,.40,w),rust=smoothstep(.44,.60,texture2D(NZ,u*.55+s+.31).r);
  if(mode.x>1.5){pr=.16+.16*texture2D(NZ,vec2(u.x*.3,u.y*3.)).g;pm=.72;return paint*(.86+.2*b.b);}
  vec3 c=paint*(.66+.7*a.b);
  if(let4.x>=0.&&an.z>.6){vec2 q=(vN.z>0.?u:u*let4.zw)/let4.y+.5;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec3 t=texture2D(NS,q).rgb;c=mix(c,vec3(.70,.66,.58),(let4.x<.5?t.r:t.g)*(1.-smoothstep(.64,.72,b.g*.5+b.r*.5)));}}
  c=mix(c,vec3(.034,.028,.022),clamp(smoothstep(.55,.85,a.b)*.45+exp(-ed/.10)*.30+smoothstep(.56,.80,drip)*.45,0.,.85));
  float iron=step(.5,mode.x);c=mix(c,vec3(.13,.050,.020),halo*mix(.6,.35,iron)*(1.-chip));
  c=mix(c,mix(vec3(.36,.35,.34),vec3(.14,.048,.019),rust),chip*mix(1.,rust*.8,iron));
  if(an.z>.6&&mode.y==0.)pn=vec2(b.r-texture2D(NZ,(u+vec2(.012,0.))*.83+s.yx).r,b.r-texture2D(NZ,(u+vec2(0.,.012))*.83+s.yx).r)*1.6;
  pm=mix(chip*(1.-rust)*.8,.92*(1.-chip*rust*.9),iron);pr=mix(.34+b.g*.22,.24+b.g*.26,iron)+chip*rust*.25;return c;}`;

export default function({A,U,real,cam,spray,occ}){
  const nz=(n,w)=>{const x=new T.TextureLoader().load(`float/steel/${n}.webp`);x.wrapS=x.wrapT=w;x.anisotropy=8;return{value:x}},NZ=nz('noise',T.MirroredRepeatWrapping),NS=nz('ns',T.ClampToEdgeWrapping);let sn=0;
  const wear=(paint,hs,o={})=>real(std('#fff'),{NZ,NS,hs:{value:V(...hs)},paint:{value:V(...paint)},mode:{value:V(o.kind??0,o.r??0,o.wear??.02)},let4:{value:new T.Vector4(o.ch??-1,o.size??1,...(o.back??[1,1]))},seed:{value:new T.Vector2(sn*.317,sn++*.173)}},WEAR);
  const G=()=>{const g=new T.Group();g.visible=false;A.add(g);return g},on=(g,geo,m,p,r=[0,0,0])=>{const o=new T.Mesh(geo,m);o.position.set(...p);o.rotation.set(...r);g.add(o);return o};
  const box=(g,c,w,h,d,p,o={})=>on(g,new RoundedBoxGeometry(w,h,d,3,o.bv??.035),wear(c,[w/2,h/2,d/2],o),p),rod=(g,c,r,h,p,o={},rot)=>{const geo=new T.LatheGeometry([[0,-h/2],[r-.02,-h/2],[r,-h/2+.02],[r,h/2-.02],[r-.02,h/2],[0,h/2]].map(q=>new T.Vector2(...q)),64);return on(g,geo,wear(c,[r,h/2,r],{kind:1,r,...o}),p,rot)};
  const nut=wear(STEEL,[.1,.1,.1],{kind:1}),nutG=new T.CylinderGeometry(.052,.056,.05,6).rotateX(Math.PI/2),washG=new T.CylinderGeometry(.082,.084,.016,24).rotateX(Math.PI/2),bolts=(g,z,l)=>l.forEach(([x,y],i)=>{on(g,washG,nut,[x,y,z+.006]);on(g,nutG,nut,[x,y,z+.035],[0,0,i*.7])});

  /* ── 鎖の輪：1つおきに 90° ひねって並べる ── */
  const LN=170,linkG=(()=>{const c=[...Array(24)].map((_,i)=>{const t=i/24*TAU;return V(.092*Math.cos(t),.092*Math.sin(t)+(Math.sin(t)>=0?.10:-.10),0)});return new T.TubeGeometry(new T.CatmullRomCurve3(c,true),40,.036,8,true)})(),links=new T.InstancedMesh(linkG,wear([.32,.32,.33],[.13,.2,.13],{kind:1,wear:-.05}),LN);links.frustumCulled=false;A.add(links);
  let ln=0;const lm=new T.Matrix4(),lq=new T.Quaternion(),lq2=new T.Quaternion(),Y=V(0,1,0);
  /* from から to へ、全体の u（0〜1）まで鎖を伸ばす。sag: たるみ */
  const chain=(from,to,u=1,s=1,sag=0)=>{const L=from.distanceTo(to),pitch=.304*s,n=Math.max(1,Math.round(L/pitch)),d=V().subVectors(to,from).normalize();lq.setFromUnitVectors(Y,d);
    for(let i=0;i<n*u-.01&&ln<LN;i++){const x=(i+.5)/n,p=V().lerpVectors(from,to,x);p.y-=Math.sin(x*Math.PI)*sag;links.setMatrixAt(ln++,lm.compose(p,lq2.copy(lq).multiply(new T.Quaternion().setFromAxisAngle(Y,i%2*Math.PI/2+.3)),V(s,s*L/n/pitch,s)))}};

  /* ── 電気：カメラを向く細い帯。明るさは画面の上限よりずっと強く、にじみは仕上げで付く ── */
  const N=2200,pos=new Float32Array(N*12),uv=new Float32Array(N*8),col=new Float32Array(N*12),ix=new Uint32Array(N*6);for(let i=0;i<N;i++){uv.set([0,0,0,1,1,0,1,1],i*8);ix.set([0,1,2,2,1,3].map(k=>k+i*4),i*6)}
  const lg=new T.BufferGeometry();for(const [k,a,n] of[['position',pos,3],['uv',uv,2],['color',col,3]])lg.setAttribute(k,new T.BufferAttribute(a,n));lg.setIndex(new T.BufferAttribute(ix,1));
  const add={transparent:true,depthWrite:false,blending:T.AdditiveBlending},VS='varying vec2 q;varying vec3 c;attribute vec3 color;void main(){q=uv;c=color;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}';
  const lines=new T.Mesh(lg,new T.ShaderMaterial({...add,side:T.DoubleSide,vertexShader:VS,fragmentShader:'varying vec2 q;varying vec3 c;void main(){float x=abs(q.y-.5)*2.;gl_FragColor=vec4(c*exp(-x*x*7.)*(1.-x),1.);}'}));lines.frustumCulled=false;lines.renderOrder=5;A.add(lines);
  let sg=0;const d=V(),v=V(),s=V(),right=V().setFromMatrixColumn(cam.matrixWorld,0),up=V().setFromMatrixColumn(cam.matrixWorld,1);
  const seg=(a,b,w0,w1,c,k)=>{if(sg>=N)return;d.subVectors(b,a);v.subVectors(cam.position,a);s.crossVectors(d,v).normalize();const o=sg*12;for(let i=0;i<4;i++){const p=i<2?a:b,w=(i<2?w0:w1)*(i%2?1:-1)/2;pos[o+i*3]=p.x+s.x*w;pos[o+i*3+1]=p.y+s.y*w;pos[o+i*3+2]=p.z+s.z*w;for(let j=0;j<3;j++)col[o+i*3+j]=c[j]*k}sg++};
  const HALO=[.10,.22,.85],CORE=[9,13,24];let now=0;
  const glowG=new T.PlaneGeometry(1,1),glows=[...Array(26)].map(()=>{const m=new T.Mesh(glowG,new T.ShaderMaterial({...add,uniforms:{k:{value:0}},vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 q;uniform float k;void main(){float r=length(q);gl_FragColor=vec4(vec3(.30,.50,1.2)*k*(exp(-r*r*9.)*.55+exp(-r*r*120.)*9.)*smoothstep(1.,.6,r),1.);}'}));m.visible=false;m.renderOrder=6;m.quaternion.copy(cam.quaternion);A.add(m);return m});let gn=0;
  const flare=(p,size,k)=>{if(gn>=glows.length||k<=.01)return;const m=glows[gn++];m.visible=true;m.position.copy(p).lerp(cam.position,.02);m.scale.setScalar(size);m.material.uniforms.k.value=k};
  /* いちばん強い電気の光を、床と板に当てる */
  const lamp=new T.PointLight(new T.Color(.42,.62,1),0,0,2);A.add(lamp);let flash=0;const fp=V(),light=(p,k)=>{if(k>flash){flash=k;fp.copy(p)}};
  function bolt(a,b,k,sd,w=1){
    if(k<=.02)return;const n=13,L=a.distanceTo(b),fr=Math.floor(now*20)*7.3+sd*31.7,am=.17*Math.min(1.6,L*.42);let q=a.clone(),mid=null;
    for(let i=1;i<=n;i++){const u=i/n,e=Math.sin(u*Math.PI)**.6,p=a.clone().lerp(b,u);if(i<n)p.addScaledVector(right,(hash(fr+i*3.1)-.5)*2*am*e).addScaledVector(up,(hash(fr+i*5.7+9)-.5)*2*am*e);seg(q,p,.42*w,.42*w,HALO,k);seg(q,p,.062*w,.062*w,CORE,k);if(i===7)mid=p;q=p}
    if(L>1){let r=mid;for(let i=1;i<4;i++){const p=mid.clone().lerp(b,i*.2).addScaledVector(right,(hash(fr+i*2.3+40)-.5)*am*1.1*i).addScaledVector(up,(hash(fr+i*4.9+60)-.5)*am*1.1*i);seg(r,p,.03,.018,CORE,k*.5);r=p}}
    flare(a,.7*w,k*.6);flare(b,.8*w,k*.8);
  }

  /* ── 塔：受け台が油圧の軸でせり上がる。磁石は両側の軸で支えられ、縦に回る ── */
  const floor=new T.Mesh(new T.PlaneGeometry(40,40).rotateX(-Math.PI/2),new T.MeshBasicMaterial({colorWrite:false}));floor.renderOrder=-1; // 床は絵なので奥行きが無い。軸が床の下へ突き抜けて見えないように、奥行きだけを書く
  const tower=G(),lift=new T.Group(),block=new T.Group();tower.add(floor,lift);lift.add(block);
  {const b=[1,-1];rod(tower,DARK,1.12,.14,[0,.07,0],{wear:.05});rod(tower,DARK,.70,.34,[0,.30,0],{kind:0,wear:.06});rod(tower,STEEL,.76,.10,[0,.50,0]);for(let k=0;k<8;k++){const a=k/8*TAU+.39;on(tower,nutG,nut,[Math.cos(a)*.93,.17,Math.sin(a)*.93],[-Math.PI/2,0,a]).scale.setScalar(1.5)}
    rod(lift,CHROME,.43,3,[0,-3.1,0],{kind:2});
    box(block,RED,2.34,.72,1.15,[0,.42,0],{ch:0,size:.86,back:[1,-1],wear:-.02});box(block,BLUE,2.34,.72,1.15,[0,-.42,0],{ch:1,size:.86,back:[1,-1],wear:-.02});box(block,STEEL,2.42,.13,1.23,[0,0,0],{kind:1});
    for(const q of b){box(block,STEEL,2.42,.12,1.23,[0,q*.83,0],{kind:1});rod(block,STEEL,.13,.4,[q*1.3,0,0],{},[0,0,Math.PI/2]);
      box(lift,DARK,.24,1.70,.70,[q*1.44,-.60,0],{wear:.05});rod(lift,STEEL,.31,.09,[q*1.44,0,.38],{},[Math.PI/2,0,0]);on(lift,nutG,nut,[q*1.44,0,.45]).scale.setScalar(2.6)}
    for(const y of[.42,-.42])for(const z of[1,-1]){const g=new T.Group();block.add(g);if(z<0)g.rotation.y=Math.PI;bolts(g,.575,[[-1.03,y+.24],[1.03,y+.24],[-1.03,y-.24],[1.03,y-.24]])}
    box(lift,DARK,3.12,.36,.80,[0,-1.38,0],{wear:.05});box(lift,YEL,1.3,.18,.03,[0,-1.38,.405],{bv:.008,wear:.12});bolts(lift,.40,[[-1.3,-1.38],[-.9,-1.38],[.9,-1.38],[1.3,-1.38]]);rod(lift,STEEL,.60,.16,[0,-1.63,0])}

  /* ── 鎖：天井クレーンにつった棒磁石。水平に回って N と S が入れ替わる ── */
  const crane=G(),BW=4.95;
  box(crane,RED,BW,.56,.80,[-BW/2-.06,.02,0],{ch:0,size:.62,back:[-1,1],wear:-.02});box(crane,BLUE,BW,.56,.80,[BW/2+.06,.02,0],{ch:1,size:.62,back:[-1,1],wear:-.02});box(crane,STEEL,BW*2+.1,.11,.86,[0,-.29,0],{kind:1});
  for(const q of[-1,1])box(crane,STEEL,.15,.68,.88,[q*(BW+.10),0,0],{kind:1});box(crane,DARK,.60,.76,.94,[0,0,0],{wear:.05});for(const z of[1,-1]){const g=new T.Group();crane.add(g);if(z<0)g.rotation.y=Math.PI;bolts(g,.47,[[-.17,.22],[.17,.22],[-.17,-.22],[.17,-.22]]);bolts(g,.40,[-4.6,-3.6,-1.3,1.3,3.6,4.6].map(x=>[x,.02]))}
  on(crane,new T.TorusGeometry(.17,.055,14,48),nut,[0,.50,0]);

  /* 札に付ける、赤と青の磁極。ax: x＝左右 / y＝上下 */
  const tabG={x:new RoundedBoxGeometry(.13,.52,.17,3,.02),y:new RoundedBoxGeometry(.95,.09,.17,3,.02)},tabM={x:[RED,BLUE].map(c=>wear(c,[.065,.26,.085],{wear:.06})),y:[RED,BLUE].map(c=>wear(c,[.475,.045,.085],{wear:.06}))};
  const tabs=(o,ax,W,H)=>ax&&[-1,1].forEach((q,i)=>{const m=new T.Mesh(tabG[ax],tabM[ax][i]);ax==='x'?m.position.set(q*(W/2+.055),0,0):m.position.set(0,-q*(H/2+.035),0);o.add(m)});

  /* ── 4つの決まり方。意味は original.js の WAY と同じ ──
     bg: 工場の絵  ax: 札の磁極  start: SPIN のときに火花が出る所  occ: 影を落とす長方形 [中心, 向き, 半分の幅, 半分の高さ, 床に映る色] */
  const W=2.4,H=1.14,bob=(c,h)=>Math.sin(c*1.1+h)*.07+Math.sin(c*2.3+h*3)*.018,tilt=(c,h)=>Math.sin(c*.8+h*2)*.028,recede=c=>io(cl(c.t/1.5)),stag=(i,n,v)=>n>5?(i%2?-v:v):0,flatQ=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,0)),upQ=new T.Quaternion();
  const WAY={
  tower:{mode:'one',bg:'void_',ax:'',rig:tower,start:i=>V(Math.cos(i*1.6)*.8,.8,Math.sin(i*1.6)*.8),
    move(c){this.u=io(cl((c.t-c.end-.05)/.9));this.y=2.42+c.near*.22+this.u*.62-c.hit*.05;lift.position.y=this.y;block.rotation.x=c.roll;this.top=this.y+.90},
    occ(){return[[V(0,this.y,0),block.quaternion,1.2,.88,[.10,.012,.07]],[V(0,this.y-1.38,0),flatQ,1.56,.52,DARK],[V(0,.27,0),upQ,.7,.27,DARK]]},
    lift:()=>P(0,4.75,2.6,-.12,0,0,1.15),
    orbit:(i,n,a,c,h)=>P(Math.cos(a)*5.05,3.05-Math.sin(a)*1.4+stag(i,n,.2)+bob(c.k,h),Math.sin(a)*3.7,-.13,-Math.cos(a)*.20,tilt(c.k,h)),
    parks:[[-5.6,4.9,-1.8],[5.6,4.9,-1.8],[-5.0,3.3,-.2],[5.0,3.3,-.2],[-4.2,1.7,1.4],[4.2,1.7,1.4],[-3.3,5.8,-4]],
    stick(){const s=mix(1,1.25,this.u);return P(0,this.top+H/2*s*.99,0,-.05,0,0,s)},feed(){return[V(0,this.top,.25),V(0,-H/2,0)]}},

  arc:{mode:'one',hop:true,bg:'arc_',ax:'',start:i=>V(Math.cos(i*1.6)*1.7,3.15+Math.sin(i*1.6)*1.7,.75),occ:()=>[],
    move(c){this.u=io(cl((c.t-c.end-.05)/.8))},lift:()=>P(0,3.5,4.0,-.10,0,0,1.1),
    orbit:(i,n,a,c,h)=>P(Math.cos(a)*5.15,3.35+Math.sin(a)*2.35+bob(c.k,h)*.8,.9+Math.sin(c.k*.9+h)*.05,-.06+Math.sin(c.k*.9+h)*.03,-Math.cos(a)*.16+Math.sin(c.k*.5+h)*.05,tilt(c.k,h)),
    stick(){return P(0,3.15,.86,0,0,0,mix(1,1.12,this.u))},
    feed(o){const x=-o.p.x,y=3.15-o.p.y,l=Math.hypot(x,y)||1,k=Math.min(W/2/Math.max(.001,Math.abs(x)),H/2/Math.max(.001,Math.abs(y)));return[V(-x/l*1.60,3.15-y/l*1.60,.72),V(x*k,y*k,.06)]}},

  ring:{mode:'rest',bg:'',ax:'x',start:i=>V(Math.cos(i*1.6)*2.3,1.35,Math.sin(i*1.6)*2.3),occ:()=>[],
    hw:1.52,R(m){return this.hw/Math.tan(Math.PI/Math.max(3,m))},th(k,m){return Math.PI/2+k*TAU/Math.max(3,m)-this.sp},y:a=>2.42-Math.sin(a)*.42, // 手前を低く、奥を高くして、奥の札も読めるようにする
    move(c){this.sp=c.k*.16+.5*cl((c.t-c.end)/2);this.hit=c.hit},grab:()=>P(0,3.55,.1,-.45,0,0,1.1),hooks(m){return[0,1,2].map(j=>[this.joint(j*2,m),V((j-1)*.8,-H/2,0)])},
    orbit(i,n,a,c,h){const f=recede(c);return P(Math.cos(a)*mix(5.05,5.6,f),3.1-Math.sin(a)*1.0*(1-f)+stag(i,n,.25)+f*1.55+bob(c.k,h),Math.sin(a)*mix(3.5,1.2,f)-f*3.4,-.13,-Math.cos(a)*.20,tilt(c.k,h))},
    slot(k,m){const a=this.th(k,m),r=this.R(m);return P(Math.cos(a)*r,this.y(a)-this.hit*.03,Math.sin(a)*r,0,Math.PI/2-a,0)},
    joint(k,m){const h=Math.PI/Math.max(3,m),a=this.th(k,m)-h,r=this.R(m)/Math.cos(h);return V(Math.cos(a)*r,this.y(a),Math.sin(a)*r)},
    seam(k,m){return k?this.joint(k,m):V(Math.cos(this.th(0,m))*1.6,1.30,Math.sin(this.th(0,m))*1.6)},term:k=>k?V(W/2+.11,0,0):V(0,-H/2,0),
    duel:s=>P(s*4.3,3.5,1.6,-.13,-s*.14),
    seams(m){return[...Array(m)].map((_,k)=>this.joint(k+1,m))},
    /* となりの札の磁極から磁極まで、鎖でつなぐ。k 番目の右の端（青）と、k-1 番目の左の端（赤） */
    tie(c,J,end){const m=J.length,e=(k,x)=>{const a=this.slot(k,m);return V(x*(W/2+.10),0,0).applyQuaternion(a.q).add(a.p)};for(let k=1;k<=m;k++){const j=k<m?J[k]:m>2?end+.12:1e9;if(c.t>j-.06)chain(e(k-1,-1),e(k%m,1),cl((c.t-j+.06)/.16),.72,.03)}}},

  chain:{mode:'rest',bg:'void_',ax:'y',rig:crane,start:i=>V((i-1.5)*3,5.5,.4),
    at:(k,m)=>m<2?[0,0]:[[-1,0],[1,0],[0,0],[-1,1],[1,1],[-1,2],[1,2]][k],sw(x,r){return Math.sin(this.k*1.25+x*.8)*.02*(r+1)}, // [列, 段] と揺れ
    low(m){return this.lo-(m===1||m>2?1.31:0)},grab(m){return P(0,this.low(m)-.66,.02)},hooks(m){return[[V(0,this.low(m),.08),V(0,.66,0)]]},
    move(c){this.k=c.k;const y=5.78-c.hit*.07;crane.position.y=y;crane.rotation.set(0,c.roll,Math.sin(c.k*.7)*.004+c.hit*.006*Math.sin(c.t*31));this.lo=y-.35;chain(V(0,y+.62,0),V(0,y+4,0),1,1.5)},
    occ(){const y=crane.position.y,l=[];for(const [q,c] of[[-1,RED],[1,BLUE]]){const p=V(q*BW/2,0,0).applyEuler(crane.rotation);p.y+=y;l.push([p.clone().add(V(0,-.36,0)),crane.quaternion.clone().multiply(flatQ),BW/2,.40,c])}return l},
    orbit:(i,n,a,c,h)=>P(Math.cos(a)*5.1,2.75-recede(c)*.65+stag(i,n,.35)-Math.sin(a)*.8*(1-recede(c)*.6)+bob(c.k,h),Math.sin(a)*3.2,-.12,-Math.cos(a)*.16,tilt(c.k,h)),
    slot(k,m){const [x,r]=this.at(k,m);return P(x*3.75+this.sw(x,r)*(r+1),this.lo-.66-r*1.31,0,0,0,this.sw(x,r))},
    seam(k,m){const [x,r]=this.at(k,m);return V(x*3.75+this.sw(x,r)*r,this.lo-r*1.31,.09)},term:()=>V(0,.62,0),
    duel:s=>P(s*1.85,1.65,2.0,-.08),
    seams(m){return[...Array(m)].map((_,k)=>this.seam(k,m))},tie(){}}};

  /* 1コマ分。札の置き方の配列を返す。L: 札 [{h, o}]  p: 時刻表（回す前は null） */
  function step(D,L,win,p,t,k0){
    const run=!!p,tt=run?t:0,n=L.length,m=n-1,k=k0+tt,one=D.mode==='one',c={t:tt,k,run,end:p?.end??99,fin:p?.fin??99,near:0,hit:0},A1=[];now=k;ln=sg=gn=0;glows.forEach(g=>g.visible=false);flash=0;
    const v=p?.up?tt-c.end:-1,q=v>0?(one?toss:pull)(v):null;c.roll=q?.roll??0;
    const bump=h=>{const u=(tt-h.t)/h.d;return u<=0||u>=1?0:u<.62?(u/.62)**1.7*h.k:h.k*(1-out((u-.62)/.38))};
    if(run&&one){p.tease.forEach(h=>c.near=Math.max(c.near,bump(h)));c.near=Math.max(c.near,cl((tt-c.end+.5)/.5)*(1-cl((tt-c.end)/.3)));c.hit=tt>c.end?Math.exp(-(tt-c.end)*7):0;if(v>2.22)c.hit=Math.exp(-(v-2.22)*7)}
    if(run&&!one)p.J.forEach(j=>{if(tt>=j)c.hit=Math.exp(-(tt-j)*8)});if(v>1&&!one)c.hit=Math.max(c.hit,Math.exp(-(v-1)*8));
    D.move(c);
    const orbit=(i,x)=>D.orbit(i,n,(run?p.spin*out(cl(x/(p.end+.6))):0)+(k0+x)*.12+i/n*TAU,{...c,t:x,k:k0+x},L[i].h),flick=sd=>.72+.28*hash(Math.floor(now*20)+sd);
    const zap=(from,a,loc,pw,sd)=>{const b=loc.clone().multiplyScalar(a.s).applyQuaternion(a.q).add(a.p),w=pw*flick(sd);bolt(from,b,w,sd);light(b,w)};
    const boom=(id,at,p,pw)=>{const u=tt-at;if(u<0||u>.6)return;flare(p,(1.6+u*4)*pw,(1-u/.6)**2*1.4);light(p,1.9*pw*Math.exp(-u*8));once('b'+id,at,()=>spray(p.clone(),Math.round(34*pw),4.2*pw))};
    if(!run)L.forEach((_,i)=>A1[i]=orbit(i,0));
    else if(one){
      const st=D.stick(),hop=p.hops.filter(h=>tt>=h.t).at(-1),near=cl((tt-c.end+.5)/.5),aside=io(cl((tt-c.end+.55)/.6)); // 引き寄せが始まると同時に、ほかの札は押しのけられる
      L.forEach((pl,i)=>{let a=orbit(i,tt);
        if(i===win){a=tt>=c.end?st:lerp(a,st,near**2.4);if(q&&tt<c.fin){a=lerp(st,D.lift(),q.k);a.p.y+=Math.sin(v*9)*.05*q.k;turned(a,0,q.spin,0);if(v>1.7&&v<2.24){const [f,l]=D.feed(a);zap(f,a,l,1,i)}}
          if(hop?.i===i&&tt<c.end)a.p.lerp(st.p,.1*(1-near));if(tt>c.end-.62&&tt<c.end+.05){const [f,l]=D.feed(a);zap(f,a,l,1,i)}A1[i]=a;return}
        const h=p.tease.find(h=>h.i===i&&tt>h.t&&tt<h.t+h.d);
        if(h){const b=bump(h),u=(tt-h.t)/h.d;a=lerp(a,st,b);if(u<.66){const [f,l]=D.feed(a);zap(f,a,l,cl(u*4)*(.55+.45*b),i)}}
        if(hop?.i===i&&tt<p.hops.at(-1).t){a.p.lerp(st.p,.09*cl((tt-hop.t)/.12));const [f,l]=D.feed(a);zap(f,a,l,1,i)}
        if(D.parks&&aside>0){p.park??=(()=>{const l=p.order.map(q=>[q,orbit(q,c.end).p]),r=[];for(const s of D.parks){const v=V(...s);l.sort((x,y)=>x[1].distanceTo(v)-y[1].distanceTo(v));if(l.length)r[l.shift()[0]]=s}return r})();
          const s=p.park[i];a=lerp(a,P(s[0],s[1]+bob(k,pl.h),s[2],-.10,-Math.sign(s[0])*.18,tilt(k,pl.h)),aside)}
        A1[i]=a});
      if(tt>=c.end){const a=A1[win],e=D.hop?a.p.clone().add(V(0,0,.3)):D.feed(a)[0];boom('end',c.end,e,1.3);if(v>2.22)boom('re',c.end+2.22,e,1.3)}
    }else{
      const J=p.J,last=p.end,du=io(cl((tt-p.duel)/.6)),swap=Math.floor((tt-p.duel)/.36)%2,duel=m>0&&tt>p.duel+.25&&tt<last-.5,near=.1+.04*Math.sin(tt*40);
      p.order.forEach((i,r)=>{const j=J[r];
        if(tt>=j){const a=D.slot(r,m);a.p.y+=Math.sin((tt-j)*60)*.035*Math.exp(-(tt-j)*9);A1[i]=a;return}
        let a=orbit(i,Math.min(tt,j-.4));if(r===m-1){const s=D.duel(-1);s.p.y+=bob(k,2);a=lerp(a,s,du);if(duel&&!swap)a=lerp(a,D.slot(r,m),near)}
        const u=cl((tt-j+.4)/.4);if(u>0)a=lerp(a,D.slot(r,m),u**2.2);A1[i]=a;
        if(tt>j-.72||(r===m-1&&duel&&!swap))zap(D.seam(r,m),a,D.term(r),r===m-1&&tt<j-.72?.9:cl((tt-j+.72)/.15),r+3)});
      let a=orbit(win,tt);if(m){const s=D.duel(1);s.p.y+=bob(k,5);a=lerp(a,s,du);if(duel&&swap)a=lerp(a,D.slot(m-1,m),near)}
      if(tt>last)a.p.add(V(.3,.8,.5).multiplyScalar(.4*Math.sin(cl((tt-last)/.35)*Math.PI)*(1-cl((tt-last-.3)/.95))));
      if(q&&tt<c.fin+.5){a=lerp(a,D.grab(m),q.k);a.p.y+=q.lift;a.p.x*=q.near;turned(a,q.spin,0,q.shake)}
      A1[win]=a;if(q&&v>.45&&v<1.7){D.hooks(m).forEach(([f,l],j)=>zap(f,a,l,cl((v-.45)/.15),60+j));if(v>1)boom('pull',c.end+1,a.p,1)}if(duel&&swap&&m)zap(D.seam(m-1,m),a,D.term(m-1),.9,77);
      /* つながった所：火花 → 光りつづける。全部つながると、つなぎ目の間を時々電気が走る */
      const far=D===WAY.chain?cl(Math.abs(Math.cos(c.roll))*4-3):1;
      J.forEach((j,r)=>{if(tt<j)return;const f=D.seam(r,m);boom('j'+r,j,f,r===m-1?1.1:.75);const x=D===WAY.chain&&D.at(r,m)[1]===0&&D.at(r,m)[0]?far:1;flare(f,.62+.1*Math.sin(k*11+r*2),.42*x)});
      D.tie(c,J,last);
      if(m&&tt>last+.1){const on=cl((tt-last-.1)/.4)*(1-.5*cl((tt-c.fin-.5)/.8)),S=D.seams(m);if(D===WAY.ring&&m>2)flare(S[m-1],.62,.42*on);
        S.forEach((f,r)=>{const b=Math.floor(k*9)+r*7.7;if(hash(b)<.62)return;const w=on*.75*hash(b+3);if(D===WAY.ring){if(m>2)bolt(S[(r+m-1)%m],f,w,r+200,.7)}else{const x=V((hash(b+5)<.5?-1:1)*W*.46,0,0);bolt(f.clone().add(x),f.clone().add(x).add(V(0,-1.31,0)),w,r+200,.7)}light(f,w*.5)})}
    }
    if(run){p.ev.forEach(([at,...a],i)=>once('ev'+i,at,()=>se(...a)));if(p.up)(one?tossSound:pullSound)(p.end)}
    links.count=ln;links.visible=ln>0;links.instanceMatrix.needsUpdate=true;lg.setDrawRange(0,sg*6);for(const q of['position','color'])lg.attributes[q].needsUpdate=true;
    fp.add(V(0,.25,.9));lamp.position.copy(fp);lamp.intensity=flash*34;U.arc.value.set(fp.x,fp.y,fp.z,flash);occ(D.occ());
    return{poses:A1,roll:c.roll,q,v,hit:c.hit};
  }
  const off=()=>{links.visible=false;lg.setDrawRange(0,0);glows.forEach(g=>g.visible=false);lamp.intensity=0;U.arc.value.w=0;occ([])};
  return{WAY,step,tabs,off,show(D,on){tower.visible=D===WAY.tower&&on;crane.visible=D===WAY.chain&&on;links.visible&&=on;lines.visible=on}};
}
