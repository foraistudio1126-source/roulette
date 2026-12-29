/* 「？」の解説（help.js）に使う画像を、実際の画面から撮り直して help/ に保存する。
   使い方: node tools/help-shots.js [名前...]（名前を省くと全部。例: node tools/help-shots.js links fx-fly）
   playwright と、webp に変換するための python3 + Pillow が必要 */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),{execFileSync}=require('child_process');
const ROOT=path.join(__dirname,'..'),OUT=path.join(ROOT,'help'),TMP=fs.mkdtempSync(path.join(os.tmpdir(),'help-')),only=process.argv.slice(2);
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.mp3':'audio/mpeg'};
const srv=http.createServer((q,r)=>fs.readFile(path.join(ROOT,decodeURIComponent(q.url.split('?')[0])),(e,d)=>{r.writeHead(e?404:200,{'content-type':MIME[path.extname(q.url.split('?')[0])]||''});r.end(d);}));

// ── 見本の設定 ──
const P=(genre,genreType,atari,futsuu,hazure,more)=>({genre,genreType,atari,futsuu,hazure,...more});
const BASE={version:2,plateCount:4,plates:[
  P('声のトーン','limit',['ひそひそ声で','アニメ声で'],['ニュース風に','早口で'],['棒読みで']),
  P('話のネタ','clear',['人生最大の失敗','初恋の思い出'],['休日の過ごし方','好きな食べ物'],['今朝のごはん']),
  P('しばり','limit',['カタカナ禁止','一文字も「い」禁止'],['敬語で話す','語尾に「ですぞ」'],['笑顔で話す']),
  P('しめの一言','clear',['一発ギャグ','決めゼリフ'],['ダジャレで締める','投げキッス'],['手を振る']),
  P('プレート5',undefined,[],[],[]),P('プレート6',undefined,[],[],[])],
  probability:{atari:{pct:30,priority:'strong'},futsuu:{pct:40,priority:'mid'},hazure:{pct:30,priority:'weak'}},
  rehearsal:{enabled:false,sequence:Array(10).fill(null),index:0,showBadge:true},
  conflicts:[['早口で','今朝のごはん'],['ひそひそ声で','一発ギャグ']],relations:[['ひそひそ声で','初恋の思い出']]};
const TIME={genre:'制限時間',timerMode:true,timerEntries:[{seconds:30,milestone:10,type:'atari'},{seconds:60,milestone:20,type:'futsuu'}],atari:[],futsuu:[],hazure:[]};
const mk=f=>{const s=JSON.parse(JSON.stringify(BASE));f&&f(s);return s;};
const fx=(repel,flip,drop,by)=>({view:'full',count:5,spin:3,clear:{mode:'goal',by:'count',need:2},repel:{on:repel,pct:100},flip:{on:flip,pct:100,max:1},drop:{on:drop,pct:100,max:1},by:by||{solo:true,chain:true}});
const RANK={users:['あおい','れん','ひなた','そら'].map((name,i)=>({id:'u'+i,name,show:true})),now:'u0',by:'ok',log:[0,0,0,1,1,2].map((u,i)=>({id:i+1,u:'u'+u,pts:5,ok:true,at:i}))};

(async()=>{
  fs.mkdirSync(OUT,{recursive:true});await new Promise(r=>srv.listen(0,r));
  const URL='http://localhost:'+srv.address().port+'/',browser=await chromium.launch(),done=[];
  /* jobs: [撮る画像の名前, 中身] */
  const jobs=[];const job=(names,f)=>jobs.push({names,f});
  async function page(ls,scale=1.5){
    const c=await browser.newContext({reducedMotion:'no-preference',viewport:{width:1920,height:1080},deviceScaleFactor:scale}),p=await c.newPage();p.setDefaultTimeout(12000);
    await p.addInitScript(ls=>{if(sessionStorage.shot)return;sessionStorage.shot=1;for(const k in ls)localStorage.setItem(k,typeof ls[k]==='string'?ls[k]:JSON.stringify(ls[k]));},{'tvmagnet-design':'hig',tvmagnet:mk(),'tvmagnet-show':fx(false,false,false),'tvmagnet-ranking':RANK,...ls});
    return p;
  }
  const save=async(p,name,clip,width=1280)=>{if(only.length&&!only.includes(name))return;const f=path.join(TMP,name+'.png');await p.screenshot({path:f,...(clip?{clip}:{})});done.push([name,width]);};
  /* 要素のまわりを切り取る範囲。複数渡すと、全部が入る大きさ */
  async function area(p,sel,pad=20,top=pad){
    const b=(await Promise.all(sel.map(s=>p.locator(s).first().boundingBox()))),x0=Math.min(...b.map(r=>r.x))-pad,y0=Math.min(...b.map(r=>r.y))-top;
    const x=Math.max(0,x0),y=Math.max(0,y0);return {x,y,width:Math.min(1920,Math.max(...b.map(r=>r.x+r.width))+pad)-x,height:Math.min(1080,Math.max(...b.map(r=>r.y+r.height))+pad)-y};
  }
  /* 番号の印を付ける。[要素, 番号, 横の位置0〜1, 縦の位置0〜1, 横にずらす量] */
  const mark=(p,l)=>p.evaluate(l=>{
    document.querySelectorAll('.shot-mark').forEach(e=>e.remove());
    const host=document.querySelector('dialog[open]')||document.documentElement;
    l.forEach(([s,n,x=0,y=0,dx=0])=>{const r=document.querySelector(s).getBoundingClientRect(),m=document.createElement('div');m.className='shot-mark';m.textContent=n;
      m.style.cssText=`position:fixed;z-index:9999;left:${r.left+r.width*x-21+dx}px;top:${r.top+r.height*y-21}px;width:42px;height:42px;border-radius:50%;background:#e5202b;color:#fff;font:700 26px/42px Arial,sans-serif;text-align:center;box-shadow:0 0 0 3px #fff,0 4px 12px rgba(0,0,0,.5)`;host.append(m);});
  },l);
  const home=async(ls,nav)=>{const p=await page(ls);await p.goto(URL+'home.html#settings');await p.waitForTimeout(300);if(nav)await p.click(`.nav-item:has-text("${nav}")`);return p;};
  const roulette=async(ls,q='')=>{const p=await page(ls,1);await p.goto(URL+'roulette-design.html?design=hig'+q);await p.waitForTimeout(400);return p;};
  const telop=(p,t)=>p.waitForFunction(t=>{const e=document.querySelector('#fx-telop');return e.classList.contains('on')&&e.textContent.includes(t);},t,{polling:20,timeout:15000});
  const result=p=>p.waitForFunction(()=>['result','done'].includes(document.documentElement.dataset.state)&&!busy,null,{timeout:20000}).then(()=>p.waitForTimeout(900));

  // ── 設定 ──
  job(['plates','share','items','genre-play'],async()=>{
    const p=await home({tvmagnet:mk(s=>{s.plates[2]={...s.plates[2],genre:'もう1つの話のネタ',shareWith:1};})});
    await mark(p,[['.plate-pill:nth-child(2)',1],['#hist-undo',2],['.plate-reset-btn',3]]);await save(p,'plates',await area(p,['.section-title-row','#plate-indicators'],30));
    await mark(p,[]);await p.click('.plate-pill:nth-child(3)');await save(p,'share',await area(p,['#plate-indicators','.gtype-row'],30));
    await p.click('.plate-pill:nth-child(1)');await mark(p,[['#cards-atari .tvc-card',1,1,.5,-34],['.b-atari .tvc-edit',2,1,.5,-34]]);await p.locator('#import-area').scrollIntoViewIfNeeded();
    await mark(p,[['#cards-atari .tvc-card',1,1,.5,-34],['.b-atari .tvc-edit',2,1,.5,-34]]);await save(p,'items',await area(p,['#import-area'],24,8));
  });
  job(['timer'],async()=>{const p=await home({tvmagnet:mk(s=>{s.plates[0]=TIME;})});await mark(p,[['.timer-input',1],['.timer-input[onchange*=milestone]',2],['.timer-type-select',3]]);await save(p,'timer',await area(p,['.gtype-row','#timer-area'],24));});
  job(['links'],async()=>{const p=await home();await p.click('#cards-atari .tvc-card');await p.waitForTimeout(200);await mark(p,[['.tvc-seg button',1,0,.5],['.tvc-chip',2,0,0],['#tvc-pick .tvc-opt',3,0,0]]);await save(p,'links',await area(p,['#tvc-dialog'],10),1100);});
  job(['prob'],async()=>{const p=await home({},'確率');await mark(p,[['#pct-atari',1],['#pri-atari-weak',2],['.prob-total',3,0,.5,-34]]);await save(p,'prob',await area(p,['.prob-table','.prob-total'],64,20));});
  job(['rehearsal'],async()=>{const p=await home({tvmagnet:mk(s=>{Object.assign(s.rehearsal,{enabled:true,sequence:['hazure','futsuu','atari',null,'atari',null,null,null,null,null]});})},'固定');await mark(p,[['#rehearsal-toggle',1],['#rehearsal-badge-cb',2],['.rehearsal-slot',3,1,0]]);await save(p,'rehearsal',await area(p,['.rehearsal-toggle-row','#rehearsal-grid'],30));});
  job(['flow'],async()=>{const s=fx(false,false,false);s.clear={mode:'goal',by:'pt',flow:true,per:{}};const p=await home({'tvmagnet-show':s},'演出');await p.locator('.tvs-per tr').last().scrollIntoViewIfNeeded();await save(p,'flow',await area(p,['.tvs-per'],16),1000);});
  job(['import','key-in'],async()=>{
    const p=await home({},'インポート');await mark(p,[['.key-modes label',1],['#key-with',2,0,.5,-24],['#key-copy-prompt',3,1,0]]);await save(p,'import',await area(p,['#key-prompt'],20));
    const k=await p.evaluate(()=>TVKey.write(S));await mark(p,[]);await p.click('#key-tab-input');await p.fill('#key-text',k);await p.waitForTimeout(100);
    await mark(p,[['#key-text',1],['.key-box',2]]);await p.evaluate(()=>document.querySelector('#key-apply').scrollIntoView({block:'end'}));await mark(p,[['#key-text',1],['.key-box',2],['#key-apply',3]]);await save(p,'key-in',await area(p,['#key-input'],10));
  });
  // ── ルーレットの画面 ──
  /* 弾かれるプレートは、動きが見やすい右の1枚（1番）にそろえる */
  const spin=async(ls,f)=>{const p=await roulette(ls);await p.evaluate(()=>{const make=TVPlan.make;TVPlan.make=o=>{let r;for(let k=0;k<200;k++){r=make(o);if(!r.snaps.length||r.snaps[0].i===1)break;}return r;};});await p.click('#btn-spin');await f(p);};
  const box=(p,sel,r)=>p.evaluate(([sel,r])=>{document.querySelectorAll(sel).forEach(e=>{const b=e.getBoundingClientRect(),m=document.createElement('div');m.className='shot-mark';m.style.cssText=`position:fixed;z-index:9999;left:${b.left-r}px;top:${b.top-r}px;width:${b.width+r*2}px;height:${b.height+r*2}px;border:5px solid #e5202b;border-radius:14px`;document.documentElement.append(m);});},[sel,r]);
  job(['genre-play'],async()=>{const p=await roulette({});await box(p,'.p-genre',6);await save(p,'genre-play');});
  job(['view-full','gtype','mark','final','ranking'],async()=>{
    const one=mk(s=>{s.plates.slice(0,4).forEach((x,i)=>{const t=['ひそひそ声で','初恋の思い出','カタカナ禁止','決めゼリフ'][i];Object.assign(x,{atari:[t],futsuu:[],hazure:[]});});s.conflicts=[];});
    await spin({tvmagnet:one},async p=>{
      await result(p);await save(p,'view-full');
      const j=await p.evaluate(()=>[...document.querySelectorAll('#result-area .jd')].map((e,i)=>{e.dataset.shot=i;return e._pd.cfg.genreType;}));
      const c=j.indexOf('clear'),l=j.indexOf('limit');
      await p.click(`[data-shot="${c}"]`);await p.waitForTimeout(500);await save(p,'mark');
      await p.click(`[data-shot="${l}"]`);await p.waitForTimeout(500);
      const o=j.map((k,i)=>i).filter(i=>i!==c&&i!==l);await mark(p,[...o.map(i=>[`[data-shot="${i}"]`,1]),[`[data-shot="${c}"]`,2],[`[data-shot="${l}"]`,2]]);await save(p,'gtype');
      await mark(p,[]);await p.click(`[data-shot="${l}"]`);await p.click('#sc-act');await p.waitForTimeout(4500);await save(p,'final');
      await p.click('#sc-board .sc-close');await p.waitForTimeout(400);await p.click('#btn-spin');await p.waitForTimeout(700);await p.keyboard.press('r');await p.waitForTimeout(4500);await save(p,'ranking');
    });
  });
  job(['view-part'],async()=>{const s=fx(false,false,false);s.view='part';await spin({'tvmagnet-show':s},async p=>{await result(p);await save(p,'view-part');});});
  job(['noun'],async()=>{const s=fx(false,false,false);s.spin=6;await spin({'tvmagnet-show':s,tvmagnet:mk(s=>{s.plates[1].nounMode=true;})},async p=>{await p.waitForFunction(()=>plateData.filter(x=>x.state==='revealed').length===3,null,{polling:20});await p.waitForTimeout(250);await save(p,'noun');});});
  job(['timer-run'],async()=>{await spin({tvmagnet:mk(s=>{s.plates[0]=TIME;})},async p=>{await result(p);await p.click('#btn-timer');await p.waitForTimeout(3500);await save(p,'timer-run');});});
  job(['rehearsal-play'],async()=>{const p=await roulette({tvmagnet:mk(s=>{s.rehearsal.enabled=true;})});await save(p,'rehearsal-play');});
  job(['repel1','repel2'],async()=>{await spin({'tvmagnet-show':fx(true,false,false)},async p=>{await telop(p,'反発');await p.waitForTimeout(1200);await save(p,'repel1');await telop(p,'別のお題');await p.waitForTimeout(500);await save(p,'repel2');});});
  job(['fx-fly','fx-up','fx-snap'],async()=>{await spin({'tvmagnet-show':fx(false,true,false)},async p=>{await telop(p,'昇格する');await p.waitForTimeout(330);await save(p,'fx-fly');await telop(p,'に昇格');await p.waitForTimeout(350);await save(p,'fx-up');await p.waitForFunction(()=>!document.querySelector('#fx-telop').classList.contains('on'),null,{polling:20});await save(p,'fx-snap');});});
  job(['fx-drop'],async()=>{await spin({'tvmagnet-show':fx(false,false,true)},async p=>{await telop(p,'離脱');await save(p,'fx-drop');});});
  job(['fx-drop2'],async()=>{await spin({'tvmagnet-show':fx(false,true,true,{solo:false,chain:true})},async p=>{await telop(p,'離脱');await save(p,'fx-drop2');});});
  // ── バトル・デザイン ──
  const run={turn:'wheel',rounds:1,by:'person',intro:'design',rank:'each',run:{ids:['u0','u1','u2','u3'],at:1,designs:['hig:aurora','hig:aurora'],n:{}}};
  job(['order'],async()=>{const p=await page({},1);await p.goto(URL+'battle-order.html');await p.waitForTimeout(9000);await save(p,'order');});
  job(['card','battle-play','standings'],async()=>{
    const p=await page({'tvmagnet-battle':run},1);await p.goto(URL+'roulette-design.html?design=hig&battle=1');await p.waitForTimeout(4500);await save(p,'card');
    await p.keyboard.press('Enter');await p.waitForTimeout(900);await save(p,'battle-play');
    await p.keyboard.press('n');await p.waitForTimeout(3500);await save(p,'standings');
  });
  for(const [d,u] of [['original','roulette.html'],['hig','roulette-design.html?design=hig'],['m3','roulette-design.html?design=m3'],['steel','roulette-steel.html']])
    job(['d-'+d],async()=>{const p=await page({'tvmagnet-design':d},1);await p.goto(URL+u);await p.waitForTimeout(1800);await save(p,'d-'+d,null,900);});

  const todo=jobs.filter(j=>!only.length||j.names.some(n=>only.includes(n))),fail=[];
  await Promise.all(Array.from({length:6},async()=>{for(let j;(j=todo.shift());)try{await j.f();}catch(e){fail.push(j.names+': '+e.message.split('\n')[0]);}}));
  await browser.close();srv.close();
  if(done.length)execFileSync('python3',['-c',`import sys,json
from PIL import Image
for n,w in json.loads(sys.argv[3]):
    im=Image.open(f'{sys.argv[1]}/{n}.png').convert('RGB')
    if im.width>w: im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
    im.save(f'{sys.argv[2]}/{n}.webp',quality=82,method=6)`,TMP,OUT,JSON.stringify(done)]);
  fs.rmSync(TMP,{recursive:true});
  console.log(done.length+'枚');if(fail.length){console.error('撮れなかったもの\n'+fail.join('\n'));process.exit(1);}
})();
