/* ダイスのデッキ：名前と、振るものの組み合わせ。最大15個。tvmagnet-dice-decks に {list:[{name,roll}],at:選んでいる番号} で保存する。
   roll は TRPG の書き方：2d6+3、1d100<=65、1d20+1d4>=15、(2d6+3)*2、1d100/2。足す・引く・掛ける・割るとかっこが使え、割り算の端数は切り捨てる。「お題」は、共有するお題を面に書いたサイコロ1つ。
   ページに出す読み込み用の文章も、1行に1つの「名前: 式」 */
window.Decks=(function(){
  const KEY='tvmagnet-dice-decks',MAX=15,DICE=10,LEN=16,SIDES=[...Array.from({length:19},(_,i)=>i+2),100];
  const SAMPLE=[['判定','2d6'],['攻撃','1d20+3'],['ダメージ','2d6+1d4+2'],['技能','1d100<=50'],['コイントス','1d2'],['お題','お題']].map(([name,roll])=>({name,roll}));
  const norm=s=>String(s).normalize('NFKC').toLowerCase().replace(/\s+/g,'').replace(/[−–—‐ー]/g,'-').replace(/[×✕✖]|(?<=[\d)])x(?=[\d(])/g,'*').replace(/÷/g,'/').replace(/[≤≦]|=<|以下/g,'<=').replace(/[≥≧]|=>|以上/g,'>=').replace(/面体?/g,'');
  /* 式 → {item} か {terms,mod,dice,goal:{op,v}|null}。読めないときは {error}
     terms は足し引きする項：{n,c,neg}（ダイス）か {mul:[{op,f}],neg}（掛け算・割り算。f は 数・{n,c}・{terms,mod}＝かっこ）。mod は、ただの数の合計
     dice は、投げるダイスを式の順に並べたもの [{n,c,neg}]（neg＝引かれる側にある） */
  function parse(src){
    const s=norm(src);if(!s)return{error:'何を振るか書いてありません'};if(/^(?:1d)?お題$/.test(s))return{item:true,terms:[],dice:[],mod:0,goal:null};
    const [,left,op,right]=/^(.*?)(?:(<=|>=)(.*))?$/.exec(s);if(!left)return{error:'何を振るか書いてありません'};
    let at=0,x=left;const bad=m=>{throw{error:m};},unread=()=>bad(at<x.length?`「${x.slice(at)}」が読めません`:'式が途中で終わっています');
    const isDice=f=>f.n!==undefined,put=(S,t)=>{const o=isDice(t)&&S.terms.find(d=>isDice(d)&&d.n===t.n&&d.neg===t.neg);o?o.c+=t.c:S.terms.push(t);};
    function sum(){
      const S={terms:[],mod:0};let first=true;
      while(at<x.length&&x[at]!==')'){
        const neg=x[at]==='-';if('+-'.includes(x[at]))at++;else if(!first)unread();first=false;const f=product();
        if(typeof f==='number')S.mod+=neg?-f:f;else if(isDice(f))put(S,{n:f.n,c:f.c,neg});else if(f.mul)S.terms.push({mul:f.mul,neg});
        else{f.terms.forEach(t=>put(S,{...t,neg:t.neg!==neg}));S.mod+=neg?-f.mod:f.mod;} // かっこを外す
      }
      if(first)unread();return S;
    }
    function product(){
      let f=factor();
      while(x[at]==='*'||x[at]==='/'){
        const op=x[at++];let g=factor();if(g.mul)g={terms:[{mul:g.mul,neg:false}],mod:0}; // 右側のかっこは残す（切り捨ての順番が変わるため）
        if(op==='/'){if(typeof g!=='number')bad('割る数には、ダイスを使えません');if(g<1)bad('0以下の数では割れません');}
        f=typeof f==='number'&&typeof g==='number'?calc2(op,f,g):{mul:[...(f.mul||[{f}]),{op,f:g}]};
      }
      return f;
    }
    function factor(){
      if(x[at]==='('){
        at++;const S=sum();if(x[at]!==')')bad('かっこの数が合いません');at++;const [t]=S.terms;
        return!t?S.mod:S.terms.length===1&&!S.mod&&!t.neg?(isDice(t)?{n:t.n,c:t.c}:{mul:t.mul}):S;
      }
      const m=/^(?:(\d*)d(\d+)|(\d{1,4}))(?![\dd])/.exec(x.slice(at));if(!m)unread();at+=m[0].length;if(m[3])return+m[3];
      const n=+m[2],c=m[1]===''?1:+m[1];if(!SIDES.includes(n))bad(`${n}面はありません（2〜20面と100面）`);if(c<1)bad('個数は1以上にしてください');return{n,c};
    }
    const whole=src=>{x=src;at=0;const S=sum();if(at<x.length)x[at]===')'?bad('かっこの数が合いません'):unread();return S;};
    try{
      const S=whole(left),dice=[];const walk=(S,neg)=>S.terms.forEach(t=>isDice(t)?dice.push({n:t.n,c:t.c,neg:t.neg!==neg}):t.mul.forEach(({f})=>typeof f==='number'||(isDice(f)?dice.push({n:f.n,c:f.c,neg:t.neg!==neg}):walk(f,t.neg!==neg))));walk(S,false);
      if(!dice.length)return{error:'ダイスがありません（例：2d6）'};
      if(bodies(dice)>DICE)return{error:`一度に投げられるのは${DICE}個までです（100面は2個と数えます）`};
      let goal=null;if(op){const G=whole(right);if(G.terms.length)bad('目標の数には、ダイスを使えません');goal={op,v:G.mod};if(G.mod<0)bad('目標の数は、0以上にしてください');}
      const big=v=>typeof v==='number'?Math.abs(v)>9999:v&&typeof v==='object'&&Object.values(v).some(big);if(big([S,goal]))bad('数は9999までにしてください');
      return{...S,dice,goal};
    }catch(e){if(e.error)return e;throw e;}
  }
  const calc2=(op,a,b)=>op==='*'?a*b:Math.floor(a/b);
  /* 出目を式に入れて計算する。V=dice の順の、1つずつの出目 → {sum, parts:途中の式（3＋4、(3＋4)×2 など）, cut:割り算で端数を切り捨てたか} */
  function calc(r,V){
    let i=0,cut=false;const add=(o,neg,s)=>o+(neg?'−':o?'＋':'')+s,one=f=>{const L=V.slice(i,i+=f.c);return{v:L.reduce((a,b)=>a+b,0),L};};
    const sum=S=>{
      let v=S.mod,o='';
      for(const t of S.terms){
        if(t.n!==undefined){const {v:w,L}=one(t);v+=t.neg?-w:w;for(const y of L)o=add(o,t.neg,y);continue;}
        let w=0,s='';t.mul.forEach(({op,f},k)=>{let y,z;if(typeof f==='number'){y=f;z=f<0?`(−${-f})`:String(f);}else if(f.n!==undefined){const {v,L}=one(f);y=v;z=L.length>1?`(${L.join('＋')})`:String(v);}else{const a=sum(f);y=a.v;z=`(${a.o})`;}
          if(op==='/'&&w%y)cut=true;w=k?calc2(op,w,y):y;s+=k?(op==='*'?'×':'÷')+z:z;});
        v+=t.neg?-w:w;o=add(o,t.neg,s);
      }
      if(S.mod)o=add(o,S.mod<0,Math.abs(S.mod));return{v,o};
    },a=sum(r);return{sum:a.v,parts:a.o,cut};
  }
  const bodies=dice=>dice.reduce((a,d)=>a+d.c*(d.n===100?2:1),0);
  const line=S=>S.terms.map((t,i)=>(t.neg?'-':i?'+':'')+(t.mul?t.mul.map(({op,f})=>(op||'')+(typeof f==='number'?(f<0?`(${f})`:f):f.n!==undefined?`${f.c}d${f.n}`:`(${line(f)})`)).join(''):`${t.c}d${t.n}`)).join('')+(S.mod?(S.mod>0?'+':'')+S.mod:'');
  const text=r=>r.item?'お題':line(r)+(r.goal?r.goal.op+r.goal.v:'');
  /* 画面に出す書き方 */
  const show=roll=>roll.replace('<=',' ≦').replace('>=',' ≧').replace(/-/g,'−').replace(/\*/g,'×').replace(/\//g,'÷');
  const coin=r=>!r.item&&r.terms.length===1&&r.terms[0].n===2&&!r.terms[0].neg&&!r.mod&&!r.goal; // 表・裏で読む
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
- 式の例： 2d6 ／ 1d20+3 ／ 2d6+1d4-1 ／ 1d100<=65（65以下で成功） ／ 1d20+5>=15（15以上で成功） ／ (2d6+3)*2 ／ 1d100/2 ／ お題（登録したお題から1つ選ぶ）
- 計算は + - * / とかっこが使えます。割り算の端数は切り捨てです。
- 使える面の数は、2〜20と100です。1つの式で投げるのは合計${DICE}個までで、100面は2個と数えます。
- 説明、見出し、かっこ書きは、コードブロックの中に書きません。

# 見本
${write(SAMPLE)}`;
  return{KEY,MAX,DICE,LEN,SIDES,SAMPLE,PROMPT,parse,calc,text,show,coin,judge,bodies,made,load,save,read,write};
})();
