/* 親の画面と参加者の画面で共通の部品：通信・カード・音 */
export const $=id=>document.getElementById(id);
export const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
export const code=(/^\d{5}$/.exec(new URLSearchParams(location.search).get('r')??'')||[''])[0];
export const store={
  get(k){try{return JSON.parse(localStorage.getItem('hyakufuda-'+k));}catch{return null;}},
  set(k,v){try{localStorage.setItem('hyakufuda-'+k,JSON.stringify(v));}catch{}}
};
/* 画面ごとの要素を作る。文字はいつも textContent で入れる */
export function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}

const SUIT=[
  '<path d="M12 1.5c1.6 4 9.5 7 9.500 12.300a4.700 4.700 0 0 1-8.300 3c.2 2.500 1.200 4.300 2.800 5.700H8c1.600-1.400 2.600-3.200 2.800-5.700a4.700 4.700 0 0 1-8.300-3C2.500 8.500 10.400 5.500 12 1.500z"/>',
  '<path d="M12 22C10.200 17.800 1.800 13.700 1.800 7.700A5.200 5.200 0 0 1 12 5.900a5.200 5.200 0 0 1 10.200 1.800C22.200 13.700 13.800 17.800 12 22z"/>',
  '<path d="M12 1.500c2.200 4 4.700 7.300 8 10.500-3.300 3.200-5.800 6.500-8 10.500-2.200-4-4.700-7.300-8-10.500 3.300-3.200 5.800-6.500 8-10.500z"/>',
  '<path d="M12 1.800a4.700 4.700 0 0 1 4.100 7 4.700 4.700 0 1 1-2.900 7.900c.2 2.400 1.200 4.300 2.800 5.800H8c1.600-1.500 2.600-3.400 2.800-5.800a4.700 4.700 0 1 1-2.900-7.900 4.700 4.700 0 0 1 4.100-7z"/>'
];
export const suit=n=>`<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${SUIT[n%4]}</svg>`;

/* カードを1枚作る。face(n) で数字の面、write(text,name) で答えと名前を書く。マークは飾りで、意味はない */
export function makeCard(){
  const c=el('div','card'),box=el('div','in'),back=el('div','face back'),front=el('div','face front');
  c.append(box);box.append(back,front);
  let text='',name='',num=null;
  const say=()=>{const s=el('div','say'),f=el('div','fit',text);s.append(f);return s;};
  const draw=()=>{
    back.replaceChildren();front.replaceChildren();
    if(text)back.append(say());else{const m=el('div','mark');m.innerHTML=suit(0);back.append(m);}
    if(name)back.append(el('div','who',name));
    if(num!=null){
      c.classList.toggle('red',num%4===1||num%4===2);
      for(const k of ['ix','ix r']){const i=el('div',k+' latin'+(num>99?' wide':''),num);i.insertAdjacentHTML('beforeend',suit(num));front.append(i);}
      front.append(el('div','num latin'+(num>99?' wide':''),num));
      if(text)front.append(say());if(name)front.append(el('div','who',name));
    }
    c.classList.toggle('plain',!text);
    c.setAttribute('aria-label',[name,text,c.classList.contains('up')?num:null].filter(x=>x!=null&&x!=='').join('、'));
  };
  c.write=(t,n)=>{if(t===text&&n===name)return false;text=t;name=n;draw();return true;};
  c.face=n=>{if(n===num)return false;num=n;draw();return true;};
  c.turn=up=>{c.classList.toggle('up',up);c.setAttribute('aria-label',[name,text,up?num:null].filter(x=>x!=null&&x!=='').join('、'));};
  c.fit=()=>{for(const f of c.querySelectorAll('.fit'))fit(f);for(const w of c.querySelectorAll('.who'))shrink(w);};
  draw();return c;
}
/* 枠に入るいちばん大きい文字にする（単位はカードの幅の%） */
function fit(f){
  const box=f.parentElement,q=getComputedStyle(box),h=box.clientHeight-parseFloat(q.paddingTop)-parseFloat(q.paddingBottom);if(h<=0)return;
  for(const [wrap,min] of [['normal',9],['anywhere',4]]){ // まず文節で折り、入らないときだけ言葉の途中で折る
    f.style.overflowWrap=wrap;
    for(let s=17;s>=min;s-=.5){f.style.fontSize=s+'cqw';if(f.scrollHeight<=h+1&&f.scrollWidth<=f.clientWidth+1)return;}
  }
}
function shrink(w){w.style.fontSize='';const base=w.closest('.front')?8:9;for(let s=base;s>=4&&w.scrollWidth>w.clientWidth;s-=.5)w.style.fontSize=s+'cqw';}

/* お題のものさし */
export function scale(e,t){
  const side=(n,s)=>{const x=el('span');x.append(el('b','latin',n));if(s)x.append(el('span','',s));return x;};
  e.replaceChildren(side(1,t.lo),el('i'),side(100,t.hi));
}

/* 部屋につなぐ。変わるまで返事を待つ通信をくり返す。切れたら自動でつなぎ直す
   send は順番に1つずつ送る。返すのは、通ったかどうか（Promise） */
export function connect(who,{state,error,gone}){
  const note=$('net');
  let v=0,over=false,tries=0,line=Promise.resolve(),poll=null,wake=null;
  const post=async(body,ctl,limit)=>{
    const t=setTimeout(()=>ctl.abort(),limit);
    try{return await(await fetch('api/rooms/'+code,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...who(),...body}),signal:ctl.signal})).json();}
    finally{clearTimeout(t);}
  };
  const take=d=>{
    if(over)return;
    if(d.gone){over=true;poll?.abort();gone(d.gone);}
    else if(d.state&&d.v>v){v=d.v;state(d.state);}
  };
  const again=()=>{wake?.();poll?.abort();};
  const rest=ms=>new Promise(r=>{const t=setTimeout(r,ms);wake=()=>{clearTimeout(t);r();};});
  const lost=()=>{if(tries++){note.textContent='つなぎ直しています…';note.hidden=false;}return rest(Math.min(8000,400*2**Math.min(tries,5)));};
  async function listen(){
    while(!over){
      if(document.hidden){await rest(6e5);continue;} // 見ていない間は通信しない
      const me=poll=new AbortController();
      try{const d=await post({v},me,40000);if(d.error)throw new Error(d.error);tries=0;note.hidden=true;take(d);}
      catch{if(!over&&!me.fresh)await lost();}
    }
  }
  /* スマホで画面を消して戻ったとき、すぐにつなぎ直す */
  addEventListener('visibilitychange',()=>{if(!document.hidden&&!over){if(poll)poll.fresh=true;again();}});
  const send=m=>line=line.then(async()=>{
    if(over)return false;
    try{
      const d=await post({m},new AbortController(),15000);
      if(!d.error){take(d);return !over;}
      if(d.join)over=true;
      error({text:d.error,join:d.join});
    }catch{error({text:'送れませんでした。もう一度お試しください'});}
    if(!over){v=0;if(poll)poll.fresh=true;again();} // 手元の画面を、いまの部屋に合わせ直す
    return false;
  });
  send.idle=()=>line;
  (async()=>{
    const {role,name}=who();
    while(role==='player'&&!over&&!v){ // 名前を届けてから待ち受ける
      try{const d=await post({m:{t:'hello',name}},new AbortController(),15000);
        if(d.error){if(!d.join)throw new Error(d.error);over=true;error({text:d.error,join:true});return;}
        tries=0;note.hidden=true;take(d);}
      catch{await lost();}
    }
    listen();
  })();
  return {send};
}

const sounds={};
export function se(name,vol=.7){
  const a=sounds[name]??=Object.assign(new Audio(`se/${name}.mp3`),{preload:'auto'});
  const b=a.cloneNode();b.volume=vol;b.play().catch(()=>{}); // 一度も画面を押していないと鳴らせない
}
