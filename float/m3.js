/* 磁浮のポップ。色と形の違う札が弾みながら回り、外れた札は紙吹雪になって弾ける */
import {T,drop,TAU,cl,mix,out,io,back,rnd,any,FONT,put,tex,flat,rr,sheet,slab,facing,se,once,pull,pullSound} from '../kit/kit.js';
const DARK='#3b0906',SET=[['#fff8f7','#e3b9b3'],['#ffd968','#d3a52b'],['#c3d3ff','#8ba3e0'],['#ffa79b','#d9766a'],['#b9ecc4','#7cbf8c'],['#fff8f7','#e3b9b3'],['#ffd968','#d3a52b'],['#c3d3ff','#8ba3e0']];
/* design.js の形（M C L Z の絶対座標）を three の形にする。中心が原点、大きいほうの辺が 1 */
export function shape(name){const [w,h,d]=window.TVDesign.SHAPES[name],k=1/Math.max(w,h),s=new T.Shape();
  for(const m of d.matchAll(/([MCLZ])([^MCLZ]*)/g)){const v=(m[2].match(/-?[\d.]+/g)||[]).map((n,i)=>i%2?-(n-h/2)*k:(n-w/2)*k);
    if(m[1]==='M')s.moveTo(v[0],v[1]);else if(m[1]==='L')for(let i=0;i<v.length;i+=2)s.lineTo(v[i],v[i+1]);else if(m[1]==='C')for(let i=0;i<v.length;i+=6)s.bezierCurveTo(...v.slice(i,i+6));}
  return s;}
export default function(){
  const S=new T.Scene(),cam=new T.PerspectiveCamera(30,16/9,.1,80);cam.position.set(0,6.4,15);cam.lookAt(0,2.1,0);
  /* 背景の大きな形。カメラの正面の奥に置く */
  const bg=[['softburst',17,'#ffc2ba',0,.1,.03],['clover',5.4,'#b7c9ff',-10.6,4.3,-.05],['sunny',4.6,'#ffdf8c',10.8,4.6,.06],['pentagon',4.2,'#b9ecc4',10.4,-4.4,-.04],['cookie',4.6,'#ffa79b',-10.6,-4.2,.05]].map(([n,s,c,x,y,v],i)=>{const o=new T.Mesh(new T.ShapeGeometry(shape(n),20),flat(c,{depthWrite:false}));o.scale.setScalar(s);o.position.copy(facing(cam,x,y,24-i*.01));o.quaternion.copy(cam.quaternion);o.renderOrder=-9+i;S.add(o);return{o,v}});
  /* クッキーの波紋：磁石を中心に広がる */
  const rip=[[23,'#ffe9e6'],[18.4,'#ffdcd7'],[14,'#ffcdc6'],[10,'#ffbdb5'],[6.4,'#fff8f7']].map(([s,c],i)=>{const o=new T.Mesh(new T.ShapeGeometry(shape('cookie'),20),flat(c,{depthWrite:false}));o.scale.setScalar(s);o.position.copy(facing(cam,0,-2.1,24-i*.01));o.renderOrder=-9+i;S.add(o);return o});
  const dress=k=>{
    bg.forEach(({o})=>{o.visible=k==='shapes'});rip.forEach(o=>{o.visible=k==='cookie'});
    /* 二極の色面：境目が波打つ赤と青の面 */
    if(k==='poles')drop(g=>{const y=690;g.fillStyle='#c3d3ff';g.fillRect(0,0,1920,1080);g.beginPath();g.moveTo(0,0);g.lineTo(0,y);for(let x=0,s=-1;x<1920;x+=120,s=-s)g.quadraticCurveTo(x+60,y+64*s,x+120,y);g.lineTo(1920,0);g.fillStyle='#ffc2ba';g.fill();},'#ffc2ba');
    else drop(null,{cookie:'#fff0ee',none:'#ffe2de'}[k]);
  };
  /* 磁石：クッキーの形。上がN、横の下半分がS */
  const M=new T.Group();M.position.y=.35;S.add(M);
  const cookie=shape('cookie'),thick=(c,side,y)=>{const m=new T.Mesh(slab(cookie,.12,0),[flat(c),flat(side)]);m.rotation.x=-Math.PI/2;m.scale.set(4.6,4.6,4.4);m.position.y=y;M.add(m);return m};
  thick('#485c92','#3a4b7a',0);thick('#8f4a42','#743730',.54);
  const N=new T.Mesh(new T.PlaneGeometry(2.6,2.6),flat('#fff',{transparent:true,map:tex(256,256,g=>{g.translate(128,134);g.font=`900 190px ${FONT}`;g.fillStyle='#fff8f7';g.textAlign='center';g.textBaseline='middle';g.fillText('N',0,0)})}));N.rotation.x=-Math.PI/2;N.position.y=.82;M.add(N);
  const waves=[...Array(3)].map(()=>{const m=new T.Mesh(new T.TorusGeometry(2.1,.05,8,90),flat('#fff8f7',{transparent:true,depthWrite:false}));m.rotation.x=Math.PI/2;S.add(m);return m});
  /* 札。形は、長方形・錠剤・角の大きい四角 */
  const W=2.5,H=1.2,forms=[rr(W,H,.22),rr(W,H,.6),rr(W,H,.42)].map(s=>[slab(s,.3,0),sheet(s,W,H)]);
  const skin=(c,text)=>tex(750,360,g=>{g.fillStyle=c;g.fillRect(0,0,750,360);g.translate(375,182);put(g,text,610,285,160,DARK)});
  const sh=new T.CircleGeometry(1,40);
  const star=new T.Mesh(new T.ShapeGeometry(shape('softburst'),24),flat('#ffd968'));S.add(star);
  /* 紙吹雪 */
  const bits=[];const bitG=[new T.CircleGeometry(.13,16),new T.ShapeGeometry(shape('sunny')).scale(.32,.32,1),new T.PlaneGeometry(.2,.2)];
  let P=[],win=0,order=[],falls=[],end=0,fin=0,up=null,rev=1;const off=rnd(0,TAU);
  const burst=(p,c,n,v,z=.5)=>{for(let i=0;i<n;i++){const a=rnd(0,TAU),o=new T.Mesh(any(bitG),flat(any([c,'#fff8f7','#ffd968','#8f4a42','#485c92']),{side:T.DoubleSide}));o.position.copy(p);S.add(o);bits.push({o,v:new T.Vector3(Math.cos(a)*rnd(.3,1)*v,rnd(.2,1.2)*v,Math.sin(a)*v*z),r:rnd(-9,9),l:rnd(.7,1.3)})}};
  return{S,cam,dress,tail:1.6,card:()=>({el:P[win].o,w:W,h:H}),
    build(items,w){win=w;const n=items.length;P.forEach(p=>{S.remove(p.o,p.s);p.f.material.map.dispose();[p.f.material,...p.b.material,p.s.material].forEach(m=>m.dispose())});bits.splice(0).forEach(b=>S.remove(b.o));star.visible=false;
      P=items.map((x,i)=>{const [c,side]=SET[i%SET.length],[g1,g2]=forms[i%3],o=new T.Group(),b=new T.Mesh(g1,[flat(c),flat(side)]),f=new T.Mesh(g2,flat('#fff',{map:skin(c,x.text)}));f.position.z=.155;o.add(b,f);
        const s=new T.Mesh(sh,flat('#8f4a42',{transparent:true,opacity:.16,depthWrite:false}));s.rotation.x=-Math.PI/2;S.add(o,s);return{o,b,f,s,c,h:i*1.7,v:n>5?(i%2?-.45:.45):0}})},
    plan(p){({order,falls,end,fin,up,rev}=p);},
    step({t,clock,state,dt}){
      const n=P.length,run=state!=='idle',turn=x=>10.5*rev*out(cl(x/(end+.5))),ang=off+clock*.16+(run?turn(t):0),left=run?1+order.filter(i=>t<falls[i]).length:n;
      bg.forEach(({o,v},i)=>{o.quaternion.copy(cam.quaternion);o.rotateZ(clock*v+(run?turn(t)*.05*(i%2?1:-1):0))});
      rip.forEach((o,i)=>{o.quaternion.copy(cam.quaternion);o.rotateZ(i*Math.PI/12+clock*.05+(run?turn(t)*.06:0))});
      const kick=run?Math.exp(-t*5)*Math.sin(t*30)*.12:0,beat=1+Math.sin(clock*4)*.012;M.scale.set(beat-kick,1+kick*2,beat-kick);M.rotation.y=run?-turn(t)*.4:0;N.rotation.z=-M.rotation.y; // Nの向きは変えない
      const q=run&&up&&t>end?pull(t-end):null;M.rotation.x=q?q.roll:0;M.position.y=.35+(q?Math.abs(Math.sin(q.roll))*1.9:0);if(q){pullSound(end);once('up',end+1.76,()=>burst(new T.Vector3(0,2.4,.3),'#ffd968',30,6))}
      waves.forEach((r,k)=>{const u=(clock*(run&&t<end?.9:.45)+k/3)%1;r.position.y=1.2+u*1.3;r.scale.setScalar(.8+u*.7);r.material.opacity=.9*(1-u)*cl(u*6)});
      P.forEach((p,i)=>{
        const w=run&&i===win,f=run&&i!==win?falls[i]:1e9,a=(run&&t>f?off+clock*.16+turn(f):ang)+i/n*TAU,hop=Math.abs(Math.sin(clock*2.3+p.h));
        let x=Math.cos(a)*5.3,z=Math.sin(a)*3.7,y=2.45+p.v+hop*.34,sx=1+(.5-hop)*.07,sy=1-(.5-hop)*.09,rz=Math.sin(clock*2.3+p.h)*.05,vis=true;
        const pre=cl((t-(f-.4))/.4);if(run&&pre>0&&t<=f){const k=1+pre*.2+Math.sin(t*52)*.05*pre;sx*=k;sy*=k}
        if(run&&t>f){vis=false;once('pop'+i,f,()=>{burst(new T.Vector3(x,y,z),p.c,16,5.2);se('snap',.6,rnd(1.05,1.4))})}
        let tilt=-.12;
        if(w&&q&&t<fin+.35){x=mix(x,0,q.k);z=mix(z,.2,q.k);y=mix(y,1.35,q.k);tilt=mix(tilt,-Math.PI/2,cl(q.k))+q.spin;rz=mix(rz,q.shake,cl(q.k));}
        if(w&&q?.up&&p.up!==up){p.up=up;p.f.material.map.dispose();p.f.material.map=skin(p.c,up.text)}
        p.o.position.set(x,y,z);p.o.rotation.set(tilt,0,rz);
        if(w&&t>fin+.35){const u=cl((t-fin-.35)/.75),k=back(u);p.o.position.lerp(facing(cam,0,-.05,8.6),io(u));p.o.quaternion.slerp(cam.quaternion,io(u));p.o.rotateZ(Math.sin(clock*2)*.025*u);sx=sy=mix(1,1.75,k)+Math.sin(clock*4)*.012*u;
          star.visible=true;star.position.copy(facing(cam,0,-.05,8.9));star.quaternion.copy(cam.quaternion);star.rotateZ(clock*.35);star.scale.setScalar(Math.max(.01,4.5*back(cl((t-fin-.55)/.6))));once('party',fin+.95,()=>burst(facing(cam,0,-.05,8.8),p.c,40,7,0));}
        const front=w&&t>fin+.35;
        p.o.scale.set(sx,sy,Math.min(sx,1));p.o.visible=vis;p.s.visible=vis&&!front;p.s.position.set(x,.04,z);p.s.scale.setScalar(1.25-.35*hop);
        if(run&&i!==win)once('f'+i,f-.02,()=>se(left===2?'last':'reveal',.5));
      });
      for(let i=bits.length;i--;){const b=bits[i];b.v.y-=13*dt;b.v.multiplyScalar(1-1.2*dt);b.o.position.addScaledVector(b.v,dt);b.o.rotation.x+=b.r*dt;b.o.rotation.z+=b.r*.7*dt;if((b.l-=dt)<0){S.remove(b.o);b.o.material.dispose();bits.splice(i,1)}}
      if(run)once('win',fin+1.1,()=>se('result_caution',.8));
    }};
}
