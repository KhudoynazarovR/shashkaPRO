'use strict';
const {performance}=require('node:perf_hooks');
const assert=require('node:assert/strict');
const ser=require('../dbserialize');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function fixture(mib){
 const users={};const count=911;
 const len=Math.max(32,Math.floor(mib*1048576/count)-250);
 for(let i=0;i<count;i++)users[String(100000+i)]={name:'Player '+i,elo:1200+i%600,diamonds:i*17,avatar:'data:image/jpeg;base64,'+i+'A'.repeat(len),arch:[{at:1000,result:'draw',moves:[1,2,3]}]};
 return {users,puzzles:Array.from({length:1000},(_,i)=>({id:i,position:'a3 b4 c5',moves:[1,2,3]}))};
}
async function measure(fn){
 let last=performance.now(),max=0;
 const timer=setInterval(()=>{const n=performance.now();max=Math.max(max,n-last-5);last=n;},5);
 await sleep(25);
 const t=performance.now();let value;
 try{value=await fn();}finally{await sleep(30);clearInterval(timer);}
 return {value,wall:Math.round(performance.now()-t-30),lag:Math.round(Math.max(0,max))};
}
(async()=>{
 for(const size of [1,4,8,16,24]){
  const db=fixture(size),mib=(Buffer.byteLength(JSON.stringify(db))/1048576).toFixed(1);
  for(const kind of ['rows','snapshot']){
   const baseline=await measure(()=>kind==='rows'?ser.packRows(db):JSON.stringify(db));
   const worker=await measure(()=>ser.run(kind,db));
   assert.deepEqual(worker.value,baseline.value);
   console.log('BENCH '+JSON.stringify({mib,kind,syncWall:baseline.wall,syncLag:baseline.lag,workerWall:worker.wall,workerLag:worker.lag}));
  }
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
