'use strict';
// Navbat ilovada va serverda farq qilib qolmasligi (soat noto'g'ri tomonda yurmasligi) uchun testlar.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
function section(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j);}

test('server: roomPing returns moves count and turn, before touching lastActive',()=>{
  const s=src('rooms.js'),code=section(s,'    if (m.type === "roomPing") {','    room.lastActive = Date.now();');
  const out=[];
  const fn=vm.runInNewContext('(function(m,room,c,roomId){'+code+'return false;})',{send:(ws,x)=>out.push(x)});
  const room={moves:[1,2,3],turn:'black',finished:false};
  assert.equal(fn({type:'roomPing'},room,{ws:{}},'R1'),true);
  assert.deepEqual(JSON.parse(JSON.stringify(out[0])),{type:'roomPong',roomId:'R1',ply:3,turn:'black',finished:false});
  assert.equal(fn({type:'roomMove'},room,{ws:{}},'R1'),false);
});

test('server: wrong-turn move tells the app to reload the board',()=>{
  const s=src('rooms.js');
  assert(s.includes('message: "Hozir navbat sizniki emas", resync: 1'));
});

function pong(st,m){
  const s=src('roomclient.js'),line=section(s,"      if(m.type==='roomPong')","\n");
  let synced=0;
  const fn=vm.runInNewContext('(function(m){'+line+'})',{st,roomId:'R1',requireRoomSync:()=>{synced++;st.needRebuild=true;st.syncAt=Date.now();},render:()=>{},Date});
  fn(m);return synced;
}
test('client: same moves and turn as server — nothing happens',()=>{
  assert.equal(pong({joined:true,moves:[1,2],turn:'white',finished:false},{type:'roomPong',roomId:'R1',ply:2,turn:'white',finished:false}),0);
});
test('client: app thinks it is its turn but server says opponent — board is reloaded',()=>{
  assert.equal(pong({joined:true,moves:[1,2],turn:'white',finished:false},{type:'roomPong',roomId:'R1',ply:3,turn:'black',finished:false}),1);
  assert.equal(pong({joined:true,moves:[1,2],turn:'white',finished:false},{type:'roomPong',roomId:'R1',ply:2,turn:'black',finished:false}),1);
});
test('client: a lost sync reply is retried after 5 s, not every ping',()=>{
  const st={joined:true,moves:[1],turn:'white',finished:false,needRebuild:true,syncAt:Date.now()};
  assert.equal(pong(st,{type:'roomPong',roomId:'R1',ply:2,turn:'black',finished:false}),0);
  st.syncAt=Date.now()-6000;
  assert.equal(pong(st,{type:'roomPong',roomId:'R1',ply:2,turn:'black',finished:false}),1);
});
test('client: silent connection (no messages 12 s) is dropped and reconnected',()=>{
  const s=src('roomclient.js'),c=section(s,'    function connect() {','    function sameMasterRoom(');
  assert(c.includes('performance.now()-lastIn>12000'));
  assert(c.includes("send({type:'roomPing',roomId:roomId})"));
  assert(c.includes('socket.onclose=drop;'));
  assert(c.includes('ws=null;'));
  assert(c.includes('if(!ws)connect();'));
});
