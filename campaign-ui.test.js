'use strict';
const test=require('node:test'),assert=require('node:assert/strict');const {makePreview}=require('./campaign-preview');
test('TOP 20 tiers, safe public rows, and personal result',()=>{const now=Date.parse('2026-12-09T09:00:00+05:00'),users={};for(let i=1;i<=21;i++){users[i]={name:'P'+i};users[i+100]={campaignDec26:{inviter:String(i),qualifiedAt:now+i}};}const p=makePreview({users:()=>users},()=>true,()=>now);const d=p.view('1');assert.equal(d.top.length,20);assert.equal(d.participants,21);assert.equal(d.top[0].prize.coins,10000);assert.equal(d.top[1].prize.coins,5000);assert.equal(d.top[2].prize.coins,3000);assert.ok(d.top.slice(3,10).every(r=>r.prize.coins===1000));assert.ok(d.top.slice(10).every(r=>r.prize.premiumDays===30));assert.ok(d.top.every(r=>!Object.hasOwn(r,'id')));assert.equal(p.view('21').mine.prize,null);assert.equal(d.mine.rank,1);assert.equal(d.payoutsEnabled,false);});

const ui=require('./campaign-ui');
test('four-part countdown before start, during action and after end',()=>{
 const start=Date.parse('2026-12-09T09:00:00+05:00'),end=Date.parse('2026-12-16T21:00:00+05:00');
 assert.deepEqual(ui.countdown(start-8*3600000-61000,start,end),{label:'Boshlanishiga',parts:['00','08','01','01']});
 assert.deepEqual(ui.countdown(start,start,end),{label:'Tugashiga',parts:['07','12','00','00']});
 assert.deepEqual(ui.countdown(end,end-1,end),{label:'Aksiya tugadi',parts:['00','00','00','00']});
});
test('collapsed and expanded real leaderboard with clearly empty slots',()=>{
 const first={rank:1,name:'Player',count:3,prize:{coins:10000}};
 const rows=ui.visibleRows([first],false);assert.equal(rows.length,5);assert.equal(rows[0],first);assert.equal(rows[1].count,null);assert.equal(rows[1].name,'Bo‘sh o‘rin');
 assert.equal(ui.visibleRows([first],true).length,20);assert.equal(ui.fmt({premiumDays:30}),'1 oy Premium');assert.equal(ui.fmt({coins:10000}),'10 000 🪙');
});
