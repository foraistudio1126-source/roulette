/* 磁浮のレガシー。白い札が磁石の上に浮いていて、5つの決まり方のどれかで1枚に決まる。最後は、決まった札が画面いっぱいに広がる。
   決まる1枚は札を並べた時点で決まっている（float.html）。ここは見せ方だけで、すべて「時刻 t の関数」なので、どの瞬間にも飛べる。
   決まり方ごとに違うのは WAY の中（磁石の形、札の並び先、カメラ、時刻表）。進み方は one＝一つだけくっつく / rest＝一つだけ残る / fall＝落ちる の3通り */
import {T,RoundedBoxGeometry,TAU,RED,BLUE,INK,FONT,$,any,calm,cl,mix,out,io,rnd,put,tex,std,flat,mesh,world,glow,se,once,full,fanfare,telop,pull,pullSound,FLIP,spinSec} from '../kit/kit.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),hash=x=>{const s=Math.sin(x*127.1+11.7)*43758.5453;return s-Math.floor(s)};
const W=2.3,H=1.12; // 札の大きさ
const NAMES=[['一つだけくっつく',{tower:'塔',arc:'放電'}],['一つだけ残る',{ring:'輪',chain:'鎖',drop:'落ちる'}]],KEYS=NAMES.flatMap(g=>Object.keys(g[1])),SAVE=window.TVGame.key('tvmagnet-way');

export default function(){
const S=world(.6),cam=new T.PerspectiveCamera(33,16/9,.1,80);S.background=new T.Color('#0a0b12');S.add(glow());
{const l=S.children.find(o=>o.isDirectionalLight);l.position.set(-3.5,13,6);Object.assign(l.shadow.camera,{left:-12,right:12,top:11,bottom:-10,far:34})}
const lamp=new T.PointLight(0x7cc8ff,0,14,1.4);S.add(lamp);

/* ── 電気：カメラを向く細い帯で描く。奥行きがあるので、札の後ろに隠れる ── */
const LINE=(()=>{const N=2600,pos=new Float32Array(N*12),uv=new Float32Array(N*8),col=new Float32Array(N*12),ix=new Uint32Array(N*6);
  for(let i=0;i<N;i++){uv.set([0,0,0,1,1,0,1,1],i*8);ix.set([0,1,2,2,1,3].map(k=>k+i*4),i*6)}
  const g=new T.BufferGeometry();for(const [k,a,n] of [['position',pos,3],['uv',uv,2],['color',col,3]])g.setAttribute(k,new T.BufferAttribute(a,n));g.setIndex(new T.BufferAttribute(ix,1));
  const m=new T.Mesh(g,flat('#fff',{vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,map:tex(4,64,c=>{const q=c.createLinearGradient(0,0,0,64);[[0,0],[.25,.08],[.42,.5],[.5,1],[.58,.5],[.75,.08],[1,0]].forEach(([p,a])=>q.addColorStop(p,`rgb(${a*255},${a*255},${a*255})`));c.fillStyle=q;c.fillRect(0,0,4,64)})}));
  m.frustumCulled=false;m.renderOrder=5;S.add(m);let n=0;const d=V(),v=V(),s=V();
  return{begin(){n=0},end(){g.setDrawRange(0,n*6);for(const k of['position','color'])g.attributes[k].needsUpdate=true},
    seg(a,b,w0,w1,c,k0=1,k1=k0){if(n>=N)return;d.subVectors(b,a);v.subVectors(cam.position,a);s.crossVectors(d,v).normalize();const o=n*12;
      for(let i=0;i<4;i++){const p=i<2?a:b,w=(i<2?w0:w1)*(i%2?1:-1)/2,k=i<2?k0:k1;pos[o+i*3]=p.x+s.x*w;pos[o+i*3+1]=p.y+s.y*w;pos[o+i*3+2]=p.z+s.z*w;col[o+i*3]=c[0]*k;col[o+i*3+1]=c[1]*k;col[o+i*3+2]=c[2]*k}n++}}})();
const HALO=[.16,.5,1],CORE=[.85,.95,1],WARM=[1,.72,.36],right=V(),up=V();let now=0,gn=0; // now は、揺れと稲妻の形に使う時計
const flareTex=tex(128,128,g=>{const q=g.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,'#fff');q.addColorStop(.18,'#a9dcff');q.addColorStop(.5,'#123f78');q.addColorStop(1,'#000');g.fillStyle=q;g.fillRect(0,0,128,128)});
const flares=[...Array(32)].map(()=>{const s=new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,map:flareTex}));s.visible=false;s.renderOrder=6;S.add(s);return s});
const flare=(p,size,k)=>{if(gn>=flares.length||k<=.01)return;const s=flares[gn++];s.visible=true;s.position.copy(p).lerp(cam.position,.03);s.scale.setScalar(size);s.material.opacity=k};
/* 稲妻1本。形は 1/20 秒ごとに変わる */
function bolt(a,b,k,sd){
  if(k<=.02)return;const n=11,w=.34,L=a.distanceTo(b),fr=Math.floor(now*20)*7.3+sd*31.7,am=.2*Math.min(1.6,L*.42);let q=a.clone(),mid=null;
  for(let i=1;i<=n;i++){const u=i/n,e=Math.sin(u*Math.PI)**.6,p=a.clone().lerp(b,u);if(i<n)p.addScaledVector(right,(hash(fr+i*3.1)-.5)*2*am*e).addScaledVector(up,(hash(fr+i*5.7+9)-.5)*2*am*e);
    LINE.seg(q,p,w,w,HALO,k*.95);LINE.seg(q,p,w*.26,w*.26,CORE,k);if(i===6)mid=p;q=p}
  if(L>1){let r=mid;for(let i=1;i<4;i++){const p=mid.clone().lerp(b,i*.2).addScaledVector(right,(hash(fr+i*2.3+40)-.5)*am*1.7*i).addScaledVector(up,(hash(fr+i*4.9+60)-.5)*am*1.7*i);LINE.seg(r,p,w*.6,w*.4,HALO,k*.6);LINE.seg(r,p,w*.14,w*.08,CORE,k*.6);r=p}}
  flare(a,.55,k*.7);flare(b,.7,k*.8);
}
/* くっついた瞬間の火花 */
function burst(p,u,sd,power=1){if(u<0||u>.55)return;flare(p,(1.4+u*5)*power,(1-u/.55)**2*1.1);
  for(let i=0;i<16*power;i++){const a=hash(sd+i*1.7)*TAU,v=(2+4.5*hash(sd+i*2.9))*power,at=t=>p.clone().addScaledVector(right,Math.cos(a)*v*t).addScaledVector(up,Math.sin(a)*v*t-5.5*t*t),k=1-u/.55;LINE.seg(at(Math.max(0,u-.05)),at(u),.03,.12,WARM,k*.2,k*1.5)}}

/* ── 札。ax は電極（N と S）の付く向き。x＝左右 / y＝上下 / z＝表と裏 / なし ── */
const boxes={},faceGeo=new T.PlaneGeometry(W-.1,H-.1),poleX=new RoundedBoxGeometry(.17,.5,.22,3,.03),poleY=new RoundedBoxGeometry(.8,.17,.22,3,.03);
function plate(x,{ax,d}){
  const o=new T.Group(),mats=[],add=(geo,m,x=0,y=0,z=0,sh=true)=>{const k=new T.Mesh(geo,m);k.position.set(x,y,z);k.castShadow=sh;o.add(k);if(!mats.includes(m))mats.push(m);return k};
  add(boxes[d]??=new RoundedBoxGeometry(W,H,d,4,.07),std('#ffffff',.4));
  const face=y=>tex(704,326,g=>{g.fillStyle='#fff';g.fillRect(0,0,704,326);const s=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
    if(ax==='y'){s(RED,0,0,704,30);s(BLUE,0,296,704,30);g.translate(352,163)}else{s(RED,0,284,704,42);if(ax)s(BLUE,352,284,352,42);g.translate(352,144)}put(g,y.text,640,ax==='y'?236:250,150,INK)}),m=flat('#ffffff',{map:face(x)});let cur=x;
  add(faceGeo,m,0,0,d/2+.004,false);add(faceGeo,m,0,0,-d/2-.004,false).rotation.y=Math.PI;
  if(ax==='x'){add(poleX,std(RED,.32),-W/2-.065);add(poleX,std(BLUE,.32),W/2+.065)}
  if(ax==='y'){add(poleY,std(RED,.32),0,H/2+.055);add(poleY,std(BLUE,.32),0,-H/2-.055)}
  const own=mats.map(m=>m.color.clone());S.add(o);
  return{x,o,h:rnd(0,9),show(y){if(y!==cur){cur=y;m.map.dispose();m.map=face(y)}},dim:k=>mats.forEach((m,i)=>m.color.copy(own[i]).multiplyScalar(k)),free(){m.map.dispose();mats.forEach(m=>m.dispose());S.remove(o)}};
}
/* 札の置き方：場所・向き・大きさ */
const P=(x,y,z,rx=0,ry=0,rz=0,s=1)=>({p:V(x,y,z),q:new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),s});
const lerp=(a,b,u)=>({p:a.p.clone().lerp(b.p,u),q:a.q.clone().slerp(b.q,u),s:mix(a.s,b.s,u)});

/* ── 磁石の部品 ── */
const letter=(ch,bg,size,rim)=>tex(512,512,g=>{g.fillStyle=bg;g.fillRect(0,0,512,512);g.font=`900 ${size}px ${FONT}`;g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(ch,256,262);if(rim){g.strokeStyle='#fff';g.lineWidth=7;g.beginPath();g.arc(256,256,240,0,TAU);g.stroke()}});
const put3=(G,...a)=>{const o=mesh(...a);G.add(o);return o};
/* 赤と青の円い磁石。裏には S と書いてある */
function puck(G){const b=new T.Group();G.add(b);const c=(r,h,y,m)=>put3(b,new T.CylinderGeometry(r,r,h,96),m,[0,y,0]);c(2.3,.4,.2,std(BLUE,.4));c(2.3,.4,.6,std(RED,.4));c(2.36,.06,.4,std('#ffffff',.3));
  for(const [ch,col,y,s] of [['N',RED,.806,-1],['S',BLUE,-.006,1]])put3(b,new T.CircleGeometry(2.3,96),std('#ffffff',.45,0,{map:letter(ch,col,250,true)}),[0,y,0],[s*Math.PI/2,0,0]).castShadow=false;
  b.roll=r=>{b.rotation.x=r;b.position.set(0,.4-.4*Math.cos(r)+Math.abs(Math.sin(r))*1.9,-.4*Math.sin(r))};return b}
/* 磁石から立ちのぼる輪 */
function rings(G,n=5){const l=[...Array(n)].map(()=>{const m=new T.Mesh(new T.TorusGeometry(2.1,.022,8,120),flat('#ff7d80',{transparent:true}));m.rotation.x=Math.PI/2;G.add(m);return m});
  return(c,y0,k=1)=>l.forEach((r,i)=>{const u=(c*.42+i/n)%1;r.position.y=y0+u*2;r.scale.setScalar(1+u*.75);r.material.opacity=.75*(1-u)*cl(u*8)*k})}
const block=(G,ch,color,w,h,d,lx)=>{const g=new T.Group();G.add(g);put3(g,new RoundedBoxGeometry(w,h,d,4,.12),std(color,.4));for(const s of[1,-1])put3(g,new T.PlaneGeometry(.86,.86),std('#ffffff',.5,0,{map:letter(ch,color,330)}),[lx,0,s*(d/2+.004)],[0,s>0?0:Math.PI,0]).castShadow=false;return g};

/* ── 5つの決まり方 ──
   cam/to: カメラの [位置, 見る点]（回す前 / 決まるとき）   orbit: 浮いているとき   move: 磁石の動き
   one:  stick＝くっつく場所  feed＝電気の出る所と札の端  parks＝決まったあと、ほかの札が退く場所
   rest: slot＝k 番目がつながる場所（全部で m 枚）  seam＝そのつなぎ目  term＝つなぎ目に触れる札の端  duel＝最後の2枚の競り合い  hero＝残った1枚を見せる場所  wires・seams＝つながったあと電気の流れる道と、光るつなぎ目
   磁力反転（外れが、あたりに変わる）：lift＝one で、弾かれた札が浮く場所  grab＝rest・fall で、残った札が引き寄せられる場所（hooks は、そのときの電気の [出る所, 札の端]）。c.roll は磁石の回転
   札は1〜8枚なので、m は 0〜7 */
const recede=c=>io(cl(c.t/1.5)); // 「残る」では、浮いている札を奥へ下げて、つながった札の前を横切らせない
const bob=(c,h)=>Math.sin(c*1.7+h)*.13,tilt=(c,h)=>Math.sin(c*1.3+h*2)*.035,stagger=(i,n,v)=>n>5?(i%2?-v:v):0;
const WAY={
tower:{mode:'one',ax:'z',d:.42,cam:[[0,6.4,13.4],[0,2.5,0]],to:[[0,5.4,12.8],[0,3.15,0]],
  build(G){this.b=puck(G);this.c=put3(G,new T.CylinderGeometry(1.7,1.7,1,96),std('#dfe3ee',.35,.25));this.r=rings(G)},
  lift:()=>P(0,3.9,3.1,-.25,0,0,1.2),
  move(c){this.u=io(cl((c.t-c.fin-.2)/.9));const h=c.near*.5+this.u*1.55;this.b.roll(c.roll);this.b.position.y+=h;this.top=h+.81;this.c.visible=h>.01;this.c.scale.y=Math.max(.01,h);this.c.position.y=h/2;this.r(c.k,this.top+.05,1-cl((c.t-c.end)/.2))},
  orbit:(i,n,a,c,h)=>P(Math.cos(a)*5.1,2.9-Math.sin(a)*.4+stagger(i,n,.42)+bob(c.k,h),Math.sin(a)*4,-.22,0,tilt(c.k,h)),
  parks:[[-5.9,4.7,-2.6],[5.9,4.7,-2.6],[-5.5,2.8,-.6],[5.5,2.8,-.6],[-4.5,1,1.4],[4.5,1,1.4],[-3.5,5.6,-4.4]],
  stick(){const s=mix(1,1.95,this.u);return P(0,this.top+H/2*s*.985,0,-.12,0,0,s)},feed(){return[V(0,this.top,.2),V(0,-H/2,0)]}},

arc:{mode:'one',hop:true,ax:'x',d:.16,cam:[[0,4.4,14.4],[0,3.55,0]],to:[[0,4.3,13.4],[0,3.6,0]],
  build(G){const b=this.b=new T.Group();G.add(b);b.position.set(0,3.7,-.3);put3(b,new T.CylinderGeometry(1.9,1.9,.6,96),std('#e9ecf5',.3),[0,0,0],[Math.PI/2,0,0]);
    put3(b,new T.CircleGeometry(1.8,96),std('#ffffff',.42,0,{map:tex(512,512,g=>{g.fillStyle=RED;g.fillRect(0,0,512,256);g.fillStyle=BLUE;g.fillRect(0,256,512,256);g.fillStyle='#fff';g.fillRect(0,252,512,8);g.font=`900 118px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText('N',256,84);g.fillText('S',256,436)})}),[0,0,.305]).castShadow=false},
  lift:()=>P(0,4.1,4.4),
  move(c){this.u=io(cl((c.t-c.fin-.2)/.8));this.b.rotation.z=c.roll;this.b.scale.setScalar(1+c.hit*.04)},
  orbit:(i,n,a,c,h)=>P(Math.cos(a)*5.45,3.75+Math.sin(a)*2.8+bob(c.k,h)*.6,0,0,0,tilt(c.k,h)),
  stick(){return P(0,3.7,.14,0,0,0,mix(1,1.75,this.u))},
  feed(o){const x=-o.p.x,y=3.7-o.p.y,l=Math.hypot(x,y)||1,k=Math.min(1.3/Math.max(.001,Math.abs(x)),.56/Math.max(.001,Math.abs(y)));return[V(-x/l*1.86,3.7-y/l*1.86,.05),V(x*k,y*k,.05)]}},

ring:{mode:'rest',ax:'x',d:.16,cam:[[0,8.3,12.2],[0,1.85,0]],to:[[0,7.6,13.6],[0,3.3,0]],
  build(G){this.b=puck(G);this.r=rings(G)},grab:()=>P(0,3.05,.2,-.55,0,0,1.25),hooks(m){return[0,1,2].map(j=>[this.joint(j*2,m,1.9),V((j-1)*.8,-H/2,0)])},
  move(c){this.b.roll(c.swap?Math.PI:0);this.r(c.k,.85,1-.6*cl(c.t-c.end));this.sp=c.k*.16+.5*cl((c.t-c.end)/2)},
  orbit(i,n,a,c,h){const f=recede(c);return P(Math.cos(a)*mix(5.1,5.5,f),2.9-Math.sin(a)*.4*(1-f)+stagger(i,n,.42)+f*1.5+bob(c.k,h),Math.sin(a)*mix(4.3,1.5,f)-f*3.4,-.3,0,tilt(c.k,h))},
  /* 3枚より少ないと輪にならないので、三角形の一部に並べる */
  R:m=>1.3/Math.tan(Math.PI/Math.max(3,m)),th(k,m){return Math.PI/2+k*TAU/Math.max(3,m)-this.sp},
  slot(k,m){const a=this.th(k,m),r=this.R(m);return P(Math.cos(a)*r,1.75,Math.sin(a)*r,0,Math.PI/2-a,0)},
  joint(k,m,y,o=0){const h=Math.PI/Math.max(3,m),a=this.th(k,m)-h,r=(this.R(m)+o)/Math.cos(h);return V(Math.cos(a)*r,y,Math.sin(a)*r)},
  seam(k,m){return k?this.joint(k,m,1.75):V(0,.85,0)},term:k=>k?V(1.3,0,0):V(0,-H/2,0),
  duel:s=>P(s*4.2,3.6,1.6,-.25),hero:c=>P(0,4.95+Math.sin(c.k*1.7)*.07,1.2,-.32,0,0,1.8),
  wires(m){return[[...Array(m+1)].map((_,k)=>this.joint(k,m,1.34,.06))]},
  seams(m){return[...Array(m)].map((_,k)=>this.joint(k+1,m,1.75))}},

chain:{mode:'rest',ax:'y',d:.16,cam:[[0,4.9,14.6],[0,3.45,0]],to:[[0,4.5,14.6],[0,3.5,0]],
  build(G){const b=this.b=new T.Group();G.add(b);block(b,'N',RED,5.4,.95,1.3,-1.7).position.x=-2.7;block(b,'S',BLUE,5.4,.95,1.3,1.7).position.x=2.7;put3(b,new T.BoxGeometry(.08,.99,1.34),std('#ffffff',.3));
    for(const x of[-3.6,3.6])put3(b,new T.CylinderGeometry(.07,.07,6,16),std('#c9ccd8',.3,.6),[x,3.4,0])},
  low(m){return this.lo-(m===1||m>2?1.39:0)},grab(m){return P(0,this.low(m)-.69,.02)},hooks(m){return[[V(0,this.low(m),.05),V(0,.69,0)]]}, // low: 真ん中の列の下の端
  move(c){this.b.rotation.y=c.swap?Math.PI:0;this.b.position.y=6.75-c.hit*.1;this.lo=this.b.position.y-.475;this.k=c.k},
  orbit:(i,n,a,c,h)=>P(Math.cos(a)*5.1,2.75-recede(c)*.75+stagger(i,n,.4)-Math.sin(a)*.6*(1-recede(c)*.6)+bob(c.k,h),Math.sin(a)*3.4,-.12,0,tilt(c.k,h)),
  at:(k,m)=>m<2?[0,0]:[[-1,0],[1,0],[0,0],[-1,1],[1,1],[-1,2],[1,2]][k],sw(x,r){return Math.sin(this.k*1.25+x*.8)*.035*(r+1)}, // [列, 段] と揺れ
  slot(k,m){const [x,r]=this.at(k,m);return P(x*4.05+this.sw(x,r)*(r+1),this.lo-.69-r*1.39,0,0,0,this.sw(x,r))},
  seam(k,m){const [x,r]=this.at(k,m);return V(x*4.05+this.sw(x,r)*r,this.lo-r*1.39,.05)},term:()=>V(0,.69,0),
  duel:s=>P(s*1.75,1.35,2.2,-.08),hero:c=>P(0,2.5+Math.sin(c.k*1.7)*.07,2.2,-.05,0,0,1.75),
  wires(m){const L=[-1,0,1].map(x=>[x,1+Math.max(-1,...[...Array(m)].map((_,k)=>this.at(k,m)).filter(a=>a[0]===x).map(a=>a[1]))]).filter(a=>a[1]>0);return L.map(([x,n])=>[...Array(n+1)].map((_,r)=>V(x*4.05+this.sw(x,r)*r-1.02,this.lo-r*1.39,.13)))},
  seams(m){return[...Array(m)].map((_,k)=>this.seam(k,m))}},

drop:{mode:'fall',ax:'',d:.16,cam:[[0,8.3,12],[0,1.75,0]],to:[[0,8.3,12],[0,1.75,0]],
  build(G){this.b=puck(G);this.r=rings(G)},grab:()=>P(0,.95,.2,-Math.PI/2),move(c){this.b.roll(c.roll);this.r(c.k,.85)},
  orbit:(i,n,a,c,h)=>P(Math.cos(a)*5.1,2.9+stagger(i,n,.42)+bob(c.k,h)+(c.run?.35*Math.sin(cl(c.t)*Math.PI):0),Math.sin(a)*4.3,-.3,0,tilt(c.k,h)),
  hero:c=>P(0,3.35+Math.sin(c.k*1.7)*.07,3.2,-.42,0,0,2.05)}
};

/* ── 時刻表：SPIN のときに、いつ・どれが・どう動くかを全部決める ── */
let key='',D=null,G=null,plates=[],win=0,plan=null,start=0;
function table({order,falls,end,up}){
  const n=plates.length,m=n-1,sec=spinSec(),p={order,falls,end,up,ev:[]},ev=(t,f,v,r,len)=>p.ev.push([t,f,v,r,len]); // sec: 設定「回転の長さ」。0 なら標準
  if(D.mode==='one'){
    p.hops=[];p.tease=[];
    if(!m)p.end=sec||1.6;
    else if(D.hop){ // 電気が札から札へ飛び移り、だんだん遅くなって止まる。長く回すときは、飛び移る回数を増やす
      let t=.9;const L=sec?Math.max(6,Math.round((sec-1.15)/.263)):Math.max(11,n*2+1);for(let j=0;j<L;j++){p.hops.push({i:((win-(L-1-j))%n+n)%n,t});t+=.1+.62*(j/(L-1))**2.8}
      const f=sec?sec/(t+.25):1;p.end=(t+.25)*f;p.hops.forEach((h,j)=>{h.t*=f;ev(h.t,'reveal',.35,1.5-.5*j/L)})}
    else{ // 何回か（標準は4回）、くっつきそうになって離れる
      p.end=sec||6.1;const N=Math.max(1,Math.round((p.end-3.25)/.95)+1),from=N>1?1.1:p.end-2.15,gap=N>1?(p.end-3.25)/(N-1):0;
      for(let j=0;j<N;j++){const last=j===N-1,h={i:order[j%m],t:from+gap*j,d:last?1.35:1,k:N>1?mix(.55,.9,j/(N-1)):.9};p.tease.push(h);ev(h.t+h.d*.3,'sparks',.35,1,.7);ev(h.t+h.d*.62,last?'last':'reveal',.6)}}
    ev(p.end-.5,'sparks',.5,1,.7);ev(p.end,'snap',1,.8);p.wait=1.35;
  }else if(D.mode==='rest'){ // 1枚ずつつながる。最初は速く、最後の1枚はたっぷり待たせる
    let t=0;p.J=(m<2?[3.6].slice(1-m):[...[1.7,.72,.66,.6,.62,.72].slice(0,m-1),2.35]).map(x=>t+=x);const f=sec&&m?sec/t:1;p.J=p.J.map(x=>x*f);p.end=m?t*f:sec||1.2;p.wait=1.5;
    p.duel=m>1?p.J[m-2]+.05:m?p.end/3:1e9;p.J.forEach((x,k)=>{ev(x-.5,'sparks',.35,1,.7);ev(x,'snap',k===m-1?1:.7,.9+k*.03)});if(m)ev(p.duel+.45,'last',.6);
  }else{p.wait=1.6;order.forEach((i,k)=>ev(falls[i]-.02,k===m-1?'last':'reveal',.6))}
  /* fin: 前に出し始める時刻（磁力反転があると、その分あと）  show: 全体表示を広げ始める時刻 */
  p.fin=p.end+(up?FLIP:0);p.show=p.fin+p.wait;p.T=p.show+.7;
  /* 決まる瞬間に、いちばん手前が札と札のすき間になるように、回す量を合わせる（どれが決まるかとは無関係） */
  const rev=Math.max(1,p.end/6.5),g=TAU/n,z=(D.hop?.6:2.3)*rev,want=Math.PI/2+g/2-(start+p.end)*.12;p.spin=D.mode==='fall'?9.7*rev:z+(((want-z)%g)+g)%g;
  return p;
}
/* 「一つだけくっつく」の磁力反転。v: くっついてからの秒数。磁石が裏返って札を弾き、札が回りながら当たりに変わり、もう一度くっつく
   （「一つだけ残る」は、ほかのデザインと同じ kit の pull。残った札が一度引き寄せられ、当たりになって弾かれる） */
const toss=v=>({k:v<.45?0:v<.95?out((v-.45)/.5):v<1.95?1:1-cl((v-1.95)/.27)**2.4,roll:Math.PI*(io(cl((v-.5)/.4))+io(cl((v-1.4)/.4))),spin:TAU*out(cl((v-.95)/.9)),up:v>1.28});
function tossSound(end){once('m1',end+.3,()=>{telop('磁力反転');se('reveal',.8,.6)});once('m2',end+.45,()=>{se('last',.9);se('sparks',.7,1,.7)});once('m3',end+1.35,()=>telop('あたりに昇格','win'));once('m4',end+2.22,()=>se('snap',1,.8))}

/* ── 1コマを描く。t は SPIN からの秒数（回す前は -1）、k0 は SPIN したときの時計 ── */
const place=(i,a,dim=1)=>{const o=plates[i].o;o.position.copy(a.p);o.quaternion.copy(a.q);o.scale.setScalar(a.s);o.updateMatrixWorld();plates[i].dim(dim)};
/* 札の、画面の中での位置（画面の幅と高さを1とした x,y,w,h） */
const spot=i=>{const q=[-1,1].flatMap(x=>[-1,1].map(y=>plates[i].o.localToWorld(V(x*W/2,y*H/2,0)).project(cam))),X=q.map(v=>v.x/2+.5),Y=q.map(v=>.5-v.y/2),x=Math.min(...X),y=Math.min(...Y);return{x,y,w:Math.max(...X)-x,h:Math.max(...Y)-y}};
function draw(t,k0){
  const p=plan,run=t>=0&&!!p,tt=run?t:0,n=plates.length,m=n-1,k=k0+tt,c={t:tt,k,run,end:p?.end??99,fin:p?.fin??99,near:0,hit:0},one=D.mode==='one';now=k;
  const v=p?.up?tt-c.end:-1,q=v>0?(one?toss:pull)(v):null;c.roll=q?.roll??0;c.swap=c.roll>Math.PI/2&&c.roll<Math.PI*1.5;if(p)plates[win].show(q?.up?p.up:plates[win].x);
  const bump=h=>{const u=(tt-h.t)/h.d;return u<=0||u>=1?0:u<.62?(u/.62)**1.7*h.k:h.k*(1-out((u-.62)/.38))};
  if(run&&D.mode==='one'){p.tease.forEach(h=>c.near=Math.max(c.near,bump(h)));c.near=Math.max(c.near,cl((tt-c.end+.5)/.5)*(1-cl((tt-c.end)/.3)));c.hit=tt>c.end?Math.exp(-(tt-c.end)*7):0;if(v>2.22)c.hit=Math.exp(-(v-2.22)*7)}
  if(run&&D.mode==='rest')p.J.forEach(j=>{if(tt>=j)c.hit=Math.exp(-(tt-j)*8)});if(v>1)c.hit=Math.max(c.hit,Math.exp(-(v-1)*8));
  /* カメラ */
  const cu=!run?0:D.mode==='one'?io(cl((tt-c.fin-.1)/1.1)):io(cl(tt/1.7)),cp=V(...D.cam[0]).lerp(V(...D.to[0]),cu),la=V(...D.cam[1]).lerp(V(...D.to[1]),cu);
  if(!calm.matches&&c.hit>.02){const q=c.hit*(tt>=c.end?.1:.035);cp.x+=Math.sin(tt*71)*q;cp.y+=Math.cos(tt*83)*q}
  cam.position.copy(cp);cam.lookAt(la);cam.updateMatrixWorld();right.setFromMatrixColumn(cam.matrixWorld,0);up.setFromMatrixColumn(cam.matrixWorld,1);
  LINE.begin();flares.forEach(s=>s.visible=false);gn=0;let flash=0;const fp=V();D.move(c);
  const orbit=(i,x)=>D.orbit(i,n,(run?p.spin*out(cl(x/(p.end+.6))):0)+(k0+x)*.12+i/n*TAU,{...c,t:x,k:k0+x},plates[i].h);
  const zap=(from,i,loc,pw,sd)=>{const b=plates[i].o.localToWorld(loc.clone());bolt(from,b,pw*(.72+.28*hash(Math.floor(now*20)+sd)),sd);if(pw>flash){flash=pw;fp.copy(b)}};
  /* 決まった1枚を手前に出す。1回転しながら大きくなる */
  const grab=(a,m)=>{if(q&&tt<c.fin){a=lerp(a,D.grab(m),Math.max(0,q.k));a.p.y-=Math.min(0,q.k)*1.2;a.p.x*=1-(1-Math.cos(q.spin))*.04;a.q.multiply(new T.Quaternion().setFromEuler(new T.Euler(q.spin,0,q.shake)))}return a}; // 磁力反転で、残った札が引き寄せられて、弾かれる。弾かれた勢いは上に逃がし、回る間は少し内側に寄せる（画面の端から出ないように）
  const hero=(a,from)=>{const u=io(cl((tt-c.fin-from)/.95));if(u>0){a=lerp(a,D.hero(c),u);a.q.multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),u*TAU))}return a};
  if(!run)plates.forEach((_,i)=>place(i,orbit(i,0)));
  else if(D.mode==='one'){
    const st=D.stick(),hop=p.hops.filter(h=>tt>=h.t).at(-1),near=cl((tt-c.end+.5)/.5),after=cl((tt-c.end)/.9),aside=io(cl((tt-c.end+.55)/.6)); // 引き寄せが始まると同時に、ほかの札は押しのけられる
    plates.forEach((pl,i)=>{let a=orbit(i,tt);
      if(i===win){a=tt>=c.end?st:lerp(a,st,near**2.4);if(q&&tt<c.fin){a=lerp(st,D.lift(),q.k);a.p.y+=Math.sin(v*9)*.06*q.k;a.q.multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),q.spin));if(v>1.7&&v<2.24){place(i,a);const [f,l]=D.feed(a);zap(f,i,l,1,i)}}if(hop?.i===i&&tt<c.end)a.p.lerp(st.p,.1*(1-near));place(i,a);if(tt>c.end-.62&&tt<c.end+.05){const [f,l]=D.feed(a);zap(f,i,l,1,i)}return}
      const h=p.tease.find(h=>h.i===i&&tt>h.t&&tt<h.t+h.d);
      if(h){const b=bump(h),u=(tt-h.t)/h.d;a=lerp(a,st,b);if(u<.66){place(i,a);const [f,l]=D.feed(a);zap(f,i,l,cl(u*4)*(.55+.45*b),i)}}
      if(hop?.i===i&&tt<p.hops.at(-1).t){a.p.lerp(st.p,.09*cl((tt-hop.t)/.12));place(i,a);const [f,l]=D.feed(a);zap(f,i,l,1,i)}
      if(D.parks&&aside>0){p.park??=(()=>{const l=p.order.map(q=>[q,orbit(q,c.end).p]),r=[];for(const s of D.parks){const v=V(...s);l.sort((x,y)=>x[1].distanceTo(v)-y[1].distanceTo(v));if(l.length)r[l.shift()[0]]=s}return r})();
        const s=p.park[i];a=lerp(a,P(s[0],s[1]+bob(k,pl.h)*.6,s[2],-.15,0,tilt(k,pl.h)),aside)}
      place(i,a,mix(1,.42,after))});
    if(tt>=c.end){const w=plates[win].o,u=tt-c.end;burst(D.hop?V(0,3.7,.4):w.localToWorld(D.feed({p:w.position})[1]),u,3,1.5);flash=Math.max(flash,Math.exp(-u*5)*2);fp.copy(w.position).add(V(0,0,1.5));
      if(v>2.22){const e=v-2.22;burst(D.hop?V(0,3.7,.4):w.localToWorld(D.feed({p:w.position})[1]),e,9,1.5);flash=Math.max(flash,Math.exp(-e*5)*2)}}
  }else if(D.mode==='rest'){
    const J=p.J,last=p.end,du=io(cl((tt-p.duel)/.6)),swap=Math.floor((tt-p.duel)/.36)%2,duel=m>0&&tt>p.duel+.25&&tt<last-.5,over=cl((tt-last)/.5),near=.1+.04*Math.sin(tt*40);
    p.order.forEach((i,q)=>{const j=J[q];
      if(tt>=j){const a=D.slot(q,m);a.p.y+=Math.sin((tt-j)*60)*.05*Math.exp(-(tt-j)*9);place(i,a,mix(1,.62,over));return}
      let a=orbit(i,Math.min(tt,j-.4));if(q===m-1){const s=D.duel(-1);s.p.y+=bob(k,2);a=lerp(a,s,du);if(duel&&!swap)a=lerp(a,D.slot(q,m),near)}
      const u=cl((tt-j+.4)/.4);if(u>0)a=lerp(a,D.slot(q,m),u**2.2);place(i,a);
      if(tt>j-.72||(q===m-1&&duel&&!swap))zap(D.seam(q,m),i,D.term(q),q===m-1&&tt<j-.72?.9:cl((tt-j+.72)/.15),q+3)});
    let a=orbit(win,tt);if(m){const s=D.duel(1);s.p.y+=bob(k,5);a=lerp(a,s,du);if(duel&&swap)a=lerp(a,D.slot(m-1,m),near)}
    if(tt>last)a.p.add(V(.3,.8,.5).multiplyScalar(.5*Math.sin(cl((tt-last)/.35)*Math.PI)*(1-cl((tt-last-.3)/.95))));
    place(win,hero(grab(a,m),.3));
    if(q&&v>.45&&v<1.7){D.hooks(m).forEach(([f,l],j)=>zap(f,win,l,cl((v-.45)/.15),60+j));burst(plates[win].o.position.clone(),v-1,31,1.2)}if(duel&&swap)zap(D.seam(m-1,m),win,D.term(m-1),.9,77);
    /* つながった所：火花 → 光りつづける。全部つながると電気が流れる */
    J.forEach((j,q)=>{if(tt<j)return;const f=D.seam(q,m),u=tt-j,e=2*Math.exp(-u*6);burst(f,u,q*40,q===m-1?1.5:.8);flare(f,.62+.12*Math.sin(k*11+q*2),.62);if(u<.5&&e>flash){flash=e;fp.copy(f)}});
    if(m&&tt>last+.1){const on=cl((tt-last-.1)/.4);D.seams(m).forEach((f,q)=>flare(f,.6+.2*Math.sin(k*13+q*1.7),.5*on));
      D.wires(m).forEach((L,wi)=>{let len=0;const d=L.map((x,i)=>i?len+=x.distanceTo(L[i-1]):0),at=x=>{let i=1;while(i<L.length-1&&d[i]<x)i++;return L[i-1].clone().lerp(L[i],cl((x-d[i-1])/(d[i]-d[i-1])))};
        for(let i=1;i<L.length;i++)LINE.seg(L[i-1],L[i],.17,.17,HALO,on*.65);
        for(let q=0;q<Math.max(1,Math.round(len/3.2));q++){const h=(k*5.2+q*3.2+wi*1.1)%len;for(let s=0;s<6;s++){const x=h-s*.13;if(x>.13)LINE.seg(at(x-.13),at(x),.3*(1-s/6),.3*(1-s/6),CORE,on*(1-s/6))}}})}
  }else{ // 力が抜けた札から床に落ちる
    const left=1+p.order.filter(i=>tt<p.falls[i]).length,duel=left===2?tt-(m>1?p.falls[p.order[m-2]]:3):0;
    plates.forEach((pl,i)=>{const w=i===win,f=w?1e9:p.falls[i],a=orbit(i,Math.min(tt,f)),e=new T.Euler(-.3,0,tilt(k0+Math.min(tt,f),pl.h));let dim=1;
      const pre=cl((Math.min(tt,f)-f+.45)/.45);if(pre>0){a.p.y-=pre*.35;e.z+=Math.sin(tt*46)*.05*pre} // 落ちる直前に、震えながら沈む
      if(duel>0&&tt<=f){const q=cl(duel/.3);a.p.y+=Math.sin(duel*5.2+(w?0:Math.PI))*.38*q;e.z+=Math.sin(duel*9+(w?0:2))*.07*q}
      if(tt>f){const u=tt-f,g=15,y=a.p.y,tf=Math.sqrt(2*(y-.12)/g),s=i%2?1:-1;a.p.x*=1+cl(u/.8)*.08;
        if(u<tf){a.p.y=y-g*u*u/2;e.x=-.3-u/tf*.9;e.z+=s*u*.7}
        else{const v=u-tf,b=.55;a.p.y=.12+p.order.indexOf(i)*.03+(v<b?Math.sin(v/b*Math.PI)*.42*(1-v/b*.4):0);e.x=mix(-1.2,-Math.PI/2,cl(v/b));e.z=s*mix(tf*.7,.3,cl(v/b));dim=mix(1,.34,cl((v-.1)/.5));once('hit'+i,f+tf,()=>se('snap',.55,rnd(.85,1.1)))}}
      a.q.setFromEuler(e);place(i,w?hero(grab(a,m),.45):a,dim)});
    if(q)burst(V(0,.95,.8),v-1,31,1.2);
  }
  lamp.intensity=flash*26;lamp.position.copy(fp).add(V(0,.3,1.2));LINE.end();
  if(run){p.ev.forEach(([t,...a],i)=>once('ev'+i,t,()=>se(...a)));if(p.up)(one?tossSound:pullSound)(p.end);once('show',p.show,()=>fanfare([p.up||plates[win].x]))}
  const u=run?(tt-p.show)/.6:0;full(p?.up||plates[win]?.x,u,u>0&&u<1?spot(win):null);
}

/* ── 決まり方を選ぶ欄 ── */
$('stage').classList.add('ways');
$('pick').insertAdjacentHTML('afterend',`<label id="pick-way" class="b c low pick"><span>決まり方</span><select id="way" aria-label="決まり方"><option value="any">おまかせ</option>${NAMES.map(([l,o])=>`<optgroup label="${l}">${Object.entries(o).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</optgroup>`).join('')}</select></label>`);
const sel=$('way'),ask=new URLSearchParams(location.search).get('way');let saved='';try{saved=localStorage.getItem(SAVE)}catch{} // ?way=ring のように、URL でも選べる
sel.value=[ask,saved].find(v=>KEYS.includes(v))??'any';
const me={S,cam,redo(){}, // redo: 並べ直す（float.html が入れる）。回したあとに選んだときは、次の「もう一度」から変わる
  card:()=>({box:'left:2.5cqw;top:var(--top);width:95cqw;height:calc(56.25cqw - var(--top) - var(--low))'}), // 全体表示のカードを押せるようにする
  build(items,w){
    const next=sel.value==='any'?any(KEYS.filter(k=>k!==key)):sel.value; // おまかせは、同じ決まり方が続かない
    if(next!==key){key=next;D=WAY[key];G?.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()});if(G)S.remove(G);G=new T.Group();S.add(G);D.build(G)}
    plates.forEach(p=>p.free());plates=items.map(x=>plate(x,D));win=w;plan=null;
  },
  plan(p){plan=table(p);return plan.T},
  step({t,clock,state}){sel.disabled=state==='run';if(state==='idle'){start=clock;draw(-1,clock)}else draw(calm.matches?Math.min(t,plan.T):t,start)},
  look:()=>({key,plan,win,spots:plates.map((_,i)=>spot(i))})}; // look: 確認用
sel.onchange=()=>{try{localStorage.setItem(SAVE,sel.value)}catch{}me.redo()};
return me;
}
