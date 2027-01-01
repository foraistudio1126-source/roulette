/* 磁遊のポップ。形の違う磁石がつぶれて伸びながら跳ね回り、型ごとに形の違う札がくるっとめくれる。
   衝撃波は波打つ輪、火花は紙吹雪。明るい画面なので、光は足さずに色の面で見せる */
import {T,drop,TAU,cl,mix,out,back as over,rnd,put,mark,tex,flat,rr,sheet,slab,facing,FONT,NAME} from '../kit/kit.js';
import {R,TN,OVER,VEIL,ICON,lights,grains} from './parts.js';
const DARK='#3b0906',CREAM='#fff8f7',W=2.3,H=1.12;
const FACE={atari:['#ffd34f',DARK,'#c9962a'],futsuu:[CREAM,DARK,'#dcb3ad'],hazure:['#7a6361',CREAM,'#54413f']};
const KIND={limit:['#a2416f','#752b4f',.2],clear:['#2f7355','#1f523b',.56],time:['#485c92','#33436e',.36]}; // 型の [色, 側面, 角の丸み]
const COLOR=['#ff8f80','#9db8ff','#ffd34f','#8fdba4','#fff8f7','#d3b0ff'],SIDE=['#c9574a','#5f7dcc','#c9962a','#4c9c64','#d8a9a2','#9870cf'],FORM=[['cookie',1.7],['clover',1.62],['sunny',1.74],['pentagon',1.76],['gem',1.72],['softburst',1.8]];
const PARTY=['#ffd34f',CREAM,'#8fa9ee','#e2675b','#7cc994'];
/* design.js の形（M C L Z の絶対座標）を three の形にする。中心が原点、大きいほうの辺が 1 */
function shape(name,z=1){const [w,h,d]=window.TVDesign.SHAPES[name],k=z/Math.max(w,h),s=new T.Shape();
  for(const m of d.matchAll(/([MCLZ])([^MCLZ]*)/g)){const v=(m[2].match(/-?[\d.]+/g)||[]).map((n,i)=>i%2?-(n-h/2)*k:(n-w/2)*k);
    if(m[1]==='M')s.moveTo(v[0],v[1]);else if(m[1]==='L')for(let i=0;i<v.length;i+=2)s.lineTo(v[i],v[i+1]);else if(m[1]==='C')for(let i=0;i<v.length;i+=6)s.bezierCurveTo(...v.slice(i,i+6));}
  return s;}
export default function(cam){
  const S=new T.Scene();
  /* 背景の大きな形。カメラの正面の奥に置く */
  const far=(n,s,c,x,y,i)=>{const o=new T.Mesh(new T.ShapeGeometry(shape(n),20),flat(c,{depthWrite:false}));o.scale.setScalar(s);o.position.copy(facing(cam,x,y,30-i*.01));o.quaternion.copy(cam.quaternion);o.renderOrder=-9+i;S.add(o);return o;};
  const bg=[['softburst',27,'#ffc2ba',0,0,.03],['clover',7.4,'#b7c9ff',-15.4,7,-.05],['sunny',7,'#ffdf8c',15.6,7,.06],['pentagon',6.6,'#b9ecc4',15.8,-7.4,-.04],['cookie',7,'#ffa79b',-15.8,-7.4,.05]].map(([n,s,c,x,y,v],i)=>({o:far(n,s,c,x,y,i),v}));
  const rip=[[38,'#ffe9e6'],[32,'#ffdcd7'],[26.5,'#ffcdc6'],[21,'#ffbdb5'],[15,CREAM]].map(([s,c],i)=>far('cookie',s,c,0,0,i));
  const dress=k=>{
    bg.forEach(({o})=>{o.visible=k==='shapes'});rip.forEach(o=>{o.visible=k==='cookie'});
    if(k==='poles')drop(g=>{const y=520;g.fillStyle='#c3d3ff';g.fillRect(0,0,1920,1080);g.beginPath();g.moveTo(0,0);g.lineTo(0,y);for(let x=0,s=-1;x<1920;x+=120,s=-s)g.quadraticCurveTo(x+60,y+64*s,x+120,y);g.lineTo(1920,0);g.fillStyle='#ffc2ba';g.fill();},'#ffc2ba');
    else drop(null,{cookie:'#fff0ee',none:'#ffe2de'}[k]);
  };
  /* 盤：角の丸い、厚みのあるトレー */
  const lay=(g,m,y,z=-.35)=>{const o=new T.Mesh(g,m);o.rotation.x=-TAU/4;o.position.set(0,y,z);S.add(o);return o;},rim=rr(17.1,9.9,1.1);rim.holes.push(rr(16.2,9,.72));
  const floorM=flat('#8f4a42',{...OVER,opacity:.22});lay(new T.ShapeGeometry(rr(17.3,10,1.15),24),floorM,-.2,.1).renderOrder=-1;
  lay(slab(rr(16.9,9.7,1.05),.3,0),[flat('#ffb3a8'),flat('#d9766a')],.03);lay(slab(rim,.42,0),[flat(CREAM),flat('#e9a79e')],.06);
  /* まん中の N と S。境目が波打つ。磁力反転では、この板ごと裏返る */
  const strip=lay(new T.PlaneGeometry(15.8,3.86),flat('#fff',{transparent:true,map:tex(1536,376,g=>{g.beginPath();g.roundRect(0,0,1536,376,70);g.clip();g.fillStyle='#7f9cf0';g.fillRect(0,0,1536,376);const y=188;g.beginPath();g.moveTo(0,0);g.lineTo(0,y);for(let x=0,s=-1;x<1536;x+=64,s=-s)g.quadraticCurveTo(x+32,y+34*s,x+64,y);g.lineTo(1536,0);g.fillStyle='#f2776a';g.fill();})}),.19,-.4);
  /* 磁石。土台の形だけが回り、名前は読めるまま */
  const bodies=FORM.map(([n,s])=>[slab(shape(n,s),.3,0),new T.ShapeGeometry(shape(n,s*1.12),24)]),nameG=new T.PlaneGeometry(1.5,1.5),shadeM=flat('#8f4a42',{...OVER,opacity:.22});
  function puck(name,i){
    const o=new T.Group(),sq=new T.Group(),[g,l]=bodies[i],m=[flat(COLOR[i]),flat(SIDE[i])],b=new T.Mesh(g,m),line=new T.Mesh(l,flat(CREAM)),sh=new T.Mesh(l,shadeM);
    if(i===4)line.material.color.set('#8f4a42');
    const f=new T.Mesh(nameG,flat('#fff',{transparent:true,map:tex(384,384,g=>{g.translate(192,196);put(g,name,300,220,150,DARK,true)})}));
    for(const [x,y] of [[line,-.12],[b,.02],[f,.18]]){x.rotation.x=-TAU/4;x.position.y=y;sq.add(x)}sh.rotation.x=-TAU/4;sh.position.set(.12,-.15,.2);o.add(sh,sq);S.add(o);
    let a=rnd(0,TAU);
    o.tick=({clock,dt=1/60,v,on,fin})=>{a+=dt*(v?1+v*.22:on==null?.5:.25);b.rotation.z=line.rotation.z=sh.rotation.z=i%2?a:-a;
      const k=on!=null&&on<.7?Math.exp(-on*6)*Math.sin(on*34)*.3:v?Math.sin(clock*17+i)*.05:Math.sin(clock*3+i)*.02;sq.scale.set(1+k,1,1-k);sh.visible=!fin;};
    o.free=()=>{f.material.map.dispose();[...m,line.material,f.material].forEach(x=>x.dispose());o.removeFromParent()};return o;}
  /* 札。形は型ごとに変える */
  const forms={},form=r=>forms[r]??=[slab(rr(W,H,r),.2,0),sheet(rr(W,H,r),W,H)],backs={},look=x=>KIND[x.kind]||['#7a4f94','#59376e',.3];
  const back=x=>backs[x.kind+x.genre]??=tex(704,343,g=>{g.fillStyle=look(x)[0];g.fillRect(0,0,704,343);g.strokeStyle=CREAM;g.lineCap=g.lineJoin='round';g.save();g.translate(132,172);g.lineWidth=17;ICON[x.kind]?.(g);g.restore();g.translate(410,176);put(g,x.genre,420,230,150,CREAM);});
  const front=x=>tex(704,343,g=>{const [bg,fg]=FACE[x.type],s=`${NAME[x.type]}・${x.genre}`;g.fillStyle=bg;g.fillRect(0,0,704,343);
    let f=44;g.font=`900 ${f}px ${FONT}`;const n=g.measureText(s).width;if(n>440)g.font=`900 ${f*=440/n}px ${FONT}`;const tw=Math.min(n,440);g.fillStyle=fg;g.textAlign='left';g.textBaseline='middle';g.fillText(s,(704-tw)/2+28,289);mark(g,x.type,(704-tw)/2-2,287,18,fg);
    g.translate(352,140);put(g,x.text,600,210,146,fg);});
  function card(x){
    const o=new T.Group(),[c,side,r]=look(x),[g,face]=form(r),m=[flat(FACE[x.type][0]),flat(FACE[x.type][2])],b=new T.Mesh(g,m),f=new T.Mesh(face,flat('#fff',{map:front(x)})),k=new T.Mesh(face,flat('#fff',{map:back(x)}));
    f.position.z=.105;k.position.z=-.105;k.rotation.x=TAU/2;o.add(b,f,k);S.add(o);const all=[...m,f.material,k.material],white=new T.Color(CREAM);let shut=null;
    /* 伏せている間は、側面も型の色にする */
    o.face=open=>{if(open===shut)return;shut=open;m[1].color.set(open?FACE[x.type][2]:side);m[0].color.set(open?FACE[x.type][0]:c)};o.face(false);
    o.dim=()=>{};o.free=()=>{f.material.map.dispose();all.forEach(m=>m.dispose());o.removeFromParent()};return o;}
  /* 波打つ輪と、弾ける星形。星は、名前やお題を隠さないように磁石と札の下に出す */
  const wave=shape('cookie',2),hole=shape('cookie',1.72);wave.holes.push(hole);
  const L=lights(S,{ring:[new T.ShapeGeometry(wave,24),()=>flat('#fff',OVER)],flare:[new T.ShapeGeometry(shape('softburst',2),24),()=>flat('#fff',OVER)],spin:TAU,y:[.5,.3],grow:u=>over(cl(u/.55))*(1-cl((u-.6)/.4)*.35),fade:u=>1-cl((u-.45)/.55)}),{ring,flare}=L;
  const B=grains(S,[new T.CircleGeometry(.1,14).rotateX(-TAU/4),new T.PlaneGeometry(.17,.17).rotateX(-TAU/4),new T.ShapeGeometry(shape('sunny',.26)).rotateX(-TAU/4)],{n:420,white:CREAM,mat:()=>flat('#fff',{side:T.DoubleSide})}),{bit,spray}=B;
  const FX={
    charge(){for(let i=0;i<2;i++){const a=rnd(0,TAU),r=rnd(3.5,7.5),v=r/.42;bit(Math.cos(a)*r,.6,-.4+Math.sin(a)*r*.5,-Math.cos(a)*v,rnd(0,2),-Math.sin(a)*v*.5,PARTY[i],.42,rnd(.7,1.2),3);}},
    go({n}){flare(0,-.4,CREAM,2.7,.4,1);for(let i=0;i<n;i++)spray(0,-.4,PARTY,22,24,1.5)},
    snap({x,z,i}){ring(x,z,COLOR[i],R,1.55,.4,.8);spray(x,z,COLOR[i],10,8,1.1)},
    aim({x,z,i}){ring(x,z,COLOR[i],2.4,R,.35,1)},
    rob({x,z,i,v,s}){flare(x,z,CREAM,2.9,.42,1);ring(x,z,COLOR[i],R,4.6,.6,1);ring(x,z,CREAM,R,3.4,.5,1);spray(x,z,COLOR[v],42,20,1.6,Math.atan2(z<0?.5:-.5,-s),1.5);spray(x,z,PARTY,26,12,1.4)},
    flip({x,z}){ring(0,-.4,'#f2776a',1,10,.7,.8);ring(0,-.4,'#7f9cf0',1,7.6,.7,.9);ring(x,z,CREAM,2.8,1.2,.3,1)},
    hit({x,z,dir}){flare(x,z,CREAM,3.5,.48,1);ring(x,z,'#ffd34f',1,5.2,.7,1);ring(x,z,CREAM,1,4.2,.55,1);ring(x,z,'#7f9cf0',1,6.2,.8,.9);spray(x,z,PARTY,46,15,1.6);spray(x,z,'#7a6361',36,19,1.6,dir,2.2)},
    fly({x,y,z,s}){bit(x+rnd(-.8,.8),y,z+rnd(-.5,.5),-s*rnd(2,7),rnd(-1,2),rnd(-2,2),PARTY[Math.floor(rnd(0,5))],.6,1.3,7)},
    open({x,z,type,big}){if(type==='hazure')return;if(type==='atari'){flare(x,z,'#ffd34f',big?2.7:1.9,.5,1);if(big)ring(x,z,CREAM,1,2.9,.6,1);spray(x,z,PARTY,big?50:34,big?15:11,big?1.7:1.4)}else spray(x,z,CREAM,12,8,1.1)},
    clash({x,z,i,j}){flare(x,z,CREAM,1.15,.3,1);spray(x,z,COLOR[i],7,10,1.2);spray(x,z,COLOR[j],7,10,1.2)}
  };
  /* 磁石のうしろに残る、小さくなっていく丸 */
  const dotG=new T.CircleGeometry(1,28);
  const trail=i=>{const m=new T.Group(),mt=flat(COLOR[i],{...OVER,opacity:.62}),l=Array.from({length:8},(_,k)=>{const o=new T.Mesh(dotG,mt);o.rotation.x=-TAU/4;o.scale.setScalar(R*.62*(1-k/8)**.8);m.add(o);return o;});S.add(m);
    return {m,free(){mt.dispose();m.removeFromParent()},set(h,y){l.forEach((o,k)=>{const p=h[Math.min(h.length-1,3+k*Math.floor((TN-3)/8))];o.position.set(p[0],y,p[1])})}};};
  /* 結果の前に落ちる幕と、その上でゆっくり回る大きな花 */
  const veil=new T.Mesh(new T.PlaneGeometry(60,40),flat(DARK,{...VEIL,opacity:0}));veil.position.copy(facing(cam,0,0,12.8));veil.quaternion.copy(cam.quaternion);veil.renderOrder=5;S.add(veil);
  const flower=new T.Mesh(new T.ShapeGeometry(shape('softburst'),24),flat('#ff8f80',{depthWrite:false,depthTest:false}));flower.position.copy(facing(cam,0,0,12.7));flower.renderOrder=6;S.add(flower);
  return {S,COLOR,puck,card,trail,dress,fx:(k,o)=>FX[k](o),reset(){L.clear();B.clear()},
    frame({t,clock,dt,run,turn,load,boom,surge,fin,win,K,P}){
      bg.forEach(({o,v})=>{o.quaternion.copy(cam.quaternion);o.rotateZ(clock*v);});rip.forEach((o,i)=>{o.quaternion.copy(cam.quaternion);o.rotateZ(i*TAU/24+clock*.05);});
      const pole=Math.cos(turn);strip.scale.y=(Math.abs(pole)<.02?.02:pole)*(1+surge*.05);strip.scale.x=1+boom*.012;strip.material.opacity=1-fin;floorM.opacity=.22*(1-fin);
      P.forEach(c=>c.o.face(run&&c.open!=null&&t>c.open+.2));
      veil.material.opacity=.78*fin;flower.visible=fin>.02;flower.material.color.set(win?'#d9971c':'#c4584c');flower.scale.setScalar(Math.max(.01,11.6*over(fin)));flower.quaternion.copy(cam.quaternion);flower.rotateZ(clock*.12);
      const up=fin>.02,raise=(o,v)=>o.traverse(m=>{m.renderOrder=v});K.forEach(k=>raise(k.o,up?8:0));P.forEach(c=>raise(c.o,up&&c.goal?8:0));
      L.frame(dt,1-fin);B.frame(dt,1-fin);
    }};
}
