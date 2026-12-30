/* 百札の進行。通信も保存も持たない、決まりだけのファイル（test/game.test.js で確かめる）
   phase: topic（お題を決める）→ write（引く・書く）→ order（並べる）→ open（めくる）→ done（結果） */
export const MAX_PLAYERS=18,TOP=100,MAX_TEXT=30,MAX_NAME=10,MIN_CARDS=2;

const clean=(s,n)=>[...String(s??'').replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu,' ').trim()].slice(0,n).join('');
/* 1〜max の偏りのない乱数 */
function roll(max){const a=new Uint16Array(1),top=65536-65536%max;do crypto.getRandomValues(a);while(a[0]>=top);return a[0]%max+1;}

export const newRoom=()=>({phase:'topic',round:0,topic:{text:'',lo:'',hi:''},players:[],line:[],opened:0});

const find=(g,id)=>g.players.find(p=>p.id===id);
const no=m=>({error:m});

export function join(g,{id,name}){
  name=clean(name,MAX_NAME);
  const old=find(g,id);
  if(old){if(name)old.name=name;return {};}
  if(!name)return no('名前を入れてください');
  if(g.players.length>=MAX_PLAYERS)return no(`この部屋は${MAX_PLAYERS}人でいっぱいです`);
  g.players.push({id,name,number:null,text:'',sent:false});
  return {};
}

/* 参加者の操作。draw は試験のときだけ差し替える */
export function play(g,id,m,draw=roll){
  const p=find(g,id);if(!p)return no('部屋に入り直してください');
  if(m.t==='topic')return setTopic(g,m); // お題は、だれが書いてもよい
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

function setTopic(g,m){
  if(g.phase!=='topic')return no('お題はもう決まっています');
  g.topic={text:clean(m.text,40),lo:clean(m.lo,16),hi:clean(m.hi,16)};return {};
}
function move(g,{id,to}){
  if(g.phase!=='order')return no('いまは動かせません');
  const from=g.line.indexOf(id);if(from<0||!Number.isInteger(to))return no('できない操作です');
  g.line.splice(from,1);g.line.splice(Math.max(0,Math.min(g.line.length,to)),0,id);
  return {};
}

/* 親の画面の操作 */
export function run(g,m){
  switch(m.t){
    case 'topic':return setTopic(g,m);
    case 'start':
      if(g.phase!=='topic')return no('もう始まっています');
      if(!g.topic.text)return no('お題を決めてください');
      if(g.players.length<MIN_CARDS)return no(`${MIN_CARDS}人から始められます`);
      g.phase='write';g.round++;return {};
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
      g.phase='topic';g.topic={text:'',lo:'',hi:''};g.line=[];g.opened=0;
      for(const p of g.players)Object.assign(p,{number:null,text:'',sent:false});
      return {};
    case 'kick':
      if(g.phase==='open')return no('めくり終わるまで待ってください');
      g.players=g.players.filter(p=>p.id!==m.id);g.line=g.line.filter(id=>id!==m.id);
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
    phase:g.phase,round:g.round,topic:g.topic,host,
    players:g.players.map(p=>({id:p.id,name:p.name,drew:!!p.number,sent:p.sent})),
    line:g.line.map((q,i)=>{const p=find(g,q);return {id:q,name:p.name,text:p.text,number:i<g.opened?p.number:null,miss:!!bad[i]};}),
    me:me?{id:me.id,name:me.name,number:me.number,text:me.text,sent:me.sent}:null
  };
}
