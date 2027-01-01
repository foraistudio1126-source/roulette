/* いまのルーレット。設定は4つのルーレットで別々に保存する。design.js より先に読み込む。
   磁砲（jihou）は以前からの名前のまま、ほかは名前の後ろに @float などを付ける。
   ホームは home.html?r=float のように、磁浮などのページは <html data-game="float"> で決まる */
(function(){
  const NAMES={jihou:'磁砲',float:'磁浮',play:'磁遊',stage:'磁台'},root=document.documentElement;
  const q=new URLSearchParams(location.search).get('r');
  // 設定を直接開く以前のリンク（home.html#settings）は磁砲。どれでもないときは、ルーレットを選ぶ画面
  const id=root.dataset.game||(NAMES[q]?q:location.hash.startsWith('#settings')?'jihou':'');
  root.dataset.game=id||'none';
  // single: 1人に1つだけ決めるルーレット。プレートは 制限型・クリア型のデッキと時間型に分け、枚数の上限は無い（plate-types.js）
  window.TVGame={id,name:NAMES[id]||'',multi:id==='play'||id==='stage',single:id==='float'||id==='play',links:id==='jihou'||id==='stage',
    key:n=>id&&id!=='jihou'?`${n}@${id}`:n,
    flat:root.dataset.view==='2d', // 磁台（stage-2d.html）と磁遊の二次元
    PEOPLE:['1番','2番','3番','4番'],MIN:2,MAX:6};
})();
