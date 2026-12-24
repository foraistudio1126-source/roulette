/* Material 3 の「演出の設定」。抽選画面の右上の「設定」で開き、この画面だけに効く。
   背景 / 結果表示（とタイマー） / お題クリア / ルーレット中の演出 / ランキング（中身は score-m3.js） */
window.FXM3=(function(){
  const KEY='tvmagnet-m3',{icon}=TVDesign;
  const JUDGE={clear:{type:'クリア型',word:'達成',shape:'sunny',icon:'check'},limit:{type:'制限型',word:'違反',shape:'burst',icon:'close'}};
  const TWISTS=[['repel','反発','矛盾した2つが反発し、片方が変わる'],['flip','磁力反転','磁石が反転し、1〜2枚が弾かれて難しくなる'],['leave','離脱','難しくなると思ったら、1つ外れる']];
  const timer=()=>({notify:'item',every:10,count:5});
  // clear.mode: none=なし / goal=達成型（by: count=数 / pt=ポイント、need と needPt は目標） / point=ポイント型。own はお題ごとの点
  // show: full=全体表示 / part=部分表示。notify: item=お題ごと / sec=every 秒ごと / off=なし
  const DEF=()=>({show:'full',clear:{mode:'goal',by:'count',need:2,needPt:5,pts:{atari:3,futsuu:2,hazure:1},own:{}},timer:{full:timer(),part:timer()},twist:{repel:{on:true,pct:20},flip:{on:true,pct:20},leave:{on:true,pct:10}}});
  function get(){
    const o=DEF();
    try{
      const v=JSON.parse(localStorage.getItem(KEY)||'{}');
      if(v.show==='part')o.show='part';
      const c=v.clear||{};Object.assign(o.clear,c,{pts:{...o.clear.pts,...c.pts},own:{...c.own}});
      if(c.on===false&&!c.mode)o.clear.mode='none'; // 以前のオフ
      delete o.clear.on;
      for(const g of ['timer','twist'])for(const k in o[g])Object.assign(o[g][k],v[g]?.[k]);
    }catch(e){}
    return o;
  }
  const save=o=>{try{localStorage.setItem(KEY,JSON.stringify(o));}catch(e){}};
  const total=(o,not)=>TWISTS.reduce((s,[k])=>s+(o.twist[k].on&&k!==not?o.twist[k].pct:0),0);
  // 1回の抽選で起きるのは多くて1つ。表示した確率がそのまま当たるよう、まとめて1回だけ引く
  function rollTwist(){
    const o=get();let r=Math.random()*100;
    for(const [k] of TWISTS)if(o.twist[k].on&&(r-=o.twist[k].pct)<0)return k;
    return null;
  }

  // ── 画面 ──
  const TABS=[['bg','背景'],['show','結果表示'],['clear','お題クリア'],['twist','ルーレット中'],['rank','ランキング']];
  const FULL='<svg aria-hidden="true" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice"><rect width="320" height="180" fill="#ffd3cd"/><circle cx="26" cy="22" r="10" fill="#fadca3"/><rect x="44" y="14" width="72" height="16" rx="8" fill="#3b0906"/><rect x="14" y="42" width="188" height="124" rx="16" fill="#fadca3"/><rect x="210" y="42" width="96" height="58" rx="14" fill="#adc3fe"/><rect x="210" y="108" width="96" height="58" rx="14" fill="#f1dedc"/><rect x="30" y="118" width="140" height="28" rx="8" fill="#261a00"/><rect x="222" y="76" width="66" height="12" rx="6" fill="#001946"/><rect x="222" y="142" width="66" height="12" rx="6" fill="#231918"/></svg>';
  const PART='<svg aria-hidden="true" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice"><rect width="320" height="180" fill="#fff8f7"/><path d="M122 90a38 38 0 0 1 76 0z" fill="#914b43"/><path d="M122 90a38 38 0 0 0 76 0z" fill="#485e92"/><rect x="112" y="16" width="96" height="38" rx="14" fill="#fda499"/><rect x="112" y="126" width="96" height="38" rx="14" fill="#adc3fe"/><rect x="24" y="71" width="100" height="38" rx="14" fill="#f1dedc"/><rect x="196" y="71" width="100" height="38" rx="14" fill="#fadca3"/><rect x="14" y="122" width="292" height="42" rx="12" fill="#fadca3"/><rect x="18" y="129" width="284" height="28" rx="8" fill="#3b0906"/><rect x="52" y="138" width="216" height="10" rx="5" fill="#fff0cf"/></svg>';
  const seg=(name,label,list)=>`<div class="seg" role="radiogroup" aria-label="${label}">${list.map(([v,t])=>`<label><input type="radio" name="${name}" value="${v}">${t}</label>`).join('')}</div>`;
  const step=(id,label,unit,by=5,own)=>`<div class="stepper" ${own?`data-own="${id}"`:`id="${id}"`}><button type="button" data-d="-${by}" aria-label="${label}を減らす">${icon('minus')}</button><label><input type="number" inputmode="numeric" aria-label="${label}">${unit}</label><button type="button" data-d="${by}" aria-label="${label}を増やす">${icon('plus')}</button></div>`;
  const html=()=>`<header><h2 id="fx-title">演出の設定</h2><button type="button" id="fx-close" aria-label="閉じる">${icon('close')}</button></header>
    <div class="tabs" role="tablist" aria-label="演出の設定">${TABS.map(([k,t],i)=>`<button type="button" role="tab" id="tab-${k}" aria-controls="pane-${k}" aria-selected="${!i}" tabindex="${i?-1:0}">${t}</button>`).join('')}</div>
    <div class="pane" role="tabpanel" id="pane-bg" aria-labelledby="tab-bg"><div class="picks" role="radiogroup" aria-label="背景">${TVBack.names.map(([v,t])=>`<label><canvas data-bg="${v}"></canvas><b>${t}</b><input type="radio" name="bg" value="${v}">${icon('check')}</label>`).join('')}</div></div>
    <div class="pane" role="tabpanel" id="pane-show" aria-labelledby="tab-show" hidden>
      <div class="picks two" role="radiogroup" aria-label="結果表示">
        <label>${FULL}<b>全体表示</b><small>お題を画面いっぱいに出す</small><input type="radio" name="show" value="full">${icon('check')}</label>
        <label>${PART}<b>部分表示</b><small>磁石の下に帯で出す</small><input type="radio" name="show" value="part">${icon('check')}</label>
      </div>
      <h3>タイマー設定<span id="timer-for"></span></h3>
      <p id="timer-how"></p>
      <div class="box">
        <h4>途中の通知</h4>
        ${seg('notify','途中の通知',[['item','お題ごと'],['sec','秒数を決める'],['off','なし']])}
        <div id="every-row">${step('every','通知の間隔','秒ごと')}<output id="every-min"></output></div>
        <p id="notify-note"></p>
      </div>
      <div class="box" id="count-box"><h4>最後のカウントダウン</h4>${seg('count','最後のカウントダウン',[['3','3秒前'],['5','5秒前'],['10','10秒前']])}</div>
    </div>
    <div class="pane" role="tabpanel" id="pane-clear" aria-labelledby="tab-clear" hidden>
      <div class="picks modes" role="radiogroup" aria-label="お題クリアの形">${[['none','なし','判定も演出もしない'],['goal','達成型','目標に届いたかで決める'],['point','ポイント型','獲得したポイントを記録する']].map(([v,t,d])=>`<label><span><b>${t}</b><small>${d}</small></span><input type="radio" name="clear-mode" value="${v}">${icon('check')}</label>`).join('')}</div>
      <div class="box" id="goal-box"><h4>達成の決め方</h4>${seg('goal-by','達成の決め方',[['count','お題の数'],['pt','ポイント']])}<div class="pct"><span>目標</span>${step('need','目標','つ以上',1)}${step('needPt','目標','pt以上',1)}</div></div>
      <div class="box" id="pt-box"><h4>お題のポイント</h4>${[['atari','あたり'],['futsuu','普通'],['hazure','外れ']].map(([k,t])=>`<div class="pct"><span data-type="${k}">${t}</span>${step('pt-'+k,t+'のポイント','pt',1)}</div>`).join('')}
        <details id="own"><summary>お題ごとに変える<span></span></summary><div></div></details></div>
      ${Object.entries(JUDGE).map(([k,j])=>`<div class="box kind ${k}"><span class="mark">${TVDesign.shape(j.shape)}${icon(j.icon)}</span><div><b>${j.type}</b><p>押すと「${j.word}」になる</p><p class="genres" data-kind="${k}"></p></div></div>`).join('')}
      <p class="note" id="clear-how">タイマー中も、終わったあとも押せます。もう一度押すと取り消します。話し終わったら「結果発表」を押すと、押されなかったクリア型は「未達成」、制限型は「守れた」として集計します。</p>
      <p class="note" id="clear-none"></p>
    </div>
    <div class="pane" role="tabpanel" id="pane-twist" aria-labelledby="tab-twist" hidden>
      ${TWISTS.map(([k,t,d])=>`<div class="box twist" data-k="${k}"><label class="row"><span><b>${t}</b><small>${d}</small></span><input type="checkbox" role="switch" name="twist-${k}"><i></i></label><div class="pct"><span>出る確率</span>${step('pct-'+k,t+'の確率','%')}</div></div>`).join('')}
      <p id="repel-note"></p>
      <p class="sum">何も起きない確率 <b id="twist-rest"></b></p>
    </div>
    <div class="pane" role="tabpanel" id="pane-rank" aria-labelledby="tab-rank" hidden></div>`;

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
  const check=(name,v)=>{fx.querySelectorAll(`[name="${name}"]`).forEach(r=>{r.checked=r.value===String(v);});};
  const setStep=(id,v,min,max,off)=>{const e=id.nodeType?id:$('#'+id),i=e.querySelector('input');i.value=v;i.min=min;i.max=max;i.disabled=!!off;const [a,b]=e.querySelectorAll('button');a.disabled=off||v<=min;b.disabled=off||v>=max;};
  function sync(){
    const o=get(),t=o.timer[o.show],full=o.show==='full';
    check('bg',TVBack.now);check('show',o.show);check('notify',t.notify);check('count',t.count);
    $('#timer-for').textContent=full?'全体表示':'部分表示';
    $('#timer-how').textContent=full?'お題を出したまま、残り時間を文字と音で数えます':'磁石が1周する間に、残り時間が進みます';
    $('#every-row').hidden=t.notify!=='sec';setStep('every',t.every,1,600);
    $('#every-min').textContent=t.every>=60?`${Math.floor(t.every/60)}分${t.every%60?t.every%60+'秒':''}ごと`:'';
    $('#notify-note').textContent={item:'ホームの「内容」で決めた間隔で知らせます',off:'途中では知らせません'}[t.notify]||'';
    $('#notify-note').hidden=t.notify==='sec';
    $('#count-box').hidden=!full;
    for(const [k] of TWISTS){const w=o.twist[k];$(`[name=twist-${k}]`).checked=w.on;$(`[data-k=${k}]`).toggleAttribute('data-on',w.on);setStep('pct-'+k,w.pct,5,Math.max(5,100-total(o,k)),!w.on);}
    const c=o.clear,pt=TVScore.usesPoints(c),off=c.mode==='none';
    check('clear-mode',c.mode);check('goal-by',c.by);
    $('#goal-box').hidden=c.mode!=='goal';$('#pt-box').hidden=!pt;$('#need').hidden=pt;$('#needPt').hidden=!pt;
    setStep('need',c.need,1,6);setStep('needPt',c.needPt,1,999);
    for(const k in c.pts)setStep('pt-'+k,c.pts[k],0,99);
    fx.querySelectorAll('.kind,#clear-how,#clear-none').forEach(e=>{e.hidden=off;});
    drawOwn(c);TVScore.sync();
    const st=loadSettings(),ps=st.plates.slice(0,st.plateCount||4).map((p,i)=>({k:JUDGE[p.genreType]?p.genreType:'',g:p.genre||`プレート${i+1}`})),names=k=>ps.filter(p=>p.k===k).map(p=>p.g);
    fx.querySelectorAll('.genres').forEach(e=>{const l=names(e.dataset.kind);e.innerHTML=l.length?l.map(g=>`<span>${TVDesign.esc(g)}</span>`).join(''):'まだありません';});
    $('#clear-none').textContent=(names('').length?`型が決まっていない「${names('').join('」「')}」は、押しても変わりません。`:'')+'型はホームの「内容」で、ジャンルごとに決めます。';
    const pairs=(loadSettings().conflicts||[]).length;
    $('#repel-note').textContent=!o.twist.repel.on?'':pairs?`反発は、ホームの「内容」で矛盾にした${pairs}組から出ます`:'矛盾の組がまだ無いので、反発は起きません。ホームの「内容」のカードで登録できます';
    $('#twist-rest').textContent=100-total(o,pairs?null:'repel')+'%';
  }
  /* お題ごとの点。型のあるジャンルのお題だけを並べる */
  let ownKey='';
  function drawOwn(c){
    const st=loadSettings(),{esc}=TVDesign,seen=new Set(),groups=[];
    st.plates.forEach((p,i)=>{
      if(!JUDGE[p.genreType]||p.timerMode)return;
      const l=getAllItems(p.shareWith!=null?st.plates[p.shareWith]:p).filter(t=>!seen.has(t.text)&&seen.add(t.text));
      if(l.length)groups.push([p.genre||`プレート${i+1}`,l]);
    });
    const key=JSON.stringify(groups),box=$('#own>div');
    if(key!==ownKey){ownKey=key;box.innerHTML=groups.map(([g,l])=>`<h5>${esc(g)}</h5>${l.map(t=>`<div class="pct" data-type="${t.type}"><span>${esc(t.text)}</span>${step(esc(t.text),esc(t.text)+'のポイント','pt',1,true)}</div>`).join('')}`).join('')||'<p>型を選んだジャンルのお題が、ここに並びます。</p>';}
    let n=0;
    box.querySelectorAll('.stepper').forEach(e=>{
      const own=Object.hasOwn(c.own,e.dataset.own),v=own?c.own[e.dataset.own]:c.pts[e.closest('[data-type]').dataset.type];
      n+=own;e.toggleAttribute('data-set',own);setStep(e,v,0,99);
    });
    $('#own summary span').textContent=n?`${n}つ変更中`:'';
  }
  function change(fn){const o=get();fn(o);save(o);sync();}
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,Math.round(Number(v))||a));
  function setNumber(id,v){
    change(o=>{
      const c=o.clear;
      if(id.startsWith('own:')){const t=id.slice(4),d=c.pts[[...fx.querySelectorAll('[data-own]')].find(e=>e.dataset.own===t).closest('[data-type]').dataset.type];v=clamp(v,0,99);if(v===d)delete c.own[t];else c.own[t]=v;}
      else if(id.startsWith('pt-'))c.pts[id.slice(3)]=clamp(v,0,99);
      else if(id==='need')c.need=clamp(v,1,6);
      else if(id==='needPt')c.needPt=clamp(v,1,999);
      else if(id==='every')o.timer[o.show].every=clamp(v,1,600);
      else{const k=id.slice(4);o.twist[k].pct=clamp(v,5,Math.max(5,100-total(o,k)));}
    });
  }
  function tab(k,focus){
    for(const [v] of TABS){const b=$('#tab-'+v),on=v===k;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;$('#pane-'+v).hidden=!on;if(on&&focus)b.focus();}
  }
  const stepId=s=>s&&(s.id||'own:'+s.dataset.own);
  function mount(el){
    fx=el;fx.innerHTML=html();TVScore.bind($('#pane-rank'));
    fx.addEventListener('change',e=>{
      const {name,value,checked}=e.target,id=stepId(e.target.closest('.stepper'));
      if(id)setNumber(id,value);
      else if(name==='clear-mode')change(o=>{o.clear.mode=value;});
      else if(name==='goal-by')change(o=>{o.clear.by=value;});
      else if(name==='show')change(o=>{o.show=value;});
      else if(name==='notify')change(o=>{o.timer[o.show].notify=value;});
      else if(name==='count')change(o=>{o.timer[o.show].count=Number(value);});
      else if(name.startsWith('twist-'))change(o=>{
        const k=name.slice(6),w=o.twist[k],room=100-total(o,k);
        w.on=checked&&room>=5;if(w.on)w.pct=Math.min(w.pct,room);
      });
    });
    fx.addEventListener('click',e=>{
      const t=e.target.closest('[role=tab]');if(t)return tab(t.id.slice(4));
      const b=e.target.closest('[data-d]');
      if(b){const s=b.closest('.stepper'),v=Number(s.querySelector('input').value),d=Number(b.dataset.d);setNumber(stepId(s),d*d===1?v+d:d>0?Math.floor(v/5)*5+5:Math.ceil(v/5)*5-5);}
    });
    $('.tabs').addEventListener('keydown',e=>{
      const i=TABS.findIndex(([k])=>$('#tab-'+k)===document.activeElement),d={ArrowRight:1,ArrowLeft:-1}[e.key];
      if(d&&i>=0){e.preventDefault();tab(TABS[(i+d+TABS.length)%TABS.length][0],true);}
    });
  }
  return {get,rollTwist,mount,sync,tab,judgeAttr,chip,judgeReady,judgeReset};
})();
