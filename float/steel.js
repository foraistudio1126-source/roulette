/* 磁浮の写実。鉄工所の電磁石が鉄板を浮かせ、電力の切れた板から重く落ちる。最後の1枚に回転灯が当たる */
import {T,drop,RoundedBoxGeometry,TAU,cl,mix,out,io,rnd,FONT,put,tex,std,flat,mesh,facing,R3,se,once,pull,pullSound} from '../kit/kit.js';
/* 汚れとさび。むらのある点を重ねて描く */
const grime=(g,w,h,n,colors,max)=>{for(let i=0;i<n;i++){const r=rnd(max*.15,max),x=rnd(0,w),y=rnd(0,h),q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,colors[i%colors.length]);q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2)}};
const scratch=(g,w,h,n)=>{for(let i=0;i<n;i++){g.strokeStyle=`rgba(${i%2?'255,255,255':'0,0,0'},${rnd(.04,.14)})`;g.lineWidth=rnd(.5,1.6);const x=rnd(0,w),y=rnd(0,h),a=rnd(-.4,.4);g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*rnd(20,160),y+Math.sin(a)*60);g.stroke()}};
/* 床と壁の4種類。base: 床と壁の色 / stain: 上に重ねる汚れ [色, 数, 大きさ（幅に対する割合）] / key・back: 明かりと奥の色 */
const WALL={
  iron:{base:['#4a5056','#3d4349'],stain:[],key:'#ffe9c7',back:'#0c0e10'},
  rust:{base:['#71452a','#633a22'],stain:[[['rgba(168,84,30,.55)','rgba(58,28,14,.5)','rgba(196,110,48,.35)'],70,.09],[['rgba(40,20,12,.5)','rgba(210,128,60,.3)'],120,.025]],key:'#ffe3c2',back:'#120b07'},
  paint:{base:['#3f7d6b','#34695a'],stain:[[['rgba(120,62,30,.75)','rgba(84,42,22,.7)'],16,.035],[['rgba(20,50,42,.45)','rgba(140,190,172,.16)'],60,.1]],key:'#fff0d8',back:'#08110e'},
  furnace:{base:['#3a3431','#38302c'],stain:[[['rgba(150,60,18,.34)','rgba(20,14,12,.55)'],60,.1]],key:'#ffb06a',back:'#160a05'}
};
const panels=(w,h,cols,rowsN,base,stain)=>g=>{g.fillStyle=base;g.fillRect(0,0,w,h);stain.forEach(([c,n,s])=>grime(g,w,h,n,c,w*s));grime(g,w,h,90,['rgba(0,0,0,.2)','rgba(255,255,255,.05)','rgba(20,24,30,.25)'],w*.14);grime(g,w,h,26,['rgba(120,58,22,.34)','rgba(90,42,18,.28)'],w*.05);scratch(g,w,h,160);
  const cw=w/cols,ch=h/rowsN;for(let r=0;r<rowsN;r++)for(let c=0;c<=cols;c++){const x=(c+(r%2)*.5)*cw,y=r*ch;g.strokeStyle='rgba(0,0,0,.75)';g.lineWidth=5;g.strokeRect(x,y,cw,ch);g.strokeStyle='rgba(255,255,255,.09)';g.lineWidth=2;g.strokeRect(x+5,y+5,cw-10,ch-10);
    for(const [a,b] of [[22,22],[cw-22,22],[22,ch-22],[cw-22,ch-22]]){g.fillStyle='rgba(0,0,0,.6)';g.beginPath();g.arc(x+a+2,y+b+3,9,0,TAU);g.fill();g.fillStyle='#8d949b';g.beginPath();g.arc(x+a,y+b,8,0,TAU);g.fill();g.fillStyle='#c6ccd1';g.beginPath();g.arc(x+a-2,y+b-2,3.4,0,TAU);g.fill()}}};
export default function(){
  R3.toneMapping=T.ACESFilmicToneMapping;R3.toneMappingExposure=1.15;
  const S=new T.Scene(),cam=new T.PerspectiveCamera(33,16/9,.1,80),eye=new T.Vector3(0,6.6,12.9),aim=new T.Vector3(0,2.15,0);cam.position.copy(eye);cam.lookAt(aim);S.background=new T.Color('#0c0e10');S.fog=new T.Fog('#0c0e10',16,34);
  /* 金属に映り込む明かり */
  const E=new T.Scene();E.background=new T.Color('#15181b');[[0,9,2,9,.3,5,'#fff1d6',9],[-10,3,2,.3,5,8,'#ffb45c',3],[10,4,0,.3,5,8,'#8fb6e8',3]].forEach(([x,y,z,w,h,d,c,k])=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),flat(new T.Color(c).multiplyScalar(k)));m.position.set(x,y,z);E.add(m)});
  const pm=new T.PMREMGenerator(R3);S.environment=pm.fromScene(E,.04).texture;S.environmentIntensity=.75;
  const key=new T.SpotLight('#ffe9c7',420,40,.62,.7,1.7);key.position.set(-5,13,7);key.target.position.set(0,1,0);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.radius=5;key.shadow.bias=-.0004;key.shadow.normalBias=.03;S.add(key,key.target);
  const rim=new T.DirectionalLight('#7fb0ff',.7);rim.position.set(6,5,-6);S.add(rim);const fill=new T.DirectionalLight('#c9d6e6',.55);fill.position.set(-3,6,12);S.add(fill);
  const lamp=new T.SpotLight('#ff9d1f',0,40,.5,.6,1.3);lamp.position.set(0,5.4,-5);S.add(lamp,lamp.target);
  const floor=mesh(new T.PlaneGeometry(44,34),std('#ffffff',.62,.55),[0,0,-2],[-Math.PI/2,0,0]),wall=mesh(new T.PlaneGeometry(44,16),std('#ffffff',.7,.45),[0,7.6,-9]);S.add(floor,wall);
  /* 溶鉱炉の照り返し */
  const fire=new T.PointLight('#ff5a14',0,40,1.2);fire.position.set(7,2.2,-7);const fire2=fire.clone();fire2.position.x=-8;S.add(fire,fire2);let hot=0;
  const dress=k=>{
    const {base,stain,key:c,back:b}=WALL[k];[floor,wall].forEach(o=>o.material.map?.dispose());
    const f=tex(1536,1536,panels(1536,1536,4,6,base[0],stain));f.wrapS=f.wrapT=T.RepeatWrapping;f.repeat.set(2,2);floor.material.map=f;wall.material.map=tex(2048,1024,panels(2048,1024,6,3,base[1],stain));
    [floor,wall].forEach(o=>{o.material.needsUpdate=true});key.color.set(c);S.background.set(b);S.fog.color.set(b);hot=k==='furnace'?1:0;drop(null,b);
  };
  /* 電磁石：鉄の台、銅のコイル、塗りのはげた上面 */
  const iron=std('#3b4046',.45,.9),dark=std('#1d2023',.55,.85),B=new T.Group();S.add(B);const cyl=(r1,r2,h,y,m)=>B.add(mesh(new T.CylinderGeometry(r1,r2,h,80),m,[0,y,0]));
  cyl(2.75,2.9,.26,.13,dark);cyl(2.05,2.05,.62,.55,dark);cyl(2.62,2.62,.2,.95,iron);
  const cu=std('#c9713a',.32,1);for(let i=0;i<5;i++)B.add(mesh(new T.TorusGeometry(2.14,.062,10,90),cu,[0,.34+i*.125,0],[Math.PI/2,0,0]));
  for(let i=0;i<16;i++){const a=i/16*TAU;B.add(mesh(new T.CylinderGeometry(.085,.085,.09,6),std('#a9b0b6',.35,1),[Math.cos(a)*2.42,1.08,Math.sin(a)*2.42]))}
  const paint=tex(768,768,g=>{g.fillStyle='#b3261c';g.fillRect(0,0,768,768);g.save();g.translate(384,398);g.font=`900 400px ${FONT}`;g.fillStyle='#e8e4da';g.textAlign='center';g.textBaseline='middle';g.fillText('N',0,0);g.restore();grime(g,768,768,40,['rgba(0,0,0,.28)','rgba(60,25,10,.4)'],90);scratch(g,768,768,120);for(let i=0;i<60;i++){const a=rnd(0,TAU),r=rnd(330,384);g.fillStyle='#5b5f63';g.beginPath();g.ellipse(384+Math.cos(a)*r,384+Math.sin(a)*r,rnd(4,20),rnd(3,10),a,0,TAU);g.fill()}});
  B.add(mesh(new T.CylinderGeometry(2.2,2.2,.08,80),iron,[0,1.07,0]),mesh(new T.CircleGeometry(2.17,80),std('#fff',.5,.25,{map:paint}),[0,1.113,0],[-Math.PI/2,0,0]));
  const cable=new T.CatmullRomCurve3([[2.6,.3,-.4],[4,.12,-1.2],[5.6,.12,-1],[7.4,.12,-3],[9,.3,-5],[10,3,-8.7]].map(p=>new T.Vector3(...p)));S.add(mesh(new T.TubeGeometry(cable,60,.11,8),std('#0e0f10',.7,.1)));
  /* 回転灯 */
  const L=new T.Group();L.position.set(0,4.75,-7.6);S.add(L);L.add(mesh(new T.CylinderGeometry(.5,.56,.22,40),dark,[0,-.42,0]));const domeM=std('#ff8a00',.25,0,{emissive:'#ff7a00',emissiveIntensity:.25,transparent:true,opacity:.92});L.add(mesh(new T.CylinderGeometry(.4,.46,.62,40),domeM));
  /* 鉄板。表は steel/ の写真の板 */
  const img=n=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=`steel/plate_${n}0.webp`});
  const pics={};let waiting=[];Promise.all(['idle','atari','hazure'].map(async n=>{pics[n]=await img(n)})).then(()=>{waiting.forEach(f=>f());waiting=null});
  const skin=(x,kind)=>tex(720,336,g=>{const p=pics[kind];g.fillStyle={idle:'#bab8b2',atari:'#d59a35',hazure:'#7d7b78'}[kind];g.fillRect(0,0,720,336);if(p)g.drawImage(p,37,37,566,264,0,0,720,336);else grime(g,720,336,24,['rgba(0,0,0,.12)','rgba(255,255,255,.14)'],110);g.translate(360,170);put(g,x,500,268,140,kind==='hazure'?'#ffffff':'#17181a')});
  const geo=new RoundedBoxGeometry(2.4,1.14,.13,4,.05),face=new T.PlaneGeometry(2.32,1.06);
  /* 火花 */
  const NS=260,sp=[...Array(NS)].map(()=>({p:new T.Vector3(0,-9,0),v:new T.Vector3(),l:0})),spG=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(new Float32Array(NS*6),3)),sparks=new T.LineSegments(spG,new T.LineBasicMaterial({color:'#ffc46b',toneMapped:false}));sparks.frustumCulled=false;S.add(sparks);let ns=0,shake=0;
  const spray=(p,n,v)=>{for(let i=0;i<n;i++){const s=sp[ns++%NS],a=rnd(0,TAU);s.p.copy(p);s.v.set(Math.cos(a)*rnd(.3,1)*v,rnd(.2,1)*v,Math.sin(a)*rnd(.3,1)*v);s.l=rnd(.25,.7)}};
  let P=[],win=0,order=[],falls=[],end=0,fin=0,up=null,rev=1;const off=rnd(0,TAU),G=26,tmp=new T.Vector3();
  return{S,cam,dress,card:()=>({el:P[win].o,w:2.4,h:1.14}),
    build(items,w){win=w;const n=items.length;P.forEach(p=>{S.remove(p.o);p.f.material.map.dispose();p.f.material.dispose()});
      P=items.map((x,i)=>{const o=new T.Group(),b=mesh(geo,iron),f=new T.Mesh(face,std('#ffffff',.55,.2,{map:skin(x.text,'idle')}));f.position.z=.067;f.receiveShadow=true;o.add(b,f);S.add(o);const p={o,b,f,x,h:rnd(0,9),v:n>5?(i%2?-.45:.45):0,yaw:rnd(-.35,.35)};
        p.paint=k=>{p.f.material.map.dispose();p.f.material.map=skin(p.x.text,k)};if(waiting)waiting.push(()=>{if(P.includes(p))p.paint('idle')});return p})},
    plan(p){({order,falls,end,fin,up,rev}=p);return fin+1.9},
    step({t,clock,state,dt}){
      const n=P.length,run=state!=='idle',turn=x=>8.4*rev*out(cl(x/(end+.6)))*cl(x/.5),ang=off+clock*.07+(run?turn(t):0),left=run?1+order.filter(i=>t<falls[i]).length:n,done=run?cl((t-fin-.5)/.8):0,q=run&&up&&t>end?pull(t-end):null;
      if(run)once('thud',fin+2.45,()=>se('snap',.9,.55)); // 結果の鉄板が、台板に付く
      if(run)once('on',0,()=>{shake=.12;for(let i=0;i<4;i++)spray(tmp.set(Math.cos(i*1.6)*2.3,1.1,Math.sin(i*1.6)*2.3).clone(),12,3.4)});
      /* 電磁石のうなりで、明かりが少し揺れる。決まると暗くなり、回転灯だけが回る */
      key.intensity=420*(run?mix(1-.1*Math.abs(Math.sin(t*37))*(t<end?1:0),.5,done):1);
      /* 磁力反転：電流の向きが変わり、火花が散って明かりが落ちる */
      if(q){pullSound(end);key.intensity*=mix(1,.35,Math.sin(cl((t-end-.3)/1.5)*Math.PI));[[.35,.2],[1,.45],[1.65,.5]].forEach(([a,s],i)=>once('z'+i,end+a,()=>{shake=s;for(let j=0;j<8;j++)spray(tmp.set(Math.cos(j*.8)*2.3,1.15,Math.sin(j*.8)*2.3).clone(),12,4+i*2)}))}
      fire.intensity=hot*(190+34*Math.sin(clock*7)+22*Math.sin(clock*17.3))*(1-.5*done);fire2.intensity=fire.intensity*.6;
      const la=clock*4.2;lamp.intensity=run?900*done:0;lamp.target.position.set(Math.sin(la)*9,1,Math.cos(la)*9);domeM.emissiveIntensity=.25+done*(1.6+1.6*Math.max(0,Math.cos(la)));
      P.forEach((p,i)=>{
        const w=run&&i===win,f=run&&i!==win?falls[i]:1e9,a=(run&&t>f?off+clock*.07+turn(f):ang)+i/n*TAU;
        let x=Math.cos(a)*5,z=Math.sin(a)*3.9,y=3.05+p.v+Math.sin(clock*1.1+p.h)*.07,rx=-.22,ry=Math.sin(clock*.5+p.h)*.09,rz=Math.sin(clock*.8+p.h*2)*.03,s=1;
        if(run&&t<f&&t<end){y+=Math.sin(t*61+p.h)*.012;rz+=Math.sin(t*53+p.h)*.006}
        const pre=cl((t-(f-.5))/.5);if(run&&pre>0&&t<=f){y-=pre*.3;rz+=Math.sin(t*40)*.07*pre;rx+=pre*.1}
        if(run&&t>f){const u=t-f,y0=y-.3,side=i%2?1:-1,tf=Math.sqrt(2*(y0-.1)/G),lie=.09+order.indexOf(i)*.02,r=Math.hypot(x,z),k=Math.max(1,3.9/r);x*=mix(1,k,cl(u/tf));z*=mix(1,k,cl(u/tf));
          if(u<tf){y=y0-G*u*u/2;rx=mix(-.12,-.9,u/tf);rz+=side*.25*u/tf}
          else{const v=cl((u-tf)/.22);y=lie+Math.sin(v*Math.PI)*.1;rx=mix(-.9,-Math.PI/2,v*v);rz=side*.25+p.yaw*v*.4;
            once('hit'+i,f+tf,()=>{shake=.3;spray(new T.Vector3(x,.15,z),34,5.5);se('snap',.9,rnd(.5,.62))})}}
        if(w&&q&&t<fin+.5){x=mix(x,0,q.k)*q.near;z=mix(z,.2,q.k);y=mix(y,1.22,q.k)+q.lift;rx=mix(rx,-Math.PI/2,cl(q.k))+q.spin;ry*=1-cl(q.k);rz=mix(rz,q.shake,cl(q.k));}
        if(w&&q?.up&&p.x!==up){p.x=up;p.paint('idle')}
        p.o.position.set(x,y,z);p.o.rotation.set(rx,ry,rz);
        if(w&&t>fin+.5){const u=io(cl((t-fin-.5)/1));p.o.position.lerp(facing(cam,0,.02,7.7),u);p.o.quaternion.slerp(cam.quaternion,u);p.o.rotateX(u*TAU);s=mix(1,1.55,u);if(u>.5)once('paint',fin,()=>{if(p.x.type!=='futsuu')p.paint(p.x.type)});p.f.material.emissive.set('#fff');p.f.material.emissiveMap=p.f.material.map;p.f.material.emissiveIntensity=.32*u;if(!p.lit){p.lit=true;p.f.material.needsUpdate=true}}
        p.o.scale.setScalar(s);
        if(run&&i!==win)once('f'+i,f-.02,()=>se(left===2?'last':'reveal',.45,.8));
      });
      const pos=spG.attributes.position;sp.forEach((s,i)=>{if(s.l>0){s.l-=dt;s.v.y-=12*dt;s.p.addScaledVector(s.v,dt);if(s.p.y<.03){s.p.y=.03;s.v.y*=-.35}if(s.l<=0)s.p.y=-9}pos.setXYZ(i*2,s.p.x,s.p.y,s.p.z);const k=s.l>0?.035:0;pos.setXYZ(i*2+1,s.p.x-s.v.x*k,s.p.y-s.v.y*k,s.p.z-s.v.z*k)});pos.needsUpdate=true;
      shake=Math.max(0,shake-dt*.9);cam.position.copy(eye);cam.lookAt(aim);if(shake>0&&!(run&&t>fin+.5)){cam.position.x+=Math.sin(clock*71)*shake*.25;cam.position.y+=Math.sin(clock*83)*shake*.25}
    }};
}
