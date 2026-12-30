/* 磁砲のポップ（三次元）：台に立てた大きな磁石に、浮いたプレートが手前から飛んできて吸い付く。
   抽選・進み方・音・判定は roulette-design.html のまま。ここは、見えなくしてあるプレート（.plate-wrap）の位置とクラスを毎フレーム読み、
   同じことを三次元で見せるだけ。座標は「磁石の面」を 1単位＝K px とした平面で、磁石から離れるほど手前に浮かせる（at） */
import * as T from '../kit/three.module.min.js';
const TAU=Math.PI*2,K=100,CX=960,CY=512,W=3.72,H=1.48,D=.34,Y=3.5; // W/H/D: プレートの大きさ / Y: 磁石の中心の高さ
/* roulette-design.html の G に重ねる値（px）。R: 磁石の半径、OX/OY: 待機の楕円 */
const GEO={R:215,OX:540,OY:348,W:W*K,H:H*K};
const THICK=1.3,FACE=.84; // 磁石の厚さ / 付いたプレートの奥行きの位置
const SLAM=300;           // 磁力反転で、磁石が裏返って戻ってくるまで（ms）
const DARK='#3b0906',CREAM='#fff8f7',BROWN='#914b43';
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,u)=>a+(b-a)*u,io=u=>u*u*(3-2*u),out=u=>1-(1-u)**3;
const flat=(color,o={})=>new T.MeshBasicMaterial({color,...o});
const V=(x,y,z)=>new T.Vector3(x,y,z);
/* design.js の形を three の形にする。中心が原点、大きいほうの辺が 1 */
function shape(name){const [w,h,d]=TVDesign.SHAPES[name],k=1/Math.max(w,h),s=new T.Shape();
  for(const m of d.matchAll(/([MCLZ])([^MCLZ]*)/g)){const v=(m[2].match(/-?[\d.]+/g)||[]).map((n,i)=>i%2?-(n-h/2)*k:(n-w/2)*k);
    if(m[1]==='M')s.moveTo(v[0],v[1]);else if(m[1]==='L')for(let i=0;i<v.length;i+=2)s.lineTo(v[i],v[i+1]);else if(m[1]==='C')for(let i=0;i<v.length;i+=6)s.bezierCurveTo(...v.slice(i,i+6));}
  return s;}
const rr=(w,h,r)=>{const s=new T.Shape(),x=w/2,y=h/2;s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.absarc(x-r,-y+r,r,-TAU/4,0);s.lineTo(x,y-r);s.absarc(x-r,y-r,r,0,TAU/4);s.lineTo(-x+r,y);s.absarc(-x+r,y-r,r,TAU/4,TAU/2);s.lineTo(-x,-y+r);s.absarc(-x+r,-y+r,r,TAU/2,TAU*3/4);return s;};
const slab=(s,d)=>new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false,curveSegments:20}).translate(0,0,-d/2);
const sheet=(s,w,h)=>{const g=new T.ShapeGeometry(s,20),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5);return g;};
const canvasTex=c=>{const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;};

/* 磁石の面の px → 三次元の位置。u: 0＝付いた所、1＝待機の所。下のプレートほど大きく手前に出し、ボタンに掛からない高さに上げる */
function at(x,y,v=V(0,0,0)){
  const dx=x-CX,dy=y-CY,u=Math.max(0,(Math.hypot(dx/GEO.OX,dy/GEO.OY)-.78)/.22),r=Math.hypot(dx,dy)||1,near=.9*Math.abs(dx)/r+(dy>0?1.7:.3)*Math.abs(dy)/r;
  v.set(dx/K,Math.max(1.05,Y-dy/K*(1-(dy>0?.31:.2)*Math.min(1,u))),FACE+near*Math.min(u,1.25));v.u=u;return v;
}

// ── プレートの表 ──
const seg=self.Intl?.Segmenter?new Intl.Segmenter('ja',{granularity:'word'}):null,PATH={};
/* 1行で大きく。小さくなりすぎるときは、言葉の切れ目で2行にする */
function fit(g,text,w,h,max,font){
  const size=(l,m)=>{g.font=`700 100px ${font}`;return Math.min(m,w/Math.max(...l.map(s=>g.measureText(s).width))*100,h/l.length/1.2);};
  let L=[text],s=size(L,max);
  if(s<max*.72){const c=seg?[...seg.segment(text)].map(x=>x.index):[...text].map((_,i)=>i);
    for(const i of c.slice(1)){if(/^[ぁぃぅぇぉっゃゅょァィゥェォッャュョー、。！？!?」』）)]/.test(text.slice(i))||/[「『（(]$/.test(text.slice(0,i)))continue;const l=[text.slice(0,i),text.slice(i)],z=size(l,max*.8);if(z>s*1.12){s=z;L=l;}}}
  return {s,L};
}
const S2=2.2;
function face(o){ // o: {bg,fg,badge,bfg,num,icon,head,mark,text,big}
  const c=document.createElement('canvas');c.width=Math.round(W*K*S2);c.height=Math.round(H*K*S2);const g=c.getContext('2d');g.scale(S2,S2);
  const w=W*K,h=H*K;g.fillStyle=o.bg;g.fillRect(0,0,w,h);
  const [bw,bh,d]=TVDesign.SHAPES[o.badge],k=80/Math.max(bw,bh);g.save();g.translate(56,h/2);g.scale(k,k);g.translate(-bw/2,-bh/2);g.fillStyle=CREAM;g.fill(PATH[o.badge]=PATH[o.badge]||new Path2D(d));g.restore();
  g.textBaseline='middle';g.lineCap=g.lineJoin='round';
  if(o.icon){g.save();g.translate(56,h/2);g.scale(1.9,1.9);g.strokeStyle=o.bfg;g.lineWidth=3;g.beginPath();if(o.icon==='check'){g.moveTo(-7,.5);g.lineTo(-2.500,5);g.lineTo(7,-4.500);}else{g.moveTo(-6,-6);g.lineTo(6,6);g.moveTo(6,-6);g.lineTo(-6,6);}g.stroke();g.restore();}
  else{g.fillStyle=o.bfg;g.textAlign='center';g.font=`900 34px ${o.font}`;g.fillText(o.num,56,h/2+2);}
  const x=110,tw=w-x-24;let top=0;g.textAlign='left';g.fillStyle=g.strokeStyle=o.fg;
  if(o.head){top=38;let hx=x;const y=34;
    if(o.mark){g.lineWidth=2.6;g.beginPath();const cx=x+9;if(o.mark==='hazure'){g.moveTo(cx-6,y-6);g.lineTo(cx+6,y+6);g.moveTo(cx+6,y-6);g.lineTo(cx-6,y+6);}else g.arc(cx,y,o.mark==='atari'?8.6:7.6,0,TAU);g.stroke();if(o.mark==='atari'){g.beginPath();g.arc(cx,y,3.6,0,TAU);g.fill();}hx+=26;}
    g.font=`600 19px ${o.font}`;const m=g.measureText(o.head).width,q=w-hx-24;if(m>q)g.font=`600 ${19*q/m}px ${o.font}`;g.fillText(o.head,hx,y+1);}
  const box=h-top-26,{s,L}=fit(g,o.text,tw,box,o.big?72:top?50:56,o.font),cy=top?top+10+box/2:h/2;g.font=`700 ${s}px ${o.font}`;
  L.forEach((t,i)=>g.fillText(t,x,cy+(i-(L.length-1)/2)*s*1.2+s*.04));
  return canvasTex(c);
}

export default function({font,calm}){
  const cv=document.createElement('canvas');cv.id='gl3';
  const R=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});document.getElementById('c').after(cv);
  let q=1.5;const size=()=>{R.setPixelRatio(cl(innerWidth*devicePixelRatio/1920,.6,q));R.setSize(1920,1080,false);};size();addEventListener('resize',size);
  const S=new T.Scene(),cam=new T.PerspectiveCamera(30,16/9,.1,120),C=V(0,Y,0);
  const add=(m,x=0,y=0,z=0,to=S)=>{m.position.set(x,y,z);to.add(m);return m;};

  // ── 磁石と台 ──
  const M=add(new T.Group(),0,Y,0),disc=new T.Group();M.add(disc);
  const cookie=shape('cookie'),pts=cookie.getPoints(20).map(p=>p.multiplyScalar(GEO.R*2/K));
  for(const [k,c,s] of [[1,BROWN,'#66322b'],[-1,'#485e92','#324368']])disc.add(new T.Mesh(slab(new T.Shape(pts.map(p=>new T.Vector2(p.x,p.y*k>0?p.y:0))),THICK),[flat(c),flat(s)]));
  const letters=[];
  const letter=t=>{const c=document.createElement('canvas');c.width=c.height=256;const x=canvasTex(c);letters.push(()=>{const g=c.getContext('2d');g.clearRect(0,0,256,256);g.font=`900 200px ${font}`;g.fillStyle=CREAM;g.textAlign='center';g.textBaseline='middle';g.fillText(t,128,140);x.needsUpdate=true;});letters.at(-1)();
    return new T.Mesh(new T.PlaneGeometry(1.5,1.5),flat('#fff',{map:x,transparent:true,depthWrite:false}));};
  for(const [t,k] of [['N',1],['S',-1]]){const a=letter(t),b=a.clone();add(a,0,k*1,THICK/2+.01,disc);add(b,0,k*1,-THICK/2-.01,disc);b.rotation.x=Math.PI;} // 裏の文字は、縦に裏返ったときに正しく読める向き
  const post=[flat('#fff0ec'),flat('#e9c4bd')],stand=new T.Group();S.add(stand);
  add(new T.Mesh(new T.CylinderGeometry(.3,.44,Y-.6,32),post[1]),0,(Y-.6)/2+.2,-1.15,stand);
  const hub=add(new T.Mesh(new T.CylinderGeometry(.62,.62,.8,32),post[1]),0,Y,-.95,stand);hub.rotation.x=TAU/4;
  const base=add(new T.Mesh(slab(cookie,.36),[flat('#fda499'),flat('#cf7a6e')]),0,.18,-1);base.rotation.x=-TAU/4;base.scale.set(3.6,3.6,1);
  const disk=new T.CircleGeometry(1,40),blob=(o=.16)=>{const m=add(new T.Mesh(disk,flat('#8f4a42',{transparent:true,opacity:o,depthWrite:false})),0,.02);m.rotation.x=-TAU/4;return m;};
  const under=blob(.18);under.position.z=-.8;under.scale.set(2.8,1.8,1);
  /* 磁石から出る輪 */
  const TOR=new T.TorusGeometry(1,.017,10,96),field=[0,1,2].map(()=>add(new T.Mesh(TOR,flat(CREAM,{transparent:true,depthWrite:false})),0,Y));

  // ── プレート ──
  const forms={},form=r=>forms[r=Math.round(r*50)/50]=forms[r]||(()=>{const s=rr(W,H,r);return {b:slab(s,D),f:sheet(s,W,H),h1:slab(rr(W+.16,H+.16,r+.08),D-.08),h2:slab(rr(W+.32,H+.32,r+.16),D-.14)};})();
  const cache=new Map(); // 表の絵。同じ文字は使い回す
  const faceOf=(key,o)=>{let t=cache.get(key);if(t)cache.delete(key);else t=face(o);cache.set(key,t);
    if(cache.size>70)for(const [k,v] of cache){if(P.some(p=>p.key===k))continue;v.dispose();cache.delete(k);break;}return t;};
  const tint=(c,k)=>{const x=new T.Color(c);return x.multiplyScalar(k);};
  const TRI=()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));return g;};
  let P=[];
  function build(list){
    P.forEach(p=>{S.remove(p.o,p.sh,p.tail);p.mats.forEach(m=>m.dispose());p.tail.geometry.dispose();p.tail.material.dispose();p.sh.material.dispose();});
    P=list.map((pd,i)=>{
      const o=new T.Group(),top=flat('#fff'),side=flat('#fff'),front=flat('#fff'),c1=flat(CREAM),c2=flat(BROWN),F=form(.42);
      const b=new T.Mesh(F.b,[top,side]),f=add(new T.Mesh(F.f,front),0,0,D/2+.006,o),h1=add(new T.Mesh(F.h1,c1),0,0,-.02,o),h2=add(new T.Mesh(F.h2,c2),0,0,-.04,o);o.add(b);S.add(o);
      /* 飛んだ跡。どの部品よりも先に描くので、いつも後ろに見える */
      const tail=new T.Mesh(TRI(),flat(CREAM,{side:T.DoubleSide,depthWrite:false,depthTest:false}));tail.renderOrder=-5;tail.frustumCulled=false;tail.visible=false;S.add(tail);
      return {pd,o,b,f,h1,h2,front,mats:[top,side,front,c1,c2],sh:blob(),tail,key:'',cls:new Set(),t:{},log:[],h:i*1.7,pos:V(0,0,0),q:{text:pd.box.querySelector('.p-text'),head:pd.box.querySelector('.p-head'),num:pd.box.querySelector('.p-badge span').textContent}};
    });
  }
  /* プレートの色・文字・形を、見えなくしてある元のプレートからそろえる */
  function dress(p,now){
    const {pd,q}=p,box=pd.box,on=box.getAttribute('aria-pressed')==='true',text=q.text.textContent,key=`${pd.cfgIdx}|${q.num}|${box.className}|${on?box.dataset.kind:''}|${text}`;
    if(key===p.key)return;
    const is=n=>box.classList.contains(n),had=p.cls;p.cls=new Set(box.classList);for(const n of p.cls)if(!had.has(n))p.t[n]=now;
    p.key=key;const s=getComputedStyle(box),head=q.head,genre=head.querySelector('.p-genre').textContent,type=is('locked')&&!on?pd.lockedType:null;
    const badge=box.querySelector('.p-badge .shape path').getAttribute('d'),name=NAMES.get(badge)||'circle';
    p.front.map=faceOf(key,{font,bg:s.backgroundColor,fg:s.color,badge:name,bfg:on?(box.dataset.kind==='limit'?'#ba1a1a':'#1d5a2a'):is('ng')||is('last')?'#231918':s.color,num:q.num,icon:on?(box.dataset.kind==='limit'?'close':'check'):'',
      mark:type,head:is('wait')?'':on?head.querySelector('.p-mark').textContent:type?`${head.querySelector('.p-type').textContent}　${genre}`:genre,text,big:is('counting')});p.front.needsUpdate=true;
    p.mats[0].color.set(s.backgroundColor);p.mats[1].color.copy(tint(s.backgroundColor,.66));
    const F=form(Math.min(H/2-.01,parseFloat(s.borderTopLeftRadius)/160*H));p.b.geometry=F.b;p.f.geometry=F.f;p.h1.geometry=F.h1;p.h2.geometry=F.h2;
    const dim=is('dim');p.mats.forEach(m=>{if(m.transparent!==dim){m.transparent=dim;m.needsUpdate=true;}m.opacity=dim?.3:1;});
  }
  const NAMES=new Map(Object.entries(TVDesign.SHAPES).map(([k,v])=>[v[2],k]));

  // ── 波紋と紙吹雪（roulette-design.html の shockwaves・pShocks・sparks を、そのまま三次元に置く） ──
  const hole=k=>{const s=new T.Shape(cookie.getPoints(14));s.holes.push(new T.Path(cookie.getPoints(14).map(p=>p.multiplyScalar(k)).reverse()));return new T.ShapeGeometry(s);};
  const RING=[hole(.95),hole(.97)],rings=[];
  const css=c=>`rgb(${c})`;
  function ring(i,x,y,z,r,col,a,thin){
    const m=rings[i]=rings[i]||add(new T.Mesh(RING[0],flat('#fff',{transparent:true,depthWrite:false})));m.visible=true;m.geometry=RING[thin?1:0];m.position.set(x,y,z);m.scale.setScalar(r*2/K);m.material.color.setStyle(css(col));m.material.opacity=Math.min(1,a);
  }
  const N=700,bits=['sunny','clover','pentagon','circle'].map(n=>{const m=new T.InstancedMesh(new T.ShapeGeometry(shape(n),6),flat('#fff',{side:T.DoubleSide}),N);m.setColorAt(0,new T.Color());m.frustumCulled=false;m.count=0;S.add(m);return m;}),cols={},J=new T.Object3D();
  /* 反発の稲妻：クリームの太い帯に、赤い帯を重ねる */
  const BN=11,bolt=[[.3,CREAM,3],[.14,'#ba1a1a',4]].map(([w,c,o])=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(BN*6),3));g.setIndex([...Array(BN-1)].flatMap((_,i)=>[i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2]));
    const m=new T.Mesh(g,flat(c,{side:T.DoubleSide,transparent:true,depthTest:false}));m.renderOrder=o;m.frustumCulled=false;m.visible=false;m.w=w;S.add(m);return m;});
  function zap(a,b){
    const d=b.clone().sub(a),n=d.clone().cross(cam.position.clone().sub(a)).normalize(),z=[...Array(BN)].map((_,i)=>i&&i<BN-1?(i%2?1:-1)*(calm()?.22:.16+Math.random()*.2):0);
    bolt.forEach(m=>{const p=m.geometry.attributes.position;m.visible=true;for(let i=0;i<BN;i++){const c=a.clone().addScaledVector(d,i/(BN-1)).addScaledVector(n,z[i]);p.setXYZ(i*2,...c.clone().addScaledVector(n,m.w/2));p.setXYZ(i*2+1,...c.addScaledVector(n,-m.w/2));}p.needsUpdate=true;});
  }

  // ── カメラ ──
  /* az/el: 向き（rad）、d: 磁石までの距離、y: 磁石の中心を置く画面の高さ（px） */
  const VIEW={idle:[-.34,.13,19.4,512],spin:[.24,.1,19.4,512],front:[-.11,.06,19.6,512],telop:[-.1,.05,26.6,308],clash:[-.24,.1,20.2,486]};
  let eye=[...VIEW.idle],shake=0,last=0,hit=0,was=null,slow=0;
  function aim(list,dt,t){
    const root=document.documentElement.dataset,stuck=list.some(p=>p.state==='locked'),to=root.telop!==undefined?VIEW.telop:stuck?VIEW.front:root.twist!==undefined?VIEW.clash:root.state==='spinning'?VIEW.spin:VIEW.idle;
    const k=calm()?1:1-Math.exp(-dt*(to===VIEW.spin?.9:to===VIEW.idle?3:5));eye=eye.map((v,i)=>mix(v,to[i],k));
    const [az,el,d,y]=eye,sway=calm()?0:Math.sin(t*.5)*.012,j=()=>(Math.random()-.5)*shake;shake*=Math.exp(-dt*11);if(calm())shake=0;
    cam.position.set(Math.sin(az+sway)*Math.cos(el)*d+j(),Y+Math.sin(el)*d+j(),Math.cos(az+sway)*Math.cos(el)*d);cam.lookAt(C);cam.setViewOffset(1920,1080,0,540-y,1920,1080);cam.updateMatrixWorld();
  }
  const spot=(v,o={})=>{const p=v.clone().project(cam);o.x=(p.x+1)*960;o.y=(1-p.y)*540;return o;};
  const refont=()=>{cache.forEach(t=>t.dispose());cache.clear();P.forEach(p=>{p.key='';});letters.forEach(f=>f());};
  document.fonts?.addEventListener('loadingdone',refont);
  const A=V(0,0,0),B=V(0,0,0);

  return {G:GEO,SLAM,build,
    /* 磁力反転で飛ばす先。傾いても、画面の端・となり・テロップに掛からない所 */
    fly:pd=>{const c=Math.cos(pd.angle);return Math.abs(c)<.01?[CX,CY+(pd.oy<CY?-300:300)]:[CX+Math.sign(c)*495,pd.oy<CY-1?Math.max(pd.oy,CY-190):Math.min(pd.oy,CY+190)];},
    /* s: {plates,ang,glow,tween,turn,shockwaves,pShocks,sparks,bolt,covered} covered: 全体表示で隠れている間は描かない */
    frame(s){
      const now=performance.now(),dt=Math.min(.05,(now-last)/1000||.016),t=now/1000,still=calm();
      if(!s.covered&&last){slow=now-last>30?slow+1:Math.max(0,slow-1);if(slow>50&&q>.75){q-=.25;slow=0;size();}} // 描く速さが足りない機械では、細かさを下げる
      last=now;if(s.covered){eye=[...VIEW.front];return;}
      aim(s.plates,dt,t);
      /* 磁石：回る。磁力反転では、いったん奥へ下がって縦に裏返り、手前へ戻った勢いで1枚を弾く */
      const tw=!still&&s.tween,e=tw?(now-tw.t0)/Math.min(tw.dur,SLAM+10):0;
      disc.rotation.z=-(tw?tw.from:s.ang);M.rotation.x=tw?-Math.PI*io(cl((e-.18)/.78)):0;
      let z=tw?-2.6*Math.sin(Math.PI*cl(e)):0;if(tw&&e>=1&&was!==tw&&s.state!=='idle'){was=tw;shake=.22;hit=now;}
      const bump=still?0:Math.exp(-(now-hit)/110)*Math.sin((now-hit)/34)*.24,g=1+s.glow*.03;M.position.z=z-bump;stand.position.z=z;hub.visible=!tw;M.scale.setScalar(g);
      const calmField=s.plates.some(p=>p.state==='locked')?0:1;
      field.forEach((m,k)=>{const u=((still?0:t*.32)+k/3)%1;m.visible=calmField>0;m.scale.setScalar(2.45+u*2.1);m.position.z=.1+u*1.7;m.material.opacity=.85*(1-u)*cl(u*7);});

      P.forEach((p,i)=>{
        const {pd,o}=p,c=p.cls;dress(p,now);const st=getComputedStyle(pd.wrap),x=parseFloat(st.left),y=parseFloat(st.top),v=at(x,y,p.pos),u=v.u,has=n=>c.has(n),since=n=>has(n)?(now-p.t[n])/1000:1e9,dx=(x-CX)/K,dy=(y-CY)/K,r=Math.hypot(dx,dy)||1,lean=Math.min(1,u);
        let rx=-dy/r*.2*lean,ry=-dx/r*.4*lean,rz=0,k=1,vis=true;
        if(has('ng'))v.z=Math.max(v.z,2.1*(1-lean)+v.z*lean);                                  // 反発は、磁石の手前でぶつかる
        if(has('fly')){const f=cl(u/.4),a=since('fly');v.z+=1.5*f;k=1+.06*f;if(!still){rx+=(1-out(cl(a/.42)))*TAU*f;if(a>.42){v.x+=Math.sin(t*61+i)*.035*f;v.y+=Math.cos(t*53)*.035*f;rz=Math.sin(t*19)*.03*f;}}
          if(has('pop')){const b=since('pop');k*=1+.16*Math.exp(-b*7);if(!still)ry+=(1-out(cl(b/.4)))*TAU;}}
        else if(has('new')&&!still)k=1+.14*Math.exp(-since('new')*7),ry+=(1-out(cl(since('new')/.4)))*TAU;
        else if(pd.state!=='locked'&&has('locked')&&!still){const a=since('locked');if(a<.4){rx+=(1-out(a/.4))*TAU;v.z+=Math.sin(a/.4*Math.PI)*.5;}} // 決まった1枚は、1回転して見せる
        if(!still){
          const idle=pd.state==='locked'?0:lean;v.y+=Math.sin(t*1.7+p.h)*.045*idle;rz+=Math.sin(t*1.3+p.h)*.012*idle;
          if(s.turn?.dur&&pd.state!=='locked'){const w=cl((now-s.turn.t0)/s.turn.dur);v.x+=Math.sin(t*67+p.h)*.03*w*w*lean;v.y+=Math.cos(t*59+p.h)*.03*w*w*lean;} // 吸い寄せられる前の震え
          if(has('snap-anim')){const a=since('snap-anim');if(p.done!==p.t['snap-anim']){p.done=p.t['snap-anim'];hit=now;shake=.2;}const w=Math.exp(-a*7);rz+=Math.sin(a*27+i)*.055*w;k*=1+Math.cos(a*21)*.09*w;}
        }
        if(has('counting')&&has('notify')&&!still)k*=1+.05*Math.sin(cl(since('notify')/1.5)*Math.PI*6)**2;
        if(has('fall')){ // 離脱：床に落ちて、倒れて消える
          const a=since('fall');p.from=p.from||p.pos.clone();const f=p.from,w=cl(a/.46)**2,b=a>.46?Math.exp(-(a-.46)*6)*Math.abs(Math.sin((a-.46)*13))*.4:0;
          v.set(f.x+Math.sign(f.x)*.2*w,mix(f.y,.2,w)+b,mix(f.z,.3,w));rx=-TAU/4*w+b*.4;ry=0;rz=.2*w;k=a>1.1?Math.max(.001,1-(a-1.1)/.22):1;vis=k>.01;
        }else if(!pd.dropped)p.from=null;else vis=false;
        o.position.copy(v);o.rotation.set(rx,ry,rz,'YXZ');o.scale.setScalar(k);o.visible=vis;
        const focus=pd.box.matches(':focus-visible'),halo=has('fly')||has('new')||focus||(has('counting')&&has('notify')&&Math.sin(cl(since('notify')/1.5)*Math.PI*6)**2>.4);p.h1.visible=halo||has('ng');p.h2.visible=halo;
        const lift=v.y;p.sh.visible=vis;p.sh.position.set(v.x,.02+i*.001,v.z-.1);p.sh.scale.set(W*.44*(1-lift*.03),.5*(1-lift*.03),1);p.sh.material.opacity=(has('dim')?.08:.2)*(1-cl(lift/9));
        /* 跡：0.09秒前の位置から引く */
        p.log.push([now,v.clone()]);while(p.log.length>2&&p.log[1][0]<now-90)p.log.shift();
        const go=B.copy(p.log[0][1]).sub(v),len=go.length();p.tail.visible=vis&&!still&&!has('fall')&&s.state!=='idle'&&len>.75&&len<9;
        if(p.tail.visible){const n=A.copy(cam.position).sub(v).cross(go).normalize(),h=.62,e=go.multiplyScalar(1.9).add(v),a=p.tail.geometry.attributes.position;a.setXYZ(0,v.x+n.x*h,v.y+n.y*h,v.z+n.z*h);a.setXYZ(1,v.x-n.x*h,v.y-n.y*h,v.z-n.z*h);a.setXYZ(2,e.x,e.y,e.z);a.needsUpdate=true;}
        /* お題を押せるように、見えない元のプレートを、見えている場所に重ねる */
        const judge=pd.box.dataset.judge!=null;if(judge){const c=spot(v),w=spot(A.set(v.x+W/2,v.y,v.z)).x-spot(B.set(v.x-W/2,v.y,v.z)).x;pd.box.style.transform=`translate(${(c.x-x).toFixed(1)}px,${(c.y-y).toFixed(1)}px) scale(${(w/500).toFixed(3)},${(w*H/W/160).toFixed(3)})`;}
        else if(pd.box.style.transform)pd.box.style.transform='';
      });

      let n=0;
      for(const w of s.shockwaves)if(n<60)ring(n++,0,Y,Math.min(.6,w.r/600)+M.position.z,w.r,w.col,w.a);
      for(const w of s.pShocks)if(n<60){const p=P.find(p=>Math.hypot(p.pd.ix-w.x,p.pd.iy-w.y)<30&&p.pd.state==='locked')||P.find(p=>Math.hypot(p.pd.ox-w.x,p.pd.oy-w.y)<30),v=p?p.pos:at(w.x,w.y,A);ring(n++,v.x,v.y,p?v.z-.24:2.4,w.r+60,w.col,w.a,true);}
      for(;n<rings.length;n++)rings[n].visible=false;
      const m=[0,0,0,0];
      for(const b of s.sparks){const i=Math.floor(b.size*10)%4;if(m[i]>=N)continue;if(b.z===undefined){b.z=.6-Math.random()*1.6;b.vz=-Math.random()*.05;}b.z+=b.vz; // 文字に掛からないよう、プレートの後ろを飛ばす
        
        J.position.set((b.x-CX)/K,Y-(b.y-CY)/K,b.z);J.rotation.set(b.x*.012,b.y*.014,b.x*.01);J.scale.setScalar(Math.max(.001,b.size*b.life*.055));J.updateMatrix();bits[i].setMatrixAt(m[i],J.matrix);bits[i].setColorAt(m[i]++,cols[b.col]=cols[b.col]||new T.Color(css(b.col)));}
      bits.forEach((b,i)=>{b.count=m[i];if(m[i]){b.instanceMatrix.needsUpdate=true;b.instanceColor.needsUpdate=true;}});
      const ng=s.bolt&&P.filter(p=>p.cls.has('ng'));bolt.forEach(b=>{b.visible=false;});if(ng?.length===2)zap(ng[0].pos,ng[1].pos);
      R.render(S,cam);
    },
    /* 確認用：プレートの、画面の上での四隅 */
    rects:()=>P.filter(p=>p.o.visible).map(p=>{const l=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>spot(V(a*W/2,b*H/2,D/2).applyEuler(p.o.rotation).multiplyScalar(p.o.scale.x).add(p.o.position)));return [Math.min(...l.map(p=>p.x)),Math.min(...l.map(p=>p.y)),Math.max(...l.map(p=>p.x)),Math.max(...l.map(p=>p.y))].map(Math.round);})};
}
