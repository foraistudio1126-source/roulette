/* 磁台の二次元版・レガシー。磁砲のレガシーと同じ、暗い板と光る線 */
import {put,drop,TAU,cl} from '../kit/kit.js';
export default V=>{
  const {c,pic,round,label,PAD}=V;
  /* 種別の色。ふちと文字の色が変わる。card は全体表示のカード */
  const TONE={
    wait:{line:'#6a88c2',text:'#a9bbdf',glow:'rgba(40,90,220,.5)'},
    atari:{line:'#ffc844',text:'#ffee88',glow:'rgba(255,190,50,.85)',band:'#ffc844',ink:'#241900',card:'#f9ca4b'},
    futsuu:{line:'#50a0ff',text:'#dbe8ff',glow:'rgba(51,136,255,.85)',band:'#3f7fd6',ink:'#ffffff',card:'#79adff'},
    hazure:{line:'#5f719e',text:'#aebada',glow:'rgba(50,70,120,.5)',band:'#38435f',ink:'#dbe2f3',card:'#aab4cc'},
    ng:{line:'#ff3344',text:'#ffffff',glow:'rgba(255,51,68,.9)'},up:{line:'#ffaa44',text:'#ffffff',glow:'rgba(255,150,40,.95)'}
  };
  return{
    rgb:{atari:'255,200,68',futsuu:'60,140,255',hazure:'110,130,180'},veil:'rgba(4,6,14,.72)',stray:1,bolt:['rgba(255,120,135,.95)','#ff3344',6],corner:()=>7,
    dress:k=>drop(k==='plain'?null:`bg/${k}.webp`,{sand:'#101319',studio:'#0a0714',aurora:'#0a1b29'}[k]||'#04050a'),
    /* 磁石の下の磁力線。N は赤、S は青 */
    back(M,{on,clock}){
      const {B}=V;c.save();c.setLineDash([10,15]);c.lineDashOffset=clock*(on?130:45);c.lineWidth=2.4;const y=V.low;
      M.forEach(m=>m.line>0&&[[-1,'255,90,110'],[1,'70,130,255']].forEach(([s,rgb])=>[.45,.8].forEach((k,j)=>{c.strokeStyle=`rgba(${rgb},${(.5+.25*m.pulse)*m.line*(j?.6:1)})`;c.beginPath();c.moveTo(m.x+s*B.r*.6,B.cy+B.r*1.15);c.quadraticCurveTo(m.x+s*B.w*k*.75,B.cy+B.r*1.9,m.x+s*B.w*k*.62,y);c.stroke();})));c.restore();
    },
    halo(m){const {B}=V,q=c.createRadialGradient(m.x,m.y,0,m.x,m.y,B.r*2*m.k);q.addColorStop(0,`rgba(90,120,255,${m.glow*.5})`);q.addColorStop(1,'rgba(90,120,255,0)');c.fillStyle=q;c.fillRect(m.x-B.r*2,m.y-B.r*2,B.r*4,B.r*4);},
    /* 札。look: wait=ジャンルだけ / spin=切り替え中 / 種別、mood: ''・ng（反発）・up（昇格）。重なると上の2割が隠れるので、文字は下に寄せる */
    plate(x,look,mood){
      const {w,h}=V.B,Q=V.Q,t=TONE[TONE[look]?look:'wait'],m=TONE[mood]||t,open=!!t.band,bh=open?h*.25:0;
      return pic(`p|${look}|${mood}|${x.type}|${x.genre}|${x.text}`,w+PAD*2,h+PAD*2,g=>{
        g.translate(PAD,PAD);g.shadowColor=m.glow;g.shadowBlur=30*Q;
        const q=g.createLinearGradient(0,0,0,h);(mood==='ng'?['#4a1620','#220910']:mood==='up'?['#4a2c0c','#1f1406']:['#2a2e3c','#0b0f19']).forEach((s,i)=>q.addColorStop(i,s));
        round(g,0,0,w,h,7);g.fillStyle=q;g.fill();g.shadowBlur=0;
        if(open){g.save();round(g,0,0,w,h,7);g.clip();g.fillStyle=t.band;g.fillRect(0,h-bh,w,bh);g.restore();label(g,x,w/2,h-bh/2+.5,bh*.66,w-24,t.ink);}
        round(g,1.5,1.5,w-3,h-3,6);g.strokeStyle=m.line;g.lineWidth=3;g.stroke();
        g.fillStyle='rgba(255,255,255,.22)';g.fillRect(12,8,w-24,1.2);
        const a=h*(open?.2:.14),b=h-bh-h*(open?.03:.12);g.translate(w/2,(a+b)/2);put(g,look==='wait'?x.genre:x.text,w-26,b-a,h*.42,m.text);});
    },
    /* 全体表示のカード。形（星・丸・ひし形）は磁砲の全体表示と同じ */
    big(x){
      const {cw:w,ch:h}=V.B,t=TONE[x.type],f=cl(h*.17,20,34);
      return pic(`c|${x.type}|${x.genre}|${x.text}`,w,h,g=>{
        round(g,0,0,w,h,Math.min(24,h*.16));g.clip();g.fillStyle=t.card;g.fillRect(0,0,w,h);
        const s=Math.min(h*.44,w*.3),X=w-s*.85,Y=h*.54;g.fillStyle='rgba(255,255,255,.3)';g.beginPath();
        if(x.type==='futsuu')g.arc(X,Y,s,0,TAU);else{const n=x.type==='atari'?16:4;for(let i=0;i<n;i++){const r=n===16&&i%2?s*.78:s,a=i*TAU/n-TAU/4;g.lineTo(X+Math.cos(a)*r,Y+Math.sin(a)*r);}}g.fill();
        const ink=x.type==='futsuu'?'#03153c':x.type==='atari'?'#241900':'#121829';label(g,x,16,f*.95,f,w*.6,ink,true); // 右上には「達成」などの印が付く
        const a=f*1.65,b=h-8;g.translate(w/2,(a+b)/2);put(g,x.text,w-32,b-a,200,ink);});
    },
    /* U字の磁石。左がN（赤）、右がS（青）、先は銀色。flip なら左右が逆 */
    magnet:(r,flip)=>pic(`m${r}${flip}`,r*3,r*3,g=>{
      const Q=V.Q;g.translate(r*1.5,r*1.5);const y=-r*.07,i=r*.44,leg=r*.78,tip=r*.36;
      const half=(s,a,b)=>{const paint=q=>{q.addColorStop(0,b);q.addColorStop(.55,a);q.addColorStop(1,b);g.fillStyle=q;};
        paint(g.createRadialGradient(0,y,i,0,y,r));g.beginPath();g.arc(0,y,r,-TAU/4,s>0?0:TAU/2,s<0);g.arc(0,y,i,s>0?0:TAU/2,-TAU/4,s>0);g.closePath();g.fill();
        paint(g.createLinearGradient(s*i,0,s*r,0));g.fillRect(s>0?i:-r,y-.5,r-i,leg+.5);
        const m=g.createLinearGradient(s*r,0,s*i,0);m.addColorStop(0,'#8d95ab');m.addColorStop(.45,'#ffffff');m.addColorStop(1,'#8d95ab');g.fillStyle=m;g.fillRect(s>0?i:-r,y+leg,r-i,tip);};
      g.shadowColor='rgba(120,150,255,.55)';g.shadowBlur=18*Q;half(flip?1:-1,'#ff465a','#a01228');half(flip?-1:1,'#3c78ff','#12309a');g.shadowBlur=0;
      g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=Math.max(1.5,r*.02);g.beginPath();g.arc(0,y,r,TAU/2,0);g.lineTo(r,y+leg+tip);g.lineTo(i,y+leg+tip);g.lineTo(i,y);g.arc(0,y,i,0,TAU/2,true);g.lineTo(-i,y+leg+tip);g.lineTo(-r,y+leg+tip);g.closePath();g.stroke();
      g.font=`900 ${r*.36}px Arial,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';g.fillText(flip?'S':'N',-r*.72,y+leg*.72);g.fillText(flip?'N':'S',r*.72,y+leg*.72);
    }),
    /* 名前の札。回らない */
    tag:(name,w,h)=>pic(`n|${name}|${w}|${h}`,w,h,g=>{round(g,1.5,1.5,w-3,h-3,h*.18);g.fillStyle='#0d101b';g.fill();g.strokeStyle='#fff';g.lineWidth=3;g.stroke();g.translate(w/2,h/2);put(g,name,w-24,h*.94,h*.7,'#fff',true);}),
    /* 火花（life がある）と輪。u: 生まれてからの秒数 */
    fx(e,u){
      c.save();c.globalCompositeOperation='lighter';
      if(e.life){const v=1-u/e.life,d=(1-Math.exp(-u*1.6))/1.6,x=e.x+e.vx*d,y=e.y+e.vy*d+260*u*u;c.strokeStyle=`rgba(${e.rgb},${v})`;c.lineWidth=e.size*v;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x-e.vx*.03*v,y-(e.vy+520*u)*.03*v);c.stroke();}
      else{const a=e.a-u*2.1;if(a>0){c.strokeStyle=`rgba(${e.rgb},${a})`;c.lineWidth=3;c.beginPath();c.arc(e.x,e.y,e.r+u*460*e.k,0,TAU);c.stroke();}}
      c.restore();
    }
  };
};
