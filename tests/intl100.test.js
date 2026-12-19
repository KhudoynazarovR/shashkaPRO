'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),R=require('../intl100'),Scan=require('../scan100');
const {W,B,WK,BK}=R;
function board(pieces){const b=Array(51).fill(0);for(const [r,c,p] of pieces)b[R.sq(r,c)]=p;return b;}
function perft(b,t,n){if(!n)return 1;return R.legal(b,t).reduce((s,m)=>{const p=R.apply(b,t,m.path);return s+perft(p.board,p.turn,n-1)},0);}
test('50 squares are bijective, initial position has 20 men each and known opening perft',()=>{
 for(let i=1;i<=50;i++)assert.equal(R.sq(...R.rc(i)),i);
 const b=R.initial();assert.equal(b.filter(p=>p===W).length,20);assert.equal(b.filter(p=>p===B).length,20);
 assert.equal(perft(b,W,1),9);assert.equal(perft(b,W,2),81);assert.equal(perft(b,W,3),658);
});
test('longest capture is mandatory and reaching crown row mid-combination does not promote',()=>{
 const b=board([[2,1,W],[1,2,B],[1,4,B],[6,1,W],[5,2,B]]);
 const path=[[2,1],[0,3],[2,5]].map(x=>R.sq(...x));
 const moves=R.legal(b,W);assert(moves.every(m=>m.captures.length===2));
 assert(moves.some(m=>m.path.join()===path.join()));
 assert.throws(()=>R.apply(b,W,path.slice(0,2)),/illegal/);
 const r=R.apply(b,W,path);assert.equal(r.board[path.at(-1)],W);assert.equal(r.promoted,false);
 assert.equal(r.board[R.sq(1,2)],0);assert.equal(r.board[R.sq(1,4)],0);
});
test('promotion on last row at end of turn',()=>{
 const b=board([[1,0,W],[8,1,B]]),m=R.legal(b,W)[0];const r=R.apply(b,W,m.path);
 assert(r.promoted);assert.equal(r.board[m.to],WK);
});
test('captured pieces block a flying king until turn ends, no recapturing',()=>{
 const b=board([[5,4,WK],[4,3,B],[6,5,B]]);
 const m=R.legal(b,W);assert(m.length>1);assert(m.every(x=>x.captures.length===1));
});
test('Scan Hub position and moves use numbered squares and validate capture set',()=>{
 const b=R.initial();assert.equal(R.hubPosition(b,W),'W'+'b'.repeat(20)+'e'.repeat(10)+'w'.repeat(20));
 const m=R.legal(b,W)[0];assert.deepEqual(R.hubMove(b,W,m.from+'-'+m.to),m);
 assert.throws(()=>R.hubMove(b,W,'1-2'),/illegal/);
 const c=board([[2,1,W],[1,2,B],[1,4,B]]);
 const cap=R.legal(c,W)[0];assert.deepEqual(R.hubMove(c,W,[cap.from,cap.to,...cap.captures.slice().reverse()].join('x')),cap);
 assert.throws(()=>R.hubMove(c,W,cap.from+'x'+cap.to),/illegal/);
});
test('winning position and draw thresholds are checked after each complete move',()=>{
 let b=board([[5,0,W],[4,1,B]]),s=R.create(b,W);
 s=R.play(s,R.legal(b,W)[0].path);assert.deepEqual(s.result,{winner:W,reason:'no-moves'});
 b=board([[0,1,WK],[9,8,BK]]);s=R.create(b,W);assert.equal(s.endLimit,10);
 const m=R.legal(b,W).find(x=>!x.captures.length);
 if(m){s.endPly=9;s=R.play(s,m.path);assert.equal(s.result.reason,'small-endgame');}
 b=board([[0,1,WK],[8,1,WK],[9,8,BK],[1,8,BK]]);
 s=R.create(b,W);s.quiet=49;const q=R.legal(b,W).find(x=>!x.captures.length);
 assert(q);s=R.play(s,q.path);assert.equal(s.result.reason,'25-moves');
});
test('Scan binary configuration is explicit and no unrelated engine is used',async()=>{
 if(!process.env.SCAN100_BIN)await assert.rejects(Scan.search(R.initial(),W),/not configured/);
 await assert.rejects(Scan.search(R.initial(),W,{binary:'relative'}),/not configured/);
});
test('actual upstream Scan Hub search returns a legal international move',{skip:!process.env.SCAN100_BIN},async()=>{
 const b=R.initial(),m=await Scan.search(b,W,{seconds:.15});
 assert(R.legal(b,W).some(x=>x.path.join()===m.path.join()));
});
