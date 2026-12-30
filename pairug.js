'use strict';
// pairug.js — 👥 juftlik turniridagi Ugolki doskalari. ugroom.js xonasini rooms.js dagidek ko'rsatadi (pairtour.js ikkalasini bir xil ishlatadi).
// Xona manzili 'mx:ug:<KOD>'; kod turnir va doskadan hisoblanadi, shu bois server qayta yongach ham o'sha xona topiladi.
const crypto=require('crypto'),U=require('./ugroom.js');
const TCS=['3+2','5+3','10+5','10+0'],AZ='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',PRE='mx:ug:';
const idOf=base=>{const h=crypto.createHash('sha256').update(String(base)).digest();let s='';for(let i=0;i<10;i++)s+=AZ[h[i]%32];return PRE+s;};
const codeOf=id=>String(id).startsWith(PRE)?String(id).slice(PRE.length):'';
function wrap(id,r){
 if(!r)return null;
 const over=r.status==='over',S=r.S||{},ns=over&&S.why==='noshow';
 return {id,ug:r,white:{uid:String(r.p[0]?.uid)},black:{uid:String(r.p[1]?.uid)},finished:over,winner:!over?null:S.res===1?'white':S.res===2?'black':'draw',reason:ns?'noshow':S.why||'',noshowBoth:ns&&!S.res,plies:S.ply||0};
}
function create({onFinish}){
 const cb=id=>()=>{try{onFinish(get(id));}catch(e){console.error('[juftlik ugolki]',e.message);}};
 const later=id=>()=>setImmediate(cb(id)); // xona holati to'liq yozilgach o'qiladi
 function get(id){
  const code=codeOf(id);if(!code)return null;
  const r=U.rooms.get(code)||U.restorePair(code,later(id));
  return wrap(id,r);
 }
 return {TCS,idOf,get,
  create(id,o){return wrap(id,U.createPair(o.white,o.black,o.tc,later(id),o.noshowMs||120000,'ug',true,codeOf(id)));},
  forfeit(id,winner){const r=U.rooms.get(codeOf(id));if(r&&r.status!=='over')U.endPair(r,winner==='white'?1:2,'resign');},
  simulView(x){const v=U.liveView(x.ug);return {bd:v.bd,clock:v.clk?{white:v.clk[0],black:v.clk[1]}:null,turn:v.turn===2?'black':'white',clockRunning:v.run,lastMove:v.last};}};
}
module.exports={create,TCS,idOf};
