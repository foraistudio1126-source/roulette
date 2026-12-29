/* 磁浮・磁遊・磁台の共通部品：結果のお題を押して判定し、タイマー、結果発表、ランキングを出す。
   判定と点の決まりは磁砲と同じで、「演出」の設定（show.js）を読む。
   バトル（battle.js）では、磁遊は押した順に順位が付き（PLACE）、磁台は順番どおりか、押した磁石からタイマーが始まる（TURNS）。
   クリア型は押すと達成、制限型は押すと違反（押さなければ守れた扱い）。磁浮・磁遊では、時間も押すと達成 */
import * as T from 'three';
const G=window.TVGame,B=window.TVBattle,TEAM=B?.group,PLACE=!!TEAM&&G.id==='play',TURNS=!!TEAM&&G.id==='stage',FX=window.TVShow.now,RK=window.TVShow.rank,$=i=>document.getElementById(i);
const KIND={clear:{tag:'達成',word:'達成'},limit:{tag:'条件',word:'違反'}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
export function score({se,beep,say,people,calm,label}){
  const {ui,design}=document.documentElement.dataset,keep=ui!==undefined,old=keep&&design==='original'; // 磁砲と同じく、タイマーのボタンはいつも出しておき、時間のお題が出たら押せる
  $('stage').insertAdjacentHTML('beforeend',`<div id="hits"></div>
    <button type="button" id="btn-time" class="b c low" hidden></button><button type="button" id="btn-act" class="b c low" hidden></button>
    <div id="clock" hidden><b></b><strong></strong><i></i></div>
    <section id="board" role="dialog" aria-modal="true" aria-labelledby="board-t" tabindex="-1" hidden><div><h2 id="board-t"></h2><p id="board-r"></p><ol></ol><button type="button" id="board-x" class="bx">閉じる</button></div></section>`);
  let place=[],mags=[],cards=[],names=[],count=1,round=0,run=null,recorded=false,live=false,hold=0;
  const hits=$('hits'),clock=$('clock'),board=$('board'),act=$('btn-act'),time=$('btn-time'),pick=$('pick'),sel=$('genre');
  const kind=c=>FX.clear.mode==='none'?null:c.x.kind==='time'?(G.single?'clear':null):KIND[c.x.kind]?c.x.kind:null;
  const usesPt=()=>FX.clear.mode==='point'||(FX.clear.mode==='goal'&&FX.clear.by==='pt'&&!G.single);
  const pts=c=>(Object.hasOwn(FX.clear.own,c.x.text)?FX.clear.own[c.x.text]:null)??window.TVShow.goal(count).pts[c.x.type]??0;
  const judged=()=>cards.filter(kind);

  // ── 集計と記録 ──
  const uid=(d,i)=>TEAM?TEAM.ids[i]:d.users[i]?.id;
  /* 磁遊のバトルの点。1位は人数と同じ点で、1つ下がるごとに1点減る。押されなかった人（脱落）は0点 */
  const rankPt=i=>place.includes(i)?names.length-place.indexOf(i):0;
  function tally(who){
    const l=judged().filter(c=>c.who===who),good=l.filter(c=>kind(c)==='clear'?c.marked:!c.marked),sum=a=>a.reduce((n,c)=>n+pts(c),0);
    if(!l.length)return null;
    const t={pts:sum(good),ok:null},g=window.TVShow.goal(count);
    if(FX.clear.mode==='goal')t.ok=G.single?good.length===l.length:FX.clear.by==='pt'?t.pts>=Math.min(g.needPt,sum(l)):good.length>=Math.min(g.need,l.length); // 届かない目標は、全部できれば達成
    return t;
  }
  const word=t=>[t.ok==null?'':t.ok?'達成':'未達成',t.ok==null||usesPt()?`+${t.pts}点`:''].filter(Boolean).join('　');
  /* 記録は SPIN 1回につき、1人1件。発表したあとに印を直すと、記録も直る */
  function record(){
    RK.edit(d=>names.forEach((_,i)=>{
      const t=PLACE?{pts:rankPt(i),ok:null}:tally(i);if(!t)return;
      const u=G.multi?uid(d,i):d.now,old=d.log.find(l=>l.id===round&&(!G.multi||l.u===u)),e={id:round,u,pts:t.pts,ok:t.ok,at:Date.now()};
      if(old)Object.assign(old,e,{u:old.u});else d.log.push(e);
    }));
    recorded=true;
  }

  // ── 押せる範囲 ──
  function draw(){
    if(PLACE){hits.replaceChildren(...cards.map((c,i)=>{
      const b=c.b=document.createElement('button'),n=place.indexOf(i);b.type='button';b.className='k-place'+(n<0?recorded?' out':'':' on n'+(n+1));
      b.innerHTML=n<0?recorded?'<span>脱落</span>':'':`<span>${n+1}<small>位</small></span>`;b.setAttribute('aria-pressed',n>=0);b.setAttribute('aria-label',`${names[i]}　${c.x.text}　${n<0?'順位を付ける':`${n+1}位。押すと取り消す`}`);
      b.onclick=()=>rankIt(i);return b;}));return;}
    hits.replaceChildren(...cards.map(c=>{
      const k=kind(c),timer=c.x.kind==='time'&&!TURNS;c.b=null;if(!k&&!timer)return '';
      const b=c.b=document.createElement('button'),who=names.length>1?names[c.who]+'の':'';b.type='button';b.className=(k?'k-'+k:'k-time')+(c.marked?' on':'');
      b.innerHTML=k?`<span>${c.marked?KIND[k].word:KIND[k].tag+(usesPt()?` ${pts(c)}点`:'')}</span>`:'';
      if(k){b.setAttribute('aria-pressed',c.marked);b.setAttribute('aria-label',`${who}${c.x.text}を${KIND[k].word}にする`);}else b.setAttribute('aria-label',`${who}${c.x.text}のタイマーを始める`);
      b.onclick=()=>k?mark(c):start(c);return b;
    }).filter(Boolean),...mags.map(m=>{
      const b=m.b=document.createElement('button'),mine=m===next(),can=!TEAM.order||mine||m.ran,no=TEAM.order?`${m.who+1}番手`:'';b.type='button';b.disabled=!can;
      b.className='k-mag'+(m.ran?' done':mine||!TEAM.order?' now':'');b.innerHTML=`<span>${m.ran?'済':[no,can?fmt(m.x.sec)+(m.x.sec<60?'秒':''):''].filter(Boolean).join('　')}</span>`;
      b.setAttribute('aria-label',`${no} ${names[m.who]}のタイマーを始める（${m.x.sec}秒）${m.ran?'　終了済み':''}`);b.onclick=()=>start(m);return b;}));
  }
  /* 磁遊のバトル：押した順に順位を付ける。もう一度押すと取り消し、下の順位が繰り上がる */
  function rankIt(i){
    if(run||!live)return;
    const n=place.indexOf(i);if(n<0)place.push(i);else place.splice(n,1);
    if(n<0){se('snap',.8);if(place.length===1)se('last',.8);}else se('reveal',.4,.7);
    if(recorded)record();say(n<0?`${names[i]} ${place.length}位`:`${names[i]}の順位を取り消しました`);
    draw();cards[i].b.focus({preventScroll:true});
  }
  function mark(c){
    if(run)return;
    c.marked=!c.marked;if(recorded)record();
    if(c.marked){se('snap',.5);kind(c)==='clear'?se('last',.8):se('result_caution',.7);say(`${c.x.text} ${KIND[kind(c)].word}`);}
    const i=cards.indexOf(c);draw();cards[i].b?.focus({preventScroll:true});
  }
  const v=new T.Vector3();
  function rect(c,cam){
    if(c.box)return c.box; // 二次元版は、場所をそのまま渡してくる
    let a=9,b=9,p=-9,q=-9;
    /* at: 囲む点。なければ札の四すみ */
    for(const o of PLACE?[c,c.and]:[c]){o.el.updateWorldMatrix(true,false);
      for(const xyz of o.at||[[-1,-1],[-1,1],[1,-1],[1,1]].map(([x,y])=>[x*o.w/2,y*o.h/2,.09])){v.set(...xyz).applyMatrix4(o.el.matrixWorld).project(cam);a=Math.min(a,v.x);p=Math.max(p,v.x);b=Math.min(b,-v.y);q=Math.max(q,-v.y);}}
    return `left:${(a+1)*50}%;top:${(b+1)*50}%;width:${(p-a)*50}%;height:${(q-b)*50}%`;
  }

  // ── タイマー ──
  const timers=()=>TURNS?mags:cards.filter(c=>c.x.kind==='time'),fmt=s=>s<60?String(s):`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
  const next=()=>TURNS?TEAM.order?mags.find(m=>!m.ran):null:timers().find(c=>!c.ran)||timers()[0]; // 磁台のバトルは、順番どおり。順番がなければ、押した磁石だけ
  function start(c){
    if(run||!c||!board.hidden)return;
    clearTimeout(hold);c.ran=true;run={c,t0:performance.now(),left:-1,mark:0};clock.hidden=false;clock.className=FX.view==='part'&&!G.single?'part':'';clock.style.cssText='';
    clock.querySelector('b').textContent=names.length>1?names[c.who]:'残り';se('start',.6);sync();
  }
  function stop(end){
    if(!run)return;run=null;if(TURNS)draw();
    if(end){clock.querySelector('strong').textContent='終了';clock.classList.add('end');se('snap',1);se('result_buzzer',.6);say('タイマー終了');hold=setTimeout(()=>{clock.hidden=true;},1800);}
    else clock.hidden=true;
    sync();
  }
  function tick(cam){
    if(!run)return;
    const {sec,mile}=run.c.x,el=(performance.now()-run.t0)/1000,left=Math.max(0,Math.ceil(sec-el));
    if(clock.classList.contains('part'))clock.style.cssText=rect(run.c.card||run.c,cam);
    clock.style.setProperty('--u',Math.max(0,1-el/sec));
    if(el>=sec){stop(true);return;}
    if(left===run.left)return;
    const first=run.left<0;run.left=left;clock.querySelector('strong').textContent=fmt(left);
    const m=mile>0?Math.floor((el+.02)/mile):0;
    if(m>run.mark){run.mark=m;se('sparks',.7);clock.classList.remove('ping');void clock.offsetWidth;clock.classList.add('ping');say(`残り${left}秒`);}
    else if(!first&&left<=FX.count)beep(left<=3?1320:880,left<=3?160:80);
    clock.classList.toggle('last',left<=5);
  }

  // ── 結果発表とランキング ──
  function open(final){
    if(run)return;
    if(final)record();
    const d=RK.data(),ok=RK.byOk(d),unit=ok?'回':'点',one=final&&names.length===1?tally(0):null;
    const rows=d.users.filter(u=>u.show!==false).map((u,i)=>({u,n:RK.total(d,u.id),t:final&&G.multi?tally(i):null})).sort((a,b)=>b.n-a.n);
    if(TEAM){team(d);return;}
    $('board-t').textContent=final?'結果発表':'ランキング';
    const r=$('board-r');r.hidden=!one;r.textContent=one?word(one):'';r.className=one?.ok===false?'ng':'ok';
    board.querySelector('ol').innerHTML=rows.map(({u,n,t})=>`<li><b>${rows.findIndex(x=>x.n===n)+1}</b><span>${esc(u.name)}</span>${final&&G.multi?`<em class="${t?.ok===false?'ng':'ok'}">${t?word(t):'判定なし'}</em>`:''}<strong>${n}<small>${unit}</small></strong></li>`).join('');
    board.dataset.n=rows.length>6?'many':'';board.hidden=false;$('board-x').focus({preventScroll:true});
    if(final){se('last',.9);if(!one||one.ok!==false)se('sparks',.7);}
    say($('board-t').textContent+(one?` ${word(one)}`:''));sync();
  }
  /* 磁遊・磁台のバトルの結果発表。この回戦の分だけを出す（合計のランキングは、次の回戦へ進むときに battle.js が出す） */
  function team(){
    $('board-t').textContent=`${TEAM.no}回戦　結果発表`;$('board-r').hidden=true;
    const list=PLACE?[...place,...names.keys()].filter((x,k,l)=>l.indexOf(x)===k):[...names.keys()];
    board.querySelector('ol').innerHTML=list.map(i=>{
      const n=place.indexOf(i),t=PLACE?null:tally(i),out=PLACE&&n<0;
      return `<li${out?' class="out"':''}><b>${PLACE?out?'':`${n+1}<small>位</small>`:TEAM.order?`${i+1}<small>番手</small>`:''}</b><span>${esc(names[i])}</span>${out?'<em class="ng">脱落</em>':PLACE?`<strong>+${rankPt(i)}<small>点</small></strong>`:`<em class="${t?.ok===false?'ng':'ok'}">${t?word(t):'判定なし'}</em>`}</li>`;}).join('');
    board.dataset.n=names.length>5?'many':'';board.hidden=false;$('board-x').focus({preventScroll:true});draw();
    se('last',.9);se('sparks',.7);say($('board-t').textContent+' '+(PLACE?place.map((i,n)=>`${n+1}位 ${names[i]}`).join('、'):''));sync();
  }
  const close=()=>{if(board.hidden)return;board.hidden=true;sync();act.hidden||act.focus({preventScroll:true});};
  $('board-x').onclick=close;board.onclick=e=>{if(e.target===board)close();};
  board.onkeydown=e=>{if(e.key==='Tab'){e.preventDefault();$('board-x').focus();}};

  function sync(){
    const d=RK.data(),users=d.users.filter(u=>u.show!==false).length>0,on=FX.clear.mode!=='none',can=live&&(PLACE||(on&&judged().length>0)),rank=!B?.on&&on&&users&&(G.multi?d.log.length>0:true);
    act.hidden=!!run||!(can||(rank&&!busy));act.dataset.do=can?'final':'rank';label(act,can?'check':'list',can?'結果発表':'ランキング');
    const timed=!!run||!!next();time.hidden=!keep&&!timed;time.disabled=!timed;label(time,'timer',run?old?'STOP / CANCEL':'タイマー停止':next()&&names.length>1?`${names[next().who]}のタイマー`:old?'TIMER START':'タイマー開始');
    if(G.id==='float'){ // 磁浮：話す人（「演出」のランキングで登録した人）
      pick.hidden=!on||!d.users.length;sel.innerHTML=`<option value="">選ばない</option>`+d.users.map(u=>`<option value="${esc(u.id)}">${esc(u.name)}</option>`).join('');sel.value=d.now||'';
    }
    hits.inert=!!run||!board.hidden;$('btn-spin').disabled=busy||!!run;
  }
  let busy=false;
  if(G.id==='float')sel.onchange=()=>RK.edit(d=>{d.now=sel.value||null;});
  act.onclick=()=>open(act.dataset.do==='final');time.onclick=()=>run?stop():start(next());
  addEventListener('storage',e=>{if(e.key===RK.KEY||e.key===window.TVShow.KEY){if(live)draw();sync();}});
  return {
    /* SPIN した */
    begin(){clearTimeout(hold);clock.hidden=true;live=false;busy=true;cards=[];place=[];mags=[];round=Date.now();recorded=false;hits.replaceChildren();sync();},
    /* 並べ直した */
    reset(){this.begin();busy=false;sync();},
    /* 結果が出た。c: [{x:お題, who:何人目, el:札, w, h, box:押せる場所の CSS（あれば、札の場所のかわり）}] */
    done(c,n,k,m){cards=c.map(x=>({...x,marked:false}));names=n;count=k;
      if(TURNS)mags=m.map((x,i)=>{const t=cards.find(c=>c.who===i&&c.x.kind==='time');return {...x,who:i,card:t,x:t?.x||{sec:TEAM.sec,mile:0}};}); // 時間のお題がない人は「バトル」の設定の秒数
      live=true;busy=false;draw();sync();},
    frame(cam){if(!live)return;[...cards,...mags].forEach(c=>{if(c.b)c.b.style.cssText=rect(c,cam);});tick(cam);},
    locked:()=>!!run||!board.hidden,timing:()=>!!run,
    /* 出ている結果を記録する（バトルで次へ進むとき） */
    save(){if(live&&(PLACE||(FX.clear.mode!=='none'&&judged().length)))record();},
    key(k){
      if(k==='Escape')close();
      else if(!board.hidden)return false;
      else if(k==='Enter'&&!act.hidden)act.click();
      else if(TEAM&&live&&/^[1-6]$/.test(k)&&k<=names.length){if(run)return true;PLACE?rankIt(k-1):hits.querySelectorAll('.k-mag')[k-1].click();}
      else if(k==='r'&&!B?.on&&!busy&&!run&&FX.clear.mode!=='none')open(false);
      else if(k==='t'&&!time.hidden)time.click();
      else return false;
      return true;
    }
  };
}
