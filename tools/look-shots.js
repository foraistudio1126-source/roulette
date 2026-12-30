/* 磁浮・磁遊・磁台の「設定」に出す、背景の見本を撮って kit/look/ に保存する。
   使い方: node tools/look-shots.js [名前...]（例: float-hig、二次元は float-hig-2・play-2d-hig。playwright と、python3 + Pillow が必要） */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),{execFileSync}=require('child_process');
const ROOT=path.join(__dirname,'..'),OUT=path.join(ROOT,'kit/look'),TMP=fs.mkdtempSync(path.join(os.tmpdir(),'look-')),TYPE={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp'};
const DS=['original','hig','m3','steel'],ALL=[...DS.map(d=>['float',d]),...DS.map(d=>['float',d,'2']),...['play','play-2d','stage','stage-2d'].flatMap(p=>DS.map(d=>[p,d]))];
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];fs.readFile(path.join(ROOT,u),(e,d)=>{r.writeHead(e?404:200,{'content-type':TYPE[path.extname(u)]||''});r.end(d);});});
(async()=>{
  await new Promise(r=>srv.listen(0,r));const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),want=process.argv.slice(2),names=[];
  const one=async([pg,d,dim])=>{
    const p=await b.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>console.error(pg,d,e.message));
    await p.goto(`http://localhost:${srv.address().port}/${pg==='play-2d'?'play':pg}.html?design=${d}&way=drop&dim=${pg==='play-2d'?2:dim||3}`);await p.waitForFunction(()=>window.TVKit,null,{timeout:40000});await p.waitForFunction(()=>(TVKit.g.look?.()?.ready??1)>=1,null,{timeout:40000}); // 写実は、絵がそろってから
    await p.addStyleTag({content:'.c,#rehearsal,#look{display:none!important}'});
    for(const k of await p.evaluate(()=>[...document.querySelectorAll('#look [name=look]')].map(e=>e.value).filter(v=>v!=='auto'))){
      await p.evaluate(k=>TVKit.g.dress(k),k);await p.waitForFunction(()=>TVKit.g.look?.()?.ready!==false);await p.waitForTimeout(700);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))); // ready: 写実の三次元は、絵がそろってから入れ替わる
      const n=`${[pg,d,dim].filter(Boolean).join('-')}-${k}`;await p.screenshot({path:path.join(TMP,n+'.png')});names.push(n);
    }
    await p.close();
  };
  const list=ALL.filter(a=>!want.length||want.includes(a.join('-')));while(list.length)await Promise.all(list.splice(0,3).map(one));
  await b.close();srv.close();fs.mkdirSync(OUT,{recursive:true});
  execFileSync('python3',['-c',"import sys\nfrom PIL import Image\nfor n in sys.argv[3:]: Image.open(f'{sys.argv[1]}/{n}.png').convert('RGB').resize((480,270),Image.LANCZOS).save(f'{sys.argv[2]}/{n}.webp',quality=80,method=6)",TMP,OUT,...names]);
  fs.rmSync(TMP,{recursive:true});console.log(names.join(' '));
})();
