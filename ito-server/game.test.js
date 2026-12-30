import test from 'node:test';
import assert from 'node:assert/strict';
import {newRoom,join,play,run,view,misses,MAX_PLAYERS} from './game.js';

function ready(n,nums){
  const g=newRoom();for(let i=0;i<n;i++)assert.ok(!join(g,{id:'p'+i,name:'人'+i}).error);
  run(g,{t:'topic',text:'お題',lo:'小',hi:'大'});assert.ok(!run(g,{t:'start'}).error);
  if(nums)nums.forEach((v,i)=>{play(g,'p'+i,{t:'draw'},()=>v);play(g,'p'+i,{t:'send',text:'答え'+i});});
  return g;
}
test('お題と2人がそろうまで始まらない',()=>{
  const g=newRoom();assert.ok(run(g,{t:'start'}).error);
  run(g,{t:'topic',text:'お題'});join(g,{id:'a',name:'A'});assert.ok(run(g,{t:'start'}).error);
  join(g,{id:'b',name:'B'});assert.ok(!run(g,{t:'start'}).error);assert.equal(g.phase,'write');
});
test('カードは1〜100で、重ならない。引き直せない',()=>{
  const seen=new Set();
  for(let k=0;k<400;k++){
    const g=ready(MAX_PLAYERS);g.players.forEach(p=>play(g,p.id,{t:'draw'}));
    const n=g.players.map(p=>p.number);assert.equal(new Set(n).size,MAX_PLAYERS);
    n.forEach(v=>{assert.ok(Number.isInteger(v)&&v>=1&&v<=100);seen.add(v);});
    play(g,'p0',{t:'draw'});assert.equal(g.players[0].number,n[0]);
  }
  assert.equal(seen.size,100);
});
test('お題は参加者も書ける。始まったら変えられない',()=>{
  const g=newRoom();join(g,{id:'a',name:'A'});join(g,{id:'b',name:'B'});
  assert.ok(!play(g,'a',{t:'topic',text:'強い動物',lo:'弱い',hi:'強い'}).error);assert.equal(g.topic.text,'強い動物');
  run(g,{t:'start'});assert.ok(play(g,'a',{t:'topic',text:'x'}).error);assert.ok(run(g,{t:'topic',text:'x'}).error);assert.equal(g.topic.text,'強い動物');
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
  run(g,{t:'arrange'});run(g,{t:'open'});
  assert.deepEqual(leak(view(g,{host:true}),[11,22,33]),[11]);
});
test('並べ替え：親はどれでも、参加者は自分の札だけ。めくり始めたら動かない',()=>{
  const g=ready(3,[50,10,90]);run(g,{t:'arrange'});
  assert.ok(play(g,'p0',{t:'move',id:'p1',to:0}).error);
  assert.ok(!play(g,'p0',{t:'move',id:'p0',to:1}).error);assert.deepEqual(g.line,['p1','p0','p2']);
  run(g,{t:'move',id:'p2',to:-5});assert.deepEqual(g.line,['p2','p1','p0']);
  run(g,{t:'move',id:'p2',to:99});assert.deepEqual(g.line,['p1','p0','p2']);
  run(g,{t:'open'});assert.ok(run(g,{t:'move',id:'p2',to:0}).error);
});
test('結果：前に大きい数がある札だけが外れ',()=>{
  assert.deepEqual(misses([1,5,9]),[false,false,false]);
  assert.deepEqual(misses([10,50,20,30,60]),[false,false,true,true,false]);
  const g=ready(3,[50,10,90]);run(g,{t:'arrange'});run(g,{t:'open',all:true});
  assert.equal(g.phase,'done');assert.deepEqual(view(g).line.map(c=>c.miss),[false,true,false]);
});
test('次のお題で、人だけが残る',()=>{
  const g=ready(2,[1,2]);run(g,{t:'arrange'});run(g,{t:'open',all:true});run(g,{t:'next'});
  assert.equal(g.phase,'topic');assert.equal(g.topic.text,'');assert.ok(g.players.every(p=>p.number===null&&!p.sent&&!p.text));
});
test('外した人の札は列からも消える。1枚になったらお題に戻る',()=>{
  const g=ready(3,[1,2,3]);run(g,{t:'arrange'});run(g,{t:'kick',id:'p1'});assert.deepEqual(g.line,['p0','p2']);
  run(g,{t:'kick',id:'p0'});assert.equal(g.phase,'topic');assert.doesNotThrow(()=>view(g));
  const d=ready(3,[1,2,3]);run(d,{t:'arrange'});run(d,{t:'open',all:true});run(d,{t:'kick',id:'p1'});assert.doesNotThrow(()=>view(d));
});
test('人数の上限、名前の長さ、制御文字',()=>{
  const g=newRoom();for(let i=0;i<MAX_PLAYERS;i++)join(g,{id:'p'+i,name:'あ'.repeat(30)});
  assert.equal(g.players[0].name.length,10);assert.ok(join(g,{id:'x',name:'x'}).error);assert.ok(!join(g,{id:'p0',name:'新しい\u0007名'}).error);assert.equal(g.players[0].name,'新しい 名');
});
