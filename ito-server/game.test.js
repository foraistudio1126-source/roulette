import test from 'node:test';
import assert from 'node:assert/strict';
import {newRoom,join,play,run,view,misses,maxDeal,MAX_PLAYERS} from './game.js';

function ready(n,nums){
  const g=newRoom();for(let i=0;i<n;i++)assert.ok(!join(g,{id:'p'+i,name:'人'+i}).error);
  play(g,'p0',{t:'theme',text:'お題',lo:'小',hi:'大'});assert.ok(!run(g,{t:'ballot'}).error);
  if(nums)nums.forEach((v,i)=>{play(g,'p'+i,{t:'draw'},()=>v);play(g,'p'+i,{t:'send',text:'答え'+i});});
  return g;
}
function poll(n,themes=n){const g=newRoom();for(let i=0;i<n;i++)join(g,{id:'p'+i,name:'人'+i});for(let i=0;i<themes;i++)play(g,'p'+i,{t:'theme',text:'お題'+i});assert.ok(!run(g,{t:'ballot'}).error);return g;}
const vote=(g,who,theme)=>play(g,'p'+who,{t:'vote',i:g.cands.findIndex(c=>c.text==='お題'+theme),turn:g.turn});
/* だれが、だれのカードに投票するか */
const say=(g,who,whose)=>play(g,'p'+who,{t:'vote',i:g.cands.findIndex(c=>c.by==='p'+whose),turn:g.turn});
const pick=(g,whose)=>run(g,{t:'pick',i:g.cands.findIndex(c=>c.by==='p'+whose),turn:g.turn});
test('お題と2人がそろうまで始まらない。お題が1つならそれに決まる',()=>{
  const g=newRoom();join(g,{id:'a',name:'A'});play(g,'a',{t:'theme',text:'お題'});assert.ok(run(g,{t:'ballot'}).error);
  join(g,{id:'b',name:'B'});assert.ok(!run(g,{t:'ballot'}).error);assert.equal(g.phase,'write');assert.equal(g.topic.by,'A');
  const h=newRoom();join(h,{id:'a',name:'A'});join(h,{id:'b',name:'B'});assert.ok(run(h,{t:'ballot'}).error);
});
test('全員が投票したら、いちばん多いお題に決まる。自分のお題には入れられない',()=>{
  const g=poll(4);assert.equal(g.phase,'vote');assert.ok(vote(g,0,0).error);
  vote(g,0,1);vote(g,2,1);vote(g,3,0);assert.equal(g.phase,'vote');vote(g,1,0);assert.equal(g.final,true); // 2対2
  const h=poll(4);vote(h,0,1);vote(h,2,1);vote(h,3,1);vote(h,1,0);assert.equal(h.phase,'write');assert.equal(h.topic.text,'お題1');assert.equal(h.topic.by,'人1');
});
test('同数なら、そのお題だけで決戦。決戦も同数なら親が決める',()=>{
  const g=poll(4);vote(g,0,1);vote(g,1,0);vote(g,2,1);vote(g,3,0);
  assert.equal(g.phase,'vote');assert.deepEqual(g.cands.map(c=>c.text).sort(),['お題0','お題1']);assert.deepEqual(g.votes,{});
  assert.ok(play(g,'p2',{t:'vote',i:0,turn:g.turn-1}).error); // 決戦に変わる前の画面から届いた票
  vote(g,0,1);vote(g,1,0);vote(g,2,1);vote(g,3,0);assert.equal(g.phase,'pick');
  assert.ok(run(g,{t:'pick',i:5,turn:g.turn}).error);assert.ok(run(g,{t:'pick',i:1,turn:g.turn-1}).error);run(g,{t:'pick',i:1,turn:g.turn});assert.equal(g.phase,'write');
});
test('2人のときも投票する。割れたら、決戦をせずに親が決める',()=>{
  const h=poll(2);assert.ok(!vote(h,0,1).error);assert.ok(!vote(h,1,1).error);assert.equal(h.topic.text,'お題1'); // 2人なら自分のお題にも入れられる
  const g=poll(2);assert.equal(g.phase,'vote');vote(g,0,0);vote(g,1,1);assert.equal(g.phase,'pick');const t=g.cands[0].text;run(g,{t:'pick',i:0,turn:g.turn});assert.equal(g.topic.text,t);});
test('待たずにしめ切れる。1票も無ければしめ切れない',()=>{const g=poll(5);assert.ok(run(g,{t:'close'}).error);vote(g,0,3);run(g,{t:'close'});assert.equal(g.topic.text,'お題3');});
test('投票中は、だれのお題かを知らせない。外した人の票は数えない',()=>{
  const g=poll(4);assert.ok(!/"by":"[^"]/.test(JSON.stringify(view(g,{id:'p0'}))));assert.equal(view(g,{id:'p0'}).cands.filter(c=>c.mine).length,1);
  vote(g,0,1);vote(g,2,1);vote(g,1,2);run(g,{t:'kick',id:'p3'});assert.equal(g.topic.text,'お題1');
  const h=poll(3);run(h,{t:'kick',id:'p2'});assert.equal(h.phase,'vote');run(h,{t:'kick',id:'p1'});assert.equal(h.phase,'topic');
});
test('カードは1〜100で、重ならない。引き直せない',()=>{
  const seen=new Set();
  for(let k=0;k<400;k++){
    const g=ready(MAX_PLAYERS);g.players.forEach(p=>play(g,p.id,{t:'draw'}));
    const n=g.players.map(p=>p.cards[0].number);assert.equal(new Set(n).size,MAX_PLAYERS);
    n.forEach(v=>{assert.ok(Number.isInteger(v)&&v>=1&&v<=100);seen.add(v);});
    play(g,'p0',{t:'draw'});assert.equal(g.players[0].cards[0].number,n[0]);assert.equal(g.players[0].cards.length,1);
  }
  assert.equal(seen.size,100);
});
test('引く前には送れない。空の答えも送れない',()=>{
  const g=ready(2);assert.ok(play(g,'p0',{t:'send',text:'x'}).error);
  play(g,'p0',{t:'draw'});assert.ok(play(g,'p0',{t:'send',text:'  \n '}).error);assert.ok(!play(g,'p0',{t:'send',text:'x'}).error);
});
test('めくる前の数字は、本人にしか届かない',()=>{
  const g=ready(3,[11,22,33]);
  const leak=(v,ns)=>ns.filter(n=>new RegExp(`:${n}\\b`).test(JSON.stringify(v)));
  assert.deepEqual(leak(view(g,{host:true}),[11,22,33]),[]);
  assert.deepEqual(leak(view(g,{id:'p1'}),[11,22,33]),[22]);
  run(g,{t:'reveal'});assert.deepEqual(leak(view(g,{id:'p1',host:true}),[11,22,33]),[22]);
  for(const w of [0,1,2])say(g,w,0);
  assert.deepEqual(leak(view(g,{host:true}),[11,22,33]),[11]);
});
test('めくる投票：多かった人をめくる。自分にも入れられる。最後の1枚は自動でめくる',()=>{
  const g=ready(3,[50,10,90]);run(g,{t:'reveal'});assert.equal(g.phase,'guess');
  say(g,0,1);assert.ok(!say(g,1,1).error);say(g,2,0);assert.deepEqual(g.line,['p1']);assert.equal(g.phase,'guess');assert.deepEqual(g.votes,{});
  assert.ok(say(g,0,1).error); // もうめくった人
  say(g,0,0);say(g,1,0);say(g,2,2);assert.deepEqual(g.line,['p1','p0','p2']);assert.equal(g.phase,'done');assert.ok(view(g).line.every(c=>c.number&&!c.miss));
});
test('めくる投票も、同数なら決戦、決戦も同数なら親。2人なら割れたら親',()=>{
  const g=ready(4,[1,2,3,4]);run(g,{t:'reveal'});say(g,0,0);say(g,1,0);say(g,2,1);say(g,3,1);
  assert.equal(g.final,true);assert.equal(g.phase,'guess');assert.deepEqual(view(g).line.map(c=>c.i),[0,1,null,null]);
  say(g,0,0);say(g,1,0);say(g,2,1);say(g,3,1);assert.equal(g.phase,'choose');assert.ok(pick(g,3).error);pick(g,1);assert.deepEqual(g.line,['p1','p0']);assert.equal(g.phase,'guess');assert.equal(g.final,false);assert.equal(g.last.how,'host');
  const h=ready(2,[80,20]);run(h,{t:'reveal'});assert.equal(h.phase,'guess');say(h,0,0);say(h,1,1);assert.equal(h.phase,'choose');pick(h,0);assert.equal(h.phase,'done');assert.deepEqual(view(h).line.map(c=>c.miss),[false,true]);
});
test('まちがえたら、飛ばされた小さい数字の人をその場でめくる',()=>{
  const g=ready(5,[60,10,90,30,80]);run(g,{t:'reveal'});const all=i=>{for(let w=0;w<5;w++)say(g,w,i);};
  all(0);assert.deepEqual(g.line,['p0','p1','p3']);assert.equal(g.phase,'guess');assert.deepEqual(view(g).line.map(c=>c.miss),[false,true,true,false,false]);assert.deepEqual(g.cands.map(c=>c.by),['p2','p4']);
  assert.deepEqual(view(g).line.map(c=>c.number),[60,10,30,null,null]);
  all(4);assert.deepEqual(g.line,['p0','p1','p3','p4','p2']);assert.equal(g.phase,'done');assert.equal(view(g).line.filter(c=>c.miss).length,2);
});
test('だれがどれに投票したかと、決まったことを全員に知らせる',()=>{
  const g=poll(4),n=()=>view(g).last?.n;assert.equal(view(g).last,null);vote(g,0,1);
  assert.deepEqual(view(g,{id:'p3'}).cands.find(c=>c.text==='お題1').votes,['人0']);
  vote(g,1,0);vote(g,2,1);vote(g,3,0);assert.equal(view(g).last.kind,'tie');assert.equal(view(g).last.how,'vote');assert.equal(view(g).last.board.length,2);const a=n();
  vote(g,0,1);vote(g,1,0);vote(g,2,1);vote(g,3,1);let l=view(g).last;assert.equal(l.kind,'topic');assert.notEqual(l.n,a);assert.deepEqual(l.board,[{label:'お題1',names:['人0','人2','人3']},{label:'お題0',names:['人1']}]);
  const h=ready(3,[50,10,90]);assert.equal(view(h).last.how,'only');run(h,{t:'reveal'});say(h,0,1);assert.deepEqual(view(h).line.map(c=>c.votes),[[],['人0'],[]]);
  say(h,1,1);say(h,2,2);l=view(h).last;assert.equal(l.kind,'flip');assert.equal(l.name,'人1');assert.deepEqual(l.board.map(b=>b.label),['人1','人2']);assert.ok(!/90|50/.test(JSON.stringify(view(h))));
});
test('ライフは人数−2。めくり始めたら変わらない。次のお題で戻る',()=>{
  const g=ready(5,[1,2,3,4,5]);assert.equal(view(g).life,3);run(g,{t:'reveal'});run(g,{t:'kick',id:'p4'});assert.equal(view(g).life,3);run(g,{t:'next'});assert.equal(view(g).life,2);
  assert.equal(view(ready(2,[1,2])).life,0);
});
test('結果：前に大きい数がある札だけが外れ',()=>{
  assert.deepEqual(misses([1,5,9]),[false,false,false]);
  assert.deepEqual(misses([10,50,20,30,60]),[false,false,true,true,false]);
});
test('次のお題で、人だけが残る',()=>{
  const g=ready(2,[1,2]);run(g,{t:'reveal'});say(g,0,0);say(g,1,0);assert.equal(g.phase,'done');run(g,{t:'next'});
  assert.equal(g.phase,'topic');assert.equal(g.topic.text,'');assert.ok(g.players.every(p=>!p.cards.length&&!p.sent));
});
test('外した人の札は消える。めくる候補が減ったら投票し直す',()=>{
  const g=ready(4,[1,2,3,4]);run(g,{t:'reveal'});say(g,0,3);run(g,{t:'kick',id:'p3'});assert.deepEqual(g.rest,['p0','p1','p2']);assert.deepEqual(g.votes,{});
  run(g,{t:'kick',id:'p2'});assert.equal(g.phase,'guess');run(g,{t:'kick',id:'p0'});assert.equal(g.phase,'topic');assert.doesNotThrow(()=>view(g));
  const d=ready(3,[1,2,3]);run(d,{t:'reveal'});for(const w of [0,1,2])say(d,w,0);for(const w of [0,1,2])say(d,w,1);assert.equal(d.phase,'done');run(d,{t:'kick',id:'p1'});assert.equal(view(d).line.length,2);
});
test('1人が引く枚数を親が決める。カードごとに投票してめくる',()=>{
  const g=newRoom();for(let i=0;i<3;i++){join(g,{id:'p'+i,name:'人'+i});play(g,'p'+i,{t:'theme',text:'お題'+i});}
  assert.ok(run(g,{t:'deal',n:0}).error);assert.ok(run(g,{t:'deal',n:6}).error);assert.ok(run(g,{t:'deal',n:1.5}).error);assert.ok(!run(g,{t:'deal',n:2}).error);assert.equal(view(g).deal,2);
  run(g,{t:'ballot'});assert.ok(run(g,{t:'deal',n:3}).error);for(let i=0;i<3;i++)vote(g,i,(i+1)%3===0?0:(i+1)%3);
  if(g.phase==='vote')for(let i=0;i<3;i++)vote(g,i,(i+1)%3);if(g.phase==='pick')run(g,{t:'pick',i:0,turn:g.turn});assert.equal(g.phase,'write');
  const N=[[40,5],[20,60],[80,10]];N.forEach((ns,i)=>{const q=[...ns];play(g,'p'+i,{t:'draw'},()=>q.shift());});
  assert.ok(play(g,'p0',{t:'send',texts:['だけ']}).error);N.forEach((ns,i)=>assert.ok(!play(g,'p'+i,{t:'send',texts:ns.map(n=>'言'+n)}).error));
  assert.deepEqual(view(g,{id:'p1'}).me.cards.map(c=>c.number),[20,60]);
  run(g,{t:'reveal'});assert.equal(view(g).life,1);assert.equal(view(g).line.length,6);assert.ok(view(g).line.every(c=>c.number===null));
  const all=t=>{const i=g.cands.findIndex(c=>view(g).line.find(l=>l.id===c.by).text===t);for(let w=0;w<3;w++)play(g,'p'+w,{t:'vote',i,turn:g.turn});};
  all('言5');assert.deepEqual(view(g).line.filter(c=>c.number).map(c=>c.number),[5]);assert.equal(g.last.board[0].label,'言5（人0）');
  all('言40');assert.deepEqual(view(g).line.filter(c=>c.number).map(c=>[c.number,c.miss]),[[5,false],[40,false],[10,true],[20,true]]);
  run(g,{t:'kick',id:'p2'});assert.equal(g.phase,'done');assert.deepEqual(view(g).line.map(c=>c.number),[5,40,20,60]);run(g,{t:'next'});assert.equal(view(g).deal,2); // 枚数は次のお題でも同じ
});
test('枚数の上限は人数で変わる。増えた人数で多すぎるときは減らす',()=>{
  assert.deepEqual([1,2,7,8,12,18].map(maxDeal),[5,5,5,4,3,2]);
  const g=newRoom();const add=i=>{join(g,{id:'p'+i,name:'人'+i});play(g,'p'+i,{t:'theme',text:'お題'+i});};
  add(0);run(g,{t:'deal',n:5});for(let i=1;i<18;i++)add(i);assert.equal(view(g).deal,2);
  const h=ready(2);assert.equal(h.per,1);
});
test('人数の上限、名前の長さ、制御文字',()=>{
  const g=newRoom();for(let i=0;i<MAX_PLAYERS;i++)join(g,{id:'p'+i,name:'あ'.repeat(30)});
  assert.equal(g.players[0].name.length,10);assert.ok(join(g,{id:'x',name:'x'}).error);assert.ok(!join(g,{id:'p0',name:'新しい\u0007名'}).error);assert.equal(g.players[0].name,'新しい 名');
});
