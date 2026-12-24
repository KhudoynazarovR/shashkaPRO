'use strict';
// Independent international draughts Glicko ratings; no coins or prizes.
const GL=require('./glicko'),store=require('./store');
const CATS=['bullet','blits','rapid'];
function get(){return store.db.intlRatings||(store.db.intlRatings={});}
function table(cat){const all=get();return all[cat]||(all[cat]={});}
function pub(p){const v=GL.age({...p},Date.now());return {r:Math.round(v.r),prov:v.rd>GL.PROV,n:v.n||0,w:v.w||0,l:v.l||0,dr:v.d||0};}
// O'zaro hisob: kalit 'kichik|katta' uid; w/l — birinchi uid nuqtai nazaridan, last — oxirgi 5 o'yin
function pairKey(a,b){return [a,b].sort().join('|');}
function h2h(white,black){
 const e=(store.db.intlH2H||{})[pairKey(white,black)];if(!e)return null;
 const inv=[white,black].sort()[0]!==white,W=inv?e.l:e.w,L=inv?e.w:e.l;
 return {white:W+e.d/2,black:L+e.d/2,n:e.w+e.l+e.d,last:e.last.split('').map(c=>c==='d'?'d':(c==='w')!==inv?'w':'b')};
}
function count(room,a,b){
 const w=room.result.winner,first=[a,b].sort()[0],k=w===0?'d':room.ids[w]===first?'w':'l',H=store.db.intlH2H||(store.db.intlH2H={}),key=pairKey(a,b),e=H[key]||(H[key]={w:0,l:0,d:0,last:''});
 e[k]++;e.last=(e.last+k).slice(-5);
}
// Reytingli bo'lsa {white,black — o'zgarish, we,be — yangi reyting}, aks holda null
function rate(room){
 if(!room.result||room.state.ply<2||!store.isReady())return null;
 const a=room.ids[1],b=room.ids[2],us=store.users();
 if(a===b||!us[a]||!us[b]||us[a].banned||us[b].banned)return null;
 count(room,a,b);
 const cat=GL.catOf(room.tc);
 const day=new Date(Date.now()+5*3600e3).toISOString().slice(0,10);
 const d=store.db;if(!d.intlRatingPairs||d.intlRatingPairs.day!==day)d.intlRatingPairs={day,n:{}};
 const key=pairKey(a,b),pairs=d.intlRatingPairs.n;
 if(room.state.ply<12||!CATS.includes(cat)||(pairs[key]||0)>=3){store.save();return null;}
 const T=table(cat),x=GL.age({...GL.fresh(),...T[a]},Date.now()),y=GL.age({...GL.fresh(),...T[b]},Date.now()),oa=of(a,room.tc),ob=of(b,room.tc);
 const sc=room.result.winner===1?1:room.result.winner===2?0:.5,t=Date.now();
 const ax=GL.step(x,y,sc),by=GL.step(y,x,1-sc);
 function update(p,v,s){return {...p,...v,at:t,n:(p.n||0)+1,w:(p.w||0)+(s===1?1:0),l:(p.l||0)+(s===0?1:0),d:(p.d||0)+(s===.5?1:0)};}
 T[a]=update(x,ax,sc);T[b]=update(y,by,1-sc);pairs[key]=(pairs[key]||0)+1;store.save();
 const na=full(a,room.tc),nb=full(b,room.tc);return {white:na.r-oa,black:nb.r-ob,we:na.r,be:nb.r,wp:na.prov,bp:nb.prov};
}
function view(cat,uid){
 if(!CATS.includes(cat))throw Error('category');
 const T=table(cat),us=store.users(),hidden=require('./economy').isHidden;
 const list=Object.keys(T).filter(id=>us[id]&&!us[id].banned&&(id===uid||!hidden(id,us[id]))&&T[id].n>0).map(id=>{
  const p=pub(T[id]),u=us[id];return {id,name:String(u.name||'O‘yinchi').slice(0,40),...p,pct:Math.round(100*p.w/p.n),hasAv:!!store.avOf(u),premium:!!store.isPremium(u)};
 }).sort((a,b)=>b.r-a.r||b.n-a.n||a.id.localeCompare(b.id));
 const pos=list.findIndex(x=>x.id===uid),m=pub(T[uid]||GL.fresh());
 return {cat:'intl_'+cat,list:list.slice(0,100),total:list.length,me:{...m,pos:pos<0?null:pos+1,name:(us[uid]||{}).name||'',hasAv:!!store.avOf(us[uid]||{})}};
}
// prov — hali aniq emas: lidraughts va 64 katakdagidek reyting yonida «?»
function full(uid,tc){const c=GL.catOf(tc);return pub(table(CATS.includes(c)?c:'blits')[uid]||GL.fresh());}
function of(uid,tc){return full(uid,tc).r;}
module.exports={rate,view,of,full,h2h};
