'use strict';
const S=require('./campaign-settlement');
const KEY='x:campaignDec26Settlement';
const isLive=()=>process.env.CAMPAIGN_DEC26_LIVE==='1';
const enabled=()=>isLive()||process.env.CAMPAIGN_DEC26_PREVIEW==='1';
function prepare(db,now){
 if(now<S.end||db.campaignDec26Final)return null;
 const rows=S.plan(db.users);
 S.apply(db.users,rows,now);
 db.campaignDec26Final={campaign:'dec26',settledAt:now,...S.summary(rows)};
 return db.campaignDec26Final;
}
// Uses the same pg pool as store.js, not an independent writer. The caller owns
// the store write lock and only changes lastHash after successful commit.
async function atomicRows(client,rows,meta,receipt){
 await client.query('BEGIN');
 try{
  const found=await client.query('select v from kv where k=$1 for update',[KEY]);
  if(found.rows.length){
   const prev=found.rows[0].v;
   if(!receipt||prev.campaign!=='dec26'||prev.settledAt!==receipt.settledAt||prev.coins!==receipt.coins||prev.confirmed!==receipt.confirmed||prev.participants!==receipt.participants||prev.premiumRecipients!==receipt.premiumRecipients)throw Error('campaign settlement receipt conflict');
  }else if(receipt){
   await client.query('insert into kv(k,v) values($1,$2::jsonb)',[KEY,JSON.stringify(receipt)]);
  }
  for(const [k,str] of rows)await client.query('insert into kv(k,v) values($1,$2::jsonb) on conflict(k) do update set v=excluded.v',[k,str]);
  if(meta)await client.query("insert into kv(k,v) values('meta',$1::jsonb) on conflict(k) do update set v=excluded.v",[meta]);
  await client.query('COMMIT');
 }catch(e){try{await client.query('ROLLBACK');}catch{}throw e;}
}
function eligible(u){return !!u&&!u.ntfOff&&u.ntfOn!==false&&!(u.nf&&u.nf.promo===false);}
function message(uid,bot,app,photo,preview=false){
 const L='https://t.me/'+bot+'/'+app+'?startapp=',personal=L+'promo_dec26_'+uid;
 const caption=(preview?'🧪 SINOV · ':'')+'SHASHKAPRO\n🎉 Do‘stingni taklif qil!\n9-dekabr 09:00 — 16-dekabr 21:00 (Toshkent)\n\n1-o‘rin — 10 000 tanga\n2-o‘rin — 5 000 tanga\n3-o‘rin — 3 000 tanga\n4–10 — 1 000 tanga\n11–20 — 30 kun Premium\nHar bir tasdiqlangan do‘st — 100 tanga.\n'+(preview?'Sinovda mukofot tarqatilmaydi.':'3 xil haqiqiy raqib bilan reytingli o‘yin. Mukofot aksiya yakunida.')+'\n\n'+personal;
 const keyboard=[[{text:'🏆 Jadval',url:L+'promo_dec26'}],[{text:'📨 Do‘stga yuborish',url:'https://t.me/share/url?url='+encodeURIComponent(personal)+'&text='+encodeURIComponent('ShashkaPRO — Do‘stingni taklif qil!')}]];
 if(!preview)keyboard.push([{text:'🔕 Aksiya xabarlarini o‘chirish',callback_data:'nf:off:promo'}]);
 return {method:photo?'sendPhoto':'sendMessage',body:{chat_id:String(uid),...(photo?{photo,caption}:{text:caption}),reply_markup:{inline_keyboard:keyboard}}};
}
let running=false;
async function broadcast({store,api,admin,bot,app,photo,clock=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
 const now=clock();if(running||!isLive()||!store.isReady()||!store.archiveQuery||now<S.start||now>=S.end||!photo)throw Error('Aksiya faol emas, banner/baza yo‘q yoki e’lon ketmoqda.');
 running=true;const totals={sent:0,skipped:0,failed:0};
 try{
  for(const id of Object.keys(store.users())){
   if(clock()>=S.end)break;
   if(!/^[1-9]\d{0,19}$/.test(id)||!eligible(store.users()[id])){totals.skipped++;continue;}
   // Durable claim first: never automatically duplicate a Telegram send if the reply is lost.
   const claim=await store.archiveQuery('insert into kv(k,v) values($1,$2::jsonb) on conflict(k) do nothing returning k',['x:campaignDec26Msg:'+id,JSON.stringify({at:clock()})]);
   if(!claim.rowCount){totals.skipped++;continue;}
   if(!eligible(store.users()[id])){totals.skipped++;continue;}
   const m=message(id,bot,app,photo);
   try{const r=await api(m.method,m.body);if(r&&r.ok)totals.sent++;else{totals.failed++;if(r&&r.error_code===429)await sleep(Math.min(120,Number(r.parameters?.retry_after)||5)*1000);}}catch{totals.failed++;}
   await sleep(150);
  }
  return totals;
 }finally{running=false;}
}
module.exports={KEY,isLive,enabled,prepare,atomicRows,eligible,message,broadcast};
