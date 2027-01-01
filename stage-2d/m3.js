/* 磁台の二次元版・ポップ。色と形の違う札が弾み、当たると紙吹雪が飛ぶ */
import {put,mark,drop,TAU,cl,back,FONT} from '../kit/kit.js';
const DARK='#3b0906',CREAM='#fff8f7',NC='#8f4a42',SC='#485c92';
/* 種別の色 [地, 文字, 飾り, 形]。wait は上の札から順 */
const TONE={atari:['#fadca3','#261a00','#fff0cf','sunny'],futsuu:['#adc3fe','#001946','#d9e2ff','clover'],hazure:['#f1dedc','#231918','#ffffff','square'],ng:['#ba1a1a','#ffffff'],up:['#ffb77c','#2f1500']};
const WAIT=[['#fda499',DARK,'sunny'],['#fadca3','#261a00','clover'],['#adc3fe','#001946','pentagon'],['#b9ecc4','#04210f','cookie']],BITS=['sunny','circle','square','clover','pentagon'],CONFETTI=['#ffd968',NC,SC,'#adc3fe','#fda499',CREAM];
const paths={};
/* design.js の形を、中心 x,y・差し渡し size で塗る */
export function shape(g,n,x,y,size,color,rot=0){const [w,h,d]=window.TVDesign.SHAPES[n],k=size/Math.max(w,h);g.save();g.translate(x,y);g.rotate(rot);g.scale(k,k);g.translate(-w/2,-h/2);g.fillStyle=color;g.fill(paths[n]??=new Path2D(d));g.restore();}
export default V=>{
  const {c,pic,round,label,half,U,PAD}=V;let bg='shapes';
  const corner=look=>V.B.h*({atari:.34,futsuu:.5,hazure:.14}[look]??.28);
  return{
    rgb:{atari:'atari',futsuu:'futsuu',hazure:'hazure'},veil:'#fda499',wipe:true,stray:1,pale:.38,bolt:['#ba1a1a','',9],corner,
    dress(k){
      bg=k;if(k==='poles')drop(g=>{const y=520;g.fillStyle='#d3deff';g.fillRect(0,0,1920,1080);g.beginPath();g.moveTo(0,0);g.lineTo(0,y);for(let x=0,s=-1;x<1920;x+=120,s=-s)g.quadraticCurveTo(x+60,y+64*s,x+120,y);g.lineTo(1920,0);g.fillStyle='#ffc9c2';g.fill();},'#ffc9c2');
      else drop(null,{cookie:'#fff0ee',none:'#ffe2de'}[k]||'');
    },
    back(M,{on,clock,t,fin,spin}){
      if(fin>=1)return;const {B}=V,r=B.r;
      if(bg==='shapes')[['softburst',900,'#ffc2ba',960,560,.03],['clover',430,'#b7c9ff',130,190,-.05],['sunny',400,'#ffdf8c',1800,170,.06],['pentagon',380,'#b9ecc4',1780,930,-.04],['cookie',420,'#ffa79b',130,960,.05]].forEach(([n,s,k,x,y,v],i)=>shape(c,n,x,y,s*(i?1:1.9),k,clock*v+spin*.05*(i%2?1:-1)));
      if(bg==='cookie')[[6,'#ffe4e0'],[4.8,'#ffd6d0'],[3.7,'#ffc6bf'],[2.7,CREAM]].forEach(([s,k],i)=>M.forEach(m=>shape(c,'cookie',m.x,m.y,r*s,k,i*.26+clock*.05+spin*.06)));
      /* 磁石の先から札へ、波線が流れる */
      const a=(on?M[0].line:1)*(on&&V.tm.rep&&t>V.tm.clash&&t<V.tm.clash+2.3?.2:1);if(a<=0)return;c.save();c.globalAlpha=a;c.lineCap='round';c.lineWidth=Math.max(6,r*.075);const y0=B.cy+r*1.16,y1=V.low; // 反発の間は薄くする
      M.forEach(m=>[[-1,m.flip?SC:NC],[1,m.flip?NC:SC]].forEach(([s,k])=>{c.strokeStyle=k;c.beginPath();for(let y=y0;y<=y1;y+=5)c.lineTo(m.x+s*r*.72+Math.sin(y*.085-clock*(on?16:5))*r*.075,y);c.stroke();}));c.restore();
    },
    /* 札は待っている間も弾み、決まった瞬間に大きく膨らむ */
    pose(o,p,{t,clock,on,fin}){
      if(on&&t>=p.at){const u=t-p.at;if(u<.7)o.s=1+.2*Math.exp(-u*7)*Math.cos(u*22);const h=t-V.tm.hit;if(h>0&&h<.6){o.sx=1+.14*Math.exp(-h*8)*Math.cos(h*26);}return;}
      const v=on?9:2.4,q=clock*v+p.k*1.4+p.who*.9;o.y-=Math.abs(Math.sin(q))*(on?9:5);o.rot+=Math.sin(q)*(on?.022:.012);
    },
    plate(x,look,mood,n){
      const {w,h}=V.B,open=!!TONE[look],spin=!open,W=WAIT[n%4],[b,f]=TONE[mood]||(open?TONE[look]:W),r=corner(look),lh=open?h*.22:0;
      return pic(`p|${look}|${mood}|${n}|${x.type}|${x.genre}|${x.text}`,w+PAD*2,h+PAD*2,g=>{
        g.translate(PAD,PAD);round(g,-4,-4,w+8,h+8,r+4);g.fillStyle=CREAM;g.fill();round(g,0,0,w,h,r);g.fillStyle=b;g.fill();
        if(spin){const s=Math.min(h*.52,w*.24);shape(g,W[2],h*.12+s/2,h/2,s,CREAM);g.font=`900 ${s*.48}px ${FONT}`;g.fillStyle=f;g.textAlign='center';g.textBaseline='middle';g.fillText(n+1,h*.12+s/2,h/2+s*.03);
          const l=h*.12+s+10,e=w-h*.12;g.translate((l+e)/2,h/2);put(g,look==='wait'?x.genre:x.text,e-l,h*.72,h*.36,f);}
        else{label(g,x,w/2,h-lh*.86,lh*.8,w-r*1.3,f);const t=h*.23,e=h-lh*1.36;g.translate(w/2,(t+e)/2);put(g,x.text,w-Math.max(36,r*.9),e-t,h*.4,f);}});
    },
    big(x){
      const {cw:w,ch:h}=V.B,[b,k,d,s]=TONE[x.type],f=cl(h*.15,20,32),p=Math.min(30,w*.065);
      return pic(`c|${x.type}|${x.genre}|${x.text}`,w,h,g=>{
        round(g,0,0,w,h,Math.min(48,h*.24));g.clip();g.fillStyle=b;g.fillRect(0,0,w,h);const z=Math.min(h*1.3,w*.6);shape(g,s,w-z*.22,h*.68,z,d,.2);
        label(g,x,p,f*1.25,f,w*.62-p,k,true);const t=f*2,e=h-Math.min(16,h*.07);g.translate(p,(t+e)/2);put(g,x.text,w-p*2,e-t,190,k,false,'left');});
    },
    /* 外側が波打つU字。先はクリーム色 */
    magnet:(r,flip)=>pic(`m${r}${flip}`,r*3,r*3,g=>{
      g.translate(r*1.5,r*1.5);const y=(U.y+U.leg)*r,wv=.05,o=r*(1+wv),i=U.i*r,e=y+U.tip*r,q=r*.16;
      [-1,1].forEach((s,n)=>{g.save();g.beginPath();g.rect(-r*1.5,-r*1.5,r*3,r*1.5+y+1);g.roundRect(s<0?-o:i,y-q*2,o-i,e-y+q*2,[0,0,q,q]);g.clip();g.clip(half(r,s,wv));g.fillStyle=(n===0)!==flip?NC:SC;g.fillRect(-r*1.5,-r*1.5,r*3,r*3);g.fillStyle='#ffd968';g.fillRect(-r*1.5,y,r*3,r);g.restore();});
      g.font=`900 ${r*.4}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillStyle=CREAM;g.fillText(flip?'S':'N',-r*.74,y-r*.2);g.fillText(flip?'N':'S',r*.74,y-r*.2);
    }),
    tag:(name,w,h)=>pic(`n|${name}|${w}|${h}`,w,h,g=>{round(g,0,0,w,h,h/2);g.fillStyle=CREAM;g.fill();round(g,5,5,w-10,h-10,h/2);g.fillStyle=DARK;g.fill();g.translate(w/2,h/2);put(g,name,w-h*.75,h*.84,h*.58,CREAM,true);}),
    /* 紙吹雪と、太い輪 */
    fx(e,u){
      if(e.life){const v=1-u/e.life,d=(1-Math.exp(-u*2))/2,i=Math.floor(e.q*997);shape(c,BITS[i%5],e.x+e.vx*d,e.y+e.vy*d+500*u*u,e.size*6*Math.min(1,v*2.5),CONFETTI[i%6],u*(e.q-.5)*16);return;}
      const a=e.a-u*1.9;if(a<=0)return;c.globalAlpha=Math.min(1,a*1.2);c.strokeStyle=TONE[e.rgb]?'#ffd968':CREAM;c.lineWidth=9*a+1;c.beginPath();c.arc(e.x,e.y,e.r+back(cl(u*1.6))*250*e.k,0,TAU);c.stroke();c.globalAlpha=1;
    }
  };
};
