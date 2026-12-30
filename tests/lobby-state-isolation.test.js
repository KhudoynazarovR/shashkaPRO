'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'lobby.js'), 'utf8');
function setup() {
  const start = source.indexOf('  const tourPublishErrors = new WeakMap();');
  const end = source.indexOf('  function sharedParts()', start);
  assert(start >= 0 && end > start);
  const logs = [];
  const safe = new Function('console', source.slice(start, end) + '\nreturn safePublicTours;')({error: (...args) => logs.push(args)});
  return {safe, logs};
}
test('bad tournament does not block valid live or archived snapshots', () => {
  const {safe, logs} = setup();
  const good = {id: 'a'}, bad = {id: 'b'}, circular = {id: 'c'}, other = {id: 'd'};
  const loop = {}; loop.self = loop;
  const publish = t => { if (t === bad) throw Error('broken'); if (t === circular) return loop; return {id: t.id}; };
  assert.deepEqual(JSON.parse('[' + safe([good, bad, circular, other], publish).join(',') + ']'), [{id:'a'}, {id:'d'}]);
  assert.equal(logs.length, 2);
  assert.equal(logs[0][1], 'b');
  safe([bad, circular], publish);
  assert.equal(logs.length, 2, 'repeated failures are rate limited');
});
test('repaired tournament returns to the next snapshot', () => {
  const {safe, logs} = setup();
  const t = {id:'a'};
  assert.deepEqual(safe([t], () => undefined), []);
  assert.deepEqual(safe([t], x => ({id:x.id})), ['{"id":"a"}']);
  safe([t], () => { throw Error('broken again'); });
  assert.equal(logs.length, 2);
});

test('initial presence optionally carries visible player list without full snapshot', () => {
  const start=source.indexOf('  function initialPresence('),end=source.indexOf('  function hello(',start);
  const rows=[{uid:'1'},{uid:'adminBot',adm:1},{uid:'bot_champ'},...Array.from({length:90},(_,i)=>({uid:'p'+i}))];
  const fn=new Function('economy','playersList','friendState','lbClients',source.slice(start,end)+';return initialPresence')(
    {isAdmin:()=>false},()=>rows,()=>({friends:[{online:true}]}),()=>[]);
  const legacy=fn({lb:{uid:'1'}},false),preview=fn({lb:{uid:'1'}},true);
  assert.equal(legacy.players,undefined);assert.equal(preview.visible,90);/* o'zi va botlar songa kirmaydi */assert.equal(preview.players.length,80);
  assert(!preview.players.some(p=>p.adm));assert.equal(preview.me,'1');
});
test('partial presence gives the server additional time without repeatedly extending the deadline',()=>{
  const vm=require('node:vm'),raw=fs.readFileSync(path.join(__dirname,'..','lobbyclient.js'),'utf8');
  const a=raw.indexOf('    function connect() {'),b=raw.indexOf('    function onMsg(m) {',a);
  let seq=0;const timers=new Map();let socket;
  class WS{constructor(){socket=this}send(){}close(){}}
  vm.runInNewContext('(function(){var ws,ready=false,hasLobbyState=false,initialCounts=null,retry=0,initData="",gid="test",myName="",inRoom=false,outbox=[];'+raw.slice(a,b)+'connect()})()',
    {WebSocket:WS,location:{protocol:'https:',host:'example.invalid'},setTimeout:(fn,ms)=>{timers.set(++seq,ms);return seq},clearTimeout:id=>timers.delete(id),onMsg:()=>{},refreshPresence:()=>{}});
  socket.onopen();assert.deepEqual([...timers.values()],[5000]);
  socket.onmessage({data:'{"type":"lbPresence"}'});assert.deepEqual([...timers.values()],[20000]);
  const id=[...timers.keys()][0];socket.onmessage({data:'{"type":"lbPresence"}'});assert.equal([...timers.keys()][0],id);
  socket.onmessage({data:'{"type":"lbState"}'});assert.equal(timers.size,0);
});
