/* 小さい画面用の「ホームに戻る」。
   ルーレットは画面全体を縮めて表示するため、スマホでは画面内の戻るボタンが小さすぎて押せない。
   縮小の対象になる body の外（余白）に、縮まないボタンを出す */
(function(){
  if(document.getElementById('small-bar'))return; // HIG と Material 3 は controls.js が出す
  const a=document.createElement('a');
  a.id='back-small';a.href='home.html?r=jihou';
  a.style.cssText='position:fixed;z-index:300;display:none;align-items:center;height:52px;padding:0 22px;white-space:nowrap;text-decoration:none;'+
    'font:600 16px var(--font,Arial,sans-serif);color:var(--fg,#e0e0e0);background:var(--soft,#17233f);border:1px solid var(--ctl-line,#3388ff);border-radius:var(--r-btn,4px);';
  document.documentElement.appendChild(a);
  function place(){
    const s=Math.min(innerWidth/1920,innerHeight/1080),below=innerHeight-1080*s,side=innerWidth-1920*s;
    const under=below>=76;
    a.textContent=under?'← ホームに戻る':'← ホーム';
    a.style.padding=under?'0 22px':'0 14px';
    a.style.display=s<.5&&(under||side>=120)?'flex':'none';
    a.style.left=(under?12:1920*s+12)+'px';
    a.style.top=(under?1080*s+12:12)+'px';
  }
  place();addEventListener('resize',place);
})();
