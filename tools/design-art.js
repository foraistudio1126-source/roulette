/* 磁浮・磁遊・磁台の4つのデザインの画面を撮って home-art/ に保存する（ホームのデザイン選択の絵）。
   使い方: node tools/design-art.js [名前...]（playwright と、python3 + Pillow が必要） */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),{execFileSync}=require('child_process');
const ROOT=path.join(__dirname,'..'),TMP=fs.mkdtempSync(path.join(os.tmpdir(),'art-')),TYPE={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp'};
/* [ページ, デザイン, 撮る時刻（null は回す前）, 幅]。磁浮は、決まり方「落ちる」で撮る（way=drop）、初めに出る二次元（dim=2）で撮る。play-2d は磁遊の二次元 */
const ALL=[['float',null],['play',null],['stage',3.3]].flatMap(([p,t])=>['original','hig','m3','steel'].map(d=>[p,d,t,1100]));
for(const d of ['original','hig','m3','steel'])ALL.push(['stage-2d',d,d==='steel'?4.25:5.9,1100],['play-2d',d,null,1100]);
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];fs.readFile(path.join(ROOT,u),(e,d)=>{r.writeHead(e?404:200,{'content-type':TYPE[path.extname(u)]||''});r.end(d);});});
(async()=>{
  await new Promise(r=>srv.listen(0,r));const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),want=process.argv.slice(2),names=[];
  await Promise.all(ALL.filter(([p,d])=>!want.length||want.includes(p+'-'+d)).map(async([pg,d,at,w])=>{
    const p=await b.newPage({viewport:{width:w,height:Math.round(w*9/16)}});p.on('pageerror',e=>console.error(pg,d,e.message));
    /* 磁台の二次元版は、カードの真ん中に1人分が収まるように、3人で、特殊演出なしで撮る */
    if(pg==='stage-2d')await p.addInitScript(()=>{const o={on:false};localStorage.setItem('tvmagnet@stage',JSON.stringify({people:['1番','2番','3番'],plateCount:3}));localStorage.setItem('tvmagnet-show@stage',JSON.stringify({view:'part',repel:o,flip:o,drop:o}));});
    if(pg==='play-2d')await p.addInitScript(()=>localStorage.setItem('tvmagnet@play',JSON.stringify({people:['1番','2番','3番']})));
    await p.goto(`http://localhost:${srv.address().port}/${pg==='play-2d'?'play':pg}.html?design=${d}&way=drop&dim=${pg==='play'?3:2}`);await p.waitForFunction(()=>window.TVKit,null,{timeout:40000});await p.waitForFunction(()=>(TVKit.g.look?.()?.ready??1)>=1,null,{timeout:40000}); // 写実は、絵がそろってから
    await p.addStyleTag({content:'.c,#rehearsal,#telop,#hits,#flash{display:none!important}'});
    if(at!=null){await p.keyboard.press('Space');for(let t=1;t<at;t+=.35)await p.evaluate(t=>new Promise(r=>{TVKit.seek(t);requestAnimationFrame(()=>requestAnimationFrame(r))}),t);}
    else await p.waitForTimeout(500);
    await p.screenshot({path:path.join(TMP,`${pg}-${d}.png`)});names.push(`${pg}-${d}`);await p.close();
  }));
  await b.close();srv.close();
  execFileSync('python3',['-c',"import sys\nfrom PIL import Image\nfor n in sys.argv[3:]: Image.open(f'{sys.argv[1]}/{n}.png').convert('RGB').save(f'{sys.argv[2]}/{n}.webp',quality=84,method=6)",TMP,path.join(ROOT,'home-art'),...names]);
  fs.rmSync(TMP,{recursive:true});console.log(names.join(' '));
})();
