/* 参加者の画面（スマホ）：名前を入れる → お題を出して投票 → カードを引く → 答えを送る → めくる投票 → 結果。親もこの画面で遊ぶ */
import {$,code,store,el,makeCard,scale,connect,se,step,qr,ballot,advance,life,dealer,chips,stage,ending} from './base.js';
if(!code)location.replace('index.html');

const token=store.get('token')??crypto.randomUUID?.()??[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');
store.set('token',token);
let net=null,s=null,name=store.get('name')??'',seen='',hidden=false,timer=0;
const show=id=>{for(const e of document.querySelectorAll('section'))e.hidden=e.id!==id;};
const say=t=>{clearTimeout(timer);$('msg').textContent=t;if(t)timer=setTimeout(()=>{$('msg').textContent='';},4000);};

for(let i=0;i<3;i++)$('pull').append(makeCard());
let hand=[]; // 引いたカード {card, box: 答えの欄, said: 送った答え}

// ── 音 ──
const mute=()=>{const m=!!store.get('mute');$('sound').textContent=m?'音なし':'音あり';$('sound').setAttribute('aria-pressed',!m);};
$('sound').onclick=()=>{store.set('mute',!store.get('mute'));mute();};mute();
/* めくられたときの音。最後の1枚は、結果の文字と一緒に鳴らす */
let told=true;
function heard(was,m){
  if(m.phase!=='done')told=false;else if(!was?.me)told=true; // 開き直したときは鳴らさない
  if(!was?.me)return;
  const up=l=>l.filter(p=>p.number!=null),old=new Set(up(was.line).map(p=>p.id)),now=up(m.line).filter(p=>!old.has(p.id)),end=m.phase==='done'&&!told;
  if(was.topic.text)now.forEach((p,k)=>{se('snap',.6,k*620);if((!end||k<now.length-1)&&(p.miss||!now[k+1]?.miss))se(p.miss?'judge_ng':'judge_ok',.6,k*620+430);});
  const skip=now.filter(p=>p.miss).map(p=>m.deal>1?`「${p.text}」`:p.by===m.me?.id?'あなた':p.name+'さん');
  if(skip.length&&!end)say(`まちがい！ ${skip.join('、')}のほうが小さい数字でした`);
  if(end)setTimeout(()=>{if(s?.phase!=='done'||told)return;told=true;ending(s.line.filter(p=>p.miss).length);render();},Math.max(0,now.length-1)*620+1100);
}

// ── 入る ──
function enter(){
  const view=stage((m,was)=>{s=m;if(!m.me)return;store.set('in',code);heard(was,m);render();});
  net=connect(()=>({role:'player',token,name,key:store.get('host')?.[code]}),{
    state:view,
    error:m=>{if(m.join){view.stop();ask();}say(m.text);},
    gone:c=>{view.stop();store.set('in',null);for(const k of ['topic','scale','life','theme','themed','invite','lead'])$(k).hidden=true;show('s-wait');$('people').replaceChildren();$('wait').textContent=c===4004?'この部屋はもうありません。番号を確かめてください。':c===4001?'部屋から外れました。もう一度入るには、QRコードを読み取ってください。':'この部屋には、これ以上つなげません。';}
  });
}
function ask(){net=null;$('topic').hidden=$('scale').hidden=$('life').hidden=$('lead').hidden=true;$('name').value||=name;show('s-join');}
$('join').onsubmit=e=>{e.preventDefault();const v=$('name').value.trim();if(!v){say('名前を入れてください');$('name').focus();return;}if(net)return;name=v;store.set('name',v);enter();};
if(store.get('in')===code&&name)enter();else ask();

// ── お題 ──
const key=store.get('host')?.[code]; // 部屋を作ったスマホ。進行のボタンも出す
if(key){$('host').href='table.html?r='+code;$('host').hidden=false;if(!matchMedia('(max-aspect-ratio:1/1)').matches)$('host').target='_blank'; // パソコンでは、自分の画面と並べて開く
  qr($('invite').querySelector('.qr'),location.origin+location.pathname+'?r='+code);}
let fixing=false;
$('theme').onsubmit=async e=>{
  e.preventDefault();const [text,lo,hi]=['t-text','t-lo','t-hi'].map(k=>$(k).value.trim());
  if(!text){say('お題を入れてください');$('t-text').focus();return;}
  document.activeElement.blur();if(await net.send({t:'theme',text,lo,hi})){fixing=false;render();}
};
$('t-fix').onclick=()=>{fixing=true;const t=s.me.theme;$('t-text').value=t.text;$('t-lo').value=t.lo;$('t-hi').value=t.hi;render();$('t-text').focus();};

// ── 親の進行 ──
let busy=false;
const once=async m=>{if(busy)return;busy=true;$('op').disabled=true;try{await net.send(m);}finally{busy=false;if(s?.me)lead();}};
const op=advance($('op'),()=>s?.me&&step(s),t=>once({t}));
let at='';
function lead(){
  if(at!==s.phase+s.turn){at=s.phase+s.turn;op.off();}
  const g=step(s),wait=s.phase==='write'&&!s.me.sent; // 自分が送るまでは、書くことに集中する
  $('lead').hidden=!s.host||!g.t||wait;$('op').textContent=op.label(g);$('op').disabled=busy||!g.ok;$('op-note').textContent=g.note;
}

const deal=dealer($('deal'),n=>net.send({t:'deal',n}));

// ── 引く・書く ──
$('pull').onclick=async()=>{$('pull').disabled=true;await net.send({t:'draw'});$('pull').disabled=false;};
/* 引いたカードと答えの欄を並べる */
function lay(cards){
  $('hand').classList.toggle('one',cards.length===1);
  hand=cards.map((c,k)=>{
    const card=makeCard(),hold=el('button','hold'),box=el('textarea','field'),said=el('div','plate'),slot=el('div','slot');
    card.face(c.number);hold.type='button';hold.append(card);hold.onclick=()=>{hidden=!hidden;turn();};
    Object.assign(box,{rows:2,maxLength:30,value:c.text,placeholder:'数字そのものは書かない',enterKeyHint:k<cards.length-1?'next':'send'});box.setAttribute('aria-label',cards.length>1?`${k+1}枚目の答え`:'答え');
    box.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();const next=hand[k+1];if(next)next.box.focus();else $('write').requestSubmit();}};
    slot.append(hold,box,said);return {card,hold,box,said,slot};
  });
  $('hand').replaceChildren(...hand.map(h=>h.slot));
}
function turn(){hand.forEach((h,k)=>{h.card.turn(!hidden);h.hold.setAttribute('aria-label',hidden?'カードを見る':`あなたの数字は${s.me.cards[k]?.number}。押すと隠す`);});$('tip').textContent=hidden?'カードを押すと、もう一度見られます':'ほかの人に見せないでください。押すと隠せます';}
$('write').onsubmit=e=>{e.preventDefault();const empty=hand.find(h=>!h.box.value.trim());if(empty){say(hand.length>1?'全部のカードに答えを入れてください':'答えを入れてください');empty.box.focus();return;}document.activeElement.blur();net.send({t:'send',texts:hand.map(h=>h.box.value.trim())});};
$('fix').onclick=()=>{net.send({t:'unsend'});};

// ── 画面 ──
function render(){
  const {me,phase,topic}=s;
  $('who').textContent=`部屋 ${code}　${me.name}`;
  const g=step(s);lead();
  $('topic').hidden=false;$('scale').hidden=!topic.text;$('topic').textContent=topic.text||g.head;scale($('scale'),topic);
  $('life').hidden=!topic.text;life($('life'),s,s.line.filter(p=>p.miss).length);
  if(phase!=='topic')fixing=false;
  if(phase==='topic'){
    if(seen||!me.theme&&!$('theme').dataset.on){$('theme').reset();$('theme').dataset.on=1;} // 新しい回は、白紙から
    if(me.theme)delete $('theme').dataset.on;
    seen='';show('s-wait');deal(s);
    $('theme').hidden=!!me.theme&&!fixing;$('themed').hidden=!me.theme||fixing;$('themed').querySelector('b').textContent=me.theme?.text??'';
    $('invite').hidden=!s.host;
    $('wait').textContent=s.host?'1人1つずつ書いて、投票で決めます':me.theme&&g.ok?`${g.note}。親が進めるのを待っています`:g.note;
    $('people').replaceChildren(...s.players.map(p=>el('span',p.themed?'ok':'',(p.themed?'✓ ':'')+p.name)));
  }else if(phase==='vote'||phase==='pick'){
    show('s-vote');
    const mayPick=phase==='pick'&&s.host;
    $('v-tip').textContent=phase==='pick'?g.note:me.vote==null?g.ask:`${g.note}（変えられます）`;
    ballot($('cands'),s,phase==='vote'?i=>net.send({t:'vote',i,turn:s.turn}):mayPick?i=>once({t:'pick',i,turn:s.turn}):null);
  }else if(phase==='write'){
    if(!me.cards.length){$('pull-tip').textContent=`山札を押して、${s.deal}枚引いてください`;show('s-pull');return;}
    const now=me.cards.map(c=>c.number).join('・'),fresh=!$('s-pull').hidden||seen!==now;
    show('s-card');
    if(fresh){ // 引いた直後は、裏から表へめくる
      const drew=!seen&&!me.sent;seen=now;hidden=false;lay(me.cards);void $('hand').offsetWidth;
      setTimeout(turn,60);if(drew)se('reveal',.6);
    }
    $('write').hidden=me.sent;$('sent').hidden=!me.sent;$('how').textContent=me.sent?'送信しました':me.cards.length>1?'それぞれの数字の大きさを、お題に合う言葉で':'この数字の大きさを、お題に合う言葉で';
    hand.forEach((h,k)=>{h.box.hidden=me.sent;h.said.hidden=!me.sent;h.said.textContent=me.cards[k].text;});
  }else lineup();
}
function lineup(){
  const {me,phase,line}=s,g=step(s),done=phase==='done',bad=line.filter(p=>p.miss).length;
  show('s-line');
  $('win').hidden=!done||!told;$('win').textContent=bad?`おしい！ ${bad}枚が順番ちがい`:'成功！ 全部そろいました';
  $('ask').hidden=done;$('ask').textContent=phase==='guess'?(me.vote==null?g.ask:`${g.note}（変えられます）`):g.note;
  $('order').style.visibility=line.some(p=>p.number!=null)?'':'hidden';
  $('hint').textContent=done||!me.cards.length?'':`あなたの数字は ${me.cards.map(c=>c.number).join('・')}`;
  const had=document.activeElement?.dataset?.i;
  $('rows').replaceChildren(...line.map(p=>{
    const open=p.number!=null,can=p.i!=null&&(phase==='guess'||s.host),on=phase==='guess'&&p.i!=null&&me.vote===p.i;
    const li=el('li'),r=el(can?'button':'div','row '+[open&&'open',p.miss&&'miss',p.by===me.id&&'mine',on&&'on',s.final&&!open&&p.i==null&&'dim'].filter(Boolean).join(' ')),t=el('div');
    t.append(el('b','',p.text),el('small','',p.by===me.id?`${p.name}（あなた${me.cards.length>1&&!open?'：'+me.cards.find(c=>c.id===p.id)?.number:''}）`:p.name));r.append(el('div','n latin',p.number??''),t);
    if(on)r.append(el('em','','投票'));
    if(p.votes?.length)r.append(chips(p.votes));
    if(can){r.type='button';r.dataset.i=p.i;r.setAttribute('aria-pressed',on);r.onclick=()=>phase==='guess'?net.send({t:'vote',i:p.i,turn:s.turn}):once({t:'pick',i:p.i,turn:s.turn});}
    li.append(r);return li;
  }));
  if(had)$('rows').querySelector(`[data-i="${had}"]`)?.focus();
}
