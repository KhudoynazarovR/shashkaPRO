'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','rooms.js'),'utf8');
function section(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j);}
const code=section(src,'  function botAwayCheck(room, now) {','  // Soat:');
function make(online){
  const done=[];
  const fn=vm.runInNewContext(code+'\nbotAwayCheck',{
    isBotUid:u=>String(u).indexOf('bot_')===0,
    isOnline:s=>online.has(s.clientId),
    finish:(room,w,r)=>{room.finished=true;done.push([w,r]);}
  });
  return {fn,done};
}
const T=1e9;
const room=(plies,inRoom)=>({id:'B1',vsBot:true,plies,white:{uid:'42',clientId:'c1'},black:{uid:'bot_kingkong',clientId:'ai_bot_kingkong'},members:new Set(inRoom?['c1']:[])});

test('player back in lobby, game not started: aborted after 60s, unrated',()=>{
  const {fn,done}=make(new Set(['c1'])),r=room(0,false);
  fn(r,T+0);fn(r,T+59000);assert.equal(done.length,0);
  fn(r,T+60000);assert.deepEqual(done,[['draw','abort']]);
});
test('player online but left a started game: loses by abandon',()=>{
  const {fn,done}=make(new Set(['c1'])),r=room(6,false);
  fn(r,T+0);fn(r,T+60000);assert.deepEqual(done,[['black','abandon']]);
});
test('player still in the room: game keeps going',()=>{
  const {fn,done}=make(new Set(['c1'])),r=room(0,true);
  fn(r,T+0);fn(r,T+600000);assert.equal(done.length,0);
});
test('returning within 60s resets the countdown',()=>{
  const {fn,done}=make(new Set(['c1'])),r=room(0,false);
  fn(r,T+0);r.members.add('c1');fn(r,T+30000);r.members.delete('c1');fn(r,T+40000);fn(r,T+90000);
  assert.equal(done.length,0);fn(r,T+100000);assert.deepEqual(done,[['draw','abort']]);
});
