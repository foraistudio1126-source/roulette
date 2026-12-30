/* HIG と Material 3 の抽選画面: 右上の「設定」（背景。演出とランキングの設定は4デザイン共通でホームにある）、左下の「非表示」と「表示」。
   「非表示」でホームと設定（と非表示ボタン自身）を消し、左下のごく薄い「表示」で戻す。
   縮小表示になる小さい画面では、画面の外の余白に押せる大きさのボタンを出す */
(function(){
  const root=document.documentElement,$=i=>document.getElementById(i),icon=TVDesign.icon;
  const M3=TVDesign.get()==='m3';
  if(M3)$('back').querySelector('[data-ic]').dataset.ic='home';
  const bg=document.createElement('canvas');bg.id='bg';TVBack.paint(bg,TVBack.now);document.body.prepend(bg);root.dataset.back=TVBack.now;

  const bar=document.createElement('div');bar.id='small-bar';
  bar.innerHTML=`<a href="home.html?r=jihou">${icon('back')}ホーム</a><button type="button" id="small-set" aria-haspopup="dialog">${icon('gear')}設定</button><button type="button" id="small-hide">${icon('eyeoff')}非表示</button>`;
  const back=document.createElement('button');back.type='button';back.id='btn-show';
  back.setAttribute('aria-label','ホームと設定を表示');back.title='表示';back.innerHTML=icon('eye');
  root.append(bar,back);

  // ── 背景の「自動」: 1回終わるごとに次の背景へ ── バトルでは、その回に決めた背景のまま
  const AUTO=TVBack.KEY+'-auto',read=()=>{try{return localStorage.getItem(AUTO)==='1';}catch(e){return false;}};
  let auto=!TVBattle.skin&&read();
  function setBack(v){TVBack.set(v);TVBack.now=root.dataset.back=v;TVBack.paint(bg,v);}
  TVBack.next=()=>{
    if(!auto)return;
    keepBackdrop(bg);setBack(TVBack.LIST[(TVBack.LIST.indexOf(TVBack.now)+1)%TVBack.LIST.length]);
  };
  // 「自動」の見本は、4つの背景を4分の1ずつ並べる
  function preview(c,name){
    if(name!=='auto')return TVBack.preview(c,name);
    const W=1920,H=1080,o=document.createElement('canvas');c.width=W;c.height=H;
    TVBack.LIST.forEach((v,i,l)=>{TVBack.preview(o,v);const w=W/l.length;c.getContext('2d').drawImage(o,w*i,0,w,H,w*i,0,w,H);});
  }

  // ── 設定 ──
  const BGS=[['auto','自動'],['none','なし'],['aurora','極光'],['dust','砂鉄'],['poles','二極']];
  const fx=document.createElement('section');fx.id='fx';fx.hidden=true;fx.setAttribute('role','dialog');fx.setAttribute('aria-labelledby','fx-title');
  if(M3)FXM3.mount(fx);
  else fx.innerHTML=`<header><h2 id="fx-title">設定</h2><button type="button" id="fx-close" aria-label="閉じる">${icon('close')}</button></header>
    <div class="body">${HigFx.looks()}<fieldset><legend>背景</legend><div class="bgs">${BGS.map(([v,t])=>`<label><canvas data-bg="${v}"></canvas><input type="radio" name="bg" value="${v}">${t}</label>`).join('')}</div></fieldset>
    ${HigFx.html()}</div>`;
  root.append(fx);
  let opener=null;
  function openFx(from){
    opener=from;
    fx.querySelectorAll('[name=bg]').forEach(r=>{r.checked=r.value===(auto?'auto':TVBack.now);});
    if(!fx.dataset.drawn){fx.dataset.drawn=1;fx.querySelectorAll('canvas').forEach(c=>preview(c,c.dataset.bg));}
    fx.hidden=false;$('settings-link').setAttribute('aria-expanded','true');$('fx-close').focus({preventScroll:true});
  }
  function closeFx(refocus){
    if(fx.hidden)return;
    fx.hidden=true;$('settings-link').setAttribute('aria-expanded','false');
    if(refocus&&opener)opener.focus({preventScroll:true});
  }
  $('settings-link').onclick=$('small-set').onclick=e=>fx.hidden?openFx(e.currentTarget):closeFx();
  $('fx-close').onclick=()=>closeFx(true);
  if(location.hash==='#look'){history.replaceState(null,'',location.pathname+location.search);setTimeout(()=>$('settings-link').click());}
  addEventListener('keydown',e=>{if(e.key==='Escape')closeFx(true);});
  document.addEventListener('pointerdown',e=>{if(!fx.contains(e.target)&&!e.target.closest('#settings-link,#small-set'))closeFx();});
  // 選ぶとすぐ反映して保存する
  fx.addEventListener('change',e=>{
    if(e.target.name==='dim'){const u=new URL(location.href);u.searchParams.set('dim',e.target.value);u.hash='look';location.replace(u);return;} // 読み込み直して、「設定」を開いたままにする
    if(e.target.name!=='bg')return;
    auto=e.target.value==='auto';try{localStorage.setItem(AUTO,auto?'1':'0');}catch(e){}
    if(!auto)setBack(e.target.value);
  });

  function hide(on,focus){
    closeFx();
    root.toggleAttribute('data-hidden',on);
    if(focus)(on?back:root.hasAttribute('data-small')?$('small-hide'):$('btn-hide')).focus({preventScroll:true});
  }
  // キーボードで押したとき（detail===0）だけ、入れ替わったボタンへフォーカスを移す
  $('btn-hide').onclick=$('small-hide').onclick=e=>hide(true,e.detail===0);
  back.onclick=e=>hide(false,e.detail===0);

  function place(){
    const s=Math.min(innerWidth/1920,innerHeight/1080),below=innerHeight-1080*s,side=innerWidth-1920*s;
    const mode=s>=.5?'':below>=76?'under':side>=120?'side':'';
    root.toggleAttribute('data-small',!!mode);
    fx.style.setProperty('--s',s);
    bar.className=mode;
    bar.style.top=mode==='under'?1080*s+'px':'0';
    bar.style.left=mode==='side'?1920*s+'px':'0';
    back.style.setProperty('--hit',Math.max(44,Math.round(66*s))+'px');
  }
  place();addEventListener('resize',place);
})();
