/* 磁台のレガシー。暗い客席で、上のライトが、箱と磁石を照らす */
import {$,T,RoundedBoxGeometry,TAU,cl,mix,put,tex,std,flat,mesh,world,glow,legacy,cardFace,RED} from '../kit/kit.js';
import {add,card,light,ARC,hang} from './parts.js';
const TONE={dark:.1,base:.46,max:.62,low:.22};
export default function(){
const S=world(.6),cam=new T.PerspectiveCamera(34,16/9,.1,80);cam.position.set(0,8.6,14.6);cam.lookAt(0,2.35,0);
const floor=glow(),sky=S.children.find(o=>o.isHemisphereLight),sun=S.children.find(o=>o.isDirectionalLight),SKY=sky.intensity,SUN=sun.intensity,look=legacy(S,floor,40);S.add(floor);
let ground=[floor]; // 床に敷く背景。客席の明かりといっしょに暗くする
const dress=k=>{look(k);ground=S.children.filter(o=>o.renderOrder===-1);};
const room=(house,fin)=>{sky.intensity=SKY*house;sun.intensity=SUN*house;const dim=mix(.35,1,cl(house/.62));ground.forEach(o=>o.material.color.setScalar(dim));$('drop').style.opacity=dim;S.shade(1-fin);};
/* 箱 */
const W=14,DZ=5.4,wood=std('#c3c8d6',.5),box=new T.Group();S.add(box);
box.add(mesh(new RoundedBoxGeometry(W,.2,DZ,4,.08),std('#8f96a9',.6),[0,.1,0]));for(const z of [-DZ/2,DZ/2])box.add(mesh(new RoundedBoxGeometry(W+.2,.75,.2,4,.07),wood,[0,.37,z]));for(const x of [-W/2,W/2])box.add(mesh(new RoundedBoxGeometry(.2,.75,DZ,4,.07),wood,[x,.37,0]));
/* 下向きのU字の磁石。前に名前の札が付く */
const hG=new T.ExtrudeGeometry(ARC(),{depth:.5,bevelEnabled:true,bevelSize:.04,bevelThickness:.04,bevelSegments:4,curveSegments:48});hG.translate(0,0,-.25);
const tipG=new RoundedBoxGeometry(.63,.42,.6,4,.05),ropeG=new T.CylinderGeometry(.045,.045,14,10),nameG=new T.PlaneGeometry(2.2,.8),nameB=new RoundedBoxGeometry(2.3,.9,.12,4,.05),redM=std(RED,.38),tipM=std('#ffffff',.3),ropeM=std('#8b90a3',.5);
function magnet(name){
  const f=new T.Mesh(nameG,flat('#fff',{map:tex(660,240,g=>{g.fillStyle='#11131c';g.fillRect(0,0,660,240);g.translate(330,122);put(g,name,600,200,170,'#fff')})}));f.position.set(0,.28,.42);
  const o=hang([mesh(hG,redM),mesh(tipG,tipM,[-.725,-.92,0]),mesh(tipG,tipM,[.725,-.92,0])],[mesh(nameB,std('#11131c',.5),[0,.28,.35]),f],[mesh(ropeG,ropeM,[0,8,0])]);
  o.free=()=>{f.material.map.dispose();f.material.dispose();o.removeFromParent()};return o;}
const waves=[...Array(6)].map(()=>{const m=new T.Mesh(new T.TorusGeometry(1,.03,8,64),flat('#ff9a9c',{transparent:true,depthWrite:false}));m.rotation.x=TAU/4;m.visible=false;S.add(m);return m});

// ── 札 ──
/* ジャンルの面の色。種別の色（黄・白・灰）と磁石の赤は、見分けがつかなくなるので使わない */
const GENRE=['#2456e6','#7a3df0','#007f76','#c2357f','#a34a00','#4a5568'];
/* お題の面に落ちる、上からの光 [上, 下] */
const SHADE={atari:['#fffdf0','#ffdc78'],futsuu:['#ffffff','#c9d0e2'],hazure:['#d3d9ea','#8e97b4']};
const PG=new RoundedBoxGeometry(2.3,1.12,.16,4,.07),PF=new T.PlaneGeometry(2.2,1.02),HG=new T.PlaneGeometry(3.5,2.3);
const soft=tex(256,168,g=>{g.filter='blur(16px)';g.fillStyle='#fff';g.fillRect(48,44,160,80);});
let backs=[];
const genreFace=(name,k)=>tex(704,326,g=>{
  g.fillStyle=GENRE[k%GENRE.length];g.fillRect(0,0,704,326);
  const q=g.createLinearGradient(0,0,0,326);q.addColorStop(0,'rgba(255,255,255,.16)');q.addColorStop(1,'rgba(0,0,0,.22)');g.fillStyle=q;g.fillRect(0,0,704,326);
  g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=7;g.strokeRect(20,20,664,286);g.translate(352,167);put(g,name,600,236,170,'#fff');});
function itemFace(x){
  const t=cardFace(x,true),g=t.image.getContext('2d'),q=g.createRadialGradient(352,-40,60,352,-40,430),[a,b]=SHADE[x.type];
  g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='multiply';q.addColorStop(0,a);q.addColorStop(1,b);g.fillStyle=q;g.fillRect(0,0,704,252);return t; // 下の帯（種別とジャンル）は、そのままの色で読ませる
}
const tile=k=>card({body:PG,skin:()=>std('#ffffff',.4),face:PF,z:.083,back:backs[k],front:itemFace,halo:()=>new T.Mesh(HG,add(soft,{color:'#ffc400',opacity:0}))});
const deck=names=>{backs.forEach(t=>t.dispose());backs=names.map(genreFace);};

// ── 上のライト（1人に1つ） ──
/* 光の色と強さ。拾う前の抽選では、設定した確率のとおりの割合で 当たり・普通・外れ の3つに変わる */
const LIGHT={idle:['#fff0d2',.62],atari:['#ffc93a',1.15],futsuu:['#e4ecff',.8],hazure:['#7f95d8',.38],off:['#fff0d2',0]},DIM=['#fff0d2',.12];
const capG=new T.CylinderGeometry(.16,.4,.42,40,1,true),lidG=new T.CylinderGeometry(.12,.16,.12,24),bulbG=new T.CircleGeometry(.37,40),capM=std('#3a3f4d',.35,.5,{side:T.DoubleSide});
function lamp(){
  const head=new T.Group(),bulb=new T.Mesh(bulbG,flat('#fff'));bulb.rotation.x=TAU/4;bulb.position.y=-.2;head.add(new T.Mesh(capG,capM),new T.Mesh(lidG,capM),bulb);head.children[1].position.y=.26;head.rotation.x=-.75;
  return light(S,{head,bulb,from:LIGHT.idle,spot:4.2});
}
return {S,cam,box,waves,LIGHT,DIM,tone:TONE,dress,room,deck,tile,magnet,lamp};
}
