/* 磁遊のシンプル。暗い盤に、細い針を敷き詰める。針は磁石の動きに合わせて向きを変え、磁力反転では全部が一斉に裏返る。
   陰影をつけず、札は種別の色そのもので見せる */
import {$,T,drop,TAU,cl,mix,rnd,any,put,mark,tex,flat,rr,sheet,slab,facing,FONT,RED,BLUE,NAME} from '../kit/kit.js';
import {R,ADD,OVER,VEIL,SOFT,LINE,ICON,lights,grains,ribbon} from './parts.js';
const INK='#0a0b12',DARK='#1a1d29',EDGE='#6d7387',W=2.3,H=1.12;
/* 種別の色 [地, 文字, 側面] と、型の線の色 */
const FACE={atari:['#ffd600',INK,'#b89a00'],futsuu:['#ffffff',INK,'#9aa0b4'],hazure:['#41444f','#ffffff','#24262e']},KIND={limit:'#ff9ccb',clear:'#5fd6c3',time:'#c99bff'};
const COLOR=['#ff5a5f','#2f9bff','#ffb020','#2fc27a','#ff7ec8','#a07bff'];
export default function(cam){
  const S=new T.Scene();
  /* 盤：細い線で囲んだ、暗いガラスの板 */
  const lay=(o,y,z=-.35)=>{o.rotation.x=-TAU/4;o.position.set(0,y,z);S.add(o);return o;},frame=(w,h,r,k)=>{const s=rr(w,h,r);s.holes.push(rr(w-k,h-k,r-k/2));return s;};
  const boardM=[flat('#0e111b'),flat('#2b3042')],edgeM=flat(EDGE);
  lay(new T.Mesh(slab(rr(16.9,9.7,.75),.3,0),boardM),.03);lay(new T.Mesh(new T.ShapeGeometry(frame(16.9,9.7,.75,.09),32),edgeM),.185);
  /* 上が N（赤）、下が S（青）。境目ほど濃い */
  const band=tex(64,512,g=>{[[0,'255,66,69',0,1],[256,'0,145,255',1,0]].forEach(([y,c,a,b])=>{const q=g.createLinearGradient(0,y,0,y+256);q.addColorStop(a?0:1,`rgba(${c},.42)`);q.addColorStop(a?1:0,`rgba(${c},.10)`);g.fillStyle=q;g.fillRect(0,y,64,256);});});
  const bandM=flat('#fff',{...OVER,map:band}),strip=lay(new T.Mesh(new T.PlaneGeometry(15.9,3.9),bandM),.19,-.4);
  /* 針。先が赤、根もとが青 */
  const needle=(()=>{const g=new T.ShapeGeometry(rr(.40,.062,.031),6),p=g.attributes.position,c=[],a=new T.Color('#ff7f82'),b=new T.Color('#62b9ff');for(let i=0;i<p.count;i++){const k=p.getX(i)>0?a:b;c.push(k.r,k.g,k.b);}g.setAttribute('color',new T.Float32BufferAttribute(c,3));return g;})();
  const NX=34,NZ=8,needles=new T.InstancedMesh(needle,flat('#fff',{...OVER,vertexColors:true}),NX*NZ),spot=[];needles.frustumCulled=false;S.add(needles);
  for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++)spot.push([(i-(NX-1)/2)*.462,-.4+(j-(NZ-1)/2)*.468]);
  const dum=new T.Object3D(),tone=new T.Color();dum.rotation.order='YXZ';
  /* 磁石は向き m の小さな磁石とみなし、足し合わせた磁場の向きに針を向ける */
  function field(K,turn,power,k){
    const mx=Math.sin(turn),mz=-Math.cos(turn);
    spot.forEach(([x,z],n)=>{let bx=mx*.055,bz=mz*.055;
      for(const m of K){const dx=x-m.x,dz=z-m.z,r2=dx*dx+dz*dz+.22,q=2*(mx*dx+mz*dz)/r2;bx+=(q*dx-mx)/r2;bz+=(q*dz-mz)/r2;}
      const s=Math.hypot(bx,bz);dum.position.set(x,.2,z);dum.rotation.set(-TAU/4,Math.atan2(-bz,bx),0);dum.scale.set(1,1,1);dum.updateMatrix();needles.setMatrixAt(n,dum.matrix);needles.setColorAt(n,tone.setScalar(cl(.30+s*.62+power)*k));});
    needles.instanceMatrix.needsUpdate=needles.instanceColor.needsUpdate=true;
  }
  /* 磁石：影のない、色だけの円。針の上で見分けられるように、まわりを暗く縁取る */
  const GB=new T.CylinderGeometry(R,R,.24,72),GT=new T.CircleGeometry(R,72),GR=new T.RingGeometry(R-.055,R,72),GH=new T.CircleGeometry(R+.13,72),haloM=flat(INK,{...OVER,opacity:.6}),rimM=flat('#fff');
  function puck(name,i){
    const o=new T.Group(),c=COLOR[i],ink=c==='#ffb020'?INK:'#fff',side=flat(new T.Color(c).multiplyScalar(.5)),f=new T.Mesh(GT,flat('#fff',{map:tex(384,384,g=>{g.fillStyle=c;g.fillRect(0,0,384,384);g.translate(192,196);put(g,name,300,220,150,ink,true)})}));
    const at=(m,y)=>{m.rotation.x=-TAU/4;m.position.y=y;o.add(m)};o.add(new T.Mesh(GB,side));at(new T.Mesh(GH,haloM),-.13);at(f,.125);at(new T.Mesh(GR,rimM),.13);S.add(o);
    o.free=()=>{f.material.map.dispose();f.material.dispose();side.dispose();o.removeFromParent()};return o;}
  /* 札 */
  const PB=slab(rr(W,H,.25),.1,0),PF=sheet(rr(W,H,.25),W,H),halo=new T.ShapeGeometry(frame(W+.2,H+.2,.35,.12),24),backs={};
  const back=x=>backs[x.kind+x.genre]??=tex(704,343,g=>{const c=KIND[x.kind]||'#8fb4ff';g.fillStyle=DARK;g.fillRect(0,0,704,343);g.strokeStyle=c;g.lineWidth=12;g.beginPath();g.roundRect(16,16,672,311,62);g.stroke();g.lineCap=g.lineJoin='round';
    g.save();g.translate(122,172);g.lineWidth=15;ICON[x.kind]?.(g);g.restore();g.translate(410,177);put(g,x.genre,450,230,146,c);});
  const front=x=>tex(704,343,g=>{const [bg,fg]=FACE[x.type],s=`${NAME[x.type]}・${x.genre}`;g.fillStyle=bg;g.fillRect(0,0,704,343);
    let f=44;g.font=`700 ${f}px ${FONT}`;const n=g.measureText(s).width;if(n>520)g.font=`700 ${f*=520/n}px ${FONT}`;const tw=Math.min(n,520);g.fillStyle=fg;g.textAlign='left';g.textBaseline='middle';g.fillText(s,(704-tw)/2+28,290);mark(g,x.type,(704-tw)/2-2,288,18,fg);
    g.translate(352,141);put(g,x.text,620,214,146,fg);});
  function card(x){
    const o=new T.Group(),side=flat(FACE[x.type][2]),b=new T.Mesh(PB,[flat(FACE[x.type][0]),side]),f=new T.Mesh(PF,flat('#fff',{map:front(x)})),r=new T.Mesh(PF,flat('#fff',{map:back(x)})),e=new T.Mesh(halo,flat('#ffd600',{...OVER,opacity:0}));
    f.position.z=.055;r.position.z=-.055;r.rotation.x=TAU/2;e.position.z=.05;o.add(b,f,r);if(x.type==='atari')o.add(e);S.add(o);const all=[...b.material,f.material,r.material],base=all.map(m=>m.color.clone());let shut=null;
    /* 伏せている間は、側面から種別が分からないようにする */
    o.face=open=>{if(open===shut)return;shut=open;[FACE[x.type][0],FACE[x.type][2]].forEach((c,i)=>{base[i].set(open?c:i?'#3b4156':DARK);b.material[i].color.copy(base[i])})};o.face(false);
    o.glow=v=>{e.material.opacity=v};o.dim=v=>all.forEach((m,i)=>m.color.copy(base[i]).multiplyScalar(v));
    o.free=()=>{f.material.map.dispose();[...all,e.material].forEach(m=>m.dispose());o.removeFromParent()};return o;}
  /* 光：細い輪と、小さく丸い光。飛び散るのは針と同じ形 */
  const flatG=new T.PlaneGeometry(2,2),line=LINE(),soft=SOFT(),L=lights(S,{ring:[flatG,()=>flat('#fff',{...ADD,map:line})],flare:[flatG,()=>flat('#fff',{...ADD,map:soft})],nr:28}),{ring,flare}=L;
  const B=grains(S,[new T.BoxGeometry(.34,.03,.05)],{tumble:0,mat:()=>flat('#fff',OVER)}),{bit,spray}=B;
  const FX={
    charge(){for(let i=0;i<3;i++){const a=rnd(0,TAU),r=rnd(3.5,7.5),v=r/.42;bit(Math.cos(a)*r,.6,-.4+Math.sin(a)*r*.5,-Math.cos(a)*v,rnd(0,2),-Math.sin(a)*v*.5,any(['#ff7f82','#62b9ff']),.42,rnd(.5,1),3);}},
    go({n}){flare(0,-.4,'#ffffff',5,.4,.6);for(let i=0;i<n;i++)spray(0,-.4,COLOR[i],20,24,1.2)},
    snap({x,z,i}){flare(x,z,COLOR[i],2.4,.35,.45);ring(x,z,COLOR[i],R,1.8,.4,.8);spray(x,z,COLOR[i],10,8,.9)},
    aim({x,z,i}){ring(x,z,COLOR[i],2.6,R,.35,1)},
    rob({x,z,i,v,s}){flare(x,z,COLOR[i],6,.6,.75);[[4.2,.5,'#ffffff'],[5.2,.62,COLOR[i]],[6.2,.75,COLOR[i]]].forEach(([r,d,c])=>ring(x,z,c,R,r,d,1));spray(x,z,COLOR[v],40,20,1.3,Math.atan2(z<0?.5:-.5,-s),1.5);spray(x,z,COLOR[i],20,12)},
    flip({x,z}){[[12,'#ff6b6d'],[10.4,'#ff6b6d'],[8.8,'#5cb8ff'],[7.2,'#5cb8ff']].forEach(([r,c])=>ring(0,-.4,c,1,r,.7,.9));ring(x,z,'#ffffff',3,1.2,.3,1)},
    hit({x,z,dir}){flare(x,z,'#ffffff',5,.4,.8);[[5,.55,'#ffffff'],[6.2,.68,'#ffd600'],[7.5,.8,'#5cb8ff'],[8.6,.9,'#5cb8ff']].forEach(([r,d,c])=>ring(x,z,c,1,r,d,1));spray(x,z,'#ffd600',26,13,1.2);spray(x,z,'#8b91a6',44,19,1.3,dir,2.2)},
    fly({x,y,z,s}){bit(x+rnd(-.8,.8),y,z+rnd(-.5,.5),-s*rnd(4,9),rnd(-1,1),rnd(-1,1),'#8b91a6',.45,1.2,5)},
    open({x,z,type,big}){const c=FACE[type][0];if(type==='hazure'){flare(x,z,'#8a8fa3',2.6,.5,.25);return}flare(x,z,c,big?5:2.8,.6,big?.7:.4);if(type==='atari'){if(big)[2.4,3.2].forEach(r=>ring(x,z,c,1,r,.6,1));spray(x,z,c,big?36:26,big?15:11,1.1)}else spray(x,z,c,10,8,.9)},
    clash({x,z,i,j}){flare(x,z,'#ffffff',1.9,.3,.6);ring(x,z,'#ffffff',.5,2.1,.35,.9);spray(x,z,COLOR[i],6,10);spray(x,z,COLOR[j],6,10)}
  };
  /* 結果の前に落ちる幕。盤と背景をまとめて暗くする */
  const veil=new T.Mesh(new T.PlaneGeometry(60,40),flat('#07080d',{...VEIL,opacity:0}));veil.position.copy(facing(cam,0,0,12.6));veil.quaternion.copy(cam.quaternion);veil.renderOrder=5;S.add(veil);
  const dress=k=>drop(k==='none'?null:g=>{const c=document.createElement('canvas'),Q=window.TVBack;Q.paint(c,k);g.drawImage(c,0,0);if(k==='dust')g.drawImage(Q.dust(),960-1500,520-1500,3000,3000);},k==='none'?'':INK);
  return {S,COLOR,puck,card,trail:i=>ribbon(S,COLOR[i],{w:R*.7,mat:o=>flat(COLOR[i],{...OVER,...o}),opacity:.42}),dress,fx:(k,o)=>FX[k](o),reset(){L.clear();B.clear()},
    frame({t,clock,dt,run,turn,load,boom,surge,fin,K,P}){
      const pole=Math.cos(turn);strip.scale.y=Math.abs(pole)<.02?.02:pole;bandM.opacity=cl(.62+load*.5+boom*.4+surge*.6)*(1-fin);
      field(K,turn,load*.25+boom*.5+surge*.6,1-fin);needles.material.opacity=1-fin;
      P.forEach(c=>{c.o.face(run&&c.open!=null&&t>c.open+.2);c.o.glow(run&&c.open!=null&&t>c.open+.4?.5+.4*Math.sin(clock*5):0)});
      veil.material.opacity=.9*fin;K.forEach(k=>k.o.children.forEach(m=>{m.renderOrder=fin>.02?8:0}));P.forEach(c=>c.o.children.forEach(m=>{m.renderOrder=fin>.02&&c.goal?8:0}));
      haloM.opacity=.6*(1-fin);L.frame(dt,1-fin);B.frame(dt,1-fin);
    }};
}
