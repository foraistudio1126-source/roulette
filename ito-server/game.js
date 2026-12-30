/* 百札の進行。通信も保存も持たない、決まりだけのファイル（game.test.js で確かめる）
   phase: topic（全員がお題を出す）→ vote（お題の投票）⇄ pick（親がお題を選ぶ）→ write（引く・書く）
          → guess（だれをめくるかの投票）⇄ choose（親がめくる人を選ぶ）を、カードがなくなるまで → done（結果）
   投票はどちらも同じ決まり：同数なら決戦をもう1回。決戦も同数なら、親が選ぶ。2人だけのときは決戦をせず、割れたら親が選ぶ */
export const MAX_PLAYERS=18,TOP=100,MAX_TEXT=30,MAX_NAME=10,MIN_CARDS=2;

const clean=(s,n)=>[...String(s??'').replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu,' ').trim()].slice(0,n).join('');
/* 1〜max の偏りのない乱数 */
function roll(max){const a=new Uint16Array(1),top=65536-65536%max;do crypto.getRandomValues(a);while(a[0]>=top);return a[0]%max+1;}
function shuffle(a){for(let i=a.length;i>1;i--){const j=roll(i)-1;[a[i-1],a[j]]=[a[j],a[i-1]];}return a;}

/* 参加者の操作。親も参加者なので、進行の操作（run）と分ける */
export const PLAYS=new Set(['theme','vote','draw','send','unsend']);

/* cands: いまの投票の候補、votes: {参加者: 候補の番号}、final: 決戦か、turn: 候補が変わるたびに増える番号
   line: めくった人（めくった順）、rest: まだめくっていない人
   last: 直前に決まったこと（決定の演出に使う）。n: 決まるたびに変わる番号、kind: topic・flip・tie、how: vote（投票）・host（親）・only（候補が1つ）、board: 票の内訳
   life: ライフ（人数−2）。めくり始めるときに決まる。見せるだけで、なくなっても続く */
const fresh=()=>({phase:'topic',topic:{text:'',lo:'',hi:'',by:''},cands:[],votes:{},final:false,line:[],rest:[],life:null,last:null});
export const newRoom=()=>({...fresh(),round:0,turn:0,players:[]});

const find=(g,id)=>g.players.find(p=>p.id===id);
const no=m=>({error:m});
const VOTING=['vote','guess'],CHOOSING=['pick','choose'];

export function join(g,{id,name}){
  name=clean(name,MAX_NAME);
  const old=find(g,id);
  if(old){if(name)old.name=name;return {};}
  if(!name)return no('名前を入れてください');
  if(g.players.length>=MAX_PLAYERS)return no(`この部屋は${MAX_PLAYERS}人でいっぱいです`);
  g.players.push({id,name,number:null,text:'',sent:false,theme:null});
  return {};
}

/* 参加者の操作。draw は試験のときだけ差し替える */
export function play(g,id,m,draw=roll){
  const p=find(g,id);if(!p)return no('部屋に入り直してください');
  if(m.t==='theme'){
    if(g.phase!=='topic')return no('お題はしめ切られました');
    const text=clean(m.text,40);if(!text)return no('お題を入れてください');
    p.theme={text,lo:clean(m.lo,16),hi:clean(m.hi,16)};return {};
  }
  if(m.t==='vote'){
    if(!VOTING.includes(g.phase)||m.turn!==g.turn)return no('投票が次に進みました。もう一度選んでください');
    const c=Number.isInteger(m.i)&&g.cands[m.i];if(!c)return no('できない操作です');
    if(g.phase==='vote'&&c.by===id&&g.players.length>2)return no('自分のお題には投票できません'); // 2人のときと、めくる投票では、自分にも入れられる
    g.votes[id]=m.i;allVoted(g);return {};
  }
  if(m.t==='draw'){
    if(g.phase!=='write')return no('いまは引けません');
    if(p.number)return {};
    const used=new Set(g.players.map(q=>q.number));let n;do n=draw(TOP);while(used.has(n));
    p.number=n;return {};
  }
  if(m.t==='send'){
    if(g.phase!=='write')return no('送信は締め切られました');
    if(!p.number)return no('先にカードを引いてください');
    const text=clean(m.text,MAX_TEXT);if(!text)return no('答えを入れてください');
    p.text=text;p.sent=true;return {};
  }
  if(m.t==='unsend'){
    if(g.phase!=='write')return no('もう直せません');
    p.sent=false;return {};
  }
  return no('できない操作です');
}

// ── 投票 ──
const ask=(g,cands,final=false)=>Object.assign(g,{cands,votes:{},final,turn:g.turn+1});
const voters=(g,i)=>g.players.filter(p=>g.votes[p.id]===i).map(p=>p.name);
const board=g=>g.cands.map((c,i)=>({label:g.phase==='guess'?find(g,c.by).name:c.text,names:voters(g,i)})).filter(b=>b.names.length).sort((a,b)=>b.names.length-a.names.length);
function allVoted(g){if(g.players.every(p=>p.id in g.votes))tally(g);}
/* いちばん多い候補に決める。同数なら、その候補だけで決戦。決戦も同数なら親が選ぶ */
function tally(g){
  const n=g.cands.map((_,i)=>Object.values(g.votes).filter(v=>v===i).length),top=Math.max(...n),best=g.cands.filter((_,i)=>n[i]===top),b=board(g);
  if(best.length===1)return settle(g,n.indexOf(top),{how:'vote',board:b});
  if(g.final||g.players.length===2){g.phase=g.phase==='vote'?'pick':'choose';ask(g,best,g.final);}
  else ask(g,best,true);
  g.last={n:g.turn,kind:'tie',how:CHOOSING.includes(g.phase)?'host':'vote',board:b};return {};
}
const settle=(g,i,r={how:'host',board:[]})=>['vote','pick'].includes(g.phase)?decide(g,i,r):open(g,g.cands[i].by,r);
/* お題を決める */
function decide(g,i,r){
  const {by,...t}=g.cands[i];
  ask(g,[]);Object.assign(g,{topic:{...t,by:find(g,by)?.name??''},phase:'write',round:g.round+1});g.last={n:g.turn,kind:'topic',...r};return {};
}
/* 1枚めくって、次の投票へ。もっと小さい数字の人が残っていたら（まちがい）、その人たちも小さい順にその場でめくる。
   最後の1枚は、選ぶまでもないのでそのままめくる */
function open(g,id,r){
  const num=q=>find(g,q).number,skipped=g.rest.filter(q=>num(q)<num(id)).sort((a,b)=>num(a)-num(b)),up=[id,...skipped];
  g.rest=g.rest.filter(q=>!up.includes(q));g.line.push(...up);nextGuess(g);
  g.last={n:g.turn,kind:'flip',name:find(g,id).name,text:find(g,id).text,...r};return {};
}
function nextGuess(g){
  if(g.rest.length===1)g.line.push(g.rest.pop());
  if(!g.rest.length){ask(g,[]);g.phase='done';return {};}
  g.phase='guess';ask(g,g.rest.map(by=>({by})));return {};
}

/* 親の進行 */
export function run(g,m){
  switch(m.t){
    case 'ballot':{
      if(g.phase!=='topic')return no('お題はもうしめ切られています');
      if(g.players.length<MIN_CARDS)return no(`${MIN_CARDS}人から始められます`);
      const c=shuffle(g.players.filter(p=>p.theme).map(p=>({by:p.id,...p.theme})));
      if(!c.length)return no('まだお題が出ていません');
      ask(g,c);if(c.length===1)return decide(g,0,{how:'only',board:[]});
      g.phase='vote';return {};
    }
    case 'close':
      if(!VOTING.includes(g.phase))return no('できない操作です');
      if(!Object.keys(g.votes).length)return no('まだだれも投票していません');
      return tally(g);
    case 'pick':
      if(!CHOOSING.includes(g.phase)||m.turn!==g.turn||!Number.isInteger(m.i)||!g.cands[m.i])return no('できない操作です');
      return settle(g,m.i);
    case 'reveal':{
      if(g.phase!=='write')return no('できない操作です');
      const ids=g.players.filter(p=>p.sent).map(p=>p.id);
      if(ids.length<MIN_CARDS)return no(`${MIN_CARDS}枚の答えが届くと始められます`);
      g.rest=ids;g.line=[];g.life=g.players.length-2;return nextGuess(g);
    }
    case 'next':
      Object.assign(g,fresh(),{turn:g.turn+1});
      for(const p of g.players)Object.assign(p,{number:null,text:'',sent:false,theme:null});
      return {};
    case 'kick':return kick(g,m.id);
  }
  return no('できない操作です');
}
function kick(g,id){
  g.players=g.players.filter(p=>p.id!==id);g.line=g.line.filter(q=>q!==id);g.rest=g.rest.filter(q=>q!==id);delete g.votes[id];
  if(!VOTING.includes(g.phase)&&!CHOOSING.includes(g.phase))return {};
  if(g.players.length<MIN_CARDS)return run(g,{t:'next'});
  if((g.phase==='guess'||g.phase==='choose')&&g.cands.some(c=>c.by===id))return nextGuess(g); // 候補が減ったので、投票し直す
  if(VOTING.includes(g.phase))allVoted(g);
  return {};
}

/* めくった札のうち、前にもっと大きい数があった札 */
export function misses(numbers){let top=0;return numbers.map(n=>{const bad=n<top;top=Math.max(top,n);return bad;});}

/* 1人の画面に送る内容。めくる前の数字は、本人にしか送らない（親にも送らない） */
export function view(g,{id=null,host=false}={}){
  const bad=misses(g.line.map(q=>find(g,q).number)),me=id&&find(g,id),guess=g.phase==='guess'||g.phase==='choose';
  return {
    phase:g.phase,round:g.round,final:g.final,turn:g.turn,topic:g.topic,host,last:g.last??null,life:g.life??Math.max(0,g.players.length-2),
    players:g.players.map(p=>({id:p.id,name:p.name,themed:!!p.theme,voted:p.id in g.votes,drew:!!p.number,sent:p.sent})),
    // お題の候補。だれが出したかは、決まるまで知らせない
    cands:guess?[]:g.cands.map(({text,lo,hi,by},i)=>({text,lo,hi,mine:!!id&&by===id,votes:voters(g,i)})),
    // めくった人、まだの人の順。i: めくる投票の候補の番号、votes: 投票した人の名前
    line:[...g.line,...g.rest].map((q,k)=>{const p=find(g,q),up=k<g.line.length,i=guess?g.cands.findIndex(c=>c.by===q):-1;return {id:q,name:p.name,text:p.text,number:up?p.number:null,miss:up&&bad[k],i:i<0?null:i,votes:i<0?[]:voters(g,i)};}),
    me:me?{id:me.id,name:me.name,number:me.number,text:me.text,sent:me.sent,theme:me.theme??null,vote:g.votes[me.id]??null}:null
  };
}
