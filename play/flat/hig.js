/* 磁遊の二次元・シンプル。まん中に細い針を敷き詰める。針は磁石の動きに合わせて向きを変え、磁力反転では一斉に裏返る。色は三次元（../hig.js）と同じ */
import {drop,TAU,cl} from '../../kit/kit.js';
import {round,text,low,kind,letters,glow,hoop,ribbon,SIZE} from '../flat.js';
const {W,H,R,BX,NX,CX,CY}=SIZE,INK='#0a0b12',FACE={atari:['#ffd600',INK],futsuu:['#fff',INK],hazure:['#41444f','#fff']},KIND={limit:'#ff9ccb',clear:'#5fd6c3',time:'#c99bff'},r=H*.22,DOT=[];
for(let x=NX[0]+22;x<NX[0]+NX[2]-8;x+=42)for(let y=NX[1]+22;y<NX[1]+NX[3]-8;y+=39.5)DOT.push([x,y]);
export default ()=>{const COLOR=['#ff5a5f','#2f9bff','#ffb020','#2fc27a','#ff7ec8','#a07bff'],BIN=[.32,.46,.62,.8,1];
  return {COLOR,PARTY:['#ffffff','#ffd600','#ff4245','#0091ff'],NS:['#ff4245','#0091ff'],fade:2,grow:u=>.6+.4*(1-(1-u)**3),ink:i=>i===2?INK:'#fff',
    dress(b){drop(b==='aurora'?g=>{const c=document.createElement('canvas');window.TVBack.paint(c,b);g.drawImage(c,0,0)}:b==='dust'?g=>{g.translate(CX,CY);g.drawImage(window.TVBack.dust(),-1200,-1200)}:b==='poles'?g=>{for(const [y,e,c,n] of [[0,CY,'#3a0f14','255,66,69'],[CY,1080-CY,'#07233f','0,145,255']]){g.save();g.beginPath();g.rect(0,y,1920,e);g.clip();g.fillStyle=c;g.fillRect(0,0,1920,1080);g.fillStyle=`rgba(${n},.075)`;for(const q of [960,660,390]){g.beginPath();g.arc(CX,CY,q,0,TAU);g.fill()}g.restore()}}:null,'#0a0b12')},
    board(g){g.fillStyle='rgba(14,17,27,.92)';round(g,...BX,56);g.fill();g.lineWidth=3;g.strokeStyle='#6d7387';g.stroke()},
    strip(g,flip){const w=NX[2],h=NX[3],m=h/2,C=flip?['0,145,255','255,66,69']:['255,66,69','0,145,255'];round(g,0,0,w,h,36);g.clip();C.forEach((c,i)=>{const y=i*m,q=g.createLinearGradient(0,y,0,y+m);q.addColorStop(i?0:1,`rgba(${c},.46)`);q.addColorStop(i?1:0,`rgba(${c},.14)`);g.fillStyle=q;g.fillRect(0,y,w,m)});g.globalAlpha=.2;letters(g,flip,84,'#fff')},
    /* 磁石を小さな磁石とみなし、足し合わせた磁場の向きに針を向ける（三次元の field と同じ考え方） */
    live(g,{K,turn,power}){
      const mx=Math.sin(turn),my=-Math.cos(turn),P=BIN.map(()=>[new Path2D(),new Path2D()]);
      for(const [x,y] of DOT){let vx=mx*.055,vy=my*.055;for(const k of K){const dx=(x-k[0])/111,dy=(y-k[1])/111,d=dx*dx+dy*dy+.22,q=2*(mx*dx+my*dy)/d;vx+=(q*dx-mx)/d;vy+=(q*dy-my)/d}
        const s=Math.hypot(vx,vy)||1,b=P[Math.min(4,Math.floor(cl(s*.62+power)*4.99))],X=vx/s*15,Y=vy/s*15;b[0].moveTo(x,y);b[0].lineTo(x+X,y+Y);b[1].moveTo(x,y);b[1].lineTo(x-X,y-Y)}
      g.save();g.lineWidth=4;g.lineCap='round';P.forEach((b,i)=>{g.globalAlpha=BIN[i];g.strokeStyle='#62b9ff';g.stroke(b[1]);g.strokeStyle='#ff7f82';g.stroke(b[0])});g.restore()},
    back(g,x){const c=KIND[x.kind]||'#8fb4ff';g.fillStyle='#1a1d29';round(g,-W/2,-H/2,W,H,r);g.fill();g.lineWidth=6;g.strokeStyle=c;round(g,-W/2+5,-H/2+5,W-10,H-10,r-5);g.stroke();kind(g,x,c)},
    front(g,x){const [b,f]=FACE[x.type];if(x.type==='atari'){g.lineWidth=8;g.strokeStyle='rgba(255,214,0,.55)';round(g,-W/2-11,-H/2-11,W+22,H+22,r+10);g.stroke()}g.fillStyle=b;round(g,-W/2,-H/2,W,H,r);g.fill();text(g,x.text,0,-H*.1,W*.88,H*.6,H*.44,f);low(g,x,H*.33,H*.16,W*.8,f)},
    puck(g,i){g.fillStyle='rgba(10,11,18,.6)';g.beginPath();g.arc(0,0,R*1.14,0,TAU);g.fill();g.fillStyle=COLOR[i];g.beginPath();g.arc(0,0,R*.97,0,TAU);g.fill();g.lineWidth=R*.07;g.strokeStyle='#fff';g.stroke()},
    trail:(g,l,i)=>ribbon(g,l,COLOR[i],56),ring:(g,x,y,q,c,a)=>hoop(g,x,y,q,c,a,4),flare:(g,x,y,q,c,a)=>glow(g,x,y,q*.8,c,a*.7),
    bit(g,p){g.fillStyle=p.c;g.beginPath();g.arc(p.x,p.y,5.5*p.s*cl((1-p.t/p.d)*2),0,TAU);g.fill()},
    veil(g,u){g.fillStyle=`rgba(6,7,12,${.9*u})`;g.fillRect(0,0,1920,1080)}
  };
};
