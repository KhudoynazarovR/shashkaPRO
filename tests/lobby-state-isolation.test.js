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

test('initial presence optionally carries a bounded visible player list independent of full snapshot', () => {
  const start=source.indexOf('  function initialPresence('),end=source.indexOf('  function hello(',start);
  const rows=[{uid:'1'},{uid:'adminBot',adm:1},...Array.from({length:90},(_,i)=>({uid:'p'+i}))];
  const fn=new Function('economy','playersList','friendState','lbClients',source.slice(start,end)+';return initialPresence')(
    {isAdmin:()=>false},()=>rows,()=>({friends:[{online:true}]}),()=>[]);
  const legacy=fn({lb:{uid:'1'}},false),preview=fn({lb:{uid:'1'}},true);
  assert.equal(legacy.players,undefined);
  assert.equal(preview.visible,91);assert.equal(preview.players.length,80);
  assert(!preview.players.some(p=>p.adm));assert.equal(preview.me,'1');
});
test('simul publication isolates a broken record from valid records',()=>{
  const {safe,logs}=setup();
  assert.deepEqual(safe([{id:'bad'},{id:'good'}],t=>{if(t.id==='bad')throw Error('broken');return t},'simul'),['{"id":"good"}']);
  assert.equal(logs[0][0],'[lobby] simul publish failed:');
});
test('client accepts the initial player preview but keeps it read-only until full state',()=>{
  const client=fs.readFileSync(path.join(__dirname,'..','lobbyclient.js'),'utf8');
  assert(client.includes('presenceV: 2, archV: 1'));
  assert(client.includes('if (Array.isArray(m.players)) plCache ='));
  assert(client.includes('var fromCache = !hasLobbyState && !!plCache'));
  assert(client.includes('Jonli holat yangilanmoqda'));
});
