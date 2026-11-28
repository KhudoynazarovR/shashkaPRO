'use strict';
const K=require('../kestoai.js'), R=require('../kkrules.js'), P=require('../pzcheck.js');
const data=require('./combos-10-candidates.json');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ask=(board,side,time,arena)=>new Promise(r=>K.move({board,side,time,maxTime:time,kk:true,book:false,tbAlways:true,arena},r));
const to64=b=>b.flat().map(v=>[0,1,-1,2,-2][v]);
const sq=i=>'abcdefgh'[i&7]+(8-(i>>3));
const fmt=m=>[m.from,...m.path].map(sq).join(m.caps.length?':':'-');
(async()=>{
await sleep(3000); const p=data[Number(process.argv[2])-1], valid=P.legal(p); if(!valid.ok)throw Error(JSON.stringify(valid));
const end=P.play(p.board,p.side,p.sols[0]), init=await ask(to64(p.board),1,4,true), s=end.turn==='w'?1:-1;
const endB=to64(end.b), endR=R.moves(endB,s).length?await ask(endB,s,5,true):{ev:-3000};
const first=P.firstMove(p,p.sols[0]);
const selected=R.moves(to64(p.board),1).find(m=>m.from===first.from[0]*8+first.from[1]&&m.to===first.to[0]*8+first.to[1]);
const initialMoveEval=selected?await ask(selected.board,-1,5,true):null;
const ev=endR.ev*s, firstEv=initialMoveEval&&typeof initialMoveEval.ev==='number'?-initialMoveEval.ev:null;
const result={n:p.n,legal:valid.ok,first:fmt(selected),engineInitial:init,chosenFirstEval:firstEv,endEngine:endR,endEval:ev};
console.log('VERIFIED '+JSON.stringify(result));if(!Number.isFinite(ev)||ev<250)process.exit(2);process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
