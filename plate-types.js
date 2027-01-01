/* 設定「内容」のジャンルの型。home.html・home-original.html・import.js で使う。
   制限型・クリア型は plates[i].genreType、時間固定は plates[i].timerMode に保存する（ルーレット側は timerMode を見る）。
   どれか1つだけ選べて、時間固定を選べるのはプレート1だけ */
const GENRE_TYPES={limit:'制限型',clear:'クリア型',time:'時間固定'};
const TVPlateType={
  /* 磁浮・磁遊のプレート。1人に1つしか吸い付かないので、枚数に上限は無い。
     制限型のデッキ（1枚以上）→ クリア型のデッキ（1枚以上）→ 時間型（1枚）の順に並べ、お題は全部混ぜて抽選する。
     名前を付けていないプレートの genre は、型の名前のまま */
  KINDS:['limit','clear','time'],
  KIND_NAMES:['制限型','クリア型','時間型'],
  blank(kind,genre){return {genre:genre||this.KIND_NAMES[kind],atari:[],futsuu:[],hazure:[],...(kind===2?{timerMode:true,timerEntries:[]}:{genreType:this.KINDS[kind]})};},
  kindOf(p){return p.timerMode?2:p.genreType==='limit'?0:1;},
  /* 自分で名前を付けたプレートか */
  named(p){return !!p.genre&&!this.KIND_NAMES.includes(p.genre)&&!/^プレート\d+$/.test(p.genre);},
  hasItems(p){return p.timerMode?!!p.timerEntries?.length:['atari','futsuu','hazure'].some(t=>p[t]?.length);},
  isDecks(s){
    const P=s.plates;if(!P?.length||P.some(p=>p.shareWith!=null||(!p.timerMode&&!['limit','clear'].includes(p.genreType)))) return false;
    const k=P.map(p=>this.kindOf(p));
    return k[0]===0&&k.includes(1)&&k.at(-1)===2&&k.filter(x=>x===2).length===1&&k.every((x,i)=>!i||x>=k[i-1]);
  },
  /* 磁砲・磁台のプレートを、型ごとのデッキに分ける。型を選んでいないものはクリア型に入れる。名前はそのまま使い、名前もお題も無いものは外す */
  decks(s){
    if(this.isDecks(s)) return s;
    const out=[[],[],[this.blank(2)]],time=out[2][0];
    (s.plates||[]).forEach(p=>{
      if(p.shareWith!=null) return;
      (p.timerEntries||[]).forEach(e=>time.timerEntries.push(e));
      if(p.timerMode){if(this.named(p)) time.genre=p.genre;return;}
      if(!this.named(p)&&!this.hasItems(p)) return;
      const k=this.kindOf(p),q=this.blank(k,this.named(p)?p.genre:'');
      ['atari','futsuu','hazure'].forEach(t=>{q[t]=[...(p[t]||[])];});
      out[k].push(q);
    });
    [0,1].forEach(k=>{if(!out[k].length) out[k].push(this.blank(k));});
    s.plates=out.flat();delete s.conflicts;delete s.relations;delete s.plateCount;
    return s;
  },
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
    if(window.TVGame?.single) return {swapped:null,off:[]};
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
