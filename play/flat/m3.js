/* 磁遊の二次元・ポップ。形の違う磁石と札。火花は紙吹雪、輪は波打ち、光は花の形の色面で見せる。色は三次元（../m3.js）と同じ */
import {put,drop,TAU,cl,back as over} from '../../kit/kit.js';
import {round,text,low,kind,letters,SIZE} from '../flat.js';
import {shape} from '../../stage-2d/m3.js';
const {W,H,R,BX,NX}=SIZE,DARK='#3b0906',CREAM='#fff8f7',SHADE='rgba(143,74,66,.22)',FORM=['cookie','clover','sunny','pentagon','gem','softburst'],BITS=['sunny','circle','square','clover','pentagon'];
const KIND={limit:['#a2416f',.2],clear:['#2f7355',.5],time:['#485c92',.34]},FACE={atari:['#ffd34f',DARK],futsuu:[CREAM,DARK],hazure:['#7a6361',CREAM]};
export default ()=>{let bg='shapes';const COLOR=['#ff8f80','#9db8ff','#ffd34f','#8fdba4','#fff8f7','#d3b0ff'],k=x=>KIND[x.kind]||['#7a4f94',.3];
  return {pop:true,spin:true,COLOR,PARTY:['#ffd34f',CREAM,'#8fa9ee','#e2675b','#7cc994'],NS:['#f2776a','#7f9cf0'],fade:0,grow:u=>over(cl(u/.5))*(1-cl((u-.55)/.45)),ink:()=>DARK,
    dress(b){bg=b;if(b==='poles')drop(g=>{const y=530;g.fillStyle='#c3d3ff';g.fillRect(0,0,1920,1080);g.beginPath();g.moveTo(0,0);g.lineTo(0,y);for(let x=0,s=-1;x<1920;x+=120,s=-s)g.quadraticCurveTo(x+60,y+64*s,x+120,y);g.lineTo(1920,0);g.fillStyle='#ffc2ba';g.fill()},'#ffc2ba');else drop(null,{cookie:'#fff0ee',none:'#ffe2de'}[b]||'#ffd3cd')},
    bg(g,t){
      if(bg==='shapes')[['softburst',1710,'#ffc2ba',960,560,.03],['clover',430,'#b7c9ff',130,190,-.05],['sunny',400,'#ffdf8c',1800,170,.06],['pentagon',380,'#b9ecc4',1780,930,-.04],['cookie',420,'#ffa79b',130,960,.05]].forEach(([n,s,c,x,y,v])=>shape(g,n,x,y,s,c,.1+t*v));
      if(bg==='cookie')[[2700,'#ffe9e6'],[2260,'#ffdcd7'],[1900,'#ffcdc6'],[1520,'#ffbdb5']].forEach(([s,c],i)=>shape(g,'cookie',960,530,s,c,i*TAU/24+t*.05));},
    board(g){const [x,y,w,h]=BX;g.fillStyle=SHADE;round(g,x+8,y+14,w,h,64);g.fill();g.fillStyle=CREAM;round(g,x,y,w,h,64);g.fill();g.fillStyle='#ffb3a8';round(g,x+18,y+18,w-36,h-36,48);g.fill()},
    strip(g,flip){const w=NX[2],h=NX[3],m=h/2;round(g,0,0,w,h,56);g.clip();g.fillStyle=flip?'#f2776a':'#7f9cf0';g.fillRect(0,0,w,h);g.fillStyle=flip?'#7f9cf0':'#f2776a';g.beginPath();g.moveTo(0,0);g.lineTo(0,m);for(let x=0,s=-1;x<w;x+=68,s=-s)g.quadraticCurveTo(x+34,m+32*s,x+68,m);g.lineTo(w+68,0);g.fill();g.globalAlpha=.5;letters(g,flip,84,CREAM)},
    back(g,x){const [c,q]=k(x),r=H*q;g.fillStyle=CREAM;round(g,-W/2-6,-H/2-6,W+12,H+12,r+6);g.fill();g.fillStyle=c;round(g,-W/2,-H/2,W,H,r);g.fill();kind(g,x,CREAM,17)},
    front(g,x){const [b,f]=FACE[x.type],r=H*k(x)[1];g.fillStyle=x.type==='futsuu'?'#e2675b':CREAM;round(g,-W/2-6,-H/2-6,W+12,H+12,r+6);g.fill();g.fillStyle=b;round(g,-W/2,-H/2,W,H,r);g.fill();text(g,x.text,0,-H*.1,W*(x.kind==='clear'?.8:.88),H*.6,H*.44,f);low(g,x,H*.33,H*.17,W*.74,f)},
    puck(g,i){const n=FORM[i];shape(g,n,5,8,R*2.36,SHADE);shape(g,n,0,0,R*2.36,i===4?'#8f4a42':CREAM);shape(g,n,0,0,R*2.1,COLOR[i])},
    trail(g,l,i){g.save();g.globalAlpha=.62;g.fillStyle=COLOR[i];for(let j=7;j>=0;j--){const p=l[Math.min(l.length-1,3+j*3)];g.beginPath();g.arc(...p,R*.62*(1-j/8)**.8,0,TAU);g.fill()}g.restore()},
    ring(g,x,y,r,c,a){g.save();g.globalAlpha=Math.min(1,a*1.6);g.translate(x,y);g.lineWidth=13*Math.min(1,a+.2);g.strokeStyle=c;g.beginPath();for(let i=0;i<=120;i++){const t=i/120*TAU,q=r*(1+.05*Math.cos(12*t));g.lineTo(Math.cos(t)*q,Math.sin(t)*q)}g.stroke();g.restore()},
    flare(g,x,y,r,c){if(r>2)shape(g,'softburst',x,y,r*2,c==='#ffffff'?CREAM:c,.2)},
    bit(g,p){shape(g,BITS[Math.floor(p.q*5)],p.x,p.y,24*p.s*cl((1-p.t/p.d)*2.5),p.c,p.r)},
    veil(g,u,t,win){g.fillStyle=`rgba(59,9,6,${.78*u})`;g.fillRect(0,0,1920,1080);shape(g,'softburst',960,540,1500*over(u),win?'#d9971c':'#c4584c',.12+t*.12)}
  };
};
