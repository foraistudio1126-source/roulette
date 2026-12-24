/* Material 3 の抽選画面の「設定」（背景とランキング）と、お題クリアの判定。
   演出の設定は4デザイン共通の show.js（ホームの「設定 → 演出」）を読む。ランキングの中身は score-m3.js */
window.FXM3=(function(){
  const {icon}=TVDesign;
  const JUDGE={clear:{type:'クリア型',word:'達成',shape:'sunny',icon:'check'},limit:{type:'制限型',word:'違反',shape:'burst',icon:'close'}};
  const get=()=>TVShow.now;

  // ── 画面 ──
  const TABS=[['bg','背景'],['rank','ランキング']];
  const html=()=>`<header><h2 id="fx-title">設定</h2><button type="button" id="fx-close" aria-label="閉じる">${icon('close')}</button></header>
    <div class="tabs" role="tablist" aria-label="設定">${TABS.map(([k,t],i)=>`<button type="button" role="tab" id="tab-${k}" aria-controls="pane-${k}" aria-selected="${!i}" tabindex="${i?-1:0}">${t}</button>`).join('')}</div>
    <div class="pane" role="tabpanel" id="pane-bg" aria-labelledby="tab-bg"><div class="picks" role="radiogroup" aria-label="背景">${TVBack.names.map(([v,t])=>`<label><canvas data-bg="${v}"></canvas><b>${t}</b><input type="radio" name="bg" value="${v}">${icon('check')}</label>`).join('')}</div></div>
    <div class="pane" role="tabpanel" id="pane-rank" aria-labelledby="tab-rank" hidden></div>
    <a id="fx-all" href="${TVShow.HOME}">演出の設定を開く</a>`;

  // ── お題クリア ──
  // 型はホームの「内容」でジャンルごとに決める（plates[i].genreType）。結果が出てから次の抽選まで、お題を押すと判定が付く
  const kindOf=pd=>JUDGE[pd.cfg.genreType]?pd.cfg.genreType:null;
  /* 押せるお題に付ける属性。i は plateData の番号 */
  function judgeAttr(i){
    const pd=plateData[i],k=get().clear.mode!=='none'&&kindOf(pd);
    return k?` data-judge="${i}" data-kind="${k}" role="button" tabindex="0" aria-pressed="false" aria-label="${TVDesign.esc(pd.assignedItem.text)}（${JUDGE[k].type}）を${JUDGE[k].word}にする"`:'';
  }
  const chip=i=>{const c=get().clear,k=c.mode!=='none'&&kindOf(plateData[i]),j=JUDGE[k];if(!j)return '';const pt=TVScore.usesPoints(c)?TVScore.pointOf(plateData[i],c):null;return `<span class="chip"><span>${j.type}${pt==null?'':`　${pt}pt`}</span><b>${icon(j.icon)}${j.word}${pt!=null&&k==='clear'?` +${pt}`:''}</b></span>`;};
  /* 磁石に付いたプレートも押せるようにする */
  function judgeReady(){
    plateData.forEach((pd,i)=>{
      const a=!pd.dropped&&judgeAttr(i);if(!a)return;
      const t=document.createElement('template');t.innerHTML=`<i${a}></i>`;
      for(const {name,value} of t.content.firstChild.attributes)pd.box.setAttribute(name,value);
      const j=JUDGE[kindOf(pd)];
      pd.box.querySelector('.p-badge').insertAdjacentHTML('beforeend',`<em>${icon(j.icon)}</em>`);
      pd.box.querySelector('.p-head').insertAdjacentHTML('afterbegin',`<b class="p-mark">${j.word}</b>`);
    });
    TVScore.start(plateData.some(pd=>pd.box.dataset.judge!=null));
  }
  function judgeReset(){
    TVScore.start(false);
    plateData.forEach(({box})=>{
      for(const a of ['data-judge','data-kind','role','tabindex','aria-pressed','aria-label'])box.removeAttribute(a);
      box.querySelectorAll('.p-mark,.p-badge em').forEach(e=>e.remove());
    });
    pop(null);
  }
  let popEnd;
  function pop(el,k){
    const p=document.getElementById('judge-pop');clearTimeout(popEnd);p.className='';if(!el)return;
    const r=el.getBoundingClientRect(),b=document.body.getBoundingClientRect(),s=b.width/document.body.offsetWidth||1,at=(v,max)=>Math.min(max-230,Math.max(230,v/s));
    p.style.left=at(r.left+r.width/2-b.left,1920)+'px';p.style.top=at(r.top+r.height/2-b.top,1080)+'px';
    p.innerHTML=TVDesign.shape(JUDGE[k].shape)+`<span>${JUDGE[k].word}</span>`;void p.offsetWidth;p.className=k+' on';
    popEnd=setTimeout(()=>{p.className='';},1100);
  }
  function judge(el){
    if(get().clear.mode==='none')return;
    const i=el.dataset.judge,k=el.dataset.kind,on=el.getAttribute('aria-pressed')!=='true';
    document.querySelectorAll(`[data-judge="${i}"]`).forEach(e=>e.setAttribute('aria-pressed',on));
    TVScore.fix();
    if(!on){pop(null);return;}
    pop(el,k);
    if(k==='limit')playSE('buzzer',.8);else{tick(1047);setTimeout(()=>tick(1568),130);}
  }
  addEventListener('click',e=>{const el=e.target.closest?.('[data-judge]');if(el)judge(el);});
  addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&!e.repeat&&e.target.matches?.('[data-judge]')){e.preventDefault();judge(e.target);}});

  let fx;
  const $=s=>fx.querySelector(s);
  const sync=()=>TVScore.sync();
  function tab(k,focus){
    for(const [v] of TABS){const b=$('#tab-'+v),on=v===k;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;$('#pane-'+v).hidden=!on;if(on&&focus)b.focus();}
  }
  function mount(el){
    fx=el;fx.innerHTML=html();TVScore.bind($('#pane-rank'));
    fx.addEventListener('click',e=>{
      const t=e.target.closest('[role=tab]');if(t)tab(t.id.slice(4));
    });
    $('.tabs').addEventListener('keydown',e=>{
      const i=TABS.findIndex(([k])=>$('#tab-'+k)===document.activeElement),d={ArrowRight:1,ArrowLeft:-1}[e.key];
      if(d&&i>=0){e.preventDefault();tab(TABS[(i+d+TABS.length)%TABS.length][0],true);}
    });
  }
  return {get,mount,sync,tab,judgeAttr,chip,judgeReady,judgeReset};
})();
