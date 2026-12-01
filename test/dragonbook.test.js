'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const B=require('../dragonbook'),R=require('../kkrules');
const L=B.compile(B.parseLibrary(fs.readFileSync(path.join(__dirname,'../debyut.js'),'utf8')));
test('all library lines including transpositions are legal',()=>{
 assert.equal(L.main,104);assert.equal(L.variants,102);assert.equal(L.alternates,26);assert.equal(L.errors.length,0);
 for(const n of L.nodes.values())for(const c of n.candidates.values())assert.ok(B.resolve(n.b,n.s,{from:c.m.from,to:c.m.to,path:c.m.path,caps:c.m.caps}));
});
test('reject illegal, shallow and disagreeing engine results',()=>{
 const b=B.initial(),s=1,m=R.moves(b,s)[0],r={from:m.from,to:m.to,jumps:m.caps.length,depth:15,ev:10};
 assert.equal(B.validated({b,s},r,{...r,depth:12}).depth,12);
 assert.equal(B.validated({b,s},r,{...r,depth:8}),null);
 assert.equal(B.validated({b,s},r,{...r,ev:500}),null);
 assert.equal(B.validated({b,s},r,{...r,to:63}),null);
});
test('analysis and baseline do not use book',()=>{
 assert.ok(B.options({eng:'dragon'}));assert.ok(B.options({workshop:true,openingBook:true}));
 assert.equal(B.options({eng:'dragon',workshop:true}),false);
 assert.equal(B.options({eng:'dragon',openingBook:false}),false);
});

test('paired opening always starts with two legal moves',()=>{for(let i=0;i<100;i++){const q=B.pairedStart(i);assert.ok(q);assert.equal(q.history.length,3);for(let j=1;j<3;j++){const a=q.history[j-1],z=q.history[j];assert.ok(R.moves(a.board,a.side).some(m=>m.from===z.from&&m.to===z.to&&m.board.join(',')===z.board.join(',')));}}});
