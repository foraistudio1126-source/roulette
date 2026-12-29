/* 磁遊のデザインで共通に使う部品。
   デザインのファイルは、次のものを返す関数を default で出す。大きさ（磁石の半径 R、札 2.3×1.12）とカメラは、どのデザインも同じにする
     S, COLOR（人ごとの色）, dress(背景の名前)
     puck(名前, 何人目)  磁石。表が上（+y）。free() で消す。tick({clock,v,on}) があれば毎コマ呼ばれる（v は速さ、on は付いてからの秒数か null）
     card(お題)         札。表が +z、裏が型の名前。dim(明るさ) と free()
     trail(何人目)      磁石のうしろの軌跡。{m, set(通った場所, 高さ), free()}
     fx(種類, 引数)     光や火花。種類は play.html の fx( を参照
     frame(引数)        毎コマ。盤の色や光を動かす。turn はN と S が入れ替わる角度（0→π）、fin は結果を並べる度合い
     reset()            並べ直したとき */
import {T,TAU,cl,mix,out,rnd,any,flat,tex} from '../kit/kit.js';
export const R=.74,TN=24,ADD={transparent:true,depthWrite:false,blending:T.AdditiveBlending},OVER={transparent:true,depthWrite:false};
/* 結果の前に落ちる幕。透ける物として描くと、手前へ飛んでくる札より後に描かれて隠してしまうので、不透明な物の並びの中で混ぜる */
export const VEIL={blending:T.CustomBlending,depthWrite:false,depthTest:false};
const reel=(S,n,make)=>{const l=Array.from({length:n},()=>{const m=make();m.visible=false;S.add(m);return {m,t:9,d:1}});let i=0;return {l,next:()=>l[i++%n]}};
const radial=stops=>g=>{const q=g.createRadialGradient(256,256,0,256,256,256);for(const [a,v] of stops)q.addColorStop(a,`rgba(255,255,255,${v})`);g.fillStyle=q;g.fillRect(0,0,512,512)};
export const SOFT=()=>tex(512,512,radial([[0,1],[.25,.55],[1,0]])),HOOP=()=>tex(512,512,radial([[0,0],[.72,0],[.86,.35],[.94,1],[.97,.9],[1,0]])),LINE=()=>tex(512,512,radial([[0,0],[.955,0],[.965,1],[.985,1],[.995,0],[1,0]]));

/* 広がる輪と、その場の光。[半径1の平らな形, 材質を作る関数] で渡す。y は輪と光の高さ、spin は向きのばらつき */
export function lights(S,{ring:[rg,rm],flare:[fg,fm],nr=20,nf=12,spin=0,y=[.56,.6],grow=u=>.6+.4*out(u),fade=u=>(1-u)**2}){
  const make=(g,m)=>()=>{const o=new T.Mesh(g,m());o.rotation.x=-TAU/4;return o},rings=reel(S,nr,make(rg,rm)),flares=reel(S,nf,make(fg,fm));
  return {
    /* r0 から r1 まで広がる。r0 が大きければ縮む */
    ring(x,z,c,r0,r1,d=.6,a=.9){const p=rings.next();Object.assign(p,{t:0,d,a,r0,r1});p.m.position.set(x,y[0],z);p.m.material.color.set(c);p.m.rotation.z=spin&&rnd(0,spin);},
    flare(x,z,c,r,d=.45,a=.9){const p=flares.next();Object.assign(p,{t:0,d,a,r});p.m.position.set(x,y[1],z);p.m.material.color.set(c);p.m.rotation.z=spin&&rnd(0,spin);},
    clear(){[...rings.l,...flares.l].forEach(p=>{p.t=9})},
    frame(dt,k){
      for(const p of rings.l){p.t+=dt;const u=p.t/p.d;if((p.m.visible=u<1&&k>0)){p.m.scale.setScalar(mix(p.r0,p.r1,out(u)));p.m.material.opacity=p.a*(1-u)*k}}
      for(const p of flares.l){p.t+=dt;const u=p.t/p.d;if((p.m.visible=u<1&&k>0)){p.m.scale.setScalar(Math.max(.001,p.r*grow(u)));p.m.material.opacity=p.a*fade(u)*k}}
    }};
}
/* 飛び散る粒。geos の形をまぜて使う。floor は盤の高さ、mix2 は3つに1つまぜる色 */
export function grains(S,geos,{n=420,mat=()=>flat('#fff'),white='#ffffff',floor=.24,tumble=.7}={}){
  const per=Math.floor(n/geos.length),M=geos.map(g=>{const m=new T.InstancedMesh(g,mat(),per);m.frustumCulled=false;S.add(m);return m}),B=Array.from({length:per*geos.length},()=>({t:1,d:1})),dum=new T.Object3D(),tmp=new T.Color();let bi=0;
  M.forEach(m=>{for(let i=0;i<per;i++)m.setColorAt(i,tmp.set('#fff'))});
  const bit=(x,y,z,vx,vy,vz,c,d,s=1,g=16)=>{const i=bi++%B.length,m=M[i%M.length];Object.assign(B[i],{x,y,z,vx,vy,vz,d,s,g,t:0,r:rnd(0,TAU)});m.setColorAt(Math.floor(i/M.length),tmp.set(c));m.instanceColor.needsUpdate=true;};
  return {bit,
    spray(x,z,c,n,v,s=1,dir=null,wide=TAU){for(let i=0;i<n;i++){const a=dir==null?rnd(0,TAU):dir+rnd(-wide/2,wide/2),k=v*rnd(.35,1);bit(x,.55,z,Math.cos(a)*k,rnd(1,6),Math.sin(a)*k,i%3?(Array.isArray(c)?any(c):c):white,rnd(.35,.8),s*rnd(.6,1.3));}},
    clear(){B.forEach(p=>{p.t=9})},
    frame(dt,k){B.forEach((p,i)=>{if(p.t<p.d){p.t+=dt;p.vy-=p.g*dt;const c=Math.exp(-1.8*dt);p.vx*=c;p.vz*=c;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.y<floor){p.y=floor;p.vy*=-.4}p.r+=dt*9;dum.position.set(p.x,p.y,p.z);dum.rotation.set(p.r*tumble,-Math.atan2(p.vz,p.vx),0);dum.scale.setScalar(p.s*cl((1-p.t/p.d)*2)*k)}else dum.scale.setScalar(0);dum.updateMatrix();M[i%M.length].setMatrixAt(Math.floor(i/M.length),dum.matrix)});M.forEach(m=>{m.instanceMatrix.needsUpdate=true})}};
}
/* 磁石のうしろに伸びる帯。w は太さ */
export function ribbon(S,c,{w=R*.86,mat=o=>flat(c,{...ADD,...o}),opacity=.6}={}){
  const p=new Float32Array((TN+1)*6),g=new T.BufferGeometry(),ix=[];for(let i=0;i<TN;i++)ix.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(Array.from({length:TN+1},(_,i)=>[i/TN,0,i/TN,1]).flat()),2));g.setIndex(ix);
  const m=new T.Mesh(g,mat({side:T.DoubleSide,opacity}));m.frustumCulled=false;S.add(m);
  return {m,free(){g.dispose();m.material.dispose();m.removeFromParent()},set(h,y){for(let i=0;i<=TN;i++){const a=h[Math.min(i,h.length-1)],b=h[Math.min(i+1,h.length-1)],c=h[Math.max(0,Math.min(i,h.length-1)-1)],dx=c[0]-b[0],dz=c[1]-b[1],l=Math.hypot(dx,dz)||1,k=w*(1-i/TN)**.8;p.set([a[0]-dz/l*k,y,a[1]+dx/l*k,a[0]+dz/l*k,y,a[1]-dx/l*k],i*6)}g.attributes.position.needsUpdate=true}};
}
/* 型の記号（制限型・クリア型・時間型）。中心が原点、半径 42 */
export const ICON={
  limit(g){g.beginPath();g.arc(0,0,42,0,TAU);g.stroke();g.beginPath();g.moveTo(-29,-29);g.lineTo(29,29);g.stroke();},
  clear(g){g.beginPath();g.moveTo(-40,2);g.lineTo(-12,32);g.lineTo(42,-32);g.stroke();},
  time(g){g.beginPath();g.arc(0,0,42,0,TAU);g.stroke();g.beginPath();g.moveTo(0,-24);g.lineTo(0,2);g.lineTo(18,14);g.stroke();}};
