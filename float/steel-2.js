/* 磁浮の写実の二次元版。磁砲の写実と同じ鉄の壁と電磁石（steel/ の絵）の前に鉄板を浮かせ、力の抜けた板から壁に当たってずり落ちる。
   flat.js の SKIN の1つ。写実だけは影・明かり・火花・裏返りがあるので、flat.js から show / sparks / fall / back / rig を呼んでもらう。
   放電と落ちるは壁の電磁石をそのまま使い、塔・輪・鎖は電磁石のない壁（void_*）の前に、受け台・巻き上げ機・クレーンにつった磁石（rig_*）を出す。
   札の h は壁からの高さ（1＝浮いているとき）。高いほど影が遠く、薄く、ぼける */
import {drop,TAU,calm,cl,out,io,put,se,once} from '../kit/kit.js';
import {hash} from './ways.js';
const W=288,H=138,CX=960,CY=462,sin=Math.sin,cos=Math.cos,IMG={};
const load=(n,dir='steel/')=>IMG[n]??=new Promise(res=>{const i=new Image();i.onload=()=>res(IMG[n]=i);i.onerror=()=>res(IMG[n]=null);i.src=dir+n+'.webp'}),pic=n=>IMG[n] instanceof Image?IMG[n]:null;
const canvas=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));return c};
/* 塗り文字のかすれ */
let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const WEAR=canvas(1200,540,x=>{for(let i=0;i<4200;i++){x.fillStyle=`rgba(0,0,0,${.12+rnd()*.45})`;x.beginPath();x.arc(rnd()*1200,rnd()*540,.5+rnd()*rnd()*2.4,0,7);x.fill()}for(let i=0;i<60;i++){x.strokeStyle=`rgba(0,0,0,${.1+rnd()*.3})`;x.lineWidth=.6+rnd()*1.4;const a=rnd()*1200,b=rnd()*540,l=16+rnd()*80;x.beginPath();x.moveTo(a,b);x.lineTo(a+l,b+(rnd()-.5)*l*.5);x.stroke()}});
/* 影。ぼけの大きさを変えて3段階描いておき、高さに合わせて混ぜる */
const SH=[5,16,34].map(b=>canvas(W+240,H+240,g=>{g.filter=`blur(${b}px)`;g.fillStyle='#000';g.beginPath();g.roundRect(120,120,W,H,6);g.fill()}));
const FAR=canvas(W+240,H+240,g=>[[1,.4],[2,.6]].forEach(([i,a])=>{g.globalAlpha=a*.48;g.drawImage(SH[i],0,0)})); // 浮いている札（h=1）の影は、いつも同じ混ぜ方なので先に重ねておく（1枚で済み、速い）
const veil=canvas(W,H,g=>{g.fillStyle='#070a10';g.beginPath();g.roundRect(0,0,W,H,7);g.fill()}); // 照明が落ちたときに、札にかける暗がり
const LAMP=canvas(512,512,g=>{const q=g.createRadialGradient(256,256,0,256,256,256);[[0,.9],[.12,.5],[.35,.16],[.7,.04],[1,0]].forEach(([a,o])=>q.addColorStop(a,`rgba(255,170,90,${o})`));g.fillStyle=q;g.fillRect(0,0,512,512)});
const beam=canvas(960,540,()=>{}),bx=beam.getContext('2d'),SOFT=canvas(24,4,g=>{g.imageSmoothingQuality='high'}),sx=SOFT.getContext('2d'),DECK=[236,466,488,68]; // DECK: 光の絵に写っている、磁砲の操作盤の場所
/* ── 動く磁石の部品 ── 溶鉱炉では下からの火の色に染める。[明るいとき, 照明が落ちたとき, 影] */
let PART={},HUB=null;const RIG=['tw0','tw1','tw','bm0','bm1','bm','yoke','rod','hook','link0','link1','tx0','tx1','ty0','ty1'],ALONE=k=>k==='tower'||k==='ring'||k==='chain';
const tone=(im,w,h,a,b)=>canvas(w,h,g=>{g.drawImage(im,0,0,w,h);const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,a);q.addColorStop(1,b);g.globalCompositeOperation='multiply';g.fillStyle=q;g.fillRect(0,0,w,h);g.globalCompositeOperation='destination-in';g.drawImage(im,0,0,w,h)});
const shade=(im,w,h,b)=>canvas(w+b*4,h+b*4,g=>{g.filter=`blur(${b}px)`;g.drawImage(im,b*2,b*2,w,h);g.filter='none';g.globalCompositeOperation='source-in';g.fillStyle='#000';g.fillRect(0,0,w+b*4,h+b*4)});
const part=n=>PART[n]??=(()=>{const im=pic('rig_'+n);if(!im)return;const w=im.width,h=im.height,f=wall==='furnace',one=!/^(tw|bm)$/.test(n);return[tone(im,w,h,...(f?one?['#a29daa','#ffbd8c']:['#d0ad9b','#d0ad9b']:['#efe9e2','#d8dbe2'])),tone(im,w,h,...(f?['#4e4650','#9a6248']:['#6f655e','#4d525e']))]})();
/* 絵 n を、中心 (x,y)・大きさ w×h に描く。on: 照明が落ちた度合い  cut: 絵の一部 [x,y,w,h] */
const stamp=(g,n,x,y,w,h,on=0,cut)=>{const p=part(n);if(!p)return;for(const [c,a] of[[p[0],1],[p[1],on]])if(a>.01){g.globalAlpha=a;cut?g.drawImage(c,...cut,x-w/2,y-h/2,w,h):g.drawImage(c,x-w/2,y-h/2,w,h)}g.globalAlpha=1};
const cast=(g,n,x,y,w,h,k=1)=>{const im=pic('rig_'+n);if(!im)return;const b=13,W1=Math.round(w),H1=Math.round(h),c=PART['~'+n]??=shade(im,W1,H1,b),f=wall==='furnace',kx=w/(PART['~w'+n]??=W1);g.globalAlpha=.55*k;g.drawImage(c,x-(w/2+b*2*kx)+(f?12:20),y-(H1/2+b*2)+(f?-24:36),c.width*kx,c.height);g.globalAlpha=1};
/* 裏返る磁石。15°ごとの絵を使い、途中は前後の2枚を混ぜる */
const flip=(g,n,x,y,w,h,roll,on,cols,fw,fh)=>{const f=((roll/TAU*24)%24+24)%24,i=Math.round(f)%24;if(Math.abs(f-Math.round(f))<.02&&i%12===0)return stamp(g,n+(i?1:0),x,y,w,h,on);stamp(g,n,x,y,w,h,on,[i%cols*fw,Math.floor(i/cols)*fh,fw,fh])};
/* 鎖。at(u): 道のり u（px）の場所と向き。輪を1つおきに 90° ひねる */
const chain=(g,len,at,on,k=1)=>{const P=27*k;for(let i=0,u=0;u<=len;i++,u+=P){const [x,y,r]=at(u);g.save();g.translate(x,y);g.rotate(r+Math.PI/2);stamp(g,'link'+i%2,0,0,44*k,60*k,on);g.restore()}};
const HR=176; // 壁の電磁石の、外わくの半径
let day=null,dim=null,wall='',now='',swing=0; // swing: 回転灯がこちらを向いている度合い

export default {W,H,y:CY,R:122,res:3,solid:true,tab:[14,62,118,5,2],zap:[[46,'rgba(70,110,255,.10)'],[17,'rgba(120,165,255,.42)'],[4.5,'#f4f8ff']],
  /* 札の絵。on=1 は決まったあと（種別の色に塗った面） */
  plate(g,x,on,i,ax,type){
    const k=on&&type!=='futsuu'?type:'idle',im=pic(`p2_${k}${i%2}`)||pic(`plate_${k}${i%2}`);if(im)g.drawImage(im,-160,-90,320,180);
    if(k==='hazure'&&im){g.save();g.globalCompositeOperation='source-atop';g.fillStyle='rgba(14,14,17,.45)';g.fillRect(-160,-90,320,180);g.restore()}
    const t=canvas(1200,540,c=>{c.setTransform(1200/320,0,0,1200/320,600,270);put(c,x,W-78,H-34,60,k==='hazure'?'#e6e1d5':'#100e0d');c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='destination-out';c.drawImage(WEAR,0,0)});
    if(ax)for(const i of[0,1]){const s=i*2-1;ax==='x'?stamp(g,'tx'+i,s*(W/2+4),0,28,78):stamp(g,'ty'+i,0,s*(H/2+2),136,22)}
    g.save();g.globalAlpha*=.93;g.drawImage(t,-160,-72,320,144);g.restore()},
  /* 壁の絵は「明るいとき」と「照明を落としたとき」の2枚。操作盤のない壁（bare）を重ねて、磁砲の操作盤を消す */
  async dress(b,key,redo){
    const id=b+ALONE(key);if(wall!==b)PART={};wall=b;now=id;const f=b==='iron'?'':'_'+b,n=['bg_day','bg_dim','bare_day','bare_dim',...(ALONE(key)?['void_day','void_dim']:[])].map(k=>k+f);
    ['face',...Array.from({length:24},(_,i)=>(ALONE(key)?'vbeam_':'beam_')+String(i).padStart(2,'0'))].forEach(k=>load(k));
    for(const k of['idle','atari','hazure'])for(const v of[0,1])load(`p2_${k}${v}`,'float/steel/');
    await Promise.all([...n.map(k=>load(k)),load('face'),load('p2_idle0'),load('p2_idle1'),...(ALONE(key)?RIG.map(k=>load('rig_'+k,'float/steel/')):[])]);if(now!==id)return;
    const mk=j=>canvas(1920,1080,g=>{if(pic(n[j]))g.drawImage(pic(n[j]),0,0,1920,1080);if(pic(n[j+2]))g.drawImage(pic(n[j+2]),440,880,1050,200);if(pic(n[j+4]))g.drawImage(pic(n[j+4]),620,0,1080,800)});
    if(key==='ring')HUB=[0,1].map(j=>canvas(360,360,g=>{g.beginPath();g.arc(180,180,HR,0,7);g.clip();if(pic(n[j]))g.drawImage(pic(n[j]),180-CX,180-CY,1920,1080)}));
    day=mk(0);dim=mk(1);drop(g=>g.drawImage(day,0,0),'#0d0e10');redo()},
  /* 照明が落ちて、左右の回転灯が回る（原点は磁石の中心） */
  back(g,rot,glow,b,key,on,k,y=CY){
    if(on<=0||!dim)return;g.save();g.translate(-CX,-y);g.drawImage(day,0,0);g.globalAlpha=on;g.drawImage(dim,0,0); // 光を足すので、明るい壁もここに描いておく
   
    const f=calm.matches?5:((k*1000/2300*24)%24+24)%24,i=Math.floor(f),u=f-i,n=j=>pic((ALONE(key)?'vbeam_':'beam_')+String(j%24).padStart(2,'0'));
    swing=(cos((f-4)/24*TAU)*.5+.5)**2;bx.globalCompositeOperation='source-over';bx.globalAlpha=1;bx.fillStyle='#000';bx.fillRect(0,0,960,540);bx.globalCompositeOperation='lighter';
    for(const [j,a] of[[i,1-u],[i+1,u]])if(n(j)){bx.globalAlpha=a;bx.drawImage(n(j),0,0,960,540)}
    bx.globalAlpha=1;bx.globalCompositeOperation='source-over';sx.drawImage(beam,...DECK,0,0,24,4);bx.drawImage(SOFT,0,0,24,4,...DECK); // 操作盤の文字とふちが光らないように、ならした光に置き換える
    bx.globalCompositeOperation='multiply';bx.fillStyle='#ff8a10';bx.fillRect(0,0,960,540);
    g.globalCompositeOperation='lighter';g.globalAlpha=on*.95;g.drawImage(beam,0,0,1920,1080);g.restore()},
  /* 回る面。10°ごとに描いた絵を使うので、光の当たり方は回っても変わらない。速いときは、ぶれを重ねる */
  disc(g,R,glow,rot,on,v=0){
    const im=pic('face');if(!im)return;const S=272,st=TAU/36,n=Math.min(6,1+Math.round(v/.03));g.rotate(-rot);g.save();g.beginPath();g.ellipse(0,0,R,R*.99,0,0,7);g.clip();
    for(let i=0;i<n;i++){const a=rot-v*i/n,m=(a%TAU+TAU)%TAU,k=Math.round(m/st)%36;let r=m-k*st;if(r>Math.PI)r-=TAU;g.globalAlpha=1/(i+1);g.save();g.rotate(r);g.drawImage(im,k%6*S,Math.floor(k/6)*S,S,S,-S/2,-S/2,S,S);g.restore()}
    if(on>0){g.globalAlpha=on*.55;g.fillStyle='#04060c';g.fillRect(-S/2,-S/2,S,S)}g.restore();
    if(glow>.02){g.save();g.globalCompositeOperation='lighter';g.globalAlpha=Math.min(1,glow*.8);g.drawImage(LAMP,-420,-420,840,840);g.restore()}},
  /* 塔・輪・鎖の磁石と、それを支える物。s: 輪の縮み  links: 輪のつなぎ目 [札の角度, 伸びた角度] */
  rig(g,key,{y,s,rot,roll,glow,hit,front:on,v,links,RX}){
    if(key==='tower'){ // 受け台が、磨いた軸でせり上がる。磁石は両側の軸で支えられていて、縦に回る
      const top=y+190,h=1080-top+20;if(h>0){cast(g,'rod',CX,top+160,130,320);stamp(g,'rod',CX,top+160,130,320,on);
        const q=g.createLinearGradient(0,top,0,top+46);q.addColorStop(0,'rgba(0,0,0,.75)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(CX-55,top,110,46)}
      cast(g,'yoke',CX,y+75,430,320);cast(g,'tw0',CX,y,350,290,.9);flip(g,'tw',CX,y,350,290,roll,on,6,280,232);stamp(g,'yoke',CX,y+75,430,320,on);
    }else if(key==='chain'){ // 天井クレーンのフックに、まん中でつる。水平に回って N と S が入れ替わる
      const Y=y-hit*5,c=Math.max(.09,Math.abs(cos(roll)));cast(g,'hook',CX,Y-84,130,300,.8);cast(g,'bm0',CX,Y,1160*c,150);stamp(g,'hook',CX,Y-84,130,300,on);flip(g,'bm',CX,Y,1160,150,roll,on,2,870,112);
    }else{ // 輪のまん中の磁石は、壁の電磁石を小さくした物。鎖でつってあり、1枚が残ると巻き下ろされる
      const k=.66*s,R=HR*k,f=wall==='furnace',ell=(a,x=0,y1=0)=>[CX+cos(a)*RX*s+x,y+sin(a)*192*s+y1];
      const line=(pts,w)=>{g.save();g.lineCap=g.lineJoin='round';for(const [m,o] of[[2.6,.10],[1.7,.16],[.9,.22]]){g.lineWidth=w*m;g.strokeStyle=`rgba(0,0,0,${o})`;g.beginPath();pts.forEach(q=>g.lineTo(...q));g.stroke()}g.restore()},dx=f?9:14,dy=f?-18:26;
      line([[CX+dx,-20],[CX+dx,y-R+dy]],15);chain(g,y-R*.9+30,u=>[CX,y-R*.9-u,Math.PI/2],on,.8);
      if(HUB){const q=g.createRadialGradient(CX+dx,y+dy,R*.7,CX+dx,y+dy,R*1.32);q.addColorStop(0,'rgba(0,0,0,.72)');q.addColorStop(.5,'rgba(0,0,0,.36)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.beginPath();g.arc(CX+dx,y+dy,R*1.32,0,7);g.fill();
        HUB.forEach((c,i)=>{const a=i?on:1;if(a>.01){g.globalAlpha=a;g.drawImage(c,CX-180*k,y-180*k,360*k,360*k)}});g.globalAlpha=1}
      g.save();g.translate(CX,y);g.scale(k,k);g.rotate(rot);this.disc(g,this.R,glow,rot,on,v);g.restore();
      for(const [a,d] of links)if(d>.01)for(const z of[-1,1]){const pts=[];let u=0,p=ell(a);pts.push([...p,0]);for(let i=1;i<=60;i++){const q=ell(a+z*d*i/60);u+=Math.hypot(q[0]-p[0],q[1]-p[1]);pts.push([...q,u]);p=q}
        line(pts.map(q=>[q[0]+dx*.8,q[1]+dy*.8]),13);let j=1;chain(g,u,t=>{while(j<60&&pts[j][2]<t)j++;const A=pts[j-1],B=pts[j],e=cl((t-A[2])/(B[2]-A[2]||1));return[A[0]+(B[0]-A[0])*e,A[1]+(B[1]-A[1])*e,Math.atan2(B[1]-A[1],B[0]-A[0])]},on,.8*s)}}},
  /* 札1枚：影、面、暗がりの順。p.h: 壁からの高さ p.flip: 裏返り 0〜1 p.dark: 照明が落ちた分の暗さ。明かりは左上から当たるので、右へ行くほど少し暗い。透けさせるかわりに暗くする
     hot: 電気が当たった強さ（青白く照らされる）  on: 決まった札が前に出た度合い */
  show(g,p,hot,sprite,on=0){
    const h=p.h??1,u=cl(h)*1.6,j=Math.min(1,Math.floor(u)),q=cl(u-j),fire=wall==='furnace',dx=(fire?9:14)*h+3,dy=fire?-22*h-3:26*h+5, // 溶鉱炉は、下から火が照らすので影が上へ伸びる
      fl=p.flip??0,sy=Math.max(.03,Math.abs(cos(fl*Math.PI))),side=fl>.5?1:0;if(p.a<=.01)return;hot=Math.min(1,hot)*(1-on);
    const at=(f,x=0,y=0)=>{g.save();g.translate(p.x+x,p.y+y);if(p.r)g.rotate(p.r);g.scale(p.s,p.s*sy);f();g.restore()};
    if(h>=1)at(()=>g.drawImage(FAR,-W/2-120,-H/2-120),dx*p.s,dy*p.s);
    else for(const [i,a] of[[j,1-q],[j+1,q]])if(a>0)at(()=>{g.globalAlpha=a*(.74-.26*cl(h));g.drawImage(SH[i],-W/2-120,-H/2-120)},dx*p.s,dy*p.s);
    at(()=>{sprite(side);const d=Math.max(p.dark??0,(1-p.a)*.95,p.dim??0,(1-sy)*.55,cl((p.x-420)/1500)*.24*(1-on));if(d>0){g.globalAlpha=d;g.drawImage(veil,-W/2,-H/2)}
      if(fire){g.save();g.beginPath();g.roundRect(-W/2,-H/2,W,H,6);g.clip();const w=g.createLinearGradient(0,-H/2,-W*.12,H/2);w.addColorStop(0,'#9d9aa8');w.addColorStop(1,'#ffbd8c');g.globalAlpha=1;g.globalCompositeOperation='multiply';g.fillStyle=w;g.fillRect(-W/2,-H/2,W,H);g.restore()}
      if(on>0){ // 前に出た札：壁の明かりが落ちて下のほうが陰り、左右の回転灯がかすめる
        g.beginPath();g.roundRect(-W/2,-H/2,W,H,6);g.clip();const w=g.createLinearGradient(-W/2,-H/2,W*.2,H/2);w.addColorStop(0,'#fff6e8');w.addColorStop(.45,'#d9d5d2');w.addColorStop(1,'#7f828e');g.globalAlpha=on;g.globalCompositeOperation='multiply';g.fillStyle=w;g.fillRect(-W/2,-H/2,W,H);
        const o=g.createLinearGradient(-W/2,0,W/2,0),c=`rgba(255,130,20,${(.10+.42*swing).toFixed(3)})`;[[0,c],[.42,'rgba(255,130,20,0)'],[.58,'rgba(255,130,20,0)'],[1,c]].forEach(a=>o.addColorStop(...a));g.globalCompositeOperation='lighter';g.fillStyle=o;g.fillRect(-W/2,-H/2,W,H)}
      if(hot>.02){g.save();g.beginPath();g.roundRect(-W/2,-H/2,W,H,6);g.clip();g.globalCompositeOperation='lighter';g.globalAlpha=hot*.34;g.fillStyle='#5a86e8';g.fillRect(-W/2,-H/2,W,H);g.restore()}})},
  /* 火花：飛ぶ向きに伸びた線。冷えるほど 白→橙→赤 */
  sparks(g,p,u,sd,power=1,n=34){
    if(u<0||u>1.1)return;g.save();g.globalCompositeOperation='lighter';g.lineCap='round';const k=(1-u/.16);if(k>0){g.globalAlpha=k*Math.min(1,power*.7);const r=150*power;g.drawImage(LAMP,p.x-r,p.y-r,r*2,r*2);g.globalAlpha=1}
    for(let i=0;i<n*power*1.6;i++){const a=hash(sd+i*1.7)*TAU,v=(130+1050*hash(sd+i*2.9)*hash(sd+i*3.7))*Math.sqrt(power),L=1-u*(1+2.2*hash(sd+i*5.3));if(L<=0)continue;
      const e=Math.exp(-1.6*u),d=(1-e)/1.6,vx=cos(a)*v*e,vy=sin(a)*v*e+640*u,x=p.x+cos(a)*v*d,y=p.y+sin(a)*v*d+320*u*u,w=.7+1.5*hash(sd+i*7.1),c=Math.round(90+150*L);
      for(const [m,s] of[[w*5,`rgba(255,${Math.round(c*.6)},20,${.2*L})`],[w*(.6+L*.8),`rgba(255,${c},${Math.round(20+170*L*L)},${Math.min(1,L*1.6)})`]]){g.lineWidth=m;g.strokeStyle=s;g.beginPath();g.moveTo(x,y);g.lineTo(x-vx*.022,y-vy*.022);g.stroke()}}
    g.restore()},
  /* 力が抜けた札。壁に当たって音を立て、角をこすって火花を出しながら、ずり落ちる。磁石の上にある札は、磁石にじゃまされるので手前へ落ちる
     u: 力が抜けてからの秒数。もう見えないときは false を返す */
  fall(a,u,i,over,burst){
    const s=hash(i*3.3)<.5?-1:1,T=.085;
    if(Math.abs(a.x-CX)<350&&a.y<CY+60){const v=Math.max(0,u-.02);a.h=1+v*.5;a.y+=1500*v*v;a.r+=s*v*(.5+v*1.5);a.s*=1+v*.10;return a.y<1330}
    const v=u-T,k=cl(u/T);a.h=1-k*k;a.s*=1-.035*k;
    if(v>0){const b=Math.exp(-v*9)*Math.abs(sin(v*30));a.h=.18*b;const x0=a.x,y0=a.y,go=Math.max(0,v-.12),y=go<.18?90*go*go:2.9+32*(go-.18)+980*(go-.18)**2;a.y+=y;a.r+=s*(.05*out(cl(v/.12))+.34*io(cl((go-.05)/.55)))+sin(v*70)*.006*cl(go*8)*(1-cl(go));
      const cx=x=>x+s*W*.44,foot={x:cx(x0),y:y0+H*.44};over.push(()=>burst(foot,v,i*50+1,1.1));
      /* こすれる角から出続ける火花 */
      for(let j=0;j<7;j++){const t=.24+j*.085,g0=t-.12;if(v>t){const yy=g0<.18?90*g0*g0:2.9+32*(g0-.18)+980*(g0-.18)**2;if(y0+yy<1010)over.push(()=>burst({x:cx(x0),y:y0+yy+H*.42},v-t,i*50+j*9+7,.26))}}}
    return a.y<1240},
  clang(i,f){once('clang'+i,f+.085,()=>se('snap',.75,.56+.1*hash(i)))} // 壁に当たる音
};
