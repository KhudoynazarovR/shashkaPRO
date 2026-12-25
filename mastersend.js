'use strict';
// mastersend.js — ♛ master-klass e'lonlari: guruhlarga yuborish, Tahrirlashdan keyin guruhdagi e'lonni yangilash,
// eski e'longa javob qilib /yangila (admin) va «Bot a'zolariga» — sekin-asta shaxsiy xabar.
const ms=require('./mastershare');
let X=null;   // lobby.js beradi: { tg, simuls, save, users, isAdmin, toast }
const wait=n=>new Promise(r=>setTimeout(r,n));
const PACE={group:60,dm:100};   // dm: soniyasiga ko'pi bilan 10 ta — hamma birdan kirib ilovani qotirmasin
const bind=api=>{X=api;};
function parts(sm){
  const url=ms.link(sm,process.env.TG_APP_LINK||process.env.APP_LINK||'');
  return {text:ms.caption(sm).slice(0,1024),photo:ms.imageUrl(sm,process.env.PUBLIC_URL||process.env.RENDER_EXTERNAL_URL||''),
    kb:url?{inline_keyboard:[[{text:'♟ Master-klassga qo‘shilish',url}]]}:undefined};
}
async function call(method,p){   // Telegram «kuting» desa — bir marta qayta urinadi
  let r=null;
  for(let i=0;i<2;i++){
    try{r=await X.tg(method,p);}catch(e){return {ok:false,net:true,description:e.message};}
    if(r&&r.error_code===429&&i===0){await wait(((r.parameters&&r.parameters.retry_after)||3)*1000);continue;}
    break;
  }
  return r||{ok:false};
}
async function post(chat,P){
  if(P.photo){const r=await call('sendPhoto',{chat_id:chat,photo:P.photo,caption:P.text,reply_markup:P.kb});if(r.ok||r.net)return r;}
  return call('sendMessage',{chat_id:chat,text:P.text,reply_markup:P.kb});
}
async function group(sm,ids){
  await wait(0);const P=parts(sm);
  for(const id of new Set(ids.map(String)))if(/^-?\d+$/.test(id)){
    const r=await post(Number(id),P);
    if(r.ok&&r.result&&r.result.message_id){(sm.posts||(sm.posts=[])).push({c:Number(id),m:r.result.message_id,p:r.result.photo?1:0});if(sm.posts.length>200)sm.posts.shift();}
    await wait(PACE.group);
  }
  X.save();
}
async function edit(p,P){
  const at={chat_id:p.c,message_id:p.m};
  let r=null;
  if(p.p&&P.photo)r=await call('editMessageMedia',{...at,media:{type:'photo',media:P.photo,caption:P.text},reply_markup:P.kb});
  if(p.p&&(!r||!r.ok&&!r.net&&!/not modified/i.test(r.description||'')))r=await call('editMessageCaption',{...at,caption:P.text,reply_markup:P.kb});
  if(!p.p)r=await call('editMessageText',{...at,text:P.text,reply_markup:P.kb});
  return r;
}
const okEdit=r=>!!r&&(r.ok||/not modified/i.test(r.description||''));
const chains=new Map();
function refresh(sm){   // ketma-ket: ikki marta tez tahrirlansa ham oxirgisi qoladi
  const next=(chains.get(sm.id)||Promise.resolve()).then(async()=>{
    await wait(0);
    for(const p of [...(sm.posts||[])]){
      const r=await edit(p,parts(sm));
      if(!okEdit(r)&&/not found|can't be edited|kicked|not a member|deactivated/i.test(r.description||''))sm.posts=sm.posts.filter(x=>x!==p);
      await wait(PACE.group);
    }
  }).catch(e=>console.log('[master-elon]',e.message));
  chains.set(sm.id,next);return next;
}
// guruhda eski e'longa javob: /yangila
async function cmd(msg){
  if(!X||!msg.from||!X.isAdmin(msg.from.id))return false;
  const say=t=>call('sendMessage',{chat_id:msg.from.id,text:t}),old=msg.reply_to_message;
  if(!old||!old.from||!old.from.is_bot){await say('Yangilash uchun guruhdagi master-klass e’loniga javob qilib /yangila deb yozing.');return true;}
  const urls=((old.reply_markup||{}).inline_keyboard||[]).flat().map(b=>b.url||'').join(' '),id=(/startapp=lbs_(m[0-9a-f]{16})/.exec(urls)||[])[1];
  const sm=id&&X.simuls().find(s=>s.master&&!s.test&&s.id===id);
  if(!sm){await say('Bu xabar master-klass e’loni emas yoki master-klass topilmadi.');return true;}
  const p={c:msg.chat.id,m:old.message_id,p:old.photo?1:0},r=await edit(p,parts(sm));
  if(okEdit(r)){
    if(!(sm.posts||[]).some(x=>x.c===p.c&&x.m===p.m)){(sm.posts||(sm.posts=[])).push(p);X.save();}
    await call('deleteMessage',{chat_id:msg.chat.id,message_id:msg.message_id});
  }else await say('E’lon yangilanmadi: '+(r&&r.description||'Telegram javob bermadi'));
  return true;
}
// ---- bot a'zolariga
const REAL=9e11;   // undan katta raqamlar — saytda ochilgan hisoblar, Telegram'da yo'q
function members(){
  return Object.entries(X.users()).filter(([id,u])=>u&&/^\d+$/.test(id)&&Number(id)<REAL&&!u.banned&&!u.ntfOff&&u.ntfOn!==false&&!(u.nf&&u.nf.arena===false)).map(([id])=>Number(id)).sort((a,b)=>a-b);
}
let job=null;
function start(sm,by){
  if(sm.status!=='reg'||sm.test)return 'Master-klass boshlangan yoki tugagan';
  if(sm.dm)return sm.dm.done?'Bu master-klass bot a’zolariga yuborilgan':'Yuborish davom etyapti';
  if(job)return 'Boshqa xabar yuborilyapti, tugashini kuting';
  sm.dm={at:Date.now(),by:String(by),last:0,ok:0,bad:0};run(sm);return '';
}
function run(sm){
  const D=sm.dm;
  job=(async()=>{
    await wait(0);const P=parts(sm);let file='',n=0;
    for(const id of members()){
      if(id<=D.last)continue;
      if(sm.status!=='reg')break;
      const body={chat_id:id,_cat:'arena',reply_markup:P.kb};
      require('./notify.js').decorate(body);
      let r;
      if(P.photo){r=await call('sendPhoto',{...body,photo:file||P.photo,caption:P.text});if(r.ok&&r.result&&r.result.photo)file=r.result.photo[r.result.photo.length-1].file_id;}
      if(!P.photo||(!r.ok&&!r.net&&r.error_code===400&&/photo|wrong|url|file/i.test(r.description||'')))r=await call('sendMessage',{...body,text:P.text});
      D.last=id;if(r.ok)D.ok++;else D.bad++;
      if(++n%50===0)X.save();
      await wait(PACE.dm);
    }
    D.done=Date.now();X.save();
    await call('sendMessage',{chat_id:Number(D.by),text:'Master-klass e’loni bot a’zolariga yuborildi.\n\nYetib bordi: '+D.ok+'\nYetmadi (botni bloklagan): '+D.bad});
  })().catch(e=>console.log('[master-elon]',e.message)).finally(()=>{job=null;});
  return job;
}
// server qayta ishga tushsa — to'xtagan joyidan davom etadi
function resume(){if(!X||job)return;const sm=X.simuls().find(s=>s.master&&s.status==='reg'&&s.dm&&!s.dm.done&&Date.now()-s.dm.at<864e5);if(sm)run(sm);}
module.exports={bind,group,refresh,cmd,members,start,resume,PACE};
