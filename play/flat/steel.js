/* 磁遊の二次元・写実。鉄工所の壁に据えた鉄の盤。磁石と札は三次元で描き出した絵（../steel/puck*.webp・plate_*.webp）、壁は磁台の二次元と同じ steel/wall_*.webp */
import {drop,TAU} from '../../kit/kit.js';
import {round,text,low,kind,letters,glow,hoop,ribbon,streak,SIZE} from '../flat.js';
const {W,H,R,BX,NX}=SIZE,FACE={atari:['#15130c','#17181a','#ffc21a'],futsuu:['#1d1f22','#17181a','#e9e6dc'],hazure:['#f0efe9','#dcdad2','#17191b']};
const load=u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=u});
const bolt=(g,x,y,r)=>{const q=g.createRadialGradient(x-r*.3,y-r*.4,1,x,y,r);q.addColorStop(0,'#e3e5e8');q.addColorStop(1,'#565a60');g.fillStyle='rgba(0,0,0,.5)';g.beginPath();g.arc(x+2,y+3,r+1,0,TAU);g.fill();g.fillStyle=q;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()};
/* 黄と黒の縞 */
const stripes=(g,x,y,w,h,k)=>{g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.fillStyle='#17150f';for(let i=-h;i<w+h;i+=k*2){g.beginPath();g.moveTo(x+i,y+h);g.lineTo(x+i+k,y+h);g.lineTo(x+i+k+h,y);g.lineTo(x+i+h,y);g.fill()}g.restore()};
export default async()=>{
  const COLOR=['#ff5340','#3d93ff','#ffc02e','#46c878','#ff8a35','#a877ff'],I={},font=new FontFace('Steel Sign','url(steel/MPLUS1p-Black.woff2)',{weight:'900'});document.fonts.add(font);
  await Promise.all([font.load().catch(()=>{}),load('steel/wall_iron.webp').then(i=>{I.wall=i}),...[...COLOR.keys()].map(i=>'puck'+i).concat(['idle','atari','hazure','back'].map(k=>'plate_'+k)).map(async k=>{I[k]=await load(`play/steel/${k}.webp`)})]);
  const plate=(g,n)=>{g.save();g.shadowColor='rgba(0,0,0,.8)';g.shadowBlur=16;g.shadowOffsetX=6;g.shadowOffsetY=10;if(I['plate_'+n])g.drawImage(I['plate_'+n],6,6,908,436,-W/2,-H/2,W,H);else{g.fillStyle='#777';g.fillRect(-W/2,-H/2,W,H)}g.restore()};
  const metal=(g,x,y,w,h,a,b,r)=>{const q=g.createLinearGradient(x,y,x+w*.5,y+h);q.addColorStop(0,a);q.addColorStop(1,b);g.fillStyle=q;round(g,x,y,w,h,r);g.fill()};
  const rough=(g,x,y,w,h,r,mode,a)=>{if(!I.wall)return;g.save();round(g,x,y,w,h,r);g.clip();g.globalAlpha=a;g.globalCompositeOperation=mode;g.drawImage(I.wall,x,y,w,h);g.restore()};
  return {COLOR,PARTY:['#ffd9a0','#ffb14d','#ff8420','#fff3da'],NS:['#ff5038','#5a9bff'],fade:2,grow:u=>.6+.4*(1-(1-u)**3),ink:i=>i===2?'#17140c':'#fbfaf5',
    dress:k=>drop(`steel/wall_${k}.webp`,{iron:'#22262b',rust:'#2a1509',paint:'#12322a',furnace:'#141011'}[k]),
    bg(g){g.fillStyle='rgba(4,5,8,.3)';g.fillRect(0,0,1920,1080)},
    board(g){const [x,y,w,h]=BX;g.save();g.shadowColor='rgba(0,0,0,.85)';g.shadowBlur=34;g.shadowOffsetX=12;g.shadowOffsetY=18;metal(g,x,y,w,h,'#8b8f95','#3d4046',14);g.restore();rough(g,x,y,w,h,14,'multiply',.35);
      metal(g,x+24,y+24,w-48,h-48,'#33373e','#15171b',6);rough(g,x+24,y+24,w-48,h-48,6,'overlay',.55);
      for(const a of [x,x+w-74])for(const b of [y,y+h-74]){g.save();round(g,a,b,74,74,10);g.clip();g.fillStyle='#d9a521';g.fillRect(a,b,74,74);stripes(g,a,b,74,74,15);g.restore();bolt(g,a+37,b+37,11)}
      for(let a=x+130;a<x+w-90;a+=118)for(const b of [y+12,y+h-12])bolt(g,a,b,6)},
    strip(g,flip){const w=NX[2],h=NX[3],q=g.createLinearGradient(0,0,0,h),C=flip?['70,150,255','255,60,40']:['255,60,40','70,150,255'];['#23262b','#54585f','#3b3e44','#1d1f23'].forEach((k,i)=>q.addColorStop(i/3,k));g.fillStyle=q;g.fillRect(0,0,w,h);
      for(let x=12;x<w;x+=26){g.fillStyle='rgba(0,0,0,.42)';g.fillRect(x,0,5,h);g.fillStyle='rgba(255,255,255,.12)';g.fillRect(x+5,0,1.5,h)}glow(g,w*.36,h*.4,520,'#ffe4be',.16);
      C.forEach((c,i)=>{const e=i?h:0,o=i?-160:160;g.save();g.globalCompositeOperation='lighter';const q=g.createLinearGradient(0,e,0,e+o);q.addColorStop(0,`rgba(${c},.5)`);q.addColorStop(1,`rgba(${c},0)`);g.fillStyle=q;g.fillRect(0,Math.min(e,e+o),w,160);g.fillStyle=`rgb(${c})`;g.fillRect(0,i?h-9:0,w,9);g.fillStyle='rgba(255,255,255,.75)';g.fillRect(0,i?h-6:3,w,3);g.restore()});
      g.globalAlpha=.6;letters(g,flip,78,'#ece6d6')},
    live(g,{power}){glow(g,960,530,900,'#ffb060',power*.35)},
    back(g,x){plate(g,'back');kind(g,x,'#efeadd')},
    front(g,x){const [ink,b,l]=FACE[x.type],h=H*.22,w=W*.93,y=H*.31;if(x.type==='atari'){g.save();g.shadowColor='#ffaa28';g.shadowBlur=40;g.fillStyle='#ffaa28';g.fillRect(-W/2+3,-H/2+3,W-6,H-6);g.restore()}plate(g,x.type==='futsuu'?'idle':x.type);if(x.type==='atari')stripes(g,-w/2,y-h/2,w,h,15);
      const z=x.type==='atari'?w*.7:w;g.fillStyle=b;round(g,-z/2,y-h/2,z,h,5);g.fill();text(g,x.text,0,-H*.11,W*.82,H*.58,H*.42,ink);low(g,x,y,h*.64,z*.9,l)},
    puck(g,i){g.shadowColor='rgba(0,0,0,.85)';g.shadowBlur=18;g.shadowOffsetX=8;g.shadowOffsetY=13;const s=R*448/207;if(I['puck'+i])g.drawImage(I['puck'+i],-s/2,-s/2,s,s);else{g.fillStyle=COLOR[i];g.beginPath();g.arc(0,0,R,0,TAU);g.fill()}},
    trail:(g,l,i)=>ribbon(g,l,COLOR[i],50,true),ring:(g,x,y,r,c,a)=>hoop(g,x,y,r,c,a,5,true),flare:(g,x,y,r,c,a)=>glow(g,x,y,r,c,a),bit:(g,p)=>streak(g,p,4.5,.06),
    veil(g,u,t,win){g.fillStyle=`rgba(5,5,6,${.82*u})`;g.fillRect(0,0,1920,1080);if(win)glow(g,960,300,900,'#ff8c1e',.22*u)}
  };
};
