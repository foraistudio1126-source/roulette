/* 磁浮レガシーの5つの決まり方のうち、三次元（original.js）と二次元（flat.js）で同じもの：名前と選ぶ欄、時刻表、磁力反転。
   進み方は one＝一つだけくっつく / rest＝一つだけ残る / fall＝落ちる の3通り */
import {TAU,$,any,cl,mix,out,io,se,once,telop,FLIP,spinSec} from '../kit/kit.js';
const NAMES=[['一つだけくっつく',{tower:'塔',arc:'放電'}],['一つだけ残る',{ring:'輪',chain:'鎖',drop:'落ちる'}]],KEYS=NAMES.flatMap(g=>Object.keys(g[1])),SAVE=window.TVGame.key('tvmagnet-way');
export const hash=x=>{const s=Math.sin(x*127.1+11.7)*43758.5453;return s-Math.floor(s)}; // 同じ x には、いつも同じ 0〜1 の値

/* 時刻表：SPIN のときに、いつ・どれが・どう動くかを全部決める。win は決まる札、start は SPIN したときの時計 */
export function table({mode,hop,n,win,start},{order,falls,end,up}){
  const m=n-1,sec=spinSec(),p={order,falls,end,up,ev:[]},ev=(t,f,v,r,len)=>p.ev.push([t,f,v,r,len]); // sec: 設定「回転の長さ」。0 なら標準
  if(mode==='one'){
    p.hops=[];p.tease=[];
    if(!m)p.end=sec||1.6;
    else if(hop){ // 電気が札から札へ飛び移り、だんだん遅くなって止まる。長く回すときは、飛び移る回数を増やす
      let t=.9;const L=sec?Math.max(6,Math.round((sec-1.15)/.263)):Math.max(11,n*2+1);for(let j=0;j<L;j++){p.hops.push({i:((win-(L-1-j))%n+n)%n,t});t+=.1+.62*(j/(L-1))**2.8}
      const f=sec?sec/(t+.25):1;p.end=(t+.25)*f;p.hops.forEach((h,j)=>{h.t*=f;ev(h.t,'reveal',.35,1.5-.5*j/L)})}
    else{ // 何回か（標準は4回）、くっつきそうになって離れる
      p.end=sec||6.1;const N=Math.max(1,Math.round((p.end-3.25)/.95)+1),from=N>1?1.1:p.end-2.15,gap=N>1?(p.end-3.25)/(N-1):0;
      for(let j=0;j<N;j++){const last=j===N-1,h={i:order[j%m],t:from+gap*j,d:last?1.35:1,k:N>1?mix(.55,.9,j/(N-1)):.9};p.tease.push(h);ev(h.t+h.d*.3,'sparks',.35,1,.7);ev(h.t+h.d*.62,last?'last':'reveal',.6)}}
    ev(p.end-.5,'sparks',.5,1,.7);ev(p.end,'snap',1,.8);p.wait=1.35;
  }else if(mode==='rest'){ // 1枚ずつつながる。最初は速く、最後の1枚はたっぷり待たせる
    let t=0;p.J=(m<2?[3.6].slice(1-m):[...[1.7,.72,.66,.6,.62,.72].slice(0,m-1),2.35]).map(x=>t+=x);const f=sec&&m?sec/t:1;p.J=p.J.map(x=>x*f);p.end=m?t*f:sec||1.2;p.wait=1.5;
    p.duel=m>1?p.J[m-2]+.05:m?p.end/3:1e9;p.J.forEach((x,k)=>{ev(x-.5,'sparks',.35,1,.7);ev(x,'snap',k===m-1?1:.7,.9+k*.03)});if(m)ev(p.duel+.45,'last',.6);
  }else{p.wait=1.6;order.forEach((i,k)=>ev(falls[i]-.02,k===m-1?'last':'reveal',.6))}
  /* fin: 前に出し始める時刻（磁力反転があると、その分あと）  show: 全体表示を広げ始める時刻 */
  p.fin=p.end+(up?FLIP:0);p.show=p.fin+p.wait;
  /* 決まる瞬間に、いちばん手前が札と札のすき間になるように、回す量を合わせる（どれが決まるかとは無関係） */
  const rev=Math.max(1,p.end/6.5),g=TAU/n,z=(hop?.6:2.3)*rev,want=Math.PI/2+g/2-(start+p.end)*.12;p.spin=mode==='fall'?9.7*rev:z+(((want-z)%g)+g)%g;
  return p;
}
/* 「一つだけくっつく」の磁力反転。v: くっついてからの秒数。磁石が裏返って札を弾き、札が回りながら当たりに変わり、もう一度くっつく
   （「一つだけ残る」は、ほかのデザインと同じ kit の pull。残った札が一度引き寄せられ、当たりになって弾かれる） */
export const toss=v=>({k:v<.45?0:v<.95?out((v-.45)/.5):v<1.95?1:1-cl((v-1.95)/.27)**2.4,roll:Math.PI*(io(cl((v-.5)/.4))+io(cl((v-1.4)/.4))),spin:TAU*out(cl((v-.95)/.9)),up:v>1.28});
export function tossSound(end){once('m1',end+.3,()=>{telop('磁力反転');se('reveal',.8,.6)});once('m2',end+.45,()=>{se('last',.9);se('sparks',.7,1,.7)});once('m3',end+1.35,()=>telop('あたりに昇格','win'));once('m4',end+2.22,()=>se('snap',1,.8))}

/* 「決まり方」を選ぶ欄。redo: 回す前に選び直したときに並べ直す（回したあとに選んだときは、次の「もう一度」から変わる） */
export function picker(redo){
  $('stage').classList.add('ways');
  $('pick').insertAdjacentHTML('afterend',`<label id="pick-way" class="b c low pick"><span>決まり方</span><select id="way" aria-label="決まり方"><option value="any">おまかせ</option>${NAMES.map(([l,o])=>`<optgroup label="${l}">${Object.entries(o).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</optgroup>`).join('')}</select></label>`);
  const sel=$('way'),ask=new URLSearchParams(location.search).get('way');let saved='';try{saved=localStorage.getItem(SAVE)}catch{} // ?way=ring のように、URL でも選べる
  sel.value=[ask,saved].find(v=>KEYS.includes(v))??'any';
  sel.onchange=()=>{try{localStorage.setItem(SAVE,sel.value)}catch{}redo()};
  return{next:now=>sel.value==='any'?any(KEYS.filter(k=>k!==now)):sel.value,lock:v=>{sel.disabled=v}}; // おまかせは、同じ決まり方が続かない
}
