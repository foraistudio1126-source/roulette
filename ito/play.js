/* 参加者の画面（スマホ）：名前を入れる → カードを引く → 答えを送る → 並べる → 結果 */
import {$,code,store,el,makeCard,scale,connect,se} from './base.js';
if(!code)location.replace('index.html');

const token=store.get('token')??crypto.randomUUID?.()??[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');
store.set('token',token);
let net=null,s=null,name=store.get('name')??'',seen=-1,hidden=false,timer=0;
const show=id=>{for(const e of document.querySelectorAll('section'))e.hidden=e.id!==id;};
const say=t=>{clearTimeout(timer);$('msg').textContent=t;if(t)timer=setTimeout(()=>{$('msg').textContent='';},4000);};

for(let i=0;i<3;i++)$('pull').append(makeCard());
const mine=makeCard();$('hold').append(mine);

// ── 入る ──
function enter(){
  net=connect(()=>({role:'player',token,name}),{
    state:m=>{s=m;if(m.me){store.set('in',code);render();}},
    error:m=>{if(m.join)ask();say(m.text);},
    gone:c=>{store.set('in',null);$('topic').hidden=$('scale').hidden=$('theme').hidden=true;show('s-wait');$('people').replaceChildren();$('wait').textContent=c===4004?'この部屋はもうありません。番号を確かめてください。':c===4001?'部屋から外れました。もう一度入るには、QRコードを読み取ってください。':'この部屋には、これ以上つなげません。';}
  });
}
function ask(){net=null;$('topic').hidden=$('scale').hidden=true;$('name').value=name;show('s-join');}
$('join').onsubmit=e=>{e.preventDefault();const v=$('name').value.trim();if(!v){say('名前を入れてください');$('name').focus();return;}if(net)return;name=v;store.set('name',v);enter();};
if(store.get('in')===code&&name)enter();else ask();

// ── お題 ──
if(store.get('host')?.[code]){$('host').href='table.html?r='+code;$('host').hidden=false;} // 部屋を作ったスマホで、自分も遊ぶとき
$('theme').onsubmit=async e=>{
  e.preventDefault();const [text,lo,hi]=['t-text','t-lo','t-hi'].map(k=>$(k).value.trim());
  if(!text){say('お題を入れてください');$('t-text').focus();return;}
  document.activeElement.blur();if(await net.send({t:'topic',text,lo,hi}))$('theme').reset();
};

// ── 引く・書く ──
$('pull').onclick=async()=>{$('pull').disabled=true;await net.send({t:'draw'});$('pull').disabled=false;};
$('hold').onclick=()=>{hidden=!hidden;turn();};
function turn(){mine.turn(!hidden);$('hold').setAttribute('aria-label',hidden?'カードを見る':`あなたの数字は${s.me.number}。押すと隠す`);$('tip').textContent=hidden?'カードを押すと、もう一度見られます':'ほかの人に見せないでください。押すと隠せます';}
$('write').onsubmit=e=>{e.preventDefault();const v=$('text').value.trim();if(!v){say('答えを入れてください');$('text').focus();return;}document.activeElement.blur();net.send({t:'send',text:v});};
$('text').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();$('write').requestSubmit();}};
$('fix').onclick=()=>{net.send({t:'unsend'});};

// ── 画面 ──
function render(){
  const {me,phase,topic}=s;
  $('who').textContent=me.name;
  const on=!!topic.text;
  $('topic').hidden=$('scale').hidden=!on;$('topic').textContent=topic.text;scale($('scale'),topic);
  if(phase==='topic'){
    seen=-1;$('text').value='';show('s-wait');$('wait').textContent=topic.text?'このお題で始まるのを待っています':'お題を決めています';
    $('people').replaceChildren(...s.players.map(p=>el('span','',p.name)));
  }else if(phase==='write'){
    if(!me.number){show('s-pull');return;}
    const fresh=!$('s-pull').hidden||seen!==me.number;
    show('s-card');
    if(fresh){ // 引いた直後は、裏から表へめくる
      const drew=seen===-1&&!me.sent;seen=me.number;hidden=false;mine.turn(false);mine.face(me.number);void mine.offsetWidth;
      setTimeout(turn,60);if(drew){se('reveal',.6);if(!$('text').value)$('text').value=me.text;}
    }
    $('write').hidden=me.sent;$('sent').hidden=!me.sent;$('sent').querySelector('b').textContent=me.text;
  }else lineup();
}
function lineup(){
  const {me,phase,line}=s,at=line.findIndex(p=>p.id===me.id),order=phase==='order',bad=line.filter(p=>p.miss).length;
  show('s-line');
  $('win').hidden=order||phase==='open';$('win').textContent=bad?`おしい！ ${bad}枚が順番ちがい`:'成功！ 全部そろいました';
  $('hint').textContent=order?(at<0?'':`あなたの数字は ${me.number}`):'';
  const had=document.activeElement?.dataset?.d;
  $('rows').replaceChildren(...line.map((p,i)=>{
    const li=el('li',[p.number!=null&&'open',p.miss&&'miss',i===at&&'mine'].filter(Boolean).join(' ')),t=el('div');
    t.append(el('b','',p.text),el('small','',p.name));li.append(el('div','n latin',p.number??''),t);
    if(order&&i===at){
      const mv=el('div','mv');
      for(const [d,c,l] of [[-1,'↑','小さいほうへ'],[1,'↓','大きいほうへ']]){const b=el('button','',c);b.type='button';b.dataset.d=d;b.setAttribute('aria-label',l);b.disabled=i+d<0||i+d>=line.length;b.onclick=()=>{line.splice(i+d,0,line.splice(i,1)[0]);render();net.send({t:'move',id:me.id,to:i+d});};mv.append(b);}
      li.append(mv);
    }
    return li;
  }));
  if(had)$('rows').querySelector(`[data-d="${had}"]`)?.focus();
}
