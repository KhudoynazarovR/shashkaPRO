'use strict';
// 100 katakli jonli doska Telegram guruhlarida: rasm + yozuv. Har guruhda bitta xabar — yurish sayin o'sha xabar yangilanadi,
// natija 2 daqiqa turadi, keyingi o'yin (1 soatgacha) shu xabarda davom etadi. Guruhlar: quickadgroups.js 'intl'.
// Ko'pi bilan 5 soniyada bir marta tahrirlanadi (Telegram: guruhda ~20 xabar/daqiqa). O'chirish: INTL100_OFF=1 yoki INTL100_TV_OFF=1.
const STEP=5000,HOLD=120000,RESEND=3600000,MINPLY=2;
const esc=s=>String(s==null?'':s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
let IM=null;
async function pieces(sharp){if(IM)return IM;const j=require('./public/pieces/lidraughts/images.json'),o={};for(const k of ['w','b','wk','bk'])o[k]='data:image/png;base64,'+(await sharp(Buffer.from(j[k].split(',')[1],'base64')).resize(72,72,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).png().toBuffer()).toString('base64');return IM=o;}
async function draw(state){
 const sharp=require('sharp'),im=await pieces(sharp),K=[null,'w','b','wk','bk'],S=72,L=state.last;
 let s='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="720" height="720"><defs>'+['w','b','wk','bk'].map(k=>'<image id="'+k+'" width="72" height="72" xlink:href="'+im[k]+'"/>').join('')+'</defs><rect width="720" height="720" fill="#EFD9B1"/>';
 for(let n=1;n<=50;n++){const r=Math.floor((n-1)/5),x=(2*((n-1)%5)+(r%2?0:1))*S,y=r*S,p=state.board[n];
  s+='<rect x="'+x+'" y="'+y+'" width="72" height="72" fill="'+(L&&(n===L.from||n===L.to)?'#cfaa3a':'#B58863')+'"/>';if(p)s+='<use xlink:href="#'+K[p]+'" x="'+x+'" y="'+y+'"/>';}
 return sharp(Buffer.from(s+'</svg>')).jpeg({quality:88}).toBuffer();
}
async function upload(method,p,buf){
 const T=process.env.BOT_TOKEN;if(!T)return null;const fd=new FormData();
 for(const [k,v] of Object.entries(p))fd.append(k,typeof v==='object'?JSON.stringify(v):String(v));
 if(buf)fd.append('ph',new Blob([buf],{type:'image/jpeg'}),'doska.jpg');
 return fetch('https://api.telegram.org/bot'+T+'/'+method,{method:'POST',body:fd,signal:AbortSignal.timeout(15000)}).then(r=>r.json()).catch(()=>null);
}
function create(opts){
 const rooms=opts.rooms,now=opts.now||Date.now,call=opts.call||upload,paint=opts.draw||draw,groups=opts.groups||(()=>require('./quickadgroups').miniGroups(require('./store').db,'intl'));
 const visible=opts.visible||(u=>!require('./economy').isHidden(u)),onSent=opts.onSent||(()=>{});
 const app=()=>(process.env.TG_APP_LINK||process.env.APP_LINK||'https://t.me/DraughtsPRObot/play').replace(/\/$/,'')+'?startapp=';
 const msgs=new Map(),wait=new Map(),shots=new Map();let busy=false;
 const elo=r=>((r.info[1]&&r.info[1].elo)||0)+((r.info[2]&&r.info[2].elo)||0);
 const nm=(r,i)=>esc(r.names[i]),rt=(r,i)=>{const p=r.info[i]||{},d=r.eloD&&(i===1?r.eloD.we:r.eloD.be);return (d||p.elo||1500)+((r.eloD?(i===1?r.eloD.wp:r.eloD.bp):p.prov)?'?':'');};
 function pick(){let best=null;for(const r of rooms.values())if(!r.result&&r.state.ply>=MINPLY&&r.ids.slice(1).every(visible)&&(!best||elo(r)>elo(best)))best=r;return best;}
 const sig=r=>r.id+':'+r.state.ply+':'+(r.result?1:0);
 function text(r){const n=Math.ceil(r.state.ply/2),w=r.result&&r.result.winner,t=r.state.turn;
  return '📺 <b>Jonli efir</b> · 100 katakli · '+esc(r.tc)+'\n⚪ '+nm(r,1)+' '+rt(r,1)+'\n⚫ '+nm(r,2)+' '+rt(r,2)+'\n'+(r.result?(w?'🏁 G‘olib: <b>'+nm(r,w)+'</b>':r.result.reason==='abort'?'🏁 O‘yin bekor qilindi':'🏁 Durang')+' · '+n+'-yurish':(t===1?'⚪ ':'⚫ ')+nm(r,t)+' yuradi · '+n+'-yurish');}
 const kb=r=>({inline_keyboard:[[r.result?{text:'🎮 O‘ynash',url:app()+'i100_new'}:{text:'👁 Tomosha qilish',url:app()+'i100_'+r.link}]]});
 async function shot(r){const k=sig(r);let s=shots.get(k);if(!s){s={buf:await paint(r.state),fid:''};shots.set(k,s);if(shots.size>20)shots.delete(shots.keys().next().value);}return s;}
 // Bir guruhga yuborish yoki tahrirlash; rasm Telegramga bir marta yuklanadi, keyingi guruhlarga file_id bilan ketadi
 async function put(chat,m,r){
  const k=sig(r),s=await shot(r),media=s.fid||'attach://ph',cap={caption:text(r),parse_mode:'HTML'};
  const a=m?await call('editMessageMedia',{chat_id:chat,message_id:m.mid,media:{type:'photo',media,...cap},reply_markup:kb(r)},s.fid?null:s.buf):await call('sendPhoto',{chat_id:chat,photo:media,...cap,reply_markup:kb(r),disable_notification:true},s.fid?null:s.buf);
  const t=now();if(!a||!a.ok){
   if(a&&a.error_code===429)wait.set(chat,t+1000*(Number((a.parameters||{}).retry_after)||5));
   else if(a&&/not modified/i.test(a.description||'')){m.sig=k;wait.set(chat,t+STEP);}
   else {wait.set(chat,t+(m?STEP:60000));if(m&&a&&/not found|can't be edited/i.test(a.description||''))msgs.delete(chat);}
   return;}
  const ph=a.result&&a.result.photo;if(ph&&ph.length)s.fid=ph[ph.length-1].file_id;
  if(!m){m={mid:a.result.message_id,at:t};msgs.set(chat,m);}
  if(m.room!==r.id){m.room=r.id;m.over=0;try{onSent(chat,r);}catch(e){}}
  m.sig=k;if(k.endsWith(':1')&&!m.over)m.over=t;wait.set(chat,t+STEP);
 }
 async function tick(){
  if(busy)return;busy=true;
  try{
   if(!rooms.size)return;const best=pick();
   const list=groups();for(const c of msgs.keys())if(!list.includes(c))msgs.delete(c);
   for(const chat of list){
    if((wait.get(chat)||0)>now())continue;
    const m=msgs.get(chat),cur=m&&rooms.get(m.room);
    if(cur&&sig(cur)!==m.sig){await put(chat,m,cur);continue;}
    if(cur&&!cur.result)continue;
    if(!best||(m&&m.over&&now()-m.over<HOLD))continue;
    await put(chat,m&&now()-m.at<RESEND?m:null,best);
   }
  }catch(e){console.error('[intl efir]',e.message);}finally{busy=false;}
 }
 return {tick,pick,text,msgs};
}
function start(rooms,onSent){const tv=create({rooms,onSent});const t=setInterval(()=>{if(process.env.BOT_TOKEN&&process.env.INTL100_OFF!=='1'&&process.env.INTL100_TV_OFF!=='1')tv.tick();},2000);if(t.unref)t.unref();return tv;}
module.exports={create,start,draw};
