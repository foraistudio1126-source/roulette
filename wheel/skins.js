/* シンプルなルーレットの見た目。ここにあるのは磁砲の4デザイン（roulette.html / bg.js / bg-m3.js / 鉄工所）に合わせたもの。ダーツの的などは looks.js。
   それぞれ {bg:[[名前,表示名]], back(名前)=背景を描く, paint(項目,当たり)=盤を描く, turn(角度,ぶれ,進み具合), pin=針, load(), fit()}
   makeSkins($) は、ルーレット1つ分の見た目の一式を作る（$=そのルーレットの部品を名前で取り出す関数）。一式を S とすると、
   S.k=1単位を何画素で描くか、S.mag=真ん中に磁石を描くか（magnet:true の見た目だけ）、S.many=いくつも並べているか、S.slot=何番目のルーレットか（音は0番だけが鳴らす） */
window.SkinSets=[]; // looks.js・park.js が足す見た目
window.makeSkins=(function(){
  const TAU=Math.PI*2,CX=960,CY=478,id=i=>document.getElementById(i),{shape:_,SHAPES,fieldPath}=TVDesign,PATH={};
  /* Material 3 の図形を x,y を中心に、差し渡し size で塗る */
  window.TVShape=(c,name,x,y,size,color,rot=0)=>{const [w,h,d]=SHAPES[name],k=size/Math.max(w,h);c.save();c.translate(x,y);c.rotate(rot);c.scale(k,k);c.translate(-w/2,-h/2);c.fillStyle=color;c.fill(PATH[name]=PATH[name]||new Path2D(d));c.restore();};
  const back=()=>{const x=id('back2d').getContext('2d');x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.clearRect(0,0,1920,1080);return x;};
  const image=(src,color='')=>{id('bgimg').style.background=src?`url(${src}) center/cover no-repeat`:color;};
  /* 絵は1度だけ読み込んで、すべてのルーレットで使い回す */
  const IMG={},img=src=>IMG[src]||(IMG[src]=Gen.img(src).catch(e=>{delete IMG[src];throw e;}));
  /* 盤を描く下書き（900×900 を2倍で描く。すべてのルーレットで使い回す）。中心を 0,0、1 = 画面の1px にして返す。描いたら show() で画面の盤に写す */
  const work=document.createElement('canvas');work.width=work.height=1800;
  const face=()=>{const g=work.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,1800,1800);g.setTransform(2,0,0,2,900,900);return g;};
  const pie=(g,a,b,r0,r1)=>{g.beginPath();g.arc(0,0,r1,a-TAU/4,b-TAU/4);g.arc(0,0,r0,b-TAU/4,a-TAU/4,true);g.closePath();};
  const ns=(g,r,red,blue,ink,font,size)=>{ // 真ん中の磁石
    g.fillStyle=red;g.beginPath();g.arc(0,0,r,Math.PI,0);g.fill();g.fillStyle=blue;g.beginPath();g.arc(0,0,r,0,Math.PI);g.fill();
    g.font=font(size);g.textAlign='center';g.textBaseline='middle';g.fillStyle=ink[0];g.fillText('N',0,-r*.46);g.fillStyle=ink[1];g.fillText('S',0,r*.50);};
  const ART=document.createElement('canvas'),DISC={}; // 写実の盤の下書きと、描画面（見た目ごとに1つ。ルーレットの数だけ盤の絵を持つ）
  const make=$=>{
  const turn=a=>{$('wheel').style.transform=`rotate(${a}rad)`;};
  const show=()=>{const c=$('wheel'),g=c.getContext('2d'),n=S.many?900:1800;if(c.width!==n)c.width=c.height=n;g.clearRect(0,0,n,n);g.imageSmoothingQuality='high';g.drawImage(work,0,0,n,n);};
  const S={k:1,mag:true,many:false,slot:0};
  /* 写実の円盤を作る。o: {R:半径, rim:枠の外側の半径, box:光の絵の幅, dir+light・spec・lut, gain, hub・pin・rail:絵, art(g,項目,当たり)=盤の色と文字, more():ほかの絵, over(g,角度,ぶれ,進み具合)=向きの変わらない物} */
  const real=o=>{
    let D=null,cv,cx,pg=null,pk=1,seen='';const B=o.box||920,art=ART;
    const open=async()=>{
      const [light,spec,lut]=await Promise.all([o.light,o.spec,o.lut].map(f=>f&&img(o.dir+f))),A=await o.more?.()||{},gl=document.createElement('canvas');
      await Promise.all([o.hub,o.pinImg].map(f=>f&&img(o.dir+f)));
      return{A,gl,disc:Disc(gl,{r:o.R/(B/2),light,spec,lut,gain:[2/.8,o.shine??.3],sisal:o.sisal,rings:o.rings})};};
    const s={kind:'real',...o,back(n){back();image(o.dir+(S.many?'many-':'bg-')+n+'.webp');},
      async load(n){
        D=await(DISC[o.dir]||(DISC[o.dir]=open().catch(e=>{delete DISC[o.dir];throw e;})));s.A=D.A;s.disc=D.disc;
        await Promise.all([img(o.dir+'bg-'+n+'.webp'),S.many&&img(o.dir+'many-'+n+'.webp')]);
      },
      wear(){cv=$('disc');cx=cv.getContext('2d');pg=$('over').getContext('2d');Object.assign(cv.style,{left:CX-B/2+'px',top:CY-B/2+'px',width:B+'px',height:B+'px'});
        for(const [k,f] of[['hub',o.hub],['pinst',o.pinImg]]){$(k).hidden=!f;if(f)$(k).src=o.dir+f;}},
      fit(){if(!D||!cv)return;const n=Math.round(Math.min(1800,Math.max(S.many?320:600,B*S.k)));D.disc.size(n);cv.width=cv.height=n;pk=Math.min(1.6,Math.max(S.many?.35:.6,S.k));$('over').width=$('over').height=920*pk;s.last=null;seen='';},
      paint(items,lit){const g=art.getContext('2d'),z=S.many?1024:2048,k=z/2/o.R;if(art.width!==z)art.width=art.height=z;g.setTransform(1,0,0,1,0,0);g.fillStyle='#15171a';g.fillRect(0,0,z,z);g.setTransform(k,0,0,k,z/2,z/2);o.art(g,items,lit,s);D.disc.art(art,items.length,S.slot);s.last=null;seen='';},
      turn(a,blur,c){const key=a+'_'+blur;if(key!==seen){seen=key;D.disc.draw(a,blur,S.slot);cx.globalCompositeOperation='copy';cx.drawImage(D.gl,0,0);} // 止まっている間は描き直さない
        if(!o.over)return;pg.setTransform(pk,0,0,pk,460*pk,460*pk);o.over(pg,a,blur,c,s,pk);}};
    return s;};
  S.kit={back,image,img,show,face,pie,ns,real,TAU,CX,CY};

  // ══ レガシー：発光する円盤 ══
  {const F=s=>`700 ${s}px 'Helvetica Neue',Arial,'Noto Sans JP',sans-serif`;
  S.original={magnet:true,fonts:[`700 60px 'Noto Sans JP'`],bg:[['studio','スタジオ'],['aurora','オーロラ'],['sand','砂鉄'],['plain','無地']],
    back(n){back();image(n==='plain'?'':`bg/${n}.webp`,'#04050a');},turn,
    pin:`<svg viewBox="0 0 160 200"><defs><filter id="gl" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="7"/></filter></defs><path d="M80 118L50 34a32 32 0 0 1 60 0z" fill="#8fa8ff" filter="url(#gl)"/><path d="M80 118L52 36a29 29 0 0 1 56 0z" fill="#eef2ff" stroke="#5b78ff" stroke-width="2"/></svg>`,
    paint(items,lit){
      const g=face(),n=items.length,arc=TAU/n,R=392;
      g.save();g.shadowColor='rgba(110,140,255,.9)';g.shadowBlur=70;g.fillStyle='#070a1c';g.beginPath();g.arc(0,0,R+10,0,TAU);g.fill();g.restore();
      items.forEach((x,i)=>{
        const a=(i-.5)*arc,on=i===lit,odd=n%2&&i===n-1,c=odd?['#0d0d20','#3a2f78']:i%2?['#050c36','#1d40c4']:['#26030a','#ad1630'],q=g.createRadialGradient(0,0,110,0,0,R);
        if(on){q.addColorStop(0,'#fff2c0');q.addColorStop(1,'#ffb52e');}else{q.addColorStop(0,c[0]);q.addColorStop(1,c[1]);}
        pie(g,a,a+arc,S.mag?104:0,R);g.fillStyle=q;g.globalAlpha=lit>=0&&!on?.42:1;g.fill();
        g.save();g.rotate(i*arc);g.shadowColor=on?'transparent':odd?'#a98cff':i%2?'#6f9bff':'#ff5b78';g.shadowBlur=26;Gen.wedge(g,x,R-38,S.mag?122:58,arc,F,on?'#241200':'#f5f7ff',84);g.restore();g.globalAlpha=1;
      });
      g.save();g.shadowColor='#8fa6ff';g.shadowBlur=16;g.strokeStyle='rgba(205,215,255,.85)';g.lineWidth=2;
      for(let i=0;i<n;i++){const a=(i-.5)*arc-TAU/4;g.beginPath();g.moveTo((S.mag?104:30)*Math.cos(a),(S.mag?104:30)*Math.sin(a));g.lineTo(R*Math.cos(a),R*Math.sin(a));g.stroke();}
      g.shadowBlur=34;g.lineWidth=4;g.beginPath();g.arc(0,0,R,0,TAU);g.stroke();g.lineWidth=1.500;g.globalAlpha=.6;g.beginPath();g.arc(0,0,R+22,0,TAU);g.stroke();g.globalAlpha=1;
      for(let i=0;i<24;i++){const a=i*TAU/24;g.fillStyle=i%2?'#6f9bff':'#ff6b85';g.shadowColor=g.fillStyle;g.beginPath();g.arc((R+22)*Math.sin(a),-(R+22)*Math.cos(a),5,0,TAU);g.fill();}
      if(!S.mag){g.shadowColor='#8fa6ff';g.shadowBlur=30;g.fillStyle='#070a1c';g.strokeStyle='#dfe5ff';g.lineWidth=3;g.beginPath();g.arc(0,0,30,0,TAU);g.fill();g.stroke();g.fillStyle='#c4ccee';g.beginPath();g.arc(0,0,9,0,TAU);g.fill();g.restore();return;}
      g.restore();
      const r=g.createLinearGradient(0,-100,0,0),b=g.createLinearGradient(0,0,0,100);r.addColorStop(0,'#c4283f');r.addColorStop(1,'#5e0a18');b.addColorStop(0,'#101f86');b.addColorStop(1,'#2c55e0');
      ns(g,100,r,b,['#ffb3bf','#a9c4ff'],F,64);g.strokeStyle='#dfe5ff';g.lineWidth=3;g.beginPath();g.arc(0,0,100,0,TAU);g.stroke();g.beginPath();g.moveTo(-100,0);g.lineTo(100,0);g.stroke();
    }};}

  // ══ シンプル：赤と青の面だけ ══
  {const F=s=>`800 ${s}px -apple-system,'SF Pro Display',Inter,'Hiragino Sans','Noto Sans JP',sans-serif`,RED='#ff4245',BLUE='#0091ff';
  S.hig={magnet:true,fonts:[`800 60px Inter`,`900 60px 'Noto Sans JP'`],bg:[['aurora','極光'],['none','なし'],['poles','二極']],turn,
    back(n){image('','#0a0b12');const x=back();x.fillStyle='#0a0b12';x.fillRect(0,0,1920,1080);
      if(n==='poles'){for(const [y,h,e,c] of[[0,CY,'#3a0f14','255,66,69'],[CY,1080-CY,'#07233f','0,145,255']]){x.save();x.beginPath();x.rect(0,y,1920,h);x.clip();x.fillStyle=e;x.fillRect(0,0,1920,1080);x.fillStyle=`rgba(${c},.075)`;for(const r of[1000,760,560]){x.beginPath();x.arc(CX,CY,r,0,TAU);x.fill();}x.restore();}return;}
      if(n==='aurora')for(const [y,c] of[[-140,'255,66,69'],[1200,'0,145,255']]){const g=x.createRadialGradient(CX,y,0,CX,y,1180);for(let i=0;i<=16;i++){const t=i/16;g.addColorStop(t,`rgba(${c},${.42*(1-t)**2*(1+2*t)})`);}x.fillStyle=g;x.fillRect(0,0,1920,1080);}
      const g=x.createLinearGradient(0,-420,0,420);g.addColorStop(.47,RED);g.addColorStop(.53,BLUE);x.translate(CX,CY);x.globalAlpha=.55;x.lineWidth=2.500;x.strokeStyle=g;x.stroke(new Path2D(fieldPath(400,[520,680,900,1200,1700,2500,4000])));},
    pin:'<svg viewBox="0 0 160 200"><path d="M80 116c-5 0-8-3-10-8L48 50c-6-17 6-32 24-32h16c18 0 30 15 24 32l-22 58c-2 5-5 8-10 8z" fill="#fff" stroke="#0a0b12" stroke-width="8"/></svg>',
    paint(items,lit){
      const g=face(),n=items.length,arc=TAU/n,R=400;g.fillStyle='#0a0b12';g.beginPath();g.arc(0,0,R+10,0,TAU);g.fill();
      items.forEach((x,i)=>{
        const a=(i-.5)*arc,on=i===lit,odd=n%2&&i===n-1;pie(g,a,a+arc,0,R);g.fillStyle=on?'#fff':odd?'#4a4b57':i%2?BLUE:RED;g.globalAlpha=lit>=0&&!on?.32:1;g.fill();
        g.save();g.rotate(i*arc);Gen.wedge(g,x,R-36,S.mag?136:52,arc,F,on?'#0a0b12':'#fff',88);g.restore();g.globalAlpha=1;
      });
      g.strokeStyle='#0a0b12';g.lineWidth=8;if(n>1)for(let i=0;i<n;i++){const a=(i-.5)*arc-TAU/4;g.beginPath();g.moveTo(0,0);g.lineTo((R+2)*Math.cos(a),(R+2)*Math.sin(a));g.stroke();}
      g.fillStyle='#0a0b12';g.beginPath();g.arc(0,0,S.mag?122:30,0,TAU);g.fill();if(!S.mag){g.fillStyle='#fff';g.beginPath();g.arc(0,0,20,0,TAU);g.fill();return;}ns(g,112,RED,BLUE,['#fff','#fff'],F,74);
    }};}

  // ══ ポップ：波打つ円盤とパステルの面 ══
  {const F=s=>`900 ${s}px Roboto,'Noto Sans JP',sans-serif`,COL=[['#fda499','#3b0906'],['#adc3fe','#001946'],['#fadca3','#261a00'],['#fff8f7','#3b0906']],C=['#fda499','#ffbdb5','#ffd3cd','#fbe0dc'],D=['#adc3fe','#c3d2ff','#d9e2ff','#e6ebfb'];
  S.m3={magnet:true,fonts:[`900 60px 'Noto Sans JP'`,`900 60px Roboto`],bg:[['cookie','クッキーの波紋'],['poles','二極の色面'],['shapes','シェイプの磁場'],['none','なし']],turn,
    back(n){image('','#fff8f7');const x=back();x.fillStyle='#fff8f7';x.fillRect(0,0,1920,1080);
      if(n==='cookie')[[2700,'#fff0ee'],[2200,'#fceae7'],[1740,'#ffe2de'],[1320,'#ffd3cd']].forEach(([s,c],i)=>TVShape(x,'cookie',CX,CY,s,c,i*Math.PI/12));
      if(n==='poles'){x.fillStyle='#d9e2ff';x.fillRect(0,0,1920,1080);x.beginPath();x.moveTo(0,0);x.lineTo(0,CY);for(let i=0,s=-1;i<1920;i+=60,s=-s)x.quadraticCurveTo(i+30,CY+32*s,i+60,CY);x.lineTo(1920,0);x.fillStyle='#ffd3cd';x.fill();}
      if(n==='shapes'){const K=['cookie','clover','burst','pentagon','circle','sunny'];let s=7;const r=()=>(s=s*16807%2147483647)/2147483647;for(let i=0;i<9;i++)r();
        for(let j=0;j<6;j++){const q=545+128*j,m=Math.round(TAU*q/150),z=104*Math.max(.4,1-.14*j);for(let i=0;i<m;i++){const k=K[Math.floor(r()*6)],y2=r()<.14,t=TAU*(i+.5*(j%2))/m,X=CX+q*Math.cos(t),Y=CY+q*Math.sin(t);if(Y>880||(Y<150&&(X<260||X>1660)))continue;TVShape(x,k,X,Y,z,y2?'#fadca3':(Y<CY?C:D)[Math.min(j,3)],t*2);}}}},
    pin:'<svg viewBox="0 0 160 200"><path d="M80 124c-6 0-10-4-13-10L42 66C28 38 46 8 80 8s52 30 38 58l-25 48c-3 6-7 10-13 10z" fill="#3b0906" stroke="#fff8f7" stroke-width="9"/><circle cx="80" cy="50" r="15" fill="#fadca3"/></svg>',
    paint(items,lit){
      const g=face(),n=items.length,arc=TAU/n;TVShape(g,'cookie',0,0,872,'#3b0906');
      g.save();const [w,h,d]=SHAPES.cookie,k=836/w,p=new Path2D();p.addPath(new Path2D(d),new DOMMatrix([k,0,0,k,-w*k/2,-h*k/2]));g.clip(p);
      const col=i=>{let c=i%4;if(n%4===1&&i===n-1)c=2;return COL[n===2?i:c];}; // 端どうしが同じ色で並ばないようにする
      items.forEach((x,i)=>{const a=(i-.5)*arc,on=i===lit;pie(g,a,a+arc,0,470);g.fillStyle=on?'#fff':col(i)[0];g.fill();
        if(lit>=0&&!on){g.fillStyle='rgba(59,9,6,.42)';g.fill();}});
      g.restore();
      items.forEach((x,i)=>{g.save();g.rotate(i*arc);g.globalAlpha=lit>=0&&i!==lit?.5:1;Gen.wedge(g,x,364,S.mag?140:66,arc,F,i===lit?'#8f0d15':col(i)[1],88);g.restore();});
      if(!S.mag){TVShape(g,'cookie',0,0,104,'#fff8f7');TVShape(g,'cookie',0,0,76,'#3b0906');return;}
      TVShape(g,'cookie',0,0,264,'#fff8f7');g.save();g.beginPath();g.rect(-200,-200,400,200);g.clip();TVShape(g,'cookie',0,0,230,'#914b43');g.restore();g.save();g.beginPath();g.rect(-200,0,400,200);g.clip();TVShape(g,'cookie',0,0,230,'#485e92');g.restore();
      g.font=F(76);g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff8f7';g.fillText('N',0,-48);g.fillText('S',0,56);
    }};}

  // ══ 写実：鉄工所の円盤。絵は tools/generic/wheel.py（Blender） ══
  {const F=s=>`900 ${s}px 'M PLUS Black','Noto Sans JP',sans-serif`,R=356,HUB=102,COL=[['#b81f17','#f3ead4'],['#e4d8ba','#1c1a18'],['#1c4f96','#f3ead4'],['#e4d8ba','#1c1a18']];
  S.steel=real({magnet:true,dir:'wheel/',R,rim:445,light:'light.webp',spec:'spec.webp',lut:'lut.png',hub:'hub.webp',pinImg:'pin.webp',rail:['wheel/rail.webp','wheel/spin_off.webp'],fonts:[`900 60px 'M PLUS Black'`],bg:[['iron','鉄板'],['rust','さび'],['paint','塗装']],
    async more(){const [light0,light,...P]=await Promise.all(['light0','light',...[0,1,2,3,4,5].map(i=>`pegs_${i}`)].map(f=>img(`wheel/${f}.webp`)));return{P,light,light0};},
    art(g,items,lit,s){
      const n=items.length,arc=TAU/n,H=S.mag?HUB:40,col=i=>n%2&&i===n-1?['#c58a16','#1c1408']:n===2?COL[i*2]:n%4===2&&i===n-1?['#2c3034','#f3ead4']:COL[i%4];
      s.disc.light(S.mag?s.A.light:s.A.light0);$('hub').src=S.mag?'wheel/hub.webp':'wheel/hub0.webp';
      items.forEach((x,i)=>{const a=(i-.5)*arc,on=i===lit,[bg,fg]=on?['#ffc21c','#1a1206']:col(i);pie(g,a,a+arc,H,R+4);g.fillStyle=bg;g.fill();if(lit>=0&&!on){g.fillStyle='rgba(8,9,10,.5)';g.fill();}
        g.save();g.rotate(i*arc);g.globalAlpha=lit>=0&&!on?.55:1;Gen.wedge(g,x,R-26,S.mag?154:84,arc,F,fg,84);g.restore();});
      g.strokeStyle='#0d0e10';g.lineWidth=4;for(let i=0;i<n;i++){const a=(i-.5)*arc-TAU/4;g.beginPath();g.moveTo(0,0);g.lineTo(R*Math.cos(a),R*Math.sin(a));g.stroke();}
      if(S.mag){ns(g,128,'#c1251c','#1c5cb0',['#efe6d0','#efe6d0'],F,64);g.fillStyle='#0d0e10';g.fillRect(-128,-2,256,4);}
    },
    over(pg,a,blur,c,s,pk){const w=TAU/24,x=((a%w)+w)%w,i=Math.round(x/(w/6)),f=x-i*w/6,m=Math.min(4,Math.ceil(Math.abs(blur)/.03)||1),key=(a%TAU).toFixed(4)+pk+m;if(key===s.last)return;s.last=key; // くぎ24本。いちばん近いコマを、残りの角度だけ回す
      pg.clearRect(-460,-460,920,920);for(let q=0;q<m;q++){pg.save();pg.globalAlpha=1/(q+1);pg.rotate(f+(m>1?blur*q/m:0));pg.drawImage(s.A.P[i%6],-460,-460,920,920);pg.restore();}
      if(!S.mag){pg.save();pg.globalCompositeOperation='destination-out';pg.beginPath();pg.arc(0,0,240,0,TAU);pg.fill();pg.restore();}} // くぎの絵には、磁石の影が入っている。磁石なしでは消す
  });}
  for(const add of SkinSets)add(S,$);
  return S;};
  make.trim=(dir,n)=>{for(const k in DISC)DISC[k].then?.(d=>d.disc.trim(k===dir?n:1),()=>{});}; // いま使っていない盤の絵を捨てる
  return make;
})();
