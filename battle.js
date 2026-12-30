/* バトル（番組用）。4つのルーレットで別々に設定する（保存先の名前は game.js）。
   磁砲・磁浮：登録した人が1人ずつ、決めたデザインのルーレットに出てくる。
   磁遊・磁台：参加者の全員が一緒に回す。何回戦するかを、最初にカジノの盤（battle-order.html）で決める。
     磁遊は、結果の札を押した順に順位が付く。磁台は、順番も盤で決められ、その順にタイマーを回す
   ホームの「設定 → バトル」で編集する。人の名簿は、ランキングと同じ tvmagnet-ranking の users を使う。
   localStorage の tvmagnet-battle に
   {turn, first, rounds, view, by, pool, picks, person, order, intro, rank, run} の形で入る。写真は tvmagnet-photo に {人のid:画像}。
   デザインは「original:sand:2」のように、4つのデザインと、その背景と、二次元（2）か三次元（3）かの組で表す。
   以前に保存した、次元の付いていないもの（original:sand）も読める。
     turn  : wheel=手番をルーレットで決める（battle-order.html）/ fixed=名簿の順
     first : ルーレットの出目での決め方 small=小さい方が若い / big=大きい方が若い / toss=最後にコイントスで決める
     rounds: 1人が何回勝負するか（1〜9）
     view  : all=二次元と三次元の両方を使う / 2=二次元のみ / 3=三次元のみ（磁砲の三次元はポップだけ）
     by    : デザインの決め方 person=人ごと / order=順番ごと / random=ランダム / rest=すでに出たものを省いてランダム
     person: {人のid:デザイン}　order: [1番手のデザイン,...]
     pool  : ランダムの範囲 all=全部 / pick=picks に選んだものだけ
     intro : 登場演出（battle-fx.js の LIST）
     rank  : ランキング each=一人終わるごと / last=最後に全員（下の順位から発表） / none=なし
   磁遊・磁台だけの項目
     turn  : 磁台の順番 both=回戦数と同時に決める / sep=回戦数のあとに決める / none=決めない（押した磁石からタイマーが始まる）
     nums  : 回戦数の盤に入れる数　sec: 磁台で、時間のお題が出なかった人の持ち時間（秒）
     by・order は、人ではなく回戦ごと。run は ids=参加者（磁台で順番を決めたときは、その順）、order=順番を決めたか、
     rounds=何回戦か、at=今の回戦、designs=それぞれの回戦の背景、n=終えた回戦
     run   : 進行中のバトル。ids=出る順、at=今の人、designs=それぞれが使ったデザイン、n=それぞれが終えた勝負の数
   ルーレットは ?battle=番号 を付けて開くと、その番号の人の回になる */
window.TVBattle=(function(){
  const G=window.TVGame,ID=G?.id||'jihou',MULTI=!!G?.multi,named=n=>G?G.key(n):n;
  const KEY=named('tvmagnet-battle'),PHOTO=named('tvmagnet-photo'),RANK=named('tvmagnet-ranking'),AIR='tvmagnet-air',USERS=16;
  const DESIGNS=[
    ['original','レガシー',[['sand','砂鉄'],['studio','スタジオ'],['aurora','オーロラ'],['plain','元の背景']]],
    ['hig','シンプル',[['none','なし'],['aurora','極光'],['dust','砂鉄'],['poles','二極']]],
    ['m3','ポップ',[['none','なし'],['cookie','クッキーの波紋'],['poles','二極の色面'],['shapes','シェイプの磁場']]],
    ['steel','写実',[['iron','鉄板'],['rust','赤錆'],['paint','緑の塗装'],['furnace','溶鉱炉']]]];
  const IDS=DESIGNS.map(d=>d[0]),kind=s=>s.split(':')[0],bare=s=>s.split(':',2).join(':');
  /* デザイン d にある次元。磁砲の三次元はポップだけ */
  const DIM={2:'二次元',3:'三次元'},dims=d=>ID==='jihou'&&d!=='m3'?['2']:['2','3'];
  const SKINS=DESIGNS.flatMap(([d,,l])=>dims(d).flatMap(n=>l.map(([v])=>`${d}:${v}:${n}`)));
  /* view（all・2・3）で使えるもの */
  const usable=view=>view==='all'?SKINS:SKINS.filter(s=>s.endsWith(':'+view));
  /* ランダムの範囲に選んだもの。その次元のものを1つも選んでいなければ、全部 */
  const chosen=b=>{const l=usable(b.view).filter(s=>b.picks.includes(s));return l.length?l:usable(b.view);};
  const page=s=>{const [d,,n]=s.split(':');
    return ID==='jihou'?{original:'roulette.html?',hig:'roulette-design.html?design=hig&',m3:`roulette-design.html?design=m3&dim=${n}&`,steel:'roulette-steel.html?'}[d]
      :ID==='stage'?`stage${n==='2'?'-2d':''}.html?design=${d}&`:`${ID}.html?design=${d}&dim=${n}&`;};
  const TOP='home.html?r='+ID,HOME=TOP+'#settings-battle',WHEEL='battle-order.html'+(ID==='jihou'?'?':`?r=${ID}&`);
  const TURN={play:['none'],stage:['both','sep','none']}[ID]||['wheel','fixed'],BY=MULTI?['order','random','rest']:['person','order','random','rest'];
  const read=k=>{try{return JSON.parse(localStorage.getItem(k));}catch(e){return null;}};
  const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){return false;}};
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  const load=()=>{
    const p=read(KEY)||{},one=(v,l)=>l.includes(v)?v:l[0],picks=SKINS.filter(s=>!p.picks||p.picks.includes(s)||p.picks.includes(bare(s))),nums=[1,2,3,4,5,6,7,8,9].filter(n=>(p.nums||[1,2,3,4,5]).includes(n));
    return {turn:one(p.turn,TURN),first:one(p.first,['small','big','toss']),rounds:Math.min(9,Math.max(1,Math.round(+p.rounds)||1)),view:one(p.view,['all','2','3']),by:one(p.by,BY),nums:nums.length?nums:[1,2,3,4,5],sec:Math.min(3600,Math.max(1,Math.round(+p.sec)||30)),
      person:p.person||{},order:p.order||[],pool:one(p.pool,['all','pick']),picks:picks.length?picks:SKINS,
      intro:one(p.intro,['design','poker','legacy','thunder','flip']),rank:one(p.rank,['each','last','none']),run:p.run?.ids?.length?{designs:[],n:{},...p.run}:null};
  };
  const edit=f=>{const b=load();f(b);write(KEY,b);return b;};
  const ranking=()=>MULTI?window.TVShow.rank.data():Object.assign({users:[],now:null,by:null,log:[]},read(RANK));
  const editRank=f=>{if(MULTI)return window.TVShow.rank.edit(f);const d=ranking();f(d);write(RANK,d);};
  const photos=()=>read(PHOTO)||{};
  const people=()=>{const p=photos();return ranking().users.map(u=>({id:u.id,name:u.name,photo:p[u.id]||''}));};
  const raw=k=>{try{return localStorage.getItem(k);}catch(e){return null;}};
  /* ホームか「設定」で選んでいる次元。初期値はそれぞれの画面と同じ */
  const dimNow=d=>{const v=raw(named('tvmagnet-dim')),n=v==='2'||v==='3'?v:ID==='stage'?'3':'2';return dims(d).includes(n)?n:'2';};
  /* デザイン d の次元 n で、いま使っている背景 */
  function skinOf(d,n=dimNow(d)){
    if(ID!=='jihou'){ // 磁浮（-2）と、磁遊・磁台（2d）の二次元は、背景を別に覚えている。初期値は kit/look.js と同じ
      const flat=ID==='float'&&n==='2',p2=ID!=='float'&&n==='2',s=d+':'+read(named('tvmagnet-look'))?.[p2?d==='original'?'2d':'2d-'+d:d+(flat?'-2':'')]?.v+':'+n;
      return SKINS.includes(s)?s:d+':'+{original:flat?'sand':p2&&ID==='play'?'aurora':'plain',hig:flat?'aurora':'none',m3:flat?'cookie':'shapes',steel:'iron'}[d]+':'+n;
    }
    const v={original:raw('tvmagnet_bg'),hig:raw('tvmagnet-bg')||'aurora',m3:raw('tvmagnet-bg-m3')||'cookie',steel:read('tvmagnet-steel')?.wall}[d],s=d+':'+v+':'+n;
    return SKINS.includes(s)?s:SKINS.find(x=>kind(x)===d&&x.endsWith(':'+n));
  }
  /* 選んでいない人・順番は、ホームで選んでいるデザイン */
  const base=()=>{const d=raw(named('tvmagnet-design'));return skinOf(IDS.includes(d)?d:ID==='jihou'?'hig':'original');};
  /* 保存してあるものを、いま使えるものに直す。次元が付いていなければホームで選んでいるほう、「二次元のみ」などのときはそれに合わせる */
  const fix=(s,view=load().view)=>{
    let [d,v,n]=String(s||'').split(':');if(!IDS.includes(d))[d,v,n]=base().split(':');
    n=view!=='all'?view:dims(d).includes(n)?n:dimNow(d);if(!dims(d).includes(n)){d=IDS.find(x=>dims(x).includes(n));v='';} // 磁砲の「三次元のみ」は、どれもポップになる
    return SKINS.includes(`${d}:${v}:${n}`)?`${d}:${v}:${n}`:skinOf(d,n);
  };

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
    const pool=b.pool==='pick'?chosen(b):usable(b.view),past=r.designs.slice(0,i).filter(Boolean).map(s=>fix(s)),last=past.at(-1);
    let l=b.by==='rest'?rest(pool,past):pool;
    if(b.by==='rest')for(const f of [s=>s!==last,s=>kind(s)!==kind(last||'')])if(l.some(f))l=l.filter(f); // 一巡した直後も、同じものは続けない
    const any=a=>a[Math.floor(Math.random()*a.length)],s=any([...new Set(l.map(bare))]);return any(l.filter(x=>bare(x)===s)); // デザインと背景を決めてから、次元を決める（両方あるものが出やすくならないように）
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
  /* 磁遊・磁台：何回戦か（n）と参加者を決めて始める。order は、ids が順番を決めた並びかどうか */
  const setup=(n,ids,order)=>{edit(b=>{b.run={ids:ids||ranking().users.map(u=>u.id),order:!!order,rounds:n,at:0,designs:[],n:{}};});editRank(d=>{d.log=[];});};
  /* i 番目から先の、次の回（人か回戦）。なければ -1 */
  const after=(r,i)=>MULTI?i<r.rounds?i:-1:seek(r,i);
  /* 新しいバトルを始める。ポイントはバトルごとに0から */
  const line=ids=>{edit(b=>{b.run={ids,at:0,designs:[],n:{}};});editRank(d=>{d.log=[];});};
  function go(i){
    const b=load(),k=b.run?after(b.run,i):-1;
    if(k<0){edit(x=>{x.run=null;});location.href=TOP;return;}
    const d=design(b,k);b.run.at=k;b.run.designs[k]=d;write(KEY,b);
    location.href=page(d)+'battle='+k;
  }
  function start(){
    const ids=ranking().users.map(u=>u.id);if(!ids.length)return;
    const {turn,nums}=load();
    if(MULTI){
      if(nums.length>1)location.href=WHEEL+'part='+(turn==='both'?'both':'rounds');
      else decided(nums[0]);
      return;
    }
    if(turn==='wheel'&&ids.length>1){location.href=WHEEL;return;}
    line(ids);go(0);
  }

  /* 何回戦かが決まったあと。磁台で順番も決めるなら、その盤へ */
  function decided(n){if(load().turn==='none'){setup(n);go(0);}else location.href=WHEEL+'n='+n;}

  // ══ ルーレットの画面 ══
  const root=document.documentElement,q=new URLSearchParams(location.search).get('battle');
  let skin=null,leave=null,boardEl=null,skip=null,early=false; // skin=この回の背景、leave=「次の人」を押したときの動き、early=読み込み中に N が押された
  const file=location.pathname.split('/').pop(),KIT=/^(float|play|stage)/.test(file),here=q!==null&&(KIT||/^roulette/.test(file));
  let group=null; // 磁遊・磁台の、この回戦に出る人 {ids,names,order,sec,no}
  /* 画面の準備ができたら f を呼ぶ。磁浮・磁遊・磁台は、部品（kit.js）が揃うまで待つ */
  const loaded=()=>KIT?!!window.TVKit:document.readyState!=='loading',ready=f=>loaded()?f():addEventListener(KIT?'kitready':'DOMContentLoaded',f,{once:true});
  let check=()=>{};
  const on=here&&enter();
  if(here&&!on)location.replace(TOP); // 終わったバトルに「戻る」で入ったとき
  function enter(){
    const b=load(),i=Number(q),all=people();let me;
    if(MULTI){
      if(!b.run||!(i>=0&&i<b.run.rounds))return false;
      const l=b.run.ids.map(id=>all.find(p=>p.id===id)).filter(Boolean);if(!l.length)return false;
      group={ids:l.map(p=>p.id),names:l.map(p=>p.name),order:b.run.order,sec:b.sec,no:i+1};
      me={name:`${i+1}回戦`,sub:b.run.rounds>1&&i===b.run.rounds-1?'最終戦':`全${b.run.rounds}回戦`,all:l};
    }else me=b.run&&all.find(p=>p.id===b.run.ids[i]);
    if(!me)return false;
    const s=fix(b.run.designs[i]||design(b,i));skin=s.split(':')[1];if(window.TVBack)TVBack.now=skin;
    b.run.at=i;b.run.designs[i]=s;write(KEY,b);if(!MULTI)editRank(d=>{d.now=me.id;}); // 話す人は自動でこの人になる
    root.dataset.battle='';
    addEventListener('keydown',boardKey,true);
    card(me,i,s,b.intro);
    addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
    ready(()=>{nextButton(i);limit(i,MULTI?1:b.rounds);if(early)document.querySelector('#battle-next').click();});
    addEventListener(KIT?'kitready':'load',()=>{ // ボタンを隠していたら、次の人の画面でも隠す
      let air;try{air=sessionStorage.getItem(AIR);sessionStorage.removeItem(AIR);}catch(e){}
      if(air)document.querySelector('#btn-hide,#hide')?.click();
    });
    return true;
  }
  /* 登場の画面。押すとルーレットに進む */
  function card(me,i,s,intro){
    const c=document.createElement('div');c.id='battle-card';c.dataset.d=kind(s);
    const no=me.sub||`${i+1}番手`;c.setAttribute('role','dialog');c.setAttribute('aria-label',`${no} ${me.name}`);c.tabIndex=-1;
    c.innerHTML=me.all?`<div class="me"><div><p>${no}</p><h1>${me.name}</h1><ul>${me.all.map((p,k)=>`<li>${p.photo?`<img src="${esc(p.photo)}" alt="">`:''}<span>${group.order?`<b>${k+1}</b>`:''}${esc(p.name)}</span></li>`).join('')}</ul></div></div>`:`<div class="me">${me.photo?`<img src="${esc(me.photo)}" alt="">`:''}<div><p>${no}</p><h1>${esc(me.name)}</h1></div></div>`;
    root.append(c);TVBattleFx.run(c,intro,s,i);
    const lock=v=>{if(document.body)document.body.inert=v;};
    const size=()=>{const h=c.querySelector('h1');h.style.fontSize='';const max=innerWidth*(me.photo&&innerWidth>innerHeight?.46:.8);if(h.scrollWidth>max)h.style.fontSize=parseFloat(getComputedStyle(h).fontSize)*max/h.scrollWidth+'px';};
    size();addEventListener('resize',size);document.fonts?.ready.then(size);c.addEventListener('ready',size);
    addEventListener('DOMContentLoaded',()=>{if(c.isConnected){lock(true);c.focus({preventScroll:true});size();}});
    const close=()=>{
      if(!loaded()){ready(close);return;} // ルーレットの準備ができるまでは閉じない（閉じても SPIN が効かない）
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
    const at=document.querySelector('#talker'),box=document.querySelector('#sc-who,#who'),r=load().run,k=after(r,i+1),b=document.createElement('button');
    b.type='button';b.id='battle-next';b.textContent=k<0?'終了':MULTI?'次の回戦':'次の人';
    if(k>=0&&!MULTI)b.title=ranking().users.find(u=>u.id===r.ids[k]).name;
    if(KIT){b.className='b c low';document.querySelector('#pick').after(b);}
    else if(at){b.className='btn';at.after(b);}
    else box.querySelector('select').before(b); // シンプルとポップは、最後の子を「話す人」の一覧として書き直す
    leave=()=>{
      const c=document.body.classList;try{if(root.hasAttribute('data-hidden')||root.classList.contains('onair')||root.classList.contains('offair')||c.contains('chrome-off')||c.contains('bare'))sessionStorage.setItem(AIR,'1');}catch(e){}
      go(i+1);
    };
    b.onclick=()=>{if(!boardEl)record();if(!standings(i,k<0))leave();}; // 回転中でもタイマー中でも、いつでも移れる
    document.querySelectorAll(`a[href="${TOP}"]`).forEach(a=>{a.href=HOME;});
  }

  /* 出ている結果を記録する。「結果発表」を押さずに進んでも、ポイントが抜けない（TVRecord は各デザインにある） */
  const record=()=>{window.TVRecord?.();};
  /* 1人の勝負の数。結果が出ている回も1回に数え、終わったら SPIN を押せなくする */
  function limit(i,max){
    let shown=false,n=load().run.n[i]||0;
    check=()=>{
      if(showingResult)shown=true;
      else if(shown&&!timerActive){shown=false;n++;edit(b=>{b.run.n[i]=n;});}
      root.toggleAttribute('data-over',n+(shown?1:0)>=max);
    };
    check();setInterval(check,200);
    addEventListener('click',e=>{
      const t=e.target.closest?.('#btn-spin,#btn-m,#btn-p');if(!t||t.disabled)return;
      check();if(showingResult&&!timerActive&&!(KIT&&root.hasAttribute('data-over')))record();
      if(t.id==='btn-spin'&&root.hasAttribute('data-over')){e.preventDefault();e.stopImmediatePropagation();}
    },true);
  }

  // ══ ランキング ══
  /* {id,name,v,no} を順位の順に。同じ成績は同じ順位 */
  function ranked(ids,ok,skip){ // skip: 数えない SPIN（直前の回戦の前の順位を出すとき）
    const d=ranking(),l=ids.map(id=>d.users.find(u=>u.id===id)).filter(u=>u&&u.show!==false)
      .map(u=>({id:u.id,name:u.name,v:d.log.filter(e=>e.u===u.id&&e.id!==skip).reduce((a,e)=>a+(ok?+(e.ok===true):e.pts),0)})).sort((a,b)=>b.v-a.v);
    return l.map(u=>({...u,no:1+l.filter(o=>o.v>u.v).length}));
  }
  /* 設定に合わせてランキングを出す。出すものがなければ false。閉じると次の人へ進む */
  function standings(i,end){
    if(boardEl){skip?skip():leave();return true;}
    const {rank,run}=load(),clear=window.TVShow?.now.clear||{mode:'none'},place=ID==='play'; // 磁遊は、押した順の点で決まる
    if(rank==='none'||(clear.mode==='none'&&!place)||(rank==='last'&&!end))return false;
    if(!ranking().log.length)return false; // 判定できるお題がまだ出ていない
    const ok=!place&&clear.mode==='goal'&&ranking().by!=='pt',me=MULTI?null:run.ids[i],now=ranked(MULTI?run.ids:run.ids.slice(0,i+1),ok);
    if(!now.length||(rank==='each'&&!MULTI&&!end&&!now.some(u=>u.id===me)))return false;
    const all=ranked(run.ids,ok).length,two=all>8,rows=two?Math.ceil(all/2):all,h=Math.min(190,Math.floor(800/rows)),d=kind(run.designs[i]);
    const c=boardEl=document.createElement('div');c.id='battle-rank';c.dataset.d=d;c.tabIndex=-1;c.setAttribute('role','dialog');c.setAttribute('aria-label','ランキング');c.classList.toggle('two',two);
    c.innerHTML=`<div class="st" style="--h:${h}px"><h1>${!MULTI?'ランキング':end?'最終ランキング':`${i+1}回戦までのランキング`}</h1><div class="cam"><ol>${now.map(u=>`<li data-u="${esc(u.id)}"><i></i><span>${esc(u.name)}</span><b>${u.v}<small>${ok?'回':d==='hig'||d==='steel'?'点':'pt'}</small></b></li>`).join('')}</ol></div><u></u></div>`;
    if(busy){const se=window.playSE;c.back=()=>{window.playSE=se;};window.playSE=()=>{};window.stopSE?.('rotation',200);} // 回っている途中なら、後ろの音を止める
    document.querySelector('#battle-card')?.remove();root.append(c);root.dataset.board='';document.body.inert=true;
    const st=c.firstChild,fit=()=>{const s=Math.min(innerWidth/1920,innerHeight/1080);st.style.transform=`translate(-50%,-50%) scale(${s})`;};fit();addEventListener('resize',fit);c.unfit=()=>removeEventListener('resize',fit);
    const li=id=>c.querySelector(`[data-u="${CSS.escape(id)}"]`),top=165+(800-rows*h)/2;
    const lay=l=>l.forEach((u,k)=>{const e=li(u.id);e.style.setProperty('--x',(two&&k>=rows?910:0)+'px');e.style.setProperty('--y',top+(k%rows)*h+'px');e.querySelector('i').textContent=u.no;e.classList.toggle('top',u.no===1&&u.v>0);});
    now.forEach(u=>{const e=li(u.id),s=e.querySelector('span'),k=s.scrollWidth/s.clientWidth;if(k>1)s.style.fontSize=parseFloat(getComputedStyle(s).fontSize)/k+'px';});
    c.focus({preventScroll:true});c.onclick=()=>skip?skip():leave();
    const F=TVBattleFx,still=F.calm(),jobs=[],at=(ms,f)=>jobs.push(setTimeout(f,still?0:ms));c.stop=()=>{jobs.forEach(clearTimeout);c.unfit();};
    if(rank==='each'&&MULTI){ // 前の回戦までの順位を見せてから、今回の分を足して並べ替える
      const id=ranking().log.at(-1).id,old=ranked(run.ids,ok,id);
      const val=l=>l.forEach(u=>{li(u.id).querySelector('b').firstChild.data=u.v;});
      now.forEach(u=>li(u.id).classList.add('on'));if(!i){lay(now);F.play('snap',.9);}
      else{lay(old);val(old);at(1000,()=>{c.classList.add('move');lay(now);val(now);F.play('reveal',.8);at(520,()=>F.play('snap',.9));});}
    }else if(rank==='each'){ // これまでの順位を見せてから、今の人を入れる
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
    if(k==='Escape'){boardEl.stop();boardEl.back?.();skip=null;boardEl.remove();boardEl=null;delete root.dataset.board;document.body.inert=false;}
    else if([' ','Enter','n'].includes(k))skip?skip():leave();
  }

  // ══ ホームの「バトル」ページ ══
  let el=null,note='';
  const seg=(name,label,list,v)=>`<div class="tvs-seg" role="radiogroup" aria-label="${label}">${list.map(([k,t])=>`<label><input type="radio" name="tvb-${name}" value="${k}"${k===v?' checked':''}><span>${t}</span></label>`).join('')}</div>`;
  const tip=id=>window.TVHelp?.btn(id)||''; // 「？」の解説（help.js）
  /* デザインと背景を選ぶ欄。両方を使うときは、隣で二次元か三次元かも選ぶ */
  const pick=(name,label,v,view,more='')=>`<select name="tvb-${name}" aria-label="${esc(label)}"${more}>${DESIGNS.filter(([d])=>view==='all'||dims(d).includes(view)).map(([d,t,l])=>`<optgroup label="${t}">${l.map(([k,n])=>`<option value="${d}:${k}"${d+':'+k===bare(v)?' selected':''}>${t+'・'+n}</option>`).join('')}</optgroup>`).join('')}</select>${
    view!=='all'?'':`<select name="tvb-${name}dim" class="tvb-dim" aria-label="${esc(label)}の見た目"${more}${dims(kind(v)).length<2?' disabled':''}>${dims(kind(v)).map(n=>`<option value="${n}"${v.endsWith(':'+n)?' selected':''}>${DIM[n]}</option>`).join('')}</select>`}`;
  function draw(){
    if(!el)return;
    const b=load(),list=people(),r=b.run,k=r?after(r,r.at):-1,cam=window.TVDesign?.icon('person')||'';
    el.innerHTML=`
      <div class="tvb-go">${k>=0?`<button type="button" class="tvs-btn main" data-act="resume">続きから　${MULTI?`${k+1}回戦（全${r.rounds}回戦）`:`${k+1}番手 ${esc(list.find(p=>p.id===r.ids[k]).name)}`}</button><button type="button" class="tvs-btn" data-act="start">最初から</button>`
        :`<button type="button" class="tvs-btn main" data-act="start"${list.length?'':' disabled'}>開始</button>`}</div>
      <div>
      ${MULTI?`<section><h3>何回戦${tip('rounds')}</h3><div class="tvs-row tvb-nums"><div>盤に入れる数</div><div class="tvb-picks" role="group" aria-label="盤に入れる回戦の数">${[1,2,3,4,5,6,7,8,9].map(n=>`<label><input type="checkbox" name="tvb-nums" value="${n}"${b.nums.includes(n)?' checked':''}><span>${n}</span></label>`).join('')}</div></div></section>`:''}
      ${ID==='stage'?`<section><h3>順番${tip('turn')}</h3><div class="tvs-row">${seg('turn','順番を決めるルーレット',[['both','同時に回す'],['sep','別々に回す'],['none','行わない']],b.turn)}</div>
        ${b.turn!=='none'?`<div class="tvs-row">${seg('first','数字での決め方',FIRST,b.first)}</div>`:''}</section>
      <section><h3>タイマー${tip('bsec')}</h3><div class="tvs-row"><div>時間のお題がない人</div><span class="tvs-num"><input type="number" inputmode="numeric" name="tvb-sec" min="1" max="3600" value="${b.sec}" aria-label="時間のお題がない人の持ち時間">秒</span></div></section>`:''}
      ${MULTI?'':`<section><h3>手番${tip('turn')}</h3><div class="tvs-row">${seg('turn','手番の決め方',[['wheel','ルーレットで決める'],['fixed','固定']],b.turn)}</div>
        ${b.turn==='wheel'?`<div class="tvs-row">${seg('first','数字での決め方',FIRST,b.first)}</div>`:''}</section>
      <section><h3>何回勝負${tip('rounds')}</h3><div class="tvs-row"><div>1人あたり</div><select name="tvb-rounds" aria-label="1人あたりの勝負の回数">${[1,2,3,4,5,6,7,8,9].map(n=>`<option value="${n}"${n===b.rounds?' selected':''}>${n}回</option>`).join('')}</select></div></section>`}
      <section><h3>${LOOK}${tip('by')}</h3><div class="tvs-row">${seg('view','使う見た目',[['all','両方'],['2','二次元のみ'],['3','三次元のみ']],b.view)}</div>
        ${ID==='jihou'&&b.view!=='2'?'<p>磁砲で三次元があるのは、ポップだけです。</p>':''}<div class="tvs-row">${seg('by',LOOK+'の決め方',[['person','人ごと'],['order',MULTI?'回戦ごと':'順番ごと'],['random','ランダム'],['rest','出たものを省いてランダム']].filter(([v])=>BY.includes(v)),b.by)}</div>
        ${b.by==='order'?(MULTI?Array.from({length:Math.max(...b.nums)}):list).map((p,i)=>`<div class="tvs-row"><div><b>${i+1}${MULTI?'回戦':'番手'}</b></div>${pick('order',`${i+1}${MULTI?'回戦':'番手'}の${LOOK}`,fix(b.order[i],b.view),b.view,` data-i="${i}"`)}</div>`).join(''):''}
        ${['random','rest'].includes(b.by)?`<div class="tvs-row">${seg('pool',`ランダムに出す${LOOK}`,[['all','全部出す'],['pick','選択する']],b.pool)}</div>${b.pool==='pick'?DESIGNS.flatMap(([d,t,l])=>dims(d).filter(n=>b.view==='all'||n===b.view).map(n=>`<div class="tvs-row"><div><b>${t}</b>${b.view==='all'?`<small>${DIM[n]}</small>`:''}</div><div class="tvb-picks" role="group" aria-label="${t} ${DIM[n]}">${l.map(([k,x])=>`<label><input type="checkbox" name="tvb-picks" value="${d}:${k}:${n}"${chosen(b).includes(`${d}:${k}:${n}`)?' checked':''}><span>${x}</span></label>`).join('')}</div></div>`)).join(''):''}`:''}</section>
      <section><h3>登場演出${tip('intro')}</h3><div class="tvs-row">${seg('intro','登場演出',TVBattleFx.LIST,b.intro)}</div></section>
      <section><h3>ランキング${tip('brank')}</h3><div class="tvs-row">${seg('rank','ランキングの表示',[['each',MULTI?'1回戦ごと':'一人終わるごと'],['last','最後に全員'],['none','なし']],b.rank)}</div></section>
      </div><div>
      <section><h3>人${tip('people')}</h3>
        ${list.map((p,i)=>`<div class="tvs-row tvb-p" data-u="${esc(p.id)}"><span class="tvb-photo"><label>${p.photo?`<img src="${esc(p.photo)}" alt="">`:cam+'<span>写真</span>'}<input type="file" name="tvb-photo" accept="image/*" aria-label="${esc(p.name)}の写真"></label>${p.photo?`<button type="button" data-act="nophoto" aria-label="${esc(p.name)}の写真を消す">×</button>`:''}</span>
          ${MULTI?`<b>${esc(p.name)}</b></div>`:`<input type="text" name="tvb-name" maxlength="12" value="${esc(p.name)}" aria-label="名前">
          ${b.by==='person'?pick('person',p.name+'のデザイン',fix(b.person[p.id],b.view),b.view):''}
          ${b.turn==='fixed'?`<button type="button" class="tvs-btn" data-act="up" aria-label="${esc(p.name)}を1つ前へ"${i?'':' disabled'}>↑</button>`:''}
          <button type="button" class="tvs-btn" data-act="del">削除</button></div>`}`).join('')}
        ${MULTI?'<div class="tvs-row"><button type="button" class="tvs-btn" data-act="members">名前と人数を変える</button></div>':list.length<USERS?'<div class="tvs-row"><input type="text" id="tvb-add" maxlength="12" placeholder="名前を入力" aria-label="追加する人の名前"><button type="button" class="tvs-btn" data-act="add">追加</button></div>':''}
        <p role="status"${note?'':' hidden'}>${note}</p>
      </section></div>`;
  }
  const FIRST=[['small','数が小さい方が若い'],['big','数が大きい方が若い'],['toss','最後に決める']],LOOK='デザイン';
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
    if(k==='picks'||k==='nums'){
      const l=[...el.querySelectorAll(`[name=${t.name}]:checked`)].map(e=>k==='nums'?+e.value:e.value);
      if(l.length)edit(b=>{b[k]=k==='picks'?[...b.picks.filter(s=>!usable(b.view).includes(s)),...l]:l;});else t.checked=true; // 1つは残す
      if(k==='nums'&&load().by==='order'){draw();el.querySelector(`[name=tvb-nums][value="${t.value}"]`).focus({preventScroll:true});}
      return;
    }
    if(k==='sec'){edit(b=>{b.sec=+t.value;});t.value=load().sec;return;}
    const at=/^(person|order)(dim)?$/.exec(k);
    if(at){ // デザインと次元を合わせて覚える。「二次元のみ」などのときに変えても、次元は選んであったほうを残す
      const [,name,isDim]=at,i=name==='person'?id:t.dataset.i;
      edit(b=>{const old=fix(b[name][i],'all'),n=isDim?t.value:old.split(':')[2],s=isDim?bare(old):t.value;b[name][i]=fix(s+':'+n,'all');});
      draw();el.querySelector((name==='person'?`[data-u="${CSS.escape(id)}"] [name="${t.name}"]`:`[name="${t.name}"][data-i="${i}"]`)).focus({preventScroll:true});return;
    }
    edit(b=>{b[k]=t.value;});
    if(['turn','by','pool','view'].includes(k)){draw();el.querySelector(`[name="${t.name}"][value="${t.value}"]`).focus({preventScroll:true});}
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
      else if(act==='members')document.getElementById('nav-people').click();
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
  /* 参加者の名前（磁遊・磁台では id も同じ）を変えたときに、写真と進行中のバトルも引き継ぐ */
  function rename(a,b){
    const p=photos();if(p[a]&&!p[b]){p[b]=p[a];delete p[a];write(PHOTO,p);}
    if(read(KEY)?.run)edit(x=>{if(x.run)x.run.ids=x.run.ids.map(id=>id===a?b:id);});
  }
  return {on,skin,group,keyOf,mount,draw,people,first:()=>load().first,conf:load,line,setup,decided,go,rename,check:()=>check(),HOME,WHEEL};
})();
