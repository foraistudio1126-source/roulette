/* 磁浮のレガシー。白い札が磁石のまわりを回り、力が抜けた札から床に落ちる */
import {T,RoundedBoxGeometry,TAU,cl,mix,out,io,rnd,RED,BLUE,INK,FONT,put,tex,std,world,glow,legacy,se,once,pull,pullSound} from '../kit/kit.js';
export default function(){
  const S=world(.6),cam=new T.PerspectiveCamera(33,16/9,.1,80);cam.position.set(0,8.3,12);cam.lookAt(0,1.75,0);
  const light=glow();S.add(light);
  const base=new T.Group();S.add(base);
  const cyl=(r,h,y,m)=>{const o=new T.Mesh(new T.CylinderGeometry(r,r,h,96),m);o.position.y=y;o.castShadow=o.receiveShadow=true;base.add(o);return o};
  cyl(2.3,.4,.2,std(BLUE,.4));cyl(2.3,.4,.6,std(RED,.4));cyl(2.36,.06,.4,std('#ffffff',.3));
  const top=new T.Mesh(new T.CircleGeometry(2.3,96),std('#ffffff',.45,0,{map:tex(512,512,g=>{g.fillStyle=RED;g.fillRect(0,0,512,512);g.translate(256,262);g.font=`900 250px ${FONT}`;g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.fillText('N',0,0)})}));top.rotation.x=-Math.PI/2;top.position.y=.806;top.receiveShadow=true;base.add(top);
  const rings=[...Array(5)].map(()=>{const m=new T.Mesh(new T.TorusGeometry(2.1,.022,8,120),new T.MeshBasicMaterial({color:'#ff7d80',transparent:true}));m.rotation.x=Math.PI/2;S.add(m);return m});
  const geo=new RoundedBoxGeometry(2.3,1.12,.16,4,.07),face=new T.PlaneGeometry(2.2,1.02);
  const face1=tx=>tex(704,326,g=>{g.fillStyle='#fff';g.fillRect(0,0,704,326);g.fillStyle=RED;g.fillRect(0,284,704,42);g.translate(352,144);put(g,tx,640,250,150,INK)});
  let P=[],win=0,order=[],falls=[],end=0,fin=0,up=null,rev=1;const off=rnd(0,TAU),Y=2.9,RX=5.1,RZ=4.3;
  return{S,cam,dress:legacy(S,light,34),tail:1.6,card:()=>({el:P[win].o,w:2.3,h:1.12}),
    build(items,w){win=w;const n=items.length;P.forEach(p=>{S.remove(p.o);p.f.material.map.dispose();p.f.material.dispose();p.b.material.dispose()});
      P=items.map((x,i)=>{const o=new T.Group(),b=new T.Mesh(geo,std('#ffffff',.4)),f=new T.Mesh(face,new T.MeshBasicMaterial({map:face1(x.text)}));f.position.z=.083;b.castShadow=true;o.add(b,f);S.add(o);return{o,b,f,h:rnd(0,9),v:n>5?(i%2?-.42:.42):0}})},
    plan(p){({order,falls,end,fin,up,rev}=p);},
    step({t,clock,state}){
      const n=P.length,run=state!=='idle',sp=run?t:0;
      /* 回転：加速 → だんだん減速。残り2枚はゆっくり */
      const turn=x=>4.6*rev*out(cl(x/(end+.6)))*2.1,ang=run?off+turn(sp)+clock*.12:clock*.12+off;
      const left=run?1+order.filter(i=>t<falls[i]).length:n,duel=run&&left===2?t-(order.length>1?falls[order[order.length-2]]:3):0;
      const pow=run?1+.5*Math.sin(cl(sp/1.2)*Math.PI):1;
      /* 磁力反転：土台が裏返る */
      const q=run&&up&&t>end?pull(t-end):null,r=q?q.roll:0;base.rotation.x=r;base.position.set(0,.4-.4*Math.cos(r)+Math.abs(Math.sin(r))*1.9,-.4*Math.sin(r));if(q)pullSound(end);
      P.forEach((p,i)=>{
        const w=run&&i===win,f=run&&i!==win?falls[i]:1e9,tt=Math.min(run?t:0,f);
        const a=(run&&t>f?off+turn(f)+clock*.12:ang)+i/n*TAU;
        let x=Math.cos(a)*RX,z=Math.sin(a)*RZ,y=Y+p.v+Math.sin(clock*1.7+p.h)*.13+(run?.35*Math.sin(cl(tt/1)*Math.PI):0),rx=-.3,ry=0,rz=Math.sin(clock*1.3+p.h*2)*.035,s=1,op=1;
        /* 落ちる直前に、磁力が抜けて震えながら沈む */
        const pre=cl((tt-(f-.45))/.45);if(pre>0){y-=pre*.35;rz+=Math.sin(t*46)*.05*pre}
        if(duel>0&&t<f+.001){const k=cl(duel/.3);y+=Math.sin(duel*5.2+(w?0:Math.PI))*.38*k;rz+=Math.sin(duel*9+(w?0:2))*.07*k}
        if(t>f&&run){const u=t-f,g=15,y0=y,tf=Math.sqrt(2*(y0-.12)/g);x*=1+cl(u/.8)*.08;
          if(u<tf){y=y0-g*u*u/2;rx=-.3-(u/tf)*.9;rz+=(i%2?1:-1)*u*.7}
          else{const v=u-tf,b=.55;y=.12+order.indexOf(i)*.03+(v<b?Math.sin(v/b*Math.PI)*.42*(1-v/b*.4):0);rx=mix(-1.2,-Math.PI/2,cl(v/b));rz=(i%2?1:-1)*mix(tf*.7,.3,cl(v/b));op=mix(1,.34,cl((v-.1)/.5));
            once('hit'+i,f+tf,()=>se('snap',.55,rnd(.85,1.1)))}
        }
        if(w&&q&&t<fin+.45){x=mix(x,0,q.k);z=mix(z,.2,q.k);y=mix(y,.95,q.k);rx=mix(rx,-Math.PI/2,cl(q.k))+q.spin;rz=mix(rz,q.shake,cl(q.k));}
        if(w&&q?.up&&p.up!==up){p.up=up;p.f.material.map.dispose();p.f.material.map=face1(up.text)}
        if(w&&t>fin+.45){const u=io(cl((t-fin-.45)/.95));x=mix(x,0,u);z=mix(z,3.2,u);y=mix(y,3.35+Math.sin(clock*1.7)*.07,u);s=mix(1,2.05,u);ry=u*TAU;rz*=1-u;rx=mix(rx,-.42,u)}
        p.o.position.set(x,y,z);p.o.rotation.set(rx,ry,rz);p.o.scale.setScalar(s);p.b.material.color.setScalar(op);p.f.material.color.setScalar(op);
        if(run&&i!==win)once('f'+i,f-.02,()=>se(left===2?'last':'reveal',.6));
      });
      if(run)once('win',fin+1.3,()=>se('result_caution',.8));
      rings.forEach((r,k)=>{const u=(clock*.42*pow+k/5)%1;r.position.y=.85+u*2;r.scale.setScalar(1+u*.75);r.material.opacity=.75*(1-u)*cl(u*8)});
    }};
}
