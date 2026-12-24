/* 演出の設定。4つのデザインで共通（デザインは見た目だけを変える）。
   ホームの「設定 → 演出」で編集し、ルーレットはどのデザインもここの値を読む。
   localStorage の tvmagnet-show に
   {view, count, spin, clear:{mode,by,need,needPt,pts,own}, repel|flip|drop:{on,pct}} の形で入る。
     view  : full=全体表示 / part=部分表示
     count : 残り何秒からカウント音を鳴らすか（0=鳴らさない、3600=毎秒）
     spin  : SPIN から吸着までの秒数（0=標準。枚数に合わせて変わる）
     clear : mode none=なし・goal=達成型・point=ポイント型 / by count=お題の数・pt=ポイント / own=お題ごとの点
             flow false=固定型（need・needPt・pts を使う）・true=流動型（per[プレートの枚数] の need・needPt・pts を使う）。読むときは goal(枚数)
     repel=反発 / flip=磁力反転 / drop=離脱。それぞれの確率で別々に決まり、重なることもある */
window.TVShow=(function(){
  const KEY='tvmagnet-show',RANK='tvmagnet-ranking',KINDS=['repel','flip','drop'],TYPES=[['atari','あたり'],['futsuu','普通'],['hazure','外れ']];
  const LABEL={clear:'達成',limit:'条件'}; // お題の画面に出す、型の名前（クリア型・制限型）
  const COUNT=[1,2,3,4,5,6]; // プレートの枚数
  const SPIN=[3,60]; // 回転の長さで選べる秒数
  const COUNTS=[[0,'なし'],[3,'最後の3秒'],[5,'最後の5秒'],[10,'最後の10秒'],[3600,'毎秒']];
  const read=k=>{try{return JSON.parse(localStorage.getItem(k));}catch(e){return null;}};
  const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
  const num=(v,d,min,max)=>{v=v===''||v==null?NaN:Math.round(Number(v));return Number.isFinite(v)?Math.min(max,Math.max(min,v)):d;};
  /* 壊れた値や足りない項目を、初期値で補う */
  function clean(p){
    p=p||{};const c=p.clear||{},
      rule=(v,d,max)=>({need:num(v?.need,d.need,1,max),needPt:num(v?.needPt,d.needPt,1,9999),pts:Object.fromEntries(TYPES.map(([t])=>[t,num(v?.pts?.[t],d.pts[t],0,9999)]))}),
      base=rule(c,{need:2,needPt:5,pts:{atari:3,futsuu:2,hazure:1}},6),
      one=(k,pct)=>({on:p[k]?.on!==false,pct:num(p[k]?.pct,pct,1,100)});
    return {
      view:p.view==='part'?'part':'full',count:num(p.count,5,0,3600),spin:num(p.spin,0,0,60)&&num(p.spin,0,...SPIN),
      clear:{mode:['none','point'].includes(c.mode)?c.mode:'goal',by:c.by==='pt'?'pt':'count',flow:c.flow===true,...base,
        per:c.per?Object.fromEntries(COUNT.map(k=>[k,rule(c.per[k],{...base,need:Math.min(base.need,k)},k)])):null,
        own:Object.fromEntries(Object.entries(c.own||{}).map(([t,v])=>[t,num(v,0,0,9999)]))},
      repel:one('repel',20),flip:one('flip',20),drop:one('drop',10)
    };
  }
  /* 以前はデザインごとに保存していた。最後に使っていたデザインの値を引き継ぐ */
  function inherit(){
    let d='hig';try{d=localStorage.getItem('tvmagnet-design')||d;}catch(e){}
    const beep=b=>({all:3600,last:5,off:0})[b];
    if(d==='m3'){
      const o=read('tvmagnet-m3');if(!o)return null;const c={...o.clear},t=o.twist||{};if(c.on===false&&!c.mode)c.mode='none';
      return {view:o.show,count:o.timer?.[o.show==='part'?'part':'full']?.count,clear:c,repel:t.repel,flip:t.flip,drop:t.leave};
    }
    if(d==='steel'){const o=read('tvmagnet-steel');return o&&{...o,view:o.view||'part',count:beep(o.beep)};}
    if(d==='hig'){
      const o=read('tvmagnet-hig-fx'),c=read('tvmagnet-hig-score');if(!o&&!c)return null;
      return {...o,count:beep(o?.beep),clear:{mode:o?.clear?.on===false?'none':c?.mode,by:c?.by==='point'?'pt':'count',need:c?.need===0?6:c?.need,needPt:c?.goal,pts:c?.pt,own:c?.own}};
    }
    const o=read('tvmagnet_fx'),s=read('tvmagnet')?.effects?.special;if(!o&&!s)return null;
    const f=s?(Number(s.flip1)||0)+(Number(s.flip2)||0):20,l=s?Number(s.drop)||0:10;
    return {view:o?.view||'part',count:o?.countFrom,clear:o?.goal,repel:{on:s?.repel!==false,pct:o?.repelRate},
      flip:{on:f>0,pct:f||undefined},drop:{on:l>0,pct:l||undefined}};
  }
  const now=clean(null);
  /* now はどこからも同じものを参照するので、入れ替えずに中身だけを更新する */
  function refresh(){const v=clean(read(KEY)),c=Object.assign(now.clear,v.clear);Object.assign(now,v,{clear:c});}
  if(!read(KEY))write(KEY,clean(inherit()));
  refresh();
  addEventListener('storage',e=>{if(e.key===KEY)refresh();if(e.key===RANK&&el&&document.activeElement?.type!=='text')draw();}); // 別の画面のホームで変えたら、次の SPIN から反映する
  addEventListener('pageshow',e=>{if(e.persisted)refresh();});
  const save=()=>write(KEY,now);

  /* どの演出を起こすかを、それぞれの確率で別々に決める。返り値は {repel,flip,drop}。can は今のプレートで起こせるもの（省略可） */
  const roll=can=>Object.fromEntries(KINDS.map(k=>[k,now[k].on&&Math.random()*100<now[k].pct&&(!can||!!can[k])]));
  /* 回転の長さに合わせた、最初の1枚までの時間と1枚ごとの間隔（ms）。
     base は標準の値、tail は最後の1枚が決まってから吸着するまで。長くした分は、間隔が2秒を超えないように、最初の1枚までに回す */
  function pace(base,n,tail){
    if(!now.spin)return base;
    const {SHUFFLE_DUR:s,REVEAL_GAP:g}=base,lead=Math.max(600,now.spin*1000-tail),gap=Math.min(2000,g*lead/(s+(n-1)*g));
    return {SHUFFLE_DUR:lead-(n-1)*gap,REVEAL_GAP:gap};
  }
  /* お題クリアの目標と点。k はプレートの枚数 */
  const goal=k=>now.clear.flow&&now.clear.per?.[k]||now.clear;
  const FLIP_TWO=.25; // 磁力反転が2枚になる割合
  /* 磁力反転で昇格させるお題を選ぶ。外れのお題を、同じジャンルの当たりに変える。
     items=今のお題 / max=何枚まで / list(i)=i 番目のお題の一覧 / fits(items,i,text)=置けるか / skip(i,選んだもの)=対象にしない。返り値は [{i,item}] */
  function promote(items,max,list,fits,skip){
    const after=[...items],hit=[];
    while(hit.length<max){
      const c=items.flatMap((it,i)=>{
        if(it.type!=='hazure'||hit.some(t=>t.i===i)||skip(i,hit))return [];
        const up=list(i).filter(x=>x.type==='atari'&&fits(after,i,x.text));
        return up.length?[{i,item:up[Math.floor(Math.random()*up.length)]}]:[];
      });
      if(!c.length)break;
      const t=c[Math.floor(Math.random()*c.length)];after[t.i]=t.item;hit.push(t);
    }
    return hit;
  }
  /* 大きな数字などの見た目を付ける、終わりの秒数 */
  const lastSec=()=>now.count>10?10:now.count||5;

  // ══ ホームの「演出」ページ ══
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  const plates=()=>(read('tvmagnet')?.plates||[]).slice(0,6);
  const lines=l=>(l||[]).map(t=>typeof t==='string'?t:t?.text||'').map(t=>t.split(/\s*[>＞]\s*/)[0].trim()).filter(Boolean);
  function ownItems(){
    const ps=plates(),seen=new Set();
    return ps.filter(p=>!p.timerMode&&['clear','limit'].includes(p.genreType)).flatMap(p=>{const q=p.shareWith!=null&&ps[p.shareWith]||p;return TYPES.flatMap(([t])=>lines(q[t]).map(text=>({text,type:t})));})
      .filter(i=>!seen.has(i.text)&&seen.add(i.text));
  }
  const seg=(name,label,list,v)=>`<div class="tvs-seg" role="radiogroup" aria-label="${label}">${list.map(([k,t])=>`<label><input type="radio" name="tvs-${name}" value="${k}"${k===v?' checked':''}><span>${t}</span></label>`).join('')}</div>`;
  const field=(name,v,unit,label,min,max,more='')=>`<span class="tvs-num"><input type="number" inputmode="numeric" name="tvs-${name}" min="${min}" max="${max}" value="${v}" aria-label="${label}"${more}>${unit}</span>`;
  const sw=(name,label,on)=>`<input type="checkbox" role="switch" class="tvs-sw" name="tvs-${name}" aria-label="${label}"${on?' checked':''}>`;
  const row=(t,small,ctl)=>`<div class="tvs-row"><div><b>${t}</b>${small?`<small>${small}</small>`:''}</div>${ctl}</div>`;
  const MODE={none:'判定も集計もしません',goal:'目標に届いたかで、その回が達成かどうかを決めます',point:'達成したお題のポイントを足して記録します'};
  /* 流動型: 枚数ごとの目標と点 */
  function perTable(c,pt){
    const cols=[...(c.mode==='goal'?[c.by==='pt'?['needPt','目標（点）',1,9999]:['need','目標（つ）',1]]:[]),...(pt?TYPES.map(([t,n])=>['pts-'+t,n,0,9999]):[])];
    return `<table class="tvs-per"><thead><tr><th scope="col">枚数</th>${cols.map(([,t])=>`<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${COUNT.map(k=>`<tr><th scope="row">${k}枚</th>${cols.map(([f,t,min,max])=>{
      const v=c.per[k],[g,y]=f.split('-');return `<td><input type="number" inputmode="numeric" name="tvs-per" data-n="${k}" data-f="${f}" min="${min}" max="${max||k}" value="${y?v[g][y]:v[g]}" aria-label="${k}枚のときの${t}"></td>`;}).join('')}</tr>`).join('')}</tbody></table>`;
  }
  let el=null,ownOpen=false;
  function draw(){
    if(!el)return;
    const c=now.clear,own=ownItems(),pt=c.mode==='point'||(c.mode==='goal'&&c.by==='pt'),st=read('tvmagnet')||{};
    const typed=plates().some(p=>!p.timerMode&&['clear','limit'].includes(p.genreType)),set=own.filter(i=>Object.hasOwn(c.own,i.text)).length;
    const d=ranking(),ok=byOk(d),last=d.log.at(-1);
    const fx=(k,t,s,warn)=>row(t,s+(now[k].on&&warn?`<em>${warn}</em>`:''),field(k+'-pct',now[k].pct,'%',t+'が出る確率',1,100,now[k].on?'':' disabled')+sw(k,t,now[k].on));
    el.innerHTML=`
      <div>
      <section><h3>結果表示</h3>
        ${row('お題の出し方',now.view==='full'?'お題を画面いっぱいに出します。タイマーは数字で数えます':'磁石の下にお題を出します。タイマーは磁石が1周して知らせます',seg('view','お題の出し方',[['full','全体表示'],['part','部分表示']],now.view))}
        ${row('カウント音','全体表示のタイマーで鳴ります。途中のお知らせの間隔は「内容」のプレート1で決めます',`<select name="tvs-count" aria-label="カウント音">${(COUNTS.some(([v])=>v===now.count)?COUNTS:[...COUNTS,[now.count,`最後の${now.count}秒`]]).map(([v,t])=>`<option value="${v}"${v===now.count?' selected':''}>${t}</option>`).join('')}</select>`)}
      </section>
      <section><h3>お題クリア</h3>
        ${row('形',MODE[c.mode],seg('mode','お題クリアの形',[['none','なし'],['goal','達成型'],['point','ポイント型']],c.mode))}
        ${c.mode!=='none'?row('決め方','',seg('flow','目標とポイントの決め方',[['fix','固定型'],['flow','流動型']],c.flow?'flow':'fix')):''}
        ${c.mode==='goal'?row('達成の目標','',`<select name="tvs-by" aria-label="目標の決め方"><option value="count">お題の数</option><option value="pt"${c.by==='pt'?' selected':''}>ポイント</option></select>`+(c.flow?'':c.by==='pt'?field('needPt',c.needPt,'点以上','目標のポイント',1,9999):field('need',c.need,'つ以上','目標の数',1,6))):''}
        ${c.flow&&c.mode!=='none'?perTable(c,pt):''}
        ${pt&&!c.flow?TYPES.map(([t,n])=>row(n+'のお題','',field('pts-'+t,c.pts[t],'点',n+'のポイント',0,9999))).join(''):''}
        ${pt&&own.length?`<details${ownOpen?' open':''}><summary>お題ごとに点を変える<small>${set?set+'つ変更中':'空欄は種別の点'}</small></summary>${own.map(i=>row(esc(i.text),'',field('own',Object.hasOwn(c.own,i.text)?c.own[i.text]:'','点',esc(i.text)+'のポイント',0,9999,` data-t="${esc(i.text)}" placeholder="${c.flow?'':c.pts[i.type]}"`))).join('')}</details>`:''}
        ${c.mode!=='none'&&!typed?'<p>判定できるお題がまだありません。「内容」で、ジャンルの型をクリア型か制限型にしてください。</p>':''}
      </section>
      </div><div>
      <section><h3>ルーレット中の演出</h3>
        ${row('回転の長さ','',seg('spinby','回転の長さ',[['std','標準'],['sec','秒数で決める']],now.spin?'sec':'std'))}
        ${now.spin?row('回す秒数','',field('spin',now.spin,'秒','回す秒数',...SPIN)):''}
        ${fx('repel','反発','矛盾した2つのお題がぶつかり、片方が別のお題に変わります',(st.conflicts||[]).length?'':'矛盾の組がまだ無いので起きません。「内容」のカードで登録できます')}
        ${fx('flip','磁力反転','くっついた瞬間にお題が弾かれ、外れが当たりに昇格します','')}
        ${fx('drop','離脱','昇格すると見せて、お題が1つ外れます。プレートが3枚以上のときに起きます','')}
      </section>
      <section><h3>ランキング</h3>
        ${c.mode==='none'?'<p>お題クリアが「なし」の間は、記録されません。</p>':''}
        ${d.users.length?row('今の話す人','「結果発表」したとき、この人の記録になります。ルーレット画面でも選べます',`<select name="tvs-talker" aria-label="今の話す人"><option value="">選ばない</option>${d.users.map(u=>`<option value="${esc(u.id)}"${u.id===d.now?' selected':''}>${esc(u.name)}</option>`).join('')}</select>`):''}
        ${d.users.map(u=>`<div class="tvs-row" data-u="${esc(u.id)}"><input type="text" name="tvs-uname" maxlength="12" value="${esc(u.name)}" aria-label="名前"><span class="tvs-pt">${total(d,u.id)}${ok?'回':'点'}</span><button type="button" class="tvs-btn" data-act="del">削除</button>${sw('show',u.name+'をランキングに出す',u.show!==false)}</div>`).join('')}
        ${d.users.length<USERS?'<div class="tvs-row"><input type="text" id="tvs-name" maxlength="12" placeholder="名前を入力" aria-label="追加する人の名前"><button type="button" class="tvs-btn" data-act="add">追加</button></div>':''}
        ${c.mode==='goal'?row('順位の決め方','',seg('rankby','順位の決め方',[['ok','達成した回数'],['pt','ポイント合計']],ok?'ok':'pt')):''}
        ${last?row('直前の記録',`${esc(d.users.find(u=>u.id===last.u)?.name||'名前なし')}　${last.pts}点${last.ok==null?'':last.ok?'・達成':'・未達成'}`,'<button type="button" class="tvs-btn" data-act="undo">取り消す</button><button type="button" class="tvs-btn" data-act="wipe">すべて消す</button>'):''}
        <p>スイッチを入れた人がランキングに出ます。${d.users.length>=USERS?`登録できるのは${USERS}人までです。`:''}ランキングは、ルーレット画面の「ランキング」か R キーで出します。</p>
      </section>
      </div>`;
  }
  const ranking=()=>Object.assign({users:[],now:null,by:null,log:[]},read(RANK));
  const USERS=16;
  /* 順位の決め方。ポイント型は、いつもポイントの合計 */
  const byOk=d=>now.clear.mode==='goal'&&d.by!=='pt';
  const total=(d,id)=>d.log.filter(l=>l.u===id).reduce((s,l)=>s+(byOk(d)?+(l.ok===true):l.pts),0);
  const editRank=f=>{const d=ranking();f(d);write(RANK,d);};
  function add(){
    const i=el.querySelector('#tvs-name');if(!i)return;const name=i.value.trim();if(!name){i.focus();return;}
    editRank(d=>{const id='u'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);d.users.push({id,name,show:true});if(!d.now)d.now=id;});
    draw();el.querySelector('#tvs-name')?.focus({preventScroll:true});
  }
  function change(t){
    const k=t.name.slice(4),c=now.clear,[g,y]=k.split('-');
    if(k==='view')now.view=t.value;
    else if(k==='count')now.count=Number(t.value);
    else if(k==='spinby')now.spin=t.value==='sec'?now.spin||8:0;
    else if(k==='spin')now.spin=num(t.value,now.spin,...SPIN);
    else if(k==='mode'||k==='by')c[k]=t.value;
    else if(k==='flow'){c.flow=t.value==='flow';if(c.flow&&!c.per)c.per=clean({clear:{...c,per:{}}}).clear.per;} // はじめは固定型の値から
    else if(k==='per'){const v=c.per[t.dataset.n],[a,b]=t.dataset.f.split('-'),o=b?v[a]:v,f=b||a;o[f]=num(t.value,o[f],Number(t.min),Number(t.max));}
    else if(k==='need')c.need=num(t.value,c.need,1,6);
    else if(k==='needPt')c.needPt=num(t.value,c.needPt,1,9999);
    else if(g==='pts')c.pts[y]=num(t.value,c.pts[y],0,9999);
    else if(k==='own'){if(t.value==='')delete c.own[t.dataset.t];else c.own[t.dataset.t]=num(t.value,0,0,9999);}
    else if(k==='show'){const id=t.closest('[data-u]').dataset.u;editRank(d=>{d.users.find(u=>u.id===id).show=t.checked;});return;}
    else if(k==='uname'){const id=t.closest('[data-u]').dataset.u;editRank(d=>{const u=d.users.find(u=>u.id===id);u.name=t.value.trim()||u.name;});}
    else if(k==='talker')editRank(d=>{d.now=t.value||null;});
    else if(k==='rankby')editRank(d=>{d.by=t.value;});
    else if(KINDS.includes(k))now[k].on=t.checked;
    else if(y==='pct')now[g].pct=num(t.value,now[g].pct,1,100);
    else return;
    save();
    if(t.type==='number'){ // 数字は、欄を残したまま値だけ直す（Tab で次の欄へ移れるように）
      const box=el,pick=e=>[...e.querySelectorAll('input[type=number],summary small')],old=pick(box);
      el=document.createElement('div');draw();const fresh=pick(el);el=box;
      old.forEach((e,i)=>{const f=fresh[i];if(e.tagName==='SMALL')e.textContent=f.textContent;else{e.value=f.value;e.placeholder=f.placeholder;}});
      return;
    }
    // 描き直しても、キーボードの位置を保つ
    const who=t.closest('[data-u]')?.dataset.u;
    const all=()=>[...el.querySelectorAll('input,select,button,summary')],same=e=>e.name===t.name&&(t.type!=='radio'||e.value===t.value)&&e.closest('[data-u]')?.dataset.u===who;
    const at=document.activeElement===t?null:all().indexOf(document.activeElement);
    draw();(at==null?all().find(same):all()[at])?.focus({preventScroll:true});
  }
  function mount(box){
    el=box;el.classList.add('tvs');draw();
    el.addEventListener('change',e=>{if(e.target.name?.startsWith('tvs-'))change(e.target);});
    el.addEventListener('toggle',e=>{if(e.target.tagName==='DETAILS')ownOpen=e.target.open;},true);
    el.addEventListener('keydown',e=>{if(e.target.id==='tvs-name'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();add();}});
    el.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      const act=b.dataset.act;if(!act)return;
      if(act==='add')return add();
      // 消す操作は、同じボタンをもう一度押したときだけ実行する
      if(!b.dataset.sure){const old=b.textContent;b.dataset.sure=1;b.textContent=act==='del'?'記録ごと削除':'もう一度押す';setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.textContent=old;}},3000);return;}
      const id=b.closest('[data-u]')?.dataset.u;
      editRank(d=>{
        if(act==='undo')d.log.pop();
        else if(act==='wipe')d.log=[];
        else{d.users=d.users.filter(u=>u.id!==id);d.log=d.log.filter(l=>l.u!==id);if(d.now===id)d.now=d.users[0]?.id||null;}
      });
      draw();
    });
  }
  return {LABEL,now,save,roll,pace,goal,promote,lastSec,FLIP_TWO,mount,draw,HOME:'home.html#settings-show'};
})();
