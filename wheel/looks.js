/* シンプルなルーレットに足した見た目：ダーツの的・ビアポン・観覧車・カジノ・ボードゲーム。
   立体の絵は tools/generic/looks.py と darts.py（Blender）。形の約束は skins.js と同じ */
SkinSets.push(function(S,$){
  const {back,image,img,pie,real,TAU,CX,CY}=S.kit,{cl,mix,io}=Gen;
  const SERIF=s=>`800 ${s}px 'Casino Mincho','Hiragino Mincho ProN','Yu Mincho',serif`,BLACK=s=>`900 ${s}px 'M PLUS Black','Noto Sans JP',sans-serif`,MARU=s=>`900 ${s}px 'M PLUS Rounded 1c','Hiragino Maru Gothic ProN','Noto Sans JP',sans-serif`;
  const mahogany=['generic/rail.webp','generic/spin_off.webp'];
  /* 盤の色分けと文字。tone(i)=[地の色,文字の色] */
  const slices=(g,items,lit,R,r1,r0,F,tone,win,dim=.5)=>{const n=items.length,arc=TAU/n;items.forEach((x,i)=>{
    const a=(i-.5)*arc,on=i===lit,[bg,fg]=on?win:tone(i,n);pie(g,a,a+arc,0,R+4);g.fillStyle=bg;g.fill();if(lit>=0&&!on){g.fillStyle=`rgba(8,7,8,${dim})`;g.fill();}
    g.save();g.rotate(i*arc);g.globalAlpha=lit>=0&&!on?.55:1;Gen.wedge(g,x,r0,r1,arc,F,fg,88);g.restore();});};
  const spokes=(g,n,r0,r1,w,c)=>{g.strokeStyle=c;g.lineWidth=w;for(let i=0;i<n;i++){const a=(i-.5)*TAU/n-TAU/4;g.beginPath();g.moveTo(r0*Math.cos(a),r0*Math.sin(a));g.lineTo(r1*Math.cos(a),r1*Math.sin(a));g.stroke();}};
  const ring=(g,r,w,c)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.arc(0,0,r,0,TAU);g.stroke();};
  const bigCtx=()=>{const c=$('big'),g=c.getContext('2d'),k=c.width/1920;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);g.setTransform(k,0,0,k,0,0);return g;};

  // ══ ダーツの的：麻の盤が回り、上に刺さった矢の所に決まる ══
  {const R=395,Q={bull:.055,outer:.115,in:.785,out:.850};
  S.dart=real({dir:'wheel/dart/',R,rim:441,box:832,light:'../../darts/light.webp',lut:'../../darts/lut.png',shine:0,sisal:true,rings:[Q.bull,Q.outer,Q.in,Q.out,0],pinImg:'pin.webp',rail:mahogany,fonts:[`800 60px 'Casino Mincho'`,`800 60px 'Casino Latin'`],bg:[['wood','板の壁'],['brick','れんが']],
    art(g,items,lit){
      const n=items.length,arc=TAU/n;g.fillStyle='#171412';g.fillRect(-R,-R,2*R,2*R);
      items.forEach((x,i)=>{const a=(i-.5)*arc,odd=n%2&&i===n-1,on=i===lit,[bg,fg]=on?['#ffce3a','#1a0f05']:odd?['#7c1512','#f3e2bd']:i%2?['#e6d2a4','#1a1512']:['#1c1916','#f0dfb6'];
        pie(g,a,a+arc,Q.outer*R,Q.in*R);g.fillStyle=bg;g.fill();pie(g,a,a+arc,Q.in*R,Q.out*R);g.fillStyle=i%2?'#0f6b3a':'#b5201a';g.fill();if(lit>=0&&!on){pie(g,a,a+arc,Q.outer*R,Q.out*R);g.fillStyle='rgba(8,6,4,.45)';g.fill();}
        g.save();g.rotate(i*arc);g.globalAlpha=lit>=0&&!on?.6:1;Gen.wedge(g,x,Q.in*R-16,64,arc,SERIF,fg,88);g.globalAlpha=1;
        g.translate(0,-.925*R);g.font="800 40px 'Casino Latin',serif";g.textAlign='center';g.textBaseline='middle';g.fillStyle='rgba(0,0,0,.8)';g.fillText(i+1,1,3.500);g.fillStyle='#d9d3c4';g.fillText(i+1,0,1.500);g.restore();});
      pie(g,0,TAU,0,Q.outer*R);g.fillStyle='#0f6b3a';g.fill();pie(g,0,TAU,0,Q.bull*R);g.fillStyle='#b5201a';g.fill();
    }});}

  // ══ ビアポン：ふちに赤いカップが並ぶ台。止まったあと、上のカップに玉が入る ══
  {const R=395,rad=n=>Math.min(64,.9*330*Math.sin(Math.PI/n)),at=n=>R-rad(n)-10,THROW=5.35,IN=6.15;
  S.cup=real({dir:'wheel/cup/',R,rim:425,light:'light.webp',spec:'spec.webp',lut:'lut.png',shine:.16,pinImg:'pin.webp',snug:.16,stop:5.3,lit:IN+.1,T:7.1,fonts:[`900 60px 'M PLUS Black'`],bg:[['deck','ウッドデッキ'],['table','ビアポン台']],
    async more(){const [cup,ball]=await Promise.all(['cup','ball'].map(f=>img(`wheel/cup/${f}.webp`)));return{cup,ball};},
    art(g,items,lit){const n=items.length,r=at(n);
      slices(g,items,lit,R,66,r-rad(n)-12,BLACK,(i,n)=>n%2&&i===n-1?['#e9b21c','#1b1406']:i%2?['#1d4c9e','#ffffff']:['#f1eee6','#1a2340'],['#ffb90f','#1b1406']);
      spokes(g,n,40,R,6,'#ffffff');pie(g,0,TAU,0,42);g.fillStyle='#c0211a';g.fill();ring(g,42,6,'#fff');ring(g,18,5,'#fff');},
    over(g,a,blur,c,s){
      g.clearRect(-460,-460,920,920);const n=c.n,q=rad(n)/90,r=at(n),w=320*q,m=Math.min(4,Math.ceil(Math.abs(blur)/.03)||1);
      for(let k=0;k<m;k++){g.globalAlpha=1/(k+1);for(let i=0;i<n;i++){const t=i*TAU/n+a+blur*k/m,x=r*Math.sin(t),y=-r*Math.cos(t);g.drawImage(s.A.cup,x-w/2,y-w/2,w,w);}}g.globalAlpha=1;
      const b=bigCtx();if(c.state==='idle'||c.t<THROW)return; // 玉：手前から大きく飛んできて、上のカップに入る
      const u=cl((c.t-THROW)/(IN-THROW)),t=c.win*TAU/n+a,tx=CX+r*Math.sin(t),ty=CY-r*Math.cos(t),e=c.t-IN,x=mix(CX+150,tx,u),y=mix(1120,ty,1-(1-u)**1.35),z=u<1?1+1.25*Math.sin(Math.PI*Math.min(1,u*.86+.14))+.25*(1-u):.92+.10*Math.exp(-e*4)*Math.cos(e*16),d=72*q*z;
      if(u<1){b.fillStyle=`rgba(0,0,0,${.28*u})`;b.beginPath();b.ellipse(x+26*z,y+46*(z-.6),d*.42,d*.40,0,0,TAU);b.fill();}
      b.drawImage(s.A.ball,x-d/2,y-d/2,d,d);
      if(e>0&&e<.7){for(let i=0;i<14;i++){const h=i*2.399,v=(60+38*((i*7)%5))*q*1.5,X=tx+Math.cos(h)*v*e*2.2,Y=ty+Math.sin(h)*v*e*1.5-150*q*e*(1-e*1.7);b.fillStyle=i%3?'rgba(246,184,66,.95)':'rgba(255,246,220,.95)';b.beginPath();b.arc(X,Y,Math.max(0,(7-9*e)*q),0,TAU);b.fill();}
        b.strokeStyle=`rgba(255,240,200,${.8*(1-e/.7)})`;b.lineWidth=4*q;b.beginPath();b.arc(tx,ty,rad(n)*(.35+.5*e/.7),0,TAU);b.stroke();}
      once(c,'in',IN,()=>{Gen.se('snap',.7,1.5);Gen.tick(420,.25,.16);});
    }});}
  // 音。いくつも並べているときは、1つ目だけが鳴らす
  let seen=new Set(),was=0;const once=(c,k,at,f)=>{if(c.t<was)seen.clear();was=c.t;if(c.state==='run'&&c.t>=at&&!seen.has(k)){seen.add(k);if(!S.slot)f();}};

  // ══ カジノ：盤と逆向きに玉が走り、落ちた目に決まる ══
  {const R=356,DROP=4.5,PK=332;
  S.casino=real({dir:'wheel/casino/',R,rim:477,light:'light.webp',spec:'spec.webp',lut:'lut.png',shine:.3,rail:mahogany,turns:3.2,quiet:true,fonts:[`800 60px 'Casino Mincho'`],bg:[['green','緑の台'],['blue','青の台']],
    async more(){const [ball,...H]=await Promise.all(['ball',...[0,1,2,3,4,5].map(i=>'hub_'+i)].map(f=>img(`wheel/casino/${f}.webp`)));return{ball,H};},
    art(g,items,lit){const n=items.length;
      slices(g,items,lit,R,142,300,SERIF,(i,n)=>n%2&&i===n-1?['#0b5a30','#f4ead0']:i%2?['#161315','#f4ead0']:['#a01410','#f8ecd2'],['#ffcf4a','#2a1405']);
      pie(g,0,TAU,306,R+4);g.fillStyle='rgba(0,0,0,.34)';g.fill(); // 玉の入る、一段低い所
      spokes(g,n,130,R,5,'#e8c06a');ring(g,306,5,'#e8c06a');ring(g,R-3,6,'#c79a45');},
    over(g,a,blur,c,s){
      g.clearRect(-460,-460,920,920);const q=TAU/4,x=((a%q)+q)%q,i=Math.round(x/(q/6)),f=x-i*q/6; // 十字の柱は4回で同じ形に戻る。15度ごとの絵を、残りの角度だけ回す
      g.save();g.rotate(f);g.drawImage(s.A.H[i%6],-160,-160,320,320);g.restore();
      if(c.state==='idle')return;
      const arc=TAU/c.n,home=c.win*arc+.12*arc,t=c.t;let th,r=PK,h=0,sp=0;
      if(t<DROP){const u=t/DROP;const e=(1-u)**1.55;th=s.drop+TAU*6*e;sp=TAU*6*1.55*(1-u)**.55/DROP*c.dt;r=mix(402,PK,io(cl((u-.80)/.2)));if(u<.05)g.globalAlpha=u/.05;}
      else{const e=t-DROP,k=Math.exp(-e*5);th=home+a+arc*.3*k*Math.sin(e*17);r=PK+26*k*Math.abs(Math.cos(e*13))*cl(e*20);h=16*k*Math.abs(Math.sin(e*13));}
      const m=Math.min(10,1+Math.floor(sp*400/9));for(let j=0;j<m;j++){const p=th+(m>1?sp*j/m:0),X=r*Math.sin(p),Y=-r*Math.cos(p),al=g.globalAlpha;g.globalAlpha=al*(m>1?(j?2/m:.75):1);
        g.fillStyle='rgba(0,0,0,.5)';g.beginPath();g.ellipse(X+5+h*.5,Y+8+h,16,15,0,0,TAU);g.fill();g.drawImage(s.A.ball,X-21,Y-21,42,42);g.globalAlpha=al;}
      g.globalAlpha=1;for(let j=0;j<5;j++)once(c,'b'+j,DROP+j*.24,()=>Gen.tick(1500-j*120,.16/(1+j*.5),.05));
    },
    /* 玉の落ちる所。DROP のときの盤の角度から逆算する */
    plan(c){S.casino.drop=c.win*TAU/c.n+.12*TAU/c.n+c.angle(DROP);}});}

  // ══ ボードゲーム：色とりどりのルーレット盤と、すごろくの町 ══
  {const R=356,COL=['#e5342b','#f5c518','#2b78c8','#ee7f1b','#3aa545','#e0559a','#7d4bb0'];
  S.board=real({dir:'wheel/board/',R,rim:442,light:'light.webp',spec:'spec.webp',lut:'lut.png',shine:.12,hub:'hub.webp',pinImg:'pin.webp',fonts:[`900 60px 'M PLUS Rounded 1c'`],bg:[['town','すごろくの町'],['desk','机の上']],
    art(g,items,lit){const n=items.length,tone=i=>{const k=n%7===1&&i===n-1?4:i%7;return[COL[k],k===1?'#4a2c00':'#ffffff'];};
      slices(g,items,lit,R,122,R-24,MARU,tone,['#ffffff','#d3221a'],.38);spokes(g,n,90,R,7,'#fffaf0');ring(g,R-4,9,'#fffaf0');}});}

  // ══ 観覧車：ゴンドラはいつも上を向く。てっぺんに来た項目に決まる ══
  {const R=305,Y0=400,CARS=6;let C=[],G=[],D=[],frame=null,theme='night',kk=0,glow=[];
  const THEME={night:{name:'夜景',steel:'#8fa3ff',dark:'#1b1d4a',bulb:['#ff5c8a','#ffd34d','#5cc8ff','#8dff9a'],lit:1},dusk:{name:'夕焼け',steel:'#ffe3c2',dark:'#4a2348',bulb:['#ffd27a','#ff8f6b','#fff1c9','#ffb1c8'],lit:.75},day:{name:'青空',steel:'#ffffff',dark:'#7b93ab',bulb:['#ff4f64','#ffc61a','#2f9bff','#37bf5a'],lit:0}};
  const seeded=s=>()=>(s=s*16807%2147483647)/2147483647;
  function sky(x,n){
    const r=seeded(41),grad=(y0,y1,L)=>{const g=x.createLinearGradient(0,y0,0,y1);L.forEach(([p,c])=>g.addColorStop(p,c));return g;},blob=(X,Y,q,c)=>{const g=x.createRadialGradient(X,Y,0,X,Y,q);g.addColorStop(0,c);g.addColorStop(1,c.replace(/[^,]+\)$/,'0)'));x.fillStyle=g;x.fillRect(X-q,Y-q,2*q,2*q);};
    if(n==='day'){
      x.fillStyle=grad(0,900,[[0,'#2a86dc'],[.6,'#8ccbf5'],[1,'#e4f5ff']]);x.fillRect(0,0,1920,1080);
      for(const [X,Y,s] of[[250,300,1.2],[1640,240,1.35],[1360,560,.8],[470,610,.75],[1800,520,.7]])for(let i=0;i<26;i++){const u=r()*2-1;blob(X+u*170*s,Y+(r()*30-34*(1-u*u))*s,(38+52*(1-u*u)*r()+20)*s,`rgba(255,255,255,${.22+.2*r()})`);}
      for(const [Y,h,c,k] of[[850,70,'#8fc3a5',.0021],[905,46,'#5fa66c',.0043]]){x.fillStyle=c;x.beginPath();x.moveTo(0,1080);for(let X=0;X<=1920;X+=12)x.lineTo(X,Y-h*Math.sin(X*k+Y)-h*.4*Math.sin(X*k*2.7));x.lineTo(1920,1080);x.fill();}
      x.fillStyle=grad(930,1080,[[0,'#4c9a4e'],[1,'#2f7a3a']]);x.fillRect(0,950,1920,130);
      for(let i=0;i<54;i++){const X=r()*1920,s=22+r()*30;x.fillStyle=['#2f7f3d','#3b9148','#287036'][i%3];x.beginPath();x.arc(X,958-s*.4,s,0,TAU);x.arc(X+s*.8,962-s*.2,s*.7,0,TAU);x.fill();}
      return;}
    const N=n==='night';x.fillStyle=N?grad(0,960,[[0,'#04061a'],[.5,'#141445'],[.85,'#46266e'],[1,'#8a3f78']]):grad(0,960,[[0,'#2a2a66'],[.38,'#8a3f7a'],[.68,'#ee7560'],[1,'#ffc777']]);x.fillRect(0,0,1920,1080);
    if(N){for(let i=0;i<230;i++){const y=r()**1.6*620,s=.6+r()*1.4;x.fillStyle=`rgba(225,232,255,${.25+.7*r()*(1-y/700)})`;x.beginPath();x.arc(r()*1920,y,s,0,TAU);x.fill();}}
    else{blob(1500,770,620,'rgba(255,226,150,.75)');blob(1500,770,130,'rgba(255,250,225,.99)');for(let i=0;i<34;i++){const X=r()*1920,Y=180+r()*420,w=160+r()*340;x.save();x.translate(X,Y);x.scale(1,.09);blob(0,0,w,`rgba(255,${150+60*r()|0},${130+50*r()|0},.38)`);x.restore();}}
    for(const [base,hh,col,win] of N?[[930,250,'#1c1746','rgba(255,214,140,'],[985,190,'#0c0a26','rgba(255,196,110,']]:[[930,220,'#7d3a63','rgba(255,220,150,'],[985,170,'#33183f','rgba(255,214,130,']]){
      let X=-20;while(X<1940){const w=44+r()*92,h=hh*(.35+.65*r());x.fillStyle=col;x.fillRect(X,base-h,w,h+160);if(r()<.25)x.fillRect(X+w/2-2,base-h-34,4,34);
        for(let y=base-h+12;y<base-6;y+=15)for(let q=X+8;q<X+w-9;q+=13)if(r()<(N?.42:.2)){x.fillStyle=win+(.25+.7*r())+')';x.fillRect(q,y,6,8);}X+=w+r()*7;}}
    x.fillStyle=N?grad(970,1080,[[0,'#0b0a22'],[1,'#05040f']]):grad(970,1080,[[0,'#2a1233'],[1,'#160a1d']]);x.fillRect(0,985,1920,95);
    for(let i=0;i<70;i++){const X=r()*1920,c=['255,170,90','255,214,140','120,190,255','255,110,150'][i%4];blob(X,975+r()*20,14+r()*20,`rgba(${c},${N?.75:.45})`);} // 地面の近くの、にじんだ明かり
  }
  /* 回る骨組み。n 本の柱の先にゴンドラが付く */
  function build(n,k){
    const T=THEME[theme],W=2*(R+40),c=document.createElement('canvas');c.width=c.height=W*k;const g=c.getContext('2d');g.setTransform(k,0,0,k,W*k/2,W*k/2);const P=(r,a)=>[r*Math.sin(a),-r*Math.cos(a)];
    const pass=(col,w,off)=>{g.save();g.translate(0,off);g.strokeStyle=col;g.lineCap='round';g.lineWidth=w;for(const r of[R,R-44])  {g.beginPath();g.arc(0,0,r,0,TAU);g.stroke();}
      g.lineWidth=w*.55;const m=Math.max(4,Math.round(48/n))*n;g.beginPath();for(let i=0;i<=m*2;i++)g.lineTo(...P(i%2?R:R-44,i*TAU/m/2));g.stroke();
      g.lineWidth=w*.8;const s=n<6?n*3:n<9?n*2:n;for(let i=0;i<s;i++){const a=i*TAU/s;g.beginPath();g.moveTo(...P(20,a+.9));g.lineTo(...P(R,a));g.moveTo(...P(20,a-.9));g.lineTo(...P(R,a));g.stroke();}
      g.lineWidth=w*.5;g.beginPath();g.arc(0,0,R*.46,0,TAU);g.stroke();g.restore();};
    pass(T.dark,8,3);if(T.lit){g.shadowColor=theme==='night'?'#5a78ff':'#ff9a5a';g.shadowBlur=26*k*T.lit;}pass(T.steel,4.500,0);g.shadowBlur=0;return c;}
  const dot=c=>{const k=document.createElement('canvas');k.width=k.height=64;const g=k.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'#fff');q.addColorStop(.16,c);q.addColorStop(.3,c+'88');q.addColorStop(1,c+'00');g.fillStyle=q;g.fillRect(0,0,64,64);return k;};
  const size=n=>Math.min(1.15,2*R*Math.sin(Math.PI/n)/194);
  S.ferris={kind:'scene',quiet:true,snug:.1,turns:2.6,fonts:[`900 60px 'M PLUS Rounded 1c'`],bg:Object.entries(THEME).map(([k,v])=>[k,v.name]),
    async load(){if(!C.length)C=await Promise.all(Array.from({length:CARS},(_,i)=>img(`wheel/ferris/car_${i}.webp`)));},
    fit(){kk=$('big').width/1920;frame=null;},
    scene:()=>document.getElementById('back2d'),
    back(n){theme=n;frame=null;glow=THEME[n].bulb.map(dot);if(S.slot)return;image('','#070818');sky(back(),n);
      const x=document.getElementById('back2d').getContext('2d'),T=THEME[n]; // 支える柱と乗り場
      for(const [w,c,o] of[[26,T.dark,0],[14,T.steel,-3]]){x.strokeStyle=c;x.lineWidth=w;x.lineCap='round';for(const s of[-1,1]){x.beginPath();x.moveTo(CX+o,Y0);x.lineTo(CX+s*250+o,1000);x.stroke();}x.lineWidth=w*.5;for(const u of[.42,.72]){x.beginPath();x.moveTo(CX-250*u,Y0+600*u);x.lineTo(CX+250*u,Y0+600*u);x.stroke();}}
      const g=x.createLinearGradient(0,985,0,1080);g.addColorStop(0,n==='day'?'#d8dde2':'#3a3766');g.addColorStop(1,n==='day'?'#8c97a3':'#14122e');x.fillStyle=g;x.beginPath();x.moveTo(560,1080);x.lineTo(620,990);x.lineTo(1300,990);x.lineTo(1360,1080);x.fill();},
    pin:'<svg viewBox="0 0 80 100"><path d="M40 96L14 40a29 29 0 1 1 52 0z" fill="#ff3f6e" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path d="M40 12l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#fff"/></svg>',
    paint(items,lit){
      const n=items.length;G=items.map((x,i)=>{const im=C[n%CARS===1&&i===n-1?2:i%CARS],c=document.createElement('canvas'),z=S.many?.55:1;c.width=c.height=440*z;const g=c.getContext('2d');g.scale(z,z);g.drawImage(im,0,0,440,440);
        g.fillStyle='#1d1a33';g.textAlign='center';g.textBaseline='middle';g.font=MARU(100);const w=g.measureText(x).width,s=Math.min(100,320/w*100);g.font=MARU(s);g.fillText(x,220,314);
        if(lit>=0&&i!==lit){g.globalCompositeOperation='source-atop';g.fillStyle='rgba(8,8,30,.55)';g.fillRect(0,0,440,440);}return c;});
      if(!frame||frame.n!==n){frame=build(n,Math.max(1,kk));frame.n=n;}this.win=lit;},
    turn(a,blur,c){
      const n=c.n||G.length,g=bigCtx(),W=2*(R+40),q=size(n),T=THEME[theme];if(!frame){frame=build(n,Math.max(1,kk));frame.n=n;}
      g.save();g.translate(CX,Y0);g.rotate(a);g.drawImage(frame,-W/2,-W/2,W,W);g.restore();
      const m=72,ph=Math.floor(c.clock*(c.state==='run'?9:2.5));if(T.lit)g.globalCompositeOperation='lighter';
      for(let i=0;i<m;i++)for(const [r,s] of[[R,1],[R-44,.7]]){const t=i*TAU/m+a,on=T.lit?((i+ph)%4===0?1:.62):.9,d=(T.lit?34:20)*s;g.globalAlpha=on;g.drawImage(glow[(i>>1)%4],CX+r*Math.sin(t)-d/2,Y0-r*Math.cos(t)-d/2,d,d);}
      g.globalAlpha=1;g.globalCompositeOperation='source-over';
      const h=g.createRadialGradient(CX-10,Y0-12,4,CX,Y0,46);h.addColorStop(0,'#fff');h.addColorStop(.5,'#ffd36b');h.addColorStop(1,'#c5721b');g.fillStyle=h;g.beginPath();for(let i=0;i<20;i++){const r=i%2?46:34,t=i*TAU/20+a;g.lineTo(CX+r*Math.sin(t),Y0-r*Math.cos(t));}g.fill();
      const w=220*q,order=[...Array(n).keys()].sort((i,j)=>(i===this.win)-(j===this.win));
      for(const i of order){const t=i*TAU/n+a,x=CX+R*Math.sin(t),y=Y0-R*Math.cos(t),sw=Gen.calm?0:.05*Math.sin(c.clock*1.7+i*1.9)+cl(blur*5,-.16,.16)*Math.cos(t); // 少し揺れる
        g.save();g.translate(x,y);g.rotate(sw);if(i===this.win){g.shadowColor='#ffdf80';g.shadowBlur=60*kk;}g.drawImage(G[i],-w/2,-20*q,w,w);g.restore();}
    }};}
});
