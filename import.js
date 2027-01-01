/* 設定「インポート」。設定一式を「キー」（決まった形の文章）で書き出し・読み込みする。
   home.html と home-original.html の両方で使う（S / saveSettings などは各ページのもの）。
   キーに入れるのは全デザイン共通の設定だけ。演出や背景は入れない。
   キーの形を変えたら、GUIDE（AIに渡す説明）も合わせて直すこと */
const TVKey=(function(){
  const HEAD='TVMAGNET-KEY 1',TAIL='TVMAGNET-END';
  const TYPES=['atari','futsuu','hazure'],NAMES={atari:'あたり',futsuu:'普通',hazure:'外れ'};
  const typeOf=t=>/あたり|当たり|アタリ/.test(t)?'atari':/普通/.test(t)?'futsuu':/外れ|はずれ|ハズレ/.test(t)?'hazure':null;
  const LEVELS={strong:'強',mid:'中',weak:'弱'};
  /* 磁浮・磁遊（1人に1つだけ決める）のキーは、プレートを1枚ずつ「[制限型] 名前」のように書く。磁砲・磁台のキーとは形が違う */
  const GAME=window.TVGame,SINGLE=!!GAME?.single,PT=TVPlateType,THREE=PT.KIND_NAMES,KIND_LINE='種類: 磁浮・磁遊';
  const FIELDS=SINGLE?['plates','probability','rehearsal']:['plates','plateCount','probability','rehearsal','conflicts','relations'];
  const clone=o=>JSON.parse(JSON.stringify(o));
  const base=raw=>{const m=/^(.+?)\s+[>＞]\s+(.+)$/.exec(raw);return m?m[1]:raw;};
  const texts=plates=>new Set(plates.flatMap(p=>[...TYPES.flatMap(t=>(p[t]||[]).map(base)),...(p.timerEntries||[]).map(e=>`${e.seconds}秒`)]));

  // ══ 書き出し ══
  const timeLine=e=>`- ${e.seconds}秒 / 節目${e.milestone}秒 / ${NAMES[e.type||'futsuu']}`;
  const fixedLines=r=>['','[固定]',`固定モード: ${r.enabled?'オン':'オフ'}`,'順番: '+Array.from({length:10},(_,i)=>NAMES[r.sequence?.[i]]||'未設定').join(', '),`REHEARSAL表示: ${r.showBadge===false?'オフ':'オン'}`,TAIL];
  function write3(s){
    const out=[HEAD,KIND_LINE,'確率: '+TYPES.map(t=>NAMES[t]+s.probability[t].pct).join(' ')];
    s.plates.forEach(p=>{
      const k=PT.kindOf(p);out.push('',`[${THREE[k]}]${PT.named(p)?' '+p.genre:''}`);
      if(k===2) out.push(...(p.timerEntries||[]).map(timeLine));
      else TYPES.forEach(t=>{if(p[t]?.length) out.push(`${NAMES[t]}:`,...p[t].map(x=>`- ${x}`));});
    });
    return [...out,...fixedLines(s.rehearsal)].join('\n');
  }
  function write(s){
    if(SINGLE) return write3(s);
    const out=[HEAD,`プレート数: ${s.plateCount||4}`,
      '確率: '+TYPES.map(t=>NAMES[t]+s.probability[t].pct).join(' '),
      '優先度: '+TYPES.map(t=>NAMES[t]+LEVELS[s.probability[t].priority]).join(' ')];
    s.plates.forEach((p,i)=>{
      out.push('',`[プレート${i+1}] ${p.genre||`プレート${i+1}`}`);
      if(TVPlateType.of(p)) out.push(`型: ${GENRE_TYPES[TVPlateType.of(p)]}`);
      if(p.shareWith!=null) out.push(`共有: プレート${p.shareWith+1}`);
      if(p.nounMode) out.push('最後に開示: オン');
      TYPES.forEach(t=>{if(p[t]?.length) out.push(`${NAMES[t]}:`,...p[t].map(x=>`- ${x}`));});
      if(p.timerEntries?.length){
        // 時間固定を選んでいなくても、登録済みの時間は残す
        if(TVPlateType.of(p)!=='time') out.push('時間固定: オフ');
        out.push('時間:');
        out.push(...p.timerEntries.map(timeLine));
      }
    });
    const known=texts(s.plates);
    [['矛盾',s.conflicts],['関連',s.relations]].forEach(([n,ps])=>out.push('',`[${n}]`,...(ps||[]).filter(([a,b])=>known.has(a)&&known.has(b)).map(p=>`- ${p.join(' × ')}`)));
    return [...out,...fixedLines(s.rehearsal)].join('\n');
  }

  // ══ 読み込み ══ 返り値: {errors,warns,key,next}。errors があれば next は作らない
  function read(input,cur){
    const errors=[],warns=[],key={plates:{}};
    // ほかの人から受け取ったキーに HTML が混ざっていても動かないよう、< は全角にする
    const src=String(input).replace(/\r\n?/g,'\n').replace(/</g,'＜');
    // 文中で触れているだけの「TVMAGNET-KEY」と区別するため、行の先頭にあるものを優先する
    const find=re=>[...src.matchAll(re)],top=find(/^[\s`*>]*TVMAGNET[-‐‑–— _]KEY[ \t]*(\d*)/gim);
    const heads=top.length?top:find(/TVMAGNET[-‐‑–— _]KEY[ \t]*(\d*)/gi);
    if(!heads.length) return {errors:['キーが見つかりません。「TVMAGNET-KEY」から「TVMAGNET-END」までを、まるごと貼り付けてください。'],warns};
    // AI の返事を丸ごと貼った場合に備え、最後のキーを使う
    const h=heads[heads.length-1],rest=src.slice(h.index+h[0].length),end=rest.search(/TVMAGNET[-‐‑–— _]END/i);
    if(Number(h[1])>1) return {errors:['このサイトより新しい形のキーなので、読み込めません。'],warns};
    if(end<0) return {errors:['キーが途中で切れています。最後の行の「TVMAGNET-END」まで貼り付けてください。'],warns};
    const body=rest.slice(0,end);
    if(body.trim()===(SINGLE?SAMPLE3:SAMPLE).split(HEAD)[1].split(TAIL)[0].trim()) return {errors:['これはAIに渡すシステムプロンプトの見本です。AIが返してきたキーを貼り付けてください。'],warns};

    const has3=/^[#*\s]*[\[［【]\s*(制限型|クリア型|時間型)/m.test(body)||/^[#*\s]*種類\s*[:：].*(磁浮|磁遊)/m.test(body);
    if(has3&&!SINGLE) return {errors:['これは磁浮・磁遊のキーです。磁砲・磁台とは設定の形が違うので、読み込めません。'],warns};
    if(has3&&/^[#*\s]*[\[［【]\s*プレート/m.test(body)) return {errors:['磁浮・磁遊のキーに［プレート］があります。「［制限型］ プレートの名前」の形で書いてください。'],warns,key};
    let plate=null,section='top',list=null;const pairs=[];
    const nk=v=>v.normalize('NFKC').trim(),on=v=>/^(オン|on|はい|有効)$/i.test(nk(v))?true:/^(オフ|off|いいえ|無効|なし)$/i.test(nk(v))?false:null;
    body.split('\n').forEach((line,i)=>{
      const raw=line.trim(),at=`${i+1}行目「${raw.length>24?raw.slice(0,24)+'…':raw}」`;
      const bad=m=>errors.push(`${at}：${m}`);
      if(!raw||/^(```|~~~|---+$)/.test(raw)) return;
      const bullet=/^(?:[-*•‐–—]\s+|[・●]\s*|\d{1,2}[.)．]\s+)(.+)$/.exec(raw);
      if(!bullet){
        const line2=raw.replace(/^[#*\s]+|\*+$/g,'').replace(/\*\*/g,'');
        const sec=/^[\[［【]\s*(プレート\s*([0-9０-９]+)|矛盾|関連|固定|制限型|クリア型|時間型)\s*[\]］】]\s*(.*)$/.exec(line2);
        if(sec&&THREE.includes(sec[1])){
          // 同じ型・同じ名前の見出しが2回あるときは、1枚にまとめる。時間型はいつも1枚
          const n=THREE.indexOf(sec[1]),name=sec[3].replace(/^[:：]\s*/,'').trim(),all=Object.values(key.plates);
          plate=all.find(p=>PT.kindOf(p)===n&&(n===2||p.genre===(name||THREE[n])));
          if(!plate) plate=key.plates[all.length]=PT.blank(n,name);
          list=n===2?'time':null;section='plate';return;
        }
        if(sec){
          list=null;plate=null;section=sec[1].slice(0,2);
          if(sec[2]!=null){
            const n=Number(nk(sec[2]));section='plate';
            if(n<1||n>6) bad('プレートは1〜6です');
            else if(key.plates[n-1]) bad(`プレート${n}が2回あります`);
            plate={genre:sec[3].trim()||`プレート${n}`,atari:[],futsuu:[],hazure:[]};
            if(n>=1&&n<=6&&!key.plates[n-1]) key.plates[n-1]=plate;
          }else if(section==='矛盾'||section==='関連'){
            const k=section==='矛盾'?'conflicts':'relations';key[k]=key[k]||[];list='pairs';
          }else key.rehearsal=key.rehearsal||{};
          return;
        }
        const kv=/^([^:：]{1,14})\s*[:：]\s*(.*)$/.exec(line2);
        const k=kv&&nk(kv[1]).replace(/\s/g,''),v=kv?kv[2].trim():'';
        if(k==='種類'){list=null;return;}
        if(k==='プレート数'){const n=Number(/\d+/.exec(nk(v))?.[0]);n>=1&&n<=6?key.plateCount=n:bad('1〜6の数字で書いてください');list=null;return;}
        if(k==='確率'||k==='優先度'){
          const p=key.probability=key.probability||{atari:{},futsuu:{},hazure:{}};list=null;
          TYPES.forEach(t=>{
            const m=new RegExp((t==='hazure'?'(?:外れ|はずれ|ハズレ)':t==='atari'?'(?:あたり|当たり|アタリ)':'普通')+(k==='確率'?'[^\\d]{0,4}(\\d+(?:\\.\\d+)?)':'[^強中弱]{0,3}([強中弱])')).exec(nk(v));
            if(!m) return bad(`${NAMES[t]}の値がありません`);
            if(k==='確率'){Number(m[1])<=100?p[t].pct=Math.round(Number(m[1])):bad('0〜100で書いてください');}
            else p[t].priority=Object.keys(LEVELS).find(l=>LEVELS[l]===m[1]);
          });
          return;
        }
        if(plate){
          const t=k&&/^(あたり|当たり|アタリ|普通|外れ|はずれ|ハズレ)$/.test(k)?typeOf(k):null;
          if(t){list=t;if(v&&!/^[（(]?なし[)）]?$/.test(v)) bad('お題は次の行から、1行に1つずつ「- 」を付けて書いてください');return;}
          if(k==='時間'&&has3&&!plate.timerMode) return bad('時間は［時間型］に書いてください');
          if(k==='時間'){list='time';plate.timerEntries=plate.timerEntries||[];if(v&&!/^[（(]?なし[)）]?$/.test(v)) bad('時間は次の行から、1行に1つずつ「- 」を付けて書いてください');return;}
          if(k==='型'){const g=/時間/.test(v)?'time':/制限/.test(v)?'limit':/クリア/.test(v)?'clear':null;if(g==='time') plate.timerMode=true;else if(g) plate.genreType=g;else if(v&&!/なし|未/.test(v)) bad('「制限型」「クリア型」「時間固定」のどれかで書いてください');return;}
          if(k==='共有'){const n=/\d+/.exec(nk(v));if(n) plate.shareWith=Number(n[0])-1;else if(v&&!/なし/.test(v)) bad('「プレート1」のように書いてください');return;}
          // 「時間固定: オン」は前の版のキーの書き方
          if(k==='最後に開示'||k==='時間固定'){const b=on(v);if(b==null) bad('「オン」か「オフ」で書いてください');else plate[k==='時間固定'?'timerMode':'nounMode']=b;return;}
        }
        if(section==='固定'){
          if(k==='固定モード'||k==='REHEARSAL表示'){const b=on(v);if(b==null) bad('「オン」か「オフ」で書いてください');else key.rehearsal[k==='固定モード'?'enabled':'showBadge']=b;return;}
          if(k==='順番'){
            const q=v.split(/[,、，]/).map(x=>x.trim()).filter(Boolean);
            if(q.length>10) return bad('順番は10回までです');
            const wrong=q.find(x=>!typeOf(x)&&!/未設定|なし|^-$/.test(x));
            if(wrong) return bad('「あたり」「普通」「外れ」「未設定」を「,」で区切って書いてください');
            key.rehearsal.sequence=Array.from({length:10},(_,j)=>typeOf(q[j]||''));return;
          }
        }
      }
      // ここから一覧の中身。「- 」が消えていても、一覧の途中なら項目とみなす
      const v=(bullet?bullet[1]:raw).trim();
      if(/^[（(]?なし[)）]?$/.test(v)&&list) return;
      if(plate&&TYPES.includes(list)&&!(has3&&plate.timerMode)) plate[list].push(v);
      else if(plate&&(list==='time'||(has3&&plate.timerMode))){ // 磁浮・磁遊の時間型では、「あたり:」の下に書かれた時間も読む
        const [a,b='',c='']=nk(v).split(/[\/／|｜]/),sec=x=>{const m=/(\d+)\s*(分|秒)?/.exec(x);return m?m[1]*(m[2]==='分'?60:1):null;};
        const s=sec(a),m=sec(b)??Math.max(1,Math.round(s/3));
        if(!s||s>3600||m<1||m>3600) return bad('「30秒 / 節目10秒 / 普通」のように、1〜3600秒で書いてください');
        plate.timerEntries.push({seconds:s,milestone:m,type:typeOf(c)||typeOf(v)||(TYPES.includes(list)?list:'futsuu')});
      }
      else if(list==='pairs') pairs.push({k:section==='矛盾'?'conflicts':'relations',v,at});
      else warns.push(`${at}は読み飛ばしました`);
    });
    if(!errors.length&&!Object.keys(key.plates).length&&!['plateCount','probability','rehearsal','conflicts','relations'].some(k=>key[k])) errors.push('キーの中に設定が書かれていません。');
    if(errors.length) return {errors,warns,key};

    // いまの設定に重ねる。キーに書かれていない項目は変えない
    const next=clone(cur);
    if(SINGLE){
      const all=Object.values(key.plates),kinds=new Set(has3?all.map(p=>PT.kindOf(p)):all.length?[0,1,2]:[]);
      if(has3) next.plates=[0,1,2].flatMap(k=>(kinds.has(k)?all:cur.plates).filter(p=>PT.kindOf(p)===k).map(clone)); // 書かれている型は、デッキごと入れ替える
      else if(all.length){ // 磁砲・磁台のキーは、型ごとのデッキに分けて読み込む
        all.forEach(p=>{if(p.timerEntries?.length&&p.timerMode==null) p.timerMode=true;});
        next.plates=PT.decks({plates:clone(all)}).plates;
        warns.push('磁砲・磁台のキーなので、プレートを型ごとに分けました。型を選んでいないプレートは、クリア型に入れました');
        if(key.conflicts?.length||key.relations?.length||pairs.length) warns.push('矛盾と関連は、1人に1つだけ決めるルーレットでは使わないので外しました');
      }
      delete key.conflicts;delete key.relations;delete key.plateCount;
      if(key.probability) TYPES.forEach(t=>Object.assign(next.probability[t],key.probability[t]));
      if(key.rehearsal) Object.assign(next.rehearsal,key.rehearsal,{index:0});
      const sum=TYPES.reduce((n,t)=>n+Number(next.probability[t].pct),0);if(key.probability&&sum!==100) warns.push(`確率の合計が${sum}%です。設定「確率」で100%に直してください`);
      const touched=new Set(next.plates.map((p,i)=>i).filter(i=>kinds.has(PT.kindOf(next.plates[i])))),id=p=>PT.kindOf(p)+p.genre,now=new Set(next.plates.map(id));
      const gone=cur.plates.filter(p=>PT.kindOf(p)<2&&!now.has(id(p))&&(PT.named(p)||PT.hasItems(p))),empty=next.plates.filter(p=>PT.named(p)&&!PT.hasItems(p));
      if(gone.length) warns.push(`キーに無いので消えるプレート：${gone.map(p=>p.genre).join('、')}`);
      if(empty.length) warns.push(`お題がまだ無いプレート：${empty.map(p=>p.genre).join('、')}`);
      if(!next.plates.some(p=>PT.hasItems(p))) warns.push('お題が1つもありません');
      return {errors,warns,key,next,touched};
    }
    while(next.plates.length<6) next.plates.push({genre:`プレート${next.plates.length+1}`,atari:[],futsuu:[],hazure:[]});
    Object.entries(key.plates).forEach(([i,p])=>{
      if(p.timerEntries?.length&&p.timerMode==null) p.timerMode=true;
      if(p.timerMode){delete p.genreType;p.timerEntries=p.timerEntries||[];}
      if(p.shareWith!=null&&(p.shareWith<0||p.shareWith>5||p.shareWith===Number(i))) errors.push(`プレート${Number(i)+1}：共有先のプレートが正しくありません`);
      next.plates[i]=p;
    });
    if(key.plateCount) next.plateCount=key.plateCount;
    if(key.probability) TYPES.forEach(t=>Object.assign(next.probability[t],key.probability[t]));
    if(key.rehearsal){Object.assign(next.rehearsal,key.rehearsal,{index:0});}
    if(errors.length) return {errors,warns,key};
    // 時間固定はプレート1だけ
    const fixed=TVPlateType.fix(next),touched=new Set(Object.keys(key.plates).map(Number));
    if(fixed.swapped!=null){
      [0,fixed.swapped].forEach(i=>touched.add(i));
      warns.push(`時間固定にできるのはプレート1だけなので、プレート${fixed.swapped+1}と入れ替えました`);
    }
    if(fixed.off.length) warns.push(`時間固定にできるのはプレート1だけなので、プレート${fixed.off.map(i=>i+1).join('・')}の時間は使いません`);

    const known=texts(next.plates),same=([a,b],x,y)=>(a===x&&b===y)||(a===y&&b===x);
    ['conflicts','relations'].forEach(k=>{if(key[k]) next[k]=[];});
    pairs.forEach(({k,v,at})=>{
      // お題の中に × が入っていても分けられるよう、両方がお題と一致する分け方を探す
      const cuts=[...v.matchAll(/\s*[×✕✖⇔]\s*|\s+[xX]\s+/g)].map(m=>[v.slice(0,m.index),v.slice(m.index+m[0].length)].map(t=>base(t.trim())));
      const hit=cuts.find(([a,b])=>known.has(a)&&known.has(b)&&a!==b);
      if(!hit){warns.push(`${at}は、${cuts.length?'お題と文字が合わない':'「A × B」の形になっていない'}ので外しました`);return;}
      if(next[k].some(p=>same(p,...hit))) return;
      if(k==='relations'&&(next.conflicts||[]).some(p=>same(p,...hit))){warns.push(`${at}は、矛盾にもあるので関連からは外しました`);return;}
      next[k].push(hit);
    });
    if(key.probability&&TYPES.some(t=>key.probability[t].pct!=null)){const sum=TYPES.reduce((n,t)=>n+Number(next.probability[t].pct),0);if(sum!==100) warns.push(`確率の合計が${sum}%です。設定「確率」で100%に直してください`);}
    if(Object.keys(key.plates).length) next.plates.slice(0,next.plateCount||4).forEach((p,i)=>{
      const q=p.shareWith!=null?next.plates[p.shareWith]:p;
      if(!(q.timerMode&&q.timerEntries?.length)&&!TYPES.some(t=>q[t]?.length)) warns.push(`プレート${i+1}（${p.genre}）に${q.timerMode?'時間':'お題'}がありません`);
    });
    return {errors,warns,key,next,touched};
  }

  // ══ AIに渡すシステムプロンプト ══
  const SAMPLE=`${HEAD}
プレート数: 4
確率: あたり30 普通40 外れ30

[プレート1] 制限時間
型: 時間固定
時間:
- 15秒 / 節目5秒 / あたり
- 30秒 / 節目10秒 / 普通

[プレート2] お題
型: クリア型
あたり:
- 即興ラップで自己紹介
普通:
- 好きな食べ物を紹介
外れ:
- 30秒だまる

[プレート3] 声のトーン
型: 制限型
あたり:
- オペラ歌手風に
普通:
- ひそひそ声で
外れ:
- いつもの声で

[プレート4] 語尾
型: 制限型
あたり:
- 語尾に「にゃん」
普通:
- 語尾に「ですぞ」
外れ:
- 語尾は自由

[矛盾]
- 30秒だまる × オペラ歌手風に

[関連]
- 好きな食べ物を紹介 × ひそひそ声で
${TAIL}`;
  const GUIDE=`# TV MAGNET とは
- 1〜6枚のプレートがあり、ボタンを押すと、それぞれのプレートからお題が1つずつ選ばれます。
- 選ばれたお題は、全部まとめて1つのチャレンジになります。
  例：「好きな食べ物を紹介」＋「オペラ歌手風に」＋「語尾に『にゃん』」＋「15秒」
- どのプレートのどのお題が組み合わさっても成り立つように作ってください。
- 1枚のプレートは1つのジャンルです。ジャンルには型を付けられます。
  - クリア型：やり切れば達成になるもの（挑戦の本体）
  - 制限型：やり方をしばるもの（声、語尾、動き、相手など）
  - 時間固定：お題の代わりに制限時間を出すもの。選べるのはプレート1だけ
- お題は3つの種別に分けます。
  - あたり：いちばん盛り上がる、派手なもの
  - 普通：だれでも気軽にできるもの
  - 外れ：地味なもの、肩すかしで笑えるもの
- 矛盾：同時に出ると実行できない2つのお題（例：「30秒だまる」と「早口で」）。同じ回に出なくなります。
- 関連：同時に出るとおもしろい2つのお題。同じ回に出やすくなります。

# お題の作り方
- 特に指定がなければ、プレートは4枚、お題は1枚につき、あたり3・普通4・外れ3くらいにします。
- 少なくとも1枚はクリア型にし、残りを制限型にします。制限時間を付けるときは、プレート1を時間固定にします。
- お題は12文字以内を目安に、見た瞬間に何をするかわかる言葉にします。ジャンル名は8文字以内にします。
- けがをする、飲酒や飲食を強要する、性的、差別的、特定の人を傷つける、法律に触れるお題は入れません。
- 同じお題を2回書かず、似たお題ばかりにしないでください。

# キーの書き方
次の形を必ず守ってください。これは見本なので、中身はそのまま使わないでください。

\`\`\`text
${SAMPLE}
\`\`\`

- 1行目は「${HEAD}」、最後の行は「${TAIL}」です。
- 見出し（[プレート1] など）と項目名（あたり: など）は、見本と同じ文字を使います。
- お題は1行に1つ、行の先頭に「- 」を付けます。説明やコメントは書きません。
- 確率は整数で、合計を100にします。
- 時間固定のプレートは、お題を書かずに「時間:」を書きます。種別は、きつい長さを「あたり」、ちょうどよい長さを「普通」、楽な長さを「外れ」にします。「節目」は、残り時間を知らせる間隔です。
- 矛盾と関連は「A × B」の形で、別々のプレートのお題を2つ書きます。お題の文字は一字一句同じにします。同じ組を両方に入れません。なければ見出しだけ残します。

# キーを渡すとき
- キーは1つのコードブロックに入れ、途中を省略せず、全部を書きます。
- 渡す前に、矛盾と関連の文字がお題と同じか、確率の合計が100か、最後の行があるかを確かめます。
- キーの後に「このキーをコピーして、TV MAGNET の『設定 → インポート → キーを入力する』に貼り付けてください」と一言添えます。
- 後から直しを頼まれたら、直した部分だけでなく、キー全体をもう一度書きます。`;
  /* ── 磁浮・磁遊 ── */
  const SAMPLE3=`${HEAD}
${KIND_LINE}
確率: あたり30 普通40 外れ30

[制限型] 声のトーン
あたり:
- オペラ歌手風に話す
普通:
- ひそひそ声で話す
外れ:
- いつもの声で話す

[制限型] 語尾
あたり:
- 語尾に「にゃん」
普通:
- 語尾に「ですぞ」
外れ:
- 語尾に「です」

[クリア型] ひとネタ
あたり:
- 即興ラップで自己紹介
普通:
- ものまねを1つする
外れ:
- 好きな食べ物を言う

[時間型] 制限時間
- 15秒 / 節目5秒 / あたり
- 30秒 / 節目10秒 / 普通
${TAIL}`;
  const GUIDE3=`# TV MAGNET とは
- ${GAME?.id==='play'?'2〜6人で遊びます。ボタンを押すと、1人に1つずつ、別々のお題が決まります。':'ボタンを押すと、お題が1つだけ選ばれ、1人が挑戦します。'}
- お題はプレートに入れて登録します。1枚のプレートは1つのジャンルで、名前と型があります。型は3つです。
  - 制限型：ずっと守るもの（声、語尾、話し方など）。破ると違反
  - クリア型：やり切れば達成になるもの（挑戦の本体）
  - 時間型：制限時間だけを出すもの。その時間のあいだ話す、続ける、という使い方
- 制限型とクリア型は、それぞれプレートを何枚でも作れます（この集まりをデッキと呼びます）。時間型は1枚だけです。
- 全部のプレートのお題を混ぜて抽選します。1人に決まるのは、その中の1つだけです。${GAME?.id==='play'?'\n- お題は伏せてあり、決まるまではプレートの名前だけが見えます。名前で期待をふくらませ、お題そのものは名前に書きません。':''}
- ほかのお題と組み合わさることはありません。1つだけで成り立つように作ってください。例：「ずっと敬語で話す」「ものまねを1つする」
- お題は3つの種別にも分けます。
  - あたり：いちばん盛り上がる、派手なもの
  - 普通：だれでも気軽にできるもの
  - 外れ：地味なもの、肩すかしで笑えるもの
- 磁力反転という演出で、外れが、あたりのどれか1つに変わることがあります。

# お題の作り方
- 特に指定がなければ、制限型とクリア型のプレートを、それぞれ2〜3枚作ります。お題は1枚につき、あたり2・普通3・外れ2くらい、時間型は2〜3個にします。使わない型は、見出しだけ残して空にします。
- お題は12文字以内を目安に、見た瞬間に何をするかわかる言葉にします。プレートの名前は8文字以内にし、同じ型の中で同じ名前を使いません。
- だれに当たっても困らないものにします。けがをする、飲酒や飲食を強要する、性的、差別的、特定の人を傷つける、法律に触れるお題は入れません。
- 同じお題を2回書かず、似たお題ばかりにしないでください。

# キーの書き方
次の形を必ず守ってください。これは見本なので、中身はそのまま使わないでください。

\`\`\`text
${SAMPLE3}
\`\`\`

- 1行目は「${HEAD}」、2行目は「${KIND_LINE}」、最後の行は「${TAIL}」です。
- プレート1枚につき、見出しを1つ書きます。「[制限型] 声のトーン」のように、型の後ろにプレートの名前を付けます。プレートを増やすときは、この見出しごと増やします。
- 見出しの型（[制限型] [クリア型] [時間型]）と項目名（あたり: など）は、見本と同じ文字を使います。
- お題は1行に1つ、行の先頭に「- 」を付けます。説明やコメントは書きません。
- 時間型は「- 30秒 / 節目10秒 / 普通」の形で書きます。種別は、きつい長さを「あたり」、ちょうどよい長さを「普通」、楽な長さを「外れ」にします。「節目」は、残り時間を知らせる間隔です。
- 確率は整数で、合計を100にします。

# キーを渡すとき
- キーは1つのコードブロックに入れ、途中を省略せず、全部を書きます。
- 渡す前に、確率の合計が100か、最後の行があるかを確かめます。
- キーの後に「このキーをコピーして、TV MAGNET の${GAME?.name}の『設定 → インポート → キーを入力する』に貼り付けてください」と一言添えます。
- 後から直しを頼まれたら、直した部分だけでなく、キー全体をもう一度書きます。`;
  /* 磁台：書き方は磁砲と同じで、遊び方の説明だけが違う */
  const adapt=t=>GAME?.id!=='stage'?t:t.replace(/- 1〜6枚のプレートがあり、.*\n- 選ばれたお題は、.*\n/,`- 2〜6人で遊びます。1〜6枚のプレートがあり、ボタンを押すと、1人につき、それぞれのプレートからお題が1つずつ選ばれます。使うのは4枚までです。
- 1人に出たお題は、全部まとめて1つのチャレンジになります。だれに当たっても困らないように作ってください。
`);
  const MODES={
    auto:{name:'AIにお任せ',
      role:`# 進め方：すべてお任せ
- 質問や確認はしません。この文章を受け取ったら、最初の返事でキーを出してください。
- テーマ、ジャンル、お題、確率、矛盾、関連のすべてを、あなたが決めます。
- 毎回同じにならないよう、意外性のあるテーマを1つ選び、全体をそのテーマでそろえます。
- キーの前に、選んだテーマを1行で書きます。`},
    theme:{name:'テーマを決めて丸投げ',
      role:`# 進め方：テーマだけ聞いて、あとはお任せ
- 最初の返事では、次の4つを1つのメッセージでまとめて聞きます。答えは短くてよく、わからないものは飛ばしてよいと伝えます。
  1. テーマや場面（例：忘年会、配信、授業、家族の集まり）
  2. 参加する人（人数や年代、仲の良さ）
  3. ほしい雰囲気（例：ゆるい、激しい、頭を使う）
  4. 入れたいもの、避けたいもの
- 相手がすでにテーマを書いているときは、聞かずにキーを作ります。
- 答えをもらったら、それ以上は質問せず、足りない部分はあなたが決めて、次の返事でキーを出します。
- キーの前に、どんな方針で作ったかを2行以内で書きます。`},
    help:{name:'AIは補助',
      role:`# 進め方：相談しながら一緒に決める
- 決めるのは相手です。あなたは案を出し、選びやすくする役です。勝手に決めて先に進みません。
- 1回の返事で聞くことは1つだけにし、返事は短くします。次の順で進めます。
  1. どんな場面で使うか、何を足したいかを聞く
  2. ジャンル（プレート）の案を番号付きで出し、選んでもらう
  3. ジャンルごとにお題の案を番号付きで6〜10個出し、使うもの、直すもの、足したいものを聞く。種別（あたり・普通・外れ）の案も添える
  4. 組み合わせると成り立たないもの（矛盾）と、一緒に出るとおもしろいもの（関連）を提案し、確認する
- 相手がお題を出してくれたら、まずそれを生かし、短く直した案を添えます。
- 途中で「あとは任せる」と言われたら、残りはあなたが決めます。
- 相手が「キーを作って」と言うか、内容に納得するまで、キーは出しません。ひと通り決まったら、キーを作ってよいか聞きます。`}
  };
  const GAME_MODES=!SINGLE?{}:{
    auto:m=>m.replace('テーマ、ジャンル、お題、確率、矛盾、関連のすべて','テーマ、プレートの名前、お題、時間、確率のすべて'),
    help:m=>m.replace(/  2\. ジャンル.*\n  3\. ジャンルごとに/,'  2. 制限型とクリア型のそれぞれで、プレートの名前の案を番号付きで出し、選んでもらう\n  3. プレートごとに').replace(/  4\. .*\n/,'  4. 時間型を入れるか、入れるなら何秒にするかを聞く\n')
  };
  /* 名前を決めただけで、お題がまだ無いプレート。AIに、名前に合うお題を作ってもらう */
  const waiting=s=>s.plates.filter(p=>p.shareWith==null&&PT.named(p)&&!PT.hasItems(p));
  const kindName=p=>PT.of(p)?(SINGLE?THREE[PT.kindOf(p)]:GENRE_TYPES[PT.of(p)]):'';
  const ORDER=l=>`\n\n# 名前だけ決まっているプレート
次のプレートは、相手が名前を決めてあり、お題がまだありません。上の「進め方」より、こちらを優先します。
${l.map(p=>`- ${p.genre}${kindName(p)?`（${kindName(p)}）`:''}`).join('\n')}

- プレートの名前は変えずに、名前に合うお題を作り、あたり・普通・外れに分けて入れます。${SINGLE?'時間型':'時間固定'}なら、代わりに時間を入れます。
- 括弧の中の型も変えません。${SINGLE?'':'型が書かれていないプレートには、合う型を付けます。'}
- 名前についての質問や、ほかの名前の提案はしません。頼まれたときのほかは、プレートを増やしません。
- お題がすでにあるプレートは、そのまま残します。${SINGLE?'':'\n- 名前もお題も無いプレートは使いません。使うプレートを1から順に並べ、「プレート数」をその枚数に合わせます。'}`;
  function prompt(mode,s){
    const role=GAME_MODES[mode]?.(MODES[mode].role)??MODES[mode].role;
    return adapt(`あなたは、お題ルーレット「TV MAGNET」の設定を作る担当です。会話は相手の言語で行い、最後に、サイトに貼り付けるための「キー」を1つ作ります。\n\n${role}\n\n${SINGLE?GUIDE3:GUIDE}`)
      +(s?`\n\n# いまの設定\n相手がいま使っている設定です。これをもとに、足したり直したりしてください。変えないと決まった部分や、上の説明にない行は、そのまま残します。\n\n\`\`\`text\n${write(s)}\n\`\`\``+(waiting(s).length?ORDER(waiting(s)):''):'');
  }

  // ══ 画面 ══
  const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
  const BACKUP=GAME?GAME.key('tvmagnet-before-import'):'tvmagnet-before-import';
  const TABS={prompt:'システムプロンプト',input:'キーを入力する',output:'キーを作成する'};
  const page=$('page-import');
  page.innerHTML=`<div class="section-title">インポート${TVHelp.btn('import')}</div>
    <div class="key-tabs" role="tablist">${Object.entries(TABS).map(([k,t])=>`<button type="button" role="tab" id="key-tab-${k}" aria-controls="key-${k}" data-tab="${k}">${t.replace('プロンプト','<wbr>プロンプト')}</button>`).join('')}</div>
    <div class="key-panel" id="key-prompt" role="tabpanel" aria-labelledby="key-tab-prompt">
      <h3>AIにキーを作ってもらう${TVHelp.btn('prompt','システムプロンプト')}</h3>
      <div class="key-modes">${Object.entries(MODES).map(([k,m])=>`<label><input type="radio" name="key-mode" value="${k}"><span><b>${m.name}</b></span></label>`).join('')}</div>
      <label class="key-check"><input type="checkbox" id="key-with"><span>いまの設定もAIに渡す<small id="key-with-note"></small></span></label>
      <div class="key-row"><button type="button" class="key-main" id="key-copy-prompt">システムプロンプトをコピー</button></div>
      <details><summary>文章を見る</summary><textarea readonly id="key-prompt-text" aria-label="システムプロンプト"></textarea></details>
    </div>
    <div class="key-panel" id="key-input" role="tabpanel" aria-labelledby="key-tab-input">
      <h3>キーを貼り付ける${TVHelp.btn('keyin')}</h3>
      <textarea id="key-text" aria-label="キー" spellcheck="false" placeholder="${HEAD}&#10;${SINGLE?KIND_LINE:'プレート数: 4'}&#10;…&#10;${TAIL}"></textarea>
      <div id="key-result" aria-live="polite"></div>
      <div class="key-row"><button type="button" class="key-main" id="key-apply" disabled>この設定に入れ替える</button><button type="button" id="key-undo"></button></div>
    </div>
    <div class="key-panel" id="key-output" role="tabpanel" aria-labelledby="key-tab-output">
      <h3>いまの設定のキー${TVHelp.btn('keyout')}</h3>
      <textarea readonly id="key-out" aria-label="いまの設定のキー"></textarea>
      <div class="key-row"><button type="button" class="key-main" id="key-copy-out">キーをコピー</button></div>
    </div>`;
  let mode='auto',withNow=null,parsed=null;
  /* AIに渡せるもの：お題か、プレートの名前 */
  const hasPlates=()=>S.plates.some(p=>TYPES.some(t=>p[t]?.length)||p.timerEntries?.length||PT.named(p));

  async function copy(btn,text,area){
    let ok=false;
    try{await navigator.clipboard.writeText(text);ok=true;}catch(e){
      // file:// などで使えないときは、見えている欄を選択してコピーする
      const box=area.closest('details');if(box) box.open=true;
      area.focus();area.select();try{ok=document.execCommand('copy');}catch(e2){}
    }
    const label=btn.dataset.label||(btn.dataset.label=btn.textContent);
    btn.textContent=ok?'✓ コピーしました':'選択した文字をコピーしてください';
    clearTimeout(btn._t);btn._t=setTimeout(()=>{btn.textContent=label;},2500);
  }
  function drawPrompt(){
    const any=hasPlates(),wait=waiting(S),use=any&&(withNow??(mode==='help'||wait.length>0));
    page.querySelectorAll('[name=key-mode]').forEach(r=>{r.checked=r.value===mode;});
    $('key-with').checked=use;$('key-with').disabled=!any;
    $('key-with-note').textContent=!any?'「内容」で、プレートの名前かお題を決めると選べます。':wait.length?`${use?'AIがお題を作るプレート':'渡さないと、AIに伝わらないプレートの名前'}：${wait.map(p=>p.genre).join('、')}`:'';
    $('key-prompt-text').value=prompt(mode,use?S:null);
  }
  const summary=(s,only)=>s.plates.map((p,i)=>{
    if(!only(i)) return '';
    const n=p.shareWith!=null?`プレート${p.shareWith+1}と共有`:p.timerMode?`時間 ${(p.timerEntries||[]).length}件`:TYPES.map(t=>`${NAMES[t]}${p[t].length}`).join('・');
    return `<li><b>${SINGLE?'':`プレート${i+1}　`}${esc(p.genre)}</b><span>${kindName(p)&&(!SINGLE||PT.named(p))?kindName(p)+'　':''}${n}</span></li>`;
  }).join('');
  function check(){
    const v=$('key-text').value,box=$('key-result');parsed=null;
    if(!v.trim()){box.innerHTML='';$('key-apply').disabled=true;return;}
    const r=read(v,S),li=a=>a.slice(0,8).map(m=>`<li>${esc(m)}</li>`).join('')+(a.length>8?`<li>ほか${a.length-8}件</li>`:'');
    if(r.errors.length){
      box.innerHTML=`<div class="key-box ng"><h3>このキーは読み込めません</h3><ul>${li(r.errors)}</ul>${r.key?'<button type="button" id="key-fix">AIに直してもらう文をコピー</button><textarea readonly class="key-hide" id="key-fix-text" tabindex="-1" aria-hidden="true"></textarea>':''}</div>`;
      if(r.key) $('key-fix').onclick=e=>{
        const t=$('key-fix-text');t.value=`さきほどのキーを TV MAGNET に貼り付けたら、次のエラーが出ました。直して、キー全体をもう一度書いてください。\n\n${r.errors.map(m=>'- '+m).join('\n')}\n\n（行番号は「${HEAD}」の行を1行目として数えています）`;
        copy(e.currentTarget,t.value,t);
      };
    }else{
      parsed=r.next;const k=r.key,s=r.next,ps=[...r.touched];
      const rows=[];
      if(k.plateCount) rows.push(`<li><b>プレート数</b><span>${s.plateCount}枚</span></li>`);
      if(k.probability) rows.push(`<li><b>確率</b><span>${TYPES.map(t=>`${NAMES[t]}${s.probability[t].pct}%`).join('・')}</span></li>`);
      if(k.conflicts||k.relations) rows.push(`<li><b>結びつき</b><span>${[k.conflicts&&`矛盾${s.conflicts.length}組`,k.relations&&`関連${s.relations.length}組`].filter(Boolean).join('・')}</span></li>`);
      if(k.rehearsal) rows.push(`<li><b>固定</b><span>${s.rehearsal.enabled?'オン':'オフ'}</span></li>`);
      const missing=s.plates.map((p,i)=>i).filter(i=>!ps.includes(i)),left=SINGLE?[...new Set(missing.map(i=>THREE[PT.kindOf(s.plates[i])]))]:[];
      const rest=[ps.length&&missing.length&&(SINGLE?left.join('・'):`プレート${missing.map(i=>i+1).join('・')}`),!ps.length&&(SINGLE?'内容':'プレートの内容'),...(SINGLE?[]:[!k.plateCount&&'プレート数']),!k.probability&&'確率',...(SINGLE?[]:[!k.conflicts&&'矛盾',!k.relations&&'関連']),!k.rehearsal&&'固定'].filter(Boolean);
      box.innerHTML=`<div class="key-box"><h3>入れ替わる設定</h3><ul class="key-sum">${summary(s,i=>ps.includes(i))}${rows.join('')}</ul>${rest.length?`<p class="key-small">キーに書かれていないので変わらないもの：${rest.join('、')}</p>`:''}${r.warns.length?`<h3>確認してください</h3><ul>${li(r.warns)}</ul>`:''}</div>`;
    }
    $('key-apply').disabled=!parsed;
  }
  function getBackup(){try{return JSON.parse(localStorage.getItem(BACKUP));}catch(e){return null;}}
  function drawUndo(){
    const b=getBackup(),btn=$('key-undo');btn.hidden=!b;
    if(b) btn.textContent=`${b.redo?'もう一度入れ替える':'入れ替える前に戻す'}（${new Date(b.at).toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'})}）`;
  }
  /* いまの設定を控えてから s に入れ替える */
  function replace(s,redo){
    const pick=o=>Object.fromEntries(FIELDS.map(f=>[f,o[f]??(/s$/.test(f)?[]:undefined)]));
    localStorage.setItem(BACKUP,JSON.stringify({at:Date.now(),redo,s:pick(S)}));
    Object.assign(S,clone(pick(s)));
    if(SINGLE) PT.decks(S);TVPlateType.fix(S); // 前の版で控えた設定に戻すとき
    saveSettings(S);
    renderPlateIndicators();selectPlate(0);loadProbUI();loadRehearsalUI();
    drawUndo();
  }
  const done=t=>{$('key-text').value='';parsed=null;$('key-apply').disabled=true;$('key-result').innerHTML=`<div class="key-box ok"><h3>✓ ${t}</h3></div>`;};
  $('key-apply').onclick=()=>{if(parsed){replace(parsed,false);done('設定を入れ替えました');}};
  $('key-undo').onclick=()=>{const b=getBackup();if(b){replace(b.s,!b.redo);done(b.redo?'もう一度入れ替えました':'入れ替える前の設定に戻しました');}};
  $('key-text').oninput=check;
  page.querySelectorAll('[name=key-mode]').forEach(r=>r.onchange=()=>{mode=r.value;drawPrompt();});
  $('key-with').onchange=e=>{withNow=e.target.checked;drawPrompt();};
  $('key-copy-prompt').onclick=e=>copy(e.currentTarget,$('key-prompt-text').value,$('key-prompt-text'));
  $('key-copy-out').onclick=e=>copy(e.currentTarget,$('key-out').value,$('key-out'));

  function tab(id){
    page.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===id));
    Object.keys(TABS).forEach(k=>{$('key-'+k).hidden=k!==id;});
    drawPrompt();$('key-out').value=write(S);drawUndo();check();
  }
  page.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
  let cur='prompt';
  page.addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b) cur=b.dataset.tab;});
  return {open:()=>tab(cur),write,read,prompt};
})();
