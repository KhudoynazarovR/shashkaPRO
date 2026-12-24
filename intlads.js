'use strict';
// 100 katakli shashka: raqib qidirilganda zaldagi bo'sh o'yinchilarga taklif va Telegram guruhlariga karta.
// intlroom.js navbat yozuvi (row: {id,u,name,c,tc,until,ad}) bilan ishlaydi. Guruhlar — quickadgroups.js 'intl'
// (admin alohida tanlamaguncha oddiy shashka guruhlari). Havola: startapp=i100_<id>_g<guruh raqami>.
const DELAY=5000,LIFE=300000,CHAT_CD=60000,USER_CD=60000,INVITE_MS=30000,INVITE_CD=10000;
function create(opts={}){
 const tg=opts.tg||((m,p)=>require('./gcard').tg(m,p)),lobby=opts.lobby||(()=>global.spLobby),later=opts.later||((f,ms)=>{const t=setTimeout(f,ms);if(t.unref)t.unref();});
 const groups=opts.groups||(()=>require('./quickadgroups').miniGroups(require('./store').db,'intl'));
 const rating=opts.rating||((u,tc)=>require('./intlratings').full(u,tc)),now=opts.now||Date.now;
 const chatCd=new Map(),userCd=new Map(),inviteCd=new Map();
 const app=()=>(process.env.TG_APP_LINK||process.env.APP_LINK||'https://t.me/DraughtsPRObot/play').replace(/\/$/,'')+'?startapp=';
 const clean=s=>Array.from(String(s||'O‘yinchi').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ')).slice(0,40).join('');
 const full=(u,tc)=>{try{return rating(u,tc);}catch(e){return {r:1500,prov:true};}},rt=(u,tc)=>{const p=full(u,tc);return p.r+(p.prov?'?':'');}; // «1500?» — hali aniqlanmagan reyting
 async function call(method,p){for(let i=0;i<3;i++){let r;try{r=await tg(method,p);}catch(e){return null;}if(!r||r.error_code!==429)return r;await new Promise(f=>later(f,Math.max(1,Number((r.parameters||{}).retry_after)||1)*1000));}return null;}
 const key=chat=>String(chat).replace(/^-/,'');
 function kb(...row){return {inline_keyboard:[row]};}
 function searchCard(ad,chat){return {text:'🔍 100 KATAKLI SHASHKA — RAQIB QIDIRILMOQDA\n\n👤 '+clean(ad.name)+'\n🏆 Reyting: '+rt(ad.u,ad.tc)+'\n⏱ Vaqt: '+ad.tc+'\n\n🟢 Raqib kutilmoqda...',reply_markup:kb({text:'🎮 O‘yinga qo‘shilish',url:app()+'i100_'+ad.id+'_g'+key(chat),style:'success'})};}
 function liveCard(ad,r){return {text:'🔴 100 KATAKLI SHASHKA — JONLI EFIR\n\n⏱ '+r.tc+'\n\n⚪ '+clean(r.names[1])+' · '+r.rt0[1]+'\n⚫ '+clean(r.names[2])+' · '+r.rt0[2]+'\n\n🟢 Raqib topildi!',reply_markup:kb({text:'👁 Tomosha qilish',url:app()+'i100_'+ad.id,style:'success'})};}
 function resultCard(ad,r){const w=r.result.winner,why={resign:'Taslim bo‘ldi',agreed:'Kelishilgan durang',time:'Vaqt bo‘yicha','no-moves':'Yurish qolmadi',repetition:'Holat 3 marta takrorlandi'}[r.result.reason]||'';
  const side=i=>{const a=rt(r.ids[i],r.tc),d=parseInt(a,10)-parseInt(r.rt0[i],10);return clean(r.names[i])+' · '+a+(d?' ('+(d>0?'+':'−')+Math.abs(d)+')':'');};
  return {text:'🏁 100 KATAKLI SHASHKA — NATIJA\n\n⏱ '+r.tc+'\n\n⚪ '+side(1)+'\n⚫ '+side(2)+'\n\n'+(r.result.reason==='abort'?'O‘yin bekor qilindi':w===0?'½ : ½ · 🤝 Durang':(w===1?'1 : 0':'0 : 1')+' · 🏆 G‘olib: '+clean(r.names[w]))+(why?'\n'+why:'')+'\n'+Math.ceil(r.state.ply/2)+' yurish',reply_markup:kb({text:'🔄 Yangi o‘yin',url:app()+'i100_new',style:'success'})};}
 // Karta holati o'zgarganda har bir xabar tartib bilan yangilanadi; kechikib kelgan xabar ham shu yerdan o'tadi.
 function apply(ad,x){x.chain=(x.chain||Promise.resolve()).then(async()=>{if(x.gone)return;
  if(ad.state==='gone'||(ad.keep!==undefined&&ad.keep!==x.chat)){x.gone=true;await call('deleteMessage',{chat_id:x.chat,message_id:x.mid});return;}
  if(ad.card&&x.card!==ad.card){x.card=ad.card;await call('editMessageText',{chat_id:x.chat,message_id:x.mid,...ad.card});}}).catch(()=>{});return x.chain;}
 const all=ad=>Promise.all(ad.msgs.map(x=>apply(ad,x)));
 async function publish(row){const ad=row.ad;if(ad.state!=='search'||(userCd.get(row.u)||0)>now())return;
  const list=groups();if(!list.length)return;userCd.set(row.u,now()+USER_CD);row.until=now()+LIFE;
  for(const chat of list){if(ad.state!=='search')break;if((chatCd.get(chat)||0)>now())continue;chatCd.set(chat,now()+CHAT_CD);
   const r=await call('sendMessage',{chat_id:chat,disable_notification:true,...searchCard(ad,chat)}),mid=r&&r.ok&&r.result&&r.result.message_id;
   if(mid){const x={chat,mid};ad.msgs.push(x);if(ad.state!=='search')apply(ad,x);}}
 }
 function open(row){const L=lobby();row.ad={id:row.id,u:row.u,name:row.name,tc:row.tc,state:'search',msgs:[],invited:[]};
  if(L&&L.intlTargets&&(inviteCd.get(row.u)||0)<=now()){inviteCd.set(row.u,now()+INVITE_CD);
   for(const u of L.intlTargets(row.u)){row.ad.invited.push(u);L.pushUid(u,{type:'i100InviteIn',id:row.id,uid:row.u,name:clean(row.name),tc:row.tc,r:rt(row.u,row.tc),ms:INVITE_MS});}
  }
  later(()=>publish(row).catch(e=>console.log('[intl guruh]',e.message)),DELAY);
  return row.ad.invited.length;}
 function gone(ad){const L=lobby();for(const u of ad.invited)if(L)L.pushUid(u,{type:'i100InviteGone',id:ad.id});ad.invited=[];}
 function cancel(row){const ad=row.ad;if(!ad)return;gone(ad);ad.state='gone';return all(ad);}
 // via: guruh raqami (karta orqali kirgan) — karta faqat o'sha guruhda qoladi; ilovada topilsa hammasi o'chadi.
 function found(row,r,via){const ad=row.ad;if(!ad)return;gone(ad);r.rt0=[0,rt(r.ids[1],r.tc),rt(r.ids[2],r.tc)];
  const x=via&&ad.msgs.find(m=>key(m.chat)===String(via));if(!x){ad.state='gone';return all(ad);}
  ad.state='found';ad.keep=x.chat;ad.card=liveCard(ad,r);r.ad=ad;
  call('sendMessage',{_cat:'game',chat_id:row.u,text:clean(r.names[2])+' 100 katakli o‘yiningizga qo‘shildi. Birinchi yurish uchun 30 soniya bor.',reply_markup:kb({text:'▶ O‘yinga kirish',url:app()+'i100_'+ad.id})});
  return all(ad);}
 // jonli doska rasmi guruhga tushgach matnli karta ortiqcha (intltv.js)
 function boardOn(chat,r){const ad=r.ad;if(!ad||ad.keep!==chat)return;r.ad=null;ad.state='gone';return all(ad);}
 function finished(r){if(!r.ad)return;r.ad.card=resultCard(r.ad,r);return all(r.ad);}
 function sweep(){const t=now();for(const m of [chatCd,userCd,inviteCd])for(const [k,v] of m)if(v<=t)m.delete(k);}
 return {open,cancel,found,finished,boardOn,publish,sweep};
}
module.exports={create};
