/* 磁浮・磁遊・磁台の画面の「設定」。磁砲と同じく、デザインごとに背景を4種類から選べる。
   「自動」は、1回終わるごとに次の背景へ切り替わる。選んだものは tvmagnet-look@float などに、デザインごとに保存する。
   見本の絵は kit/look/（node tools/look-shots.js で撮り直す） */
const $=id=>document.getElementById(id),G=window.TVGame,KEY=G.key('tvmagnet-look'),FLAT=document.documentElement.dataset.dim==='2',D=(G.id==='float'?window.TVDesign.get():'original')+(FLAT?'-2':'');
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
const KEYS=[['スペース','SPIN・もう一度'],['T','タイマー開始・停止'],['Enter','結果発表'],['R','ランキング'],['Esc','閉じる'],['H','ボタンの非表示・表示']];

/* いちばん奥の絵。x は画像の URL か、1920×1080 に描く関数。null なら消す。base はページの地の色 */
export function drop(x,base){
  const e=$('drop');e.replaceChildren();e.style.backgroundImage=typeof x==='string'?`url(${x})`:'';
  if(typeof x==='function'){const c=document.createElement('canvas');c.width=1920;c.height=1080;x(c.getContext('2d'));e.append(c);}
  document.documentElement.style.setProperty('--bg',base||''); // 空にすると、デザインの元の色に戻る
}

/* dress(name): 背景を変える */
export function look(dress){
  const all=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{};}catch{return {};}},one=v=>LIST.some(([k])=>k===v)?v:LIST[0][0];
  let {v,auto}=all()[D]||{};v=one(v);auto=!!auto;
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({...all(),[D]:{v,auto}}));}catch{}};
  const th=k=>`kit/look/${G.id}-${D}-${k}.webp`,open=$('to-set');
  document.body.insertAdjacentHTML('beforeend',`<section id="look" role="dialog" aria-labelledby="look-t" hidden>
    <header><h2 id="look-t">設定</h2><button type="button" id="look-x">閉じる</button></header>
    <div class="in"><fieldset><legend>背景</legend><div class="bgs">
      <label class="auto"><input type="radio" name="look" value="auto"><i>${LIST.map(([k],i)=>`<b data-bg="${th(k)}" data-x="${i*100/3}"></b>`).join('')}</i><span>自動</span></label>
      ${LIST.map(([k,t])=>`<label><input type="radio" name="look" value="${k}"><i><b data-bg="${th(k)}"></b></i><span>${t}</span></label>`).join('')}
    </div></fieldset><p>「自動」は、1回終わるごとに次の背景へ切り替わります。</p>
    <a href="${window.TVShow.HOME}">演出・ランキングの設定（ホーム）</a>
    <dl>${KEYS.map(([k,t])=>`<dt>${k}</dt><dd>${t}</dd>`).join('')}</dl></div></section>`);
  const box=$('look');let byKey=false; // キーボードで開いたときだけ、閉じたあとに「設定」へ戻す（マウスのときに戻すと、次の Enter でまた開いてしまう）
  const show=()=>{
    box.querySelectorAll('[data-bg]').forEach(b=>{b.style.backgroundImage=`url(${b.dataset.bg})`;if(b.dataset.x){b.style.backgroundSize='400% 100%';b.style.backgroundPosition=`${b.dataset.x}% 0`;}}); // 絵は開いたときに読む
    box.querySelector(`[value="${auto?'auto':v}"]`).checked=true;box.hidden=false;open.setAttribute('aria-expanded',true);$('look-x').focus({preventScroll:true});
  };
  const close=back=>{if(box.hidden)return false;box.hidden=true;open.setAttribute('aria-expanded',false);if(back&&byKey)open.focus({preventScroll:true});else open.blur();return true;};
  open.onclick=e=>{if(!box.hidden){close(true);return;}byKey=e.detail===0;show();};$('look-x').onclick=()=>close(true);
  box.onchange=e=>{auto=e.target.value==='auto';if(!auto)v=e.target.value;save();dress(v);};
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('#look,#to-set'))close();});
  dress(v);
  return {close,inside:e=>!!e.target.closest?.('#look'),
    next(){if(!auto)return;v=LIST[(LIST.findIndex(([k])=>k===v)+1)%LIST.length][0];save();dress(v);}};
}
