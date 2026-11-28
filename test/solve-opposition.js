'use strict';
const K=require('../kestoai'), R=require('../kkrules'), P=require('../pzcheck');
const positions=[["e5 d2 e1","b2"],["c3 e3 c1","h6 e5"],["f4 c3 e3","c5 h4"],["c3 f2 h2","c7 f4"],["c3 e3 g1","b6 h6 g5"],["b4 e1","b8 f6"],["c5 e3 d2","c7 h4 g3"],["h4 c1 e1 g1","a5 f4 c3"],["c3 d2 e1","g7 b6 c5"],["c5 d4 h2 e1","c7 f4 h4"]];
const idx=s=>(8-Number(s[1]))*8+s.charCodeAt(0)-97;
const sq=i=>'abcdefgh'[i&7]+(8-(i>>3));
const ask=(b,s,t)=>new Promise(r=>K.move({board:b,side:s,time:t,maxTime:t,kk:true,arena:true,book:false,tbAlways:true},r));
const to8=b=>Array.from({length:8},(_,i)=>b.slice(i*8,i*8+8).map(v=>({'0':0,'1':1,'-1':2,'2':3,'-2':4})[v]));
const steps=m=>[m.from,...m.path].slice(1).map((x,i)=>{const y=[m.from,...m.path][i];return [y>>3,y&7,x>>3,x&7]});
const fmt=m=>[m.from,...m.path].map(sq).join(m.caps.length?':':'-');
async function run(n){
 let b=Array(64).fill(0);positions[n-1].forEach((str,i)=>str.split(' ').forEach(s=>b[idx(s)]=i?-1:1));
 const board=to8(b); let s=1,sol=[],line=[], seen=new Set(), initial=null, result=null;
 for(let ply=0;ply<50;ply++){
  const moves=R.moves(b,s); if(!moves.length){result=-s;break}
  const key=b.join(',')+'|'+s;if(seen.has(key))break;seen.add(key);
  const a=await ask(b,s,ply===0?5:0.6);if(ply===0)initial=a;
  const cand=moves.filter(m=>m.from===a.from&&m.to===a.to);
  if(!cand.length)throw Error('Engine invalid '+JSON.stringify(a));
  let m=cand[0];if(cand.length>1){let best=-Infinity;for(const x of cand){const ev=R.moves(x.board,-s).length?-(await ask(x.board,-s,1)).ev:9999;if(ev>best){best=ev;m=x;}}}
  line.push({move:fmt(m),ev:a.ev,tb:a.tb});sol.push(...steps(m));b=m.board;s=-s;
  if(!R.moves(b,s).length){result=-s;break;}
 }
 const p={n,board,side:'w',sols:[sol]};const check=P.legal(p);
 console.log('RESULT '+JSON.stringify({n,initial,result,legal:check.ok,line,sol,board}));if(!check.ok||result!==1)process.exit(2);
}
setTimeout(()=>run(Number(process.argv[2])).then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)}),3000);
