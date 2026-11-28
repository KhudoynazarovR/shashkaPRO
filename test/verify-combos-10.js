'use strict';
const K=require('../kestoai.js'), R=require('../kkrules.js'), P=require('../pzcheck.js');
const rows=["...b.b.. b...b... .b.b...w b.b..... ...w.... w.w.w... ...w.... ....w.w.",".b...... ..b.b.b. ...b...b b.b.w... .....w.. w.....w. .w.w.... ....w.w.",".b.b.... ........ .b.b.b.b ..b...b. ...w.w.. w.w.w... .w...w.. ..w.....",".b.b.... b...b... .b.....b b.....b. ...w.w.b w.w.w... ...w.w.. ..w.w...",".b.b...b b...b... .b.....b b.....b. ...w.... w.w...w. ...w.w.w ..w.w...",".b.b.b.. ....b... .....b.w b.b.b.w. ...b.... w....... .w.w.w.. w...w.w.","...b.... b.b.b... .....b.b b.w.b... ...w.b.w w.w..... ...w.... ....w.w.",".......b ..b...b. ...b.... ....w.b. ........ b.w.w... .....w.. ..w...w.",".b.b.... ..b.b... .......b ..w...b. .....w.b b.w.w... ...w.... ..w.w.w.","...b...b b...b.b. ...b.b.b ..w..... .w.w.w.b w....... .....w.w w.....w."];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ask=(board,side,time=1)=>new Promise(r=>K.move({board,side,time,maxTime:time,kk:true,book:false,tbAlways:true},r));
const sq=i=>'abcdefgh'[i&7]+(8-(i>>3));
const board8=b=>Array.from({length:8},(_,r)=>b.slice(r*8,r*8+8).map(v=>({'1':1,'2':3,'-1':2,'-2':4,'0':0})[v]));
const mat=b=>b.reduce((a,v)=>a+(Math.abs(v)===2?3:1)*Math.sign(v),0);
async function solve(n) {
 let b=rows[n].replace(/ /g,'').split('').map(c=>c==='w'?1:c==='b'?-1:0), orig=b.slice(), s=1, sol=[], line=[], captures=0, startEval=null;
 for(let ply=0;ply<16;ply++){
  const legal=R.moves(b,s); if(!legal.length)break;
  let ans=await ask(b,s,ply===0?3:1); if(!ans || ans.error)throw Error(JSON.stringify(ans));
  const matching=legal.filter(m=>m.from===ans.from&&m.to===ans.to);
  if(matching.length!==1)throw Error('Ambiguous or illegal engine move: '+JSON.stringify({ans,matching:matching.length}));
  const m=matching[0]; if(ply===0)startEval=ans.ev;
  const path=[m.from,...m.path]; for(let k=1;k<path.length;k++)sol.push([path[k-1]>>3,path[k-1]&7,path[k]>>3,path[k]&7]);
  line.push({move:path.map(sq).join(m.caps.length?':':'-'),ev:ans.ev,material:mat(m.board),source:ans.tb||ans.admin||ans.book||ans.guard||'engine'});
  b=m.board;s=-s;if(s===-1)captures+=m.caps.length;
  if(s===-1&&captures>=2&&mat(b)>=2){
   if(!R.moves(b,s).length)break;
   const v=await ask(b,s,2);
   if(v&&!v.error&&typeof v.ev==='number'&&v.ev<=-250&&!R.moves(b,s)[0].caps.length)break;
  }
 }
 const end=R.moves(b,s).length?await ask(b,s,3):{ev:-3000};
 const ev=typeof end.ev==='number'?end.ev*s:null;
 const puzzle={board:board8(orig),side:'w',sol,sols:[sol]};
 const check=P.legal(puzzle); console.log('RESULT '+JSON.stringify({n:n+1,initialEval:startEval,endEval:ev,material:mat(b),legal:check.ok,line,sol,board:puzzle.board}));
}
(async()=>{await sleep(3000);let n=Number(process.argv[2])-1;await solve(n);process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
