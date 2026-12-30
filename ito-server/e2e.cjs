/* 親の画面1つと、別々のスマホ4台で、1回分を通して遊ぶ。先に npx wrangler dev を動かしておく
   BASE（初めは http://localhost:8787/ito/）、SHOTS（画面を保存するフォルダ。無ければ保存しない） */
const assert=require('node:assert/strict'),{chromium,devices}=require('playwright');
const BASE=process.env.BASE||'http://localhost:8787/ito/',SHOTS=process.env.SHOTS;
(async()=>{
  const b=await chromium.launch(process.env.HTTPS_PROXY&&BASE.startsWith('https')?{proxy:{server:process.env.HTTPS_PROXY}}:{}),errors=[];
  const watch=(p,n)=>{p.on('pageerror',e=>errors.push(n+': '+e.message));p.on('console',m=>m.type()==='error'&&errors.push(n+': '+m.text()));return p;};
  const shot=async(p,n)=>{if(SHOTS)await p.screenshot({path:`${SHOTS}/${n}.png`});};
  const host=watch(await(await b.newContext({viewport:{width:1280,height:720}})).newPage(),'親');host.setDefaultTimeout(12000);
  await host.goto(BASE);await shot(host,'0-top');
  await host.click('#make');await host.waitForSelector('#form');
  const code=new URL(host.url()).searchParams.get('r');assert.match(code,/^\d{5}$/);

  const phone=async n=>{const p=watch(await(await b.newContext({...devices['iPhone 13']})).newPage(),n);p.setDefaultTimeout(12000);await p.goto(BASE+'play.html?r='+code);await p.fill('#name',n);await p.click('#join button');await p.waitForSelector('#s-wait:not([hidden])');return p;};
  const names=['あかり','けんた','みどり丸','ジョー'],P=await Promise.all(names.map(phone));
  await host.waitForFunction(()=>document.querySelectorAll('.man').length===4);
  // お題はスマホからも書ける。みんなの画面で直しても、全員に届く
  await P[1].fill('#t-text','食べたいもの');await P[1].fill('#t-lo','いらない');await P[1].fill('#t-hi','今すぐ');await shot(P[1],'1-theme');await P[1].click('#theme .btn');
  await host.waitForFunction(()=>document.querySelector('#f-text').value==='食べたいもの'&&document.querySelector('#f-hi').value==='今すぐ');
  await host.fill('#f-text','真夜中に食べたいもの');await P[0].waitForFunction(()=>document.querySelector('#topic').textContent==='真夜中に食べたいもの');
  await host.waitForTimeout(500);assert.equal(await host.inputValue('#f-text'),'真夜中に食べたいもの');await shot(host,'1-topic');
  await host.click('#start');
  // 引く
  await P[0].waitForSelector('#pull');await shot(P[0],'2-pull');
  for(const p of P){await p.click('#pull');await p.waitForSelector('#write');}
  await P[0].waitForTimeout(900);await shot(P[0],'3-card');
  const nums=await Promise.all(P.map(async p=>+(await p.textContent('#hold .num'))));
  assert.equal(new Set(nums).size,4);nums.forEach(n=>assert.ok(n>=1&&n<=100));
  // 書く。1人は直して送り直す
  const say=['冷えたプリン','お茶づけ','夜中にしか売っていない屋台のラーメン大盛り','氷'];
  await Promise.all(P.slice(0,3).map(async(p,i)=>{await p.fill('#text',say[i]);await p.click('#write .btn');await p.waitForSelector('#sent:not([hidden])');}));
  await P[1].click('#fix');await P[1].waitForSelector('#write:not([hidden])');assert.equal(await P[1].inputValue('#text'),say[1]);
  await P[1].fill('#text','梅のお茶づけ');await P[1].click('#write .btn');await P[1].waitForSelector('#sent:not([hidden])');say[1]='梅のお茶づけ';
  await host.waitForFunction(()=>document.querySelectorAll('.seal').length===3);await host.waitForTimeout(500);await shot(host,'4-write');await shot(P[0],'4-sent');
  await P[3].fill('#text',say[3]);await P[3].press('#text','Enter');
  await host.waitForFunction(()=>document.querySelector('#go').textContent==='カードを並べる');
  await host.click('#go');await host.waitForFunction(()=>document.querySelectorAll('#line [data-id]').length===4);
  // 親の画面には、めくる前の数字がどこにも無い
  assert.equal(await host.locator('#line .num').count(),0);
  // スマホで自分の札を動かす
  await P[0].waitForSelector('.mv');const before=await P[0].locator('#rows li b').allTextContents();
  const dir=before.indexOf(say[0])===0?1:-1;await P[0].click(`.mv [data-d="${dir}"]`);
  await P[0].waitForFunction(b=>[...document.querySelectorAll('#rows li b')].map(e=>e.textContent).join()!==b,before.join());
  await shot(P[0],'5-line');
  // 親の画面でつかんで、小さい順に並べる。最後だけ、わざと1枚ずらす
  const want=say.map((t,i)=>[nums[i],t]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
  const order=()=>host.$$eval('#line .card',l=>l.map(c=>c.querySelector('.back .fit').textContent));
  const dragTo=async(from,to)=>{const c=host.locator('#line .card'),A=await c.nth(from).boundingBox(),B=await c.nth(to).boundingBox();
    await host.mouse.move(A.x+A.width/2,A.y+A.height/2);await host.mouse.down();await host.mouse.move(A.x+A.width/2+12,A.y+A.height/2,{steps:2});await host.mouse.move(B.x+B.width/2,B.y+B.height/2,{steps:8});
    if(to===3||from===3)await shot(host,'5-drag');await host.mouse.up();await host.waitForTimeout(350);};
  for(let i=0;i<4;i++){const now=await order(),at=now.indexOf(want[i]);if(at!==i)await dragTo(at,i);}
  assert.deepEqual(await order(),want);
  await P[2].waitForFunction(w=>[...document.querySelectorAll('#rows li b')].map(e=>e.textContent).join()===w,want.join());
  await host.locator('#line .card').nth(0).focus();await host.keyboard.press('ArrowRight');await host.waitForTimeout(1500);
  const miss=[want[1],want[0],want[2],want[3]];assert.deepEqual(await order(),miss);
  await host.waitForTimeout(200);await shot(host,'6-order');
  // 見るだけの画面：操作は出ない
  const view=watch(await(await b.newContext({viewport:{width:1280,height:720}})).newPage(),'見る');await view.goto(BASE+'table.html?r='+code);await view.waitForSelector('#line .card');assert.equal(await view.isVisible('#go'),false);
  // めくる
  await host.click('#go');await host.waitForSelector('#line .num',{state:'attached'});assert.equal(await host.locator('#line .num').count(),1);await host.waitForTimeout(600);
  await host.reload();await host.waitForSelector('#line .card.up');assert.equal(await host.locator('#line .up').count(),1); // 開き直しても続きから
  await host.click('#flip-all');await host.waitForSelector('#result:not([hidden])');await host.waitForTimeout(500);
  assert.match(await host.textContent('#result'),/1枚/);assert.equal(await host.locator('.card.miss').count(),1);
  await shot(host,'7-done');await shot(view,'7-view');await shot(P[1],'7-phone');
  assert.deepEqual(await host.$$eval('#line .front .num',l=>l.map(e=>+e.textContent)),miss.map(t=>nums[say.indexOf(t)]));
  // 次のお題
  await host.click('#go');await P[3].waitForSelector('#s-wait:not([hidden])');await host.waitForSelector('#form');assert.equal(await host.inputValue('#f-text'),'');
  // 外す
  await host.click('[aria-label="ジョーを部屋から外す"]');await P[3].waitForFunction(()=>document.querySelector('#wait').textContent.includes('外れました'));
  // 2回目は成功させる。書きかけのままスマホを開き直しても、カードは同じ
  await host.fill('#f-text','自分で決めたお題');await host.click('#start');
  for(const p of P.slice(0,3)){await p.click('#pull');await p.waitForSelector('#write:not([hidden])');}
  const n2=await Promise.all(P.slice(0,3).map(async p=>+(await p.textContent('#hold .num'))));
  await P[0].reload();await P[0].waitForSelector('#hold .num',{state:'attached'});assert.equal(+(await P[0].textContent('#hold .num')),n2[0]);
  for(let i=0;i<3;i++){await P[i].fill('#text','こたえ'+n2[i]*7);await P[i].click('#write .btn');}
  await host.waitForFunction(()=>document.querySelector('#go').textContent==='カードを並べる');await host.click('#go');await host.waitForFunction(()=>document.querySelectorAll('#line [data-id]').length===3);
  const w2=n2.slice().sort((a,b)=>a-b).map(n=>'こたえ'+n*7);
  for(let i=0;i<3;i++){const at=(await order()).indexOf(w2[i]);if(at!==i)await dragTo(at,i);}
  await host.click('#flip-all');await host.waitForSelector('#result.win:not([hidden])');await host.waitForTimeout(500);await shot(host,'8-win');
  assert.deepEqual(errors,[]);console.log('OK',code);await b.close();
})().catch(e=>{console.error(e);process.exit(1);});
