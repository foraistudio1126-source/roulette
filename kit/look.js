/* 磁浮・磁遊・磁台の画面の「設定」。磁砲と同じく、デザインごとに背景を4種類から選べる。
   「自動」は、1回終わるごとに次の背景へ切り替わる。選んだものは tvmagnet-look@float などに、デザインごとに保存する。
   見本の絵は kit/look/（node tools/look-shots.js で撮り直す） */
const $=id=>document.getElementById(id),G=window.TVGame,KEY=G.key('tvmagnet-look'),FLAT=G.id==='float'&&document.documentElement.dataset.dim==='2',D=(window.TVDesign?.get()||'original')+(FLAT?'-2':'');
/* 名前は磁砲とそろえる。最初のものが初期値。-2 は磁浮の二次元で、初期値も磁砲とそろえる */
export const LIST={
  original:[['plain','元の背景'],['sand','砂鉄'],['studio','スタジオ'],['aurora','オーロラ']],
  hig:[['none','なし'],['aurora','極光'],['dust','砂鉄'],['poles','二極']],
  m3:[['shapes','シェイプ'],['cookie','クッキーの波紋'],['poles','二極の色面'],['none','なし']],
  'original-2':[['sand','砂鉄（塔・鎖はスタジオ）'],['studio','スタジオ'],['aurora','オーロラ'],['plain','元の背景']],
  'hig-2':[['aurora','極光'],['dust','砂鉄'],['poles','二極'],['none','なし']],
  'm3-2':[['cookie','クッキーの波紋'],['poles','二極の色面'],['shapes','シェイプ'],['none','なし']],
  'steel-2':[['iron','鉄板'],['rust','赤錆'],['paint','緑の塗装'],['furnace','溶鉱炉']],
  steel:[['iron','鉄板'],['rust','赤錆'],['paint','緑の塗装'],['furnace','溶鉱炉']]
}[D];
if(G.id==='play'&&G.flat&&D==='original')LIST.unshift(LIST.pop()); // 磁遊の二次元・レガシーは、オーロラが初期値（battle.js の skinOf も同じ）
const KEYS=[['スペース','SPIN・もう一度'],['T','タイマー開始・停止'],['Enter','結果発表'],['R','ランキング'],['N','次の人'],['Esc','閉じる'],['H','ボタンの非表示・表示']],B=window.TVBattle;
if(B?.on){KEYS.splice(3,2,...(B.group?[['1〜6',G.id==='play'?'順位を付ける・取り消す':'タイマーを始める']]:[]),['N',B.group?'次の回戦':'次の人']);}

/* いちばん奥の絵。x は画像の URL か、1920×1080 に描く関数。null なら消す。base はページの地の色 */
export function drop(x,base){
  const e=$('drop');e.replaceChildren();e.style.backgroundImage=typeof x==='string'?`url(${x})`:'';
  if(typeof x==='function'){const c=document.createElement('canvas');c.width=1920;c.height=1080;x(c.getContext('2d'));e.append(c);}
  document.documentElement.style.setProperty('--bg',base||''); // 空にすると、デザインの元の色に戻る
}

/* 「設定」の「見た目」。二次元と三次元を、読み込み直して切り替える。磁台はファイルが分かれているので、もう一方のページへ移る */
export const dimOpt=()=>({title:'見た目',name:'dim',items:[[2,'二次元','<rect x="3.500" y="6" width="17" height="12" rx="2"/>'],[3,'三次元','<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9"/>']],
  get:()=>document.documentElement.dataset.dim||(G.flat?2:3),set:v=>{
    if(G.id!=='stage'){location.replace(`?design=${window.TVDesign.get()}&dim=${v}#look`);return;}
    try{localStorage.setItem(G.key('tvmagnet-dim'),v);}catch{}location.replace(`stage${v==='2'?'-2d':''}.html?design=${window.TVDesign.get()}#look`);}});

/* paint(name): 背景を変える
   opts: 背景の上に足す項目。{title, name, items:[[値,名前,印（24×24 の SVG の中身）]], get()＝いまの値, set(値), note＝説明}。items が無ければ説明だけ。回している間は選べない */
export function look(paint,opts=[]){
  if(B?.on)opts=opts.filter(o=>o.name!=='dim'); // バトルでは、その回に決めた見た目のまま
  const dress=v=>{document.documentElement.dataset.back=v;paint(v);}; // data-back: 背景に合わせてボタンの色を変える（kit.css）
  const {design}=document.documentElement.dataset,mark=design==='hig'||design==='m3',ic=(n,c)=>window.TVDesign.icon(n,c),ck=design==='m3'?ic('check','ck'):''; // 磁砲と同じく、シンプルとポップの「閉じる」は×の印、ポップの選択中は✓にする
  const all=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{};}catch{return {};}},one=v=>LIST.some(([k])=>k===v)?v:LIST[0][0];
  const ME=!G.flat?D:D==='original'?'2d':'2d-'+D;let {v,auto}=all()[ME]||{};v=one(v);auto=!!auto;if(B?.on){v=one(B.skin);auto=false;} // バトルでは、その回に決めた背景のまま
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({...all(),[ME]:{v,auto}}));}catch{}};
  const th=k=>`kit/look/${G.id}${G.flat?'-2d':''}-${D}-${k}.webp`,open=$('to-set');
  document.body.insertAdjacentHTML('beforeend',`<section id="look" role="dialog" aria-labelledby="look-t" hidden>
    <header><h2 id="look-t">設定</h2><button type="button" id="look-x"${mark?` class="x" aria-label="閉じる">${ic('close')}`:'>閉じる'}</button></header>
    <div class="in">${opts.map(o=>`<fieldset class="op"><legend>${o.title}</legend>${o.items?`<div class="chips" data-n="${o.items.length}">${o.items.map(([k,t,d])=>`<label><input type="radio" name="${o.name}" value="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg><span>${t}</span></label>`).join('')}</div>`:''}${o.note?`<p>${o.note}</p>`:''}</fieldset>`).join('')}
    <fieldset><legend>背景</legend><div class="bgs">
      <label class="auto"><input type="radio" name="look" value="auto"><i>${LIST.map(([k],i)=>`<b data-bg="${th(k)}" data-x="${i*100/3}"></b>`).join('')}</i><span>自動</span>${ck}</label>
      ${LIST.map(([k,t])=>`<label><input type="radio" name="look" value="${k}"><i><b data-bg="${th(k)}"></b></i><span>${t}</span>${ck}</label>`).join('')}
    </div></fieldset><p>「自動」は、1回終わるごとに次の背景へ切り替わります。</p>
    <a href="${window.TVShow.HOME}">演出・ランキングの設定（ホーム）</a>
    <dl>${KEYS.map(([k,t])=>`<dt>${k}</dt><dd>${t}</dd>`).join('')}</dl><a class="cr" href="https://otologic.jp" target="_blank" rel="noopener">効果音: OtoLogic（CC BY 4.0）</a></div></section>`);
  const box=$('look');let byKey=false; // キーボードで開いたときだけ、閉じたあとに「設定」へ戻す（マウスのときに戻すと、次の Enter でまた開いてしまう）
  const show=()=>{
    box.querySelectorAll('[data-bg]').forEach(b=>{b.style.backgroundImage=`url(${b.dataset.bg})`;if(b.dataset.x){b.style.backgroundSize='400% 100%';b.style.backgroundPosition=`${b.dataset.x}% 0`;}}); // 絵は開いたときに読む
    box.querySelector(`[name=look][value="${auto?'auto':v}"]`).checked=true;opts.forEach(o=>{const e=o.items&&box.querySelector(`[name=${o.name}][value="${o.get()}"]`);if(e)e.checked=true;});box.hidden=false;open.setAttribute('aria-expanded',true);$('look-x').focus({preventScroll:true});
  };
  const close=back=>{if(box.hidden)return false;box.hidden=true;open.setAttribute('aria-expanded',false);if(back&&byKey)open.focus({preventScroll:true});else open.blur();return true;};
  open.onclick=e=>{if(!box.hidden){close(true);return;}byKey=e.detail===0;show();};$('look-x').onclick=()=>close(true);
  box.onchange=e=>{const o=opts.find(o=>o.name===e.target.name);if(o){o.set(e.target.value);return;}auto=e.target.value==='auto';if(!auto)v=e.target.value;save();dress(v);};
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('#look,#to-set'))close();});
  dress(v);
  if(location.hash==='#look'){history.replaceState(null,'',location.pathname+location.search);show();} // 選んだあとに読み込み直したときは、開いたままにする
  return {close,lock:on=>box.querySelectorAll('.op').forEach(e=>{e.disabled=on;}),inside:e=>!!e.target.closest?.('#look'),
    next(){if(!auto)return;v=LIST[(LIST.findIndex(([k])=>k===v)+1)%LIST.length][0];save();dress(v);}};
}
