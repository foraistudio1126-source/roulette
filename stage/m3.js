/* 磁台のポップ。色と形の違う札を、弾む磁石が拾い上げる。あたりは紙吹雪、結果は大きな花の形 */
import {$,T,drop,TAU,cl,mix,back,rnd,any,put,mark,tex,flat,rr,sheet,slab,facing,FONT,NAME} from '../kit/kit.js';
import {card,light,ARC,hang} from './parts.js';
import {shape} from '../float/m3.js';
const DARK='#3b0906',CREAM='#fff8f7';
const FACE={atari:['#ffd34f',DARK,'#c9962a'],futsuu:[CREAM,DARK,'#dcb3ad'],hazure:['#7a6361','#fff8f7','#54413f']},GENRE=[['#485c92','#33436e'],['#7a4f94','#59376e'],['#2f7355','#1f523b'],['#a2416f','#752b4f'],['#9a4a1e','#6e3312'],['#5d5a66','#413f49']];
const NAMES=['#ffd968','#c3d3ff','#b9ecc4','#fff8f7','#ffc2ba','#e6ccff']; // 名前の札の色
export default function(){
  const S=new T.Scene(),cam=new T.PerspectiveCamera(34,16/9,.1,80);cam.position.set(0,8.6,14.6);cam.lookAt(0,2.35,0);cam.updateMatrixWorld();
  /* 背景の大きな形。カメラの正面の奥に置く */
  const put2d=(n,s,c,x,y,i)=>{const o=new T.Mesh(new T.ShapeGeometry(shape(n),20),flat(c,{depthWrite:false}));o.scale.setScalar(s);o.position.copy(facing(cam,x,y,30-i*.01));o.quaternion.copy(cam.quaternion);o.renderOrder=-9+i;S.add(o);return o;};
  const bg=[['softburst',22,'#ffc2ba',0,2.4,.03],['clover',6.8,'#b7c9ff',-14.6,5.6,-.05],['sunny',6,'#ffdf8c',14.6,5.4,.06],['pentagon',5.4,'#b9ecc4',14.4,-6.4,-.04],['cookie',6,'#ffa79b',-14.6,-6.2,.05]].map(([n,s,c,x,y,v],i)=>({o:put2d(n,s,c,x,y,i),v}));
  const rip=[[31,'#ffe9e6'],[25,'#ffdcd7'],[19.4,'#ffcdc6'],[14,'#ffbdb5'],[9,'#fff8f7']].map(([s,c],i)=>put2d('cookie',s,c,0,1.6,i));
  /* 結果の前に落ちる幕。明るい画面なので、暗くするかわりに濃い色を重ねる */
  const veil=new T.Mesh(new T.PlaneGeometry(60,40),flat(DARK,{transparent:true,opacity:0,depthWrite:false}));veil.position.copy(facing(cam,0,0,29));veil.quaternion.copy(cam.quaternion);veil.renderOrder=-3;S.add(veil);
  const dress=k=>{
    bg.forEach(({o})=>{o.visible=k==='shapes'});rip.forEach(o=>{o.visible=k==='cookie'});
    if(k==='poles')drop(g=>{const y=560;g.fillStyle='#c3d3ff';g.fillRect(0,0,1920,1080);g.beginPath();g.moveTo(0,0);g.lineTo(0,y);for(let x=0,s=-1;x<1920;x+=120,s=-s)g.quadraticCurveTo(x+60,y+64*s,x+120,y);g.lineTo(1920,0);g.fillStyle='#ffc2ba';g.fill();},'#ffc2ba');
    else drop(null,{cookie:'#fff0ee',none:'#ffe2de'}[k]);
  };
  /* 台：角の丸い、厚みのあるトレー */
  const box=new T.Group();S.add(box);
  const lay=(g,m,y)=>{const o=new T.Mesh(g,m);o.rotation.x=-TAU/4;o.position.y=y;box.add(o);return o;},rim=rr(14.6,6.1,1);rim.holes.push(rr(13.7,5.2,.62));
  const sh=lay(new T.ShapeGeometry(rr(14.9,6.3,1.1),24),flat('#8f4a42',{transparent:true,opacity:.2,depthWrite:false}),-.04);sh.position.z=.35;
  lay(slab(rr(14.4,5.9,.95),.16,0),[flat('#ff9d90'),flat('#d9766a')],.05);lay(slab(rim,.7,0),[flat(CREAM),flat('#e9a79e')],.38);
  /* 磁石 */
  const GA=new T.ExtrudeGeometry(ARC(),{depth:.6,bevelEnabled:false,curveSegments:48});GA.translate(0,0,-.3);
  const GT=slab(rr(.62,.44,.1),.66,0),GP=slab(rr(2.34,.92,.46),.16,0),GN=sheet(rr(2.34,.92,.46),2.34,.92),GC=new T.CylinderGeometry(.07,.07,14,12),red=[flat('#c4473d'),flat('#8c2d26')],tip=[flat(CREAM),flat('#d8b7b2')],rope=flat('#8f4a42');
  function magnet(name,i){
    const c=NAMES[i%NAMES.length],side=flat(new T.Color(c).multiplyScalar(.72)),front=flat(c),f=new T.Mesh(GN,flat('#fff',{map:tex(702,276,g=>{g.fillStyle=c;g.fillRect(0,0,702,276);g.translate(351,140);put(g,name,590,216,170,DARK)})})),at=(m,x,y,z)=>{m.position.set(x,y,z);return m;};
    const o=hang([new T.Mesh(GA,red),at(new T.Mesh(GT,tip),-.725,-.92,0),at(new T.Mesh(GT,tip),.725,-.92,0)],[at(new T.Mesh(GP,[front,side]),0,.28,.4),at(f,0,.28,.485)],[at(new T.Mesh(GC,rope),0,8,0)]);
    o.free=()=>{f.material.map.dispose();[f.material,side,front].forEach(m=>m.dispose());o.removeFromParent()};return o;}
  const waves=[...Array(6)].map(()=>{const m=new T.Mesh(new T.TorusGeometry(1,.05,8,64),flat(CREAM,{transparent:true,depthWrite:false}));m.rotation.x=TAU/4;m.visible=false;S.add(m);return m;});
  /* 札。形はプレートごとに変える */
  const w=2.3,h=1.12,FORM=[.2,.56,.36,.12,.46,.28].map(r=>[slab(rr(w,h,r),.24,0),sheet(rr(w,h,r),w,h),new T.ShapeGeometry(rr(w+.2,h+.2,r+.1),24)]);let backs=[];
  const deck=names=>{backs.forEach(t=>t.dispose());backs=names.map((name,k)=>tex(704,343,g=>{g.fillStyle=GENRE[k%GENRE.length][0];g.fillRect(0,0,704,343);g.translate(352,176);put(g,name,540,240,166,CREAM);}));};
  const front=x=>tex(704,343,g=>{const [bg,fg]=FACE[x.type],s=`${NAME[x.type]}・${x.genre}`;g.fillStyle=bg;g.fillRect(0,0,704,343);
    let f=44;g.font=`900 ${f}px ${FONT}`;const n=g.measureText(s).width;if(n>440)g.font=`900 ${f*=440/n}px ${FONT}`;const tw=Math.min(n,440);g.fillStyle=fg;g.textAlign='left';g.textBaseline='middle';g.fillText(s,(704-tw)/2+28,289);mark(g,x.type,(704-tw)/2-2,287,18,fg);
    g.translate(352,140);put(g,x.text,600,210,146,fg);});
  const tile=k=>{const [b,face,out]=FORM[k%FORM.length];return card({body:b,skin:()=>GENRE[k%GENRE.length].map(c=>flat(c)),side:(x,i)=>FACE[x.type][i?2:0],face,z:.125,back:backs[k],front,halo:()=>new T.Mesh(out,flat('#e8920c',{transparent:true,opacity:0}))});};
  /* 上のライト：紙のかさ。明るい背景でも見えるように、光は加算せず、色の帯で見せる */
  const LIGHT={idle:['#fffdf5',.6],atari:['#ffc814',1.15],futsuu:['#ffffff',.95],hazure:['#8a93bd',.8],off:['#ffffff',0]};
  const cone=tex(256,512,g=>{g.beginPath();g.moveTo(104,0);g.lineTo(152,0);g.lineTo(246,512);g.lineTo(10,512);g.closePath();const q=g.createLinearGradient(0,0,0,512);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.55,'rgba(255,255,255,.55)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fill();});
  const shade=new T.LatheGeometry([[.16,.3],[.22,.24],[.5,-.16],[.52,-.2]].map(p=>new T.Vector2(...p)),40),shadeM=flat(DARK,{side:T.DoubleSide}),bulbG=new T.CircleGeometry(.47,40);
  function lamp(){const head=new T.Group(),bulb=new T.Mesh(bulbG,flat('#fff'));bulb.rotation.x=TAU/4;bulb.position.y=-.2;head.add(new T.Mesh(shade,shadeM),bulb);head.rotation.x=-.75;
    return light(S,{head,bulb,from:LIGHT.idle,glow:0,haze:.62,map:cone,mat:map=>flat('#fff',{map,transparent:true,depthWrite:false})});}
  /* 結果の花。その人のいちばん良い種別の色で、名前の後ろに咲く */
  const flowers=[...Array(6)].map((_,i)=>{const o=new T.Mesh(new T.ShapeGeometry(shape(i%2?'sunny':'softburst'),24),flat('#ffd34f'));o.visible=false;S.add(o);return o;});
  /* 紙吹雪 */
  const bits=[],bitG=[new T.CircleGeometry(.1,14),new T.ShapeGeometry(shape('sunny')).scale(.26,.26,1),new T.PlaneGeometry(.16,.16)],bitC=['#ffd34f',CREAM,'#8fa9ee','#e2675b','#7cc994'].map(c=>flat(c,{side:T.DoubleSide}));
  const burst=(p,n,v)=>{for(let i=0;i<n&&bits.length<240;i++){const a=rnd(0,TAU),o=new T.Mesh(any(bitG),any(bitC));o.position.copy(p);S.add(o);bits.push({o,v:new T.Vector3(Math.cos(a)*rnd(.3,1)*v,rnd(.2,1.2)*v,rnd(-.2,.5)*v),r:rnd(-9,9),l:rnd(.6,1.2)});}};
  return {S,cam,box,waves,LIGHT,DIM:['#ffffff',.15],tone:{dark:.7,base:.92,max:.1,low:.5},dress,deck,tile,magnet,lamp,
    room(house){veil.material.opacity=.62*cl((.5-house)/.34);},
    reset(){bits.splice(0).forEach(b=>S.remove(b.o));flowers.forEach(f=>{f.visible=false});},
    fx(kind,p,x){if(kind==='snap'){if(x.type==='atari')burst(p,9,3.4);}else burst(p,{clash:12,up:20,land:5,win:x.type==='atari'?14:3}[kind],{clash:4,up:5,land:2.4,win:5.5}[kind]);},
    frame({t,clock,dt,run,fin,bang,L,M}){
      bg.forEach(({o,v})=>{o.quaternion.copy(cam.quaternion);o.rotateZ(clock*v);});rip.forEach((o,i)=>{o.quaternion.copy(cam.quaternion);o.rotateZ(i*TAU/24+clock*.05);});
      flowers.forEach((f,i)=>{const m=M[i];f.visible=!!m&&bang!=null&&fin>0;if(!f.visible)return;f.position.copy(facing(cam,0,0,11.9));const q=m.o.position;f.position.set(q.x*1.075,q.y,q.z).add(facing(cam,0,0,1.6).sub(cam.position));f.quaternion.copy(cam.quaternion);f.rotateZ(clock*.4*(i%2?-1:1));f.scale.setScalar(Math.max(.01,Math.min(3.3,11.5/M.length*1.12)*back(cl(bang/.5))));f.material.color.set(L[i].c);});
      for(let i=bits.length;i--;){const b=bits[i];b.v.y-=12*dt;b.v.multiplyScalar(1-1.2*dt);b.o.position.addScaledVector(b.v,dt);b.o.rotation.x+=b.r*dt;b.o.rotation.z+=b.r*.7*dt;if((b.l-=dt)<0){S.remove(b.o);bits.splice(i,1);}}
    }};
}
