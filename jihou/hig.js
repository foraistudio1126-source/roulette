/* 磁砲のシンプル（三次元）の見た目：暗い舞台に立てた、赤と青の円い磁石。まわりに磁力線が立ち上がり、磁石といっしょに回る。動きは stage.js（4デザイン共通） */
import {T,TAU,K,V,cl,mix,flat,rr,slab,sheet,canvasTex,paint,fit,stage} from './stage.js';
const W=3.72,H=1.28,D=.3,Y=3.5,THICK=1.1,R=2.15,RAD=.28;
const GEO={R:R*K,OX:540,OY:348,W:W*K,H:H*K};
const RED='#ff4245',BLUE='#0091ff',INK='#0a0b12';

// ── プレートの表 ──
const S2=2.2,ICON={};
function face(o){ // o: {bg,fg,font,head,icon,tag,tagBg,tagFg,text,line,ring,big}
  return paint(Math.round(W*K*S2),Math.round(H*K*S2),g=>{
    g.scale(S2,S2);const w=W*K,h=H*K;g.fillStyle=o.bg;g.fillRect(0,0,w,h);g.textAlign='center';g.textBaseline='middle';
    let top=0;
    if(o.tag){top=42;g.font=`800 24px ${o.font}`;const tw=g.measureText(o.tag).width+40;g.fillStyle=o.tagBg;g.beginPath();g.roundRect(w/2-tw/2,9,tw,36,18);g.fill();g.fillStyle=o.tagFg;g.fillText(o.tag,w/2,28);}
    else if(o.head){top=32;g.font=`500 21px ${o.font}`;const m=Math.min(w-60,g.measureText(o.head).width),x=w/2+(o.icon?13:0);g.fillStyle=o.fg;g.globalAlpha=o.icon?.86:.74;g.fillText(o.head,x,28,w-60);
      if(o.icon){g.save();g.translate(x-m/2-28,16);g.scale(23/24,23/24);g.strokeStyle=o.fg;g.lineWidth=2.4;g.lineCap=g.lineJoin='round';for(const d of o.icon)g.stroke(ICON[d]=ICON[d]||new Path2D(d));g.restore();}g.globalAlpha=1;}
    const box=h-top-24,{s,L}=fit(g,o.text,w-44,box,o.big?74:top?50:54,o.font),cy=top?top+8+box/2:h/2;g.font=`700 ${s}px ${o.font}`;g.fillStyle=o.fg;
    L.forEach((t,i)=>{const y=cy+(i-(L.length-1)/2)*s*1.2+s*.04;g.fillText(t,w/2,y);if(o.line){const m=g.measureText(t).width;g.fillStyle=RED;g.fillRect(w/2-m/2,y-s*.05,m,s*.09);g.fillStyle=o.fg;}});
    if(o.ring){g.strokeStyle=o.ring;g.lineWidth=14;g.beginPath();g.roundRect(0,0,w,h,RAD*K);g.stroke();}
  });
}

export default function({font,calm}){
  const circle=(r0,r1)=>{const s=new T.Shape();s.absarc(0,0,.5*r1,0,TAU);const h=new T.Path();h.absarc(0,0,.5*r0,0,TAU,true);s.holes.push(h);return new T.ShapeGeometry(s,64);};
  const glow=paint(64,64,g=>{const q=g.createRadialGradient(32,32,2,32,32,31);q.addColorStop(0,'#fff');q.addColorStop(.35,'rgba(255,255,255,.9)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64);});
  const comet=paint(128,32,g=>{const q=g.createLinearGradient(0,0,128,0);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(.8,'#fff');g.fillStyle=q;g.beginPath();g.moveTo(0,16);g.lineTo(112,3);g.arc(112,16,13,-TAU/4,TAU/4);g.fill();});
  const {S,M,disc,stand,add,blob,faceOf,start}=stage({CX:960,CY:462,W,H,D,Y,GEO,THICK,FACE:.72,calm,after:document.getElementById('c'),BOX:[420,144],selfHit:true,
    VIEW:{idle:[-.34,.13,19.4,478],spin:[.24,.1,19.4,478],front:[-.11,.06,19.6,470],telop:[-.1,.05,26.6,318],telop2:[-.1,.05,30,288],clash:[-.24,.1,20.2,466]},
    shadow:'#000',shadowK:2,tail:'#fff',tailMat:{transparent:true,opacity:.2},rings:[circle(.965,1),circle(.975,1)],
    bits:[new T.PlaneGeometry(1,1)],bitMat:new T.MeshBasicMaterial({map:comet,transparent:true,depthWrite:false}),streak:.02,
    bolt:[[.26,RED,3],[.1,'#fff',4]]});

  // ── 磁石と台 ──
  const half=k=>{const s=new T.Shape();s.absarc(0,0,R,k>0?0:Math.PI,k>0?Math.PI:TAU);s.closePath();return slab(s,THICK,{curveSegments:64});};
  for(const [k,c,s] of [[1,RED,'#a81f24'],[-1,BLUE,'#005ea8']])disc.add(new T.Mesh(half(k),[flat(c),flat(s)]));
  const letters=[],letter=t=>{const c=document.createElement('canvas');c.width=c.height=256;const x=canvasTex(c);letters.push(()=>{const g=c.getContext('2d');g.clearRect(0,0,256,256);g.font=`800 200px ${font}`;g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(t,128,138);x.needsUpdate=true;});letters.at(-1)();
    return new T.Mesh(new T.PlaneGeometry(1.5,1.5),flat('#fff',{map:x,transparent:true,depthWrite:false}));};
  for(const [t,k] of [['N',1],['S',-1]]){const a=letter(t),b=a.clone();add(a,0,k*1.02,THICK/2+.01,disc);add(b,0,k*1.02,-THICK/2-.01,disc);b.rotation.x=Math.PI;} // 裏の文字は、縦に裏返ったときに正しく読める向き
  const GRAY=[flat('#3b3d4a'),flat('#23252f')];
  add(new T.Mesh(new T.CylinderGeometry(.17,.17,Y,32),GRAY[1]),0,Y/2,-1.05,stand);
  const hub=add(new T.Mesh(new T.CylinderGeometry(.5,.5,.7,48),GRAY[1]),0,Y,-.85,stand);hub.rotation.x=TAU/4;
  add(new T.Mesh(new T.CylinderGeometry(1.9,1.9,.14,96),[GRAY[1],GRAY[0],GRAY[1]]),0,.07,-1);
  /* 床に落ちる、磁石の光 */
  const pool=paint(256,256,g=>{const q=g.createRadialGradient(128,128,0,128,128,128);q.addColorStop(0,'rgba(120,160,255,.34)');q.addColorStop(.5,'rgba(80,120,255,.11)');q.addColorStop(1,'rgba(80,120,255,0)');g.fillStyle=q;g.fillRect(0,0,256,256);});
  const floor=add(new T.Mesh(new T.PlaneGeometry(17,8),flat('#fff',{map:pool,transparent:true,depthWrite:false,blending:T.AdditiveBlending})),0,.01,0);floor.rotation.x=-TAU/4;

  // ── 磁力線 r = L sin²θ ── N と S を結ぶ軸のまわりに立てる。文字の手前と、カメラへ向かう所には置かない
  const F=new T.Group(),curves=[];disc.add(F);
  const line=(L,th,ph)=>{const r=L*Math.sin(th)**2,q=r*Math.sin(th);return V(q*Math.cos(ph),r*Math.cos(th),q*Math.sin(ph));};
  const c1=new T.Color(RED),c2=new T.Color(BLUE),lineM=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false});
  [3.3,4.7,6.9,10.5].forEach((L,j)=>{const a0=Math.asin(Math.sqrt(R*.98/L));
    for(const side of [0,Math.PI])for(const q of [-.62,-.2,.2,.62]){const ph=side+q*(j%2?1:.8),pts=[...Array(49)].map((_,i)=>line(L,a0+(Math.PI-2*a0)*i/48,ph));
      const g=new T.TubeGeometry(new T.CatmullRomCurve3(pts),72,.014+.004*j,6),p=g.attributes.position,col=[];for(let i=0;i<p.count;i++){const c=c2.clone().lerp(c1,cl(p.getY(i)/1.6+.5));col.push(c.r,c.g,c.b);}
      g.setAttribute('color',new T.Float32BufferAttribute(col,3));const m=new T.Mesh(g,lineM);m.renderOrder=-3;F.add(m);curves.push([L,a0,ph,Math.random(),.1+Math.random()*.08]);}});
  const dots=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(new Float32Array(curves.length*3),3)),new T.PointsMaterial({color:'#fff',size:.26,map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));dots.frustumCulled=false;dots.renderOrder=-3;F.add(dots);
  let sand=null; // 砂鉄の背景では、磁力線のかわりに砂鉄の模様を回す

  // ── プレート ── 磁力線よりあとに描いて、文字に線が掛からないようにする
  const shp=rr(W,H,RAD),body=slab(shp,D),front=sheet(shp,W,H),halo=(d,z)=>slab(rr(W+d,H+d,RAD+d/2),D-z),h1=halo(.14,.08),h2=halo(.26,.14);
  const icons=e=>[...e.querySelectorAll('svg *')].flatMap(n=>n.tagName==='path'?[n.getAttribute('d')]:n.tagName==='circle'?(([x,y,r])=>[`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0`])(['cx','cy','r'].map(a=>+n.getAttribute(a))):[]);
  function make(p){
    const {o}=p,box=p.pd.box,[top,side,f,c1,c2]=['#fff','#fff','#fff',INK,'#ffd600'].map(c=>flat(c,{transparent:true}));
    o.add(new T.Mesh(body,[top,side]));add(new T.Mesh(front,f),0,0,D/2+.006,o);
    Object.assign(p,{front:f,h1:add(new T.Mesh(h1,c1),0,0,-.02,o),h2:add(new T.Mesh(h2,c2),0,0,-.04,o),mats:[top,side,f,c1,c2],q:{text:box.querySelector('.p-text'),type:box.querySelector('.p-type'),genre:box.querySelector('.p-genre')}});
    o.children.forEach(m=>{m.renderOrder=1;});
  }
  function dress(p){
    const {pd,q}=p,box=pd.box,cls=box.className.replace(/\b(snap-anim|fx-(fly|pop|under)|jd)\b/g,''),tag=box.querySelector('.jd-tag.on')?.textContent||'',text=q.text.textContent,key=`${pd.cfgIdx}|${cls}|${tag}|${text}`;
    if(key===p.key)return;p.key=key;
    const is=n=>box.classList.contains(n),type=is('locked')&&!is('fx-ng')?pd.lockedType:null;
    const [bg,fg]=is('jd-clear')?['#30d158',INK]:is('jd-limit')?[INK,'#fff']:is('fx-ng')?['#e2262e','#fff']:is('fx-up')?['#ff9230',INK]:type==='atari'?['#ffd600',INK]:type==='futsuu'?['#ffffff',INK]:type?['#565660','#fff']:['#33343d','#fff'];
    p.front.map=faceOf(key,()=>face({font,bg,fg,text,tag,tagBg:is('jd-limit')?'#d70015':INK,tagFg:is('jd-limit')?'#fff':'#30d158',line:is('jd-limit'),ring:is('jd-limit')?RED:'',
      head:is('wait')?'':type?`${q.type.textContent}　${q.genre.textContent}`:q.genre.textContent,icon:type&&icons(q.type),big:is('counting')}));p.front.needsUpdate=true;
    p.mats[0].color.set(bg);p.mats[1].color.set(is('jd-limit')?RED:bg).multiplyScalar(.6);
    const k=is('fx-dim')?.36:1;p.front.color.setScalar(k);p.mats[0].color.multiplyScalar(k);p.mats[1].color.multiplyScalar(k);
  }
  return start({make,dress,judge:pd=>pd.box.classList.contains('jd'),refont:()=>letters.forEach(f=>f()),
    tick({s,t,still,tw,stuck}){
      hub.visible=!tw;const dust=TVBack.now==='dust';F.visible=!dust;
      if(dust&&!sand){const x=new T.CanvasTexture(TVBack.dust());x.colorSpace=T.SRGBColorSpace;x.anisotropy=8;sand=add(new T.Mesh(new T.PlaneGeometry(26,26),flat('#fff',{map:x,transparent:true,depthWrite:false,side:T.DoubleSide})),0,0,-.3,disc);sand.renderOrder=-2;}
      if(sand)sand.visible=dust;
      lineM.opacity=mix(stuck?.34:.62,1,s.glow*.5);
      const p=dots.geometry.attributes.position;curves.forEach(([L,a,ph,o,v],i)=>{const u=still?o:(t*v*(s.turn||s.spin?2.2:1)+o)%1,q=line(L,a+(Math.PI-2*a)*u,ph);p.setXYZ(i,q.x,q.y,q.z);});p.needsUpdate=true;dots.material.opacity=stuck?.5:.95;
    },
    pose(p,{has,flash,focus}){p.h1.visible=p.h2.visible=has('fly')||has('new')||focus||flash;p.mats[4].color.set(focus?'#0a84ff':has('fly')||has('up')?'#fff':'#ffd600');}});
}
