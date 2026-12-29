/* ダイスのデッキ：名前と、振るものの組み合わせ。最大15個。tvmagnet-dice-decks に {list:[{name,roll}],at:選んでいる番号} で保存する。
   roll は TRPG の書き方：2d6+3、1d100<=65、1d20+1d4>=15。「お題」は、共有するお題を面に書いたサイコロ1つ。
   ページに出す読み込み用の文章も、1行に1つの「名前: 式」 */
window.Decks=(function(){
  const KEY='tvmagnet-dice-decks',MAX=15,DICE=10,LEN=16,SIDES=[...Array.from({length:19},(_,i)=>i+2),100];
  const SAMPLE=[['判定','2d6'],['攻撃','1d20+3'],['ダメージ','2d6+1d4+2'],['技能','1d100<=50'],['コイントス','1d2'],['お題','お題']].map(([name,roll])=>({name,roll}));
  const norm=s=>String(s).normalize('NFKC').toLowerCase().replace(/\s+/g,'').replace(/[−–—‐]/g,'-').replace(/[≤≦]|=<|以下/g,'<=').replace(/[≥≧]|=>|以上/g,'>=').replace(/面体?/g,'');
  /* 式 → {item} か {dice:[{n,c,neg}],mod,goal:{op,v}|null}。読めないときは {error} */
  function parse(src){
    const s=norm(src);if(!s)return{error:'何を振るか書いてありません'};if(/^(?:1d)?お題$/.test(s))return{item:true,dice:[],mod:0,goal:null};
    const m=/^(.*?)(?:(<=|>=)(\d{1,4}))?$/.exec(s),dice=[];let mod=0,rest=m[1];if(!rest)return{error:'何を振るか書いてありません'};
    while(rest){
      const t=/^([+-]?)(?:(\d*)d(\d+)|(\d{1,4}))(?=[+-]|$)/.exec(rest);if(!t||(!t[1]&&rest!==m[1]))return{error:`「${rest}」が読めません`};rest=rest.slice(t[0].length);const neg=t[1]==='-';
      if(t[3]){const n=+t[3],c=t[2]===''?1:+t[2];if(!SIDES.includes(n))return{error:`${n}面はありません（2〜20面と100面）`};if(c<1)return{error:'個数は1以上にしてください'};const o=dice.find(d=>d.n===n&&d.neg===neg);o?o.c+=c:dice.push({n,c,neg});}
      else mod+=(neg?-1:1)*t[4];
    }
    if(!dice.length)return{error:'ダイスがありません（例：2d6）'};
    if(bodies(dice)>DICE)return{error:`一度に投げられるのは${DICE}個までです（100面は2個と数えます）`};
    return{dice,mod,goal:m[2]?{op:m[2],v:+m[3]}:null};
  }
  const bodies=dice=>dice.reduce((a,d)=>a+d.c*(d.n===100?2:1),0);
  const text=r=>r.item?'お題':r.dice.map((d,i)=>`${d.neg?'-':i?'+':''}${d.c}d${d.n}`).join('')+(r.mod?(r.mod>0?'+':'')+r.mod:'')+(r.goal?r.goal.op+r.goal.v:'');
  /* 画面に出す書き方 */
  const show=roll=>roll.replace('<=',' ≦').replace('>=',' ≧').replace(/-/g,'−');
  const coin=r=>!r.item&&r.dice.length===1&&r.dice[0].n===2&&!r.dice[0].neg&&!r.mod&&!r.goal; // 表・裏で読む
  /* 判定：'crit'（クリティカル）'fumble'（ファンブル）'ok'（成功）'ng'（失敗）、判定がなければ null。V=式の順の、1つずつの出目、sum=合計
     特別な目を見るのは、100面1個（1〜5 と 96〜100）、20面1個（1 と 20）、目標のある 6面2個だけの式（ゾロ目の 2 と 12）。100面は、目標がないと表を引くことが多いので見ない。
     「以下で成功」のときは小さい目が、ほかは大きい目がクリティカル。修正や目標の値より優先する */
  function judge(r,V,sum){
    if(r.item)return null;const low=r.goal?.op==='<=',one=n=>{let i=0;for(const d of r.dice){if(d.n===n&&d.c===1&&!d.neg)return V[i];i+=d.c;}return null;},d100=r.goal?one(100):null,d20=one(20);
    let edge=0;if(d100!=null)edge=d100<=5?-1:d100>=96?1:0;else if(d20!=null)edge=d20===1?-1:d20===20?1:0;else if(r.goal&&r.dice.length===1&&r.dice[0].n===6&&r.dice[0].c===2&&!r.dice[0].neg){const s=V[0]+V[1];edge=s===2?-1:s===12?1:0;}
    if(edge)return edge<0===low?'crit':'fumble';
    return r.goal?(low?sum<=r.goal.v:sum>=r.goal.v)?'ok':'ng':null;
  }
  const name=s=>[...String(s).trim()].slice(0,LEN).join('');
  function load(){
    let d=null;try{d=JSON.parse(localStorage.getItem(KEY));}catch{}
    const list=(Array.isArray(d?.list)?d.list:[]).filter(x=>x&&!parse(x.roll).error).slice(0,MAX).map(x=>({name:name(x.name||''),roll:text(parse(x.roll))}));
    return{list:list.length?list:SAMPLE.map(x=>({...x})),at:Math.min(Math.max(0,Math.round(d?.at)||0),(list.length||SAMPLE.length)-1)};
  }
  /* 自分で作った卓があるか（見本のままなら、ない） */
  const made=d=>JSON.stringify(d.list)!==JSON.stringify(SAMPLE);
  const save=d=>{try{localStorage.setItem(KEY,JSON.stringify(d));return true;}catch{return false;}};
  /* 文章 → デッキの一覧。読めない行があれば errors に入れる */
  function read(src){
    const list=[],errors=[];
    src.split(/\r?\n/).forEach((l,i)=>{
      const s=l.replace(/^\s*(?:[-*・●•]\s+|\d{1,2}[.．)）]\s*)/,'').trim();if(!s||/^(```|#)/.test(s))return;
      const m=/^(.*?)\s*[:：]\s*(.+)$/.exec(s),roll=m?m[2]:s,r=parse(roll);
      if(r.error)errors.push(`${i+1}行目：${r.error}`);else list.push({name:name(m?m[1]:text(r)),roll:text(r)});
    });
    if(!list.length&&!errors.length)errors.push('デッキが書いてありません');if(list.length>MAX)errors.push(`デッキは${MAX}個までです（いま${list.length}個）`);
    return{list,errors};
  }
  const write=list=>list.map(d=>`${d.name||d.roll}: ${d.roll}`).join('\n');
  const PROMPT=`TRPGなどで使うダイスロールの一覧を作ってください。まず「どんなゲームか」「どんなキャラクターや場面か」を1回だけ聞き、答えをもらったら、下の形で全部を1つのコードブロックに書いてください。

# 形
- 1行に1つ、「名前: 式」と書きます。最大${MAX}行です。名前は${LEN}文字以内で、「:」は使いません。
- 式の例： 2d6 ／ 1d20+3 ／ 2d6+1d4-1 ／ 1d100<=65（65以下で成功） ／ 1d20+5>=15（15以上で成功） ／ お題（登録したお題から1つ選ぶ）
- 使える面の数は、2〜20と100です。1つの式で投げるのは合計${DICE}個までで、100面は2個と数えます。
- 説明、見出し、かっこ書きは、コードブロックの中に書きません。

# 見本
${write(SAMPLE)}`;
  return{KEY,MAX,DICE,LEN,SIDES,SAMPLE,PROMPT,parse,text,show,coin,judge,bodies,made,load,save,read,write};
})();
