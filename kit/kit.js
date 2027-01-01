/* 磁浮・磁遊・磁台の共通部品：お題と抽選、文字、音、3D の素材、画面のボタンと進行 */
import * as T from 'three';
import {RoundedBoxGeometry} from './RoundedBoxGeometry.js';
import {score} from './score.js';
import {look,drop} from './look.js';
export {T,RoundedBoxGeometry,drop};
const G=window.TVGame,root=document.documentElement,B=window.TVBattle; // B: バトル（battle.js）。?battle=番号 で開いたときだけ B.on
export const $=i=>document.getElementById(i),TAU=Math.PI*2,calm=matchMedia('(prefers-reduced-motion:reduce)');
export const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,u)=>a+(b-a)*u,out=u=>1-(1-u)**3,io=u=>u*u*(3-2*u),rnd=(a,b)=>a+Math.random()*(b-a);
export const back=u=>1+2.7*(u-1)**3+1.7*(u-1)**2; // 行き過ぎてから戻る
export const any=l=>l[Math.floor(Math.random()*l.length)];
export const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
export const FONT=(G.flat&&root.dataset.design==='steel'?"'Steel Sign',":'')+"'Noto Sans JP','Hiragino Sans',sans-serif",RED='#ff4245',BLUE='#0091ff',INK='#11131c';

// ── お題（このルーレットの設定から） ──
export const TYPES=['atari','futsuu','hazure'],NAME={atari:'あたり',futsuu:'普通',hazure:'外れ'};
export const TONE={atari:['#ffd600','#11131c'],futsuu:['#dfe3ee','#11131c'],hazure:['#4a4c58','#ffffff']}; // 種別の色 [地, 文字]
const ICON={atari:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4" fill="currentColor"/>',futsuu:'<circle cx="12" cy="12" r="8"/>',hazure:'<path d="M6 6l12 12M18 6L6 18"/>'};
const PCT={atari:30,futsuu:40,hazure:30},KEY=G.key('tvmagnet'),FX=window.TVShow.now;
export const load=()=>{let s={};try{s=JSON.parse(localStorage.getItem(KEY))||{};}catch{}return G.single&&s.plates?TVPlateType.decks(s):s;};
let conf={};const pct=t=>Math.max(0,Number(conf.probability?.[t]?.pct??PCT[t])||0); // conf: いまの設定の写し
/* fx-plan.js に渡す形 */
export const settings=()=>({...conf,probability:Object.fromEntries(TYPES.map(t=>[t,{pct:pct(t),priority:conf.probability?.[t]?.priority}]))});
const save=s=>{try{localStorage.setItem(KEY,JSON.stringify(s));}catch{}};
const text=raw=>{const m=/^(.+?)\s+[>＞]\s+(.+)$/.exec(raw);return m?m[1]:raw;}; // 以前の「お題 > 難しい版」の行は、お題だけを使う
/* 設定がまだ無いときだけ使う見本（保存はしない） */
const SAMPLE=G.single?[
  {genre:'話し方',genreType:'limit',atari:['全部ラップで話す','オペラ歌手風に話す'],futsuu:['ひそひそ声で話す','ずっと敬語'],hazure:['笑顔で話す']},
  {genre:'ひとネタ',genreType:'clear',atari:['一発ギャグ'],futsuu:['ものまね','早口言葉'],hazure:['自己紹介']},
  {genre:'制限時間',timerMode:true,timerEntries:[{seconds:15,milestone:5,type:'atari'},{seconds:30,milestone:10,type:'futsuu'}]}
]:[
  {genre:'お題',genreType:'clear',atari:['即興ラップ','全力ダンス','一発ギャグ'],futsuu:['早口言葉','自己紹介','ものまね'],hazure:['ほめ殺し','恥ずかしい話']},
  {genre:'声',genreType:'limit',atari:['オペラ歌手風','アニメ声'],futsuu:['ひそひそ声','実況アナ風','ロボット口調'],hazure:['いつもの声']},
  {genre:'語尾',genreType:'limit',atari:['にゃん','でござる'],futsuu:['ですぞ','だワン','なのだ'],hazure:['語尾は自由']}
];
/* お題のあるプレート。お題は {text, type:種別, genre:プレートの名前, kind:'clear'|'limit'|'time'|null} で、時間には sec と mile（お知らせの間隔）も入る */
function plates(){
  const read=P=>P.map((p,i)=>{
    const src=p.shareWith!=null?P[p.shareWith]:p,genre=p.genre||`プレート${i+1}`,kind=['clear','limit'].includes(p.genreType)?p.genreType:null;
    const items=p.shareWith==null&&p.timerMode?(p.timerEntries||[]).map(e=>({text:`${e.seconds}秒`,type:e.type||'futsuu',genre,kind:'time',sec:e.seconds,mile:e.milestone}))
      :!src||src.timerMode?[]:TYPES.flatMap(t=>(src[t]||[]).map(x=>({text:text(x),type:t,genre,kind})));
    return {n:i,from:p.shareWith??i,timer:kind==null&&!!p.timerMode&&p.shareWith==null,noun:i===1&&!!p.nounMode&&p.shareWith==null,items};}).filter(g=>g.items.length);
  const l=read(G.single?conf.plates||[]:(conf.plates||[]).slice(0,6));return l.length?l:read(SAMPLE);
}
export const people=()=>{if(B?.group)return B.group.names;const l=(load().people||G.PEOPLE).map(x=>String(x).trim()).filter(Boolean).slice(0,G.MAX);return l.length<G.MIN?[...l,...G.PEOPLE.slice(l.length,G.MIN)]:l;};
/* 「固定」で決めた種別。n人分をまとめて返す（1人の番につき1つ使う） */
export const forced=n=>{const r=load().rehearsal,k=r?.index||0;return Array.from({length:n},(_,i)=>r?.enabled&&k+i<10?r.sequence?.[k+i]||null:null);};
const advance=n=>{const s=load(),r=s.rehearsal;if(!r?.enabled||(r.index||0)>=10)return;r.index=Math.min(10,(r.index||0)+n);save(s);};
/* 確率の設定で種別を選び、その中から1つ選ぶ。used（ほかの人に出たお題）は、残りがあるかぎり避ける */
export function draw(pool,force,used=new Set()){
  const has=t=>pool.some(x=>x.type===t);
  let type=force&&has(force)?force:null;
  if(!type){const all=TYPES.filter(t=>has(t)&&pct(t)>0),left=all.filter(t=>pool.some(x=>x.type===t&&!used.has(x.text))),on=left.length?left:all;let k=Math.random()*on.reduce((a,t)=>a+pct(t),0);type=on.find(t=>(k-=pct(t))<0)||on.at(-1);}
  const l=type?pool.filter(x=>x.type===type):pool,free=l.filter(x=>!used.has(x.text));
  return any(free.length?free:l);
}
/* 磁浮・磁遊：制限型・クリア型・時間型を全部混ぜたお題。同じ文字のお題は1つにまとめる */
export let pool=[];
const readPool=()=>{pool=[...new Map(plates().flatMap(g=>g.items).map(x=>[x.text,x])).values()];};
/* 磁浮・磁遊の1人分。磁力反転が起きるときは、外れの x が、あとで当たりの up に変わる。「固定」で決めた種別は変えない。no なら磁力反転を起こさない */
export function pick1(force,used,no=false){
  const can=!no&&!force&&FX.flip.on&&pct('hazure')>0&&pool.some(x=>x.type==='hazure'&&!used.has(x.text))&&pool.some(x=>x.type==='atari'&&!used.has(x.text));
  const flip=can&&Math.random()*100<FX.flip.pct,x=draw(pool,flip?'hazure':force,used);
  return {x,up:flip?any(pool.filter(y=>y.type==='atari'&&!used.has(y.text))):null};
}
/* 磁台：1人あたりの条件の数。保存先は磁砲の「プレート数」と同じ */
export let rows=[];
function readRows(){
  const l=plates(),max=Math.min(6,l.length),n=cl(Number(conf.plateCount)||3,1,max);
  $('cnt').textContent=n;$('btn-m').disabled=n<=1;$('btn-p').disabled=n>=max;rows=l.slice(0,n);
  rows=[...rows.filter(p=>!p.noun),...rows.filter(p=>p.noun)]; // 名詞モードのプレート2は、最後に決まる
}

// ── 文字 ──
const seg=self.Intl?.Segmenter?new Intl.Segmenter('ja',{granularity:'word'}):null;
/* 助詞・「っ」「。」などが行の頭に、「（ が行の終わりに来ないようにつなぐ */
const words=s=>{if(!seg)return [...s];const l=[];for(const {segment:x} of seg.segment(s)){const q=l.at(-1);if(q&&(/[「『（(【]$/.test(q)||/^([ぁ-ん]{1,2}|[ァィゥェォッャュョー、。！？!?」』）)】].*)$/.test(x)))l[l.length-1]+=x;else l.push(x);}return l;};
/* 枠に収まるいちばん大きな文字の大きさ s と、行 L。改行は言葉の切れ目で（1〜3行） */
function wrap(g,text,w,h,max,cut1){ // cut1: 名前など、どの文字の間でも改行してよいもの
  g.font=`900 100px ${FONT}`;const W=cut1?text.match(/.[ぁぃぅぇぉっゃゅょァィゥェォッャュョー]*/gu)||['']:words(text),wid=s=>g.measureText(s).width;let best={s:0};
  const cut=(from,n,L)=>{if(n===1){const l=[...L,W.slice(from).join('')],m=Math.max(...l.map(wid)),s=Math.min(max,w/m*100,h/(l.length*1.18));if(s>best.s*(l.length>(best.L?.length??1)?1.2:1))best={s,L:l};return}
    for(let k=from+1;k<=W.length-n+1;k++)cut(k,n-1,[...L,W.slice(from,k).join('')])};
  for(let n=1;n<=Math.min(3,W.length);n++)cut(0,n,[]);
  return best;
}
export function put(g,text,w,h,max,color,cut1,align='center'){
  const best=wrap(g,text,w,h,max,cut1);
  g.font=`900 ${best.s}px ${FONT}`;g.fillStyle=color;g.textAlign=align;g.textBaseline='middle';
  best.L.forEach((l,i)=>g.fillText(l,0,(i-(best.L.length-1)/2)*best.s*1.18+best.s*.03));
}
/* 種別の記号（◎ ○ ×）を描く */
export function mark(g,type,x,y,r,color){
  g.save();g.strokeStyle=g.fillStyle=color;g.lineWidth=r*.3;g.lineCap='round';g.beginPath();
  if(type==='hazure'){const k=r*.72;g.moveTo(x-k,y-k);g.lineTo(x+k,y+k);g.moveTo(x+k,y-k);g.lineTo(x-k,y+k);g.stroke();}
  else{g.arc(x,y,r*.85,0,TAU);g.stroke();if(type==='atari'){g.beginPath();g.arc(x,y,r*.38,0,TAU);g.fill();}}
  g.restore();
}

// ── 音 ──
let ac=null;const buf={};
async function wake(){
  if(ac){ac.resume();return;}
  ac=new AudioContext();
  await Promise.all(['start','reveal','last','snap','result_caution','result_buzzer','sparks',...(G.id==='stage'?['rotation']:[])].map(async f=>{try{buf[f]=await ac.decodeAudioData(await(await fetch(`se/se_${f}.mp3`)).arrayBuffer());}catch{}}));
}
export function se(k,v=1,r=1,sec){if(!buf[k]||'board' in root.dataset)return;const s=ac.createBufferSource(),a=ac.createGain();s.buffer=buf[k];s.playbackRate.value=r;a.gain.value=v;s.connect(a).connect(ac.destination);s.start(0,0,sec??buf[k].duration);}
/* 鳴らし続ける音。返り値の関数で止める（ms かけて遅く・小さくする） */
export function loop(k,v=1){
  if(!buf[k]||'board' in root.dataset)return null;const s=ac.createBufferSource(),a=ac.createGain();s.buffer=buf[k];s.loop=true;a.gain.value=v;s.connect(a).connect(ac.destination);s.start();
  return ms=>{const t=ac.currentTime,e=t+(ms||30)/1000;s.playbackRate.setValueAtTime(1,t);s.playbackRate.linearRampToValueAtTime(ms?.4:1,e);a.gain.setValueAtTime(v,t);a.gain.linearRampToValueAtTime(0,e);s.stop(e+.05);};
}
function beep(hz,ms){if(!ac||'board' in root.dataset)return;const o=ac.createOscillator(),a=ac.createGain(),t=ac.currentTime;o.frequency.value=hz;a.gain.setValueAtTime(.22,t);a.gain.exponentialRampToValueAtTime(.001,t+ms/1000);o.connect(a).connect(ac.destination);o.start(t);o.stop(t+ms/1000);}
/* 決まった瞬間の音。いちばん多い種別に合わせる。数が並んだら「優先度」の高いほう */
export function fanfare(items){
  const n=t=>items.filter(x=>x.type===t).length,r=t=>({strong:3,mid:2,weak:1})[conf.probability?.[t]?.priority]||0,top=[...TYPES].sort((a,b)=>n(b)-n(a)||r(b)-r(a))[0];
  const f=$('flash');f.className=top;void f.offsetWidth;f.classList.add('go');
  if(top==='atari'){se('result_buzzer',.6);se('sparks',.8);}else se('result_caution',top==='futsuu'?.8:.45);
}

// ── 3D の素材 ──
export const tex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
export const std=(color,rough=.5,metal=0,o={})=>new T.MeshStandardMaterial({color,roughness:rough,metalness:metal,...o});
export const flat=(color,o={})=>new T.MeshBasicMaterial({color,...o});
export const mesh=(g,m,p=[0,0,0],r=[0,0,0])=>{const o=new T.Mesh(g,m);o.position.set(...p);o.rotation.set(...r);o.castShadow=o.receiveShadow=true;return o;};
/* 明かりと影だけの床（影は床の後ろの CSS の背景に落ちる） */
export const world=shadow=>{const s=new T.Scene();s.add(new T.HemisphereLight(0xffffff,0x8890a8,1.7));const l=new T.DirectionalLight(0xffffff,2.3);l.position.set(-3.5,11,5);l.castShadow=true;l.shadow.mapSize.set(2048,2048);Object.assign(l.shadow.camera,{left:-11,right:11,top:9,bottom:-9,near:1,far:30});l.shadow.radius=6;l.shadow.bias=-.0006;l.shadow.normalBias=.03;s.add(l);
  const f=new T.Mesh(new T.PlaneGeometry(80,60),new T.ShadowMaterial({opacity:shadow}));f.rotation.x=-Math.PI/2;f.receiveShadow=true;s.add(f);s.shade=v=>{f.material.opacity=shadow*v};return s};
export const glow=(r=26)=>{const o=new T.Mesh(new T.CircleGeometry(r,64),flat('#ffffff',{transparent:true,depthWrite:false,map:tex(512,512,g=>{const q=g.createRadialGradient(256,256,20,256,256,250);q.addColorStop(0,'#3a4468');q.addColorStop(.45,'#1a1f33');q.addColorStop(1,'rgba(10,11,18,0)');g.fillStyle=q;g.fillRect(0,0,512,512)})}));o.rotation.x=-Math.PI/2;o.position.y=-.02;o.renderOrder=-1;return o;};
/* 角の丸い板。face は表の面（uv は 0〜1） */
export const rr=(w,h,r)=>{const s=new T.Shape(),x=w/2,y=h/2;s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.absarc(x-r,-y+r,r,-TAU/4,0);s.lineTo(x,y-r);s.absarc(x-r,y-r,r,0,TAU/4);s.lineTo(-x+r,y);s.absarc(-x+r,y-r,r,TAU/4,TAU/2);s.lineTo(-x,-y+r);s.absarc(-x+r,-y+r,r,TAU/2,TAU*3/4);return s;};
export const sheet=(shape,w,h)=>{const g=new T.ShapeGeometry(shape,24),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5);return g;};
export const slab=(shape,d,bevel=.03)=>{const g=new T.ExtrudeGeometry(shape,{depth:d-bevel*2,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelOffset:-bevel,bevelSegments:3,curveSegments:24});g.translate(0,0,-d/2+bevel);return g;};
/* 磁遊・磁台の札。白い板に赤い帯。決まったら帯を種別の色にして、種別とジャンルを書く */
const PG=new RoundedBoxGeometry(2.3,1.12,.16,4,.07),PF=new T.PlaneGeometry(2.2,1.02);
export const cardFace=(x,open)=>tex(704,326,g=>{
  g.fillStyle='#fff';g.fillRect(0,0,704,326);const H=open?74:42,[bg,fg]=open?TONE[x.type]:[RED,'#fff'];g.fillStyle=bg;g.fillRect(0,326-H,704,H);
  if(open){const s=`${NAME[x.type]}・${x.genre}`;let f=46;g.font=`900 ${f}px ${FONT}`;const w=g.measureText(s).width;if(w>590)g.font=`900 ${f*=590/w}px ${FONT}`;const tw=Math.min(w,590);g.fillStyle=fg;g.textAlign='left';g.textBaseline='middle';g.fillText(s,(704-tw)/2+30,291);mark(g,x.type,(704-tw)/2,289,19,fg);}
  g.translate(352,(326-H)/2+4);put(g,x.text,640,open?228:250,150,INK);});
export function card(x,opened=false){
  const o=new T.Group(),b=new T.Mesh(PG,std('#ffffff',.4)),f=new T.Mesh(PF,flat('#ffffff',{map:cardFace(x,opened)}));f.position.z=.083;b.castShadow=true;o.add(b,f);
  o.dim=v=>{b.material.color.setScalar(v);f.material.color.setScalar(v);};
  let cur=x;
  /* 書いてあるお題と、種別を見せるかを変える。同じなら何もしない */
  o.show=(y,open)=>{if(y===cur&&open===opened)return;cur=y;opened=open;f.material.map.dispose();f.material.map=cardFace(y,open);};
  o.open=()=>o.show(cur,true);
  o.free=()=>{f.material.map.dispose();f.material.dispose();b.material.dispose();o.removeFromParent();};
  return o;
}
/* レガシーの背景。砂鉄は床に敷き、スタジオとオーロラは奥に立てる。g: 元の背景の、床の明かり / w: 砂鉄の幅 / at: 磁石の中心 */
export function legacy(S,g,w,at=[0,0]){
  let sand=null;
  return k=>{
    g.visible=k==='plain';
    if(k==='sand'&&!sand){/* 床の端が線に見えないように、まわりを透明にしていく */
      const t=tex(1920,1080,()=>{}),im=new Image();im.onload=()=>{const g=t.image.getContext('2d');g.drawImage(im,0,0);g.globalCompositeOperation='destination-in';g.setTransform(960,0,0,540,960,540);const q=g.createRadialGradient(0,0,.45,0,0,1);q.addColorStop(0,'#000');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(-1,-1,2,2);t.needsUpdate=true;};im.src='bg/sand.webp';
      sand=new T.Mesh(new T.PlaneGeometry(w,w*9/16),flat('#ffffff',{map:t,transparent:true,depthWrite:false}));sand.rotation.x=-TAU/4;sand.position.set(at[0],-.02,at[1]+w*.012);sand.renderOrder=-1;S.add(sand);}
    if(sand)sand.visible=k==='sand';
    drop(k==='studio'||k==='aurora'?`bg/${k}.webp`:null,{sand:'#101319',studio:'#0a0714',aurora:'#0a1b29'}[k]);
  };
}
/* カメラの正面 d の距離に、画面と平行に置いたときの位置 */
export const facing=(cam,x,y,d)=>new T.Vector3(x,y,-d).applyQuaternion(cam.quaternion).add(cam.position);

// ── 画面 ──
/* ボタンの置き場所・表記・「非表示」は、同じデザインの磁砲にそろえる（場所の基準は磁砲のレガシー。kit.css の data-ui）。
   OLD: レガシーと写実。磁砲と同じく、文字は HOME・TIMER START など */
root.dataset.ui='';
const OLD=['original','steel'].includes(root.dataset.design),SLIDE='<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg>';
const sign=n=>root.dataset.design==='original'?(n==='gear'?SLIDE:''):root.dataset.design==='steel'&&n!=='eyeoff'?'':window.TVDesign.icon(root.dataset.design==='m3'&&n==='back'?'home':n);
/* ボタンの印と文字 */
export const label=(e,n,t)=>{const k=n+t;if(e.dataset.k===k)return;e.dataset.k=k;e.innerHTML=(n?sign(n):'')+'<span></span>';e.lastChild.textContent=t;};
$('stage').insertAdjacentHTML('afterbegin',`<div id="drop"></div>${G.flat?'<div id="veil"></div>':''}<canvas id="gl"></canvas><div id="full" hidden><div id="full-head"></div><div id="full-card"></div></div><div id="flash"></div><div id="telop" hidden></div><div id="rehearsal" hidden>REHEARSAL</div>
  <a id="back" class="b c up" href="home.html?r=${G.id}"></a><button type="button" id="to-set" class="b c up" aria-haspopup="dialog" aria-expanded="false"></button>
  <button type="button" id="btn-hide" class="b c low"></button>
  ${G.id==='stage'?`<div id="count" class="b c low" role="group" aria-label="1人の条件の数"><span>1人の条件</span><button type="button" id="btn-m" aria-label="条件を減らす">－</button><output id="cnt"></output><button type="button" id="btn-p" aria-label="条件を増やす">＋</button></div>`:''}
  <label id="pick" class="b c low pick" hidden><span>話す人</span><select id="genre"></select></label>
  <button type="button" id="btn-spin" class="b c low" disabled>SPIN</button>
  <div id="say" role="status"></div>`);
document.body.insertAdjacentHTML('beforeend',`<button type="button" id="btn-show" class="c" aria-label="ボタンを表示する">${root.dataset.design==='original'?'表示':window.TVDesign.icon('eye')}</button><div id="air-note" role="status" hidden></div>`);
label($('back'),'back',OLD?'← HOME':'ホーム');label($('to-set'),'gear','設定');label($('btn-hide'),'eyeoff','非表示');
export const R3=G.flat?null:new T.WebGLRenderer({canvas:$('gl'),antialias:true,alpha:true});if(R3){R3.shadowMap.enabled=true;R3.shadowMap.type=T.PCFSoftShadowMap;} // 二次元版は、同じ canvas に自分で描く
export const say=s=>{$('say').textContent=s;};
/* 磁力反転などを知らせる帯。tone: ''・'win'（昇格）・'rob'（乗っ取り） */
export function telop(s,tone=''){const e=$('telop');e.hidden=!s;if(!s)return;e.textContent=s;e.className=tone;void e.offsetWidth;e.classList.add('pop');say(s);}
/* 札 {el,w,h} の、画面の中での場所（画面の幅と高さを1とした x,y,w,h） */
export function spot(cam,{el,w,h}){
  el.updateWorldMatrix(true,false);
  const q=[-1,1].flatMap(x=>[-1,1].map(y=>new T.Vector3(x*w/2,y*h/2,0).applyMatrix4(el.matrixWorld).project(cam))),X=q.map(v=>v.x/2+.5),Y=q.map(v=>.5-v.y/2),x=Math.min(...X),y=Math.min(...Y);
  return {x,y,w:Math.max(...X)-x,h:Math.max(...Y)-y};
}

/* 全体表示：決まったお題を、種別の色のカードで画面いっぱいに出す。色と形はデザインごとに、磁砲の全体表示と同じ（kit.css の #full）
   u=0 で札と同じ場所・大きさ（at: spot の値）、1 で全体 */
const LOOK=root.dataset.design,svg=(s,o='')=>`<svg viewBox="0 0 100 100" aria-hidden="true"${o}>${s}</svg>`,star=(n,r)=>`<polygon points="${Array.from({length:n*2},(_,i)=>{const a=i*Math.PI/n-Math.PI/2,q=i%2?r:50;return `${(50+Math.cos(a)*q).toFixed(1)},${(50+Math.sin(a)*q).toFixed(1)}`}).join(' ')}"/>`;
const icon=t=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">${ICON[t]}</svg>`,LIST='<path d="M32 38h36M32 50h36M32 62h24"/>',DISC='<circle cx="50" cy="50" r="50"/>';
/* カードの中の大きな図形と、見出しの印 */
const DECO={original:t=>svg({atari:star(8,39),futsuu:DISC,hazure:'<polygon points="50,0 100,50 50,100 0,50"/>'}[t]),hig:icon,m3:t=>TVDesign.shape({atari:'sunny',futsuu:'circle',hazure:'square'}[t]),steel:()=>''}[LOOK];
const HEAD={original:t=>svg((t==='atari'?star(12,38):DISC)+LIST),hig:()=>'',m3:t=>TVDesign.shape({atari:'burst',futsuu:'softburst',hazure:'circle'}[t])+svg(LIST),steel:()=>''}[LOOK];
export const CARD='left:var(--side);top:var(--top);width:calc(100cqw - 2*var(--side));height:calc(56.25cqw - var(--top) - var(--low))'; // カードの場所（全体になったとき）
let shown=null,drawn=0;
export function full(x,u,at){
  const f=$('full'),c=$('full-card');if(u<=0){if(shown){f.hidden=true;shown=null;}return;}
  if(shown!==x){
    shown=x;drawn=-1;f.hidden=false;f.dataset.t=x.type;
    $('full-head').innerHTML=`${HEAD(x.type)}<span>今回のお題</span>`;
    c.innerHTML=`<div class="deco">${DECO(x.type)}</div><div class="h">${icon(x.type)}<b>${NAME[x.type]}</b><span></span></div><div class="t"></div>`;
    c.querySelector('.h span').textContent=/^プレート\d+$/.test(x.genre)?'':x.genre;
    const k=1920/$('stage').clientWidth,q=getComputedStyle(c),px=n=>parseFloat(q[n]),w=(c.clientWidth-px('paddingLeft')-px('paddingRight'))*k-3,h=(c.clientHeight-px('paddingTop')-px('paddingBottom')-c.querySelector('.h').offsetHeight)*k-12,t=c.querySelector('.t'),fit=cut1=>wrap(document.createElement('canvas').getContext('2d'),x.text,w,h,560,cut1);
    let b=fit();if(b.s<140){const f=fit(true);if(f.s>b.s*1.2)b=f;} // 切れ目の無い長い言葉は、途中で改行する
    t.style.fontSize=b.s/19.2+'cqw';t.replaceChildren(...b.L.map(l=>{const d=document.createElement('div');d.textContent=l;return d;}));
    const r=t.scrollWidth*k/w;if(r>1)t.style.fontSize=b.s/r/19.2+'cqw'; // 記号などで、計算より幅が広くなったとき
  }
  if(drawn===(u=Math.min(1,u)))return;drawn=u;
  f.style.setProperty('--u',cl(u*3));
  if(u===1){c.style.transform='';return;}
  const e=out(u),W=$('stage').clientWidth,H=W*9/16,w=c.offsetWidth,h=c.offsetHeight;
  c.style.transform=`translate(${mix(at.x*W-c.offsetLeft,0,e)}px,${mix(at.y*H-c.offsetTop,0,e)}px) scale(${mix(at.w*W/w,1,e)},${mix(at.h*H/h,1,e)})`;
}

// ── 進行 ──
let fired=new Set(),now={t:0,clock:0,state:'idle'};
/* 時刻 at を過ぎたら1回だけ f を呼ぶ */
export const once=(k,at,f)=>{if(now.t>=at&&!fired.has(k)){fired.add(k);f()}};
/* ── 磁力反転（磁浮） ── v: 最後の1枚に決まってからの秒数。磁石が裏返って札を引き付け、もう一度裏返って、当たりになった札を打ち上げる
   k: 磁石に付いている度合い（0〜1）、roll: 磁石の回転、spin: 札の回転、up: もう当たりに変わったか、
   lift・near: 弾かれた勢いは上に逃がし、回る間は少し内側に寄せる（横に行き過ぎると、画面の端から出る） */
export const FLIP=3;
export function pull(v){
  const k=v<1.65?cl((v-.7)/.3)**2.2:1-back(cl((v-1.65)/.6))*cl((v-1.65)/.12);
  const spin=TAU*out(cl((v-1.65)/.8));
  return {k:v>=2.25?0:Math.max(0,k),lift:Math.max(0,-k)*1.2,near:1-(1-Math.cos(spin))*.04,roll:Math.PI*(io(cl((v-.3)/.4))+io(cl((v-1.5)/.35))),spin,up:v>1.76,shake:v>1&&v<1.65?Math.sin(v*70)*.05:0};
}
export function pullSound(end){
  once('m1',end+.3,()=>{telop('磁力反転');se('reveal',.8,.6);});once('m2',end+1,()=>se('snap',1,.7));once('m3',end+1.65,()=>{se('last',.9);se('sparks',.7);});once('m4',end+1.9,()=>telop('あたりに昇格','win'));
}
/* 「回転の長さ」で決めた秒数。0 なら標準 */
export const spinSec=()=>FX.spin;
/* g: {S,cam（二次元では無し。磁台は代わりに size(幅)）, lay()＝次のお題を決めて並べる, plan()＝SPIN。長さを g.T に入れる, step({t,clock,state,dt}), done()＝結果, hits()＝押せる札（box があれば、札のかわりにその場所）, names()＝人の名前, magnets()＝人ごとの磁石（磁台のバトルで押す所）, turns()＝何人分か, chars()＝使う文字, dress(名前)＝背景, opts＝「設定」に足す項目（look.js）} */
const sound=loop; // run の中の loop は、毎コマの処理
export async function run(g){
  const btn=$('btn-spin'),read=()=>{conf=load();(G.id==='stage'?readRows:readPool)();const r=conf.rehearsal;$('rehearsal').hidden=!(r?.enabled&&r.showBadge!==false);};
  const lock=on=>{if(G.id==='stage')$('count').inert=on;}; // 回している間は、条件の数を変えられない
  const sc=score({se,beep,say,calm,label,old:OLD,play:sound,tock:(i,u)=>g.tock?.(i,u)}),lk=look(g.dress,g.opts);
  /* バトルの進み方（battle.js）は、磁砲と同じ名前でここを見る */
  Object.defineProperties(window,{showingResult:{get:()=>now.state==='done'},timerActive:{get:sc.timing},busy:{get:()=>now.state==='run'}});window.TVRecord=sc.save;
  g.dial=sc.dial;let last=0; // 磁台：タイマーの間の、その人の磁石の回り方
  const idle=()=>{now.state='idle';now.t=0;fired=new Set();telop('');say('');g.lay();label(btn,'','SPIN');lk.lock(false);lock(false);sc.reset(g.names());};
  function press(){
    if(sc.locked())return;
    if(B?.on){B.check();if('over' in root.dataset)return;if(now.state==='done')sc.save();} // 決めた回数を終えた
    if(now.state==='done'){lk.next();read();idle();return;}
    if(now.state!=='idle')return;
    wake().then(()=>{if(now.t<.5)se('start',.7);});
    advance(g.turns()); // 「固定」は、SPIN したときに進める
    fired=new Set();now.t=0;now.state='run';g.plan();lock(true);lk.lock(true);sc.begin();
    if(calm.matches)now.t=g.T;
  }
  btn.onclick=press;
  g.redo=()=>{if(now.state==='idle')idle();}; // 回す前なら、並べ直す
  const step=d=>{if(sc.locked()||now.state==='run')return;const s=load();s.plateCount=Number($('cnt').textContent)+d;save(s);read();idle();};
  if(G.id==='stage'){$('btn-m').onclick=()=>step(-1);$('btn-p').onclick=()=>step(1);}
  function loop(ms){
    const dt=Math.min(.05,last?(ms-last)/1000:0);last=ms;if(!calm.matches)now.clock+=dt;if(now.state!=='idle')now.t+=dt;
    if(now.state==='run'&&now.t>=g.T){now.state='done';OLD?label(btn,'','SPIN'):label(btn,'spin','もう一度');lk.lock(false);lock(false);g.step({...now,dt});telop('');g.done();sc.done(g.hits(),g.names(),rows.length||1,g.magnets?.());}
    g.step({...now,dt});sc.frame(g.cam);if(g.S)R3.render(g.S,g.cam);requestAnimationFrame(loop);
  }
  const fit=()=>{const w=$('stage').clientWidth;if(!g.S){g.size?.(w);return;}R3.setPixelRatio(Math.min(2,devicePixelRatio));R3.setSize(w,w*9/16,false);};
  new ResizeObserver(fit).observe($('stage'));
  // ── 「非表示」とキー（スペース = SPIN・もう一度、H = 非表示） ──
  let hide=false,peek=0,byTab=false;
  /* onair: ボタンを全部消した / offair: マウスを動かした間だけ、下の段と隅の「表示」が戻る（ホーム・設定・非表示は隠したまま。磁砲の onair.js と同じ） */
  const air=()=>{const p=performance.now()<peek;root.classList.toggle('onair',hide&&!p);root.classList.toggle('offair',hide&&p);};
  const toggle=()=>{lk.close();hide=!hide;peek=0;air();};
  const note=$('air-note');let noteTimer=0;
  $('btn-hide').onclick=e=>{toggle();if(!e.isTrusted)return; // 押して隠したときだけ、戻し方とキーを知らせる
    note.innerHTML=`ボタンを隠しました。マウスを動かすか画面に触れると戻ります<br>スペース＝SPIN　T＝タイマー　Enter＝結果発表　${B?.on?'':'R＝ランキング　'}N＝${B?.group?'次の回戦':'次の人'}`;note.hidden=false;clearTimeout(noteTimer);noteTimer=setTimeout(()=>{note.hidden=true;},5000);};
  $('btn-show').onclick=toggle;
  const wakeUi=()=>{if(!hide)return;peek=performance.now()+2500;air();setTimeout(air,2520);};
  addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&(e.movementX||e.movementY))wakeUi();});
  addEventListener('pointerdown',e=>{byTab=false;if(!e.target.closest?.('#btn-hide'))note.hidden=true;if(e.pointerType==='touch'&&!e.target.closest?.('#hits button'))wakeUi();},true);
  addEventListener('keydown',e=>{
    if(e.key==='Tab'){byTab=true;return;}
    if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('select'))return;
    if(e.key==='Escape'&&lk.close(true)||lk.inside(e))return; // 設定パネルを使っているとき
    if(e.key===' '){if(byTab&&e.target.closest?.('a,button'))return;e.preventDefault();if(!e.repeat)press();}
    else if(e.key.toLowerCase()==='h'&&!e.repeat)toggle();
    else if(!e.repeat&&!(e.key==='Enter'&&byTab&&e.target.closest?.('a,button'))&&sc.key(e.key.length>1?e.key:e.key.toLowerCase()))e.preventDefault();
  });
  addEventListener('keyup',e=>{if(e.key===' '&&!byTab)e.preventDefault();}); // 前に押したボタンが、もう一度押されないようにする
  addEventListener('storage',e=>{if((e.key===KEY||e.key===window.TVShow.KEY)&&now.state==='idle'){window.TVShow.refresh();read();idle();}}); // 別のタブで設定を変えたとき
  addEventListener('pageshow',e=>{if(e.persisted)location.reload();}); // 設定から「戻る」で来たとき
  read();
  await Promise.race([document.fonts.load(`900 100px 'Noto Sans JP'`,g.chars()+'NSあたり普通外れ・'),new Promise(r=>setTimeout(r,2500))]).catch(()=>{});
  idle();requestAnimationFrame(loop);
  window.TVKit={g,now,draw,pick1,pool:()=>pool,rows:()=>rows,seek:x=>{now.t=x;}}; // 確認用
  dispatchEvent(new Event('kitready'));
}
