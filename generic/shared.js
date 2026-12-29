/* 汎用ルーレットで共有するもの。お題は ホームの2ページ目（home.html#more）の「設定」で決め、ダーツ・シンプル・サイコロが使う。
   人は、磁石のルーレットの名簿（tvmagnet-ranking の users）をそのまま読む。ここでは変えない */
window.Shared=(function(){
  const KEY='tvmagnet-topics',PEOPLE='tvmagnet-ranking',MIN=2,MAX=20,LEN=24;
  const SAMPLE=['焼肉','寿司','ラーメン','カレー','餃子','パスタ','天ぷら','ハンバーグ','うどん','オムライス','とんかつ','お好み焼き','うなぎ','そば','たこ焼き','ステーキ','天丼','焼き鳥','親子丼','ピザ'];
  const read=k=>{try{return JSON.parse(localStorage.getItem(k));}catch{return null;}},clean=l=>(Array.isArray(l)?l:[]).filter(x=>typeof x==='string'&&x.trim()).map(x=>[...x.trim()].slice(0,LEN).join(''));
  /* 1行に1つの文章 → お題。行の先頭の「-」「・」「1.」などは取る */
  const parse=t=>[...new Set(clean(t.split(/\r?\n/).filter(s=>!/^\s*```/.test(s)).map(s=>s.replace(/^\s*(?:[-*・●•]\s*|\d{1,2}\s*[.．)）、:：]\s*)/,''))))];
  const saved=()=>{const l=clean(read(KEY)?.list).slice(0,MAX);return l.length>=MIN?l:null;};
  const save=l=>{try{l.length?localStorage.setItem(KEY,JSON.stringify({list:l.slice(0,MAX)})):localStorage.removeItem(KEY);return true;}catch{return false;}};
  const topics=()=>saved()||SAMPLE;
  /* 操作盤の「項目数」。お題を決めてあれば、入るだけ全部を使う */
  const count=(min,max,value)=>{const l=saved(),m=Math.min(max,topics().length);return{min,max:m,value:l?m:Math.min(value,m)};};
  const people=()=>{const u=read(PEOPLE)?.users;return(Array.isArray(u)?u:[]).filter(p=>p&&typeof p.name==='string'&&p.name.trim()).slice(0,16).map(p=>({id:p.id,name:p.name.trim()}));};
  return{MIN,MAX,LEN,SAMPLE,parse,saved,save,topics,count,people};
})();
