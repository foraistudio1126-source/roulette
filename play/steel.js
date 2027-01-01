/* 磁遊の写実。鉄工所の作業台に、赤と青の明かりを仕込んだ電磁チャックを置く。磁力反転では、2本の明かりの色が入れ替わる。
   作業台・磁石・札は Blender で描いた絵（play/steel/。tools/render-play.py）。明かりは種類ごとに分けて描いてあるので、ここで色を付けて足し合わせる。
   動く光（磁石がぶつかった光・回転灯）と影は、その場で計算して重ねる */
import {T,drop,TAU,cl,mix,rnd,any,put,mark,tex,std,flat,mesh,rr,sheet,slab,NAME} from '../kit/kit.js';
import {R,ADD,OVER,SOFT,HOOP,ICON,lights,grains,ribbon} from './parts.js';
const W=2.3,H=1.12,WIDE=1.05,NL=5; // WIDE: 揺れてもふちが見えないように広く描いた割合（render-play.py の OVER と同じ） / NL: 同時に光る数
const COLOR=['#ff5340','#3d93ff','#ffc02e','#46c878','#ff8a35','#a877ff'],HOT=['#ffd9a0','#ffb14d','#ff8420'];
const FACE={atari:['#15130c','#ffc21a'],futsuu:['#1d1f22','#e9e6dc'],hazure:['#f0efe9','#17191b']}; // 札の [文字, 種別の帯の文字]
/* 磁石と札は、並べる前に絵がそろっている必要がある。読めないときは無地の鉄にする */
const pics=Object.fromEntries(await Promise.all([...COLOR.map((_,i)=>'puck'+i),...['idle','atari','hazure','back'].map(n=>'plate_'+n)].map(async n=>{const i=new Image();i.src=`play/steel/${n}.webp`;try{await i.decode();return [n,i]}catch{return [n,null]}})));
const paint=(g,n,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);if(pics[n])g.drawImage(pics[n],x,y,w,h)};

export default function(cam){
  const S=new T.Scene();
  /* ── 作業台と床 ── 決まった位置のカメラから見た絵を、台の高さの平らな面に映す。カメラが揺れても、絵は台に付いたまま */
  const eye=new T.PerspectiveCamera(2*Math.atan(Math.tan(Math.PI/10)*WIDE)*180/Math.PI,16/9,.1,80);eye.position.copy(cam.position);eye.quaternion.copy(cam.quaternion);eye.updateMatrixWorld();
  const pic=n=>{const t=new T.TextureLoader().load(`play/steel/${n}.webp`);t.generateMipmaps=false;t.minFilter=T.LinearFilter;return t},dark=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1);dark.needsUpdate=true;
  const U={base:{value:dark},lamp:{value:pic('lamp')},view:{value:eye.projectionMatrix.clone().multiply(eye.matrixWorldInverse)},up:{value:new T.Color()},down:{value:new T.Color()},dim:{value:1},P:{value:Array.from({length:NL},()=>new T.Vector4(0,1,0,0))},C:{value:Array.from({length:NL},()=>new T.Color())},spin:{value:new T.Vector4()}};
  const ground=new T.Mesh(new T.PlaneGeometry(70,50),new T.ShaderMaterial({uniforms:U,depthWrite:false,vertexShader:'varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`uniform sampler2D base,lamp;uniform mat4 view;uniform vec3 up,down,C[${NL}];uniform vec4 P[${NL}],spin;uniform float dim;varying vec3 p;
    vec3 pic(sampler2D t,vec2 u){vec3 c=texture2D(t,u).rgb;return c*c*c*8.;}
    void main(){vec4 q=view*vec4(p,1.);vec2 u=q.xy/q.w*.5+.5;vec3 b=pic(base,u),l=pic(lamp,u),c=b*dim+l.r*up+l.g*down;
      vec3 skin=sqrt(b+.004)*.5; // 絵の明るさから、だいたいの地の色を出す
      for(int i=0;i<${NL};i++){vec3 d=P[i].xyz-p;float r=dot(d,d);c+=skin*C[i]*P[i].w*d.y/(r*sqrt(r)+.6);}
      /* 回転灯。左右の奥から、だいだい色の光がなめていく */
      if(spin.w>0.)for(int k=0;k<2;k++){vec2 d=p.xz-vec2(k==0?-9.5:9.5,-5.5);float a=dot(normalize(d),k==0?spin.xy:vec2(-spin.x,spin.y));c+=skin*vec3(1.,.34,.03)*spin.w*(.12+2.2*smoothstep(.72,.99,a))/(1.+dot(d,d)*.012);}
      c*=.9;c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);
      gl_FragColor=vec4(mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)),1.);}`}));
  ground.rotation.x=-TAU/4;ground.position.y=.18;ground.renderOrder=-3;S.add(ground);
  let floor='';const dress=k=>{floor=k;drop(null,'#0b0c0d');const t=new T.TextureLoader().load(`play/steel/base${k==='iron'?'':'_'+k}.webp`,()=>{if(floor!==k){t.dispose();return}if(U.base.value!==dark)U.base.value.dispose();U.base.value=t});t.generateMipmaps=false;t.minFilter=T.LinearFilter;};
  /* 影。Blender の主な明かりと同じ、左の奥から */
  const shade=new T.Mesh(new T.PlaneGeometry(26,18),new T.ShadowMaterial({opacity:.62,depthWrite:false}));shade.rotation.x=-TAU/4;shade.position.y=.19;shade.receiveShadow=true;shade.renderOrder=-2;S.add(shade);
  const amb=new T.HemisphereLight('#dfe8ff','#6a5c50',1.75),key=new T.DirectionalLight('#fff0dc',2.1);key.position.set(-5,11,-4.5);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-12,right:12,top:9,bottom:-9,near:1,far:32});key.shadow.radius=7;key.shadow.bias=-.0006;key.shadow.normalBias=.03;S.add(amb,key);
  /* 2本の明かりは、台の上の物も照らす。動く光は、台の絵（シェーダー）と物（PointLight）の両方に当てる */
  const tube=[-2.33,1.53].map(z=>{const l=new T.PointLight('#fff',0,7,1.6);l.position.set(0,.9,z);S.add(l);return l}),lit=Array.from({length:NL},()=>{const l=new T.PointLight('#fff',0,12,1.8);S.add(l);return {l,t:9,d:1,v:0}});let li=0;
  const shine=(x,z,c,v,d=.4)=>{const p=lit[li++%NL];Object.assign(p,{t:0,d,v});p.l.position.set(x,1.3,z);p.l.color.set(c);};

  /* ── 磁石 ── 銅線を巻いた鉄の筒。上の面が描いた絵 */
  const topG=(()=>{const g=new T.CircleGeometry(R,72),u=g.attributes.uv,p=g.attributes.position;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/1.6+.5,p.getY(i)/1.6+.5);return g})(),sideG=new T.CylinderGeometry(R-.004,R,.34,72,1,true),sideM=std('#7d8086',.42,.35);
  function puck(name,i){
    const o=new T.Group(),b=mesh(sideG,sideM),f=mesh(topG,std('#fff',.5,0,{map:tex(512,512,g=>{paint(g,'puck'+i,0,0,512,512,COLOR[i]);g.translate(256,260);const ink=i===2?'#17140c':'#fbfaf5';g.shadowColor=i===2?'rgba(255,240,190,.5)':'rgba(0,0,0,.6)';g.shadowBlur=5;g.shadowOffsetY=i===2?2:3;put(g,name,304,230,152,ink,true)})}),[0,.17,0],[-TAU/4,0,0]);
    f.castShadow=false;o.add(b,f);S.add(o);o.free=()=>{f.material.map.dispose();f.material.dispose();o.removeFromParent()};return o;}
  /* ── 札 ── 使い込んだ塗装の鉄板。種別は、色と下の帯の両方で分かる */
  const PB=slab(rr(W,H,.06),.12),PF=sheet(rr(W-.03,H-.03,.05),W,H),steelM=std('#6b6e73',.45,.35),backs={};
  const stripes=(g,x,y,w,h)=>{g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.fillStyle='rgba(18,16,10,.92)';for(let i=x-h;i<x+w+h;i+=56){g.beginPath();g.moveTo(i,y+h);g.lineTo(i+28,y+h);g.lineTo(i+28+h,y);g.lineTo(i+h,y);g.fill()}g.restore()};
  /* 文字も塗装なので、下の鉄板のよごれをうっすら重ねる */
  const wear=(g,n)=>{if(!pics[n])return;g.setTransform(1,0,0,1,0,0);g.globalAlpha=.16;g.drawImage(pics[n],0,0,704,343);g.globalAlpha=1};
  const back=x=>backs[x.kind+x.genre]??=tex(704,343,g=>{const c='#efeadd';paint(g,'plate_back',0,0,704,343,'#22364f');g.strokeStyle=c;g.lineCap=g.lineJoin='round';g.save();g.translate(134,174);g.lineWidth=16;ICON[x.kind]?.(g);g.restore();g.save();g.translate(414,178);put(g,x.genre,430,220,146,c);g.restore();wear(g,'plate_back')});
  const front=x=>tex(704,343,g=>{const n='plate_'+(x.type==='futsuu'?'idle':x.type),[ink,lab]=FACE[x.type],s=`${NAME[x.type]}・${x.genre}`;paint(g,n,0,0,704,343,{atari:'#e8b21c',futsuu:'#e4e0d4',hazure:'#55575a'}[x.type]);
    if(x.type==='atari')stripes(g,14,250,676,76);let f=44;g.font=`900 ${f}px 'Noto Sans JP','Hiragino Sans',sans-serif`;const m=g.measureText(s).width;if(m>440)g.font=`900 ${f*=440/m}px 'Noto Sans JP','Hiragino Sans',sans-serif`;const tw=Math.min(m,440)+58,bw=x.type==='atari'?tw+56:676;
    g.fillStyle=x.type==='hazure'?'#dcdad2':'#17181a';g.beginPath();g.roundRect(352-bw/2,250,bw,76,8);g.fill();g.fillStyle=lab;g.textAlign='left';g.textBaseline='middle';g.fillText(s,352-tw/2+58,290);mark(g,x.type,352-tw/2+22,288,18,lab);
    g.save();g.translate(352,136);put(g,x.text,572,204,146,ink);g.restore();wear(g,n)});
  function card(x){
    const o=new T.Group(),b=mesh(PB,steelM.clone()),f=mesh(PF,std('#fff',.5,0,{map:front(x)}),[0,0,.063]),r=mesh(PF,std('#fff',.5,0,{map:back(x)}),[0,0,-.063],[TAU/2,0,0]);f.castShadow=r.castShadow=false;o.add(b,f,r);S.add(o);
    const all=[b,f,r].map(m=>m.material),base=all.map(m=>m.color.clone());o.dim=v=>all.forEach((m,i)=>m.color.copy(base[i]).multiplyScalar(v));
    o.free=()=>{f.material.map.dispose();all.forEach(m=>m.dispose());o.removeFromParent()};return o;}

  /* ── 光・火花・電弧 ── */
  const flatG=new T.PlaneGeometry(2,2),hoop=HOOP(),soft=SOFT(),L=lights(S,{ring:[flatG,()=>flat('#fff',{...ADD,map:hoop})],flare:[flatG,()=>flat('#fff',{...ADD,map:soft})]}),{ring,flare}=L;
  const B=grains(S,[new T.BoxGeometry(.30,.022,.022)],{n:520,tumble:0,white:'#fff3da',mat:()=>flat('#fff',{...ADD})}),{bit,spray}=B;
  const tailT=tex(256,64,g=>{const p=g.createImageData(256,64);for(let i=0;i<256*64;i++){const u=(i%256)/255,v=(Math.floor(i/256)+.5)/64;p.data.set([255,255,255,255*(1-u)**1.4*Math.sin(v*Math.PI)**1.6],i*4)}g.putImageData(p,0,0)});
  const smokeT=tex(256,256,g=>{for(let i=0;i<26;i++){const a=i*2.4,r=62*Math.sqrt(i/26),x=128+Math.cos(a)*r,y=128+Math.sin(a)*r,q=g.createRadialGradient(x,y,0,x,y,54);q.addColorStop(0,'rgba(190,186,180,.13)');q.addColorStop(1,'rgba(190,186,180,0)');g.fillStyle=q;g.fillRect(0,0,256,256)}});
  const puffs=Array.from({length:14},()=>{const m=new T.Mesh(flatG,flat('#fff',{...OVER,map:smokeT}));m.rotation.x=-TAU/4;m.visible=false;S.add(m);return {m,t:9,d:1}});let pi=0;
  const smoke=(x,z,s,n=3)=>{for(let i=0;i<n;i++){const p=puffs[pi++%puffs.length];Object.assign(p,{t:0,d:rnd(.8,1.5),s:s*rnd(.7,1.2),vx:rnd(-.7,.7),vz:rnd(-1,.2),r:rnd(-1,1)});p.m.position.set(x+rnd(-.4,.4),.21,z+rnd(-.3,.3));p.m.rotation.z=rnd(0,TAU)}};
  /* 電弧。2点の間を、折れ曲がりながら走る。少しの間だけ、形を変えながら光る */
  const AN=15,arcs=Array.from({length:7},()=>{const g=new T.BufferGeometry(),ix=[];for(let i=0;i<AN-1;i++)ix.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);g.setAttribute('position',new T.BufferAttribute(new Float32Array(AN*6),3));g.setIndex(ix);
    const mk=c=>{const m=new T.Mesh(g,flat(c,{...ADD,side:T.DoubleSide}));m.frustumCulled=m.visible=false;S.add(m);return m};return {m:mk('#cfe4ff'),g,t:9,d:1,next:0}});let ai=0;
  const arc=(x0,z0,x1,z1,d=.4,w=.05)=>Object.assign(arcs[ai++%arcs.length],{x0,z0,x1,z1,d,w,t:0,next:0});
  const bend=a=>{const p=a.g.attributes.position,dx=a.x1-a.x0,dz=a.z1-a.z0,l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l;let k=0;for(let i=0;i<AN;i++){const u=i/(AN-1);k=i===0||i===AN-1?0:k*.6+rnd(-1,1)*l*.055;const x=a.x0+dx*u+nx*k,z=a.z0+dz*u+nz*k,w=a.w*rnd(.5,1.3);p.setXYZ(i*2,x+nx*w,.62,z+nz*w);p.setXYZ(i*2+1,x-nx*w,.62,z-nz*w)}p.needsUpdate=true};
  const FX={
    charge(){for(let i=0;i<2;i++){const a=rnd(0,TAU),r=rnd(3.5,7.5),v=r/.42;bit(Math.cos(a)*r,.6,-.4+Math.sin(a)*r*.5,-Math.cos(a)*v,rnd(0,2),-Math.sin(a)*v*.5,any(HOT),.42,rnd(.5,1),3)}if(Math.random()<.12){const x=rnd(-2.2,2.2);arc(x,-2.3,x+rnd(-1,1),1.5,.12,.03)}},
    go({n}){flare(0,-.4,'#fff0d8',5.5,.35,.7);shine(0,-.4,'#ffe2b8',26,.5);for(let i=0;i<n;i++)spray(0,-.4,HOT,24,24,1.3);smoke(0,-.4,2,4)},
    snap({x,z,i}){flare(x,z,COLOR[i],2,.3,.35);shine(x,z,COLOR[i],5,.35);ring(x,z,COLOR[i],R,1.7,.35,.3);spray(x,z,HOT,14,8)},
    aim({x,z,i}){ring(x,z,COLOR[i],2.6,R,.35,.8)},
    rob({x,z,i,v,s}){flare(x,z,'#fff3de',3.8,.35,.9);shine(x,z,'#ffd9a8',26,.45);shine(x,z,COLOR[i],16,.9);ring(x,z,COLOR[i],R,5.6,.7,.7);spray(x,z,HOT,66,20,1.5,Math.atan2(z<0?.5:-.5,-s),1.5);spray(x,z,COLOR[v],16,14,1.1,Math.atan2(z<0?.5:-.5,-s),1.2);smoke(x,z,1.6)},
    flip({x,z}){for(let i=0;i<6;i++){const a=-6.6+i*2.64+rnd(-.6,.6);arc(a,-2.33,a+rnd(-1.4,1.4),1.53,.5,.045)}shine(-3.5,-.4,'#a9ccff',16,.6);shine(3.5,-.4,'#a9ccff',16,.6);ring(x,z,'#fff3de',3,1.2,.3,.8)},
    hit({x,z,dir}){flare(x,z,'#ffe9c6',4.4,.32,.85);shine(x,z,'#ffd9a8',34,.6);ring(x,z,'#ffe2b0',1,5.4,.5,.5);ring(x,z,'#ff9a3c',1,7.4,.75,.35);spray(x,z,HOT,110,19,1.7,dir,2.4);spray(x,z,HOT,40,12,1.2);smoke(x,z,2.2,5)},
    fly({x,y,z,s}){for(let i=0;i<2;i++)bit(x+rnd(-.8,.8),y,z+rnd(-.5,.5),-s*rnd(2,7),rnd(-1,2),rnd(-2,2),any(HOT),.5,1.1,7)},
    open({x,z,type,big}){if(type==='hazure'){smoke(x,z,1.2,2);return}const c=type==='atari'?'#ffc22e':'#f4ead6';flare(x,z,c,big?5.4:2.6,.55,big?.7:.4);shine(x,z,c,type==='atari'?big?26:16:7,.6);if(type==='atari')spray(x,z,HOT,big?56:36,big?15:11,big?1.4:1.1)},
    clash({x,z,i,j}){flare(x,z,'#fff3de',1.3,.2,.7);shine(x,z,'#ffe0b4',5,.25);spray(x,z,HOT,20,11);spray(x,z,COLOR[any([i,j])],3,8)}
  };
  const red=new T.Color(1,.085,.05),blue=new T.Color(.04,.30,1),up=new T.Color(),down=new T.Color();
  return {S,COLOR,puck,card,trail:i=>ribbon(S,COLOR[i],{w:R*.8,opacity:.6,mat:o=>flat(COLOR[i],{...ADD,...o,map:tailT})}),dress,fx:(k,o)=>FX[k](o),
    reset(){L.clear();B.clear();for(const l of [lit,puffs,arcs])l.forEach(p=>{p.t=9})},
    frame({clock,dt,turn,load,boom,surge,fin,win}){
      const k=1-fin,u=(1-Math.cos(turn))/2,swap=4*u*(1-u),pow=(.62+.05*Math.sin(clock*2.1)+load*1.1+boom*1.1+surge*1.3)*(1-swap*.75)*mix(1,.045,fin);
      up.copy(red).lerp(blue,u);down.copy(blue).lerp(red,u);U.up.value.copy(up).multiplyScalar(pow*1.7);U.down.value.copy(down).multiplyScalar(pow*1.7);tube.forEach((l,i)=>{l.color.copy(i?down:up);l.intensity=pow*7*k});
      U.dim.value=mix(1,.10,fin);shade.material.opacity=.62*k;
      lit.forEach((p,i)=>{p.t+=dt;const v=p.t<p.d?p.v*(1-p.t/p.d)**2*k:0;p.l.intensity=v;U.P.value[i].set(p.l.position.x,1.3,p.l.position.z,v*.17);U.C.value[i].copy(p.l.color)});
      puffs.forEach(p=>{p.t+=dt;const q=p.t/p.d;if((p.m.visible=q<1&&k>0)){p.m.position.x+=p.vx*dt;p.m.position.z+=p.vz*dt;p.m.rotation.z+=p.r*dt*.6;p.m.scale.setScalar(p.s*(.5+q));p.m.material.opacity=Math.min(1,q*8)*(1-q)*.9*k}});
      arcs.forEach(a=>{a.t+=dt;const q=a.t/a.d;if((a.m.visible=q<1&&k>0)){if(a.t>=a.next){a.next=a.t+.045;bend(a)}a.m.material.opacity=(1-q)*rnd(.6,1)*k}});
      const w=win?cl(fin*1.2):0,a=clock*2.6;U.spin.value.set(Math.cos(a),Math.sin(a),0,w*.9);
      L.frame(dt,k);B.frame(dt,k);
    }};
}
