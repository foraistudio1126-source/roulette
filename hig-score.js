/* HIG の抽選画面: お題クリアの3つの形（なし・達成型・ポイント型）と、ランキング機能。
   設定は localStorage の tvmagnet-hig-score に覚える。
   挑戦者と記録は Material 3 版（score-m3.js）と同じ tvmagnet-ranking を使い、デザインを変えても続きから使える。
   形は {users:[{id,name,show}], now:挑戦者のid, by:Material 3 の順位の決め方, log:[{id:回, u:挑戦者, pts, ok, at}]}
   hig-fx.js より先に読み込む（呼び出すのは画面ができてから）。HIG 以外では HigScore は null */
var HigScore=TVDesign.get()!=='hig'?null:(function(){
  const KEY='tvmagnet-hig-score',RKEY='tvmagnet-ranking',root=document.documentElement,$=i=>document.getElementById(i);
  const icon=TVDesign.icon,esc=TVDesign.esc,MAX=16,TYPES=['atari','futsuu','hazure'];
  const num=(v,d,min,max)=>{v=Math.round(Number(v));return Number.isFinite(v)?Math.min(max,Math.max(min,v)):d;};
  /* mode: none=なし / goal=達成型 / point=ポイント型。by: 達成型の判断（count=数、point=ポイント）。need: 必要な数（0はすべて）。own: お題ごとの点 */
  const D=(()=>{
    let p={};try{p=JSON.parse(localStorage.getItem(KEY))||{};}catch(e){}
    const pt=p.pt||{};
    return {mode:['none','goal','point'].includes(p.mode)?p.mode:'goal',by:p.by==='point'?'point':'count',need:num(p.need,2,0,6),goal:num(p.goal,5,1,9999),
      pt:{atari:num(pt.atari,3,0,9999),futsuu:num(pt.futsuu,2,0,9999),hazure:num(pt.hazure,1,0,9999)},
      own:{...p.own},rank:p.rank!==false};
  })();
  const R=(()=>{
    const d={users:[],now:null,by:null,log:[]};
    try{Object.assign(d,JSON.parse(localStorage.getItem(RKEY)||'{}'));}catch(e){}
    return d;
  })();
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(D));localStorage.setItem(RKEY,JSON.stringify(R));}catch(e){}};
  const active=()=>HigFx.on()&&D.mode!=='none';
  const usesPoint=()=>active()&&(D.mode==='point'||D.by==='point');
  /* お題ごとの点 → 元のお題の点（磁力反転で難しい版になったとき） → 種別の点 */
  function raw(pd){
    const t=pd.assignedItem.text,own=x=>Object.hasOwn(D.own,x)?D.own[x]:null;
    return own(t)??own(pd.allItems.find(i=>i.hard===t)?.text)??D.pt[pd.lockedType]??0;
  }
  const pointsOf=pd=>usesPoint()?raw(pd):null;
  const quiet=()=>D.mode==='none';
  const user=()=>R.users.find(u=>u.id===R.now);
  const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  /* 今の形での成績。達成型は達成した回数、ポイント型は合計ポイント */
  const total=id=>R.log.filter(e=>e.u===id).reduce((a,e)=>a+(D.mode==='goal'?(e.ok===true?1:0):e.pts),0);
  const unit=()=>D.mode==='goal'?'回達成':'点';

  // ══ 画面に出すボタン ══
  const act=document.createElement('button');act.type='button';act.id='sc-act';act.className='glass';act.hidden=true;
  const who=document.createElement('label');who.id='sc-who';who.className='glass';who.hidden=true;
  who.innerHTML=`<small>挑戦者</small><select aria-label="挑戦者"></select>`;
  const board=document.createElement('section');board.id='sc-board';board.hidden=true;board.setAttribute('role','dialog');board.setAttribute('aria-modal','true');
  $('ui').after(act,who,board);
  const options=()=>`<option value="">選ばない</option>`+R.users.map(u=>`<option value="${u.id}"${u.id===R.now?' selected':''}>${esc(u.name)}</option>`).join('');
  function setNow(id){R.now=id||null;save();update();}
  who.lastChild.onchange=e=>{setNow(e.target.value);const s=$('fx-rank')?.querySelector('[name=now]');if(s)s.value=R.now;};
  function update(){
    const st=root.dataset.state,res=st==='result'||st==='done',can=active()&&showingResult&&res&&HigFx.tasks().length>0;
    const idle=st==='idle'&&active()&&D.rank&&R.users.some(u=>u.show!==false);
    act.hidden=!(can||idle);act.dataset.do=can?'judge':'rank';
    act.innerHTML=can?icon('check')+(D.mode==='goal'?'判定する':'点を記録'):icon('list')+'ランキング';
    who.hidden=!(active()&&D.rank&&R.users.length);
    if(!who.hidden)who.lastChild.innerHTML=options();
    root.toggleAttribute('data-points',usesPoint());
  }
  act.onclick=()=>act.dataset.do==='judge'?judge():ranking();
  let round=newId();
  new MutationObserver(()=>{if(root.dataset.state==='spinning')round=newId();update();}).observe(root,{attributes:true,attributeFilter:['data-state']});

  addEventListener('DOMContentLoaded',update);

  // ══ 判定とランキングの画面 ══
  let timers=[],back=null,frozen=[];
  function show(cls,html,label){
    timers.forEach(clearTimeout);timers=[];
    if(board.hidden){
      back=document.activeElement;
      frozen=[...document.body.children].filter(e=>e!==board&&!e.inert);frozen.forEach(e=>{e.inert=true;});
    }
    board.className=cls;board.setAttribute('aria-label',label);board.innerHTML=html;board.hidden=true;void board.offsetWidth;board.hidden=false;
    board.querySelector('.sc-close').focus({preventScroll:true});
  }
  function close(){
    if(board.hidden)return;
    timers.forEach(clearTimeout);timers=[];board.hidden=true;frozen.forEach(e=>{e.inert=false;});frozen=[];
    if(back?.isConnected)back.focus({preventScroll:true});
  }
  board.onclick=e=>{
    if(e.target.closest('.sc-close')||(root.hasAttribute('data-small')&&!e.target.closest('button')))close();
    else if(e.target.closest('.sc-rank'))ranking();
  };
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!board.hidden){e.stopImmediatePropagation();close();}},true);
  const foot=rank=>`<footer>${rank?`<button type="button" class="sc-rank">${icon('list')}ランキング</button>`:''}<button type="button" class="sc-close">閉じる</button></footer>`;

  /* その回の結果を決めて記録する。押し直してからもう一度判定すると、同じ回の記録を書き直す */
  function judge(){
    const ts=HigFx.tasks(),goal=D.mode==='goal';if(!ts.length)return;
    const got=ts.filter(t=>t.ok),pt=got.reduce((a,t)=>a+t.pt,0),need=D.need?Math.min(D.need,ts.length):ts.length;
    const ok=D.by==='count'?got.length>=need:pt>=D.goal,u=D.rank?user():null;
    R.log=R.log.filter(e=>e.id!==round);R.log.push({id:round,u:u?.id||null,pts:pt,ok:goal?ok:null,at:Date.now()});save();
    const P=usesPoint(),sum=total(u?.id||null);
    const line=goal?(D.by==='count'?`${ts.length}つのうち${got.length}つ達成（必要な数 ${need}）`:`${pt}点（目標 ${D.goal}点）`):`${u?'':'これまでの'}合計 ${sum}点`;
    const word=t=>t.kind==='clear'?(t.ok?'達成':'未達成'):(t.ok?'守れた':'違反');
    show(goal?(ok?'sc-win':'sc-lose'):'sc-point',`${u?`<p class="sc-name">${esc(u.name)}</p>`:''}
      <h2>${goal?(ok?'達成':'未達成'):`+${pt}点`}</h2><p class="sc-line">${line}</p>
      <ul>${ts.map(t=>`<li class="${t.ok?'ok':'ng'}">${icon(t.ok?'check':'hazure')}<span>${esc(t.text)}</span><b>${word(t)}${P?`　${t.ok?'+'+t.pt:0}点`:''}</b></li>`).join('')}</ul>${foot(D.rank&&R.users.some(x=>x.show!==false))}`,'判定');
    if(!goal||ok){HigFx.tone(goal?[[784,110],[988,110],[1175,110],[1568,520]]:[[988,90],[1319,360]],'triangle');}
    else HigFx.tone([[220,240],[165,560]],'square');
  }
  /* 選んだ人だけを、下の順位から順に出す。同じ成績は同じ順位 */
  function ranking(){
    const l=R.users.filter(u=>u.show!==false).map(u=>({name:u.name,v:total(u.id)})).sort((a,b)=>b.v-a.v).slice(0,MAX),n=l.length;if(!n)return;
    l.forEach((r,i)=>{r.no=i&&l[i-1].v===r.v?l[i-1].no:i+1;});
    const rows=n>8?Math.ceil(n/2):n,gap=rows>6?12:18,h=Math.min(128,Math.floor((676-gap*(rows-1))/rows));
    show('sc-ranking',`<h2>ランキング</h2><p class="sc-line">${D.mode==='goal'?'達成した回数':'合計ポイント'}</p>
      <ol style="--h:${h}px;--gap:${gap}px;--rows:${rows}" class="${n>8?'two':''}">${l.map(r=>`<li class="${r.no===1&&r.v>0?'top':''}"><i>${r.no}</i><span>${esc(r.name)}</span><b>${r.v}<small>${unit()}</small></b></li>`).join('')}</ol>${foot(false)}`,'ランキング');
    const li=[...board.querySelectorAll('li')];
    if(REDUCED.matches){li.forEach(e=>e.classList.add('in'));return;}
    li.forEach((e,i)=>timers.push(setTimeout(()=>{e.classList.add('in');playSE(i?'reveal':'last',.7);},300+(n-1-i)*240+(i?0:450))));
  }

  // ══ 設定パネル ══
  const MODES={none:['なし','押したお題に印を付けるだけです。音や演出は出ません'],goal:['達成型','達成した数かポイントで、その回が達成かどうかを決めます'],point:['ポイント型','達成したお題のポイントを足して記録します']};
  const field=(name,v,unit,label,min)=>`<span class="sc-num"><input class="txt" type="number" inputmode="numeric" name="${name}" min="${min}" max="9999" value="${v}" aria-label="${label}">${unit}</span>`;
  /* 型のあるジャンルのお題（同じお題は1つだけ） */
  function ownItems(){
    const ps=loadSettings().plates,seen=new Set();
    return ps.slice(0,6).filter(p=>!p.timerMode&&p.genreType).flatMap(p=>getAllItems(p.shareWith!=null?ps[p.shareWith]:p)).filter(i=>!seen.has(i.text)&&seen.add(i.text));
  }
  /* お題ごとの点。空にすると種別の点に戻る */
  function drawOwn(){
    const l=ownItems(),set=l.filter(i=>Object.hasOwn(D.own,i.text)).length;
    return l.length?`<details class="sc-own"${ownOpen?' open':''}><summary class="row"><b>お題ごとに変える</b><small>${set?set+'つ変更中':'空欄は上の点'}</small></summary>${l.map(i=>`<label class="row"><span>${esc(i.text)}</span><span class="sc-num"><input class="txt" type="number" inputmode="numeric" name="own" data-t="${esc(i.text)}" min="0" max="9999" value="${Object.hasOwn(D.own,i.text)?D.own[i.text]:''}" placeholder="${D.pt[i.type]}" aria-label="${esc(i.text)}のポイント">点</span></label>`).join('')}</details>`:'';
  }
  let ownOpen=false;
  function drawMode(){
    const e=$('fx-mode'),nm=t=>esc(getTypeName(t,loadSettings()));e.hidden=!HigFx.on();
    e.innerHTML=`<div class="segs">${Object.entries(MODES).map(([v,[t]])=>`<label><input type="radio" name="mode" value="${v}"${D.mode===v?' checked':''}>${t}</label>`).join('')}</div><div class="row"><small>${MODES[D.mode][1]}</small></div>`+
      (D.mode==='goal'?`<label class="row"><b>判断のしかた</b><select name="by"><option value="count">達成した数</option><option value="point"${D.by==='point'?' selected':''}>ポイント</option></select></label>`+
        (D.by==='count'?`<label class="row"><b>必要な数</b><select name="need">${[0,1,2,3,4,5,6].map(v=>`<option value="${v}"${v===D.need?' selected':''}>${v?v+'つ以上':'すべて'}</option>`).join('')}</select></label>`
          :`<label class="row"><b>目標のポイント</b>${field('goal',D.goal,'点','目標のポイント',1)}</label>`):'')+
      (D.mode==='point'||(D.mode==='goal'&&D.by==='point')?TYPES.map(t=>`<label class="row"><b>${nm(t)}のお題</b>${field('pt-'+t,D.pt[t],'点',nm(t)+'のポイント',0)}</label>`).join('')+drawOwn():'');
  }
  function drawRank(){
    const e=$('fx-rank'),off=!active();
    e.innerHTML=`<div class="row"><span><b>ランキング</b><small>挑戦者ごとに記録して、番組で順位を見せる</small></span><label class="sw"><input type="checkbox" role="switch" name="rank" aria-label="ランキング"${D.rank?' checked':''}><i></i></label></div>`+
      (!D.rank?'':(off?'<p class="no">お題クリアで「達成型」か「ポイント型」を選ぶと、記録と順位の表示が始まります。</p>':'')+
      (R.users.length?`<label class="row"><b>今の挑戦者</b><select name="now">${options()}</select></label><div class="row"><small>スイッチを入れた人だけがランキングに出ます</small></div>`:'')+
      R.users.map(u=>`<div class="row man" data-u="${u.id}"><input class="txt" name="uname" maxlength="12" value="${esc(u.name)}" aria-label="名前"><small>${off?'':total(u.id)+unit()}</small><label class="sw"><input type="checkbox" role="switch" name="ushow" aria-label="${esc(u.name)}をランキングに出す"${u.show!==false?' checked':''}><i></i></label><button type="button" class="del" aria-label="${esc(u.name)}を削除">${icon('close')}</button></div>`).join('')+
      (R.users.length<MAX?`<div class="row man"><input class="txt" id="sc-new" maxlength="12" placeholder="名前を入力" aria-label="追加する人の名前"><button type="button" class="pill" id="sc-add">追加</button></div>`:`<div class="row"><small>登録できるのは${MAX}人までです</small></div>`)+
      `<div class="row acts"><button type="button" class="pill" id="sc-open"${off||!R.users.some(u=>u.show!==false)?' disabled':''}>ランキングを表示</button></div>`)+
      (R.log.length?`<div class="row acts"><button type="button" class="pill" id="sc-undo">直前を取り消す</button><button type="button" class="pill bad" id="sc-reset">すべて消す</button></div>`:'');
  }
  function sync(){drawMode();drawRank();update();}
  /* 消す操作は、同じボタンをもう一度押したときだけ実行する */
  function sure(b,text){
    if(b.dataset.sure)return true;
    const old=b.innerHTML;b.dataset.sure=1;b.innerHTML=text;b.classList.add('sure');
    setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.innerHTML=old;b.classList.remove('sure');}},3000);
    return false;
  }
  function add(){
    const i=$('sc-new'),name=i.value.trim();if(!name){i.focus();return;}
    const u={id:newId(),name,show:true};R.users.push(u);if(!user())R.now=u.id;
    save();drawRank();update();$('sc-new')?.focus({preventScroll:true});
  }
  function bind(fx){
    fx.addEventListener('change',e=>{
      const t=e.target,k=t.name,u=R.users.find(x=>x.id===t.closest('[data-u]')?.dataset.u);
      if(k==='mode'||k==='by'){D[k]=t.value;save();sync();HigFx.paint();fx.querySelector(k==='mode'?`[name=mode][value=${t.value}]`:'[name=by]')?.focus({preventScroll:true});}
      else if(k==='need'){D.need=Number(t.value);save();}
      else if(k==='goal'){t.value=D.goal=num(t.value||NaN,D.goal,1,9999);save();}
      else if(/^pt-/.test(k)){const ty=k.slice(3);t.value=D.pt[ty]=num(t.value||NaN,D.pt[ty],0,9999);save();fx.querySelectorAll('[name=own]').forEach(i=>{const p=ownItems().find(x=>x.text===i.dataset.t);if(p)i.placeholder=D.pt[p.type];});HigFx.paint();}
      else if(k==='own'){if(t.value==='')delete D.own[t.dataset.t];else t.value=D.own[t.dataset.t]=num(t.value,0,0,9999);save();HigFx.paint();}
      else if(k==='rank'){D.rank=t.checked;save();drawRank();update();fx.querySelector('[name=rank]').focus({preventScroll:true});}
      else if(k==='now')setNow(t.value);
      else if(k==='uname'&&u){u.name=t.value.trim()||u.name;save();t.value=u.name;update();const s=fx.querySelector('[name=now]');if(s)s.innerHTML=options();}
      else if(k==='ushow'&&u){u.show=t.checked;save();update();const b=$('sc-open');if(b)b.disabled=!active()||!R.users.some(x=>x.show!==false);}
    });
    fx.addEventListener('toggle',e=>{if(e.target.classList?.contains('sc-own'))ownOpen=e.target.open;},true);
    fx.addEventListener('keydown',e=>{if(e.target.id==='sc-new'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();add();}});
    fx.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.id==='sc-add')add();
      if(b.id==='sc-open'){$('fx-close').click();ranking();}
      if(b.id==='sc-undo'&&sure(b,'もう一度押す')){R.log.pop();save();drawRank();}
      if(b.id==='sc-reset'&&sure(b,'もう一度押す')){R.log=[];save();drawRank();}
      if(b.classList.contains('del')&&sure(b,'削除')){
        const id=b.closest('[data-u]').dataset.u;R.users=R.users.filter(u=>u.id!==id);R.log=R.log.filter(l=>l.u!==id);if(R.now===id)R.now=R.users[0]?.id||null;
        save();drawRank();update();
      }
    });
  }
  return {pointsOf,raw,quiet,update,sync,bind};
})();
