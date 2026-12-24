/* バトルの登場演出。battle.js の登場の画面（#battle-card）の後ろに canvas で描く。
     design=そのルーレットのデザイン（レガシー・シンプル・ポップ・写実で別の絵） / poker=ポーカー台
     legacy=レガシー版の背景（砂鉄・スタジオ・オーロラ） / thunder=雷 / flip=反転
   座標は 1920×1080。at は名前が出る時刻（秒）、se は [時刻, 音, 音量, 速さ] */
window.TVBattleFx=(function(){
  const LIST=[['design','四つのデザイン'],['poker','ポーカー台'],['legacy','レガシーの背景'],['thunder','雷'],['flip','反転']];
  const W=1920,H=1080,X=W/2,Y=H/2,RED='255,66,69',BLUE='46,134,255',PI=Math.PI;
  const SE={last:'se_last',sparks:'se_sparks',snap:'se_snap',reveal:'se_reveal',start:'se_start',rotation:'se_rotation',warning:'se_result_warning'};
  const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cl=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),part=(t,a,b)=>cl((t-a)/(b-a));
  const out=v=>1-(1-v)**3,io=v=>v<.5?4*v**3:1-(2-2*v)**3/2,back=v=>1+2.7*(v-1)**3+1.7*(v-1)**2;
  const rng=s=>()=>(s=s*16807%2147483647)/2147483647;
  const sheet=(w=W,h=H)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
  const cover=(x,im,z=1)=>{const k=Math.max(W/im.width,H/im.height)*z;x.drawImage(im,X-im.width*k/2,Y-im.height*k/2,im.width*k,im.height*k);};
  const glow=(x,a,b,r,col,al)=>{const g=x.createRadialGradient(a,b,0,a,b,r);for(let i=0;i<=8;i++){const t=i/8;g.addColorStop(t,`rgba(${col},${al*(1-t)**2})`);}x.fillStyle=g;x.fillRect(a-r,b-r,r*2,r*2);};
  const veil=(x,al)=>{const g=x.createRadialGradient(X,Y,100,X,Y,1050);g.addColorStop(0,`rgba(3,4,9,${al})`);g.addColorStop(.6,`rgba(3,4,9,${al*.8})`);g.addColorStop(1,`rgba(3,4,9,${al*.35})`);x.fillStyle=g;x.fillRect(0,0,W,H);}; // 名前が読めるように中央を暗くする

  function play(key,vol=.8,rate=1){try{const a=new Audio(`se/${SE[key]}.mp3`);a.volume=vol;a.playbackRate=rate;a.play().catch(()=>{});return a;}catch(e){}}

  // 火花。at から散って、重さで落ちる
  function sparks(n,seed,box,sp=1500){
    const r=rng(seed);return Array.from({length:n},()=>{const a=r()*PI*2,v=(.15+r()**2)*sp;return {x:box[0]+r()*box[2],y:box[1]+r()*box[3],a:Math.cos(a)*v,b:Math.sin(a)*v*.8,l:.35+r()*.8,w:1.5+r()*3,c:r()};});
  }
  function drawSparks(x,l,t,cols){
    if(t<=0||t>1.3)return;x.save();x.globalCompositeOperation='lighter';x.lineCap='round';
    for(const p of l){const k=t/p.l;if(k>=1)continue;const f=q=>[p.x+p.a*q*(1-q*.35),p.y+p.b*q*(1-q*.35)+900*q*q],[a,b]=f(t),[c,d]=f(Math.max(0,t-.035));
      x.globalAlpha=1-k*k;x.lineWidth=p.w;x.strokeStyle=cols[Math.floor(p.c*cols.length)];x.beginPath();x.moveTo(c,d);x.lineTo(a,b);x.stroke();}
    x.restore();
  }
  const flash=(x,t,at,len,al,col='255,255,255')=>{if(t>=at&&t<at+len){x.fillStyle=`rgba(${col},${al*(1-(t-at)/len)**2})`;x.fillRect(0,0,W,H);}};

  const FX={
    // ── レガシー：N極とS極が引き合ってぶつかり、開いた間から出てくる ──
    original:{at:.95,se:[[.05,'start',.7],[.45,'snap',1],[.47,'sparks',.8],[.95,'last',.6]],
      init:s=>{s.p=sparks(150,7,[100,Y-4,W-200,8],1700);},
      draw(x,t,s){
        x.fillStyle='#04050a';x.fillRect(0,0,W,H);
        const hit=part(t,0,.45)**2,open=io(part(t,.78,1.4)),gap=(1-hit)*(Y+60)+open*430,push=t>.45?Math.sin((t-.45)*60)*14*Math.exp(-(t-.45)*9):0;
        if(open){glow(x,X,Y-330,1150,RED,.30*open);glow(x,X,Y+330,1150,BLUE,.30*open);}
        for(const [up,col,edge,ch] of [[1,'#a5141c','#ff5a5a','N'],[0,'#123f9c','#5aa2ff','S']]){
          x.save();x.translate(0,up?Y-gap+push:Y+gap+push);if(!up)x.scale(1,-1);
          const g=x.createLinearGradient(0,-H/2-90,0,0);g.addColorStop(0,'#0b0c14');g.addColorStop(1,col);x.fillStyle=g;x.fillRect(0,-H/2-120,W,H/2+120);
          x.fillStyle=edge;x.fillRect(0,-6,W,6);
          if(!up)x.scale(1,-1);x.globalAlpha=1-open;x.fillStyle='#fff';x.font='900 330px "Helvetica Neue",Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(ch,X,up?-265:285);
          x.restore();
        }
        if(t>.45){x.save();x.globalCompositeOperation='lighter';for(const [d,w] of [[0,14],[.1,6]]){const k=part(t,.45+d,1.2+d);if(k>0&&k<1){x.globalAlpha=(1-k)*.8;x.strokeStyle='#fff';x.lineWidth=w*(1-k)+1;x.beginPath();x.ellipse(X,Y,out(k)*1250,out(k)*700,0,0,7);x.stroke();}}x.restore();}
        drawSparks(x,s.p,t-.45,['#fff','#ffb070','#8ec5ff','#ff7a7a']);flash(x,t,.45,.35,.75);
      }},

    // ── シンプル：1点から磁力線が広がる ──
    hig:{at:.7,se:[[.05,'start',.45],[.7,'reveal',.8],[.75,'last',.4]],
      init(s){
        s.l=[];for(const L of [250,340,450,590,770,1010,1330,1800])for(const m of [1,-1]){const p=[];for(let k=0;k<=48;k++){const a=.06+(PI-.12)*k/48,r=L*Math.sin(a)**2;p.push([m*r*Math.sin(a),-r*Math.cos(a)*1.15]);}s.l.push({p,L});}
      },
      draw(x,t,s){
        x.fillStyle='#0a0b12';x.fillRect(0,0,W,H);
        const k=out(part(t,.1,1.5));glow(x,X,-140,1150,RED,.36*k);glow(x,X,1220,1150,BLUE,.36*k);
        x.save();x.translate(X,Y);x.rotate((1-out(part(t,0,1.9)))*-1.5+t*.02);x.lineCap='round';
        const g=x.createLinearGradient(0,-500,0,500);g.addColorStop(.3,`rgb(${RED})`);g.addColorStop(.7,`rgb(${BLUE})`);x.strokeStyle=g;
        s.l.forEach((l,i)=>{const v=out(part(t,.08+(i>>1)*.07,.85+(i>>1)*.09)),n=v*48;if(!v)return;x.globalAlpha=(.95-.62*part(t,.7,1.7))*Math.max(.25,1-l.L/2300);x.lineWidth=5;x.beginPath();x.moveTo(...l.p[0]);for(let q=1;q<=n;q++)x.lineTo(...l.p[q]);x.stroke();});
        x.restore();
        const p=part(t,.62,1.5);if(p>0&&p<1){x.globalAlpha=(1-p)*.7;x.strokeStyle='#fff';x.lineWidth=5*(1-p)+.5;x.beginPath();x.arc(X,Y,out(p)*1050,0,7);x.stroke();x.globalAlpha=1;}
        veil(x,.5*part(t,.6,1.2));
      }},

    // ── ポップ：シェイプが次々に弾んで重なる ──
    m3:{at:.95,se:[[.05,'reveal',.7,.8],[.25,'reveal',.7,.95],[.45,'reveal',.7,1.1],[.65,'reveal',.7,1.3],[.95,'last',.6]],
      init(s){s.S=Object.fromEntries(['sunny','clover','cookie','pentagon','softburst','circle'].map(n=>{const [w,h,d]=TVDesign.SHAPES[n];return [n,{w,h,p:new Path2D(d)}];}));},
      draw(x,t,s){
        const shape=(n,a,b,size,rot,col)=>{const q=s.S[n],k=size/Math.max(q.w,q.h);if(size<=0)return;x.save();x.translate(a,b);x.rotate(rot);x.scale(k,k);x.translate(-q.w/2,-q.h/2);x.fillStyle=col;x.fill(q.p);x.restore();};
        x.fillStyle='#fff8f7';x.fillRect(0,0,W,H);
        [['sunny','#ffb4ab'],['clover','#adc3fe'],['cookie','#fadca3'],['circle','#fff8f7']].forEach(([n,c],i)=>{const a=.05+i*.2,k=part(t,a,a+.6);if(k)shape(n,X,Y,2700*k**1.4,(1-k)*1.6*(i%2?-1:1),c);});
        [['sunny',210,190,330,'#ffb4ab'],['clover',1730,240,370,'#adc3fe'],['pentagon',1660,890,310,'#fadca3'],['softburst',240,880,350,'#ffd3cd'],['cookie',960,-40,300,'#d9e2ff'],['circle',960,1110,220,'#ffb4ab']].forEach(([n,a,b,z,c],i)=>{const k=part(t,.85+i*.06,1.35+i*.06);if(k)shape(n,X+(a-X)*out(k),Y+(b-Y)*out(k),z*back(k),(1-out(k))*3+t*.12*(i%2?-1:1),c);});
      }},

    // ── 写実：鉄板が打ち付けられて壁になり、名札の板が落ちてくる ──
    steel:{at:1.02,img:['steel/board_hazure.webp'],se:[[.13,'snap',.7],[.33,'snap',.7],[.53,'snap',.7],[.73,'snap',.8],[1.2,'snap',1],[1.22,'sparks',.9]],
      init(s){s.r=[[0,0,1130,520],[1130,0,790,620],[0,520,820,560],[820,620,1100,460]];s.r.forEach((r,i)=>{r.p=sparks(34,31+i,[r[0],r[1],r[2],r[3]],900);const c=r.c=sheet(r[2]-8,r[3]-8);c.getContext('2d').drawImage(s.im[0],0,0,c.width,c.height);});s.p=sparks(150,5,[420,300,1080,460],1900);},
      draw(x,t,s){
        x.fillStyle='#0b0c0e';x.fillRect(0,0,W,H);
        s.r.forEach((r,i)=>{const h=.16+i*.2,k=part(t,h-.16,h);if(!k)return;const z=1+(1-k)**2*1.6;x.save();x.globalAlpha=k;x.translate(r[0]+r[2]/2,r[1]+r[3]/2);x.rotate((1-k)*(i%2?-.25:.25));x.scale(z,z);x.drawImage(r.c,-r.c.width/2,-r.c.height/2);x.restore();});
        const g=x.createRadialGradient(X,300,100,X,Y,1150);g.addColorStop(0,'rgba(255,225,180,.13)');g.addColorStop(.45,'rgba(0,0,0,.25)');g.addColorStop(1,'rgba(0,0,0,.8)');x.fillStyle=g;x.fillRect(0,0,W,H);
        s.r.forEach((r,i)=>drawSparks(x,r.p,t-.16-i*.2,['#ffd9a0','#ffa040']));drawSparks(x,s.p,t-1.22,['#fff','#ffd9a0','#ffa040']);
      }},

    // ── ポーカー台：配られた5枚が順にめくれ、扇に開いて下がる ──
    poker:{at:1.75,img:['casino/table.webp'],font:[['Casino Latin','casino/playfair.woff2'],['Casino Mincho','casino/mincho.woff2']],
      se:[0,1,2,3,4].flatMap(i=>[[.12+i*.11,'reveal',.45,1.5],[.92+i*.13,'snap',.55,1.3]]).concat([[1.75,'last',.8]]),
      init(s){
        const spade=(x,a,b,z)=>{x.save();x.translate(a,b);x.scale(z,z);x.beginPath();x.moveTo(0,-1);x.bezierCurveTo(.15,-.62,.95,-.2,.95,.28);x.bezierCurveTo(.95,.78,.3,.85,.1,.45);x.quadraticCurveTo(.12,.85,.38,1);x.lineTo(-.38,1);x.quadraticCurveTo(-.12,.85,-.1,.45);x.bezierCurveTo(-.3,.85,-.95,.78,-.95,.28);x.bezierCurveTo(-.95,-.2,-.15,-.62,0,-1);x.fill();x.restore();};
        const card=f=>{const c=sheet(300,420),x=c.getContext('2d');x.beginPath();x.roundRect(2,2,296,416,22);x.fillStyle='#f6f1e4';x.fill();x.clip();f(x);return c;};
        s.back=card(x=>{x.fillStyle='#8e1620';x.beginPath();x.roundRect(18,18,264,384,12);x.fill();x.save();x.clip();x.strokeStyle='#d9b36c';x.lineWidth=2.5;for(let i=-420;i<720;i+=30){x.beginPath();x.moveTo(i,0);x.lineTo(i+420,420);x.moveTo(i,420);x.lineTo(i+420,0);x.stroke();}x.restore();x.strokeStyle='#d9b36c';x.lineWidth=5;x.stroke();x.fillStyle='#8e1620';x.beginPath();x.arc(150,210,62,0,7);x.fill();x.stroke();x.fillStyle='#d9b36c';spade(x,150,212,34);});
        s.face=['10','J','Q','K','A'].map(n=>card(x=>{x.fillStyle='#17161a';x.textAlign='center';x.textBaseline='middle';const mark=()=>{x.font='800 62px "Casino Latin",serif';x.fontVariantNumeric='lining-nums';x.fillText(n,48,52);spade(x,48,112,22);};mark();x.save();x.translate(300,420);x.rotate(PI);mark();x.restore();spade(x,150,210,n==='A'?104:78);}));
      },
      draw(x,t,s){
        cover(x,s.im[0],1.06-.06*out(part(t,0,2.4)));
        const dim=part(t,1.5,2.1);if(dim){x.fillStyle=`rgba(2,12,7,${.5*dim})`;x.fillRect(0,0,W,H);glow(x,X,Y,900,'255,205,110',.2*dim);}
        for(let i=0;i<5;i++){
          const d=out(part(t,.08+i*.11,.5+i*.11));if(!d)continue;
          const m=io(part(t,1.5,2.1)),q=i-2,fx=X+q*330,fy=640,gx=X+q*190,gy=1010+q*q*26;
          const a=W+300+(fx-W-300)*d+(gx-fx)*m,b=-300+(fy+300)*d+(gy-fy)*m,rot=(1-d)*5+q*.17*m,z=1+.08*m;
          const f=io(part(t,.86+i*.13,1.16+i*.13)),w=Math.cos(f*PI),up=Math.sin(f*PI)*40;
          x.save();x.translate(a,b-up);x.rotate(rot);
          x.fillStyle='rgba(0,0,0,.32)';x.beginPath();x.roundRect(-150*Math.abs(w)*z+10,-210*z+16+up,300*Math.abs(w)*z,420*z,22);x.fill();
          x.scale(Math.max(.02,Math.abs(w))*z,z);x.drawImage(w>0?s.back:s.face[i],-150,-210);x.restore();
        }
      }},

    // ── レガシーの背景：砂鉄が集まって磁力線になる ──
    sand:{at:1.05,img:['bg/sand.webp'],se:[[.05,'rotation',.5],[1.02,'snap',.9],[1.05,'last',.6]],
      init(s){const r=rng(19);s.g=Array.from({length:900},()=>{const a=r()*PI*2,q=170+r()**1.4*950,px=q*Math.cos(a),py=q*Math.sin(a),f=Math.atan2(3*py*py-q*q,3*px*py);return {px,py,f,a:r()*W*1.3-W*.15-X,b:r()*H*1.3-H*.15-Y,h:r()*6,d:r()*.3,l:9+r()*12,c:py<0?RED:BLUE,q};});},
      draw(x,t,s){
        x.fillStyle='#0c0d11';x.fillRect(0,0,W,H);
        const k=part(t,.55,1.15);if(k){x.globalAlpha=k;cover(x,s.im[0],1.3-.24*out(part(t,.55,2)));x.globalAlpha=1;}
        const fade=1-part(t,1.1,1.6);
        if(fade>0){x.save();x.translate(X,Y);x.lineCap='round';x.lineWidth=4;for(const p of s.g){const v=io(part(t,.08+p.d,.72+p.d)),turn=(1-v)*1.4,c=Math.cos(turn),n=Math.sin(turn),a0=p.a+(p.px-p.a)*v,b0=p.b+(p.py-p.b)*v,a=a0*c-b0*n,b=a0*n+b0*c,f=p.h*(1-v)+p.f*v+turn;
          x.globalAlpha=fade*(.35+.6*v);x.strokeStyle=v>.5&&p.q<560?`rgb(${p.c})`:'#c8ccd2';x.beginPath();x.moveTo(a-Math.cos(f)*p.l,b-Math.sin(f)*p.l);x.lineTo(a+Math.cos(f)*p.l,b+Math.sin(f)*p.l);x.stroke();}x.restore();}
        const w=part(t,1.02,1.8);if(w>0&&w<1){x.globalAlpha=(1-w)*.8;x.strokeStyle='#fff';x.lineWidth=12*(1-w)+1;x.beginPath();x.arc(X,Y,out(w)*1150,0,7);x.stroke();x.globalAlpha=1;}
        veil(x,.72*part(t,.95,1.3));flash(x,t,1.02,.3,.4);
      }},

    // ── レガシーの背景：スタジオの照明が1つずつ点き、中央に集まる ──
    studio:{at:1.3,img:['bg/studio.webp'],se:[...[0,1,2,3,4,5].map(i=>[.12+i*.13,'snap',.4,1.1+i*.06]),[1.25,'last',.8]],
      init(s){s.l=[[130,40,RED],[1790,40,BLUE],[360,40,RED],[1560,40,BLUE],[590,40,RED],[1330,40,BLUE]];},
      draw(x,t,s){
        cover(x,s.im[0]);x.fillStyle=`rgba(2,2,6,${.93-.6*out(part(t,1.2,1.7))})`;x.fillRect(0,0,W,H);
        x.save();x.globalCompositeOperation='lighter';
        s.l.forEach(([a,b,c],i)=>{const on=part(t,.12+i*.13,.2+i*.13);if(!on)return;const m=io(part(t,.85,1.3)),far=X+(a<X?1:-1)*620+Math.sin(t*2.2+i*1.9)*170*(1-m)-(a<X?1:-1)*620*m+Math.sin(t*.8+i)*30*m,wd=230;
          const g=x.createLinearGradient(a,b,far,1000);g.addColorStop(0,`rgba(${c},${.62*on})`);g.addColorStop(1,`rgba(${c},.03)`);x.fillStyle=g;x.beginPath();x.moveTo(a-14,b);x.lineTo(a+14,b);x.lineTo(far+wd,1000);x.lineTo(far-wd,1000);x.fill();glow(x,a,b,130,c,.95*on);
          x.save();x.translate(far,950);x.scale(1,.22);glow(x,0,0,wd*1.25,c,.5*on);x.restore();});
        x.restore();
        const k=part(t,1.25,2.2);if(k>0&&k<1){x.globalAlpha=1-k;x.strokeStyle='#fff';x.lineWidth=7;x.beginPath();x.ellipse(X,900,out(k)*1200,out(k)*270,0,0,7);x.stroke();x.globalAlpha=1;}
        veil(x,.5*part(t,1.25,1.6));flash(x,t,1.25,.35,.4);
      }},

    // ── レガシーの背景：オーロラの幕が端から降りてくる ──
    aurora:{at:1.15,img:['bg/aurora.webp'],se:[[.05,'start',.45,.7],[1.15,'last',.6]],
      init(){},
      draw(x,t,s){
        const n=192,w=W/n;cover(x,s.im[0]);
        if(t<1.35)for(let i=0;i<n;i++){const e=Math.abs(i-n/2)/(n/2),k=out(part(t,.05+(1-e)*.55,.75+(1-e)*.55)),y=(H+420)*k-420+Math.sin(i*.16+t*3)*40*(1-k),g=x.createLinearGradient(0,y,0,y+420);g.addColorStop(0,'rgba(2,3,10,0)');g.addColorStop(1,'#02030a');x.fillStyle=g;x.fillRect(i*w,y,w+.5,H-y+1);} // 幕の下はまだ暗い
        x.save();x.globalCompositeOperation='lighter';
        for(let i=0;i<30;i++){const a=(i+.5)*W/30+Math.sin(t*.9+i*1.7)*42,v=(.5+.5*Math.sin(t*1.7+i*2.3))*part(t,.1,.7)*(1-.45*part(t,1.2,2)),top=90+Math.sin(i*.5+t*.6)*110,g=x.createLinearGradient(0,top,0,top+620);g.addColorStop(0,'rgba(140,70,200,0)');g.addColorStop(.4,`rgba(150,80,210,${.16*v})`);g.addColorStop(.8,`rgba(70,230,170,${.40*v})`);g.addColorStop(1,'rgba(70,230,170,0)');x.fillStyle=g;x.fillRect(a-38,top,76,620);}
        const k=part(t,1.1,1.9);if(k>0&&k<1){x.globalAlpha=(1-k);const g=x.createLinearGradient(X-1000,0,X+1000,0);g.addColorStop(0,'rgba(120,255,210,0)');g.addColorStop(.5,'#dffff4');g.addColorStop(1,'rgba(120,255,210,0)');x.fillStyle=g;x.fillRect(X-1000*out(k),846,2000*out(k),5);}
        x.restore();veil(x,.55*part(t,1,1.4));
      }},

    // ── 雷：2本落ちたあと、大きな1本で姿が見える。光は1秒に3回までに収める ──
    thunder:{at:1.26,se:[[.22,'sparks',.55,1.2],[.72,'sparks',.65,1.1],[1.28,'warning',.55],[1.28,'snap',1,.7],[1.3,'sparks',1]],
      init(s){
        const bolt=(seed,a,b,c,d,w)=>{ // 折れ線を半分ずつに割って、枝を付ける
          const r=rng(seed),o=[],go=(p,q,w,dep,off)=>{let l=[p,q];for(let k=0;k<dep;k++){const m=[l[0]];for(let i=1;i<l.length;i++){const [u,v]=[l[i-1],l[i]];m.push([(u[0]+v[0])/2+(r()-.5)*off,(u[1]+v[1])/2+(r()-.5)*off*.5],v);}l=m;off*=.55;}o.push({l,w});return l;};
          const main=go([a,b],[c,d],w,6,330);for(let i=6;i<main.length-10;i+=5+Math.floor(r()*7)){const p=main[i],s=r()<.5?-1:1;go(p,[p[0]+s*(110+r()*330),p[1]+130+r()*290],w*.4,4,130);}return o;};
        s.b=[[.22,.34,bolt(3,420,-40,330,1120,8)],[.72,.36,bolt(12,1560,-40,1640,1120,9)],[1.28,.75,bolt(44,1010,-60,940,1140,17)],[1.28,.6,bolt(8,300,-60,150,1140,8)],[1.28,.6,bolt(27,1650,-60,1800,1140,8)]];
        s.tail=[bolt(61,130,-40,60,1120,5),bolt(72,1800,-40,1870,1120,5),bolt(83,320,-40,200,1120,5)];
        const r=rng(5),cloud=Array.from({length:26},()=>[r()*W,r()*360-60,260+r()*300]);
        [s.dark,s.lit]=['50,56,84','140,156,224'].map(c=>{const o=sheet(W,860),q=o.getContext('2d');cloud.forEach(([a,b,z],i)=>glow(q,a,b,z,i%2?'4,5,12':c,i%2?.8:.45));return o;}); // 雲は先に描いておく（暗いときと、光ったとき）
        s.p=sparks(140,9,[X-120,980,240,40],1800);
        s.rain=Array.from({length:120},()=>[r()*2300-100,r()*1300,.7+r()*.6]);
      },
      draw(x,t,s){
        const lit=s.b.reduce((m,[a,l])=>t>=a?Math.max(m,(1-part(t,a,a+l))*(a>1?1:.55)):m,0),cyc=t>2.4?(t-2.4)%2.6:9,tail=cyc<.4?1-cyc/.4:0,L=Math.max(lit,tail*.3);
        const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,`rgb(${16+70*L},${18+76*L},${34+118*L})`);g.addColorStop(1,`rgb(${5+20*L},${6+24*L},${14+48*L})`);x.fillStyle=g;x.fillRect(0,0,W,H);
        x.drawImage(s.dark,0,0);if(L>.02){x.globalAlpha=L;x.drawImage(s.lit,0,0);x.globalAlpha=1;}
        x.strokeStyle='rgba(170,190,230,.22)';x.lineWidth=2;x.beginPath();for(const [a,b,v] of s.rain){const y=(b+t*1500*v)%1300-100,q=a-y*.12;x.moveTo(q,y);x.lineTo(q-7,y+58);}x.stroke();
        x.save();x.globalCompositeOperation='lighter';x.lineCap=x.lineJoin='round';
        const draw=(o,k)=>{for(const [w,c,al] of [[9,'60,90,255',.10],[4,'110,150,255',.26],[1,'240,246,255',1]]){x.strokeStyle=`rgba(${c},${al*k})`;for(const {l,w:q} of o){x.lineWidth=q*w;x.beginPath();x.moveTo(...l[0]);for(const p of l)x.lineTo(...p);x.stroke();}}};
        for(const [a,l,o] of s.b)if(t>=a&&t<a+l)draw(o,(1-(t-a)/l)**.7);if(tail)draw(s.tail[Math.floor((t-2.4)/2.6)%3],tail*.8);
        x.restore();if(t>1.28)glow(x,X,1080,900,'90,130,255',.5*(1-part(t,1.28,2.4))+.12);
        drawSparks(x,s.p,t-1.28,['#fff','#b7ccff','#7f9dff']);veil(x,.45*part(t,1.5,1.9));flash(x,t,1.28,.4,.85,'232,240,255');
      }},

    // ── 反転：N極とS極が上下ごと半回転し、逆さの名前が正面を向く ──
    flip:{at:0,se:[[.02,'start',.5],[.72,'rotation',.7],[1.42,'snap',1],[1.44,'last',.7]],
      init(s){s.p=sparks(90,21,[200,Y-6,W-400,12],1300);},
      draw(x,t,s){
        const k=io(part(t,.7,1.42)),a=-PI+PI*k,kick=t>1.42?Math.sin((t-1.42)*46)*.02*Math.exp(-(t-1.42)*8):0,calmer=.55*part(t,1.42,1.9);
        x.save();x.translate(X,Y);x.rotate(a+kick);
        for(const [m,c1,c2] of [[-1,'#e0262e','#5c0b12'],[1,'#1f63e0','#0a2360']]){const g=x.createLinearGradient(0,0,0,m*900);g.addColorStop(0,c1);g.addColorStop(1,c2);x.fillStyle=g;x.fillRect(-1200,m<0?-1200:0,2400,1200);}
        x.fillStyle='rgba(255,255,255,.07)';for(const r of [980,700,430]){x.beginPath();x.arc(0,0,r,0,7);x.fill();}
        x.fillStyle='#fff';x.fillRect(-1200,-4,2400,8);
        x.globalAlpha=.2;x.font='900 300px "Helvetica Neue",Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';for(const q of [-1,1]){x.fillText('N',q*740,-270);x.fillText('S',q*740,290);}
        x.restore();
        if(k>0&&k<1){x.save();x.globalCompositeOperation='difference';x.fillStyle=`rgba(255,255,255,${Math.sin(k*PI)})`;x.fillRect(0,0,W,H);x.restore();} // 回っている間だけ色も裏返る
        if(calmer){x.fillStyle=`rgba(4,5,12,${calmer})`;x.fillRect(0,0,W,H);}
        drawSparks(x,s.p,t-1.42,['#fff','#ffb0b0','#a8c8ff']);flash(x,t,1.42,.3,.5);
      }}
  };

  const load=src=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src;});
  /* card の後ろに演出を敷いて始める。描くものが揃ってから、名前の動き（battle.css の .go）と同時に動き出す */
  async function run(card,kind,skin,i){
    const [d,v]=skin.split(':'),name=kind==='design'?d:kind==='legacy'?(d==='original'&&v!=='plain'?v:['sand','studio','aurora'][i%3]):kind,fx=FX[name],s={};
    card.dataset.fx=name;card.style.setProperty('--at',fx.at+'s');
    const c=sheet(),x=c.getContext('2d');card.prepend(c);
    const ready=Promise.all([Promise.all((fx.img||[]).map(load)),...(fx.font||[]).map(([n,u])=>{const f=new FontFace(n,`url(${u})`,{weight:'800'});document.fonts.add(f);return f.load().catch(()=>{});})]);
    const got=await Promise.race([ready,new Promise(r=>setTimeout(r,2500))]);
    if(!card.isConnected)return;
    s.im=got?got[0]:[];
    const can=!(fx.img&&!s.im[0]);if(can)fx.init(s); // 画像が届かなければ、無地に名前だけを出す
    card.classList.add('go');card.dispatchEvent(new Event('ready'));
    const rot=[],still=calm(),t0=performance.now();let q=still?[]:[...fx.se];
    const tick=()=>{
      if(!card.isConnected||card.classList.contains('out')){rot.forEach(a=>a.pause());return;}
      const t=still?9:(performance.now()-t0)/1000;
      q=q.filter(([a,...se])=>{if(t<a)return true;const e=play(...se);if(e&&se[0]==='rotation')rot.push(e);return false;});
      if(t>fx.at+.5&&t>1.4)rot.splice(0).forEach(a=>a.pause());
      if(can)fx.draw(x,t,s);
      if(!still)requestAnimationFrame(tick);
    };
    tick();
  }
  return {LIST,run,play,calm};
})();
