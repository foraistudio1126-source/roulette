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
  const byOf=d=>d.by||(FXM3.get().clear.mode==='goal'?'ok':'pt');
  const total=(d,id)=>d.log.filter(l=>l.u===id).reduce((s,l)=>s+(byOf(d)==='ok'?l.ok===true:l.pts),0);
  const unit=d=>byOf(d)==='ok'?'回':'pt';

  // ── ポイント ──
  const usesPoints=c=>c.mode==='point'||(c.mode==='goal'&&c.by==='pt');
  /* お題ごとの点 → 元のお題の点（磁力反転で難しい版になったとき） → 種別の点 */
  function pointOf(pd,c){
    const {text,type}=pd.assignedItem,own=t=>Object.hasOwn(c.own,t)?c.own[t]:null;
    return own(text)??own(pd.allItems.find(i=>i.hard===text)?.text)??c.pts[type]??0;
  }
  /* 今回の集計。クリア型は押したら、制限型は押されずに終わったら得点になる */
  function tally(){
    const c=FXM3.get().clear;
    const items=plateData.filter(pd=>pd.box.dataset.judge!=null).map(pd=>{
      const k=pd.box.dataset.kind,on=pd.box.getAttribute('aria-pressed')==='true';
      return {k,text:pd.assignedItem.text,ok:k==='clear'?on:!on,pts:pointOf(pd,c)};
    });
    const sum=l=>l.reduce((s,i)=>s+i.pts,0),good=items.filter(i=>i.ok),r={c,items,done:good.length,all:items.length,pts:sum(good),max:sum(items),ok:null};
    if(c.mode==='goal')r.ok=c.by==='pt'?r.pts>=Math.min(c.needPt,r.max):r.done>=Math.min(c.need,r.all);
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
    const need=goal?(pt?`目標 ${Math.min(r.c.needPt,r.max)}pt`:`目標 ${Math.min(r.c.need,r.all)}つ`):'';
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

  // ── 右上の「話す人」 ──
  function who(){
    const b=$('who');if(!b)return;
    const d=data(),n=nameOf(d,d.now);b.hidden=!d.users.length;
    b.innerHTML=`${shape('clover')}<span>${n?esc(n):'話す人を選ぶ'}</span>`;b.setAttribute('aria-label',n?`話す人 ${n}`:'話す人を選ぶ');
  }

  // ── 設定の「ランキング」 ──
  const html=`
    <button type="button" class="wide" data-act="rank">ランキングを表示</button>
    <p class="note" id="rank-note"></p>
    <div class="box"><h4>ユーザー</h4><form class="add"><input type="text" id="user-name" maxlength="12" placeholder="名前" aria-label="追加するユーザーの名前" autocomplete="off"><button type="submit">${icon('plus')}追加</button></form>
      <div class="uhead" id="user-head"><span>話す人</span><span>表示</span></div><div id="users" role="radiogroup" aria-label="話す人"></div></div>
    <div class="box"><h4>順位の決め方</h4><div class="seg" role="radiogroup" aria-label="順位の決め方"><label><input type="radio" name="rank-by" value="pt">ポイント合計</label><label><input type="radio" name="rank-by" value="ok">達成した回数</label></div></div>
    <div class="last" id="rank-last"><span></span><button type="button" data-act="undo">取り消す</button></div>
    <button type="button" class="plain" data-act="wipe">記録をすべて消す</button>`;
  let pane;
  function sync(){
    document.documentElement.toggleAttribute('data-score',!!round&&FXM3.get().clear.mode!=='none');
    const d=data(),q=s=>pane.querySelector(s),hold=document.activeElement,key=pane.contains(hold)&&hold.closest('[data-id]')?[hold.closest('[data-id]').dataset.id,hold.dataset.f]:null;
    q('#users').innerHTML=d.users.map(u=>`<div class="user" data-id="${u.id}"><label class="now"><input type="radio" name="now" data-f="now"${u.id===d.now?' checked':''}>${icon('check')}<b>${esc(u.name)}</b><output>${total(d,u.id)}${unit(d)}</output></label><label class="row"><input type="checkbox" role="switch" name="user-show" data-f="show" aria-label="${esc(u.name)}をランキングに表示"${u.show!==false?' checked':''}><i></i></label><button type="button" data-act="del" data-f="del" aria-label="${esc(u.name)}を削除">${icon('close')}</button></div>`).join('');
    if(key)q(`[data-id="${key[0]}"] [data-f="${key[1]}"]`)?.focus({preventScroll:true});
    q('#user-head').hidden=!d.users.length;
    pane.querySelectorAll('[name=rank-by]').forEach(r=>{r.checked=r.value===byOf(d);});
    const shown=d.users.filter(u=>u.show!==false).length,l=d.log.at(-1);
    q('[data-act=rank]').disabled=!shown;
    q('#rank-note').textContent=!d.users.length?'ユーザーを追加して「話す人」を選ぶと、結果発表のたびに記録されます。':!shown?'「表示」がオンの人がいません。':shown>MAX?`画面に出るのは上位${MAX}人です。`:'';
    q('#rank-note').hidden=!q('#rank-note').textContent;
    q('#rank-last').hidden=!l;if(l)q('#rank-last span').textContent=`直前の記録：${nameOf(d,l.u)||'名前なし'}　${l.pts}pt${l.ok==null?'':l.ok?'・達成':'・未達成'}`;
    const w=q('[data-act=wipe]');w.hidden=!d.log.length;w.textContent='記録をすべて消す';delete w.dataset.sure;
  }
  const edit=fn=>{const d=data();fn(d);save(d);sync();};
  /* 消す操作は2回押しで確定 */
  function sure(b,text){
    if(b.dataset.sure)return true;
    const old=b.innerHTML;b.dataset.sure=1;b.innerHTML=text;setTimeout(()=>{if(b.isConnected&&b.dataset.sure){delete b.dataset.sure;b.innerHTML=old;}},3000);return false;
  }
  function bind(el){
    pane=el;pane.innerHTML=html;
    const s=document.createElement('section');s.id='score';s.hidden=true;s.setAttribute('role','dialog');s.setAttribute('aria-modal','true');s.setAttribute('aria-labelledby','score-title');document.body.append(s);
    s.addEventListener('click',e=>{if(e.target.closest('[data-close]'))close();else if(e.target.closest('[data-rank]'))showRank();});
    addEventListener('keydown',e=>{if(e.key==='Escape')close();});
    const b=document.createElement('button');b.type='button';b.id='who';$('settings-link').before(b);who();
    b.onclick=()=>{$('settings-link').click();FXM3.tab('rank');};
    const f=document.createElement('button');f.type='button';f.id='btn-final';f.innerHTML=icon('list')+'結果発表';f.onclick=announce;$('ui').append(f);
    pane.querySelector('.add').onsubmit=e=>{
      e.preventDefault();const i=$('user-name'),name=i.value.trim();if(!name)return;
      edit(d=>{const id='u'+Date.now().toString(36)+d.users.length;d.users.push({id,name,show:true});if(!d.now)d.now=id;});i.value='';i.focus();
    };
    pane.addEventListener('change',e=>{
      e.stopPropagation();
      const t=e.target,id=t.closest('[data-id]')?.dataset.id;
      if(t.name==='now')edit(d=>{d.now=id;});
      else if(t.name==='user-show')edit(d=>{d.users.find(u=>u.id===id).show=t.checked;});
      else if(t.name==='rank-by')edit(d=>{d.by=t.value;});
    });
    pane.addEventListener('click',e=>{
      const b=e.target.closest('[data-act]');if(!b)return;
      const act=b.dataset.act,id=b.closest('[data-id]')?.dataset.id;
      if(act==='rank'){$('fx-close').click();showRank();}
      else if(act==='undo')edit(d=>{d.log.pop();});
      else if(act==='wipe'){if(sure(b,'もう一度押すと、すべて消えます'))edit(d=>{d.log=[];});}
      else if(act==='del'&&sure(b,'消す'))edit(d=>{d.users=d.users.filter(u=>u.id!==id);d.log=d.log.filter(l=>l.u!==id);if(d.now===id)d.now=d.users[0]?.id||null;});
    });
  }
  return {bind,sync,start,fix,usesPoints,pointOf};
})();
