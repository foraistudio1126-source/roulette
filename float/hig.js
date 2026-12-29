/* 磁浮のシンプル。暗い舞台で、磁力線の上に札が浮かぶ。落ちるかわりに、力が抜けた札は静かに沈んで消える。
   決まった1枚だけが白くなって前に出る */
import {T,drop,TAU,cl,mix,out,io,rnd,RED,BLUE,FONT,put,tex,flat,rr,sheet,facing,se,once,pull,pullSound} from '../kit/kit.js';
export default function(){
  const S=new T.Scene(),cam=new T.PerspectiveCamera(30,16/9,.1,80);cam.position.set(0,5.2,15.6);cam.lookAt(0,2.05,0);
  /* 磁石：上がN、下がS */
  const M=new T.Group();M.position.y=1.15;S.add(M);
  const R=1.45,cyl=(y,c,top)=>{const m=new T.Mesh(new T.CylinderGeometry(R,R,.42,96),[flat(c),flat(top||c),flat(c)]);m.position.y=y;M.add(m);};
  cyl(.215,'#c9282c',RED);cyl(-.215,'#0069c2');
  const N=new T.Mesh(new T.CircleGeometry(R,96),flat('#fff',{map:tex(512,512,g=>{g.fillStyle=RED;g.fillRect(0,0,512,512);g.translate(256,266);g.font=`900 270px ${FONT}`;g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.fillText('N',0,0)})}));N.rotation.x=-Math.PI/2;N.position.y=.43;M.add(N);
  /* 磁力線 r = L sin²θ を、縦の軸のまわりに並べる */
  const F=new T.Group();M.add(F);const curves=[];
  const at=(L,th,ph)=>{const r=L*Math.sin(th)**2,q=r*Math.sin(th);return new T.Vector3(q*Math.cos(ph),r*Math.cos(th)*.8,q*Math.sin(ph));};
  const lineM=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.5,depthWrite:false}),c1=new T.Color('#ff4245'),c2=new T.Color('#0091ff');
  [2.6,4,5.8,8.2].forEach((L,j)=>{const n=[8,10,12,12][j],a0=Math.asin(Math.sqrt(R*.55/L));
    for(let k=0;k<n;k++){const ph=(k+j*.5)/n*TAU,pts=[];for(let i=0;i<=40;i++)pts.push(at(L,a0+(Math.PI-2*a0)*i/40,ph));
      const g=new T.TubeGeometry(new T.CatmullRomCurve3(pts),56,.011+.002*j,5),col=[],p=g.attributes.position;
      for(let i=0;i<p.count;i++){const u=cl(p.getY(i)/2.2+.5),c=c2.clone().lerp(c1,u);col.push(c.r,c.g,c.b);}g.setAttribute('color',new T.Float32BufferAttribute(col,3));F.add(new T.Mesh(g,lineM));curves.push([L,a0,ph]);}});
  /* 線の上を流れる光の粒 */
  const D=curves.map(()=>[rnd(0,1),rnd(.09,.17)]),dots=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(new Float32Array(curves.length*3),3)),new T.PointsMaterial({color:'#fff',size:.085,transparent:true,opacity:.9,depthWrite:false,map:tex(64,64,g=>{const q=g.createRadialGradient(32,32,2,32,32,30);q.addColorStop(0,'#fff');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64)})}));dots.frustumCulled=false;F.add(dots);
  /* 背景。極光と二極の境目は、磁石の高さに合わせる。砂鉄は磁力線の代わりで、磁石といっしょに裏返る */
  let sand=null;const RGB=['255,66,69','0,145,255'];
  const dress=k=>{
    cam.updateMatrixWorld();const y=(1-M.position.clone().project(cam).y)/2*1080,Q=window.TVBack;F.visible=k!=='dust';
    if(k==='dust'&&!sand){const t=new T.CanvasTexture(Q.dust());t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;sand=new T.Mesh(new T.PlaneGeometry(24,24),flat('#fff',{map:t,transparent:true,depthWrite:false,side:T.DoubleSide}));sand.material.color.setScalar(2);sand.position.z=-1.6;sand.renderOrder=-1;M.add(sand);}
    if(sand)sand.visible=k==='dust';
    if(k==='aurora')drop(g=>{const c=document.createElement('canvas');Q.paint(c,'aurora');g.drawImage(c,0,0);},'#0a0b12');
    else if(k==='poles')drop(g=>[[0,y,'#3a0f14'],[y,1080-y,'#07233f']].forEach(([top,h,c],i)=>{g.save();g.beginPath();g.rect(0,top,1920,h);g.clip();g.fillStyle=c;g.fillRect(0,0,1920,1080);g.fillStyle=`rgba(${RGB[i]},.075)`;for(const r of [1080,740,440]){g.beginPath();g.arc(960,y,r,0,7);g.fill();}g.restore();}),'#0a0b12');
    else drop(null,k==='dust'?'#0a0b12':'');
  };
  /* 札 */
  const W=2.5,H=1.16,geo=sheet(rr(W,H,.3),W,H),edge=sheet(rr(W+.045,H+.045,.32),W+.045,H+.045);
  const skin=(x,on)=>tex(720,334,g=>{g.fillStyle=on?'#fff':'#1a1d29';g.fillRect(0,0,720,334);g.translate(360,170);put(g,x,620,270,150,on?'#0a0b12':'#fff')});
  let P=[],win=0,order=[],falls=[],end=0,fin=0,up=null,rev=1;const off=rnd(0,TAU);
  const q0=new T.Quaternion(),e=new T.Euler();
  return{S,cam,dress,tail:1.7,card:()=>({el:P[win].o,w:W,h:H}),
    build(items,w){win=w;const n=items.length;P.forEach(p=>{S.remove(p.o);[p.f,p.b].forEach(m=>{m.material.map?.dispose();m.material.dispose()})});
      P=items.map((x,i)=>{const o=new T.Group(),b=new T.Mesh(edge,flat('#6d7387',{transparent:true,side:T.DoubleSide})),f=new T.Mesh(geo,flat('#fff',{map:skin(x.text),transparent:true}));b.position.z=-.012;o.add(b,f);S.add(o);return{o,b,f,x,lit:false,h:rnd(0,9),v:n>5?(i%2?-.62:.62):0}})},
    plan(p){({order,falls,end,fin,up,rev}=p);},
    step({t,clock,state}){
      const n=P.length,run=state!=='idle',turn=x=>9*rev*out(cl(x/(end+.6))),ang=off+clock*.1+(run?turn(t):0);
      const left=run?1+order.filter(i=>t<falls[i]).length:n,last=run&&t>fin,q=run&&up&&t>end?pull(t-end):null;M.rotation.x=q?q.roll:0;if(q)pullSound(end);
      const calmdown=run?cl((t-fin)/.8):0;
      lineM.opacity=run?mix(.5+.35*Math.sin(cl(t/1.4)*Math.PI),.24,calmdown):.5;F.rotation.y=clock*.08+(run?turn(t)*.5:0);
      const pos=dots.geometry.attributes.position;D.forEach((d,i)=>{const [L,a,ph]=curves[i],u=(clock*d[1]*(run&&!last?2.2:1)+d[0])%1,v=at(L,a+(Math.PI-2*a)*u,ph);pos.setXYZ(i,v.x,v.y,v.z)});pos.needsUpdate=true;
      P.forEach((p,i)=>{
        const w=run&&i===win,f=run&&i!==win?falls[i]:1e9,a=(run&&t>f?off+clock*.1+turn(f)+(t-f)*.25:ang)+i/n*TAU;
        let x=Math.cos(a)*5.3,z=Math.sin(a)*3,y=2.75+p.v+Math.sin(clock*1.2+p.h)*.1,s=1,op=1;
        const depth=mix(.5,1,cl((z+3)/3.4)); // 奥の札は暗く
        const pre=cl((t-(f-.5))/.5);if(run&&pre>0&&t<=f)op=mix(1,.55,pre);
        if(run&&t>f){const u=cl((t-f)/1);y-=io(u)*2.1;op=.55*(1-u);s=1-.12*u}
        let c=depth;
        p.o.rotation.set(-.1,0,Math.sin(clock*.9+p.h)*.018);
        if(w&&q&&t<fin+.4){x=mix(x,0,q.k);z=mix(z,.2,q.k);y=mix(y,1.7,q.k);p.o.rotation.set(mix(-.1,-Math.PI/2,cl(q.k))+q.spin,0,q.shake);c=mix(depth,1,cl(q.k));}
        if(w&&q?.up&&p.x!==up){p.x=up;p.f.material.map.dispose();p.f.material.map=skin(up.text)}
        p.o.position.set(x,y,z);
        if(w&&t>fin+.4){const u=io(cl((t-fin-.4)/1.05)),to=facing(cam,0,-.05+Math.sin(clock*1.2)*.02,8.4);p.o.position.lerp(to,u);s=mix(1,1.62,u);
          p.o.quaternion.slerp(cam.quaternion,u);p.o.rotateY(u*TAU);c=mix(depth,1,u);
          const lit=u>.5;if(lit!==p.lit){p.lit=lit;p.f.material.map.dispose();p.f.material.map=skin(p.x.text,lit);p.b.material.color.set(lit?'#fff':'#6d7387')}}
        p.b.renderOrder=p.f.renderOrder=w&&t>end?9:3+z*.1; // 札は磁力線より手前に描く
        p.o.scale.setScalar(s);p.f.material.color.setScalar(c);p.f.material.opacity=op;p.b.material.opacity=op*depth;p.o.visible=op>.01;
        if(run&&i!==win)once('f'+i,f-.02,()=>se(left===2?'last':'reveal',.5));
      });
      if(run)once('win',fin+1.3,()=>se('result_caution',.8));
    }};
}
