/* ホームの4枚の絵を、磁浮（float.html）と同じ3Dの素材で描いて home-art/ に保存する。
   使い方: node tools/home-art.js（playwright と、webp に変換するための python3 + Pillow が必要） */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),{execFileSync}=require('child_process');
const ROOT=path.join(__dirname,'..'),OUT=path.join(ROOT,'home-art'),TMP=fs.mkdtempSync(path.join(os.tmpdir(),'art-'));
const PAGE=`<!DOCTYPE html><body style="margin:0;background:transparent"><canvas id="c" width="900" height="1160"></canvas>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@900&text=お題&display=block">
<script type="importmap">{"imports":{"three":"/float/three.module.min.js"}}</script><script type="module">
import * as T from 'three';import {RoundedBoxGeometry} from '/float/RoundedBoxGeometry.js';
const RED='#ff4245',BLUE='#0091ff',YEL='#ffd600',INK='#11131c',PI=Math.PI;
const R=new T.WebGLRenderer({canvas:document.getElementById('c'),antialias:true,alpha:true,preserveDrawingBuffer:true});R.setSize(900,1160,false);R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
const std=(color,rough=.42,o={})=>new T.MeshStandardMaterial({color,roughness:rough,...o});
const mesh=(g,m,p=[0,0,0],r=[0,0,0])=>{const o=new T.Mesh(g,m);o.position.set(...p);o.rotation.set(...r);o.castShadow=o.receiveShadow=true;return o;};
const letter=(ch,s,color='#fff',font='900 220px Arial,sans-serif')=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.font=font;g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.fillText(ch,128,140);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return new T.Mesh(new T.PlaneGeometry(s,s),new T.MeshBasicMaterial({map:t,transparent:true}));};
/* お題のプレート。磁浮のプレートと同じ形で、文字は「お題」 */
const plate=(p,r=[0,0,0],s=1,band=RED)=>{const g=new T.Group();g.add(mesh(new RoundedBoxGeometry(2.3,1.12,.16,4,.07),std('#ffffff',.4)));
  const b=new T.Mesh(new T.PlaneGeometry(2.16,.2),new T.MeshBasicMaterial({color:band}));b.position.set(0,-.43,.083);const l=letter('お題',1.5,INK,'900 116px "Noto Sans JP",sans-serif');l.position.set(0,.1,.084);g.add(b,l);
  g.position.set(...p);g.rotation.set(...r);g.scale.setScalar(s);return g;};
/* 正面を向いた丸い磁石。上がN、下がS */
const disc=(r,d)=>{const g=new T.Group();for(const [c,a,ch,y] of [[RED,PI/2,'N',.46],[BLUE,-PI/2,'S',-.46]]){g.add(mesh(new T.CylinderGeometry(r,r,d,96,1,false,a,PI),std(c,.4,{side:2}),[0,0,0],[PI/2,0,0]));const t=letter(ch,r*.72);t.position.set(0,r*y,d/2+.01);g.add(t);}
  g.add(mesh(new T.TorusGeometry(r+.02,.075,12,120),std('#ffffff',.3),[0,0,d/2-.05]));g.add(mesh(new T.BoxGeometry(r*2,.07,.03),std('#ffffff',.3),[0,0,d/2]));return g;};
/* 下向きのU字の磁石 */
const horse=()=>{const g=new T.Group(),m=std(RED,.4),tip=std('#ffffff',.3);const arc=new T.Shape();arc.absarc(0,0,1,0,PI,false);arc.lineTo(-1,-.75);arc.lineTo(-.45,-.75);arc.lineTo(-.45,0);arc.absarc(0,0,.45,PI,0,true);arc.lineTo(.45,-.75);arc.lineTo(1,-.75);arc.lineTo(1,0);
  const e=new T.ExtrudeGeometry(arc,{depth:.5,bevelEnabled:true,bevelSize:.04,bevelThickness:.04,bevelSegments:4,curveSegments:48});e.translate(0,0,-.25);g.add(mesh(e,m));for(const [x,c] of [[-.725,'#ffffff'],[.725,'#ffffff']])g.add(mesh(new RoundedBoxGeometry(.63,.42,.6,4,.05),tip,[x,-.92,0]));
  g.add(mesh(new T.CylinderGeometry(.05,.05,7,12),std('#8b90a3',.5),[0,4.5,0]));g.add(mesh(new T.SphereGeometry(.14,24,16),std('#8b90a3',.4),[0,1.05,0]));return g;};
const SCENES={
  jihou(s){const m=disc(1.72,.7);m.rotation.y=-.22;m.rotation.x=.06;s.add(m);
    s.add(plate([.05,2.05,.75],[0,-.22,.05],.98,YEL),plate([1.55,.35,.95],[0,-.3,-.1],.98),plate([-1.6,-.25,.6],[0,-.1,.09],.98),plate([-.1,-2.05,.8],[.05,-.22,-.05],.98,'#6b6f80'));return [[0,.3,14.4],[0,-.05,0]];},
  float(s){const c=(h,y,m,r=1.75)=>s.add(mesh(new T.CylinderGeometry(r,r,h,96),m,[0,y,0]));c(.4,-2.3,std(BLUE));c(.4,-1.9,std(RED));c(.06,-2.1,std('#ffffff',.3),1.81);const n=letter('N',1.9);n.position.set(0,-1.69,0);n.rotation.x=-PI/2;s.add(n);
    for(let k=0;k<4;k++){const r=mesh(new T.TorusGeometry(1.62+k*.17,.022,8,120),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.75-k*.17}),[0,-1.4+k*.42,0],[PI/2,0,0]);r.castShadow=false;s.add(r);}
    s.add(plate([-1.0,2.5,-1.2],[-.12,.15,.07],.8),plate([1.35,1.75,-.7],[-.1,-.2,-.08],.86),plate([-1.35,.95,.4],[-.1,.18,-.05],.92),plate([.75,.15,1.6],[-.14,-.12,.05],1.12,YEL));return [[0,4.2,12.4],[0,-.05,0]];},
  play(s){[[-.75,2.15,0,.12],[.75,-.1,.4,-.12],[-.75,-2.35,.8,.1]].forEach(([x,y,z,r],i)=>{const d=disc(.78,.5);d.position.set(x,y,z);d.rotation.set(.05,-.2+i*.1,r);s.add(d);s.add(plate([x+(i%2?-1.15:1.15),y-.35,z+.55],[0,-.12,-r*.7],.86));});return [[0,.3,13],[0,-.1,0]];},
  stage(s){const w=std('#c9ccd6',.5);s.add(mesh(new RoundedBoxGeometry(5,.2,3.4,4,.08),w,[0,-2.75,0]));for(const z of [-1.65,1.65])s.add(mesh(new RoundedBoxGeometry(5,.6,.16,4,.06),w,[0,-2.5,z]));for(const x of [-2.45,2.45])s.add(mesh(new RoundedBoxGeometry(.16,.6,3.4,4,.06),w,[x,-2.5,0]));
    [[-1.4,-2.5,-.7,.3],[.2,-2.5,-.8,-.4],[1.5,-2.48,-.5,.2],[-1.2,-2.42,.5,-.25],[.4,-2.38,.4,.5],[1.4,-2.36,.7,-.15],[-.2,-2.25,.1,.1]].forEach(([x,y,z,r],i)=>s.add(plate([x,y,z],[-PI/2,0,r],.68,i%3?RED:YEL)));
    const a=horse();a.position.set(-1.05,1.75,.1);a.rotation.y=.2;a.scale.setScalar(.95);s.add(a);const b=horse();b.position.set(1.15,.5,.3);b.rotation.y=-.2;b.scale.setScalar(.95);s.add(b);
    s.add(plate([-1.05,.42,.45],[-.1,.15,.09],.78,YEL),plate([-.95,-.32,.3],[-.05,.1,-.13],.74),plate([1.15,-.83,.7],[-.1,-.15,-.07],.78));return [[0,2.6,13],[0,-.25,0]];}
};
window.shot=k=>{const s=new T.Scene();s.add(new T.HemisphereLight(0xffffff,0x8890a8,1.8));const l=new T.DirectionalLight(0xffffff,2.3);l.position.set(-4,8,9);l.castShadow=true;l.shadow.mapSize.set(2048,2048);Object.assign(l.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:1,far:30});l.shadow.radius=6;l.shadow.bias=-.0006;l.shadow.normalBias=.03;s.add(l);
  const [p,t]=SCENES[k](s),c=new T.PerspectiveCamera(31,900/1160,.1,60);c.position.set(...p);c.lookAt(...t);R.render(s,c);return document.getElementById('c').toDataURL('image/png');};
await document.fonts.load('900 116px "Noto Sans JP"','お題');window.ready=Object.keys(SCENES);
</script>`;
const srv=http.createServer((q,r)=>q.url==='/'?(r.writeHead(200,{'content-type':'text/html; charset=utf-8'}),r.end(PAGE)):fs.readFile(path.join(ROOT,q.url),(e,d)=>{r.writeHead(e?404:200,{'content-type':'text/javascript'});r.end(d);}));
(async()=>{
  fs.mkdirSync(OUT,{recursive:true});await new Promise(r=>srv.listen(0,r));
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage();p.on('pageerror',e=>console.error(e.message));
  await p.goto('http://localhost:'+srv.address().port+'/');await p.waitForFunction(()=>window.ready);if(!await p.evaluate(()=>[...document.fonts].some(f=>f.status==='loaded')))console.error('書体を読み込めていません');
  const names=await p.evaluate(()=>ready);
  for(const k of names)fs.writeFileSync(path.join(TMP,k+'.png'),Buffer.from((await p.evaluate(k=>shot(k),k)).split(',')[1],'base64'));
  await b.close();srv.close();
  execFileSync('python3',['-c',"import sys\nfrom PIL import Image\nfor n in sys.argv[3:]: Image.open(f'{sys.argv[1]}/{n}.png').save(f'{sys.argv[2]}/{n}.webp',quality=86,method=6)",TMP,OUT,...names]);
  fs.rmSync(TMP,{recursive:true});console.log(names.join(' '));
})();
