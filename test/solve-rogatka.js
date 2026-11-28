'use strict';
const K=require('../kestoai'),R=require('../kkrules'),P=require('../pzcheck'),T=require('../tbprobe');
const positions=[["c5 b4 h4 a3 c3 b2 d2 a1 e1 g1","b8 f8 a7 c7 e7 g7 f6 a5 e5 f4"],["e5 f4 a3 e3 b2 d2 a1 c1","f8 c7 e7 g7 d6 h6 a5 g5"],["f4 a3 c3 g3 d2 a1 c1","f8 c7 e7 h6 a5 c5 g5"],["e5 d4 a3 c3 e3 g3 f2 e1","b8 f8 a7 b6 h6 a5 c5 g5"],["c5 a3 c3 e3 g3 d2 f2 h2 c1 e1 g1","b8 d8 f8 a7 c7 e7 g7 h6 a5 g5 h4"],["e5 f4 a3 c3 e3 b2 f2 a1 e1 g1","b8 h8 c7 e7 g7 b6 h6 a5 g5 h4"],["f4 h4 a3 c3 e3 g3 b2 d2 f2 a1 e1 g1","b8 d8 f8 h8 a7 c7 d6 f6 h6 a5 c5 e5"],["b4 h4 a3 c3 b2 f2 h2 a1 e1 g1","b8 a7 c7 g7 d6 f6 h6 a5 c5 f4"],["g5 h4 a3 c3 g3 b2 a1 g1","f8 h8 c7 e7 f6 a5 c5 e5 d4"],["f4 h4 a3 c3 e3 g3 b2 d2 h2 a1","f8 c7 e7 g7 d6 f6 h6 a5 c5 e5"]];
const idx=s=>(8-Number(s[1]))*8+s.charCodeAt(0)-97,sq=i=>'abcdefgh'[i&7]+(8-(i>>3));
const ask=(b,s,t)=>new Promise(r=>K.move({board:b,side:s,time:t,maxTime:t,kk:true,arena:true,book:false,tbAlways:true},r));
const to8=b=>Array.from({length:8},(_,i)=>b.slice(i*8,i*8+8).map(v=>({'0':0,'1':1,'-1':2,'2':3,'-2':4})[v]));
const fmt=m=>[m.from,...m.path].map(sq).join(m.caps.length?':':'-');
const steps=m=>[m.from,...m.path].slice(1).map((x,i)=>{const y=[m.from,...m.path][i];return [y>>3,y&7,x>>3,x&7]});
const mat=b=>b.reduce((a,v)=>a+(Math.abs(v)===2?3:1)*Math.sign(v),0);
async function evaluate(b,s,t){if(!R.moves(b,s).length)return -6000;const a=await ask(b,s,t);if(Number.isFinite(a.ev))return a.ev;return null;}
async function run(n){
 let b=Array(64).fill(0);positions[n-1].forEach((str,i)=>str.split(' ').forEach(s=>b[idx(s)]=i?-1:1));
 const board=to8(b);let s=1,sol=[],line=[],initial=null,final=null,seen=new Set();
 for(let ply=0;ply<23;ply++){
  const ms=R.moves(b,s);if(!ms.length)break;
  const k=b.join(',')+'|'+s;if(seen.has(k))break;seen.add(k);
  const a=await ask(b,s,ply===0?6:2);if(ply===0)initial=a;
  let cand=ms.filter(m=>m.from===a.from&&m.to===a.to);
  if(!cand.length||a.ev===null) cand=ms;
  let m=cand[0];
  if(cand.length>1){let best=-Infinity;for(const x of cand){const e=await evaluate(x.board,-s,1);if(e!==null&&-e>best){best=-e;m=x;}}}
  sol.push(...steps(m));line.push({move:fmt(m),ev:a.ev,mat:mat(m.board)});b=m.board;s=-s;
  if(s===-1){
    const value=await evaluate(b,s,3);final={value,material:mat(b),ply:ply+1};
    if(value!==null&&value<=-300&&(mat(b)>=2||!R.moves(b,s).length)&&!R.moves(b,s).some(m=>m.caps.length))break;
  }
 }
 const p={n,board,side:'w',sols:[sol]};const check=P.legal(p);
 console.log('RESULT '+JSON.stringify({n,initial,final,legal:check.ok,line,sol,board}));
 if(!check.ok||s!==-1||!final||final.value===null||final.value> -300)process.exit(2);
}
setTimeout(()=>run(+process.argv[2]).then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)}),3000);
