/* 設定「内容」のジャンルの型。home.html・home-original.html・import.js で使う。
   制限型・クリア型は plates[i].genreType、時間固定は plates[i].timerMode に保存する（ルーレット側は timerMode を見る）。
   どれか1つだけ選べて、時間固定を選べるのはプレート1だけ */
const GENRE_TYPES={limit:'制限型',clear:'クリア型',time:'時間固定'};
const TVPlateType={
  of:p=>p.shareWith==null&&p.timerMode?'time':GENRE_TYPES[p.genreType]?p.genreType:null,
  /* 選んでいる型をもう一度選ぶと未選択に戻る。登録した時間は残す */
  toggle(p,t){
    const next=this.of(p)===t?null:t;
    delete p.genreType;p.timerMode=next==='time';
    if(next==='time') p.timerEntries=p.timerEntries||[];
    else if(next) p.genreType=next;
  },
  /* 時間固定がプレート1以外にあるときは、プレート1と場所を入れ替える。
     2枚目以降の時間固定は外す（時間は残す）。返り値: {swapped:入れ替えた相手|null, off:[外した番号]} */
  fix(s){
    const P=s.plates,off=[];let swapped=null;
    P.forEach(p=>{if(p.timerMode&&p.shareWith!=null) p.timerMode=false;});
    const n=P.findIndex((p,i)=>i>0&&i<(s.plateCount||4)&&p.timerMode&&p.timerEntries?.length);
    if(n>0&&!P[0].timerMode){
      [P[0],P[n]]=[P[n],P[0]];swapped=n;
      P.forEach(p=>{if(p.shareWith===0) p.shareWith=n;else if(p.shareWith===n) p.shareWith=0;});
      // 「最後に開示」はプレート2の場所に付く設定なので、中身と一緒には動かさない
      if(n===1){delete P[0].nounMode;delete P[1].nounMode;}
    }
    P.forEach((p,i)=>{if(i&&p.timerMode){p.timerMode=false;if(p.timerEntries?.length) off.push(i);}});
    if(P[0].timerMode) delete P[0].genreType;
    return {swapped,off};
  }
};
