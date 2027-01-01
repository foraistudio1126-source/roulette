/* 磁砲のレガシー（三次元）の見た目：銀の輪の付いた赤青の磁石を、鉄の台で両側から支える。紺の札は、種別の色に光る枠で囲む。動きは stage.js（4デザイン共通） */
import {T,TAU,K,V,cl,rr,slab,sheet,canvasTex,paint,fit,flat,stage} from './stage.js';
const W=3.72,H=1.44,D=.26,Y=3.5,THICK=1.2,R=2.15,FONT="'Helvetica Neue',Arial,sans-serif";
const GEO={R:R*K,OX:540,OY:348,W:W*K,H:H*K};
/* 状態ごとの色。[枠, 地の上, 地の下, 文字, 小さい字, 光の強さ] */
const LOOK={wait:['#6a88c2','#2c3346','#0b0f1a','#c3d0ee','#8496c0',.35],atari:['#ffc844','#4a3a12','#171003','#ffee88','#ffcf5c',1],futsuu:['#50a0ff','#173259','#070f20','#d6e5ff','#7fb8ff',1],hazure:['#6f82b4','#262d44','#0b0e19','#a9b7de','#8b9ac4',.45],
  ng:['#ff3344','#5a1622','#1c070c','#fff','#ff98a0',1.2],up:['#ffaa44','#5c360c','#1c1004','#fff','#ffcb85',1.2],clear:['#42e08f','#12482f','#05170f','#eafff3','#8ff0bd',1],limit:['#ff5563','#4c1420','#17060a','#fff','#ff9aa2',1]};
const S2=2.2;
function face(o){ // o: {look,text,head,type,flash,stamp,limit,big}
  const [edge,a,b,fg,sub]=LOOK[o.look];
  return paint(Math.round(W*K*S2),Math.round(H*K*S2),g=>{
    g.scale(S2,S2);const w=W*K,h=H*K,q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,a);q.addColorStop(.2,b);q.addColorStop(1,b);g.fillStyle=q;g.fillRect(0,0,w,h);
    const s=g.createLinearGradient(0,0,w,0);s.addColorStop(0,'rgba(255,255,255,.10)');s.addColorStop(.26,'rgba(255,255,255,0)');s.addColorStop(.74,'rgba(255,255,255,0)');s.addColorStop(1,'rgba(255,255,255,.07)');g.fillStyle=s;g.fillRect(0,0,w,h);
    const l=g.createLinearGradient(14,0,w-14,0);l.addColorStop(0,'rgba(255,255,255,0)');l.addColorStop(.5,'rgba(255,255,255,.5)');l.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=l;g.fillRect(14,13,w-28,1.5);
    g.strokeStyle=edge;g.lineWidth=9;g.strokeRect(0,0,w,h);
    g.textAlign='center';g.textBaseline='middle';let top=0;
    if(o.stamp){top=40;g.font=`900 25px ${FONT}`;g.fillStyle=o.look==='clear'?'#00713a':'#a80018';g.beginPath();g.roundRect(w/2-70,10,140,34,6);g.fill();g.fillStyle='#fff';g.letterSpacing='4px';g.fillText(o.stamp,w/2+2,28);g.letterSpacing='0px';}
    else if(o.head){top=30;g.font=`700 19px ${FONT}`;g.fillStyle=sub;g.letterSpacing='2px';g.fillText(o.head,w/2,30,w-40);g.letterSpacing='0px';}
    const box=h-top-26,{s:z,L}=fit(g,o.text,w-40,box,o.big?80:top?52:56,FONT,800),cy=top?top+9+box/2:h/2;g.font=`800 ${z}px ${FONT}`;g.fillStyle=fg;g.shadowColor=edge;g.shadowBlur=o.look==='wait'||o.look==='hazure'?0:26;
    L.forEach((t,i)=>g.fillText(t,w/2,cy+(i-(L.length-1)/2)*z*1.2+z*.04));g.shadowBlur=0;
  });
}

export default function({calm}){
  const circle=(a,b)=>{const s=new T.Shape();s.absarc(0,0,.5*b,0,TAU);const h=new T.Path();h.absarc(0,0,.5*a,0,TAU,true);s.holes.push(h);return new T.ShapeGeometry(s,64);};
  const ADD={transparent:true,blending:T.AdditiveBlending,depthWrite:false};
  const comet=paint(128,32,g=>{const q=g.createLinearGradient(0,0,128,0);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(.8,'#fff');g.fillStyle=q;g.beginPath();g.moveTo(0,16);g.lineTo(112,3);g.arc(112,16,13,-TAU/4,TAU/4);g.fill();});
  const soft=paint(256,256,g=>{const q=g.createRadialGradient(128,128,0,128,128,128);for(let i=0;i<=16;i++){const t=i/16;q.addColorStop(t,`rgba(255,255,255,${(1-t)**2*(1+2*t)})`);}g.fillStyle=q;g.fillRect(0,0,256,256);});
  const {S,R:G,M,disc,stand,add,faceOf,start}=stage({CX:960,CY:490,W,H,D,Y,GEO,THICK,FACE:.78,calm,after:document.getElementById('c'),BOX:[258,122],
    VIEW:{idle:[-.34,.13,19.4,498],spin:[.24,.1,19.4,498],front:[-.11,.06,19.6,492],telop:[-.1,.05,26.6,322],telop2:[-.1,.05,30.5,292],clash:[-.24,.1,20.2,474]},
    shadow:'#000',shadowK:2.4,tail:'#bcd4ff',tailMat:{...ADD,opacity:.28},rings:[circle(.97,1),circle(.98,1)],ringMat:{blending:T.AdditiveBlending},
    bits:[new T.PlaneGeometry(1,1)],bitMat:new T.MeshBasicMaterial({map:comet,...ADD}),streak:.022,
    bolt:[[.55,'#ff2040',3,{...ADD,opacity:.35}],[.2,'#ff5a6e',4,ADD],[.07,'#fff',5]]});
  G.toneMapping=T.NoToneMapping;

  // ── 明かり ── 金属に映る景色は、光る板を並べて作る
  const env=new T.Scene();env.background=new T.Color('#0b0f1c');
  for(const [x,y,z,w,h,c,p] of [[0,9,3,9,3,'#ffffff',5],[-9,3,4,3,7,'#ff5468',3.2],[9,3,4,3,7,'#4d8dff',3.6],[0,2,10,12,1.6,'#dfe8ff',1.6],[0,-7,2,14,8,'#141a2c',1]]){const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(p),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);env.add(m);}
  const pm=new T.PMREMGenerator(G);S.environment=pm.fromScene(env,.03).texture;pm.dispose();
  S.add(new T.HemisphereLight('#c9d6ff','#141a2c',1.1));const key=new T.DirectionalLight('#fff',2.4);key.position.set(-3,9,9);S.add(key);
  const metal=(c,r=.3,m=.9,o={})=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});

  // ── 磁石と台 ──
  const silver=metal('#c9d0e2',.24,1),iron=metal('#39415a',.42,.85),darkM=metal('#1c2233',.5,.8);
  const N=metal('#e0203c',.34,.15,{emissive:'#7a0616',emissiveIntensity:.7}),Sm=metal('#1d56e0',.34,.15,{emissive:'#06237e',emissiveIntensity:.8});
  const r1=R-.16,half=k=>{const s=new T.Shape();s.absarc(0,0,r1-.05,k>0?0:Math.PI,k>0?Math.PI:TAU);s.closePath();return slab(s,THICK-.12,{curveSegments:64,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:4});};
  disc.add(new T.Mesh(half(1),N),new T.Mesh(half(-1),Sm));
  const prof=[[r1-.02,-.5],[r1-.02,-.6],[r1+.06,-.68],[R,-.64],[R+.03,-.5],[R+.03,.5],[R,.64],[r1+.06,.68],[r1-.02,.6],[r1-.02,.5]].map(p=>new T.Vector2(...p)),rim=new T.Mesh(new T.LatheGeometry(prof,128),silver);rim.rotation.x=TAU/4;disc.add(rim);
  const band=new T.Mesh(slab(rr(r1*2,.11,.05),THICK+.04),silver);disc.add(band);
  const letter=(t,c)=>new T.Mesh(new T.PlaneGeometry(1.5,1.5),flat('#fff',{map:paint(256,256,g=>{g.font=`900 196px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=14;g.shadowOffsetY=5;g.fillStyle=c;g.fillText(t,128,138);}),transparent:true,depthWrite:false}));
  for(const [t,k,c] of [['N',1,'#ffe3e6'],['S',-1,'#dbe9ff']]){const a=letter(t,c),b=a.clone();add(a,0,k*1.0,THICK/2+.06,disc);add(b,0,k*1.0,-THICK/2-.06,disc);b.rotation.x=Math.PI;} // 裏の文字は、縦に裏返ったときに正しく読める向き
  const arms=new T.Group();stand.add(arms);
  for(const q of [-1,1]){
    const leg=add(new T.Mesh(slab(rr(.3,Y+.3,.1),.62),iron),q*(R+.42),(Y+.3)/2,-.28,arms),p=add(new T.Mesh(new T.CylinderGeometry(.36,.36,.42,48),silver),q*(R+.42),Y,-.28,arms);p.rotation.z=TAU/4;
    const pin=add(new T.Mesh(new T.CylinderGeometry(.13,.13,.5,24),silver),q*(R+.16),Y,-.28,arms);pin.rotation.z=TAU/4;
    add(new T.Mesh(new T.BoxGeometry(.7,.16,2.2),darkM),q*(R+.42),.08,-.28,arms);
  }
  add(new T.Mesh(slab(rr(R*2+.6,.34,.08),.5),iron),0,.34,-.5,arms);
  const spotM=(c,w,h,x,y,z,o)=>{const m=add(new T.Mesh(new T.PlaneGeometry(w,h),flat(c,{map:soft,...ADD,opacity:o})),x,y,z);m.renderOrder=-4;return m;};
  const sh=add(new T.Mesh(new T.PlaneGeometry(9.5,4.6),flat('#000',{map:soft,transparent:true,depthWrite:false,opacity:.75})),0,.01,-.3);sh.rotation.x=-TAU/4;sh.renderOrder=-5;
  for(const [c,x] of [['#ff2440',-2.6],['#2a6bff',2.6]]){const m=spotM(c,11,6,x,.02,.6,.4);m.rotation.x=-TAU/4;}
  const hN=add(new T.Mesh(new T.PlaneGeometry(9,7),flat('#ff3246',{map:soft,...ADD})),0,1.3,-.5,disc),hS=add(new T.Mesh(new T.PlaneGeometry(9,7),flat('#1e64ff',{map:soft,...ADD})),0,-1.3,-.5,disc);hN.renderOrder=hS.renderOrder=-4;

  // ── プレート ──
  const shp=rr(W,H,.06),body=slab(shp,D),front=sheet(shp,W,H),frame=slab(rr(W+.07,H+.07,.09),D-.06);
  /* 枠からもれる光。まわりだけがぼんやり光る */
  const aura=paint(512,320,(g,w,h)=>{g.filter='blur(26px)';g.strokeStyle='#fff';g.lineWidth=26;g.strokeRect(74,74,w-148,h-148);}),auraG=new T.PlaneGeometry((W+.1)*512/364,(H+.1)*320/172);
  function make(p){
    const {o}=p,box=p.pd.box,side=metal('#27304a',.4,.8,{transparent:true}),rimM=flat('#fff',{transparent:true}),f=flat('#fff',{transparent:true}),glow=flat('#fff',{map:aura,...ADD});
    o.add(new T.Mesh(body,side));add(new T.Mesh(frame,rimM),0,0,-.02,o);add(new T.Mesh(front,f),0,0,D/2+.006,o);const a=add(new T.Mesh(auraG,glow),0,0,-.02,o);o.children.forEach(m=>{m.renderOrder=1;});a.renderOrder=.5; // 波紋と跡よりあとに描いて、文字に掛からないようにする
    Object.assign(p,{front:f,rimM,glow,side,mats:[side,rimM,f,glow],lit:.3,q:{text:box.querySelector('.p-text'),genre:box.querySelector('.p-genre'),type:box.querySelector('.p-type'),stamp:p.pd.wrap.querySelector('.stamp')}});
  }
  function dress(p){
    const {pd,q}=p,box=pd.box,mark=pd.wrap.classList.contains('mark-clear')?'clear':pd.wrap.classList.contains('mark-limit')?'limit':'',cls=box.className.replace(/\b(snap-anim|notify|sp-(fly|pop))\b/g,''),text=q.text.textContent,key=`${pd.cfgIdx}|${cls}|${mark}|${text}`;
    if(key===p.key)return;p.key=key;
    const is=n=>box.classList.contains(n),look=mark||(is('sp-ng')?'ng':is('sp-up')?'up':is('locked')?pd.lockedType:'wait'),L=LOOK[look]||LOOK.wait;
    p.front.map=faceOf(key,()=>face({look:LOOK[look]?look:'wait',text,stamp:mark?q.stamp.textContent:'',head:is('wait')?'':is('locked')?`${q.type.textContent}　${q.genre.textContent}`:q.genre.textContent,big:is('counting')}));p.front.needsUpdate=true;
    const k=is('sp-dim')?.4:1;p.front.color.setScalar(k);p.rimM.color.set(L[0]).multiplyScalar(k);p.glow.color.set(L[0]);p.lit=L[5]*(is('sp-dim')?.2:1);
  }
  return start({make,dress,judge:pd=>pd.wrap.classList.contains('goal'),
    tick({s,t,still,tw}){hN.material.opacity=hS.material.opacity=.26+s.glow*.3+(still?0:.04*Math.sin(t*1.8));},
    pose(p,{t,has,since,flash,focus}){
      const born=has('locked')?Math.exp(-since('locked')*9):0,w=focus||flash;p.glow.opacity=Math.min(1,p.lit*(calm()?.8:.8+.12*Math.sin(t*2.4+p.h))+born);p.rimM.color.lerp(WHITE,w?1:0);if(!w&&p.was)p.key='';p.was=w;
    }});
}
const WHITE=new T.Color('#fff');
