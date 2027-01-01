/* 磁台の二次元版・写実。鉄工所の壁に掛かったU字の電磁石が、鉄板を組ごと吸い付ける。
   磁石・台座・鉄板・名札・回転灯の光は steel/stage/*.webp。磁砲の写実と同じ材質と照明で描き出した絵（tools/render-stage-2d.py）で、影も入っている。
   壁は steel/wall_*.webp（tools/stage-wall.py）、全体表示の板は磁砲と同じ steel/board_*.webp */
import {put,mark,drop,TAU,cl,mix,io,FONT,calm} from '../kit/kit.js';
const load=n=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=`steel/${n}.webp`;});
const font=new FontFace('Steel Sign','url(steel/MPLUS1p-Black.woff2)',{weight:'900'});document.fonts.add(font);
const KEYS=['rest0','rest1','spin','flip','mount0','mount1','tag','beam',...['idle','atari','hazure'].flatMap(t=>[`plate_${t}0`,`plate_${t}1`])],I={};
await Promise.all([...KEYS.map(async k=>{I[k]=await load('stage/'+k);}),...['idle','atari','hazure'].map(async k=>{I['board_'+k]=await load('board_'+k);}),font.load().catch(()=>{})]);
/* 種別ごとの [板, 文字の色] */
const TONE={wait:['idle','#100e0d'],futsuu:['idle','#100e0d'],atari:['atari','#100e0d'],hazure:['hazure','#e6e1d5']};
const LAMP={atari:['#ff1408',1.9],futsuu:['#ff8a10',2.6]}; // 回転灯の色と、1周の秒数（磁砲と同じ）
/* 溶鉱炉のそばでは、磁石や板にも火の色が付く（磁砲と同じ値） */
const HOT={magnet:'sepia(.35) saturate(1.5) hue-rotate(-12deg) brightness(.86)',plate:'sepia(.42) saturate(1.35) hue-rotate(-10deg) brightness(.88)'};
const canvas=(w,h)=>{const o=document.createElement('canvas');o.width=Math.max(1,Math.round(w));o.height=Math.max(1,Math.round(h));return o;};
/* 1枚に並べた絵を、コマごとに切り分ける。大きいまま毎コマ切り出すと、描くのが重い */
const cut=(im,w,h,n)=>im?Array.from({length:n},(_,i)=>{const o=canvas(w,h);o.getContext('2d').drawImage(im,-(i%6)*w,-Math.floor(i/6)*h);return o;}):[];
const SPIN=cut(I.spin,464,464,36),FLIP=cut(I.flip,464,464,17),BEAM=cut(I.beam,480,270,24);
SPIN.forEach((x,i)=>{I['spin'+i]=x;});FLIP.forEach((x,i)=>{I['flip'+i]=x;});delete I.spin;delete I.flip;delete I.beam;
/* 絵を (w,h) の大きさにする。四隅はそのまま、間は模様をなじませてつなぐ（roulette-steel.html の slab と同じ） */
function slab(img,w,h,F=40){
  const join=(src,len,size,v)=>{
    const o=v?canvas(src.width,len):canvas(len,src.height),x=o.getContext('2d'),m=Math.round(len/2);
    if(len===size||len>2*size-2*F){x.drawImage(src,0,0,o.width,o.height);return o;}
    const t=canvas(o.width,o.height),y=t.getContext('2d'),f=Math.min(F,m/2,(2*size-len)/2),fade=g=>{const q=g.createLinearGradient(...(v?[0,m-f,0,m+f]:[m-f,0,m+f,0]));q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(1,'#000');g.fillStyle=q;g.fillRect(0,0,o.width,o.height);};
    x.drawImage(src,0,0);y.drawImage(src,v?0:len-size,v?len-size:0);y.globalCompositeOperation='destination-in';fade(y);x.globalCompositeOperation='destination-out';fade(x);x.globalCompositeOperation='lighter';x.drawImage(t,0,0);return o;
  };
  return join(join(img,Math.round(w),img.width),Math.round(h),img.height,true);
}
/* 文字の塗りのかすれ（roulette-steel.html の WEAR と同じ） */
const WEAR=(()=>{
  let s=7;const rnd=()=>(s=s*16807%2147483647)/2147483647,o=canvas(1600,360),x=o.getContext('2d');
  for(let i=0;i<5200;i++){x.fillStyle=`rgba(0,0,0,${.15+rnd()*.5})`;x.beginPath();x.arc(rnd()*1600,rnd()*360,.4+rnd()*rnd()*2,0,7);x.fill();}
  for(let i=0;i<110;i++){x.strokeStyle=`rgba(0,0,0,${.12+rnd()*.35})`;x.lineWidth=.5+rnd()*1.1;const a=rnd()*1600,b=rnd()*360,l=14+rnd()*60;x.beginPath();x.moveTo(a,b);x.lineTo(a+l,b+(rnd()-.5)*l*.5);x.stroke();}
  return o;
})();
export default V=>{
  const {c,pic,round,label,U,PAD}=V;let wall='iron',hot={};
  /* 磁石まわりの絵。溶鉱炉では、火の色を付けた写しを使う */
  const art=k=>{if(wall!=='furnace'||!I[k])return I[k];if(!hot[k]){const o=hot[k]=canvas(I[k].width,I[k].height),x=o.getContext('2d');x.filter=HOT.magnet;x.drawImage(I[k],0,0);}return hot[k];};
  const paint=(g,w,h,f)=>{const o=canvas(w*V.Q,h*V.Q),p=o.getContext('2d');p.scale(V.Q,V.Q);p.save();f(p);p.restore();p.globalCompositeOperation='destination-out';for(let y=0;y<h;y+=360)for(let x=0;x<w;x+=1600)p.drawImage(WEAR,x,y);g.save();g.globalAlpha=.93;g.drawImage(o,0,0,w,h);g.restore();};
  const code=s=>[...s].reduce((a,x)=>a*31+x.codePointAt(0)&0xffffff,7);
  /* 鉄板を w×h で置く。絵のまわりには、影の分が 40px（板の倍率 k のとき 40k）ある */
  const sheet=(g,key,full,w,h,k=1)=>{const im=I[key],q=im?.width/full,W=w+80*k,H=h+80*k;if(im)g.drawImage(pic(`s|${wall}|${key}|${W}|${H}`,W,H,g=>{if(wall==='furnace')g.filter=HOT.plate;g.drawImage(slab(im,W/k*q,H/k*q),0,0,W,H);}),-40*k,-40*k,W,H);};
  const best=()=>{const l=V.sets.flat();return ['atari','futsuu'].find(k=>l.some(x=>x.type===k));};
  const ray=canvas(480,270),rx=ray.getContext('2d'),lampOn=(on,t)=>on&&t>V.tm.end&&best()?cl((t-V.tm.end)/.35):0;
  return{
    rgb:{atari:'255,170,60',futsuu:'255,214,160',hazure:'255,150,70'},veil:'rgba(7,8,9,.8)',stray:1,quake:16,bolt:['#fff3d0','#ff9d1f',5],corner:()=>6,
    dress:k=>{wall=k;hot={};return drop(`steel/wall_${k}.webp`,{iron:'#22262b',rust:'#2a1509',paint:'#12322a',furnace:'#141011'}[k]);},
    back(M,{on,t,fin}){
      /* 回転灯がつくと、部屋の明かりが落ちる */
      const a=lampOn(on,t);if(a){c.fillStyle=`rgba(3,4,7,${.4*a})`;c.fillRect(-40,-40,2000,1160);}
      /* 磁石を掛ける台座と、天井からのケーブル。絵の真ん中は、磁石の軸より 135 上 */
      if(fin<1)M.forEach(m=>{const k=V.B.r/150,im=art('mount'+m.i%2);if(!im)return;c.globalAlpha=1-fin;c.drawImage(im,m.x-280*k,m.y-485*k,560*k,700*k);c.globalAlpha=1;});
    },
    /* 磁石1つ。回転は10°ごと、磁力反転は10°ごとに描いた絵を使い、端数だけ回す（光の当たり方が、回転に引きずられない） */
    hang(m){
      const s=580*V.B.r/150*m.k,u=((m.turn%2)+2)%2*180,f=Math.round((u>180?360-u:u)/10),cell=(im,rot=0)=>{if(!im)return;c.save();c.translate(m.x,m.y);c.rotate(rot);c.drawImage(im,-s/2,-s/2,s,s);c.restore();};
      if(f>0&&f<18)return cell(art('flip'+(f-1)));
      if(m.rot%TAU){const i=Math.round(m.rot/TAU*36);return cell(art('spin'+i%36),m.rot-i*TAU/36);}
      const im=art(f?'rest1':'rest0');if(im)c.drawImage(im,m.x-s/2,m.y-s/2,s,s);
    },
    /* 回転灯の光。壁にも磁石にも板にも当たる。あたりは、反対側にも光る2灯 */
    front({on,t,fin}){
      const a=lampOn(on,t);if(!a||!BEAM.length)return;const k=best(),[col,rev]=LAMP[k],f=calm.matches?5:((t-V.tm.end)/rev*24+18)%24,i=Math.floor(f),u=f-i;
      rx.globalCompositeOperation='source-over';rx.clearRect(0,0,480,270);rx.globalCompositeOperation='lighter';
      (k==='atari'?[0,12]:[0]).forEach(o=>[[i+o,1-u],[i+o+1,u]].forEach(([n,w])=>{n%=24;rx.globalAlpha=w;rx.drawImage(BEAM[n],0,0);}));
      rx.globalAlpha=1;if(k==='atari'){rx.fillStyle='rgba(255,255,255,.04)';rx.fillRect(0,0,480,270);}rx.globalCompositeOperation='source-in';rx.fillStyle=col;rx.fillRect(0,0,480,270);
      c.save();c.globalAlpha=a*mix(.9,.4,fin);c.drawImage(ray,-20,-11,1960,1102);c.restore();
    },
    /* 回っている板は細かく震え、磁石に引かれる直前に浮き上がる */
    pose(o,p,{t,on}){if(!on)return;if(t<p.at)o.y+=Math.sin(t*90+p.k*2+p.who)*1.6;const u=t-V.tm.stop+.35;if(u>0&&t<V.tm.stop){o.rot+=Math.sin(t*75+p.k)*.02*io(cl(u/.35));o.y-=5*cl(u/.35);}},
    plate(x,look,mood,n=0){
      const {w,h}=V.B,[skin,ink]=TONE[look]||TONE.wait,open=!!TONE[look]&&look!=='wait';
      return pic(`p|${wall}|${look}|${mood}|${n%2}|${x.type}|${x.genre}|${x.text}`,w+PAD*2,h+PAD*2,g=>{
        g.translate(PAD,PAD);
        if(mood){g.shadowColor=mood==='ng'?'#ff2a12':'#ffa01e';g.shadowBlur=34*V.Q;round(g,2,2,w-4,h-4,6);g.fillStyle='#000';g.fill();g.fill();g.shadowBlur=0;}
        sheet(g,`plate_${skin}${n%2}`,680,w,h);
        if(skin==='hazure'||mood){g.save();round(g,0,0,w,h,6);g.clip();if(skin==='hazure'){g.fillStyle='rgba(14,14,17,.45)';g.fillRect(0,0,w,h);}if(mood){g.globalCompositeOperation='multiply';g.fillStyle=mood==='ng'?'#ff7a66':'#ffc36a';g.fillRect(0,0,w,h);}g.restore();}
        const a=h*(open?.26:.13),b=h*(open?.71:.87); // 開いた板は、上の4分の1が前の板に隠れる
        paint(g,w,h,g=>{g.save();g.translate(w/2,(a+b)/2);put(g,look==='wait'?x.genre:x.text,w-(open?34:76),b-a,h*.44,ink);g.restore();if(open)label(g,x,w/2,h*.835,h*.155,w-84,ink);});});
    },
    big(x){
      const {cw:w,ch:h}=V.B,[skin,ink]=TONE[x.type],low=h<130,side=low&&w>480,f=low?h*(side?.2:.155):cl(h*.15,18,30),p=Math.min(38,w*.085),k=cl(w/760,.62,1),W=w-14,H=h-16;
      return pic(`c|${wall}|${x.type}|${x.genre}|${x.text}`,w,h,g=>{
        g.translate(4,3);g.save();g.shadowColor='rgba(0,0,0,.8)';g.shadowBlur=10*V.Q;g.shadowOffsetX=4*V.Q;g.shadowOffsetY=7*V.Q;
        const im=I['board_'+skin];if(im)g.drawImage(pic(`t|${wall}|${skin}`,W,H,g=>{if(wall==='furnace')g.filter=HOT.plate;g.drawImage(slab(im,W/k,H/k,70),0,0,W,H);}),0,0,W,H);g.restore();
        g.save();round(g,0,0,W,H,7*k);g.clip();const q=g.createRadialGradient(W*.1,-H*.3,0,W*.1,-H*.3,W*1.3+H);q.addColorStop(0,'rgba(255,226,180,.2)');q.addColorStop(.3,'rgba(20,14,8,.03)');q.addColorStop(1,'rgba(6,7,12,.42)');g.fillStyle=q;g.fillRect(0,0,W,H);g.restore();
        paint(g,W,H,g=>{
          const hy=side?H*.31:f*(low?1.15:1.6);g.font=`900 ${f}px ${FONT}`;const name={atari:'あたり',futsuu:'普通',hazure:'外れ'}[x.type],m=g.measureText(name).width+f*2;
          g.fillStyle=ink;g.fillRect(p,hy-f*.72,m,f*1.44);g.save();g.globalCompositeOperation='destination-out';mark(g,x.type,p+f*.85,hy,f*.42,'#000');g.fillStyle='#000';g.textAlign='left';g.textBaseline='middle';g.fillText(name,p+f*1.5,hy+f*.05);g.restore();
          const col=W*.27,room=side?col-p:W-p*2-m-f*.5,gx=side?p:p+m+f*.45,gy=side?H*.7:hy;if(room>f*1.5){let s=f;const n=g.measureText(x.genre).width;if(n>room)s*=room/n;g.font=`900 ${s}px ${FONT}`;g.textAlign='left';g.textBaseline='middle';g.fillStyle=ink;g.fillText(x.genre,gx,gy+f*.05);}
          /* 条件が5つ以上で板が低いときは、種別を左に寄せるか小さくして、お題を大きく書く */
          const a=side?4:f*(low?1.95:2.5),b=H-(low?4:Math.max(16,H*.07)),l=side?col+p*.6:p;g.translate(l,(a+b)/2);put(g,x.text,W-p-l,b-a,190,ink,false,'left');});});
    },
    /* 名札。絵は影の分だけ B.nw×B.nh より大きい */
    tag:(name,w,h)=>{const k=h/90,W=w+80*k,H=h+80*k;return pic(`n|${wall}|${name}|${w}|${h}`,W,H,g=>{g.translate(40*k,40*k);sheet(g,'tag',450,w,h,k);paint(g,w,h,g=>{g.translate(w/2,h/2);put(g,name,w-h*.9,h*.8,h*.6,'#f0ece2',true);});});},
    /* 重い火花と、当たった所の閃光 */
    fx(e,u){
      c.save();c.globalCompositeOperation='lighter';
      if(e.life){const v=1-u/e.life,d=(1-Math.exp(-u*1.4))/1.4,x=e.x+e.vx*1.15*d,y=e.y+e.vy*1.15*d+700*u*u,g=Math.round(90+150*v),X=x-e.vx*.05*v,Y=y-(e.vy+1400*u)*.05*v;c.lineCap='round';for(const [w,s] of [[e.size*2.2,`rgba(255,${Math.round(g*.6)},20,${.2*v})`],[e.size*.6*v+.6,`rgba(255,${g},${Math.round(20+170*v*v)},${Math.min(1,v*1.6)})`]]){c.strokeStyle=s;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();}}
      else if(e.a>.9){const a=.8*(1-u/.35);if(a>0){const q=c.createRadialGradient(e.x,e.y,0,e.x,e.y,190*e.k);q.addColorStop(0,`rgba(255,226,170,${a})`);q.addColorStop(.3,`rgba(${e.rgb},${a*.4})`);q.addColorStop(1,'rgba(255,120,20,0)');c.fillStyle=q;c.fillRect(e.x-200*e.k,e.y-200*e.k,400*e.k,400*e.k);}}
      c.restore();
    }
  };
};
