/* HIG の抽選画面だけで使う「演出の設定」の中身と、その演出。
   結果表示（全体／部分）・タイマー・ルーレット中の演出（反発／磁力反転／離脱）
   設定は localStorage の tvmagnet-hig-fx に覚える。通知の間隔だけは全体設定と同じ値（timerEntries の milestone）を使う。
   抽選画面の本体（roulette-design.html）の変数と関数を使うので、そのあとに読み込む。HIG 以外では HigFx は null */
var HigFx=TVDesign.get()!=='hig'?null:(function(){
  const KEY='tvmagnet-hig-fx',root=document.documentElement,$=i=>document.getElementById(i);
  const DEF={view:'full',beep:'all',clear:{on:true},repel:{on:true,pct:20},flip:{on:true,pct:20},drop:{on:true,pct:10}};
  const MOVES=['repel','flip','drop'];
  let S=(()=>{
    let p={};try{p=JSON.parse(localStorage.getItem(KEY))||{};}catch(e){}
    const s={view:p.view==='part'?'part':'full',beep:['all','last','off'].includes(p.beep)?p.beep:DEF.beep};
    s.clear={on:p.clear?.on!==false};
    MOVES.forEach(k=>{s[k]={...DEF[k],...p[k]};});
    return s;
  })();
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}};
  const random=l=>l[Math.floor(Math.random()*l.length)];

  // ══ 抽選: どの演出を出すかと、そのためのお題 ══
  const clash=(st,a,b)=>(st.conflicts||[]).some(([x,y])=>(x===a&&y===b)||(x===b&&y===a));
  const fits=(st,items,i,t)=>items.every((it,k)=>k===i||(it.text!==t&&!clash(st,it.text,t)));
  /* 今のプレートで起こせる演出 */
  function possible(st){
    const has=(pd,t)=>pd.allItems.some(it=>it.text===t),real=plateData.filter(pd=>!pd.isTimer&&pd.allItems.length);
    return {
      repel:(st.conflicts||[]).some(([a,b])=>plateData.some(p=>plateData.some(q=>p!==q&&has(p,a)&&has(q,b)))),
      flip:real.some(pd=>pd.allItems.some(it=>it.hard)),
      drop:real.length>=2
    };
  }
  /* 決まったお題 items の1枚を、ほかのどれかと矛盾するお題に差し替えて見せる候補 */
  function findRepel(st,items){
    const c=[];
    plateData.forEach((pd,t)=>{if(!pd.isTimer)pd.allItems.forEach(x=>{
      if(x.text===items[t].text||items.some(it=>it.text===x.text))return;
      items.forEach((it,k)=>{if(k!==t&&clash(st,x.text,it.text))c.push({target:t,other:k,first:x});});
    });});
    return c.length?random(c):null;
  }
  function findSnap(st,items,kind,force){
    const pos=items.map((_,i)=>i).filter(i=>!plateData[i].isTimer&&plateData[i].allItems.length);
    if(kind==='drop'){
      const c=pos.filter(i=>!force[i]); // リハーサルで種別を指定したプレートは落とさない
      return pos.length>=2&&c.length?{kind,i:random(c)}:null;
    }
    const c=pos.filter(i=>items[i].hard&&fits(st,items,i,items[i].hard));
    if(!c.length)return null;
    const i=random(c);return {kind,i,item:{text:items[i].hard,type:items[i].type,isHard:true}};
  }
  /* 返り値: items=最後に残るお題 / repel / snap（磁力反転か離脱。同時に起きるのは片方だけ） */
  function plan(st,force){
    const can=possible(st),hit=k=>S[k].on&&can[k]&&Math.random()*100<S[k].pct;
    const wantRepel=hit('repel'),snaps=['flip','drop'].filter(hit),kind=snaps.length?random(snaps):null;
    let best={items:drawAll(st,force),repel:null,snap:null},score=-1;
    const goal=(wantRepel?1:0)+(kind?1:0),clean=items=>!(st.conflicts||[]).some(([a,b])=>items.some(i=>i.text===a)&&items.some(i=>i.text===b));
    // 出すと決めた演出が成り立つお題の組が出るまで引き直す
    for(let k=0;k<300&&score<goal;k++){
      const items=k?drawOnce(st,force):best.items;
      if(k&&!clean(items))continue;
      const repel=wantRepel?findRepel(st,items):null,snap=kind?findSnap(st,items,kind,force):null;
      const sc=(repel?1:0)+(snap?1:0);
      if(sc>score){best={items,repel,snap};score=sc;}
    }
    const shown=[...best.items];
    if(best.repel)shown[best.repel.target]=best.repel.first;
    return {...best,shown};
  }

  // ══ 動き ══
  const EASE='cubic-bezier(.1,.8,.2,1)',HOT='255,66,69',LIT='255,214,0';
  const telop=document.createElement('div');telop.id='fx-telop';telop.setAttribute('role','status');
  const word=document.createElement('div');word.id='fx-word';word.setAttribute('role','status');
  $('ui').before(telop,word);
  function move(pd,x,y,ms,ease){
    pd.fx=x;pd.fy=y;
    pd.wrap.style.transition=`left ${ms}ms ${ease},top ${ms}ms ${ease},opacity ${ms}ms ease-in`;
    pd.wrap.style.left=x+'px';pd.wrap.style.top=y+'px';
  }
  const dim=keep=>plateData.forEach(pd=>pd.box.classList.toggle('fx-dim',!!keep&&!keep.includes(pd)));
  function burst(x,y,col,count){
    if(REDUCED.matches)return;
    for(let i=0;i<count;i++){const a=Math.random()*Math.PI*2,v=5+Math.random()*13;sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1,decay:.02+Math.random()*.02,size:2+Math.random()*4,col});}
  }
  const rings=(x,y,col)=>pShocks.push({x,y,r:10,a:1,col},{x,y,r:40,a:.7,col});
  /* parts: 文字列か {old:'変わる前のお題'} */
  function say(label,parts,col){
    telop.innerHTML=`<b>${esc(label)}</b><p>${parts.map(p=>p.old?`<s>${esc(p.old)}</s>`:`<span>${esc(p)}</span>`).join('')}</p>`;
    telop.className='on '+(col||'');root.dataset.fx='1';
    const p=telop.lastChild;let f=42;p.style.fontSize=f+'px';
    while(p.scrollWidth>p.clientWidth&&f>18){f-=2;p.style.fontSize=f+'px';}
  }
  function hush(){telop.className='';delete root.dataset.fx;}
  function change(pd,item,st){
    pd.assignedItem=item;pd.lockedType=pd.targetType=item.type;
    pd.box.className=`plate-box locked ${item.type} fx-new`;
    setPlateText(pd.box,item.text);setPlateType(pd,st);
    rings(pd.fx,pd.fy,LIT);playSE('last',.8);
  }
  /* 2枚が近づける位置。相手・磁石・ほかのプレートに触れる直前で止める */
  function clashPoints(a,b){
    const plate=(p,q)=>Math.abs(p.x-q.x)<G.W+4&&Math.abs(p.y-q.y)<G.H+4;
    const core=p=>Math.hypot(Math.max(0,Math.abs(p.x-CX)-G.W/2),Math.max(0,Math.abs(p.y-CY)-G.H/2))<CORE_R+4;
    const rest=plateData.filter(pd=>pd!==a&&pd!==b).map(pd=>({x:pd.ox,y:pd.oy}));
    let pa={x:a.ox,y:a.oy},pb={x:b.ox,y:b.oy};
    for(let u=.01;u<=.5;u+=.01){
      const na={x:a.ox+(b.ox-a.ox)*u,y:a.oy+(b.oy-a.oy)*u},nb={x:b.ox+(a.ox-b.ox)*u,y:b.oy+(a.oy-b.oy)*u};
      if([na,nb].some(p=>core(p)||rest.some(q=>plate(p,q))))break;
      pa=na;pb=nb;if(plate(na,nb))break;
    }
    return [pa,pb];
  }
  /* 反発: 矛盾した2枚がぶつかって弾き合い、片方が別のお題に変わる（吸着の前） */
  function playRepel(rp,item,st){
    const t=plateData[rp.target],o=plateData[rp.other],pair=[t,o],old=t.assignedItem.text;
    dim(pair);pair.forEach(pd=>pd.box.classList.add('fx-ng'));
    say('反発　お題が矛盾しています',[o.assignedItem.text,'×',old],'hot');playSE('sparks',.5);
    setTimeout(()=>{const [a,b]=clashPoints(t,o);move(t,a.x,a.y,240,'ease-in');move(o,b.x,b.y,240,'ease-in');},1000);
    setTimeout(()=>{
      const x=(t.fx+o.fx)/2,y=(t.fy+o.fy)/2;
      burst(x,y,HOT,40);rings(x,y,HOT);coreGlow=.8;playSE('snap',.7);
      pair.forEach(pd=>move(pd,pd.ox,pd.oy,340,EASE));
    },1240);
    setTimeout(()=>{
      pair.forEach(pd=>pd.box.classList.remove('fx-ng'));
      change(t,item,st);dim([t]);say('別のお題に変化',[{old},'→',item.text],'lit');
    },1700);
    setTimeout(()=>{dim(null);hush();t.box.classList.remove('fx-new');},3200);
  }
  /* 弾き飛ばす先。待機の位置より少し遠くへ。画面の端と下のテロップに掛からない範囲で止める */
  function farPoint(pd){
    const dx=pd.ox-CX,dy=pd.oy-CY,d=Math.hypot(dx,dy)||1,tw=G.W*.48+G.H*.14+8,th=G.W*.14+G.H*.48+8; // 16度傾いたときの半分の幅と高さ
    const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
    return {x:clamp(pd.ox+dx/d*40,tw,1920-tw),y:clamp(pd.oy+dy/d*40,th,896-th)};
  }
  /* 磁力反転と離脱: 吸着した瞬間に磁石がゆっくり反転し、1枚だけが傾きながら遠くへ飛ぶ。ほかはくっついたまま。
     離れた先で震えるまでは同じ動きで、どちらになるかは分からない。磁石は逆さのまま結果とタイマーに進む */
  function playSnap(sp,st,done){
    const pd=plateData[sp.i],box=pd.box,old=pd.assignedItem.text,far=farPoint(pd),ORANGE='255,146,48';
    base=Math.PI;roll={from:0,to:Math.PI,t0:performance.now(),dur:450};
    setTimeout(()=>{
      coreGlow=1;playSE('snap',.9,.7);
      box.classList.remove('snap-anim');box.classList.add('fx-up','fx-fly');pd.wrap.style.zIndex=21;
      for(let k=0;k<4;k++)pShocks.push({x:pd.ix,y:pd.iy,r:10+k*24,a:.9-k*.18,col:ORANGE});
      burst(pd.ix,pd.iy,ORANGE,70);move(pd,far.x,far.y,350,'cubic-bezier(.215,.61,.355,1)');
      say('磁力反転',['お題が難しくなる'],'up');
    },120);
    if(sp.kind==='drop'){
      // 磁石に戻ろうとして弾かれ、落ちていく
      setTimeout(()=>{box.classList.remove('fx-fly');move(pd,pd.ix+(pd.ox-pd.ix)*.12,pd.iy+(pd.oy-pd.iy)*.12,220,'ease-in');},820);
      setTimeout(()=>{burst(pd.ix,pd.iy,HOT,30);coreGlow=.8;playSE('snap',.7);box.classList.replace('fx-up','fx-ng');move(pd,pd.ox,pd.oy,220,EASE);},1040);
      setTimeout(()=>{
        pd.dropped=true;pd.locked=false;move(pd,pd.ox,pd.oy+520,480,'ease-in');pd.wrap.style.opacity='0';playSE('last',.6);
        say('離脱　簡単になった',[{old},`お題は残り${plateData.filter(p=>!p.dropped&&!p.isTimer).length}つ`],'cool');
      },1370);
      setTimeout(()=>{hush();done();},2770);
      return;
    }
    setTimeout(()=>{ // 離れた先で、お題がはじけて変わる
      change(pd,sp.item,st);box.classList.add('fx-up','fx-fly','fx-pop');burst(pd.fx,pd.fy,ORANGE,40);
      say('難しくなった',[{old},'→',sp.item.text],'up');
    },820);
    setTimeout(()=>move(pd,pd.ix,pd.iy,200,'cubic-bezier(.55,.055,.675,.19)'),1720);
    setTimeout(()=>{ // もう一度、強く吸着
      coreGlow=1;playSE('snap',1,.85);wave([[150,.95],[180,.75],[215,.5]],ORANGE);
      box.classList.remove('fx-fly','fx-pop','fx-up','fx-new');pd.wrap.style.zIndex='';
      for(let k=0;k<3;k++)pShocks.push({x:pd.ix,y:pd.iy,r:10+k*24,a:.95-k*.2,col:'255,255,255'});
      burst(pd.ix,pd.iy,ORANGE,90);box.classList.add('snap-anim');setTimeout(()=>box.classList.remove('snap-anim'),560);
      hush();setTimeout(done,250);
    },1920);
  }

  // ══ 回転から結果まで ══
  /* 結果は最初に決まっているので、止まる時刻から逆算して回転の速さを決める。
     同じ割合で減速し、N極が真上に来て止まった瞬間に吸着する。向きが合うのを待つ余分な周回はない */
  const RAMP=600,BRAKE=900,SPEED=.0084; // 加速と減速の時間（ms）、目安の速さ（rad/ms）
  const PULL=270,HOLD={1:450,2:650,3:900}; // 吸い寄せの時間、吸着から結果まで（ms）
  let spin=null,base=0,roll=null; // base: 磁石の今の向き（磁力反転のあとは逆さ）/ roll: ゆっくり反転する動き
  function turn(){
    if(roll){
      const u=Math.min(1,(performance.now()-roll.t0)/roll.dur),e=u<.5?2*u*u:1-2*(1-u)*(1-u);
      coreAngle=roll.from+(roll.to-roll.from)*e;if(u>=1){roll=null;coreAngle=base;}
      return true;
    }
    if(!spin)return false;
    const t=performance.now()-spin.t0,{v,b,stop,done}=spin;
    if(t>=stop){spin=null;coreAngle=0;done();return true;}
    const u=t-b;
    coreAngle=t<RAMP?v*t*t/(2*RAMP):v*(Math.min(t,b)-RAMP/2+(u>0?u-u*u/(2*BRAKE):0));
    return true;
  }
  function run(plan,st){
    const last=TIMING.SHUFFLE_DUR+(n-1)*TIMING.REVEAL_GAP; // 最後の1枚が決まる時刻
    const stop=last+(plan.repel?500+3300:BRAKE),b=stop-BRAKE,len=b-RAMP/2+BRAKE/2;
    spin={t0:performance.now(),v:2*Math.PI*Math.max(1,Math.round(SPEED*len/(2*Math.PI)))/len,b,stop,done:()=>pull(plan,st)};
    if(plan.repel)setTimeout(()=>playRepel(plan.repel,plan.items[plan.repel.target],st),last+500);
    setTimeout(()=>{stopCycle();stopSE('rotation',BRAKE);},b+20);
  }
  function pull(plan,st){
    plateData.forEach(pd=>{
      pd.state='locked';pd.locked=true;
      pd.wrap.style.transition=`left ${PULL}ms cubic-bezier(.55,0,.9,.45),top ${PULL}ms cubic-bezier(.55,0,.9,.45)`;
      pd.wrap.style.left=pd.ix+'px';pd.wrap.style.top=pd.iy+'px';
    });
    setTimeout(()=>{
      playSE('snap',1);coreGlow=1;wave([[150,.9],[190,.5]]);
      plateData.forEach(pd=>pShocks.push({x:pd.ix,y:pd.iy,r:60,a:.7,col:G[pd.lockedType]}));
      if(plan.snap)setTimeout(()=>playSnap(plan.snap,st,()=>finish(st)),90);else finish(st);
    },PULL);
  }
  function finish(st){
    const eff=determineEffect(st),lv=eff.level;
    if(lv===2){playSE('caution',.85);wave([[150,.9]],G.n);wave([[110,.9]],G.s);}
    if(lv===3){playSE('warning',.85);playSE('sparks',.9);wave([[150,1],[110,.7]],G.atari);startSparks();}
    setTimeout(()=>showResult(eff,st),HOLD[lv]);
  }
  /* 待機の位置へ戻すときの後始末 */
  function reset(){hush();if(base){base=0;roll={from:Math.PI,to:Math.PI*2,t0:performance.now(),dur:340};}plateData.forEach(pd=>{pd.judged=false;pd.dropped=false;pd.wrap.style.opacity=pd.wrap.style.zIndex='';});paint();}

  // ══ 結果の表示 ══
  let last=null;const area=$('result-area');
  /* 部分表示なら、磁石とプレートのまま結果にする */
  function partResult(eff,lv){
    last=eff;
    if(S.view!=='part')return false;
    const names=plateData.filter(p=>!p.dropped).map(p=>esc(p.assignedItem?.text||'?')),mark=['','●','▰','■'][eff.level];
    const tape=c=>`<div class="tape ${c}" aria-hidden="true"><span>${`${mark} ${lv.word} `.repeat(32)}</span></div>`;
    word.innerHTML=tape('t')+`<p>${names.map((t,i)=>`<span>${i?'<i>×</i>':''}<b>${t}</b></span>`).join('')}</p>`+tape('b');
    word.className='on w'+eff.level;
    fitText(word.children[1],names.length<=2?96:80,72,34);
    // 帯に隠れるプレートは薄くする
    const top=1080-206-word.offsetHeight-42;
    plateData.forEach(p=>p.box.classList.toggle('fx-under',!p.dropped&&p.iy+G.H/2>top+20));
    paint();
    return true;
  }

  // ══ お題クリア ══
  /* 司会者が結果のお題を押して判定する。結果が出てから次の回に進むまで、いつでも押せる（もう一度押すと取り消し）。
     クリア型: はじめは未達成で、押した時点で「達成」 / 制限型: はじめは守れている扱いで、押した時点で「違反」 */
  const KIND={clear:['クリア型','達成','check'],limit:['制限型','違反','hazure']};
  const genre=pd=>pd.cfg.genre||`プレート${pd.cfgIdx+1}`;
  /* 型はホームの「内容」と同じ値（plates[i].genreType）。型のないジャンルと時間のプレートは押せない */
  const kindOf=pd=>!pd.isTimer&&KIND[pd.cfg.genreType]?pd.cfg.genreType:null;
  /* 判定できるお題の一覧。ok は今の時点で達成しているか（制限型は違反していなければ達成） */
  const tasks=()=>plateData.filter(pd=>!pd.dropped&&pd.assignedItem&&kindOf(pd)).map(pd=>{
    const kind=kindOf(pd),judged=!!pd.judged;
    return {text:pd.assignedItem.text,pt:HigScore.raw(pd),kind,judged,ok:(kind==='clear')===judged};
  });
  const cards=()=>{ // 全体表示のカードの並び（あたりが先）
    const l=plateData.filter(p=>!p.dropped),hit=l.filter(p=>p.lockedType==='atari');
    return [...hit,...l.filter(p=>p.lockedType!=='atari')];
  };
  /* 1枚のお題を映している要素: 磁石のまわりのプレート・全体表示のカード・部分表示の帯の文字 */
  function views(){
    const l=[],ri=$('result-items').children.length&&S.view==='full'?$('result-items').querySelectorAll('.ri'):[];
    plateData.forEach(pd=>{if(!pd.dropped)l.push([pd.box,pd]);});
    cards().forEach((pd,i)=>{if(ri[i])l.push([ri[i],pd]);});
    const w=word.classList.contains('on')?word.querySelectorAll('p b'):[];
    plateData.filter(p=>!p.dropped).forEach((pd,i)=>{if(w[i])l.push([w[i],pd]);});
    return l.filter(([,pd])=>kindOf(pd));
  }
  function unhand(el){el.querySelector('.jd-tag')?.remove();el.classList.remove('jd','jd-clear','jd-limit');['role','tabindex','aria-pressed','aria-label'].forEach(a=>el.removeAttribute(a));}
  const open=()=>S.clear.on&&showingResult&&!resetting;
  function paint(hit){
    document.querySelectorAll('.jd').forEach(unhand);
    if(open())views().forEach(([el,pd])=>{
      const k=kindOf(pd),[name,done,ic]=KIND[k],on=!!pd.judged,pt=HigScore.pointsOf(pd);
      el.classList.add('jd');if(on)el.classList.add('jd-'+k);
      el.setAttribute('role','button');el.tabIndex=0;el.setAttribute('aria-pressed',on);
      el.setAttribute('aria-label',`${genre(pd)}　${pd.assignedItem.text}　${on?done:name}`);
      el._pd=pd;
      if(el.tagName==='B')return; // 帯の文字は色と線だけで示す（幅を変えない）
      if(on||el!==pd.box)el.insertAdjacentHTML('beforeend',`<span class="jd-tag${on?' on':''}${on&&hit===pd&&!HigScore.quiet()?' pop':''}">${on?icon(ic)+done+(k==='clear'&&pt!=null?` +${pt}点`:''):name+(pt!=null?` ${pt}点`:'')}</span>`);
    });
    HigScore.update();
  }
  function tone(list,type){
    _unlockAudio();let t=_actx.currentTime;
    list.forEach(([hz,ms])=>{
      const o=_actx.createOscillator(),g=_actx.createGain(),d=ms/1000;
      o.type=type;o.frequency.value=hz;g.gain.setValueAtTime(type==='square'?.12:.28,t);g.gain.setValueAtTime(type==='square'?.12:.28,t+d*.6);g.gain.exponentialRampToValueAtTime(.001,t+d);
      o.connect(g);g.connect(_actx.destination);o.start(t);o.stop(t+d);t+=d;
    });
  }
  function press(e){
    const el=e.target.closest?.('.jd');if(!el||!open()||!el._pd)return;
    if(e.type==='keydown'){if(e.key!=='Enter'&&e.key!==' ')return;e.preventDefault();if(e.repeat)return;}
    const pd=el._pd;pd.judged=!pd.judged;paint(pd);if(e.type==='keydown')el.focus();
    if(!pd.judged||HigScore.quiet())return; // 「なし」は印だけで、音や火花は出さない
    if(kindOf(pd)==='clear'){tone([[784,90],[1047,90],[1568,320]],'triangle');if(!area.classList.contains('visible'))burst(pd.ix,pd.iy,'48,209,88',36);}
    else tone([[165,170],[131,420]],'square');
  }
  document.addEventListener('click',press);document.addEventListener('keydown',press);

  // ══ タイマー ══
  const clock=document.createElement('div');clock.id='fx-clock';clock.innerHTML='<small></small><strong></strong>';
  const big=document.createElement('div');big.id='fx-big';big.setAttribute('aria-hidden','true');big.onanimationend=()=>{big.className='';};
  $('ui').after(clock,big);
  function pop(t,cls){big.textContent=t;big.className='';void big.offsetWidth;big.className='on '+(cls||'');}
  let full=false; // 今のタイマーが全体表示か
  const fmt=s=>s>=60?`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`:String(s);
  const say2=(small,big)=>{clock.firstChild.textContent=small;clock.lastChild.textContent=big;};
  const spoken=s=>s>=60?`${Math.floor(s/60)}分${s%60?s%60+'秒':''}`:`${s}秒`;
  function beep(hz,ms){
    _unlockAudio();const o=_actx.createOscillator(),g=_actx.createGain(),t=_actx.currentTime;
    o.frequency.value=hz;g.gain.setValueAtTime(.22,t);g.gain.exponentialRampToValueAtTime(.001,t+ms/1000);
    o.connect(g);g.connect(_actx.destination);o.start(t);o.stop(t+ms/1000);
  }
  /* 全体表示のまま始めるなら true（結果を閉じず、回る音も鳴らさない） */
  let bell=0;
  function timerStart(){
    full=area.classList.contains('visible');clearTimeout(bell);
    clock.className=full?'on full':'';if(!full)clearWord();
    return full;
  }
  function timerTick(left){
    if(left<1)return;
    if(!clock.classList.contains('notify'))clock.firstChild.textContent='残り';
    clock.lastChild.textContent=fmt(left);
    if(!full)return;
    clock.classList.toggle('soon',left<=5);if(left<=5)pop(left);
    if(S.beep==='all'||(S.beep==='last'&&left<=5))beep(left<=3?1320:880,left<=3?160:80);
  }
  /* 通知。どちらの表示でも同じ黄色の「お知らせ」と音。部分表示では磁石の火花も出す（返り値 false） */
  function timerNotify(left){
    clearTimeout(bell);say2('お知らせ　残り',fmt(left));clock.className=full?'on full notify':'on notify';
    bell=setTimeout(()=>{clock.className=full?'on full':'';clock.firstChild.textContent='残り';},1500);
    if(full)playSE('sparks',.65);
    return full;
  }
  function timerEnd(finished){
    clearTimeout(bell);clock.className='';big.className='';
    if(full&&finished)pop('終了','end');
    return full;
  }

  // ══ 設定パネル ══
  const mini=v=>v==='full'
    ?'<svg viewBox="0 0 160 90" aria-hidden="true"><path fill="#e2262e" d="M0 0h160v45H0z"/><path fill="#006cd6" d="M0 45h160v45H0z"/><circle cx="15" cy="10" r="5" fill="#ffd600"/><path stroke="#fff" stroke-width="5" stroke-linecap="round" d="M27 10h30"/><g fill="#ffd600"><rect x="8" y="20" width="92" height="28" rx="5"/><rect x="8" y="52" width="92" height="28" rx="5"/></g><g fill="#fff"><rect x="104" y="20" width="48" height="28" rx="5"/><rect x="104" y="52" width="48" height="28" rx="5"/></g><path stroke="#0a0b12" stroke-width="6" stroke-linecap="round" d="M17 39h60M17 71h28M112 39h28M112 71h20"/></svg>'
    :'<svg viewBox="0 0 160 90" aria-hidden="true"><path fill="#0a0b12" d="M0 0h160v90H0z"/><path fill="#ff4245" d="M61 34a19 19 0 0 1 38 0z"/><path fill="#0091ff" d="M61 34a19 19 0 0 0 38 0z"/><g fill="#fff"><rect x="62" y="5" width="36" height="14" rx="4"/><rect x="26" y="27" width="38" height="14" rx="4"/><rect x="96" y="27" width="38" height="14" rx="4"/></g><rect x="9" y="55" width="142" height="28" rx="7" fill="#101117" stroke="#ffd600" stroke-width="3" stroke-dasharray="6 3"/><path stroke="#fff3a8" stroke-width="5" stroke-linecap="round" d="M24 65h50M86 65h50M46 74h68"/></svg>';
  const MOVE_TEXT={
    repel:['反発','矛盾したお題が出てぶつかり、片方が別のお題に変わる','矛盾の組み合わせが今のプレートにないため、まだ出ません。ホームの設定「内容」のカードで結べます。'],
    flip:['磁力反転','くっついた瞬間にお題が跳ね返り、難しいお題になる','難しい版のお題が今のプレートにないため、まだ出ません。ホームの設定「内容」で「足踏み > もも上げ」のように書くと登録できます。'],
    drop:['離脱','難しくなると見せて、お題が外れて簡単になる','お題のプレートが2枚以上あるときに出ます。']
  };
  const sw=(name,label)=>`<label class="sw"><input type="checkbox" role="switch" name="${name}" aria-label="${label}"><i></i></label>`;
  const html=()=>`
    <fieldset><legend>結果表示の演出</legend><div class="views">${[['full','全体表示'],['part','部分表示']].map(([v,t])=>`<label>${mini(v)}<input type="radio" name="view" value="${v}">${t}</label>`).join('')}</div></fieldset>
    <fieldset><legend id="fx-tl">タイマー設定</legend><div class="rows" id="fx-timer"></div></fieldset>
    <fieldset><legend>お題クリア設定</legend><div class="rows"><div class="row"><span><b>お題クリア</b><small>結果のお題を押して判定する。もう一度押すと取り消し</small></span>${sw('clear','お題クリア')}</div><div id="fx-mode"></div><div id="fx-kinds"></div></div></fieldset>
    <fieldset><legend>ランキング機能</legend><div class="rows" id="fx-rank"></div></fieldset>
    <fieldset><legend>ルーレット中の演出</legend><div class="rows">${MOVES.map(k=>{const [t,d,no]=MOVE_TEXT[k];return `<div class="mv" data-k="${k}"><div class="row"><span><b>${t}</b><small>${d}</small></span>${sw(k,t)}</div>
      <div class="pct"><span>出る確率</span><input type="range" name="${k}-pct" min="5" max="100" step="5" aria-label="${t}が出る確率"><output></output></div><p class="no">${no}</p></div>`;}).join('')}</div></fieldset>`;
  /* 通知の間隔の選択肢。時間より短いものだけ出す。「なし」は時間と同じ値で覚える */
  function intervals(e){
    const now=Number(e.milestone)||e.seconds,l=[1,2,3,5,10,15,20,30,60,120,180,300,600,900,1800].filter(v=>v<e.seconds);
    if(now<e.seconds&&!l.includes(now))l.push(now);
    return `<option value="${e.seconds}">なし</option>`+l.sort((a,b)=>a-b).map(v=>`<option value="${v}"${v===now?' selected':''}>${spoken(v)}ごと</option>`).join('');
  }
  function drawTimer(){
    const st=loadSettings(),list=st.plates.slice(0,6).flatMap((p,i)=>p.timerMode?(p.timerEntries||[]).map((e,j)=>({e,i,j,g:p.genre||`プレート${i+1}`})):[]);
    const many=new Set(list.map(x=>x.i)).size>1;
    $('fx-tl').textContent=`タイマー設定（${S.view==='full'?'全体表示':'部分表示'}）`;
    $('fx-timer').innerHTML=`<div class="row"><small>${S.view==='full'?'お題を出したまま、数字でカウントダウンします':'磁石が1回転して時間を知らせます'}</small></div>`+
      (S.view==='full'?`<label class="row"><b>カウントの音</b><select name="beep">${[['all','毎秒'],['last','最後の5秒'],['off','なし']].map(([v,t])=>`<option value="${v}"${S.beep===v?' selected':''}>${t}</option>`).join('')}</select></label>`:'')+
      (list.length?list.map(({e,i,j,g})=>`<label class="row"><b>${many?esc(g)+' ':''}${spoken(Number(e.seconds))}の通知</b><select name="every" data-i="${i}" data-j="${j}">${intervals({...e,seconds:Number(e.seconds)})}</select></label>`).join('')
        :'<div class="row"><small>時間のプレートがありません。ホームの設定「内容」でタイマーにすると、ここに秒数が並びます。</small></div>');
  }
  /* ジャンルごとの型。ホームの「内容」と同じ値を書き換える。時間のプレートは押す対象にしない */
  function drawKinds(){
    const l=loadSettings().plates.slice(0,6).map((p,i)=>({p,i})).filter(({p})=>!p.timerMode);
    $('fx-kinds').hidden=!S.clear.on;
    $('fx-kinds').innerHTML='<div class="row"><small>クリア型は、押すと「達成」になります<br>制限型は、押すと「違反」になります。押さなければ達成です</small></div>'+
      l.map(({p,i})=>{const g=esc(p.genre||`プレート${i+1}`);return `<label class="row"><b>${g}</b><select name="kind" data-i="${i}" aria-label="${g}の型">${[['','型なし'],...Object.entries(KIND)].map(([v,t])=>`<option value="${v}"${(p.genreType||'')===v?' selected':''}>${v?t[0]:t}</option>`).join('')}</select></label>`;}).join('');
  }
  function syncMove(fx,k){
    const m=fx.querySelector(`[data-k=${k}]`),r=m.querySelector('[type=range]');
    m.querySelector('[type=checkbox]').checked=S[k].on;r.value=S[k].pct;r.disabled=!S[k].on;
    m.querySelector('output').textContent=S[k].pct+'%';r.style.setProperty('--v',(S[k].pct-5)/95*100+'%');
    m.classList.toggle('dis',!S[k].on);
  }
  function sync(fx){
    fx.querySelectorAll('[name=view]').forEach(r=>{r.checked=r.value===S.view;});
    fx.querySelector('[name=clear]').checked=S.clear.on;drawKinds();HigScore.sync(fx);
    drawTimer();const can=possible(loadSettings());
    MOVES.forEach(k=>{syncMove(fx,k);fx.querySelector(`[data-k=${k}] .no`).hidden=can[k];});
  }
  function bind(fx){
    HigScore.bind(fx);
    fx.addEventListener('input',e=>{const k=/^(\w+)-pct$/.exec(e.target.name)?.[1];if(k){S[k].pct=Number(e.target.value);save();syncMove(fx,k);}});
    fx.addEventListener('change',e=>{
      const t=e.target;
      if(t.name==='view'){
        S.view=t.value;save();drawTimer();
        // 結果が出ているあいだに選んだら、その場で切り替える
        if(showingResult&&!timerActive&&last){clearResultPanel();showResult(last,loadSettings());}
      }
      if(t.name==='clear'){S.clear.on=t.checked;save();drawKinds();HigScore.sync(fx);paint();}
      if(t.name==='kind'){
        const st=loadSettings(),i=Number(t.dataset.i),set=o=>{if(t.value)o.genreType=t.value;else delete o.genreType;};
        set(st.plates[i]);saveSettings(st);plateData.filter(p=>p.cfgIdx===i).forEach(p=>set(p.cfg));paint();
      }
      if(t.name==='beep'){S.beep=t.value;save();}
      if(MOVES.includes(t.name)){S[t.name].on=t.checked;save();syncMove(fx,t.name);}
      if(t.name==='every'){
        const st=loadSettings(),en=st.plates[t.dataset.i].timerEntries[t.dataset.j];en.milestone=Number(t.value);saveSettings(st);
        plateData.filter(p=>p.cfgIdx===Number(t.dataset.i)).forEach(p=>{
          p.timerEntries[t.dataset.j].milestone=en.milestone;
          if(p.timerEntry&&p.timerEntry.seconds===en.seconds)p.timerEntry.milestone=en.milestone;
        });
      }
    });
  }
  function clearWord(){word.className='';plateData.forEach(p=>p.box.classList.remove('fx-under'));}
  function clear(){clearWord();clearTimeout(bell);clock.className=big.className='';}
  return {plan,run,turn,base:()=>base,reset,clear,partResult,timerStart,timerTick,timerNotify,timerEnd,paint,tasks,tone,on:()=>S.clear.on,html,sync,bind,possible};
})();
