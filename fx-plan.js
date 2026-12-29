/* 1回分の抽選。出るお題と、反発・磁力反転・離脱を、SPIN した瞬間にまとめて決める（4デザイン共通）。
   どう見せるかは各デザインが受け持ち、ここでは決めない。設定は show.js の TVShow.now を読む。

   磁力反転 : 外れのお題が、同じジャンルの当たりに昇格する。1回起きるごとに、もう1回起きるかを同じ確率で抽選する（上限 flip.max）
   離脱     : お題が1つ外れる。抽選方法は2つあり、両方選べる
     個別に抽選（by.solo）       磁力反転とは別に抽選する。1回起きるごとに、もう1回起きるかを同じ確率で抽選する
     磁力反転の後に抽選（by.chain）昇格が1回起きるごとに、そのお題が外れるかを離脱の確率で抽選する
   優先順位 : 反転の後の離脱 ＞ 個別の磁力反転 ＞ 個別の離脱
     回数の上限（drop.max）は、反転の後の離脱から先に使う。個別の離脱は、昇格したお題を選ばない
   反発     : どの2枚でも起きる。2枚のうち片方が別のお題に変わる */
window.TVPlan=(function(){
  const S=TVShow.now,TYPES=['atari','futsuu','hazure'];
  const any=l=>l[Math.floor(Math.random()*l.length)],hit=k=>S[k].on&&Math.random()*100<S[k].pct;
  function shuffle(l){l=[...l];for(let i=l.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[l[i],l[j]]=[l[j],l[i]];}return l;}
  /* 外れるか上限になるまで続ける */
  const times=k=>{let c=0;while(c<S[k].max&&hit(k))c++;return c;};

  /* plates : [{timer:時間のプレートか, items:出せるお題 [{text,type}]}]
     draw   : (force)=>全プレートを1回抽選した結果 [{text,type}]
     force  : {プレートの番号:種別}。「固定」で種別を決めた所。ここの種別は演出でも変えない
     返り値 : shown=回転中に見せるお題 / items=反発のあとのお題
              repel={target:変わる方, other:相手, item:変わったあと, clash:登録した矛盾か} か null
              snaps=吸着したあとに起きる順の [{i, item:昇格したお題（なければ離脱だけ）, drop:離脱するか}] */
  function make({plates,draw,force={},settings}){
    const n=plates.length,pct=t=>Math.max(0,Number(settings.probability?.[t]?.pct)||0),pairs=settings.conflicts||[];
    const clash=(a,b)=>pairs.some(([x,y])=>(x===a&&y===b)||(x===b&&y===a));
    const fits=(items,i,text)=>items.every((it,k)=>k===i||(it.text!==text&&!clash(it.text,text)));
    const bad=items=>items.flatMap((x,a)=>items.flatMap((y,b)=>a<b&&clash(x.text,y.text)?[[a,b]]:[]));
    /* 種別を確率の設定で選び、その中から1つ選ぶ。0% の種別は、ほかに無いときだけ使う */
    function choose(l){
      const on=TYPES.filter(t=>pct(t)>0&&l.some(x=>x.type===t));if(!on.length)return any(l);
      let r=Math.random()*on.reduce((s,t)=>s+pct(t),0);const t=on.find(t=>(r-=pct(t))<0)||on.at(-1);
      return any(l.filter(x=>x.type===t));
    }
    /* 矛盾した組が出たら、片方を引き直す。なるべく同じ種別から選ぶ */
    function apart(items,keep){
      items=[...items];
      for(let guard=0;guard<12;guard++){
        const l=bad(items);if(!l.length)break;
        let fixed=false;
        for(const i of shuffle(l).flatMap(shuffle)){
          if(plates[i].timer)continue;
          const ok=plates[i].items.filter(x=>x.text!==items[i].text&&fits(items,i,x.text)),same=ok.filter(x=>x.type===items[i].type);
          const l2=same.length||keep[i]?same:ok.filter(x=>pct(x.type)>0);
          if(l2.length){items[i]=same.length?any(same):choose(l2);fixed=true;break;}
        }
        if(!fixed)break;
      }
      return items;
    }

    // ── 何が何回起きるかを先に決める ──
    const real=plates.map((_,i)=>i).filter(i=>!plates[i].timer&&plates[i].items.length),free=real.filter(i=>!force[i]);
    const has=(i,t)=>plates[i].items.some(x=>x.type===t),canFlip=pct('hazure')>0?free.filter(i=>has(i,'hazure')&&has(i,'atari')):[];
    const repel=n>1&&hit('repel'),flips=Math.min(times('flip'),canFlip.length);
    const room=Math.max(0,Math.min(S.drop.max,real.length-1)); // お題は、いつも1つは残す
    const after=Array.from({length:flips},()=>S.by.chain&&hit('drop')),solo=S.by.solo?times('drop'):0;
    const chained=Math.min(room,after.filter(Boolean).length),alone=Math.max(0,Math.min(solo,room-chained,free.length-flips));
    const goal=(repel?1:0)+flips+chained+alone;

    // ── 決めた回数を満たすお題の組が出るまで引き直す ──
    let best=null;
    for(let k=0;k<200&&!(best?.score>=goal&&!best.bad);k++){
      const at=shuffle(canFlip).slice(0,flips),keep={...force};at.forEach(i=>{keep[i]='hazure';}); // 昇格するプレートは、外れから始める
      const items=apart(draw(keep),keep),now=[...items],snaps=[];
      let left=room;
      at.forEach((i,j)=>{
        const up=plates[i].items.filter(x=>x.type==='atari'&&fits(now,i,x.text));if(!up.length||items[i].type!=='hazure')return;
        const drop=after[j]&&left>0;if(drop)left--;
        now[i]=any(up);snaps.push({i,item:now[i],drop});
      });
      // 個別の離脱は、昇格の間のどこかに入れる。順番から次を読めないようにするため
      shuffle(free.filter(i=>!snaps.some(s=>s.i===i))).slice(0,Math.min(solo,left)).forEach(i=>snaps.splice(Math.floor(Math.random()*(snaps.length+1)),0,{i,item:null,drop:true}));
      const rp=repel?findRepel(items):null,score=(rp?1:0)+snaps.reduce((s,x)=>s+(x.item?1:0)+(x.drop?1:0),0),b=bad(items).length;
      if(!best||b<best.bad||(b===best.bad&&score>best.score))best={items,repel:rp,snaps,score,bad:b};
    }
    const shown=[...best.items];if(best.repel)shown[best.repel.target]=best.repel.first;
    return {items:best.items,shown,repel:best.repel,snaps:best.snaps};

    /* 反発する2枚を、全部の組から同じ確率で選ぶ。変わる方もその中で決める。
       最後に残るお題は抽選のとおりで、先に見せるお題だけを仕込む。登録した矛盾の組を作れる場所なら、それを見せる */
    function findRepel(items){
      for(const [t,o] of shuffle(real.flatMap(t=>items.flatMap((_,o)=>o===t?[]:[[t,o]])))){
        const l=plates[t].items.filter(x=>x.text!==items[t].text&&!items.some(it=>it.text===x.text)&&(!force[t]||x.type===force[t])&&(pct(x.type)>0||force[t]));
        const hot=l.filter(x=>clash(x.text,items[o].text)),calm=l.filter(x=>fits(items,t,x.text)),first=hot.length?choose(hot):calm.length?choose(calm):null;
        if(first)return {target:t,other:o,item:items[t],first,clash:hot.length>0};
      }
      return null;
    }
  }
  return {make};
})();
