/* 磁砲のポップ（三次元）の見た目：クリーム色の台に立てた、クッキー形の大きな磁石。動きは stage.js（4デザイン共通） */
import {T,TAU,K,V,cl,flat,rr,slab,sheet,canvasTex,fit,stage} from './stage.js';
const W=3.72,H=1.48,D=.34,Y=3.5,THICK=1.3; // W/H/D: プレートの大きさ / Y: 磁石の中心の高さ / THICK: 磁石の厚さ
const GEO={R:215,OX:540,OY:348,W:W*K,H:H*K};
const DARK='#3b0906',CREAM='#fff8f7',BROWN='#914b43';
/* design.js の形を three の形にする。中心が原点、大きいほうの辺が 1 */
function shape(name){const [w,h,d]=TVDesign.SHAPES[name],k=1/Math.max(w,h),s=new T.Shape();
  for(const m of d.matchAll(/([MCLZ])([^MCLZ]*)/g)){const v=(m[2].match(/-?[\d.]+/g)||[]).map((n,i)=>i%2?-(n-h/2)*k:(n-w/2)*k);
    if(m[1]==='M')s.moveTo(v[0],v[1]);else if(m[1]==='L')for(let i=0;i<v.length;i+=2)s.lineTo(v[i],v[i+1]);else if(m[1]==='C')for(let i=0;i<v.length;i+=6)s.bezierCurveTo(...v.slice(i,i+6));}
  return s;}
const PATH={};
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
  const cookie=shape('cookie'),hole=k=>{const s=new T.Shape(cookie.getPoints(14));s.holes.push(new T.Path(cookie.getPoints(14).map(p=>p.multiplyScalar(k)).reverse()));return new T.ShapeGeometry(s);};
  const {S,M,disc,stand,add,blob,faceOf,start}=stage({CX:960,CY:512,W,H,D,Y,GEO,THICK,FACE:.84,calm,after:document.getElementById('c'),BOX:[500,160],
    VIEW:{idle:[-.34,.13,19.4,512],spin:[.24,.1,19.4,512],front:[-.11,.06,19.6,512],telop:[-.1,.05,26.6,308],clash:[-.24,.1,20.2,486]},
    shadow:'#8f4a42',tail:CREAM,rings:[hole(.95),hole(.97)],bits:['sunny','clover','pentagon','circle'].map(n=>new T.ShapeGeometry(shape(n),6)), // 紙吹雪
    bolt:[[.3,CREAM,3],[.14,'#ba1a1a',4]]}); // 反発の稲妻：クリームの太い帯に、赤い帯を重ねる

  // ── 磁石と台 ──
  const pts=cookie.getPoints(20).map(p=>p.multiplyScalar(GEO.R*2/K));
  for(const [k,c,s] of [[1,BROWN,'#66322b'],[-1,'#485e92','#324368']])disc.add(new T.Mesh(slab(new T.Shape(pts.map(p=>new T.Vector2(p.x,p.y*k>0?p.y:0))),THICK),[flat(c),flat(s)]));
  const letters=[];
  const letter=t=>{const c=document.createElement('canvas');c.width=c.height=256;const x=canvasTex(c);letters.push(()=>{const g=c.getContext('2d');g.clearRect(0,0,256,256);g.font=`900 200px ${font}`;g.fillStyle=CREAM;g.textAlign='center';g.textBaseline='middle';g.fillText(t,128,140);x.needsUpdate=true;});letters.at(-1)();
    return new T.Mesh(new T.PlaneGeometry(1.5,1.5),flat('#fff',{map:x,transparent:true,depthWrite:false}));};
  for(const [t,k] of [['N',1],['S',-1]]){const a=letter(t),b=a.clone();add(a,0,k*1,THICK/2+.01,disc);add(b,0,k*1,-THICK/2-.01,disc);b.rotation.x=Math.PI;} // 裏の文字は、縦に裏返ったときに正しく読める向き
  const post=[flat('#fff0ec'),flat('#e9c4bd')];
  add(new T.Mesh(new T.CylinderGeometry(.3,.44,Y-.6,32),post[1]),0,(Y-.6)/2+.2,-1.15,stand);
  const hub=add(new T.Mesh(new T.CylinderGeometry(.62,.62,.8,32),post[1]),0,Y,-.95,stand);hub.rotation.x=TAU/4;
  const base=add(new T.Mesh(slab(cookie,.36),[flat('#fda499'),flat('#cf7a6e')]),0,.18,-1);base.rotation.x=-TAU/4;base.scale.set(3.6,3.6,1);
  const under=blob(.18);under.position.z=-.8;under.scale.set(2.8,1.8,1);
  /* 磁石から出る輪 */
  const TOR=new T.TorusGeometry(1,.017,10,96),field=[0,1,2].map(()=>add(new T.Mesh(TOR,flat(CREAM,{transparent:true,depthWrite:false})),0,Y));


  // ── プレート ──
  const forms={},form=r=>forms[r=Math.round(r*50)/50]=forms[r]||(()=>{const s=rr(W,H,r);return {b:slab(s,D),f:sheet(s,W,H),h1:slab(rr(W+.16,H+.16,r+.08),D-.08),h2:slab(rr(W+.32,H+.32,r+.16),D-.14)};})();
  const tint=(c,k)=>{const x=new T.Color(c);return x.multiplyScalar(k);};
  const NAMES=new Map(Object.entries(TVDesign.SHAPES).map(([k,v])=>[v[2],k]));
  function make(p){
    const {o}=p,top=flat('#fff'),side=flat('#fff'),front=flat('#fff'),c1=flat(CREAM),c2=flat(BROWN),F=form(.42),box=p.pd.box;
    const b=new T.Mesh(F.b,[top,side]),f=add(new T.Mesh(F.f,front),0,0,D/2+.006,o),h1=add(new T.Mesh(F.h1,c1),0,0,-.02,o),h2=add(new T.Mesh(F.h2,c2),0,0,-.04,o);o.add(b);
    Object.assign(p,{b,f,h1,h2,front,mats:[top,side,front,c1,c2],q:{text:box.querySelector('.p-text'),head:box.querySelector('.p-head'),num:box.querySelector('.p-badge span').textContent}});
  }
  function dress(p){
    const {pd,q}=p,box=pd.box,on=box.getAttribute('aria-pressed')==='true',text=q.text.textContent,key=`${pd.cfgIdx}|${q.num}|${box.className}|${on?box.dataset.kind:''}|${text}`;
    if(key===p.key)return;
    const is=n=>box.classList.contains(n);
    p.key=key;const s=getComputedStyle(box),head=q.head,genre=head.querySelector('.p-genre').textContent,type=is('locked')&&!on?pd.lockedType:null;
    const badge=box.querySelector('.p-badge .shape path').getAttribute('d'),name=NAMES.get(badge)||'circle';
    p.front.map=faceOf(key,()=>face({font,bg:s.backgroundColor,fg:s.color,badge:name,bfg:on?(box.dataset.kind==='limit'?'#ba1a1a':'#1d5a2a'):is('ng')||is('last')?'#231918':s.color,num:q.num,icon:on?(box.dataset.kind==='limit'?'close':'check'):'',
      mark:type,head:is('wait')?'':on?head.querySelector('.p-mark').textContent:type?`${head.querySelector('.p-type').textContent}　${genre}`:genre,text,big:is('counting')}));p.front.needsUpdate=true;
    p.mats[0].color.set(s.backgroundColor);p.mats[1].color.copy(tint(s.backgroundColor,.66));
    const F=form(Math.min(H/2-.01,parseFloat(s.borderTopLeftRadius)/160*H));p.b.geometry=F.b;p.f.geometry=F.f;p.h1.geometry=F.h1;p.h2.geometry=F.h2;
    const dim=is('dim');p.mats.forEach(m=>{if(m.transparent!==dim){m.transparent=dim;m.needsUpdate=true;}m.opacity=dim?.3:1;});
  }

  return start({make,dress,judge:pd=>pd.box.dataset.judge!=null,refont:()=>letters.forEach(f=>f()),
    tick({t,still,tw,stuck}){hub.visible=!tw;
      field.forEach((m,k)=>{const u=((still?0:t*.32)+k/3)%1;m.visible=!stuck;m.scale.setScalar(2.45+u*2.1);m.position.z=.1+u*1.7;m.material.opacity=.85*(1-u)*cl(u*7);});},
    pose(p,{has,flash,focus}){const halo=has('fly')||has('new')||focus||flash;p.h1.visible=halo||has('ng');p.h2.visible=halo;}});
}
