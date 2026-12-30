/* 百札の進行。通信も保存も持たない、決まりだけのファイル（test/game.test.js で確かめる）
   phase: topic（全員がお題を出す）→ vote（投票。同数なら決戦をもう1回）→ pick（2人のとき、決戦も同数のときに親が選ぶ）
          → write（引く・書く）→ order（並べる）→ open（めくる）→ done（結果） */
export const MAX_PLAYERS=18,TOP=100,MAX_TEXT=30,MAX_NAME=10,MIN_CARDS=2;

const clean=(s,n)=>[...String(s??'').replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu,' ').trim()].slice(0,n).join('');
/* 1〜max の偏りのない乱数 */
function roll(max){const a=new Uint16Array(1),top=65536-65536%max;do crypto.getRandomValues(a);while(a[0]>=top);return a[0]%max+1;}

/* 参加者の操作。親が自分のスマホで遊ぶときに、進行の操作（run）と分ける */
export const PLAYS=new Set(['theme','vote','draw','send','unsend','move']);

export const newRoom=()=>({phase:'topic',round:0,topic:{text:'',lo:'',hi:'',by:''},cands:[],votes:{},final:false,players:[],line:[],opened:0});

const find=(g,id)=>g.players.find(p=>p.id===id);
const no=m=>({error:m});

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
    if(g.phase!=='vote')return no('投票はしめ切られました');
    if(!!m.final!==g.final)return no('決戦投票になりました。もう一度選んでください');
    const c=Number.isInteger(m.i)&&g.cands[m.i];if(!c)return no('できない操作です');
    if(c.by===id)return no('自分のお題には投票できません');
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
  if(m.t==='move'){
    if(m.id!==id)return no('動かせるのは自分のカードだけです');
    return move(g,m);
  }
  return no('できない操作です');
}

/* お題を決める */
function decide(g,i){
  const {by,...t}=g.cands[i];
  Object.assign(g,{topic:{...t,by:find(g,by)?.name??''},cands:[],votes:{},final:false,phase:'write',round:g.round+1});return {};
}
function allVoted(g){if(g.players.every(p=>p.id in g.votes))tally(g);}
/* いちばん多いお題に決める。同数なら、そのお題だけで決戦。決戦も同数なら親が選ぶ */
function tally(g){
  const n=g.cands.map((_,i)=>Object.values(g.votes).filter(v=>v===i).length),top=Math.max(...n),best=g.cands.filter((_,i)=>n[i]===top);
  if(best.length===1)return decide(g,n.indexOf(top));
  g.cands=best;g.votes={};
  if(g.final)g.phase='pick';else g.final=true;
  return {};
}
function shuffle(a){for(let i=a.length;i>1;i--){const j=roll(i)-1;[a[i-1],a[j]]=[a[j],a[i-1]];}return a;}
function move(g,{id,to}){
  if(g.phase!=='order')return no('いまは動かせません');
  const from=g.line.indexOf(id);if(from<0||!Number.isInteger(to))return no('できない操作です');
  g.line.splice(from,1);g.line.splice(Math.max(0,Math.min(g.line.length,to)),0,id);
  return {};
}

/* 親の画面の操作 */
export function run(g,m){
  switch(m.t){
    case 'ballot':
      if(g.phase!=='topic')return no('お題はもうしめ切られています');
      if(g.players.length<MIN_CARDS)return no(`${MIN_CARDS}人から始められます`);
      g.cands=shuffle(g.players.filter(p=>p.theme).map(p=>({by:p.id,...p.theme})));g.votes={};g.final=false;
      if(!g.cands.length)return no('まだお題が出ていません');
      if(g.cands.length===1)return decide(g,0);
      g.phase=g.players.length===2?'pick':'vote';return {}; // 2人だと票が割れるので、親が決める
    case 'close':
      if(g.phase!=='vote')return no('できない操作です');
      if(!Object.keys(g.votes).length)return no('まだだれも投票していません');
      return tally(g);
    case 'pick':
      if(g.phase!=='pick'||!Number.isInteger(m.i)||!g.cands[m.i])return no('できない操作です');
      return decide(g,m.i);
    case 'arrange':
      if(g.phase!=='write')return no('できない操作です');
      g.line=g.players.filter(p=>p.sent).map(p=>p.id);
      if(g.line.length<MIN_CARDS){g.line=[];return no(`${MIN_CARDS}枚の答えが届くと並べられます`);}
      g.phase='order';return {};
    case 'move':return move(g,m);
    case 'open':
      if(g.phase==='order'){g.phase='open';g.opened=0;}
      if(g.phase!=='open')return no('できない操作です');
      g.opened=m.all?g.line.length:g.opened+1;
      if(g.opened>=g.line.length)g.phase='done';
      return {};
    case 'next':
      Object.assign(g,{phase:'topic',topic:{text:'',lo:'',hi:'',by:''},cands:[],votes:{},final:false,line:[],opened:0});
      for(const p of g.players)Object.assign(p,{number:null,text:'',sent:false,theme:null});
      return {};
    case 'kick':
      if(g.phase==='open')return no('めくり終わるまで待ってください');
      g.players=g.players.filter(p=>p.id!==m.id);g.line=g.line.filter(id=>id!==m.id);
      delete g.votes[m.id];
      if(['vote','pick'].includes(g.phase)){if(g.players.length<MIN_CARDS)return run(g,{t:'next'});if(g.phase==='vote'){if(g.players.length===2)g.phase='pick';else allVoted(g);}}
      if(g.phase==='order'&&g.line.length<MIN_CARDS)return run(g,{t:'next'});
      if(g.phase==='done')g.opened=g.line.length;
      return {};
  }
  return no('できない操作です');
}

/* めくった札のうち、前にもっと大きい数があった札 */
export function misses(numbers){let top=0;return numbers.map(n=>{const bad=n<top;top=Math.max(top,n);return bad;});}

/* 1人の画面に送る内容。めくる前の数字は、本人にしか送らない（親の画面にも送らない） */
export function view(g,{id=null,host=false}={}){
  const shown=g.line.slice(0,g.opened).map(q=>find(g,q).number),bad=misses(shown);
  const me=id&&find(g,id);
  return {
    phase:g.phase,round:g.round,final:g.final,topic:g.topic,host,
    players:g.players.map(p=>({id:p.id,name:p.name,themed:!!p.theme,voted:p.id in g.votes,drew:!!p.number,sent:p.sent})),
    // だれが出したお題かは、決まるまで知らせない
    cands:g.cands.map(({text,lo,hi,by})=>({text,lo,hi,mine:!!id&&by===id})),
    line:g.line.map((q,i)=>{const p=find(g,q);return {id:q,name:p.name,text:p.text,number:i<g.opened?p.number:null,miss:!!bad[i]};}),
    me:me?{id:me.id,name:me.name,number:me.number,text:me.text,sent:me.sent,theme:me.theme??null,vote:g.votes[me.id]??null}:null
  };
}
