'use strict';
// 100 katakli inline karta: chatda «@bot» yozilganda ro'yxatdagi qator. Kartani yuborgan — oqlar, birinchi kirgan boshqa odam — raqib,
// ikkalasi kirganda o'yin boshlanadi (intlroom.js i100Join). Karta 1 soat amal qiladi, bazada turadi (store.db.intlInl) — server yangilansa ham ishlaydi.
const crypto=require('node:crypto');
const LIFE=3600000,TIMES=['1+0','1+1','3+0','3+2','5+0','5+3','10+0','10+5','15+10','30+0'];
const esc=s=>String(s==null?'':s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
function create(opts={}){
 const now=opts.now||Date.now,tg=opts.tg||((m,p)=>require('./gcard').tg(m,p)),lobby=opts.lobby||(()=>global.spLobby),base=opts.base||(()=>(process.env.PUBLIC_URL||process.env.RENDER_EXTERNAL_URL||'').replace(/\/$/,''));
 const db=opts.db||(()=>{const d=require('./store').db;return d?(d.intlInl||(d.intlInl={})):null;}),allowed=opts.allowed||(()=>process.env.INTL100_OFF!=='1'&&require('./telegraminlinegames').allowed('intl'));
 const link=id=>(process.env.TG_APP_LINK||process.env.APP_LINK||'https://t.me/DraughtsPRObot/play').replace(/\/$/,'')+'?startapp=i100_'+id,img=()=>base()+'/img/gc/intl.jpg',pinged=new Map();
 const T='🎮 <b>100 katakli shashka</b>',seek=o=>T+' · ⏱ '+o.tc+'\n🎯 <b>'+esc(o.name)+'</b> raqib qidiryapti — bosing va o‘ynang! 👇\nNatija reytingga yoziladi.';
 function get(id){const d=db(),o=d&&d[id];return o&&now()-o.at<LIFE?o:null;}
 function drop(id){const d=db();if(d)delete d[id];}
 function remember(id,o){const d=db();if(!d)return;const t=now();for(const k of Object.keys(d))if(t-d[k].at>=LIFE)delete d[k];const ks=Object.keys(d);if(ks.length>=1000)ks.sort((a,b)=>d[a].at-d[b].at).slice(0,ks.length-999).forEach(k=>delete d[k]);d[id]={at:t,...o};}
 function inline(q){
  if(!allowed()||!base())return null;const s=String(q.query||''),m=/(\d{1,2})\s*\+\s*(\d{1,2})/.exec(s),tc=m&&TIMES.includes(m[1]+'+'+m[2])?m[1]+'+'+m[2]:'3+2',id=crypto.randomBytes(8).toString('hex');
  const o={uid:String(q.from.id),name:Array.from(String(q.from.first_name||q.from.username||'O‘yinchi')).slice(0,20).join(''),tc};remember(id,o);
  return {first:/(^|\s)100(\s|$)|xalqaro|межд|стокл/i.test(s),result:{type:'article',id:'u_intl_'+id,thumbnail_url:img(),thumbnail_width:1000,thumbnail_height:700,title:'🎮 100 katakli shashka · '+tc,description:'Xalqaro shashka · birinchi kirgan raqib bo‘ladi. Masalan: 100 5+3',
   input_message_content:{message_text:seek(o),parse_mode:'HTML',link_preview_options:{url:img(),prefer_large_media:true,show_above_text:true}},reply_markup:{inline_keyboard:[[{text:'▶ O‘yinga kirish',url:link(id)}]]}}};
 }
 function edit(o,text,btn){if(!o||!o.imid)return;const p={inline_message_id:o.imid,text,parse_mode:'HTML',reply_markup:{inline_keyboard:[[btn]]}};if(base())p.link_preview_options={url:img(),prefer_large_media:true,show_above_text:true};try{Promise.resolve(tg('editMessageText',p)).catch(()=>{});}catch(e){}}
 const enter=id=>({text:'▶ O‘yinga kirish',url:link(id)});
 function chosen(id,imid){const o=get(id);if(o)o.imid=imid;}
 function joined(id,name){const o=get(id);edit(o,T+' · ⏱ '+(o&&o.tc)+'\n⏳ <b>'+esc(name)+'</b> qo‘shildi — <b>'+esc(o&&o.name)+'</b> kirishi bilan boshlanadi',enter(id));}
 function waiting(id){const o=get(id);if(o)edit(o,seek(o),enter(id));}
 function started(id,r){const o=get(id);r.card=o;drop(id);edit(o,T+' · ⏱ '+r.tc+'\n⚪ '+esc(r.names[1])+' — ⚫ '+esc(r.names[2])+'\nO‘yin boshlandi',{text:'👁 Tomosha qilish',url:link(id)});}
 function finished(r){const w=r.result.winner;edit(r.card,T+' — o‘yin tugadi\n'+(r.result.reason==='abort'?'O‘yin bekor qilindi':w?'🏆 G‘olib — <b>'+esc(r.names[w])+'</b>':'🤝 Durang')+'\n⚪ '+esc(r.names[1])+' — ⚫ '+esc(r.names[2]),{text:'🔁 Yana o‘ynash',switch_inline_query_current_chat:'100'});}
 // sherigi hali kirmagan: ilovasi ochiq bo'lsa taklif oynasi, bo'lmasa botdan xabar (daqiqada bir marta)
 function ping(id,to,from,name,tc){const k=id+to,t=now();for(const [x,v] of pinged)if(t-v>60000)pinged.delete(x);if(pinged.has(k))return;pinged.set(k,t);
  try{const L=lobby();if(L)L.pushUid(to,{type:'i100InviteIn',id,uid:from,name,tc,r:'',ms:60000});}catch(e){}
  try{Promise.resolve(tg('sendMessage',{_cat:'game',chat_id:to,parse_mode:'HTML',text:T+': <b>'+esc(name)+'</b> o‘yinga kirdi va sizni kutyapti. Siz kirishingiz bilan o‘yin boshlanadi.',reply_markup:{inline_keyboard:[[enter(id)]]}})).catch(()=>{});}catch(e){}}
 return {get,remember,inline,chosen,joined,waiting,started,finished,ping,allowed};
}
module.exports={create,...create()};
