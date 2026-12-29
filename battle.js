/* バトル（番組用）。登録した人が1人ずつ、決めたデザインのルーレットに出てくる。
   ホームの「設定 → バトル」で編集する。人の名簿は、ランキングと同じ tvmagnet-ranking の users を使う。
   localStorage の tvmagnet-battle に
   {turn, first, rounds, by, pool, picks, person, order, intro, rank, run} の形で入る。写真は tvmagnet-photo に {人のid:画像}。
   デザインは「original:sand」のように、4つのデザインと、その背景の組で表す。
     turn  : wheel=手番をルーレットで決める（battle-order.html）/ fixed=名簿の順
     first : ルーレットの出目での決め方 small=小さい方が若い / big=大きい方が若い / toss=最後にコイントスで決める
     rounds: 1人が何回勝負するか（1〜9）
     by    : デザインの決め方 person=人ごと / order=順番ごと / random=ランダム / rest=すでに出たものを省いてランダム
     person: {人のid:デザイン}　order: [1番手のデザイン,...]
     pool  : ランダムの範囲 all=全部 / pick=picks に選んだものだけ
     intro : 登場演出（battle-fx.js の LIST）
     rank  : ランキング each=一人終わるごと / last=最後に全員（下の順位から発表） / none=なし
     run   : 進行中のバトル。ids=出る順、at=今の人、designs=それぞれが使ったデザイン、n=それぞれが終えた勝負の数
   ルーレットは ?battle=番号 を付けて開くと、その番号の人の回になる */
window.TVBattle=(function(){
  const KEY='tvmagnet-battle',PHOTO='tvmagnet-photo',RANK='tvmagnet-ranking',AIR='tvmagnet-air',USERS=16;
  const DESIGNS=[
    ['original','レガシー',[['sand','砂鉄'],['studio','スタジオ'],['aurora','オーロラ'],['plain','元の背景']]],
    ['hig','シンプル',[['none','なし'],['aurora','極光'],['dust','砂鉄'],['poles','二極']]],
    ['m3','ポップ',[['none','なし'],['cookie','クッキーの波紋'],['poles','二極の色面'],['shapes','シェイプの磁場']]],
    ['steel','写実',[['iron','鉄板'],['rust','赤錆'],['paint','緑の塗装'],['furnace','溶鉱炉']]]];
  const IDS=DESIGNS.map(d=>d[0]),SKINS=DESIGNS.flatMap(([d,,l])=>l.map(([v])=>d+':'+v)),kind=s=>s.split(':')[0];
  const PAGE={original:'roulette.html?',hig:'roulette-design.html?design=hig&',m3:'roulette-design.html?design=m3&',steel:'roulette-steel.html?'};
  const HOME='home.html?r=jihou#settings-battle';
  const read=k=>{try{return JSON.parse(localStorage.getItem(k));}catch(e){return null;}};
  const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){return false;}};
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  const load=()=>{
    const p=read(KEY)||{},one=(v,l)=>l.includes(v)?v:l[0],picks=SKINS.filter(s=>!p.picks||p.picks.includes(s));
    return {turn:one(p.turn,['wheel','fixed']),first:one(p.first,['small','big','toss']),rounds:Math.min(9,Math.max(1,Math.round(+p.rounds)||1)),by:one(p.by,['person','order','random','rest']),
      person:p.person||{},order:p.order||[],pool:one(p.pool,['all','pick']),picks:picks.length?picks:SKINS,
      intro:one(p.intro,['design','poker','legacy','thunder','flip']),rank:one(p.rank,['each','last','none']),run:p.run?.ids?.length?{designs:[],n:{},...p.run}:null};
  };
  const edit=f=>{const b=load();f(b);write(KEY,b);return b;};
  const ranking=()=>Object.assign({users:[],now:null,by:null,log:[]},read(RANK));
  const editRank=f=>{const d=ranking();f(d);write(RANK,d);};
  const photos=()=>read(PHOTO)||{};
  const people=()=>{const p=photos();return ranking().users.map(u=>({id:u.id,name:u.name,photo:p[u.id]||''}));};
  const raw=k=>{try{return localStorage.getItem(k);}catch(e){return null;}};
  /* デザイン d の、いま使っている背景 */
  function skinOf(d){
    const v={original:raw('tvmagnet_bg'),hig:raw('tvmagnet-bg')||'aurora',m3:raw('tvmagnet-bg-m3')||'cookie',steel:read('tvmagnet-steel')?.wall}[d],s=d+':'+v;
    return SKINS.includes(s)?s:SKINS.find(x=>kind(x)===d);
  }
  /* 選んでいない人・順番は、ホームで選んでいるデザイン */
  const base=()=>{const d=raw('tvmagnet-design');return skinOf(IDS.includes(d)?d:'hig');};
  const fix=s=>SKINS.includes(s)?s:IDS.includes(s)?skinOf(s):base();

  /* 押したキー。日本語入力がオンで文字が分からないときは、キーの場所から読む */
  const keyOf=e=>{
    if(/^[ -~]$/.test(e.key))return e.key.toLowerCase();
    if([...e.key].length>1&&!['Process','Dead','Unidentified'].includes(e.key))return e.key;
    return /^(?:Key|Digit)(.)$/.exec(e.code)?.[1].toLowerCase()||{Space:' '}[e.code]||e.code||e.key;
  };

  // ══ 進行 ══
  function design(b,i){
    const r=b.run;
    if(b.by==='person')return fix(b.person[r.ids[i]]);
    if(b.by==='order')return fix(b.order[i]);
    if(r.designs[i])return fix(r.designs[i]); // 一度決まったら、開き直しても変えない
    const pool=b.pool==='pick'?b.picks:SKINS,past=r.designs.slice(0,i).filter(Boolean).map(fix),last=past.at(-1);
    let l=b.by==='rest'?rest(pool,past):pool;
    if(b.by==='rest')for(const f of [s=>s!==last,s=>kind(s)!==kind(last||'')])if(l.some(f))l=l.filter(f); // 一巡した直後も、同じものは続けない
    return l[Math.floor(Math.random()*l.length)];
  }
  /* 省いてランダムの、次の候補。
     1つ出たら、そのデザイン（レガシーなど）はほかの背景も含めて省く。残りのデザインがなくなったら次の周に入り、
     前の周までに出た背景だけを省く。全部出たら最初に戻る */
  function rest(pool,past){
    const used=new Set(),seen=new Set(),left=()=>pool.filter(s=>!used.has(s)&&!seen.has(kind(s)));
    for(const s of past){
      used.add(s);seen.add(kind(s));
      if(pool.every(x=>used.has(x))){used.clear();seen.clear();}else if(!left().length)seen.clear();
    }
    return left();
  }
  /* i 番目から先で、名簿に残っている人（いなければ -1） */
  const seek=(r,i)=>{const has=new Set(ranking().users.map(u=>u.id));return r.ids.findIndex((id,k)=>k>=i&&has.has(id));};
  /* 新しいバトルを始める。ポイントはバトルごとに0から */
  const line=ids=>{edit(b=>{b.run={ids,at:0,designs:[],n:{}};});editRank(d=>{d.log=[];});};
  function go(i){
    const b=load(),k=b.run?seek(b.run,i):-1;
    if(k<0){edit(x=>{x.run=null;});location.href='home.html?r=jihou';return;}
    const d=design(b,k);b.run.at=k;b.run.designs[k]=d;write(KEY,b);
    location.href=PAGE[kind(d)]+'battle='+k;
  }
  function start(){
    const ids=ranking().users.map(u=>u.id);if(!ids.length)return;
    if(load().turn==='wheel'&&ids.length>1){location.href='battle-order.html';return;}
    line(ids);go(0);
  }

  // ══ ルーレットの画面 ══
  const root=document.documentElement,q=new URLSearchParams(location.search).get('battle');
  let skin=null,leave=null,boardEl=null,skip=null,early=false; // skin=この回の背景、leave=「次の人」を押したときの動き、early=読み込み中に N が押された
  const on=q!==null&&/roulette/.test(location.pathname)&&enter();
  if(q!==null&&!on&&/roulette/.test(location.pathname))location.replace('home.html?r=jihou'); // 終わったバトルに「戻る」で入ったとき
  function enter(){
    const b=load(),i=Number(q),me=b.run&&people().find(p=>p.id===b.run.ids[i]);
    if(!me)return false;
    const s=fix(b.run.designs[i]||design(b,i));skin=s.split(':')[1];if(window.TVBack)TVBack.now=skin;
    b.run.at=i;b.run.designs[i]=s;write(KEY,b);editRank(d=>{d.now=me.id;}); // 話す人は自動でこの人になる
    root.dataset.battle='';
    addEventListener('keydown',boardKey,true);
    card(me,i,s,b.intro);
    addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
    addEventListener('DOMContentLoaded',()=>{nextButton(i);limit(i,b.rounds);if(early)document.querySelector('#battle-next').click();});
    addEventListener('load',()=>{ // ボタンを隠していたら、次の人の画面でも隠す
      let air;try{air=sessionStorage.getItem(AIR);sessionStorage.removeItem(AIR);}catch(e){}
      if(air)document.querySelector('#btn-hide,#hide')?.click();
    });
    return true;
  }
  /* 登場の画面。押すとルーレットに進む */
  function card(me,i,s,intro){
    const c=document.createElement('div');c.id='battle-card';c.dataset.d=kind(s);
    c.setAttribute('role','dialog');c.setAttribute('aria-label',`${i+1}番手 ${me.name}`);c.tabIndex=-1;
    c.innerHTML=`<div class="me">${me.photo?`<img src="${esc(me.photo)}" alt="">`:''}<div><p>${i+1}番手</p><h1>${esc(me.name)}</h1></div></div>`;
    root.append(c);TVBattleFx.run(c,intro,s,i);
    const lock=v=>{if(document.body)document.body.inert=v;};
    const size=()=>{const h=c.querySelector('h1');h.style.fontSize='';const max=innerWidth*(me.photo&&innerWidth>innerHeight?.46:.8);if(h.scrollWidth>max)h.style.fontSize=parseFloat(getComputedStyle(h).fontSize)*max/h.scrollWidth+'px';};
    size();addEventListener('resize',size);document.fonts?.ready.then(size);c.addEventListener('ready',size);
    addEventListener('DOMContentLoaded',()=>{if(c.isConnected){lock(true);c.focus({preventScroll:true});size();}});
    const close=()=>{
      if(document.readyState==='loading'){addEventListener('DOMContentLoaded',close,{once:true});return;} // ルーレットの準備ができるまでは閉じない（閉じても SPIN が効かない）
      removeEventListener('keydown',key,true);removeEventListener('resize',size);lock(false);c.classList.add('out');setTimeout(()=>c.remove(),350);
    };
    const key=e=>{
      const k=keyOf(e);if(e.ctrlKey||e.metaKey||e.altKey||/^F\d+$/.test(k)||k==='n')return;
      e.preventDefault();e.stopImmediatePropagation();if(!e.repeat&&[' ','Enter','Escape'].includes(k))close();
    };
    addEventListener('keydown',key,true);c.onclick=close;
  }
  /* 「話す人」を選ぶところに、「次の人」を置く */
  function nextButton(i){
    const at=document.querySelector('#talker'),box=document.querySelector('#sc-who,#who'),r=load().run,k=seek(r,i+1),b=document.createElement('button');
    b.type='button';b.id='battle-next';b.textContent=k<0?'終了':'次の人';
    if(k>=0)b.title=ranking().users.find(u=>u.id===r.ids[k]).name;
    if(at){b.className='btn';at.after(b);}
    else box.querySelector('select').before(b); // シンプルとポップは、最後の子を「話す人」の一覧として書き直す
    leave=()=>{
      const c=document.body.classList;try{if(root.hasAttribute('data-hidden')||c.contains('chrome-off')||c.contains('bare'))sessionStorage.setItem(AIR,'1');}catch(e){}
      go(i+1);
    };
    b.onclick=()=>{if(!boardEl)record();if(!standings(i,k<0))leave();}; // 回転中でもタイマー中でも、いつでも移れる
    document.querySelectorAll('a[href="home.html?r=jihou"]').forEach(a=>{a.href=HOME;});
  }

  /* 出ている結果を記録する。「結果発表」を押さずに進んでも、ポイントが抜けない（TVRecord は各デザインにある） */
  const record=()=>{window.TVRecord?.();};
  /* 1人の勝負の数。結果が出ている回も1回に数え、終わったら SPIN を押せなくする */
  function limit(i,max){
    let shown=false,n=load().run.n[i]||0;
    const check=()=>{
      if(showingResult)shown=true;
      else if(shown&&!timerActive){shown=false;n++;edit(b=>{b.run.n[i]=n;});}
      root.toggleAttribute('data-over',n+(shown?1:0)>=max);
    };
    check();setInterval(check,200);
    addEventListener('click',e=>{
      const t=e.target.closest?.('#btn-spin,#btn-m,#btn-p');if(!t||t.disabled)return;
      check();if(showingResult&&!timerActive)record();
      if(t.id==='btn-spin'&&root.hasAttribute('data-over')){e.preventDefault();e.stopImmediatePropagation();}
    },true);
  }

  // ══ ランキング ══
  /* {id,name,v,no} を順位の順に。同じ成績は同じ順位 */
  function ranked(ids,ok){
    const d=ranking(),l=ids.map(id=>d.users.find(u=>u.id===id)).filter(u=>u&&u.show!==false)
      .map(u=>({id:u.id,name:u.name,v:d.log.filter(e=>e.u===u.id).reduce((a,e)=>a+(ok?+(e.ok===true):e.pts),0)})).sort((a,b)=>b.v-a.v);
    return l.map(u=>({...u,no:1+l.filter(o=>o.v>u.v).length}));
  }
  /* 設定に合わせてランキングを出す。出すものがなければ false。閉じると次の人へ進む */
  function standings(i,end){
    if(boardEl){skip?skip():leave();return true;}
    const {rank,run}=load(),clear=window.TVShow?.now.clear||{mode:'none'};
    if(rank==='none'||clear.mode==='none'||(rank==='last'&&!end))return false;
    if(!ranking().log.length)return false; // 判定できるお題がまだ出ていない
    const ok=clear.mode==='goal'&&ranking().by!=='pt',me=run.ids[i],now=ranked(run.ids.slice(0,i+1),ok);
    if(!now.length||(rank==='each'&&!end&&!now.some(u=>u.id===me)))return false;
    const all=ranked(run.ids,ok).length,two=all>8,rows=two?Math.ceil(all/2):all,h=Math.min(190,Math.floor(800/rows)),d=kind(run.designs[i]);
    const c=boardEl=document.createElement('div');c.id='battle-rank';c.dataset.d=d;c.tabIndex=-1;c.setAttribute('role','dialog');c.setAttribute('aria-label','ランキング');c.classList.toggle('two',two);
    c.innerHTML=`<div class="st" style="--h:${h}px"><h1>ランキング</h1><div class="cam"><ol>${now.map(u=>`<li data-u="${esc(u.id)}"><i></i><span>${esc(u.name)}</span><b>${u.v}<small>${ok?'回':d==='hig'||d==='steel'?'点':'pt'}</small></b></li>`).join('')}</ol></div><u></u></div>`;
    if(busy){const se=window.playSE;c.back=()=>{window.playSE=se;};window.playSE=()=>{};window.stopSE?.('rotation',200);} // 回っている途中なら、後ろの音を止める
    document.querySelector('#battle-card')?.remove();root.append(c);document.body.inert=true;
    const st=c.firstChild,fit=()=>{const s=Math.min(innerWidth/1920,innerHeight/1080);st.style.transform=`translate(-50%,-50%) scale(${s})`;};fit();addEventListener('resize',fit);c.unfit=()=>removeEventListener('resize',fit);
    const li=id=>c.querySelector(`[data-u="${CSS.escape(id)}"]`),top=165+(800-rows*h)/2;
    const lay=l=>l.forEach((u,k)=>{const e=li(u.id);e.style.setProperty('--x',(two&&k>=rows?910:0)+'px');e.style.setProperty('--y',top+(k%rows)*h+'px');e.querySelector('i').textContent=u.no;e.classList.toggle('top',u.no===1&&u.v>0);});
    now.forEach(u=>{const e=li(u.id),s=e.querySelector('span'),k=s.scrollWidth/s.clientWidth;if(k>1)s.style.fontSize=parseFloat(getComputedStyle(s).fontSize)/k+'px';});
    c.focus({preventScroll:true});c.onclick=()=>skip?skip():leave();
    const F=TVBattleFx,still=F.calm(),jobs=[],at=(ms,f)=>jobs.push(setTimeout(f,still?0:ms));c.stop=()=>{jobs.forEach(clearTimeout);c.unfit();};
    if(rank==='each'){ // これまでの順位を見せてから、今の人を入れる
      const old=now.filter(u=>u.id!==me);lay(old.map(u=>({...u,no:1+old.filter(o=>o.v>u.v).length})));old.forEach(u=>li(u.id).classList.add('on'));
      const e=li(me);
      if(e)at(old.length?900:350,()=>{c.classList.add('move');lay(now);e.classList.add('new');F.play('reveal',.8);at(old.length?520:60,()=>{e.classList.add('on');F.play('snap',.9);if(now.find(u=>u.id===me).no===1)F.play('last',.8);});});
    }else{ // 下の順位から発表する。3位からは、寄ってためてから名前を出す
      lay(now);now.forEach(u=>li(u.id).classList.add('hid'));c.classList.add('last');
      const steps=[...new Set(now.map(u=>u.no))].reverse().map(no=>now.filter(u=>u.no===no)),cam=c.querySelector('.cam'),wide='translate(0px,0px) scale(1)'; // 同じ順位は一緒に出す
      let k=0,hush=false,roll=null,timers=[];const later=(ms,f)=>timers.push(setTimeout(f,ms)),clear=()=>{timers.forEach(clearTimeout);timers=[];roll?.pause();roll=null;};
      const stop=c.stop;c.stop=()=>{clear();stop();};
      /* その順位の行に寄る */
      const zoom=l=>{
        const b=l.map(u=>{const j=now.indexOf(u);return[(two?60:360)+(two&&j>=rows?910:0),top+(j%rows)*h];}),w=two?890:1200,x0=Math.min(...b.map(p=>p[0])),x1=Math.max(...b.map(p=>p[0]))+w,y0=Math.min(...b.map(p=>p[1])),y1=Math.max(...b.map(p=>p[1]))+h-14;
        const z=Math.max(1,Math.min(1.9,1800/(x1-x0),900/(y1-y0)));return `translate(${960-(x0+x1)/2*z}px,${540-(y0+y1)/2*z}px) scale(${z})`;
      };
      const show=()=>{
        clear();hush=false;const l=steps[k++],no=l[0].no,big=no<=3;
        l.forEach(u=>{const e=li(u.id);e.classList.remove('hid');e.classList.add('on');});
        if(big){F.play('last',.9);if(no===1)F.play('sparks',.8);if(!still)c.querySelector('u').animate([{opacity:no===1?.85:.45},{opacity:0}],700);}else F.play('snap',.9);
        if(k===steps.length)skip=null; // 全員出たので、次に押したら進む
        later(big?no===1?2400:1700:850,()=>{back();if(k<steps.length)later(big?700:0,next);});
      };
      const back=()=>{c.classList.remove('tame');cam.style.transform=wide;c.querySelectorAll('.now').forEach(e=>e.classList.remove('now'));};
      const next=()=>{
        const l=steps[k],no=l[0].no;back();if(no>3){show();return;}
        hush=true;l.forEach(u=>li(u.id).classList.add('now'));c.classList.add('tame');if(!still)cam.style.transform=zoom(l);
        const T={3:2200,2:2900,1:4200}[no];roll=F.play('rotation',.6);
        for(let t=600,g=560;t<T-250;t+=g,g=Math.max(130,g*.86))later(t,()=>{F.play('reveal',.35+t/9000,.8+t/5000);if(!still)c.querySelector('ol').animate([{transform:'scale(1.035)'},{transform:'none'}],{duration:Math.min(g,300),easing:'ease-out'});});
        later(T,show);
      };
      skip=()=>{if(hush)show();else{clear();next();}}; // 押すと、ためを切り上げて次の発表へ
      later(900,next);
    }
    return true;
  }
  /* バトルのキー。N は画面を読み込んでいる間も受け付け、ボタンができたら進む */
  function boardKey(e){
    const k=keyOf(e);if(e.ctrlKey||e.metaKey||e.altKey||/^F\d+$/.test(k))return;
    if(!boardEl&&(k!=='n'||e.target.closest?.('input:not([type=radio],[type=checkbox]),select,textarea')))return;
    e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
    if(!boardEl){const b=document.querySelector('#battle-next');if(b)b.click();else early=true;return;}
    if(k==='Escape'){boardEl.stop();boardEl.back?.();skip=null;boardEl.remove();boardEl=null;document.body.inert=false;}
    else if([' ','Enter','n'].includes(k))skip?skip():leave();
  }

  // ══ ホームの「バトル」ページ ══
  let el=null,note='';
  const seg=(name,label,list,v)=>`<div class="tvs-seg" role="radiogroup" aria-label="${label}">${list.map(([k,t])=>`<label><input type="radio" name="tvb-${name}" value="${k}"${k===v?' checked':''}><span>${t}</span></label>`).join('')}</div>`;
  const tip=id=>window.TVHelp?.btn(id)||''; // 「？」の解説（help.js）
  const pick=(name,label,v,more='')=>`<select name="tvb-${name}" aria-label="${esc(label)}"${more}>${DESIGNS.map(([d,t,l])=>`<optgroup label="${t}">${l.map(([k,n])=>`<option value="${d}:${k}"${d+':'+k===v?' selected':''}>${t}・${n}</option>`).join('')}</optgroup>`).join('')}</select>`;
  function draw(){
    if(!el)return;
    const b=load(),list=people(),r=b.run,k=r?seek(r,r.at):-1,cam=window.TVDesign?.icon('person')||'';
    el.innerHTML=`
      <div class="tvb-go">${k>=0?`<button type="button" class="tvs-btn main" data-act="resume">続きから　${k+1}番手 ${esc(list.find(p=>p.id===r.ids[k]).name)}</button><button type="button" class="tvs-btn" data-act="start">最初から</button>`
        :`<button type="button" class="tvs-btn main" data-act="start"${list.length?'':' disabled'}>開始</button>`}</div>
      <div>
      <section><h3>手番${tip('turn')}</h3><div class="tvs-row">${seg('turn','手番の決め方',[['wheel','ルーレットで決める'],['fixed','固定']],b.turn)}</div>
        ${b.turn==='wheel'?`<div class="tvs-row">${seg('first','数字での決め方',[['small','数が小さい方が若い'],['big','数が大きい方が若い'],['toss','最後に決める']],b.first)}</div>`:''}</section>
      <section><h3>何回勝負${tip('rounds')}</h3><div class="tvs-row"><div>1人あたり</div><select name="tvb-rounds" aria-label="1人あたりの勝負の回数">${[1,2,3,4,5,6,7,8,9].map(n=>`<option value="${n}"${n===b.rounds?' selected':''}>${n}回</option>`).join('')}</select></div></section>
      <section><h3>デザイン${tip('by')}</h3><div class="tvs-row">${seg('by','デザインの決め方',[['person','人ごと'],['order','順番ごと'],['random','ランダム'],['rest','出たものを省いてランダム']],b.by)}</div>
        ${b.by==='order'?list.map((p,i)=>`<div class="tvs-row"><div><b>${i+1}番手</b></div>${pick('order',`${i+1}番手のデザイン`,fix(b.order[i]),` data-i="${i}"`)}</div>`).join(''):''}
        ${['random','rest'].includes(b.by)?`<div class="tvs-row">${seg('pool','ランダムに出すデザイン',[['all','全部出す'],['pick','選択する']],b.pool)}</div>${b.pool==='pick'?DESIGNS.map(([d,t,l])=>`<div class="tvs-row"><div><b>${t}</b></div><div class="tvb-picks" role="group" aria-label="${t}">${l.map(([k,n])=>`<label><input type="checkbox" name="tvb-picks" value="${d}:${k}"${b.picks.includes(d+':'+k)?' checked':''}><span>${n}</span></label>`).join('')}</div></div>`).join(''):''}`:''}</section>
      <section><h3>登場演出${tip('intro')}</h3><div class="tvs-row">${seg('intro','登場演出',TVBattleFx.LIST,b.intro)}</div></section>
      <section><h3>ランキング${tip('brank')}</h3><div class="tvs-row">${seg('rank','ランキングの表示',[['each','一人終わるごと'],['last','最後に全員'],['none','なし']],b.rank)}</div></section>
      </div><div>
      <section><h3>人${tip('people')}</h3>
        ${list.map((p,i)=>`<div class="tvs-row tvb-p" data-u="${esc(p.id)}"><span class="tvb-photo"><label>${p.photo?`<img src="${esc(p.photo)}" alt="">`:cam+'<span>写真</span>'}<input type="file" name="tvb-photo" accept="image/*" aria-label="${esc(p.name)}の写真"></label>${p.photo?`<button type="button" data-act="nophoto" aria-label="${esc(p.name)}の写真を消す">×</button>`:''}</span>
          <input type="text" name="tvb-name" maxlength="12" value="${esc(p.name)}" aria-label="名前">
          ${b.by==='person'?pick('person',p.name+'のデザイン',fix(b.person[p.id])):''}
          ${b.turn==='fixed'?`<button type="button" class="tvs-btn" data-act="up" aria-label="${esc(p.name)}を1つ前へ"${i?'':' disabled'}>↑</button>`:''}
          <button type="button" class="tvs-btn" data-act="del">削除</button></div>`).join('')}
        ${list.length<USERS?'<div class="tvs-row"><input type="text" id="tvb-add" maxlength="12" placeholder="名前を入力" aria-label="追加する人の名前"><button type="button" class="tvs-btn" data-act="add">追加</button></div>':''}
        <p role="status"${note?'':' hidden'}>${note}</p>
      </section></div>`;
  }
  const say=t=>{note=t;draw();note='';};
  function add(){
    const i=el.querySelector('#tvb-add'),name=i.value.trim();if(!name){i.focus();return;}
    editRank(d=>{const id='u'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);d.users.push({id,name,show:true});if(!d.now)d.now=id;});
    draw();el.querySelector('#tvb-add')?.focus({preventScroll:true});
  }
  /* 写真は長い辺を640pxに縮めて保存する */
  async function setPhoto(id,file){
    let img;try{img=await createImageBitmap(file);}catch(e){return say('この写真は読み込めませんでした');}
    const s=Math.min(1,640/Math.max(img.width,img.height)),c=document.createElement('canvas'),x=c.getContext('2d');
    c.width=Math.max(1,Math.round(img.width*s));c.height=Math.max(1,Math.round(img.height*s));x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);
    if(!write(PHOTO,{...photos(),[id]:c.toDataURL('image/jpeg',.84)}))return say('保存できる量を超えたため、写真を保存できませんでした');
    draw();
  }
  function change(t){
    const k=t.name.slice(4),id=t.closest('[data-u]')?.dataset.u;
    if(k==='photo'){if(t.files[0])setPhoto(id,t.files[0]);return;}
    if(k==='name'){ // 欄は残したまま値だけ直す（Tab で次の欄へ移れるように）
      editRank(d=>{const u=d.users.find(u=>u.id===id);u.name=t.value.trim()||u.name;t.value=u.name;});return;
    }
    if(k==='picks'){
      const l=[...el.querySelectorAll('[name=tvb-picks]:checked')].map(e=>e.value);
      if(l.length)edit(b=>{b.picks=l;});else t.checked=true; // 1つは残す
      return;
    }
    edit(b=>{if(k==='person')b.person[id]=t.value;else if(k==='order')b.order[t.dataset.i]=t.value;else b[k]=t.value;});
    if(['turn','by','pool'].includes(k)){draw();el.querySelector(`[name="${t.name}"][value="${t.value}"]`).focus({preventScroll:true});}
  }
  function mount(box){
    el=box;el.classList.add('tvs','tvb');draw();
    el.addEventListener('change',e=>{if(e.target.name?.startsWith('tvb-'))change(e.target);});
    el.addEventListener('keydown',e=>{if(e.target.id==='tvb-add'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();add();}});
    el.addEventListener('click',e=>{
      const t=e.target.closest('button[data-act]');if(!t)return;
      const act=t.dataset.act,id=t.closest('[data-u]')?.dataset.u;
      if(act==='add')add();
      else if(act==='start')start();
      else if(act==='resume'){const r=load().run;go(r.at);}
      else if(act==='nophoto'){const p=photos();delete p[id];write(PHOTO,p);draw();}
      else if(act==='up'){
        editRank(d=>{const i=d.users.findIndex(u=>u.id===id);if(i>0)d.users.splice(i-1,0,...d.users.splice(i,1));});
        draw();const n=el.querySelector(`[data-u="${id}"]`);(n.querySelector('[data-act=up]:enabled')||n.querySelector('input[type=text]')).focus({preventScroll:true});
      }else if(act==='del'){ // 演出のランキングと同じく、もう一度押したときだけ消す
        if(!t.dataset.sure){t.dataset.sure=1;t.textContent='記録ごと削除';setTimeout(()=>{if(t.isConnected){delete t.dataset.sure;t.textContent='削除';}},3000);return;}
        editRank(d=>{d.users=d.users.filter(u=>u.id!==id);d.log=d.log.filter(l=>l.u!==id);if(d.now===id)d.now=d.users[0]?.id||null;});draw();
      }
    });
    // 名簿から消えた人の写真とデザインを片付ける
    const has=new Set(ranking().users.map(u=>u.id)),keep=o=>Object.fromEntries(Object.entries(o).filter(([id])=>has.has(id)));
    if(read(PHOTO))write(PHOTO,keep(photos()));if(read(KEY))edit(b=>{b.person=keep(b.person);});
    draw();
  }
  return {on,skin,keyOf,mount,draw,people,first:()=>load().first,line,go,HOME};
})();
