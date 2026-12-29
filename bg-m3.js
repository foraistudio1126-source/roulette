/* Material 3 の抽選画面の背景。none=なし（無地） / cookie=クッキーの波紋 / poles=二極の色面 / shapes=シェイプの磁場
   抽選画面の「設定」で選び、localStorage に覚える。使い方は bg.js の TVBack と同じ */
if(TVDesign.get()==='m3')window.TVBack=(function(){
  const KEY='tvmagnet-bg-m3',names=[['none','なし'],['cookie','クッキーの波紋'],['poles','二極の色面'],['shapes','シェイプの磁場']];
  const LIST=names.map(v=>v[0]);
  const get=()=>{try{const v=localStorage.getItem(KEY);return LIST.includes(v)?v:'cookie';}catch(e){return 'cookie';}};
  const set=v=>{if(LIST.includes(v))try{localStorage.setItem(KEY,v);}catch(e){}};
  const W=1920,H=1080,X=960,Y=512,BASE='#fff8f7',PATHS={};
  const COLS={n:['#fda499','#ffbdb5','#ffd3cd','#fbe0dc'],s:['#adc3fe','#c3d2ff','#d9e2ff','#e6ebfb'],accent:'#fadca3'};
  const RINGS=[[2700,'#fff0ee'],[2150,'#fceae7'],[1640,'#ffe2de'],[1180,'#ffd3cd'],[760,'#fff8f7']];

  // Shape を中心 x,y・差し渡し size で塗る
  function shape(c,name,x,y,size,color,rot){
    const [w,h,d]=TVDesign.SHAPES[name],k=size/Math.max(w,h);
    c.save();c.translate(x,y);c.rotate(rot||0);c.scale(k,k);c.translate(-w/2,-h/2);
    c.fillStyle=color;c.fill(PATHS[name]=PATHS[name]||new Path2D(d));c.restore();
  }
  // 待機中のプレートの位置（roulette-design.html の build と同じ楕円）
  const plates=n=>Array.from({length:n},(_,i)=>{const a=-Math.PI/2+i/n*Math.PI*2;return [X+600*Math.cos(a),Y+348*Math.sin(a)];});

  // 二極: 境目が波打つ赤と青の面
  function drawPoles(c){
    c.fillStyle='#d9e2ff';c.fillRect(0,0,W,H);
    c.beginPath();c.moveTo(0,0);c.lineTo(0,Y);
    for(let x=0,s=-1;x<W;x+=60,s=-s)c.quadraticCurveTo(x+30,Y+32*s,x+60,Y);
    c.lineTo(W,0);c.closePath();c.fillStyle='#ffd3cd';c.fill();
  }
  // シェイプの磁場: 磁石から離れるほど小さく淡い図形。プレートとボタンの下は空ける
  function drawShapes(c,n){
    const kinds=['cookie','clover','burst','pentagon','circle','sunny'];
    const avoid=[...plates(n).map(([x,y])=>[x-250,y-80,x+250,y+80]),[40,32,220,104],[1700,32,1880,104],[40,958,280,1042],[688,958,1880,1042]];
    let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;for(let i=0;i<9;i++)rnd();
    for(let ring=1;ring<9;ring++){
      const r=200+128*(ring-.35),cnt=Math.round(2*Math.PI*r/143),size=96*Math.max(.34,1-.13*(ring-1));
      for(let i=0;i<cnt;i++){
        const kind=kinds[Math.floor(rnd()*6)],accent=rnd()<.14; // 飛ばす図形の分も引き、枚数を変えても並びを保つ
        const t=2*Math.PI*(i+.5*(ring%2))/cnt,x=X+r*Math.cos(t),y=Y+r*Math.sin(t),m=size/2+14;
        if(avoid.some(([a,b,e,f])=>x+m>a&&x-m<e&&y+m>b&&y-m<f))continue;
        shape(c,kind,x,y,size,accent?COLS.accent:COLS[y<Y?'n':'s'][Math.min(ring-1,3)],t*2+Math.PI/2);
      }
    }
  }
  // 動かない背景は一度だけ描いて使い回す
  const cache={};
  function still(name,n){
    const key=name==='shapes'?name+n:name;
    if(!cache[key]){const o=cache[key]=document.createElement('canvas');o.width=W;o.height=H;name==='poles'?drawPoles(o.getContext('2d')):drawShapes(o.getContext('2d'),n);}
    return cache[key];
  }
  // 下地
  function paint(c){c.width=W;c.height=H;const x=c.getContext('2d');x.fillStyle=BASE;x.fillRect(0,0,W,H);}
  function scene(ctx,name,ang,n){
    if(name==='none')return;
    if(name==='cookie')RINGS.forEach(([size,col],i)=>shape(ctx,'cookie',X,Y,size,col,i*Math.PI/12+ang*.15));
    else{
      ctx.drawImage(still(name,n),0,0);
      if(name==='poles')shape(ctx,'cookie',X,Y,620,BASE,ang*.15);
    }
  }
  // 描画ループから毎フレーム呼ばれる
  function draw(ctx,ang,glow,n){scene(ctx,api.now,ang,n);return true;}
  // 設定画面の見本
  function preview(c,name){
    paint(c);const x=c.getContext('2d');scene(x,name,0,4);
    x.save();x.beginPath();x.rect(0,0,W,Y);x.clip();shape(x,'cookie',X,Y,380,'#914b43');x.restore();
    x.save();x.beginPath();x.rect(0,Y,W,H);x.clip();shape(x,'cookie',X,Y,380,'#485e92');x.restore();
    plates(4).forEach(([a,b],i)=>{x.fillStyle=['#fda499','#fadca3','#adc3fe','#f1dedc'][i];x.beginPath();x.roundRect(a-250,b-80,500,160,48);x.fill();x.fillStyle=BASE;x.beginPath();x.arc(a-184,b,42,0,7);x.fill();});
  }
  const api={KEY,LIST,get,set,draw,paint,preview,names,still,now:get()};
  return api;
})();
