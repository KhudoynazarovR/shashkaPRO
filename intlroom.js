'use strict';
// 100 katakli onlayn o'yin: navbat, taklif/guruh orqali qo'shilish (intlads.js), xona, soat. Tanga va tikish yo'q; 64 katakli xonalarga tegmaydi.
// O'chirish kerak bo'lsa: INTL100_OFF=1.
const R=require('./intl100'),crypto=require('node:crypto');
const online=()=>process.env.INTL100_OFF!=='1';
const CHAT_KEEP=60,CHAT_MAX=200,DRAW_PLY=20; // durang taklifi: har tomondan 10 yurishdan keyin (64 katakdagidek)
const FIRST_MS=30000,OFF_MS=45000; // birinchi yurishga beriladigan vaqt (soat yurmaydi); aloqa uzilganda navbat saqlanadigan vaqt
const TIMES=['1+0','1+1','3+0','3+2','5+0','5+3','10+0','10+5','15+10','30+0'];
function createService(opts={}){
 const now=opts.now||Date.now,send=opts.send||((c,m)=>{if(c.ws&&c.ws.readyState===1)c.ws.send(JSON.stringify(m));});
 const enabled=opts.enabled||online,allowed=opts.allowed||((u)=>{const st=require('./store');const x=st.users()[u];return st.isReady()&&!!x&&!x.banned;});
 const q=new Map(),rooms=new Map(),byUser=new Map(),bots=new Map();
 const rate=opts.rate||((r)=>require('./intlratings').rate(r)),visible=opts.visible||((u)=>!require('./economy').isHidden(u));
 const scanEnabled=opts.scanEnabled||(()=>!!process.env.SCAN100_BIN&&process.env.INTL100_SCAN==='1'),search=opts.search||((b,t)=>require('./scan100').search(b,t));
 const why=opts.why||((u,c)=>{const L=global.spLobby;return L&&L.intlWhy?L.intlWhy(u,c):'';}),blocked=opts.blocked||((a,b)=>{const L=global.spLobby;return !!(L&&L.quickBlocked&&L.quickBlocked(a,b));});
 const ads=opts.ads||{open:()=>0,cancel(){},found(){},finished(){},sweep(){}},cards=opts.cards||null,links=new Map(); // links: taklif id -> xona id
 const info=opts.info||((u,tc)=>{try{const st=require('./store'),x=st.users()[u]||{},p=require('./intlratings').full(u,tc);return {uid:u,elo:p.r,prov:p.prov,av:!!st.avOf(x),prem:!!st.isPremium(x)};}catch(e){return {uid:u,elo:1500,prov:true,av:false};}});
 const h2h=opts.h2h||((a,b)=>{try{return require('./intlratings').h2h(a,b);}catch(e){return null;}}),mod=opts.mod||(()=>require('./mod'));
 const uid=c=>c&&c.lb&&c.lb.tg&&/^\d+$/.test(String(c.lb.uid))?String(c.lb.uid):null;
 const name=c=>String(c.lb.name||'O‘yinchi').slice(0,40);
 function out(c,m){try{send(c,m);}catch(e){}}
 function err(c,text){out(c,{type:'i100Error',text});}
 function clock(r,t=now()){const a=r.clock.slice();if(!r.result&&r.state.turn)a[r.state.turn]=Math.max(0,a[r.state.turn]-Math.max(0,t-r.at-(r.state.ply<2?FIRST_MS:0)));return a;}
 const isAdm=u=>{try{return !!mod().isAdmin(u);}catch(e){return false;}},alive=c=>!!(c&&c.ws&&c.ws.readyState===1);
 // cv — mijozdagi chat nusxasi: eskirgan bo'lsa chat ham yuboriladi
 // tomoshabinlar (yashirin o'yinchilar ko'rsatilmaydi)
 function seen(r){const a=[];for(const [u,w] of r.watchers)if(visible(u))a.push({u,n:name(w.c),av:!!w.av});return a;}
 function packet(r,u,cv){const side=r.ids.indexOf(u);return {link:r.link,info:r.info,on:[null,alive(r.connections.get(r.ids[1])),alive(r.connections.get(r.ids[2]))],eyes:seen(r).length,specs:seen(r).slice(0,30),h2h:r.h2h,draw:r.draw,canDraw:canDraw(r,side<1?0:side),rematch:r.rematch,eloD:r.eloD,rated:r.rated,cv:r.cv,chat:cv===r.cv?undefined:r.chat,adm:cv===r.cv?undefined:isAdm(u),type:'i100State',id:r.id,tc:r.tc,side:side<1?0:side,board:r.state.board,turn:r.state.turn,ply:r.state.ply,last:r.state.last||null,clock:clock(r),grace:!r.result&&r.state.ply<2?Math.max(0,FIRST_MS-(now()-r.at)):0,result:r.result,names:r.names};}
 function leave(u,m){const a=q.get(u);if(!a)return;q.delete(u);ads.cancel(a);if(a.card&&!a.host&&cards)cards.waiting(a.card);if(m)out(a.c,{type:'i100Idle',queued:false,...m});}
 const open=a=>!!(a.c.ws&&a.c.ws.readyState===1)&&!a.off&&now()<=a.until;
 function canDraw(r,side){return !!side&&!r.result&&!r.draw&&r.state.ply>=DRAW_PLY&&r.offerPly[side]<r.state.ply;}
 function each(r,f){for(const [u,c] of r.connections)f(c,u);for(const [u,w] of r.watchers)if(!r.connections.has(u))f(w.c,u);}
 function push(r){each(r,(c,u)=>out(c,packet(r,u,r.cv)));}
 // tugagan o'yin umumiy arxivga (kind: 'i100'); bekor qilingani yozilmaydi
 const record=opts.record||(g=>require('./gamearchive').record(g));
 function archive(r){if(r.result.reason==='abort'||r.moves.length<2)return;try{const i=r.info;record({kind:'i100',id:'i100-'+r.id,at:r.ended,w:r.names[1],b:r.names[2],wu:r.ids[1],bu:r.ids[2],we:i[1]&&i[1].elo,be:i[2]&&i[2].elo,win:r.result.winner===1?'white':r.result.winner===2?'black':'draw',why:r.result.reason,tc:r.tc,m:r.moves});}catch(e){console.error('[intl100 arxiv]',e.message);}}
 function finish(r,winner,reason){if(r.result)return;r.clock=clock(r);r.result={winner,reason};r.ended=now();r.draw=0;if(reason!=='abort')try{const d=rate(r);if(d)r.eloD=d;else r.rated=false;r.h2h=h2h(r.ids[1],r.ids[2]);}catch(e){console.error('[intl100 rating]',e.message);}archive(r);if(r.card)try{cards.finished(r);}catch(e){}try{ads.finished(r);}catch(e){console.error('[intl100 karta]',e.message);}for(const u of r.ids.slice(1))if(byUser.get(u)===r.id)byUser.delete(u);push(r);}
 // birinchi yurish qilinmasa (raqibda oyna ochilmagan bo'lishi mumkin) o'yin bekor bo'ladi, reyting o'zgarmaydi
 function timeout(r){if(!r.result&&r.state.ply<2&&now()-r.at>=FIRST_MS){finish(r,0,'abort');each(r,c=>out(c,{type:'i100Note',text:'Birinchi yurish 30 soniyada qilinmadi — o‘yin bekor qilindi'}));return true;}
  if(!r.result&&clock(r)[r.state.turn]===0){finish(r,3-r.state.turn,'time');return true;}return !!r.result;}
 function attach(r,u,c,cv){r.connections.set(u,c);out(c,packet(r,u,cv));}
 function start(a,b,tc,via){
  if(rooms.size>=128)return null;
  const [min,inc]=tc.split('+').map(Number),r={id:crypto.randomBytes(10).toString('hex'),ids:[null,a.u,b.u],names:[null,a.name,b.name],tc,inc:inc*1000,state:R.create(),moves:[],clock:[0,min*60000,min*60000],at:now(),connections:new Map([[a.u,a.c],[b.u,b.c]]),result:null,
   link:a.id,info:[null,info(a.u,tc),info(b.u,tc)],h2h:h2h(a.u,b.u),watchers:new Map(),chat:[],cv:0,chatN:0,draw:0,offerPly:[0,-1,-1],rematch:0,eloD:null,rated:true};
  rooms.set(r.id,r);byUser.set(a.u,r.id);byUser.set(b.u,r.id);q.delete(a.u);leave(b.u);links.set(a.id,r.id);
  try{ads.found(a,r,via);}catch(e){console.error('[intl100 karta]',e.message);}
  for(const [u,c] of r.connections)out(c,{...packet(r,u),start:1});return r;
 }
 // Inline karta (intlcard.js): yuborgan odam va birinchi kirgan raqib; ikkalasi ham ilovada bo'lsa o'yin boshlanadi (yuborgan — oqlar)
 function viaCard(c,u,id,cd){
  const host=cd.uid===u,w=cards.allowed()?c.lb.inRoom?'Avval joriy o‘yinni yakunlang.':why(u,c):'Bu Telegram o‘yini vaqtincha yopilgan.';if(w){err(c,w);return;}
  const list=[...q.values()].filter(a=>a.card===id&&a.u!==u),o=list[0];
  if(!allowed(cd.uid)||blocked(cd.uid,u)||(!host&&list.some(a=>!a.host))){out(c,{type:'i100Gone',id});return;}
  const me={id,card:id,host,u,name:name(c),c,tc:cd.tc,at:now(),until:Math.min(now()+600000,cd.at+3600000),off:0};
  if(o&&open(o)&&allowed(o.u)&&!active(o.u)&&!why(o.u,o.c)){
   if(q.has(u)&&q.get(u).card!==id)leave(u);q.delete(u);q.delete(o.u);const x=host?start(me,o,cd.tc):start(o,me,cd.tc);if(x)cards.started(id,x);else err(c,'Hozir band, keyinroq urinib ko‘ring.');return;}
  const again=q.has(u)&&q.get(u).card===id;if(!again)leave(u);q.set(u,me);out(c,{type:'i100Idle',queued:true,tc:cd.tc});
  if(host&&!o){out(c,{type:'i100Note',text:'Raqib kutilmoqda. U kirishi bilan o‘yin boshlanadi'});return;}
  out(c,{type:'i100Note',text:'Raqibga xabar yuborildi. U kirishi bilan o‘yin boshlanadi'});if(!host&&!again)cards.joined(id,me.name);cards.ping(id,host?o.u:cd.uid,u,me.name,cd.tc);
 }
 function active(u){return rooms.get(byUser.get(u));}
 function handle(c,m){
  if(!m||typeof m.type!=='string'||!/^i100[A-Z]/.test(m.type))return false;
  const u=uid(c);
  if(m.type==='i100BotStart'||m.type==='i100Bot'){
   if(!scanEnabled()||!u||!allowed(u)){err(c,'Scan hozir mavjud emas.');return true;}
   if(m.type==='i100BotStart'){
    const old=bots.get(u);if(old&&old.busy){err(c,'Scan o‘ylayapti.');return true;}
    if(bots.size>=128&&!old){err(c,'Scan mashqlari band.');return true;}
    bots.set(u,{state:R.create(),at:now(),busy:false});return true;
   }
   const a=bots.get(u);if(!a||a.busy){err(c,'Scan mashqini yangilang yoki natijani kuting.');return true;}
   try{
    if(a.state.turn===R.W&&!a.state.result){
     if(!Array.isArray(m.path)||m.path.length>21)throw Error('path');
     const next=R.play(a.state,m.path);
     if(R.hubPosition(next.board,next.turn)!==m.position)throw Error('position');
     a.state=next;
    }
    if(a.state.result||a.state.turn!==R.B||R.hubPosition(a.state.board,a.state.turn)!==m.position)throw Error('position');
   }catch(e){err(c,'Mashq holati mos emas. Yangi o‘yin oching.');return true;}
   a.busy=true;a.at=now();const pos=m.position;
   Promise.resolve().then(()=>search(a.state.board,a.state.turn)).then(move=>{
    a.state=R.play(a.state,move.path);out(c,{type:'i100BotMove',position:pos,path:move.path});
   }).catch(()=>err(c,'Scan hozir band yoki ishlamayapti. Qayta urinib ko‘ring.')).finally(()=>{a.busy=false;a.at=now();});
   return true;
  }
  if(!enabled()) {err(c,'100 katakli onlayn sinov hali yoqilmagan.');return true;}
  if(!u||!allowed(u)){err(c,'Tasdiqlangan hisob bilan kiring.');return true;}
  const r=active(u);
  if(m.type==='i100Sync'){
   if(r){timeout(r);attach(r,u,c,m.id===r.id?m.cv:undefined);}
   else if(typeof m.id==='string'&&rooms.has(m.id)){const old=rooms.get(m.id);if(old.ids.includes(u)){old.connections.set(u,c);out(c,packet(old,u,m.cv));}else err(c,'O‘yin topilmadi.');}
   else {const a=q.get(u);if(a){a.c=c;a.off=0;}out(c,{type:'i100Idle',queued:!!a,tc:a&&a.tc});}
   return true;
  }
  if(m.type==='i100Live'){
   const list=[];for(const x of rooms.values())if(!x.result&&list.length<12&&x.ids.slice(1).every(visible))list.push({id:x.id,names:x.names,board:x.state.board,turn:x.state.turn,tc:x.tc,ply:x.state.ply,clock:clock(x)});
   out(c,{type:'i100Live',list});return true;
  }
  if(m.type==='i100Watch'){
   const x=rooms.get(String(m.id||''));if(x&&(x.ids.includes(u)||x.ids.slice(1).every(visible))){timeout(x);if(!x.ids.includes(u)&&(x.watchers.has(u)||x.watchers.size<200)){const w=x.watchers.get(u);x.watchers.set(u,{c,at:now(),av:w?w.av:!!info(u,x.tc).av});}out(c,packet(x,u,m.cv));}else err(c,'O‘yin topilmadi.');return true;
  }
  if(m.type==='i100Cancel'){leave(u);out(c,{type:'i100Idle',queued:false});return true;}
  if(m.type==='i100Join'){ // taklif yoki guruh kartasi
   const id=String(m.id||'');if(r){attach(r,u,c);return true;}
   const x=rooms.get(links.get(id));
   if(x){if(x.ids.includes(u))out(c,packet(x,u));else out(c,{type:'i100Go',watch:x.id});return true;}
   if(cards&&cards.get(id)){viaCard(c,u,id,cards.get(id));return true;}
   const a=[...q.values()].find(y=>y.id===id);
   if(a&&a.u===u){a.c=c;a.off=0;out(c,{type:'i100Idle',queued:true,tc:a.tc});return true;}
   if(!a||!open(a)||!allowed(a.u)||active(a.u)||blocked(a.u,u)||why(a.u,a.c)){out(c,{type:'i100Gone',id});return true;}
   const w=why(u,c);if(w){err(c,w);return true;}
   if(!start(a,{u,name:name(c),c},a.tc,/^\d{5,16}$/.test(String(m.g||''))?String(m.g):''))err(c,'Hozir band, keyinroq urinib ko‘ring.');
   return true;
  }
  if(m.type==='i100Queue'){
   if(r){attach(r,u,c);return true;}
   {const w=c.lb.inRoom?'Avval joriy o‘yinni yakunlang.':why(u,c);if(w){leave(u);err(c,w);out(c,{type:'i100Idle',queued:false});return true;}}
   if(!TIMES.includes(m.tc)){err(c,'Vaqt noto‘g‘ri.');return true;}
   if(q.size>=256&&!q.has(u)){err(c,'Navbat to‘la.');return true;}
   leave(u);const me={id:crypto.randomBytes(8).toString('hex'),u,name:name(c),c,tc:m.tc,at:now(),until:now()+120000,off:0};
   for(const a of q.values()){
    if(a.card||a.u===u||a.tc!==me.tc||!a.c.lb||a.c.lb.inRoom||!allowed(a.u)||!open(a)||active(a.u)||blocked(a.u,u)||why(a.u,a.c))continue;
    if(start(a,me,me.tc))return true;
    break;
   }
   q.set(u,me);let n=0;try{n=ads.open(me);}catch(e){console.error('[intl100 taklif]',e.message);}
   out(c,{type:'i100Idle',queued:true,tc:me.tc,invited:n});return true;
  }
  if(m.type==='i100Chat'||m.type==='i100ChatDel'){ // o'yinchilar va tomoshabinlar; tugagan o'yinda ham
   const x=rooms.get(String(m.id||''));if(!x||!(x.ids.includes(u)||x.watchers.has(u)))return true;
   const M=mod(),t=now();
   if(m.type==='i100ChatDel'){if(!M.isAdmin(u))return true;const n=x.chat.length;x.chat=x.chat.filter(z=>z.id!==Number(m.mid));if(n!==x.chat.length){x.cv++;each(x,k=>out(k,{type:'i100ChatAll',id:x.id,cv:x.cv,chat:x.chat}));}return true;}
   const text=String(m.text||'').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,CHAT_MAX);if(!text)return true;
   if(c.lastChat&&t-c.lastChat<700){err(c,'Juda tez yozyapsiz');return true;}
   if(M.isMuted(u)){err(c,M.muteText(u));return true;}
   c.lastChat=t;const s=x.ids.indexOf(u),me=s>0?x.info[s]:info(u,x.tc);
   x.chat.push({id:++x.chatN,uid:u,name:name(c),side:s>0?s:0,prem:!!(me&&me.prem),text:M.censor(text),at:t});if(x.chat.length>CHAT_KEEP)x.chat.shift();x.cv++;
   each(x,k=>out(k,{type:'i100ChatMsg',id:x.id,cv:x.cv,msg:x.chat[x.chat.length-1]}));return true;
  }
  if(m.type==='i100Rematch'||m.type==='i100RematchNo'){
   const x=rooms.get(String(m.id||'')),s=x?x.ids.indexOf(u):0;if(!x||s<1||!x.result||x.rematch==='done')return true;
   if(m.type==='i100RematchNo'){if(x.rematch){x.rematch=0;push(x);}return true;}
   const o=3-s,ou=x.ids[o],oc=x.connections.get(ou);x.connections.set(u,c);
   if(r||active(ou)||!alive(oc)||!allowed(ou)||blocked(u,ou)||why(u,c)||why(ou,oc)){err(c,'Raqib hozir o‘ynay olmaydi.');return true;}
   if(x.rematch!==o){x.rematch=s;push(x);return true;}
   x.rematch='done';push(x);leave(ou);leave(u); // ranglar almashadi
   const p=i=>({id:crypto.randomBytes(8).toString('hex'),u:x.ids[i],name:x.names[i],c:x.connections.get(x.ids[i])});
   if(!start(p(2),p(1),x.tc)){x.rematch=0;push(x);err(c,'Hozir band, keyinroq urinib ko‘ring.');}
   return true;
  }
  if(!r||m.id!==r.id||r.result){err(c,'Faol o‘yin topilmadi.');return true;}
  if(timeout(r))return true;
  const side=r.ids.indexOf(u);
  if(m.type==='i100Resign'){finish(r,3-side,'resign');return true;}
  if(m.type==='i100Abort'){if(r.state.ply<2)finish(r,0,'abort');else err(c,'O‘yin boshlangan — taslim bo‘lish yoki durang taklif qilish mumkin.');return true;}
  if(m.type==='i100DrawOffer'){
   if(r.draw)return true;
   if(r.state.ply<DRAW_PLY){err(c,'Durang taklif qilish uchun har tomondan kamida 10 yurish kerak');return true;}
   if(!canDraw(r,side)){err(c,'Durang taklifini keyingi yurishdan so‘ng qayta yuboring');return true;}
   r.draw=side;r.offerPly[side]=r.state.ply;push(r);return true;
  }
  if(m.type==='i100DrawAccept'){if(r.draw===3-side)finish(r,0,'agreed');return true;}
  if(m.type==='i100DrawDecline'){if(r.draw===3-side){r.draw=0;push(r);out(r.connections.get(r.ids[3-side]),{type:'i100Note',text:'Raqib durangni rad etdi'});}return true;}
  if(m.type==='i100Move'){
   if(side!==r.state.turn||m.ply!==r.state.ply||!Array.isArray(m.path)||m.path.length<2||m.path.length>21){err(c,'Yurish navbati yoki yo‘li noto‘g‘ri.');return true;}
   let next;try{next=R.play(r.state,m.path);}catch(e){err(c,'Bu yurish mumkin emas.');return true;}
   const t=now(),cl=clock(r,t);if(cl[side]===0){finish(r,3-side,'time');return true;}
   cl[side]+=r.inc;r.clock=cl;r.state=next;r.moves.push([m.path.slice(),next.last.captures.slice()]);r.at=t;r.draw=0;r.connections.set(u,c);
   if(next.result)finish(r,next.result.winner,next.result.reason);else push(r);
   return true;
  }
  return true;
 }
 function tick(){const t=now();for(const [u,a] of bots)if(!a.busy&&t-a.at>600000)bots.delete(u);ads.sweep();for(const [u,a] of q)if(t>a.until||(a.off&&t-a.off>OFF_MS))leave(u,{why:'timeout'});
  for(const [id,r] of rooms){for(const [u,w] of r.watchers)if(t-w.at>8000)r.watchers.delete(u);if(r.result){if(t-r.ended>300000){rooms.delete(id);for(const [k,v] of links)if(v===id)links.delete(k);}}else timeout(r);}
 }
 function onClose(c){const u=uid(c);if(!u)return;const a=q.get(u);if(a&&a.c===c)a.off=now();for(const r of rooms.values()){if(r.connections.get(u)===c){r.connections.delete(u);if(r.result&&r.rematch&&r.rematch!=='done')r.rematch=0;push(r);}const w=r.watchers.get(u);if(w&&w.c===c)r.watchers.delete(u);}}
 // bosh sahifadagi «Jonli stollar» (rooms.js roomLive)
 function home(){const l=[];for(const r of rooms.values())if(!r.result&&r.ids.slice(1).every(visible)&&r.ids.slice(1).some(u=>alive(r.connections.get(u))))l.push({id:'i100:'+r.id,g:'intl',white:r.names[1],black:r.names[2],tc:r.tc,wElo:r.info[1].elo+(r.info[1].prov?'?':''),bElo:r.info[2].elo+(r.info[2].prov?'?':''),moves:r.state.ply,bd:r.state.board.slice(1).join(''),spectators:seen(r).length});
  return l.sort((a,b)=>b.spectators-a.spectators||b.moves-a.moves).slice(0,10);}
 return {home,handle,onClose,tick,rooms,active,queue:q};
}
const svc=createService({ads:require('./intlads').create(),cards:require('./intlcard')});setInterval(svc.tick,500).unref();
module.exports={...svc,createService,online,TIMES};
