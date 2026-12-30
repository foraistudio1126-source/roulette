/* 親の画面と参加者の画面で共通の部品：通信・カード・音 */
export const $=id=>document.getElementById(id);
export const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
export const code=(/^\d{5}$/.exec(new URLSearchParams(location.search).get('r')??'')||[''])[0];
export const store={
  get(k){try{return JSON.parse(localStorage.getItem('hyakufuda-'+k));}catch{return null;}},
  set(k,v){try{localStorage.setItem('hyakufuda-'+k,JSON.stringify(v));}catch{}}
};
/* 画面ごとの要素を作る。文字はいつも textContent で入れる */
export function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}

const SUIT=[
  '<path d="M12 1.5c1.6 4 9.5 7 9.500 12.300a4.700 4.700 0 0 1-8.300 3c.2 2.500 1.200 4.300 2.800 5.700H8c1.600-1.400 2.600-3.200 2.800-5.700a4.700 4.700 0 0 1-8.300-3C2.500 8.500 10.400 5.500 12 1.500z"/>',
  '<path d="M12 22C10.200 17.800 1.800 13.700 1.800 7.700A5.200 5.200 0 0 1 12 5.900a5.200 5.200 0 0 1 10.200 1.800C22.200 13.700 13.800 17.800 12 22z"/>',
  '<path d="M12 1.500c2.200 4 4.700 7.300 8 10.500-3.300 3.200-5.800 6.500-8 10.500-2.200-4-4.700-7.300-8-10.500 3.300-3.200 5.800-6.500 8-10.500z"/>',
  '<path d="M12 1.800a4.700 4.700 0 0 1 4.100 7 4.700 4.700 0 1 1-2.900 7.900c.2 2.400 1.200 4.300 2.800 5.800H8c1.600-1.500 2.600-3.400 2.800-5.800a4.700 4.700 0 1 1-2.900-7.900 4.700 4.700 0 0 1 4.100-7z"/>'
];
export const suit=n=>`<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${SUIT[n%4]}</svg>`;

/* カードを1枚作る。face(n) で数字の面、write(text,name) で答えと名前を書く。マークは飾りで、意味はない */
export function makeCard(){
  const c=el('div','card'),box=el('div','in'),back=el('div','face back'),front=el('div','face front');
  c.append(box);box.append(back,front);
  let text='',name='',num=null;
  const say=()=>{const s=el('div','say'),f=el('div','fit',text);s.append(f);return s;};
  const draw=()=>{
    back.replaceChildren();front.replaceChildren();
    if(text)back.append(say());else{const m=el('div','mark');m.innerHTML=suit(0);back.append(m);}
    if(name)back.append(el('div','who',name));
    if(num!=null){
      c.classList.toggle('red',num%4===1||num%4===2);
      for(const k of ['ix','ix r']){const i=el('div',k+' latin'+(num>99?' wide':''),num);i.insertAdjacentHTML('beforeend',suit(num));front.append(i);}
      front.append(el('div','num latin'+(num>99?' wide':''),num));
      if(text)front.append(say());if(name)front.append(el('div','who',name));
    }
    c.classList.toggle('plain',!text);
    c.setAttribute('aria-label',[name,text,c.classList.contains('up')?num:null].filter(x=>x!=null&&x!=='').join('、'));
  };
  c.write=(t,n)=>{if(t===text&&n===name)return false;text=t;name=n;draw();return true;};
  c.face=n=>{if(n===num)return false;num=n;draw();return true;};
  c.turn=up=>{c.classList.toggle('up',up);c.setAttribute('aria-label',[name,text,up?num:null].filter(x=>x!=null&&x!=='').join('、'));};
  c.fit=()=>{for(const f of c.querySelectorAll('.fit'))fit(f);for(const w of c.querySelectorAll('.who'))shrink(w);};
  draw();return c;
}
/* 枠に入るいちばん大きい文字にする（単位はカードの幅の%） */
function fit(f){
  const box=f.parentElement,q=getComputedStyle(box),h=box.clientHeight-parseFloat(q.paddingTop)-parseFloat(q.paddingBottom);if(h<=0)return;
  for(const [wrap,min] of [['normal',9],['anywhere',4]]){ // まず文節で折り、入らないときだけ言葉の途中で折る
    f.style.overflowWrap=wrap;
    for(let s=17;s>=min;s-=.5){f.style.fontSize=s+'cqw';if(f.scrollHeight<=h+1&&f.scrollWidth<=f.clientWidth+1)return;}
  }
}
function shrink(w){w.style.fontSize='';const base=w.closest('.front')?8:9;for(let s=base;s>=4&&w.scrollWidth>w.clientWidth;s-=.5)w.style.fontSize=s+'cqw';}

/* お題のものさし */
export function scale(e,t){
  const side=(n,s)=>{const x=el('span');x.append(el('b','latin',n));if(s)x.append(el('span','',s));return x;};
  e.replaceChildren(side(1,t.lo),el('i'),side(100,t.hi));
}

/* いまの場面の見出しと、親が次に押すボタン。t: 送る操作、ok: 押せるか、note: 待っているもの・押せない理由、hurry: 待たずに進むので、2回押して確かめる */
export function step(s){
  const n=s.players.length,it=s.deal>1?'カード':'人',k=f=>s.players.filter(p=>p[f]).length;
  const wait=()=>{const l=s.players.filter(p=>!p.voted);return l.length>3?`あと${l.length}人の投票を待っています`:l.map(p=>p.name+'さん').join('、')+'の投票を待っています';};
  const poll=()=>{const c=k('voted');return {t:'close',label:`${n-c}人を待たずに決める`,ok:c>0,hurry:true,note:wait()};};
  switch(s.phase){
    case 'topic':{const c=k('themed');return {head:'お題を出し合おう',t:'ballot',label:n>1&&c&&c<n?`${n-c}人を待たずに進む`:'投票へ進む',ok:n>1&&c>0,hurry:c<n,
      note:n<2?`あと${2-n}人入ると始められます`:c<n?`あと${n-c}人がお題を書いています${c===1?'（いま進むと、投票なしで決まります）':''}`:'全員のお題がそろいました'};}
    case 'vote':return {head:s.final?'同数！ 決戦投票':'どのお題で遊ぶ？',ask:s.final?'同じ票数だったお題から、もう一度選んでください':'遊びたいお題を1つ押してください',...poll()};
    case 'pick':return {head:s.final?'また同数！ 親が決める':'同数！ 親が決める',note:s.host?'遊びたいお題を押してください':'親が選んでいます'};
    case 'write':{const c=k('sent');return {t:'reveal',label:c<n&&c>1?`${n-c}人を待たずにめくる`:'めくる投票へ',ok:c>1,hurry:c<n,note:c<n?`あと${n-c}人`:'全員の答えが届きました'};}
    case 'guess':return {ask:s.final?'同数！ 決戦投票':`いちばん小さいと思う${it}に投票`,...poll()};
    case 'choose':return {note:(s.final?'また同数！ ':'同数！ ')+(s.host?`次にめくる${it}を押してください`:`親がめくる${it}を選んでいます`)};
    default:return {t:'next',label:'次のお題へ',ok:true,note:''};
  }
}
/* 進行のボタン。待たずに進むときだけ、2回押して確かめる。label(g) がボタンの文字を返す */
export function advance(b,now,go){
  let armed=0;
  const off=()=>{clearTimeout(armed);armed=0;};
  b.addEventListener('click',()=>{
    const g=now();if(!g?.t||!g.ok)return;
    if(g.hurry&&!armed){b.textContent='もう一度押すと、待たずに進む';armed=setTimeout(()=>{off();b.textContent=now()?.label??'';},3000);return;}
    off();go(g.t);
  });
  return {label:g=>{if(armed&&!g.hurry)off();return armed?'もう一度押すと、待たずに進む':g.label??'';},off};
}
/* 1人が引く枚数。親だけが変えられる。返した関数に部屋の様子を渡すと、表示を合わせる */
export function dealer(e,set){
  const b=(t,l,d)=>{const x=el('button','btn plate',t);x.type='button';x.setAttribute('aria-label',l);x.onclick=()=>{n+=d;show();set(n);};return x;};
  let n=1,s=null;const less=b('−','1枚減らす',-1),more=b('＋','1枚増やす',1),num=el('b','latin'),sum=el('small');num.setAttribute('aria-live','polite');
  const box=el('div','step');box.append(less,num,more);e.append(el('span','','1人が引く枚数'),box,sum);
  const show=()=>{
    num.textContent=n;less.hidden=more.hidden=!s.host;less.disabled=n<=1;more.disabled=n>=s.maxDeal;
    const p=s.players.length;sum.textContent=p>1?`全部で${n*p}枚`+(s.host&&n>=s.maxDeal&&n<5?'（この人数の上限）':''):'';
  };
  return m=>{s=m;n=m.deal;show();};
}
/* 参加用のQRコード */
export function qr(e,link){
  const q=qrcode(0,'M');q.addData(link);q.make();
  const n=q.getModuleCount();let d='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))d+=`M${x} ${y}h1v1h-1z`;
  e.innerHTML=`<svg viewBox="-1 -1 ${n+2} ${n+2}" shape-rendering="crispEdges" role="img" aria-label="参加用のQRコード"><path d="${d}"/></svg>`;
}
/* お題の候補を並べる。press を渡すと押せる */
export function ballot(e,s,press){
  const at=document.activeElement?.dataset?.i;
  e.replaceChildren(...s.cands.map((c,i)=>{
    const own=c.mine&&s.phase==='vote'&&s.players.length>2,on=s.phase==='vote'&&s.me?.vote===i,b=el(press?'button':'div','cand plate'+(on?' on':''));
    b.append(el('b','',c.text));if(c.lo||c.hi)b.append(el('small','',`1 ${c.lo||'小さい'}　→　100 ${c.hi||'大きい'}`));
    if(on)b.append(el('em','','投票しました'));else if(c.mine)b.append(el('em','','自分のお題'));
    if(c.votes.length)b.append(chips(c.votes));
    if(press){b.type='button';b.dataset.i=i;b.disabled=own;b.setAttribute('aria-pressed',on);b.onclick=()=>press(i);}
    return b;
  }));
  if(at!=null)e.querySelector(`[data-i="${at}"]`)?.focus();
}

/* 部屋につなぐ。変わるまで返事を待つ通信をくり返す。切れたら自動でつなぎ直す
   send は順番に1つずつ送る。返すのは、通ったかどうか（Promise） */
export function connect(who,{state,error,gone}){
  const note=$('net');
  let v=0,over=false,tries=0,line=Promise.resolve(),poll=null,wake=null;
  const post=async(body,ctl,limit)=>{
    const t=setTimeout(()=>ctl.abort(),limit);
    try{return await(await fetch('api/rooms/'+code,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...who(),...body}),signal:ctl.signal})).json();}
    finally{clearTimeout(t);}
  };
  const take=d=>{
    if(over)return;
    if(d.gone){over=true;poll?.abort();gone(d.gone);}
    else if(d.state&&d.v>v){v=d.v;state(d.state);}
  };
  const again=()=>{wake?.();poll?.abort();};
  const rest=ms=>new Promise(r=>{const t=setTimeout(r,ms);wake=()=>{clearTimeout(t);r();};});
  const lost=()=>{if(tries++){note.textContent='つなぎ直しています…';note.hidden=false;}return rest(Math.min(8000,400*2**Math.min(tries,5)));};
  async function listen(){
    while(!over){
      if(document.hidden){await rest(6e5);continue;} // 見ていない間は通信しない
      const me=poll=new AbortController();
      try{const d=await post({v},me,40000);if(d.error)throw new Error(d.error);tries=0;note.hidden=true;take(d);}
      catch{if(!over&&!me.fresh)await lost();}
    }
  }
  /* スマホで画面を消して戻ったとき、すぐにつなぎ直す */
  addEventListener('visibilitychange',()=>{if(!document.hidden&&!over){if(poll)poll.fresh=true;again();}});
  const send=m=>line=line.then(async()=>{
    if(over)return false;
    try{
      const d=await post({m},new AbortController(),15000);
      if(!d.error){take(d);return !over;}
      if(d.join)over=true;
      error({text:d.error,join:d.join});
    }catch{error({text:'送れませんでした。もう一度お試しください'});}
    if(!over){v=0;if(poll)poll.fresh=true;again();} // 手元の画面を、いまの部屋に合わせ直す
    return false;
  });
  send.idle=()=>line;
  (async()=>{
    const {role,name}=who();
    while(role==='player'&&!over&&!v){ // 名前を届けてから待ち受ける
      try{const d=await post({m:{t:'hello',name}},new AbortController(),15000);
        if(d.error){if(!d.join)throw new Error(d.error);over=true;error({text:d.error,join:true});return;}
        tries=0;note.hidden=true;take(d);}
      catch{await lost();}
    }
    listen();
  })();
  return {send};
}

/* 効果音。スマホでは、1度でも画面を押したあとなら、押していないときにも鳴らせる */
let ctx=null;const sounds={};
const load=name=>sounds[name]??=fetch(`se/${name}.mp3`).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).catch(()=>{delete sounds[name];});
function wake(){
  try{ctx??=new (window.AudioContext||window.webkitAudioContext)();}catch{return;}
  if(ctx.state!=='running')ctx.resume().catch(()=>{});
  ['snap','start','reveal','judge_ok','judge_ng','judge_crit','judge_fumble'].forEach(load);
}
for(const t of ['pointerup','keydown'])addEventListener(t,wake,true);
export async function se(name,vol=.7,after=0){
  if(after)await new Promise(r=>setTimeout(r,after));
  if(document.hidden||store.get('mute')||ctx?.state!=='running')return;
  const b=await load(name);if(!b)return;
  const a=ctx.createBufferSource(),g=ctx.createGain();a.buffer=b;g.gain.value=vol;a.connect(g).connect(ctx.destination);a.start();
}
/* 最後の結果の音：全部そろう・1枚ちがい・2枚以上ちがい */
export const ending=bad=>se(bad>1?'judge_fumble':bad?'judge_ng':'judge_crit',.8);

/* ライフ（人数−2）。missed: 順番ちがいの枚数。足りなくなったらマイナスで出す */
export function life(e,s,missed){
  const left=s.life-missed,was=+(e.dataset.left??left);e.dataset.left=left;
  const box=el('span','hearts');
  if(s.life>8){box.innerHTML=`<i>${suit(1)}</i>`;box.append(el('b','latin',Math.max(0,left)+' / '+s.life));}
  else for(let k=0;k<s.life;k++){const h=el('i',k<left?'':k<was?'off now':'off');h.innerHTML=suit(1);box.append(h);}
  e.replaceChildren(el('small','','ライフ'),box);
  if(left<0||!s.life)e.append(el('b','latin'+(left<0?' minus':'')+(left<was?' now':''),left<0?'−'+-left:'0'));
  e.setAttribute('aria-label','ライフ '+left);
}

/* 名前の札を並べる（だれが投票したか） */
export function chips(names,cls=''){const e=el('div','chips '+cls);e.append(...names.map(n=>el('span','',n)));return e;}

/* 決まったときの演出。お題は札が裏返って出る。押すと飛ばせる。閉じたら、返した Promise が終わる */
function verdict(s){
  document.querySelector('.fate')?.remove();
  const {kind,how,board}=s.last,tie=kind==='tie',flip=kind==='flip',f=el('div','fate '+kind+(board.reduce((k,b)=>k+b.names.length,0)>9?' big':'')),c=el('div','fcard'),front=el('div','ffront plate');
  const many=s.deal>1,text=flip?many?s.last.text:s.last.name+'さん':s.topic.text,n=[...text].length,win=!tie&&how==='vote'?board[0]:null;
  if(tie)front.append(el('p','',how==='host'?'親が決めます':'決戦投票へ'),el('h2','','同数！'));
  else{
    front.append(el('p','',(flip?many?'めくるカード':'めくる人':'お題')+(how==='host'?'を親が決定！':'決定！')),el('h2',n>24?'xl':n>12?'l':'',text));
    if(flip)front.append(el('p','say',many?s.last.name+'さん':s.last.text));
    else{const m=el('div','sc scale');scale(m,s.topic);front.append(m);if(s.topic.by)front.append(el('p','by',s.topic.by+'さんのお題'));}
  }
  if(win){const d=el('div','won');d.append(el('b','',win.names.length+'票'),chips(win.names));front.append(d);}
  const others=win?board.slice(1):board;
  if(others.length){
    const l=el('ul','tally'+(others.length>4?' many':''));
    for(const o of others){const li=el('li');li.append(el('b','',o.label),el('i','',o.names.length+'票'),chips(o.names));l.append(li);}
    front.append(l);
  }
  if(kind==='topic'){const back=el('div','fback');back.innerHTML=`<span>${suit(0)}</span>`;c.append(back);}
  c.append(front);if(!tie)f.append(el('div','rays'));f.append(c);f.setAttribute('role','status');document.body.append(f);
  if(kind==='topic'){se('snap',.7,calm?0:450);se('start',.8,calm?0:750);}else if(flip)se('start',.7,calm?0:200);else se('snap',.7);
  return new Promise(done=>{
    const end=()=>{clearTimeout(t);f.onclick=null;f.classList.add('out');setTimeout(()=>f.remove(),300);done();};
    const t=setTimeout(end,(kind==='topic'?3400:2800)+Math.min(1600,others.length*400));f.onclick=end;
  });
}
/* 届いた部屋の様子を draw(いま, 前) に渡す。何かが決まったときは、演出が終わるまで次の画面を待たせる */
export function stage(draw){
  let last=null,held=null,busy=false,over=false;
  const push=async m=>{
    if(over)return;
    if(busy){held=m;return;}
    const was=last;last=m;
    if(was&&m.last&&m.last.n!==was.last?.n){busy=true;await verdict(m);busy=false;if(over)return;}
    draw(m,was);
    if(held){const h=held;held=null;push(h);}
  };
  push.stop=()=>{over=true;document.querySelector('.fate')?.remove();};
  return push;
}
