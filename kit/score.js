/* 磁浮・磁遊・磁台の共通部品：結果のお題を押して判定し、タイマー、結果発表、ランキングを出す。
   判定と点の決まりは磁砲と同じで、「演出」の設定（show.js）を読む。
   バトル（battle.js）では、磁遊は押した順に順位が付き（PLACE）、磁台は順番どおりか、押した磁石からタイマーが始まる（TURNS）。
   クリア型は押すと達成、制限型は押すと違反（押さなければ守れた扱い）。磁浮・磁遊では、時間も押すと達成 */
import * as T from 'three';
const G=window.TVGame,B=window.TVBattle,TEAM=B?.group,PLACE=!!TEAM&&G.id==='play',TURNS=!!TEAM&&G.id==='stage',FX=window.TVShow.now,RK=window.TVShow.rank,$=i=>document.getElementById(i);
const KIND={clear:{tag:'達成',word:'達成'},limit:{tag:'条件',word:'違反'}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
export function score({se,beep,say,calm,label,old,play,tock}){ // old: ボタンの文字を TIMER START などにする（レガシーと写実）
  $('stage').insertAdjacentHTML('beforeend',`<div id="hits"></div>
    <button type="button" id="btn-time" class="b c low" disabled></button><button type="button" id="btn-act" class="b c low" hidden></button>
    <div id="clock" hidden><strong></strong><i></i></div>
    <section id="board" role="dialog" aria-modal="true" aria-labelledby="board-t" tabindex="-1" hidden><div><h2 id="board-t"></h2><p id="board-r"></p><ol></ol><button type="button" id="board-x" class="bx">閉じる</button></div></section>`);
  let place=[],mags=[],cards=[],names=[],count=1,round=0,run=null,recorded=false,live=false,hold=0,want=null,face=null; // want: タイマーを始める人（「話す人」で選んだとき） / face: 磁浮で、数字に書き換えているカード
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
    if(c.box)return typeof c.box==='function'?c.box():c.box; // 二次元版は、場所をそのまま渡してくる
    let a=9,b=9,p=-9,q=-9;
    /* at: 囲む点。なければ札の四すみ */
    for(const o of PLACE?[c,c.and]:[c]){o.el.updateWorldMatrix(true,false);
      for(const xyz of o.at||[[-1,-1],[-1,1],[1,-1],[1,1]].map(([x,y])=>[x*o.w/2,y*o.h/2,.09])){v.set(...xyz).applyMatrix4(o.el.matrixWorld).project(cam);a=Math.min(a,v.x);p=Math.max(p,v.x);b=Math.min(b,-v.y);q=Math.max(q,-v.y);}}
    return `left:${(a+1)*50}%;top:${(b+1)*50}%;width:${(p-a)*50}%;height:${(q-b)*50}%`;
  }

  // ── タイマー ──
  const timers=()=>TURNS?mags:cards.filter(c=>c.x.kind==='time'),fmt=s=>s<60?String(s):`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
  const next=()=>TURNS?TEAM.order?mags.find(m=>!m.ran):null:timers().find(c=>c.who===want)||timers().find(c=>!c.ran)||timers()[0]; // 磁台のバトルは、順番どおり。順番がなければ、押した磁石だけ
  /* 磁台：磁砲と同じく、その人の磁石が制限時間でちょうど1周する。k: タイマーの並びになっている度合い / u: 進み（1で1周） / beat: 節目の揺れ / extra: 時間の札がない（バトル） */
  let dials=[],hum=null;const ez=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
  function dial(i){
    const d=dials.find(d=>d.who===i);if(!d)return null;
    const t=performance.now(),k=calm.matches?+!(t>d.out):ez((t-d.t0)/500)*(1-ez((t-d.out)/400));
    return {k,u:d.u??(t-d.t0)/1000/d.sec,beat:Math.exp((d.beat-t)/160),extra:d.extra};
  }
  function start(c){
    if(run||!c||!board.hidden)return;
    clearTimeout(hold);restore();c.ran=true;want=null;run={c,t0:performance.now(),left:-1,mark:0};
    /* 磁砲と同じく、お題は出したまま、時間の札の中で数える。磁浮は全体表示のカードの文字を、ほかは札の上の板を使う */
    if(!G.multi){const t=document.querySelector('#full-card .t');face={t,html:t.innerHTML,size:t.style.fontSize};t.parentNode.classList.add('counting');}
    else{clock.hidden=false;clock.className='';}
    if(G.id==='stage'){dials=dials.filter(d=>d.who!==c.who);dials.push({who:c.who,t0:run.t0,sec:c.x.sec,out:Infinity,beat:-1e9,extra:TURNS&&!c.card});hum=play('rotation',.6);}
    if(TURNS)c.b?.classList.add('run'); // 回っている磁石に、番手の札を重ねない
    se('start',.6);sync();
  }
  const plate=()=>face?face.t.parentNode:clock;
  function write(s){if(!face){clock.querySelector('strong').textContent=s;return;}const d=document.createElement('div');d.textContent=s;face.t.style.fontSize=s==='終了'?'24cqw':'27cqw';face.t.replaceChildren(d);}
  /* 数え終わったら、札を元に戻す */
  function restore(){clock.hidden=true;if(!face)return;face.t.innerHTML=face.html;face.t.style.fontSize=face.size;face.t.parentNode.classList.remove('counting','last','ping','end');face=null;}
  function stop(end){
    if(!run)return;
    const d=dials.find(d=>d.who===run.c.who);if(d){const t=performance.now();d.u=end?1:(t-d.t0)/1000/d.sec;d.out=t+(end?1800:0);if(end){d.beat=t;tock?.(d.who,1);}}
    hum?.(end?100:300);hum=null;run=null;if(TURNS)draw();
    if(end){write('終了');plate().classList.add('end');se('snap',1);se('result_buzzer',.6);say('タイマー終了');hold=setTimeout(restore,1800);}
    else restore();
    sync();
  }
  function tick(cam){
    if(!run)return;
    const {sec,mile}=run.c.x,el=(performance.now()-run.t0)/1000,left=Math.max(0,Math.ceil(sec-el));
    if(!face)clock.style.cssText=rect(run.c.card||run.c.row||run.c,cam);
    plate().style.setProperty('--left',Math.max(0,1-el/sec));
    if(el>=sec){stop(true);return;}
    if(left===run.left)return;
    const first=run.left<0;run.left=left;write(fmt(left));
    const m=mile>0?Math.floor((el+.02)/mile):0;
    if(m>run.mark){run.mark=m;se('sparks',.7);const d=dials.find(d=>d.who===run.c.who);if(d){d.beat=performance.now();tock?.(d.who,el/sec);}plate().classList.remove('ping');void plate().offsetWidth;plate().classList.add('ping');say(`残り${left}秒`);}
    else if(!first&&left<=FX.count)beep(left<=3?1320:880,left<=3?160:80);
    plate().classList.toggle('last',left<=5);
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
    /* タイマーのボタンはいつも同じ場所に出しておき、時間のお題が出たら押せる */
    const nx=run?.c||next();time.disabled=!nx;time.dataset.do=run?'stop':'start';label(time,'timer',run?old?'STOP / CANCEL':'タイマー停止':old?'TIMER START':'タイマー開始');
    if(nx&&names.length>1)time.setAttribute('aria-label',`${names[nx.who]}のタイマーを${run?'止める':'始める'}`);else time.removeAttribute('aria-label');
    /* 磁遊・磁台：だれのタイマーを始めるか。終わると、まだの人に進む。バトルでは、ここに「次の回戦」が出る */
    if(G.multi){
      const l=live?timers():[];pick.hidden=!!TEAM||names.length<2;sel.disabled=!!run||!l.length;
      sel.replaceChildren(...(l.length?l.map(c=>new Option(names[c.who],c.who)):[new Option(document.documentElement.dataset.design==='hig'?'未定':'話す人','')]));if(nx)sel.value=nx.who;
    }
    if(G.id==='float'){ // 磁浮：話す人（「演出」のランキングで登録した人）
      pick.hidden=!on||!d.users.length;sel.innerHTML=`<option value="">選ばない</option>`+d.users.map(u=>`<option value="${esc(u.id)}">${esc(u.name)}</option>`).join('');sel.value=d.now||'';
    }
    hits.inert=!!run||!board.hidden;$('btn-spin').disabled=busy||!!run;
  }
  let busy=false;
  sel.onchange=()=>{if(G.multi){want=Number(sel.value);sync();}else RK.edit(d=>{d.now=sel.value||null;});};
  act.onclick=()=>open(act.dataset.do==='final');time.onclick=()=>run?stop():start(next());
  addEventListener('storage',e=>{if(e.key===RK.KEY||e.key===window.TVShow.KEY){if(live)draw();sync();}});
  return {
    /* SPIN した */
    begin(){clearTimeout(hold);restore();dials=[];want=null;live=false;busy=true;cards=[];place=[];mags=[];round=Date.now();recorded=false;hits.replaceChildren();sync();},
    /* 並べ直した */
    reset(n){this.begin();names=n;busy=false;sync();},
    /* 結果が出た。c: [{x:お題, who:何人目, el:札, w, h, box:押せる場所の CSS か、それを返す関数（あれば、札の場所のかわり）}] */
    done(c,n,k,m){cards=c.map(x=>({...x,marked:false}));names=n;count=k;
      if(TURNS)mags=m.map((x,i)=>{const t=cards.find(c=>c.who===i&&c.x.kind==='time');return {...x,who:i,card:t,x:t?.x||{sec:TEAM.sec,mile:0}};}); // 時間のお題がない人は「バトル」の設定の秒数
      live=true;busy=false;draw();sync();},
    frame(cam){dials=dials.filter(d=>performance.now()<d.out+450);if(!live)return;[...cards,...mags].forEach(c=>{if(c.b)c.b.style.cssText=rect(c,cam);});tick(cam);},
    dial,locked:()=>!!run||!board.hidden,timing:()=>!!run,
    /* 出ている結果を記録する（バトルで次へ進むとき） */
    save(){if(live&&(PLACE||(FX.clear.mode!=='none'&&judged().length)))record();},
    key(k){
      if(k==='Escape')close();
      else if(!board.hidden)return false;
      else if(k==='Enter'&&!act.hidden)act.click();
      else if(TEAM&&live&&/^[1-6]$/.test(k)&&k<=names.length){if(run)return true;PLACE?rankIt(k-1):hits.querySelectorAll('.k-mag')[k-1].click();}
      else if(k==='r'&&!B?.on&&!busy&&!run&&FX.clear.mode!=='none')open(false);
      else if(k==='t')time.click();
      else if(k==='n'&&!B?.on&&!run&&!pick.hidden&&!sel.disabled){const l=[...sel.options].filter(o=>o.value!=='');if(l.length){sel.value=l[(l.findIndex(o=>o.value===sel.value)+1)%l.length].value;sel.onchange();}}
      else return false;
      return true;
    }
  };
}
