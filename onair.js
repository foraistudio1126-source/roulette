/* 本番の画面（4デザイン共通）。
   「非表示」を押すと操作のボタンをすべて消し、番組に映るのをルーレットだけにする。マウスを動かした間だけボタンが戻る。
   キー操作は、ボタンを消していても出していても使える。
   隠している目印は各デザインのまま（原案 body.chrome-off / HIG・M3 html[data-hidden] / 写実 body.bare） */
(function(){
  const root=document.documentElement,all=s=>[...document.querySelectorAll(s)];
  const seen=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
  const find=s=>all(s).find(e=>seen(e)&&!e.disabled);
  const KEYS=[['スペース','SPIN・もう一度'],['T','タイマー開始・停止'],['1〜6','お題に印を付ける'],['Enter','結果発表'],...(TVBattle.on?[]:[['R','ランキング']]),['N','次の人'],['Esc','閉じる'],['H','ボタンの非表示・表示']];

  const css=document.createElement('style');
  css.textContent=`
    :is(#ui,.ctl,#cnt,#btn-show,#show,#sc-act,#sc-who,#sc,#who,#btn-rank,#board .acts,#sc-board footer,#score .acts){transition:opacity .25s;}
    .onair :is(#ui,.ctl,#cnt,#btn-show,#show,#sc-act,#sc-who,#sc,#who,#btn-rank,#board .acts,#sc-board footer,#score .acts){opacity:0!important;pointer-events:none!important;}
    .onair,.onair *{cursor:none!important;}
    .offair :is(#btn-show,#show){opacity:.85!important;}
    #air-note{position:fixed;left:50%;bottom:24px;z-index:400;max-width:92vw;transform:translateX(-50%);padding:14px 26px;border-radius:12px;background:rgba(0,0,0,.88);color:#fff;font:600 max(14px,1.05vw)/1.7 sans-serif;text-align:center;pointer-events:none;}
    #air-note[hidden]{display:none;}
    .air-keys{display:grid;grid-template-columns:auto 1fr auto 1fr;gap:.35em .9em;margin:1.2em 0 0;font-size:max(13px,.8em);line-height:1.5;}
    .air-keys dt{font-weight:700;white-space:nowrap;} .air-keys dd{margin:0;}`;
  document.head.append(css);

  // ── ボタンの出し入れ ──
  const hidden=()=>root.hasAttribute('data-hidden')||document.body.classList.contains('chrome-off')||document.body.classList.contains('bare');
  const PEEK=2500;let peekTo=0,timer=0;
  function sync(){
    clearTimeout(timer);
    const h=hidden(),left=peekTo-performance.now();
    root.classList.toggle('onair',h&&left<=0);root.classList.toggle('offair',h&&left>0);
    if(h&&left>0)timer=setTimeout(sync,left+20);
  }
  const peek=()=>{peekTo=performance.now()+PEEK;if(hidden())sync();};
  let was=hidden();
  const watch=new MutationObserver(()=>{const h=hidden();if(h!==was){was=h;peekTo=0;sync();}});
  watch.observe(root,{attributes:true,attributeFilter:['data-hidden']});watch.observe(document.body,{attributes:true,attributeFilter:['class']});
  addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&(e.movementX||e.movementY))peek();},{passive:true});
  // 指で操作する画面では、お題以外の場所に触れると戻る
  addEventListener('pointerdown',e=>{byTab=false;if(e.pointerType==='touch'&&!e.target.closest('.goal,.jd,[data-judge],#hits button'))peek();},{capture:true,passive:true});

  // 「非表示」を押したときだけ、戻し方とキーを知らせる（キーで隠したときは出さない）
  const note=document.createElement('div');note.id='air-note';note.hidden=true;note.setAttribute('role','status');root.append(note);
  let noteTimer=0;
  document.addEventListener('click',e=>{
    if(!e.isTrusted)return;
    clearTimeout(noteTimer);note.hidden=true;
    if(!e.target.closest('#btn-hide,#small-hide,#hide,#hide-small'))return;
    note.innerHTML='ボタンを隠しました。マウスを動かすか画面に触れると戻ります<br>スペース＝SPIN　T＝タイマー　Enter＝結果発表　'+(TVBattle.on?'':'R＝ランキング　')+'N＝次の人';
    note.hidden=false;noteTimer=setTimeout(()=>{note.hidden=true;},5000);
  });

  // ── キー操作 ──
  /* 画面のカードの順（上から。左の枠が先）。部分表示では、真上のプレートから時計回り */
  function mark(i){
    const steel=document.getElementById('hits');
    if(steel){
      const list=fullAnim?boards.map(b=>b.pd):plateData,pd=list[i];
      return pd&&steel.querySelector(`[data-p="${pd.pos}"]:not([aria-hidden])`);
    }
    const cards=all('#full-view.visible .card,#result-area.visible .ri'),e=(cards.length?cards:plateData.map(p=>p.box))[i];
    return !e?null:e.matches('.goal,.jd,[data-judge]')?e:e.closest('.goal')||e.querySelector('.goal');
  }
  /* バトルでないとき：「話す人」を次の人に替える。結果が出ていれば片付ける */
  function talk(){
    const s=document.querySelector('#talker,#sc-who select,#who select'),l=s?[...s.options].filter(o=>o.value):[];
    if(!l.length)return null;
    return {click(){
      all('#board.on .acts button,#sc-board footer button,#score .acts button,#sc-close').find(b=>seen(b)&&b.textContent.includes('閉じる'))?.click();
      if(timerActive)document.querySelector('#btn-timer').click();
      if(showingResult&&!busy)document.querySelector('#btn-spin').click();
      s.value=l[(l.findIndex(o=>o.value===s.value)+1)%l.length].value;s.dispatchEvent(new Event('change',{bubbles:true}));
    }};
  }
  const ACT={
    ' ':()=>find('#btn-spin'),
    t:()=>find('#btn-timer'),
    enter:()=>find('#btn-final,#sc-act[data-do=judge],#sc-act[data-do=final]'),
    n:()=>document.querySelector('#battle-next')||talk(),
    r:()=>find('#btn-rank,#sc-act[data-do=rank]')||null,
    h:()=>hidden()?document.querySelector('#btn-show,#show'):document.querySelector('#btn-hide,#hide')
  };
  let byTab=false;
  addEventListener('keydown',e=>{
    if(e.key==='Tab'){byTab=true;return;}
    const key=TVBattle.keyOf(e).toLowerCase(),next=key==='n'&&ACT.n();
    if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.(next?'input:not([type=radio],[type=checkbox]),select,textarea':'input,select,textarea'))return;
    if(!next&&find('#fx,#fx-panel'))return; // 次の人へは、設定を開いたままでも移れる
    const board=find('#board.on,#sc-board,#score');
    let hit=null;
    if(board){
      const btn=t=>all('#board .acts button,#sc-board footer button,#score .acts button,#sc button').find(b=>seen(b)&&!b.disabled&&b.textContent.includes(t));
      if(key===' '||key==='enter'){if(byTab)return;hit=btn('閉じる');}
      else if(key==='r')hit=btn('ランキング');
      else if(key==='n')hit=ACT.n();
      else return;
    }else if(/^[1-6]$/.test(key))hit=mark(key-1);
    else if(ACT[key]){
      if((key===' '||key==='enter')&&byTab&&e.target.closest?.('button,a,[role=button],[tabindex]'))return; // Tab で選んだものを押す
      hit=ACT[key]();
    }else return;
    e.preventDefault();e.stopImmediatePropagation(); // 前に押したボタンが、もう一度押されないようにする
    if(!e.repeat)hit?.click();
  },true);

  // ── 設定パネルに、キーの一覧を出す ──
  const at=document.getElementById('fx-all');
  if(at){
    const dl=document.createElement('dl');dl.className='air-keys';dl.setAttribute('aria-label','本番で使えるキー');
    dl.innerHTML=KEYS.map(([k,t])=>`<dt>${k}</dt><dd>${t}</dd>`).join('');at.after(dl);
  }
  sync();
})();
