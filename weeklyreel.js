'use strict';
const Art=require('./weeklyart');
const R=require('./vrules')._t;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const coord=a=>({r:a[0],c:a[1]});
const name=s=>Array.from(String(s||'O‘yinchi').replace(/[\p{Cc}\p{Cf}]/gu,'').replace(/[^\p{L}\p{N} ._'’\-]/gu,'').trim()||'O‘yinchi').slice(0,22).join('');
function info(g,i,k){
 const start=i.preparationSelected?i.startPly:0,frames=i.frames;
 if(!frames||!Number.isInteger(start)||start<0||start>i.ply||frames.length-1-start>160)return null;
 const mv=[];
 for(let j=start;j<frames.length-1;j++){
  const a=frames[j],b=frames[j+1],m=b.m,white=a.t==='white';if(!m)return null;
  let path=m.path,caps=m.caps;
  if(caps.length){
   const t=Art.captureTrace({...g,highlight:{start:b.start,end:b.end}},{...i,ply:j,side:a.t,total:caps.length});
   if(!t?.exact)return null;
   path=[t.steps[0].from,...t.steps.map(x=>x.to)];caps=t.steps.map(x=>x.cap);
  }
  let s={b:a.b.map(x=>x.slice()),dead:[],forced:null,turn:a.t};
  for(let n=1;n<path.length;n++){
   const r=R.step(s,a.t,{from:coord(path[n-1]),to:coord(path[n]),captures:caps.length?[coord(caps[n-1])]:[]},null);
   if(r.error)return null;s=r.st;
  }
  if(s.turn!==b.t||!eq(s.b,b.b))return null;
  mv.push({white,me:a.t===g.win,path,caps,note:path.map(Art.label).join(caps.length?':':'-'),number:Math.floor((j+(frames[0].t==='black'?1:0))/2)+1,highlight:j===i.ply});
 }
 if(!mv.length)return null;
 const flip=g.win==='black';
 return {id:'weekly_'+k.slice(0,24),weekly:true,side:flip?'b':'w',flip,lvl:2,goal:'w',b:frames[start].b,mv,wm:mv.filter(m=>m.me).length,winner:name(flip?g.b:g.w),opponent:name(flip?g.w:g.b),result:flip?'0–1':'1–0',tc:String(g.tc||'—').slice(0,16),total:i.total,men:i.men,kings:i.kings,start,plies:i.plies,comboMove:i.comboMove};
}
module.exports={info};
