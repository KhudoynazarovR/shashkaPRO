'use strict';
const R=require('../kkrules'), T=require('../tbprobe'), P=require('../pzcheck'), K=require('../kestoai');
const pos={5:['c3 e3 g1','b6 h6 g5'],7:['c5 e3 d2','c7 h4 g3'],8:['h4 c1 e1 g1','a5 f4 c3']};
const n=+process.argv[2], b=Array(64).fill(0), sq=i=>'abcdefgh'[i&7]+(8-(i>>3));
pos[n].forEach((str,i)=>str.split(' ').forEach(s=>b[(8-Number(s[1]))*8+s.charCodeAt(0)-97]=i?-1:1));
const to8=b=>Array.from({length:8},(_,i)=>b.slice(i*8,i*8+8).map(v=>({'0':0,'1':1,'-1':2,'2':3,'-2':4})[v]));
const key=(b,s)=>b.join('')+'|'+s;
const mem=new Map(), count=b=>b.reduce((a,v)=>a+!!v,0);
let nodes=0;
function prove(b,s,d){
 const ms=R.moves(b,s);if(!ms.length)return s===-1;
 if(count(b)<=T.max()){const v=T.value(b,s);if(v!==null&&v!==255)return s===1?v>0&&v<128:v>=128;}
 if(!d)return false;
 const k=key(b,s)+'|'+d;if(mem.has(k))return mem.get(k);
 nodes++; if(nodes>3000000)throw Error('node budget');
 // captures first; otherwise central and advancement, all legal defences considered.
 ms.sort((a,z)=>z.caps.length-a.caps.length);
 let ok=s===1?ms.some(m=>prove(m.board,-s,d-1)):ms.every(m=>prove(m.board,-s,d-1));
 mem.set(k,ok);return ok;
}
const ask=(b,s,t)=>new Promise(r=>K.move({board:b,side:s,time:t,maxTime:t,kk:true,arena:true,book:false,tbAlways:true},r));
const fmt=m=>[m.from,...m.path].map(sq).join(m.caps.length?':':'-');
async function main(){
 const initial=await ask(b,1,5);
 let depth=0;for(let d=1;d<=22;d++){if(prove(b,1,d)){depth=d;break;}console.log('depth',d,'nodes',nodes);}
 if(!depth)throw Error('no proof');
 const wins=R.moves(b,1).filter(m=>prove(m.board,-1,depth-1)).map(fmt);
 let cur=b.slice(),s=1,d=depth,sol=[],line=[];
 for(let ply=0;ply<100;ply++){
  const ms=R.moves(cur,s);if(!ms.length){if(s!==-1)throw Error('not win');break;}
  let m,source;const tb=T.best(cur,s);
  if(tb && ((s===1&&tb.res==='win')||(s===-1&&tb.res==='loss'))){m=ms.find(x=>x.from===tb.from&&x.to===tb.to&&JSON.stringify(x.path)===JSON.stringify(tb.path));source='tablebase';}
  if(!m){
   if(d<=0)throw Error('proof exhausted');
   let options=ms.filter(x=>prove(x.board,-s,d-1));if(!options.length)throw Error('proof mismatch');
   // For White, prioritize winning move suggested by King Kong; Black chooses longest proof.
   if(s===1){const a=await ask(cur,s,2);m=options.find(x=>x.from===a.from&&x.to===a.to)||options[0];}
   else {let max=-1;for(const x of options){let k=0;while(k<d-1&&!prove(x.board,-s,k))k++;if(k>max){max=k;m=x;}}}
   d--;source='proof';
  }
  const path=[m.from,...m.path];for(let i=1;i<path.length;i++)sol.push([path[i-1]>>3,path[i-1]&7,path[i]>>3,path[i]&7]);
  line.push({move:fmt(m),source});cur=m.board;s=-s;
 }
 if(R.moves(cur,s).length||s!==-1)throw Error('unfinished');
 const p={n,board:to8(b),side:'w',sols:[sol]};if(!P.legal(p).ok)throw Error('invalid');
 console.log('PROOF '+JSON.stringify({n,depth,nodes,wins,initial,line,sol,board:p.board,result:1,legal:true}));
}
setTimeout(()=>main().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)}),3000);
