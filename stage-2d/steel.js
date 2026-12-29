/* 磁台の二次元版・写実。鉄工所の壁に掛かったU字の電磁石が、鉄板を組ごと吸い付ける。
   壁は steel/wall_*.webp（tools/stage-wall.py）、板の地は磁砲の写実と同じ steel/board_*.webp */
import {put,mark,drop,TAU,cl,io,FONT} from '../kit/kit.js';
const load=n=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=`steel/${n}.webp`;});
const font=new FontFace('Steel Sign','url(steel/MPLUS1p-Black.woff2)',{weight:'900'});document.fonts.add(font);
const [idle,atari,hazure]=await Promise.all([...['board_idle','board_atari','board_hazure'].map(load),font.load().catch(()=>{})]);
/* 種別ごとの [板, 板の代わりの色, 文字, 帯, 帯の文字] */
const TONE={wait:[idle,'#bab8b2','#17181a'],atari:[atari,'#d59a35','#17130a','#17130a','#ffc53d'],futsuu:[idle,'#bab8b2','#17181a','#2a2d30','#f0ede6'],hazure:[hazure,'#565757','#f0ede6','#191b1d','#c6c3ba']};
export default V=>{
  const {c,pic,round,label,half,stamp,U,PAD}=V;
  let seed=7;const rnd=(a=0,b=1)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647);
  /* 電球の光と、回転灯の光（左右に伸びる2本）。毎コマ描かずに、作り置きを重ねる */
  const lamp=(w,h,f)=>{const o=document.createElement('canvas');o.width=w;o.height=h;f(o.getContext('2d'));return o;},fade=(g,x,y,r,rgb,a)=>{const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,`rgba(${rgb},${a})`);q.addColorStop(1,`rgba(${rgb},0)`);g.fillStyle=q;};
  const bulb=lamp(256,256,g=>{fade(g,128,128,128,'255,196,110',1);g.fillRect(0,0,256,256);}),beam=lamp(1500,500,g=>{fade(g,750,250,750,'255,140,24',.1);for(const b of [0,TAU/2])for(let k=1;k<7;k++){g.beginPath();g.moveTo(750,250);g.arc(750,250,750,b-k*.05,b+k*.05);g.fill();}});
  const spots=(g,x,y,w,h,n,colors,max)=>{for(let i=0;i<n;i++){const r=rnd(max*.15,max),a=x+rnd()*w,b=y+rnd()*h,q=g.createRadialGradient(a,b,0,a,b,r);q.addColorStop(0,colors[i%colors.length]);q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(a-r,b-r,r*2,r*2);}};
  const scratch=(g,x,y,w,h,n)=>{for(let i=0;i<n;i++){g.strokeStyle=`rgba(${i%2?'255,255,255':'0,0,0'},${rnd(.05,.2)})`;g.lineWidth=rnd(.5,1.5);const a=x+rnd()*w,b=y+rnd()*h;g.beginPath();g.moveTo(a,b);g.lineTo(a+rnd(-50,50),b+rnd(-26,26));g.stroke();}};
  const screw=(g,x,y,r)=>{g.save();g.shadowColor='rgba(0,0,0,.7)';g.shadowBlur=r*.6*V.Q;g.shadowOffsetX=g.shadowOffsetY=r*.35*V.Q;const q=g.createRadialGradient(x-r*.35,y-r*.4,r*.1,x,y,r);q.addColorStop(0,'#e4e6e6');q.addColorStop(.55,'#8f9496');q.addColorStop(1,'#4c5052');g.fillStyle=q;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();g.restore();
    g.strokeStyle='rgba(0,0,0,.5)';g.lineWidth=r*.16;g.beginPath();for(let i=0;i<=6;i++)g.lineTo(x+Math.cos(i*TAU/6+.4)*r*.62,y+Math.sin(i*TAU/6+.4)*r*.62);g.stroke();};
  /* 鉄板1枚。角の欠けた塗りと、光の当たるふち */
  const board=(g,[im,base],w,h,r)=>{
    g.save();g.shadowColor='rgba(0,0,0,.75)';g.shadowBlur=16*V.Q;g.shadowOffsetX=5*V.Q;g.shadowOffsetY=10*V.Q;round(g,0,0,w,h,r);g.fillStyle=base;g.fill();g.restore();
    g.save();round(g,0,0,w,h,r);g.clip();if(im){const s=Math.max(.5,w/1250,h/700),x=60+rnd()*(1330-w/s),y=60+rnd()*(740-h/s);g.drawImage(im,x,y,w/s,h/s,0,0,w,h);}
    const q=g.createLinearGradient(0,0,w*.3,h);q.addColorStop(0,'rgba(255,255,255,.2)');q.addColorStop(.5,'rgba(255,255,255,0)');q.addColorStop(1,'rgba(0,0,0,.26)');g.fillStyle=q;g.fillRect(0,0,w,h);
    scratch(g,0,0,w,h,16);
    g.lineWidth=5;g.strokeStyle='rgba(0,0,0,.45)';round(g,-1,-1,w+1,h+1,r);g.stroke();g.lineWidth=3;g.strokeStyle='rgba(255,255,255,.5)';round(g,1,1,w+6,h+6,r);g.stroke();g.restore();};
  /* 文字の塗りを、ところどころ剥がす */
  const worn=(g,w,h,f)=>{const o=document.createElement('canvas');o.width=Math.ceil(w*V.Q);o.height=Math.ceil(h*V.Q);const p=o.getContext('2d');p.scale(V.Q,V.Q);p.save();f(p);p.restore();p.globalCompositeOperation='destination-out';p.fillStyle='#000';for(let i=0;i<w*h/300;i++){p.globalAlpha=rnd(.15,.7);p.beginPath();p.arc(rnd()*w,rnd()*h,rnd(.4,1.5),0,TAU);p.fill();}g.drawImage(o,0,0,w,h);};
  const band=(g,x,t,w,h,y,bh,r)=>{g.save();round(g,0,0,w,h,r);g.clip();g.fillStyle=t[3];g.fillRect(0,y,w,bh+2);
    if(x.type==='atari'){g.beginPath();g.rect(0,y,w,bh*.2);g.clip();g.fillStyle='#e0a81c';g.fillRect(0,y,w,bh);g.fillStyle='#17130a';for(let a=-bh;a<w+bh;a+=bh*.44){g.beginPath();g.moveTo(a,y+bh*.2);g.lineTo(a+bh*.2,y);g.lineTo(a+bh*.42,y);g.lineTo(a+bh*.22,y+bh*.2);g.fill();}}
    g.restore();label(g,x,w/2,y+bh*(x.type==='atari'?.61:.52),bh*.6,w-24,t[4]);};
  return{
    rgb:{atari:'255,170,60',futsuu:'255,214,160',hazure:'255,150,70'},veil:'rgba(7,8,9,.8)',stray:1,quake:16,bolt:['#fff3d0','#ff9d1f',5],corner:()=>5,
    dress:k=>drop(`steel/wall_${k}.webp`,{iron:'#22262b',rust:'#2a1509',paint:'#12322a',furnace:'#141011'}[k]),
    /* 磁石を留める軸と、天井からのケーブル */
    back(M,{on,t,clock,fin}){
      const {B}=V,r=B.r;
      if(fin<1)M.forEach(m=>{const s=m.i%2?1:-1;c.save();c.globalAlpha=1-fin;c.lineCap='round';
        [[.16,'rgba(0,0,0,.4)',14,16],[.13,'#0c0d0e',0,0],[.04,'#3a3e42',-r*.025,-r*.01]].forEach(([w,k,x,y])=>{c.strokeStyle=k;c.lineWidth=r*w;[-.13,.13].forEach(d=>{c.beginPath();c.moveTo(m.x+d*r+x,m.y-r*.1+y);c.bezierCurveTo(m.x+d*r*1.3+x,m.y-r*.9,m.x+s*r*.5+d*r+x,m.y-r*1.1,m.x+s*r*.42+d*r+x,-20);c.stroke();});});
        const q=c.createRadialGradient(m.x-r*.12,m.y-r*.2,r*.05,m.x,m.y-r*.07,r*.42);q.addColorStop(0,'#737a80');q.addColorStop(.7,'#33383c');q.addColorStop(1,'#15181a');c.fillStyle=q;c.shadowColor='rgba(0,0,0,.8)';c.shadowBlur=18*V.Q;c.beginPath();c.arc(m.x,m.y-r*.07,r*.4,0,TAU);c.fill();c.restore();});
      /* 通電中は、磁石のまわりが電球の色に明るくなる */
      const g=on&&t<V.tm.stop?.24+.05*Math.sin(t*43):.07;M.forEach(m=>stamp(bulb,m.x,m.y,r*5.2,r*5.2,{a:g*(1-fin)}));
      /* あたりがあると、回転灯の光が壁をなめる */
      if(on&&t>V.tm.end&&V.sets.flat().some(x=>x.type==='atari')){const a=cl((t-V.tm.end)/.5);c.save();c.globalCompositeOperation='lighter';[[0,1],[1920,-1]].forEach(([x,s])=>stamp(beam,x,40,3000,1000,{rot:s*clock*2.6,a}));c.restore();}
    },
    /* 回っている板は細かく震え、磁石に引かれる直前に浮き上がる */
    pose(o,p,{t,on}){if(!on)return;if(t<p.at)o.y+=Math.sin(t*90+p.k*2+p.who)*1.6;const u=t-V.tm.stop+.35;if(u>0&&t<V.tm.stop){o.rot+=Math.sin(t*75+p.k)*.02*io(cl(u/.35));o.y-=5*cl(u/.35);}},
    plate(x,look,mood){
      const {w,h}=V.B,t=TONE[look]||TONE.wait,open=!!t[3],bh=open?h*.27:0;
      return pic(`p|${look}|${mood}|${x.type}|${x.genre}|${x.text}`,w+PAD*2,h+PAD*2,g=>{
        g.translate(PAD,PAD);seed=1+[...x.text].reduce((a,s)=>a*31+s.codePointAt(0)&0xffffff,7);
        if(mood){g.shadowColor=mood==='ng'?'#ff2a12':'#ffa01e';g.shadowBlur=34*V.Q;round(g,0,0,w,h,5);g.fillStyle='#000';g.fill();g.fill();g.shadowBlur=0;}
        board(g,t,w,h,5);if(open)band(g,x,t,w,h,h-bh,bh,5);
        if(mood){g.save();round(g,0,0,w,h,5);g.clip();g.globalCompositeOperation='multiply';g.fillStyle=mood==='ng'?'#ff7a66':'#ffc36a';g.fillRect(0,0,w,h);g.restore();}
        const s=cl(h*.05,4,8),e=s*2;if(!open)[[e,e],[w-e,e],[e,h-e],[w-e,h-e]].forEach(([a,b])=>screw(g,a,b,s));
        const a=h*(open?.2:.14),b=h-bh-h*(open?.02:.12);worn(g,w,h,g=>{g.translate(w/2,(a+b)/2);put(g,look==='wait'?x.genre:x.text,w-(open?26:e*3.4),b-a,h*.44,t[2]);});});
    },
    big(x){
      const {cw:w,ch:h}=V.B,t=TONE[x.type],f=cl(h*.15,18,30),p=Math.min(34,w*.075);
      return pic(`c|${x.type}|${x.genre}|${x.text}`,w,h,g=>{
        seed=1+[...x.text].reduce((a,s)=>a*31+s.codePointAt(0)&0xffffff,7);g.translate(5,3);g.scale((w-12)/w,(h-14)/h);board(g,t,w,h,6);
        const s=cl(h*.035,4,8);[[s*2,s*2],[w-s*2,s*2],[s*2,h-s*2],[w-s*2,h-s*2]].forEach(([a,b])=>screw(g,a,b,s));
        g.font=`900 ${f}px ${FONT}`;const m=g.measureText('あたり').width+f*1.7;g.fillStyle=t[2];g.fillRect(p,f*.62,Math.min(m,w*.5),f*1.36);const ink=x.type==='hazure'?'#2a2c2e':x.type==='atari'?'#ffc53d':'#f0ede6';
        mark(g,x.type,p+f*.75,f*1.3,f*.42,ink);g.fillStyle=ink;g.textAlign='left';g.textBaseline='middle';g.fillText({atari:'あたり',futsuu:'普通',hazure:'外れ'}[x.type],p+f*1.35,f*1.34);
        const room=w*.7-p-m;if(room>f*1.5){let k=f;const n=g.measureText(x.genre).width;if(n>room)k*=room/n;g.font=`900 ${k}px ${FONT}`;g.fillStyle=t[2];g.fillText(x.genre,p+m+f*.4,f*1.34);}
        const a=f*2.2,b=h-s*2.6;worn(g,w,h,g=>{g.translate(p,(a+b)/2);put(g,x.text,w-p*2,b-a,190,t[2],false,'left');});});
    },
    /* 塗りのはげた鉄の磁石。先は磨いた鉄 */
    magnet:(r,flip)=>pic(`m${r}${flip}`,r*3,r*3,g=>{
      seed=flip?91:17;g.translate(r*1.5,r*1.5);const y0=U.y*r,i=U.i*r,y=y0+U.leg*r,mid=(r+i)/2;
      [-1,1].forEach((s,n)=>{const red=(n===0)!==flip,[a,b,d]=red?['#e0392b','#b3231a','#5e0f0b']:['#2f6fc4','#1d4f9c','#0c2550'],p=half(r,s);g.save();g.clip(p);
        const stops=q=>{q.addColorStop(0,d);q.addColorStop(.14,a);q.addColorStop(.5,b);q.addColorStop(.86,b);q.addColorStop(1,d);return q;};
        g.fillStyle=stops(g.createRadialGradient(0,y0,i,0,y0,r));g.fillRect(-r,y0-r,r*2,r);g.fillStyle=stops(g.createLinearGradient(s*i,0,s*r,0));g.fillRect(s>0?0:-r,y0-.5,r,r*1.3);
        const l=s>0?i:-r,m=g.createLinearGradient(l,0,l+r-i,0);['#5b6166','#dfe3e5','#9ba1a5','#eceeef','#6b7176'].forEach((k,j)=>m.addColorStop(j/4,k));g.fillStyle=m;g.fillRect(l,y,r-i,r);
        spots(g,-r,-r,r*2,r*2.1,26,['rgba(0,0,0,.3)','rgba(40,18,8,.35)','rgba(255,255,255,.08)'],r*.2);
        /* 塗りの欠け */
        for(let k=0;k<26;k++){const q=rnd()*TAU/4,arc=k%2,X=arc?s*Math.sin(q)*(k%4<2?r:i):s*(k%4<2?r:i),Y=arc?y0-Math.cos(q)*(k%4<2?r:i):y0+rnd()*U.leg*r;g.fillStyle=k%3?'#7d8387':'#6a3a22';g.beginPath();g.ellipse(X,Y,rnd(r*.012,r*.05),rnd(r*.01,r*.035),rnd()*3,0,TAU);g.fill();}
        scratch(g,-r,-r,r*2,r*2.1,60);g.fillStyle='rgba(0,0,0,.55)';g.fillRect(-r,y-1.5,r*2,3);
        g.lineWidth=r*.05;g.strokeStyle='rgba(0,0,0,.5)';g.stroke(p);g.translate(r*.02,r*.022);g.lineWidth=r*.022;g.strokeStyle='rgba(255,255,255,.5)';g.stroke(p);g.restore();
        g.font=`900 ${r*.4}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillStyle='rgba(0,0,0,.45)';g.fillText(red?'N':'S',s*mid+2,y-r*.2+3);g.fillStyle='#efe9dc';g.fillText(red?'N':'S',s*mid,y-r*.2);});
      [-.62,.62].forEach(k=>screw(g,Math.sin(k)*mid*1.02,y0-Math.cos(k)*mid*1.02,r*.055));
    }),
    /* 壁に落ちる影。磁石が回っても、落ちる向きは変わらない */
    shade:r=>pic('s'+r,r*3,r*3,g=>{g.translate(r*1.5,r*1.5);g.shadowColor='rgba(0,0,0,.75)';g.shadowBlur=r*.13*V.Q;g.fillStyle='rgba(0,0,0,.45)';g.fill(half(r,-1));g.fill(half(r,1));}),
    tag:(name,w,h)=>pic(`n|${name}|${w}|${h}`,w,h,g=>{seed=5;g.translate(5,4);g.scale((w-10)/w,(h-14)/h);board(g,TONE.hazure,w,h,5);round(g,6,6,w-12,h-12,3);g.strokeStyle='rgba(240,237,230,.75)';g.lineWidth=2;g.stroke();const s=h*.075;screw(g,s*2.6,h/2,s);screw(g,w-s*2.6,h/2,s);g.translate(w/2,h/2);put(g,name,w-s*11,h*.8,h*.62,'#fff',true);}),
    /* 重い火花と、当たった所の閃光 */
    fx(e,u){
      c.save();c.globalCompositeOperation='lighter';
      if(e.life){const v=1-u/e.life,d=(1-Math.exp(-u*1.4))/1.4,x=e.x+e.vx*1.15*d,y=e.y+e.vy*1.15*d+700*u*u;c.strokeStyle=`rgba(255,${Math.round(120+110*v)},${Math.round(40+150*v*v)},${Math.min(1,v*1.6)})`;c.lineWidth=e.size*.7*v+.6;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x-e.vx*.05*v,y-(e.vy+1400*u)*.05*v);c.stroke();}
      else if(e.a>.9){const a=.8*(1-u/.35);if(a>0){const q=c.createRadialGradient(e.x,e.y,0,e.x,e.y,190*e.k);q.addColorStop(0,`rgba(255,226,170,${a})`);q.addColorStop(.3,`rgba(${e.rgb},${a*.4})`);q.addColorStop(1,'rgba(255,120,20,0)');c.fillStyle=q;c.fillRect(e.x-200*e.k,e.y-200*e.k,400*e.k,400*e.k);}}
      c.restore();
    }
  };
};
