/* 磁台のデザインで共通に使う部品。
   デザインのファイルは、次のものを返す関数を default で出す。大きさ（札 2.3×1.12、箱 14×5.4、磁石の横幅 2・先の高さ -1.13）とカメラは、どのデザインも同じにする
     S, cam, box（手前に引く台）, waves（磁石の下に出る波。空でもよい）
     LIGHT・DIM  ライトの [色, 強さ]。idle・atari・futsuu・hazure・off と、弾かれている間
     tone       箱の札の明るさ。dark=客席が暗いとき・base=ふだん・max=ライトで足す分・low=結果の前の暗さ
     dress(背景の名前), room(客席の明るさ, 大きく並べる度合い), deck(ジャンル名の列), tile(何枚目), magnet(名前, 何人目), lamp()
     fx(種類, 位置, お題), frame(毎コマ), reset(並べ直したとき)  あれば呼ばれる */
import {T,TAU,cl,mix,tex,flat} from '../kit/kit.js';
/* 磁石の組み立て。hand: タイマーで回る磁石 / face: 名札 / hold: つり具 */
export const hang=(hand,face,hold)=>{const o=new T.Group();for(const [k,l] of Object.entries({hand,face,hold}))o.add(o[k]=new T.Group().add(...l));return o;};
export const add=(map,o={})=>flat('#fff',{map,transparent:true,depthWrite:false,blending:T.AdditiveBlending,...o});
/* 下向きのU字の形。half: 1 なら右半分、-1 なら左半分だけ */
export function ARC(half=0){
  const s=new T.Shape(),a=half<0?TAU/4:0,b=half>0?TAU/4:TAU/2;s.absarc(0,0,1,a,b,false);
  if(half<=0){s.lineTo(-1,-.75);s.lineTo(-.45,-.75);s.lineTo(-.45,0);}s.absarc(0,0,.45,b,a,true);
  if(half>=0){s.lineTo(.45,-.75);s.lineTo(1,-.75);s.lineTo(1,0);}return s;}
/* 裏がジャンル、表がお題の札。turn が半回転のときにジャンルが見える。
   body: 板の形 / skin(): 板の素材 / face: 面の形 / z: 面の位置 / back: ジャンルの絵 / front(x): お題の絵 / mat(map): 面の素材 / halo(): あたりの後ろの光 / side(x,i): お題が見えているときの板の色。拾う前に種別が分からないように、表を向くまでは skin の色のまま */
export function card({body,skin,face,z,back,front,halo,mat=map=>flat('#fff',{map}),side}){
  const o=new T.Group(),turn=o.turn=new T.Group(),m=[].concat(skin()),base=m.map(x=>x.color.clone()),lit=base.map(x=>x.clone()),b=new T.Mesh(body,m.length>1?m:m[0]),g=new T.Mesh(face,mat(back));let f=null,cur=null,h=null;
  g.position.z=-z;g.rotation.x=TAU/2;b.castShadow=true;turn.rotation.x=TAU/2;turn.add(b,g);o.add(turn);
  const paint=(k,map)=>{k.map=map;if(k.emissiveMap)k.emissiveMap=map;k.needsUpdate=true;};
  o.item=x=>{if(x===cur)return;cur=x;const map=front(x);if(!f){f=new T.Mesh(face,mat(map));f.position.z=z;turn.add(f);h=halo();h.position.z=-.14;h.visible=false;o.add(h);}else{f.material.map.dispose();paint(f.material,map);}if(side)lit.forEach((c,i)=>c.set(side(x,i)));};
  o.tint=c=>{const now=turn.rotation.x>TAU*.75?lit:base;m.forEach((x,i)=>x.color.copy(now[i]).multiply(c));for(const k of [g,f])if(k){k.material.color.copy(c);k.material.emissive?.copy(c);}};
  o.halo=v=>{if(h){h.material.opacity=v;h.visible=v>.01;}};
  o.free=()=>{f?.material.map.dispose();[...m,g.material,f?.material,h?.material].forEach(x=>x?.dispose());o.removeFromParent();};
  return o;
}
export const ray=tex(256,512,g=>{const d=g.createImageData(256,512);for(let y=0;y<512;y++)for(let x=0;x<256;x++){const v=y/511,w=mix(.13,.95,v),u=Math.abs(x-127.5)/127.5/w,i=(y*256+x)*4;d.data[i]=d.data[i+1]=d.data[i+2]=255;d.data[i+3]=255*cl(1-u)**1.4*(1-v)**1.15*cl(v*14);}g.putImageData(d,0,0);});
export const spark=tex(128,128,g=>{const q=g.createRadialGradient(64,64,2,64,64,62);q.addColorStop(0,'#fff');q.addColorStop(.25,'rgba(255,255,255,.5)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,128,128);});
const rayG=new T.PlaneGeometry(1,1).translate(0,-.5,0),haloG=new T.PlaneGeometry(1.9,1.3);
/* 上のライト。head: 灯具 / bulb: 光る面 / from: はじめの [色, 強さ] / spot: 箱を照らす明かりの強さ（0 なら置かない） / glow・haze: 灯具のまわりと、光の筋の濃さ / mat(map): 光の素材 */
export function light(S,{head,bulb,from,spot=0,glow=.9,haze=.5,map=ray,mat=add}){
  const o=new T.Group(),halo=new T.Mesh(haloG,mat(spark)),beam=new T.Mesh(rayG,mat(map)),front=new T.Mesh(rayG,mat(map)),s=spot?new T.SpotLight('#fff',0,0,.3,.9,0):null;
  halo.position.set(0,-.16,.5);beam.position.set(0,-.12,-.3);front.position.set(0,-.12,1);o.add(head,halo,beam,front);S.add(o);if(s)S.add(s,s.target);
  const L={o,head,beam,front,spot:s,wash:0,c:new T.Color(from[0]),v:from[1],
    show(){const v=Math.max(0,L.v);bulb.material.color.copy(L.c).multiplyScalar(mix(.12,1,cl(v*1.6)));for(const [m,k] of [[halo,glow],[beam,haze],[front,L.wash]]){m.material.color.copy(L.c);m.material.opacity=cl(v*k);}front.visible=L.wash>.005;if(s){s.color.copy(L.c);s.intensity=v*spot;}},
    free(){[bulb,halo,beam,front].forEach(m=>m.material.dispose());o.removeFromParent();if(s){s.target.removeFromParent();s.removeFromParent();s.dispose();}}};
  return L;
}
