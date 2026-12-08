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
  return {items:knownGroups(db).map(id=>({id,name:titles.get(id)?.title||id,on:selected.has(id)}))};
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
      const j=JSON.parse(body),ids=saveSelection(store,j.ids);
      if(typeof global.__spQuickGroupsChanged==='function')global.__spQuickGroupsChanged();
      h.send(res,200,{ok:true,ids});
    }catch(e){h.send(res,400,{error:e.message});}
  });
  return true;
}
module.exports={knownGroups,selectedGroups,allowed,saveSelection,handle};
