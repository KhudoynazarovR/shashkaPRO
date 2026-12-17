'use strict';
// Tugagan turnir kartasi: sana/vaqt (UTC+5), g'oliblar rasm bilan, kunlar bo'yicha sarlavha.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const s=fs.readFileSync(path.join(__dirname,'..','tlist.js'),'utf8');
const esc=x=>String(x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ctx={esc,Date};vm.createContext(ctx);
vm.runInContext(s.slice(s.indexOf('function podium(t) {'),s.indexOf("  // 🟢 o'zingizning"))+';this.podium=podium;this.finTime=finTime;this.uzD=uzD;',ctx);
test('sana va vaqt O‘zbekiston vaqtida, davomiylik bilan',()=>{
  const h=ctx.finTime({startAt:Date.UTC(2026,11,17,16,5),finishedAt:Date.UTC(2026,11,17,16,52)});
  assert.match(h,/17-dekabr<\/span><span>21:05 – 21:52<\/span><span class="s">47 daq\.</);
  assert.match(ctx.finTime({startAt:Date.UTC(2026,11,17,15,0),finishedAt:Date.UTC(2026,11,17,16,20)}),/1 soat 20 daq\./);
  assert.match(ctx.finTime({finishedAt:Date.UTC(2026,11,17,16,52)}),/21:52 da tugadi/);
  assert.match(ctx.finTime({startAt:Date.UTC(2026,11,17,18,50),finishedAt:Date.UTC(2026,11,17,19,10)}),/23:50 – 00:10 \(18-dekabr\)/);
  assert.equal(ctx.finTime({}),'');
  assert.equal(ctx.uzD(Date.UTC(2026,11,31,19,30)).day,'1-yanvar');
});
test('g‘oliblar rasm bilan, 1-o‘rin o‘rtada',()=>{
  const h=ctx.podium({players:[{uid:'11',name:'A',score:5,games:3},{uid:'g2',name:'B',score:3,games:3},{uid:'33',name:'C',score:2,games:3}]});
  assert.deepEqual([...h.matchAll(/<b>([ABC])<\/b>/g)].map(m=>m[1]),['B','A','C']);
  assert.match(h,/src="\/api\/av\/11"/);assert(!/api\/av\/g2/.test(h));
  assert.equal(ctx.podium({players:[]}),'');
});
test('karta va ro‘yxat ulangan',()=>{
  assert(s.includes("if (t.status === 'finished') {   // 🏁 tugagan")&&s.includes('finTime(t) + podium(t) + myLine(t, u)'));
  assert(s.includes("'BUGUN · '")&&s.includes("'KECHA · '"));
});
