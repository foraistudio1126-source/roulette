/* 磁砲の三次元の共通部分：台に立てた大きな磁石に、浮いたプレートが手前から飛んできて吸い付く。
   抽選・進み方・音・判定は各画面（roulette*.html）のまま。ここは、見えなくしてある元のプレート（.plate-wrap）の位置とクラスを毎フレーム読み、
   同じことを三次元で見せるだけ。見た目（磁石・台・プレートの表・背景）は m3.js / hig.js / legacy.js が決める。
   座標は「磁石の面」を 1単位＝K px とした平面で、磁石から離れるほど手前に浮かせる（at） */
import * as T from '../kit/three.module.min.js';
export {T};
export const TAU=Math.PI*2,K=100;
export const SLAM=300; // 磁力反転で、磁石が裏返って戻ってくるまで（ms）
export const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,u)=>a+(b-a)*u,io=u=>u*u*(3-2*u),out=u=>1-(1-u)**3;
export const flat=(color,o={})=>new T.MeshBasicMaterial({color,...o});
export const V=(x,y,z)=>new T.Vector3(x,y,z);
export const rr=(w,h,r)=>{const s=new T.Shape(),x=w/2,y=h/2;s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.absarc(x-r,-y+r,r,-TAU/4,0);s.lineTo(x,y-r);s.absarc(x-r,y-r,r,0,TAU/4);s.lineTo(-x+r,y);s.absarc(-x+r,y-r,r,TAU/4,TAU/2);s.lineTo(-x,-y+r);s.absarc(-x+r,-y+r,r,TAU/2,TAU*3/4);return s;};
export const slab=(s,d,o)=>new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false,curveSegments:20,...o}).translate(0,0,-d/2);
export const sheet=(s,w,h)=>{const g=new T.ShapeGeometry(s,20),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5);return g;};
export const canvasTex=c=>{const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;};
export const paint=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return canvasTex(c);};
const css=c=>`rgb(${c})`;

/* プレートの文字：1行で大きく。小さくなりすぎるときは、言葉の切れ目で2行にする */
const seg=self.Intl?.Segmenter?new Intl.Segmenter('ja',{granularity:'word'}):null;
export function fit(g,text,w,h,max,font,weight=700){
  const size=(l,m)=>{g.font=`${weight} 100px ${font}`;return Math.min(m,w/Math.max(...l.map(s=>g.measureText(s).width))*100,h/l.length/1.2);};
  let L=[text],s=size(L,max);
  if(s<max*.72){const c=seg?[...seg.segment(text)].filter(x=>!x.index||!/^[もをはがにのでとへや]$/.test(x.segment)).map(x=>x.index):[...text].map((_,i)=>i);
    for(const i of c.slice(1)){if(/^[ぁぃぅぇぉっゃゅょァィゥェォッャュョー、。！？!?」』）)]/.test(text.slice(i))||/[「『（(]$/.test(text.slice(0,i)))continue;const l=[text.slice(0,i),text.slice(i)],z=size(l,max*.8);if(z>s*1.12){s=z;L=l;}}}
  return {s,L};
}

/* o: {CX,CY,W,H,D,Y,GEO,THICK,FACE,VIEW,BOX,calm,after,shadow,tail,rings,bits,streak,bolt,selfHit,nearDown}
   W/H/D: プレートの大きさ（単位） / Y: 磁石の中心の高さ / GEO: 画面側の G に重ねる値（px）。OX/OY が待機の楕円、R が磁石の半径
   THICK: 磁石の厚さ / FACE: 付いたプレートの奥行きの位置 / VIEW: カメラ（[横の向き,縦の向き,距離,磁石の中心を置く画面の高さ]）
   BOX: 元のプレート（.plate-box）の大きさ（px） / after: この canvas の後ろに置く / selfHit: 吸着の合図のクラスがない画面 */
export function stage(o){
  const {CX,CY,W,H,D,Y,GEO,THICK,FACE,VIEW,BOX,calm,near=[.9,1.7,.3],lift=[.31,.2]}=o;
  const cv=document.createElement('canvas');cv.id='gl3';
  const R=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});o.after.after(cv);
  let q=1.5;const size=()=>{R.setPixelRatio(cl(innerWidth*devicePixelRatio/1920,.6,q));R.setSize(1920,1080,false);};size();addEventListener('resize',size);
  const S=new T.Scene(),cam=new T.PerspectiveCamera(30,16/9,.1,120),C=V(0,Y,0);
  const add=(m,x=0,y=0,z=0,to=S)=>{m.position.set(x,y,z);to.add(m);return m;};
  const M=add(new T.Group(),0,Y,0),disc=new T.Group(),stand=new T.Group();M.add(disc);S.add(stand);
  const disk=new T.CircleGeometry(1,40),blob=(op=.16)=>{const m=add(new T.Mesh(o.shadowGeo||disk,flat(o.shadow,{transparent:true,opacity:op,depthWrite:false,...o.shadowMat})),0,.02);m.rotation.x=-TAU/4;return m;};

  /* 磁石の面の px → 三次元の位置。u: 0＝付いた所、1＝待機の所。下のプレートほど大きく手前に出し、ボタンに掛からない高さに上げる */
  function at(x,y,v=V(0,0,0)){
    const dx=x-CX,dy=y-CY,u=Math.max(0,(Math.hypot(dx/GEO.OX,dy/GEO.OY)-.78)/.22),r=Math.hypot(dx,dy)||1,n=near[0]*Math.abs(dx)/r+(dy>0?near[1]:near[2])*Math.abs(dy)/r;
    v.set(dx/K,Math.max(1.05,Y-dy/K*(1-(dy>0?lift[0]:lift[1])*Math.min(1,u))),FACE+n*Math.min(u,1.25));v.u=u;return v;
  }

  // ── プレート ──
  const TRI=()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));return g;};
  const cache=new Map(); // 表の絵。同じ文字は使い回す
  const faceOf=(key,make)=>{let t=cache.get(key);if(t)cache.delete(key);else t=make();cache.set(key,t);
    if(cache.size>70)for(const [k,v] of cache){if(P.some(p=>p.key===k))continue;v.dispose();cache.delete(k);break;}return t;};
  let P=[],look=null;
  function build(list){
    P.forEach(p=>{S.remove(p.o,p.sh,p.tail);p.mats.forEach(m=>m.dispose());p.tail.geometry.dispose();p.tail.material.dispose();p.sh.material.dispose();});
    P=list.map((pd,i)=>{
      const g=new T.Group();S.add(g);
      /* 飛んだ跡。どの部品よりも先に描くので、いつも後ろに見える */
      const tail=new T.Mesh(TRI(),flat(o.tail,{side:T.DoubleSide,depthWrite:false,depthTest:false,...o.tailMat}));tail.renderOrder=-5;tail.frustumCulled=false;tail.visible=false;S.add(tail);
      const p={pd,i,o:g,sh:blob(),tail,key:'',names:'',cls:new Set(),t:{},log:[],h:i*1.7,pos:V(0,0,0),mats:[]};look.make(p);return p;
    });
  }
  /* 状態のクラスは画面ごとに頭の文字が違う（fx-fly / sp-fly / fly）ので、そろえて覚える。up（昇格の色）は new と同じに扱う */
  function flags(p,now){
    const s=p.pd.box.className;if(s!==p.names){p.names=s;const had=p.cls;p.cls=new Set(s.split(/\s+/).map(n=>n.replace(/^(fx|sp)-/,'')));if(p.cls.has('up'))p.cls.add('new');for(const n of p.cls)if(!had.has(n))p.t[n]=now;}
    if(p.pd.dropped){if(!p.gone){p.gone=true;p.t.fall=now;}}else p.gone=false;
  }

  // ── 波紋・火花・稲妻（画面側の shockwaves・pShocks・sparks を、そのまま三次元に置く） ──
  const rings=[];
  function ring(i,x,y,z,r,col,a,thin){
    const m=rings[i]=rings[i]||add(new T.Mesh(o.rings[0],flat('#fff',{transparent:true,depthWrite:false,...o.ringMat})));m.visible=true;m.geometry=o.rings[thin?1:0];m.position.set(x,y,z);m.scale.setScalar(r*2/K);m.material.color.setStyle(css(col));m.material.opacity=Math.min(1,a);
  }
  const N=o.bitMax||700,NB=o.bits.length,bits=o.bits.map(g=>{const m=new T.InstancedMesh(g,o.bitMat||flat('#fff',{side:T.DoubleSide}),N);m.setColorAt(0,new T.Color());m.frustumCulled=false;m.count=0;S.add(m);return m;}),cols={},J=new T.Object3D(),dark=new T.Color();
  const BN=11,bolt=o.bolt.map(([w,c,ord,more])=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(BN*6),3));g.setIndex([...Array(BN-1)].flatMap((_,i)=>[i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2]));
    const m=new T.Mesh(g,flat(c,{side:T.DoubleSide,transparent:true,depthTest:false,...more}));m.renderOrder=ord;m.frustumCulled=false;m.visible=false;m.w=w;S.add(m);return m;});
  function zap(a,b){
    const d=b.clone().sub(a),n=d.clone().cross(cam.position.clone().sub(a)).normalize(),z=[...Array(BN)].map((_,i)=>i&&i<BN-1?(i%2?1:-1)*(calm()?.22:.16+Math.random()*.2):0);
    bolt.forEach(m=>{const p=m.geometry.attributes.position;m.visible=true;for(let i=0;i<BN;i++){const c=a.clone().addScaledVector(d,i/(BN-1)).addScaledVector(n,z[i]);p.setXYZ(i*2,...c.clone().addScaledVector(n,m.w/2));p.setXYZ(i*2+1,...c.addScaledVector(n,-m.w/2));}p.needsUpdate=true;});
  }

  // ── カメラ ──
  let eye=[...VIEW.idle],shake=0,last=0,hit=0,was=null,slow=0;
  function aim(view,dt,t){
    const to=VIEW[view],k=calm()?1:1-Math.exp(-dt*(view==='spin'?.9:view==='idle'?3:5));eye=eye.map((v,i)=>mix(v,to[i],k));
    const [az,el,d,y]=eye,sway=calm()?0:Math.sin(t*.5)*.012,j=()=>(Math.random()-.5)*shake;shake*=Math.exp(-dt*11);if(calm())shake=0;
    cam.position.set(Math.sin(az+sway)*Math.cos(el)*d+j(),Y+Math.sin(el)*d+j(),Math.cos(az+sway)*Math.cos(el)*d);cam.lookAt(C);cam.setViewOffset(1920,1080,0,540-y,1920,1080);cam.updateMatrixWorld();
  }
  const spot=(v,r={})=>{const p=v.clone().project(cam);r.x=(p.x+1)*960;r.y=(1-p.y)*540;return r;};
  const refont=()=>{cache.forEach(t=>t.dispose());cache.clear();P.forEach(p=>{p.key='';});look?.refont?.();};
  document.fonts?.addEventListener('loadingdone',refont);
  const A=V(0,0,0),B=V(0,0,0);

  const api={G:GEO,SLAM,build,
    /* 吸着位置（roulette-design.html の getSnapPos と同じ）。プレート同士が重ならず、磁石のふちに少しかぶる */
    snap(ang,n){
      const c=Math.cos(ang),s=Math.sin(ang),bite=20;
      if(Math.abs(c)<.01)return [CX,CY+Math.sign(s)*Math.max(GEO.R+GEO.H/2-bite,n>=5?GEO.H*1.5+16:0)];
      return [CX+Math.sign(c)*(GEO.R+GEO.W/2-bite),CY+(Math.abs(s)<.01?0:Math.sign(s)*(GEO.H/2+6))];
    },
    /* 磁力反転で飛ばす先。傾いても、画面の端・となり・テロップに掛からない所 */
    fly:pd=>{const c=Math.cos(pd.angle);return Math.abs(c)<.01?[CX,CY+(pd.oy<CY?-300:300)]:[CX+Math.sign(c)*495,pd.oy<CY-1?Math.max(pd.oy,CY-190):Math.min(pd.oy,CY+190)];},
    /* s: {plates,ang,glow,tween,turn,shockwaves,pShocks,sparks,bolt,covered,view,idle}
       tween: 磁力反転 {from,t0,dur} / turn: 減速中 {t0,dur} / covered: 全体表示で隠れている間は描かない / view: VIEW の名前 / idle: 待機中 */
    frame(s){
      const now=performance.now(),dt=Math.min(.05,(now-last)/1000||.016),t=now/1000,still=calm();
      if(!s.covered&&last){slow=now-last>30?slow+1:Math.max(0,slow-1);if(slow>50&&q>.75){q-=.25;slow=0;size();}} // 描く速さが足りない機械では、細かさを下げる
      last=now;if(s.covered){eye=[...VIEW.front];return;}
      aim(s.view,dt,t);
      /* 磁石：回る。磁力反転では、いったん奥へ下がって縦に裏返り、手前へ戻った勢いで1枚を弾く */
      const tw=!still&&s.tween,e=tw?(now-tw.t0)/Math.min(tw.dur,SLAM+10):0;
      disc.rotation.z=-(tw?tw.from:s.ang);M.rotation.x=tw?-Math.PI*io(cl((e-.18)/.78)):0;
      let z=tw?-2.6*Math.sin(Math.PI*cl(e)):0;if(tw&&e>=1&&was!==tw&&!s.idle){was=tw;shake=.22;hit=now;}
      const bump=still?0:Math.exp(-(now-hit)/110)*Math.sin((now-hit)/34)*.24,g=1+s.glow*.03;M.position.z=z-bump;stand.position.z=z;M.scale.setScalar(g);
      const stuck=s.plates.some(p=>p.state==='locked');
      look.tick({s,t,now,dt,still,tw,stuck,z});

      P.forEach((p,i)=>{
        flags(p,now);const {pd,o:g3}=p,c=p.cls;look.dress(p,now);const st=getComputedStyle(pd.wrap),x=parseFloat(st.left),y=parseFloat(st.top),v=at(x,y,p.pos),u=v.u,has=n=>c.has(n),since=n=>has(n)?(now-p.t[n])/1000:1e9,dx=(x-CX)/K,dy=(y-CY)/K,r=Math.hypot(dx,dy)||1,lean=Math.min(1,u);
        let rx=-dy/r*.2*lean,ry=-dx/r*.4*lean,rz=0,k=1,vis=true;
        if(has('ng'))v.z=Math.max(v.z,2.1*(1-lean)+v.z*lean);                                  // 反発は、磁石の手前でぶつかる
        if(has('fly')){const f=cl(u/.4),a=since('fly');v.z+=1.5*f;k=1+.06*f;if(!still){rx+=(1-out(cl(a/.42)))*TAU*f;if(a>.42){v.x+=Math.sin(t*61+i)*.035*f;v.y+=Math.cos(t*53)*.035*f;rz=Math.sin(t*19)*.03*f;}}
          if(has('pop')){const b=since('pop');k*=1+.16*Math.exp(-b*7);if(!still)ry+=(1-out(cl(b/.4)))*TAU;}}
        else if(has('new')&&!still)k=1+.14*Math.exp(-since('new')*7),ry+=(1-out(cl(since('new')/.4)))*TAU;
        else if(pd.state!=='locked'&&has('locked')&&!still){const a=since('locked');if(a<.4){rx+=(1-out(a/.4))*TAU;v.z+=Math.sin(a/.4*Math.PI)*.5;}} // 決まった1枚は、1回転して見せる
        if(!still){
          const idle=pd.state==='locked'?0:lean;v.y+=Math.sin(t*1.7+p.h)*.045*idle;rz+=Math.sin(t*1.3+p.h)*.012*idle;
          if(s.turn?.dur&&pd.state!=='locked'){const w=cl((now-s.turn.t0)/s.turn.dur);v.x+=Math.sin(t*67+p.h)*.03*w*w*lean;v.y+=Math.cos(t*59+p.h)*.03*w*w*lean;} // 吸い寄せられる前の震え
          if(o.selfHit){if(pd.state!=='locked')p.on=0;else if(!p.on&&u<.02){p.on=now;hit=now;shake=.2;}}
          const a=has('snap-anim')?since('snap-anim'):p.on?(now-p.on)/1000:9;
          if(a<1){if(has('snap-anim')&&p.done!==p.t['snap-anim']){p.done=p.t['snap-anim'];hit=now;shake=.2;}const w=Math.exp(-a*7);rz+=Math.sin(a*27+i)*.055*w;k*=1+Math.cos(a*21)*.09*w;}
        }
        if(has('counting')&&has('notify')&&!still)k*=1+.05*Math.sin(cl(since('notify')/1.5)*Math.PI*6)**2;
        if(pd.dropped){ // 離脱：床に落ちて、倒れて消える
          const a=(now-p.t.fall)/1000;p.from=p.from||p.pos.clone();const f=p.from,w=cl(a/.46)**2,b=a>.46?Math.exp(-(a-.46)*6)*Math.abs(Math.sin((a-.46)*13))*.4:0;
          v.set(f.x+Math.sign(f.x)*.2*w,mix(f.y,.2,w)+b,mix(f.z,.3,w));rx=-TAU/4*w+b*.4;ry=0;rz=.2*w;k=a>1.1?Math.max(.001,1-(a-1.1)/.22):1;vis=k>.01;
        }else p.from=null;
        g3.position.copy(v);g3.rotation.set(rx,ry,rz,'YXZ');g3.scale.setScalar(k);g3.visible=vis;
        const flash=has('counting')&&has('notify')&&Math.sin(cl(since('notify')/1.5)*Math.PI*6)**2>.4;
        look.pose?.(p,{has,since,t,flash,focus:pd.box.matches(':focus-visible'),stuck:pd.state==='locked'});
        const up=v.y;p.sh.visible=vis;p.sh.position.set(v.x,.02+i*.001,v.z-.1);p.sh.scale.set(W*.44*(1-up*.03),.5*(1-up*.03),1);p.sh.material.opacity=(has('dim')?.08:.2)*(1-cl(up/9))*(o.shadowK||1);
        /* 跡：0.09秒前の位置から引く */
        p.log.push([now,v.clone()]);while(p.log.length>2&&p.log[1][0]<now-90)p.log.shift();
        const go=B.copy(p.log[0][1]).sub(v),len=go.length();p.tail.visible=vis&&!still&&!pd.dropped&&!s.idle&&len>.75&&len<9;
        if(p.tail.visible){const n=A.copy(cam.position).sub(v).cross(go).normalize(),h=.62,e=go.multiplyScalar(1.9).add(v),a=p.tail.geometry.attributes.position;a.setXYZ(0,v.x+n.x*h,v.y+n.y*h,v.z+n.z*h);a.setXYZ(1,v.x-n.x*h,v.y-n.y*h,v.z-n.z*h);a.setXYZ(2,e.x,e.y,e.z);a.needsUpdate=true;}
        /* お題を押せるように、見えない元のプレートを、見えている場所に重ねる */
        if(look.judge(pd)){const c=spot(v),w=spot(A.set(v.x+W/2,v.y,v.z)).x-spot(B.set(v.x-W/2,v.y,v.z)).x;pd.box.style.transform=`translate(${(c.x-x).toFixed(1)}px,${(c.y-y).toFixed(1)}px) scale(${(w/BOX[0]).toFixed(3)},${(w*H/W/BOX[1]).toFixed(3)})`;}
        else if(pd.box.style.transform)pd.box.style.transform='';
      });

      let n=0;
      for(const w of s.shockwaves)if(n<60)ring(n++,0,Y,Math.min(.6,w.r/600)+M.position.z,w.r,w.col,w.a);
      for(const w of s.pShocks)if(n<60){const p=P.find(p=>Math.hypot(p.pd.ix-w.x,p.pd.iy-w.y)<30&&p.pd.state==='locked')||P.find(p=>Math.hypot(p.pd.ox-w.x,p.pd.oy-w.y)<30),v=p?p.pos:at(w.x,w.y,A);ring(n++,v.x,v.y,p?v.z-.24:2.4,w.r+60,w.col,w.a,true);}
      for(;n<rings.length;n++)rings[n].visible=false;
      const m=Array(NB).fill(0);
      for(const b of s.sparks){const i=Math.floor(b.size*10)%NB;if(m[i]>=N)continue;if(b.z===undefined){b.z=.6-Math.random()*1.6;b.vz=-Math.random()*.05;}b.z+=b.vz; // 文字に掛からないよう、プレートの後ろを飛ばす
        J.position.set((b.x-CX)/K,Y-(b.y-CY)/K,b.z);
        const c=cols[b.col]=cols[b.col]||new T.Color(css(b.col));
        if(o.streak){const w=b.size*Math.min(1,b.life*1.6)*o.streak;J.rotation.set(0,0,Math.atan2(-b.vy,b.vx));J.scale.set(w+Math.hypot(b.vx,b.vy)*.045*b.life,w,1);bits[i].setColorAt(m[i],dark.copy(c).multiplyScalar(cl(b.life*1.4)));}
        else{J.rotation.set(b.x*.012,b.y*.014,b.x*.01);J.scale.setScalar(Math.max(.001,b.size*b.life*.055));bits[i].setColorAt(m[i],c);}
        J.updateMatrix();bits[i].setMatrixAt(m[i]++,J.matrix);}
      bits.forEach((b,i)=>{b.count=m[i];if(m[i]){b.instanceMatrix.needsUpdate=true;b.instanceColor.needsUpdate=true;}});
      const ng=s.bolt&&P.filter(p=>p.cls.has('ng'));bolt.forEach(b=>{b.visible=false;});if(ng?.length===2)zap(ng[0].pos,ng[1].pos);
      R.render(S,cam);
    },
    /* 確認用：プレートの、画面の上での四隅 */
    rects:()=>P.filter(p=>p.o.visible).map(p=>{const l=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>spot(V(a*W/2,b*H/2,D/2).applyEuler(p.o.rotation).multiplyScalar(p.o.scale.x).add(p.o.position)));return [Math.min(...l.map(p=>p.x)),Math.min(...l.map(p=>p.y)),Math.max(...l.map(p=>p.x)),Math.max(...l.map(p=>p.y))].map(Math.round);})};
  return {S,cam,R,M,disc,stand,add,blob,faceOf,spot,at,start:l=>{look=l;return api;}};
}
