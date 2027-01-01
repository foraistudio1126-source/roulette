/* シンプルなルーレットの「観覧車（写実）」。絵は tools/generic/park.py（Blender）。形の約束は skins.js と同じ。
   背景（柱と乗り場まで）は1枚の絵。骨組みは15度を6コマに分けた絵を回し、電球とゴンドラを上に描く */
SkinSets.push(function(S,$){
  const {back,image,img,TAU,CX}=S.kit,{cl}=Gen,DIR='wheel/park/';
  const Y0=400,R=315,FRAME=680,STEP=TAU/144,CELL=320,VIEW=204,DROP=74; // 軸の高さ、支点の円、骨組みの絵の幅、1コマの角度、ゴンドラの絵の1辺（画像と画面）、支点から絵の中心まで
  const NEAR=45/(45-1.32),SIGN=117.5; // 名札は手前にあるぶん大きく見える。支点から名札の真ん中まで
  const BG=[['day','昼'],['dusk','夕暮れ'],['night','夜']],LIT={day:0,dusk:.6,night:1};
  let theme='',F=[],cars=null,scene=null,names=[],kk=1,lit=-1,dim=0,last=0,speed=0,sway=0,swing=0;
  const cell=document.createElement('canvas'),cg=cell.getContext('2d');cell.width=cell.height=CELL;
  // 電球の位置（park.py の P と同じ）：[中心からの距離, 角度, 光る順番]
  const LED=[];for(let i=0;i<48;i++)LED.push([314.500,(i+.5)*TAU/48,0],[275.500,i*TAU/48,.12]);for(let i=0;i<24;i++)for(let k=1;k<7;k++)LED.push([155+121*k/7,i*TAU/24,.62-.07*k]);
  const dot=c=>{const k=document.createElement('canvas');k.width=k.height=64;const g=k.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);for(const [p,v] of[[0,'#fff'],[.10,'#fff'],[.17,c+' / .85)'],[.34,c+' / .24)'],[1,c+' / 0)']])q.addColorStop(p,v);g.fillStyle=q;g.fillRect(0,0,64,64);return k;};
  const HUE=Array.from({length:24},(_,i)=>dot(`hsl(${i*15} 95% 62%`)),GOLD=dot('hsl(40 100% 66%');
  /* 名札の文字。ペンキのかすれを、細かい傷で抜く */
  const label=x=>{const c=document.createElement('canvas');c.width=520;c.height=172;const g=c.getContext('2d');g.textAlign='center';g.textBaseline='middle';const f=s=>g.font=`900 ${s}px 'M PLUS Black','Noto Sans JP',sans-serif`;
    f(100);const Q=[...x],h=Math.ceil(Q.length/2),two=[Q.slice(0,h).join(''),Q.slice(h).join('')],fit=(T,m)=>Math.min(m,48000/Math.max(...T.map(t=>g.measureText(t).width))),s1=fit([x],142),s2=Q.length>1?fit(two,80):0; // 長い名前は2行
    f(Math.max(s1,s2));g.fillStyle='#211d1a';if(s2>s1){g.fillText(two[0],260,48);g.fillText(two[1],260,132);}else g.fillText(x,260,92);g.globalCompositeOperation='destination-out';
    let s=[...x].reduce((a,q)=>a*31+q.codePointAt(0)|0,7)>>>0||1;const r=()=>(s=s*48271%2147483647)/2147483647;
    for(let i=0;i<420;i++){g.globalAlpha=.25+.5*r();g.beginPath();g.ellipse(r()*520,r()*172,.6+r()**4*5,.6+r()**4*4,r()*3,0,TAU);g.fill();}
    for(let i=0;i<26;i++){g.globalAlpha=.12+.2*r();g.fillRect(r()*520,r()*120,1+r()*3,20+r()*70);}return c;};
  const slots=n=>n<7?n*Math.ceil(8/n):n; // 項目が少ないときは同じ項目のゴンドラを同じ数ずつ増やす。当たる割合は変わらない
  S.park={kind:'scene',quiet:true,snug:.1,turns:1.6,slots,fonts:[`900 60px 'M PLUS Black'`],bg:BG,
    async load(n){if(n===theme)return;const [a,...f]=await Promise.all([`car_${n}`,...[0,1,2,3,4,5].map(i=>`frame_${n}_${i}`),`bg-${n}`,`pin_${n}`].map(x=>img(DIR+x+'.webp')));cars=a;F=f.slice(0,6);scene=f[6];theme=n;},scene:()=>scene,
    fit(){kk=$('big').width/1920;},
    back(n){back();image(`${DIR}bg-${n}.webp`,'#0b0d14');this.pin=`<img src="${DIR}pin_${n}.webp" alt="">`;last=0;speed=sway=swing=0;},
    paint(items,l){names=items.map(label);lit=l;if(l<0)dim=0;},
    turn(a,blur,c){
      const n=c.n||names.length,M=slots(n),g=$('big').getContext('2d'),L=LIT[theme],q=Math.min(1.22,2*R*Math.sin(Math.PI/M)/166);if(!cars||!names.length)return;
      g.setTransform(kk,0,0,kk,0,0);g.clearRect(0,0,1920,1080);dim+=((lit>=0?1:0)-dim)*Math.min(1,c.dt*6);
      // 速さの変わりかたで、ゴンドラが振れる
      if(c.dt&&!Gen.calm){const v=c.state==='idle'?0:(a-last)/c.dt,acc=cl((v-speed)/c.dt,-14,14);swing+=(-17*sway-1.3*swing-.16*acc)*c.dt;sway=cl(sway+swing*c.dt,-.2,.2);speed=v;}last=a;
      // 骨組み。いちばん近いコマを、残りの角度だけ回す。速いときは、ぶれを重ねる
      const m=Math.min(4,Math.ceil(Math.abs(blur)/.022)||1);
      for(let j=0;j<m;j++){const b=a-(m>1?blur*j/m:0),i=Math.round(b/STEP),f=((i%6)+6)%6;g.save();g.globalAlpha=1/(j+1);g.translate(CX,Y0);g.rotate(b-f*STEP);g.drawImage(F[f],-FRAME/2,-FRAME/2,FRAME,FRAME);g.restore();}
      // 電球
      if(L){g.save();g.globalCompositeOperation='lighter';const t=c.clock,run=c.state==='run',won=lit>=0;
        const h=((t*(run?70:22))%360+360)%360,w=g.createRadialGradient(CX,Y0,90,CX,Y0,410);w.addColorStop(0,'transparent');w.addColorStop(.62,won?'hsl(40 90% 55% / .10)':`hsl(${h} 90% 60% / .10)`);w.addColorStop(1,'transparent');g.globalAlpha=L;g.fillStyle=w;g.fillRect(CX-420,0,840,820);
        for(const [r,th,o] of LED){const p=((o+th/TAU*2-t*(run?.7:.16))%1+1)%1,x=th+a,s=(r>200&&o<.2?26:20),b=won?.72+.28*Math.sin(t*9+th*12):.55+.45*Math.cos(p*TAU*2);g.globalAlpha=L*b;g.drawImage(won?GOLD:HUE[p*24|0],CX+r*Math.sin(x)-s/2,Y0-r*Math.cos(x)-s/2,s,s);}g.restore();}
      // ゴンドラ。円の上の場所ごとに見える向きが違うので、となりの絵と混ぜる
      const top=((Math.round(-a/TAU*M)%M)+M)%M,fast=Math.abs(blur)>.03,V=VIEW*q;
      for(let k=1;k<=M;k++){const j=(top+k)%M,i=j%n,t=j*TAU/M+a,u=((t/TAU*16)%16+16)%16,on=lit>=0&&j===top,row=n%6===1&&i===n-1?2:i%6;
        cg.globalCompositeOperation='source-over';cg.globalAlpha=1;cg.clearRect(0,0,CELL,CELL);const put=(p,al)=>{cg.globalAlpha=al;cg.drawImage(cars,p%16*CELL,row*CELL,CELL,CELL,0,0,CELL,CELL);cg.globalCompositeOperation='lighter';};
        const e=Math.floor(u),f=u-e;if(fast||f<.03||f>.97)put(Math.round(u),1);else{put(e,1-f);put(e+1,f);}
        const z=CELL/VIEW,S=Math.sin(t)*R*(NEAR-1),C=-Math.cos(t)*R*(NEAR-1)+SIGN*NEAR,tw=130*NEAR*z,thh=43*NEAR*z;cg.globalCompositeOperation='source-over';cg.globalAlpha=.93;cg.drawImage(names[i],CELL/2+S*z-tw/2,CELL/2+(C-DROP)*z-thh/2,tw,thh);
        if(dim>.01&&lit>=0&&!on){cg.globalCompositeOperation='source-atop';cg.globalAlpha=dim*(L?.62:.5);cg.fillStyle=L?'#05060e':'#1b2230';cg.fillRect(0,0,CELL,CELL);}
        g.save();g.translate(CX+R*Math.sin(t),Y0-R*Math.cos(t));g.rotate(sway*Math.cos(t)+(Gen.calm?0:.010*Math.sin(c.clock*1.3+j*1.9)));
        if(on){g.shadowColor=L?`rgba(255,206,120,${.9*dim})`:`rgba(255,255,255,${.95*dim})`;g.shadowBlur=(L?46:34)*kk;}
        g.drawImage(cell,-V/2,DROP*q-V/2,V,V);g.restore();}
    }};
});
