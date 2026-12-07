'use strict';
const crypto=require('node:crypto');
const FLAGS=['🌐','🇺🇿','🇰🇿','🇷🇺','🇰🇬','🇹🇯','🇹🇲','🇬🇧','🇹🇷','🇧🇾','🇺🇦','🇦🇿','🇦🇲','🇨🇳','🇮🇳','🇧🇷','♟️'];
const MAX=100,TTL=30*60*1000;
function linkOf(v){
  const s=String(v||'').trim();if(s.length>160)return null;
  const u=/^(?:https:\/\/t\.me\/|@)([A-Za-z][A-Za-z0-9_]{3,31})\/?$/i.exec(s);
  if(u&&!['joinchat','share','addstickers','addemoji','proxy','socks','login','iv','setlanguage','confirmphone','boost','giftcode','invoice','contact','addlist'].includes(u[1].toLowerCase()))return {link:'https://t.me/'+u[1].toLowerCase(),chat:'@'+u[1].toLowerCase()};
  const p=/^https:\/\/t\.me\/(?:\+|joinchat\/)([A-Za-z0-9_-]{8,80})\/?$/.exec(s);
  return p?{link:'https://t.me/+'+p[1],chat:null}:null;
}
function cleanName(s){return String(s||'').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,60);}
function create(store,tg,now=Date.now){
  let running=false,lastRefresh=0,rev=0,cache=null,cacheRows=null;const epoch=crypto.randomBytes(8).toString('hex');
  const read=()=>Array.isArray(store.db.groupDirectory)?store.db.groupDirectory:[];
  function list(admin=false){return read().filter(x=>admin||!x.hidden).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id)).map(x=>({id:x.id,name:x.name,link:x.link,flag:x.flag,official:!!x.official,order:x.order,count:Number.isSafeInteger(x.count)&&x.count>=0?x.count:null,hidden:!!x.hidden, ...(admin?{chatId:x.chatId||''}:{} )}));}
  function snapshot(){if(!store.isReady())return [];const rows=store.db.groupDirectory;if(!cache||cacheRows!==rows){cache=list();cacheRows=rows;}return cache;}
  function save(rows){store.db.groupDirectory=rows;cache=null;rev++;store.saveSection('groupDirectory');}
  function change(m){
    if(!store.isReady())throw Error('Baza yuklanmoqda');
    const rows=read().slice(),idx=rows.findIndex(x=>x.id===String(m.id||'')),old=rows[idx];
    if(m.action==='hide'||m.action==='restore'){if(!old)throw Error('Guruh topilmadi');rows[idx]={...old,hidden:m.action==='hide'};save(rows);return rows[idx];}
    if(m.action!=='save')throw Error('Noma’lum amal');
    if(m.id&&!old)throw Error('Guruh topilmadi');
    const name=cleanName(m.name),v=linkOf(m.link),flag=FLAGS.includes(m.flag)?m.flag:'🌐',order=Number(m.order);
    if(!name||!v)throw Error('Guruh nomi va haqiqiy Telegram havolasini kiriting');
    if(!Number.isInteger(order)||order<0||order>9999)throw Error('Tartib 0–9999 oralig‘ida bo‘lishi kerak');
    if(rows.some(x=>x.id!==m.id&&x.link===v.link))throw Error('Bu havola avval qo‘shilgan');
    if(!old&&rows.length>=MAX)throw Error('Guruhlar limiti: '+MAX);
    const raw=String(m.chatId||'').trim();if(raw&&!/^-100\d{5,16}$/.test(raw))throw Error('Telegram chat ID noto‘g‘ri');
    const chatId=v.chat||raw||null,same=old&&old.chatId===chatId&&old.link===v.link;
    const row={id:old?old.id:crypto.randomBytes(8).toString('hex'),name,link:v.link,chatId,flag,order,official:m.official===true,hidden:!!old?.hidden,count:same?old.count:null,checkedAt:same?old.checkedAt:0};
    if(old)rows[idx]=row;else rows.push(row);save(rows);return row;
  }
  async function refresh(force=false){
    if(running||!store.isReady()||(!force&&now()-lastRefresh<5*60*1000))return false;
    running=true;lastRefresh=now();let changed=false;
    try{
      for(const g of read().filter(x=>!x.hidden&&x.chatId&&(!x.checkedAt||now()-x.checkedAt>=TTL)).sort((a,b)=>(a.checkedAt||0)-(b.checkedAt||0)).slice(0,20)){
        let count=null,verified=false;
        try{const c=await tg('getChat',{chat_id:g.chatId});if(c?.ok&&['group','supergroup'].includes(c.result?.type)){verified=true;const r=await tg('getChatMemberCount',{chat_id:g.chatId});if(r?.ok&&Number.isSafeInteger(r.result)&&r.result>=0)count=r.result;}}catch(e){}
        const rows=read().slice(),i=rows.findIndex(x=>x.id===g.id&&x.link===g.link&&x.chatId===g.chatId&&!x.hidden);
        if(i>=0){const cur=rows[i];rows[i]={...cur,count,checkedAt:now(),verified};save(rows);changed=true;}
      }
    }finally{running=false;}
    return changed;
  }
  return {list,snapshot,change,refresh,revision:()=>epoch+':'+rev};
}
module.exports={create,linkOf,FLAGS};
