/* HIG の抽選画面の背景。none=なし（無地と磁力線） / aurora=極光 / dust=砂鉄 / poles=二極
   抽選画面の「設定」で選び、localStorage に覚える */
window.TVBack=(function(){
  const KEY='tvmagnet-bg',LIST=['none','aurora','dust','poles'];
  const get=()=>{try{const v=localStorage.getItem(KEY);return LIST.includes(v)?v:'aurora';}catch(e){return 'aurora';}};
  const set=v=>{if(LIST.includes(v))try{localStorage.setItem(KEY,v);}catch(e){}};
  const W=1920,H=1080,X=960,Y=462,RED='255,66,69',BLUE='0,145,255',BASE='#0a0b12';

  // 砂鉄: 双極子の向きに並ぶ短い線。磁石と一緒に回すので正方形で用意する
  function makeDust(){
    const S=2400,o=document.createElement('canvas');o.width=o.height=S;const d=o.getContext('2d');
    let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
    d.translate(S/2,S/2);d.lineCap='round';d.lineWidth=3;
    for(let r=182;r<1190;r+=27){
      const n=Math.round(2*Math.PI*r/40);
      for(let i=0;i<n;i++){
        const a=(i+rnd()*.7)/n*Math.PI*2,q=r+(rnd()-.5)*18,px=q*Math.cos(a),py=q*Math.sin(a);
        const fx=3*px*-py,fy=3*py*py-q*q,m=Math.hypot(fx,fy),l=6+rnd()*4;
        d.globalAlpha=.10+.62*Math.max(0,1-(r-182)/640)**1.6;
        d.strokeStyle=`rgb(${py<0?RED:BLUE})`;
        d.beginPath();d.moveTo(px-fx/m*l,py+fy/m*l);d.lineTo(px+fx/m*l,py-fy/m*l);d.stroke();
      }
    }
    return o;
  }
  let dust=null;

  // 動かない部分を1枚の canvas に描く
  function paint(c,name){
    c.width=W;c.height=H;const x=c.getContext('2d');
    x.fillStyle=BASE;x.fillRect(0,0,W,H);
    if(name==='aurora'){
      const light=(a,b,r,col,al)=>{const g=x.createRadialGradient(a,b,0,a,b,r);for(let i=0;i<=16;i++){const t=i/16;g.addColorStop(t,`rgba(${col},${al*(1-t)**2*(1+2*t)})`);}x.fillStyle=g;x.fillRect(0,0,W,H);};
      light(X,-140,1150,RED,.42);light(X,1180,1200,BLUE,.42);
    }
    if(name==='poles'){
      for(const [y,h,edge,near] of [[0,Y,'#3a0f14',RED],[Y,H-Y,'#07233f',BLUE]]){
        x.save();x.beginPath();x.rect(0,y,W,h);x.clip();x.fillStyle=edge;x.fillRect(0,0,W,H);
        x.fillStyle=`rgba(${near},.075)`;for(const r of [960,660,390]){x.beginPath();x.arc(X,Y,r,0,7);x.fill();}
        x.restore();
      }
    }
  }
  // 描画ループから毎フレーム呼ばれる。磁力線の代わりを描いたら true（なしと極光は磁力線を残す）
  function draw(ctx,ang,glow){
    const name=api.now;
    if(name==='none'||name==='aurora')return false;
    if(name==='dust'){dust=dust||makeDust();ctx.save();ctx.translate(X,Y);ctx.rotate(ang);ctx.globalAlpha=Math.min(1,.8+glow*.2);ctx.drawImage(dust,-1200,-1200);ctx.restore();}
    return true;
  }
  // 設定画面の見本
  function preview(c,name){
    paint(c,name);const x=c.getContext('2d');
    if(name==='dust'){dust=dust||makeDust();x.drawImage(dust,X-2400,Y-2400,4800,4800);} // 小さくても粒が見えるよう2倍で描く
    if(name==='none'||name==='aurora'){const g=x.createLinearGradient(0,-420,0,420);g.addColorStop(.47,`rgb(${RED})`);g.addColorStop(.53,`rgb(${BLUE})`);x.save();x.translate(X,Y);x.globalAlpha=.6;x.lineWidth=5;x.strokeStyle=g;x.stroke(new Path2D(TVDesign.fieldPath(150,[230,330,470,660,920,1300,1900,3000])));x.restore();}
    x.fillStyle=`rgb(${RED})`;x.beginPath();x.arc(X,Y,150,Math.PI,0);x.fill();
    x.fillStyle=`rgb(${BLUE})`;x.beginPath();x.arc(X,Y,150,0,Math.PI);x.fill();
  }
  const api={KEY,LIST,get,set,draw,paint,preview,dust:()=>dust=dust||makeDust(),now:get()};
  return api;
})();
