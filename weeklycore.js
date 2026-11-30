'use strict';
const R=require('./vrules')._t, DAY=86400000,WEEK=7*DAY,OFFSET=18000000;
function week(t){const d=new Date(t+OFFSET);d.setUTCHours(0,0,0,0);return d.getTime()-((d.getUTCDay()+6)%7)*DAY-OFFSET;}
function info(g){
 try{
 const h=g.highlight;if(!h||!['white','black'].includes(g.win)||h.side!==g.win)return null;
 let s={b:R.startOf({opening:g.o?{board:g.o}:null}),dead:[],forced:null,turn:g.f==='black'?'black':'white'},first=s.turn,n=0,board=null,ply=0,men=0,kings=0,done=false;
 const number=p=>Math.floor((p+(first==='black'?1:0))/2)+1;
 for(let i=0;i<g.m.length;i++){
 const a=g.m[i];if(i===h.start){if(s.forced||s.turn!==g.win)return null;board=s.b.map(r=>r.slice());ply=n;}
 const m={from:{r:a[0],c:a[1]},to:{r:a[2],c:a[3]},captures:(a[4]||[]).map(q=>({r:q[0],c:q[1]}))},r=R.step(s,s.turn,m,null);if(r.error)return null;
 if(i>=h.start&&i<=h.end)for(const q of m.captures){const v=s.b[q.r][q.c];if(v===1||v===2)men++;else if(v===3||v===4)kings++;}
 if(i===h.end){if(r.keep)return null;done=true;}if(!r.keep)n++;s=r.st;
 }
 if(!board||!done||men!==h.men||kings!==h.kings||!(men+kings>=5||men>=3&&kings>=1))return null;
 return {board,ply,men,kings,total:men+kings,side:g.win,comboMove:number(ply),moves:n?number(n-1):0,plies:n};
 }catch(e){return null;}
}
const fresh=()=>({current:null,initialized:false,lastWeek:null,excluded:{},featured:{},votes:{},history:[],jobs:{}});
function stat(s,k,u){const v=s.votes[k]||{};return {likes:Object.keys(v).length,liked:Object.hasOwn(v,u),excluded:!!s.excluded[k],current:!!(s.current&&s.current.key===k)};}
function vote(s,k,u,on,t){if(s.excluded[k])return false;const v=s.votes[k]||(s.votes[k]={});if(on){if(!Object.hasOwn(v,u))v[u]=t;}else delete v[u];return true;}
function publish(s,k,t,ids){if(s.current&&s.current.key===k&&!s.excluded[k])return false;if(s.current)s.history.push({...s.current,ended:t});delete s.excluded[k];s.current={key:k,at:t,week:week(t)};s.initialized=true;s.lastWeek=week(t);s.featured[k]=true;if(Array.isArray(ids))queue(s,k,ids,t);return true;}
function queue(s,k,ids,t){
 if(!s.current||s.current.key!==k||s.excluded[k])return null;
 const j=s.jobs[k]||(s.jobs[k]={ids:[],pos:0,sent:0,failed:0,skipped:0,created:t});
 const known=new Set(j.ids),added=[...new Set(ids)].filter(id=>!known.has(id));
 j.ids.push(...added);if(j.pos<j.ids.length)delete j.cancelled;
 return {added:added.length,...delivery(s,k,ids)};
}
function delivery(s,k,ids){
 const j=s.jobs[k],known=new Set(j?j.ids:[]),eligible=[...new Set(ids)],total=j?j.ids.length:0,pos=j?j.pos:0;
 const sent=j?.sent||0,failed=j?.failed||0,skipped=j?.skipped||0,active=!!(s.current&&s.current.key===k&&!s.excluded[k]);
 return {active,eligible:eligible.length,newCount:eligible.filter(id=>!known.has(id)).length,total,sent,failed,skipped,pending:Math.max(0,total-pos),unconfirmed:Math.max(0,pos-sent-failed-skipped),cancelled:!!j?.cancelled};
}
function remove(s,k,t){s.excluded[k]=true;if(s.current&&s.current.key===k){s.history.push({...s.current,ended:t,removed:true});s.current=null;}if(s.jobs[k])s.jobs[k].cancelled=true;}
function ranked(s,from,to){return Object.entries(s.votes).filter(([k])=>!s.excluded[k]&&!s.featured[k]).map(([key,v])=>({key,n:Object.values(v).filter(t=>t>=from&&t<to).length})).filter(x=>x.n>0).sort((a,b)=>b.n-a.n||a.key.localeCompare(b.key));}
module.exports={week,WEEK,info,fresh,stat,vote,publish,remove,ranked,queue,delivery};
