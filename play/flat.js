/* 磁遊の二次元版。真上から見た盤を、three.js を使わず1枚の Canvas（1920×1080）に描く。
   抽選・動き・時間・音は三次元と同じ play.html のもので、ここは場所の置きかえと描く順だけを決める。色と形は play/flat/ のデザインごとのファイル。
   デザインのファイルは、次のものを返す関数を default で出す（g は描く先。札と磁石は中心が原点）
     COLOR, PARTY（人ごとの色と、飛び散る粒の色）  NS（N と S の色）  dress(背景の名前)  bg(g, 時計)＝背景の動く部分
     board(g)・strip(g, 入れ替わったか)＝盤と、まん中の N と S（動かない絵）  live(g, {K,turn,power})＝その上で毎コマ動く絵
     back(g,お題)・front(g,お題)＝札の裏と表  puck(g,何人目)＝磁石（spin なら回る）  ink(何人目)＝名前の色
     trail(g,通った場所,何人目)  ring(g,x,y,r,色,濃さ)  flare(g,x,y,r,色,濃さ)  bit(g,粒)  veil(g,度合い,時計,当たりがあるか) */
import {$,TAU,cl,mix,out,rnd,any,put,mark,NAME,FONT} from '../kit/kit.js';
import {ICON} from './parts.js';
/* 大きさ。U: 三次元の長さ1が何 px か  W,H: 札  TOP,LOW: 札の列の高さ  BX: 盤  NX: まん中の N と S */
const U=111.3,W=386,H=170,R=78,CX=960,CY=530,TOP=228,LOW=832,BX=[50,118,1820,824],NX=[88,330,1744,400],PAD=56;
const px=x=>CX+x*U,py=z=>CY+(z+.4)*U,uz=y=>(y-CY)/U-.4;
export const round=(g,x,y,w,h,r)=>{g.beginPath();g.roundRect(x,y,w,h,r)};
export const text=(g,s,x,y,w,h,max,color,cut)=>{g.save();g.translate(x,y);put(g,s,w,h,max,color,cut);g.restore()};
/* 札の表の下に入れる「◎ あたり・クリア型」 */
export function low(g,x,y,f,max,color){const s=`${NAME[x.type]}・${x.genre}`;g.font=`900 ${f}px ${FONT}`;let w=g.measureText(s).width+f*1.2;if(w>max){f*=max/w;w=max;g.font=`900 ${f}px ${FONT}`}
  mark(g,x.type,-w/2+f*.45,y,f*.42,color);g.fillStyle=color;g.textAlign='left';g.textBaseline='middle';g.fillText(s,-w/2+f*1.2,y+f*.04)}
/* 札の裏の、型の記号と名前 */
export function kind(g,x,color,lw=16){const q=.56,f=57;g.font=`900 ${f}px ${FONT}`;const m=Math.min(g.measureText(x.genre).width,W-130),e=ICON[x.kind]?q*92+16:0,l=-(m+e)/2;
  if(e){g.save();g.translate(l+q*46,0);g.scale(q,q);g.strokeStyle=color;g.lineWidth=lw;g.lineCap=g.lineJoin='round';ICON[x.kind](g);g.restore()}text(g,x.genre,l+e+m/2,2,m+4,H*.62,f,color)}
export const letters=(g,flip,size,color)=>{g.save();g.font=`900 ${size}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;for(const [t,y] of [[flip?'S':'N',.26],[flip?'N':'S',.76]])for(const x of [66,NX[2]-66])g.fillText(t,x,NX[3]*y);g.restore()};
/* 光の丸。色ごとに1枚だけ作って使い回す */
const lamps={};export function glow(g,x,y,r,color,a=1){if(a<=.01||r<=0)return;const o=lamps[color]??=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),q=x.createRadialGradient(128,128,0,128,128,128);for(const [s,v] of [[0,'ff'],[.3,'66'],[1,'00']])q.addColorStop(s,color+v);x.fillStyle=q;x.fillRect(0,0,256,256);return c})();
  g.save();g.globalCompositeOperation='lighter';g.globalAlpha*=Math.min(1,a);g.drawImage(o,x-r,y-r,r*2,r*2);g.restore()}
export const hoop=(g,x,y,r,k,a,w,add)=>{g.save();if(add)g.globalCompositeOperation='lighter';g.globalAlpha=a;g.strokeStyle=k;g.lineWidth=w;g.beginPath();g.arc(x,y,r,0,TAU);g.stroke();g.restore()};
/* 磁石のうしろに伸びる帯。l は新しい順 */
export function ribbon(g,l,color,w,add){
  const n=l.length;if(n<2)return;const A=[],B=[];l.forEach(([x,y],i)=>{const a=l[Math.max(0,i-1)],b=l[Math.min(n-1,i+1)],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d<.01)return;const k=w*(1-i/(n-1))**.8,s=(a[1]-b[1])/d*k,c=(a[0]-b[0])/d*k;A.push([x-s,y+c]);B.unshift([x+s,y-c])});if(A.length<2)return;
  const e=l[n-1],q=g.createRadialGradient(...l[0],0,...l[0],Math.max(40,Math.hypot(e[0]-l[0][0],e[1]-l[0][1])));q.addColorStop(0,color+'bf');q.addColorStop(1,color+'08');
  g.save();if(add)g.globalCompositeOperation='lighter';g.fillStyle=q;g.beginPath();[...A,...B].forEach(p=>g.lineTo(...p));g.fill();g.restore();
}
export const streak=(g,p,w,l=.045)=>{g.save();g.globalCompositeOperation='lighter';g.globalAlpha=cl((1-p.t/p.d)*2);g.strokeStyle=p.c;g.lineCap='round';g.lineWidth=w*p.s;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x-p.vx*l-.1,p.y-p.vy*l);g.stroke();g.restore()};
export const SIZE={W,H,R,BX,NX,CX,CY};

export default async function(look){
  const cv=$('gl'),g=cv.getContext('2d'),L=await (await import(`./flat/${look}.js`)).default(),{COLOR,PARTY,NS}=L;document.documentElement.toggleAttribute('data-full',true); // data-full: 「達成」などの印を、札の右上に出す（kit.css）
  let Q=1,cache=new Map(),F={},cards=[],pucks=[],trails=[],rings=[],flares=[],bits=[],n=2;
  /* 一度描いた絵を取っておく。res: 1920 の画面に対する細かさ */
  function pic(key,w,h,res,f){let e=cache.get(key);if(!e){e=document.createElement('canvas');e.width=Math.ceil(w*Q*res);e.height=Math.ceil(h*Q*res);const x=e.getContext('2d');x.scale(Q*res,Q*res);f(x);cache.set(key,e)}return e}
  const stamp=(im,x,y,w,h,s=1,r=0,sx=1,sy=1)=>{g.save();g.translate(x,y);if(r)g.rotate(r);g.scale(s*sx,s*sy);g.drawImage(im,-w/2,-h/2,w,h);g.restore()};
  /* 結果の並び：左に名前、右にお題。4人からは2列 */
  function cell(i){
    const cols=n>3?2:1,rows=Math.ceil(n/cols),rh=812/rows,h=Math.min(rh-32,cols>1?252:330),w=h*W/H,r=h*.43,c=i%cols,alone=cols>1&&i===n-1&&n%2,x=alone||cols<2?CX:c?1412:508,y=534+(Math.floor(i/cols)-(rows-1)/2)*Math.min(rh,h+84),all=r*2.24+(L.pop?54:34)+w;
    return {s:h/H,k:r/R,h,w,r,cx:x+all/2-w/2,px:x-all/2+r*1.12,y};
  }
  const face=(o,open)=>open?pic(`f|${o.x.type}|${o.x.genre}|${o.x.text}`,W+PAD*2,H+PAD*2,Math.min(2,cell(0).s),x=>{x.translate(W/2+PAD,H/2+PAD);L.front(x,o.x)}):pic(`b|${o.x.kind}|${o.x.genre}`,W+PAD*2,H+PAD*2,1.15,x=>{x.translate(W/2+PAD,H/2+PAD);L.back(x,o.x)});
  function card(o){if(!o.show)return;const c=Math.cos(o.rx);stamp(face(o,c>=0),o.px,o.py,W+PAD*2,H+PAD*2,o.s,o.rz,1,Math.max(.02,Math.abs(c)))}
  function puck(o){
    const D=R*3.2,s=o.s,r=L.spin?o.a:0;
    stamp(pic('p'+o.i,D,D,Math.min(2,cell(0).k),x=>{x.translate(D/2,D/2);L.puck(x,o.i)}),o.px,o.py,D,D,s,r,1+o.k,1-o.k);
    stamp(pic(`n${o.i}|${o.name}`,D,D,Math.min(2,cell(0).k),x=>{x.translate(D/2,D/2);put(x,o.name,R*1.4,R*1.05,R*.66,L.ink(o.i),true)}),o.px,o.py+2*s,D,D,s,0,1+o.k,1-o.k);
  }

  // ── 光と粒 ── 長さは三次元と同じ単位で受け取る
  const ring=(x,z,c,r0,r1,d=.6,a=.9)=>rings.push({x:px(x),y:py(z),c,r0:r0*U,r1:r1*U,d,a,t:0}),flare=(x,z,c,r,d=.4,a=1)=>flares.push({x:px(x),y:py(z),c,r:r*U,d,a,t:0});
  const bit=(x,z,vx,vz,c,d,s=1)=>bits.push({x:px(x),y:py(z),vx:vx*U,vy:vz*U,c,d,s,t:0,q:Math.random(),r:rnd(0,TAU)});
  const spray=(x,z,c,m,v,dir=null,wide=TAU)=>{for(let i=0;i<m;i++){const a=dir==null?rnd(0,TAU):dir+rnd(-wide/2,wide/2),k=v*rnd(.3,1);bit(x,z,Math.cos(a)*k,Math.sin(a)*k,Array.isArray(c)?any(c):i%3?c:'#ffffff',rnd(.35,.85),rnd(.6,1.3))}};
  const GOLD='#ffd34f',WH='#ffffff',FX={
    charge(){for(let i=0;i<2;i++){const a=rnd(0,TAU),r=rnd(3.5,7.5),v=r/.42;bit(Math.cos(a)*r,-.4+Math.sin(a)*r*.4,-Math.cos(a)*v,-Math.sin(a)*v*.4,any(PARTY),.42,rnd(.7,1.2))}},
    go({n}){flare(0,-.4,WH,L.pop?2.1:4.6,.42);ring(0,-.4,WH,1,6,.55,.8);for(let i=0;i<n;i++)spray(0,-.4,L.pop?PARTY:COLOR[i],20,16)},
    snap({x,z,i}){ring(x,z,COLOR[i],.7,1.5,.42,.9);if(!L.pop)flare(x,z,COLOR[i],2,.35,.6);spray(x,z,COLOR[i],14,8)},
    aim({x,z,i}){ring(x,z,COLOR[i],2.3,.7,.35,1)},
    rob({x,z,i,v,s}){flare(x,z,WH,L.pop?1.7:3.6,.42);ring(x,z,COLOR[i],.7,4.2,.65,1);ring(x,z,WH,.7,3,.5,1);spray(x,z,COLOR[v],36,16,Math.atan2(z<0?.5:-.5,-s),1.5);spray(x,z,PARTY,22,10)},
    flip({x,z}){ring(0,-.4,NS[0],1,8.5,.7,.8);ring(0,-.4,NS[1],1,6.4,.7,.9);ring(x,z,WH,2.6,1.2,.3,1)},
    hit({x,z,dir}){flare(x,z,L.pop?GOLD:WH,L.pop?2.7:4.6,.6);ring(x,z,GOLD,1,4.6,.7,1);ring(x,z,NS[1],1,5.6,.8,.8);spray(x,z,PARTY,44,14);spray(x,z,'#9a8f8c',30,16,dir,2.2)},
    fly({x,z,s}){bit(x+rnd(-.8,.8),z+rnd(-.5,.5),-s*rnd(2,6),rnd(-2,2),any(PARTY),.55,1.1)},
    open({x,z,type,big}){if(type==='hazure')return;if(type==='atari'){flare(x,z,GOLD,L.pop?2.3:big?4.4:3,.55,L.pop?1:.8);if(big)ring(x,z,GOLD,1,3.2,.6,1);spray(x,z,PARTY,big?46:32,big?14:11)}else spray(x,z,'#dfe8ff',12,8)},
    clash({x,z,i,j}){flare(x,z,WH,L.pop?.8:1.6,.28,.9);spray(x,z,COLOR[i],7,9);spray(x,z,COLOR[j],7,9)}
  };
  const age=(l,dt)=>{for(let i=l.length;i--;)if((l[i].t+=dt)>=l[i].d)l.splice(i,1)};

  return {flat:true,COLOR,
    /* play.html の動きに渡す大きさ。edge: 札の中心から、付いた磁石の中心まで  cw: 札の幅  ほかは play.html を参照 */
    geo:{R:R/U,rows:[uz(TOP),uz(LOW)],edge:(H/2+85)/U,cw:W/U,ZN:uz(TOP+H/2+82),ZS:uz(LOW-H/2-82),XW:7.1,lean:[.9,-.9],ring:[1.25,2.2]},
    dress:L.dress,fx:(k,o)=>FX[k](o||{}),
    size(w){cv.width=Math.round(w*Math.min(2,devicePixelRatio));cv.height=Math.round(cv.width*9/16);Q=cv.width/1920;cache.clear()},
    reset(){rings=[];flares=[];bits=[];cards=[];pucks=[];trails=[];cache.clear()},
    crowd(k){n=k},
    card(x){const o={x,show:false,free(){}};cards.push(o);return o},
    puck(name,i){const o={name,i,a:rnd(0,TAU),k:0,s:1,free(){},
      tick({clock,dt,v,on,fin}){o.a+=(i%2?1:-1)*dt*(v?1+v*.22:on==null?.5:fin?.1:.25);o.k=on!=null&&on<.7?Math.exp(-on*6)*Math.sin(on*34)*(L.pop?.24:.08):L.pop&&v?Math.sin(clock*17+i)*.05:0}};pucks.push(o);return o},
    trail(i){const o={i,m:{visible:false},l:[],set(h){o.l=h.map(p=>[px(p[0]),py(p[1])])},free(){}};trails.push(o);return o},
    frame(f){F=f},
    /* 場所を受け取る。y は盤からの高さで、手前に来るほど大きく見せる。fin で結果の並びへ動く */
    setPuck(o,{x,y,z},fin){const e=cell(o.i);o.px=mix(px(x),e.px,fin);o.py=mix(py(z),e.y,fin);o.s=mix(1+(y-.36)*.04,e.k,fin)},
    setCard(o,{x,y,z,rx,rz,s,show,air},who,fin){o.show=show;o.rx=rx;o.air=air;o.who=who;const h=(1+(y-.3)*.045)*s,e=who>=0&&fin>0?cell(who):{cx:px(x),y:py(z),s:h};o.px=mix(px(x),e.cx,fin);o.py=mix(py(z),e.y,fin);o.rz=who>=0?rz*(1-fin):rz;o.s=mix(h,e.s,fin)},
    /* 押せる場所。wide は、名前の磁石も入れる（バトル） */
    box(i,wide){const e=cell(i),l=wide?e.px-e.r*1.1:e.cx-e.w/2,r=e.cx+e.w/2;return `left:${l/19.2}%;top:${(e.y-e.h/2)/10.8}%;width:${(r-l)/19.2}%;height:${e.h/10.8}%`},
    draw(q){
      const {clock=0,dt=0,run,turn=0,load=0,boom=0,surge=0,fin=0,win,K=[]}=F;age(rings,dt);age(flares,dt);age(bits,dt);
      g.setTransform(Q,0,0,Q,0,0);g.clearRect(0,0,1920,1080);L.bg?.(g,clock);
      g.save();g.translate(rnd(-q,q)*46,rnd(-q,q)*46);
      g.drawImage(pic('board',1920,1080,1,x=>L.board(x)),0,0,1920,1080);
      const p=Math.cos(turn);stamp(pic(p<0?'s1':'s0',NX[2],NX[3],1,x=>L.strip(x,p<0)),NX[0]+NX[2]/2,NX[1]+NX[3]/2,NX[2],NX[3],1,0,1+boom*.008,Math.max(.02,Math.abs(p))*(1+surge*.04));
      const power=cl(load*.9+boom+surge);L.live?.(g,{K:K.map(k=>[px(k.x),py(k.z)]),turn,power});
      trails.forEach(t=>{if(t.m.visible)L.trail(g,t.l,t.i)});
      for(const f of flares){const u=f.t/f.d;L.flare(g,f.x,f.y,f.r*L.grow(u),f.c,f.a*(1-u)**L.fade)}
      for(const r of rings){const u=r.t/r.d;L.ring(g,r.x,r.y,mix(r.r0,r.r1,out(u)),r.c,r.a*(1-u))}
      const flat=cards.filter(o=>!o.air),air=cards.filter(o=>o.air).sort((a,b)=>a.air-b.air); // 弾かれる札の上に、飛んでくる当たりの札
      flat.forEach(o=>{if(!(fin>0&&o.who>=0))card(o)});
      if(!fin)pucks.forEach(puck);
      air.forEach(o=>{if(!(fin>0&&o.who>=0))card(o)});
      bits.forEach(p=>{const c=Math.exp(-2.4*dt);p.vx*=c;p.vy*=c;p.x+=p.vx*dt;p.y+=p.vy*dt;p.r+=dt*7;L.bit(g,p)});
      g.restore();
      if(fin>0){L.veil(g,fin,clock,win);pucks.forEach(puck);cards.forEach(o=>{if(o.who>=0)card(o)})}
    }
  };
}
