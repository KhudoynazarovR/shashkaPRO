'use strict';
// Lobby holati: tugagan turnirlar arxivi har push'da emas, faqat o'zgarganda yuboriladi.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
function section(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j);}
test('server: archive goes once per change to new apps, always to old apps',()=>{
  const s=src('lobby.js'),fn=vm.runInNewContext(section(s,'  function sharedFor(c, parts) {','  let pushMs = 0;')+'\nsharedFor',{});
  const p={json:'"tournaments":[1,2]',live:'"tournaments":[1]',arch:'[2]',archKey:'A'};
  const c={lb:{archV:true}};
  assert.equal(fn(c,p),'"tournaments":[1],"tArch":[2]');
  assert.equal(fn(c,p),'"tournaments":[1]');
  assert.equal(fn(c,Object.assign({},p,{arch:'[2,3]',archKey:'B'})),'"tournaments":[1],"tArch":[2,3]');
  assert.equal(fn({lb:{archV:false}},p),'"tournaments":[1,2]');
  assert(s.includes('archV: m.archV === 1'));
  assert(s.includes("if (c.ws.bufferedAmount > 512 * 1024) continue;"));   // o'tkazib yuborilganda archKey o'zgarmaydi: arxiv yangilangan bo'lsa keyingi safar ketadi
  assert(s.includes("c.lb.archKey !== sh.archKey"));
});
test('client: announces archV and keeps the saved archive between states',()=>{
  const s=src('lobbyclient.js');
  assert(s.includes('presenceV: 2, archV: 1'));
  assert(src('lobby.js').includes('m.presenceV === 1 || m.presenceV === 2'));
  const line=section(s,'if (m.tArch) archT = m.tArch;','   // 📦');
  const ctx={archT:null};const run=m=>{vm.runInNewContext('(function(m){'+line+'})',ctx)(m);return m;};
  // vm konteksti archT ni o'zida saqlashi uchun global orqali
  ctx.archT=null;
  let m=run({tournaments:[{id:'live'}],tArch:[{id:'old1'},{id:'old2'}]});
  assert.deepEqual(m.tournaments.map(x=>x.id),['live','old1','old2']);assert.equal(m.tArch,undefined);
  m=run({tournaments:[{id:'live'}]});
  assert.deepEqual(m.tournaments.map(x=>x.id),['live','old1','old2']);
});
