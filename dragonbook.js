'use strict';
// Theory supplies move ordering only. Direct moves require two independent native searches.
const fs=require('fs'),path=require('path'),R=require('./kkrules');
const VERSION=1,MAX_PLY=60,MAX_NODES=4000,MIN_DEPTH=10;
// Native Dragon C, independent cold searches, 1.2s/2.5s; no fabricated scores.
const NATIVE_SEEDS=[["11111111111122222222333333333333",1,[42,33,0,5,10],[42,33,0,5,10]],["11111111111122222232332333333333",-1,[21,30,0,-41,10],[21,30,0,-41,10]],["11111111111122222232333233333333",-1,[21,30,0,-14,10],[21,30,0,-4,11]],["11111111111122222322323333333333",-1,[21,30,0,-3,10],[21,30,0,-3,10]],["11111111111122222322332333333333",-1,[19,26,0,-19,10],[19,26,0,-19,10]],["11111111111122223222233333333333",-1,[17,24,0,-13,10],[17,24,0,-4,11]],["11111111111222212322323333333333",1,[46,39,0,17,10],[46,39,0,13,11]]];
function seedBoard(s){let k=0;return Array.from({length:64},(_,i)=>((i>>3)+(i&7))%2?Number(s[k++])-2:0);}
function seedReply(a){return {from:a[0],to:a[1],jumps:a[2],ev:a[3],depth:a[4]};}
const key=(b,s)=>b.join(',')+'|'+s;
const initial=()=>Array.from({length:64},(_,i)=>((i>>3)+(i&7))%2===1?i<24?-1:i>=40?1:0:0);
const id=m=>[m.from,...m.path].join('-');
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.join(',')===b.join(',');
function resolve(b,s,r){
 if(!r||r.error)return null;
 const a=R.moves(b,s).filter(m=>m.from===r.from&&m.to===r.to&&
   (!Number.isInteger(r.jumps)||r.jumps===m.caps.length)&&(!r.path||same(m.path,r.path))&&(!r.caps||same(m.caps,r.caps)));
 return a.length===1?a[0]:null;
}
function parseLibrary(t){const m=/var DATA = (\[.*?\]);\s*\n/s.exec(t);if(!m)throw Error('Debyut DATA topilmadi');return JSON.parse(m[1]);}
function compile(data){
 const nodes=new Map(), errors=[];let lines=0,alternates=0,main=0,variants=0;
 function add(b,s,ply,m){
   const k=key(b,s);let n=nodes.get(k);
   if(!n){n={b:b.slice(),s,ply,candidates:new Map()};nodes.set(k,n);}
   n.ply=Math.min(n.ply,ply);
   if(m){const k=id(m),v=n.candidates.get(k)||{m,count:0};v.count++;n.candidates.set(k,v);}
 }
 function line(name,steps,alt){
   let b=initial(),s=1;const pending=[];
   try{
     if(!Array.isArray(steps)||!steps.length)throw Error('empty');
     for(let i=0;i<steps.length;i++){
       const x=steps[i], legal=R.moves(b,s);let matches;
       if(alt){
         const tok=x.toLowerCase(),cap=tok.includes(':'),m=/^([a-h])(?:([1-8]))?[:-]?([a-h])([1-8])$/.exec(tok);
         if(!m)throw Error('notation '+tok);
         const f=m[1].charCodeAt(0)-97,to=(8-Number(m[4]))*8+m[3].charCodeAt(0)-97;
         matches=legal.filter(z=>(z.from&7)===f&&(!m[2]||(z.from>>3)===8-Number(m[2]))&&z.to===to&&!!z.caps.length===cap);
       }else{
         if(!x.p?.length||x.s!==(s===1?'w':'b'))throw Error('step '+(i+1));
         const from=x.p[0][0]*8+x.p[0][1], p=x.p.map(v=>v[2]*8+v[3]);
         matches=legal.filter(z=>z.from===from&&same(z.path,p));
       }
       if(matches.length!==1)throw Error('ply '+(i+1)+' ambiguous/illegal '+(alt?x:x.n));
       pending.push([b,s,i,matches[0]]);b=matches[0].board;s=-s;
     }
   }catch(e){errors.push({name,error:e.message});return false;}
   for(const a of pending)add(...a);add(b,s,steps.length,null);lines++;return true;
 }
 for(const d of data){
   if(line(d.uz,d.steps,false))main++;
   for(const v of d.vars||[])if(line(d.uz+' / '+v.uz,v.steps,false))variants++;
   for(const a of d.alt||[])if(line(d.uz+' / '+a,a.replace(/\d+\.(?:\.\.)?/g,' ').trim().split(/\s+/),true))alternates++;
 }
 return {nodes,errors,lines,main,variants,alternates};
}
let library=null;
function lib(){if(!library)library=compile(parseLibrary(fs.readFileSync(path.join(__dirname,'debyut.js'),'utf8')));return library;}
function store(){return require('./store');}
function state(){
 const d=store().db;
 if(!d.dragonOpening||d.dragonOpening.version!==VERSION)d.dragonOpening={version:VERSION,enabled:true,auto:true,entries:{},extra:{},retry:{},usage:0,checks:0,errors:0};
 const o=d.dragonOpening;
 if(o.seedVersion!==1){let n=0;for(const [s,side,a,b] of NATIVE_SEEDS){const board=seedBoard(s),k=key(board,side),e=validated({b:board,s:side},seedReply(a),seedReply(b));if(e&&!o.entries[k]){e.seed=true;o.entries[k]=e;n++;}}o.seedVersion=1;if(n&&store().isReady())store().save();}
 // A changed native evaluator/rule generator invalidates the old score, not the saved theory.
 if(o.engineRevision!==3){for(const e of Object.values(o.entries))e.suspect=true;o.retry={};o.engineRevision=3;if(store().isReady())store().save();}
 o.attempts||={};
 return o;
}
function hint(b,s){
 const d=state();if(!d.enabled)return null;
 const e=d.entries[key(b,s)],saved=e&&!e.suspect?resolve(b,s,e):null;if(saved)return saved;
 const n=lib().nodes.get(key(b,s));if(!n)return null;
 const a=[...n.candidates.values()].sort((a,b)=>b.count-a.count||id(a.m).localeCompare(id(b.m)));
 return a.length?a[0].m:null;
}
function threshold(j){return j.dragonMode==='Klassik'?14:j.dragonMode==='Rapid'?12:10;}
function pick(b,s,j={}){
 const d=state();if(!d.enabled)return null;
 const e=d.entries[key(b,s)];
 if(!e||e.suspect||e.depth<threshold(j)||e.version!==VERSION||!Number.isFinite(e.ev))return null;
 const m=resolve(b,s,e);if(!m)return null;
 if(!j.workshop){d.usage++;if(d.usage%16===0)store().save();}
 return {from:m.from,to:m.to,path:m.path,caps:m.caps,jumps:m.caps.length,ev:e.ev,depth:e.depth,book:1,bookSource:'dragon-verified',ms:0};
}
function options(j){return !!j&&(j.openingBook===true||(!j.workshop&&j.eng==='dragon'&&j.openingBook!==false));}
let working=false,lastError='',lastRun=0;
function status(){
 const d=state(),l=lib(),rows=Object.values(d.entries);
 return {enabled:d.enabled,auto:d.auto,main:l.main,variants:l.variants,alternates:l.alternates,lines:l.lines,
 positions:l.nodes.size,extra:Object.keys(d.extra).length,invalid:l.errors.length,invalidLines:l.errors.slice(0,8),
 seeded:rows.filter(x=>x.seed).length,verified:rows.length,ready:rows.filter(x=>!x.suspect&&x.depth>=10).length,deep:rows.filter(x=>!x.suspect&&x.depth>=14).length,usage:d.usage,checks:d.checks,errors:d.errors,working,lastError,lastRun,maxPly:MAX_PLY};
}
function config(j){const d=state();if(typeof j.enabled==='boolean')d.enabled=j.enabled;if(typeof j.auto==='boolean')d.auto=j.auto;store().save();return status();}
function nextNode(d,now){
 // Bir o'tishda: uch navbatning har biridan eng kichigi; yurishi bormi — bir marta hisoblanib eslab qolinadi.
 const best=[null,null,null],less=(k,n,b)=>!b||n.ply<b[1].ply||(n.ply===b[1].ply&&k.localeCompare(b[0])<0);
 const see=(k,n)=>{
   if(d.retry[k]>now||n.ply>=MAX_PLY)return;
   const e=d.entries[k],q=e?.suspect?0:!e?1:e.depth<14?2:-1;
   if(q>=0&&less(k,n,best[q])&&playable(n))best[q]=[k,n];
 };
 for(const [k,n] of lib().nodes)see(k,n);
 for(const k in d.extra)see(k,d.extra[k]);
 return best[0]||best[1]||best[2];
}
const PLAY=new WeakMap();
function playable(n){let v=PLAY.get(n);if(v===undefined){v=n.b.filter(Boolean).length>6&&R.moves(n.b,n.s).length>0;PLAY.set(n,v);}return v;}
function engineCall(E,n,time,depth){return new Promise(resolve=>(E.trainMove||E.move)({board:n.b,side:n.s,time,maxDepth:depth,workshop:true,openingBook:false},resolve));}
function validated(n,a,b){
 const m=resolve(n.b,n.s,a),z=resolve(n.b,n.s,b);
 if(!m||!z||id(m)!==id(z)||!Number.isInteger(a.depth)||!Number.isInteger(b.depth)||a.depth<MIN_DEPTH||b.depth<MIN_DEPTH||
   !Number.isFinite(a.ev)||!Number.isFinite(b.ev)||Math.abs(a.ev-b.ev)>100)return null;
 return {version:VERSION,from:z.from,to:z.to,path:z.path,caps:z.caps,jumps:z.caps.length,ev:b.ev,depth:Math.min(a.depth,b.depth),at:Date.now()};
}
async function train(E,manual=false){
 if(working)return {skip:'busy'};
 if(!store().isReady())return {skip:'database'};
 const d=state();if(!manual&&!d.auto)return {skip:'paused'};
 if(!E.isReady()||E.load())return {skip:'engine'};
 const q=nextNode(d,Date.now());if(!q)return {skip:'complete'};
 const [k,n]=q;working=true;
 try{
   const deep=!!d.entries[k]||manual||!!d.attempts[k];
   const a=await engineCall(E,n,deep?3:1.2,deep?50:40);
   if(a?.error==='training_preempted'||E.load())return {skip:'live game'};
   const b=await engineCall(E,n,deep?6:2.5,deep?60:50);
   if(b?.error==='training_preempted')return {skip:'live game'};
   d.checks++;lastRun=Date.now();
   const entry=validated(n,a,b);
   if(!entry){d.attempts[k]=(d.attempts[k]||0)+1;d.retry[k]=Date.now()+Math.min(12,d.attempts[k])*3600000;d.errors++;lastError='Ikki tahlil mos kelmadi yoki chuqurlik yetarli emas';store().save();return {verified:false};}
   delete d.attempts[k];
   const old=d.entries[k];
   if(!old||old.suspect||entry.depth>=old.depth)d.entries[k]=entry;
   if(deep&&entry.depth<14)d.retry[k]=Date.now()+3600000;else delete d.retry[k];lastError='';
   const m=resolve(n.b,n.s,d.entries[k]),child=key(m.board,-n.s);
   if(n.ply+1<MAX_PLY&&!lib().nodes.has(child)&&!d.extra[child]&&Object.keys(d.extra).length<MAX_NODES-lib().nodes.size)
     d.extra[child]={b:m.board,s:-n.s,ply:n.ply+1};
   store().save();return {verified:true,depth:d.entries[k].depth,ply:n.ply};
 }catch(e){d.errors++;d.attempts[k]=(d.attempts[k]||0)+1;d.retry[k]=Date.now()+3600000;lastError=e.message;store().save();return {verified:false,error:e.message};}
 finally{working=false;}
}
// Paired A/B openings: identical two-ply theory position for both colors.
function pairedStart(pair){const b=initial(),root=lib().nodes.get(key(b,1)),rows=[];for(const v of root.candidates.values()){const m=v.m,n=lib().nodes.get(key(m.board,-1));if(!n)continue;for(const w of n.candidates.values()){const z=w.m;rows.push({board:z.board,history:[{board:b,side:1},{board:m.board,side:-1,from:m.from,to:m.to,path:m.path,caps:m.caps,preset:true},{board:z.board,side:1,from:z.from,to:z.to,path:z.path,caps:z.caps,preset:true}]});}}rows.sort((a,b)=>key(a.board,1).localeCompare(key(b.board,1)));return rows.length?rows[pair%rows.length]:null;}
function noteGame(g){
 if(g.result==='draw'||!Array.isArray(g.history)||!(g.white==='Dragon'||g.black==='Dragon')||g.result==='Dragon')return;
 const d=state();let changed=false;
 for(let i=0;i<Math.min(30,g.history.length-1);i++){
   const q=g.history[i],m=g.history[i+1];if((q.side===1?g.white:g.black)!=='Dragon'||!m.book)continue;
   const k=key(q.board,q.side),e=d.entries[k];
   if(!e||e.from!==m.from||e.to!==m.to)continue;
   e.losses=(e.losses||0)+1;if(e.losses>=3){e.suspect=true;delete d.retry[k];}changed=true;
 }
 if(changed)store().save();
}
let timer=null;
function startWorker(E){
 if(timer)return;
 timer=setInterval(()=>{try{const M=require.cache[require.resolve('./dragonmatch')];if(M?.exports?.state?.().running)return;if(global.__liveGames&&global.__liveGames()>0)return;/* odamlar o'ynayotganda mashq yo'q */train(E).catch(e=>{lastError=e.message;});}catch(e){lastError=e.message;}},30000);
 timer.unref();
}
module.exports={compile,parseLibrary,initial,key,resolve,validated,options,hint,pick,status,config,train,noteGame,pairedStart,startWorker,nextNode,parseAll:()=>lib().nodes.entries()};
