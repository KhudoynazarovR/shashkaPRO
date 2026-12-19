'use strict';
// Free, isolated 100-square pilot. No rewards, stakes or changes to 64-square rooms.
const R=require('./intl100'),crypto=require('node:crypto');
const TIMES=['1+0','1+1','3+0','3+2','5+0','5+3','10+0','10+5','15+10','30+0'];
function createService(opts={}){
 const now=opts.now||Date.now,send=opts.send||((c,m)=>{if(c.ws&&c.ws.readyState===1)c.ws.send(JSON.stringify(m));});
 const enabled=opts.enabled||(()=>process.env.INTL100_PILOT==='1'),allowed=opts.allowed||((u)=>{const st=require('./store');const x=st.users()[u];return st.isReady()&&!!x&&!x.banned;});
 const q=new Map(),rooms=new Map(),byUser=new Map(),bots=new Map();
 const rate=opts.rate||((r)=>require('./intlratings').rate(r)),visible=opts.visible||((u)=>!require('./economy').isHidden(u));
 const scanEnabled=opts.scanEnabled||(()=>!!process.env.SCAN100_BIN&&process.env.INTL100_SCAN==='1'),search=opts.search||((b,t)=>require('./scan100').search(b,t));
 const uid=c=>c&&c.lb&&c.lb.tg&&/^\d+$/.test(String(c.lb.uid))?String(c.lb.uid):null;
 const name=c=>String(c.lb.name||'O‘yinchi').slice(0,40);
 function out(c,m){try{send(c,m);}catch(e){}}
 function err(c,text){out(c,{type:'i100Error',text});}
 function clock(r,t=now()){const a=r.clock.slice();if(!r.result&&r.state.turn)a[r.state.turn]=Math.max(0,a[r.state.turn]-Math.max(0,t-r.at));return a;}
 function packet(r,u){const side=r.ids.indexOf(u);return {type:'i100State',id:r.id,tc:r.tc,side:side<1?0:side,board:r.state.board,turn:r.state.turn,ply:r.state.ply,last:r.state.last||null,clock:clock(r),result:r.result,names:r.names};}
 function push(r){for(const [u,c] of r.connections)out(c,packet(r,u));}
 function finish(r,winner,reason){if(r.result)return;r.clock=clock(r);r.result={winner,reason};r.ended=now();try{rate(r);}catch(e){console.error('[intl100 rating]',e.message);}for(const u of r.ids.slice(1))if(byUser.get(u)===r.id)byUser.delete(u);push(r);}
 function timeout(r){if(!r.result&&clock(r)[r.state.turn]===0){finish(r,3-r.state.turn,'time');return true;}return !!r.result;}
 function attach(r,u,c){r.connections.set(u,c);out(c,packet(r,u));}
 function start(a,b,tc){
  if(rooms.size>=128)return null;
  const [min,inc]=tc.split('+').map(Number),r={id:crypto.randomBytes(10).toString('hex'),ids:[null,a.u,b.u],names:[null,a.name,b.name],tc,inc:inc*1000,state:R.create(),clock:[0,min*60000,min*60000],at:now(),connections:new Map([[a.u,a.c],[b.u,b.c]]),result:null};
  rooms.set(r.id,r);byUser.set(a.u,r.id);byUser.set(b.u,r.id);q.delete(a.u);q.delete(b.u);push(r);return r;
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
   if(r){timeout(r);attach(r,u,c);}
   else if(typeof m.id==='string'&&rooms.has(m.id)){const old=rooms.get(m.id);if(old.ids.includes(u)){out(c,packet(old,u));}else err(c,'O‘yin topilmadi.');}
   else {const a=q.get(u);if(a)a.c=c;out(c,{type:'i100Idle',queued:!!a});}
   return true;
  }
  if(m.type==='i100Live'){
   const list=[];for(const x of rooms.values())if(!x.result&&list.length<12&&x.ids.slice(1).every(visible))list.push({id:x.id,names:x.names,board:x.state.board,turn:x.state.turn,tc:x.tc,ply:x.state.ply,clock:clock(x)});
   out(c,{type:'i100Live',list});return true;
  }
  if(m.type==='i100Watch'){
   const x=rooms.get(String(m.id||''));if(x&&(x.ids.includes(u)||x.ids.slice(1).every(visible))){timeout(x);out(c,packet(x,u));}else err(c,'O‘yin topilmadi.');return true;
  }
  if(m.type==='i100Cancel'){q.delete(u);out(c,{type:'i100Idle',queued:false});return true;}
  if(m.type==='i100Queue'){
   if(r){attach(r,u,c);return true;}
   if(c.lb.inRoom){err(c,'Avval joriy o‘yinni yakunlang.');return true;}
   if(!TIMES.includes(m.tc)){err(c,'Vaqt noto‘g‘ri.');return true;}
   if(q.size>=256&&!q.has(u)){err(c,'Navbat to‘la.');return true;}
   q.delete(u);const me={u,name:name(c),c,tc:m.tc,at:now()};
   for(const a of q.values()){
    if(a.u===u||a.tc!==me.tc||!a.c.lb||a.c.lb.inRoom||!allowed(a.u)||now()-a.at>120000||active(a.u)||!a.c.ws||a.c.ws.readyState!==1)continue;
    if(start(a,me,me.tc))return true;
    break;
   }
   q.set(u,me);out(c,{type:'i100Idle',queued:true});return true;
  }
  if(!r||m.id!==r.id||r.result){err(c,'Faol o‘yin topilmadi.');return true;}
  if(timeout(r))return true;
  const side=r.ids.indexOf(u);
  if(m.type==='i100Resign'){finish(r,3-side,'resign');return true;}
  if(m.type==='i100Move'){
   if(side!==r.state.turn||m.ply!==r.state.ply||!Array.isArray(m.path)||m.path.length<2||m.path.length>21){err(c,'Yurish navbati yoki yo‘li noto‘g‘ri.');return true;}
   let next;try{next=R.play(r.state,m.path);}catch(e){err(c,'Bu yurish mumkin emas.');return true;}
   const t=now(),cl=clock(r,t);if(cl[side]===0){finish(r,3-side,'time');return true;}
   cl[side]+=r.inc;r.clock=cl;r.state=next;r.at=t;r.connections.set(u,c);
   if(next.result)finish(r,next.result.winner,next.result.reason);else push(r);
   return true;
  }
  return true;
 }
 function tick(){const t=now();for(const [u,a] of bots)if(!a.busy&&t-a.at>600000)bots.delete(u);for(const [u,a] of q)if(t-a.at>120000){q.delete(u);out(a.c,{type:'i100Idle',queued:false});}
  for(const [id,r] of rooms){if(r.result){if(t-r.ended>300000)rooms.delete(id);}else timeout(r);}
 }
 function onClose(c){const u=uid(c);if(!u)return;const a=q.get(u);if(a&&a.c===c)q.delete(u);const r=active(u);if(r&&r.connections.get(u)===c)r.connections.delete(u);}
 return {handle,onClose,tick,rooms,active};
}
const svc=createService();setInterval(svc.tick,500).unref();
module.exports={...svc,createService,TIMES};
