/* 磁台のシンプル。暗い舞台に、赤と青の磁石と、細い光の線だけ。陰影をつけず、札は種別の色そのもので見せる */
import {$,T,drop,TAU,cl,mix,put,mark,tex,flat,rr,sheet,slab,FONT,RED,BLUE,NAME} from '../kit/kit.js';
import {add,card,light,spark,ARC,hang} from './parts.js';
const INK='#0a0b12',DARK='#1a1d29',EDGE='#6d7387';
/* 種別の色 [地, 文字] と、ジャンルの線の色。黄・赤・磁石の青は使わない */
const FACE={atari:['#ffd600',INK],futsuu:['#ffffff',INK],hazure:['#41444f','#ffffff']},GENRE=['#8fb4ff','#c99bff','#5fd6c3','#ff9ccb','#ffab6b','#b7c0d6'];
export default function(){
  const S=new T.Scene(),cam=new T.PerspectiveCamera(34,16/9,.1,80);cam.position.set(0,8.6,14.6);cam.lookAt(0,2.35,0);
  /* 台：細い線で囲んだ、暗いガラスの板 */
  const box=new T.Group(),W=14.2,DZ=5.7,flatten=o=>{o.rotation.x=-TAU/4;box.add(o);return o;},frame=(w,d,r,k)=>{const s=rr(w,d,r);s.holes.push(rr(w-k,d-k,r-k/2));return s;};S.add(box);
  flatten(new T.Mesh(slab(rr(W,DZ,.62),.16,0),[flat('#0e111b'),flat('#2b3042')])).position.y=.02;
  const line=flatten(new T.Mesh(new T.ShapeGeometry(frame(W,DZ,.62,.07),32),flat(EDGE)));line.position.y=.115;
  const glass=flatten(new T.Mesh(new T.ShapeGeometry(rr(W-.9,DZ-.9,.4),24),flat('#151927')));glass.position.y=.112;
  /* 磁石：左が N（赤）、右が S（青） */
  const part=h=>{const g=new T.ExtrudeGeometry(ARC(h),{depth:.5,bevelEnabled:false,curveSegments:64});g.translate(0,0,-.25);return g;},GL=part(-1),GR=part(1),GT=new T.BoxGeometry(.55,.36,.5),GP=slab(rr(2.24,.84,.42),.12,0),GN=sheet(rr(2.24,.84,.42),2.24,.84),GE=sheet(rr(2.3,.9,.45),2.3,.9),GC=new T.CylinderGeometry(.022,.022,14,8);
  const red=[flat(RED),flat('#c9282c')],blue=[flat(BLUE),flat('#0069c2')],tipS=flat('#aeb4c6'),letter=(c,color)=>[tipS,tipS,tipS,tipS,flat('#fff',{map:tex(128,84,g=>{g.fillStyle='#fff';g.fillRect(0,0,128,84);g.font=`900 66px ${FONT}`;g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.fillText(c,64,45);})}),tipS],tipN=letter('N','#c9282c'),tipZ=letter('S','#0069c2'),wire=flat(EDGE),pill=[flat(DARK),flat('#0b0d14')],rim=flat(EDGE);
  function magnet(name){
    const f=new T.Mesh(GN,flat('#fff',{map:tex(672,252,g=>{g.fillStyle=DARK;g.fillRect(0,0,672,252);g.translate(336,128);put(g,name,570,200,160,'#fff')})})),at=(m,x,y,z)=>{m.position.set(x,y,z);return m;};
    const o=hang([new T.Mesh(GL,red),new T.Mesh(GR,blue),at(new T.Mesh(GT,tipN),-.725,-.93,0),at(new T.Mesh(GT,tipZ),.725,-.93,0)],[at(new T.Mesh(GP,pill),0,.28,.34),at(new T.Mesh(GE,rim),0,.28,.405),at(f,0,.28,.41)],[at(new T.Mesh(GC,wire),0,8,0)]);
    o.free=()=>{f.material.map.dispose();f.material.dispose();o.removeFromParent()};return o;}
  /* 磁石の下に広がる磁力線。N から S へ、赤から青に変わる */
  const loop=(()=>{const v=(x,y)=>new T.Vector3(x,y,0),g=new T.TubeGeometry(new T.CubicBezierCurve3(v(-.72,.5),v(-1.25,-.75),v(1.25,-.75),v(.72,.5)),48,.026,6),p=g.attributes.position,a=new T.Color('#ff6a6c'),b=new T.Color('#3fabff'),c=[];
    for(let i=0;i<p.count;i++){const k=a.clone().lerp(b,cl(p.getX(i)/1.7+.5));c.push(k.r,k.g,k.b);}return g.setAttribute('color',new T.Float32BufferAttribute(c,3));})();
  const waves=[...Array(6)].map(()=>{const m=new T.Mesh(loop,flat('#fff',{vertexColors:true,transparent:true,depthWrite:false}));m.visible=false;S.add(m);return m;});
  /* 札 */
  const w=2.3,h=1.12,PB=slab(rr(w,h,.25),.1,0),PF=sheet(rr(w,h,.25),w,h),ring=new T.ShapeGeometry(frame(w+.2,h+.2,.35,.12),24);let backs=[];
  const deck=names=>{backs.forEach(t=>t.dispose());backs=names.map((name,k)=>tex(704,343,g=>{const c=GENRE[k%GENRE.length];g.fillStyle=DARK;g.fillRect(0,0,704,343);g.strokeStyle=c;g.lineWidth=12;g.beginPath();g.roundRect(16,16,672,311,62);g.stroke();g.translate(352,177);put(g,name,570,240,160,c);}));};
  const front=x=>tex(704,343,g=>{const [bg,fg]=FACE[x.type],s=`${NAME[x.type]}・${x.genre}`;g.fillStyle=bg;g.fillRect(0,0,704,343);
    let f=44;g.font=`700 ${f}px ${FONT}`;const n=g.measureText(s).width;if(n>520)g.font=`700 ${f*=520/n}px ${FONT}`;const tw=Math.min(n,520);g.fillStyle=fg;g.textAlign='left';g.textBaseline='middle';g.fillText(s,(704-tw)/2+28,290);mark(g,x.type,(704-tw)/2-2,288,18,fg);
    g.translate(352,141);put(g,x.text,620,214,146,fg);});
  const tile=k=>card({body:PB,skin:()=>[flat(DARK),flat('#3b4156')],side:(x,i)=>i?{atari:'#b89a00',futsuu:'#9aa0b4',hazure:'#24262e'}[x.type]:FACE[x.type][0],face:PF,z:.055,back:backs[k],front,halo:()=>new T.Mesh(ring,flat('#ffd600',{transparent:true,opacity:0,depthWrite:false}))});
  /* 上のライト：横に細長い光。当たる所には、丸い光だまり */
  const LIGHT={idle:['#ffffff',.42],atari:['#ffd600',1.1],futsuu:['#ffffff',.8],hazure:['#7d84a0',.4],off:['#ffffff',0]},barG=new T.ShapeGeometry(rr(1.15,.13,.065),16),poolG=new T.PlaneGeometry(3.6,2.7),pools=[];
  function lamp(){
    const head=new T.Group(),bulb=new T.Mesh(barG,flat('#fff'));bulb.position.set(0,-.14,.1);head.add(bulb);const L=light(S,{head,bulb,from:LIGHT.idle,glow:.55,haze:.34}),free=L.free;
    L.pool=new T.Mesh(poolG,add(spark));flatten(L.pool).position.set(0,.13,.7);pools.push(L.pool);L.free=()=>{L.pool.material.dispose();L.pool.removeFromParent();free();};return L;}
  const dress=k=>drop(k==='none'?null:g=>{const c=document.createElement('canvas'),Q=window.TVBack;Q.paint(c,k);g.drawImage(c,0,0);if(k==='dust')g.drawImage(Q.dust(),960-1500,400-1500,3000,3000);},k==='none'?'':INK);
  return {S,cam,box,waves,LIGHT,DIM:['#ffffff',.1],tone:{dark:.3,base:.72,max:.34,low:.25},dress,deck,tile,magnet,lamp,
    room(house){$('drop').style.opacity=mix(.3,1,cl(house/.62));},
    frame({L}){L.forEach(l=>{l.pool.position.x=l.x;l.pool.material.color.copy(l.c);l.pool.material.opacity=cl(l.v*.36);});}};
}
