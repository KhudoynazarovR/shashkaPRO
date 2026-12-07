'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
function section(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j);}
const rid='L0123456789';
test('quick match takes its exact assigned room over old arena and spectator overlay',()=>{
 const s=src('lobbyclient.js'),calls=[];
 const ctx={EMB:false,inRoom:false,curRoom:'',quickAssignedRoom:'',regionalTarget:{id:'AaaaaaaG1'},go:(...args)=>calls.push(args),$:()=>({dataset:{room:'old'}})};
 const fn=vm.runInNewContext(section(s,'    function onGo(m) {','    // ---------- UI ----------')+'\nonGo',ctx);
 fn({reason:'quick',roomId:rid});
 assert.deepEqual(calls,[[rid,true]]);assert.equal(ctx.quickAssignedRoom,rid);assert.equal(ctx.regionalTarget,null);
 ctx.EMB=true;fn({reason:'quick',roomId:'Labcdef0123'});assert.equal(calls.length,1);
});
test('navigation does not replace an explicitly selected room with stale arena target',()=>{
 const s=src('lobbyclient.js'),calls=[];
 const fn=vm.runInNewContext(section(s,'    function go(roomId, assigned) {','    // 🪟 O\'yin xonasi')+'\ngo',{regionalTarget:{id:'wrong'},window:{rcOpen:(...a)=>calls.push(a)}});
 fn(rid,true);assert.deepEqual(calls,[[rid,true]]);
});
test('arena recovery cannot interrupt a newly assigned quick match',()=>{
 const s=src('lobbyclient.js');
 const fn=vm.runInNewContext(section(s,'    function recoverRegional(state) {','    function onGo(m) {')+'\nrecoverRegional',{EMB:false,quickAssignedRoom:rid,regionalAssignment:()=>assert.fail('stale arena recovery')});
 fn({});
});
test('assigned room accepts only the matched identities before touching room membership',()=>{
 const s=src('rooms.js'),code=section(s,'      if (m.assigned === true','      let previous=null;');
 const replies=[];
 const fn=vm.runInNewContext('(function(m,room,user){'+code+';return false;})',{send:(ws,msg)=>replies.push(msg),c:{},roomId:rid});
 const room={white:{uid:'1'},black:{uid:'2'}};
 assert.equal(fn({assigned:true},room,{id:'3'}),true);
 assert.equal(replies[0].code,'matchSeat');
 assert.equal(fn({assigned:true},room,{id:'1'}),false);
 assert.equal(fn({assigned:true},room,{id:'2'}),false);
 assert.equal(fn({},room,{id:'3'}),false);
 assert.equal(fn({assigned:true},null,{id:'1'}),true);
});
test('room startup retains renderer before load and has a distinct cache variant',()=>{
 const s=src('server.js'),l=src('roomclient.js');
 assert(s.includes('if (/\\/roomclient\\.js/.test(src) && /[?&]room=/.test(req.url || "")) return m0;'));
 assert(s.match(/const flags = \[[^\n]+room=/));
 assert(l.includes('assigned:q.get("assigned")==="1"'));
 assert(l.includes('m.code === "matchSeat"'));
});
