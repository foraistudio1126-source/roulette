/* 18人が同時に入って同時に引いても、カードが重ならないか。BASE は e2e.cjs と同じ */
import assert from 'node:assert/strict';
const BASE=(process.env.BASE||'http://localhost:8787/ito/')+'api/rooms';
const post=async(p,b)=>(await fetch(BASE+p,{method:'POST',body:JSON.stringify(b)})).json();
const {code,key}=await post('',{}),host=m=>post('/'+code,{role:'table',key,m});
const P=Array.from({length:18},(_,i)=>({role:'player',token:crypto.randomUUID(),name:'人'+i}));
const all=m=>Promise.all(P.map(p=>post('/'+code,{...p,m:{...m,name:p.name}})));
for(const r of await all({t:'hello'}))assert.ok(r.state,JSON.stringify(r));
assert.ok((await host({t:'deal',n:2})).state);await all({t:'theme',text:'お題'});const b=await host({t:'ballot'});assert.equal(b.state.cands.length,18);
// 全員が同時に投票しても、数え落とさない
await Promise.all(P.map(async p=>{const {state}=await post('/'+code,{...p,v:0});const i=state.cands.findIndex(c=>!c.mine);return post('/'+code,{...p,m:{t:'vote',i,turn:state.turn}});}));
assert.equal((await post('/'+code,{role:'table',key,v:0})).state.phase,'write');
const t=Date.now(),r=await all({t:'draw'}),n=r.flatMap(x=>x.state?.me.cards.map(c=>c.number));
assert.equal(new Set(n).size,36,JSON.stringify(r.filter(x=>x.error)));
for(const x of await all({t:'send',texts:['答え','答え2']}))assert.ok(x.state,JSON.stringify(x));
// 待ち受け：変わったらすぐ返る。合い言葉が違う人は入れず、親の画面には数字が届かない
const now=await post('/'+code,{role:'table',key,v:0});assert.equal(now.state.players.filter(p=>p.sent).length,18);
assert.ok(!/"number":\d/.test(JSON.stringify(now)));
assert.equal((await post('/'+code,{role:'player',token:'x'.repeat(20),v:0})).gone,4001);
assert.equal((await post('/'+code,{role:'table',key:'ちがう',m:{t:'reveal'}})).state,undefined);
const w=post('/'+code,{role:'table',key,v:now.v});await host({t:'reveal'});const s=Date.now(),got=await w;
assert.equal(got.state.phase,'guess');console.log('OK 18人',s-t,'ms、知らせ',Date.now()-s,'ms');
