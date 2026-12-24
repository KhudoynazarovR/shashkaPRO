'use strict';
// Explicit allowlist for automatic quick-game advertisements; fail closed.
function knownGroups(db) {
  return [...new Set((Array.isArray(db.groups)?db.groups:[]).map(String).filter(x=>/^-[1-9]\d{0,18}$/.test(x)))];
}
function selectedGroups(db) {
  const selected=new Set(Array.isArray(db.quickAdGroups)?db.quickAdGroups.map(String):[]);
  return knownGroups(db).filter(id=>selected.has(id));
}
function allowed(db,id) { return selectedGroups(db).includes(String(id)); }
// Mini o'yinlar (Xotira, Ugolki, Gomoku, Go): har o'yin uchun alohida ro'yxat, boshida hammasi o'chiq.
// 100 katakli (intl): admin alohida tanlamaguncha oddiy shashka guruhlari.
const MINI=['mm','ug','gomoku','go','intl'];
function miniGroups(db,g) {
  if(!MINI.includes(g))return [];
  const m=db.quickAdGroupsMini&&typeof db.quickAdGroupsMini==='object'?db.quickAdGroupsMini:{};
  if(g==='intl'&&!Array.isArray(m.intl))return selectedGroups(db);
  const selected=new Set(Array.isArray(m[g])?m[g].map(String):[]);
  return knownGroups(db).filter(id=>selected.has(id));
}
function saveMini(store,games) {
  if (!store.isReady()) throw Error('Baza yuklanmoqda');
  if (!games||typeof games!=='object'||Array.isArray(games)) throw Error('Mini o‘yinlar ro‘yxati noto‘g‘ri');
  const known=new Set(knownGroups(store.db)),next={};
  for(const g of MINI){
    const ids=games[g]===undefined?miniGroups(store.db,g):games[g];
    if(!Array.isArray(ids)||ids.length>1000||ids.some(id=>typeof id!=='string'))throw Error('Guruhlar ro‘yxati noto‘g‘ri');
    if(ids.some(id=>!known.has(id)))throw Error('Guruh ro‘yxati o‘zgargan. Qayta oching');
    next[g]=[...new Set(ids)];
  }
  store.db.quickAdGroupsMini=next;
  store.save();
  return next;
}
function saveSelection(store,ids) {
  if (!store.isReady()) throw Error('Baza yuklanmoqda');
  if (!Array.isArray(ids)||ids.length>1000||ids.some(id=>typeof id!=='string')) throw Error('Guruhlar ro‘yxati noto‘g‘ri');
  const known=new Set(knownGroups(store.db));
  if(ids.some(id=>!known.has(id))) throw Error('Guruh ro‘yxati o‘zgargan. Qayta oching');
  store.db.quickAdGroups=[...new Set(ids)];
  store.save();
  return selectedGroups(store.db);
}
const titles=new Map();
async function view(db) {
  const selected=new Set(selectedGroups(db)), ids=knownGroups(db);
  const token=process.env.BOT_TOKEN;
  const missing=ids.filter(id=>!titles.has(id)||Date.now()-titles.get(id).at>600000).slice(0,60);
  if(token) for(let i=0;i<missing.length;i+=10) await Promise.all(missing.slice(i,i+10).map(async id=>{
    try {
      const r=await fetch('https://api.telegram.org/bot'+token+'/getChat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:id}),signal:AbortSignal.timeout(2500)});
      const j=await r.json();
      if(j.ok&&['group','supergroup'].includes(j.result?.type)) titles.set(id,{title:String(j.result.title||id).slice(0,120),at:Date.now()});
    } catch (_) {}
  }));
  const mini=Object.fromEntries(MINI.map(g=>[g,new Set(miniGroups(db,g))]));
  return {games:MINI,items:knownGroups(db).map(id=>({id,name:titles.get(id)?.title||id,on:selected.has(id),mini:Object.fromEntries(MINI.map(g=>[g,mini[g].has(id)]))}))};
}
function handle(req,res,p,h) {
  if(p!=='/api/quick-ad-groups')return false;
  const u=h.verifyInitData(req.headers['x-init-data']||'',process.env.BOT_TOKEN);
  if(!u){h.send(res,401,{error:'Telegram orqali kiring'});return true;}
  if(!h.isAdmin(u.id)){h.send(res,403,{error:'Faqat admin'});return true;}
  const store=require('./store');
  if(!store.isReady()){h.send(res,503,{error:'Baza yuklanmoqda'});return true;}
  if(req.method==='GET'){view(store.db).then(v=>h.send(res,200,v)).catch(()=>h.send(res,503,{error:'Guruhlar yuklanmadi'}));return true;}
  if(req.method!=='POST'){h.send(res,405,{error:'method'});return true;}
  h.readBody(req,32000,body=>{
    try{
      const j=JSON.parse(body);
      if(j.mini!==undefined){const known=new Set(knownGroups(store.db));for(const g of MINI){const a=j.mini&&j.mini[g];if(a!==undefined&&(!Array.isArray(a)||a.some(id=>typeof id!=='string'||!known.has(id))))throw Error('Guruh ro‘yxati o‘zgargan. Qayta oching');}}
      const ids=j.ids===undefined?selectedGroups(store.db):saveSelection(store,j.ids);
      const mini=j.mini===undefined?undefined:saveMini(store,j.mini);
      if(typeof global.__spQuickGroupsChanged==='function')global.__spQuickGroupsChanged();
      h.send(res,200,{ok:true,ids,mini});
    }catch(e){h.send(res,400,{error:e.message});}
  });
  return true;
}
module.exports={MINI,knownGroups,selectedGroups,allowed,miniGroups,saveMini,saveSelection,handle};
