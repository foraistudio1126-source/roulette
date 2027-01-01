/* 汎用ルーレット（ダーツ・ビアポン・シンプル・ビンゴ・サイコロ）の共通部品：画面の合わせ方、操作盤、進行、音、キー、文字。
   項目は、共有するお題（generic/shared.js）を使う。先に shared.js を読み込むこと */
window.Gen=(function(){
  const $=i=>document.getElementById(i),TAU=Math.PI*2,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,u)=>a+(b-a)*u,io=u=>u*u*(3-2*u),out=(u,p=3)=>1-(1-u)**p,rnd=(a,b)=>a+Math.random()*(b-a);
  const ITEMS=Shared.topics(); // 共有するお題（generic/shared.js）
  const ICON={gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',home:'<path d="M4 11l8-7 8 7v8a1.500 1.500 0 0 1-1.500 1.500H15v-6H9v6H5.500A1.500 1.500 0 0 1 4 19z"/>',eye:'<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',brush:'<circle cx="7" cy="12" r="3.500"/><circle cx="17" cy="7" r="2.500"/><circle cx="16.500" cy="17" r="2.500"/>'};
  const icon=n=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;
  const img=src=>new Promise((ok,ng)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ng(new Error(src));i.src=src;});

  // ── 音（se/ の効果音と、くぎや玉の短い音） ──
  let ac=null;const buf={},live=[];
  const wake=async()=>{
    if(ac){ac.resume();return;}
    ac=new AudioContext();
    // sounds: {名前:[長さ,…]}。se_名前.wav を長さごとに切り分けて、名前0・名前1… にする
    const cut=Object.entries(G?.sounds||{}).map(async([f,L])=>{try{const b=await ac.decodeAudioData(await(await fetch(`se/se_${f}.wav`)).arrayBuffer()),x=b.getChannelData(0);let at=0;L.forEach((s,i)=>{const n=Math.round(s*b.sampleRate),q=ac.createBuffer(1,n,b.sampleRate);q.copyToChannel(x.slice(at,at+n),0);buf[f+i]=q;at+=n;});}catch{}});
    await Promise.all([...cut,...['start','rotation','reveal','last','snap','result_caution',...G?.clips||[]].map(async f=>{try{buf[f]=await ac.decodeAudioData(await(await fetch(`se/se_${f}.mp3`)).arrayBuffer());}catch{}})]);
  };
  const se=(k,v=1,r=1,at=0,dur)=>{if(!buf[k])return;const s=ac.createBufferSource(),a=ac.createGain();s.buffer=buf[k];s.playbackRate.value=r;a.gain.value=v;s.connect(a).connect(ac.destination);s.start(0,at);if(dur){a.gain.setValueAtTime(v,ac.currentTime+dur-.6);a.gain.linearRampToValueAtTime(0,ac.currentTime+dur);s.stop(ac.currentTime+dur);}live.push(s);if(live.length>40)live.shift();};
  /* 長い音の、どこか一部だけを短く鳴らす（こすれる音など）。d 秒、pan：-1 左 〜 1 右 */
  const grain=(k,v=1,r=1,d=.2,pan=0)=>{const b=buf[k];if(!b)return;const s=ac.createBufferSource(),a=ac.createGain(),p=ac.createStereoPanner(),t=ac.currentTime,L=Math.max(0,b.duration-d*r-.16);s.buffer=b;s.playbackRate.value=r;p.pan.value=pan;
    a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(v,t+d*.15);a.gain.linearRampToValueAtTime(0,t+d);s.connect(a).connect(p).connect(ac.destination);s.start(t,.08+Math.random()*L,d*r);};
  const tick=(f=1900,v=.12,d=.03)=>{if(!ac)return;const o=ac.createOscillator(),a=ac.createGain(),t=ac.currentTime;o.type='triangle';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.4,t+d);a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(a).connect(ac.destination);o.start(t);o.stop(t+d);};

  // ── 文字 ──
  /* 扇の中の文字。12時の向きを上にして描く。r0=外側、r1=内側（中心からの距離）、arc=扇の角度。
     狭い扇は縦書き（外から中心へ）、広い扇は横書き。どちらも扇の幅に収まる、いちばん大きい字にする */
  function wedge(g,text,r0,r1,arc,font,color,max=200){
    const L=[...text],n=L.length,wide=2*Math.tan(Math.min(arc/2,1.2));g.font=font(100);const w=g.measureText(text).width/100;
    if(arc>1.5)max*=1.45;
    let best=0,lo=0,hi=0;for(let r=r1;r<r0;r+=(r0-r1)/40){const s=Math.min(max,r*wide*.84/w,(r0-r)*.98);if(s>best+.5){best=s;lo=hi=r;}else if(s>best-.5)hi=r;}
    const at=(lo+hi+best)/2; // 同じ大きさで置ける範囲の真ん中
    const s=Math.min(max,r0*wide/(1.16+1.1*n*wide),(r0-r1)/n/1.04);
    g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';
    if(best>=s*1.3||arc>2){g.font=font(best);g.fillText(text,0,-at+best*.03);return;}
    const low=Math.max(r1,s*1.16/wide),h=Math.min((r0-low)/n,s*1.14),slack=r0-low-h*n;let y=-(r0-slack*.4-h/2);g.font=font(s);
    column(g,L,y,h,s);
  }
  /* 縦書き。x=0 の所に、1文字目の中心を y にして、h ずつ下へ並べる */
  function column(g,L,y,h,s){
    for(const c of L){
      g.save();g.translate(0,y);
      if(/[ーｰ〜]/.test(c)){g.rotate(TAU/4);g.scale(1,-1);}else if(/[（）()「」\-…]/.test(c))g.rotate(TAU/4); // 縦書きでは横に倒す
      else if(/[ぁぃぅぇぉっゃゅょァィゥェォッャュョ、。]/.test(c))g.translate(s*.1,-s*.1);
      g.fillText(c,0,s*.04);g.restore();y+=h;
    }
  }

  // ── 画面 ──
  const root=document.documentElement;
  let G=null,state='idle',t=0,last=0,fired=new Set(),count=0,hide=false,peek=0,byTab=false;
  const once=(k,at,f)=>{if(t>=at&&!fired.has(k)){fired.add(k);f();}};
  const setState=s=>{state=root.dataset.state=s;const run=s==='run';document.querySelectorAll('[data-spin]').forEach(b=>b.disabled=run||G.full?.());sync();};
  function sync(){const c=G.count;document.querySelectorAll('[data-num]').forEach(e=>e.textContent=G.num?G.num():count);if(c){document.querySelectorAll('[data-minus]').forEach(b=>b.disabled=state==='run'||count<=c.min);document.querySelectorAll('[data-plus]').forEach(b=>b.disabled=state==='run'||count>=c.max);}G.sync?.(state);}
  const step=d=>{const c=G.count;if(!c||state==='run')return;count=cl(count+d,c.min,c.max);idle();};
  function idle(){t=0;fired=new Set();$('plate')?.classList.remove('on');$('say').textContent='';G.idle?.(count);setState('idle');}
  function press(){
    if(state==='run'||G.full?.())return;
    wake().then(()=>{if(t<.5)G.begin?G.begin():se('start',.6);});
    $('plate')?.classList.remove('on');fired=new Set();t=0;G.plan(count,state);setState('run');if(calm&&!G.live)t=G.T;
  }
  /* 結果の札。text は文字か、いくつも決まったときの一覧（3つずつ並べる）。sub は下に小さく出す内訳。p は札にする要素、w は文字の入る幅（狭いときは、長い文字を2行に分ける） */
  function plate(text,sub,p=$('plate'),w=1240){
    const Q=[...String(text)],L=Array.isArray(text)&&text.length>1?text:[String(text)],per=L.length===4?2:3,rows=[];for(let i=0;i<L.length;i+=per)rows.push(L.slice(i,i+per).join('　'));
    if(w<1240&&L.length===1&&Q.length>9){const h=Math.ceil(Q.length/2);rows.splice(0,1,Q.slice(0,h).join(''),Q.slice(h).join(''));}
    const add=(tag,s)=>{const e=document.createElement(tag);e.textContent=s;p.append(e);};p.innerHTML='';rows.forEach(r=>add('b',r));if(sub)add('small',sub);
    p.classList.toggle('many',L.length>1);p.style.setProperty('--fs',Math.min((G.plateMax||132)*(L.length>1?.62:1),w/Math.max(...rows.map(r=>[...r].length)))+'px');if(sub)p.style.setProperty('--ss',Math.min(44,1100/[...sub].length)+'px');p.classList.add('on');
  }
  function loop(ms){
    const dt=Math.min(.05,last?(ms-last)/1000:0);last=ms;if(state!=='idle')t+=dt;
    G.step({t,dt,state,clock:ms/1000});
    if(state==='run'&&t>=G.T){G.done();setState('done');}
    requestAnimationFrame(loop);
  }
  const air=()=>root.classList.toggle('onair',hide&&performance.now()>=peek);
  const toggle=()=>{hide=!hide;peek=0;document.querySelectorAll('[data-hide]').forEach(b=>b.lastChild.textContent=hide?'表示':'非表示');air();};
  const wakeUi=()=>{if(!hide)return;peek=performance.now()+2500;air();setTimeout(air,2520);};
  function fit(){
    const tall=innerWidth<960&&innerHeight>innerWidth,k=tall?innerWidth/1920:Math.min(innerWidth/1920,innerHeight/1080);
    $('stage').style.transform=`translate(${(innerWidth-1920*k)/2}px,${tall?64:(innerHeight-1080*k)/2}px) scale(${k})`;G?.fit?.(k*Math.min(2,devicePixelRatio));
  }
  /* g: {clips:[ほかに使う se/se_名前.mp3], live:「動きを減らす」でも、自分で進める, label, go:ボタンの文字, rail:[絵,回転中の絵], count:{min,max,value}, begin():始まりの音, reset(), settings(), ready():Promise, idle(n), plan(n,前の状態), step({t,..}), done(), T, home} */
  async function init(g){
    G=g;count=g.count?.value||0;root.dataset.state='idle';const name=g.label;
    $('stage').insertAdjacentHTML('beforeend',`<div id="plate" aria-hidden="true"></div>
      <a id="back" class="b c" href="home.html#more">${icon('home')}ホーム</a>${g.settings?`<button type="button" id="btn-set" class="b c" data-set>${icon(g.setIcon||'brush')}${g.setLabel||'デザイン'}</button>`:''}
      <button type="button" id="btn-hide" class="b c" data-hide>${icon('eye')}<span>非表示</span></button>${g.reset?'<button type="button" id="btn-reset" class="b c" data-reset>はじめから</button>':''}
      <div id="rail" class="c"><img class="r0" src="${g.rail[0]}" alt=""><img class="r1" src="${g.rail[1]}" alt=""><span id="lb" data-label>${name}</span>${g.count?`<button type="button" id="minus" data-minus aria-label="${name}を減らす"></button><button type="button" id="plus" data-plus aria-label="${name}を増やす"></button>`:''}<output id="num" data-num></output><button type="button" id="spin" data-spin>${g.go||'SPIN'}</button></div>
      <div id="say" role="status"></div>`);
    document.body.insertAdjacentHTML('beforeend',`<div id="pad" class="c"><a class="b top l" href="home.html#more">${icon('home')}ホーム</a>${g.settings?`<button type="button" class="b top r" data-set>${icon(g.setIcon||'brush')}${g.setLabel||'デザイン'}</button>`:''}
      ${g.count?`<button type="button" class="b" data-minus aria-label="${name}を減らす">−</button><output><span data-label>${name}</span><b data-num></b></output><button type="button" class="b" data-plus aria-label="${name}を増やす">＋</button>`:`<output class="half">${name}<b data-num></b></output>`}
      <button type="button" class="b wide" data-spin>${g.go||'SPIN'}</button>${g.reset?'<button type="button" class="b half" data-reset>はじめから</button>':''}</div>`);
    const on=(s,f)=>document.querySelectorAll(s).forEach(b=>b.onclick=f);
    on('[data-spin]',press);on('[data-minus]',()=>step(-1));on('[data-plus]',()=>step(1));on('[data-hide]',toggle);on('[data-reset]',()=>{if(state!=='run'){g.reset();idle();}});on('[data-set]',()=>g.settings());
    addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&(e.movementX||e.movementY))wakeUi();});
    addEventListener('pointerdown',e=>{byTab=false;if(e.pointerType==='touch')wakeUi();},true);
    addEventListener('keydown',e=>{
      if(e.key==='Tab'){byTab=true;return;}
      if(e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return;
      if(e.key===' '){if(byTab&&e.target.closest?.('a,button'))return;e.preventDefault();if(!e.repeat)press();}
      else if(e.key.toLowerCase()==='h'&&!e.repeat)toggle();
    });
    addEventListener('keyup',e=>{if(e.key===' '&&!byTab)e.preventDefault();});
    addEventListener('resize',fit);fit();addEventListener('pageshow',e=>{if(e.persisted)location.reload();}); // 戻ってきたときに、変えたお題を読み直す
    try{await g.ready();}catch(e){console.error(e);$('load').innerHTML=location.protocol==='file:'?'サーバーから開くと動きます。<br>フォルダで「python3 -m http.server 8000」を実行し、http://localhost:8000/ を開いてください。':'読み込めませんでした。通信を確かめて、もう一度開いてください。';return;}
    fit();idle();requestAnimationFrame(loop);$('load').classList.add('off');
    api.test={get state(){return state},get t(){return t},seek:x=>{t=x;},press,G};
  }
  /* ダーツとビアポンの設定。種類（list:[[ページ,名前,絵]]、now=いまのページ。選ぶと key に覚えて、そのページへ移る）と、1回に投げる数 */
  const PINS='tvmagnet-pins',pins=()=>{try{return cl(Math.round(+localStorage.getItem(PINS))||1,1,6);}catch{return 1;}};
  function chooser(list,now,key,many){
    try{localStorage.setItem(key,now);}catch{}
    document.body.insertAdjacentHTML('beforeend',`<dialog id="choose" aria-label="設定"><h2>種類</h2><div>${list.map(([u,n,i])=>`<a href="${u}" ${u===now?'aria-current="page"':''}><img loading="lazy" src="${i}" alt=""><b>${n}</b></a>`).join('')}</div><h2>${many}</h2><p>1回に投げる数。その数だけ項目が決まります</p><div class="seg">${[1,2,3,4,5,6].map(i=>`<button type="button" data-pin="${i}" aria-pressed="${i===pins()}">${i}</button>`).join('')}</div><button type="button" class="b">閉じる</button></dialog>`);
    const d=$('choose');d.onclick=e=>{const a=e.target.closest('a'),q=e.target.closest('[data-pin]');if(q){try{localStorage.setItem(PINS,q.dataset.pin);}catch{}d.querySelectorAll('[data-pin]').forEach(b=>b.setAttribute('aria-pressed',b===q));idle();return;}if(a?.hasAttribute('aria-current')){e.preventDefault();d.close();}else if(e.target===d||e.target.closest('button'))d.close();};
    return()=>{if(state==='run')return;d.showModal();d.querySelector('[aria-current]').focus();};
  }
  const zoom=(k,x,y)=>{const w=$('world');w.style.setProperty('--zx',x+'px');w.style.setProperty('--zy',y+'px');w.style.transform=`scale(${k})`;};
  /* 操作盤の −＋ が数えるものを替える */
  function recount(label,c){
    if(state==='run')return;G.count=c;count=cl(c.value,c.min,c.max);document.querySelectorAll('[data-label]').forEach(e=>e.textContent=label);
    document.querySelectorAll('[data-minus]').forEach(b=>b.setAttribute('aria-label',label+'を減らす'));document.querySelectorAll('[data-plus]').forEach(b=>b.setAttribute('aria-label',label+'を増やす'));idle();
  }
  const api={wake,refresh:()=>setState(state),recount,count:v=>{if(G.count&&state!=='run'){count=cl(v,G.count.min,G.count.max);idle();}},chooser,pins,$,TAU,calm,cl,mix,io,out,rnd,ITEMS,icon,img,se,grain,tick,once,wedge,column,init,idle,plate,zoom,say:s=>{$('say').textContent=s;},get state(){return state;},get time(){return t;}};
  return api;
})();
