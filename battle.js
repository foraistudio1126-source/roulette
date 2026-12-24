/* バトル（番組用）。登録した人が1人ずつ、決めたデザインのルーレットに出てくる。
   ホームの「設定 → バトル」で編集する。人の名簿は、ランキングと同じ tvmagnet-ranking の users を使う。
   localStorage の tvmagnet-battle に
   {turn, by, person:{人のid:デザイン}, order:[1番手のデザイン,...], run:{ids,at,designs}|null} の形で入る。写真は tvmagnet-photo に {人のid:画像}。
     turn : wheel=手番をルーレットで決める（battle-order.html）/ fixed=名簿の順
     by   : デザインの決め方 person=人ごと / order=順番ごと / random=ランダム / rest=すでに出たものを省いてランダム
     run  : 進行中のバトル。ids=出る順、at=今の人、designs=それぞれが使ったデザイン
   ルーレットは ?battle=番号 を付けて開くと、その番号の人の回になる */
window.TVBattle=(function(){
  const KEY='tvmagnet-battle',PHOTO='tvmagnet-photo',RANK='tvmagnet-ranking',AIR='tvmagnet-air',USERS=16;
  const DESIGNS=[['original','レガシー'],['hig','シンプル'],['m3','ポップ'],['steel','写実']],IDS=DESIGNS.map(d=>d[0]);
  const PAGE={original:'roulette.html?',hig:'roulette-design.html?design=hig&',m3:'roulette-design.html?design=m3&',steel:'roulette-steel.html?'};
  const HOME='home.html#settings-battle';
  const read=k=>{try{return JSON.parse(localStorage.getItem(k));}catch(e){return null;}};
  const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){return false;}};
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  const load=()=>{const p=read(KEY)||{};return {turn:p.turn==='fixed'?'fixed':'wheel',by:['order','random','rest'].includes(p.by)?p.by:'person',person:p.person||{},order:p.order||[],run:p.run?.ids?.length?p.run:null};};
  const edit=f=>{const b=load();f(b);write(KEY,b);return b;};
  const ranking=()=>Object.assign({users:[],now:null,by:null,log:[]},read(RANK));
  const editRank=f=>{const d=ranking();f(d);write(RANK,d);};
  const photos=()=>read(PHOTO)||{};
  const people=()=>{const p=photos();return ranking().users.map(u=>({id:u.id,name:u.name,photo:p[u.id]||''}));};
  /* 選んでいない人・順番は、ホームで選んでいるデザイン */
  const base=()=>{let d;try{d=localStorage.getItem('tvmagnet-design');}catch(e){}return IDS.includes(d)?d:'hig';};

  // ══ 進行 ══
  function design(b,i){
    const r=b.run;
    if(b.by==='person')return b.person[r.ids[i]]||base();
    if(b.by==='order')return b.order[i]||base();
    if(r.designs[i])return r.designs[i]; // 一度決まったら、開き直しても変えない
    let pool=IDS;
    if(b.by==='rest'){ // まだ出ていないものから。4つとも出たら、直前のもの以外からまた選ぶ
      const used=IDS.map(d=>r.designs.filter(x=>x===d).length),min=Math.min(...used);
      pool=IDS.filter((d,k)=>used[k]===min);if(pool.length>1)pool=pool.filter(d=>d!==r.designs[i-1]);
    }
    return pool[Math.floor(Math.random()*pool.length)];
  }
  /* i 番目から先で、名簿に残っている人（いなければ -1） */
  const seek=(r,i)=>{const has=new Set(ranking().users.map(u=>u.id));return r.ids.findIndex((id,k)=>k>=i&&has.has(id));};
  const line=ids=>edit(b=>{b.run={ids,at:0,designs:[]};});
  function go(i){
    const b=load(),k=b.run?seek(b.run,i):-1;
    if(k<0){edit(x=>{x.run=null;});location.href='home.html';return;}
    const d=design(b,k);b.run.at=k;b.run.designs[k]=d;write(KEY,b);
    location.href=PAGE[d]+'battle='+k;
  }
  function start(){
    const ids=ranking().users.map(u=>u.id);if(!ids.length)return;
    if(load().turn==='wheel'&&ids.length>1){location.href='battle-order.html';return;}
    line(ids);go(0);
  }

  // ══ ルーレットの画面 ══
  const root=document.documentElement,q=new URLSearchParams(location.search).get('battle');
  const on=q!==null&&/roulette/.test(location.pathname)&&enter();
  function enter(){
    const b=load(),i=Number(q),me=b.run&&people().find(p=>p.id===b.run.ids[i]);
    if(!me)return false;
    b.run.at=i;write(KEY,b);editRank(d=>{d.now=me.id;}); // 話す人は自動でこの人になる
    root.dataset.battle='';card(me,i);
    addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
    addEventListener('DOMContentLoaded',()=>nextButton(i));
    addEventListener('load',()=>{ // ボタンを隠していたら、次の人の画面でも隠す
      let air;try{air=sessionStorage.getItem(AIR);sessionStorage.removeItem(AIR);}catch(e){}
      if(air)document.querySelector('#btn-hide,#hide')?.click();
    });
    return true;
  }
  /* 登場の画面。押すとルーレットに進む */
  function card(me,i){
    const c=document.createElement('div');c.id='battle-card';c.dataset.d=/steel/.test(location.pathname)?'steel':/design/.test(location.pathname)?new URLSearchParams(location.search).get('design'):'original';
    c.setAttribute('role','dialog');c.setAttribute('aria-label',`${i+1}番手 ${me.name}`);c.tabIndex=-1;
    c.innerHTML=(me.photo?`<img src="${esc(me.photo)}" alt="">`:'')+`<div><p>${i+1}番手</p><h1>${esc(me.name)}</h1></div>`;
    root.append(c);
    const lock=v=>{if(document.body)document.body.inert=v;};
    const size=()=>{const h=c.querySelector('h1');h.style.fontSize='';const max=innerWidth*(me.photo&&innerWidth>innerHeight?.5:.88);if(h.scrollWidth>max)h.style.fontSize=parseFloat(getComputedStyle(h).fontSize)*max/h.scrollWidth+'px';};
    size();addEventListener('resize',size);document.fonts?.ready.then(size);
    addEventListener('DOMContentLoaded',()=>{if(c.isConnected){lock(true);c.focus({preventScroll:true});size();}});
    const close=()=>{removeEventListener('keydown',key,true);removeEventListener('resize',size);lock(false);c.classList.add('out');setTimeout(()=>c.remove(),350);};
    const key=e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||/^F\d+$/.test(e.key)||e.key.toLowerCase()==='n')return;
      e.preventDefault();e.stopImmediatePropagation();if(!e.repeat&&[' ','Enter','Escape'].includes(e.key))close();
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
    const wait=()=>busy||timerActive; // どのデザインにもある、回転中とタイマー中の印
    setInterval(()=>{b.disabled=wait();},200);
    b.onclick=()=>{
      if(wait())return;
      const c=document.body.classList;try{if(root.hasAttribute('data-hidden')||c.contains('chrome-off')||c.contains('bare'))sessionStorage.setItem(AIR,'1');}catch(e){}
      go(i+1);
    };
    document.querySelectorAll('a[href="home.html"]').forEach(a=>{a.href=HOME;});
  }

  // ══ ホームの「バトル」ページ ══
  let el=null,note='';
  const seg=(name,label,list,v)=>`<div class="tvs-seg" role="radiogroup" aria-label="${label}">${list.map(([k,t])=>`<label><input type="radio" name="tvb-${name}" value="${k}"${k===v?' checked':''}><span>${t}</span></label>`).join('')}</div>`;
  const pick=(name,label,v,more='')=>`<select name="tvb-${name}" aria-label="${esc(label)}"${more}>${DESIGNS.map(([k,t])=>`<option value="${k}"${k===v?' selected':''}>${t}</option>`).join('')}</select>`;
  function draw(){
    if(!el)return;
    const b=load(),list=people(),r=b.run,k=r?seek(r,r.at):-1,cam=window.TVDesign?.icon('person')||'';
    el.innerHTML=`
      <div class="tvb-go">${k>=0?`<button type="button" class="tvs-btn main" data-act="resume">続きから　${k+1}番手 ${esc(list.find(p=>p.id===r.ids[k]).name)}</button><button type="button" class="tvs-btn" data-act="start">最初から</button>`
        :`<button type="button" class="tvs-btn main" data-act="start"${list.length?'':' disabled'}>開始</button>`}</div>
      <div>
      <section><h3>手番</h3><div class="tvs-row">${seg('turn','手番の決め方',[['wheel','ルーレットで決める'],['fixed','固定']],b.turn)}</div></section>
      <section><h3>デザイン</h3><div class="tvs-row">${seg('by','デザインの決め方',[['person','人ごと'],['order','順番ごと'],['random','ランダム'],['rest','出たものを省いてランダム']],b.by)}</div>
        ${b.by==='order'?list.map((p,i)=>`<div class="tvs-row"><div><b>${i+1}番手</b></div>${pick('order',`${i+1}番手のデザイン`,b.order[i]||base(),` data-i="${i}"`)}</div>`).join(''):''}</section>
      </div><div>
      <section><h3>人</h3>
        ${list.map((p,i)=>`<div class="tvs-row tvb-p" data-u="${esc(p.id)}"><span class="tvb-photo"><label>${p.photo?`<img src="${esc(p.photo)}" alt="">`:cam+'<span>写真</span>'}<input type="file" name="tvb-photo" accept="image/*" aria-label="${esc(p.name)}の写真"></label>${p.photo?`<button type="button" data-act="nophoto" aria-label="${esc(p.name)}の写真を消す">×</button>`:''}</span>
          <input type="text" name="tvb-name" maxlength="12" value="${esc(p.name)}" aria-label="名前">
          ${b.by==='person'?pick('person',p.name+'のデザイン',b.person[p.id]||base()):''}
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
    edit(b=>{if(k==='person')b.person[id]=t.value;else if(k==='order')b.order[t.dataset.i]=t.value;else b[k]=t.value;});
    if(k==='turn'||k==='by'){draw();el.querySelector(`[name="${t.name}"][value="${t.value}"]`).focus({preventScroll:true});}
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
  return {on,mount,draw,people,line,go,HOME};
})();
