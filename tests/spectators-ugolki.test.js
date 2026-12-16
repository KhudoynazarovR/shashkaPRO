'use strict';
// Tomoshabinlar: o'yinchi o'z o'yinining tomoshabini bo'lmaydi; Ugolkida tomoshabinlar ro'yxati; guruh kartasida tomosha tugmasi.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
function section(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j);}
test('shashka: player on a second connection is not a spectator',()=>{
  const s=src('rooms.js'),code=section(s,'  function isSeatUser(room, cl) {','  function _specList(room) {');
  const fn=vm.runInNewContext(code+'\nisSpectator',{colorOf:(room,c)=>room.white.clientId===c.id?'white':room.black.clientId===c.id?'black':null});
  const room={white:{uid:'1',clientId:'a'},black:{uid:'2',clientId:'b'}};
  assert.equal(fn(room,{id:'a',roomUser:{id:'1'}}),false);
  assert.equal(fn(room,{id:'c',roomUser:{id:'2'}}),false);   // Begzod ikkinchi oynada
  assert.equal(fn(room,{id:'d',roomUser:{id:'3'}}),true);
  assert.equal(fn(room,{id:'e'}),true);
  assert.equal(fn(room,undefined),false);
});
test('ugolki: spectators listed once, players excluded',()=>{
  const s=src('ugroom.js'),fn=vm.runInNewContext(section(s,'function specs(r) {','function view(r, uid) {')+'\nspecs',{});
  const r={p:[{uid:'1'},{uid:'2'}],wname:new Map([['c1',{uid:'5',name:'Ali'}],['c2',{uid:'5',name:'Ali'}],['c3',{uid:'2',name:'Vali'}],['c4',{uid:'g_x',name:'Mehmon'}]])};
  assert.deepEqual(JSON.parse(JSON.stringify(fn(r))),[{n:'Ali',u:'5'},{n:'Mehmon',u:''}]);
  assert.deepEqual(JSON.parse(JSON.stringify(fn({p:[]}))),[]);
  assert(s.includes('specs: specs(r)'));assert(s.includes('if (r.wname) r.wname.delete(c.id);'));
});
test('ugolki group card keeps a watch button; screen shows spectators; chat looks like shashka chat',()=>{
  assert.equal((src('mgplay.js').match(/ad\.g === 'ug' \? \[\[\{ text: '👁 Tomosha qilish', url: ad\.link \}\]\]/g)||[]).length,2);
  const u=src('ugolki.html');assert(u.includes('h += specRow();'));assert(u.includes('id="spcB"'));
  const g=src('gchat.js');assert(g.includes('width:min(82vw,380px)'));assert(g.includes('background:#81b64c'));
});
