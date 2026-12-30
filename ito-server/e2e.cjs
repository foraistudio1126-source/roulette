/* パソコンの親（自分の画面＋みんなの画面）と、スマホ3台で、1回分を通して遊ぶ。先に npx wrangler dev を動かしておく
   BASE（初めは http://localhost:8787/ito/）、SHOTS（画面を保存するフォルダ。無ければ保存しない） */
const assert=require('node:assert/strict'),{chromium,devices}=require('playwright');
const BASE=process.env.BASE||'http://localhost:8787/ito/',SHOTS=process.env.SHOTS;
(async()=>{
  const b=await chromium.launch(process.env.HTTPS_PROXY&&BASE.startsWith('https')?{proxy:{server:process.env.HTTPS_PROXY}}:{}),errors=[];
  const watch=(p,n)=>{p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(n+': '+e.message));p.on('console',m=>m.type()==='error'&&errors.push(n+': '+m.text()));return p;};
  const shot=async(p,n)=>{if(SHOTS)await p.screenshot({path:`${SHOTS}/${n}.png`});};
  const enter=async(p,n)=>{await p.fill('#name',n);await p.click('#join button');await p.waitForSelector('#theme:not([hidden])');};
  // 親も名前を入れて参加する。みんなの画面は別のタブで開く
  const pc=await b.newContext({viewport:{width:1280,height:720}}),me=watch(await pc.newPage(),'親');
  await me.goto(BASE);await shot(me,'0-top');await me.click('#make');await enter(me,'親');
  const code=new URL(me.url()).searchParams.get('r');assert.match(code,/^\d{5}$/);
  const [host]=await Promise.all([pc.waitForEvent('page'),me.click('#host')]);watch(host,'みんな');await host.waitForSelector('.man');
  const phone=async n=>{const p=watch(await(await b.newContext({...devices['iPhone 13']})).newPage(),n);await p.goto(BASE+'play.html?r='+code);await enter(p,n);return p;};
  const P=[...await Promise.all(['あかり','けんた','みどり丸'].map(phone)),me];
  const all=f=>Promise.all(P.map(f)),until=(p,f,a)=>p.waitForFunction(f,a);
  const theme=async(p,t,lo='',hi='')=>{await p.fill('#t-text',t);await p.fill('#t-lo',lo);await p.fill('#t-hi',hi);await p.click('#theme .btn');await p.waitForSelector('#themed:not([hidden])');};
  const vote=(p,t)=>p.click(`.cand:has-text("${t}")`);

  // お題：全員が出す → 同数で決戦 → また同数で、親が決める
  assert.equal(await host.isDisabled('#go'),true);
  await theme(P[0],'かき直す前');await P[0].click('#t-fix');assert.equal(await P[0].inputValue('#t-text'),'かき直す前');await theme(P[0],'真夜中に食べたいもの','いらない','今すぐ');
  await theme(P[1],'もらってうれしいもの');await theme(P[2],'強そうな名前','弱い','強い');await theme(me,'無人島に持っていきたいもの');
  await until(host,()=>document.querySelectorAll('.man.ok').length===4);await shot(host,'1-topic');await shot(me,'1-me');
  await host.click('#go');await all(p=>p.waitForSelector('#s-vote:not([hidden])'));
  assert.equal(await P[0].locator('.cand:disabled').count(),1); // 自分のお題には入れられない
  const tie=async()=>{await vote(P[0],'強そう');await vote(P[1],'強そう');await vote(P[2],'真夜中');await vote(me,'真夜中');};
  await vote(P[0],'強そう');await all(p=>until(p,()=>document.querySelector('.cand .chips')?.textContent==='あかり'));await shot(host,'1-vote-host');await shot(P[1],'1-vote'); // だれが投票したか、みんなに見える
  await tie();await host.waitForSelector('.fate.tie .tally');await host.waitForTimeout(600);await shot(host,'1-tie-host');
  await all(p=>until(p,()=>!document.querySelector('.fate')&&document.querySelectorAll('.cand').length===2&&!document.querySelector('.cand.on')));
  await tie();await me.waitForSelector('button.cand:not(.on)');await P[0].waitForSelector('div.cand');assert.equal(await P[0].locator('button.cand').count(),0);
  await until(me,()=>document.querySelector('#topic').textContent.includes('親が決める'));await vote(me,'真夜中');

  await all(p=>p.waitForSelector('.fate h2'));await me.waitForTimeout(1300);await Promise.all([shot(P[0],'1-fate').then(()=>P[0].click('.fate')),shot(host,'1-fate-host')]); // 押すと飛ばせる。ほかは自動で閉じる
  await all(p=>p.waitForSelector('.fate',{state:'detached'}));assert.match(await P[0].getAttribute('#life','aria-label'),/ 2$/);

  // 引く・書く。1人は直して送り直す
  await all(async p=>{await p.click('#pull');await p.waitForSelector('#write:not([hidden])');});
  const nums=await all(async p=>+(await p.textContent('#hand .num')));
  assert.equal(new Set(nums).size,4);nums.forEach(n=>assert.ok(n>=1&&n<=100));
  const say=['冷えたプリン','お茶づけ','夜中にしか売っていない屋台のラーメン大盛り','氷'];
  const send=async(p,t)=>{await p.fill('#hand textarea',t);await p.click('#write .btn');await p.waitForSelector('#sent:not([hidden])');};
  await Promise.all(P.slice(0,3).map((p,i)=>send(p,say[i])));
  await P[1].click('#fix');await P[1].waitForSelector('#write:not([hidden])');assert.equal(await P[1].inputValue('#hand textarea'),say[1]);await send(P[1],say[1]='梅のお茶づけ');
  await until(host,()=>document.querySelectorAll('.seal').length===3);await shot(host,'2-write');
  await send(me,say[3]);await until(me,()=>document.querySelector('#op').textContent==='めくる投票へ'&&document.querySelector('#op').offsetParent);await me.click('#op');

  // めくる投票：同数 → 決戦 → また同数で親が選ぶ → あとは多数決 → 最後の1枚は自動
  await all(p=>p.waitForSelector('button.row'));assert.equal(await host.locator('#line .num').count(),0); // めくる前の数字は、みんなの画面に無い
  const row=(p,i)=>p.click(`button.row:has-text("${say[i]}")`),by=nums.map((n,i)=>[n,i]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]); // 小さい順
  await row(P[0],by[0]);await P[0].waitForSelector('.row.on');await shot(P[0],'3-guess');await shot(host,'3-guess-host');
  await row(P[1],by[0]);await row(P[2],by[1]);await until(host,()=>document.querySelectorAll('#line .chips span').length===3);await shot(host,'3-votes-host');await shot(P[1],'3-votes');await row(me,by[1]);
  await all(p=>until(p,()=>!document.querySelector('.fate')&&document.querySelectorAll('button.row').length===2&&!document.querySelector('.row.on')));await shot(P[1],'3-final');
  await row(P[0],by[0]);await row(P[1],by[0]);await row(P[2],by[1]);await row(me,by[1]);
  await host.waitForSelector('#line .card[role=button]');await shot(host,'3-choose');await until(P[0],()=>document.querySelector('div.row.dim')&&!document.querySelector('button.row'));
  await host.click(`#line .card[role=button]:has-text("${say[by[1]]}")`); // わざと、2番目に小さい人をめくる。飛ばされた人も、その場でめくられる
  await all(p=>until(p,()=>document.querySelectorAll('.row.open').length===2&&document.querySelectorAll('button.row').length===2));await until(P[0],()=>document.querySelector('#msg').textContent.includes('まちがい'));await shot(P[2],'4-phone');await host.waitForTimeout(1700);await shot(host,'4-opened');
  await host.reload();await host.waitForSelector('#line .card.up');assert.equal(await host.locator('#line .up').count(),2); // 開き直しても続きから
  await row(P[0],by[2]);await row(P[1],by[2]);await row(P[2],by[2]);await row(me,by[3]);
  await all(p=>p.waitForSelector('.fate.flip .won'));assert.match(await P[0].textContent('.fate .won'),/^3票/);assert.equal(await P[0].locator('.row.open').count(),2);await me.waitForTimeout(700);await Promise.all([shot(host,'5-flip-host'),shot(P[0],'5-flip')]); // 演出が終わるまで、めくらない
await all(p=>p.waitForSelector('#win:not([hidden])'));
  await host.waitForSelector('#result:not([hidden])');await host.waitForTimeout(500);await shot(host,'5-done');
  assert.match(await host.textContent('#result'),/1枚/);assert.equal(await host.locator('.card.miss').count(),1);
  for(const p of [host,...P])assert.match(await p.getAttribute('#life','aria-label'),/ 1$/);await shot(P[0],'5-phone');
  assert.deepEqual(await host.$$eval('#line .front .num',l=>l.map(e=>+e.textContent)),[by[1],by[0],by[2],by[3]].map(i=>nums[i]));

  // 2回目：1人外して3人。全部そろえる
  await host.click('#go');await all(p=>p.waitForSelector('#theme:not([hidden])'));assert.equal(await P[0].inputValue('#t-text'),'');
  await host.click('[aria-label="みどり丸を部屋から外す"]');await until(P[2],()=>document.querySelector('#wait').textContent.includes('外れました'));P.splice(2,1);
  await host.click('#deal [aria-label="1枚増やす"]');await until(P[0],()=>document.querySelector('#deal').textContent.includes('全部で6枚'));await until(me,()=>document.querySelector('#deal .step b').textContent==='2'); // 1人2枚にする
  await theme(P[0],'いちばん');await theme(P[1],'にばん');await until(host,()=>document.querySelectorAll('.man.ok').length===2);await host.click('#go');
  assert.match(await host.textContent('#go'),/もう一度/);assert.equal(await P[0].isVisible('#s-vote'),false);await host.click('#go'); // 全員がそろう前に進むときは、2回押す
  await vote(me,'いちばん');await vote(P[1],'いちばん');await vote(P[0],'にばん');
  assert.equal(await P[0].locator('#deal .btn:visible').count(),0);
  await all(async p=>{await p.waitForSelector('#s-pull:not([hidden])');assert.match(await p.textContent('#pull-tip'),/2枚/);await p.click('#pull');await p.waitForSelector('#write:not([hidden])');});
  const n2=await all(p=>p.$$eval('#hand .num',l=>l.map(e=>+e.textContent)));assert.equal(new Set(n2.flat()).size,6);
  await P[0].reload();await P[0].waitForSelector('#hand .num',{state:'attached'});assert.deepEqual(await P[0].$$eval('#hand .num',l=>l.map(e=>+e.textContent)),n2[0]); // 開き直しても同じカード
  const word=(i,k)=>'こたえ'+'ABC'[i]+(k+1);
  await P[0].fill('#hand textarea >> nth=0',word(0,0));await P[0].click('#write .btn');await until(P[0],()=>document.querySelector('#msg').textContent.includes('全部のカード')); // 1枚でも空なら送れない
  await Promise.all(P.map(async(p,i)=>{for(const k of [0,1])await p.fill(`#hand textarea >> nth=${k}`,word(i,k));if(!i){await p.waitForTimeout(700);assert.equal(await p.locator('#hand .card.up').count(),2);await shot(p,'6-write2');}await p.click('#write .btn');await p.waitForSelector('#sent:not([hidden])');}));
  await until(host,()=>document.querySelector('#go').textContent==='めくる投票へ');await shot(host,'6-write2-host');await host.click('#go');
  const o2=n2.flatMap((l,i)=>l.map((n,k)=>[n,word(i,k)])).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
  for(let k=0;k<5;k++){await all(p=>until(p,k=>document.querySelectorAll('.row.open').length===k&&document.querySelector('button.row'),k));if(k===2){await P[0].waitForTimeout(500);await shot(P[0],'6-row2');await shot(host,'6-row2-host');}await all(p=>p.click(`button.row:has-text("${o2[k]}")`));await all(async p=>{await p.waitForSelector('.fate');await p.click('.fate').catch(()=>{});});}
  await host.waitForSelector('#result.win:not([hidden])');await host.waitForTimeout(500);await shot(host,'6-win');
  assert.deepEqual(errors,[]);console.log('OK',code);await b.close();
})().catch(e=>{console.error(e);process.exit(1);});
