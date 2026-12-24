/* Material 3 の「結果発表」と「ランキング」。
   お題クリアの判定を集計し、話した人の記録として残す。記録は tvmagnet-ranking に
   {users:[{id,name,show}], now:話す人のid, by:'pt'|'ok'|null（お題クリアの形に合わせる）, log:[{id:回, u:だれ, pts, ok, at}]} の形で入る */
window.TVScore=(function(){
  const KEY='tvmagnet-ranking',{icon,shape,esc}=TVDesign,$=id=>document.getElementById(id);
  const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  function data(){
    const d={users:[],now:null,by:null,log:[]};
    try{Object.assign(d,JSON.parse(localStorage.getItem(KEY)||'{}'));}catch(e){}
    return d;
  }
  const save=d=>{try{localStorage.setItem(KEY,JSON.stringify(d));}catch(e){}who();};
  const nameOf=(d,id)=>d.users.find(u=>u.id===id)?.name||'';
  const byOf=d=>FXM3.get().clear.mode==='goal'&&d.by!=='pt'?'ok':'pt'; // ポイント型は、いつもポイントの合計
  const total=(d,id)=>d.log.filter(l=>l.u===id).reduce((s,l)=>s+(byOf(d)==='ok'?l.ok===true:l.pts),0);
  const unit=d=>byOf(d)==='ok'?'回':'pt';

  // ── ポイント ──
  const usesPoints=c=>c.mode==='point'||(c.mode==='goal'&&c.by==='pt');
  /* お題ごとの点 → 種別の点 */
  function pointOf(pd,c){
    const {text,type}=pd.assignedItem,own=t=>Object.hasOwn(c.own,t)?c.own[t]:null;
    return own(text)??TVShow.goal(n).pts[type]??0;
  }
  /* 今回の集計。クリア型は押したら、制限型は押されずに終わったら得点になる */
  function tally(){
    const c=FXM3.get().clear;
    const items=plateData.filter(pd=>pd.box.dataset.judge!=null).map(pd=>{
      const k=pd.box.dataset.kind,on=pd.box.getAttribute('aria-pressed')==='true';
      return {k,text:pd.assignedItem.text,ok:k==='clear'?on:!on,pts:pointOf(pd,c)};
    });
    const sum=l=>l.reduce((s,i)=>s+i.pts,0),good=items.filter(i=>i.ok),r={c,items,done:good.length,all:items.length,pts:sum(good),max:sum(items),ok:null};
    const aim=TVShow.goal(n);r.need=c.by==='pt'?Math.min(aim.needPt,r.max):Math.min(aim.need,r.all);
    if(c.mode==='goal')r.ok=(c.by==='pt'?r.pts:r.done)>=r.need;
    return r;
  }

  // ── 1回ぶんの記録 ──
  let round=null;
  function start(on){round=on?Date.now():null;document.documentElement.toggleAttribute('data-score',!!on);}
  function record(){
    const d=data(),r=tally(),old=d.log.find(l=>l.id===round),e={id:round,u:d.now,pts:r.pts,ok:r.ok,at:Date.now()};
    if(old)Object.assign(old,e);else d.log.push(e);
    save(d);return r;
  }
  window.TVRecord=()=>{if(round)record();}; // バトルで次へ進むとき（battle.js）
  /* 発表したあとに判定を直したら、記録も直す */
  const fix=()=>{if(round&&data().log.some(l=>l.id===round))record();};

  // ── 全画面の表示（結果発表・ランキング）──
  let timers=[],back=null;
  const after=(ms,fn)=>timers.push(setTimeout(fn,ms));
  function open(cls,html){
    const e=$('score');if(e.hidden)back=document.activeElement;
    timers.forEach(clearTimeout);timers=[];
    e.className=cls;e.innerHTML=html;e.hidden=false;e.querySelector('[data-close]').focus({preventScroll:true});
    return e;
  }
  function close(){const e=$('score');if(e.hidden)return;timers.forEach(clearTimeout);timers=[];e.hidden=true;e.innerHTML='';back?.focus?.({preventScroll:true});}
  const chime=()=>[784,1047,1568].forEach((h,i)=>after(i*110,()=>tick(h)));

  function announce(){
    if(!round||timerActive)return;
    const r=record(),d=data(),name=nameOf(d,d.now),pt=usesPoints(r.c),goal=r.c.mode==='goal';
    const word=goal?(r.ok?'達成':'未達成'):`<span id="score-num">0</span>`;
    const need=goal?`目標 ${r.need}${pt?'pt':'つ'}`:'';
    const e=open(`final ${goal?(r.ok?'win':'lose'):'point'}`,`
      <div class="verdict">${shape(goal&&!r.ok?'pentagon':'sunny')}<div><strong class="${goal?'':'num'}">${word}</strong><b>${goal?(pt?`${r.pts}pt`:`${r.all}つのうち ${r.done}つ`):'ポイント'}</b></div></div>
      <div class="detail"><h2 id="score-title">${name?`<span>${esc(name)}</span>`:''}結果発表</h2>
        <ul>${r.items.map((i,n)=>`<li class="${i.ok?'ok':'ng'}" data-n="${n}"><i>${icon(i.ok?'check':'close')}</i><span>${esc(i.text)}</span>${pt?`<b>${i.ok?'+'+i.pts:0}</b>`:''}</li>`).join('')}</ul>
        <p>${need}${name&&byOf(d)===(goal?'ok':'pt')?`${need?'　':''}これまでに${goal?'達成':'獲得'} ${total(d,d.now)}${unit(d)}`:''}</p></div>
      <div class="acts">${d.users.length?`<button type="button" data-rank>${icon('list')}ランキング</button>`:''}<button type="button" data-close>閉じる</button></div>`);
    const num=$('score-num'),v=e.querySelector('.verdict'),gap=calm()?0:450;let got=0;
    r.items.forEach((i,n)=>after(300+n*gap,()=>{
      e.querySelector(`[data-n="${n}"]`).classList.add('on');
      if(i.ok){got+=i.pts;tick(660+n*110);}else tick(220);
      if(num)num.textContent=got;
    }));
    after(300+r.items.length*gap+(gap?350:0),()=>{
      v.classList.add('on');if(num)num.textContent=r.pts;
      if(goal&&!r.ok)playSE('buzzer',.6);else{chime();playSE('sparks',.6);}
    });
  }

  /* 選んだ人だけの順位。同じ点は同じ順位 */
  function ranked(){
    const d=data(),l=d.users.filter(u=>u.show!==false).map(u=>({name:u.name,v:total(d,u.id)})).sort((a,b)=>b.v-a.v);
    return {d,list:l.map(u=>({...u,rank:l.findIndex(x=>x.v===u.v)+1}))};
  }
  const MAX=10;
  function showRank(){
    const {d,list}=ranked(),l=list.slice(0,MAX);if(!l.length)return;
    const top=Math.max(1,l[0].v);
    const e=open('rank',`<h2 id="score-title">${shape('sunny')}ランキング<small>${byOf(d)==='ok'?'達成した回数':'ポイント合計'}</small></h2>
      <ol class="${l.length>5?'two':''}">${l.map((u,i)=>`<li data-n="${i}" class="${u.rank===1?'first':''}" style="--w:${Math.round(u.v/top*100)}%"><i>${shape(u.rank===1?'sunny':u.rank===2?'clover':u.rank===3?'pentagon':'circle')}<b>${u.rank}</b></i><span>${esc(u.name)}</span><strong>${u.v}<small>${unit(d)}</small></strong></li>`).join('')}</ol>
      <div class="acts"><button type="button" data-close>閉じる</button></div>`);
    // 下の順位から出し、1位の前だけ長くためる
    let t=350;
    for(let i=l.length-1;i>=0;i--){
      if(calm())t=0;else if(i===0&&l.length>1)t+=500;
      after(t,()=>{e.querySelector(`[data-n="${i}"]`).classList.add('on');if(i===0){playSE('last',.8);chime();}else playSE('reveal',.7);});
      t+=380;
    }
  }

  // ── 右上の「話す人」と「ランキング」 ──（登録や順位の決め方は、ホームの「設定 → 演出」）
  function who(){
    const b=$('who');if(!b)return;
    const d=data();b.hidden=!d.users.length;
    b.lastElementChild.innerHTML=`<option value="">話す人を選ぶ</option>`+d.users.map(u=>`<option value="${esc(u.id)}"${u.id===d.now?' selected':''}>${esc(u.name)}</option>`).join('');
    $('btn-rank').hidden=!d.users.some(u=>u.show!==false);
  }
  function mount(){
    const s=document.createElement('section');s.id='score';s.hidden=true;s.setAttribute('role','dialog');s.setAttribute('aria-modal','true');s.setAttribute('aria-labelledby','score-title');document.body.append(s);
    s.addEventListener('click',e=>{if(e.target.closest('[data-close]'))close();else if(e.target.closest('[data-rank]'))showRank();});
    addEventListener('keydown',e=>{if(e.key==='Escape')close();});
    const l=document.createElement('label');l.id='who';l.innerHTML=shape('clover')+'<select aria-label="話す人"></select>';
    l.lastElementChild.onchange=e=>{const d=data();d.now=e.target.value||null;save(d);};
    const k=document.createElement('button');k.type='button';k.id='btn-rank';k.setAttribute('aria-label','ランキング');k.title='ランキング';k.innerHTML=icon('list');k.onclick=showRank;
    $('settings-link').before(k,l);who();
    addEventListener('storage',e=>{if(e.key===KEY)who();}); // 別の画面のホームで変えたら、すぐに反映する
    const f=document.createElement('button');f.type='button';f.id='btn-final';f.innerHTML=icon('list')+'結果発表';f.onclick=announce;$('ui').append(f);
  }
  return {mount,start,fix,usesPoints,pointOf};
})();
