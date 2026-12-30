/* スマホ2台だけで遊ぶ。部屋を作った人も自分のスマホ1つの画面で、進行とプレイの両方ができるか */
const assert=require('node:assert/strict'),{chromium,devices}=require('playwright');
const BASE=process.env.BASE||'http://localhost:8787/ito/',SHOTS=process.env.SHOTS;
(async()=>{
  const b=await chromium.launch(process.env.HTTPS_PROXY&&BASE.startsWith('https')?{proxy:{server:process.env.HTTPS_PROXY}}:{}),errors=[];
  const phone=async n=>{const p=await(await b.newContext(devices['iPhone 13'])).newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(n+e.message));return p;};
  const shot=async(p,n)=>{if(SHOTS)await p.screenshot({path:`${SHOTS}/${n}.png`,fullPage:true});};
  const go=async(p,t)=>{await p.waitForFunction(t=>{const e=document.querySelector('#op');return e.textContent===t&&!e.disabled&&e.offsetParent;},t);await p.click('#op');};
  const h=await phone('親'),g=await phone('子');
  await h.goto(BASE);await h.click('#make');await h.fill('#name','親');await h.click('#join button');await h.waitForSelector('#theme');
  assert.equal(await h.isDisabled('#op'),true);assert.match(await h.textContent('#op-note'),/あと1人入ると/);await shot(h,'p1');
  const c=new URL(h.url()).searchParams.get('r');
  await g.goto(BASE+'play.html?r='+c);await g.fill('#name','子');await g.click('#join button');
  for(const [p,t] of [[h,'好きな季節'],[g,'こわいもの']]){await p.waitForSelector('#theme:not([hidden])');await p.fill('#t-text',t);await p.click('#theme .btn');await p.waitForSelector('#themed:not([hidden])');}
  await shot(h,'p2');assert.equal(await g.isVisible('#op'),false);
  await go(h,'投票へ進む');for(const p of [h,g])await p.waitForSelector('button.cand');
  await h.click('.cand:has-text("好きな")');await h.waitForSelector('.cand.on');await shot(h,'p3');await g.click('.cand:has-text("こわい")'); // 2人でも投票する。割れたら、親が決める
  await g.waitForSelector('div.cand');await h.waitForSelector('button.cand:not(.on)');await h.waitForFunction(()=>document.querySelector('#topic').textContent.includes('親が決める'));await shot(h,'p3b');await h.click('.cand:has-text("こわい")');
  for(const p of [g,h]){await p.click('#pull');await p.waitForSelector('#write:not([hidden])');await p.fill('#hand textarea','こたえ');await p.click('#write .btn');await p.waitForSelector('#sent:not([hidden])');}
  await shot(h,'p4');await go(h,'めくる投票へ');await h.waitForSelector('button.row');await g.waitForSelector('#s-line:not([hidden])');await g.waitForSelector('button.row');await h.click('button.row >> nth=0');await g.click('button.row >> nth=1');await g.waitForSelector('div.row:not(.open)');await h.waitForFunction(()=>document.querySelector('#ask').textContent.includes('同数'));await shot(h,'p4b');await h.click('button.row >> nth=1');
  await g.waitForSelector('#win:not([hidden])');const v=await h.$$eval('#rows .n',l=>l.map(e=>+e.textContent));assert.equal(await h.getAttribute('#life','aria-label'),'ライフ '+(v[0]>v[1]?-1:0));await h.waitForTimeout(800);await shot(h,'p5');await go(h,'次のお題へ');await g.waitForSelector('#theme:not([hidden])');assert.equal(await g.inputValue('#t-text'),'');
  assert.deepEqual(errors,[]);console.log('OK スマホだけ',c);await b.close();
})().catch(e=>{console.error(e);process.exit(1);});
