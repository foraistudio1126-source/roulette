/* みんなで見る画面。合い言葉を持つブラウザだけが操作でき、ほかから開くと見るだけになる（配信に重ねるときはこちら） */
import {$,calm,code,store,el,makeCard,scale,connect,se,step,qr,ballot,advance,life,dealer,chips,stage,ending} from './base.js';

let s=null,cards=new Map(),shown=-1,settled=false,timers=[],armed=0;
const body=document.body,line=$('line'),tall=matchMedia('(max-aspect-ratio:1/1)');
if(!code)location.replace('index.html');

// ── 参加の案内 ──
const link=`${location.origin}${location.pathname.replace(/[^/]*$/,'')}play.html?r=${code}`;
$('mine').href=link;
{
  document.querySelectorAll('.qr').forEach(e=>qr(e,link));
  document.querySelectorAll('.no').forEach(e=>{e.textContent=code;});document.querySelectorAll('.url').forEach(e=>{e.textContent=link.replace(/^https?:\/\//,'');});
  $('room').lastElementChild.textContent=code;
}
$('room').onclick=()=>$('d-room').showModal();
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-close]'))d.close();}));

const view=stage(m=>{s=m;render();});
const net=connect(()=>({role:'table',key:store.get('host')?.[code]}),{
  state:view,
  error:m=>note(m.text,true),
  gone:c=>{view.stop();body.dataset.phase='gone';$('topic').textContent=c===4004?'この部屋はもうありません':'この部屋には、これ以上つなげません';$('home').style.visibility='visible';for(const id of ['setup','line','result'])$(id).hidden=true;document.querySelector('footer').hidden=true;}
});
const send=net.send;
/* 返事が来るまで、同じボタンを2回は受けない */
let busy=false;
const once=async f=>{if(busy)return;busy=true;try{await f();}finally{busy=false;}};
let flash=0;
function note(t,hold){if(!hold&&Date.now()<flash)return;if(hold)flash=Date.now()+2500;$('note').textContent=t;if(hold)setTimeout(()=>s&&render(),2600);}

const deal=dealer($('deal'),n=>send({t:'deal',n}));

// ── 操作 ──
const go=advance($('go'),()=>s&&step(s),t=>once(()=>send({t})));
let at='';
/* 途中で捨てる操作は、2回押して確かめる */
$('redo').onclick=()=>{
  if(armed){disarm();send({t:'next'});return;}
  $('redo').textContent='もう一度押すと、やり直す';armed=setTimeout(disarm,3000);
};
function disarm(){clearTimeout(armed);armed=0;$('redo').textContent='お題からやり直す';}
const clean=on=>{body.classList.toggle('clean',on);$('show').hidden=!on;};
$('hide').onclick=()=>{clean(true);};$('show').onclick=()=>clean(false);
addEventListener('keydown',e=>{
  if(!s?.host||e.target.closest?.('input,textarea,dialog')||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='h'||e.key==='H')clean(!body.classList.contains('clean'));
});

// ── 画面 ──
function render(){
  const {phase,players,topic}=s,write=phase==='write',row=['guess','choose','done'].includes(phase);
  $('mine').textContent=['write','guess','choose'].includes(phase)?'自分のカード':'自分の画面';
  body.dataset.phase=phase;body.classList.toggle('host',s.host);
  if(!s.host)clean(false);
  const poll=phase==='vote'||phase==='pick',draft=phase==='topic'||poll,g=step(s);
  $('topic').textContent=draft?g.head:topic.text;$('topic').classList.toggle('long',[...topic.text].length>20);
  $('scale').hidden=!topic.text;scale($('scale'),topic);
  $('setup').hidden=phase!=='topic';$('ballot').hidden=!poll;line.hidden=draft;
  if(phase==='topic'){
    deal(s);
    $('got').firstElementChild.textContent=players.filter(p=>p.themed).length;$('got').lastElementChild.textContent=`/ ${players.length}人が書きました`;
    $('people').replaceChildren(...players.map(p=>{
      const m=el('div','man'+(p.themed?' ok':''));m.append(el('span','',(p.themed?'✓ ':'')+p.name));
      const x=el('button','','✕');x.type='button';x.setAttribute('aria-label',p.name+'を部屋から外す');x.onclick=()=>send({t:'kick',id:p.id});m.append(x);return m;
    }));
    $('people').classList.toggle('many',players.length>8&&players.length<=12);$('people').classList.toggle('full',players.length>12);
  }
  if(poll){
    const n=s.cands.length,box=$('cands');box.style.setProperty('--c',n>9?4:n>4?3:2);box.style.setProperty('--f',n>12?'.23rem':n>9?'.26rem':n>6?'.32rem':'.42rem');
    ballot(box,s,s.host&&phase==='pick'?i=>once(()=>send({t:'pick',i,turn:s.turn})):null);
    $('ballot').classList.toggle('full',players.length>12);
    $('voters').replaceChildren(...(phase==='vote'?players.map(p=>el('div','man'+(p.voted?' ok':''),(p.voted?'✓ ':'')+p.name)):[]));
  }
  if(!row){timers.forEach(clearTimeout);timers=[];shown=-1;settled=false;$('result').hidden=true;}
  if(draft){cards.clear();line.replaceChildren();}
  if(write)seats();
  if(row)rowCards();
  hearts();
  // 下の段
  if(at!==phase+s.turn){at=phase+s.turn;go.off();}
  $('redo').hidden=!(write||poll||phase==='guess'||phase==='choose');if($('redo').hidden)disarm();
  $('go').hidden=!g.t;$('go').disabled=!g.ok||(phase==='done'&&!settled);$('go').textContent=go.label(g);
  note(phase==='guess'?`${g.ask}\n${g.note}`:write&&topic.by?`${topic.by}さんのお題　${g.note}`:g.note);
}
/* カードの大きさと1行の枚数 */
function size(n){
  let per,w,gap=n>18?.22:n>12?.28:.4;
  if(tall.matches){per=n<=4?2:n<=12?3:4;w=[2.9,1.95,1.48][per-2];}
  else if(n>18){per=Math.ceil(n/3);w=Math.min((17.8-gap*(per-1))/per,1.42);} // 3段
  else{per=n<=6?n:Math.ceil(n/2);w=Math.min((17.8-gap*(per-1))/per,n<=6?3.6:2.2);}
  line.style.setProperty('--gap',gap+'rem');
  line.style.setProperty('--n',per);line.style.setProperty('--cw',w+'rem');
}
const fitAll=()=>{for(const c of line.children)c.fit?.();};
function seats(){
  size(s.players.length);
  line.replaceChildren(...s.players.map(p=>{
    if(!p.drew){const e=el('div','seat');const t=el('div','',p.name);t.append(el('small','','これから'));e.append(t);return e;}
    let c=cards.get(p.id);
    if(!c){c=makeCard();cards.set(p.id,c);c.classList.add('deal');c.addEventListener('animationend',()=>c.classList.remove('deal'),{once:true});se('reveal',.5);}
    c.write('',p.name);if(s.deal>1&&!c.querySelector('.count'))c.append(el('div','count',s.deal+'枚'));
    const old=c.querySelector('.seal');
    if(p.sent&&!old){c.append(el('div','seal','送信ずみ'));se('snap',.35);}else if(!p.sent)old?.remove();
    return c;
  }));
  fitAll();
}
function rowCards(){
  const first=shown<0,from=glide();
  size(s.line.length);
  const list=s.line.map(p=>{
    let c=cards.get(p.id);if(!c){c=makeCard();cards.set(p.id,c);}
    c.querySelector('.seal')?.remove();c.querySelector('.count')?.remove();c.dataset.id=p.id;
    c.write(p.text,p.name);if(p.number!=null)c.face(p.number);
    const old=c.querySelector(':scope>.chips'),v=p.votes??[];
    if(old?.textContent!==v.join('')){old?.remove();if(v.length)c.append(chips(v,v.length>9||v.length>2&&s.line.length>8?'full':v.length>4?'many':''));}
    c.dataset.i=p.i;c.classList.toggle('dim',s.final&&p.number==null&&p.i==null); // 決戦に残らなかった人
    if(s.host&&s.phase==='choose'&&p.i!=null){c.tabIndex=0;c.setAttribute('role','button');}else{c.removeAttribute('tabindex');c.removeAttribute('role');}
    return c;
  });
  const focus=line.contains(document.activeElement)?document.activeElement:null;
  if(list.some((c,i)=>line.children[i]!==c)||line.children.length!==list.length)line.replaceChildren(...list);
  focus?.isConnected&&focus.focus({preventScroll:true});
  fitAll();from();
  // めくる
  const opened=s.line.filter(p=>p.number!=null).length;
  if(first){ // 開き直したときは、動きを付けずにいまの状態にする
    shown=opened;s.line.slice(0,opened).forEach((p,i)=>turn(i,p,true));if(s.phase==='done')finish(true);return;
  }
  const start=shown,step=Math.min(620,7000/(opened-shown||1));shown=opened; // まとめてめくるときは、枚数が多いほど速く
  for(let i=start;i<opened;i++){const p=s.line[i];timers.push(setTimeout(()=>turn(i,p),calm?0:(i-start)*step));}
  if(s.phase==='done'&&opened>start)timers.push(setTimeout(finish,calm?0:(opened-start-1)*step+1100));
}
/* ライフは、札が裏返って当たり外れが見えてから減らす */
function hearts(){$('life').hidden=!s.topic.text;life($('life'),s,s.line.filter(p=>cards.get(p.id)?.classList.contains('miss')).length);}
function turn(i,p,quiet){
  const c=cards.get(p.id);if(!c)return;
  c.turn(true);if(!quiet)se('snap',.8);
  const mark=()=>{c.classList.toggle('miss',p.miss);c.classList.toggle('hit',!p.miss);if(quiet)return;hearts();if((s.phase!=='done'||i<s.line.length-1)&&(p.miss||!s.line[i+1]?.miss))se(p.miss?'judge_ng':'judge_ok',.6);}; // 小さい人を飛ばした札では、成功の音を鳴らさない。 // 最後の1枚は、結果の音だけにする
  if(quiet||calm)mark();else timers.push(setTimeout(mark,430));
}
function finish(quiet){
  const bad=s.line.filter(p=>p.miss).length,r=$('result');
  r.textContent=bad?`おしい！ ${bad}枚が順番ちがい`:'成功！ 全部そろいました';r.classList.toggle('win',!bad);r.hidden=false;
  if(quiet!==true)ending(bad);
  settled=true;$('go').disabled=false;
}
/* 並びが変わるときに、前の場所から滑らせる。先に呼んで場所を覚え、返ってきた関数を並べたあとに呼ぶ */
function glide(){
  const was=new Map([...line.children].map(c=>[c,[c.offsetLeft,c.offsetTop]]));
  return ()=>{if(calm)return;for(const [c,[x,y]] of was){if(!c.isConnected)continue;const dx=x-c.offsetLeft,dy=y-c.offsetTop;if(dx||dy)c.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:240,easing:'cubic-bezier(.2,.8,.25,1)'});}};
}

// ── 親がめくる人を選ぶ ──
const press=e=>{const c=e.target.closest('.card[role=button]');if(c)once(()=>send({t:'pick',i:+c.dataset.i,turn:s.turn}));};
line.addEventListener('click',press);
line.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();press(e);}});

let rs=0;const refit=()=>{cancelAnimationFrame(rs);rs=requestAnimationFrame(()=>{if(s&&!line.hidden){size(line.children.length);fitAll();}});};
addEventListener('resize',refit);document.fonts?.addEventListener('loadingdone',refit);
