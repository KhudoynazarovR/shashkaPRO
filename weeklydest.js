'use strict';
const chatId=x=>/^-[1-9]\d{0,18}$/.test(String(x));
const locator=x=>chatId(x)||/^@[A-Za-z0-9_]{5,32}$/.test(String(x));
const admin=m=>m&&['administrator','creator'].includes(m.status);
const canPost=(type,m)=>admin(m)&&(type!=='channel'||m.status==='creator'||m.can_post_messages===true);
function candidates(db,env,known){
 const a=[env.T_CHANNEL||env.PZ_CHANNEL||'@Draughts_uz',env.PZ_CHANNEL,db.chan?.ch,...(Array.isArray(db.groups)?db.groups:[]),...String(env.T_GROUPS||'').split(','),...Object.keys(db.grpRew||{}),...Object.keys(known||{})];
 return [...new Set(a.filter(x=>x!=null).map(x=>String(x).trim()).filter(locator))].slice(0,1000);
}
async function inspect(ids,api){
 const me=await api('getMe',{});if(!me?.ok||!me.result?.id)throw Error('Botni tekshirib bo‘lmadi');
 const result=new Map(),denied=new Set();let unknown=0;
 for(let i=0;i<ids.length;i+=6){
  await Promise.all(ids.slice(i,i+6).map(async id=>{
   try{
    const c=await api('getChat',{chat_id:id});if(!c?.ok){unknown++;return;}
    const x=c.result,k=String(x?.id);
    if(!chatId(k)||!['group','supergroup','channel'].includes(x.type)){unknown++;return;}
    const m=await api('getChatMember',{chat_id:x.id,user_id:me.result.id});
    if(!m?.ok){unknown++;return;}
    if(!canPost(x.type,m.result)){denied.add(k);return;}
    result.set(k,{id:k,title:String(x.title||x.username||k).slice(0,60),type:x.type});
   }catch(e){unknown++;}
  }));
 }
 return {found:[...result.values()],denied:[...denied],unknown};
}
function merge(s,report){
 const d=s.destinations||(s.destinations={});
 // A previous /weeklyoff is a durable opt-out, not an invitation to reimport.
 for(const k of report.denied)if(d[k])d[k].available=false;
 for(const x of report.found){
  const old=d[x.id];d[x.id]={...old,...x,enabled:old?.enabled!==false,automatic:old?old.automatic!==false:false,available:true};
 }
 return s;
}
module.exports={candidates,inspect,merge,canPost,chatId};
