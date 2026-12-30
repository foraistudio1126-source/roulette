/* みんなで見る画面。合い言葉を持つブラウザだけが操作でき、ほかから開くと見るだけになる（配信に重ねるときはこちら） */
import {$,calm,code,store,el,makeCard,scale,connect,se} from './base.js';

let s=null,cards=new Map(),shown=-1,settled=false,timers=[],drag=null,armed=0;
const body=document.body,line=$('line'),tall=matchMedia('(max-aspect-ratio:1/1)');
if(!code)location.replace('index.html');

// ── 参加の案内 ──
const link=`${location.origin}${location.pathname.replace(/[^/]*$/,'')}play.html?r=${code}`;
$('mine').href=link;
{
  const q=qrcode(0,'M');q.addData(link);q.make();
  const n=q.getModuleCount();let d='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))d+=`M${x} ${y}h1v1h-1z`;
  document.querySelectorAll('.qr').forEach(e=>{e.innerHTML=`<svg viewBox="-1 -1 ${n+2} ${n+2}" shape-rendering="crispEdges" role="img" aria-label="参加用のQRコード"><path d="${d}"/></svg>`;});
  document.querySelectorAll('.no').forEach(e=>{e.textContent=code;});document.querySelectorAll('.url').forEach(e=>{e.textContent=link.replace(/^https?:\/\//,'');});
  $('room').lastElementChild.textContent=code;
}
$('room').onclick=()=>$('d-room').showModal();
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-close]'))d.close();}));

const net=connect(()=>({role:'table',key:store.get('host')?.[code]}),{
  state:m=>{s=m;if(!drag)render();},
  error:m=>note(m.text,true),
  gone:c=>{body.dataset.phase='gone';$('topic').textContent=c===4004?'この部屋はもうありません':'この部屋には、これ以上つなげません';$('home').style.visibility='visible';for(const id of ['setup','line','result'])$(id).hidden=true;document.querySelector('footer').hidden=true;}
});
const send=net.send;
/* 返事が来るまで、同じボタンを2回は受けない */
let busy=false;
const once=async f=>{if(busy)return;busy=true;try{await f();}finally{busy=false;}};
let flash=0;
function note(t,hold){if(!hold&&Date.now()<flash)return;if(hold)flash=Date.now()+2500;$('note').textContent=t;if(hold)setTimeout(()=>s&&render(),2600);}

// ── お題 ──
const form={text:$('f-text'),lo:$('f-lo'),hi:$('f-hi')};
let wait=0,typed=false; // typed: この画面で書いている途中。その間は、スマホから届いたお題で上書きしない
const read=()=>({t:'topic',text:form.text.value,lo:form.lo.value,hi:form.hi.value});
const push=()=>{clearTimeout(wait);wait=0;return send(read());};
$('form').oninput=()=>{typed=true;clearTimeout(wait);wait=setTimeout(push,350);};
$('form').addEventListener('focusout',async()=>{if(!typed)return;if(wait)push();await send.idle();if(!$('form').contains(document.activeElement)&&!wait){typed=false;if(s)render();}});
$('form').onsubmit=e=>{e.preventDefault();if(!form.text.value.trim()){note('お題を入れてください',true);form.text.focus();return;}once(()=>{if(typed)push();typed=false;return send({t:'start'});});};

// ── 操作 ──
$('go').onclick=()=>{
  const t={write:'arrange',order:'open',open:'open',done:'next'}[s?.phase];
  if(t)once(()=>send({t}));
};
$('flip-all').onclick=()=>once(()=>send({t:'open',all:true}));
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
  if(e.key===' '&&!e.target.closest?.('button,a')&&['order','open'].includes(s.phase)){e.preventDefault();$('go').click();}
});

// ── 画面 ──
function render(){
  const {phase,players,topic}=s,write=phase==='write',row=['order','open','done'].includes(phase);
  $('mine').textContent=phase==='topic'?'自分も参加する':'自分のカード';
  body.dataset.phase=phase;body.classList.toggle('host',s.host);body.classList.toggle('can',s.host&&phase==='order');
  if(!s.host)clean(false);
  const draft=phase==='topic';
  $('topic').textContent=draft&&s.host?'':topic.text||(draft?'お題を決めています':'');$('topic').classList.toggle('long',[...topic.text].length>20);
  $('scale').hidden=draft&&(s.host||!topic.text);scale($('scale'),topic);
  $('setup').hidden=!draft;line.hidden=draft;
  if(draft){
    if(!typed)for(const k in form)if(form[k].value!==topic[k])form[k].value=topic[k];
    $('people').replaceChildren(...players.map(p=>{
      const m=el('div','man');m.append(el('span','',p.name));
      const x=el('button','','✕');x.type='button';x.setAttribute('aria-label',p.name+'を部屋から外す');x.onclick=()=>send({t:'kick',id:p.id});m.append(x);return m;
    }));
    $('people').classList.toggle('many',players.length>8&&players.length<=12);$('people').classList.toggle('full',players.length>12);$('start').disabled=players.length<2;
  }
  if(!row){timers.forEach(clearTimeout);timers=[];shown=-1;settled=false;$('result').hidden=true;}
  if(draft){cards.clear();line.replaceChildren();}
  if(write)seats();
  if(row)rowCards();
  // 下の段
  const left=players.filter(p=>!p.sent).length,sent=players.length-left,go=$('go');
  $('redo').hidden=!(write||phase==='order');if($('redo').hidden)disarm();
  $('flip-all').hidden=!(phase==='order'||phase==='open');
  go.hidden=draft;go.disabled=(write&&sent<2)||(phase==='done'&&!settled);
  go.textContent=write?(left&&sent>=2?`${left}人を待たずに並べる`:'カードを並べる'):phase==='done'?'次のお題へ':'1枚めくる';
  note(draft?(players.length<2?'2人から始められます':`${players.length}人が参加中`):write?(left?`あと${left}人`:'全員の答えが届きました'):phase==='order'?(tall.matches?'つかんで、小さい順に並べる':'つかんで、左から小さい順に'):'');
}
/* カードの大きさと1行の枚数 */
function size(n){
  let per,w,gap=n>12?.28:.4;
  if(tall.matches){per=n<=4?2:n<=12?3:4;w=[2.9,1.95,1.48][per-2];}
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
    c.write('',p.name);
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
    c.querySelector('.seal')?.remove();c.dataset.id=p.id;
    c.write(p.text,p.name);if(p.number!=null)c.face(p.number);
    if(s.host&&s.phase==='order'){c.tabIndex=0;c.setAttribute('role','button');}else{c.removeAttribute('tabindex');c.removeAttribute('role');}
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
function turn(i,p,quiet){
  const c=cards.get(p.id);if(!c)return;
  c.turn(true);if(!quiet)se('snap',.8);
  const mark=()=>{c.classList.toggle('miss',p.miss);c.classList.toggle('hit',!p.miss);if(!quiet&&p.miss)se('judge_ng',.6);};
  if(quiet||calm)mark();else timers.push(setTimeout(mark,430));
}
function finish(quiet){
  const bad=s.line.filter(p=>p.miss).length,r=$('result');
  r.textContent=bad?`おしい！ ${bad}枚が順番ちがい`:'成功！ 全部そろいました';r.classList.toggle('win',!bad);r.hidden=false;
  if(quiet!==true)se(bad?'last':'judge_crit',.8);
  settled=true;$('go').disabled=false;
}
/* 並びが変わるときに、前の場所から滑らせる。先に呼んで場所を覚え、返ってきた関数を並べたあとに呼ぶ */
function glide(){
  const was=new Map([...line.children].map(c=>[c,[c.offsetLeft,c.offsetTop]]));
  return ()=>{if(calm)return;for(const [c,[x,y]] of was){if(!c.isConnected||c===drag?.c)continue;const dx=x-c.offsetLeft,dy=y-c.offsetTop;if(dx||dy)c.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:240,easing:'cubic-bezier(.2,.8,.25,1)'});}};
}

// ── つかんで並べ替える ──
line.addEventListener('pointerdown',e=>{
  const c=e.target.closest('.card');if(!c||drag||e.button||!body.classList.contains('can'))return;
  const b=line.getBoundingClientRect();
  drag={c,id:c.dataset.id,pid:e.pointerId,x:e.clientX,y:e.clientY,gx:e.clientX-b.left-(c.offsetLeft-line.offsetLeft),gy:e.clientY-b.top-(c.offsetTop-line.offsetTop),on:false};
  c.setPointerCapture(e.pointerId);
});
line.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.pid)return;
  drag.at={clientX:e.clientX,clientY:e.clientY};follow(drag.at);
});
/* 縦長の画面では、つかんだまま上下の端に寄せると送る */
function edge(){
  if(!drag?.on)return;
  const y=drag.at.clientY,low=document.querySelector('footer').getBoundingClientRect().top,v=y>low-40?1:y<70?-1:0,was=scrollY;
  if(v&&tall.matches){scrollBy(0,v*7);if(scrollY!==was)follow(drag.at);}
  requestAnimationFrame(edge);
}
function follow(e){
  const {c}=drag;
  if(!drag.on){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;drag.on=true;c.classList.add('held');requestAnimationFrame(edge);}
  const b=line.getBoundingClientRect(),px=e.clientX-b.left+line.offsetLeft,py=e.clientY-b.top+line.offsetTop;
  let to=0,best=1e9;[...line.children].forEach((k,i)=>{const d=Math.hypot(k.offsetLeft+k.offsetWidth/2-px,k.offsetTop+k.offsetHeight/2-py);if(d<best){best=d;to=i;}});
  const now=[...line.children].indexOf(c);
  if(to!==now){ // つかんでいるカードは動かさず、まわりのカードを移す（動かすと、つかんだ状態が切れる）
    const from=glide(),rest=[...line.children];
    if(to>now)c.before(...rest.slice(now+1,to+1));else c.after(...rest.slice(to,now));
    from();
  }
  c.style.transform=`translate(${px-drag.gx-c.offsetLeft}px,${py-drag.gy-c.offsetTop}px)`;
}
function drop(e){
  if(!drag||e.pointerId!==drag.pid)return;
  const {c,id,on}=drag,to=[...line.children].indexOf(c),at=c.style.transform;drag=null;
  c.classList.remove('held');c.style.transform='';
  if(on){
    if(!calm)c.animate([{transform:at},{transform:'none'}],{duration:180,easing:'ease-out'});
    const now=s.line.findIndex(p=>p.id===id);
    if(e.type==='pointerup'&&s.phase==='order'&&now>=0&&now!==to&&send({t:'move',id,to})){s.line.splice(to,0,s.line.splice(now,1)[0]);se('snap',.3);}
  }
  render();
}
line.addEventListener('pointerup',drop);line.addEventListener('pointercancel',drop);
/* キーボード：カードを選んで ← → */
line.addEventListener('keydown',e=>{
  const c=e.target.closest('.card');if(!c||!body.classList.contains('can')||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();const to=[...line.children].indexOf(c)+(e.key==='ArrowLeft'?-1:1);
  if(to>=0&&to<line.children.length)send({t:'move',id:c.dataset.id,to});
});

let rs=0;const refit=()=>{cancelAnimationFrame(rs);rs=requestAnimationFrame(()=>{if(s&&!line.hidden){size(line.children.length);fitAll();}});};
addEventListener('resize',refit);document.fonts?.addEventListener('loadingdone',refit);
