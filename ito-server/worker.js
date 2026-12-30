/* 百札の部屋。確認用 URL（ブランチごとのプレビュー）でも動くように、Durable Object ではなく D1 を使う。
   変化は、返事を最大20秒待たせる通信（ロングポーリング）で全員に届ける */
import {PLAYS,newRoom,join,play,run,view} from './game.js';

const KEEP=12*60*60*1000; // 最後に動いてから、部屋を消してよくなるまで
const WAITS=20,EVERY=1000,MAX_BYTES=2000;
const json=(o,status=200)=>Response.json(o,{status,headers:{'cache-control':'no-store'}});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TABLE='CREATE TABLE IF NOT EXISTS ito_rooms(code TEXT PRIMARY KEY,v INTEGER NOT NULL,at INTEGER NOT NULL,data TEXT NOT NULL)';

export default {
  async fetch(req,env){
    const url=new URL(req.url),m=/^\/ito\/api\/rooms(?:\/(\d{5}))?$/.exec(url.pathname);
    if(!m)return env.ASSETS.fetch(req);
    if(req.method!=='POST')return json({error:'できない操作です'},405);
    const from=req.headers.get('origin');
    if(from&&from!==url.origin)return json({error:'ほかのサイトからは使えません'},403);
    try{
      if(!m[1])return await create(env.DB);
      const raw=await req.text();if(raw.length>MAX_BYTES)return json({error:'長すぎます'},413);
      let q;try{q=JSON.parse(raw);}catch{}
      if(!q||typeof q!=='object')return json({error:'できない操作です'},400);
      return await sync(env.DB,m[1],q);
    }catch(e){
      if(/no such table/.test(e.message))return json({gone:4004}); // まだ1つも部屋を作っていない
      console.error(e);return json({error:'うまくいきませんでした。もう一度お試しください'},500);
    }
  }
};

/* 部屋の中身 data: {key: 親の合い言葉, tokens: {参加者の合い言葉: 公開ID}, g: 進行} */
async function create(db){
  const key=crypto.randomUUID(),data=JSON.stringify({key,tokens:{},g:newRoom()}),now=Date.now();
  await db.batch([db.prepare(TABLE),db.prepare('DELETE FROM ito_rooms WHERE at<?').bind(now-KEEP)]);
  for(let i=0;i<12;i++){
    const code=String(10000+crypto.getRandomValues(new Uint32Array(1))[0]%90000);
    const r=await db.prepare('INSERT OR IGNORE INTO ito_rooms(code,v,at,data) VALUES(?,1,?,?)').bind(code,now,data).run();
    if(r.meta.changes)return json({code,key});
  }
  return json({error:'部屋を作れませんでした。もう一度お試しください'},503);
}

const load=(db,code)=>db.prepare('SELECT v,data FROM ito_rooms WHERE code=?').bind(code).first();

/* 枚数を選べるようになる前に作られた部屋は、お題からやり直す */
function read(row){const s=JSON.parse(row.data);if(s.g.deal==null){Object.assign(s.g,{turn:s.g.turn??0,deal:1,per:1});run(s.g,{t:'next'});}return s;}

/* q: {role, token, key, v: 手元の版, m: 操作（無ければ、変わるまで待つ）, peek: 部屋があるかだけ見る} */
async function sync(db,code,q){
  if(q.m&&typeof q.m==='object')return act(db,code,q);
  let row=await load(db,code);
  if(q.peek)return json({exists:!!row});
  for(let i=0;row&&row.v===q.v&&i<WAITS;i++){
    await sleep(EVERY);
    const now=await db.prepare('SELECT v FROM ito_rooms WHERE code=?').bind(code).first();
    if(!now)row=null;else if(now.v!==q.v)row=await load(db,code);
  }
  if(!row)return json({gone:4004});
  if(row.v===q.v)return json({same:true});
  const s=read(row),who=whois(s,q);
  return who?json({v:row.v,state:view(s.g,who)}):json({gone:4001});
}

/* 読んだ版のままのときだけ書く。先に別の人が書いていたら、読み直してやり直す（同じカードが2人に出ない） */
async function act(db,code,q){
  for(let i=0;i<20;i++){
    const row=await load(db,code);if(!row)return json({gone:4004});
    const s=read(row),{m}=q;let who,r;
    if(m.t==='hello'&&q.role==='player')({who,...r}=hello(s,q));
    else if(!(who=whois(s,q)))return json({gone:4001});
    else if(who.id&&PLAYS.has(m.t))r=play(s.g,who.id,m);
    else if(who.host)r=run(s.g,m);
    else return json({error:'できない操作です'});
    if(r.error)return json({error:r.error,join:m.t==='hello'});
    if(m.t==='kick')for(const [t,id] of Object.entries(s.tokens))if(id===m.id)delete s.tokens[t];
    const data=JSON.stringify(s);
    if(data===row.data)return json({v:row.v,state:view(s.g,who)});
    const w=await db.prepare('UPDATE ito_rooms SET v=v+1,at=?,data=? WHERE code=? AND v=?').bind(Date.now(),data,code,row.v).run();
    if(w.meta.changes)return json({v:row.v+1,state:view(s.g,who)});
    await sleep(20+Math.random()*60*(i+1));
  }
  return json({error:'混み合っています。もう一度お試しください'},503);
}
function whois(s,{role,token,key}){
  const host=key===s.key; // 親が自分のスマホで遊ぶときは、参加者でもあり親でもある
  if(role!=='player')return {host};
  const id=typeof token==='string'&&Object.hasOwn(s.tokens,token)&&s.tokens[token];return id?{id,host}:null;
}
function hello(s,{token,key,m}){
  if(typeof token!=='string'||!/^[\w-]{16,64}$/.test(token))return {error:'入り直してください'};
  const id=Object.hasOwn(s.tokens,token)?s.tokens[token]:crypto.randomUUID().slice(0,8),r=join(s.g,{id,name:m.name});
  if(!r.error)s.tokens[token]=id;
  return {who:{id,host:key===s.key},...r};
}
