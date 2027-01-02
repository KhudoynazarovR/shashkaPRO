'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
function section(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j);}
test('ordinary tournament owner and unauthenticated admin cannot broadcast or list destinations',()=>{
 const s=src('lobby.js');
 const code=section(s,"    if (m.type === 'lbTAnnList' || m.type === 'lbTAnnSend') {","    if (m.type === 'lbTCreate')");
 let errors=[],effects=0;
 const fn=vm.runInNewContext('(function(c,m){const uid=c.lb.uid;'+code+'})',{economy:{isAdmin:id=>id==='admin'},t0:{creatorUid:'owner',status:'reg'},err:(c,msg)=>errors.push(msg),require:()=>{effects++;throw Error('unexpected effect');}});
 for(const type of ['lbTAnnList','lbTAnnSend','lbTInvite']){
  assert.equal(fn({lb:{uid:'owner',tg:true}},{type}),true);
  assert.equal(fn({lb:{uid:'admin',tg:false}},{type}),true);
 }
 assert.equal(errors.length,6);assert.equal(effects,0);
});
test('non-admin master host cannot send group announcement',()=>{
 const s=src('lobby.js');
 const code=section(s,"    if(m.type==='lbSMDecision'","    if(m.type==='lbSMReplay')");
 const sm={master:true,status:'reg',hostUid:'owner'};
 let effects=0,errors=[];
 const fn=vm.runInNewContext('(function(c,m){const uid=c.lb.uid;'+code+'})',{simuls:new Map([['m',sm]]),smCanManage:()=>true,economy:{isAdmin:id=>id==='admin'},err:(c,msg)=>errors.push(msg),smNotify:()=>effects++,saveSimuls:()=>effects++,push:()=>effects++});
 assert.equal(fn({lb:{uid:'owner',tg:true}},{type:'lbSMAnnounce',sid:'m'}),true);
 assert.equal(errors.length,1);assert.equal(effects,0);assert.equal(sm.announce,undefined);
});
test('admin master announcement remains allowed',()=>{
 const s=src('lobby.js'),code=section(s,"    if(m.type==='lbSMDecision'","    if(m.type==='lbSMReplay')");
 const sm={master:true,status:'reg',hostUid:'owner'};
 let sends=0;
 const fn=vm.runInNewContext('(function(c,m){const uid=c.lb.uid;'+code+'})',{simuls:new Map([['m',sm]]),smCanManage:()=>true,economy:{isAdmin:id=>id==='admin'},err:()=>assert.fail('denied'),smNotify:()=>sends++,toast:()=>{},saveSimuls:()=>{},push:()=>{},Date});
 assert.equal(fn({lb:{uid:'admin',tg:true}},{type:'lbSMAnnounce',sid:'m'}),true);
 assert.equal(sends,1);assert.equal(sm.announce,true);
});
test('tournament link is shareable by everyone; prepared master card still requires admin',async()=>{
 const s=src('lobby.js'),a=s.indexOf('  async function handleShare(c, m) {'),b=s.indexOf('\n  }',a);
 const code=s.slice(a,b+4);let replies=[],calls=0;
 const fn=vm.runInNewContext(code+'\nhandleShare',{economy:{isAdmin:id=>id==='1'},send:(ws,msg)=>replies.push(msg),process:{env:{TG_APP_LINK:'https://t.me/test/play'}},shareImageUrl:()=> 'https://example.com/img.jpg',tournaments:new Map([['t',{name:'T',players:new Map(),tc:'3+2'}]]),simuls:new Map([['m',{master:true}],['s',{name:'S',hostName:'H',tc:'3+2'}]]),hex:()=> 'abc',tgCall:async()=>{calls++;return {ok:true,result:{id:'msg'}}},console});
 await fn({lb:{uid:'2',tg:true}},{kind:'t',id:'t'});
 await fn({lb:{uid:'2',tg:true}},{kind:'s',id:'m'});
 assert.equal(replies[0].type,'lbShareReady');assert.equal(replies[1].why,'admin');assert.equal(calls,1);
 await fn({lb:{uid:'1',tg:true}},{kind:'t',id:'t'});
 await fn({lb:{uid:'2',tg:true}},{kind:'s',id:'s'});
 assert.equal(calls,3);assert.equal(replies[2].type,'lbShareReady');assert.equal(replies[3].type,'lbShareReady');
});
test('UI hides mass-invite controls for ordinary users, tournament link is visible to all',()=>{
 const t=src('tlist.js'),a=src('tarena.js'),l=src('lobbyclient.js');
 assert(t.includes("&& St()?.me?.adm ? '<button data-a=\"invite\""));
 assert(!/adm \? '<button type="button" class="shr[^']*data-share=/.test(t));assert(a.includes('spTLink.html(t.id)'));assert(l.includes('spTLink.html(t.id)'));
 assert(a.includes("t.status === 'reg' && St()?.me?.adm) adm += '<button class=\"taJ p\" data-a=\"invite\""));
 assert(l.includes('["lbTAnnList","lbTAnnSend","lbTInvite","lbSMAnnounce"].includes(m.type)'));
 assert(l.includes('else if (m.why !== "admin") ps.fb();'));
});
