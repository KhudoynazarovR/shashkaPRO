'use strict';
// Arena «Qatnashish» tugmasi: ikki marta bosish pauzaga qaytarmasligi, xato ko'rinishi, viloyat so'rovi to'smasligi.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('join button is locked until server answers; pause is one tap with double-tap protection',()=>{
  const s=src('tarena.js');
  assert(s.includes("if (joinWait && Date.now() - joinWait.at < 6000) return;"));
  assert(s.includes('⏳ QO‘SHILMOQDA…'));
  const a=s.indexOf("else if(a==='pause'){"),b=s.indexOf("else if (a === 'invite'",a);
  assert(a>=0 && b>a);
  const pause=s.slice(a,b).replace(/^else if\(a==='pause'\)/,'');
  assert(!pause.includes('confirm('));
  assert(s.includes('pauseGuardUntil = Date.now()+650'));
  const run=new Function('joinWait','pauseGuardUntil','Date','L','send','cur','hallEpoch','hallPaused','hallEnabled','hallSentAt',pause);
  const messages=[];
  const send=m=>messages.push(m);
  const l=()=>({arenaHall:(tid,ready)=>messages.push({tid,ready})});
  const invoke=(pending,until,now)=>run(pending,until,{now:()=>now},l,send,'arena-1',2,false,true,0);
  invoke({},0,1000);
  invoke(null,1650,1200);
  assert.equal(messages.length,0,'pending join and trailing tap must not pause');
  invoke(null,1650,1650);
  assert.deepEqual(messages,[{tid:'arena-1',ready:false},{type:'lbTLeave',tid:'arena-1'}]);
});
test('failed region lookup does not block joining',()=>{
  const s=src('tarena.js');
  assert(s.includes("if (!v || v.error || v.my) return send({ type: 'lbTJoin', tid: tid0 });"));
});
test('server errors are shown on the tournament page and unlock the button',()=>{
  const s=src('lobbyclient.js');
  assert(s.includes('$("taP") || Date.now() - (window.__siAt || 0) < 5000)) { if ($("taP") && window.__taJoinFail) window.__taJoinFail();'));
});
