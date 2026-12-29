/* 磁浮の二次元版（全デザイン共通。写実の色と形は steel-2.js）。磁石・札・背景の色と形は、同じデザインの磁砲に合わせている（SKIN）。
   1920×1080 の平面に描く。決まり方の名前と時刻表は、三次元と共通（ways.js）。すべて「時刻 t の関数」なので、どの瞬間にも飛べる。
   5つの決まり方の動きと配置は、デザインで共通（WAY） */
import {drop,TAU,FONT,$,calm,cl,mix,out,io,rnd,put,se,once,pull,pullSound} from '../kit/kit.js';
import {hash,picker,table,toss,tossSound} from './ways.js';
const LOOK=window.TVDesign.get(),{SHAPES,fieldPath}=window.TVDesign,CX=960,sin=Math.sin,cos=Math.cos;
const HOT='110,190,255',path=n=>new Path2D(SHAPES[n][2]);
/* SHAPES の形を、中心 (0,0)・差し渡し size で描く */
const PATH={};function figure(g,n,size,f){const [w,h]=SHAPES[n],k=size/Math.max(w,h);g.save();g.scale(k,k);g.translate(-w/2,-h/2);f(PATH[n]??=path(n),k);g.restore()}
const box=(g,w,h,r)=>{g.beginPath();g.roundRect(-w/2,-h/2,w,h,r)};
/* 札の両側の電極（赤と青）。[太さ, 横に付けるときの長さ, 縦に付けるときの長さ, 札からの離れ, 角の丸み] */
const tabs=(g,K,ax)=>{if(!ax)return;const [w,l,m,o,r]=K.tab;[-1,1].forEach((s,i)=>{g.fillStyle=K.pole[i];g.beginPath();if(ax==='x')g.roundRect(s*(K.W/2+o)-w/2,-l/2,w,l,r);else g.roundRect(-m/2,s*(K.H/2+o)-w/2,m,w,r);g.fill()})};
/* いまの道筋を、[太さ, 色] の順に重ねてなぞる */
const trace=(g,l,s=1)=>l.forEach(([w,c])=>{g.lineWidth=w*s;g.strokeStyle=c;g.stroke()});
/* 二極の色面：境目を、磁石の中心に合わせる。棒磁石が横の「鎖」では、左右に分ける */
const halves=(key,y,f)=>g=>{if(key==='chain'){g.transform(0,1,1,0,0,0);f(g,1080,1920,165,960)}else f(g,1920,1080,960,key==='tower'?800:y)};
const letters=(g,R,size,a,b,font,dn,ds)=>{g.font=`900 ${size}px ${font}`;g.textAlign='center';g.textBaseline='middle';g.fillStyle=a;g.fillText('N',0,-R*dn);g.fillStyle=b;g.fillText('S',0,R*ds)};

/* ── デザインごとの色と形 ── W,H: 札の大きさ  y,R: 磁石の場所と半径  pole: 赤と青  tab: 電極  link: 輪のつなぎ目 [太さ, ふちの太さ, ふちの色]  veil: つながった札を沈める色
   post・floor: 柱と影  mag: 棒磁石 [赤, 青（上から下への色）, 角の丸み]  zap・flow: 電気と、つながったあとの流れ [[太さ, 色]]  plate: 札を描く（on＝決まったあと）  dress: 背景の動かない部分  back: 背景の動く部分（b＝選んだ背景）  disc: 円い磁石  dot: 飛び散る粒
   写実だけの部品（steel-2.js）… show: 札の描き方  sparks: 火花  fall: 落ち方  clang: 落ちた音  solid: 磁石が透けたり伸び縮みしたりしない
   rig: 塔・輪・鎖の磁石と支え */
const SKIN={steel:LOOK==='steel'&&(await import('./steel-2.js')).default,
original:{W:300,H:140,y:490,R:158,wave:'150,175,235',pole:['#ff4860','#3f86ff'],tab:[17,64,120,6.5,0],link:[16,26,'#0a1022'],veil:'#060912',post:'#8f97ab',floor:'rgba(0,0,0,.45)',
  mag:[[[0,'#f0465c'],[.3,'#c81f38'],[1,'#74091c']],[[0,'#4f86f2'],[.3,'#1f51d2'],[1,'#0c2a8c']],10],zap:[[34,'rgba(50,110,255,.2)'],[15,'rgba(80,165,255,.55)'],[5,'#ebf7ff']],flow:[[30,'rgba(60,130,255,.45)'],[8,'#f0f8ff']],
  plate(g,x,on,i,ax){const {W,H}=this;
    tabs(g,this,ax);
    const q=g.createLinearGradient(0,-H/2,0,H/2);(on?[[0,'#48699f'],[.14,'#1d3563'],[1,'#0c1a38']]:[[0,'#2f3547'],[.14,'#161c2b'],[1,'#0b0f19']]).forEach(a=>q.addColorStop(...a));
    box(g,W,H,6);g.shadowColor=on?`rgba(${HOT},.95)`:'rgba(60,110,235,.5)';g.shadowBlur=on?76:44;g.fillStyle=q;g.fill();g.shadowBlur=0;g.lineWidth=on?4:2.5;g.strokeStyle=on?'#e6f3ff':'rgba(120,150,210,.8)';g.stroke();
    put(g,x,W-34,H-30,62,on?'#fff':'#dbe5fb')},
  /* 砂鉄の模様は円い磁石のもの。棒磁石を使う塔と鎖では、スタジオにする */
  dress(b,key){if(b==='sand'&&WAY[key]?.studio)b='studio';drop(b==='plain'?null:`bg/${b}.webp`,'#04050a')},back(){},
  disc(g,R,glow){
    for(const [s,c] of [[-1,'255,50,70'],[1,'30,100,255']]){const h=g.createRadialGradient(0,s*R*.4,0,0,s*R*.4,R*1.8);h.addColorStop(0,`rgba(${c},${.16+glow*.3})`);h.addColorStop(1,`rgba(${c},0)`);g.fillStyle=h;g.fillRect(-R*2,s<0?-R*2.2:0,R*4,R*2.2)}
    const half=(s,c)=>{const q=g.createLinearGradient(0,-R,0,R);c.forEach(a=>q.addColorStop(...a));g.beginPath();g.arc(0,0,R,s<0?Math.PI:0,s<0?TAU:Math.PI);g.closePath();g.fillStyle=q;g.fill()};
    half(-1,[[0,'#f0465c'],[.28,'#b4142d'],[.5,'#5a0514']]);half(1,[[.5,'#3c5ac8'],[.72,'#143cc8'],[1,'#0c2496']]);
    g.fillStyle='rgba(215,223,245,.8)';g.fillRect(-R,-3,R*2,6);g.lineWidth=3;g.strokeStyle='rgba(190,200,238,.7)';g.beginPath();g.arc(0,0,R,0,TAU);g.stroke();
    letters(g,R,R*.42,'#ffc6cf','#a5d4ff',FONT,.44,.46)},
  dot(g,s,h){g.fillStyle=`rgb(${h<.4?'255,200,68':h<.7?'255,125,60':'255,242,205'})`;g.beginPath();g.arc(0,0,s,0,TAU);g.fill()}},

hig:{W:340,H:138,y:462,R:150,wave:'255,255,255',pole:['#ff4245','#0091ff'],tab:[16,62,120,3,8],link:[12,0,''],veil:'#0a0b12',post:'#3a3a44',floor:'rgba(0,0,0,.35)',
  mag:[[[0,'#ff4245'],[1,'#ff4245']],[[0,'#0091ff'],[1,'#0091ff']],30],zap:[[20,'rgba(120,190,255,.22)'],[9,'rgba(170,215,255,.6)'],[4,'#fff']],flow:[[7,'#fff']],
  plate(g,x,on,i,ax){tabs(g,this,ax);box(g,this.W,this.H,32);g.fillStyle=on?'#fff':'#2c2c32';g.fill();if(!on){g.lineWidth=2;g.strokeStyle='rgba(255,255,255,.16)';g.stroke()}put(g,x,this.W-44,this.H-32,60,on?'#0a0b12':'#fff')},
  dress(b,key){drop(b==='aurora'?g=>{const c=document.createElement('canvas');window.TVBack.paint(c,b);g.drawImage(c,0,0)}:b==='poles'?halves(key,this.y,(g,w,h,x,y)=>{
    for(const [t,e,c,n] of [[0,y,'#3a0f14','255,66,69'],[y,h-y,'#07233f','0,145,255']]){g.save();g.beginPath();g.rect(0,t,w,e);g.clip();g.fillStyle=c;g.fillRect(0,0,w,h);g.fillStyle=`rgba(${n},.075)`;for(const r of [960,660,390]){g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}g.restore()}}):null,'#0a0b12')},
  /* 磁力線は磁石といっしょに回る。横の棒磁石（鎖）では、Nの側からSの側へ弧をかける */
  back(g,rot,glow,b,key){if(b==='poles')return;const bar=key==='chain';if(b==='dust'){g.rotate(rot-(bar?Math.PI/2:0));g.globalAlpha=Math.min(1,.8+glow*.2);g.drawImage(window.TVBack.dust(),-1200,-1200);return}
    if(bar){g.rotate(-Math.PI/2);if(cos(rot)<0)g.scale(1,-1);rot=0}const q=g.createLinearGradient(0,-420,0,420);[[0,'255,66,69'],[.47,'255,66,69'],[.53,'0,145,255'],[1,'0,145,255']].forEach(([a,c])=>q.addColorStop(a,`rgb(${c})`));g.rotate(rot);g.globalAlpha=Math.min(1,.55+glow*.4);g.strokeStyle=q;g.lineWidth=2.5+glow*1.5;if(!bar){g.stroke(PATH.field??=new Path2D(fieldPath(this.R,[230,330,470,660,920,1300,1900,3000])));return}
    g.beginPath();for(let i=0;i<7;i++){const r=130+i*140;g.moveTo(-36,-r);g.ellipse(-36,0,r*.78,r,0,-Math.PI/2,Math.PI/2,true)}g.stroke()},
  disc(g,R){for(const [a,c] of [[Math.PI,'#ff4245'],[0,'#0091ff']]){g.fillStyle=c;g.beginPath();g.arc(0,0,R,a,a+Math.PI);g.closePath();g.fill()}letters(g,R,R*.54,'#fff','#fff',FONT,.46,.5)},
  dot(g,s,h){g.fillStyle=h<.45?'#fff':h<.75?'#ffd600':'#ff4245';g.beginPath();g.arc(0,0,s*.8,0,TAU);g.fill()}},

m3:{W:360,H:142,y:512,R:185,wave:'253,164,153',pole:['#914b43','#485e92'],tab:[26,72,140,4,13],link:[26,0,''],veil:'#fff0ee',post:'#e3b9b3',floor:'rgba(145,75,67,.16)',
  mag:[[[0,'#914b43'],[1,'#914b43']],[[0,'#485e92'],[1,'#485e92']],36],zap:[[26,'#3b0906'],[13,'#ffd968']],flow:[[13,'#ffd968']],
  SET:[['#fda499','#3b0906'],['#fadca3','#261a00'],['#adc3fe','#001946'],['#dcc5f7','#2a0d45'],['#b4f1b8','#00210a'],['#a6e3e4','#00272a']],
  plate(g,x,on,i,ax){tabs(g,this,ax);const [c,k]=this.SET[i%6];box(g,this.W,this.H,on?71:[48,71,24][i%3]);g.fillStyle=c;g.fill();put(g,x,this.W-54,this.H-28,58,k)},
  dress(b,key){drop(b==='shapes'?g=>{g.fillStyle='#fff8f7';g.fillRect(0,0,1920,1080);g.drawImage(window.TVBack.still(b,8),0,0)}:b==='poles'?halves(key,this.y,(g,w,h,x,y)=>{
    g.fillStyle='#d9e2ff';g.fillRect(0,0,w,h);g.beginPath();g.moveTo(0,0);g.lineTo(0,y);for(let i=0,s=-1;i<w;i+=60,s=-s)g.quadraticCurveTo(i+30,y+32*s,i+60,y);g.lineTo(w,0);g.fillStyle='#ffd3cd';g.fill()}):null,{cookie:'#fff0ee',poles:'#ffd3cd'}[b]||'#fff8f7')},
  back(g,rot,glow,b,key){if(b==='poles'&&key!=='chain'){g.rotate(rot/6);figure(g,'cookie',620,p=>{g.fillStyle='#fff8f7';g.fill(p)})}if(b==='cookie')[[2700,'#fff0ee'],[2150,'#fceae7'],[1640,'#ffe2de'],[1180,'#ffd3cd'],[760,'#fff8f7']].forEach(([s,c],i)=>{g.save();g.rotate(i*Math.PI/12+rot/6);figure(g,'cookie',s,p=>{g.fillStyle=c;g.fill(p)});g.restore()})},
  disc(g,R){figure(g,'cookie',R*2,p=>{g.clip(p);g.fillStyle='#914b43';g.fillRect(0,0,320,160);g.fillStyle='#485e92';g.fillRect(0,160,320,160)});letters(g,R,R*.54,'#fff','#fff',FONT,.46,.5)},
  dot(g,s,h){g.fillStyle=['#fda499','#fadca3','#adc3fe','#914b43','#b4f1b8'][Math.floor(h*5)];figure(g,['sunny','clover','pentagon','circle'][Math.floor(h*97)%4],s*3.4,p=>g.fill(p))}}
};
const K=SKIN[LOOK],{W,H}=K;

/* ── 決まり方ごとの配置 ── at(x,y,大きさ)
   orbit(u): 札が浮く楕円 [中心の y, 横の半径, 縦の半径, 札の大きさ]（u＝つながった数）  grab: 磁力反転で引き寄せられる場所  hero: 残った1枚を見せる場所
   stick(u): くっつく場所（u＝前に出た度合い）  lift: 磁力反転で弾かれて浮く場所  slot(k,m): k 番目がつながる場所（全部で m 枚）  seam(k,m): そのつなぎ目 */
const at=(x,y,s=1,r=0)=>({x,y,s,r,a:1}),blend=(p,q,u)=>({x:mix(p.x,q.x,u),y:mix(p.y,q.y,u),s:mix(p.s,q.s,u),r:mix(p.r,q.r,u),a:mix(p.a,q.a,u)});
const RX=335*W/300,RS=(225+(RX-335)*.6)/W; // 輪：横の半径と、つながった札の大きさ
const BAR=165,ROW=134; // 鎖：棒磁石の高さの中心と、段の間隔
const WAY={
drop:{mode:'fall',orbit:()=>[K.y,640,325,1],grab:()=>at(CX,K.y,1.2),hero:c=>at(CX,K.y+sin(c.k*1.7)*6,1.8)},
arc:{mode:'one',hop:true,orbit:()=>[K.y,650,330,1],stick:u=>at(CX,K.y,mix(1,1.8,u)),lift:()=>at(CX,K.y-30,2.1)},
tower:{mode:'one',studio:true,orbit:()=>[372,690,218,1],stick(u){const s=mix(1,1.95,u);return at(CX,this.top-H/2*s,s)},lift:()=>at(CX,330,1.35),
  park:[[-690,205],[690,205],[-690,365],[690,365],[-690,525],[690,525],[-690,685]]},
ring:{mode:'rest',ax:'x',orbit:()=>[K.y,725,365,.85],grab:()=>at(CX,K.y,1.15),hero:c=>at(CX,250+sin(c.k*1.7)*6,1.75),duel:s=>at(CX+s*700,K.y,.95-(W-300)/900),
  /* 輪の中心と大きさ。1枚が残ると、輪は下がって場所をあける */
  ringAt(){return[mix(K.y,662,this.u),mix(1,.92,this.u)]},th:(k,m,c)=>Math.PI/2+k*TAU/m-c*.1,
  on(a){const [y,s]=this.ringAt();return at(CX+cos(a)*RX*s,y+sin(a)*192*s,RS*s)},
  slot(k,m,c){return this.on(this.th(k,m,c))},seam(k,m,c){return k?this.on(this.th(k-.5,m,c)):at(CX,K.y)}},
chain:{mode:'rest',ax:'y',studio:true,orbit(u){const v=cl(u/3);return[mix(590,768,v),680,mix(225,112,v),mix(1,.86,v)]},grab:m=>at(CX,BAR+36+(m===1||m>2?ROW:0)+H/2+8),hero:c=>at(CX,745+sin(c.k*1.7)*6,1.7),duel:s=>at(CX+s*330,770,1),
  cell:(k,m)=>m<2?[0,0]:[[-1,0],[1,0],[0,0],[-1,1],[1,1],[-1,2],[1,2]][k], // [列, 段]
  seam(k,m,c){const [x,r]=this.cell(k,m);return at(CX+x*400+sin(c*1.25+x)*3*r,BAR+37+r*ROW)},
  slot(k,m,c){const s=this.seam(k,m,c);return at(s.x,s.y+ROW/2,.86,sin(c*1.25+this.cell(k,m)[0])*.008)}}
};

export default function(){
$('gl').hidden=true;$('gl').insertAdjacentHTML('afterend','<canvas id="flat"></canvas>');
const cv=$('flat'),g=cv.getContext('2d');
new ResizeObserver(()=>{const w=Math.round($('stage').clientWidth*Math.min(2,devicePixelRatio));cv.width=w;cv.height=w*9/16}).observe($('stage'));
const way=picker(()=>me.redo());
let bg='',key='',D=null,P=[],win=0,plan=null,start=0,now=0,where=at(CX,K.y); // where: 決まる札の、いまの場所
const pen=(x,y,f,s=1,r=0,a=1)=>{if(a<=.01)return;g.save();g.translate(x,y);if(r)g.rotate(r);if(s!==1)g.scale(s,s);g.globalAlpha=a;f();g.restore()};

/* ── 札。1枚ずつ別の canvas に描いておく ── */
const PAD=60,RES=K.res||2,sprite=(text,on,i,bare,type)=>{const c=document.createElement('canvas'),x=c.getContext('2d');c.width=(W+PAD*2)*RES;c.height=(H+PAD*2)*RES;x.scale(RES,RES);x.translate(W/2+PAD,H/2+PAD);K.plate(x,text,on,i,bare?'':D.ax,type);return c};
function show(i,p,on=0,lit=0){ // on: 決まったあとの見た目に変わる度合い  lit: 決まった札が前に出た度合い（写実だけが使う）  p.dim: 暗くする度合い  p.bare: 電極を描かない（輪でつながったあとは、輪が電極になる）
  P[i].at=p;if(LOOK==='hig')on=cl((on-.4)/.2); // 黒地に白字と白地に黒字が半々に重なると読めないので、すぐに入れ替える
  const o=P[i],face=k=>g.drawImage(o.pic[k+(p.bare?2:0)]??=sprite(o.text,k,i,p.bare,o.type),-W/2-PAD,-H/2-PAD,W+PAD*2,H+PAD*2),pic=(k,a)=>pen(p.x,p.y,()=>face(k),p.s,p.r,a);
  if(K.show)return K.show(g,p,on,face,lit);
  pic(0,p.a);if(on>0)pic(1,p.a*on);if(p.dim>0)pen(p.x,p.y,()=>{g.fillStyle=K.veil;box(g,W+4,H+4,LOOK==='m3'?[48,71,24][i%3]:LOOK==='hig'?33:6);g.fill()},p.s,p.r,p.dim);
}
const write=(i,x)=>{const o=P[i];if(o.text!==x.text){o.text=x.text;o.type=x.type;o.pic=[]}};

/* ── 電気・火花・波 ── */
const light=()=>{if(LOOK==='original'||K.solid)g.globalCompositeOperation='lighter'}; // レガシーと写実は、光を足し合わせる
function bolt(a,b,k,sd){
  if(k<=.02)return;const pop=LOOK==='m3',n=pop?6:11,L=Math.hypot(b.x-a.x,b.y-a.y)||1,am=Math.min(44,L*(pop?.2:.14)),fr=Math.floor(now*(pop?11:20))*7.3+sd*31.7,l=[];
  for(let i=0;i<=n;i++){const u=i/n,o=(hash(fr+i*3.1)-.5)*2*am*(i&&i<n?sin(u*Math.PI)**.6:0);l.push([mix(a.x,b.x,u)-(b.y-a.y)/L*o,mix(a.y,b.y,u)+(b.x-a.x)/L*o])}
  g.save();light();g.globalAlpha=Math.min(1,k);g.lineJoin=g.lineCap='round';g.beginPath();l.forEach(q=>g.lineTo(...q));trace(g,K.zap);
  g.restore();flare(a,70,k*.7);flare(b,95,k*.8);
}
const lamp=document.createElement('canvas');lamp.width=lamp.height=256;{const x=lamp.getContext('2d'),q=x.createRadialGradient(128,128,0,128,128,128);[[0,'rgba(255,255,255,1)'],[.16,'rgba(180,222,255,.8)'],[.45,'rgba(60,130,255,.25)'],[1,'rgba(20,60,200,0)']].forEach(a=>q.addColorStop(...a));x.fillStyle=q;x.fillRect(0,0,256,256)}
const flare=(p,r,k)=>{if(k<=.01||LOOK==='m3')return;g.save();g.globalCompositeOperation='lighter';g.globalAlpha=Math.min(1,k*(LOOK==='hig'?.55:1));g.drawImage(lamp,p.x-r,p.y-r,r*2,r*2);g.restore()};
/* u: くっついた（弾けた）ときからの秒数。力が抜けて落ちるときは n を減らす */
function burst(p,u,sd,power=1,n=34){
  if(K.sparks)return K.sparks(g,p,u,sd,power,n);
  const life=LOOK==='m3'?1.15:.85;if(u<0||u>life)return;if(LOOK==='original')flare(p,(170+u*700)*power,(1-u/life)**3);
  for(let i=0;i<n*power;i++){const a=hash(sd+i*1.7)*TAU,v=(240+760*hash(sd+i*2.9))*power,h=hash(sd+i*5.3),d=(1-Math.exp(-2.6*u))/2.6;pen(p.x+cos(a)*v*d,p.y+sin(a)*v*d+430*u*u,()=>K.dot(g,(4+7*h)*(1-u/life*.6),h),1,u*(h-.5)*9,1-u/life)}
}
function ring(x,y,r,k,w){if(k<=.01||!K.wave)return;g.save();g.translate(x,y);g.strokeStyle=`rgba(${K.wave},${k})`;if(LOOK==='m3')figure(g,'cookie',r*2,(p,s)=>{g.lineWidth=w*3/s;g.stroke(p)});else{g.lineWidth=w;g.beginPath();g.arc(0,0,r,0,TAU);g.stroke()}g.restore()}

/* ── 磁石 ── 棒磁石の裏返しは、縮んで開くと色が入れ替わる */
function disc(x,y,R,rot,glow,a=1,on=0,v=0){pen(x,y,()=>K.disc(g,R,glow,rot,on,v),1,rot,a)}
function bar(x,y,w,h,roll,tall){
  const c=cos(roll),q=c<0,e=K.mag[2],old=LOOK==='original',k=Math.max(.02,Math.abs(c)),half=(s,red)=>{const G=tall?g.createLinearGradient(-w/2,0,w/2,0):g.createLinearGradient(0,-h/2,0,h/2);K.mag[red?0:1].forEach(a=>G.addColorStop(...a));g.fillStyle=G;
    g.beginPath();if(tall)g.roundRect(-w/2,s<0?-h/2:0,w,h/2,s<0?[e,e,0,0]:[0,0,e,e]);else g.roundRect(s<0?-w/2:0,-h/2,w/2,h,s<0?[e,0,0,e]:[0,e,e,0]);g.fill();
    g.font=`900 ${tall?74:58}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillStyle=old?red?'#ffd3da':'#c3e0ff':'#fff';g.fillText(red?'N':'S',tall?0:s*w/4,(tall?s*h/4:0)+3)};
  g.save();g.translate(x,y);g.scale(tall?1:k,tall?k:1);if(old){g.shadowColor='rgba(90,130,255,.55)';g.shadowBlur=36;box(g,w-4,h-4,10);g.fillStyle='#223';g.fill();g.shadowBlur=0}half(-1,!q);half(1,q);if(!old){g.restore();return}
  g.fillStyle='rgba(225,232,250,.85)';tall?g.fillRect(-w/2,-2,w,4):g.fillRect(-2,-h/2,4,h);g.lineWidth=3;g.strokeStyle='rgba(200,210,240,.65)';box(g,w,h,10);g.stroke();g.restore();
}

/* ── 1コマを描く。t は SPIN からの秒数（回す前は -1）、k0 は SPIN したときの時計 ── */
function draw(t,k0){
  const p=plan,run=t>=0&&!!p,tt=run?t:0,n=P.length,m=n-1,k=k0+tt,mode=D.mode,one=mode==='one',end=p?.end??99,fin=p?.fin??99,c={k};now=k;
  const v=p?.up?tt-end:-1,q=v>0?(one?toss:pull)(v):null,roll=q?.roll??0;write(win,q?.up?p.up:P[win].x);
  g.setTransform(cv.width/1920,0,0,cv.width/1920,0,0);g.clearRect(0,0,1920,1080);

  /* 浮いている札の場所。1枚抜けるたびに、残りの札が間をつめて並び直す */
  const links=x=>mode==='rest'&&run?p.J.reduce((s,j)=>s+io(cl((x-j+.4)/.6)),0):0;
  const gone=i=>!run||one||i===win?1e9:mode==='rest'?p.J[p.order.indexOf(i)]-.4:p.falls[i],share=(i,x)=>1-io(cl((x-gone(i))/.6));
  const angle=(i,x)=>{let a=0,s=0;P.forEach((_,j)=>{const w=share(j,x);a+=j<i?w:j===i?w/2:0;s+=w});return -Math.PI/2+(run?p.spin*out(cl(x/(end+.6))):0)+(k0+x)*.12+a/s*TAU};
  const orbit=(i,x)=>{const a=angle(i,x),[y,rx,ry,s]=D.orbit(links(x)),h=P[i].h;return at(CX+cos(a)*rx,y+sin(a)*ry+sin((k0+x)*1.7+h)*9,s,sin((k0+x)*1.3+h*2)*.022)};

  /* 磁石の動き。near: 引き寄せる強さ  hit: くっついた衝撃  rot: 回転（止まるときは N が上） */
  const bump=h=>{const u=(tt-h.t)/h.d;return u<=0||u>=1?0:u<.62?(u/.62)**1.7*h.k:h.k*(1-out((u-.62)/.38))};
  let near=0,hit=0;const hits=run?[...(one?[end]:mode==='rest'?p.J:[]),...(q?[end+(one?2.22:1)]:[])]:[];hits.forEach(h=>{if(tt>=h)hit=Math.max(hit,Math.exp(-(tt-h)*6))});
  if(run&&one){p.tease.forEach(h=>near=Math.max(near,bump(h)));near=Math.max(near,cl((tt-end+.5)/.5)*(1-cl((tt-end)/.3)))}
  const spun=x=>run?TAU*Math.max(2,Math.round(end*.45))*out(cl(x/end)):0,rot=sin(k*.8)*.03*(1-cl(tt))+spun(tt)+roll,front=run?io(cl((tt-fin-.2)/.9)):0,glow=Math.max(hit,near*.7),pulse=1+hit*.05;
  const quake=calm.matches?0:hit*(tt>=end?9:3);if(quake>.3)g.translate(sin(tt*71)*quake,cos(tt*83)*quake);
  D.u=front;D.top=690-near*26-front*165;const home=key==='ring'?D.ringAt()[0]:K.y;
  /* 背景の動く部分は、磁石を中心に置く。棒磁石は回らないので、裏返るときだけ向きが変わる */
  const mag=key==='tower'?D.top+110:key==='chain'?BAR:home;pen(CX,mag,()=>K.back(g,D.studio&&(LOOK==='hig'||bg==='dust')?roll:rot,glow,bg,key,front,k,mag),LOOK==='hig'&&key==='ring'?92/K.R*D.ringAt()[1]:1);
  const fade=run&&mode==='fall'&&!K.solid?mix(1,.5,front):1;
  /* 磁石から出る、反発の波 */
  if(!D.studio||LOOK!=='original'&&key==='tower')for(let i=0;i<3;i++){const u=(k*(run&&tt<end?.6:.32)+i/3)%1;ring(CX,mag,(key==='ring'?92:K.R)*(1.02+u*.75),.42*(1-u)*cl(u*8)*fade,3)}
  /* 札を浮かせている力の線。力が抜けると消える */
  const force=(i,a,x)=>{if(LOOK!=='original'||x<=.02)return;const s=key==='chain'?at(cl(a.x,CX-520,CX+520),BAR+36):key==='tower'?at(CX+cl((a.x-CX)*.2,-130,130),D.top):at(CX,home),red=key==='chain'?a.x<CX:a.y<s.y;
    g.save();g.setLineDash([12,16]);g.lineDashOffset=-(k*46)%28;g.lineWidth=3.2;g.strokeStyle=`rgba(${red!==(roll>1.5&&roll<4.7)?'255,95,115':'80,145,255'},${(.62+.14*sin(k*3+i))*x})`;g.beginPath();g.moveTo(s.x,s.y);g.lineTo(a.x,a.y);g.stroke();g.restore()};

  const S=[],put1=(i,a,z=0,on=0)=>S.push({i,a,z,on}),over=[],arcs=[]; // 札は、z の小さい順に描く。arcs（電気）は札より奥、over（火花）は手前
  const zap=(from,to,pw,sd)=>arcs.push(()=>bolt(from,to,pw*(.72+.28*hash(Math.floor(now*20)+sd)),sd));
  const grab=a=>{if(q&&tt<fin){const s=q.k;a=blend(a,D.grab(m),s);a.y-=q.lift*110;a.r+=q.spin+q.shake;a.x=CX+(a.x-CX)*q.near}return a};
  const hero=(a,from)=>{const u=cl((tt-fin-from)/.8);return u>0?blend(a,D.hero(c),io(u)):a},lit=run?cl((tt-fin-.2)/.35):0;
  const turn=(a,o)=>{if(K.show&&o.type!=='futsuu')a.flip=io(cl((tt-fin-.55)/.55))}; // 写実：決まった札が裏返り、種別の色の面を見せる
  let mine; // 決まる札の場所
  if(!run)P.forEach((_,i)=>{const a=orbit(i,0);force(i,a,1);put1(i,a);if(i===win)mine=a});
  else if(one){
    const st=D.stick(front),hop=p.hops.filter(h=>tt>=h.t).at(-1),pullIn=cl((tt-end+.5)/.5),after=cl((tt-end)/.9),aside=io(cl((tt-end+.55)/.6)),src=a=>{if(key==='tower')return at(CX,D.top);const l=Math.hypot(a.x-CX,a.y-K.y)||1;return at(CX+(a.x-CX)/l*K.R,K.y+(a.y-K.y)/l*K.R)},rim=a=>key==='tower'?at(a.x,a.y+H/2*a.s):(()=>{const x=CX-a.x,y=K.y-a.y,s=Math.min(W/2/Math.max(1,Math.abs(x)),H/2/Math.max(1,Math.abs(y)),1);return at(a.x+x*s,a.y+y*s)})();
    P.forEach((o,i)=>{let a=orbit(i,tt),z=0,f=1;
      if(i===win){
        if(hop?.i===i&&tt<end)a=blend(a,st,.1*(1-pullIn));a=tt>=end?st:blend(a,st,pullIn**2.4);z=9;f=1-pullIn;
        if(q&&tt<fin){a=blend(st,D.lift(),q.k);a.y+=sin(v*9)*6*q.k;a.r=q.spin;if(v>1.7&&v<2.24)zap(src(a),rim(a),1,i)}
        if(tt>end-.62&&tt<end+.05)zap(src(a),rim(a),1,i);
        mine=a;put1(i,a,z,Math.max(lit,hop?.i===i&&tt<end?.75:0,cl((tt-end)/.1)*(q&&tt<fin?.6:1)));if(K.show){turn(a,o);if(key==='arc')a.h=1-.6*pullIn+(q?.6*q.k:0)}if(tt<end)force(i,a,f);return}
      const h=p.tease.find(h=>h.i===i&&tt>h.t&&tt<h.t+h.d);let on=0;
      if(h){const b=bump(h),u=(tt-h.t)/h.d;a=blend(a,st,b);z=5;if(u<.66)zap(src(a),rim(a),cl(u*4)*(.55+.45*b),i)}
      if(hop?.i===i&&tt<p.hops.at(-1).t){const u=cl((tt-hop.t)/.12);a=blend(a,st,.09*u);zap(src(a),rim(a),1,i);on=.75*u;z=5}
      if(D.park&&aside>0){p.park??=(()=>{const l=p.order.map(j=>[j,orbit(j,end)]),r=[];for(const [x,y] of D.park){l.sort((a,b)=>Math.hypot(a[1].x-CX-x,a[1].y-y)-Math.hypot(b[1].x-CX-x,b[1].y-y));if(l.length)r[l.shift()[0]]=[x,y]}return r})();const [x,y]=p.park[i];a=blend(a,at(CX+x,y+sin(k*1.7+o.h)*6,.85),aside)}
      force(i,a,1-after);a.a=mix(1,.4,after);put1(i,a,z,on)});
    over.push(()=>{if(tt<end)return;const w=key==='tower'?at(CX,D.top):st;burst(w,tt-end,3,1.4);if(v>2.22)burst(w,v-2.22,9,1.4)});
  }else if(mode==='rest'){
    const J=p.J,du=io(cl((tt-p.duel)/.6)),flip=Math.floor((tt-p.duel)/.36)%2,duel=m>0&&tt>p.duel+.25&&tt<end-.5,done=cl((tt-end)/.5),pinch=.12+.05*sin(tt*40),last=p.order[m-1],side=m?(p.side??=Math.sign(Math.round(D.slot(m-1,m,k0+end).x-CX))||Math.sign(orbit(last,p.duel).x-CX)||1):1,
      faceOff=(a,s,i)=>{const d=D.duel(s);d.y+=sin(k*1.7+s)*9;const swap=(orbit(i,p.duel).x-CX)*s<0;a=blend(a,d,du);if(swap)a.y+=sin(du*Math.PI)*s*side*(key==='ring'?-320:-85);a.y=cl(a.y,(H/2+14)*a.s,948-(H/2+10)*a.s);return a};
    p.order.forEach((i,r)=>{const j=J[r],sl=D.slot(r,m,k),seam=D.seam(r,m,k);
      if(tt>=j){const e=Math.exp(-(tt-j)*9);sl.y+=sin((tt-j)*60)*7*e;sl.dim=.42*done;sl.bare=key==='ring'&&!K.rig;put1(i,sl,1,.8*e);return}
      let a=orbit(i,Math.min(tt,j-.4));if(r===m-1){a=faceOff(a,side,i);if(duel&&!flip)a=blend(a,sl,pinch)}
      const u=cl((tt-j+.4)/.4);if(u>0)a=blend(a,sl,u**2.2);force(i,a,1-u);put1(i,a,3+u,u*.7);
      const w=r===m-1&&duel&&!flip;if(tt>j-.72||w)zap(seam,key==='chain'?at(a.x,a.y-H/2*a.s):at(a.x,a.y),tt<j-.72?.9:cl((tt-j+.72)/.15),r+3)});
    let a=orbit(win,tt);if(m){a=faceOff(a,-side,win);if(duel&&flip){a=blend(a,D.slot(m-1,m,k),pinch);zap(D.seam(m-1,m,k),key==='chain'?at(a.x,a.y-H/2*a.s):a,.9,77)}}
    if(tt>end)a.y-=60*sin(cl((tt-end)/.4)*Math.PI)*(1-front);
    a=hero(grab(a),.3);turn(a,P[win]);force(win,a,1-lit);mine=a;put1(win,a,9,lit);
    if(q&&v>.45&&v<1.7)zap(key==='chain'?at(CX,D.grab(m).y-H/2-8):at(CX,home),key==='chain'?at(a.x,a.y-H/2*a.s):a,cl((v-.45)/.15),60);
    /* つながった所：火花のあと光り続け、全部つながると電気が流れる */
    over.push(()=>{J.forEach((j,r)=>{if(tt<j)return;const s=D.seam(r,m,k);burst(s,tt-j,r*40,r===m-1?1.3:.7);if(r||key==='chain')flare(s,(52+7*sin(k*11+r*2))*(K.solid?.62:1),.85*(K.solid&&key==='chain'&&D.cell(r,m)[1]===0&&D.cell(r,m)[0]?cl(Math.abs(cos(roll))*4-3):1))});
      if(m&&key==='ring'&&done>0)flare(D.seam(m,m,k),K.solid?36:60,.9*done);if(q)burst(D.grab(m),v-1,31)});
  }else{ // 力が抜けた札から、レガシーは落ち、シンプルは沈んで消え、ポップは弾ける
    const left=1+p.order.filter(i=>tt<p.falls[i]).length,duel=left===2?tt-(m>1?p.falls[p.order[m-2]]:3):0;
    P.forEach((o,i)=>{const w=i===win,f=w?1e9:p.falls[i],pre=cl((Math.min(tt,f)-f+.45)/.45);if(K.clang&&!w)K.clang(i,f);let a=orbit(i,Math.min(tt,f)),z=2;
      if(pre>0){a.y+=pre*22;a.r+=sin(tt*46)*.035*pre;if(LOOK==='hig')a.a=mix(1,.6,pre);if(LOOK==='m3')a.s*=1+pre*.12}
      if(duel>0&&tt<=f){const u=cl(duel/.3);a.y+=sin(duel*5.2+(w?0:Math.PI))*26*u;a.r+=sin(duel*9+(w?0:2))*.05*u}
      if(tt>f){const u=tt-f;z=1;
        if(K.fall){a.dark=front*.55;if(!K.fall(a,u,i,over,burst))return}
        else if(LOOK==='original'){a.y+=1350*u*u;a.r+=(i%2?1:-1)*u*1.1;a.a=mix(1,.6,cl(u*2));if(u>1)return}
        else if(LOOK==='hig'){if(u>1)return;a.y+=io(u)*150;a.s=1-.12*u;a.a=.6*(1-u)}
        else{over.push(()=>burst(a,u,i*50,1,24));if(u<.09){a.s*=1.12+u*3;a.a=1-u/.09}else a.a=0;once('pop'+i,f,()=>se('snap',.6,rnd(1.05,1.4)))}}
      else force(i,a,w?1-lit:1-pre*.8);
      if(w){mine=a=hero(grab(a),.35);turn(a,o)}put1(i,a,w?9:z,w?lit:0)});
    if(q)over.push(()=>burst(D.grab(),v-1,31,1.2));if(LOOK==='m3')over.push(()=>burst(at(CX,K.y),tt-fin-.95,71,1.7));
  }

  /* 磁石 → 電気 → 札 → 火花 の順に重ねる */
  const flow=run&&m&&mode==='rest'?cl((tt-end-.1)/.4):0; // 全部つながったあと、電気が流れる度合い
  if(K.rig&&(D.studio||key==='ring')){
    K.rig(g,key,{y:mag,s:key==='ring'?D.ringAt()[1]:1,rot,roll,glow,hit,front,k,v:rot-roll-spun(tt-.016),pulse,links:run&&key==='ring'?p.order.map((_,r)=>[D.th(r,m,k),Math.PI/m*out(cl((tt-p.J[r]+.12)/.25))]):[],RX});
    if(flow>0)for(let r=0;r<m;r++){const f=Math.floor(k*9)+r*7.7;if(hash(f)<.5)continue;if(key==='ring')arcs.push(()=>bolt(D.seam(r||m,m,k),D.seam(r+1,m,k),.8*flow*hash(f+3),r+200));else{const s=D.seam(r,m,k),x=s.x+(hash(f+5)<.5?-1:1)*W*.44;arcs.push(()=>bolt(at(x,s.y),at(x,s.y+ROW),.8*flow*hash(f+3),r+200))}}
  }else if(key==='tower'){const y=D.top+110;g.fillStyle=K.post;if(y+110<905)g.fillRect(CX-105,y+100,210,905-y-100);g.fillStyle=K.floor;g.beginPath();g.ellipse(CX,908,215,24,0,0,TAU);g.fill();bar(CX,y,300,220*pulse,roll,true)}
  else if(key==='chain'){g.fillStyle=K.post;for(const x of [-430,430])g.fillRect(CX+x-5,0,10,BAR-30);bar(CX,BAR-hit*5,1120,72,roll,false)}
  else if(key==='ring'){const s=D.ringAt()[1];disc(CX,home,92*s*pulse,rot,glow);
    /* 札の両側の電極が、輪にそって伸びて、となりの札とつながる */
    p?.order.forEach((_,r)=>{const u=out(cl((tt-p.J[r]+.12)/.25));if(!run||u<=0)return;const a=D.th(r,m,k),d=Math.PI/m*u;for(const [x,c0] of [[-1,K.pole[0]],[1,K.pole[1]]]){g.beginPath();g.ellipse(CX,home,RX*s,192*s,0,a,a+x*d,x<0);trace(g,[[K.link[1],K.link[2]],[K.link[0],c0]].filter(l=>l[0]),s)}});
    if(flow>0){g.save();light();g.globalAlpha=flow;g.setLineDash(LOOK==='m3'?[.1,46]:[70,90]);g.lineDashOffset=-k*620;g.lineCap='round';g.beginPath();g.ellipse(CX,home,RX*s,192*s,0,0,TAU);trace(g,K.flow,s);g.restore()}}
  else disc(CX,K.y,K.solid?K.R:K.R*pulse*mix(1,key==='arc'?1.45:1,front),rot,glow,fade,front,rot-roll-spun(tt-.016));
  hits.forEach(h=>{const u=tt-h;if(u>=0&&u<.7)ring(CX,D.studio?(key==='tower'?D.top:BAR):home,K.R+u*1000,.6*(1-u/.7),5)});
  arcs.forEach(f=>f());S.sort((a,b)=>a.z-b.z).forEach(s=>show(s.i,s.a,s.on,s.i===win?lit:0));
  if(key==='chain'&&flow>0&&!K.rig){const low={};p.order.forEach((_,r)=>{const [x,y]=D.cell(r,m);low[x]=Math.max(low[x]??0,y+1)});g.save();light();g.globalAlpha=flow;g.setLineDash(LOOK==='m3'?[.1,38]:[46,60]);g.lineDashOffset=-k*420;g.lineCap='round';for(const x in low)for(const s of [-1,1]){g.beginPath();g.moveTo(CX+x*400+s*W*.46,BAR+36);g.lineTo(CX+x*400+s*W*.46,BAR+30+low[x]*ROW);trace(g,K.flow,.7)}g.restore()}
  over.forEach(f=>f());where=mine;
  if(run){p.ev.forEach(([t,...a],i)=>once('ev'+i,t,()=>se(...a)));if(p.up)(one?tossSound:pullSound)(end)}
}

const rect=p=>({x:(p.x-W/2*p.s)/1920,y:(p.y-H/2*p.s)/1080,w:W*p.s/1920,h:H*p.s/1080});
const me={redo(){}, // redo: 並べ直す（float.html が入れる）
  opts:[way.opt],dress(b=bg){bg=b;K.dress(b,key,()=>P.forEach(o=>o.pic=[]))},
  build(items,w){const old=key;key=way.next(key);D=WAY[key];if(old!==key)me.dress();P=items.map(x=>({x,text:x.text,type:x.type,pic:[],h:rnd(0,9)}));win=w;plan=null},
  plan(p){plan=table({mode:D.mode,hop:D.hop,n:P.length,win,start},p);return plan.show},
  step({t,clock,state}){if(state==='idle'){start=clock;draw(-1,clock)}else draw(calm.matches?Math.min(t,plan.show):t,start)},
  spot:()=>rect(where),look:()=>({key,plan,win,spots:P.map(o=>o.at&&{...rect(o.at),r:o.at.r,a:o.at.a})})}; // look: 確認用
return me;
}
