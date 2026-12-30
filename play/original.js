/* 磁遊のレガシー。紺の盤に、色の濃い磁石と白い札。光は足し算で強く出す */
import {T,TAU,cl,mix,io,rnd,any,put,tex,std,flat,mesh,world,glow,legacy,card as plate,rr,slab} from '../kit/kit.js';
import {R,ADD,SOFT,HOOP,ICON,lights,grains,ribbon} from './parts.js';
export default function(){
  const S=world(.55),light=glow(30);S.add(light);
  /* 盤 */
  const BW=16.4,BH=9.2,plank=(w,h,r,d,m,y)=>{const o=mesh(slab(rr(w,h,r),d),m,[0,y,-.35],[-TAU/4,0,0]);S.add(o);return o;};
  const boardM=std('#232a44',.6),rimM=std('#e8ebf4',.35);plank(BW+.5,BH+.5,.75,.3,rimM,-.02);plank(BW,BH,.6,.3,boardM,.03);
  /* 盤の中央の線。上がN、下がS。bandM は、光らせるときに重ねる */
  const ns=tex(1024,320,g=>{for(const [c,y0,y1] of [['#ff4245',0,154],['#0091ff',166,320]]){g.fillStyle=c;g.globalAlpha=.34;g.fillRect(0,y0,1024,y1-y0)}g.globalAlpha=1});
  const lineM=flat('#ffffff',{transparent:true,opacity:.92,map:ns}),bandM=flat('#ffffff',{...ADD,opacity:0,map:ns});
  const strips=[[lineM,.19],[bandM,.2]].map(([m,y])=>{const o=new T.Mesh(new T.PlaneGeometry(BW-.5,3.9),m);o.rotation.x=-TAU/4;o.position.set(0,y,-.4);S.add(o);return o;});
  const COLOR=['#ff4245','#0091ff','#ffc400','#22b573','#ff7a1a','#a35bff'];
  const puckG=new T.CylinderGeometry(R,R,.34,72),ringG=new T.TorusGeometry(R,.05,10,72),topG=new T.CircleGeometry(R-.04,72);
  function puck(name,i){
    const o=new T.Group(),c=COLOR[i],dark=c==='#ffc400',b=mesh(puckG,std(c,.35)),r=mesh(ringG,std('#fff',.3),[0,.17,0],[TAU/4,0,0]);
    const f=new T.Mesh(topG,flat('#fff',{map:tex(384,384,g=>{g.fillStyle=c;g.fillRect(0,0,384,384);g.translate(192,196);put(g,name,300,230,150,dark?'#11131c':'#fff',true)})}));f.rotation.x=-TAU/4;f.position.y=.175;S.add(o);
    o.add(b,r,f);o.free=()=>{f.material.map.dispose();[b,r,f].forEach(m=>m.material.dispose());o.removeFromParent()};return o;}
  /* 札。裏は、型の名前と記号だけを見せる */
  const BACKG=new T.PlaneGeometry(2.2,1.02),backs={},backTex=x=>backs[x.kind+x.genre]??=tex(704,326,g=>{g.fillStyle='#3f4da0';g.fillRect(0,0,704,326);g.strokeStyle='#fff';g.lineCap=g.lineJoin='round';g.lineWidth=7;g.strokeRect(20,20,664,286);
    g.save();g.translate(112,163);g.lineWidth=15;ICON[x.kind]?.(g);g.restore();g.translate(412,167);put(g,x.genre,470,220,150,'#fff');});
  function card(x){const o=plate(x,true),m=flat('#fff',{map:backTex(x)}),b=new T.Mesh(BACKG,m),dim=o.dim,free=o.free;b.position.z=-.083;b.rotation.x=TAU/2;o.add(b);
    o.dim=v=>{dim(v);m.color.setScalar(v)};o.free=()=>{m.dispose();free()};S.add(o);return o;}
  const flatG=new T.PlaneGeometry(2,2),hoop=HOOP(),soft=SOFT(),L=lights(S,{ring:[flatG,()=>flat('#fff',{...ADD,map:hoop})],flare:[flatG,()=>flat('#fff',{...ADD,map:soft})]}),{ring,flare}=L;
  const B=grains(S,[new T.BoxGeometry(.2,.045,.07)]),{bit,spray}=B; // 砂鉄の火花
  const FX={
    charge(){for(let i=0;i<3;i++){const a=rnd(0,TAU),r=rnd(3.5,7.5),v=r/.42;bit(Math.cos(a)*r,.6,-.4+Math.sin(a)*r*.5,-Math.cos(a)*v,rnd(0,2),-Math.sin(a)*v*.5,any(['#ff6b6d','#5cb8ff','#ffffff']),.42,rnd(.5,1.1),3);}},
    go({n}){flare(0,-.4,'#ffffff',6.5,.4,.8);for(let i=0;i<n;i++)spray(0,-.4,COLOR[i],26,24,1.5)},
    snap({x,z,i}){flare(x,z,COLOR[i],2.6,.35,.5);ring(x,z,COLOR[i],R,1.9,.4,.45);spray(x,z,COLOR[i],14,8)},
    aim({x,z,i}){ring(x,z,COLOR[i],2.6,R,.35,1)},
    rob({x,z,i,v,s}){flare(x,z,'#ffffff',4.6,.4);flare(x,z,COLOR[i],7,.7,.8);ring(x,z,'#ffffff',R,4.2,.5,1);ring(x,z,COLOR[i],R,6.2,.75,1);spray(x,z,COLOR[v],46,20,1.4,Math.atan2(z<0?.5:-.5,-s),1.5);spray(x,z,COLOR[i],22,12,1.1)},
    flip({x,z}){ring(0,-.4,'#ff6b6d',1,12,.7,.7);ring(0,-.4,'#5cb8ff',1,9,.7,.7);ring(x,z,'#ffffff',3,1.2,.3,1)},
    hit({x,z,dir}){flare(x,z,'#ffffff',6,.45);ring(x,z,'#ffffff',1,5,.55,1);ring(x,z,'#5cb8ff',1,7.5,.8,.9);ring(x,z,'#ffd600',1,5.4,.7,.9);spray(x,z,'#ffd600',30,13,1.3);spray(x,z,'#c4c9da',50,19,1.5,dir,2.2)},
    fly({x,y,z,s}){for(let i=0;i<2;i++)bit(x+rnd(-.8,.8),y,z+rnd(-.5,.5),-s*rnd(2,7),rnd(-1,2),rnd(-2,2),i?'#c4c9da':'#ffffff',.5,1.2,7)},
    open({x,z,type,big}){const q=type==='atari'?'#ffd600':type==='hazure'?'#8a8fa3':'#dfe8ff';flare(x,z,q,big?6:3,.6,big?.8:type==='hazure'?.25:.5);if(type==='atari'){if(big)ring(x,z,q,1,3.2,.6,.8);spray(x,z,q,big?40:30,big?15:11,big?1.5:1.1)}else if(type==='futsuu')spray(x,z,q,14,8)},
    clash({x,z,i,j}){flare(x,z,'#ffffff',2.2,.3,.8);ring(x,z,'#ffffff',.5,2.2,.35,.8);spray(x,z,COLOR[i],8,10);spray(x,z,COLOR[j],8,10)}
  };
  return {S,COLOR,puck,card,trail:i=>ribbon(S,COLOR[i]),dress:legacy(S,light,34,[0,-.4]),fx:(k,o)=>FX[k](o),reset(){L.clear();B.clear()},
    frame({dt,turn,load,boom,surge,fin}){
      const pole=Math.cos(turn);strips.forEach(o=>{o.scale.y=Math.abs(pole)<.02?.02:pole});bandM.opacity=cl(load*.9+boom+surge)*(1-fin);
      boardM.color.set('#232a44').multiplyScalar(mix(1,.22,fin));rimM.color.set('#e8ebf4').multiplyScalar(mix(1,.04,fin));lineM.opacity=.92*(1-fin);S.shade(1-fin);L.frame(dt,1-fin);B.frame(dt,1-fin);
    }};
}
