/* 磁遊の二次元・レガシー。光る線で囲んだ暗い盤と、光を足し合わせた軌跡。札は、三次元（../original.js）と同じ白い板と紺の裏 */
import {drop,TAU} from '../../kit/kit.js';
import {round,text,low,kind,letters,glow,hoop,ribbon,streak,SIZE} from '../flat.js';
const {W,H,R,BX,NX}=SIZE,FACE={atari:['#ffd600','#11131c','rgba(255,205,40,.95)'],futsuu:['#cfdaf5','#11131c','rgba(150,190,255,.8)'],hazure:['#4a4c58','#fff','rgba(0,0,0,.6)']};
export default ()=>{const COLOR=['#ff4245','#0091ff','#ffc400','#22b573','#ff7a1a','#a35bff'],SIDE=['#9e292b','#005a9e','#9e7a00','#157047','#9e4c10','#65389e'];
  return {COLOR,PARTY:['#ffc844','#ff7d3c','#fff2cd','#96beff'],NS:['#ff6b6d','#5cb8ff'],fade:2,grow:u=>.6+.4*(1-(1-u)**3),ink:i=>i===2?'#11131c':'#fff',
    dress:k=>drop(k==='plain'?g=>{const q=g.createRadialGradient(960,530,60,960,530,1150);q.addColorStop(0,'#2b3558');q.addColorStop(.6,'#121728');q.addColorStop(1,'#080a12');g.fillStyle=q;g.fillRect(0,0,1920,1080)}:`bg/${k}.webp`,{plain:'#0a0c16',sand:'#101319',studio:'#0a0714',aurora:'#0a1b29'}[k]),
    board(g){const [x,y,w,h]=BX;g.shadowColor='rgba(70,120,255,.65)';g.shadowBlur=46;g.fillStyle='rgba(8,12,26,.88)';round(g,x,y,w,h,22);g.fill();g.shadowBlur=0;g.lineWidth=5;g.strokeStyle='#dfe7ff';g.stroke();g.lineWidth=1.5;g.strokeStyle='rgba(150,175,235,.5)';round(g,x+14,y+14,w-28,h-28,12);g.stroke()},
    strip(g,flip){const w=NX[2],h=NX[3],m=h/2,C=flip?['30,100,255','255,50,70']:['255,50,70','30,100,255'];g.beginPath();g.rect(0,0,w,h);g.clip();
      C.forEach((c,i)=>{const y=i*m,q=g.createLinearGradient(0,y,0,y+m);q.addColorStop(i?0:1,`rgba(${c},.62)`);q.addColorStop(i?1:0,`rgba(${c},.2)`);g.fillStyle=q;g.fillRect(0,y,w,m)});
      g.lineWidth=1.5;g.strokeStyle='rgba(200,215,255,.16)';for(let i=1;i<7;i++){g.beginPath();g.ellipse(w/2,m,i*140,i*56,0,0,TAU);g.stroke()}g.fillStyle='rgba(235,242,255,.95)';g.fillRect(0,m-2,w,4);g.globalAlpha=.6;letters(g,flip,78,'#fff')},
    live(g,{power}){if(power<=.01)return;g.save();g.globalCompositeOperation='lighter';g.globalAlpha=power*.3;const [x,y,w,h]=NX,q=g.createLinearGradient(0,y,0,y+h);q.addColorStop(0,'rgba(120,150,255,0)');q.addColorStop(.5,'#a9bcff');q.addColorStop(1,'rgba(120,150,255,0)');g.fillStyle=q;g.fillRect(x,y,w,h);g.restore()},
    back(g,x){g.save();g.shadowColor='rgba(80,120,255,.6)';g.shadowBlur=22;const q=g.createLinearGradient(0,-H/2,0,H/2);q.addColorStop(0,'#4a5cc0');q.addColorStop(1,'#2a357e');g.fillStyle=q;round(g,-W/2,-H/2,W,H,8);g.fill();g.restore();g.lineWidth=3;g.strokeStyle='#fff';round(g,-W/2+9,-H/2+9,W-18,H-18,4);g.stroke();kind(g,x,'#fff')},
    front(g,x){const [b,f,s]=FACE[x.type],h=H*.25;g.save();g.shadowColor=s;g.shadowBlur=44;g.fillStyle='#fff';round(g,-W/2,-H/2,W,H,8);g.fill();g.restore();g.fillStyle=b;round(g,-W/2,H/2-h,W,h,[0,0,8,8]);g.fill();text(g,x.text,0,-h/2,W*.9,H*.66,H*.44,'#11131c');low(g,x,H/2-h/2,h*.62,W*.9,f)},
    puck(g,i){glow(g,0,0,R*1.6,COLOR[i],.5);const q=g.createLinearGradient(0,-R,0,R);q.addColorStop(0,COLOR[i]);q.addColorStop(1,SIDE[i]);g.fillStyle=q;g.beginPath();g.arc(0,0,R*.96,0,TAU);g.fill();g.lineWidth=R*.09;g.strokeStyle='#fff';g.stroke()},
    trail:(g,l,i)=>ribbon(g,l,COLOR[i],62,true),ring:(g,x,y,r,c,a)=>hoop(g,x,y,r,c,a,6,true),flare:(g,x,y,r,c,a)=>glow(g,x,y,r,c,a),bit:(g,p)=>streak(g,p,5),
    veil(g,u){g.fillStyle=`rgba(2,3,8,${.82*u})`;g.fillRect(0,0,1920,1080)}
  };
};
