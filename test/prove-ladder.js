'use strict';
const K=require('../kestoai'),R=require('../kkrules'),P=require('../pzcheck'),T=require('../tbprobe');
const positions=[["h4 h2 c1 e1 g1","e7 b6 h6 a3 c3",""],["c3 g3 f2 h2 a1 c1 e1","f8 c7 e7 h6 a5 c5 a3",""],["h4 a3 c3 d2 h2 a1 g1","f8 h8 e7 b6 h6 c5 e5",""],["h4 a3 e3 f2 h2 a1 g1","f8 h8 e7 g7 h6 c5 e5",""],["f4 h4 h2 c1 e1 g1","c7 e7 f6 h6 a3 c3",""],["a5 h4 a3 h2 c1 e1 g1","f8 h8 g7 h6","d8 e7 d6"],["f4 h4 g3 h2 c1 e1 g1","f8 e7 b6 f6 h6 a3 c3",""],["e5 c3 g3 d2 f2 h2 c1","f8 h8 g7 h6 a5 c5 a3",""],["h4 a3 c3 g3 d2 h2 a1 g1","b8 f8 e7 b6 f6 c5 e5 f4",""],["a7 a3 e3 g3 f2 h2 c1 e1","b8 c7 e7 b6 d6 h6 c5 e5",""]];
const idx=s=>(8-Number(s[1]))*8+s.charCodeAt(0)-97,sq=i=>'abcdefgh'[i&7]+(8-(i>>3));
const ask=(b,s,t)=>new Promise(r=>K.move({board:b,side:s,time:t,maxTime:t,kk:true,arena:true,book:false,tbAlways:true},r));
const to8=b=>Array.from({length:8},(_,i)=>b.slice(i*8,i*8+8).map(v=>({'0':0,'1':1,'-1':2,'2':3,'-2':4})[v]));
const fmt=m=>[m.from,...m.path].map(sq).join(m.caps.length?':':'-');
const steps=m=>[m.from,...m.path].slice(1).map((x,i)=>{const y=[m.from,...m.path][i];return [y>>3,y&7,x>>3,x&7]});
const mat=b=>b.reduce((a,v)=>a+(Math.abs(v)===2?3:1)*Math.sign(v),0);
async function evaluate(b,s,t){if(!R.moves(b,s).length)return -6000;const a=await ask(b,s,t);if(Number.isFinite(a.ev))return a.ev;return null;}

// Bounded tactical proof: all black replies must allow a material-winning finish.
const kingLoss=(b,m,s)=>s===1?b.filter(v=>v===-2).length-m.board.filter(v=>v===-2).length:0;
const memo=new Map();let nodes=0;
function prove(b,s,d,target,kings=0){
 const ms=R.moves(b,s);if(!ms.length)return s===-1&&kings>=2;
 if(s===-1&&!ms[0].caps.length&&mat(b)>=target&&kings>=2)return true;
 if(!d)return false;
 const k=b.join(',')+'|'+s+'|'+d+'|'+target+'|'+kings;if(memo.has(k))return memo.get(k);
 if(++nodes>3500000)throw Error('node budget');
 ms.sort((x,y)=>s*(mat(y.board)-mat(x.board)));
 let ok=s===1?ms.some(m=>prove(m.board,-s,d-1,target,kings+kingLoss(b,m,s))):ms.every(m=>prove(m.board,-s,d-1,target,kings+kingLoss(b,m,s)));
 memo.set(k,ok);return ok;
}
async function run(n){
 let b=Array(64).fill(0);positions[n-1].forEach((str,i)=>str.split(' ').filter(Boolean).forEach(s=>b[idx(s)]=[1,-1,-2][i]));
 const board=to8(b), initial=await ask(b,1,5);
 const existing=require('../combos_import.json').filter(p=>JSON.stringify(p.board)===JSON.stringify(board)&&p.side==='w');
 for(const p of []){
  const sol=p.sols[0], q=P.play(board,'w',sol);
  if(!q.ok||q.turn!=='b')continue;
  const cur=q.b.flat().map(v=>[0,1,-1,2,-2][v]), value=await evaluate(cur,-1,4);
  if(value!==null&&value<=-300){const f=P.firstMove(p,sol);console.log('RESULT '+JSON.stringify({n,board,sol,initial,final:{value,material:mat(cur)},legal:true,first:sq(f.from[0]*8+f.from[1])+'-'+sq(f.to[0]*8+f.to[1]),source:'existing'}));return;}
 }
 let depth=0,target=Number(process.env.TARGET ?? 1);
 for(let d=1;d<=21;d+=2){if(prove(b,1,d,target)){depth=d;break;}console.log('depth',d,'nodes',nodes);}
 if(!depth)throw Error('No tactical proof '+JSON.stringify(initial));
 let cur=b.slice(),s=1,d=depth,sol=[],line=[],kings=0;
 while(d>0){
  const ms=R.moves(cur,s);if(!ms.length||(s===-1&&!ms[0].caps.length&&mat(cur)>=target&&kings>=2))break;
  let options=ms.filter(m=>prove(m.board,-s,d-1,target,kings+kingLoss(cur,m,s)));if(!options.length)throw Error('proof mismatch');
  let m=options[0];
  if(s===1){let a=await ask(cur,s,3);m=options.find(x=>x.from===a.from&&x.to===a.to)||m;}
  else{let max=-1;for(const x of options){let z=0;while(z<d-1&&!prove(x.board,-s,z,target,kings+kingLoss(cur,x,s)))z++;if(z>max){max=z;m=x;}}}
  kings+=kingLoss(cur,m,s);sol.push(...steps(m));line.push({move:fmt(m),mat:mat(m.board)});cur=m.board;s=-s;d--;
 }
 const value=await evaluate(cur,s,5);const p={board,side:'w',sols:[sol]};const legal=P.legal(p).ok;
 console.log('RESULT '+JSON.stringify({n,board,sol,initial,final:{value,material:mat(cur)},legal,line,depth,nodes,kings}));
 if(!legal||s!==-1||value===null||value> -300)process.exit(2);
}
setTimeout(()=>run(+process.argv[2]).then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)}),3000);
