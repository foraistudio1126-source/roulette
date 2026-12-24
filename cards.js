/* 設定「内容」のカード。登録した項目を1枚ずつのカードで見せ、別のカードと「矛盾」「関連」で結ぶ。
   home.html と home-original.html の両方で使う（S / currentPlate / saveSettings などは各ページのもの）。
   結びつきはお題の文字で覚える: S.conflicts（矛盾）と S.relations（関連）に [[A,B],...] */
const TVCards=(function(){
  const TYPES=['atari','futsuu','hazure'],NAMES={atari:'あたり',futsuu:'普通',hazure:'外れ'};
  const KINDS={
    conflicts:{name:'矛盾',note:'選んだカードとは、同じ回に出ないようにします。'},
    relations:{name:'関連',note:'つながりのあるカードとして記録します。いまは抽選には影響しません。'}
  };
  const $=id=>document.getElementById(id);
  const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
  /* 「お題 > 難しい版」を分ける。結びつきはお題のほうで持つ */
  const split=raw=>{const m=/^(.+?)\s+[>＞]\s+(.+)$/.exec(raw);return m?{text:m[1],hard:m[2]}:{text:raw,hard:''};};

  // ── 結びつき ──
  const has=(kind,a,b)=>(S[kind]||[]).some(([x,y])=>(x===a&&y===b)||(x===b&&y===a));
  const without=(kind,a,b)=>(S[kind]||[]).filter(([x,y])=>!((x===a&&y===b)||(x===b&&y===a)));
  const partners=(kind,t)=>(S[kind]||[]).filter(p=>p.includes(t)).map(([x,y])=>x===t?y:x);
  function toggle(kind,a,b){
    if(has(kind,a,b)) S[kind]=without(kind,a,b);
    else{
      // 同じ2枚が矛盾と関連の両方になることはない
      const other=kind==='conflicts'?'relations':'conflicts';
      S[other]=without(other,a,b);
      S[kind]=[...(S[kind]||[]),[a,b]];
    }
  }
  /* お題の文字が変わったとき、結びつきも引き継ぐ */
  function renameLinks(from,to){
    if(from===to) return;
    const still=allTexts().has(from);
    Object.keys(KINDS).forEach(k=>{
      const moved=(S[k]||[]).map(p=>p.map(t=>t===from?to:t)).filter(([x,y])=>x!==y);
      S[k]=still?[...(S[k]||[]),...moved.filter(([x,y])=>!has(k,x,y))]:moved;
    });
  }

  // ── 選べるカード ──
  function plateCards(pl){
    if(pl.timerMode) return [...new Map((pl.timerEntries||[]).map(e=>[`${e.seconds}秒`,{text:`${e.seconds}秒`,type:e.type||'futsuu'}])).values()];
    return TYPES.flatMap(type=>(pl[type]||[]).map(raw=>({text:split(raw).text,type})));
  }
  const allTexts=()=>new Set(S.plates.filter(pl=>pl.shareWith==null).flatMap(plateCards).map(c=>c.text));
  /* 同じプレートの項目は同時に出ないので外す（ほかのプレートと共有しているときは出る） */
  function groups(self){
    return S.plates.map((pl,i)=>({pl,i})).filter(({pl,i})=>pl.shareWith==null&&(i!==currentPlate||S.plates.some(p=>p.shareWith===i)))
      .map(({pl,i})=>({title:pl.genre||`プレート${i+1}`,cards:plateCards(pl).filter(c=>c.text!==self)})).filter(g=>g.cards.length);
  }

  // ── カードの一覧 ──
  const editing=new Set(); // 文字でまとめて編集中の種別
  let shownPlate=-1;
  TYPES.forEach(type=>{
    const ta=$('ta-'+type),btn=ta.parentElement.querySelector('.import-btn');
    const list=document.createElement('div');list.className='tvc-list';list.id='cards-'+type;
    const edit=document.createElement('button');edit.type='button';edit.className='tvc-edit';edit.textContent='まとめて編集・追加';
    edit.onclick=()=>{editing.add(type);render();ta.focus();};
    btn.after(list,edit);
    list.onclick=e=>{const c=e.target.closest('.tvc-card');if(c)open(type,Number(c.dataset.i));};
  });
  function render(){
    if(shownPlate!==currentPlate){editing.clear();shownPlate=currentPlate;}
    const known=allTexts();
    TYPES.forEach(type=>{
      const items=S.plates[currentPlate][type]||[];
      $('ta-'+type).closest('.import-box').classList.toggle('tvc-on',items.length>0&&!editing.has(type));
      $('cards-'+type).innerHTML=items.map((raw,i)=>{
        const {text,hard}=split(raw);
        const tags=Object.keys(KINDS).map(k=>{const n=partners(k,text).filter(t=>known.has(t)).length;return n?`<span class="tvc-tag ${k}">${KINDS[k].name} ${n}</span>`:'';}).join('');
        return `<button type="button" class="tvc-card" data-i="${i}"><span class="tvc-text">${esc(text)}</span>${hard?`<span class="tvc-hard">難しい版：${esc(hard)}</span>`:''}${tags?`<span class="tvc-tags">${tags}</span>`:''}</button>`;
      }).join('');
    });
  }
  /* 「登録」で文字からカードにする。同じ行の書き換えは、名前の変更とみなす */
  function imported(type,before){
    const now=(S.plates[currentPlate][type]||[]).map(r=>split(r).text),old=(before||[]).map(r=>split(r).text);
    old.forEach((t,i)=>{if(now[i]&&t!==now[i]&&!now.includes(t)&&!old.includes(now[i])) renameLinks(t,now[i]);});
    editing.delete(type);
  }

  // ── 1枚の編集画面 ──
  const dlg=document.createElement('dialog');dlg.id='tvc-dialog';dlg.setAttribute('aria-labelledby','tvc-title');
  document.body.append(dlg);
  let cur=null,kind='conflicts';
  dlg.innerHTML=`<header><h2 id="tvc-title"></h2><button type="button" class="tvc-x" aria-label="閉じる">✕</button></header>
    <div class="tvc-name"><input id="tvc-input" aria-label="カードの内容"><button type="button" id="tvc-del">削除</button></div>
    <div class="tvc-seg" role="group" aria-label="結びつきの種類">${Object.keys(KINDS).map(k=>`<button type="button" data-kind="${k}"></button>`).join('')}</div>
    <p id="tvc-note"></p>
    <div id="tvc-linked"></div>
    <input id="tvc-find" type="search" placeholder="カードを探す" aria-label="カードを探す">
    <div id="tvc-pick"></div>
    <footer><button type="button" id="tvc-done">完了</button></footer>`;
  const raw=()=>S.plates[currentPlate][cur.type][cur.i],self=()=>split(raw()).text;
  function open(type,i){
    cur={type,i};kind='conflicts';
    $('tvc-title').textContent=`${S.plates[currentPlate].genre||`プレート${currentPlate+1}`}・${NAMES[type]}`;
    $('tvc-input').value=raw();$('tvc-find').value='';
    draw();dlg.showModal();$('tvc-pick').scrollTop=0;
    dlg.querySelector('[data-kind=conflicts]').focus();
  }
  function draw(){
    const me=self(),known=allTexts(),linked=partners(kind,me).filter(t=>known.has(t)),other=kind==='conflicts'?'relations':'conflicts';
    dlg.querySelectorAll('[data-kind]').forEach(b=>{
      const n=partners(b.dataset.kind,me).filter(t=>known.has(t)).length;
      b.textContent=KINDS[b.dataset.kind].name+(n?` ${n}`:'');b.setAttribute('aria-pressed',b.dataset.kind===kind);
    });
    $('tvc-note').textContent=KINDS[kind].note;
    $('tvc-linked').innerHTML=linked.map(t=>`<button type="button" class="tvc-chip ${kind}" data-t="${esc(t)}" aria-label="${esc(t)}の${KINDS[kind].name}を外す">${esc(t)}<span>✕</span></button>`).join('');
    const q=$('tvc-find').value.trim(),gs=groups(me),pick=$('tvc-pick'),top=pick.scrollTop;
    const html=gs.map(g=>{
      const cs=g.cards.filter(c=>!q||c.text.includes(q)||g.title.includes(q));
      return cs.length?`<h3>${esc(g.title)}</h3><div class="tvc-row">${cs.map(c=>`<button type="button" class="tvc-opt" data-t="${esc(c.text)}" aria-pressed="${has(kind,me,c.text)}"><span class="tvc-text">${esc(c.text)}</span><small>${NAMES[c.type]}${has(other,me,c.text)?`・${KINDS[other].name}に設定中`:''}</small></button>`).join('')}</div>`:'';
    }).join('');
    pick.innerHTML=html||`<p class="tvc-empty">${gs.length?'見つかりません。':'ほかのプレートに項目を登録すると、ここから選べます。'}</p>`;
    pick.scrollTop=top;
  }
  function commit(){saveSettings(S);draw();render();}
  function rename(){
    const v=$('tvc-input').value.trim(),from=self();
    if(!v){$('tvc-input').value=raw();return;}
    if(v===raw()) return;
    S.plates[currentPlate][cur.type][cur.i]=v;
    renameLinks(from,split(v).text);
    $('ta-'+cur.type).value=S.plates[currentPlate][cur.type].join('\n');
    commit();
  }
  $('tvc-input').onchange=rename;
  $('tvc-input').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing) e.target.blur();};
  $('tvc-find').oninput=draw;
  $('tvc-del').onclick=()=>{
    S.plates[currentPlate][cur.type].splice(cur.i,1);
    saveSettings(S);dlg.close();selectPlate(currentPlate);
  };
  $('tvc-done').onclick=dlg.querySelector('.tvc-x').onclick=()=>dlg.close();
  dlg.addEventListener('click',e=>{
    if(e.target===dlg){dlg.close();return;} // 外側を押したら閉じる
    const k=e.target.closest('[data-kind]'),t=e.target.closest('[data-t]');
    if(k){kind=k.dataset.kind;draw();}
    if(t){
      const v=t.dataset.t,from=t.closest('#tvc-pick')?'tvc-pick':'tvc-find';
      toggle(kind,self(),v);commit();
      // 描き直したあとも、キーボードの位置を保つ
      ([...$('tvc-pick').querySelectorAll('[data-t]')].find(b=>from==='tvc-pick'&&b.dataset.t===v)||$('tvc-find')).focus({preventScroll:true});
    }
  });
  const fit=()=>dlg.style.setProperty('--u',(innerWidth<960?16:Math.max(13,22*Math.min(innerWidth/1920,innerHeight/1080)))+'px');
  fit();addEventListener('resize',fit);
  return {render,imported};
})();
