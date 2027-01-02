'use strict';
const R=require('./vrules')._t, DAY=86400000,WEEK=7*DAY,OFFSET=18000000;
function week(t){const d=new Date(t+OFFSET);d.setUTCHours(0,0,0,0);return d.getTime()-((d.getUTCDay()+6)%7)*DAY-OFFSET;}
function info(g){
 try{
 const h=g.highlight;if(!h||!['white','black'].includes(g.win)||h.side!==g.win)return null;
 if(g.v)return null;let s={b:R.startOf({opening:g.o?{board:g.o}:null}),dead:[],forced:null,turn:g.f==='black'?'black':'white'},first=s.turn,n=0,board=null,ply=0,men=0,kings=0,done=false;
 const frames=[{b:s.b.map(r=>r.slice()),t:s.turn,m:null}],paths=[],caps=[];let turnStart=0;
 const number=p=>Math.floor((p+(first==='black'?1:0))/2)+1;
 for(let i=0;i<g.m.length;i++){
 const a=g.m[i];if(i===h.start){if(s.forced||s.turn!==g.win)return null;board=s.b.map(r=>r.slice());ply=n;}
 const m={from:{r:a[0],c:a[1]},to:{r:a[2],c:a[3]},captures:(a[4]||[]).map(q=>({r:q[0],c:q[1]}))},r=R.step(s,s.turn,m,null);if(r.error)return null;
 if(i>=h.start&&i<=h.end)for(const q of m.captures){const v=s.b[q.r][q.c];if(v===1||v===2)men++;else if(v===3||v===4)kings++;}
 if(i===h.end){if(r.keep)return null;done=true;}if(!paths.length){paths.push([a[0],a[1]]);turnStart=i;}paths.push([a[2],a[3]]);for(const q of (a[4]||[]))caps.push(q.slice());if(!r.keep){n++;frames.push({b:r.st.b.map(row=>row.slice()),t:r.st.turn,m:{path:paths.slice(),caps:caps.slice(),king:r.st.b[a[2]][a[3]]>2},start:turnStart,end:i});paths.length=0;caps.length=0;}s=r.st;
 }
 if(!board||!done||men!==h.men||kings!==h.kings||!(men+kings>=5||men>=3&&kings>=1))return null;
 return {board,ply,men,kings,total:men+kings,side:g.win,comboMove:number(ply),moves:n?number(n-1):0,plies:n,frames};
 }catch(e){return null;}
}
const fresh=()=>({current:null,initialized:false,lastWeek:null,excluded:{},featured:{},votes:{},history:[],jobs:{},comments:{},commentSeq:0,commentRate:{},commentSeen:{},preparation:{},destinations:{},chatJobs:{},reelJobs:{},reelPreviewJobs:{},musicTracks:{},musicFavorites:{},musicSettings:{}});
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
function remove(s,k,t){s.excluded[k]=true;if(s.current&&s.current.key===k){s.history.push({...s.current,ended:t,removed:true});s.current=null;}if(s.jobs[k])s.jobs[k].cancelled=true;if(s.chatJobs?.[k])s.chatJobs[k].cancelled=true;if(s.reelJobs?.[k])s.reelJobs[k].cancelled=true;if(s.reelPreviewJobs?.[k])s.reelPreviewJobs[k].cancelled=true;}
function ranked(s,from,to){return Object.entries(s.votes).filter(([k])=>!s.excluded[k]&&!s.featured[k]).map(([key,v])=>({key,n:Object.values(v).filter(t=>t>=from&&t<to).length})).filter(x=>x.n>0).sort((a,b)=>b.n-a.n||a.key.localeCompare(b.key));}

// Comments are scoped to a verified game. User ids are never returned by the API.
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function cleanComment(v){if(typeof v!=='string')return null;const s=v.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g,' ').trim();if(!s||Array.from(s).length>400||/(?:https?:\/\/|www\.|t\.me\/|telegram\.me\/|@[a-z0-9_]{4,}|\b\S+@\S+\.\S+|\+?\d[\d ()-]{7,}\d)/i.test(s))return null;return s;}
function commentRows(s,k){return s.comments[k]||(s.comments[k]=[]);}
function commentAction(s,k,u,admin,j,t,maxPly){
 if(!j||typeof j!=='object')return {error:'bad'};
 const rows=commentRows(s,k),r=rows.find(x=>x.id===j.id&&!x.deleted),a=j.action;
 if(a==='add'){
  const tx=cleanComment(j.text);if(!tx)return {error:'invalid_text'};
  const prev=s.commentRate[u];if(prev&&t-prev<5000)return {error:'slow_down'};
  const parent=j.parent==null?null:rows.find(x=>x.id===j.parent&&!x.deleted);if(j.parent!=null&&!parent)return {error:'not_found'};
  const ply=j.ply==null?null:j.ply;if(ply!==null&&(!Number.isInteger(ply)||ply<0||ply>maxPly))return {error:'invalid_move'};
  if(rows.some(x=>!x.deleted&&x.uid===u&&x.text===tx&&t-x.at<60000))return {error:'duplicate'};
  if(rows.length>=10000)return {error:'limit'};
  const id=String(++s.commentSeq);rows.push({id,uid:u,text:tx,at:t,ply,parent:parent?parent.id:null,likes:{},reports:{}});s.commentRate[u]=t;return {ok:true,id};
 }
 if(a==='seen'){s.commentSeen[u+':'+k]=t;return {ok:true};}
 if(!r)return {error:'not_found'};
 if(a==='edit'){if(r.uid!==u)return {error:'forbidden'};const tx=cleanComment(j.text);if(!tx)return {error:'invalid_text'};r.text=tx;r.edited=t;return {ok:true};}
 if(a==='delete'){if(r.uid!==u&&!admin)return {error:'forbidden'};r.deleted=true;r.text='';r.likes={};r.reports={};return {ok:true};}
 if(a==='like'){if(typeof j.on!=='boolean')return {error:'bad'};if(j.on)r.likes[u]=true;else delete r.likes[u];return {ok:true};}
 if(a==='report'){if(r.uid===u)return {error:'bad'};r.reports[u]=true;return {ok:true};}
 return {error:'bad'};
}
function commentList(s,k,u,admin,offset,profile){
 const rows=s.comments[k]||[],visible=rows.filter(x=>!x.deleted),ids=new Map(rows.map(x=>[x.id,x])),seen=s.commentSeen[u+':'+k]||0;
 offset=Math.max(0,Math.floor(+offset||0));
 const unread=visible.filter(x=>x.uid!==u&&x.at>seen&&x.parent&&ids.get(x.parent)?.uid===u).length;
 return {count:visible.length,unread,next:offset+30<visible.length?offset+30:null,list:visible.slice().reverse().slice(offset,offset+30).map(x=>{const p=profile(x.uid),par=ids.get(x.parent);return {id:x.id,name:p.name,avatar:p.avatar,text:x.text,at:x.at,edited:!!x.edited,ply:x.ply,parent:x.parent,parentName:par&&!par.deleted?profile(par.uid).name:null,mine:x.uid===u,likes:Object.keys(x.likes).length,liked:own(x.likes,u),reported:own(x.reports,u),...(admin?{reports:Object.keys(x.reports).length}:{})};})};
}

function preparation(s,k,i){if(!i)return null;const p=s.preparation&&s.preparation[k],valid=Number.isInteger(p)&&p>=0&&p<=i.ply&&i.frames[p]&&i.frames[p].t===i.side;return {...i,board:valid?i.frames[p].b:i.board,startPly:valid?p:i.ply,preparationSelected:!!valid,startMove:valid?Math.floor((p+(i.frames[0].t==='black'?1:0))/2)+1:i.comboMove};}
function setPreparation(s,k,i,p){if(!i||!Number.isInteger(p)||p<0||p>i.ply||!i.frames[p]||i.frames[p].t!==i.side)return false;(s.preparation||(s.preparation={}))[k]=p;return true;}
// Weekly game notices follow the existing general bot notification settings.
function chatScope(s,mode='photo'){const key=mode==='reel'?'reelJobs':'chatJobs';return {...s,jobs:s[key]||(s[key]={})};}
function chatIds(s){return Object.keys(s.destinations||{}).filter(k=>/^-[1-9]\d{0,18}$/.test(k)&&s.destinations[k].enabled===true&&s.destinations[k].available!==false);}
function chatQueue(s,k,ids,t,mode='photo'){const approved=new Set(chatIds(s));return queue(chatScope(s,mode),k,ids.filter(x=>approved.has(x)),t);}
function chatDelivery(s,k){return delivery(chatScope(s),k,chatIds(s));}
function weeklyAllowed(u){return !!(u&&!u.ntfOff&&u.ntfOn!==false&&!(u.nf&&u.nf.weekly===false));}
module.exports={week,WEEK,info,fresh,stat,vote,publish,remove,ranked,queue,delivery,commentAction,commentList,cleanComment,preparation,setPreparation,weeklyAllowed,chatIds,chatQueue,chatDelivery};
