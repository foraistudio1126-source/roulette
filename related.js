/* 「関連」にしたカードを、同じ回に出やすくする。どのルーレットの抽選からも使う。
   何回分もまとめて抽選し、同じプレートの結果を回どうしで入れ替えて、関連の2枚を同じ回に寄せる。
   入れ替えるだけなので、1枚ごとの出やすさと、あたり・普通・外れの確率は変わらない。 */
const TVRelated=(function(){
  const RATE=.6; // 寄せる割合。0で影響なし、1でほとんどいつも一緒
  const SETS=24; // まとめて抽選する回数
  /* once: 1回分の結果 [{text,...},...] を返す関数 / group: プレートごとの共有元。同じ共有元では同じお題を重ねない */
  function draw(once,settings,group){
    const relations=settings.relations||[];
    if(!relations.length||Math.random()>=RATE) return once();
    const map=pairs=>{const m=new Map();pairs.forEach(([a,b])=>[[a,b],[b,a]].forEach(([x,y])=>{if(!m.has(x))m.set(x,new Set());m.get(x).add(y);}));return m;};
    const rel=map(relations),con=map(settings.conflicts||[]);
    const sets=Array.from({length:SETS},once),n=sets[0].length;
    // set の j 番目に item を置いたときの点数。関連は+1、矛盾と重複は桁を分けて引く
    const fit=(set,j,item)=>{
      let v=0;
      for(let k=0;k<n;k++){
        if(k===j) continue;
        const t=set[k].text;
        if(rel.get(item.text)?.has(t)) v++;
        if(con.get(item.text)?.has(t)) v-=100;
        if(t===item.text&&group[k]===group[j]) v-=1e4;
      }
      return v;
    };
    for(const a of sets) for(let j=0;j<n;j++) for(const b of sets){
      const x=a[j],y=b[j];
      if(a===b||x.text===y.text) continue;
      // 矛盾と重複の数を変えずに、関連だけが増えるときに入れ替える（原案の「反発」の頻度を変えないため）
      const gain=fit(a,j,y)+fit(b,j,x)-fit(a,j,x)-fit(b,j,y);
      if(gain>0&&gain<50){a[j]=y;b[j]=x;}
    }
    return sets[Math.floor(Math.random()*SETS)];
  }
  return {draw};
})();
