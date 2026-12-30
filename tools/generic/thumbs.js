// 汎用ルーレットの見本の絵を撮る（入口のカード generic/art-*.webp と、シンプルの「デザイン」の見本 wheel/th-*.webp）
// 使い方: python3 -m http.server 8000 を動かしてから node tools/generic/thumbs.js [http://localhost:8000/]。--fast を付けると、シンプルの見本は撮らない。--only=park のように付けると、シンプルのその見た目の見本だけ撮る。Playwright と Pillow が必要
const {chromium}=require('playwright'),{execFileSync}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const ROOT=path.join(__dirname,'../..'),URL_=process.argv[2]||'http://localhost:8000/',T=fs.mkdtempSync(path.join(os.tmpdir(),'th-'));
const BG={original:['studio','aurora','sand','plain'],hig:['aurora','none','poles'],m3:['cookie','poles','shapes','none'],steel:['iron','rust','paint'],dart:['wood','brick'],cup:['deck','table'],ferris:['night','dusk','day'],park:['day','dusk','night'],casino:['green','blue'],board:['town','desk']};
const jobs=[],ONLY=process.argv.find(a=>a.startsWith('--only='))?.slice(7);
(async()=>{
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const shot=async(url,f,css='')=>{const p=await(await b.newContext({viewport:{width:960,height:540}})).newPage();await p.goto(URL_+url);await p.waitForFunction(()=>window.Gen?.test,null,{timeout:120000});await p.addStyleTag({content:'.c{display:none!important}'+css});await p.waitForTimeout(1500);await p.screenshot({path:`${T}/${f}.png`});await p.context().close();};
  if(!ONLY)for(const d of['anime','real']){await shot(`dice.html?d=${d}`,`dice-${d}`);jobs.push([`${T}/dice-${d}.png`,`dice/th-${d}.webp`,480,270]);}
  if(!ONLY)for(const d of['darts','pong']){await shot(`${d}.html`,`pick-${d}`);jobs.push([`${T}/pick-${d}.png`,`generic/pick-${d}.webp`,480,270]);}
  if(!process.argv.includes('--fast'))await Promise.all(Object.keys(BG).filter(d=>!ONLY||d===ONLY).map(async d=>{await shot(`wheel.html?d=${d}`,`th-${d}`);jobs.push([`${T}/th-${d}.png`,`wheel/th-${d}.webp`,480,270]);
    for(const g of BG[d]){await shot(`wheel.html?d=${d}&bg=${g}`,`th-${d}-${g}`);jobs.push([`${T}/th-${d}-${g}.png`,`wheel/th-${d}-${g}.webp`,360,203]);}}));
  await b.close();
  const c=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  if(!ONLY)for(const [u,n,x,w] of[['darts.html','darts',525,870],['wheel.html?d=hig&bg=aurora','wheel',525,870],['bingo.html','bingo',60,900],['dice.html?d=real&roll=1d6%2B1d20','dice',740,870],['casino.html','casino',525,870]]){const p=await(await c.newContext({viewport:{width:1920,height:1080}})).newPage();await p.goto(URL_+u);await p.waitForFunction(()=>window.Gen?.test,null,{timeout:120000});await p.addStyleTag({content:'.c,#seats{display:none!important}'});await p.waitForTimeout(1500);await p.screenshot({path:`${T}/${n}.png`,clip:{x,y:20,width:w,height:930}});await p.context().close();jobs.push([`${T}/${n}.png`,`generic/art-${n}.webp`,w,930]);}
  await c.close();
  execFileSync('python3',['-c',`import json,sys
from PIL import Image
for s,d,w,h,*c in json.loads(sys.argv[1]):
    im=Image.open(s).convert('RGB')
    if c:im=im.crop((c[0],c[1],c[0]+w,c[1]+h))
    im.resize((w,h),Image.LANCZOS).save(sys.argv[2]+'/'+d,quality=84,method=6);print(d)`,JSON.stringify(jobs),ROOT],{stdio:'inherit'});
})();
