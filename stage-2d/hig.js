/* 磁台の二次元版・シンプル。磁砲のシンプルと同じ、平らな色の面と磁力線。磁石といっしょに磁力線も回る */
import {put,mark,drop,TAU,cl,mix,FONT} from '../kit/kit.js';
const RED='255,66,69',BLUE='0,145,255',DARK='#0a0b12';
/* 種別の色 [地, 文字]。磁砲のシンプルと同じ */
const TONE={wait:['#2c2c33','#fff'],atari:['#ffd600',DARK],futsuu:['#fff',DARK],hazure:['#4a4a53','#fff'],ng:['#e2262e','#fff'],up:['#ff9230',DARK]};
/* 磁石の2つの先を、赤の＋と青の−とみなした磁力の向き。長さの単位は磁石の半径 */
const PX=.72,PY=.98,force=(x,y)=>{const a=x+PX,b=x-PX,h=y-PY,p=(a*a+h*h)**-1.5,q=(b*b+h*h)**-1.5;return [a*p-b*q,h*(p-q)];};
const lines=[];
for(let k=0;k<15;k++){ // N の先から出て、S の先に入るまでをたどる
  const a=(10+k*16)*TAU/360,l=[];let x=-PX+Math.cos(a)*.2,y=PY+Math.sin(a)*.2;
  for(let i=0;i<900&&Math.hypot(x-PX,y-PY)>.2&&Math.hypot(x,y)<6;i++){l.push([x,y]);const [u,v]=force(x,y),m=Math.hypot(u,v),d=.025;x+=u/m*d;y+=v/m*d;}
  lines.push(l);
}
const tint=(x,a)=>{const u=cl(x/1.1+.5);return `rgba(${RED.split(',').map((v,i)=>Math.round(mix(+v,+BLUE.split(',')[i],u))).join()},${a})`;};
const SIZE=6.8; // 磁力線の絵の大きさ（磁石の半径の何倍か）
export default V=>{
  const {c,pic,round,label,half,stamp,U,PAD}=V;let bg='aurora';
  const field=r=>pic('f'+r,r*SIZE,r*SIZE,g=>{g.translate(r*SIZE/2,r*SIZE/2);g.scale(r,r);g.lineWidth=2.6/r;g.lineCap='butt';
    for(const l of lines)for(let i=0;i<l.length-4;i+=4){const [x,y]=l[i],[p,q]=l[i+4],a=cl((SIZE/2-Math.hypot(x,y))/1.5);if(a<=0)continue;g.strokeStyle=tint(x,.9*a);g.beginPath();g.moveTo(x,y);g.lineTo(p,q);g.stroke();}});
  /* 砂鉄：磁力の向きにそろう短い線。磁石の先に近いほど濃い */
  const sand=r=>pic('d'+r,r*SIZE,r*SIZE,g=>{g.translate(r*SIZE/2,r*SIZE/2);g.scale(r,r);g.lineWidth=2.8/r;g.lineCap='round';let s=11;const rnd=()=>(s=s*16807%2147483647)/2147483647;
    for(let i=0;i<3400;i++){const q=.25+(SIZE/2-.3)*Math.sqrt(rnd()),t=rnd()*TAU,x=Math.cos(t)*q,y=Math.sin(t)*q,n=Math.min(Math.hypot(x+PX,y-PY),Math.hypot(x-PX,y-PY)),a=cl(1.15-n/2.5)**1.3*cl((SIZE/2-q)*1.5);if(a<.03)continue;
      const [u,v]=force(x,y),m=Math.hypot(u,v),d=.05+.03*rnd();g.strokeStyle=tint(x,a);g.beginPath();g.moveTo(x-u/m*d,y-v/m*d);g.lineTo(x+u/m*d,y+v/m*d);g.stroke();}});
  return{
    rgb:{atari:'255,214,0',futsuu:'255,255,255',hazure:'142,142,152'},veil:'#16161b',wipe:true,stray:0,bolt:['#fff','',7],corner:()=>V.B.h*.22,
    dress(k){
      bg=k;const Q=window.TVBack,half=520;
      if(k==='aurora')drop(g=>{const o=document.createElement('canvas');Q.paint(o,'aurora');g.drawImage(o,0,0);},DARK);
      else if(k==='poles')drop(g=>[[0,half,'#3a0f14',RED],[half,1080-half,'#07233f',BLUE]].forEach(([y,h,b,rgb])=>{g.save();g.beginPath();g.rect(0,y,1920,h);g.clip();g.fillStyle=b;g.fillRect(0,0,1920,1080);g.fillStyle=`rgba(${rgb},.075)`;for(const r of [1080,740,440]){g.beginPath();g.arc(960,half,r,0,TAU);g.fill();}g.restore();}),DARK);
      else drop(null,DARK);
    },
    back(M,{on,t,fin}){
      if(bg==='poles'||fin>=1)return;const s=V.B.r*SIZE,run=on&&t<V.tm.stop?cl(t/.4):0;
      M.forEach(m=>stamp(bg==='dust'?sand(V.B.r):field(V.B.r),m.x,m.y,s,s,{s:m.k,sx:m.sx*(m.flip?-1:1),rot:m.rot,a:(bg==='dust'?mix(.75,1,run):mix(.42,.85,run)*mix(.6,1,m.line))*(1-fin)}));
    },
    plate(x,look,mood){
      const {w,h}=V.B,open=!!NAME[look],[b,f]=TONE[mood]||TONE[open?look:'wait'],r=h*.22,lh=open?h*.21:0;
      return pic(`p|${look}|${mood}|${x.type}|${x.genre}|${x.text}`,w+PAD*2,h+PAD*2,g=>{
        g.translate(PAD,PAD);round(g,-3,-3,w+6,h+6,r+3);g.fillStyle=DARK;g.fill();round(g,0,0,w,h,r);g.fillStyle=b;g.fill(); // 重なったときに、ふちが境目になる
        if(mood==='up'){round(g,-10,-10,w+20,h+20,r+10);g.strokeStyle='#ffd600';g.lineWidth=6;g.stroke();}
        if(open)label(g,x,w/2,h-lh*.88,lh*.8,w-r*1.6,f);
        const t=h*(open?.23:.12),e=h-(open?lh*1.4:h*.12);g.translate(w/2,(t+e)/2);put(g,look==='wait'?x.genre:x.text,w-36,e-t,h*.38,f);});
    },
    big(x){
      const {cw:w,ch:h}=V.B,[b,k]=TONE[x.type],f=cl(h*.15,20,32),p=Math.min(28,w*.06);
      return pic(`c|${x.type}|${x.genre}|${x.text}`,w,h,g=>{
        round(g,0,0,w,h,Math.min(44,h*.2));g.clip();g.fillStyle=b;g.fillRect(0,0,w,h);
        g.globalAlpha=.09;mark(g,x.type,w-Math.min(h*.36,w*.2),h*.74,Math.min(h*.55,w*.34),k);g.globalAlpha=1;
        label(g,x,p,f*1.25,f,w*.62-p,k,true);const t=f*2,e=h-Math.min(16,h*.07);g.translate(p,(t+e)/2);put(g,x.text,w-p*2,e-t,190,k,false,'left');});
    },
    magnet:(r,flip)=>pic(`m${r}${flip}`,r*3,r*3,g=>{
      g.translate(r*1.5,r*1.5);const n=[half(r,-1),half(r,1)],y=(U.y+U.leg)*r,red=`rgb(${RED})`,blue=`rgb(${BLUE})`;
      n.forEach((p,i)=>{g.save();g.clip(p);g.fillStyle=(i===0)!==flip?red:blue;g.fillRect(-r*1.5,-r*1.5,r*3,r*3);g.fillStyle='#fff';g.fillRect(-r*1.5,y,r*3,r);g.restore();});
      g.font=`900 ${r*.4}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';g.fillText(flip?'S':'N',-r*.72,y-r*.2);g.fillText(flip?'N':'S',r*.72,y-r*.2);
    }),
    tag:(name,w,h)=>pic(`n|${name}|${w}|${h}`,w,h,g=>{round(g,0,0,w,h,h/2);g.fillStyle=DARK;g.fill();round(g,4,4,w-8,h-8,h/2);g.fillStyle='#fff';g.fill();g.translate(w/2,h/2);put(g,name,w-h*.7,h*.86,h*.6,DARK,true);}),
    /* 火花は出さず、細い輪だけ */
    fx(e,u){if(e.life)return;const a=(e.a-u*1.7)*.8;if(a<=0)return;c.strokeStyle=`rgba(${e.rgb},${a})`;c.lineWidth=3;c.beginPath();c.arc(e.x,e.y,e.r+u*420*e.k,0,TAU);c.stroke();}
  };
};
const NAME={atari:1,futsuu:1,hazure:1};
