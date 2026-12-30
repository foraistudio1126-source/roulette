/* 磁浮の5つの決まり方のうち、三次元（original.js）と二次元（flat.js）で同じもの：名前と「設定」の項目、時刻表、磁力反転。
   進み方は one＝一つだけくっつく / rest＝一つだけ残る / fall＝落ちる の3通り */
import {TAU,any,cl,mix,out,io,se,once,telop,FLIP,spinSec} from '../kit/kit.js';
/* 名前と、設定に出す印 */
const NAMES={tower:['塔','<rect x="4.500" y="3" width="15" height="7.500" rx="1.500"/><path d="M8 13.500h8V21H8zM8 17.200h8"/>'],arc:['放電','<path d="M13.500 2.500L5.500 13.500H11L10 21.500l8.500-11.500H13z"/>'],
  ring:['輪','<circle cx="12" cy="12" r="8.300" stroke-width="3.400" stroke-dasharray="5.900 2.790" stroke-linecap="butt"/>'],chain:['鎖','<path d="M4 3.500h16M12 3.500V7M12 12.500V15"/><rect x="6" y="7" width="12" height="5.500" rx="1.200"/><rect x="6" y="15" width="12" height="5.500" rx="1.200"/>'],
  drop:['落ちる','<rect x="4.500" y="3" width="15" height="7.500" rx="1.500"/><path d="M12 13.500V21M8.500 17.500L12 21l3.500-3.500"/>']};
const KEYS=Object.keys(NAMES),SAVE=window.TVGame.key('tvmagnet-way');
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

/* 「設定」の「決まり方」。redo: 回す前に選び直したときに並べ直す（回したあとに選んだときは、次の「もう一度」から変わる） */
export function picker(redo){
  const ask=new URLSearchParams(location.search).get('way');let v='';try{v=localStorage.getItem(SAVE)}catch{} // ?way=ring のように、URL でも選べる
  v=[ask,v].find(k=>KEYS.includes(k))??'any';
  return{next:now=>v==='any'?any(KEYS.filter(k=>k!==now)):v, // おまかせは、同じ決まり方が続かない
    opt:{title:'決まり方',name:'way',get:()=>v,set(k){v=k;try{localStorage.setItem(SAVE,k)}catch{}redo()},
      items:[['any','おまかせ','<path d="M4 7h3l9 10h4M4 17h3l3-3.4M13 10.400L16 7h4M17.500 4.500L20 7l-2.500 2.500M17.500 14.500L20 17l-2.500 2.500"/>'],...KEYS.map(k=>[k,...NAMES[k]])],
      note:'塔と放電は一つだけくっつき、輪・鎖・落ちるは一つだけ残ります。「おまかせ」は毎回変わります。'}};
}
