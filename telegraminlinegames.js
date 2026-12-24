'use strict';
// Controls Telegram inline invitations only; in-app games and tournaments are independent.
const ITEMS = Object.freeze([
  ['mini','🎮','Shashka · Mini App'], ['intl','🎮','100 katakli shashka'], ['board','⚫','Shashka · Telegram doskasi'],
  ['memory','🧠','Xotira'], ['ug','🏁','Ugolki'], ['go','⚪','Go 9×9'], ['gomoku','⭕','Gomoku']
].map(Object.freeze));
const KEYS = new Set(ITEMS.map(x=>x[0]));
const MESSAGE = 'Bu Telegram o‘yini vaqtincha yopilgan.';
function enabled(db,key) { return !KEYS.has(key) || db.telegramInlineGames?.[key] !== false; }
function allowed(key) { const s=require('./store'); return !KEYS.has(key) || (s.isReady() && enabled(s.db,key)); }
function snapshot(db) { return {items:ITEMS.map(([key,icon,name])=>({key,icon,name,on:enabled(db,key)}))}; }
function apply(store,body) {
  if (!store.isReady()) throw Error('Baza yuklanmoqda');
  if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.on !== 'boolean' || !(body.key==='all'||KEYS.has(body.key))) throw Error('Sozlama noto‘g‘ri');
  const previous=store.db.telegramInlineGames;
  const next=Object.fromEntries(ITEMS.map(([key])=>[key,body.key==='all'||body.key===key?body.on:enabled(store.db,key)]));
  store.db.telegramInlineGames=next;
  try { store.save(); } catch(e) { if(previous===undefined)delete store.db.telegramInlineGames;else store.db.telegramInlineGames=previous; throw e; }
  return snapshot(store.db);
}
function resultKey(id) {
  const p=String(id||'').split('_');
  if(p[0]==='s'||p[0]==='g')return 'mini';
  if(p[0]==='m')return 'memory';
  if(p[0]==='u'&&KEYS.has(p[1]))return p[1];
  return null;
}
function handle(req,res,p,h) {
  if(p!=='/api/telegram-inline-games')return false;
  const u=h.verifyInitData(req.headers['x-init-data']||'',process.env.BOT_TOKEN);
  if(!u){h.send(res,401,{error:'Telegram orqali kiring'});return true;}
  if(!h.isAdmin(u.id)){h.send(res,403,{error:'Faqat admin'});return true;}
  const s=require('./store');
  if(!s.isReady()){h.send(res,503,{error:'Baza yuklanmoqda'});return true;}
  if(req.method==='GET'){h.send(res,200,snapshot(s.db));return true;}
  if(req.method!=='POST'){h.send(res,405,{error:'method'});return true;}
  h.readBody(req,4096,body=>{try{h.send(res,200,apply(s,JSON.parse(body)));}catch(e){h.send(res,400,{error:e.message});}});
  return true;
}
module.exports={ITEMS,MESSAGE,enabled,allowed,snapshot,apply,resultKey,handle};
