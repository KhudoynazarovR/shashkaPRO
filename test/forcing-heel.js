'use strict';
const K=require('../kestoai'),R=require('../kkrules'),P=require('../pzcheck'),T=require('../tbprobe');
const positions=[["d6 b4 c3 b2 d2 a1 g1","b8 f8 c7 g7 a5 g5 h2"],["b4 c3 b2 d2 f2 h2 a1 e1","b8 c7 e7 d6 a5 e5 d4 f4"],["a5 b4 a3 c3 b2 d2 f2 a1 g1","b8 f8 h8 a7 c7 e7 g7 e5 h2"],["d6 c5 e5 d4 e3 d2 c1","b8 f8 a7 c7 e7 g5 a3"],["c5 d4 c3 e3 b2 f2 e1 g1","d8 f8 a7 c7 b6 f6 h6 g5"],["c5 d4 c3 e3 b2 d2 f2 h2 c1 g1","d8 f8 a7 c7 b6 f6 h6 a5 g5 h4"],["c5 b4 h4 c3 g3 b2 d2 h2 a1 g1","b8 f8 h8 e7 d6 f6 h6 a5 e5 f4"],["b4 f4 h4 a3 c3 e3 b2 a1 e1","b8 f8 e7 b6 d6 h6 a5 c5 e5"],["f4 h4 a3 c3 e3 b2 d2 a1 g1","f8 a7 e7 g7 b6 d6 h6 a5 e5"],["c5 b4 f4 c3 e3 g3 b2 h2 a1 c1","b8 f8 h8 e7 g7 d6 h6 a5 e5 h4"]];
const idx=s=>(8-Number(s[1]))*8+s.charCodeAt(0)-97,sq=i=>'abcdefgh'[i&7]+(8-(i>>3));
const ask=(b,s,t)=>new Promise(r=>K.move({board:b,side:s,time:t,maxTime:t,kk:true,arena:true,book:false,tbAlways:true},r));
const to8=b=>Array.from({length:8},(_,i)=>b.slice(i*8,i*8+8).map(v=>({'0':0,'1':1,'-1':2,'2':3,'-2':4})[v]));
const fmt=m=>[m.from,...m.path].map(sq).join(m.caps.length?':':'-');
const steps=m=>[m.from,...m.path].slice(1).map((x,i)=>{const y=[m.from,...m.path][i];return [y>>3,y&7,x>>3,x&7]});
const mat=b=>b.reduce((a,v)=>a+(Math.abs(v)===2?3:1)*Math.sign(v),0);
async function evaluate(b,s,t){if(!R.moves(b,s).length)return -6000;const a=await ask(b,s,t);if(Number.isFinite(a.ev))return a.ev;return null;}


// Enumerate the actual heel motif in forcing capture lines, not just raw material.
async function run(n){
 const b=Array(64).fill(0);positions[n-1].forEach((str,i)=>str.split(' ').forEach(s=>b[idx(s)]=i?-1:1));
 const board=to8(b),initial=await ask(b,1,10);
 const ends=new Map(), seen=new Map();let nodes=0;
 function search(cur,s,line,heel,bc,depth){
  if(++nodes>1000000)return;
  const ms=R.moves(cur,s);
  const k=cur.join(',')+'|'+s+'|'+heel+'|'+bc;
  if((seen.get(k)||0)>=depth+1)return;seen.set(k,depth+1);
  if(s===-1&&heel&&line.length&&line[line.length-1].caps.length>=2&&cur.some(x=>x===2)&&(!ms.length||!ms[0].caps.length)&&mat(cur)>=-1){
   const ek=cur.join(',');const score=mat(cur)*10+cur.filter(x=>x===2).length*2-line.length*.1;
   if(!ends.has(ek)||ends.get(ek).score<score)ends.set(ek,{cur,line,score});
  }
  if(!depth||!ms.length)return;
  if(s===-1&&!ms[0].caps.length&&ms.length>1)return;
  for(const m of ms){
   const h=heel||(s===1&&cur[m.from]===1&&m.caps.length&&m.path[0]>>3>m.from>>3);
   search(m.board,-s,line.concat(m),h,bc+(s===-1&&m.caps.length?1:0),depth-1);
  }
 }
 search(b,1,[],false,0,15);
 let all=[...ends.values()].sort((x,y)=>y.score-x.score);console.log('candidates',all.length,'nodes',nodes,'initial',JSON.stringify(initial));
 for(const x of all.slice(0,70)){
  let val=await evaluate(x.cur,-1,2);
  console.log('CAND '+JSON.stringify({value:val,material:mat(x.cur),line:x.line.map(fmt).join(' ')}));
  if(val!==null&&val<=-300){
   const sol=x.line.flatMap(steps),legal=P.legal({board,side:'w',sols:[sol]}).ok;
   console.log('RESULT '+JSON.stringify({n,board,sol,initial,final:{value:val,material:mat(x.cur)},legal,line:x.line.map(m=>({move:fmt(m)})),source:'forcing-heel-line'}));
   if(legal)return;
  }
 }
 throw Error('No engine-confirmed heel line');
}
setTimeout(()=>run(+process.argv[2]).then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)}),3000);
